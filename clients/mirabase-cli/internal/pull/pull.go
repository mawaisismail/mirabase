// Package pull downloads main, or a directory of it, into a local directory without creating a branch. It only reads
// from the server, so a key that cannot write is enough.
//
// What decides whether a file is downloaded again is the manifest, ManifestName in the directory: for each file the
// ETag of the version that was downloaded, and the size and modification time of the local copy as it was written.
//   - The local copy still has that size and time: it is skipped when the server still reports that ETag, and
//     downloaded again when the server has a new version.
//   - The local copy is gone: it is downloaded again.
//   - The local copy has another size or time, or was not written by pull at all: it is a local change. It is kept
//     and reported, and only Force overwrites it.
//
// The tree's size cannot serve instead: an ETag names a version, not the content, so it cannot be computed from the
// local file, and with --text the local file is not the size the tree reports.
//
// Files are written to a temporary name beside the target and renamed into place. Every local path is opened through
// os.Root, so neither a server path nor a symbolic link in the directory can make a write land outside it. Nothing is
// deleted: a file removed on the server stays on disk, and is only dropped from the manifest.
package pull

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os"
	"path"
	"path/filepath"
	"slices"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/mirabase/mirabase/clients/mirabase-cli/internal/api"
	"github.com/mirabase/mirabase/clients/mirabase-cli/internal/confine"
	"github.com/mirabase/mirabase/clients/mirabase-cli/internal/pathkey"
)

// ManifestName is the file in the pulled directory that records what was downloaded.
const ManifestName = ".mirabase-pull.json"

// Jobs: the default and the largest number of files downloaded at once. The largest stays within the connections the
// API client keeps open per host, so every worker reuses one.
const (
	DefaultJobs = 6
	MaxJobs     = 16
)

const (
	tmpPrefix = ".mirabase-pull-"
	tmpSuffix = ".tmp"
)

// checkpointEvery is how many downloads pass between two saves of the manifest during a run.
const checkpointEvery = 20

// Options describes one pull.
type Options struct {
	Space string
	// Path is the directory (or file) of main to pull; empty or "/" is the whole Space. Its content lands directly in
	// Dir: /docs/a.md pulled with Path /docs is Dir/a.md.
	Path string
	Dir  string
	// Text downloads each file's text view instead of its bytes. A file whose media type is not text/* is saved with
	// .txt added to its name.
	Text bool
	// Force overwrites files that were changed in Dir, or were there before pull wrote them.
	Force bool
	// DryRun checks what pull would download without downloading file content, creating directories, changing files,
	// or writing the manifest.
	DryRun bool
	Jobs   int
	// Log receives one line per file that failed, was skipped or was kept.
	Log func(format string, args ...any)
}

// Result counts what one pull did, or on a dry run what it would do.
type Result struct {
	Downloaded int
	Unchanged  int
	Failed     int
	// WouldDownload: on a dry run, server paths of files that would be downloaded, in path order.
	WouldDownload []string
	// Kept: server paths of files left as they are in Dir because they were modified locally, in path order.
	Kept []string
	// Skipped: entries that are neither a file nor a directory, and with Text, files that have no text view.
	Skipped int
	// Gone: files pulled earlier that the server no longer lists. They are left on disk.
	Gone int
}

type entry struct {
	ETag  string `json:"etag"`
	Size  int64  `json:"size"`
	MTime int64  `json:"mtime_ns"`
}

type manifest struct {
	Version int              `json:"version"`
	APIURL  string           `json:"api_url"`
	Space   string           `json:"space"`
	Path    string           `json:"path"`
	Text    bool             `json:"text"`
	Files   map[string]entry `json:"files"`
}

// CleanPath turns a path argument into the form the server takes: a leading slash, no trailing one.
func CleanPath(p string) string {
	p = strings.TrimRight(strings.TrimSpace(p), "/")
	if p == "" {
		return "/"
	}
	if !strings.HasPrefix(p, "/") {
		p = "/" + p
	}
	return p
}

// localPath maps a server path to a slash-separated path relative to the directory, or reports why it cannot be
// written there.
func localPath(base string, n api.TreeNode, text bool) (string, error) {
	if !strings.HasPrefix(n.Path, "/") || !pathkey.Within(n.Path, base) {
		return "", errors.New("the server returned a path outside the directory that was asked for")
	}
	var rel string
	switch {
	case n.Path == base:
		// Path names a file: it lands in the directory under its own name.
		rel = path.Base(n.Path)
	case base == "/":
		rel = n.Path[1:]
	default:
		rel = n.Path[len(base)+1:]
	}
	for _, name := range strings.Split(rel, "/") {
		if pathkey.ValidateName(name) != nil {
			return "", errors.New("the name cannot be used as a local file name")
		}
		// Compared by key: on a file system that ignores case, .Mirabase-Pull-x.TMP is one of pull's own files.
		if k := pathkey.Key(name); strings.HasPrefix(k, pathkey.Key(tmpPrefix)) && strings.HasSuffix(k, pathkey.Key(tmpSuffix)) {
			return "", errors.New("names of this form are used by pull itself for files being downloaded")
		}
	}
	if text && n.Kind == "file" && !strings.HasPrefix(n.MediaType, "text/") {
		rel += ".txt"
	}
	if pathkey.Key(rel) == pathkey.Key(ManifestName) {
		return "", fmt.Errorf("the name %s is used by pull itself", ManifestName)
	}
	return rel, nil
}

// Run pulls o.Path of main into o.Dir, or with o.DryRun checks what it would download without writing anything.
// The error is for a pull that could not run at all (the listing failed, the directory belongs to another pull);
// files that failed one by one are counted in Result.Failed.
func Run(ctx context.Context, c *api.Client, o Options) (Result, error) {
	var res Result
	logf := o.Log
	if logf == nil {
		logf = func(string, ...any) {}
	}
	base := CleanPath(o.Path)
	jobs := o.Jobs
	if jobs <= 0 {
		jobs = DefaultJobs
	}
	jobs = min(jobs, MaxJobs)
	// An existing directory is checked before the server is asked; a new one is created only once the listing worked,
	// so a mistyped path leaves nothing behind.
	old := &manifest{Files: map[string]entry{}}
	var root *os.Root
	if _, err := os.Stat(o.Dir); err == nil {
		if root, err = os.OpenRoot(o.Dir); err != nil {
			return res, err
		}
		defer root.Close()
		if old, err = loadManifest(root, c.BaseURL, o.Space, base, o.Text); err != nil {
			return res, err
		}
	} else if !errors.Is(err, fs.ErrNotExist) {
		return res, err
	} else if o.DryRun {
		// Stat also reports a dangling link as missing, but MkdirAll cannot create it.
		for dir := filepath.Clean(o.Dir); ; dir = filepath.Dir(dir) {
			_, err := os.Lstat(dir)
			if err == nil {
				if _, err := os.Stat(dir); err != nil {
					return res, err
				}
				break
			}
			if !errors.Is(err, fs.ErrNotExist) || filepath.Dir(dir) == dir {
				return res, err
			}
		}
	}
	nodes, err := c.ListDir(ctx, o.Space, base, true)
	if err != nil {
		return res, err
	}
	if root == nil && !o.DryRun {
		if err := os.MkdirAll(o.Dir, 0o755); err != nil {
			return res, err
		}
		if root, err = os.OpenRoot(o.Dir); err != nil {
			return res, err
		}
		defer root.Close()
	}
	// Directories first and parents before children; files in path order, so the output is the same on every run.
	sort.Slice(nodes, func(a, b int) bool { return nodes[a].Path < nodes[b].Path })

	next := &manifest{Version: 1, APIURL: c.BaseURL, Space: o.Space, Path: base, Text: o.Text, Files: map[string]entry{}}
	type job struct {
		node api.TreeNode
		rel  string
	}
	var files []job
	// taken: the local name of every file to download, by key, with the server path that got it. Two server paths can
	// ask for one local name: with --text, /a.pdf and /a.pdf.txt are both a.pdf.txt. The first in path order has it.
	taken := map[string]string{}
	for _, n := range nodes {
		shown := pathkey.Display(n.Path)
		if n.Kind != "file" && n.Kind != "dir" {
			res.Skipped++
			logf("skipped %s: a %s is not downloaded", shown, pathkey.Display(n.Kind))
			continue
		}
		rel, err := localPath(base, n, o.Text)
		if err != nil {
			res.Failed++
			logf("failed %s: %v", shown, err)
			continue
		}
		// Git runs commands that its directory names, so that one is never written.
		if names := strings.Split(rel, "/"); slices.ContainsFunc(names, pathkey.IsDotGit) {
			res.Skipped++
			if pathkey.IsDotGit(names[len(names)-1]) {
				logf("skipped %s: Git's own data is not downloaded", shown)
			}
			continue
		}
		if n.Kind == "dir" {
			var err error
			if o.DryRun {
				err = checkDirPath(root, rel)
			} else {
				err = confine.MkdirAll(root, rel)
			}
			if err != nil {
				res.Failed++
				logf("failed %s: %v", shown, localError(err, o.Dir))
			}
			continue
		}
		if other, dup := taken[pathkey.Key(rel)]; dup {
			res.Failed++
			if prev, known := old.Files[rel]; known {
				next.Files[rel] = prev
			}
			logf("failed %s: name collision with %s: both would be saved as %s; pull one of them on its own with --path", shown, pathkey.Display(other), rel)
			continue
		}
		taken[pathkey.Key(rel)] = n.Path
		files = append(files, job{n, rel})
	}

	var mu sync.Mutex
	var wg sync.WaitGroup
	queue := make(chan job)
	for range jobs {
		wg.Go(func() {
			for j := range queue {
				prev, known := old.Files[j.rel]
				switch state := localState(root, j.rel, prev, known); {
				case state == localClean && j.node.ETag != "" && prev.ETag == j.node.ETag:
					mu.Lock()
					res.Unchanged++
					next.Files[j.rel] = prev
					mu.Unlock()
					continue
				case state == localModified && !o.Force:
					mu.Lock()
					res.Kept = append(res.Kept, j.node.Path)
					if known {
						// The entry stays as it was, so the copy still counts as modified on the next run.
						next.Files[j.rel] = prev
					}
					logf("kept %s: modified locally; --force overwrites it with the server's version", pathkey.Display(j.node.Path))
					mu.Unlock()
					continue
				}
				if o.DryRun {
					if err := checkDryRunFile(root, j.rel); err != nil {
						mu.Lock()
						res.Failed++
						logf("failed %s: %v", pathkey.Display(j.node.Path), localError(err, o.Dir))
						mu.Unlock()
						continue
					}
					mu.Lock()
					res.Downloaded++
					res.WouldDownload = append(res.WouldDownload, j.node.Path)
					mu.Unlock()
					continue
				}
				e, err := fetch(ctx, c, root, o, j.node, j.rel)
				mu.Lock()
				switch {
				case err == nil:
					res.Downloaded++
					next.Files[j.rel] = e
					// Saved as the run goes, so that a run that is killed has recorded all but its last few files. A file
					// on disk without an entry cannot be recognised afterwards (an ETag names a version, it is not a
					// hash of the bytes) and the next run keeps it as modified locally. A failed save here is not an
					// error: the save at the end is the one that counts.
					if res.Downloaded%checkpointEvery == 0 {
						saveManifest(root, checkpoint(old, next))
					}
				case o.Text && api.CodeOf(err) == "view_not_available":
					res.Skipped++
					logf("skipped %s: it has no text view; pull without --text for its bytes", pathkey.Display(j.node.Path))
				default:
					res.Failed++
					if known {
						// The copy from an earlier run is still what the manifest says it is.
						next.Files[j.rel] = prev
					}
					logf("failed %s: %v", pathkey.Display(j.node.Path), localError(err, o.Dir))
				}
				mu.Unlock()
			}
		})
	}
	var unsent []job
dispatch:
	for i, j := range files {
		if ctx.Err() != nil {
			unsent = files[i:]
			break
		}
		select {
		case queue <- j:
		case <-ctx.Done():
			unsent = files[i:]
			break dispatch
		}
	}
	close(queue)
	wg.Wait()
	// Count unsent files after workers exit so res and next.Files are never touched concurrently.
	for _, j := range unsent {
		res.Failed++
		if prev, known := old.Files[j.rel]; known {
			next.Files[j.rel] = prev
		}
	}

	listed := map[string]bool{}
	for _, j := range files {
		listed[j.rel] = true
	}
	for rel := range old.Files {
		if !listed[rel] {
			res.Gone++
		}
	}
	sort.Strings(res.Kept)
	sort.Strings(res.WouldDownload)
	if !o.DryRun {
		if err := saveManifest(root, next); err != nil {
			return res, fmt.Errorf("write %s: %w", ManifestName, err)
		}
	}
	return res, ctx.Err()
}

const (
	localMissing  = iota // nothing at the path: download
	localClean           // the copy pull wrote, untouched
	localModified        // edited since, or not written by pull
)

// localState compares what is at the local path with what the manifest says pull wrote there.
func localState(root *os.Root, rel string, prev entry, known bool) int {
	if root == nil {
		return localMissing
	}
	fi, err := root.Lstat(filepath.FromSlash(rel))
	switch {
	case err != nil:
		return localMissing
	case known && fi.Mode().IsRegular() && fi.Size() == prev.Size && fi.ModTime().UnixNano() == prev.MTime:
		return localClean
	}
	return localModified
}

// checkDirPath reports whether rel (a slash-separated directory path below root) can be created or used as a
// directory without traversing a symlink or colliding with an existing non-directory.
func checkDirPath(root *os.Root, rel string) error {
	rel = strings.TrimSuffix(rel, "/")
	if root == nil || rel == "." || rel == "" {
		return nil
	}
	for i := 0; i <= len(rel); i++ {
		if i < len(rel) && rel[i] != '/' {
			continue
		}
		prefix := rel[:i]
		fi, err := root.Lstat(filepath.FromSlash(prefix))
		if errors.Is(err, fs.ErrNotExist) {
			return nil
		}
		if err != nil {
			return err
		}
		if fi.Mode()&os.ModeSymlink != 0 {
			return fmt.Errorf("%w %q", confine.ErrSymlink, prefix)
		}
		if !fi.IsDir() {
			return fmt.Errorf("%s exists and is not a directory", prefix)
		}
	}
	return nil
}

// checkDryRunFile reports whether a downloaded file could be placed at rel below root without traversing a symlink,
// passing through a non-directory parent, or trying to replace an existing directory.
func checkDryRunFile(root *os.Root, rel string) error {
	if root == nil {
		return nil
	}
	if err := checkDirPath(root, path.Dir(rel)); err != nil {
		return err
	}
	fi, err := root.Lstat(filepath.FromSlash(rel))
	if errors.Is(err, fs.ErrNotExist) {
		return nil
	}
	if err != nil {
		return err
	}
	if fi.IsDir() {
		return fmt.Errorf("%s is a directory", rel)
	}
	return nil
}

// fetch downloads one file, retrying a failure that a wait can fix.
func fetch(ctx context.Context, c *api.Client, root *os.Root, o Options, n api.TreeNode, rel string) (entry, error) {
	const tries = 3
	var last error
	for i := range tries {
		if i > 0 {
			wait, ok := api.RetryWait(last, time.Duration(i)*500*time.Millisecond)
			if !ok {
				break
			}
			select {
			case <-ctx.Done():
				return entry{}, ctx.Err()
			case <-time.After(wait):
			}
		}
		e, err := fetchOnce(ctx, c, root, o, n, rel)
		if err == nil {
			return e, nil
		}
		last = err
		// A failure on the local disk (a path that cannot be created, a rename) is not fixed by asking the server again.
		var local *fs.PathError
		var link *os.LinkError
		if errors.As(err, &local) || errors.As(err, &link) || errors.Is(err, confine.ErrSymlink) || !api.Retryable(err) {
			break
		}
	}
	return entry{}, last
}

func fetchOnce(ctx context.Context, c *api.Client, root *os.Root, o Options, n api.TreeNode, rel string) (entry, error) {
	var body io.Reader
	etag := n.ETag
	length := int64(-1)
	if o.Text {
		text, e, err := c.GetFileText(ctx, o.Space, n.Path)
		if err != nil {
			return entry{}, err
		}
		if e != "" {
			etag = e
		}
		body = strings.NewReader(text)
	} else {
		r, err := c.GetFile(ctx, o.Space, n.Path, api.GetOptions{})
		if err != nil {
			return entry{}, err
		}
		// Read to the end and closed, so the connection goes back to the pool for the next file.
		defer r.Body.Close()
		if r.ETag != "" {
			etag = r.ETag
		}
		body, length = r.Body, r.Length
	}
	local := filepath.FromSlash(rel)
	dir := filepath.Dir(local)
	if err := confine.MkdirAll(root, path.Dir(rel)); err != nil {
		return entry{}, err
	}
	tmp := filepath.Join(dir, tmpName())
	f, err := root.OpenFile(tmp, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0o644)
	if err != nil {
		return entry{}, err
	}
	written, err := io.Copy(f, body)
	if cerr := f.Close(); err == nil {
		err = cerr
	}
	if err == nil && length >= 0 && written != length {
		err = fmt.Errorf("the download ended after %d of %d bytes", written, length)
	}
	if err == nil {
		err = root.Rename(tmp, local)
	}
	if err != nil {
		root.Remove(tmp)
		return entry{}, err
	}
	fi, err := root.Lstat(local)
	if err != nil {
		return entry{}, err
	}
	return entry{ETag: etag, Size: fi.Size(), MTime: fi.ModTime().UnixNano()}, nil
}

func tmpName() string {
	b := make([]byte, 6)
	if _, err := rand.Read(b); err != nil {
		panic(err)
	}
	return tmpPrefix + hex.EncodeToString(b) + tmpSuffix
}

// localError explains the local failures that need explaining: a link in the directory is not followed.
func localError(err error, dir string) error {
	if errors.Is(err, confine.ErrSymlink) {
		return fmt.Errorf("the path %w in %s; remove the link and run pull again", err, dir)
	}
	if strings.Contains(err.Error(), "path escapes from parent") {
		return fmt.Errorf("a symbolic link in %s leads out of it; remove the link and run pull again", dir)
	}
	return err
}

// loadManifest reads the manifest, or returns an empty one. A manifest of another source is an error: mixing two
// sources in one directory would leave files that neither pull accounts for.
func loadManifest(root *os.Root, apiURL, space, base string, text bool) (*manifest, error) {
	empty := &manifest{Files: map[string]entry{}}
	b, err := root.ReadFile(ManifestName)
	if errors.Is(err, fs.ErrNotExist) {
		return empty, nil
	}
	if err != nil {
		return nil, fmt.Errorf("read %s: %w", ManifestName, localError(err, root.Name()))
	}
	var m manifest
	if json.Unmarshal(b, &m) != nil || m.Version < 1 {
		// Not a manifest this code can read: nothing is known about the files. Those already in the directory are then
		// kept as modified locally until --force, and only missing ones are downloaded.
		return empty, nil
	}
	if m.Version > 1 {
		// Written by a newer release: saving over it would lose what that release recorded.
		return nil, fmt.Errorf("%s in %s was written by a newer mirabase (manifest version %d; this one reads version 1); update mirabase, or pull into another directory",
			ManifestName, root.Name(), m.Version)
	}
	if m.APIURL != apiURL || m.Space != space || m.Path != base || m.Text != text {
		was := fmt.Sprintf("%s of Space %s", m.Path, m.Space)
		if m.Text {
			was += " as text"
		}
		if m.APIURL != apiURL {
			was += " from another server"
		}
		return nil, fmt.Errorf("%s already holds a pull of %s (%s); pull into another directory, or delete %s there to start over",
			root.Name(), was, ManifestName, ManifestName)
	}
	if m.Files == nil {
		m.Files = map[string]entry{}
	}
	return &m, nil
}

// checkpoint is the manifest to save in the middle of a run: what this run has recorded so far, and for every file it
// has not reached yet, what the last run recorded.
func checkpoint(old, next *manifest) *manifest {
	m := *next
	m.Files = make(map[string]entry, len(old.Files)+len(next.Files))
	for rel, e := range old.Files {
		m.Files[rel] = e
	}
	for rel, e := range next.Files {
		m.Files[rel] = e
	}
	return &m
}

func saveManifest(root *os.Root, m *manifest) error {
	b, err := json.MarshalIndent(m, "", "  ")
	if err != nil {
		return err
	}
	tmp := tmpName()
	if err := root.WriteFile(tmp, append(b, '\n'), 0o644); err != nil {
		return err
	}
	if err := root.Rename(tmp, ManifestName); err != nil {
		root.Remove(tmp)
		return err
	}
	return nil
}
