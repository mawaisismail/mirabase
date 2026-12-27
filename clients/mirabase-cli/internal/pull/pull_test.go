package pull

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/mirabase/mirabase/clients/mirabase-cli/internal/api"
	"github.com/mirabase/mirabase/clients/mirabase-cli/test/fakeserver"
)

type rig struct {
	c     *api.Client
	ctx   context.Context
	conns atomic.Int64
	mu    sync.Mutex
	// reads counts GET /files requests by path; refuse makes one path answer 404.
	reads  map[string]int
	refuse string
	// retryAfter, when set, makes the refused path answer 503 with this Retry-After instead of 404.
	retryAfter string
	logs       []string
	// onRead is called with the number of GET /files requests so far, before each is answered.
	onRead func(n int)
}

func setup(t *testing.T) *rig {
	t.Helper()
	r := &rig{ctx: context.Background(), reads: map[string]int{}}
	fake := fakeserver.New(fakeserver.Options{Key: "k"})
	srv := httptest.NewUnstartedServer(http.HandlerFunc(func(w http.ResponseWriter, req *http.Request) {
		if req.Method == http.MethodGet && strings.HasSuffix(req.URL.Path, "/files") {
			p := req.URL.Query().Get("path")
			r.mu.Lock()
			r.reads[p]++
			refused := p == r.refuse
			retryAfter := r.retryAfter
			total, hook := 0, r.onRead
			for _, c := range r.reads {
				total += c
			}
			r.mu.Unlock()
			if hook != nil {
				hook(total)
			}
			if refused && retryAfter != "" {
				w.Header().Set("Content-Type", "application/json")
				w.Header().Set("Retry-After", retryAfter)
				w.WriteHeader(503)
				w.Write([]byte(`{"error":{"code":"unavailable","status":503,"message":"try later","request_id":"req_t"}}`))
				return
			}
			if refused {
				w.Header().Set("Content-Type", "application/json")
				w.WriteHeader(404)
				w.Write([]byte(`{"error":{"code":"not_found","status":404,"message":"no such file","request_id":"req_t"}}`))
				return
			}
		}
		fake.ServeHTTP(w, req)
	}))
	srv.Config.ConnState = func(_ net.Conn, s http.ConnState) {
		if s == http.StateNew {
			r.conns.Add(1)
		}
	}
	srv.Start()
	t.Cleanup(srv.Close)
	r.c = api.New(srv.URL, "k")
	return r
}

func (r *rig) put(t *testing.T, p, body, media string) {
	t.Helper()
	if _, err := r.c.PutFile(r.ctx, "s", "", p, strings.NewReader(body), int64(len(body)),
		api.PutOptions{MediaType: media, Idem: "i-" + p + body}); err != nil {
		t.Fatal(err)
	}
}

func (r *rig) pull(t *testing.T, o Options) Result {
	t.Helper()
	o.Space = "s"
	o.Log = func(format string, args ...any) { r.logs = append(r.logs, fmt.Sprintf(format, args...)) }
	res, err := Run(r.ctx, r.c, o)
	if err != nil {
		t.Fatalf("pull: %v", err)
	}
	return res
}

func (r *rig) fileReads() int {
	r.mu.Lock()
	defer r.mu.Unlock()
	n := 0
	for _, c := range r.reads {
		n += c
	}
	return n
}

func content(t *testing.T, p string) string {
	t.Helper()
	b, err := os.ReadFile(p)
	if err != nil {
		t.Fatal(err)
	}
	return string(b)
}

// One command puts a subtree on disk: more files than one page, a Chinese name and a name with a space, over a few
// reused connections; a second run downloads nothing.
func TestPullDownloadsASubtreeAndIsIdempotent(t *testing.T) {
	r := setup(t)
	for i := range 120 {
		r.put(t, fmt.Sprintf("/gingiris/notes/n%03d.md", i), fmt.Sprintf("note %d", i), "text/markdown")
	}
	r.put(t, "/gingiris/笔记/会议 纪要.md", "中文内容", "text/markdown")
	r.put(t, "/gingiris/my plan.md", "plan", "text/markdown")
	r.put(t, "/elsewhere/x.md", "not pulled", "text/markdown")
	dir := filepath.Join(t.TempDir(), "out")
	before := r.conns.Load()

	res := r.pull(t, Options{Dir: dir, Path: "/gingiris", Jobs: 4})
	if res.Downloaded != 122 || res.Unchanged != 0 || res.Failed != 0 {
		t.Fatalf("first run: %+v %v", res, r.logs)
	}
	if got := content(t, filepath.Join(dir, "笔记", "会议 纪要.md")); got != "中文内容" {
		t.Fatalf("Chinese path: %q", got)
	}
	if got := content(t, filepath.Join(dir, "my plan.md")); got != "plan" {
		t.Fatalf("path with a space: %q", got)
	}
	if got := content(t, filepath.Join(dir, "notes", "n119.md")); got != "note 119" {
		t.Fatalf("a file beyond the first page: %q", got)
	}
	if _, err := os.Stat(filepath.Join(dir, "elsewhere")); err == nil {
		t.Fatal("a file outside --path was pulled")
	}
	// 122 files and 2 listing pages over 4 workers: far fewer connections than requests.
	if n := r.conns.Load() - before; n > 8 {
		t.Fatalf("%d connections for 124 requests: connections are not reused", n)
	}
	left, _ := filepath.Glob(filepath.Join(dir, "*", ".mirabase-pull-*"))
	if len(left) != 0 {
		t.Fatalf("temporary files left behind: %v", left)
	}

	reads := r.fileReads()
	res = r.pull(t, Options{Dir: dir, Path: "/gingiris", Jobs: 4})
	if res.Downloaded != 0 || res.Unchanged != 122 || res.Failed != 0 {
		t.Fatalf("second run: %+v", res)
	}
	if r.fileReads() != reads {
		t.Fatalf("the second run read %d files again", r.fileReads()-reads)
	}
}

// A file is downloaded again when the server has a new version or the local copy was deleted. A copy edited here is
// a local change: it is kept and reported, whether or not the server also changed, until Force.
func TestPullRefreshesChangedFilesAndKeepsLocalEdits(t *testing.T) {
	r := setup(t)
	for _, n := range []string{"a", "b", "c", "d", "e"} {
		r.put(t, "/"+n+".md", n+"1", "text/markdown")
	}
	dir := t.TempDir()
	// A file that was here before the first pull is not pull's to replace either.
	os.WriteFile(filepath.Join(dir, "e.md"), []byte("was here first"), 0o644)
	if res := r.pull(t, Options{Dir: dir}); res.Downloaded != 4 || len(res.Kept) != 1 || res.Kept[0] != "/e.md" {
		t.Fatalf("first: %+v", res)
	}
	r.put(t, "/a.md", "a2", "text/markdown")
	os.Remove(filepath.Join(dir, "b.md"))
	os.WriteFile(filepath.Join(dir, "c.md"), []byte("edited here"), 0o644)
	r.put(t, "/e.md", "e2", "text/markdown")
	r.logs = nil
	res := r.pull(t, Options{Dir: dir})
	if res.Downloaded != 2 || res.Unchanged != 1 || res.Failed != 0 || strings.Join(res.Kept, " ") != "/c.md /e.md" {
		t.Fatalf("%+v", res)
	}
	if all := strings.Join(r.logs, "\n"); len(r.logs) != 2 || !strings.Contains(all, "kept /c.md: modified locally; --force") || !strings.Contains(all, "kept /e.md") {
		t.Fatalf("logs: %v", r.logs)
	}
	for n, want := range map[string]string{"a": "a2", "b": "b1", "c": "edited here", "d": "d1", "e": "was here first"} {
		if got := content(t, filepath.Join(dir, n+".md")); got != want {
			t.Fatalf("%s.md = %q, want %q", n, got, want)
		}
	}
	// Still kept on the next run: the manifest does not start to describe the edit.
	if res = r.pull(t, Options{Dir: dir}); len(res.Kept) != 2 || res.Unchanged != 3 {
		t.Fatalf("third: %+v", res)
	}
	if res = r.pull(t, Options{Dir: dir, Force: true}); res.Downloaded != 2 || len(res.Kept) != 0 || res.Unchanged != 3 {
		t.Fatalf("force: %+v", res)
	}
	if content(t, filepath.Join(dir, "c.md")) != "c1" || content(t, filepath.Join(dir, "e.md")) != "e2" {
		t.Fatal("--force did not restore the server's versions")
	}
	if res = r.pull(t, Options{Dir: dir}); res.Unchanged != 5 || len(res.Kept) != 0 {
		t.Fatalf("after force: %+v", res)
	}
}

// A file that cannot be read is counted and named; the others still arrive, and the next run tries it again.
func TestPullReportsFailedFiles(t *testing.T) {
	r := setup(t)
	r.put(t, "/ok.md", "ok", "text/markdown")
	r.put(t, "/bad.md", "bad", "text/markdown")
	r.refuse = "/bad.md"
	dir := t.TempDir()
	res := r.pull(t, Options{Dir: dir})
	if res.Downloaded != 1 || res.Failed != 1 {
		t.Fatalf("%+v", res)
	}
	if len(r.logs) != 1 || !strings.Contains(r.logs[0], "/bad.md") {
		t.Fatalf("logs: %v", r.logs)
	}
	if _, err := os.Stat(filepath.Join(dir, "bad.md")); err == nil {
		t.Fatal("a failed file was written")
	}
	r.refuse = ""
	if res = r.pull(t, Options{Dir: dir}); res.Downloaded != 1 || res.Unchanged != 1 || res.Failed != 0 {
		t.Fatalf("retry: %+v", res)
	}
}

// A Retry-After above api.MaxRetryAfter (a year-9999 date, a huge number) is not slept through: the file is reported
// as failed with the server's error straight away.
func TestPullDoesNotWaitOutAnOverlongRetryAfter(t *testing.T) {
	for _, raw := range []string{"Fri, 31 Dec 9999 23:59:59 GMT", "99999999999999999999"} {
		r := setup(t)
		ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		r.ctx = ctx
		r.put(t, "/ok.md", "ok", "text/markdown")
		r.put(t, "/busy.md", "busy", "text/markdown")
		r.refuse, r.retryAfter = "/busy.md", raw
		start := time.Now()
		res := r.pull(t, Options{Dir: t.TempDir()})
		cancel()
		if took := time.Since(start); took > 5*time.Second {
			t.Fatalf("Retry-After %q: pull took %v", raw, took)
		}
		if res.Downloaded != 1 || res.Failed != 1 {
			t.Fatalf("Retry-After %q: %+v", raw, res)
		}
		if r.reads["/busy.md"] != 1 {
			t.Fatalf("Retry-After %q: /busy.md read %d times, want 1", raw, r.reads["/busy.md"])
		}
		if len(r.logs) != 1 || !strings.Contains(r.logs[0], "try later") {
			t.Fatalf("Retry-After %q: logs %v, want the server's error", raw, r.logs)
		}
	}
}

// --text writes the text view; a file that is not text gets .txt added, so a PDF's text is not saved as a .pdf.
func TestPullText(t *testing.T) {
	r := setup(t)
	r.put(t, "/a.md", "markdown", "text/markdown")
	r.put(t, "/doc.pdf", "extracted text", "application/pdf")
	dir := t.TempDir()
	res := r.pull(t, Options{Dir: dir, Text: true})
	if res.Downloaded != 2 || res.Failed != 0 {
		t.Fatalf("%+v %v", res, r.logs)
	}
	if got := content(t, filepath.Join(dir, "doc.pdf.txt")); got != "extracted text" {
		t.Fatal(got)
	}
	if got := content(t, filepath.Join(dir, "a.md")); got != "markdown" {
		t.Fatal(got)
	}
	if res = r.pull(t, Options{Dir: dir, Text: true}); res.Unchanged != 2 {
		t.Fatalf("second run: %+v", res)
	}
	// The same directory cannot be reused for another source: the manifest would describe neither.
	if _, err := Run(r.ctx, r.c, Options{Space: "s", Dir: dir}); err == nil || !strings.Contains(err.Error(), ManifestName) {
		t.Fatalf("a raw pull into a --text directory: %v", err)
	}
	if _, err := Run(r.ctx, r.c, Options{Space: "other", Dir: dir, Text: true}); err == nil {
		t.Fatal("a pull of another Space into the same directory was accepted")
	}
}

// The path of a single file pulls that file.
func TestPullOneFile(t *testing.T) {
	r := setup(t)
	r.put(t, "/docs/a.md", "a", "text/markdown")
	dir := t.TempDir()
	if res := r.pull(t, Options{Dir: dir, Path: "/docs/a.md"}); res.Downloaded != 1 {
		t.Fatalf("%+v", res)
	}
	if got := content(t, filepath.Join(dir, "a.md")); got != "a" {
		t.Fatal(got)
	}
}

// treeServer answers the tree route with the given nodes and any file read with "x".
func treeServer(t *testing.T, nodes []api.TreeNode) *api.Client {
	t.Helper()
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, req *http.Request) {
		if strings.HasSuffix(req.URL.Path, "/tree") {
			json.NewEncoder(w).Encode(api.TreePage{Data: nodes})
			return
		}
		w.Header().Set("ETag", `"v1"`)
		w.Write([]byte("x"))
	}))
	t.Cleanup(srv.Close)
	return api.New(srv.URL, "k")
}

// A server path can never place a file outside the directory.
func TestPullRefusesPathsThatEscape(t *testing.T) {
	parent := t.TempDir()
	dir := filepath.Join(parent, "out")
	one := int64(1)
	var nodes []api.TreeNode
	bad := []string{"/../evil.md", "/a/../../evil.md", "/a/./b.md", "//evil.md", "relative.md", "/a\\b.md", "/..", "/" + ManifestName, "/a/\x00.md",
		// On a file system that ignores case these are pull's own files too.
		"/.MIRABASE-PULL.JSON", "/sub/.Mirabase-Pull-0a1b2c.TMP"}
	for _, p := range bad {
		nodes = append(nodes, api.TreeNode{Path: p, Kind: "file", ETag: `"v1"`, Size: &one})
	}
	nodes = append(nodes, api.TreeNode{Path: "/../evildir", Kind: "dir"}, api.TreeNode{Path: "/good.md", Kind: "file", ETag: `"v1"`, Size: &one})
	var logs []string
	res, err := Run(context.Background(), treeServer(t, nodes), Options{Space: "s", Dir: dir,
		Log: func(f string, a ...any) { logs = append(logs, fmt.Sprintf(f, a...)) }})
	if err != nil {
		t.Fatal(err)
	}
	if res.Downloaded != 1 || res.Failed != len(bad)+1 {
		t.Fatalf("%+v %v", res, logs)
	}
	ents, _ := os.ReadDir(parent)
	if len(ents) != 1 {
		t.Fatalf("something was written beside the directory: %v", ents)
	}
	if got := content(t, filepath.Join(dir, "good.md")); got != "x" {
		t.Fatal(got)
	}
}

// A symbolic link in the directory is never followed out of it.
func TestPullDoesNotFollowSymlinksOut(t *testing.T) {
	parent := t.TempDir()
	dir := filepath.Join(parent, "out")
	outside := filepath.Join(parent, "outside")
	os.MkdirAll(dir, 0o755)
	os.MkdirAll(outside, 0o755)
	os.WriteFile(filepath.Join(outside, "target.md"), []byte("keep"), 0o644)
	if err := os.Symlink(outside, filepath.Join(dir, "link")); err != nil {
		t.Skip(err)
	}
	os.Symlink(filepath.Join(outside, "target.md"), filepath.Join(dir, "file.md"))
	one := int64(1)
	nodes := []api.TreeNode{
		{Path: "/link/in.md", Kind: "file", ETag: `"v1"`, Size: &one},
		{Path: "/file.md", Kind: "file", ETag: `"v1"`, Size: &one},
	}
	c := treeServer(t, nodes)
	// The link at file.md was not written by pull: it is kept like any other local file, and never followed.
	res, err := Run(context.Background(), c, Options{Space: "s", Dir: dir})
	if err != nil {
		t.Fatal(err)
	}
	if res.Failed != 1 || res.Downloaded != 0 || len(res.Kept) != 1 {
		t.Fatalf("%+v", res)
	}
	if res, err = Run(context.Background(), c, Options{Space: "s", Dir: dir, Force: true}); err != nil || res.Failed != 1 || res.Downloaded != 1 {
		t.Fatalf("force: %+v %v", res, err)
	}
	if _, err := os.Stat(filepath.Join(outside, "in.md")); err == nil {
		t.Fatal("a file was written through a link that leaves the directory")
	}
	if got := content(t, filepath.Join(outside, "target.md")); got != "keep" {
		t.Fatalf("the link's target was overwritten: %q", got)
	}
	// With Force the link itself is replaced by the file; its target is untouched.
	if fi, err := os.Lstat(filepath.Join(dir, "file.md")); err != nil || !fi.Mode().IsRegular() {
		t.Fatalf("file.md: %v %v", fi, err)
	}
}

// Nor is a link followed whose target is inside the directory, where git would run what is written.
func TestPullDoesNotWriteThroughLinks(t *testing.T) {
	dir := t.TempDir()
	hooks := filepath.Join(dir, ".git", "hooks")
	os.MkdirAll(hooks, 0o755)
	if err := os.Symlink(".git/hooks", filepath.Join(dir, "docs")); err != nil {
		t.Skip(err)
	}
	one := int64(1)
	c := treeServer(t, []api.TreeNode{
		{Path: "/docs", Kind: "dir"},
		{Path: "/docs/new", Kind: "dir"},
		{Path: "/docs/post-commit", Kind: "file", ETag: `"v1"`, Size: &one},
		{Path: "/good.md", Kind: "file", ETag: `"v1"`, Size: &one},
	})
	var logs []string
	res, err := Run(context.Background(), c, Options{Space: "s", Dir: dir, Force: true,
		Log: func(f string, a ...any) { logs = append(logs, fmt.Sprintf(f, a...)) }})
	if err != nil {
		t.Fatal(err)
	}
	if res.Downloaded != 1 || res.Failed != 3 {
		t.Errorf("%+v", res)
	}
	if ents, _ := os.ReadDir(hooks); len(ents) != 0 {
		t.Errorf("written through the link: %v", ents)
	}
	if all := strings.Join(logs, "\n"); !strings.Contains(all, `failed /docs/post-commit: the path traverses symlink "docs"`) || !strings.Contains(all, "remove the link and run pull again") {
		t.Errorf("logs:\n%s", all)
	}
}

// Git runs commands that its directory names, so pull leaves it out, however the name is written.
func TestPullLeavesGitDataOut(t *testing.T) {
	dir := t.TempDir()
	os.MkdirAll(filepath.Join(dir, ".git"), 0o755)
	os.WriteFile(filepath.Join(dir, ".git", "config"), []byte("mine"), 0o644)
	one := int64(1)
	var nodes []api.TreeNode
	for _, p := range []string{"/.git/config", "/.git/objects/00/11", "/a/.GIT/hooks/post-commit", "/b/.git", "/GIT~1/config",
		"/.git./config", "/.gitignore", "/.github/ci.yml", "/good.md"} {
		nodes = append(nodes, api.TreeNode{Path: p, Kind: "file", ETag: `"v1"`, Size: &one})
	}
	nodes = append(nodes, api.TreeNode{Path: "/.git", Kind: "dir"})
	var logs []string
	res, err := Run(context.Background(), treeServer(t, nodes), Options{Space: "s", Dir: dir, Force: true,
		Log: func(f string, a ...any) { logs = append(logs, fmt.Sprintf(f, a...)) }})
	if err != nil {
		t.Fatal(err)
	}
	if res.Downloaded != 3 || res.Skipped != 7 || res.Failed != 0 {
		t.Errorf("%+v", res)
	}
	if got := content(t, filepath.Join(dir, ".git", "config")); got != "mine" {
		t.Errorf(".git/config = %q", got)
	}
	for _, p := range []string{".git/objects", "a", "b", "GIT~1", ".git."} {
		if _, err := os.Lstat(filepath.Join(dir, filepath.FromSlash(p))); err == nil {
			t.Errorf("%s was written", p)
		}
	}
	// One line for each .git, not for everything in it.
	if got := strings.Join(logs, "\n"); got != "skipped /.git: Git's own data is not downloaded\nskipped /b/.git: Git's own data is not downloaded" {
		t.Errorf("logs:\n%s", got)
	}
}

// A pull that is killed has already recorded the files it finished: the manifest is saved every 20 downloads, not
// only at the end. An ETag names a version and cannot be computed from a local file, so a file on disk without a
// manifest entry cannot be told from a local edit; saving as it goes is what keeps that set small.
func TestPullSavesTheManifestAsItGoes(t *testing.T) {
	r := setup(t)
	for i := range 60 {
		r.put(t, fmt.Sprintf("/f%02d.md", i), fmt.Sprintf("file %d", i), "text/markdown")
	}
	dir := t.TempDir()
	var snapshot []byte
	r.onRead = func(n int) {
		if n == 45 { // 44 files are done: the manifest on disk is the one saved after 40
			snapshot, _ = os.ReadFile(filepath.Join(dir, ManifestName))
		}
	}
	if res := r.pull(t, Options{Dir: dir, Jobs: 1}); res.Downloaded != 60 {
		t.Fatalf("%+v", res)
	}
	var m manifest
	if err := json.Unmarshal(snapshot, &m); err != nil || len(m.Files) != 40 {
		t.Fatalf("manifest during the run: %d files, %v", len(m.Files), err)
	}
	// As after a kill at that moment: the 40 recorded files are unchanged, the 20 written after it are kept.
	os.WriteFile(filepath.Join(dir, ManifestName), snapshot, 0o644)
	r.onRead = nil
	if res := r.pull(t, Options{Dir: dir}); res.Unchanged != 40 || len(res.Kept) != 20 || res.Downloaded != 0 {
		t.Fatalf("after the kill: %+v", res)
	}
}

// A second run that is itself interrupted does not forget files the first run recorded and has not reached yet.
func TestManifestCheckpointKeepsEarlierEntries(t *testing.T) {
	old := &manifest{Files: map[string]entry{"a.md": {ETag: "1"}, "b.md": {ETag: "1"}}}
	next := &manifest{Version: 1, Files: map[string]entry{"a.md": {ETag: "2"}}}
	got := checkpoint(old, next)
	if got.Version != 1 || got.Files["a.md"].ETag != "2" || got.Files["b.md"].ETag != "1" || len(next.Files) != 1 {
		t.Fatalf("%+v", got)
	}
}

// A manifest this release cannot read is never silently replaced when it comes from a newer one.
func TestPullRefusesANewerManifest(t *testing.T) {
	r := setup(t)
	r.put(t, "/a.md", "a", "text/markdown")
	dir := t.TempDir()
	const newer = `{"version":2,"files":{}}`
	os.WriteFile(filepath.Join(dir, ManifestName), []byte(newer), 0o644)
	_, err := Run(r.ctx, r.c, Options{Space: "s", Dir: dir})
	if err == nil || !strings.Contains(err.Error(), "newer") || content(t, filepath.Join(dir, ManifestName)) != newer {
		t.Fatalf("%v", err)
	}
	if _, err := os.Stat(filepath.Join(dir, "a.md")); err == nil {
		t.Fatal("files were written")
	}
	// A manifest that is not JSON says nothing about the files: those already here are kept, not overwritten.
	os.WriteFile(filepath.Join(dir, ManifestName), []byte("{broken"), 0o644)
	os.WriteFile(filepath.Join(dir, "a.md"), []byte("mine"), 0o644)
	if res := r.pull(t, Options{Dir: dir}); len(res.Kept) != 1 || content(t, filepath.Join(dir, "a.md")) != "mine" {
		t.Fatalf("%+v", res)
	}
}

// With --text two remote files can ask for the same local name; the second is refused, not written over the first.
func TestPullTextNameCollision(t *testing.T) {
	r := setup(t)
	r.put(t, "/a.pdf", "text of the pdf", "application/pdf")
	r.put(t, "/a.pdf.txt", "a text file", "text/plain")
	r.put(t, "/B.PDF", "upper", "application/pdf")
	r.put(t, "/b.pdf.TXT", "lower", "text/plain")
	dir := t.TempDir()
	res := r.pull(t, Options{Dir: dir, Text: true})
	if res.Downloaded != 2 || res.Failed != 2 {
		t.Fatalf("%+v %v", res, r.logs)
	}
	logs := strings.Join(r.logs, "\n")
	if !strings.Contains(logs, "failed /a.pdf.txt: name collision with /a.pdf") || !strings.Contains(logs, "name collision with /B.PDF") {
		t.Fatalf("logs: %s", logs)
	}
	if got := content(t, filepath.Join(dir, "a.pdf.txt")); got != "text of the pdf" {
		t.Fatalf("a.pdf.txt = %q", got)
	}
}

// A path from the server is printed so that it cannot move the cursor or hide text in a terminal.
func TestPullLogsEscapeControlCharacters(t *testing.T) {
	one := int64(1)
	nodes := []api.TreeNode{{Path: "/evil\x1b[2Jname/..", Kind: "file", ETag: `"v1"`, Size: &one}}
	var logs []string
	Run(context.Background(), treeServer(t, nodes), Options{Space: "s", Dir: t.TempDir(),
		Log: func(f string, a ...any) { logs = append(logs, fmt.Sprintf(f, a...)) }})
	if len(logs) != 1 || strings.Contains(logs[0], "\x1b") || !strings.Contains(logs[0], `\x1b[2Jname`) {
		t.Fatalf("%q", logs)
	}
}

func TestPullCancelDuringConcurrentDownloadDoesNotRace(t *testing.T) {
	r := setup(t)
	const count = 80
	for i := range count {
		r.put(t, fmt.Sprintf("/f%02d.md", i), fmt.Sprintf("v1 %d", i), "text/markdown")
	}
	dir := t.TempDir()
	if res := r.pull(t, Options{Dir: dir, Jobs: 8}); res.Downloaded != count {
		t.Fatalf("initial pull: %+v", res)
	}
	// Update all files so the second run downloads them concurrently while holding old.Files entries.
	for i := range count {
		r.put(t, fmt.Sprintf("/f%02d.md", i), fmt.Sprintf("v2 %d", i), "text/markdown")
	}
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	gate := make(chan struct{})
	var closeGate sync.Once
	var inFlight atomic.Int64
	r.mu.Lock()
	r.reads = map[string]int{}
	r.onRead = func(_ int) {
		if inFlight.Add(1) >= 4 {
			cancel()
			closeGate.Do(func() { close(gate) })
		}
		<-gate
	}
	r.mu.Unlock()

	res, err := Run(ctx, r.c, Options{Space: "s", Dir: dir, Jobs: 8})
	if !errors.Is(err, context.Canceled) {
		t.Fatalf("got err=%v, want context.Canceled (res=%+v)", err, res)
	}
	if res.Downloaded+res.Failed != count {
		t.Fatalf("accounted %d != %d (%+v)", res.Downloaded+res.Failed, count, res)
	}
	raw, err := os.ReadFile(filepath.Join(dir, ManifestName))
	if err != nil {
		t.Fatalf("read manifest: %v", err)
	}
	var m manifest
	if err := json.Unmarshal(raw, &m); err != nil {
		t.Fatalf("unmarshal manifest: %v", err)
	}
	if len(m.Files) != count {
		t.Fatalf("manifest has %d files, want %d (unsent entries must be preserved)", len(m.Files), count)
	}
}

// DryRun reports every file that would be downloaded and keeps the same counts as a real run, without downloading
// file content, creating directories, changing files or writing the manifest.
func TestPullDryRun(t *testing.T) {
	r := setup(t)
	r.put(t, "/a.md", "a1", "text/markdown")
	r.put(t, "/sub/b.md", "b1", "text/markdown")
	r.put(t, "/c.md", "c1", "text/markdown")
	dir := filepath.Join(t.TempDir(), "out")

	// New directory: nothing exists yet, every file counts as new, nothing is created or downloaded.
	res := r.pull(t, Options{Dir: dir, DryRun: true})
	if res.Downloaded != 3 || res.Unchanged != 0 || res.Failed != 0 || len(res.Kept) != 0 || res.Skipped != 0 || res.Gone != 0 {
		t.Fatalf("new dir dry run: %+v", res)
	}
	if !slices.Equal(res.WouldDownload, []string{"/a.md", "/c.md", "/sub/b.md"}) {
		t.Fatalf("new dir would download: %v", res.WouldDownload)
	}
	if r.fileReads() != 0 {
		t.Fatalf("dry run downloaded %d files", r.fileReads())
	}
	if _, err := os.Stat(dir); !errors.Is(err, os.ErrNotExist) {
		t.Fatalf("dry run created %s: %v", dir, err)
	}

	// Real pull, then a dry run with nothing changed.
	if res = r.pull(t, Options{Dir: dir}); res.Downloaded != 3 || res.Failed != 0 {
		t.Fatalf("real pull: %+v", res)
	}
	reads := r.fileReads()
	manifestBefore := content(t, filepath.Join(dir, ManifestName))
	res = r.pull(t, Options{Dir: dir, DryRun: true})
	if res.Downloaded != 0 || res.Unchanged != 3 || len(res.WouldDownload) != 0 || len(res.Kept) != 0 || res.Failed != 0 {
		t.Fatalf("unchanged dry run: %+v", res)
	}
	if r.fileReads() != reads {
		t.Fatalf("unchanged dry run downloaded %d files", r.fileReads()-reads)
	}

	// Second run after one file changed on the server and another was added in a new subfolder.
	r.put(t, "/a.md", "a2", "text/markdown")
	r.put(t, "/newdir/d.md", "d1", "text/markdown")
	res = r.pull(t, Options{Dir: dir, DryRun: true})
	if res.Downloaded != 2 || res.Unchanged != 2 || len(res.Kept) != 0 || res.Failed != 0 {
		t.Fatalf("changed server dry run: %+v", res)
	}
	if !slices.Equal(res.WouldDownload, []string{"/a.md", "/newdir/d.md"}) {
		t.Fatalf("changed server would download: %v", res.WouldDownload)
	}
	if r.fileReads() != reads {
		t.Fatalf("changed server dry run downloaded %d files", r.fileReads()-reads)
	}
	if got := content(t, filepath.Join(dir, "a.md")); got != "a1" {
		t.Fatalf("a.md was changed by dry run: %q", got)
	}
	if _, err := os.Stat(filepath.Join(dir, "newdir")); !errors.Is(err, os.ErrNotExist) {
		t.Fatalf("dry run created subfolder newdir: %v", err)
	}
	if got := content(t, filepath.Join(dir, ManifestName)); got != manifestBefore {
		t.Fatal("dry run modified the manifest")
	}

	// Locally modified file: kept without Force, listed with Force, and never overwritten.
	os.WriteFile(filepath.Join(dir, "c.md"), []byte("edited here"), 0o644)
	r.logs = nil
	res = r.pull(t, Options{Dir: dir, DryRun: true})
	if res.Downloaded != 2 || res.Unchanged != 1 || res.Failed != 0 || !slices.Equal(res.Kept, []string{"/c.md"}) {
		t.Fatalf("modified without force: %+v", res)
	}
	if !slices.Equal(res.WouldDownload, []string{"/a.md", "/newdir/d.md"}) {
		t.Fatalf("modified without force would download: %v", res.WouldDownload)
	}
	if len(r.logs) != 1 || !strings.Contains(r.logs[0], "kept /c.md: modified locally; --force") {
		t.Fatalf("logs: %v", r.logs)
	}
	res = r.pull(t, Options{Dir: dir, DryRun: true, Force: true})
	if res.Downloaded != 3 || res.Unchanged != 1 || len(res.Kept) != 0 || res.Failed != 0 {
		t.Fatalf("modified with force: %+v", res)
	}
	if !slices.Equal(res.WouldDownload, []string{"/a.md", "/c.md", "/newdir/d.md"}) {
		t.Fatalf("modified with force would download: %v", res.WouldDownload)
	}
	if r.fileReads() != reads {
		t.Fatalf("force dry run downloaded %d files", r.fileReads()-reads)
	}
	if got := content(t, filepath.Join(dir, "c.md")); got != "edited here" {
		t.Fatalf("c.md was overwritten by dry run --force: %q", got)
	}
	if got := content(t, filepath.Join(dir, ManifestName)); got != manifestBefore {
		t.Fatal("force dry run modified the manifest")
	}
}

// DryRun reports paths traversing a local symlink as failed, matching a real run, and writes nothing.
func TestPullDryRunDoesNotWriteThroughLinks(t *testing.T) {
	dir := t.TempDir()
	hooks := filepath.Join(dir, ".git", "hooks")
	os.MkdirAll(hooks, 0o755)
	if err := os.Symlink(".git/hooks", filepath.Join(dir, "docs")); err != nil {
		t.Skip(err)
	}
	one := int64(1)
	c := treeServer(t, []api.TreeNode{
		{Path: "/docs", Kind: "dir"},
		{Path: "/docs/new", Kind: "dir"},
		{Path: "/docs/post-commit", Kind: "file", ETag: `"v1"`, Size: &one},
		{Path: "/good.md", Kind: "file", ETag: `"v1"`, Size: &one},
	})
	var logs []string
	res, err := Run(context.Background(), c, Options{Space: "s", Dir: dir, Force: true, DryRun: true,
		Log: func(f string, a ...any) { logs = append(logs, fmt.Sprintf(f, a...)) }})
	if err != nil {
		t.Fatal(err)
	}
	if res.Downloaded != 1 || res.Failed != 3 || !slices.Equal(res.WouldDownload, []string{"/good.md"}) {
		t.Fatalf("%+v %v", res, logs)
	}
	if _, err := os.Stat(filepath.Join(dir, "good.md")); !errors.Is(err, os.ErrNotExist) {
		t.Fatalf("dry run wrote good.md: %v", err)
	}
	if _, err := os.Stat(filepath.Join(dir, ManifestName)); !errors.Is(err, os.ErrNotExist) {
		t.Fatalf("dry run wrote %s: %v", ManifestName, err)
	}
}

// DryRun matches a real run when a local non-directory obstructs a server directory or child file, and when --force
// meets a local directory where a server file should go.
func TestPullDryRunReportsNonDirectoryParentsAndForceOnDirectory(t *testing.T) {
	t.Run("local file obstructs server directory and child", func(t *testing.T) {
		r := setup(t)
		r.put(t, "/docs/a.md", "a", "text/markdown")
		r.put(t, "/docs/sub/b.md", "b", "text/markdown")
		r.put(t, "/good.md", "good", "text/markdown")

		makeDir := func() string {
			dir := t.TempDir()
			if err := os.WriteFile(filepath.Join(dir, "docs"), []byte("not a dir"), 0o644); err != nil {
				t.Fatal(err)
			}
			return dir
		}

		dryDir := makeDir()
		dry := r.pull(t, Options{Dir: dryDir, DryRun: true})
		if r.fileReads() != 0 {
			t.Fatalf("dry run downloaded %d files", r.fileReads())
		}
		if got := content(t, filepath.Join(dryDir, "docs")); got != "not a dir" {
			t.Fatalf("dry run modified docs: %q", got)
		}
		if _, err := os.Stat(filepath.Join(dryDir, "good.md")); !errors.Is(err, os.ErrNotExist) {
			t.Fatalf("dry run wrote good.md: %v", err)
		}
		if _, err := os.Stat(filepath.Join(dryDir, ManifestName)); !errors.Is(err, os.ErrNotExist) {
			t.Fatalf("dry run wrote %s: %v", ManifestName, err)
		}

		realDir := makeDir()
		real := r.pull(t, Options{Dir: realDir})
		if dry.Downloaded != real.Downloaded || dry.Failed != real.Failed || dry.Unchanged != real.Unchanged ||
			len(dry.Kept) != len(real.Kept) || dry.Skipped != real.Skipped || dry.Gone != real.Gone {
			t.Fatalf("dry=%+v != real=%+v", dry, real)
		}
		if dry.Downloaded != 1 || dry.Failed == 0 || !slices.Equal(dry.WouldDownload, []string{"/good.md"}) {
			t.Fatalf("dry=%+v", dry)
		}
	})

	t.Run("local directory where server file should go", func(t *testing.T) {
		r := setup(t)
		r.put(t, "/docs", "file-docs", "text/plain")
		r.put(t, "/empty", "file-empty", "text/plain")
		r.put(t, "/good.md", "good", "text/markdown")

		makeDir := func() string {
			dir := t.TempDir()
			if err := os.MkdirAll(filepath.Join(dir, "docs"), 0o755); err != nil {
				t.Fatal(err)
			}
			if err := os.WriteFile(filepath.Join(dir, "docs", "keep.txt"), []byte("keep"), 0o644); err != nil {
				t.Fatal(err)
			}
			if err := os.MkdirAll(filepath.Join(dir, "empty"), 0o755); err != nil {
				t.Fatal(err)
			}
			return dir
		}

		// Without Force: existing local directories are kept.
		dryDir := makeDir()
		dryKeep := r.pull(t, Options{Dir: dryDir, DryRun: true})
		if dryKeep.Downloaded != 1 || dryKeep.Failed != 0 ||
			!slices.Equal(dryKeep.Kept, []string{"/docs", "/empty"}) ||
			!slices.Equal(dryKeep.WouldDownload, []string{"/good.md"}) {
			t.Fatalf("dry without force: %+v", dryKeep)
		}

		// With Force: replacing a directory with a file fails, matching a real run.
		dryForce := r.pull(t, Options{Dir: dryDir, DryRun: true, Force: true})
		if r.fileReads() != 0 {
			t.Fatalf("dry run --force downloaded %d files", r.fileReads())
		}
		if _, err := os.Stat(filepath.Join(dryDir, "good.md")); !errors.Is(err, os.ErrNotExist) {
			t.Fatalf("dry run --force wrote good.md: %v", err)
		}
		if _, err := os.Stat(filepath.Join(dryDir, ManifestName)); !errors.Is(err, os.ErrNotExist) {
			t.Fatalf("dry run --force wrote %s: %v", ManifestName, err)
		}

		realDir := makeDir()
		realForce := r.pull(t, Options{Dir: realDir, Force: true})
		if dryForce.Downloaded != realForce.Downloaded || dryForce.Failed != realForce.Failed ||
			dryForce.Unchanged != realForce.Unchanged || len(dryForce.Kept) != len(realForce.Kept) {
			t.Fatalf("dryForce=%+v != realForce=%+v", dryForce, realForce)
		}
		if dryForce.Downloaded != 1 || dryForce.Failed != 2 || !slices.Equal(dryForce.WouldDownload, []string{"/good.md"}) {
			t.Fatalf("dryForce=%+v", dryForce)
		}
	})
}

func TestPullDryRunDestinationLinks(t *testing.T) {
	r := setup(t)
	r.put(t, "/a.md", "a", "text/markdown")
	dir := t.TempDir()
	link := filepath.Join(dir, "link")
	target := filepath.Join(dir, "target")
	if err := os.Symlink(target, link); err != nil {
		t.Skip(err)
	}
	for _, dest := range []string{link, filepath.Join(link, "new")} {
		if _, err := Run(r.ctx, r.c, Options{Space: "s", Dir: dest, DryRun: true}); err == nil {
			t.Fatalf("dry run accepted broken destination %s", dest)
		}
	}
	if err := os.Mkdir(target, 0o755); err != nil {
		t.Fatal(err)
	}
	res, err := Run(r.ctx, r.c, Options{Space: "s", Dir: filepath.Join(link, "new"), DryRun: true})
	if err != nil || res.Downloaded != 1 || r.fileReads() != 0 {
		t.Fatalf("preview under valid link: %+v, %v, reads=%d", res, err, r.fileReads())
	}
	if _, err := os.Stat(filepath.Join(target, "new")); !errors.Is(err, os.ErrNotExist) {
		t.Fatalf("dry run created destination: %v", err)
	}
}

// An os.Stat error other than nonexistence (such as a regular file used as a parent of Dir) must fail instead of
// treating Dir as a pristine new directory.
func TestPullDryRunPropagatesStatErrors(t *testing.T) {
	r := setup(t)
	r.put(t, "/a.md", "a", "text/markdown")
	blocker := filepath.Join(t.TempDir(), "blocker")
	if err := os.WriteFile(blocker, []byte("file"), 0o644); err != nil {
		t.Fatal(err)
	}
	for _, target := range []string{filepath.Join(blocker, "out"), blocker} {
		if _, err := Run(r.ctx, r.c, Options{Space: "s", Dir: target, DryRun: true}); err == nil {
			t.Fatalf("dry run with Dir=%q succeeded, want error", target)
		}
	}
	if r.fileReads() != 0 {
		t.Fatalf("dry run downloaded %d files", r.fileReads())
	}
}
