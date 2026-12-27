package mirabase

import (
	"encoding/json"
	"time"
)

// The models below carry the fields of the Developer API specification that most callers read. Nested objects the
// SDK does not model field by field are kept as json.RawMessage, so nothing the service sends is lost.

// Metadata is an Entry's metadata: string values by key.
type Metadata map[string]string

// Space is a container of files, knowledge and memories. Extraction holds the Space's extraction settings,
// kept raw as the API sends them.
type Space struct {
	ID                      string          `json:"id"`
	Name                    string          `json:"name"`
	Description             string          `json:"description,omitempty"`
	ExternalID              string          `json:"external_id,omitempty"`
	IsDefault               bool            `json:"is_default"`
	AccessRole              string          `json:"access_role"`
	ReadRoot                string          `json:"read_root,omitempty"`
	WriteRoot               string          `json:"write_root,omitempty"`
	Extraction              json.RawMessage `json:"extraction,omitempty"`
	RequireIfMatchForAgents bool            `json:"require_if_match_for_agents"`
	CreatedAt               time.Time       `json:"created_at"`
	UpdatedAt               time.Time       `json:"updated_at"`

	Meta ResponseMeta `json:"-"`
}

// SpaceDeletion is the receipt of a deleted Space.
type SpaceDeletion struct {
	SpaceID string `json:"space_id"`
	Deleted bool   `json:"deleted"`
	Entries int    `json:"entries"`

	Meta ResponseMeta `json:"-"`
}

// EntryFile is the file side of an Entry.
type EntryFile struct {
	Path       string     `json:"path"`
	Size       int64      `json:"size"`
	MediaType  string     `json:"media_type"`
	ETag       string     `json:"etag"`
	ModifiedAt *time.Time `json:"modified_at,omitempty"`
}

// EntryKnowledge is an Entry's processing state.
type EntryKnowledge struct {
	// State is readable, searchable, indexed or failed.
	State            string          `json:"state"`
	IndexedVersionID string          `json:"indexed_version_id,omitempty"`
	Parsed           json.RawMessage `json:"parsed,omitempty"`
	Error            json.RawMessage `json:"error,omitempty"`
}

// EntryTrash is present on an Entry in the trash.
type EntryTrash struct {
	DeletedAt     time.Time `json:"deleted_at"`
	Path          string    `json:"path,omitempty"`
	DeleteBatchID string    `json:"delete_batch_id,omitempty"`
}

// Entry is one thing in a Space: a file, a conversation or an ingested page, with its versions.
type Entry struct {
	ID               string          `json:"id"`
	SpaceID          string          `json:"space_id"`
	Title            string          `json:"title"`
	LatestVersionID  string          `json:"latest_version_id"`
	CurrentVersionID string          `json:"current_version_id,omitempty"`
	Metadata         Metadata        `json:"metadata"`
	OccurredAt       *time.Time      `json:"occurred_at,omitempty"`
	SourceType       string          `json:"source_type,omitempty"`
	URL              string          `json:"url,omitempty"`
	CreatedAt        time.Time       `json:"created_at"`
	UpdatedAt        time.Time       `json:"updated_at"`
	File             *EntryFile      `json:"file"`
	Knowledge        EntryKnowledge  `json:"knowledge"`
	Memory           json.RawMessage `json:"memory"`
	MemoryExclude    bool            `json:"memory_exclude"`
	Access           json.RawMessage `json:"access"`
	Trash            *EntryTrash     `json:"trash,omitempty"`

	Meta ResponseMeta `json:"-"`
}

// EntryVersion is one immutable version of an Entry. Every write of new content adds one; none is changed afterwards.
type EntryVersion struct {
	ID      string `json:"id"`
	EntryID string `json:"entry_id"`
	// Status is where processing of this version stands, such as accepted, processing, indexed, published or failed.
	Status string `json:"status"`
	// UpdatedFrom is the version this one replaced; empty on the first.
	UpdatedFrom       string    `json:"updated_from,omitempty"`
	Message           string    `json:"message,omitempty"`
	AuthorPrincipalID string    `json:"author_principal_id,omitempty"`
	CreatedAt         time.Time `json:"created_at"`
	// Edit says how the bytes were written (a partial edit or a whole new original). Nil on versions written before
	// the server recorded it.
	Edit *VersionEdit `json:"edit,omitempty"`
	// Proposal is set only on a version written as a proposed change, which is never the current version.
	Proposal *VersionProposal `json:"proposal,omitempty"`
}

// VersionEdit is how a version's bytes were written.
type VersionEdit struct {
	Kind string `json:"kind"`
}

// VersionProposal is the proposal a version was written as.
type VersionProposal struct {
	ID string `json:"id"`
	// Status is open, approved, rejected or withdrawn. An approval writes the content as another version.
	Status string `json:"status"`
}

// VersionDiff compares two versions of an Entry. Text files of at most 1 MiB compare their original bytes; anything
// else compares the text processing extracted, once both versions are processed.
type VersionDiff struct {
	EntryID       string `json:"entry_id"`
	FromVersionID string `json:"from_version_id"`
	ToVersionID   string `json:"to_version_id"`
	// Identical is true when both versions hold the same bytes; UnifiedDiff is then empty.
	Identical bool `json:"identical"`
	// Basis is what was compared: "original" (original bytes of two text files) or "text" (extracted text).
	Basis string `json:"basis"`
	// UnifiedDiff is the difference in unified diff format. Empty when Identical; absent when DiffOmitted is set.
	UnifiedDiff string `json:"unified_diff,omitempty"`
	// DiffOmitted says why UnifiedDiff is absent: "too_large", "not_text" or "content_not_ready".
	DiffOmitted string `json:"diff_omitted,omitempty"`

	Meta ResponseMeta `json:"-"`
}

// FileWrite is the result of writing a file on main.
type FileWrite struct {
	Entry             Entry  `json:"entry"`
	VersionID         string `json:"version_id"`
	PreviousVersionID string `json:"previous_version_id,omitempty"`
	// VersionCreated is false when the same bytes and media type were written again.
	VersionCreated bool `json:"version_created"`
	// BaseVersionID is the version the write said it read (FileWriteParams.BaseVersionID), when a version was
	// created.
	BaseVersionID string `json:"base_version_id,omitempty"`
	// StaleBase is true when a version was created and BaseVersionID was not the version it replaced.
	StaleBase bool `json:"stale_base,omitempty"`

	Meta ResponseMeta `json:"-"`
}

// FileDeletion is the receipt of a file or Entry moved to the trash.
type FileDeletion struct {
	EntryID string `json:"entry_id"`
	Deleted bool   `json:"deleted"`

	Meta ResponseMeta `json:"-"`
}

// FileStat is a file's version, Entry and indexing state, from its headers.
type FileStat struct {
	ETag      string
	EntryID   string
	VersionID string
	// KnowledgeState is readable, searchable, indexed or failed.
	KnowledgeState string
	ContentType    string
	// Size is -1 when the response did not say.
	Size int64

	Meta ResponseMeta
}

// FileContent is a file's bytes with the stat of the version they are.
type FileContent struct {
	Bytes []byte
	Stat  FileStat
}

// Text is the content as UTF-8 text.
func (f *FileContent) Text() string { return string(f.Bytes) }

// TreeNode is one directory, file or symlink in a listing.
type TreeNode struct {
	Path       string     `json:"path"`
	Name       string     `json:"name"`
	Kind       string     `json:"kind"`
	EntryID    string     `json:"entry_id,omitempty"`
	VersionID  string     `json:"version_id,omitempty"`
	SizeBytes  int64      `json:"size_bytes,omitempty"`
	ETag       string     `json:"etag,omitempty"`
	SHA256     string     `json:"sha256,omitempty"`
	MediaType  string     `json:"media_type,omitempty"`
	ModifiedAt *time.Time `json:"modified_at,omitempty"`
	Mode       string     `json:"mode,omitempty"`
	LinkTarget string     `json:"link_target,omitempty"`
	UpdatedAt  time.Time  `json:"updated_at"`
}

// RequestUsage is the token accounting a retrieval response carries in its body.
type RequestUsage struct {
	TokensCharged   int64  `json:"tokens_charged"`
	TokensReserved  int64  `json:"tokens_reserved"`
	TokensRemaining *int64 `json:"tokens_remaining,omitempty"`
}

// PendingProcessing says how many Entries in the searched Spaces are still being processed.
type PendingProcessing struct {
	Entries int `json:"entries"`
}

// RoutedMemory is the memory behind a hit or a context item.
type RoutedMemory struct {
	ID        string     `json:"id"`
	Kind      string     `json:"kind"`
	Text      string     `json:"text"`
	ValidFrom *time.Time `json:"valid_from,omitempty"`
	ValidTo   *time.Time `json:"valid_to,omitempty"`
}

// SearchHit is one passage, best first.
type SearchHit struct {
	EntryID   string `json:"entry_id"`
	VersionID string `json:"version_id"`
	SpaceID   string `json:"space_id,omitempty"`
	// SpaceName is the name of that Space, set when the request read more than one Space.
	SpaceName  string     `json:"space_name,omitempty"`
	Title      string     `json:"title"`
	Text       string     `json:"text"`
	Score      float64    `json:"score"`
	CitationID string     `json:"citation_id"`
	SourceType string     `json:"source_type"`
	Path       string     `json:"path,omitempty"`
	URL        string     `json:"url,omitempty"`
	OccurredAt *time.Time `json:"occurred_at,omitempty"`
	ModifiedAt *time.Time `json:"modified_at,omitempty"`
	// Author is who wrote it, on a written project memory: a display name, or a principal id without one.
	Author     string `json:"author,omitempty"`
	StatedDate string `json:"stated_date,omitempty"`
	Freshness  string `json:"freshness,omitempty"`
	// IndexFailed is true when indexing this version failed: it is found by its words only until it is reprocessed.
	IndexFailed bool            `json:"index_failed,omitempty"`
	Memory      *RoutedMemory   `json:"memory,omitempty"`
	Explain     json.RawMessage `json:"explain,omitempty"`
}

// SearchResult is what [Client.Search] returns.
type SearchResult struct {
	Data []SearchHit `json:"data"`
	// TraceID identifies this search when you report a problem.
	TraceID string `json:"trace_id"`
	// Partial is true when part of the search failed or timed out, so the hits may be incomplete.
	Partial           bool               `json:"partial"`
	Explain           json.RawMessage    `json:"explain,omitempty"`
	Usage             *RequestUsage      `json:"usage,omitempty"`
	PendingProcessing *PendingProcessing `json:"pending_processing,omitempty"`
	// Memories holds the memory statements the hits stand for, only with Output "memories" (Data is then empty).
	Memories []SearchMemory `json:"memories,omitempty"`

	Meta ResponseMeta `json:"-"`
}

// SearchMemory is one memory statement of a search with Output "memories".
type SearchMemory struct {
	// ID is the memory's id, as Memories.Get takes it.
	ID   string `json:"id"`
	Kind string `json:"kind"`
	Text string `json:"text"`
	// EntryID is the Entry the memory was found in: the file or conversation it was distilled from, or the memory.
	EntryID string `json:"entry_id"`
	// Path is where that Entry lives, when it is a file; URL the page it was ingested from.
	Path       string     `json:"path,omitempty"`
	URL        string     `json:"url,omitempty"`
	OccurredAt *time.Time `json:"occurred_at,omitempty"`
	ModifiedAt *time.Time `json:"modified_at,omitempty"`
	// Author is who wrote it, on a written project memory: a display name, or a principal id without one.
	Author    string     `json:"author,omitempty"`
	ValidFrom *time.Time `json:"valid_from,omitempty"`
	ValidTo   *time.Time `json:"valid_to,omitempty"`
	// ReplacedBy is the current value of the same attribute, present when a newer value ended this one.
	ReplacedBy json.RawMessage `json:"replaced_by,omitempty"`
	// CustomType is the Space's fact type this memory fits, when its Space defines one.
	CustomType string          `json:"custom_type,omitempty"`
	Attributes json.RawMessage `json:"attributes,omitempty"`
}

// ContextItem is one piece of evidence in a context pack.
type ContextItem struct {
	EntryID   string `json:"entry_id"`
	VersionID string `json:"version_id"`
	SpaceID   string `json:"space_id,omitempty"`
	// SpaceName is the name of that Space, set when the request read more than one Space.
	SpaceName  string     `json:"space_name,omitempty"`
	Title      string     `json:"title"`
	Text       string     `json:"text"`
	CitationID string     `json:"citation_id"`
	Source     string     `json:"source"`
	Path       string     `json:"path,omitempty"`
	URL        string     `json:"url,omitempty"`
	OccurredAt *time.Time `json:"occurred_at,omitempty"`
	ModifiedAt *time.Time `json:"modified_at,omitempty"`
	// Author is who wrote it, on a written project memory: a display name, or a principal id without one.
	Author     string        `json:"author,omitempty"`
	StatedDate string        `json:"stated_date,omitempty"`
	Flags      []ContextFlag `json:"flags,omitempty"`
	Freshness  string        `json:"freshness,omitempty"`
	// IndexFailed is true when indexing this version failed: it is found by its words only until it is reprocessed.
	IndexFailed bool            `json:"index_failed,omitempty"`
	MemoryKind  string          `json:"memory_kind,omitempty"`
	Memory      *RoutedMemory   `json:"memory,omitempty"`
	Change      json.RawMessage `json:"change,omitempty"`
	// Detail is "full" (Text is the passage) or "pointer" (Text is one sentence; read Path, URL or EntryID for the rest).
	Detail string `json:"detail,omitempty"`
	// SelectedBy says why the item is in the pack, from a fixed list such as task, need:2, named_file or recent_change.
	SelectedBy string `json:"selected_by,omitempty"`
	// NewerSource is set on current-state tasks: the citation id of a newer item on the same topic stating another value.
	NewerSource string          `json:"newer_source,omitempty"`
	Explain     json.RawMessage `json:"explain,omitempty"`
}

// ContextFlag is something to watch for in a context item. Type is stale, superseded, conflict, agent_written or
// duplicate; the other fields belong to one type each.
type ContextFlag struct {
	Type string `json:"type"`
	// CitationID is set on conflict: the item that disagrees with this one.
	CitationID string `json:"citation_id,omitempty"`
	// GrantID is set on agent_written.
	GrantID string `json:"grant_id,omitempty"`
	// DuplicateOf is set on duplicate: the other Entries in the same Space, readable by the caller, whose current
	// content is byte for byte the same: the oldest three.
	DuplicateOf []string `json:"duplicate_of,omitempty"`
}

// ContextPack is what [Client.Context] returns: evidence for a task within a token budget.
type ContextPack struct {
	PackID            string             `json:"pack_id"`
	MemoryViewETag    string             `json:"memory_view_etag,omitempty"`
	MemoryView        json.RawMessage    `json:"memory_view,omitempty"`
	MemoryForTask     json.RawMessage    `json:"memory_for_task,omitempty"`
	Items             []ContextItem      `json:"items"`
	Route             json.RawMessage    `json:"route"`
	TokensUsed        int                `json:"tokens_used"`
	BudgetTokens      int                `json:"budget_tokens"`
	Tokenizer         string             `json:"tokenizer"`
	Omitted           json.RawMessage    `json:"omitted"`
	ScopeUsed         json.RawMessage    `json:"scope_used"`
	Partial           bool               `json:"partial"`
	PendingProcessing *PendingProcessing `json:"pending_processing,omitempty"`
	Rendered          json.RawMessage    `json:"rendered,omitempty"`
	Explain           json.RawMessage    `json:"explain,omitempty"`
	Usage             *RequestUsage      `json:"usage,omitempty"`

	Meta ResponseMeta `json:"-"`
}

// AnswerCitation is one source an answer cites as [cN].
type AnswerCitation struct {
	CitationID string `json:"citation_id"`
	EntryID    string `json:"entry_id"`
	VersionID  string `json:"version_id"`
	SpaceID    string `json:"space_id,omitempty"`
	// SpaceName is the name of that Space, set when the question was answered from more than one Space.
	SpaceName  string          `json:"space_name,omitempty"`
	Path       string          `json:"path,omitempty"`
	URL        string          `json:"url,omitempty"`
	OccurredAt *time.Time      `json:"occurred_at,omitempty"`
	ModifiedAt *time.Time      `json:"modified_at,omitempty"`
	StatedDate string          `json:"stated_date,omitempty"`
	Title      string          `json:"title"`
	Source     string          `json:"source"`
	Text       string          `json:"text"`
	Explain    json.RawMessage `json:"explain,omitempty"`
}

// AnswerEvidence is one piece of evidence the model was given (with include=evidence).
type AnswerEvidence struct {
	CitationID string `json:"citation_id"`
	EntryID    string `json:"entry_id"`
	VersionID  string `json:"version_id"`
	SpaceID    string `json:"space_id,omitempty"`
	// SpaceName is the name of that Space, set when the question was answered from more than one Space.
	SpaceName string `json:"space_name,omitempty"`
	Path      string `json:"path,omitempty"`
	URL       string `json:"url,omitempty"`
	Title     string `json:"title"`
	Source    string `json:"source"`
}

// Answer is a cited answer, or an abstention.
type Answer struct {
	// Status is answered or abstained.
	Status string `json:"status"`
	Answer string `json:"answer"`
	// Reason says why the answer abstained: no_evidence, model_abstained or insufficient_evidence.
	Reason            string             `json:"reason,omitempty"`
	Citations         []AnswerCitation   `json:"citations"`
	Evidence          []AnswerEvidence   `json:"evidence,omitempty"`
	EvidenceCount     int                `json:"evidence_count"`
	PackID            string             `json:"pack_id"`
	Partial           bool               `json:"partial"`
	PendingProcessing *PendingProcessing `json:"pending_processing,omitempty"`
	Route             json.RawMessage    `json:"route"`
	Explain           json.RawMessage    `json:"explain,omitempty"`
	Usage             *RequestUsage      `json:"usage,omitempty"`

	Meta ResponseMeta `json:"-"`
}

// AnswerTurn is one earlier turn of the conversation, for follow-up questions.
type AnswerTurn struct {
	// Role is user or assistant.
	Role    string `json:"role"`
	Content string `json:"content"`
}

// AnswerStart is the first event of a streamed answer: retrieval is done, no text yet.
type AnswerStart struct {
	RequestID     string           `json:"request_id"`
	PackID        string           `json:"pack_id"`
	EvidenceCount int              `json:"evidence_count"`
	Partial       bool             `json:"partial"`
	Evidence      []AnswerEvidence `json:"evidence,omitempty"`
}

// Memory is one governed memory.
type Memory struct {
	ID      string `json:"id"`
	EntryID string `json:"entry_id,omitempty"`
	SpaceID string `json:"space_id,omitempty"`
	// Scope is project, agent or account.
	Scope string `json:"scope"`
	Kind  string `json:"kind"`
	// Status is candidate, confirmed, rejected or superseded.
	Status           string          `json:"status"`
	Text             string          `json:"text"`
	Pinned           bool            `json:"pinned"`
	Supersedes       string          `json:"supersedes,omitempty"`
	ValidFrom        *time.Time      `json:"valid_from,omitempty"`
	ValidTo          *time.Time      `json:"valid_to,omitempty"`
	CreatedAt        time.Time       `json:"created_at"`
	UpdatedAt        time.Time       `json:"updated_at"`
	ReplacedBy       json.RawMessage `json:"replaced_by,omitempty"`
	Dormant          json.RawMessage `json:"dormant,omitempty"`
	GroupID          string          `json:"group_id,omitempty"`
	Sources          json.RawMessage `json:"sources,omitempty"`
	PendingProposals []string        `json:"pending_proposals,omitempty"`
	// Author is who wrote a project memory: a display name, or a principal id without one.
	Author string `json:"author,omitempty"`
	// Similar lists close project memories that also count. Only on a memory that was just created.
	Similar []SimilarMemory `json:"similar,omitempty"`

	Meta ResponseMeta `json:"-"`
}

// SimilarMemory is a project memory close to one that was just written.
type SimilarMemory struct {
	ID        string    `json:"id"`
	Text      string    `json:"text"`
	Author    string    `json:"author,omitempty"`
	CreatedAt time.Time `json:"created_at"`
}

// MemoryForgetReceipt is the receipt of a forgotten memory.
type MemoryForgetReceipt struct {
	MemoryID         string          `json:"memory_id"`
	Status           string          `json:"status"`
	RemainingSources json.RawMessage `json:"remaining_sources,omitempty"`

	Meta ResponseMeta `json:"-"`
}

// MemoryRestoreReceipt is what MemoriesService.Restore brought back.
type MemoryRestoreReceipt struct {
	MemoryID string `json:"memory_id"`
	// Status is always restored.
	Status string `json:"status"`
	// Restored lists the memories in effect again that you can read: the one restored and what was forgotten with it.
	Restored []Memory `json:"restored"`

	Meta ResponseMeta `json:"-"`
}

// ConversationMessage is one chat message, the way chat APIs write them.
type ConversationMessage struct {
	// Role is user, assistant, system or tool.
	Role       string          `json:"role"`
	Content    string          `json:"content"`
	Name       string          `json:"name,omitempty"`
	ToolCallID string          `json:"tool_call_id,omitempty"`
	ToolCalls  json.RawMessage `json:"tool_calls,omitempty"`
	Timestamp  *time.Time      `json:"timestamp,omitempty"`
}

// IngestReceipt is the receipt of stored content; follow JobID for processing.
type IngestReceipt struct {
	EntryID         string          `json:"entry_id"`
	VersionID       string          `json:"version_id"`
	JobID           string          `json:"job_id"`
	Knowledge       EntryKnowledge  `json:"knowledge"`
	MemoryStatus    string          `json:"memory_status,omitempty"`
	Memory          json.RawMessage `json:"memory,omitempty"`
	SecretsRedacted int             `json:"secrets_redacted,omitempty"`
	// Deduplicated is true when a conversation batch was identical to one already stored in the Space: the IDs are
	// the stored batch's and nothing was written.
	Deduplicated bool `json:"deduplicated,omitempty"`

	Meta ResponseMeta `json:"-"`
}

// KeyTokenLimit is an API key's token limit.
type KeyTokenLimit struct {
	Tokens int64 `json:"tokens"`
	// Period is monthly or total.
	Period string `json:"period"`
}

// KeyTokenUsage is what an API key has used.
type KeyTokenUsage struct {
	MonthTokens int64 `json:"month_tokens"`
	TotalTokens int64 `json:"total_tokens"`
}

// APIKey describes an API key; the secret itself is never returned after issue.
type APIKey struct {
	ID            string          `json:"id"`
	PrincipalID   string          `json:"principal_id"`
	Name          string          `json:"name"`
	Prefix        string          `json:"prefix"`
	Capabilities  []string        `json:"capabilities"`
	AllowedSpaces []string        `json:"allowed_space_ids,omitempty"`
	MetadataScope json.RawMessage `json:"metadata_scope,omitempty"`
	ExpiresAt     *time.Time      `json:"expires_at,omitempty"`
	RevokedAt     *time.Time      `json:"revoked_at,omitempty"`
	LastUsedAt    *time.Time      `json:"last_used_at,omitempty"`
	CreatedBy     string          `json:"created_by"`
	IssuedByKeyID string          `json:"issued_by_key_id,omitempty"`
	CreatedAt     time.Time       `json:"created_at"`
	TokenLimit    *KeyTokenLimit  `json:"token_limit,omitempty"`
	TokenUsage    *KeyTokenUsage  `json:"token_usage,omitempty"`

	Meta ResponseMeta `json:"-"`
}

// BillingBalance is the account's prepaid-token balance.
type BillingBalance struct {
	// Billing is prepaid or unmetered.
	Billing         string          `json:"billing"`
	Plan            string          `json:"plan"`
	Tokens          *int64          `json:"tokens,omitempty"`
	PurchasedTokens *int64          `json:"purchased_tokens,omitempty"`
	GrantTokens     *int64          `json:"grant_tokens,omitempty"`
	HeldTokens      *int64          `json:"held_tokens,omitempty"`
	AvailableTokens *int64          `json:"available_tokens,omitempty"`
	DebtTokens      *int64          `json:"debt_tokens,omitempty"`
	WritesBlocked   bool            `json:"writes_blocked,omitempty"`
	LowBalance      bool            `json:"low_balance,omitempty"`
	Tier            string          `json:"tier,omitempty"`
	NextExpiry      json.RawMessage `json:"next_expiry,omitempty"`
	PriceSheet      json.RawMessage `json:"price_sheet"`

	Meta ResponseMeta `json:"-"`
}

// LedgerEntry is one movement of prepaid tokens.
type LedgerEntry struct {
	ID string `json:"id"`
	// Kind is grant, purchase, debit, refund, chargeback, adjustment, expiry or debt.
	Kind      string     `json:"kind"`
	Amount    int64      `json:"amount"`
	Shortfall int64      `json:"shortfall,omitempty"`
	Operation string     `json:"operation"`
	Quantity  int64      `json:"quantity,omitempty"`
	Unit      string     `json:"unit,omitempty"`
	Reference string     `json:"reference,omitempty"`
	Note      string     `json:"note,omitempty"`
	ExpiresAt *time.Time `json:"expires_at,omitempty"`
	CreatedAt time.Time  `json:"created_at"`
}

// UsageFigure is one metric in one window: writes, storage_bytes, model_tokens or model_spend_micro_usd.
type UsageFigure struct {
	Metric      string    `json:"metric"`
	WindowStart time.Time `json:"window_start"`
	Used        int64     `json:"used"`
	Limit       *int64    `json:"limit,omitempty"`
	// SpaceID is set on per-Space figures.
	SpaceID string `json:"space_id,omitempty"`
}

// UsageSummary is every Space's figures plus the account totals.
type UsageSummary struct {
	Data         []UsageFigure `json:"data"`
	TenantTotals []UsageFigure `json:"tenant_totals,omitempty"`
	Plan         string        `json:"plan,omitempty"`

	Meta ResponseMeta `json:"-"`
}

// Limits are the limits that apply to the account, by name.
type Limits struct {
	Data []struct {
		Name  string `json:"name"`
		Value int64  `json:"value"`
	} `json:"data"`
	Plan string `json:"plan,omitempty"`

	Meta ResponseMeta `json:"-"`
}

// Principal is who a key acts as.
type Principal struct {
	ID           string    `json:"id"`
	Kind         string    `json:"kind"`
	Roles        []string  `json:"roles"`
	Capabilities []string  `json:"capabilities"`
	CreatedAt    time.Time `json:"created_at"`
	// Removed is true for an agent that was removed and for a person removed from the team. The record stays because
	// what they wrote names them.
	Removed bool `json:"removed"`
}

// Whoami describes the calling key.
type Whoami struct {
	TenantID              string          `json:"tenant_id"`
	Principal             Principal       `json:"principal"`
	Key                   json.RawMessage `json:"key,omitempty"`
	EffectiveCapabilities []string        `json:"effective_capabilities"`

	Meta ResponseMeta `json:"-"`
}
