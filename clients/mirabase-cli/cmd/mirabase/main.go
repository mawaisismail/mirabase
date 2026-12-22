// Command mirabase is the Mirabase command-line client.
package main

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"os"
	"os/signal"
	"path/filepath"
	"runtime/debug"
	"strings"
	"syscall"
	"time"

	"github.com/mirabase/mirabase/clients/mirabase-cli/internal/api"
	"github.com/mirabase/mirabase/clients/mirabase-cli/internal/ignore"
	"github.com/mirabase/mirabase/clients/mirabase-cli/internal/logx"
	"github.com/mirabase/mirabase/clients/mirabase-cli/internal/workspace"
)

// version is set by release builds with -ldflags "-X main.version=<version>". go install name@version leaves it
// alone and moduleVersion takes the version from the build info; a build in a checkout reports dev.
var version = "dev"

// Exit codes of drain.
const (
	exitOK          = 0
	exitFailed      = 1 // a write was abandoned, or authentication was refused
	exitTimeout     = 2 // --timeout elapsed before everything was uploaded
	exitOverwritten = 3 // everything uploaded, but another machine overwrote a write made here, or sync kept a conflict copy
)

const usage = `Usage:
  mirabase ls [path] --space s [-R] [--long] [--json]         list a directory of main
  mirabase cat <path> --space s [--text [--offset N]]         write a file of main, or a part of its text, to standard output
  mirabase pull <dir> --space s [--path /sub] [--force]       download main, or one directory of it, into <dir>
  mirabase connect <host> [--project] [--tools lean|full]     add this server's MCP endpoint to an agent host
  mirabase web [--addr 127.0.0.1:4011] [--open] [--classic]   start the console in the browser, on this machine only
  mirabase mount <dir> --space s [--branch b] [--read-only]   mount with FUSE; creates a branch when --branch is omitted
  mirabase sync <dir> --space s [--branch b] [--once]         without FUSE: pull, watch and push
  mirabase unmount <dir>                                      unmount a directory mounted with mount
  mirabase drain [dir] [--timeout 5m] [--ack]                 wait until every local write is uploaded
  mirabase branch create|list|get|rename|extend|diff|checkpoint|checkpoints|rollback|merge|abandon
  mirabase git save|restore|worktree
  mirabase completion bash|zsh|fish                           print a shell completion script
  mirabase version

Environment: MIRABASE_API_KEY (required), MIRABASE_API_URL (default ` + api.DefaultBaseURL + `),
MIRABASE_SPACE, MIRABASE_STATE_DIR. Mirabase Cloud keys come from https://console.mirabase.io; on a self-hosted
server, set MIRABASE_API_URL and create a key with POST /v2/api-keys (docs/mcp.md).

ls, cat and pull read main and create no branch: a key that can only read is enough. connect and completion need no key.
sync and mount work on a branch (they create one without --branch); main changes only after branch merge.
Run mirabase <command> --help for a command's flags.

drain exit codes: 0 everything uploaded; 1 a write was abandoned or authentication was refused; 2 timed out;
3 a write made here was overwritten by another machine, or a file changed on both sides and sync kept both
(yours as "name (conflict host time).ext"). Reports are kept until --ack.`

func main() {
	if len(os.Args) < 2 {
		fmt.Fprintln(os.Stderr, usage)
		os.Exit(2)
	}
	if info, ok := debug.ReadBuildInfo(); ok {
		if v, found := moduleVersion(version, info, ok); found {
			version = v
		}
	}
	api.Version = version
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	var err error
	code := 0
	args := os.Args[2:]
	switch os.Args[1] {
	case "ls":
		err = cmdLs(ctx, args)
	case "cat":
		err = cmdCat(ctx, args)
	case "pull":
		code, err = cmdPull(ctx, args)
	case "connect":
		code, err = cmdConnect(args)
	case "web":
		err = cmdWeb(ctx, args)
	case "mount":
		err = cmdMount(ctx, args)
	case "unmount":
		err = cmdUnmount(args)
	case "sync":
		code, err = cmdSync(ctx, args)
	case "drain":
		code, err = cmdDrain(ctx, args)
	case "branch":
		err = cmdBranch(ctx, args)
	case "git":
		err = cmdGit(ctx, args)
	case "completion":
		code, err = cmdCompletion(args, os.Stdout)
	case "version", "--version":
		fmt.Println("mirabase " + version)
	case "help", "-h", "--help":
		fmt.Println(usage)
	default:
		fmt.Fprintf(os.Stderr, "mirabase: unknown command %q\n\n%s\n", os.Args[1], usage)
		os.Exit(2)
	}
	if err != nil {
		logx.Printf("mirabase: %v", err)
	}
	os.Exit(exitCode(err, code))
}

// exitCode is the process's exit code: the command's own, 2 for a command line that cannot be run as written, and 1
// for any other error a command returned without a code.
func exitCode(err error, code int) int {
	var usage usageError
	switch {
	case errors.As(err, &usage):
		return 2
	case err != nil && code == 0:
		return 1
	}
	return code
}

// setUsage makes --help print the command's usage line before its flags.
func setUsage(fs *flag.FlagSet, line string) {
	fs.Usage = func() {
		fmt.Fprintf(fs.Output(), "%s\n\nFlags:\n", line)
		fs.PrintDefaults()
	}
}

// isHelp reports whether args ask for help.
func isHelp(args []string) bool {
	return len(args) > 0 && (args[0] == "-h" || args[0] == "--help" || args[0] == "help")
}

// parseFlags allows flags after positional arguments: mirabase mount /mnt --space s.
func parseFlags(fs *flag.FlagSet, args []string) []string {
	var pos []string
	for {
		if err := fs.Parse(args); err != nil {
			os.Exit(2)
		}
		rest := fs.Args()
		if len(rest) == 0 {
			return pos
		}
		pos = append(pos, rest[0])
		args = rest[1:]
	}
}

func envDefault(k string) string { return os.Getenv(k) }

type wsOpts struct {
	dir, space, branch, mode string
	client                   *api.Client
}

func openState(ctx context.Context, o wsOpts) (*workspace.Meta, string, error) {
	abs, err := filepath.Abs(o.dir)
	if err != nil {
		return nil, "", err
	}
	root, err := workspace.StateRoot()
	if err != nil {
		return nil, "", err
	}
	id := workspace.StateID(abs, o.space, o.client.BaseURL)
	sd := workspace.StateDir(root, id)
	m, err := workspace.LoadMeta(sd)
	if err != nil {
		m = &workspace.Meta{ID: id, Dir: abs, Space: o.space, APIURL: o.client.BaseURL, Mode: o.mode}
	}
	if m.Instance == "" {
		m.Instance = workspace.NewInstance()
		// Persist before creating the branch: a retry after a crash reuses the idempotency key and does not create a
		// second branch.
		if err := workspace.SaveMeta(sd, m); err != nil {
			return nil, "", err
		}
	}
	switch {
	case o.branch != "" && m.Branch != "" && m.Branch != o.branch:
		// Switching branches: the journal belongs to the previous branch and must not be mixed.
		if n, err := workspaceHasPending(sd); err == nil && n > 0 {
			return nil, "", fmt.Errorf("%d writes in this directory are not yet uploaded to branch %s; run drain first", n, m.Branch)
		}
		m.Branch = o.branch
		resetCursor(sd)
	case o.branch != "":
		m.Branch = o.branch
	case m.Branch == "":
		host, _ := os.Hostname()
		name := fmt.Sprintf("%s-%s-%s", o.mode, sanitize(host), time.Now().UTC().Format("20060102-150405"))
		b, err := o.client.CreateBranch(ctx, o.space, api.CreateBranchRequest{Name: name}, "mb-branch-"+m.Instance)
		if err != nil {
			return nil, "", fmt.Errorf("create branch: %w", err)
		}
		m.Branch = b.ID
		logx.Printf("created branch %s (%s)", b.Name, b.ID)
	}
	if err := workspace.SaveMeta(sd, m); err != nil {
		return nil, "", err
	}
	return m, sd, nil
}

func resetCursor(sd string) { os.Remove(filepath.Join(sd, "state.json")) }

func sanitize(s string) string {
	return strings.Map(func(r rune) rune {
		if r == '/' || r == ' ' {
			return '-'
		}
		return r
	}, s)
}

func noticeIgnored() {
	logx.Printf("kept in the local cache only, never uploaded: %s, and likely secrets: %s. Edit %s to change this (a line !.env uploads .env).",
		ignore.DefaultsSummary, ignore.SecretsSummary, ignore.FileName)
}

const unmountUsage = "Usage: mirabase unmount <dir>\n\nUnmount a directory mounted with mirabase mount."

func cmdUnmount(args []string) error {
	// Only the flags ask for help: <dir> is a path, so "unmount help" unmounts ./help, as "mount help" mounts it.
	if len(args) == 1 && (args[0] == "--help" || args[0] == "-h") {
		fmt.Println(unmountUsage)
		return nil
	}
	if len(args) != 1 {
		return usageError{errors.New("usage: mirabase unmount <dir>")}
	}
	return unmount(args[0])
}

// workspaceDirHelp says how a local directory maps to a Space and when its changes reach main; sync and mount share it.
const workspaceDirHelp = "<dir> is the root (/) of the Space: <dir>/a/b.md is /a/b.md. Changes go to the branch; main changes\nonly after mirabase branch merge."

const syncUsage = "Usage: mirabase sync <dir> --space s [--branch b] [--once]\n\nPull the branch into <dir>, then watch both sides and push local changes.\n" + workspaceDirHelp + "\nWith --once, upload, report what was uploaded, left unchanged and deleted, and print the command that merges the\nbranch. Example:\n  mirabase sync ./notes --space default --once"

func cmdSync(ctx context.Context, args []string) (int, error) {
	fs := flag.NewFlagSet("sync", flag.ExitOnError)
	space := fs.String("space", envDefault("MIRABASE_SPACE"), "Space id, ext:<id> or default (env MIRABASE_SPACE)")
	branch := fs.String("branch", "", "branch id to sync with; without it a new branch is created and remembered for <dir>")
	once := fs.Bool("once", false, "sync once and exit when everything is uploaded; exit codes as for drain")
	setUsage(fs, syncUsage)
	pos := parseFlags(fs, args)
	if len(pos) != 1 || *space == "" {
		return 2, errors.New("usage: mirabase sync <dir> --space s [--branch b] [--once]")
	}
	c, err := api.FromEnv()
	if err != nil {
		return 1, err
	}
	if err := os.MkdirAll(pos[0], 0o755); err != nil {
		return 1, err
	}
	m, sd, err := openState(ctx, wsOpts{dir: pos[0], space: *space, branch: *branch, mode: "sync", client: c})
	if err != nil {
		return 1, err
	}
	w, err := workspace.Open(workspace.Config{API: c, Meta: m, StateDir: sd, RevalidateTTL: revalidateTTL()})
	if err != nil {
		return 1, err
	}
	defer w.Close()
	noticeIgnored()
	s := newSyncer(w, m.Dir, sd)
	if err := w.Start(ctx); err != nil {
		return 1, err
	}
	if err := s.Cycle(ctx); err != nil {
		return 1, err
	}
	s.WriteMemory(ctx)
	if *once {
		res := w.Drain(ctx, false)
		code := report(res)
		for _, line := range syncSummary(s.Stats(), res, m) {
			fmt.Println(line)
		}
		return code, nil
	}
	logx.Printf("syncing %s <-> branch %s", m.Dir, m.Branch)
	if err := s.Run(ctx); err != nil && !errors.Is(err, context.Canceled) {
		return 1, err
	}
	return 0, nil
}

func revalidateTTL() time.Duration {
	if s := os.Getenv("MIRABASE_REVALIDATE_TTL"); s != "" {
		if d, err := time.ParseDuration(s); err == nil {
			return d
		}
	}
	return 100 * time.Millisecond
}

func cmdDrain(ctx context.Context, args []string) (int, error) {
	fs := flag.NewFlagSet("drain", flag.ExitOnError)
	timeout := fs.Duration("timeout", 0, "maximum wait; 0 waits forever")
	ack := fs.Bool("ack", false, "clear the failure and overwrite records after reporting")
	setUsage(fs, "Usage: mirabase drain [dir] [--timeout 5m] [--ack]\n\nWait until every local write of <dir> (or of every workspace) is uploaded.\nExit codes: 0 everything uploaded; 1 a write was abandoned or authentication was refused; 2 timed out;\n3 a write made here was overwritten by another machine, or sync kept a conflict copy.")
	pos := parseFlags(fs, args)
	if len(pos) > 1 {
		return 0, usageError{fmt.Errorf("unexpected argument %q\n\nUsage: mirabase drain [dir] [--timeout 5m] [--ack]", pos[1])}
	}
	root, err := workspace.StateRoot()
	if err != nil {
		return 1, err
	}
	states, err := workspace.ListStates(root)
	if err != nil {
		return 1, err
	}
	want := ""
	if len(pos) > 0 {
		if want, err = filepath.Abs(pos[0]); err != nil {
			return 1, err
		}
	}
	code := exitOK
	found := false
	for _, sd := range states {
		m, err := workspace.LoadMeta(sd)
		if err != nil || (want != "" && m.Dir != want) {
			continue
		}
		found = true
		res, err := drainOne(ctx, sd, m, *timeout, *ack)
		if err != nil {
			logx.Printf("%s: %v", m.Dir, err)
			code = max(code, exitFailed)
			continue
		}
		fmt.Printf("%s:\n", m.Dir)
		c := report(*res)
		// A failure outranks every other code; otherwise the highest wins.
		if code != exitFailed && (c == exitFailed || c > code) {
			code = c
		}
	}
	if want != "" && !found {
		return 1, fmt.Errorf("no workspace for %s", want)
	}
	return code, nil
}

func drainOne(ctx context.Context, sd string, m *workspace.Meta, timeout time.Duration, ack bool) (*workspace.DrainResult, error) {
	req := workspace.DrainRequest{Cmd: "drain", TimeoutMs: timeout.Milliseconds(), Ack: ack}
	if res, err := workspace.DialDrain(sd, req); err == nil {
		return res, nil
	}
	c, err := clientFor(m)
	if err != nil {
		return nil, err
	}
	w, err := workspace.Open(workspace.Config{API: c, Meta: m, StateDir: sd})
	if errors.Is(err, workspace.ErrBusy) {
		// The long-running process has not opened its socket yet, or is exiting. Wait and ask once more.
		time.Sleep(time.Second)
		return workspace.DialDrain(sd, req)
	}
	if err != nil {
		return nil, err
	}
	defer w.Close()
	w.StartHeadless()
	dctx := ctx
	if timeout > 0 {
		var cancel context.CancelFunc
		dctx, cancel = context.WithTimeout(ctx, timeout)
		defer cancel()
	}
	res := w.Drain(dctx, ack)
	return &res, nil
}

func clientFor(m *workspace.Meta) (*api.Client, error) {
	key := api.EnvAPIKey()
	if key == "" {
		return nil, errors.New("MIRABASE_API_KEY is not set: export a key (Mirabase Cloud: https://console.mirabase.io; self-hosted: POST /v2/api-keys, see docs/mcp.md)")
	}
	base := api.EnvBaseURL()
	if base == "" {
		base = m.APIURL
	}
	return api.New(base, key), nil
}

func report(r workspace.DrainResult) int {
	code := exitOK
	for _, f := range r.Failed {
		fmt.Printf("  failed %s %s: %s\n", f.Op.Kind, f.Op.Path, f.Reason)
		code = exitFailed
	}
	for _, o := range r.Overwritten {
		fmt.Printf("  overwritten %s: your write %s was replaced by another machine (%s %s)\n", o.Path, o.OwnETag, o.Op, o.By)
		if code == exitOK {
			code = exitOverwritten
		}
	}
	for _, c := range r.Conflicts {
		fmt.Printf("  conflict %s: changed here and on the server; the server's version is at %s, yours at %s\n", c.Path, c.Path, c.Copy)
		if code == exitOK {
			code = exitOverwritten
		}
	}
	if r.Blocked != "" {
		fmt.Printf("  blocked: %s\n", logx.Redact(r.Blocked))
	}
	if r.FeedError != "" {
		fmt.Printf("  the change feed was not read to its head; overwrites are unconfirmed: %s\n", r.FeedError)
		if code == exitOK {
			code = exitTimeout
		}
	}
	switch {
	case r.Pending > 0 && r.TimedOut:
		fmt.Printf("  %d writes not yet uploaded\n", r.Pending)
		if code == exitOK {
			code = exitTimeout
		}
	case r.Pending > 0:
		fmt.Printf("  %d writes not yet uploaded\n", r.Pending)
		code = exitFailed
	case code == exitOK:
		fmt.Println("  everything uploaded")
	}
	return code
}
