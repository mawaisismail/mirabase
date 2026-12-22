package mirabase

import (
	"context"
	"errors"
	"testing"
)

// An empty Space id used to mean "not pinned": Space("") and WithSpace("") wrote to the default Space and read every
// Space the key can read. They are refused before anything is sent, with the code the TypeScript and Python SDKs use.

const deletion = `{"entry_id":"ent_1","deleted":true}`

func assertInvalidSpaceID(t *testing.T, what string, err error) {
	t.Helper()
	var apiErr *Error
	if !errors.As(err, &apiErr) || apiErr.Code != CodeInvalidSpaceID || apiErr.Action != "fix_request" || !errors.Is(err, ErrConfig) {
		t.Fatalf("%s: want %s, got %v", what, CodeInvalidSpaceID, err)
	}
}

func TestWithSpaceRefusesAnEmptyID(t *testing.T) {
	f := newFakeServer(t).withDefaultSpace()
	for _, id := range []string{"", "   ", "\t\n"} {
		_, err := NewClient(WithAPIKey(testKey), WithBaseURL(f.URL), WithSpace(id))
		assertInvalidSpaceID(t, "WithSpace("+id+")", err)
	}
	if len(f.requests) != 0 {
		t.Fatalf("sent %d requests", len(f.requests))
	}
}

func TestSpaceWithAnEmptyIDRefusesCallsBeforeSending(t *testing.T) {
	f := newFakeServer(t).withDefaultSpace()
	f.route("DELETE", "/v2/spaces/spc_default/files", jsonReply(200, deletion))
	f.route("DELETE", "/v2/spaces/spc_x/files", jsonReply(200, deletion))
	c, _ := newTestClient(t, f)
	ctx := context.Background()
	for _, parent := range []*Client{c, c.Space("spc_x")} {
		for _, id := range []string{"", "   "} {
			refused := parent.Space(id)
			_, err := refused.Files.Delete(ctx, "/a.md", nil)
			assertInvalidSpaceID(t, "Files.Delete", err)
			_, err = refused.Search(ctx, "q", nil)
			assertInvalidSpaceID(t, "Search", err)
			_, err = refused.Entries.List(nil).Collect(ctx)
			assertInvalidSpaceID(t, "Entries.List", err)
			_, err = refused.SpaceID(ctx)
			assertInvalidSpaceID(t, "SpaceID", err)
			_, err = refused.Whoami(ctx)
			assertInvalidSpaceID(t, "Whoami", err)
		}
	}
	if len(f.requests) != 0 {
		t.Fatalf("sent %d requests: %+v", len(f.requests), f.requests)
	}
	// Once the default Space is known, no request is needed to resolve it: the refusal must not depend on one.
	if id, err := c.SpaceID(ctx); err != nil || id != "spc_default" {
		t.Fatalf("SpaceID = %q, %v", id, err)
	}
	_, err := c.Space("").SpaceID(ctx)
	assertInvalidSpaceID(t, "SpaceID after the default is known", err)
	_, err = c.Space("").Files.Delete(ctx, "/a.md", nil)
	assertInvalidSpaceID(t, "Files.Delete after the default is known", err)
	if len(f.to("DELETE", "/v2/spaces/spc_default/files")) != 0 {
		t.Fatal("deleted in the default Space")
	}
	// A client pinned from a refused one, with a valid id, works.
	if id, err := c.Space("").Space("spc_x").SpaceID(ctx); err != nil || id != "spc_x" {
		t.Fatalf("SpaceID = %q, %v", id, err)
	}
	// The client it was derived from shares the connection and keeps working.
	if _, err := c.Space("spc_x").Files.Delete(ctx, "/a.md", nil); err != nil {
		t.Fatal(err)
	}
	if len(f.to("DELETE", "/v2/spaces/spc_x/files")) != 1 {
		t.Fatalf("requests %+v", f.requests)
	}
}

func TestACallsSpaceOfWhiteSpaceIsRefusedAndEmptyMeansNotGiven(t *testing.T) {
	f := newFakeServer(t)
	f.route("DELETE", "/v2/spaces/spc_x/files", jsonReply(200, deletion))
	c, _ := newTestClient(t, f, WithSpace("spc_x"))
	ctx := context.Background()
	_, err := c.Files.Delete(ctx, "/a.md", &FileDeleteParams{Space: "  "})
	assertInvalidSpaceID(t, "Files.Delete", err)
	_, err = c.Entries.List(&EntryListParams{Space: " "}).Collect(ctx)
	assertInvalidSpaceID(t, "Entries.List", err)
	_, err = c.Memories.List(&MemoryListParams{Space: "\t"}).Collect(ctx)
	assertInvalidSpaceID(t, "Memories.List", err)
	_, err = c.Entries.List(&EntryListParams{Space: " ", AllSpaces: true}).Collect(ctx)
	assertInvalidSpaceID(t, "Entries.List with AllSpaces", err)
	_, err = c.Memories.List(&MemoryListParams{Space: " ", AllSpaces: true}).Collect(ctx)
	assertInvalidSpaceID(t, "Memories.List with AllSpaces", err)
	if len(f.requests) != 0 {
		t.Fatalf("sent %d requests", len(f.requests))
	}
	// A string field cannot tell "" from absent: it is the pinned Space, as the field's zero value.
	if _, err := c.Files.Delete(ctx, "/a.md", &FileDeleteParams{Space: ""}); err != nil {
		t.Fatal(err)
	}
	if len(f.to("DELETE", "/v2/spaces/spc_x/files")) != 1 {
		t.Fatalf("requests %+v", f.requests)
	}
}
