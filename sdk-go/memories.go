package mirabase

import "context"

// MemoriesService reads and governs memories. Reach it as Client.Memories.
type MemoriesService struct{ c *Client }

// MemoryListParams filter memories.
type MemoryListParams struct {
	ListParams
	// Space keeps the memories of this Space. Defaults to the pinned Space (without account memory); AllSpaces lifts
	// the pin.
	Space     string
	AllSpaces bool
	// Scope is project, agent or account.
	Scope string
	// Status is candidate, confirmed, rejected or superseded.
	Status string
	// Kind keeps one kind, such as preference or decision.
	Kind string
	// EntryID keeps what came from one Entry, such as the conversation you just stored.
	EntryID string
	// Q keeps the memories whose text contains this: a literal match, not retrieval.
	Q string
}

// List lists memories, newest first. params may be nil.
func (s *MemoriesService) List(params *MemoryListParams, opts ...RequestOption) *Pager[Memory] {
	p := MemoryListParams{}
	if params != nil {
		p = *params
	}
	space, spaceErr := s.c.spaceFilter(p.Space, p.AllSpaces)
	query := map[string]string{
		"limit": itoa(p.Limit), "space_id": space, "scope": p.Scope,
		"status": p.Status, "kind": p.Kind, "entry_id": p.EntryID, "q": p.Q,
	}
	return newPager(func(ctx context.Context, cursor string) (*Page[Memory], error) {
		if spaceErr != nil {
			return nil, spaceErr
		}
		return getPage[Memory](ctx, s.c.t, opMemoriesList, nil, query, cursor, opts)
	})
}

// CreateMemoryParams describe a memory to add.
type CreateMemoryParams struct {
	// Scope is project, agent or account. A project or agent memory goes in the client's Space unless SpaceID is set.
	Scope   string `json:"scope"`
	SpaceID string `json:"space_id,omitempty"`
	// Kind is free text, such as preference, decision or fact.
	Kind   string `json:"kind"`
	Text   string `json:"text"`
	Pinned bool   `json:"pinned,omitempty"`
}

// Create adds a memory directly, without a conversation to distill it from.
func (s *MemoriesService) Create(ctx context.Context, params CreateMemoryParams, opts ...RequestOption) (*Memory, error) {
	if (params.Scope == "project" || params.Scope == "agent") && params.SpaceID == "" {
		id, err := s.c.spaceID(ctx, "")
		if err != nil {
			return nil, err
		}
		params.SpaceID = id
	}
	out := &Memory{}
	meta, err := s.c.t.call(ctx, &request{op: opMemoriesCreate}, params, out, opts)
	if err != nil {
		return nil, err
	}
	out.Meta = meta
	return out, nil
}

// Get reads one memory.
func (s *MemoriesService) Get(ctx context.Context, memoryID string, opts ...RequestOption) (*Memory, error) {
	out := &Memory{}
	meta, err := s.c.t.call(ctx, &request{op: opMemoriesRead, pathParams: map[string]string{"memory_id": memoryID}}, nil, out, opts)
	if err != nil {
		return nil, err
	}
	out.Meta = meta
	return out, nil
}

// Forget forgets a memory (the delete of the memory API). The memory is hidden from every read and kept;
// Restore brings it back.
func (s *MemoriesService) Forget(ctx context.Context, memoryID string, opts ...RequestOption) (*MemoryForgetReceipt, error) {
	out := &MemoryForgetReceipt{}
	meta, err := s.c.t.call(ctx, &request{op: opMemoriesForget, pathParams: map[string]string{"memory_id": memoryID}}, nil, out, opts)
	if err != nil {
		return nil, err
	}
	out.Meta = meta
	return out, nil
}

// Restore brings back a forgotten memory and what was forgotten with it. List forgotten memories with
// List(&MemoryListParams{Status: "forgotten"}). A memory that is not forgotten, or was erased, returns 404.
func (s *MemoriesService) Restore(ctx context.Context, memoryID string, opts ...RequestOption) (*MemoryRestoreReceipt, error) {
	out := &MemoryRestoreReceipt{}
	meta, err := s.c.t.call(ctx, &request{op: opMemoriesRestore, pathParams: map[string]string{"memory_id": memoryID}}, nil, out, opts)
	if err != nil {
		return nil, err
	}
	out.Meta = meta
	return out, nil
}
