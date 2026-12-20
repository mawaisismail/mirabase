package mirabase

import (
	"context"
	"encoding/json"
	"testing"
)

const memoryJSON = `{"id":"mem_1","scope":"project","kind":"preference","status":"confirmed","text":"Prefers tea","pinned":false}`

// createdBody decodes the body of the one POST /v2/memories the fake server got.
func createdBody(t *testing.T, f *fakeServer) map[string]any {
	t.Helper()
	reqs := f.to("POST", "/v2/memories")
	if len(reqs) != 1 {
		t.Fatalf("POST /v2/memories sent %d times, want 1", len(reqs))
	}
	var body map[string]any
	if err := json.Unmarshal(reqs[0].Body, &body); err != nil {
		t.Fatalf("body %s: %v", reqs[0].Body, err)
	}
	return body
}

func TestMemoriesCreateProjectUsesPinnedSpace(t *testing.T) {
	f := newFakeServer(t)
	f.route("POST", "/v2/memories", jsonReply(201, memoryJSON))
	c, _ := newTestClient(t, f, WithSpace("spc_pin"))
	m, err := c.Memories.Create(context.Background(), CreateMemoryParams{Scope: "project", Kind: "preference", Text: "Prefers tea"})
	if err != nil {
		t.Fatal(err)
	}
	if m.ID != "mem_1" {
		t.Fatalf("memory %+v", m)
	}
	if got := createdBody(t, f)["space_id"]; got != "spc_pin" {
		t.Fatalf("space_id = %v, want the pinned spc_pin", got)
	}
	if n := len(f.to("GET", "/v2/spaces/default")); n != 0 {
		t.Fatalf("a pinned client looked up the default Space %d times", n)
	}
	if reqs := f.to("POST", "/v2/memories"); reqs[0].Header.Get("Idempotency-Key") == "" {
		t.Fatal("Create sent no Idempotency-Key")
	}
}

func TestMemoriesCreateExplicitSpaceWinsOverPinned(t *testing.T) {
	f := newFakeServer(t)
	f.route("POST", "/v2/memories", jsonReply(201, memoryJSON))
	c, _ := newTestClient(t, f, WithSpace("spc_pin"))
	_, err := c.Memories.Create(context.Background(),
		CreateMemoryParams{Scope: "project", SpaceID: "spc_other", Kind: "decision", Text: "Ship on Friday"})
	if err != nil {
		t.Fatal(err)
	}
	if got := createdBody(t, f)["space_id"]; got != "spc_other" {
		t.Fatalf("space_id = %v, want the explicit spc_other", got)
	}
}

// Without a pin, a project memory goes in the default Space, which is looked up once and remembered.
func TestMemoriesCreateUnpinnedResolvesDefaultSpaceOnce(t *testing.T) {
	f := newFakeServer(t)
	f.route("GET", "/v2/spaces/default", jsonReply(200, `{"id":"spc_def","name":"Default","is_default":true,"access_role":"owner"}`))
	f.route("POST", "/v2/memories", jsonReply(201, memoryJSON))
	c, _ := newTestClient(t, f)
	for range 2 {
		if _, err := c.Memories.Create(context.Background(), CreateMemoryParams{Scope: "project", Kind: "fact", Text: "x"}); err != nil {
			t.Fatal(err)
		}
	}
	for _, r := range f.to("POST", "/v2/memories") {
		var body map[string]any
		if err := json.Unmarshal(r.Body, &body); err != nil {
			t.Fatal(err)
		}
		if body["space_id"] != "spc_def" {
			t.Fatalf("space_id = %v, want the default spc_def", body["space_id"])
		}
	}
	if n := len(f.to("GET", "/v2/spaces/default")); n != 1 {
		t.Fatalf("default Space looked up %d times, want 1", n)
	}
}

func TestMemoriesCreateAccountScopeSendsNoSpace(t *testing.T) {
	f := newFakeServer(t)
	f.route("POST", "/v2/memories", jsonReply(201, `{"id":"mem_2","scope":"account","kind":"preference","status":"confirmed","text":"Writes in British English","pinned":false}`))
	c, _ := newTestClient(t, f, WithSpace("spc_pin"))
	if _, err := c.Memories.Create(context.Background(), CreateMemoryParams{Scope: "account", Kind: "preference", Text: "Writes in British English"}); err != nil {
		t.Fatal(err)
	}
	if v, ok := createdBody(t, f)["space_id"]; ok {
		t.Fatalf("an account-scope memory sent space_id %v", v)
	}
}

func TestMemoriesGet(t *testing.T) {
	f := newFakeServer(t)
	f.route("GET", "/v2/memories/mem_1", jsonReply(200, memoryJSON))
	c, _ := newTestClient(t, f)
	m, err := c.Memories.Get(context.Background(), "mem_1")
	if err != nil {
		t.Fatal(err)
	}
	if m.ID != "mem_1" || m.Text != "Prefers tea" {
		t.Fatalf("memory %+v", m)
	}
}

func TestSpacesFindByExternalID(t *testing.T) {
	f := newFakeServer(t)
	f.queue("GET", "/v2/spaces", jsonReply(200, `{"data":[]}`))
	f.queue("GET", "/v2/spaces", jsonReply(200, `{"data":[{"id":"spc_u42","name":"User 42","external_id":"user-42","is_default":false,"access_role":"owner"}]}`))
	c, _ := newTestClient(t, f)

	space, err := c.Spaces.FindByExternalID(context.Background(), "user-41")
	if err != nil {
		t.Fatal(err)
	}
	if space != nil {
		t.Fatalf("an empty page gave %+v, want nil", space)
	}
	space, err = c.Spaces.FindByExternalID(context.Background(), "user-42")
	if err != nil {
		t.Fatal(err)
	}
	if space == nil || space.ID != "spc_u42" {
		t.Fatalf("space %+v, want spc_u42", space)
	}
	reqs := f.to("GET", "/v2/spaces")
	if len(reqs) != 2 {
		t.Fatalf("GET /v2/spaces sent %d times, want 2", len(reqs))
	}
	for i, want := range []string{"user-41", "user-42"} {
		if got := reqs[i].Query["external_id"]; len(got) != 1 || got[0] != want {
			t.Fatalf("request %d external_id = %v, want %s", i, got, want)
		}
	}
}

func TestSpacesDelete(t *testing.T) {
	f := newFakeServer(t)
	f.route("DELETE", "/v2/spaces/spc_1", jsonReply(200, `{"space_id":"spc_1","deleted":true,"entries":3}`))
	c, _ := newTestClient(t, f)
	d, err := c.Spaces.Delete(context.Background(), "spc_1")
	if err != nil {
		t.Fatal(err)
	}
	if d.SpaceID != "spc_1" || !d.Deleted || d.Entries != 3 {
		t.Fatalf("deletion %+v", d)
	}
	reqs := f.to("DELETE", "/v2/spaces/spc_1")
	if len(reqs) != 1 {
		t.Fatalf("DELETE /v2/spaces/spc_1 sent %d times, want 1", len(reqs))
	}
	if reqs[0].Header.Get("Idempotency-Key") == "" {
		t.Fatal("Delete sent no Idempotency-Key")
	}
}

const updatedSpaceJSON = `{"id":"spc_1","name":"Launch notes","external_id":"team-7","is_default":false,"access_role":"owner"}`

// patchedBody decodes the body of the one PATCH /v2/spaces/spc_1 the fake server got.
func patchedBody(t *testing.T, f *fakeServer) map[string]any {
	t.Helper()
	reqs := f.to("PATCH", "/v2/spaces/spc_1")
	if len(reqs) != 1 {
		t.Fatalf("PATCH /v2/spaces/spc_1 sent %d times, want 1", len(reqs))
	}
	if reqs[0].Header.Get("Idempotency-Key") == "" {
		t.Fatal("Update sent no Idempotency-Key")
	}
	var body map[string]any
	if err := json.Unmarshal(reqs[0].Body, &body); err != nil {
		t.Fatalf("body %s: %v", reqs[0].Body, err)
	}
	return body
}

func TestSpacesUpdateSendsOnlyTheChanges(t *testing.T) {
	f := newFakeServer(t)
	f.route("PATCH", "/v2/spaces/spc_1", jsonReply(200, updatedSpaceJSON))
	c, _ := newTestClient(t, f)
	space, err := c.Spaces.Update(context.Background(), "spc_1",
		UpdateSpaceParams{Name: "Launch notes", ExternalID: String("team-7"), RequireIfMatchForAgents: Bool(true)})
	if err != nil {
		t.Fatal(err)
	}
	if space.ID != "spc_1" || space.Name != "Launch notes" || space.ExternalID != "team-7" {
		t.Fatalf("space %+v", space)
	}
	body := patchedBody(t, f)
	want := map[string]any{"name": "Launch notes", "external_id": "team-7", "require_if_match_for_agents": true}
	if len(body) != len(want) {
		t.Fatalf("body %v, want only %v", body, want)
	}
	for k, v := range want {
		if body[k] != v {
			t.Fatalf("%s = %v, want %v (body %v)", k, body[k], v, body)
		}
	}
}

// A field to clear goes as null; a field left out is not sent.
func TestSpacesUpdateClearsWithNull(t *testing.T) {
	f := newFakeServer(t)
	f.route("PATCH", "/v2/spaces/spc_1", jsonReply(200, updatedSpaceJSON))
	c, _ := newTestClient(t, f)
	_, err := c.Spaces.Update(context.Background(), "spc_1", UpdateSpaceParams{
		Description: String("ignored when cleared"), ClearDescription: true,
		ClearExternalID: true,
		Extraction:      json.RawMessage(`null`),
	})
	if err != nil {
		t.Fatal(err)
	}
	body := patchedBody(t, f)
	for _, k := range []string{"description", "external_id", "extraction"} {
		v, ok := body[k]
		if !ok || v != nil {
			t.Fatalf("%s = %v (present %v), want null", k, v, ok)
		}
	}
	for _, k := range []string{"name", "require_if_match_for_agents"} {
		if _, ok := body[k]; ok {
			t.Fatalf("%s was sent although it was not set: %v", k, body)
		}
	}
}

func TestSpacesUpdateSendsExtractionAsGiven(t *testing.T) {
	f := newFakeServer(t)
	f.route("PATCH", "/v2/spaces/spc_1", jsonReply(200, updatedSpaceJSON))
	c, _ := newTestClient(t, f)
	extraction := `{"instructions":"Keep decisions.","types":[{"name":"decision","description":"A choice the team made"}]}`
	if _, err := c.Spaces.Update(context.Background(), "spc_1",
		UpdateSpaceParams{Description: String("Notes for the launch"), Extraction: json.RawMessage(extraction)}); err != nil {
		t.Fatal(err)
	}
	body := patchedBody(t, f)
	if body["description"] != "Notes for the launch" {
		t.Fatalf("description = %v", body["description"])
	}
	got, err := json.Marshal(body["extraction"])
	if err != nil {
		t.Fatal(err)
	}
	var wantV, gotV any
	_ = json.Unmarshal([]byte(extraction), &wantV)
	_ = json.Unmarshal(got, &gotV)
	if string(mustJSON(t, wantV)) != string(mustJSON(t, gotV)) {
		t.Fatalf("extraction = %s, want %s", got, extraction)
	}
}

func mustJSON(t *testing.T, v any) []byte {
	t.Helper()
	b, err := json.Marshal(v)
	if err != nil {
		t.Fatal(err)
	}
	return b
}

// A Space carries its extraction settings and require_if_match_for_agents back, so Get can read both.
func TestSpacesGetReadsExtractionAndRequireIfMatch(t *testing.T) {
	f := newFakeServer(t)
	f.route("GET", "/v2/spaces/spc_1", jsonReply(200, `{"id":"spc_1","name":"Docs","is_default":false,"access_role":"owner","extraction":{"enabled":true},"require_if_match_for_agents":true}`))
	c, _ := newTestClient(t, f)
	space, err := c.Spaces.Get(context.Background(), "spc_1")
	if err != nil {
		t.Fatal(err)
	}
	if string(space.Extraction) != `{"enabled":true}` {
		t.Fatalf("extraction = %s, want the settings as sent", space.Extraction)
	}
	if !space.RequireIfMatchForAgents {
		t.Fatalf("space %+v, want RequireIfMatchForAgents true", space)
	}
}

// Update returns the Space as the API sends it, extraction and
// require_if_match_for_agents included.
func TestSpacesUpdateReadsExtractionAndRequireIfMatch(t *testing.T) {
	f := newFakeServer(t)
	f.route("PATCH", "/v2/spaces/spc_1", jsonReply(200, `{"id":"spc_1","name":"Docs","is_default":false,"access_role":"owner","extraction":{"enabled":true},"require_if_match_for_agents":true}`))
	c, _ := newTestClient(t, f)
	space, err := c.Spaces.Update(context.Background(), "spc_1",
		UpdateSpaceParams{RequireIfMatchForAgents: Bool(true)})
	if err != nil {
		t.Fatal(err)
	}
	if string(space.Extraction) != `{"enabled":true}` {
		t.Fatalf("extraction = %s, want the settings as sent", space.Extraction)
	}
	if !space.RequireIfMatchForAgents {
		t.Fatalf("space %+v, want RequireIfMatchForAgents true", space)
	}
}

// An agent memory picks its Space the same way as a project memory.
func TestMemoriesCreateAgentUsesPinnedSpace(t *testing.T) {
	f := newFakeServer(t)
	f.route("POST", "/v2/memories", jsonReply(201, memoryJSON))
	c, _ := newTestClient(t, f, WithSpace("spc_pin"))
	if _, err := c.Memories.Create(context.Background(), CreateMemoryParams{Scope: "agent", Kind: "preference", Text: "Prefers tea"}); err != nil {
		t.Fatal(err)
	}
	if got := createdBody(t, f)["space_id"]; got != "spc_pin" {
		t.Fatalf("space_id = %v, want the pinned spc_pin", got)
	}
}

func TestMemoriesCreateAgentUnpinnedUsesDefaultSpace(t *testing.T) {
	f := newFakeServer(t)
	f.route("GET", "/v2/spaces/default", jsonReply(200, `{"id":"spc_def","name":"Default","is_default":true,"access_role":"owner"}`))
	f.route("POST", "/v2/memories", jsonReply(201, memoryJSON))
	c, _ := newTestClient(t, f)
	if _, err := c.Memories.Create(context.Background(), CreateMemoryParams{Scope: "agent", Kind: "fact", Text: "x"}); err != nil {
		t.Fatal(err)
	}
	if got := createdBody(t, f)["space_id"]; got != "spc_def" {
		t.Fatalf("space_id = %v, want the default spc_def", got)
	}
}

func TestMemoriesCreateAgentExplicitSpaceWinsOverPinned(t *testing.T) {
	f := newFakeServer(t)
	f.route("POST", "/v2/memories", jsonReply(201, memoryJSON))
	c, _ := newTestClient(t, f, WithSpace("spc_pin"))
	if _, err := c.Memories.Create(context.Background(), CreateMemoryParams{Scope: "agent", SpaceID: "spc_other", Kind: "decision", Text: "Ship on Friday"}); err != nil {
		t.Fatal(err)
	}
	if got := createdBody(t, f)["space_id"]; got != "spc_other" {
		t.Fatalf("space_id = %v, want the explicit spc_other", got)
	}
}
