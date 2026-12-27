package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"

	"github.com/mirabase/mirabase/clients/mirabase-cli/internal/api"
	"github.com/mirabase/mirabase/clients/mirabase-cli/internal/pull"
	"github.com/mirabase/mirabase/clients/mirabase-cli/internal/workspace"
	"github.com/mirabase/mirabase/clients/mirabase-cli/test/fakeserver"
)

// fakeSpace starts the fake server with a few files on main and points the environment at it.
func fakeSpace(t *testing.T) *api.Client {
	t.Helper()
	srv := httptest.NewServer(fakeserver.New(fakeserver.Options{Key: "k"}))
	t.Cleanup(srv.Close)
	t.Setenv("MIRABASE_API_KEY", "k")
	t.Setenv("MIRABASE_API_URL", srv.URL)
	t.Setenv("MIRABASE_STATE_DIR", filepath.Join(t.TempDir(), "state"))
	c := api.New(srv.URL, "k")
	for p, body := range map[string]string{
		"/readme.md": "top", "/notes/plan.md": "the plan", "/notes/笔记/会议 纪要.md": "中文", "/other/x.md": "x",
	} {
		if _, err := c.PutFile(context.Background(), "s", "", p, strings.NewReader(body), int64(len(body)),
			api.PutOptions{MediaType: "text/markdown", Idem: "i" + p}); err != nil {
			t.Fatal(err)
		}
	}
	return c
}

func ls(t *testing.T, c *api.Client, o lsOpts) string {
	t.Helper()
	o.space = "s"
	var out bytes.Buffer
	if err := runLs(context.Background(), c, &out, o); err != nil {
		t.Fatal(err)
	}
	return out.String()
}

func TestLs(t *testing.T) {
	c := fakeSpace(t)
	if got, want := ls(t, c, lsOpts{path: "/"}), "/notes/\n/other/\n/readme.md\n"; got != want {
		t.Fatalf("root:\n%s", got)
	}
	if got, want := ls(t, c, lsOpts{path: "/notes", recursive: true}), "/notes/plan.md\n/notes/笔记/\n/notes/笔记/会议 纪要.md\n"; got != want {
		t.Fatalf("recursive:\n%s", got)
	}
	long := strings.Split(strings.TrimSpace(ls(t, c, lsOpts{path: "/notes", long: true})), "\n")
	if len(long) != 2 {
		t.Fatalf("long: %v", long)
	}
	if f := strings.Fields(long[0]); len(f) != 3 || f[0] != "8" || !strings.HasSuffix(f[1], "Z") || f[2] != "/notes/plan.md" {
		t.Fatalf("long file line: %q", long[0])
	}
	if f := strings.Fields(long[1]); f[0] != "-" || f[2] != "/notes/笔记/" {
		t.Fatalf("long directory line: %q", long[1])
	}
	var n api.TreeNode
	line := strings.TrimSpace(ls(t, c, lsOpts{path: "/notes/笔记", json: true}))
	if err := json.Unmarshal([]byte(line), &n); err != nil || n.Path != "/notes/笔记/会议 纪要.md" || n.ETag == "" || n.Kind != "file" {
		t.Fatalf("json line %q: %v", line, err)
	}
	if !strings.Contains(line, "会议 纪要") {
		t.Fatalf("the name is escaped: %s", line)
	}
	// No branch was created to list.
	if bs, err := c.ListBranches(context.Background(), "s"); err != nil || len(bs) != 0 {
		t.Fatalf("branches: %v %v", bs, err)
	}
}

func TestLsAndCatSayWhatToDoOnAMissingPath(t *testing.T) {
	c := fakeSpace(t)
	err := runLs(context.Background(), c, &bytes.Buffer{}, lsOpts{space: "s", path: "/nope"})
	if err == nil || !strings.Contains(err.Error(), "/nope was not found in Space s") || !strings.Contains(err.Error(), "mirabase ls") {
		t.Fatalf("ls: %v", err)
	}
	if err := runCat(context.Background(), c, &bytes.Buffer{}, &bytes.Buffer{}, catOpts{space: "s", path: "/nope.md", offset: -1}); api.StatusOf(err) != 404 {
		t.Fatalf("cat: %v", err)
	}
}

func TestCat(t *testing.T) {
	c := fakeSpace(t)
	for _, text := range []bool{false, true} {
		var out, errw bytes.Buffer
		if err := runCat(context.Background(), c, &out, &errw, catOpts{space: "s", path: "/notes/笔记/会议 纪要.md", text: text, offset: -1}); err != nil {
			t.Fatal(err)
		}
		if out.String() != "中文" || errw.Len() != 0 {
			t.Fatalf("text=%v: %q %q", text, out.String(), errw.String())
		}
	}
}

// cat --text reads a long text in parts; a part that is not the end says on stderr how to continue.
func TestCatTextWindow(t *testing.T) {
	c := fakeSpace(t)
	body := strings.Repeat("字", 30)
	if _, err := c.PutFile(context.Background(), "s", "", "/long.md", strings.NewReader(body), int64(len(body)),
		api.PutOptions{MediaType: "text/markdown", Idem: "long"}); err != nil {
		t.Fatal(err)
	}
	var out, errw bytes.Buffer
	if err := runCat(context.Background(), c, &out, &errw, catOpts{space: "s", path: "/long.md", text: true, offset: -1, maxChars: 10}); err != nil {
		t.Fatal(err)
	}
	if out.String() != strings.Repeat("字", 10) || errw.String() != "truncated: 10 of 30 characters; continue with --offset 10\n" {
		t.Fatalf("%q / %q", out.String(), errw.String())
	}
	out.Reset()
	errw.Reset()
	if err := runCat(context.Background(), c, &out, &errw, catOpts{space: "s", path: "/long.md", text: true, offset: 10}); err != nil {
		t.Fatal(err)
	}
	if out.String() != strings.Repeat("字", 20) || errw.Len() != 0 {
		t.Fatalf("the rest: %q / %q", out.String(), errw.String())
	}
	// The window flags belong to --text, and their ranges are checked before the server is asked.
	for name, o := range map[string]catOpts{
		"offset without --text":    {space: "s", path: "/long.md", offset: 5},
		"max-chars without --text": {space: "s", path: "/long.md", offset: -1, maxChars: 5},
		"offset too large":         {space: "s", path: "/long.md", text: true, offset: 2000001},
		"max-chars too large":      {space: "s", path: "/long.md", text: true, offset: -1, maxChars: 100001},
		"max-chars negative":       {space: "s", path: "/long.md", text: true, offset: -1, maxChars: -2},
	} {
		if err := runCat(context.Background(), c, &out, &errw, o); err == nil || api.StatusOf(err) != 0 {
			t.Errorf("%s: %v", name, err)
		}
	}
}

// pull through the command: files arrive, nothing is written to the state directory sync uses, and no branch exists.
func TestPullCommand(t *testing.T) {
	c := fakeSpace(t)
	dir := filepath.Join(t.TempDir(), "out")
	code, err := cmdPull(context.Background(), []string{dir, "--space", "s", "--path", "notes/"})
	if code != 0 || err != nil {
		t.Fatalf("code %d: %v", code, err)
	}
	b, err := os.ReadFile(filepath.Join(dir, "笔记", "会议 纪要.md"))
	if err != nil || string(b) != "中文" {
		t.Fatalf("%q %v", b, err)
	}
	if _, err := os.Stat(filepath.Join(dir, pull.ManifestName)); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(os.Getenv("MIRABASE_STATE_DIR")); err == nil {
		t.Fatal("pull wrote to the state directory")
	}
	if bs, _ := c.ListBranches(context.Background(), "s"); len(bs) != 0 {
		t.Fatalf("pull created a branch: %v", bs)
	}
	if code, err = cmdPull(context.Background(), []string{dir, "--space", "s", "--path", "/missing"}); code != 1 || err == nil {
		t.Fatalf("a missing path: code %d, %v", code, err)
	}
}

// A file edited in the directory is kept and reported, in the summary line and in --json; --force overwrites it.
func TestPullCommandKeepsLocalEdits(t *testing.T) {
	fakeSpace(t)
	dir := filepath.Join(t.TempDir(), "out")
	var out bytes.Buffer
	pullTo := func(args ...string) (int, string) {
		t.Helper()
		out.Reset()
		code, _ := runPull(context.Background(), &out, append([]string{dir, "--space", "s", "--path", "/notes"}, args...))
		return code, out.String()
	}
	if code, got := pullTo(); code != 0 || got != "/notes of Space s -> "+dir+": 2 downloaded, 0 unchanged, 0 kept (modified locally), 0 failed\n" {
		t.Fatalf("first: %d %q", code, got)
	}
	edited := filepath.Join(dir, "plan.md")
	os.WriteFile(edited, []byte("my own plan"), 0o644)
	if code, got := pullTo(); code != 0 || !strings.Contains(got, "0 downloaded, 1 unchanged, 1 kept (modified locally), 0 failed") {
		t.Fatalf("second: %d %q", code, got)
	}
	code, got := pullTo("--json")
	var summary struct {
		Downloaded, Unchanged, Failed int
		Kept                          []struct{ Path, Status string }
	}
	if err := json.Unmarshal([]byte(got), &summary); err != nil || code != 0 {
		t.Fatalf("%d %q: %v", code, got, err)
	}
	if summary.Unchanged != 1 || len(summary.Kept) != 1 || summary.Kept[0].Path != "/notes/plan.md" || summary.Kept[0].Status != "kept (modified locally)" {
		t.Fatalf("json: %s", got)
	}
	if b, _ := os.ReadFile(edited); string(b) != "my own plan" {
		t.Fatalf("the edit was overwritten: %q", b)
	}
	if code, got = pullTo("--force"); code != 0 || !strings.Contains(got, "1 downloaded, 1 unchanged, 0 kept (modified locally), 0 failed") {
		t.Fatalf("force: %d %q", code, got)
	}
	if b, _ := os.ReadFile(edited); string(b) != "the plan" {
		t.Fatalf("--force did not restore the server's version: %q", b)
	}
}

func TestPullRefusesASyncDirectory(t *testing.T) {
	fakeSpace(t)
	dir := t.TempDir()
	sd := filepath.Join(os.Getenv("MIRABASE_STATE_DIR"), "abc")
	if err := workspace.SaveMeta(sd, &workspace.Meta{ID: "abc", Dir: dir, Space: "s", Mode: "sync", Branch: "br_1"}); err != nil {
		t.Fatal(err)
	}
	for _, d := range []string{dir, filepath.Join(dir, "sub")} {
		code, err := cmdPull(context.Background(), []string{d, "--space", "s"})
		if code != 1 || err == nil || !strings.Contains(err.Error(), "mirabase sync") {
			t.Fatalf("%s: code %d, %v", d, code, err)
		}
	}
	if ents, _ := os.ReadDir(dir); len(ents) != 0 {
		t.Fatalf("something was written: %v", ents)
	}
}

// --offset and --max-chars are checked as given: a value out of range, zero included, is a usage error (exit 2),
// not a request the server answers with a 422 and not silently "not given".
func TestCatFlagsAreChecked(t *testing.T) {
	for _, args := range [][]string{
		{"/a.md", "--space", "s", "--text", "--max-chars", "0"},
		{"/a.md", "--space", "s", "--text", "--max-chars", "100001"},
		{"/a.md", "--space", "s", "--text", "--offset", "-1"},
		{"/a.md", "--space", "s", "--text", "--offset", "2000001"},
		{"/a.md", "--space", "s", "--offset", "5"},
		{"/a.md", "--space", "s", "--max-chars", "5"},
		{"--space", "s"},
	} {
		_, err := parseCat(args)
		var usage usageError
		if !errors.As(err, &usage) {
			t.Errorf("%v: %v", args, err)
		}
	}
	if code := exitCode(usageError{errors.New("x")}, 0); code != 2 {
		t.Fatalf("a usage error exits %d", code)
	}
	o, err := parseCat([]string{"notes/a.md", "--space", "s", "--text", "--offset", "0", "--max-chars", "100000"})
	if err != nil || o.path != "/notes/a.md" || o.offset != 0 || o.maxChars != 100000 || !o.text {
		t.Fatalf("%+v %v", o, err)
	}
	if o, err = parseCat([]string{"/a.md", "--space", "s"}); err != nil || o.offset != -1 || o.maxChars != 0 {
		t.Fatalf("not given: %+v %v", o, err)
	}
}

// ls prints a name with control characters quoted and escaped; --json carries it as JSON already does.
func TestLsEscapesControlCharacters(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		json.NewEncoder(w).Encode(api.TreePage{Data: []api.TreeNode{{Path: "/a\x1b[2J.md", Name: "a", Kind: "file"}, {Path: "/笔 记", Name: "笔 记", Kind: "dir"}}})
	}))
	defer srv.Close()
	c := api.New(srv.URL, "k")
	for _, long := range []bool{false, true} {
		got := ls(t, c, lsOpts{path: "/", long: long})
		if strings.Contains(got, "\x1b") || !strings.Contains(got, `"/a\x1b[2J.md"`) || !strings.Contains(got, "/笔 记/\n") {
			t.Fatalf("long=%v: %q", long, got)
		}
	}
	if got := ls(t, c, lsOpts{path: "/", json: true}); strings.Contains(got, "\x1b") || !strings.Contains(got, `"path":"/a\u001b[2J.md"`) {
		t.Fatalf("json: %q", got)
	}
}

// pull --dry-run lists every file it would download, prints the summary saying nothing was written, supports --json
// and --force, explains the --text caveat, and writes nothing to disk.
func TestPullCommandDryRun(t *testing.T) {
	c := fakeSpace(t)
	dir := filepath.Join(t.TempDir(), "out")
	var out bytes.Buffer
	pullTo := func(target string, args ...string) (int, string, error) {
		t.Helper()
		out.Reset()
		code, err := runPull(context.Background(), &out, append([]string{target, "--space", "s", "--path", "/notes"}, args...))
		return code, out.String(), err
	}

	// New directory: lists every file, prints summary saying nothing was written, and does not create dir.
	code, got, err := pullTo(dir, "--dry-run")
	wantNew := "would download /notes/plan.md\nwould download /notes/笔记/会议 纪要.md\n" +
		"/notes of Space s -> " + dir + ": 2 to download, 0 unchanged, 0 kept (modified locally), 0 failed (dry run; nothing was written)\n"
	if code != 0 || err != nil || got != wantNew {
		t.Fatalf("new dir: code=%d err=%v\ngot:\n%s\nwant:\n%s", code, err, got, wantNew)
	}
	if _, err := os.Stat(dir); !errors.Is(err, os.ErrNotExist) {
		t.Fatalf("dry run created %s: %v", dir, err)
	}

	// --dry-run --json on new directory.
	type drySummary struct {
		DryRun                        bool `json:"dry_run"`
		Downloaded, Unchanged, Failed int
		Kept                          []struct{ Path, Status string }
		Files                         []string `json:"files"`
		Note                          string   `json:"note"`
	}
	code, got, err = pullTo(dir, "--dry-run", "--json")
	var summary drySummary
	if err != nil || code != 0 || json.Unmarshal([]byte(got), &summary) != nil {
		t.Fatalf("new dir json: code=%d err=%v out=%q", code, err, got)
	}
	if !summary.DryRun || summary.Downloaded != 2 || summary.Unchanged != 0 || summary.Failed != 0 || len(summary.Kept) != 0 ||
		!slices.Equal(summary.Files, []string{"/notes/plan.md", "/notes/笔记/会议 纪要.md"}) || summary.Note != "" {
		t.Fatalf("new dir json: %+v (%s)", summary, got)
	}
	if _, err := os.Stat(dir); !errors.Is(err, os.ErrNotExist) {
		t.Fatalf("dry run --json created %s: %v", dir, err)
	}

	// Real pull, then verify real --json omits dry_run/files and dry-run --json includes empty "files":[].
	if code, _, err = pullTo(dir); code != 0 || err != nil {
		t.Fatalf("real pull: code=%d err=%v", code, err)
	}
	if code, got, err = pullTo(dir, "--json"); code != 0 || err != nil || strings.Contains(got, `"dry_run"`) || strings.Contains(got, `"files"`) {
		t.Fatalf("real json: code=%d err=%v out=%s", code, err, got)
	}
	code, got, err = pullTo(dir, "--dry-run", "--json")
	if code != 0 || err != nil || !strings.Contains(got, `"dry_run":true`) || !strings.Contains(got, `"files":[]`) {
		t.Fatalf("up-to-date dry json: code=%d err=%v out=%s", code, err, got)
	}

	// Second run after one file changed on the server.
	updated := "the updated plan"
	if _, err := c.PutFile(context.Background(), "s", "", "/notes/plan.md", strings.NewReader(updated), int64(len(updated)),
		api.PutOptions{MediaType: "text/markdown", Idem: "update-plan"}); err != nil {
		t.Fatal(err)
	}
	code, got, err = pullTo(dir, "--dry-run")
	wantChanged := "would download /notes/plan.md\n" +
		"/notes of Space s -> " + dir + ": 1 to download, 1 unchanged, 0 kept (modified locally), 0 failed (dry run; nothing was written)\n"
	if code != 0 || err != nil || got != wantChanged {
		t.Fatalf("server changed: code=%d err=%v\ngot:\n%s\nwant:\n%s", code, err, got, wantChanged)
	}
	if b, _ := os.ReadFile(filepath.Join(dir, "plan.md")); string(b) != "the plan" {
		t.Fatalf("dry run changed plan.md: %q", b)
	}

	// Locally modified file: kept without --force, listed with --force, and untouched on disk.
	edited := filepath.Join(dir, "plan.md")
	os.WriteFile(edited, []byte("my own plan"), 0o644)
	code, got, err = pullTo(dir, "--dry-run")
	if code != 0 || err != nil || strings.Contains(got, "would download") ||
		!strings.Contains(got, "0 to download, 1 unchanged, 1 kept (modified locally), 0 failed (dry run; nothing was written)") {
		t.Fatalf("modified without force: code=%d err=%v\n%s", code, err, got)
	}
	summary = drySummary{}
	code, got, err = pullTo(dir, "--dry-run", "--json")
	if code != 0 || err != nil || json.Unmarshal([]byte(got), &summary) != nil ||
		!summary.DryRun || summary.Downloaded != 0 || summary.Unchanged != 1 || len(summary.Files) != 0 ||
		len(summary.Kept) != 1 || summary.Kept[0].Path != "/notes/plan.md" || summary.Kept[0].Status != keptStatus {
		t.Fatalf("modified without force json: code=%d err=%v out=%s", code, err, got)
	}
	code, got, err = pullTo(dir, "--dry-run", "--force")
	if code != 0 || err != nil || !strings.Contains(got, "would download /notes/plan.md\n") ||
		!strings.Contains(got, "1 to download, 1 unchanged, 0 kept (modified locally), 0 failed (dry run; nothing was written)") {
		t.Fatalf("modified with force: code=%d err=%v\n%s", code, err, got)
	}
	summary = drySummary{}
	code, got, err = pullTo(dir, "--dry-run", "--force", "--json")
	if code != 0 || err != nil || json.Unmarshal([]byte(got), &summary) != nil ||
		!summary.DryRun || summary.Downloaded != 1 || summary.Unchanged != 1 || len(summary.Kept) != 0 ||
		!slices.Equal(summary.Files, []string{"/notes/plan.md"}) {
		t.Fatalf("modified with force json: code=%d err=%v out=%s", code, err, got)
	}
	if b, _ := os.ReadFile(edited); string(b) != "my own plan" {
		t.Fatalf("dry run --force overwrote local edit: %q", b)
	}

	// With --text, explain that files without a text version are only found during the real run.
	textDir := filepath.Join(t.TempDir(), "text-out")
	code, got, err = pullTo(textDir, "--dry-run", "--text")
	if code != 0 || err != nil || !strings.Contains(got, dryRunTextNote) || !strings.Contains(got, "(dry run; nothing was written)") {
		t.Fatalf("dry run --text: code=%d err=%v\n%s", code, err, got)
	}
	summary = drySummary{}
	code, got, err = pullTo(textDir, "--dry-run", "--text", "--json")
	if code != 0 || err != nil || json.Unmarshal([]byte(got), &summary) != nil ||
		!summary.DryRun || summary.Note != dryRunTextNote || len(summary.Files) != 2 {
		t.Fatalf("dry run --text --json: code=%d err=%v out=%s", code, err, got)
	}
	if _, err := os.Stat(textDir); !errors.Is(err, os.ErrNotExist) {
		t.Fatalf("dry run --text created %s: %v", textDir, err)
	}

	// Local obstruction on dry run reports failures and exits 1 with the dry-run failure message.
	obstructedDir := t.TempDir()
	if err := os.WriteFile(filepath.Join(obstructedDir, "笔记"), []byte("not a dir"), 0o644); err != nil {
		t.Fatal(err)
	}
	code, got, err = pullTo(obstructedDir, "--dry-run")
	if code != 1 || err == nil || !strings.Contains(err.Error(), "could not be downloaded") ||
		!strings.Contains(got, "would download /notes/plan.md\n") ||
		strings.Contains(got, "would download /notes/笔记/会议 纪要.md") {
		t.Fatalf("obstructed dry run: code=%d err=%v\n%s", code, err, got)
	}
}

func TestPullHelpDescribesDryRun(t *testing.T) {
	var o pullFlags
	fs := newPullFlagSet(&o)
	var out bytes.Buffer
	fs.SetOutput(&out)
	fs.Usage()
	help := out.String()
	for _, want := range []string{"[--dry-run]", "-dry-run", "write nothing"} {
		if !strings.Contains(help, want) {
			t.Errorf("pull --help lacks %q:\n%s", want, help)
		}
	}
}
