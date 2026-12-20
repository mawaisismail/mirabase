package mirabase

import (
	"context"
	"encoding/json"
	"time"
)

// RetrievalParams are shared by Search, Context and Answer. The zero value reads the pinned Space, else every Space
// the key can read.
type RetrievalParams struct {
	// Spaces reads these Spaces instead of the pinned one. An empty, non-nil list is sent as it is, and the service
	// refuses it; leave it nil, or set AllSpaces, to read every Space.
	Spaces []string
	// AllSpaces reads every Space the key can read, even on a pinned client.
	AllSpaces bool
	// Filter is a retrieval filter as the API reference describes it (metadata, time and path conditions).
	Filter json.RawMessage
	// Tier is the retrieval tier, such as fast or deep.
	Tier string
	// Profile is a named retrieval profile.
	Profile string
	// Rerank turns reranking on or off; nil keeps the service default.
	Rerank *bool
	// MinScore drops hits scoring below it.
	MinScore *float64
	// MaxPerEntry caps passages from one Entry.
	MaxPerEntry int
	// ReferenceTime anchors relative dates ("last week") in the query.
	ReferenceTime *time.Time
	// Timezone is an IANA zone for relative dates.
	Timezone string
	// Explain adds how retrieval ran to the result; the hits and their order do not change.
	Explain bool
}

type retrievalBody struct {
	SpaceIDs      *[]string       `json:"space_ids,omitempty"`
	Filter        json.RawMessage `json:"filter,omitempty"`
	Tier          string          `json:"tier,omitempty"`
	Profile       string          `json:"profile,omitempty"`
	Rerank        *bool           `json:"rerank,omitempty"`
	MinScore      *float64        `json:"min_score,omitempty"`
	MaxPerEntry   int             `json:"max_per_entry,omitempty"`
	ReferenceTime string          `json:"reference_time,omitempty"`
	Timezone      string          `json:"timezone,omitempty"`
	Explain       bool            `json:"explain,omitempty"`
}

// retrieval turns the params into the body fields: the Spaces the call names win, then the pinned Space; neither
// sends none, and the service reads every Space the key can read. An empty, non-nil Spaces is sent as space_ids: [],
// as the TypeScript and Python SDKs send it, so the service refuses it rather than reading every Space.
func (c *Client) retrieval(p *RetrievalParams) retrievalBody {
	if p == nil {
		p = &RetrievalParams{}
	}
	b := retrievalBody{
		Filter: withFullInstants(p.Filter), Tier: p.Tier, Profile: p.Profile, Rerank: p.Rerank, MinScore: p.MinScore,
		MaxPerEntry: p.MaxPerEntry, ReferenceTime: formatTime(p.ReferenceTime), Timezone: p.Timezone, Explain: p.Explain,
	}
	switch {
	case p.AllSpaces:
	case p.Spaces != nil:
		spaces := p.Spaces
		b.SpaceIDs = &spaces
	case c.pinned != "":
		b.SpaceIDs = &[]string{c.pinned}
	}
	return b
}

// SearchParams adjust a search. A nil *SearchParams searches with the defaults.
type SearchParams struct {
	RetrievalParams
	// Path keeps hits under this path.
	Path string
	// IncludeMemory adds memories to the hits.
	IncludeMemory bool
	// Limit is how many hits to return.
	Limit int
	// Fields picks optional hit fields.
	Fields []string
	// Output is passages (the default: the hits in Data) or memories: the memory statements the hits stand for, in
	// SearchResult.Memories, at a fraction of the tokens.
	Output string
}

// Search finds passages by meaning across the files, knowledge and (with IncludeMemory) memories the key can read.
// A file written a moment ago is already found, lexically, marked Freshness "pending_index".
func (c *Client) Search(ctx context.Context, query string, params *SearchParams, opts ...RequestOption) (*SearchResult, error) {
	p := SearchParams{}
	if params != nil {
		p = *params
	}
	body := struct {
		Query string `json:"query"`
		retrievalBody
		Path    string   `json:"path,omitempty"`
		Include []string `json:"include,omitempty"`
		Limit   int      `json:"limit,omitempty"`
		Fields  []string `json:"fields,omitempty"`
		Output  string   `json:"output,omitempty"`
	}{Query: query, retrievalBody: c.retrieval(&p.RetrievalParams), Path: p.Path, Limit: p.Limit, Fields: p.Fields, Output: p.Output}
	if p.IncludeMemory {
		body.Include = []string{"memory"}
	}
	out := &SearchResult{}
	meta, err := c.t.call(ctx, &request{op: opSearch}, body, out, opts)
	if err != nil {
		return nil, err
	}
	out.Meta = meta
	return out, nil
}

// ContextWeights set how much each source counts in Context and Answer, from 0 to 1; the service normalizes them
// together with the defaults of the sources left nil. 0 turns a source off, so the fields are pointers: use Float.
type ContextWeights struct {
	// Memory: memories written as memories and account memories.
	Memory *float64 `json:"memory,omitempty"`
	// AgentProfile: the Agent's own profile.
	AgentProfile *float64 `json:"agent_profile,omitempty"`
	// Skills: the Agent's own skills.
	Skills *float64 `json:"skills,omitempty"`
	// Files: the files the task names.
	Files *float64 `json:"files,omitempty"`
	// Changes: what was written recently.
	Changes *float64 `json:"changes,omitempty"`
	// Knowledge: everything else found by search.
	Knowledge *float64 `json:"knowledge,omitempty"`
}

// ContextParams adjust context assembly.
type ContextParams struct {
	RetrievalParams
	// Purpose steers which sources are used, such as answer or code.
	Purpose string
	// BudgetTokens caps the pack's size.
	BudgetTokens int
	// HaveMemoryETag skips the memory view when it has not changed since that ETag.
	HaveMemoryETag string
	// Render asks for a ready-to-paste rendering: text or compact.
	Render string
	// Detail is graded (the first items carry their passage, the rest are pointers) or full. The server's default
	// is graded with the compact rendering, full otherwise.
	Detail string
	// Weights sets how much each source counts; nil keeps the service's defaults.
	Weights *ContextWeights
}

// Context assembles the evidence for a task within a token budget; Route explains which sources were used.
// When you run your own model, this is usually what you want.
func (c *Client) Context(ctx context.Context, task string, params *ContextParams, opts ...RequestOption) (*ContextPack, error) {
	p := ContextParams{}
	if params != nil {
		p = *params
	}
	body := struct {
		Task string `json:"task"`
		retrievalBody
		Purpose        string          `json:"purpose,omitempty"`
		BudgetTokens   int             `json:"budget_tokens,omitempty"`
		HaveMemoryETag string          `json:"have_memory_etag,omitempty"`
		Render         string          `json:"render,omitempty"`
		Detail         string          `json:"detail,omitempty"`
		Weights        *ContextWeights `json:"weights,omitempty"`
	}{Task: task, retrievalBody: c.retrieval(&p.RetrievalParams), Purpose: p.Purpose, BudgetTokens: p.BudgetTokens, HaveMemoryETag: p.HaveMemoryETag, Render: p.Render, Detail: p.Detail, Weights: p.Weights}
	out := &ContextPack{}
	meta, err := c.t.call(ctx, &request{op: opContext}, body, out, opts)
	if err != nil {
		return nil, err
	}
	out.Meta = meta
	return out, nil
}

// ContextFeedback reports which citations of a context pack were actually used.
func (c *Client) ContextFeedback(ctx context.Context, packID string, usedCitationIDs []string, opts ...RequestOption) (ResponseMeta, error) {
	if usedCitationIDs == nil {
		usedCitationIDs = []string{}
	}
	r := &request{op: opContextFeedback, pathParams: map[string]string{"pack_id": packID}, repeatable: true}
	return c.t.call(ctx, r, map[string]any{"used_citation_ids": usedCitationIDs}, nil, opts)
}

// AnswerParams adjust an answer.
type AnswerParams struct {
	RetrievalParams
	Purpose      string
	BudgetTokens int
	// History holds earlier turns, for a follow-up question.
	History []AnswerTurn
	// OutputLanguage is the language to answer in, such as en or zh.
	OutputLanguage string
	// IncludeEvidence lists every piece of evidence the model was given.
	IncludeEvidence bool
	// Weights sets how much each source counts, as for Context. Without it an answer leaves out the changes and
	// skills sources; set them here to include them.
	Weights *ContextWeights
}

type answerBody struct {
	Question string `json:"question"`
	retrievalBody
	Purpose        string          `json:"purpose,omitempty"`
	BudgetTokens   int             `json:"budget_tokens,omitempty"`
	History        []AnswerTurn    `json:"history,omitempty"`
	OutputLanguage string          `json:"output_language,omitempty"`
	Include        []string        `json:"include,omitempty"`
	Stream         bool            `json:"stream,omitempty"`
	Weights        *ContextWeights `json:"weights,omitempty"`
}

func (c *Client) answerBody(question string, params *AnswerParams) answerBody {
	p := AnswerParams{}
	if params != nil {
		p = *params
	}
	b := answerBody{Question: question, retrievalBody: c.retrieval(&p.RetrievalParams), Purpose: p.Purpose, BudgetTokens: p.BudgetTokens, History: p.History, OutputLanguage: p.OutputLanguage, Weights: p.Weights}
	if p.IncludeEvidence {
		b.Include = []string{"evidence"}
	}
	return b
}

// Answer answers a question from the evidence Context would pick, citing it as [cN]; Citations lists only what
// the answer cites. Needs knowledge:answer. Retried like a read: every attempt carries the same Idempotency-Key
// ([WithIdempotencyKey] chooses it), and the service does not charge a repeat of it again.
func (c *Client) Answer(ctx context.Context, question string, params *AnswerParams, opts ...RequestOption) (*Answer, error) {
	out := &Answer{}
	meta, err := c.t.call(ctx, &request{op: opAnswer}, c.answerBody(question, params), out, opts)
	if err != nil {
		return nil, err
	}
	out.Meta = meta
	return out, nil
}
