package main

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"os"
	"strings"
	"time"

	"github.com/mirabase/mirabase/clients/mirabase-cli/internal/api"
	"github.com/mirabase/mirabase/clients/mirabase-cli/internal/gitws"
	"github.com/mirabase/mirabase/clients/mirabase-cli/internal/logx"
)

func printJSON(v any) {
	b, _ := json.MarshalIndent(v, "", "  ")
	fmt.Println(string(b))
}

func randKey(prefix string) string {
	b := make([]byte, 8)
	rand.Read(b)
	return prefix + hex.EncodeToString(b)
}

const branchUsage = `Usage:
  mirabase branch create <name> --space s [--from b] [--checkpoint c] [--ttl-days n]
  mirabase branch list --space s
  mirabase branch get <b> --space s
  mirabase branch rename <b> <name> --space s
  mirabase branch extend <b> --ttl-days n --space s
  mirabase branch diff <b> [--path p] --space s
  mirabase branch checkpoint <b> [--name n] --space s
  mirabase branch checkpoints <b> --space s
  mirabase branch rollback <b> <checkpoint> --space s
  mirabase branch merge <b> --message m [--paths p]... [--on-conflict abort|keep_main|keep_branch] --space s
  mirabase branch abandon <b> --space s`

type listFlag []string

func (l *listFlag) String() string     { return strings.Join(*l, ",") }
func (l *listFlag) Set(s string) error { *l = append(*l, s); return nil }

func cmdBranch(ctx context.Context, args []string) error {
	if len(args) == 0 {
		return usageError{errors.New(branchUsage)}
	}
	if isHelp(args) {
		fmt.Println(branchUsage)
		return nil
	}
	sub := args[0]
	var validSubcommand bool

	for _, cmd := range commands {
		if cmd.name == "branch" {
			for _, name := range cmd.sub {
				if name == sub {
					validSubcommand = true
					break
				}
			}
			break
		}
	}

	if !validSubcommand {
		return usageError{fmt.Errorf("unknown branch subcommand %q\n\n%s", sub, branchUsage)}
	}
	fs := flag.NewFlagSet("branch "+sub, flag.ExitOnError)
	space := fs.String("space", envDefault("MIRABASE_SPACE"), "Space id, ext:<id> or default (env MIRABASE_SPACE)")
	from := fs.String("from", "", "create: branch to start from (default main)")
	checkpoint := fs.String("checkpoint", "", "create: checkpoint to start from")
	ttl := fs.Int("ttl-days", 0, "create, extend: days until the branch expires")
	path := fs.String("path", "", "diff: only this path")
	name := fs.String("name", "", "checkpoint: checkpoint name (default cp-<UTC time>)")
	message := fs.String("message", "", "merge: merge message (required)")
	onConflict := fs.String("on-conflict", "abort", "merge: abort, keep_main or keep_branch")
	var paths listFlag
	fs.Var(&paths, "paths", "merge: merge only this path (repeatable)")
	setUsage(fs, branchUsage)
	pos := parseFlags(fs, args[1:])
	if *space == "" {
		return usageError{errors.New("--space is required")}
	}
	if err := checkBranchArgs(sub, pos, *ttl, *message, *onConflict); err != nil {
		return err
	}
	c, err := api.FromEnv()
	if err != nil {
		return err
	}
	switch sub {
	case "create":
		b, err := c.CreateBranch(ctx, *space, api.CreateBranchRequest{
			Name: pos[0], From: *from, CheckpointID: *checkpoint, TTLDays: int64(*ttl),
		}, randKey("mb-branch-"))
		if err != nil {
			return err
		}
		printJSON(b)
	case "list":
		l, err := c.ListBranches(ctx, *space)
		if err != nil {
			return err
		}
		printJSON(l)
	case "get":
		b, err := c.GetBranch(ctx, *space, pos[0])
		if err != nil {
			return err
		}
		printJSON(b)
	case "rename":
		b, err := c.PatchBranch(ctx, *space, pos[0], api.PatchBranchRequest{Name: pos[1]})
		if err != nil {
			return err
		}
		printJSON(b)
	case "extend":
		b, err := c.PatchBranch(ctx, *space, pos[0], api.PatchBranchRequest{TTLDays: int64(*ttl)})
		if err != nil {
			return err
		}
		printJSON(b)
	case "diff":
		l, err := c.Diff(ctx, *space, pos[0], *path)
		if err != nil {
			return err
		}
		for _, d := range l {
			fmt.Printf("%s %s\n", d.Change, d.Path)
			if d.UnifiedDiff != "" {
				fmt.Println(d.UnifiedDiff)
			}
		}
	case "checkpoint":
		n := *name
		if n == "" {
			n = time.Now().UTC().Format("cp-20060102T150405Z")
		}
		cp, err := c.CreateCheckpoint(ctx, *space, pos[0], n, nil, randKey("mb-cp-"))
		if err != nil {
			return err
		}
		printJSON(cp)
	case "checkpoints":
		l, err := c.ListCheckpoints(ctx, *space, pos[0])
		if err != nil {
			return err
		}
		for i := range l {
			l[i].Git = nil
		}
		printJSON(l)
	case "rollback":
		b, err := c.Rollback(ctx, *space, pos[0], pos[1], randKey("mb-rollback-"))
		if err != nil {
			return err
		}
		printJSON(b)
	case "merge":
		r, err := c.Merge(ctx, *space, pos[0], api.MergeRequest{
			Message: *message, Paths: paths, OnConflict: *onConflict,
		}, randKey("mb-merge-"))
		if err != nil {
			var e *api.Error
			if errors.As(err, &e) && len(e.Raw) > 0 {
				fmt.Fprintln(os.Stderr, logx.Redact(string(e.Raw)))
			}
			return err
		}
		printJSON(r)
	case "abandon":
		return c.AbandonBranch(ctx, *space, pos[0])
	default:
		return usageError{errors.New(branchUsage)}
	}
	return nil
}

// branchOperands is the number of operands each branch subcommand takes.
var branchOperands = map[string]int{
	"create": 1, "list": 0, "get": 1, "rename": 2, "extend": 1, "diff": 1,
	"checkpoint": 1, "checkpoints": 1, "rollback": 2, "merge": 1, "abandon": 1,
}

// checkBranchArgs checks a branch command line before the API key is read, so that a command line that cannot run
// exits with 2 whether or not MIRABASE_API_KEY is set.
func checkBranchArgs(sub string, pos []string, ttl int, message, onConflict string) error {
	n, ok := branchOperands[sub]
	if !ok {
		return usageError{errors.New(branchUsage)}
	}
	// The checks main already made come first, so their messages stay the same; extra operands are checked last.
	if len(pos) < n {
		return usageError{errors.New(branchUsage)}
	}
	switch sub {
	case "extend":
		if ttl <= 0 {
			return usageError{errors.New("--ttl-days is required: the number of days from now until the branch expires")}
		}
	case "merge":
		if message == "" {
			return usageError{errors.New("--message is required")}
		}
		switch onConflict {
		case "abort", "keep_main", "keep_branch":
		default:
			return usageError{fmt.Errorf("--on-conflict must be abort, keep_main or keep_branch, not %q", onConflict)}
		}
	}
	return checkOperands(pos, n, branchUsage)
}

// checkOperands refuses fewer or more than n operands with a usage error.
func checkOperands(pos []string, n int, usage string) error {
	if len(pos) < n {
		return usageError{errors.New(usage)}
	}
	if len(pos) > n {
		return usageError{fmt.Errorf("unexpected argument %q\n\n%s", pos[n], usage)}
	}
	return nil
}

const gitUsage = `Usage:
  mirabase git save [--branch b] [--name n] [--include-ignored] [--dir repo] --space s
  mirabase git restore <checkpoint> <dir> [--branch b] --space s
  mirabase git worktree <checkpoint> <dir> --ref r [--branch b] --space s

Without --branch, save creates a branch and records it in .git/mirabase-branch; later saves extend an incremental chain.
Without --branch, restore and worktree look the checkpoint id up in the Space.
worktree restores the repository to <dir>.base, then runs git worktree add to check out r at <dir>.
The index is not saved separately: after a restore every change is unstaged. Files ignored by .gitignore and .env
files are not saved by default.`

func cmdGit(ctx context.Context, args []string) error {
	if len(args) == 0 {
		return usageError{errors.New(gitUsage)}
	}
	if isHelp(args) {
		fmt.Println(gitUsage)
		return nil
	}
	sub := args[0]
	fs := flag.NewFlagSet("git "+sub, flag.ExitOnError)
	setUsage(fs, gitUsage)
	space := fs.String("space", envDefault("MIRABASE_SPACE"), "Space")
	branch := fs.String("branch", envDefault("MIRABASE_BRANCH"), "branch")
	name := fs.String("name", "", "checkpoint name")
	include := fs.Bool("include-ignored", false, "also save files ignored by .gitignore")
	ref := fs.String("ref", "", "ref to check out in the worktree")
	dir := fs.String("dir", ".", "repository directory")
	pos := parseFlags(fs, args[1:])
	if *space == "" {
		return usageError{errors.New("--space is required")}
	}
	if err := checkGitArgs(sub, pos, *ref); err != nil {
		return err
	}
	c, err := api.FromEnv()
	if err != nil {
		return err
	}
	g := &gitws.Client{API: c, Space: *space, Branch: *branch}
	switch sub {
	case "save":
		rec, err := gitws.RecordPath(ctx, *dir)
		if err != nil {
			return err
		}
		if g.Branch == "" {
			if b, err := os.ReadFile(rec); err == nil {
				g.Branch = strings.TrimSpace(string(b))
			}
		}
		if g.Branch == "" {
			b, err := c.CreateBranch(ctx, *space, api.CreateBranchRequest{
				Name: "git-" + time.Now().UTC().Format("20060102-150405"),
			}, randKey("mb-branch-"))
			if err != nil {
				return err
			}
			g.Branch = b.ID
			logx.Printf("created branch %s (%s)", b.Name, b.ID)
		}
		cp, st, err := g.Save(ctx, *dir, gitws.SaveOptions{Name: *name, IncludeIgnored: *include})
		if err != nil {
			return err
		}
		os.WriteFile(rec, []byte(g.Branch+"\n"), 0o600)
		fmt.Printf("%s\n", cp.ID)
		logx.Printf("saved checkpoint %s: branch %s, HEAD %s, %d bundles in the chain, %d overlay entries",
			cp.ID, g.Branch, st.Head, len(st.Bundles), len(st.Overlay.Entries))
	case "restore":
		st, err := g.Restore(ctx, pos[0], pos[1])
		if err != nil {
			return err
		}
		logx.Printf("restored to %s, HEAD %s, verified", pos[1], st.Head)
	case "worktree":
		base, err := g.Worktree(ctx, pos[0], pos[1], *ref)
		if err != nil {
			return err
		}
		logx.Printf("restored to %s; %s checked out at %s", base, *ref, pos[1])
	default:
		return usageError{errors.New(gitUsage)}
	}
	return nil
}

// checkGitArgs checks a git command line before the API key is read.
func checkGitArgs(sub string, pos []string, ref string) error {
	switch sub {
	case "save":
		return checkOperands(pos, 0, gitUsage)
	// restore and worktree already refused any other number of operands with the usage; that message stays.
	case "restore":
		if len(pos) != 2 {
			return usageError{errors.New(gitUsage)}
		}
		return nil
	case "worktree":
		if len(pos) != 2 || ref == "" {
			return usageError{errors.New(gitUsage)}
		}
		return nil
	}
	return usageError{errors.New(gitUsage)}
}
