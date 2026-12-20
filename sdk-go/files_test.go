package mirabase

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
	"strings"
	"sync"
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
