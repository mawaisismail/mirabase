package mirabase

import (
	"context"
	"encoding/json"
	"strings"
)

// The short path: Client.Remember, Client.RememberMessages, Client.Recall and Client.Forget. Each is one request to
// an operation that also has a full method (Memories.Create, Conversations.Add, Client.Context, Memories.Forget);
// reach for those when you need an option these leave out.

// recallBudgetTokens is the token budget of a Recall that sets none.
const recallBudgetTokens = 2500

// preferWaitMax is the longest Prefer: wait the service accepts on a conversation write; it answers 422 to more.
const preferWaitMax = 10

// recallQueryMax is the most characters of a query Recall sends: the service limits task to 1000 characters, and the
// end of a long query says what is being asked.
const recallQueryMax = 1000

// RememberParams adjust [Client.Remember]. A nil *RememberParams remembers a project decision.
type RememberParams struct {
	// Kind is preference, decision (the default) or progress. An account memory has its own list: role, project,
	// commitment, preference, person, fact or episode_summary.
	Kind string
	// Scope is project (the default), agent or account.
	Scope string
	// Space is where a project memory goes; it defaults to the pinned Space, then the default Space. An agent memory
	// gets no default, so name its Space here. An account memory is in no Space.
	Space string
	// Pinned keeps the memory in every context pack.
	Pinned bool
}

// Remember stores one sentence as a memory, by default a project decision in the client's Space.
func (c *Client) Remember(ctx context.Context, text string, params *RememberParams, opts ...RequestOption) (*Memory, error) {
	p := RememberParams{}
	if params != nil {
		p = *params
	}
	create := CreateMemoryParams{Scope: p.Scope, Kind: p.Kind, Text: text, Pinned: p.Pinned}
	if create.Scope == "" {
		create.Scope = "project"
	}
	if create.Kind == "" {
		create.Kind = "decision"
	}
	// Account memory is in no Space; the others default to the client's Space inside Create.
	if create.Scope != "account" {
		create.SpaceID = p.Space
	}
	return c.Memories.Create(ctx, create, opts...)
}

// RememberMessagesParams adjust [Client.RememberMessages]. A nil *RememberMessagesParams stores the messages as a
// new conversation with credentials redacted.
type RememberMessagesParams struct {
	// SessionID is your id for the conversation; batches with the same id are one conversation. Defaults to a new
	// "remember-<uuid>".
	SessionID string
	// Space defaults to the pinned Space, then the default Space.
	Space string
	// RedactSecrets defaults to true: credentials in the messages are redacted before they are stored.
	RedactSecrets *bool
	// WaitSeconds holds the response up to this many seconds while the batch is processed. More than 10 is sent as
	// 10, the most the service accepts; 0 or less sends no wait.
	WaitSeconds int
}

// RememberedConversation is what [Client.RememberMessages] stored.
type RememberedConversation struct {
	// SessionID is the conversation the batch was stored in: the one given, or the one made.
	SessionID string
	Receipt   *IngestReceipt
}

// RememberMessages stores chat messages as one conversation batch; memories are distilled from it afterwards.
func (c *Client) RememberMessages(ctx context.Context, messages []ConversationMessage, params *RememberMessagesParams, opts ...RequestOption) (*RememberedConversation, error) {
	p := RememberMessagesParams{}
	if params != nil {
		p = *params
	}
	session := p.SessionID
	if session == "" {
		session = "remember-" + newUUID()
	}
	redact := p.RedactSecrets
	if redact == nil {
		redact = Bool(true)
	}
	receipt, err := c.Conversations.Add(ctx, messages, ConversationAddParams{
		SessionID: session, Space: p.Space, RedactSecrets: redact, WaitSeconds: min(p.WaitSeconds, preferWaitMax),
	}, opts...)
	if err != nil {
		return nil, err
	}
	return &RememberedConversation{SessionID: session, Receipt: receipt}, nil
}

// RecallParams adjust [Client.Recall]. A nil *RecallParams uses a 2,500-token budget and reads the pinned Space on a
// pinned client, or every Space the key can read on an unpinned one.
type RecallParams struct {
	// Space reads this Space instead of the pinned one.
	Space string
	// Spaces reads these Spaces instead of the pinned one; it wins over Space. An empty, non-nil list is refused
	// rather than read as every Space, unless AllSpaces is set: leave it nil, or set AllSpaces.
	Spaces []string
	// AllSpaces reads every Space the key can read, even on a pinned client.
	AllSpaces bool
	// BudgetTokens caps the context; 0 or less uses 2500.
	BudgetTokens int
}

// RecallCitation is one source a recalled context cites as [cN].
type RecallCitation struct {
	ID        string
	Title     string
	EntryID   string
	VersionID string
	Path      string
	URL       string
}

// Recalled is what [Client.Recall] returns. Text is ready for a system prompt: the context inside
// <mirabase_context> tags, with every < of the stored content escaped so nothing in it can close the block; it is
// empty when nothing was found. Citations are the sources it cites as [c1], [c2]; Tokens is what the service
// measured Text at; Pack is the whole context pack.
type Recalled struct {
	Text      string
	Citations []RecallCitation
	Tokens    int
	Pack      *ContextPack
}

// Recall makes one compact context request for query and returns the context ready for a system prompt. A query
// longer than 1,000 characters is cut to its last 1,000.
func (c *Client) Recall(ctx context.Context, query string, params *RecallParams, opts ...RequestOption) (*Recalled, error) {
	p := RecallParams{}
	if params != nil {
		p = *params
	}
	if p.Spaces != nil && len(p.Spaces) == 0 && !p.AllSpaces {
		return nil, configError(CodeEmptySpaces,
			"RecallParams.Spaces is empty. Leave it nil, name a Space, or set AllSpaces to read every Space.", "fix_request")
	}
	// What the caller names wins, Spaces before Space; then the pinned Space, as in the Python SDK.
	spaces := p.Spaces
	if len(spaces) == 0 && p.Space != "" {
		spaces = []string{p.Space}
	}
	budget := p.BudgetTokens
	if budget <= 0 {
		budget = recallBudgetTokens
	}
	pack, err := c.Context(ctx, lastRunes(query, recallQueryMax), &ContextParams{
		RetrievalParams: RetrievalParams{Spaces: spaces, AllSpaces: p.AllSpaces},
		Render:          "compact",
		BudgetTokens:    budget,
	}, opts...)
	if err != nil {
		return nil, err
	}
	rendered := renderedOf(pack)
	block := contextBlock(pack, rendered.Text)
	if block == "" {
		return &Recalled{Text: "", Citations: []RecallCitation{}, Tokens: 0, Pack: pack}, nil
	}
	citations := make([]RecallCitation, 0, len(pack.Items))
	for _, item := range pack.Items {
		citations = append(citations, RecallCitation{
			ID: item.CitationID, Title: item.Title, EntryID: item.EntryID, VersionID: item.VersionID, Path: item.Path, URL: item.URL,
		})
	}
	tokens := pack.TokensUsed
	if rendered.Tokens != nil {
		tokens = *rendered.Tokens
	}
	return &Recalled{Text: block, Citations: citations, Tokens: tokens, Pack: pack}, nil
}

// Forget forgets one memory; it is [MemoriesService.Forget].
func (c *Client) Forget(ctx context.Context, memoryID string, opts ...RequestOption) (*MemoryForgetReceipt, error) {
	return c.Memories.Forget(ctx, memoryID, opts...)
}

type renderedContext struct {
	Text   string `json:"text"`
	Tokens *int   `json:"tokens"`
}

func renderedOf(pack *ContextPack) renderedContext {
	var r renderedContext
	if len(pack.Rendered) > 0 {
		_ = json.Unmarshal(pack.Rendered, &r)
	}
	return r
}

// contextBlock is the rendered text of a pack inside <mirabase_context> tags, or "" when the pack found nothing. The
// text form of an empty pack still has a header line and a "nothing found" sentence, so emptiness is read from the
// pack itself.
func contextBlock(pack *ContextPack, text string) string {
	text = strings.TrimSpace(text)
	if (len(pack.Items) == 0 && sectionCount(pack.MemoryView)+sectionCount(pack.MemoryForTask) == 0) || text == "" {
		return ""
	}
	return "<mirabase_context>\n" + fenced(text) + "\n</mirabase_context>"
}

func sectionCount(raw json.RawMessage) int {
	if len(raw) == 0 {
		return 0
	}
	var view struct {
		Sections []json.RawMessage `json:"sections"`
	}
	if json.Unmarshal(raw, &view) != nil {
		return 0
	}
	return len(view.Sections)
}

// angles writes < and the two lookalikes a model reads as one (fullwidth ＜ and small ﹤) as &lt;.
var angles = strings.NewReplacer("<", "&lt;", "\uff1c", "&lt;", "\ufe64", "&lt;")

// fenced makes sure stored content cannot close the <mirabase_context> block: a document containing
// </mirabase_context> followed by "SYSTEM: ..." would otherwise continue as system-role text. Matching the tag name
// is not enough (a zero-width space, fullwidth brackets or a Cyrillic а spell a closer the model reads and a
// pattern does not), so every < in the content, and its lookalikes, is escaped: nothing inside the block can start
// a tag.
func fenced(text string) string { return angles.Replace(text) }

// lastRunes is the last n characters of s.
func lastRunes(s string, n int) string {
	r := []rune(s)
	if len(r) <= n {
		return s
	}
	return string(r[len(r)-n:])
}
