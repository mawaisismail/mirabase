package mirabase

import (
	"context"
	"encoding/json"
	"net/http"
	"strconv"
	"time"
)

// EntriesService lists and reads Entries, their versions and the trash. Reach it as Client.Entries.
type EntriesService struct{ c *Client }

// EntryListParams filter Entries.
type EntryListParams struct {
	ListParams
	// Space keeps the Entries of this Space. Defaults to the pinned Space; AllSpaces lifts the pin.
	Space     string
	AllSpaces bool
	// Trashed lists the trash instead.
	Trashed bool
	// Metadata keeps the Entries whose metadata has every one of these values.
	Metadata Metadata
	// Q keeps the Entries whose title or path contains this, ignoring case (a literal match, not search).
	Q string
	// State keeps the Entries in this processing state, such as failed.
	State string
}

// List lists every Entry the key can read, or on a pinned client the Entries of its Space. params may be nil.
func (s *EntriesService) List(params *EntryListParams, opts ...RequestOption) *Pager[Entry] {
	p := EntryListParams{}
	if params != nil {
		p = *params
	}
	space, spaceErr := s.c.spaceFilter(p.Space, p.AllSpaces)
	query := map[string]string{"limit": itoa(p.Limit), "space_id": space, "q": p.Q, "state": p.State}
	if p.Trashed {
		query["trashed"] = "true"
	}
	if len(p.Metadata) > 0 {
		data, _ := json.Marshal(p.Metadata)
		query["metadata"] = string(data)
	}
	return newPager(func(ctx context.Context, cursor string) (*Page[Entry], error) {
		if spaceErr != nil {
			return nil, spaceErr
		}
		return getPage[Entry](ctx, s.c.t, opEntriesList, nil, query, cursor, opts)
	})
}

// Get reads one Entry by id.
func (s *EntriesService) Get(ctx context.Context, entryID string, opts ...RequestOption) (*Entry, error) {
	out := &Entry{}
	meta, err := s.c.t.call(ctx, &request{op: opEntriesRead, pathParams: map[string]string{"entry_id": entryID}}, nil, out, opts)
	if err != nil {
		return nil, err
	}
	out.Meta = meta
	return out, nil
}

// Delete moves an Entry to the trash. ifMatch may be empty; with it the delete applies only at that version.
func (s *EntriesService) Delete(ctx context.Context, entryID string, ifMatch string, opts ...RequestOption) (*FileDeletion, error) {
	r := &request{op: opEntriesDelete, pathParams: map[string]string{"entry_id": entryID}, header: http.Header{}}
	if ifMatch != "" {
		r.header.Set("If-Match", ifMatch)
	}
	out := &FileDeletion{}
	meta, err := s.c.t.call(ctx, r, nil, out, opts)
	if err != nil {
		return nil, err
	}
	out.Meta = meta
	return out, nil
}

// Restore brings a trashed Entry and its path back. An Entry that is not in the trash is returned unchanged; when
// another file took the path meanwhile the call fails with 409 path_conflict and renames nothing.
func (s *EntriesService) Restore(ctx context.Context, entryID string, opts ...RequestOption) (*Entry, error) {
	out := &Entry{}
	meta, err := s.c.t.call(ctx, &request{op: opEntriesRestore, pathParams: map[string]string{"entry_id": entryID}}, nil, out, opts)
	if err != nil {
		return nil, err
	}
	out.Meta = meta
	return out, nil
}

// ListVersions lists the versions of an Entry, newest first. params may be nil.
func (s *EntriesService) ListVersions(entryID string, params *ListParams, opts ...RequestOption) *Pager[EntryVersion] {
	p := ListParams{}
	if params != nil {
		p = *params
	}
	query := map[string]string{"limit": itoa(p.Limit)}
	return newPager(func(ctx context.Context, cursor string) (*Page[EntryVersion], error) {
		return getPage[EntryVersion](ctx, s.c.t, opEntriesListVersions, map[string]string{"entry_id": entryID}, query, cursor, opts)
	})
}

// Diff compares two versions of an Entry, from to to. to may be empty, which compares to the latest version.
// Text files of at most 1 MiB compare their original bytes; anything else compares extracted text.
func (s *EntriesService) Diff(ctx context.Context, entryID, from, to string, opts ...RequestOption) (*VersionDiff, error) {
	out := &VersionDiff{}
	r := &request{
		op:         opEntriesDiff,
		pathParams: map[string]string{"entry_id": entryID},
		query:      urlValues(map[string]string{"from": from, "to": to}),
	}
	meta, err := s.c.t.call(ctx, r, nil, out, opts)
	if err != nil {
		return nil, err
	}
	out.Meta = meta
	return out, nil
}

// Revert makes an older version the latest by writing its content as a new version; no version is removed.
// Reverting to the latest version does nothing. ifMatch may be empty (the last write wins); with the Entry's
// current ETag the revert fails with 412 precondition_failed when the file changed since it was read.
func (s *EntriesService) Revert(ctx context.Context, entryID string, versionID string, ifMatch string, opts ...RequestOption) (*Entry, error) {
	r := &request{op: opEntriesRevert, pathParams: map[string]string{"entry_id": entryID}, header: http.Header{}}
	if ifMatch != "" {
		r.header.Set("If-Match", ifMatch)
	}
	out := &Entry{}
	meta, err := s.c.t.call(ctx, r, map[string]string{"version_id": versionID}, out, opts)
	if err != nil {
		return nil, err
	}
	out.Meta = meta
	return out, nil
}

// spaceFilter is the space_id a list call sends: none with AllSpaces, then the Space the call names, then the
// pinned Space. An unpinned client sends none, so the list covers every Space the key can read. A named Space that
// is only white space is refused, with AllSpaces too.
func (c *Client) spaceFilter(space string, all bool) (string, error) {
	if space != "" {
		if err := usableSpaceID(space); err != nil {
			return "", err
		}
	}
	if all {
		return "", nil
	}
	if space != "" {
		return space, nil
	}
	return c.pinned, nil
}

// ConversationsService stores chat history; memories are distilled from it. Reach it as Client.Conversations.
type ConversationsService struct{ c *Client }

// ConversationAddParams describe a batch of messages.
type ConversationAddParams struct {
	// SessionID is your id for the conversation; batches with the same id are one conversation. Required.
	SessionID string
	// Space defaults to the pinned Space, then the default Space.
	Space              string
	Title              string
	Metadata           Metadata
	RedactSecrets      *bool
	MemoryInstructions string
	MemoryExclude      *bool
	// WaitSeconds holds the response up to this many seconds (at most 10) while the batch is processed.
	WaitSeconds int
}

type ingestConversation struct {
	Kind               string                `json:"kind"`
	SessionID          string                `json:"session_id"`
	Messages           []ConversationMessage `json:"messages"`
	Title              string                `json:"title,omitempty"`
	Metadata           Metadata              `json:"metadata,omitempty"`
	RedactSecrets      *bool                 `json:"redact_secrets,omitempty"`
	MemoryInstructions string                `json:"memory_instructions,omitempty"`
	MemoryExclude      *bool                 `json:"memory_exclude,omitempty"`
}

// Add stores a batch of chat messages as one Entry; memories are distilled from it afterwards. A batch identical to
// one this key already stored in the Space returns the stored Entry's receipt with Deduplicated set instead of a second Entry;
// [WithIdempotencyKey] is still checked first.
func (s *ConversationsService) Add(ctx context.Context, messages []ConversationMessage, params ConversationAddParams, opts ...RequestOption) (*IngestReceipt, error) {
	if params.SessionID == "" {
		return nil, configError("missing_session_id", "ConversationAddParams.SessionID is required.", "fix_request")
	}
	spaceID, err := s.c.spaceID(ctx, params.Space)
	if err != nil {
		return nil, err
	}
	body := ingestConversation{
		Kind: "conversation", SessionID: params.SessionID, Messages: messages, Title: params.Title,
		Metadata: params.Metadata, RedactSecrets: params.RedactSecrets, MemoryInstructions: params.MemoryInstructions,
		MemoryExclude: params.MemoryExclude,
	}
	if body.Messages == nil {
		body.Messages = []ConversationMessage{}
	}
	r := &request{op: opIngest, pathParams: map[string]string{"space_id": spaceID}, header: http.Header{}}
	if params.WaitSeconds > 0 {
		r.header.Set("Prefer", "wait="+strconv.Itoa(params.WaitSeconds))
	}
	out := &IngestReceipt{}
	meta, err := s.c.t.call(ctx, r, body, out, opts)
	if err != nil {
		return nil, err
	}
	out.Meta = meta
	return out, nil
}

func formatTime(t *time.Time) string {
	if t == nil || t.IsZero() {
		return ""
	}
	return t.UTC().Format(time.RFC3339Nano)
}
