package main

import (
	"context"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"

	"github.com/mirabase/mirabase/clients/mirabase-cli/internal/api"
	"github.com/mirabase/mirabase/clients/mirabase-cli/internal/logx"
	"github.com/mirabase/mirabase/clients/mirabase-cli/internal/pathkey"
	"github.com/mirabase/mirabase/clients/mirabase-cli/internal/pull"
	"github.com/mirabase/mirabase/clients/mirabase-cli/internal/workspace"
)

// ls, cat and pull read main directly. They create no branch and write nothing to the server, so a key that can only
// read is enough, and they keep no state outside the directory pull writes to.

const spaceHelp = "Space id, ext:<id> or default (env MIRABASE_SPACE)"

// readError adds what to try next to a 404: a key limited to a folder gets 404 for everything above that folder.
func readError(err error, space, path string) error {
	if api.StatusOf(err) != 404 {
		return err
	}
	return fmt.Errorf("%s was not found in Space %s: check the path with mirabase ls; a key limited to one folder cannot read above it, so name that folder (%w)", path, space, err)
}

type lsOpts struct {
	space, path           string
	recursive, long, json bool
}

func runLs(ctx context.Context, c *api.Client, w io.Writer, o lsOpts) error {
	nodes, err := c.ListDir(ctx, o.space, o.path, o.recursive)
	if err != nil {
		return readError(err, o.space, o.path)
	}
	// A recursive listing arrives in no particular order.
	sort.Slice(nodes, func(a, b int) bool { return nodes[a].Path < nodes[b].Path })
	enc := json.NewEncoder(w)
	enc.SetEscapeHTML(false)
	for _, n := range nodes {
		name := n.Path
		if n.Kind == "dir" {
			name += "/"
		}
		// A name is the server's text: printed as it is unless it holds control characters. --json escapes them itself.
		name = pathkey.Display(name)
		switch {
		case o.json:
			if err := enc.Encode(n); err != nil {
				return err
			}
		case o.long:
			size := "-"
			if n.Size != nil {
				size = fmt.Sprint(*n.Size)
			}
			fmt.Fprintf(w, "%12s  %-20s  %s\n", size, modifiedOf(n), name)
		default:
			fmt.Fprintln(w, name)
		}
	}
	return nil
}

// modifiedOf is when a file's content last changed (a directory: when it was last updated), in UTC to the second.
func modifiedOf(n api.TreeNode) string {
	raw := n.ModifiedAt
	if raw == "" {
		raw = n.UpdatedAt
	}
	t, err := time.Parse(time.RFC3339Nano, raw)
	if err != nil {
		return raw
	}
	return t.UTC().Format("2006-01-02T15:04:05Z")
}

const lsUsage = "Usage: mirabase ls [path] --space s [-R|--recursive] [--long] [--json]"

func cmdLs(ctx context.Context, args []string) error {
	fs := flag.NewFlagSet("ls", flag.ExitOnError)
	o := lsOpts{}
	fs.StringVar(&o.space, "space", envDefault("MIRABASE_SPACE"), spaceHelp)
	fs.BoolVar(&o.recursive, "R", false, "list everything below the path, not only its direct children")
	fs.BoolVar(&o.recursive, "recursive", false, "the same as -R")
	fs.BoolVar(&o.long, "long", false, "add the size in bytes and the modification time (UTC) before each path")
	fs.BoolVar(&o.json, "json", false, "print one JSON object per line, with every field the server returns")
	setUsage(fs, lsUsage+"\n\nList a directory of main (the root without a path). No branch is created; a read-only key is enough.\nOne path per line, directories with a trailing slash. Examples:\n  mirabase ls --space default\n  mirabase ls /notes --space default -R --long")
	pos := parseFlags(fs, args)
	if len(pos) > 1 {
		return usageError{fmt.Errorf("%s\nunexpected argument %q: ls takes one path", lsUsage, pos[1])}
	}
	if o.space == "" {
		return usageError{errors.New(lsUsage + "\n--space (or MIRABASE_SPACE) is required")}
	}
	o.path = "/"
	if len(pos) == 1 {
		o.path = pull.CleanPath(pos[0])
	}
	c, err := api.FromEnv()
	if err != nil {
		return err
	}
	return runLs(ctx, c, os.Stdout, o)
}

type catOpts struct {
	space, path string
	text        bool
	// offset is -1 and maxChars 0 when the flag was not given.
	offset, maxChars int
}

// runCat writes the file to w. A part of a text that is not its end is followed by one line on errw saying how to
// read on, so that w holds nothing but the text.
func runCat(ctx context.Context, c *api.Client, w, errw io.Writer, o catOpts) error {
	windowed := o.offset >= 0 || o.maxChars != 0
	switch {
	case windowed && !o.text:
		return errors.New("--offset and --max-chars read a part of the text: add --text")
	case o.offset > api.TextMaxOffset:
		return fmt.Errorf("--offset must be from 0 to %d", api.TextMaxOffset)
	case o.maxChars < 0 || o.maxChars > api.TextMaxChars:
		return fmt.Errorf("--max-chars must be from 1 to %d", api.TextMaxChars)
	}
	if !o.text {
		r, err := c.GetFile(ctx, o.space, o.path, api.GetOptions{})
		if err != nil {
			return readError(err, o.space, o.path)
		}
		defer r.Body.Close()
		_, err = io.Copy(w, r.Body)
		return err
	}
	var offset, maxChars *int
	if o.offset >= 0 {
		offset = &o.offset
	}
	if o.maxChars > 0 {
		maxChars = &o.maxChars
	}
	v, err := c.GetFileTextWindow(ctx, o.space, o.path, offset, maxChars)
	if err != nil {
		return readError(err, o.space, o.path)
	}
	if _, err := io.WriteString(w, v.Text); err != nil {
		return err
	}
	if cw := v.Window; cw != nil && cw.Truncated {
		fmt.Fprintf(errw, "truncated: %d of %d characters; continue with --offset %d\n", cw.ReturnedChars, cw.TotalChars, cw.NextOffset)
	}
	return nil
}

const catUsage = "Usage: mirabase cat <path> --space s [--text [--offset N] [--max-chars N]]"

// usageError is a command line that cannot be run as written. The process exits with 2, as for an unknown flag.
type usageError struct{ error }

// parseCat reads cat's command line. --offset and --max-chars are checked when given, whatever their value: 0 is a
// value like any other, not "not given".
func parseCat(args []string) (catOpts, error) {
	fs := flag.NewFlagSet("cat", flag.ExitOnError)
	o := catOpts{}
	fs.StringVar(&o.space, "space", envDefault("MIRABASE_SPACE"), spaceHelp)
	fs.BoolVar(&o.text, "text", false, "write the file's text (the extracted text of a PDF or an image) instead of its bytes")
	fs.IntVar(&o.offset, "offset", -1, fmt.Sprintf("with --text: start at this character, 0 to %d; alone it reads up to 16000 characters", api.TextMaxOffset))
	fs.IntVar(&o.maxChars, "max-chars", 0, fmt.Sprintf("with --text: write at most this many characters, 1 to %d", api.TextMaxChars))
	setUsage(fs, catUsage+"\n\nWrite a file of main to standard output. No branch is created; a read-only key is enough.\nA long text can be read in parts: when more follows, one line on standard error gives the --offset to continue\nwith. Characters are Unicode code points. Examples:\n  mirabase cat /notes/plan.md --space default > plan.md\n  mirabase cat /reports/annual.pdf --space default --text --max-chars 16000")
	pos := parseFlags(fs, args)
	if len(pos) != 1 || o.space == "" {
		return o, usageError{errors.New(catUsage + "\n<path> and --space (or MIRABASE_SPACE) are required")}
	}
	var err error
	fs.Visit(func(f *flag.Flag) {
		switch {
		case err != nil:
		case (f.Name == "offset" || f.Name == "max-chars") && !o.text:
			err = errors.New("--offset and --max-chars read a part of the text: add --text")
		case f.Name == "offset" && (o.offset < 0 || o.offset > api.TextMaxOffset):
			err = fmt.Errorf("--offset must be from 0 to %d", api.TextMaxOffset)
		case f.Name == "max-chars" && (o.maxChars < 1 || o.maxChars > api.TextMaxChars):
			err = fmt.Errorf("--max-chars must be from 1 to %d", api.TextMaxChars)
		}
	})
	if err != nil {
		return o, usageError{err}
	}
	o.path = pull.CleanPath(pos[0])
	return o, nil
}

func cmdCat(ctx context.Context, args []string) error {
	o, err := parseCat(args)
	if err != nil {
		return err
	}
	c, err := api.FromEnv()
	if err != nil {
		return err
	}
	return runCat(ctx, c, os.Stdout, os.Stderr, o)
}

const pullUsage = "Usage: mirabase pull <dir> --space s [--path /sub] [--text] [--force] [--dry-run] [--jobs N] [--json]"

const keptStatus = "kept (modified locally)"

const dryRunTextNote = "With --text, files without a text version are only found during the real run and may be skipped then."

type pullFlags struct {
	space, path         string
	text, force, dryRun bool
	jobs                int
	asJSON              bool
}

func newPullFlagSet(o *pullFlags) *flag.FlagSet {
	fs := flag.NewFlagSet("pull", flag.ExitOnError)
	fs.StringVar(&o.space, "space", envDefault("MIRABASE_SPACE"), spaceHelp)
	fs.StringVar(&o.path, "path", "/", "directory (or file) of the Space to download; its content lands directly in <dir>")
	fs.BoolVar(&o.text, "text", false, "download each file's text instead of its bytes; a file that is not text is saved as <name>.txt")
	fs.BoolVar(&o.force, "force", false, "overwrite files that were modified in <dir> with the server's versions")
	fs.BoolVar(&o.dryRun, "dry-run", false, "list the files that would be downloaded and write nothing")
	fs.IntVar(&o.jobs, "jobs", pull.DefaultJobs, fmt.Sprintf("files downloaded at once, 1 to %d", pull.MaxJobs))
	fs.BoolVar(&o.asJSON, "json", false, "print the summary as one JSON object, with the path of every kept file (and every file to download on --dry-run)")
	setUsage(fs, pullUsage+"\n\nDownload main, or one directory of it, into <dir>. No branch is created and nothing is uploaded; a read-only\nkey is enough. Running it again downloads only what changed on the server or was deleted in <dir>;\n"+pull.ManifestName+" in <dir> records what was downloaded. A file you modified in <dir> is not overwritten: it is\nreported as "+keptStatus+" until you pass --force. Files removed on the server are left in <dir>.\nA .git folder or file of the Space is not downloaded. With --dry-run, list what would be downloaded without\nwriting anything.\nTo edit and upload, use mirabase sync in another directory. Example:\n  mirabase pull ./notes --space default --path /notes")
	return fs
}

func cmdPull(ctx context.Context, args []string) (int, error) { return runPull(ctx, os.Stdout, args) }

func runPull(ctx context.Context, w io.Writer, args []string) (int, error) {
	var o pullFlags
	fs := newPullFlagSet(&o)
	pos := parseFlags(fs, args)
	if len(pos) != 1 || o.space == "" {
		return 2, errors.New(pullUsage + "\n<dir> and --space (or MIRABASE_SPACE) are required")
	}
	if o.jobs < 1 || o.jobs > pull.MaxJobs {
		return 2, fmt.Errorf("--jobs must be between 1 and %d", pull.MaxJobs)
	}
	dir := pos[0]
	if err := refuseWorkspaceDir(dir); err != nil {
		return 1, err
	}
	c, err := api.FromEnv()
	if err != nil {
		return 1, err
	}
	from := pull.CleanPath(o.path)
	res, err := pull.Run(ctx, c, pull.Options{Space: o.space, Path: from, Dir: dir, Text: o.text, Force: o.force, DryRun: o.dryRun, Jobs: o.jobs, Log: logx.Printf})
	if err != nil && res.Downloaded+res.Unchanged+res.Failed+res.Skipped+len(res.Kept) == 0 {
		return 1, readError(err, o.space, from)
	}
	if o.asJSON {
		type keptFile struct {
			Path   string `json:"path"`
			Status string `json:"status"`
		}
		kept := make([]keptFile, 0, len(res.Kept))
		for _, p := range res.Kept {
			kept = append(kept, keptFile{p, keptStatus})
		}
		var files *[]string
		var note string
		if o.dryRun {
			list := make([]string, len(res.WouldDownload))
			copy(list, res.WouldDownload)
			files = &list
			if o.text {
				note = dryRunTextNote
			}
		}
		enc := json.NewEncoder(w)
		enc.SetEscapeHTML(false)
		enc.Encode(struct {
			Space      string     `json:"space"`
			Path       string     `json:"path"`
			Dir        string     `json:"dir"`
			DryRun     bool       `json:"dry_run,omitempty"`
			Downloaded int        `json:"downloaded"`
			Unchanged  int        `json:"unchanged"`
			Kept       []keptFile `json:"kept"`
			Failed     int        `json:"failed"`
			Skipped    int        `json:"skipped"`
			Gone       int        `json:"gone"`
			Files      *[]string  `json:"files,omitempty"`
			Note       string     `json:"note,omitempty"`
		}{
			Space:      o.space,
			Path:       from,
			Dir:        dir,
			DryRun:     o.dryRun,
			Downloaded: res.Downloaded,
			Unchanged:  res.Unchanged,
			Kept:       kept,
			Failed:     res.Failed,
			Skipped:    res.Skipped,
			Gone:       res.Gone,
			Files:      files,
			Note:       note,
		})
	} else {
		action := "downloaded"
		if o.dryRun {
			action = "to download"
			for _, p := range res.WouldDownload {
				fmt.Fprintf(w, "would download %s\n", pathkey.Display(p))
			}
		}
		summary := fmt.Sprintf("%s of Space %s -> %s: %d %s, %d unchanged, %d %s, %d failed", from, o.space, dir,
			res.Downloaded, action, res.Unchanged, len(res.Kept), keptStatus, res.Failed)
		if res.Skipped > 0 {
			summary += fmt.Sprintf(", %d skipped", res.Skipped)
		}
		if o.dryRun {
			summary += " (dry run; nothing was written)"
		}
		fmt.Fprintln(w, summary)
		if o.dryRun && o.text {
			fmt.Fprintln(w, dryRunTextNote)
		}
	}
	if res.Gone > 0 {
		logx.Printf("%d files pulled earlier are no longer on the server; they were left in %s", res.Gone, dir)
	}
	if err != nil {
		return 1, err
	}
	if res.Failed > 0 {
		if o.dryRun {
			return 1, fmt.Errorf("%d files could not be downloaded; the reasons are above", res.Failed)
		}
		return 1, fmt.Errorf("%d files were not downloaded; the reasons are above. Run the same command again to retry only those", res.Failed)
	}
	return 0, nil
}

// refuseWorkspaceDir keeps pull out of a directory that sync or mount uses: sync would upload the pulled files and
// the manifest to its branch as if they were new local work.
func refuseWorkspaceDir(dir string) error {
	abs, err := filepath.Abs(dir)
	if err != nil {
		return err
	}
	root, err := workspace.StateRoot()
	if err != nil {
		return nil
	}
	states, _ := workspace.ListStates(root)
	for _, sd := range states {
		m, err := workspace.LoadMeta(sd)
		if err != nil {
			continue
		}
		if abs == m.Dir || strings.HasPrefix(abs, m.Dir+string(filepath.Separator)) {
			return fmt.Errorf("%s is used by mirabase %s (branch %s), which would upload the pulled files; pull into another directory", m.Dir, m.Mode, m.Branch)
		}
	}
	return nil
}
