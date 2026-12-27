package mirabase

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

const writeJSON = `{"entry":{"id":"ent_1","space_id":"spc_1","title":"plan.md","latest_version_id":"ver_2","metadata":{},"file":{"path":"/plan.md","size":2,"media_type":"text/plain","etag":"\"ver_2\""},"knowledge":{"state":"readable"}},"version_id":"ver_2","previous_version_id":"ver_1","version_created":true}`

func TestFilesWriteSendsConditionsAndQuery(t *testing.T) {
	f := newFakeServer(t)
	f.route("PUT", "/v2/spaces/spc_1/files", jsonReply(200, writeJSON, "Mirabase-Tokens-Charged", "1"))
	c, _ := newTestClient(t, f, WithSpace("spc_1"))
	at := time.Date(2026, 11, 20, 9, 30, 0, 0, time.FixedZone("CST", 8*3600))
	res, err := c.Files.Write(context.Background(), "/notes/plan.md", []byte("hi"), &FileWriteParams{
		IfMatch: `"ver_1"`, WaitSeconds: 3, SessionID: "chat-1", OccurredAt: &at,
		Metadata: Metadata{"status": "final"}, MemoryExclude: Bool(true), ContentType: "text/markdown",
	})
	if err != nil {
		t.Fatal(err)
	}
	if res.VersionID != "ver_2" || res.Entry.File.Path != "/plan.md" || res.Meta.Tokens.Charged != 1 {
		t.Fatalf("%+v", res)
	}
	req := f.requests[0]
	q := req.Query
	if q["path"][0] != "/notes/plan.md" || q["session_id"][0] != "chat-1" || q["occurred_at"][0] != "2026-11-20T01:30:00Z" ||
		q["metadata"][0] != `{"status":"final"}` || q["memory_exclude"][0] != "true" {
		t.Fatalf("query %v", q)
	}
	h := req.Header
	if h.Get("If-Match") != `"ver_1"` || h.Get("Prefer") != "wait=3" || h.Get("Content-Type") != "text/markdown" || string(req.Body) != "hi" {
		t.Fatalf("headers %v body %q", h, req.Body)
	}
	if _, err := c.Files.WriteString(context.Background(), "/b.md", "x", &FileWriteParams{CreateOnly: true}); err != nil {
		t.Fatal(err)
	}
	second := f.requests[1]
	if second.Header.Get("If-None-Match") != "*" || second.Header.Get("Content-Type") != "text/plain" {
		t.Fatalf("create-only %v", second.Header)
	}
}

func TestFilesWriteSendsMessageAndBaseVersion(t *testing.T) {
	f := newFakeServer(t)
	f.route("PUT", "/v2/spaces/spc_1/files", jsonReply(200, strings.TrimSuffix(writeJSON, "}")+`,"base_version_id":"ver_0","stale_base":true}`))
	c, _ := newTestClient(t, f, WithSpace("spc_1"))
	res, err := c.Files.WriteString(context.Background(), "/plan.md", "hi", &FileWriteParams{Message: "Fix the dates", BaseVersionID: "ver_0"})
	if err != nil {
		t.Fatal(err)
	}
	if res.BaseVersionID != "ver_0" || !res.StaleBase {
		t.Fatalf("%+v", res)
	}
	q := f.requests[0].Query
	if strings.Join(q["message"], ",") != "Fix the dates" || strings.Join(q["base_version_id"], ",") != "ver_0" {
		t.Fatalf("query %v", q)
	}
	if _, err := c.Files.WriteString(context.Background(), "/plan.md", "hi", nil); err != nil {
		t.Fatal(err)
	}
	if q := f.requests[1].Query; q["message"] != nil || q["base_version_id"] != nil {
		t.Fatalf("unset fields were sent: %v", q)
	}
}

func TestFilesLargeWriteRefusesMessageAndBaseVersion(t *testing.T) {
	f := newFakeServer(t)
	// No pinned Space: even the default Space lookup must not be sent.
	c, _ := newTestClient(t, f)
	big := make([]byte, MaxPutBytes+1)
	for _, p := range []*FileWriteParams{{Message: "why"}, {BaseVersionID: "ver_1"}} {
		_, err := c.Files.Write(context.Background(), "/big.bin", big, p)
		var apiErr *Error
		if !errors.As(err, &apiErr) || apiErr.Code != "upload_unsupported_option" || apiErr.Action != "fix_request" {
			t.Fatalf("write %+v: %v", p, err)
		}
		if _, err := c.Files.Upload(context.Background(), "/big.bin", bytes.NewReader(big), int64(len(big)), p); !errors.As(err, &apiErr) || apiErr.Code != "upload_unsupported_option" {
			t.Fatalf("upload %+v: %v", p, err)
		}
	}
	if len(f.requests) != 0 {
		t.Fatalf("sent %d requests", len(f.requests))
	}
}

func TestFilesPreconditionFailed(t *testing.T) {
	f := newFakeServer(t)
	f.route("PUT", "/v2/spaces/spc_1/files", apiError(412, CodePreconditionFailed, `,"current_version_id":"ver_9"`))
	c, sleeps := newTestClient(t, f, WithSpace("spc_1"))
	_, err := c.Files.WriteString(context.Background(), "/a.md", "x", &FileWriteParams{IfMatch: `"ver_1"`})
	var apiErr *Error
	if !errors.As(err, &apiErr) || !errors.Is(err, ErrConflict) || apiErr.CurrentVersionID != "ver_9" || len(*sleeps) != 0 {
		t.Fatalf("%v", err)
	}
}

func TestFilesReadStatAndConditionalRead(t *testing.T) {
	f := newFakeServer(t)
	stat := []string{"ETag", `"ver_2"`, "Mirabase-Entry-Id", "ent_1", "Mirabase-Version-Id", "ver_2", "Mirabase-Knowledge-State", "indexed", "Content-Type", "text/plain"}
	f.queue("GET", "/v2/spaces/spc_1/files", func(w http.ResponseWriter, r *recorded) {
		for i := 0; i < len(stat); i += 2 {
			w.Header().Set(stat[i], stat[i+1])
		}
		_, _ = w.Write([]byte("hello"))
	})
	f.queue("GET", "/v2/spaces/spc_1/files", func(w http.ResponseWriter, r *recorded) {
		w.WriteHeader(http.StatusNotModified)
	})
	f.queue("GET", "/v2/spaces/spc_1/files", jsonReply(200, `{"entry_id":"ent_1","version_id":"ver_2","view":"text","text":"extracted"}`))
	f.route("HEAD", "/v2/spaces/spc_1/files", func(w http.ResponseWriter, r *recorded) {
		for i := 0; i < len(stat); i += 2 {
			w.Header().Set(stat[i], stat[i+1])
		}
		w.Header().Set("Content-Length", "5")
	})
	c, _ := newTestClient(t, f, WithSpace("spc_1"))
	ctx := context.Background()
	content, err := c.Files.Read(ctx, "/a.md", &FileReadParams{Version: "ver_2"})
	if err != nil || content.Text() != "hello" || content.Stat.ETag != `"ver_2"` || content.Stat.KnowledgeState != "indexed" || content.Stat.EntryID != "ent_1" {
		t.Fatalf("%v %+v", err, content)
	}
	if f.requests[0].Query["version"][0] != "ver_2" {
		t.Fatal("version not sent")
	}
	unchanged, err := c.Files.ReadIfChanged(ctx, "/a.md", `"ver_2"`, nil)
	if err != nil || unchanged != nil || f.requests[1].Header.Get("If-None-Match") != `"ver_2"` {
		t.Fatalf("%v %v", err, unchanged)
	}
	text, err := c.Files.ReadText(ctx, "/a.pdf", nil)
	if err != nil || text != "extracted" || f.requests[2].Query["view"][0] != "text" {
		t.Fatalf("%v %q", err, text)
	}
	st, err := c.Files.Stat(ctx, "/a.md", nil)
	if err != nil || st.Size != 5 || st.VersionID != "ver_2" {
		t.Fatalf("%v %+v", err, st)
	}
}

func TestFilesDeleteAndTree(t *testing.T) {
	f := newFakeServer(t)
	f.route("DELETE", "/v2/spaces/spc_1/files", jsonReply(200, `{"entry_id":"ent_1","deleted":true}`))
	f.route("GET", "/v2/spaces/spc_1/tree", jsonReply(200, `{"data":[{"path":"/notes","name":"notes","kind":"dir","updated_at":"2026-11-01T00:00:00Z"}],"changes_cursor":"chg_1"}`))
	c, sleeps := newTestClient(t, f, WithSpace("spc_1"))
	ctx := context.Background()
	del, err := c.Files.Delete(ctx, "/a.md", &FileDeleteParams{IfMatch: `"v"`})
	if err != nil || !del.Deleted || f.requests[0].Header.Get("If-Match") != `"v"` {
		t.Fatal(err)
	}
	nodes, err := c.Tree.List("/", &TreeListParams{Recursive: true}).Collect(ctx)
	if err != nil || len(nodes) != 1 || nodes[0].Kind != "dir" {
		t.Fatal(err)
	}
	q := f.requests[1].Query
	if q["recursive"][0] != "true" || q["path"][0] != "/" {
		t.Fatalf("%v", q)
	}
	f.route("DELETE", "/v2/spaces/spc_1/files", apiError(503, "unavailable", ""))
	if _, err := c.Files.Delete(ctx, "/b.md", nil); !errors.Is(err, ErrServer) || len(*sleeps) != 0 {
		t.Fatalf("a DELETE without Idempotency-Key was retried: %v %v", err, *sleeps)
	}
}

func TestEntriesList(t *testing.T) {
	f := newFakeServer(t)
	f.route("GET", "/v2/entries", jsonReply(200, `{"data":[{"id":"ent_1","space_id":"s","title":"t","latest_version_id":"v","metadata":{"status":"final"},"file":null,"knowledge":{"state":"indexed"}}]}`))
	f.route("GET", "/v2/entries/ent_1", jsonReply(200, `{"id":"ent_1","space_id":"s","title":"t","latest_version_id":"v","metadata":{},"file":null,"knowledge":{"state":"indexed"}}`))
	c, _ := newTestClient(t, f)
	entries, err := c.Entries.List(&EntryListParams{Metadata: Metadata{"status": "final"}, Trashed: true, Space: "s"}).Collect(context.Background())
	if err != nil || len(entries) != 1 || entries[0].Metadata["status"] != "final" {
		t.Fatal(err)
	}
	q := f.requests[0].Query
	if q["metadata"][0] != `{"status":"final"}` || q["trashed"][0] != "true" || q["space_id"][0] != "s" {
		t.Fatalf("%v", q)
	}
	if e, err := c.Entries.Get(context.Background(), "ent_1"); err != nil || e.Knowledge.State != "indexed" {
		t.Fatal(err)
	}
}

func TestFileVersionsListsByPath(t *testing.T) {
	f := newFakeServer(t).withDefaultSpace()
	const versions = "/v2/spaces/spc_default/files/versions"
	f.queue("GET", versions, jsonReply(200, `{"data":[{"id":"ver_2","entry_id":"ent_1","status":"published","updated_from":"ver_1","created_at":"2026-12-02T00:00:00Z"}],"next_cursor":"c2"}`))
	f.queue("GET", versions, jsonReply(200, `{"data":[{"id":"ver_1","entry_id":"ent_1","status":"published","created_at":"2026-12-01T00:00:00Z"}]}`))
	f.route("GET", "/v2/spaces/spc_user/files/versions", jsonReply(200, `{"data":[]}`))
	c, _ := newTestClient(t, f)
	ctx := context.Background()

	got, err := c.Files.Versions("/notes/plan.md", &FileVersionsParams{ListParams: ListParams{Limit: 1}}).Collect(ctx)
	if err != nil || len(got) != 2 || got[0].ID != "ver_2" || got[0].UpdatedFrom != "ver_1" || got[1].ID != "ver_1" {
		t.Fatalf("%+v %v", got, err)
	}
	pages := f.to("GET", versions)
	if len(pages) != 2 {
		t.Fatalf("%d pages fetched", len(pages))
	}
	if q := pages[0].Query; q["path"][0] != "/notes/plan.md" || q["limit"][0] != "1" || len(q["cursor"]) != 0 {
		t.Fatalf("first page %v", q)
	}
	if q := pages[1].Query; q["path"][0] != "/notes/plan.md" || q["cursor"][0] != "c2" {
		t.Fatalf("second page %v", q)
	}

	if _, err := c.Files.Versions("/a.md", &FileVersionsParams{Space: "spc_user"}).Collect(ctx); err != nil {
		t.Fatal(err)
	}
	if _, err := c.Space("spc_user").Files.Versions("/a.md", nil).Collect(ctx); err != nil {
		t.Fatal(err)
	}
	if n := len(f.to("GET", "/v2/spaces/spc_user/files/versions")); n != 2 {
		t.Fatalf("named and pinned Space listed %d times", n)
	}
}

func TestVersionsSayWhichAreProposedChanges(t *testing.T) {
	f := newFakeServer(t)
	f.route("GET", "/v2/entries/ent_1/versions", jsonReply(200, `{"data":[{"id":"ver_2","entry_id":"ent_1","status":"accepted","updated_from":"ver_1","created_at":"2026-12-02T00:00:00Z","proposal":{"id":"proposal_1","status":"open"}},{"id":"ver_1","entry_id":"ent_1","status":"published","created_at":"2026-12-01T00:00:00Z"}]}`))
	c, _ := newTestClient(t, f)

	versions, err := c.Entries.ListVersions("ent_1", nil).Collect(context.Background())
	if err != nil || len(versions) != 2 {
		t.Fatalf("%v %v", versions, err)
	}
	if p := versions[0].Proposal; p == nil || p.ID != "proposal_1" || p.Status != "open" || versions[1].Proposal != nil {
		t.Fatalf("%+v", versions)
	}
}

func TestEntryVersionsRevertAndRestore(t *testing.T) {
	f := newFakeServer(t)
	entry := `{"id":"ent_1","space_id":"s","title":"t","latest_version_id":"ver_3","metadata":{},"file":null,"knowledge":{"state":"indexed"}}`
	f.queue("GET", "/v2/entries/ent_1/versions", jsonReply(200, `{"data":[{"id":"ver_2","entry_id":"ent_1","status":"published","updated_from":"ver_1","message":"second","created_at":"2026-12-02T00:00:00Z","edit":{"kind":"patch"}}],"next_cursor":"c2"}`))
	f.queue("GET", "/v2/entries/ent_1/versions", jsonReply(200, `{"data":[{"id":"ver_1","entry_id":"ent_1","status":"published","created_at":"2026-12-01T00:00:00Z"}]}`))
	f.route("POST", "/v2/entries/ent_1/revert", jsonReply(200, entry))
	f.route("POST", "/v2/entries/ent_1/restore", jsonReply(200, entry))
	c, _ := newTestClient(t, f)
	ctx := context.Background()

	versions, err := c.Entries.ListVersions("ent_1", &ListParams{Limit: 1}).Collect(ctx)
	if err != nil || len(versions) != 2 {
		t.Fatalf("%v %v", versions, err)
	}
	if versions[0].ID != "ver_2" || versions[0].UpdatedFrom != "ver_1" || versions[0].Edit == nil || versions[0].Edit.Kind != "patch" || versions[1].Edit != nil {
		t.Fatalf("%+v", versions)
	}
	if q := f.requests[0].Query; q["limit"][0] != "1" || len(q["cursor"]) != 0 {
		t.Fatalf("%v", q)
	}
	if q := f.requests[1].Query; q["cursor"][0] != "c2" {
		t.Fatalf("%v", q)
	}

	reverted, err := c.Entries.Revert(ctx, "ent_1", "ver_1", `"etag-2"`)
	if err != nil || reverted.LatestVersionID != "ver_3" {
		t.Fatal(err)
	}
	revert := f.requests[2]
	var body map[string]string
	if err := json.Unmarshal(revert.Body, &body); err != nil || body["version_id"] != "ver_1" || len(body) != 1 {
		t.Fatalf("%s", revert.Body)
	}
	if revert.Header.Get("If-Match") != `"etag-2"` || revert.Header.Get("Idempotency-Key") == "" {
		t.Fatalf("%v", revert.Header)
	}
	if _, err := c.Entries.Revert(ctx, "ent_1", "ver_1", ""); err != nil || f.requests[3].Header.Get("If-Match") != "" {
		t.Fatal("a revert without ifMatch sends no If-Match", err)
	}

	restored, err := c.Entries.Restore(ctx, "ent_1")
	if err != nil || restored.ID != "ent_1" {
		t.Fatal(err)
	}
	if restore := f.requests[4]; restore.Method != "POST" || restore.Header.Get("Idempotency-Key") == "" || len(restore.Body) != 0 {
		t.Fatalf("%s %v %q", restore.Method, restore.Header, restore.Body)
	}
}

func TestEntriesDiff(t *testing.T) {
	f := newFakeServer(t)
	const path = "/v2/entries/ent_1/diff"
	f.queue("GET", path, jsonReply(200, `{"entry_id":"ent_1","from_version_id":"ver_1","to_version_id":"ver_3","identical":false,"basis":"original","unified_diff":"@@ -1 +1 @@\n-old\n+new\n"}`, "X-Request-Id", "req_diff_1"))
	f.queue("GET", path, jsonReply(200, `{"entry_id":"ent_1","from_version_id":"ver_1","to_version_id":"ver_2","identical":true,"basis":"original","unified_diff":""}`))
	f.queue("GET", path, jsonReply(200, `{"entry_id":"ent_1","from_version_id":"ver_1","to_version_id":"ver_4","identical":false,"basis":"text","diff_omitted":"content_not_ready"}`))
	c, _ := newTestClient(t, f)
	ctx := context.Background()

	normal, err := c.Entries.Diff(ctx, "ent_1", "ver_1", "")
	if err != nil {
		t.Fatal(err)
	}
	if normal.EntryID != "ent_1" || normal.FromVersionID != "ver_1" || normal.ToVersionID != "ver_3" ||
		normal.Identical || normal.Basis != "original" || normal.UnifiedDiff != "@@ -1 +1 @@\n-old\n+new\n" ||
		normal.DiffOmitted != "" || normal.Meta.RequestID != "req_diff_1" {
		t.Fatalf("normal diff %+v", normal)
	}
	if q := f.requests[0].Query; strings.Join(q["from"], ",") != "ver_1" || q["to"] != nil {
		t.Fatalf("omitted to query %v", q)
	}

	identical, err := c.Entries.Diff(ctx, "ent_1", "ver_1", "ver_2")
	if err != nil {
		t.Fatal(err)
	}
	if !identical.Identical || identical.ToVersionID != "ver_2" || identical.UnifiedDiff != "" || identical.DiffOmitted != "" {
		t.Fatalf("identical diff %+v", identical)
	}
	if q := f.requests[1].Query; strings.Join(q["from"], ",") != "ver_1" || strings.Join(q["to"], ",") != "ver_2" {
		t.Fatalf("explicit to query %v", q)
	}

	omitted, err := c.Entries.Diff(ctx, "ent_1", "ver_1", "ver_4")
	if err != nil {
		t.Fatal(err)
	}
	if omitted.Identical || omitted.Basis != "text" || omitted.UnifiedDiff != "" || omitted.DiffOmitted != "content_not_ready" {
		t.Fatalf("omitted diff %+v", omitted)
	}
}

func TestFilesDiffByPath(t *testing.T) {
	f := newFakeServer(t).withDefaultSpace()
	const defaultDiff = "/v2/spaces/spc_default/files/diff"
	const userDiff = "/v2/spaces/spc_user/files/diff"
	f.route("GET", defaultDiff, jsonReply(200, `{"entry_id":"ent_1","from_version_id":"ver_1","to_version_id":"ver_3","identical":false,"basis":"original","unified_diff":"@@ -1 +1 @@\n-a\n+b\n"}`, "X-Request-Id", "req_file_diff"))
	f.queue("GET", userDiff, jsonReply(200, `{"entry_id":"ent_2","from_version_id":"ver_1","to_version_id":"ver_2","identical":true,"basis":"original","unified_diff":""}`))
	f.queue("GET", userDiff, jsonReply(200, `{"entry_id":"ent_2","from_version_id":"ver_1","to_version_id":"ver_3","identical":false,"basis":"text","diff_omitted":"too_large"}`))
	c, _ := newTestClient(t, f)
	ctx := context.Background()

	normal, err := c.Files.Diff(ctx, "/notes/plan.md", "ver_1", nil)
	if err != nil {
		t.Fatal(err)
	}
	if normal.EntryID != "ent_1" || normal.FromVersionID != "ver_1" || normal.ToVersionID != "ver_3" ||
		normal.Identical || normal.Basis != "original" || normal.UnifiedDiff != "@@ -1 +1 @@\n-a\n+b\n" ||
		normal.DiffOmitted != "" || normal.Meta.RequestID != "req_file_diff" {
		t.Fatalf("normal diff %+v", normal)
	}
	defaultReqs := f.to("GET", defaultDiff)
	if len(defaultReqs) != 1 {
		t.Fatalf("expected 1 default Space diff request, got %d", len(defaultReqs))
	}
	if q := defaultReqs[0].Query; strings.Join(q["path"], ",") != "/notes/plan.md" || strings.Join(q["from"], ",") != "ver_1" || q["to"] != nil {
		t.Fatalf("default diff query %v", q)
	}

	identical, err := c.Files.Diff(ctx, "/notes/plan.md", "ver_1", &FileDiffParams{Space: "spc_user", To: "ver_2"})
	if err != nil {
		t.Fatal(err)
	}
	if !identical.Identical || identical.ToVersionID != "ver_2" || identical.UnifiedDiff != "" || identical.DiffOmitted != "" {
		t.Fatalf("identical diff %+v", identical)
	}

	omitted, err := c.Space("spc_user").Files.Diff(ctx, "/notes/plan.md", "ver_1", nil)
	if err != nil {
		t.Fatal(err)
	}
	if omitted.Identical || omitted.Basis != "text" || omitted.UnifiedDiff != "" || omitted.DiffOmitted != "too_large" {
		t.Fatalf("omitted diff %+v", omitted)
	}

	userReqs := f.to("GET", userDiff)
	if len(userReqs) != 2 {
		t.Fatalf("expected 2 user Space diff requests, got %d", len(userReqs))
	}
	if q := userReqs[0].Query; strings.Join(q["path"], ",") != "/notes/plan.md" || strings.Join(q["from"], ",") != "ver_1" || strings.Join(q["to"], ",") != "ver_2" {
		t.Fatalf("explicit space+to query %v", q)
	}
	if q := userReqs[1].Query; strings.Join(q["path"], ",") != "/notes/plan.md" || strings.Join(q["from"], ",") != "ver_1" || q["to"] != nil {
		t.Fatalf("pinned space query %v", q)
	}

	before := len(f.requests)
	_, err = c.Files.Diff(ctx, "/notes/plan.md", "ver_1", &FileDiffParams{Space: "  "})
	assertInvalidSpaceID(t, "Files.Diff", err)
	if len(f.requests) != before {
		t.Fatalf("whitespace Space sent a request")
	}
}

func TestUploadSendsPartsWithoutTheKey(t *testing.T) {
	f := newFakeServer(t)
	content := []byte("abcdefghij") // part_size 4: parts abcd, efgh, ij
	var mu sync.Mutex
	parts := map[int]string{}
	f.route("POST", "/v2/spaces/spc_1/uploads", jsonReply(201, `{"id":"upl_1","path":"/big.bin","part_size":4,"expires_at":"2026-11-22T00:00:00Z"}`))
	f.route("POST", "/v2/uploads/upl_1/parts", func(w http.ResponseWriter, r *recorded) {
		var body struct {
			PartNumbers []int `json:"part_numbers"`
		}
		_ = json.Unmarshal(r.Body, &body)
		var targets []string
		for _, n := range body.PartNumbers {
			targets = append(targets, `{"part_number":`+strconv.Itoa(n)+`,"url":"`+f.URL+`/store/part`+strconv.Itoa(n)+`?X-Sig=abc"}`)
		}
		jsonReply(200, `{"data":[`+strings.Join(targets, ",")+`],"received":[],"expires_at":"2026-11-22T00:00:00Z","required_headers":{"content-type":"application/octet-stream"}}`)(w, r)
	})
	for n := 1; n <= 3; n++ {
		f.route("PUT", "/store/part"+strconv.Itoa(n), func(w http.ResponseWriter, r *recorded) {
			mu.Lock()
			parts[n] = string(r.Body)
			mu.Unlock()
			w.Header().Set("ETag", `"e`+strconv.Itoa(n)+`"`)
		})
	}
	f.queue("PUT", "/store/part2", apiError(500, "store_busy", ""))
	f.route("POST", "/v2/uploads/upl_1/complete", jsonReply(200, writeJSON))
	c, _ := newTestClient(t, f, WithSpace("spc_1"))
	res, err := c.Files.Upload(context.Background(), "/big.bin", bytes.NewReader(content), int64(len(content)), &FileWriteParams{SessionID: "s1"})
	if err != nil || res.VersionID != "ver_2" {
		t.Fatal(err)
	}
	if parts[1] != "abcd" || parts[2] != "efgh" || parts[3] != "ij" {
		t.Fatalf("parts %v", parts)
	}
	for n := 1; n <= 3; n++ {
		for _, r := range f.to("PUT", "/store/part"+strconv.Itoa(n)) {
			if r.Header.Get("Authorization") != "" || r.Header.Get("Content-Type") != "application/octet-stream" {
				t.Fatalf("part %d headers %v", n, r.Header)
			}
		}
	}
	create := f.to("POST", "/v2/spaces/spc_1/uploads")[0]
	sum := sha256.Sum256(content)
	want := `{"checksum_sha256":"` + base64.StdEncoding.EncodeToString(sum[:]) + `","media_type":"application/octet-stream","path":"/big.bin","size":10}`
	if string(create.Body) != want {
		t.Fatalf("create body %s", create.Body)
	}
	complete := f.to("POST", "/v2/uploads/upl_1/complete")[0]
	if string(complete.Body) != `{"parts":[{"part_number":1,"etag":"\"e1\""},{"part_number":2,"etag":"\"e2\""},{"part_number":3,"etag":"\"e3\""}],"session_id":"s1"}` {
		t.Fatalf("complete body %s", complete.Body)
	}
}

// The options of a call hold for every request of its upload; its headers and its Idempotency-Key go with the first one.
func TestUploadKeepsTheLimitsOfTheCall(t *testing.T) {
	const parts, store, complete = "/v2/uploads/upl_3/parts", "/store/only", "/v2/uploads/upl_3/complete"
	f := newFakeServer(t)
	f.route("POST", "/v2/spaces/spc_1/uploads", jsonReply(201, `{"id":"upl_3","path":"/x","part_size":4,"expires_at":"2026-11-22T00:00:00Z"}`))
	f.route("POST", parts, jsonReply(200, `{"data":[{"part_number":1,"url":"`+f.URL+store+`"}],"received":[],"expires_at":"2026-11-22T00:00:00Z","required_headers":{"content-type":"application/octet-stream"}}`))
	f.route("PUT", store, func(w http.ResponseWriter, _ *recorded) { w.Header().Set("ETag", `"e1"`) })
	f.route("POST", complete, jsonReply(200, writeJSON))
	f.route("POST", "/v2/uploads/upl_3/abort", func(w http.ResponseWriter, _ *recorded) { w.WriteHeader(204) })
	for range 5 {
		f.queue("POST", parts, apiError(503, "unavailable", ""))
		f.queue("PUT", store, apiError(503, "slow_down", ""))
		f.queue("POST", complete, apiError(503, "unavailable", ""))
	}
	c, _ := newTestClient(t, f, WithSpace("spc_1"), WithMaxRetries(0))
	upload := func(opts ...RequestOption) error {
		_, err := c.Files.Upload(context.Background(), "/x", bytes.NewReader([]byte("abc")), 3, nil, opts...)
		return err
	}
	if err := upload(WithRequestMaxRetries(5), WithIdempotencyKey("mine"), WithHeader("X-First", "1")); err != nil {
		t.Fatal(err)
	}
	for method, path := range map[string]string{"PUT": store, "POST": complete} {
		if got := len(f.to(method, path)); got != 6 {
			t.Fatalf("%s %s: %d requests, want 6", method, path, got)
		}
	}
	if got := f.to("POST", parts); len(got) != 6 || got[0].Header.Get("X-First") != "" || got[0].Header.Get("Idempotency-Key") != "" {
		t.Fatalf("%d requests, first headers %v", len(got), got[0].Header)
	}
	f.queue("PUT", store, apiError(503, "slow_down", ""))
	c, _ = newTestClient(t, f, WithSpace("spc_1"))
	if err := upload(WithRequestMaxRetries(0)); err == nil || len(f.to("PUT", store)) != 7 {
		t.Fatalf("err %v after %d requests, want no retry", err, len(f.to("PUT", store)))
	}
}

// late holds requests to one path back for delay. The other requests ignore their timeout, so a slow machine cannot
// fail them.
type late struct {
	path  string
	delay time.Duration
	sent  atomic.Int32
}

func (l *late) RoundTrip(r *http.Request) (*http.Response, error) {
	if r.URL.Path != l.path {
		return http.DefaultTransport.RoundTrip(r.WithContext(context.WithoutCancel(r.Context())))
	}
	l.sent.Add(1)
	select {
	case <-r.Context().Done():
		return nil, r.Context().Err()
	case <-time.After(l.delay):
		return http.DefaultTransport.RoundTrip(r)
	}
}

// The service reads the whole file in the completion, and a part can be 16 MiB on a slow line: both need the time the
// caller gave. The request that abandons the session after a failure keeps to it as well.
func TestUploadUsesTheTimeoutOfTheCall(t *testing.T) {
	const store, complete, abort = "/store/only", "/v2/uploads/upl_4/complete", "/v2/uploads/upl_4/abort"
	f := newFakeServer(t)
	f.route("POST", "/v2/spaces/spc_1/uploads", jsonReply(201, `{"id":"upl_4","path":"/x","part_size":4,"expires_at":"2026-11-22T00:00:00Z"}`))
	f.route("POST", "/v2/uploads/upl_4/parts", jsonReply(200, `{"data":[{"part_number":1,"url":"`+f.URL+store+`?sig=abc"}],"received":[],"expires_at":"2026-11-22T00:00:00Z","required_headers":{"content-type":"application/octet-stream"}}`))
	f.route("PUT", store, func(w http.ResponseWriter, _ *recorded) { w.Header().Set("ETag", `"e1"`) })
	f.route("POST", complete, jsonReply(200, writeJSON))
	f.route("POST", abort, func(w http.ResponseWriter, _ *recorded) { w.WriteHeader(204) })
	upload := func(l *late, client time.Duration, opts ...RequestOption) error {
		c, _ := newTestClient(t, f, WithSpace("spc_1"), WithTimeout(client), WithHTTPClient(&http.Client{Transport: l}))
		_, err := c.Files.Upload(context.Background(), "/x", bytes.NewReader([]byte("abc")), 3, nil, opts...)
		return err
	}
	for path, request := range map[string]string{store: "PUT <presigned>", complete: "POST " + complete} {
		if err := upload(&late{path: path, delay: 300 * time.Millisecond}, 100*time.Millisecond, WithRequestTimeout(30*time.Second)); err != nil {
			t.Errorf("%s within the timeout of the call: %v", request, err)
		}
		err := upload(&late{path: path, delay: 10 * time.Second}, 30*time.Second, WithRequestTimeout(200*time.Millisecond), WithRequestMaxRetries(0))
		if err == nil || !strings.Contains(err.Error(), request+" timed out after 200ms.") || strings.Contains(err.Error(), "sig=abc") {
			t.Errorf("%s past the timeout of the call: %v", request, err)
		}
	}
	f.queue("POST", complete, apiError(413, "too_large", ""))
	l := &late{path: abort, delay: 10 * time.Second}
	err := upload(l, 30*time.Second, WithRequestTimeout(200*time.Millisecond), WithRequestMaxRetries(1))
	var apiErr *Error
	if !errors.As(err, &apiErr) || apiErr.Code != "too_large" || l.sent.Load() != 2 {
		t.Errorf("%v after %d requests to abandon the session, want too_large after 2", err, l.sent.Load())
	}
}

// A service that takes nothing of the request for a while, as a slow line does, on a client whose default is 200 ms.
func TestFileBytesGetTimeForTheirSize(t *testing.T) {
	const files, store = "/v2/spaces/spc_1/files", "/store/only"
	size := 4 << 20
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case files, store:
			time.Sleep(600 * time.Millisecond)
			_, _ = io.Copy(io.Discard, r.Body)
			w.Header().Set("ETag", `"e1"`)
			_, _ = io.WriteString(w, writeJSON)
		case "/v2/spaces/spc_1/uploads":
			w.WriteHeader(201)
			fmt.Fprintf(w, `{"id":"upl_5","path":"/x","part_size":%d,"expires_at":"2026-11-22T00:00:00Z"}`, size)
		case "/v2/uploads/upl_5/parts":
			fmt.Fprintf(w, `{"data":[{"part_number":1,"url":"http://%s%s"}],"received":[],"expires_at":"2026-11-22T00:00:00Z","required_headers":{}}`, r.Host, store)
		case "/v2/uploads/upl_5/complete":
			_, _ = io.WriteString(w, writeJSON)
		default:
			w.WriteHeader(204)
		}
	}))
	defer srv.Close()
	content := make([]byte, size)
	send := map[string]func(*Client) error{
		"PUT " + files: func(c *Client) error {
			_, err := c.Files.Write(context.Background(), "/x", content, nil, WithRequestMaxRetries(0))
			return err
		},
		"PUT <presigned>": func(c *Client) error {
			_, err := c.Files.Upload(context.Background(), "/x", bytes.NewReader(content), int64(size), nil, WithRequestMaxRetries(0))
			return err
		},
	}
	for request, call := range send {
		c, err := NewClient(WithAPIKey(testKey), WithBaseURL(srv.URL), WithSpace("spc_1"))
		if err != nil {
			t.Fatal(err)
		}
		c.t.timeout = 200 * time.Millisecond
		if err := call(c); err != nil {
			t.Errorf("%s with the default timeout: %v", request, err)
		}
		if c, err = NewClient(WithAPIKey(testKey), WithBaseURL(srv.URL), WithSpace("spc_1"), WithTimeout(200*time.Millisecond)); err != nil {
			t.Fatal(err)
		}
		if err := call(c); err == nil || !strings.Contains(err.Error(), request+" timed out after 200ms.") {
			t.Errorf("%s with the timeout of the client: %v", request, err)
		}
	}
	c, _ := NewClient(WithAPIKey(testKey))
	for fileBytes, want := range map[int]time.Duration{0: time.Minute, 1 << 20: time.Minute, 16 << 20: 268435456 * time.Microsecond} {
		if got, _ := c.t.limits(requestConfig{}, fileBytes); got != want {
			t.Errorf("%d bytes: %s, want %s", fileBytes, got, want)
		}
	}
}

func TestUploadFailureAbortsTheSession(t *testing.T) {
	f := newFakeServer(t)
	f.route("POST", "/v2/spaces/spc_1/uploads", jsonReply(201, `{"id":"upl_2","path":"/x","part_size":4,"expires_at":"2026-11-22T00:00:00Z"}`))
	f.route("POST", "/v2/uploads/upl_2/parts", jsonReply(200, `{"data":[{"part_number":1,"url":"`+f.URL+`/store/bad"}],"received":[],"expires_at":"2026-11-22T00:00:00Z","required_headers":{"content-type":"application/octet-stream"}}`))
	f.route("PUT", "/store/bad", apiError(400, "bad_part", ""))
	f.route("POST", "/v2/uploads/upl_2/abort", func(w http.ResponseWriter, _ *recorded) { w.WriteHeader(204) })
	c, _ := newTestClient(t, f, WithSpace("spc_1"))
	_, err := c.Files.Upload(context.Background(), "/x", bytes.NewReader([]byte("abc")), 3, nil)
	if err == nil || len(f.to("POST", "/v2/uploads/upl_2/abort")) != 1 {
		t.Fatalf("%v", err)
	}
}

func TestUploadRejectsNegativeSizeAndShortReader(t *testing.T) {
	f := newFakeServer(t)
	c, _ := newTestClient(t, f, WithSpace("spc_1"))
	if _, err := c.Files.Upload(context.Background(), "/x", bytes.NewReader([]byte("abc")), -1, nil); err == nil {
		t.Fatal("negative upload size was accepted")
	}
	if _, err := c.Files.Upload(context.Background(), "/x", nil, 3, nil); err == nil {
		t.Fatal("nil upload reader was accepted")
	}
	if _, err := c.Files.Upload(context.Background(), "/x", bytes.NewReader([]byte("abc")), 10, nil); err == nil {
		t.Fatal("upload size larger than reader was accepted")
	}
	if len(f.requests) != 0 {
		t.Fatalf("unexpected requests sent for invalid upload source: %d", len(f.requests))
	}
}

func TestUploadRejectsOutOfRangePartNumberAndAborts(t *testing.T) {
	for _, badPart := range []int{0, -1, 5} {
		t.Run("part_"+strconv.Itoa(badPart), func(t *testing.T) {
			f := newFakeServer(t)
			f.route("POST", "/v2/spaces/spc_1/uploads", jsonReply(201, `{"id":"upl_bad","path":"/x","part_size":4,"expires_at":"2026-11-22T00:00:00Z"}`))
			f.route("POST", "/v2/uploads/upl_bad/parts", jsonReply(200, `{"data":[{"part_number":`+strconv.Itoa(badPart)+`,"url":"`+f.URL+`/store/p"}],"received":[],"expires_at":"2026-11-22T00:00:00Z","required_headers":{}}`))
			f.route("POST", "/v2/uploads/upl_bad/abort", func(w http.ResponseWriter, _ *recorded) { w.WriteHeader(204) })
			c, _ := newTestClient(t, f, WithSpace("spc_1"))
			_, err := c.Files.Upload(context.Background(), "/x", bytes.NewReader([]byte("abcdef")), 6, nil)
			var apiErr *Error
			if !errors.As(err, &apiErr) || apiErr.Code != "invalid_response" {
				t.Fatalf("err = %v, want invalid_response *Error", err)
			}
			if len(f.to("POST", "/v2/uploads/upl_bad/abort")) != 1 {
				t.Fatalf("upload was not aborted on out-of-range part number %d", badPart)
			}
		})
	}
}

func TestUploadUsesTheStoredETagOfAPartWhoseURLExpired(t *testing.T) {
	f := newFakeServer(t)
	f.route("POST", "/v2/spaces/spc_1/uploads", jsonReply(201, `{"id":"upl_6","path":"/x","part_size":4,"expires_at":"2026-11-22T00:00:00Z"}`))
	f.queue("POST", "/v2/uploads/upl_6/parts", jsonReply(200, `{"data":[{"part_number":1,"url":"`+f.URL+`/store/p1"}],"received":[],"expires_at":"2026-11-22T00:00:00Z","required_headers":{}}`))
	f.queue("POST", "/v2/uploads/upl_6/parts", jsonReply(200, `{"data":[],"received":[{"part_number":1,"etag":"stored-1"}],"expires_at":"2026-11-22T00:00:00Z","required_headers":{}}`))
	f.route("PUT", "/store/p1", apiError(403, "expired", ""))
	f.route("POST", "/v2/uploads/upl_6/complete", jsonReply(200, writeJSON))
	f.route("POST", "/v2/uploads/upl_6/abort", func(w http.ResponseWriter, _ *recorded) { w.WriteHeader(204) })
	c, _ := newTestClient(t, f, WithSpace("spc_1"))
	if _, err := c.Files.Upload(context.Background(), "/x", bytes.NewReader([]byte("abcd")), 4, nil); err != nil {
		t.Fatal(err)
	}
	if done := f.to("POST", "/v2/uploads/upl_6/complete"); len(done) != 1 || !strings.Contains(string(done[0].Body), `"etag":"stored-1"`) {
		t.Fatalf("%+v", done)
	}
}

func TestUploadRefreshAfter403UsesRefreshedHeaders(t *testing.T) {
	f := newFakeServer(t)
	f.route("POST", "/v2/spaces/spc_1/uploads", jsonReply(201, `{"id":"upl_403","path":"/x","part_size":4,"expires_at":"2026-11-22T00:00:00Z"}`))
	f.queue("POST", "/v2/uploads/upl_403/parts", jsonReply(200, `{"data":[{"part_number":1,"url":"`+f.URL+`/store/p1-old"}],"received":[],"expires_at":"2026-11-22T00:00:00Z","required_headers":{"x-upload-token":"stale"}}`))
	f.queue("POST", "/v2/uploads/upl_403/parts", jsonReply(200, `{"data":[{"part_number":1,"url":"`+f.URL+`/store/p1-new"}],"received":[],"expires_at":"2026-11-22T00:00:00Z","required_headers":{"x-upload-token":"fresh"}}`))
	f.route("PUT", "/store/p1-old", apiError(403, "expired", ""))
	f.route("PUT", "/store/p1-new", func(w http.ResponseWriter, r *recorded) {
		if r.Header.Get("X-Upload-Token") != "fresh" {
			w.WriteHeader(http.StatusForbidden)
			return
		}
		w.Header().Set("ETag", `"e1"`)
	})
	f.route("POST", "/v2/uploads/upl_403/complete", jsonReply(200, writeJSON))
	f.route("POST", "/v2/uploads/upl_403/abort", func(w http.ResponseWriter, _ *recorded) { w.WriteHeader(204) })
	c, _ := newTestClient(t, f, WithSpace("spc_1"))
	res, err := c.Files.Upload(context.Background(), "/x", bytes.NewReader([]byte("abcd")), 4, nil)
	if err != nil || res.VersionID != "ver_2" {
		t.Fatalf("upload after 403 refresh failed: %v %+v", err, res)
	}
	puts := f.to("PUT", "/store/p1-new")
	if len(puts) != 1 || puts[0].Header.Get("X-Upload-Token") != "fresh" {
		t.Fatalf("refreshed PUT headers = %+v", puts)
	}
}

func TestUploadCombinesReceivedReceiptsAndMissingTargets(t *testing.T) {
	f := newFakeServer(t)
	f.route("POST", "/v2/spaces/spc_1/uploads", jsonReply(201, `{"id":"upl_mixed","path":"/x","part_size":4,"expires_at":"2026-11-22T00:00:00Z"}`))
	f.queue("POST", "/v2/uploads/upl_mixed/parts", jsonReply(200, `{"data":[{"part_number":3,"url":"`+f.URL+`/store/p3"},{"part_number":1,"url":"`+f.URL+`/store/p1"}],"received":[{"part_number":2,"etag":"\"e2\""}],"expires_at":"2026-11-22T00:00:00Z","required_headers":{"content-type":"application/octet-stream"}}`))
	f.route("PUT", "/store/p1", func(w http.ResponseWriter, _ *recorded) { w.Header().Set("ETag", `"e1"`) })
	f.route("PUT", "/store/p2", func(w http.ResponseWriter, _ *recorded) { w.Header().Set("ETag", `"e2-bad"`) })
	f.route("PUT", "/store/p3", func(w http.ResponseWriter, _ *recorded) { w.Header().Set("ETag", `"e3"`) })
	f.route("POST", "/v2/uploads/upl_mixed/complete", jsonReply(200, writeJSON))
	c, _ := newTestClient(t, f, WithSpace("spc_1"))
	res, err := c.Files.Upload(context.Background(), "/x", bytes.NewReader([]byte("abcdefghij")), 10, nil)
	if err != nil || res.VersionID != "ver_2" {
		t.Fatalf("mixed upload failed: %v %+v", err, res)
	}
	if got := string(f.to("PUT", "/store/p1")[0].Body); got != "abcd" {
		t.Fatalf("part 1 body = %q, want abcd", got)
	}
	if got := len(f.to("PUT", "/store/p2")); got != 0 {
		t.Fatalf("received part 2 was uploaded %d times", got)
	}
	if got := string(f.to("PUT", "/store/p3")[0].Body); got != "ij" {
		t.Fatalf("part 3 body = %q, want ij", got)
	}
	complete := f.to("POST", "/v2/uploads/upl_mixed/complete")[0]
	want := `{"parts":[{"part_number":1,"etag":"\"e1\""},{"part_number":2,"etag":"\"e2\""},{"part_number":3,"etag":"\"e3\""}]}`
	if string(complete.Body) != want {
		t.Fatalf("complete body = %s, want %s", complete.Body, want)
	}
}

func TestUploadCompletesFullyReceivedWithoutPUTs(t *testing.T) {
	f := newFakeServer(t)
	f.route("POST", "/v2/spaces/spc_1/uploads", jsonReply(201, `{"id":"upl_done","path":"/x","part_size":4,"expires_at":"2026-11-22T00:00:00Z"}`))
	f.queue("POST", "/v2/uploads/upl_done/parts", jsonReply(200, `{"data":[],"received":[{"part_number":3,"etag":"\"e3\""},{"part_number":1,"etag":"\"e1\""},{"part_number":2,"etag":"\"e2\""}],"expires_at":"2026-11-22T00:00:00Z"}`))
	f.route("POST", "/v2/uploads/upl_done/complete", jsonReply(200, writeJSON))
	c, _ := newTestClient(t, f, WithSpace("spc_1"))
	res, err := c.Files.Upload(context.Background(), "/x", bytes.NewReader([]byte("abcdefghij")), 10, nil)
	if err != nil || res.VersionID != "ver_2" {
		t.Fatalf("fully received upload failed: %v %+v", err, res)
	}
	for _, r := range f.requests {
		if r.Method == http.MethodPut {
			t.Fatalf("unexpected PUT to %s", r.Path)
		}
	}
	complete := f.to("POST", "/v2/uploads/upl_done/complete")[0]
	want := `{"parts":[{"part_number":1,"etag":"\"e1\""},{"part_number":2,"etag":"\"e2\""},{"part_number":3,"etag":"\"e3\""}]}`
	if string(complete.Body) != want {
		t.Fatalf("complete body = %s, want %s", complete.Body, want)
	}
}

func TestUploadFailsIncompleteBeforePuttingOtherParts(t *testing.T) {
	f := newFakeServer(t)
	f.route("POST", "/v2/spaces/spc_1/uploads", jsonReply(201, `{"id":"upl_missing","path":"/x","part_size":4,"expires_at":"2026-11-22T00:00:00Z"}`))
	f.queue("POST", "/v2/uploads/upl_missing/parts", jsonReply(200, `{"data":[{"part_number":2,"url":"`+f.URL+`/store/p2"}],"received":[{"part_number":1,"etag":"\"e1\""}],"expires_at":"2026-11-22T00:00:00Z","required_headers":{}}`))
	f.route("PUT", "/store/p2", func(w http.ResponseWriter, _ *recorded) { w.Header().Set("ETag", `"e2"`) })
	f.route("POST", "/v2/uploads/upl_missing/complete", jsonReply(200, writeJSON))
	f.route("POST", "/v2/uploads/upl_missing/abort", func(w http.ResponseWriter, _ *recorded) { w.WriteHeader(204) })
	c, _ := newTestClient(t, f, WithSpace("spc_1"))
	_, err := c.Files.Upload(context.Background(), "/x", bytes.NewReader([]byte("abcdefghij")), 10, nil)
	var apiErr *Error
	if !errors.As(err, &apiErr) || apiErr.Code != "upload_incomplete" {
		t.Fatalf("err = %v, want upload_incomplete", err)
	}
	if len(f.to("PUT", "/store/p2")) != 0 || len(f.to("POST", "/v2/uploads/upl_missing/complete")) != 0 || len(f.to("POST", "/v2/uploads/upl_missing/abort")) != 1 {
		t.Fatalf("unexpected requests after incomplete plan: %+v", f.requests)
	}
}

func TestUploadRejectsConflictingUnrequestedOutOfRangeAndEmptyEntries(t *testing.T) {
	cases := []struct {
		name string
		size int64
		body func(base string) string
	}{
		{"overlap", 6, func(b string) string {
			return `{"data":[{"part_number":1,"url":"` + b + `/store/p1"},{"part_number":2,"url":"` + b + `/store/p2"}],"received":[{"part_number":1,"etag":"\"e1\""}]}`
		}},
		{"conflicting_received", 6, func(b string) string {
			return `{"data":[{"part_number":2,"url":"` + b + `/store/p2"}],"received":[{"part_number":1,"etag":"\"e1\""},{"part_number":1,"etag":"\"e2\""}]}`
		}},
		{"conflicting_urls", 6, func(b string) string {
			return `{"data":[{"part_number":1,"url":"` + b + `/store/a"},{"part_number":1,"url":"` + b + `/store/b"},{"part_number":2,"url":"` + b + `/store/p2"}],"received":[]}`
		}},
		{"out_of_range_received", 6, func(b string) string {
			return `{"data":[{"part_number":1,"url":"` + b + `/store/p1"}],"received":[{"part_number":3,"etag":"\"e3\""}]}`
		}},
		{"unrequested_batch_boundary", 132, func(_ string) string {
			return `{"data":[],"received":[{"part_number":33,"etag":"\"e33\""}]}`
		}},
		{"empty_etag", 6, func(b string) string {
			return `{"data":[{"part_number":2,"url":"` + b + `/store/p2"}],"received":[{"part_number":1,"etag":"   "}]}`
		}},
		{"empty_url", 6, func(_ string) string {
			return `{"data":[{"part_number":1,"url":" "}],"received":[{"part_number":2,"etag":"\"e2\""}]}`
		}},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			f := newFakeServer(t)
			f.route("POST", "/v2/spaces/spc_1/uploads", jsonReply(201, `{"id":"upl_bad","path":"/x","part_size":4,"expires_at":"2026-11-22T00:00:00Z"}`))
			f.queue("POST", "/v2/uploads/upl_bad/parts", jsonReply(200, tc.body(f.URL)))
			f.route("PUT", "/store/p1", func(w http.ResponseWriter, _ *recorded) { w.Header().Set("ETag", `"e1"`) })
			f.route("PUT", "/store/p2", func(w http.ResponseWriter, _ *recorded) { w.Header().Set("ETag", `"e2"`) })
			f.route("POST", "/v2/uploads/upl_bad/complete", jsonReply(200, writeJSON))
			f.route("POST", "/v2/uploads/upl_bad/abort", func(w http.ResponseWriter, _ *recorded) { w.WriteHeader(204) })
			c, _ := newTestClient(t, f, WithSpace("spc_1"))
			_, err := c.Files.Upload(context.Background(), "/x", bytes.NewReader(make([]byte, tc.size)), tc.size, nil)
			var apiErr *Error
			if !errors.As(err, &apiErr) || apiErr.Code != "invalid_response" || apiErr.Retryable == nil || *apiErr.Retryable || IsRetryable(err) {
				t.Fatalf("err = %v, want explicit non-retryable invalid_response", err)
			}
			for _, r := range f.requests {
				if r.Method == http.MethodPut {
					t.Fatalf("unexpected PUT to %s", r.Path)
				}
			}
			if len(f.to("POST", "/v2/uploads/upl_bad/complete")) != 0 || len(f.to("POST", "/v2/uploads/upl_bad/abort")) != 1 {
				t.Fatalf("expected abort without complete, got %+v", f.requests)
			}
		})
	}
}

func TestUploadDeduplicatesIdenticalReceivedAndTargets(t *testing.T) {
	f := newFakeServer(t)
	f.route("POST", "/v2/spaces/spc_1/uploads", jsonReply(201, `{"id":"upl_dup","path":"/x","part_size":4,"expires_at":"2026-11-22T00:00:00Z"}`))
	f.queue("POST", "/v2/uploads/upl_dup/parts", jsonReply(200, `{"data":[{"part_number":2,"url":"`+f.URL+`/store/p2"},{"part_number":2,"url":"`+f.URL+`/store/p2"}],"received":[{"part_number":1,"etag":"\"e1\""},{"part_number":1,"etag":"\"e1\""}],"required_headers":{}}`))
	f.route("PUT", "/store/p2", func(w http.ResponseWriter, _ *recorded) { w.Header().Set("ETag", `"e2"`) })
	f.route("POST", "/v2/uploads/upl_dup/complete", jsonReply(200, writeJSON))
	c, _ := newTestClient(t, f, WithSpace("spc_1"))
	if _, err := c.Files.Upload(context.Background(), "/x", bytes.NewReader([]byte("abcdefgh")), 8, nil); err != nil {
		t.Fatal(err)
	}
	if len(f.to("PUT", "/store/p2")) != 1 {
		t.Fatalf("expected single PUT for part 2")
	}
	complete := f.to("POST", "/v2/uploads/upl_dup/complete")[0]
	if string(complete.Body) != `{"parts":[{"part_number":1,"etag":"\"e1\""},{"part_number":2,"etag":"\"e2\""}]}` {
		t.Fatalf("complete body = %s", complete.Body)
	}
}

func TestUploadRefreshAfter403AcceptsReceivedReceipt(t *testing.T) {
	f := newFakeServer(t)
	f.route("POST", "/v2/spaces/spc_1/uploads", jsonReply(201, `{"id":"upl_403_rcpt","path":"/x","part_size":4,"expires_at":"2026-11-22T00:00:00Z"}`))
	f.queue("POST", "/v2/uploads/upl_403_rcpt/parts", jsonReply(200, `{"data":[{"part_number":1,"url":"`+f.URL+`/store/p1-old"}],"received":[{"part_number":2,"etag":"\"e2\""}],"required_headers":{}}`))
	f.queue("POST", "/v2/uploads/upl_403_rcpt/parts", jsonReply(200, `{"data":[],"received":[{"part_number":1,"etag":"\"e1-received\""}],"required_headers":{}}`))
	f.route("PUT", "/store/p1-old", apiError(403, "expired", ""))
	f.route("POST", "/v2/uploads/upl_403_rcpt/complete", jsonReply(200, writeJSON))
	f.route("POST", "/v2/uploads/upl_403_rcpt/abort", func(w http.ResponseWriter, _ *recorded) { w.WriteHeader(204) })
	c, _ := newTestClient(t, f, WithSpace("spc_1"))
	res, err := c.Files.Upload(context.Background(), "/x", bytes.NewReader([]byte("abcdef")), 6, nil)
	if err != nil || res.VersionID != "ver_2" {
		t.Fatalf("upload failed: %v %+v", err, res)
	}
	if len(f.to("PUT", "/store/p1-old")) != 1 || len(f.to("POST", "/v2/uploads/upl_403_rcpt/abort")) != 0 {
		t.Fatalf("unexpected requests: %+v", f.requests)
	}
	complete := f.to("POST", "/v2/uploads/upl_403_rcpt/complete")[0]
	want := `{"parts":[{"part_number":1,"etag":"\"e1-received\""},{"part_number":2,"etag":"\"e2\""}]}`
	if string(complete.Body) != want {
		t.Fatalf("complete body = %s, want %s", complete.Body, want)
	}
}

func TestUploadRefreshAfter403RejectsConflictingPlan(t *testing.T) {
	f := newFakeServer(t)
	f.route("POST", "/v2/spaces/spc_1/uploads", jsonReply(201, `{"id":"upl_403_bad","path":"/x","part_size":4,"expires_at":"2026-11-22T00:00:00Z"}`))
	f.queue("POST", "/v2/uploads/upl_403_bad/parts", jsonReply(200, `{"data":[{"part_number":1,"url":"`+f.URL+`/store/p1-old"}],"received":[],"required_headers":{}}`))
	f.queue("POST", "/v2/uploads/upl_403_bad/parts", jsonReply(200, `{"data":[{"part_number":1,"url":"`+f.URL+`/store/p1-new"}],"received":[{"part_number":1,"etag":"\"e1\""}],"required_headers":{}}`))
	f.route("PUT", "/store/p1-old", apiError(403, "expired", ""))
	f.route("POST", "/v2/uploads/upl_403_bad/complete", jsonReply(200, writeJSON))
	f.route("POST", "/v2/uploads/upl_403_bad/abort", func(w http.ResponseWriter, _ *recorded) { w.WriteHeader(204) })
	c, _ := newTestClient(t, f, WithSpace("spc_1"))
	_, err := c.Files.Upload(context.Background(), "/x", bytes.NewReader([]byte("abcd")), 4, nil)
	var apiErr *Error
	if !errors.As(err, &apiErr) || apiErr.Code != "invalid_response" || apiErr.Retryable == nil || *apiErr.Retryable || IsRetryable(err) {
		t.Fatalf("err = %v, want explicit non-retryable invalid_response", err)
	}
	if len(f.to("POST", "/v2/uploads/upl_403_bad/complete")) != 0 || len(f.to("POST", "/v2/uploads/upl_403_bad/abort")) != 1 {
		t.Fatalf("expected abort without complete, got %+v", f.requests)
	}
}

func TestUploadRejectsEmptyOrWhitespaceETagFromPartPut(t *testing.T) {
	for _, tc := range []struct {
		name string
		etag string
	}{
		{"empty", ""},
		{"whitespace", "   "},
	} {
		t.Run(tc.name, func(t *testing.T) {
			f := newFakeServer(t)
			f.route("POST", "/v2/spaces/spc_1/uploads", jsonReply(201, `{"id":"upl_no_etag","path":"/x","part_size":4,"expires_at":"2026-11-22T00:00:00Z"}`))
			f.queue("POST", "/v2/uploads/upl_no_etag/parts", jsonReply(200, `{"data":[{"part_number":1,"url":"`+f.URL+`/store/p1"}],"received":[],"required_headers":{}}`))
			f.route("PUT", "/store/p1", func(w http.ResponseWriter, _ *recorded) { w.Header().Set("ETag", tc.etag) })
			f.route("POST", "/v2/uploads/upl_no_etag/complete", jsonReply(200, writeJSON))
			f.route("POST", "/v2/uploads/upl_no_etag/abort", func(w http.ResponseWriter, _ *recorded) { w.WriteHeader(204) })
			c, _ := newTestClient(t, f, WithSpace("spc_1"))
			_, err := c.Files.Upload(context.Background(), "/x", bytes.NewReader([]byte("abcd")), 4, nil)
			var apiErr *Error
			if !errors.As(err, &apiErr) || apiErr.Code != "upload_part_no_etag" || apiErr.Retryable == nil || *apiErr.Retryable || IsRetryable(err) {
				t.Fatalf("err = %v, want explicit non-retryable upload_part_no_etag", err)
			}
			if len(f.to("POST", "/v2/uploads/upl_no_etag/complete")) != 0 || len(f.to("POST", "/v2/uploads/upl_no_etag/abort")) != 1 {
				t.Fatalf("expected abort without complete, got %+v", f.requests)
			}
		})
	}
}

func TestFilesReadTextWindowFollowsTheWindows(t *testing.T) {
	f := newFakeServer(t)
	// Offsets count characters: "é" and "—" are one each, though more than one byte.
	whole := "Café plan — part one.\nPart two."
	runes := []rune(whole)
	jsonText := func(s string) string { b, _ := json.Marshal(s); return string(b) }
	windows := []string{
		`{"entry_id":"ent_1","version_id":"ver_2","view":"text","text":` + jsonText(string(runes[:12])) + `,"content_window":{"offset":0,"returned_chars":12,"total_chars":31,"truncated":true,"next_offset":12,"outline":[{"level":1,"title":"Café plan","offset":0}]}}`,
		`{"entry_id":"ent_1","version_id":"ver_2","view":"text","text":` + jsonText(string(runes[12:22])) + `,"content_window":{"offset":12,"returned_chars":10,"total_chars":31,"truncated":true,"next_offset":22}}`,
		`{"entry_id":"ent_1","version_id":"ver_2","view":"text","text":` + jsonText(string(runes[22:])) + `,"content_window":{"offset":22,"returned_chars":9,"total_chars":31,"truncated":false}}`,
	}
	for _, w := range windows {
		f.queue("GET", "/v2/spaces/spc_1/files", jsonReply(200, w, "Mirabase-Tokens-Charged", "1"))
	}
	c, _ := newTestClient(t, f, WithSpace("spc_1"))
	var got strings.Builder
	p := &TextWindowParams{MaxChars: 12}
	for i := 0; ; i++ {
		w, err := c.Files.ReadTextWindow(context.Background(), "/plan.md", p)
		if err != nil {
			t.Fatal(err)
		}
		if i == 0 && (w.VersionID != "ver_2" || w.TotalChars != 31 || len(w.Outline) != 1 || w.Outline[0].Title != "Café plan" || w.Outline[0].Level != 1) {
			t.Fatalf("first window %+v", w)
		}
		if w.ReturnedChars != []int{12, 10, 9}[i] || w.Meta.Tokens.Charged != 1 {
			t.Fatalf("window %d: %d characters, meta %+v", i, w.ReturnedChars, w.Meta)
		}
		got.WriteString(w.Text)
		if !w.Truncated {
			break
		}
		p.Version, p.Offset = w.VersionID, w.NextOffset
	}
	if got.String() != whole {
		t.Fatalf("windows add up to %q", got.String())
	}
	if len(f.requests) != 3 {
		t.Fatalf("%d requests", len(f.requests))
	}
	for i, want := range []string{"0", "12", "22"} {
		q := f.requests[i].Query
		if strings.Join(q["view"], ",") != "text" || strings.Join(q["offset"], ",") != want || strings.Join(q["max_chars"], ",") != "12" {
			t.Fatalf("request %d query %v", i, q)
		}
	}
	if f.requests[0].Query["version"] != nil || strings.Join(f.requests[1].Query["version"], ",") != "ver_2" {
		t.Fatalf("version %v then %v", f.requests[0].Query, f.requests[1].Query)
	}
}

func TestFilesReadTextWindowSendsOffsetZero(t *testing.T) {
	f := newFakeServer(t)
	f.route("GET", "/v2/spaces/spc_1/files", jsonReply(200, `{"version_id":"ver_1","text":"all","content_window":{"offset":0,"returned_chars":3,"total_chars":3,"truncated":false}}`))
	c, _ := newTestClient(t, f, WithSpace("spc_1"))
	w, err := c.Files.ReadTextWindow(context.Background(), "/a.md", nil)
	if err != nil || w.Text != "all" || w.Truncated {
		t.Fatalf("%+v %v", w, err)
	}
	q := f.requests[0].Query
	if strings.Join(q["offset"], ",") != "0" || q["max_chars"] != nil {
		t.Fatalf("query %v", q)
	}
}

func TestFilesReadTextWindowNeedsAContentWindow(t *testing.T) {
	f := newFakeServer(t)
	f.route("GET", "/v2/spaces/spc_1/files", jsonReply(200, `{"version_id":"ver_1","text":"all"}`))
	c, _ := newTestClient(t, f, WithSpace("spc_1"))
	_, err := c.Files.ReadTextWindow(context.Background(), "/a.md", nil)
	var apiErr *Error
	if !errors.As(err, &apiErr) || apiErr.Code != "invalid_response" {
		t.Fatalf("%v", err)
	}
}

func TestFilesReadTextWindowRefusesNegativeValues(t *testing.T) {
	f := newFakeServer(t)
	// No pinned Space: even the default Space lookup must not be sent.
	c, _ := newTestClient(t, f)
	for _, p := range []*TextWindowParams{{Offset: -1}, {MaxChars: -1}} {
		_, err := c.Files.ReadTextWindow(context.Background(), "/a.md", p)
		var apiErr *Error
		if !errors.As(err, &apiErr) || apiErr.Code != "invalid_text_window" || apiErr.Action != "fix_request" {
			t.Fatalf("%+v: %v", p, err)
		}
	}
	if len(f.requests) != 0 {
		t.Fatalf("sent %d requests", len(f.requests))
	}
}
