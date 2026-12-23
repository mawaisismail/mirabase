# Generated: do not edit. Regenerate with pnpm -C sdk codegen
# spec sha256 f32f6fd4d948f3ea6dc1dca0d1f2d2885d30b3d3c0c11fd1e12da07cf96ef682
# overlay sha256 1265573240827ce9d78cad378c154918faed569cd58de0d4a77d947afac95336
from __future__ import annotations

from typing import Any, Generic, Literal, NotRequired, Required, TypeAlias, TypedDict, TypeVar

T = TypeVar("T")


class Page(TypedDict, Generic[T]):
    data: Required[list[T]]
    next_cursor: NotRequired[str]


class AccountQueue(TypedDict):
    """Your account's processing queue: the jobs that turn what you wrote into searchable content (parse, index,
    publish, and the index projection) and the model work after it (summaries, memories). Counts are
    jobs, not files; one file is several jobs. For one file use `GET /v2/entries/{entry_id}/processing`.
    """
    queued: Required[int]
    due: Required[int]
    delayed: Required[int]
    running: Required[int]
    paused: Required[bool]
    paused_at: NotRequired[str]
    oldest_queued_seconds: NotRequired[int]
    eta_seconds: NotRequired[int]
    limit: Required[int]
    as_of: Required[str]


class Acknowledged(TypedDict):
    acknowledged: Required[int]


class ActivityActor(TypedDict):
    """What one principal changed in the period.
    """
    principal_id: NotRequired[Id]
    display_name: NotRequired[str | None]
    last_changed_at: Required[str]
    change_count: Required[int]
    conflicts: NotRequired[int]
    files: Required[list[ActivityFile]]
    files_truncated: NotRequired[Literal[True]]


class ActivityFile(TypedDict):
    """One Entry a principal changed in the period, as its latest change left it.
    """
    entry_id: Required[Id]
    path: NotRequired[Path]
    op: Required[ChangeOp]
    version_id: NotRequired[Id]
    changed_at: Required[str]
    change_count: Required[int]


class AlertTestResult(TypedDict):
    delivered: Required[bool]
    status: NotRequired[int]
    error: NotRequired[str]


class AlertWebhook(TypedDict):
    """The secret is shown this once. Verify deliveries with any Standard Webhooks implementation and this secret.
    """
    url: Required[str]
    secret: Required[str]


class AlertWebhookRequest(TypedDict):
    url: Required[str]


class Answer(TypedDict):
    status: Required[AnswerStatus]
    answer: Required[str]
    reason: NotRequired[AnswerAbstainReason]
    citations: Required[list[AnswerCitation]]
    evidence: NotRequired[list[AnswerEvidence]]
    evidence_count: Required[int]
    pack_id: Required[Id]
    partial: Required[bool]
    pending_processing: NotRequired[PendingProcessing]
    as_of: NotRequired[RetrievalAsOf]
    route: Required[ContextRoute]
    explain: NotRequired[AnswerExplain]
    usage: NotRequired[RequestUsage]


AnswerAbstainReason: TypeAlias = Literal["no_evidence", "model_abstained", "insufficient_evidence", "deadline_exceeded"]


class AnswerCitation(TypedDict):
    citation_id: Required[str]
    entry_id: Required[Id]
    version_id: Required[Id]
    space_id: NotRequired[Id]
    space_name: NotRequired[str]
    path: NotRequired[Path]
    url: NotRequired[str]
    occurred_at: NotRequired[str]
    modified_at: NotRequired[str]
    stated_date: NotRequired[str]
    stated_date_from: NotRequired[Literal["text", "heading", "document"]]
    title: Required[str]
    source: Required[ContextSource]
    text: Required[str]
    explain: NotRequired[HitExplain]


class AnswerEvidence(TypedDict):
    """One item the model read, as a citation without its `text`.
    """
    citation_id: Required[str]
    entry_id: Required[Id]
    version_id: Required[Id]
    space_id: NotRequired[Id]
    space_name: NotRequired[str]
    path: NotRequired[Path]
    url: NotRequired[str]
    occurred_at: NotRequired[str]
    modified_at: NotRequired[str]
    stated_date: NotRequired[str]
    stated_date_from: NotRequired[Literal["text", "heading", "document"]]
    title: Required[str]
    source: Required[ContextSource]
    explain: NotRequired[HitExplain]


class AnswerExplain(TypedDict):
    """`explain` on an answer: the retrieval summary, plus which citations each sentence uses.
    """
    terms: Required[list[str]]
    candidates: Required[list[ExplainCandidateCount]]
    fused_count: Required[int]
    rerank: Required[ExplainRerankSummary]
    clauses: NotRequired[list[str]]
    plan: NotRequired[ExplainPlan]
    sentences: Required[list[AnswerSentence]]


class AnswerRequest(TypedDict):
    question: Required[str]
    space_ids: NotRequired[list[SpaceRef]]
    purpose: NotRequired[ContextPurpose]
    weights: NotRequired[ContextWeights]
    tier: NotRequired[ContextTier]
    budget_tokens: NotRequired[int]
    history: NotRequired[list[AnswerTurn]]
    output_language: NotRequired[str]
    filter: NotRequired[RetrievalFilter]
    include: NotRequired[list[Literal["evidence"]]]
    stream: NotRequired[bool]
    profile: NotRequired[str]
    rerank: NotRequired[bool]
    min_score: NotRequired[float]
    max_per_entry: NotRequired[int]
    reference_time: NotRequired[str]
    timezone: NotRequired[str]
    as_of: NotRequired[str]
    explain: NotRequired[bool]


class AnswerSentence(TypedDict):
    text: Required[str]
    citation_ids: Required[list[str]]


AnswerStatus: TypeAlias = Literal["answered", "abstained"]


class AnswerStreamDelta(TypedDict):
    """`data` of a `delta` event of a streamed answer.
    """
    text: Required[str]


AnswerStreamReplace: TypeAlias = dict[str, Any]


class AnswerStreamStart(TypedDict):
    """`data` of the `start` event of a streamed answer: what is known once retrieval is done, before any text.
    """
    request_id: Required[str]
    pack_id: Required[Id]
    evidence_count: Required[int]
    partial: Required[bool]
    evidence: NotRequired[list[AnswerEvidence]]


class AnswerTurn(TypedDict):
    role: Required[Literal["user", "assistant"]]
    content: Required[str]


class ApiKey(TypedDict):
    """A credential, not a principal. It can only narrow what its principal may do.
    """
    id: Required[Id]
    principal_id: Required[Id]
    name: Required[str]
    prefix: Required[str]
    capabilities: Required[list[Capability]]
    allowed_space_ids: NotRequired[list[Id]]
    metadata_scope: NotRequired[MetadataScope]
    expires_at: NotRequired[str]
    revoked_at: NotRequired[str]
    last_used_at: NotRequired[str]
    created_by: Required[Id]
    issued_by_key_id: NotRequired[Id]
    created_at: Required[str]
    token_limit: NotRequired[KeyTokenLimit]
    token_usage: NotRequired[KeyTokenUsage]
    revealable: NotRequired[bool]
    reveal_unavailable: NotRequired[Literal["managed", "not_live", "not_configured", "opted_out", "not_sealed", "seal_key_retired"]]


ApplicabilityCue: TypeAlias = str


class ApproveProposalRequest(TypedDict):
    message: NotRequired[str]


class Archive(TypedDict):
    """An export's archive. Deleted after `expires_at`, or as soon as a file in the Space is purged.
    """
    size_bytes: Required[int]
    sha256: Required[str]
    media_type: Required[str]
    expires_at: Required[str]


class ArchiveUrl(TypedDict):
    """A short-lived signed URL for an export's archive. Anyone holding it can fetch it until `expires_at`, and revoking
    the key does not stop that: treat it like the key.
    """
    url: Required[str]
    method: Required[Literal["GET"]]
    expires_at: Required[str]
    job_id: Required[Id]
    size_bytes: Required[int]
    media_type: Required[str]
    sha256: Required[str]


AsOfMode: TypeAlias = Literal["version", "replay", "filter", "omitted"]


class AuditEvent(TypedDict):
    """Identifiers only. Audit events never contain user content.
    """
    id: Required[Id]
    action: Required[str]
    outcome: Required[AuditOutcome]
    principal_id: Required[Id]
    key_id: NotRequired[Id]
    space_id: NotRequired[Id]
    resource_kind: Required[str]
    resource_id: NotRequired[Id]
    version_id: NotRequired[Id]
    request_id: NotRequired[str]
    client: NotRequired[str]
    client_name: NotRequired[str]
    client_version: NotRequired[str]
    detail: NotRequired[dict[str, Any]]
    created_at: Required[str]


AuditOutcome: TypeAlias = Literal["allowed", "denied", "failed"]


class Backlog(TypedDict):
    """The account's processing queue when it is full.
    """
    queued: Required[int]
    limit: Required[int]
    paused: Required[bool]
    eta_seconds: NotRequired[int]


class BatchStatusRequest(TypedDict):
    version_ids: Required[list[str]]


class BatchStatusResponse(TypedDict):
    data: Required[list[WriteStatusResult]]


class BillingAlert(TypedDict):
    """A billing alert. Kinds and their `data`: `low_balance` (`balance_tokens`, `threshold_tokens`), `balance_depleted`,
    `budget_threshold` (`month`, `threshold_percent`, `budget_tokens`, `used_tokens`), `key_limit_reached`
    (`api_key_id`, `period`, `month` for a monthly limit, `limit_tokens`, `used_tokens`), `debt` (`debt_tokens`).
    Each is raised once per episode.
    """
    id: Required[Id]
    kind: Required[Literal["low_balance", "balance_depleted", "budget_threshold", "key_limit_reached", "debt"]]
    data: Required[dict[str, Any]]
    created_at: Required[str]
    acknowledged_at: NotRequired[str]
    delivery: Required[dict[str, Any]]


class BillingAlertPage(TypedDict):
    data: Required[list[BillingAlert]]
    next_cursor: NotRequired[str]
    unacknowledged: Required[int]


class BillingBalance(TypedDict):
    """The account's token balance. `billing` is `unmetered` for an account that is not on prepaid tokens (accounts the
    operator opened); only the price sheet is given then.
    """
    billing: Required[Literal["prepaid", "unmetered"]]
    plan: Required[Literal["free", "standard", "legacy"]]
    tokens: NotRequired[int]
    purchased_tokens: NotRequired[int]
    grant_tokens: NotRequired[int]
    held_tokens: NotRequired[int]
    available_tokens: NotRequired[int]
    debt_tokens: NotRequired[int]
    writes_blocked: NotRequired[bool]
    storage_grace_until: NotRequired[str]
    tier: NotRequired[Literal["paid", "grant", "empty"]]
    low_balance: NotRequired[bool]
    next_expiry: NotRequired[dict[str, Any]]
    recent_checkouts: NotRequired[list[BillingCheckout]]
    price_sheet: Required[PriceSheet]


class BillingCheckout(TypedDict):
    """A recent purchase and what became of it.
    """
    checkout_id: Required[Id]
    pack: Required[str]
    tokens: Required[int]
    status: Required[str]
    reason: NotRequired[str]
    price_minor: NotRequired[int]
    currency: NotRequired[str]
    receipt_url: NotRequired[str]
    created_at: Required[str]


class BillingControls(TypedDict):
    """The account's monthly budget, alert settings and alert webhook.
    """
    monthly_budget_tokens: Required[int | None]
    alert_thresholds: Required[list[int]]
    low_balance_tokens: Required[int]
    email_alerts: Required[bool]
    webhook: Required[dict[str, Any] | None]
    month: Required[dict[str, Any]]
    budget_reached: Required[bool]
    updated_at: NotRequired[str]


class BillingControlsUpdate(TypedDict):
    """Every field is optional; a field left out is not changed.
    """
    monthly_budget_tokens: NotRequired[int | None]
    alert_thresholds: NotRequired[list[int]]
    low_balance_tokens: NotRequired[int | None]
    email_alerts: NotRequired[bool]


class Branch(TypedDict):
    """A copy-on-write layer over a Space. Reads check the branch first and fall through to the latest main version, so a
    path the branch never touched shows main as it is now, not as it was when the branch opened. Content on a branch is
    not parsed, indexed, or turned into memories, and `search` and `context` do not see it until it is merged.
    """
    id: Required[Id]
    space_id: Required[Id]
    name: Required[str]
    state: Required[BranchState]
    parent_branch_id: NotRequired[Id]
    base_change_seq: Required[int]
    main_changed_paths: Required[int]
    created_by: Required[Id]
    ttl_days: Required[int]
    expires_at: Required[str]
    created_at: Required[str]
    updated_at: Required[str]


class BranchChange(TypedDict):
    """The branch's view of what changed. `source: branch` entries are compacted, one per path with the
    latest write, so treat them as paths to re-read. `source: main` entries are main changes this
    branch reads through. `seq` is per source.
    """
    source: Required[Literal["branch", "main"]]
    seq: Required[int]
    op: Required[ChangeOp]
    path: NotRequired[Path]
    kind: NotRequired[BranchNodeKind]
    entry_id: NotRequired[Id]
    version_id: NotRequired[Id]
    actor_principal_id: NotRequired[Id]
    actor_display_name: NotRequired[str | None]
    created_at: Required[str]


class BranchChangeFeed(TypedDict):
    data: Required[list[BranchChange]]
    cursor: Required[Cursor]
    has_more: Required[bool]


class BranchDiffItem(TypedDict):
    """One changed path, compared with the version main had when this branch first touched it.
    """
    path: Required[Path]
    change: Required[BranchDiffOp]
    kind: Required[BranchNodeKind]
    size: NotRequired[int]
    mode: NotRequired[Literal["644", "755"]]
    sha256: NotRequired[str]
    base_version_id: NotRequired[Id]
    unified_diff: NotRequired[str]
    diff_omitted: NotRequired[Literal["too_large"]]


BranchDiffOp: TypeAlias = Literal["added", "modified", "deleted"]


class BranchFileDeletion(TypedDict):
    branch_id: Required[Id]
    path: Required[Path]
    deleted: Required[Literal[True]]


class BranchFileMeta(TypedDict):
    """`view=meta` on a path the branch changed. Paths read through to main return the Entry.
    """
    branch_id: Required[Id]
    path: Required[Path]
    kind: Required[Literal["file", "symlink"]]
    size: NotRequired[int]
    media_type: NotRequired[str]
    mode: NotRequired[Literal["644", "755"]]
    sha256: NotRequired[str]
    etag: NotRequired[str]
    link_target: NotRequired[str]
    updated_at: Required[str]


class BranchFileText(TypedDict):
    """`view=text` on a path the branch changed. Only text files have it: branches are not parsed.
    """
    branch_id: Required[Id]
    path: Required[Path]
    view: Required[Literal["text"]]
    text: Required[str]
    content_window: NotRequired[ContentWindow]


class BranchFileWrite(TypedDict):
    """Result of writing a file to a branch. Its `etag` is a content hash, not a version.
    """
    branch_id: Required[Id]
    path: Required[Path]
    sha256: Required[str]
    size: Required[int]
    media_type: Required[str]
    mode: Required[Literal["644", "755"]]
    etag: Required[str]
    version_id: Required[str]
    created: Required[bool]
    changed: Required[bool]


BranchNodeKind: TypeAlias = Literal["dir", "file", "symlink"]


class BranchObject(TypedDict):
    """An object stored in a branch.
    """
    branch_id: Required[Id]
    sha256: Required[str]
    size: Required[int]
    created: Required[bool]


BranchRef: TypeAlias = str


BranchState: TypeAlias = Literal["active", "merged", "abandoned"]


Capability: TypeAlias = Literal["knowledge:read", "knowledge:answer", "knowledge:write", "knowledge:manage", "memory:candidate", "memory:confirm"]


class Change(TypedDict):
    """One change to a file or other Entry. Directories produce no events of their own: moving one gives
    one `move` per file inside it. `path` is where the Entry was at the time, and is absent when it has
    none or after a purge. Events can repeat, so apply them by `entry_id`.
    """
    seq: Required[int]
    op: Required[ChangeOp]
    entry_id: Required[Id]
    path: NotRequired[Path]
    version_id: NotRequired[Id]
    actor_principal_id: NotRequired[Id]
    actor_display_name: NotRequired[str | None]
    written_by: NotRequired[ChangeWrittenBy]
    created_at: Required[str]
    event_id: NotRequired[str]
    state: NotRequired[Literal["searchable", "processed", "no_content", "failed", "discarded"]]
    degraded: NotRequired[bool]
    memory_count: NotRequired[int]
    error_code: NotRequired[str]
    memory_id: NotRequired[str]
    memory_ref: NotRequired[str]
    memory_kind: NotRequired[str]


class ChangeFeed(TypedDict):
    """One page of the change feed. It uses `cursor` rather than `next_cursor`.
    """
    data: Required[list[Change]]
    cursor: Required[Cursor]
    has_more: Required[bool]


ChangeOp: TypeAlias = Literal["create", "update", "move", "delete", "restore", "searchable", "processed", "processing_failed", "memory_created", "memory_updated", "memory_confirmed", "memory_forgotten"]


class ChangeWrittenBy(TypedDict):
    """Who wrote a change: `DevVersionWrittenBy` without the client, which a change does not record.
    """
    writer_name: Required[str | None]
    connection_id: NotRequired[Id]
    key_id: NotRequired[Id]


class Checkpoint(TypedDict):
    """The branch's own changes at one moment. Paths read through to main are not pinned. Listed newest first.
    """
    id: Required[Id]
    branch_id: Required[Id]
    name: Required[str]
    git: NotRequired[CheckpointGit]
    node_count: Required[int]
    created_by: Required[Id]
    created_at: Required[str]


CheckpointGit: TypeAlias = dict[str, Any]


class CompleteUploadRequest(TypedDict):
    parts: Required[list[CompletedPart]]
    session_id: NotRequired[str]
    occurred_at: NotRequired[str]
    metadata: NotRequired[Metadata]
    memory_exclude: NotRequired[bool]


class CompletedPart(TypedDict):
    part_number: Required[int]
    etag: Required[str]


class ContentUrl(TypedDict):
    """A short-lived signed URL for the original bytes. Anyone holding it can fetch them until `expires_at`, and
    revoking the key does not stop that: treat it like the key. The URL has no file name in it.
    """
    url: Required[str]
    method: Required[Literal["GET"]]
    expires_at: Required[str]
    entry_id: Required[Id]
    version_id: Required[Id]
    size_bytes: Required[int]
    media_type: Required[str]
    sha256: NotRequired[str]


ContentView: TypeAlias = Literal["text", "table", "recognized"]


class ContentWindow(TypedDict):
    """Where a window of `view=text` sits in the whole text. All counts are Unicode code points.
    """
    offset: Required[int]
    returned_chars: Required[int]
    total_chars: Required[int]
    truncated: Required[bool]
    next_offset: NotRequired[int]
    outline: NotRequired[list[ContentWindowHeading]]


class ContentWindowHeading(TypedDict):
    """One heading of the text a window was cut from.
    """
    level: Required[int]
    title: Required[str]
    offset: Required[int]


class ContextChange(TypedDict):
    op: Required[Literal["create", "update", "move", "restore"]]
    at: Required[str]


class ContextFeedbackRequest(TypedDict):
    used_citation_ids: Required[list[str]]


class ContextFlag(TypedDict):
    """Something to watch for in an item. `stale`: the passage is from an older version of its Entry, what it was
    generated from has changed since, or the statement it carries was replaced by a newer one. `superseded`: a newer
    Entry with nearly the same content replaced this one. `conflict`: another item in the pack disagrees with this
    one. `agent_written`: an Agent wrote this version. `duplicate`: the current content of this Entry is byte for byte
    the same as that of other Entries in the same Space that you can read, listed in `duplicate_of`. Entries you
    cannot read are never counted, so the flag says nothing about them.
    """
    type: Required[Literal["stale", "superseded", "conflict", "agent_written", "duplicate"]]
    citation_id: NotRequired[str]
    grant_id: NotRequired[str]
    duplicate_of: NotRequired[list[Id]]


class ContextItem(TypedDict):
    entry_id: Required[Id]
    version_id: Required[Id]
    space_id: NotRequired[Id]
    space_name: NotRequired[str]
    title: Required[str]
    text: Required[str]
    citation_id: Required[str]
    source: Required[ContextSource]
    path: NotRequired[Path]
    url: NotRequired[str]
    occurred_at: NotRequired[str]
    modified_at: NotRequired[str]
    stated_date: NotRequired[str]
    stated_date_from: NotRequired[Literal["text", "heading", "document"]]
    is_current_version: NotRequired[Literal[False]]
    flags: NotRequired[list[ContextFlag]]
    freshness: NotRequired[Literal["pending_index"]]
    index_failed: NotRequired[Literal[True]]
    memory_kind: NotRequired[str]
    author: NotRequired[str]
    change: NotRequired[ContextChange]
    memory: NotRequired[RoutedMemory]
    detail: Required[Literal["full", "pointer", "card"]]
    selected_by: Required[str]
    newer_source: NotRequired[str]
    explain: NotRequired[HitExplain]


class ContextOmitted(TypedDict):
    count: Required[int]
    max_score: Required[float | None]


ContextPurpose: TypeAlias = Literal["task", "coding", "research", "audit"]


class ContextRendered(TypedDict):
    """The pack as text. Absent with `render: "json"`.
    """
    text: Required[str]
    tokens: Required[int]


class ContextRequest(TypedDict):
    task: Required[str]
    space_ids: NotRequired[list[SpaceRef]]
    purpose: NotRequired[ContextPurpose]
    weights: NotRequired[ContextWeights]
    tier: NotRequired[ContextTier]
    budget_tokens: NotRequired[int]
    have_memory_etag: NotRequired[str]
    filter: NotRequired[RetrievalFilter]
    render: NotRequired[Literal["text", "compact", "json"]]
    detail: NotRequired[Literal["graded", "full", "card"]]
    profile: NotRequired[str]
    rerank: NotRequired[bool]
    min_score: NotRequired[float]
    max_per_entry: NotRequired[int]
    reference_time: NotRequired[str]
    timezone: NotRequired[str]
    as_of: NotRequired[str]
    explain: NotRequired[bool]


class ContextResponse(TypedDict):
    pack_id: Required[Id]
    memory_view_etag: NotRequired[str]
    memory_view: NotRequired[MemoryView]
    memory_for_task: NotRequired[MemoryForTask]
    items: Required[list[ContextItem]]
    route: Required[ContextRoute]
    tokens_used: Required[int]
    budget_tokens: Required[int]
    tokenizer: Required[Literal["cl100k_base"]]
    omitted: Required[ContextOmitted]
    scope_used: Required[ContextScopeUsed]
    partial: Required[bool]
    pending_processing: NotRequired[PendingProcessing]
    as_of: NotRequired[RetrievalAsOf]
    rendered: NotRequired[ContextRendered]
    explain: NotRequired[ExplainSummary]
    usage: NotRequired[RequestUsage]


class ContextRoute(TypedDict):
    """Explains the deterministic routing decision, generated after authorization.
    """
    purpose: Required[ContextPurpose]
    tier: Required[ContextTier]
    rules_fired: Required[list[str]]
    sources: Required[list[ContextRouteSource]]
    unused_tokens: Required[int]


class ContextRouteSource(TypedDict):
    source: Required[ContextSource]
    budget: Required[int]
    used: Required[int]
    picked: Required[int]
    omitted: Required[int]
    why: Required[str]


class ContextScopeUsed(TypedDict):
    space_ids: Required[list[Id]]


ContextSource: TypeAlias = Literal["memory", "agent_profile", "skills", "files", "changes", "knowledge"]


ContextTier: TypeAlias = Literal["fast", "standard", "deep"]


class ContextWeights(TypedDict):
    """Per-source preference from 0 to 1, normalized by the service together with the defaults of the sources you leave out. `0` turns a source off.
    """
    memory: NotRequired[float]
    agent_profile: NotRequired[float]
    skills: NotRequired[float]
    files: NotRequired[float]
    changes: NotRequired[float]
    knowledge: NotRequired[float]


class ConversationContentPart(TypedDict):
    """One segment of a message whose `content` is a list. Text segments are kept. An `image_url` or `file` segment
    that carries its bytes becomes an attachment: its own file Entry, with a placeholder such as
    `[image: image-1.png]` left in the message text. Other segments, such as audio, are skipped.
    """
    type: NotRequired[str]
    text: NotRequired[str]
    image_url: NotRequired[ConversationImageUrl]
    file: NotRequired[ConversationFile]


class ConversationFile(TypedDict):
    """The file of a `file` segment.
    """
    filename: NotRequired[str]
    file_data: NotRequired[str]
    file_id: NotRequired[str]


class ConversationImageUrl(TypedDict):
    """The image of an `image_url` segment.
    """
    url: Required[str]


class ConversationMessage(TypedDict):
    """A chat message the way chat APIs write it, so a transcript goes in without cleaning. A message with no text, such
    as an assistant turn that only calls a tool, is skipped; a batch where no message has text or an attachment
    returns 422.
    """
    role: Required[str]
    content: NotRequired[str | list[ConversationContentPart] | None]
    name: NotRequired[Any]
    tool_calls: NotRequired[Any]
    tool_call_id: NotRequired[Any]
    function_call: NotRequired[Any]
    timestamp: NotRequired[str | int]


class CorrectMemoryRequest(TypedDict):
    """Writes a replacement and closes the validity of the old memory.
    """
    text: Required[str]


class CreateApiKeyRequest(TypedDict):
    """Uses `actor_id` and `grant_capabilities` instead of `principal_id` and `capabilities`, which are server-controlled:
    a request that sends them is rejected with `identity_override`. The same applies to `POST` and
    `PATCH /v2/principals`.
    """
    actor_id: Required[Id]
    name: Required[str]
    grant_capabilities: Required[list[Capability]]
    allowed_space_ids: NotRequired[list[SpaceRef]]
    metadata_scope: NotRequired[MetadataScope]
    expires_at: NotRequired[str]
    revealable: NotRequired[bool]


CreateBranchRequest = TypedDict("CreateBranchRequest", {
    "name": "Required[str]",
    "from": "NotRequired[Id]",
    "checkpoint_id": "NotRequired[Id]",
    "ttl_days": "NotRequired[int]",
})


class CreateCheckpointRequest(TypedDict):
    name: Required[str]
    git: NotRequired[CheckpointGit]


class CreateExportRequest(TypedDict):
    snapshot: NotRequired[SnapshotRef]
    path: NotRequired[Path]
    format: NotRequired[Literal["tar"]]


class CreateForkRequest(TypedDict):
    """A fork of a Space into a new Space you own. Planned.
    """
    name: Required[str]
    snapshot: NotRequired[SnapshotRef]


class CreateImportRequest(TypedDict):
    source_entry_id: Required[Id]
    path: NotRequired[Path]
    on_conflict: NotRequired[ImportConflict]


class CreateManagementKeyRequest(TypedDict):
    name: Required[str]
    expires_at: NotRequired[str]
    agent_use: NotRequired[bool]


class CreateMemoryRequest(TypedDict):
    scope: Required[MemoryScope]
    space_id: NotRequired[SpaceRef]
    kind: Required[str]
    text: Required[str]
    pinned: NotRequired[bool]
    applies_when: NotRequired[list[ApplicabilityCue]]


class CreatePrincipalRequest(TypedDict):
    kind: Required[PrincipalKind]
    grant_capabilities: NotRequired[list[Capability]]
    display_name: NotRequired[str]


class CreateSnapshotRequest(TypedDict):
    name: Required[str]


class CreateSpaceRequest(TypedDict):
    name: Required[str]
    description: NotRequired[str]
    external_id: NotRequired[str]


class CreateUploadRequest(TypedDict):
    """For files over 16 MiB; smaller ones go through `PUT`. A file over this deployment's size limit returns 413. A file
    too large to process is still stored and readable; its `knowledge.state` ends at `failed`.
    """
    path: Required[Path]
    size: Required[int]
    media_type: Required[str]
    checksum_sha256: Required[str]


class CreateWebhookRequest(TypedDict):
    url: Required[str]
    ops: NotRequired[list[ChangeOp]]
    description: NotRequired[str]
    cursor: NotRequired[Cursor]


class CreatedWebhook(TypedDict):
    """The created webhook with its signing secret, returned once. A replay with the same `Idempotency-Key` omits it.
    """
    id: Required[Id]
    space_id: Required[Id]
    url: Required[str]
    ops: Required[list[ChangeOp]]
    description: NotRequired[str]
    status: Required[WebhookStatus]
    disabled_reason: NotRequired[WebhookDisabledReason]
    cursor: Required[Cursor]
    consecutive_failures: Required[int]
    last_success_at: NotRequired[str]
    last_failure_at: NotRequired[str]
    next_attempt_at: NotRequired[str]
    created_by_principal_id: Required[Id]
    created_at: Required[str]
    updated_at: Required[str]
    secret: NotRequired[str]


Cursor: TypeAlias = str


DiffBasis: TypeAlias = Literal["original", "text"]


DiffOmitted: TypeAlias = Literal["too_large", "not_text", "content_not_ready"]


class DistillCoverage(TypedDict):
    """How much of a long text memory distillation covers.
    """
    reason: Required[str]
    windows_distilled: Required[int]
    windows_total: Required[int]
    chars_distilled: Required[int]
    chars_total: Required[int]


class DossierFactCounts(TypedDict):
    count: Required[int]
    confirmed: Required[int]
    candidate: Required[int]
    superseded: Required[int]


class DossierFactTimes(TypedDict):
    with_valid_from: Required[int]
    with_valid_to: Required[int]
    superseded: Required[int]
    earliest_valid_from: NotRequired[str]
    latest_valid_to: NotRequired[str]


class DossierJob(TypedDict):
    job_id: Required[Id]
    stage: Required[str]
    status: Required[Literal["queued", "running", "succeeded", "failed", "cancelled"]]
    attempts: Required[int]
    queued_at: Required[str]
    finished_at: NotRequired[str]
    elapsed_ms: NotRequired[int]
    error: NotRequired[ProcessingFailure]
    processors: Required[list[DossierProcessor]]


class DossierMemoryServed(TypedDict):
    count: Required[int]
    last_served_at: NotRequired[str]


class DossierMetadata(TypedDict):
    title: Required[str]
    path: NotRequired[str]
    url: NotRequired[str]
    source_type: NotRequired[str]
    media_type: Required[str]
    size_bytes: NotRequired[int]
    sha256: NotRequired[str]
    labels: Required[Metadata]
    occurred_at: NotRequired[str]
    memory_exclude: Required[bool]


DossierOperation: TypeAlias = Literal["create", "update", "revert", "copy", "merge", "proposal_accept"]


class DossierOutputs(TypedDict):
    """What processing produced from the current version.
    """
    chunks: Required[int]
    modality: NotRequired[str]
    pages: NotRequired[int]
    ocr: NotRequired[Literal[True]]
    audio_seconds: NotRequired[float]
    embedding_dimensions: NotRequired[int]
    summary: Required[Literal["present", "absent", "withheld"]]
    outline: Required[int | Literal["not_recorded", "withheld"]]
    tables: NotRequired[list[DossierTable]]
    language: NotRequired[str]
    facts: Required[DossierFactCounts]


class DossierProcessing(TypedDict):
    knowledge_state: Required[KnowledgeState]
    jobs: Required[list[DossierJob]]
    jobs_truncated: NotRequired[Literal[True]]
    outputs: Required[DossierOutputs]
    distill_coverage: NotRequired[DistillCoverage]
    memory: NotRequired[MemoryProcessing]


class DossierProcessor(TypedDict):
    """One processor of a job, by stage.
    """
    stage: Required[str]
    processor: Required[str]
    calls: Required[int]
    errors: Required[int]
    outcome: Required[Literal["ok", "error", "partial"]]
    tokens: NotRequired[int]
    units: NotRequired[dict[str, float]]
    latency_ms: NotRequired[int]
    provider: NotRequired[str]
    model: NotRequired[str]


class DossierReads(TypedDict):
    total: Required[int]
    by: Required[list[DossierUsageGroup]]


class DossierRelation(TypedDict):
    """A related source you can read. Sources you cannot read are not listed and not counted.
    """
    rule: Required[DossierRelationRule]
    entry_id: Required[Id]
    version_id: Required[Id]
    title: Required[str]
    path: NotRequired[str]
    url: NotRequired[str]
    shared_statements: NotRequired[int]


DossierRelationRule: TypeAlias = Literal["same_bytes", "copy_of", "copied_to", "supersedes", "superseded_by", "derived_from", "attachment_of", "has_attachment", "same_session", "shared_facts"]


class DossierRetrievals(TypedDict):
    total: Required[int]
    scanned: Required[int]
    scan_capped: NotRequired[Literal[True]]
    by: Required[list[DossierUsageGroup]]


class DossierStatedDates(TypedDict):
    """Dates the text itself states: the document's own date, then full dates in its head. Never the write time. While a
    forget request is in effect, a date in a sentence it covers is not listed.
    """
    document_date: NotRequired[str]
    in_text: Required[list[str]]
    scanned_chars: Required[int]


class DossierStoredBy(TypedDict):
    versions: Required[int]
    truncated: NotRequired[Literal[True]]
    data: Required[list[DossierVersion]]


class DossierTable(TypedDict):
    sheet: NotRequired[str]
    rows: Required[int]
    columns: Required[int]
    header_detected: Required[bool]


class DossierTime(TypedDict):
    written_at: NotRequired[str]
    modified_at: NotRequired[str]
    occurred_at: NotRequired[str]
    stated: Required[DossierStatedDates | DossierWithheld]
    facts: Required[DossierFactTimes]


class DossierUsage(TypedDict):
    window_days: Required[int]
    scope: Required[Literal["all", "own"]]
    reads: Required[DossierReads]
    retrievals: Required[DossierRetrievals]
    memory_served: NotRequired[DossierMemoryServed]


class DossierUsageGroup(TypedDict):
    principal_id: NotRequired[Id]
    key_id: NotRequired[Id]
    key_name: NotRequired[str]
    client: NotRequired[str]
    client_name: NotRequired[str]
    count: Required[int]
    last_at: Required[str]


class DossierVersion(TypedDict):
    """One stored version and who stored it. Who (principal, key, client) is given for every version only to callers who
    may read the request log (`tenant_admin` with `knowledge:manage`, not narrowed); everyone else sees it on their own
    versions only.
    """
    version_id: Required[Id]
    written_at: Required[str]
    operation: Required[DossierOperation]
    session_id: NotRequired[str]
    principal_id: NotRequired[Id]
    key_id: NotRequired[Id]
    key_name: NotRequired[str]
    client: NotRequired[str]
    client_name: NotRequired[str]
    client_version: NotRequired[str]
    edit: NotRequired[VersionEdit]


class DossierWithheld(TypedDict):
    withheld: Required[Literal[True]]


class Dream(TypedDict):
    """One dream's report. A dream only reorganizes memories that already exist: it generates nothing, every action carries
    its evidence, and it can be undone.
    """
    id: Required[Id]
    space_id: Required[Id]
    scope: Required[DreamScope]
    agent_principal_id: NotRequired[Id]
    status: Required[DreamStatus]
    trigger: Required[DreamTrigger]
    started_by_principal_id: NotRequired[Id]
    created_at: Required[str]
    started_at: NotRequired[str]
    finished_at: NotRequired[str]
    undone_at: NotRequired[str]
    undone_by_principal_id: NotRequired[Id]
    undo_expires_at: NotRequired[str]
    undoable: Required[bool]
    counts: Required[DreamCounts]
    view: NotRequired[DreamView]
    d4: NotRequired[DreamD4Report]
    model_tokens: Required[int]
    error: NotRequired[JobFailure]


class DreamAction(TypedDict):
    """One change a dream made to one memory, or (`reported`) one it would make under `dormancy: "apply"`.
    """
    seq: Required[int]
    memory_id: Required[Id]
    entry_id: Required[Id]
    action: Required[DreamActionKind]
    reason: Required[DreamActionReason]
    state: Required[DreamActionState]
    proposal_id: NotRequired[Id]
    target_memory_id: NotRequired[Id]
    created_at: Required[str]


DreamActionKind: TypeAlias = Literal["dormant", "supersede", "merge"]


DreamActionReason: TypeAlias = Literal["quote_missing", "unused", "proposal"]


DreamActionState: TypeAlias = Literal["applied", "undone", "conflict_skipped", "reported"]


class DreamCounts(TypedDict):
    """What a dream did. `dormant_marked`, `dormancy_candidates`, `dormant_unused`, `superseded`, `merged`, `undone`, and
    `conflict_skipped` count only actions on memories whose source you can see. The other counts are for the whole
    scope and are absent for a member with a `read_root` in the Space.
    """
    dormant_marked: Required[int]
    dormancy_candidates: NotRequired[int]
    dormant_unused: NotRequired[int]
    superseded: NotRequired[int]
    merged: NotRequired[int]
    undone: NotRequired[int]
    conflict_skipped: NotRequired[int]
    checked: NotRequired[int]
    skipped_confirmed: NotRequired[int]
    skipped_not_ready: NotRequired[int]
    skipped_no_quote: NotRequired[int]
    stale_skipped: NotRequired[int]
    vetoed: NotRequired[int]
    already_dormant: NotRequired[int]
    groups: NotRequired[int]
    grouped_facts: NotRequired[int]
    remaining: NotRequired[int]


class DreamD4Report(TypedDict):
    """The model comparison (D4) of a dream. Counts cover the whole scope; absent for a member with a `read_root` in the Space.
    """
    status: Required[Literal["ran", "skipped"]]
    skipped: NotRequired[DreamD4SkipReason]
    nominated: Required[int]
    judged: Required[int]
    cached: Required[int]
    proposed: Required[int]
    shadow: Required[int]
    discarded: Required[int]
    stale_skipped: Required[int]
    failed: Required[int]
    remaining: Required[int]


DreamD4SkipReason: TypeAlias = Literal["unavailable", "deployment_off", "model_not_configured", "space_off", "distill_disabled", "distill_paused", "rate_limited", "token_budget", "group_limit", "too_many_open_proposals"]


class DreamJudgment(TypedDict):
    """One pair of memories a dream asked a model to compare, with the outcome. Visible only when you can see the source of
    every member; a `discarded` judgment keeps no quote and no text.
    """
    id: Required[Id]
    dream_id: Required[Id]
    outcome: Required[DreamJudgmentOutcome]
    kind: NotRequired[MemoryProposalKind]
    member_ids: Required[list[Id]]
    layer: Required[MemoryLayer]
    signals: Required[list[str]]
    discard_reason: NotRequired[DreamJudgmentDiscardReason]
    plan: NotRequired[MemoryProposalPlan]
    evidence: NotRequired[list[MemoryProposalEvidence]]
    times: NotRequired[list[MemoryProposalTime]]
    model: NotRequired[str]
    prompt_version: Required[int]
    cached: Required[bool]
    created_at: Required[str]


DreamJudgmentDiscardReason: TypeAlias = Literal["too_large", "model_output", "model_failed", "unrelated", "both_confirmed", "quote_unverified", "quote_not_in_sources", "time_unverified", "guard_number", "guard_negation", "guard_entity", "suppressed"]


DreamJudgmentOutcome: TypeAlias = Literal["open", "approved", "rejected", "stale", "withdrawn", "shadow", "discarded"]


DreamScope: TypeAlias = Literal["project", "agent"]


DreamStatus: TypeAlias = Literal["queued", "running", "succeeded", "failed"]


DreamTrigger: TypeAlias = Literal["manual", "schedule"]


class DreamView(TypedDict):
    """The active memories of the scope before and after: a dream never makes them more or longer. Absent for a member with
    a `read_root` in the Space.
    """
    live_before: Required[int]
    tokens_before: Required[int]
    live_after: NotRequired[int]
    tokens_after: NotRequired[int]


EmptyRequest: TypeAlias = dict[str, Any]


Enrichment: TypeAlias = Literal["relations", "summary", "memory"]


EnrichmentState: TypeAlias = Literal["pending", "succeeded", "failed", "parked", "skipped"]


class EnsureSpaceRequest(TypedDict):
    """Used only when the Space is created; an existing Space is returned as it is.
    """
    name: NotRequired[str]
    description: NotRequired[str]


class Entry(TypedDict):
    """The source record behind a file, a URL, or a conversation, with a chain of immutable versions. `file` and `memory`
    appear when they apply; `knowledge` is its processing state. Facts distilled from an Entry are not Entries: they
    live in memory and point back here.
    """
    id: Required[Id]
    space_id: Required[Id]
    title: Required[str]
    latest_version_id: Required[Id]
    current_version_id: NotRequired[Id]
    metadata: Required[Metadata]
    occurred_at: NotRequired[str]
    source_type: NotRequired[SourceType]
    url: NotRequired[str]
    created_at: Required[str]
    updated_at: Required[str]
    summary: NotRequired[str]
    file: Required[EntryFile | None]
    knowledge: Required[EntryKnowledge]
    memory: Required[EntryMemory | None]
    memory_exclude: Required[bool]
    access: Required[EntryAccess]
    trash: NotRequired[EntryTrash]


class EntryAccess(TypedDict):
    role: Required[SpaceRole]
    capabilities: Required[list[Capability]]


class EntryContent(TypedDict):
    entry_id: Required[Id]
    version_id: Required[Id]
    view: Required[ContentView]
    text: NotRequired[str]
    content_window: NotRequired[ContentWindow]
    table: NotRequired[TableContent]


class EntryCopy(TypedDict):
    """A file copied from this Entry with `tree/operations` `copy`.
    """
    entry_id: Required[Id]
    source_version_id: Required[Id]
    space_id: Required[Id]
    created_at: Required[str]


class EntryFile(TypedDict):
    path: Required[Path]
    size: Required[int]
    media_type: Required[str]
    etag: Required[str]
    modified_at: NotRequired[str]


class EntryKnowledge(TypedDict):
    state: Required[KnowledgeState]
    indexed_version_id: NotRequired[Id]
    parsed: NotRequired[ParsedSummary]
    error: NotRequired[ProcessingFailure]


class EntryMemory(TypedDict):
    scope: Required[MemoryScope]
    kind: Required[str]
    pinned: Required[bool]
    exclude: Required[bool]


class EntryProcessing(TypedDict):
    """Processing of an Entry's latest version: the one place that says whether a write is searchable yet.
    """
    entry_id: Required[Id]
    version_id: Required[Id]
    status: Required[VersionStatus]
    knowledge_state: Required[KnowledgeState]
    error: NotRequired[ProcessingFailure]
    stage: Required[ProcessingStage]
    progress: Required[ProcessingProgress]
    queue: NotRequired[ProcessingQueue]
    enrichments: NotRequired[list[Enrichment]]
    memory: NotRequired[MemoryProcessing]
    memory_changes: NotRequired[list[MemoryChange]]
    write_status: NotRequired[WriteStatus]
    distill_coverage: NotRequired[DistillCoverage]


class EntryTrash(TypedDict):
    """Where a trashed Entry was. Its path is free again while it is in the trash, so `file` is null.
    """
    deleted_at: Required[str]
    path: NotRequired[Path]
    delete_batch_id: NotRequired[Id]
    deleted_by: NotRequired[Id]
    size: NotRequired[int]


class ErrorBody(TypedDict):
    """What a failed request returns under `error`: a stable `code` to branch on, the HTTP `status`, a `message` for
    people, the `request_id`, whether a retry can help, and, for a code with a fixed next step, a `remediation`.
    """
    code: Required[str]
    type: NotRequired[ErrorType]
    status: Required[int]
    message: Required[str]
    request_id: Required[str]
    retryable: Required[bool]
    field: NotRequired[str]
    required_capability: NotRequired[str]
    errors: NotRequired[list[FieldError]]
    limit: NotRequired[Literal["request_rate", "concurrency", "task_records"]]
    quota: NotRequired[Literal["writes", "storage_bytes", "model_tokens", "model_spend_micro_usd"]]
    queue: NotRequired[Backlog]
    current_version_id: NotRequired[Id]
    job_id: NotRequired[Id]
    conflicts: NotRequired[list[MergeConflict]]
    candidates: NotRequired[list[SpaceCandidate]]
    remediation: NotRequired[Remediation]


class ErrorResponse(TypedDict):
    error: Required[ErrorBody]


ErrorType: TypeAlias = Literal["invalid_request", "authentication", "permission", "not_found", "conflict", "rate_limit", "server"] | str


ExplainAdmission: TypeAlias = Literal["score", "lexical_match", "title_named", "pinned", "same_entry", "low_confidence_fallback"]


ExplainBoost: TypeAlias = Literal["time_window", "newest_on_topic", "newest_first"]


ExplainBranch: TypeAlias = Literal["lexical", "dense", "dense_document", "memory", "relation", "window_lexical", "window_dense", "recent", "fresh_buffer", "named_file", "recent_change", "skill", "agent_profile"]


class ExplainBranchRank(TypedDict):
    branch: Required[ExplainBranch]
    rank: Required[int]


class ExplainCandidateCount(TypedDict):
    branch: Required[ExplainBranch]
    count: Required[int]


class ExplainOrigin(TypedDict):
    """Where a context item came from.
    """
    chunk_ids: Required[list[str]]
    text_offset: NotRequired[ExplainTextOffset]


class ExplainPlan(TypedDict):
    """Before retrieving, the service asks a fast model which pieces of information the task needs, including ones it
    does not name, and from which sources. The model sees only the task, never your content. When it does not answer
    in time or answers badly, the service routes by its fixed rules, and `route.rules_fired` says why with
    `planner:fallback:<reason>`.
    """
    status: Required[Literal["planned", "cached", "fallback", "skipped"]]
    reason: NotRequired[str]
    latency_ms: Required[int]
    task_kind: NotRequired[TaskKind]
    needs: NotRequired[list[ExplainPlanNeed]]
    time_window: NotRequired[bool]
    aggregate: NotRequired[bool]
    current: NotRequired[bool]
    named_files: NotRequired[int]
    coverage: NotRequired[ExplainPlanCoverage]


class ExplainPlanCoverage(TypedDict):
    gaps: Required[int]
    filled: Required[int]
    skipped: NotRequired[str]


class ExplainPlanNeed(TypedDict):
    query: Required[str]
    sources: Required[list[ContextSource]]
    implicit: Required[bool]


class ExplainRank(TypedDict):
    rank: Required[int]
    score: Required[float]


ExplainRerank = TypedDict("ExplainRerank", {
    "rank": "Required[int]",
    "score": "Required[float]",
    "pass": "NotRequired[str]",
})


class ExplainRerankSummary(TypedDict):
    applied: Required[bool]
    pool: Required[int]
    below_floor: Required[int]


class ExplainSummary(TypedDict):
    """How the retrieval ran, when the request set `explain`.
    """
    terms: Required[list[str]]
    candidates: Required[list[ExplainCandidateCount]]
    fused_count: Required[int]
    rerank: Required[ExplainRerankSummary]
    clauses: NotRequired[list[str]]
    plan: NotRequired[ExplainPlan]


class ExplainTextOffset(TypedDict):
    start: Required[int]
    end: Required[int]


class ExtractionAttribute(TypedDict):
    """One attribute of a fact type. A value is stored only when it has the declared type (and, with `enum`, is one of the
    listed values); anything else the model returns is dropped.
    """
    name: Required[str]
    type: Required[ExtractionAttributeType]
    description: NotRequired[str]
    enum: NotRequired[list[str]]
    required: NotRequired[bool]


ExtractionAttributeType: TypeAlias = Literal["string", "number", "integer", "boolean", "date"]


class ExtractionSettings(TypedDict):
    """What a Space tells memory extraction, for everything written to it by anyone. Nothing is set by default, and a
    Space without settings is extracted exactly as before. The types are memory types: entities in the knowledge layer
    are not classified by them.
    
    The settings apply to content extracted after they are set: an Entry already extracted keeps its memories until it
    is extracted again (a new version, `POST /v2/entries/{entry_id}/reprocess`). They guide which facts are extracted;
    they cannot change the output format or drop the rule that every memory is supported by a quote from its source.
    """
    instructions: NotRequired[str]
    types: NotRequired[list[ExtractionType]]


class ExtractionSettingsUpdate(TypedDict):
    """`extraction` in `PATCH /v2/spaces/{space_id}`. A key left out keeps what is stored; `null` clears that part.
    `types` replaces the whole list.
    """
    instructions: NotRequired[str | None]
    types: NotRequired[list[ExtractionType] | None]


class ExtractionType(TypedDict):
    """A fact type a Space defines. A memory extracted in the Space that fits the type carries its name in `custom_type`
    and the values of its attributes in `attributes`. A memory that fits no type is kept without one.
    """
    name: Required[str]
    description: Required[str]
    attributes: NotRequired[list[ExtractionAttribute]]


class FieldError(TypedDict):
    """One problem in a request body.
    """
    field: NotRequired[str]
    code: Required[str]
    message: Required[str]


class FileAttributes(TypedDict):
    """What a file write can record on the file's Entry along with the bytes. Each field is optional and only the ones you
    send change: replacing a file keeps the metadata, time, and switch it already has. They apply even when the bytes
    are unchanged and no version is created. On a branch only `occurred_at` is taken: it stays with the file on the
    branch (a write without it keeps the time the file already has there, a move or copy carries it) and lands on the
    Entry when the branch is merged; `metadata` and `memory_exclude` on a branch return 422, set them after the merge.
    On a write that becomes a proposal, setting any of them returns 422, because the Entry belongs to the file's owner.
    """
    occurred_at: NotRequired[str]
    metadata: NotRequired[Metadata]
    memory_exclude: NotRequired[bool]


class FileBatchDelete(TypedDict):
    op: Required[Literal["delete"]]
    path: Required[Path]
    if_match: NotRequired[str]


FileBatchItem: TypeAlias = "FileBatchPut | FileBatchDelete"


class FileBatchPut(TypedDict):
    op: Required[Literal["put"]]
    path: Required[Path]
    content: Required[str]
    media_type: NotRequired[str]
    if_match: NotRequired[str]
    if_none_match: NotRequired[Literal["*"]]
    occurred_at: NotRequired[str]
    metadata: NotRequired[Metadata]
    memory_exclude: NotRequired[bool]


class FileBatchRequest(TypedDict):
    """At most 50 items and 1 MiB in total. Each item commits in its own transaction, in order. One
    failing does not stop the rest: the response is 200 and each result has its own `status`. With
    `Idempotency-Key`, sending the request again finishes it: committed items replay, the rest run.
    An item whose Entry was purged since replays as 410 `gone` with `path` set to `/`: the write
    happened, and its receipt was erased with the Entry. Match results to items by position.
    """
    items: Required[list[FileBatchItem]]
    session_id: NotRequired[str]


class FileBatchResponse(TypedDict):
    data: Required[list[FileBatchResult]]
    queue: NotRequired[QueueEstimate]


class FileBatchResult(TypedDict):
    path: Required[Path]
    status: Required[int]
    write: NotRequired[FileWrite]
    proposal: NotRequired[ProposalReceipt]
    deletion: NotRequired[FileDeletion]
    branch_write: NotRequired[BranchFileWrite]
    branch_deletion: NotRequired[BranchFileDeletion]
    error: NotRequired[ErrorBody]


class FileCard(TypedDict):
    """What an Entry holds, without reading it: the summary, outline, memories distilled from it, the shape of a table,
    and lineage to other Entries. Read-only and derived from what processing stored; every part is read under the same
    visibility as the Entry, and a related Entry the caller cannot read is left out. It describes the version search
    serves (`current_version_id`), or the latest while the first version is processing.
    """
    entry_id: Required[Id]
    version_id: Required[Id]
    space_id: Required[Id]
    title: Required[str]
    path: NotRequired[Path]
    url: NotRequired[str]
    media_type: Required[str]
    summary: Required[str | None]
    outline: Required[list[FileCardHeading] | None]
    key_facts: Required[list[FileCardFact]]
    key_facts_truncated: NotRequired[Literal[True]]
    table: Required[FileCardTable | None]
    related: Required[list[FileCardRelated]]
    state: Required[FileCardState]


FileCardColumnType: TypeAlias = Literal["text", "number", "date", "boolean", "mixed", "empty"]


class FileCardFact(TypedDict):
    """A memory distilled from this Entry, as `GET /v2/memories?entry_id=` lists it to the caller.
    """
    memory_id: Required[str]
    text: Required[str]
    kind: Required[str]
    status: Required[Literal["candidate", "confirmed"]]
    valid_from: NotRequired[str]
    valid_to: NotRequired[str]


class FileCardHeading(TypedDict):
    """Where an Entry came from, and one page of its versions, newest first. Who copied it is not listed.One heading of a document's outline.
    """
    level: Required[int]
    title: Required[str]
    anchor: Required[dict[str, Any]]


class FileCardRelated(TypedDict):
    entry_id: Required[Id]
    version_id: Required[Id]
    path: NotRequired[Path]
    url: NotRequired[str]
    title: Required[str]
    why: Required[FileCardRelation]


FileCardRelation: TypeAlias = Literal["copied_from", "superseded_by", "supersedes", "derived_from"]


class FileCardState(TypedDict):
    """How complete the card is. `summary`: `pending` while summarizing is scheduled, `absent` when there is none (text
    too short, or the deployment does not summarize), `withheld` for a conversation with forget requests in effect.
    `outline`: `not_parsed` before the version is parsed or when parsing failed, `not_recorded` for documents parsed
    before outlines were recorded (reprocess the Entry to record one). `memory` is `none` for Entries that are not
    distilled. `card_complete` is true when no part is still being produced.
    """
    knowledge: Required[KnowledgeState]
    memory: Required[Literal["pending", "ready", "skipped", "failed", "none"]]
    summary: Required[Literal["ready", "pending", "absent", "withheld"]]
    outline: Required[Literal["recorded", "not_recorded", "not_parsed", "withheld"]]
    card_complete: Required[bool]


class FileCardTable(TypedDict):
    """The first sheet of a table.
    """
    sheet: Required[str | None]
    sheets: Required[int]
    rows: Required[int]
    columns: Required[list[dict[str, Any]]]
    truncated: Required[bool]


FileDeleteHeaders: TypeAlias = dict[str, Any]


class FileDeletion(TypedDict):
    entry_id: Required[Id]
    deleted: Required[Literal[True]]


class FileEdit(TypedDict):
    old_text: Required[str]
    new_text: Required[str]
    replace_all: NotRequired[bool]


FilePatchHeaders: TypeAlias = dict[str, Any]


class FilePatchRequest(TypedDict):
    """UTF-8 text files only: anything else returns 415 `unsupported_media_type`. A file over 1 MiB returns 413
    `patch_base_too_large`, so replace it with `PUT`. Edits apply in order, each to the result of the one before. A
    baseline that moves during the request retries once, then returns 412 `precondition_failed`. With `If-Match` it
    does not retry.
    """
    edits: Required[list[FileEdit]]


FileReadHeaders: TypeAlias = dict[str, Any]


FileView: TypeAlias = Literal["raw", "meta", "text", "table", "recognized"]


class FileWrite(TypedDict):
    """A committed, readable write. `knowledge.state` reports indexing progress: text up to 64 KiB is
    `searchable` at once, everything else is `readable` until it is `indexed`. The path keeps the new
    bytes whatever becomes of their processing. If it fails, `knowledge.state` is `failed` and search
    returns neither the replaced text nor, except for its words in a small text file, the new one until
    the version is processed: by an automatic retry when the service was the cause, or by
    `POST /v2/entries/{entry_id}/reprocess`.
    """
    entry: Required[Entry]
    version_id: Required[Id]
    previous_version_id: NotRequired[Id]
    version_created: Required[bool]
    edit: NotRequired[VersionEdit]
    written_by: NotRequired[VersionWrittenBy | None]
    base_version_id: NotRequired[Id]
    stale_base: NotRequired[Literal[True]]
    replaced: NotRequired[ReplacedVersion]
    status: NotRequired[WriteStatus]


FilterCondition = TypedDict("FilterCondition", {
    "and": "NotRequired[list[FilterCondition]]",
    "or": "NotRequired[list[FilterCondition]]",
    "not": "NotRequired[FilterCondition]",
    "key": "NotRequired[str]",
    "eq": "NotRequired[MetadataValue]",
    "in": "NotRequired[list[MetadataValue]]",
    "exists": "NotRequired[bool]",
    "gt": "NotRequired[FilterRangeBound]",
    "gte": "NotRequired[FilterRangeBound]",
    "lt": "NotRequired[FilterRangeBound]",
    "lte": "NotRequired[FilterRangeBound]",
})


FilterRangeBound: TypeAlias = float | str


class ForgetRequest(TypedDict):
    """A request to forget, said in an ingested conversation ("forget what I told you about my salary", "don't bring up
    X again"). While it is in effect, the sentences it covers that were written before it are masked in search results,
    context packs, answers and the text of the conversations they were said in, and the memories it covers are retired:
    they leave `GET /v2/memories`, retrieval and `MEMORY.md`, but nothing is erased. A file you wrote is returned as
    stored when you read it; only its passages in retrieval are masked. Requests are recognized only in conversations
    ingested with `kind: "conversation"`.
    """
    id: Required[Id]
    space_id: Required[Id]
    entry_id: Required[Id]
    text: Required[str]
    keywords: Required[list[str]]
    requested_at: Required[str]
    memories: Required[list[ForgottenMemory]]


class ForgetRequestUndoReceipt(TypedDict):
    """What `undo` brought back.
    """
    id: Required[Id]
    status: Required[Literal["undone"]]
    restored: Required[list[Memory]]


class ForgottenBy(TypedDict):
    """Who forgot a memory.
    """
    principal_id: Required[Id]
    key_id: NotRequired[Id]


class ForgottenMemory(TypedDict):
    """A memory retired because the user asked, in a conversation, to forget it.
    """
    id: Required[Id]
    entry_id: Required[Id]
    kind: Required[str]
    text: Required[str]
    forgotten_at: Required[str]


class ForgottenSource(TypedDict):
    """An Entry version a forgotten fact was distilled from.
    """
    entry_id: Required[Id]
    version_id: Required[Id]


class HitExplain(TypedDict):
    """Why this hit came back. Only when the request set `explain`.
    """
    found_by: Required[list[ExplainBranchRank]]
    fused: NotRequired[ExplainRank]
    rerank: NotRequired[ExplainRerank]
    matched_terms: NotRequired[list[str]]
    lexical: NotRequired[Literal["strong", "covered", "partial"]]
    admitted_by: NotRequired[ExplainAdmission]
    boosts: NotRequired[list[ExplainBoost]]
    reordered_by_date: NotRequired[str]
    computed_table: NotRequired[Literal[True]]
    origin: NotRequired[ExplainOrigin]


Id: TypeAlias = str


IdempotencyKey: TypeAlias = str


IfMatchRequestHeaders: TypeAlias = dict[str, Any]


ImportConflict: TypeAlias = Literal["skip", "overwrite"]


class ImportFailure(TypedDict):
    """One archive member an import could not write.
    """
    index: Required[int]
    code: Required[str]


class IngestAttachment(TypedDict):
    """A file Entry created from an image or file segment of a conversation.
    """
    entry_id: Required[Id]
    version_id: Required[Id]
    job_id: Required[Id]
    kind: Required[Literal["image", "file"]]
    message_index: Required[int]
    part_index: Required[int]
    filename: Required[str]
    media_type: Required[str]
    size_bytes: Required[int]


class IngestConversation(TypedDict):
    """One batch, one Entry, however many turns it has. Facts distilled from it are `confirmed` if you hold
    `memory:confirm` when you send it, otherwise `candidate` until someone reviews them. The rendered
    conversation is at most 2,000,000 characters.
    
    Images and files inside messages are stored as attachments: each is its own file Entry without a path, created
    together with the conversation (all or nothing), parsed and indexed like any file, counted as one write plus its
    bytes, and read, listed and deleted through `/v2/entries`. An attachment carries the batch's metadata and
    `attachment_of` (the conversation's Entry id), so `GET /v2/entries?metadata={"attachment_of":"…"}` lists a
    conversation's attachments; deleting the conversation leaves them. A batch carries at most 16 attachments and
    20 MiB of them in total. A larger attachment returns 413 `payload_too_large`; an unsupported type, bytes that are
    not the declared type, or data that is not a base64 `data:` URL returns 422, and nothing is stored.
    `redact_secrets` covers the message text, not the bytes of attachments.
    
    A batch identical to one already stored in the Space is not stored again: the response is that batch's receipt
    (its Entry, current version, job and attachments) with `deduplicated: true`, and nothing is written or charged.
    Identical means sent by the same caller (the same key, over the same REST or MCP path, with the same review of
    its memories) with the same `session_id`, messages and message times, `title`, `metadata`, `memory_exclude`,
    `memory_instructions`, `memory_output_language` and attachment bytes; and the stored Entry still has that title,
    metadata and `memory_exclude`, and is one you can read now, not in the trash and not superseded. Anything else is
    a new Entry. `Idempotency-Key` is still checked first.
    """
    kind: Required[Literal["conversation"]]
    session_id: Required[str]
    messages: Required[list[ConversationMessage]]
    title: NotRequired[str]
    metadata: NotRequired[Metadata]
    memory_exclude: NotRequired[bool]
    redact_secrets: NotRequired[bool]
    memory_instructions: NotRequired[str]
    memory_output_language: NotRequired[str]


class IngestReceipt(TypedDict):
    """What `ingest` answers with: the Entry and version it created, the job that processes them, and how far the Entry
    is searchable already. For a conversation batch identical to one already stored, the stored batch's Entry,
    version, job and attachments, with `deduplicated: true`.
    """
    entry_id: Required[Id]
    version_id: Required[Id]
    job_id: Required[Id]
    knowledge: Required[EntryKnowledge]
    memory_status: NotRequired[Literal["candidate", "confirmed"]]
    memory: NotRequired[MemoryProcessing]
    memory_changes: NotRequired[list[MemoryChange]]
    secrets_redacted: NotRequired[int]
    attachments: NotRequired[list[IngestAttachment]]
    attachments_skipped: NotRequired[list[IngestSkippedAttachment]]
    deduplicated: NotRequired[Literal[True]]
    status: NotRequired[WriteStatus]


IngestRequest: TypeAlias = "IngestUrl | IngestText | IngestConversation"


class IngestSkippedAttachment(TypedDict):
    """An image or file segment that was not stored.
    """
    message_index: Required[int]
    part_index: Required[int]
    reason: Required[Literal["remote_url", "file_id"]]


class IngestText(TypedDict):
    kind: Required[Literal["text"]]
    text: Required[str]
    title: NotRequired[str]
    occurred_at: NotRequired[str]
    metadata: NotRequired[Metadata]
    memory_exclude: NotRequired[bool]
    redact_secrets: NotRequired[bool]


class IngestUrl(TypedDict):
    """The page is fetched and parsed after the response, so a bad URL shows up as a failed job: `url_fetch_failed`
    when the page could not be fetched, `url_no_readable_content` when it has no article text.
    """
    kind: Required[Literal["url"]]
    url: Required[str]
    title: NotRequired[str]
    occurred_at: NotRequired[str]
    metadata: NotRequired[Metadata]
    memory_exclude: NotRequired[bool]


class IssuedApiKey(TypedDict):
    """Returned on creation and rotation. The service stores a hash of `token` and, where keys can be shown again, a copy
    encrypted with a key of the deployment.
    """
    id: Required[Id]
    principal_id: Required[Id]
    name: Required[str]
    prefix: Required[str]
    capabilities: Required[list[Capability]]
    allowed_space_ids: NotRequired[list[Id]]
    metadata_scope: NotRequired[MetadataScope]
    expires_at: NotRequired[str]
    revoked_at: NotRequired[str]
    last_used_at: NotRequired[str]
    created_by: Required[Id]
    issued_by_key_id: NotRequired[Id]
    created_at: Required[str]
    token_limit: NotRequired[KeyTokenLimit]
    token_usage: NotRequired[KeyTokenUsage]
    revealable: NotRequired[bool]
    reveal_unavailable: NotRequired[Literal["managed", "not_live", "not_configured", "opted_out", "not_sealed", "seal_key_retired"]]
    token: NotRequired[str]


class IssuedManagementKey(TypedDict):
    """Returned on creation.
    """
    id: Required[Id]
    name: Required[str]
    prefix: Required[str]
    agent_use: Required[bool]
    expires_at: NotRequired[str]
    revoked_at: NotRequired[str]
    last_used_at: NotRequired[str]
    created_by: Required[Id]
    created_at: Required[str]
    issued_keys: Required[int]
    token: NotRequired[str]


class Job(TypedDict):
    """Work that outlives the request. Three kinds share this shape.
    
    A processing job comes from `ingest` and `reprocess`. It follows the whole chain of its version (`parse`, `index`,
    `publish`): `stage` is where the chain is now, and `status` is `succeeded` only once the version is indexed,
    `failed` when processing gives up. `purge` is a job of its own with `stage` `purge`.
    
    A tree job (ids starting `tjb_`) comes from `Prefer: respond-async`, exports, and imports. Its `stage` is
    `tree.move`, `tree.delete`, `tree.restore`, `tree.copy`, `branch.merge`, `space.export`, or `space.import`; its
    `status` is never `cancelled`. Only whoever started it and the Space owner can read it. Finished tree jobs are kept
    for 7 days.
    
    A dream (ids starting `drm_`, only with memory dreaming enabled) has `stage` `memory.dream`.
    
    Poll every second or two; a job has no long poll.
    """
    id: Required[Id]
    kind: Required[JobKind]
    status: Required[JobStatus]
    stage: Required[str]
    entry_id: NotRequired[Id]
    version_id: NotRequired[Id]
    error: NotRequired[JobFailure]
    memory: NotRequired[MemoryProcessing]
    space_id: NotRequired[Id]
    progress: NotRequired[JobProgress]
    result: NotRequired[TreeJobResult]
    queue: NotRequired[QueueEstimate]
    created_at: Required[str]
    updated_at: Required[str]


JobAcceptedHeaders: TypeAlias = dict[str, Any]


class JobFailure(TypedDict):
    """For a processing job, `code` and `message` are the same as on `GET /v2/entries/{id}/processing`.
    """
    code: Required[str]
    message: Required[str]
    field: NotRequired[str]


JobKind: TypeAlias = Literal["processing", "tree", "dream"]


JobLocationHeader: TypeAlias = dict[str, Any]


class JobProgress(TypedDict):
    """How far a tree job got. `done` counts nodes, merge paths, exported files, or archive members handled so far.
    """
    done: Required[int]
    total: NotRequired[int]


class JobReceipt(TypedDict):
    job_id: Required[Id]
    version_id: NotRequired[Id]
    status: NotRequired[WriteStatus]


JobStatus: TypeAlias = Literal["queued", "running", "succeeded", "failed", "cancelled"]


class KeyTokenControl(TypedDict):
    id: Required[Id]
    token_limit: NotRequired[KeyTokenLimit]
    token_usage: Required[KeyTokenUsage]


class KeyTokenLimit(TypedDict):
    """A key's token limit.
    """
    tokens: Required[int]
    period: Required[Literal["monthly", "total"]]


class KeyTokenUsage(TypedDict):
    month_tokens: Required[int]
    total_tokens: Required[int]


class KnowledgeAggregateConditionDate(TypedDict):
    column: Required[str]
    year: NotRequired[int]
    month: NotRequired[int]
    day: NotRequired[int]


class KnowledgeAggregateConditionFilter(TypedDict):
    column: Required[str]
    equals: Required[list[str]]


class KnowledgeAggregateConditions(TypedDict):
    """The conditions applied, with columns by header name.
    """
    filter: Required[list[KnowledgeAggregateConditionFilter]]
    date: NotRequired[KnowledgeAggregateConditionDate]


class KnowledgeAggregateDate(TypedDict):
    """Keep the rows whose date in `column` falls in that year, month or day.
    """
    column: Required[str]
    year: NotRequired[int]
    month: NotRequired[int]
    day: NotRequired[int]


class KnowledgeAggregateFilter(TypedDict):
    """Keep the rows whose cell in `column` equals one of `equals` (case and width folded).
    """
    column: Required[str]
    equals: Required[list[str]]


class KnowledgeAggregateGroup(TypedDict):
    label: Required[str]
    value: Required[str]
    rows: Required[int]


class KnowledgeAggregateRequest(TypedDict):
    """A column is named by its header (case and width folded) or by its letter.
    """
    version_id: NotRequired[Id]
    sheet: NotRequired[str | int]
    op: Required[Literal["sum", "count", "average", "max", "min"]]
    column: NotRequired[str]
    filter: NotRequired[list[KnowledgeAggregateFilter]]
    date: NotRequired[KnowledgeAggregateDate]
    group_by: NotRequired[str]


class KnowledgeAggregateResult(TypedDict):
    """The result, computed over every data row with exact decimal arithmetic. No model is called.
    """
    computed: Required[Literal[True]]
    op: Required[Literal["sum", "count", "average", "max", "min"]]
    column: NotRequired[str]
    group_by: NotRequired[str]
    value: NotRequired[str]
    exact: NotRequired[bool]
    total: NotRequired[str]
    count: NotRequired[int]
    rows: NotRequired[list[int]]
    groups: NotRequired[list[KnowledgeAggregateGroup]]
    groups_total: NotRequired[int]
    unit: NotRequired[str]
    currency: NotRequired[str]
    rows_matched: Required[int]
    rows_total: Required[int]
    rows_skipped_empty: NotRequired[int]
    duplicate_rows: NotRequired[int]
    summary_rows_excluded: NotRequired[list[int]]
    conditions: Required[KnowledgeAggregateConditions]
    entry_id: Required[Id]
    version_id: Required[Id]
    sheet: NotRequired[str]
    sheet_index: Required[int]


class KnowledgeAttention(TypedDict):
    """A document that needs attention.
    """
    id: Required[str]
    type: Required[Literal["attention"]]
    kind: Required[KnowledgeAttentionKind]
    entry_id: Required[Id]
    path: NotRequired[str]
    related: NotRequired[list[KnowledgeRelatedSource]]
    extraction: NotRequired[Literal["pending", "failed", "skipped"]]
    links: Required[KnowledgeAttentionLinks]


class KnowledgeAttentionCounts(TypedDict):
    failed: Required[int]
    duplicate_groups: Required[int]
    superseded: Required[int]
    not_extracted: Required[int]


class KnowledgeAttentionDetail(TypedDict):
    """An attention item by id.
    """
    id: Required[str]
    type: Required[Literal["attention"]]
    kind: Required[KnowledgeAttentionKind]
    entry_id: Required[Id]
    path: NotRequired[str]
    related: NotRequired[list[KnowledgeRelatedSource]]
    extraction: NotRequired[Literal["pending", "failed", "skipped"]]
    links: Required[KnowledgeAttentionLinks]
    truncated: Required[bool]
    tokens: Required[int]


KnowledgeAttentionKind: TypeAlias = Literal["failed", "duplicate", "superseded", "not_extracted"]


class KnowledgeAttentionLinks(TypedDict):
    entry: Required[str]
    processing: Required[str]


class KnowledgeColumnType(TypedDict):
    """The type of a column as the aggregate reads it.
    """
    name: Required[str]
    letter: Required[str]
    type: Required[str]
    unit: NotRequired[str]
    currency: NotRequired[str]


class KnowledgeCoverage(TypedDict):
    """How far fact extraction has got over the documents of the Space you can read.
    """
    extraction: Required[Literal["on", "off", "unavailable"]]
    sources: Required[int]
    extracted: Required[int]
    pending: Required[int]
    failed: Required[int]
    skipped: Required[int]
    oldest_pending_at: NotRequired[str]
    paused_until: NotRequired[str]


class KnowledgeDates(TypedDict):
    """The dates of a fact. `stated_date` is given only when the quote itself names that day.
    """
    stated_date: NotRequired[str]
    occurred_at: NotRequired[str]
    written_at: NotRequired[str]


class KnowledgeEntity(TypedDict):
    """A page of knowledge items. A literal list (without `query`) pages with `next_cursor`. A search by meaning (with
    `query`) is not paged and carries `trace_id`.Something the facts of a Space name: the subject or the object of a fact, such as a person, a place or a product.
    Every value is computed from the facts you can read: an entity none of whose facts you can read is never listed.
    """
    id: Required[Id]
    name: Required[str]
    kind: NotRequired[str]
    fact_count: Required[int]
    first_seen_at: NotRequired[str]
    last_seen_at: NotRequired[str]


class KnowledgeEntityDetail(TypedDict):
    id: Required[Id]
    name: Required[str]
    kind: NotRequired[str]
    fact_count: Required[int]
    first_seen_at: NotRequired[str]
    last_seen_at: NotRequired[str]
    facts: Required[list[KnowledgeEntityFact]]
    next_cursor: NotRequired[Cursor]


class KnowledgeEntityFact(TypedDict):
    """A fact that names the entity, with its quote and source.
    """
    memory_id: Required[Id]
    space_id: Required[Id]
    text: Required[str]
    kind: Required[str]
    status: Required[Literal["confirmed", "candidate"]]
    quote: NotRequired[str]
    source: Required[KnowledgeEntitySource]
    first_seen_at: NotRequired[str]
    last_seen_at: NotRequired[str]


class KnowledgeEntityPage(TypedDict):
    space_id: Required[Id]
    data: Required[list[KnowledgeEntity]]
    next_cursor: NotRequired[Cursor]
    capped: NotRequired[Literal[True]]


class KnowledgeEntitySource(TypedDict):
    entry_id: Required[Id]
    path: NotRequired[str]


class KnowledgeEvidence(TypedDict):
    """One quote behind a fact, located in the version it cites.
    """
    evidence_id: Required[str]
    entry_id: Required[Id]
    version_id: Required[Id]
    path: NotRequired[str]
    quote: NotRequired[str]
    char_start: NotRequired[int]
    char_end: NotRequired[int]
    window_before: NotRequired[str]
    window_after: NotRequired[str]
    stale: Required[bool]


class KnowledgeFact(TypedDict):
    """One statement your documents make, merged across the files that state it. A document fact is a memory distilled
    from a file, a text or a web page, in the project cell.
    """
    id: Required[str]
    type: Required[Literal["fact"]]
    memory_id: Required[Id]
    text: Required[str]
    kind: Required[str]
    status: Required[Literal["confirmed", "candidate"]]
    sources: Required[KnowledgeFactSources]
    quote: NotRequired[str]
    dates: Required[KnowledgeDates]
    evidence_ref: NotRequired[str]
    files: NotRequired[list[KnowledgeRelatedSource]]


class KnowledgeFactCount(TypedDict):
    count: Required[int]


class KnowledgeFactDetail(TypedDict):
    """A fact item by id; with `view=evidence` every quote behind it.
    """
    id: Required[str]
    type: Required[Literal["fact"]]
    memory_id: Required[Id]
    text: Required[str]
    kind: Required[str]
    status: Required[Literal["confirmed", "candidate"]]
    sources: Required[KnowledgeFactSources]
    quote: NotRequired[str]
    dates: Required[KnowledgeDates]
    evidence_ref: NotRequired[str]
    files: NotRequired[list[KnowledgeRelatedSource]]
    evidence: NotRequired[list[KnowledgeEvidence]]
    truncated: Required[bool]
    tokens: Required[int]


class KnowledgeFactSources(TypedDict):
    files: Required[int]
    independent: Required[int]


class KnowledgeFolder(TypedDict):
    path: Required[str]
    count: Required[int]


KnowledgeItem: TypeAlias = "KnowledgeFact | KnowledgeTable | KnowledgeAttention | KnowledgePassage"


KnowledgeItemDetail: TypeAlias = "KnowledgeFactDetail | KnowledgeTableDetail | KnowledgeAttentionDetail"


class KnowledgeItemPage(TypedDict):
    data: Required[list[KnowledgeItem]]
    next_cursor: NotRequired[Cursor]
    truncated: Required[bool]
    tokens: Required[int]
    capped: NotRequired[Literal[True]]
    trace_id: NotRequired[Id]
    partial: NotRequired[Literal[True]]
    usage: NotRequired[RequestUsage]


class KnowledgeMap(TypedDict):
    """What a Space holds, as counts over what you can read. Nothing is generated: every count is read when you ask.
    """
    space_id: Required[Id]
    map_id: Required[str]
    as_of: NotRequired[str]
    coverage: Required[KnowledgeCoverage]
    sources: Required[KnowledgeSources]
    facts: Required[KnowledgeFactCount]
    tables: Required[KnowledgeTables]
    attention: Required[KnowledgeAttentionCounts]
    topics: NotRequired[KnowledgeTopics]
    capped: NotRequired[list[str]]
    truncated: Required[bool]
    tokens: Required[int]
    next: NotRequired[str]


class KnowledgePassage(TypedDict):
    """A passage a search by meaning found that carries no fact or table: only with `query`.
    """
    id: Required[str]
    type: Required[Literal["passage"]]
    entry_id: Required[Id]
    version_id: Required[Id]
    path: NotRequired[str]
    url: NotRequired[str]
    text: Required[str]
    citation_id: Required[str]


class KnowledgeRelatedSource(TypedDict):
    entry_id: Required[Id]
    path: NotRequired[str]


KnowledgeSourceKind: TypeAlias = Literal["document", "table", "web_page", "pdf", "slides", "image", "audio", "video", "text"]


class KnowledgeSources(TypedDict):
    files: Required[int]
    independent: Required[int]
    last_written_at: NotRequired[str]
    kinds: Required[dict[str, int]]
    folders: Required[list[KnowledgeFolder]]


KnowledgeState: TypeAlias = Literal["readable", "searchable", "indexed", "failed"]


class KnowledgeTable(TypedDict):
    """One sheet of a table in the current version of a document.
    """
    id: Required[str]
    type: Required[Literal["table"]]
    entry_id: Required[Id]
    version_id: Required[Id]
    path: NotRequired[str]
    sheet: NotRequired[str]
    rows: Required[int]
    columns: Required[int]
    column_names: Required[list[str]]
    header_detected: Required[bool]
    written_at: NotRequired[str]


class KnowledgeTableDetail(TypedDict):
    """A table item by id.
    """
    id: Required[str]
    type: Required[Literal["table"]]
    entry_id: Required[Id]
    version_id: Required[Id]
    path: NotRequired[str]
    sheet: NotRequired[str]
    rows: Required[int]
    columns: Required[int]
    column_names: Required[list[str]]
    header_detected: Required[bool]
    written_at: NotRequired[str]
    column_types: NotRequired[list[KnowledgeColumnType]]
    truncated: Required[bool]
    tokens: Required[int]


class KnowledgeTables(TypedDict):
    count: Required[int]
    items: Required[list[KnowledgeTable]]


class KnowledgeTopic(TypedDict):
    """A topic: a grouping of document facts the service computed in the background (one file's facts may fall in
    different topics). Its name is not a statement of any source; treat a `model` or `neutral` name as
    system-generated. A generated name or description that a forget request in effect covers is not returned: the
    topic shows its `neutral` name and no description until it is named again. Every count is over the facts you can
    read: a fact forgotten, corrected, rejected, merged away or whose file is in the trash leaves the counts at once.
    List a topic's facts with `GET /v2/spaces/{space_id}/knowledge/items?type=fact&topic={id}`.
    """
    id: Required[str]
    label: Required[str]
    label_source: Required[KnowledgeTopicLabelSource]
    description: NotRequired[str]
    facts: Required[int]
    sources: Required[int]
    files: Required[int]


KnowledgeTopicLabelSource: TypeAlias = Literal["model", "owner", "neutral"]


class KnowledgeTopics(TypedDict):
    count: Required[int]
    items: Required[list[KnowledgeTopic]]


LeanMcpToolName: TypeAlias = Literal["mira_search", "mira_read", "mira_save", "mira_forget", "mira_list_spaces", "mira_history"]


class LedgerEntry(TypedDict):
    """One change of the balance. Credits (`grant`, `purchase`, positive `adjustment`) are positive and say when they
    expire; everything else is zero or negative. A debit takes what is there and never makes the balance negative:
    what it could not take is `shortfall`, and becomes debt (`debt_change`). A `debt` entry pays debt from tokens
    (`debt_repayment`) or records that the operator forgave it (`debt_forgiven`, amount 0).
    """
    id: Required[Id]
    kind: Required[Literal["grant", "purchase", "debit", "refund", "chargeback", "adjustment", "expiry", "debt"]]
    amount: Required[int]
    shortfall: NotRequired[int]
    debt_change: NotRequired[int]
    operation: Required[str]
    quantity: NotRequired[int]
    unit: NotRequired[str]
    reference: NotRequired[str]
    receipt_url: NotRequired[str]
    note: NotRequired[str]
    expires_at: NotRequired[str]
    created_at: Required[str]


class LedgerPage(TypedDict):
    data: Required[list[LedgerEntry]]
    next_cursor: NotRequired[Cursor]


class Limit(TypedDict):
    name: Required[str]
    value: Required[int]


class Limits(TypedDict):
    data: Required[list[Limit]]
    plan: NotRequired[Plan]


class Lineage(TypedDict):
    entry_id: Required[Id]
    origin: Required[LineageOrigin]
    data: Required[list[LineageVersion]]
    next_cursor: NotRequired[Cursor]


class LineageOrigin(TypedDict):
    kind: Required[LineageOriginKind]
    source: NotRequired[LineageRef]
    branch_id: NotRequired[Id]
    chain: NotRequired[list[LineageRef]]
    chain_truncated: NotRequired[Literal[True]]


LineageOriginKind: TypeAlias = Literal["created", "copy", "branch_merge"]


class LineageRef(TypedDict):
    """One step up a copy chain. A source you cannot see is `visible: false` with no ids, and the chain stops there. A
    purged source keeps its ids, with `purged: true`.
    """
    visible: Required[bool]
    entry_id: NotRequired[Id]
    version_id: NotRequired[Id]
    purged: NotRequired[Literal[True]]


class LineageVersion(TypedDict):
    version_id: Required[Id]
    parent_version_ids: Required[list[Id]]
    created_at: Required[str]
    author_principal_id: NotRequired[Id]
    kind: Required[VersionKind]
    restored_from: NotRequired[Id]
    proposal_id: NotRequired[Id]
    branch_id: NotRequired[Id]
    message: NotRequired[str]
    session_id: NotRequired[str]
    written_by: NotRequired[VersionWriter]
    edit: NotRequired[VersionEdit]


ManageMcpToolName: TypeAlias = Literal["mira.spaces.list", "mira.spaces.create", "mira.spaces.update", "mira.access.list", "mira.access.set", "mira.access.remove", "mira.people.list"]


class ManagementKey(TypedDict):
    """A key that administers Spaces and cannot read or write content.
    """
    id: Required[Id]
    name: Required[str]
    prefix: Required[str]
    agent_use: Required[bool]
    expires_at: NotRequired[str]
    revoked_at: NotRequired[str]
    last_used_at: NotRequired[str]
    created_by: Required[Id]
    created_at: Required[str]
    issued_keys: Required[int]


class ManagementKeyList(TypedDict):
    data: Required[list[ManagementKey]]


class McpHandshake(TypedDict):
    """`tools` lists what this key can call on this deployment.
    """
    name: Required[str]
    version: Required[str]
    protocol: Required[str]
    transport: Required[Literal["streamable-http"]]
    tools: Required[list[McpTool]]


McpRequest: TypeAlias = Any


McpResponse: TypeAlias = Any


class McpTool(TypedDict):
    name: Required[McpToolName | ManageMcpToolName]
    description: Required[str]
    inputSchema: Required[dict[str, Any]]


McpToolName: TypeAlias = Literal["mira.whoami", "mira.files.list", "mira.files.read", "mira.files.card", "mira.files.write", "mira.files.edit", "mira.files.delete", "mira.search", "mira.context", "mira.context.feedback", "mira.activity", "mira.memory.list", "mira.memory.remember", "mira.memory.forget", "mira.conversation.ingest", "mira.text.ingest", "mira.url.ingest", "mira.entries.read", "mira.answer", "mira.memory.correct", "mira.memory.review", "mira.memory.restore", "mira.trash.list", "mira.trash.restore", "mira.entries.delete", "mira.files.history", "mira.files.diff", "mira.files.revert", "mira.files.move", "mira.branches", "mira.branches.change", "mira.proposals", "mira.proposals.review", "mira.memory.get", "mira.memory.related", "mira.profile.get", "mira.knowledge.map", "mira.knowledge.search", "mira.knowledge.get", "mira.knowledge.aggregate"]


class Memory(TypedDict):
    """One shape for three sources: account memories, memories written as Entries, and facts distilled
    from Entries. `id` is not an Entry id unless the memory was written as an Entry. `pinned` only
    applies to those. A forgotten memory is returned only by `GET /v2/memories?status=forgotten`; an erased one has no
    text left and is never returned.
    
    "Memory" appears in four places, and each is a different set. `GET /v2/memories` is the full governed list,
    candidates and history included. `memory_view` on a context pack (and `MEMORY.md`) is the index of what is
    confirmed and current, without sensitive kinds. `include: ["memory"]` on `search` adds memories to the hits and
    ranks with the memory profile. `memory` on a search hit or context item is one confirmed fact distilled from that
    passage.
    """
    id: Required[Id]
    entry_id: NotRequired[Id]
    space_id: NotRequired[Id]
    scope: Required[MemoryScope]
    kind: Required[str]
    status: Required[MemoryStatus]
    text: Required[str]
    pinned: Required[bool]
    supersedes: NotRequired[Id]
    valid_from: NotRequired[str]
    valid_to: NotRequired[str]
    created_at: Required[str]
    updated_at: Required[str]
    forgotten_at: NotRequired[str]
    forgotten_by: NotRequired[ForgottenBy]
    replaced_by: NotRequired[ReplacingMemory]
    dormant: NotRequired[MemoryDormancy]
    last_served_at: NotRequired[str]
    group_id: NotRequired[Id]
    sources: NotRequired[list[MemorySource]]
    pending_proposals: NotRequired[list[Id]]
    origin: NotRequired[Literal["document", "conversation", "direct"]]
    custom_type: NotRequired[str]
    attributes: NotRequired[dict[str, str | float | bool]]
    author: NotRequired[str]
    similar: NotRequired[list[SimilarMemory]]


class MemoryChange(TypedDict):
    """One memory that distilling a conversation batch or a file touched. Only memories you can read are listed, in the order they
    were distilled, at most 200.
    """
    event: Required[Literal["added", "updated", "unchanged"]]
    id: Required[str]
    kind: Required[str]
    text: Required[str]
    status: Required[Literal["candidate", "confirmed"]]
    replaces: NotRequired[ReplacedMemory]


MemoryD4Mode: TypeAlias = Literal["off", "shadow", "propose"]


class MemoryDormancy(TypedDict):
    reason: Required[MemoryDormancyReason]
    dream_id: Required[Id]
    marked_at: NotRequired[str]


MemoryDormancyMode: TypeAlias = Literal["report", "apply"]


MemoryDormancyReason: TypeAlias = Literal["quote_missing", "unused"]


MemoryDreamingMode: TypeAlias = Literal["off", "propose"]


class MemoryForTask(TypedDict):
    """Your memories that apply to this task, which the task did not ask about: "book a table for Friday" brings a
    peanut allergy. Chosen by the task's words and meaning and by the situations the memory was written for
    (`applies_when`). A sensitive memory needs a stronger match and never comes when the result goes to someone else (a
    message, an email, a post); an Agent acting for you gets no account memory. Memories already in `memory_view` are
    not repeated.
    """
    sections: Required[list[MemorySection]]


class MemoryForgetReceipt(TypedDict):
    """What `DELETE /v2/memories/{memory_id}` did.
    """
    memory_id: Required[Id]
    status: Required[Literal["forgotten", "erased"]]
    restorable: Required[bool]
    erases_at: NotRequired[str]
    remaining_sources: NotRequired[list[ForgottenSource]]


class MemoryGraph(TypedDict):
    nodes: Required[list[Memory]]
    edges: Required[list[MemoryGraphEdge]]
    truncated: Required[bool]


MemoryGraphEdge = TypedDict("MemoryGraphEdge", {
    "from": "Required[Id]",
    "to": "Required[Id]",
    "relation": "Required[MemoryRelation]",
    "origin": "Required[MemoryRelationOrigin]",
    "created_at": "NotRequired[str]",
    "evidence": "NotRequired[list[MemoryRelationEvidence]]",
})


class MemoryGraphRequest(TypedDict):
    start: Required[MemoryGraphStart]
    relations: NotRequired[list[MemoryRelation]]
    direction: NotRequired[MemoryRelationDirection]
    depth: NotRequired[int]
    max_nodes: NotRequired[int]
    scope: NotRequired[Literal["project", "agent"]]
    include: NotRequired[list[Literal["evidence"]]]


class MemoryGraphStart(TypedDict):
    """Where a walk starts: memories by id, or the memories that mention an entity by name. Give exactly one.
    """
    memory_ids: NotRequired[list[Id]]
    entity: NotRequired[str]


MemoryLayer: TypeAlias = Literal["rule", "decision", "event", "knowledge"]


class MemoryPage(TypedDict):
    data: Required[list[Memory]]
    next_cursor: NotRequired[Cursor]
    as_of: NotRequired[str]


class MemoryProcessing(TypedDict):
    """Memory distillation of a version: for a conversation batch, for a text or web page written through `ingest`, and,
    where files are distilled as document memory (`MIRABASE_DEVELOPER_FILE_MEMORY=distill`), for a file written by
    path. It runs after the version is indexed, so a processing job can be `succeeded` while this is still `pending`.
    Memories from a document take effect only when its writer holds `memory:confirm`, is not an agent in `proposal`
    mode and did not write it through an MCP tool call; otherwise they are candidates for review.
    """
    state: Required[Literal["pending", "ready", "skipped", "failed"]]
    count: NotRequired[int]
    reason: NotRequired[MemoryProcessingReason]
    remediation: NotRequired[Remediation]


MemoryProcessingReason: TypeAlias = Literal["memory_excluded", "distill_disabled", "model_not_configured", "distill_paused", "processing_failed", "nothing_to_distill", "distill_unavailable"]


class MemoryProposal(TypedDict):
    """A change a dream suggests but does not make on its own, waiting for a person: merge memories that say the same
    thing, let a newer memory supersede an older one, flag two that contradict each other, or promote an Agent's
    private memory to the project. Visible only when you can see the source of every member; otherwise returns 404. A
    dream writes proposals only when the Space's `d4` setting is `propose` and this deployment has a model for it. The
    model never writes text that lands in memory, so `proposed_text` is always absent for now.
    """
    id: Required[Id]
    space_id: Required[Id]
    scope: Required[DreamScope]
    agent_principal_id: NotRequired[Id]
    dream_id: Required[Id]
    kind: Required[MemoryProposalKind]
    member_ids: Required[list[Id]]
    proposed_text: NotRequired[str]
    evidence: NotRequired[list[MemoryProposalEvidence]]
    plan: NotRequired[MemoryProposalPlan]
    layer: NotRequired[MemoryLayer]
    times: NotRequired[list[MemoryProposalTime]]
    status: Required[MemoryProposalStatus]
    reviewed_by_principal_id: NotRequired[Id]
    reviewed_at: NotRequired[str]
    closed_at: NotRequired[str]
    created_at: Required[str]


class MemoryProposalEvidence(TypedDict):
    """One verbatim quote backing a proposal, from the version of the source it was read from.
    """
    memory_id: Required[Id]
    entry_id: Required[Id]
    version_id: Required[Id]
    quote: Required[str]


MemoryProposalKind: TypeAlias = Literal["merge", "supersede", "conflict", "promote"]


class MemoryProposalPlan(TypedDict):
    """What approving would do: the memory that stays, and the ones it replaces or absorbs.
    """
    keep: Required[Id]
    close: Required[list[Id]]


MemoryProposalStatus: TypeAlias = Literal["open", "approved", "rejected", "stale", "withdrawn"]


class MemoryProposalTime(TypedDict):
    """A date backing a proposal: verbatim from the source, or the date of the source itself.
    """
    memory_id: Required[Id]
    entry_id: Required[Id]
    date: Required[str]
    quote: Required[str]


class MemoryProvenance(TypedDict):
    memory_id: Required[Id]
    sources: Required[list[MemoryProvenanceSource]]


class MemoryProvenanceSource(TypedDict):
    entry_id: Required[Id]
    version_id: Required[Id]
    quote: NotRequired[str]
    merged_from: NotRequired[Id]


MemoryRelation: TypeAlias = Literal["updates", "extends", "derives", "contradicts", "supports", "merged_from"]


MemoryRelationDirection: TypeAlias = Literal["out", "in", "both"]


class MemoryRelationEvidence(TypedDict):
    """One source row an end of a relation rests on now. Pass `memory_id` to `GET /v2/memories/{memory_id}/provenance`
    for the quote itself.
    """
    memory_id: Required[Id]
    entry_id: Required[Id]
    version_id: Required[Id]


MemoryRelationOrigin: TypeAlias = Literal["rule", "dream"]


class MemoryRestoreReceipt(TypedDict):
    """What `restore` brought back.
    """
    memory_id: Required[Id]
    status: Required[Literal["restored"]]
    restored: Required[list[Memory]]


MemoryScope: TypeAlias = Literal["project", "agent", "account"]


class MemorySection(TypedDict):
    source: Required[Literal["account", "agent", "project", "usage"]]
    kind: Required[str]
    text: Required[str]
    confidence: Required[float]
    valid_until: NotRequired[str]
    source_ref: Required[MemorySourceRef]


class MemorySettings(TypedDict):
    """A Space's memory consolidation setting. A Space nobody configured reports the defaults and no `updated_*` fields.
    """
    space_id: Required[Id]
    memory_dreaming: Required[MemoryDreamingMode]
    dormancy: Required[MemoryDormancyMode]
    d4: Required[MemoryD4Mode]
    d4_available: NotRequired[bool]
    updated_at: NotRequired[str]
    updated_by_principal_id: NotRequired[Id]


class MemorySource(TypedDict):
    """One member of a group of distilled memories.
    """
    memory_id: Required[Id]
    entry_id: Required[Id]


class MemorySourceRef(TypedDict):
    memory_id: NotRequired[Id]
    candidate_id: NotRequired[Id]
    claim_id: NotRequired[Id]
    entry_id: NotRequired[Id]
    version_id: NotRequired[Id]
    space_id: NotRequired[Id]
    recorded_at: Required[str]
    valid_from: Required[str]
    author: NotRequired[str]


MemoryStatus: TypeAlias = Literal["candidate", "confirmed", "rejected", "superseded", "forgotten"]


class MemoryUndoReceipt(TypedDict):
    """What `undo` took back, and what came back with it.
    """
    memory_id: Required[Id]
    status: Required[Literal["undone"]]
    restored: Required[list[Memory]]


class MemoryView(TypedDict):
    """The deterministic memory view: the same memories give the same bytes, whatever the task.
    """
    sections: Required[list[MemorySection]]


class MergeConflict(TypedDict):
    """A path main changed after the branch first touched it. Nulls mean no such version: the file did not exist.
    """
    path: Required[Path]
    base_version_id: Required[Id | None]
    main_version_id: Required[Id | None]
    branch_version_id: Required[str | None]


MergeConflictPolicy: TypeAlias = Literal["abort", "keep_main", "keep_branch"]


class MergeProposed(TypedDict):
    path: Required[Path]
    entry_id: Required[Id]
    proposal_id: Required[Id]


class MergeRequest(TypedDict):
    """`paths` merges just those paths, directories with everything under them, and the branch stays
    active; without it the branch ends `merged`. `on_conflict` applies to paths whose main latest is
    no longer the version the branch started from: `abort` fails the whole merge, `keep_main` skips
    them, `keep_branch` overwrites main. There is no content merge.
    """
    message: Required[str]
    paths: NotRequired[list[Path]]
    on_conflict: NotRequired[MergeConflictPolicy]


class MergeResult(TypedDict):
    branch_id: Required[Id]
    state: Required[Literal["active", "merged"]]
    merged: Required[list[Path]]
    skipped: Required[list[Path]]
    merged_items: Required[list[MergedPath]]
    skipped_items: Required[list[MergeSkipped]]
    proposed_items: NotRequired[list[MergeProposed]]


MergeSkipReason: TypeAlias = Literal["symlink", "unchanged", "kept_main"]


class MergeSkipped(TypedDict):
    path: Required[Path]
    reason: Required[MergeSkipReason]


MergedOp: TypeAlias = Literal["create", "update", "delete", "mkdir"]


class MergedPath(TypedDict):
    path: Required[Path]
    op: Required[MergedOp]
    entry_id: NotRequired[Id]
    version_id: NotRequired[Id]


Metadata: TypeAlias = "dict[str, MetadataValue | list[MetadataValue]]"


class MetadataAnyOf(TypedDict):
    """Matches an Entry holding any one of these values under the key.
    """
    any: Required[list[MetadataValue]]


MetadataScope: TypeAlias = "dict[str, MetadataValue | list[MetadataValue]]"


MetadataValue: TypeAlias = str


class ModelRate(TypedDict):
    """Tokens charged per 1,000 units of model work.
    """
    operation: Required[str]
    per_1k_input_tokens: NotRequired[int]
    per_1k_output_tokens: NotRequired[int]
    per_unit: NotRequired[dict[str, int]]


class NarrowApiKeyRequest(TypedDict):
    """At least one field. Capabilities, Spaces and expiry must be within what the key has now.
    """
    name: NotRequired[str]
    grant_capabilities: NotRequired[list[Capability]]
    allowed_space_ids: NotRequired[list[SpaceRef]]
    expires_at: NotRequired[str]


class OwnedSpace(TypedDict):
    """A Space that a removed Agent still owns.
    """
    id: Required[Id]
    name: Required[str]
    is_default: Required[bool]


class ParsedSummary(TypedDict):
    """A few counts that say what parsing produced. Which ones appear depends on the kind of content.
    """
    passages: Required[int]
    characters: Required[int]
    duration_ms: NotRequired[int]
    speakers: NotRequired[int]
    sheets: NotRequired[int]
    rows: NotRequired[int]
    columns: NotRequired[int]


Path: TypeAlias = str


class PendingProcessing(TypedDict):
    """Entries in the request's Spaces that are not searchable yet.
    """
    entries: Required[int]


Plan: TypeAlias = Literal["free", "standard", "legacy"]


PreferenceAppliedHeader: TypeAlias = dict[str, Any]


class PriceSheet(TypedDict):
    """What things cost, in tokens, and the plans and top-ups on sale. The same for every account on prepaid tokens.
    """
    version: Required[str]
    unit: Required[Literal["token"]]
    plans: Required[list[SubscriptionPlan]]
    packs: Required[list[TokenPack]]
    signup_grant: Required[dict[str, Any]]
    monthly_grant: Required[dict[str, Any]]
    purchased_valid_days: Required[int]
    requests: Required[list[RequestCharge]]
    model_work: Required[list[ModelRate]]
    storage: Required[dict[str, Any]]


class Principal(TypedDict):
    id: Required[Id]
    kind: Required[PrincipalKind]
    roles: Required[list[str]]
    capabilities: Required[list[Capability]]
    display_name: Required[str | None]
    created_at: Required[str]
    removed: Required[bool]


class PrincipalDetail(TypedDict):
    """One principal, with what a removed Agent left behind.
    """
    id: Required[Id]
    kind: Required[PrincipalKind]
    roles: Required[list[str]]
    capabilities: Required[list[Capability]]
    display_name: Required[str | None]
    created_at: Required[str]
    removed: Required[bool]
    owned_spaces: NotRequired[list[OwnedSpace]]


PrincipalKind: TypeAlias = Literal["human", "agent"]


class ProcessingFailure(TypedDict):
    """Why processing failed.
    
    Codes worth handling: `url_fetch_failed` (the page could not be fetched), `url_no_readable_content` (fetched, but
    there is no article text on it: ingest the text itself), `unsupported_input`, `document_too_large`, `no_chunks`
    (nothing searchable came out), `extraction_timeout` (reading the file took longer than its time budget, about 20 s
    plus 1 s per MiB, and was stopped: the file is stored; convert it to PDF or plain text, or split it, and ingest it
    again), `upload_integrity_mismatch`, `upload_type_mismatch`, `not_configured` (this
    deployment has no image or speech recognition, or another step the content needs: the file is stored and readable,
    and can be reprocessed once that step is enabled), `quota_exceeded` (the account's monthly model quota on the
    `free` plan cannot cover this step, for example transcribing a long recording, so it was not run: the file is stored;
    reprocess it next month or after the plan is upgraded), `embedding_unavailable` (the embedding service did not answer,
    was over its limit or refused the deployment's request, so the content was read but not fully indexed),
    `indexing_interrupted` (indexing stopped before it finished, because the worker stopped or the database, the search
    index or the file store did not answer), `processing_interrupted` (the same, before the content was read). These
    three are tried again automatically, less and less often for some days; reprocess to start at once. After them, text
    of up to 64 KiB that was already `searchable` stays found by its words. A deployment that runs its own plugins can also return
    `hook_failed` (a processing hook failed, so the content was not processed: the file is stored; reprocess it after
    the hook is fixed), `ingest_rejected` (the deployment's ingest policy rejected the content) and
    `parser_plugin_failed` (the parser plugin the deployment uses for this file type could not read the file). Other
    failures are `job_failed` or a code of their own; treat a code you do not know as a failed job.
    
    `upload_type_mismatch` is a processing failure: the bytes do not look like the media type the file declared. It is
    not the request error `upload_media_type_mismatch`, which `POST /v2/uploads/{upload_id}/complete` returns when the
    stored object's media type differs from the one the upload declared.
    """
    code: Required[str]
    message: Required[str]


class ProcessingProgress(TypedDict):
    """How many of the main steps (extract the text, index it, publish it to search) are done.
    """
    done: Required[int]
    total: Required[int]


class ProcessingQueue(TypedDict):
    """Why the current step has not started yet.
    """
    position: Required[int]
    waited_seconds: Required[int]
    waiting_for: Required[Literal["capacity", "retry", "paused"]]


ProcessingStage: TypeAlias = Literal["queued", "extracting", "indexing", "enriching", "ready", "failed"]


class Profile(TypedDict):
    space_id: Required[Id]
    scope: Required[Literal["project", "agent"]]
    etag: Required[str]
    updated_at: NotRequired[str]
    tokens: Required[int]
    sections: Required[list[ProfileSection]]
    truncated: Required[bool]


class ProfileItem(TypedDict):
    """One line of a profile. It is a memory: `id` works on every `/v2/memories/{memory_id}` endpoint.
    """
    id: Required[Id]
    text: Required[str]
    kind: Required[str]
    basis: Required[Literal["stated", "written"]]
    status: Required[Literal["confirmed", "candidate"]]
    attribute: NotRequired[str]
    valid_from: NotRequired[str]
    replaces: NotRequired[ProfileReplacedValue]
    sources: Required[int]
    stale: NotRequired[Literal[True]]


class ProfileReplacedValue(TypedDict):
    """The value a profile line replaced.
    """
    id: Required[Id]
    text: Required[str]


class ProfileSection(TypedDict):
    name: Required[ProfileSectionName]
    title: Required[str]
    items: Required[list[ProfileItem]]


ProfileSectionName: TypeAlias = Literal["identity", "preferences", "goals", "ways_of_working", "relationships"]


class Proposal(TypedDict):
    """A proposed change to a file. Visible to its author and to reviewers: the Space owner, and editors who
    can change the file directly (people, and Agents in `direct` mode, with the file inside their `write_root`).
    Anyone else gets 404.
    """
    id: Required[Id]
    space_id: Required[Id]
    entry_id: Required[Id]
    path: NotRequired[Path]
    status: Required[ProposalStatus]
    base_version_id: Required[Id]
    proposed_version_id: Required[Id]
    approved_version_id: NotRequired[Id]
    author_principal_id: NotRequired[Id]
    reviewed_by_principal_id: NotRequired[Id]
    size_bytes: Required[int]
    media_type: Required[str]
    sha256: NotRequired[str]
    created_at: Required[str]
    reviewed_at: NotRequired[str]
    closed_at: NotRequired[str]


ProposalLocationHeader: TypeAlias = dict[str, Any]


class ProposalReceipt(TypedDict):
    """`Prefer: handling=proposal` on a write that would otherwise return 403 `proposal_required`: an Agent in `proposal`
    mode changing a file it does not own. A reviewer decides whether to apply it. Poll
    `GET /v2/proposals/{proposal_id}` to learn the outcome.
    """
    applied: Required[Literal[False]]
    proposal_id: Required[Id]
    entry_id: Required[Id]
    base_version_id: Required[Id]
    proposed_version_id: Required[Id]


ProposalStatus: TypeAlias = Literal["open", "approved", "rejected", "withdrawn"]


class PublicPriceSheet(TypedDict):
    """The price sheet, and how the ledger's operations group into the categories of `GET /v2/billing/usage`.
    """
    version: Required[str]
    unit: Required[Literal["token"]]
    plans: Required[list[SubscriptionPlan]]
    packs: Required[list[TokenPack]]
    signup_grant: Required[dict[str, Any]]
    monthly_grant: Required[dict[str, Any]]
    purchased_valid_days: Required[int]
    requests: Required[list[RequestCharge]]
    model_work: Required[list[ModelRate]]
    storage: Required[dict[str, Any]]
    categories: Required[list[TokenUsageCategory]]


class PurgeTrashReceipt(TypedDict):
    purged: Required[list[PurgedEntry]]
    has_more: Required[bool]


class PurgeTrashRequest(TypedDict):
    delete_batch_id: NotRequired[Id]


class PurgedEntry(TypedDict):
    """One Entry that was erased, and the job finishing the erasure.
    """
    entry_id: Required[Id]
    job_id: Required[Id]


class QueueEstimate(TypedDict):
    """How many items a bulk write put on the processing queue, and roughly how long the queue needs.
    """
    queued_items: Required[int]
    eta_seconds: NotRequired[int]
    paused: NotRequired[bool]


RateLimitHeaders: TypeAlias = dict[str, Any]


class RelatedMemories(TypedDict):
    memory_id: Required[Id]
    data: Required[list[RelatedMemory]]
    has_more: Required[bool]


class RelatedMemory(TypedDict):
    relation: Required[MemoryRelation]
    direction: Required[Literal["out", "in"]]
    origin: Required[MemoryRelationOrigin]
    depth: Required[int]
    via: NotRequired[Id]
    memory: Required[Memory]
    created_at: NotRequired[str]
    evidence: NotRequired[list[MemoryRelationEvidence]]


class Remediation(TypedDict):
    """What to do about an error. Branch on `action`; the error's `message` may change.
    """
    action: Required[str]
    doc_url: NotRequired[str]


class RemovedPrincipal(TypedDict):
    """What removing an Agent did.
    """
    id: Required[Id]
    removed: Required[Literal[True]]
    keys_revoked: Required[int]
    memberships_removed: Required[int]
    owned_spaces: Required[int]


class ReplacedMemory(TypedDict):
    """The memory an `updated` memory took over from.
    """
    id: Required[str]
    text: Required[str]


class ReplacedVersion(TypedDict):
    """The version a write replaced, and who wrote it.
    """
    version_id: Required[Id]
    principal_id: NotRequired[Id]
    display_name: Required[str | None]
    written_at: Required[str]


class ReplacingMemory(TypedDict):
    id: Required[Id]
    text: Required[str]


class RequestCharge(TypedDict):
    """A flat charge per request, on top of model work.
    """
    operation: Required[str]
    tokens: Required[int]


RequestClient: TypeAlias = Literal["sdk-typescript", "sdk-python", "cli", "mcp", "console", "curl", "browser", "postman", "python", "node", "go", "other", "unknown"]


class RequestLog(TypedDict):
    """One API request, metadata only: no request or response body, no query string, no key. Requests that were not
    authenticated are not logged, because they belong to no account.
    """
    id: Required[Id]
    created_at: Required[str]
    method: Required[Literal["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]]
    route: Required[str]
    status: Required[int]
    error_code: NotRequired[str]
    duration_ms: Required[int]
    auth: Required[Literal["api_key", "console", "token"]]
    principal_id: Required[Id]
    key_id: NotRequired[Id]
    key_name: NotRequired[str]
    key_prefix: NotRequired[str]
    space_id: NotRequired[Id]
    request_id: Required[str]
    trace_id: NotRequired[str]
    client: Required[RequestClient]
    client_version: NotRequired[str]
    client_name: NotRequired[str]


class RequestLogPage(TypedDict):
    data: Required[list[RequestLog]]
    next_cursor: NotRequired[Cursor]
    retention_days: Required[int]


class RequestUsage(TypedDict):
    """What a request cost in prepaid tokens. `tokens_charged` is final. `tokens_reserved` is held for model calls of this
    request that settle moments after the response (the ledger then shows the final amount, with this request's id as
    `reference`). `tokens_remaining` is the account's spendable balance (open tokens minus tokens held by calls in
    flight) after this request's last charge or hold; absent when the request charged and held nothing, and for a caller
    that may not read the balance (a Space-bound or metadata-scoped key, a key without `tenant_admin` and
    `knowledge:manage`).
    """
    tokens_charged: Required[int]
    tokens_reserved: Required[int]
    tokens_remaining: NotRequired[int]


class RetrievalAsOf(TypedDict):
    """What a retrieval response says about the moment it was read at.
    """
    time: Required[str]
    not_searchable: Required[dict[str, Any]]
    coverage: NotRequired[dict[str, AsOfMode]]


class RetrievalClock(TypedDict):
    """How relative time in a query is read. The same two fields on `search`, `context`, and `answer`. Time words are read
    only on deployments with evidence-based memory enabled; elsewhere the fields are accepted and only `answer` uses
    them.
    """
    reference_time: NotRequired[str]
    timezone: NotRequired[str]
    as_of: NotRequired[str]


class RetrievalExplainFlag(TypedDict):
    """Retrieval options shared by `search`, `context` and `answer`.
    """
    explain: NotRequired[bool]


class RetrievalFilter(TypedDict):
    """Conditions an Entry must meet to be a candidate; they are ANDed, and at least one is required. They apply before
    ranking, so `limit` and `budget_tokens` are spent on matching Entries only, and the freshness buffer and the final
    authorization check use the same conditions.
    
    On `search` this narrows every hit. On `context` and `answer` it narrows every source that reads Entries
    (knowledge, files, changes, skills, agent profile); `memory_view` is not filtered. An Entry without metadata, which
    includes memory facets, never matches a `metadata` condition.
    """
    metadata: NotRequired[dict[str, MetadataValue | MetadataAnyOf]]
    source_types: NotRequired[list[SourceType]]
    occurred_from: NotRequired[str]
    occurred_to: NotRequired[str]
    where: NotRequired[FilterCondition]


class RetrievalKnobs(TypedDict):
    """How much retrieval work a request spends and what it keeps. The same fields on `search`, `context` and `answer`, all
    optional: leave them out and retrieval is what it was.
    """
    profile: NotRequired[str]
    rerank: NotRequired[bool]
    min_score: NotRequired[float]
    max_per_entry: NotRequired[int]


class RetrievalTrace(TypedDict):
    """What a retrieval call recorded. The query text is kept for a search only, and only as long as the request log
    (14 days by default); a context or answer trace has none.
    """
    id: Required[Id]
    kind: Required[Literal["search", "context", "answer"]]
    created_at: Required[str]
    principal_id: NotRequired[Id]
    key_id: NotRequired[Id]
    client: NotRequired[RequestClient]
    client_name: NotRequired[str]
    client_version: NotRequired[str]
    query: NotRequired[str]
    citations: Required[list[TraceCitation]]
    summary: Required[TraceSummary]


class RevealedApiKey(TypedDict):
    """Returned by `POST /v2/api-keys/{key_id}/reveal`: the key's record and its token.
    """
    id: Required[Id]
    principal_id: Required[Id]
    name: Required[str]
    prefix: Required[str]
    capabilities: Required[list[Capability]]
    allowed_space_ids: NotRequired[list[Id]]
    metadata_scope: NotRequired[MetadataScope]
    expires_at: NotRequired[str]
    revoked_at: NotRequired[str]
    last_used_at: NotRequired[str]
    created_by: Required[Id]
    issued_by_key_id: NotRequired[Id]
    created_at: Required[str]
    token_limit: NotRequired[KeyTokenLimit]
    token_usage: NotRequired[KeyTokenUsage]
    revealable: NotRequired[bool]
    reveal_unavailable: NotRequired[Literal["managed", "not_live", "not_configured", "opted_out", "not_sealed", "seal_key_retired"]]
    token: Required[str]


class RevertRequest(TypedDict):
    version_id: Required[Id]


class ReviewMemoryRequest(TypedDict):
    decision: Required[Literal["confirm", "reject"]]


class RevokedManagementKey(TypedDict):
    id: Required[Id]
    name: Required[str]
    prefix: Required[str]
    agent_use: Required[bool]
    expires_at: NotRequired[str]
    revoked_at: NotRequired[str]
    last_used_at: NotRequired[str]
    created_by: Required[Id]
    created_at: Required[str]
    issued_keys: Required[int]
    revoked_issued_keys: Required[int]


class RollbackRequest(TypedDict):
    checkpoint_id: Required[Id]


class RotatedWebhookSecret(TypedDict):
    webhook_id: Required[Id]
    secret: NotRequired[str]


class RoutedMemory(TypedDict):
    """The confirmed distilled memory a passage supports. The passage is the evidence; this is the statement distilled
    from it. `id` and `text` are those of `GET /v2/memories/{memory_id}`, and the caller can read that memory directly.
    Candidate, rejected, and superseded memories are never attached.
    
    A memory whose attribute has since taken a newer value (the user moved, changed jobs) stays confirmed and is still
    attached: it is history, not an error. It then carries `valid_to` and `replaced_by`, and in a context pack its item
    is flagged `stale`. Both are set only when the caller can read the newer memory.
    """
    id: Required[Id]
    kind: Required[str]
    text: Required[str]
    valid_from: NotRequired[str]
    valid_to: NotRequired[str]
    replaced_by: NotRequired[ReplacingMemory]
    custom_type: NotRequired[str]
    attributes: NotRequired[dict[str, str | float | bool]]
    sources: NotRequired[KnowledgeFactSources]


class SearchHit(TypedDict):
    """One passage a search found, with the Entry and version it was read from, its score, and where the source lives:
    a `path` for a file, a `url` for an ingested page.
    """
    entry_id: Required[Id]
    version_id: Required[Id]
    space_id: NotRequired[Id]
    space_name: NotRequired[str]
    title: Required[str]
    text: Required[str]
    score: Required[float]
    citation_id: Required[str]
    source_type: Required[str]
    path: NotRequired[Path]
    url: NotRequired[str]
    occurred_at: NotRequired[str]
    modified_at: NotRequired[str]
    author: NotRequired[str]
    stated_date: NotRequired[str]
    stated_date_from: NotRequired[Literal["text", "heading", "document"]]
    freshness: NotRequired[Literal["pending_index"]]
    index_failed: NotRequired[Literal[True]]
    memory: NotRequired[RoutedMemory]
    explain: NotRequired[HitExplain]


SearchHitField: TypeAlias = Literal["space_id", "space_name", "path", "url", "occurred_at", "modified_at", "stated_date", "stated_date_from", "freshness", "index_failed", "memory"]


class SearchMemory(TypedDict):
    """A memory statement returned by a search with `output: "memories"`, with where it came from. When both a value and
    the value that replaced it are found, the current one comes first.
    """
    id: Required[str]
    kind: Required[str]
    text: Required[str]
    entry_id: Required[Id]
    path: NotRequired[str]
    url: NotRequired[str]
    occurred_at: NotRequired[str]
    modified_at: NotRequired[str]
    author: NotRequired[str]
    valid_from: NotRequired[str]
    valid_to: NotRequired[str]
    replaced_by: NotRequired[ReplacingMemory]
    custom_type: NotRequired[str]
    attributes: NotRequired[dict[str, str | float | bool]]


class SearchRequest(TypedDict):
    query: Required[str]
    space_ids: NotRequired[list[SpaceRef]]
    path: NotRequired[Path]
    include: NotRequired[list[Literal["memory"]]]
    limit: NotRequired[int]
    filter: NotRequired[RetrievalFilter]
    tier: NotRequired[ContextTier]
    fields: NotRequired[list[SearchHitField]]
    output: NotRequired[Literal["passages", "memories"]]
    profile: NotRequired[str]
    rerank: NotRequired[bool]
    min_score: NotRequired[float]
    max_per_entry: NotRequired[int]
    reference_time: NotRequired[str]
    timezone: NotRequired[str]
    as_of: NotRequired[str]
    explain: NotRequired[bool]


class SearchResponse(TypedDict):
    data: Required[list[SearchHit]]
    memories: NotRequired[list[SearchMemory]]
    trace_id: Required[Id]
    partial: Required[bool]
    explain: NotRequired[ExplainSummary]
    usage: NotRequired[RequestUsage]
    pending_processing: NotRequired[PendingProcessing]
    as_of: NotRequired[RetrievalAsOf]


class SetSpaceMemberRequest(TypedDict):
    role: Required[Literal["editor", "viewer"]]
    write_mode: NotRequired[WriteMode]
    write_root: NotRequired[str | None]
    read_root: NotRequired[str | None]


class SimilarMemory(TypedDict):
    """A team memory close to one that was just written.
    """
    id: Required[Id]
    text: Required[str]
    author: NotRequired[str]
    created_at: Required[str]


class Snapshot(TypedDict):
    """A read-only picture of a whole Space at one moment: every file's path and the version it had. Versions are
    immutable, so a snapshot copies no bytes. Read it with `snapshot` on `tree`, `files`, and `files/content-url`.
    Files deleted later stay readable through the snapshot; a purged file leaves it as soon as the purge is requested.
    Directories come from file paths, so an empty directory is not in a snapshot, and neither is content without a path
    (memories, ingested URLs, and text).
    """
    id: Required[Id]
    space_id: Required[Id]
    name: Required[str]
    file_count: Required[int]
    changes_cursor: Required[Cursor]
    created_by_principal_id: Required[Id]
    created_at: Required[str]


SnapshotRef: TypeAlias = str


class SourceDossier(TypedDict):
    """Everything already recorded about one source: who stored each version, its metadata, how it was processed and what
    came out, its dates, the sources related to it and why, and who used it. Fields are present only when recorded.
    """
    entry_id: Required[Id]
    space_id: Required[Id]
    version_id: Required[Id]
    stored_by: Required[DossierStoredBy]
    metadata: Required[DossierMetadata]
    processing: Required[DossierProcessing]
    time: Required[DossierTime]
    relations: Required[list[DossierRelation]]
    relations_truncated: NotRequired[Literal[True]]
    usage: Required[DossierUsage]


SourceType: TypeAlias = str


class Space(TypedDict):
    """A Space keeps one end user's or one project's files, Entries, and memories apart from the rest of the account.
    The view also reports the caller's own role in it and the caller's read and write roots.
    """
    id: Required[Id]
    name: Required[str]
    description: NotRequired[str]
    external_id: NotRequired[str]
    is_default: Required[bool]
    access_role: Required[SpaceAccessRole]
    read_root: NotRequired[Path]
    write_root: NotRequired[Path]
    extraction: NotRequired[ExtractionSettings]
    require_if_match_for_agents: Required[bool]
    created_at: Required[str]
    updated_at: Required[str]


SpaceAccessRole: TypeAlias = Literal["owner", "editor", "viewer", "manager"]


class SpaceActivity(TypedDict):
    """Recent changes of a Space, grouped by who made them. Principals are listed most recently active first.
    """
    since: Required[str]
    truncated: Required[bool]
    conflicts: NotRequired[int]
    data: Required[list[ActivityActor]]


class SpaceCandidate(TypedDict):
    """A Space to pass instead of `default`.
    """
    id: Required[Id]
    name: Required[str]


class SpaceDeletion(TypedDict):
    """The receipt of a deleted Space. Its content is erased in the background.
    """
    space_id: Required[Id]
    deleted: Required[Literal[True]]
    entries: Required[int]


class SpaceMember(TypedDict):
    principal_id: Required[Id]
    role: Required[SpaceRole]
    write_mode: Required[WriteMode]
    write_root: NotRequired[Path]
    read_root: NotRequired[Path]


class SpaceMemoryProgress(TypedDict):
    """Memory extraction of a Space: a separate lane that starts once an Entry is searchable.
    """
    pending: Required[int]
    eta_seconds: NotRequired[int]
    files: Required[Literal["index_only", "distill"]]


class SpaceProcessing(TypedDict):
    """Processing progress of a Space.
    """
    space_id: Required[Id]
    counts: Required[SpaceProcessingCounts]
    stages: Required[SpaceProcessingStages]
    searchable_per_minute: NotRequired[float]
    eta_seconds: NotRequired[int]
    oldest_queued_seconds: NotRequired[int]
    waiting_for_capacity: Required[bool]
    queue_position: NotRequired[int]
    memory: Required[SpaceMemoryProgress]
    reembedding: NotRequired[SpaceReembedding]
    as_of: Required[str]


class SpaceProcessingCounts(TypedDict):
    """Entries of a Space by where their latest version is. Each Entry is counted once.
    """
    queued: Required[int]
    processing: Required[int]
    searchable: Required[int]
    ready: Required[int]
    failed: Required[int]


class SpaceProcessingStages(TypedDict):
    """Entries that are not ready yet, by step. `enriching` equals `counts.searchable`.
    """
    queued: Required[int]
    extracting: Required[int]
    indexing: Required[int]
    enriching: Required[int]


class SpaceReembedding(TypedDict):
    """Passages that wait to be embedded again after the deployment's embedding model changed. Search by words finds
    them meanwhile; search by meaning finds them again when this is done.
    """
    pending: Required[int]
    passages: Required[int]


SpaceRef: TypeAlias = str


SpaceRole: TypeAlias = Literal["owner", "editor", "viewer"]


class SpaceTransfer(TypedDict):
    """The receipt of a transfer.
    """
    space_id: Required[Id]
    owner_id: Required[Id]
    previous_owner_id: NotRequired[Id]


class SpaceUsageFigure(TypedDict):
    metric: Required[Literal["writes", "storage_bytes", "model_tokens", "model_spend_micro_usd"]]
    window_start: Required[str]
    used: Required[int]
    limit: NotRequired[int]
    space_id: Required[Id]


class StartDreamRequest(TypedDict):
    scope: NotRequired[DreamScope]


class SubscriptionPlan(TypedDict):
    """A monthly subscription plan: how many tokens each month, for how much (in the smallest currency unit, cents for USD).
    """
    id: Required[str]
    tokens_per_month: Required[int]
    price_minor: Required[int]
    currency: Required[str]
    interval: Required[Literal["month"]]


class TableContent(TypedDict):
    """The first sheet and at most its first 200 rows; `row_count` is the whole sheet.
    """
    columns: Required[list[str]]
    rows: Required[list[list[str]]]
    row_count: Required[int]


TaskKind: TypeAlias = Literal["lookup", "howto", "coding", "debugging", "research", "audit", "current_state", "timeline", "aggregate", "personal"]


class TaskOutcome(TypedDict):
    status: Required[Literal["succeeded", "failed", "partial", "abandoned", "unknown"]]
    verified_by: Required[Literal["test", "human", "agent_self", "none"]]


class TaskRecord(TypedDict):
    task_id: Required[str]
    path: Required[Path]
    entry_id: Required[Id]
    version_id: Required[Id]
    steps: Required[int]
    dead_ends_removed: Required[int]
    files_touched: Required[int]
    files_resolved: Required[int]
    secrets_redacted: Required[int]
    outcome: Required[TaskOutcome]


class TaskTrace(TypedDict):
    prompt: Required[str]
    started_at: Required[str]
    ended_at: Required[str]
    client: NotRequired[str]
    tool_calls: Required[list[TraceCall]]
    verify: NotRequired[TraceVerify]
    outcome: NotRequired[TraceOutcome]


class TaskTraceRequest(TypedDict):
    trace: Required[TaskTrace]
    task_kind: NotRequired[str]
    tags: NotRequired[list[str]]
    project_root: NotRequired[Path]


class TokenPack(TypedDict):
    """A one-time top-up: how many tokens, for how much (in the smallest currency unit, cents for USD).
    """
    id: Required[str]
    tokens: Required[int]
    price_minor: Required[int]
    currency: Required[str]


class TokenUsageCategory(TypedDict):
    """The operations of one category of the usage breakdown.
    """
    category: Required[Literal["writes", "retrieval", "context", "answers", "model_stages", "storage"]]
    operations: Required[list[str]]


TokenUsagePage = TypedDict("TokenUsagePage", {
    "data": "Required[list[TokenUsageRow]]",
    "next_cursor": "NotRequired[str]",
    "group_by": "Required[list[Literal[\"day\", \"api_key\", \"space\", \"category\", \"operation\"]]]",
    "from": "Required[str]",
    "to": "Required[str]",
    "totals": "NotRequired[dict[str, Any]]",
})


class TokenUsageRow(TypedDict):
    """One row of the usage breakdown: the grouping fields that were asked for, and the tokens charged.
    """
    day: NotRequired[str]
    api_key_id: NotRequired[str | None]
    space_id: NotRequired[str | None]
    category: NotRequired[Literal["writes", "retrieval", "context", "answers", "model_stages", "storage"]]
    operation: NotRequired[str]
    tokens: Required[int]
    charges: Required[int]


class TraceCall(TypedDict):
    """One tool call of a trace. Only these fields are accepted: a call carries no file contents and no tool output.
    """
    tool: Required[str]
    kind: Required[TraceCallKind]
    command: NotRequired[str]
    path: NotRequired[str]
    ok: NotRequired[bool]
    exit_code: NotRequired[int]


TraceCallKind: TypeAlias = Literal["read", "edit", "run", "search", "other"]


class TraceCandidates(TypedDict):
    lexical: NotRequired[int]
    dense: NotRequired[int]
    dense_document: NotRequired[int]
    memory: NotRequired[int]
    relation: NotRequired[int]


class TraceCitation(TypedDict):
    entry_id: Required[Id]
    version_id: Required[Id]
    citation_id: NotRequired[str]
    source: NotRequired[str]


class TraceOutcome(TypedDict):
    """Your own judgement of the outcome, used only when there is no `verify`.
    """
    status: Required[Literal["succeeded", "failed", "partial", "abandoned", "unknown"]]
    verified_by: Required[Literal["human", "agent_self", "none"]]


class TraceSource(TypedDict):
    source: Required[str]
    budget: NotRequired[int]
    used: NotRequired[int]
    picked: NotRequired[int]
    omitted: NotRequired[int]
    why: NotRequired[str]


class TraceStage(TypedDict):
    stage: Required[str]
    status: Required[Literal["succeeded", "failed", "cancelled", "skipped"]]
    duration_ms: NotRequired[int]


class TraceSummary(TypedDict):
    """Counts and decisions recorded for the retrieval. Which fields are present depends on `kind`.
    """
    candidates: NotRequired[TraceCandidates]
    fused_count: NotRequired[int]
    ranked_count: NotRequired[int]
    final_count: NotRequired[int]
    rerank_applied: NotRequired[bool]
    partial: NotRequired[bool]
    duration_ms: NotRequired[int]
    stages: NotRequired[list[TraceStage]]
    purpose: NotRequired[str]
    tier: NotRequired[str]
    rules_fired: NotRequired[list[str]]
    sources: NotRequired[list[TraceSource]]
    tokens_used: NotRequired[int]
    budget_tokens: NotRequired[int]


class TraceVerify(TypedDict):
    command: Required[str]
    exit_code: Required[int]


class TransferSpaceRequest(TypedDict):
    actor_id: Required[Id]


class TreeAsOf(TypedDict):
    """What a listing at a moment covers.
    """
    time: Required[str]
    complete: Required[bool]
    unresolved_entries: Required[int]
    coverage: NotRequired[dict[str, AsOfMode]]


class TreeChmod(TypedDict):
    """Valid only with `branch`; returns 422 without it. On a merge `755` becomes the metadata key `mirabase.mode`.
    """
    op: Required[Literal["chmod"]]
    path: Required[Path]
    mode: Required[Literal["644", "755"]]


class TreeCopied(TypedDict):
    path: Required[Path]
    entry_id: Required[Id]
    source_entry_id: Required[Id]


TreeCopy = TypedDict("TreeCopy", {
    "op": "Required[Literal[\"copy\"]]",
    "from": "Required[Path]",
    "to": "Required[Path]",
})


class TreeDelete(TypedDict):
    op: Required[Literal["delete"]]
    path: Required[Path]
    recursive: NotRequired[bool]


class TreeJobResult(TypedDict):
    """What a tree job did. Only counts and ids, apart from a failed merge's first 100 `conflicts`.
    """
    delete_batch_id: NotRequired[Id]
    copies: NotRequired[int]
    restored: NotRequired[int]
    merged: NotRequired[int]
    proposed: NotRequired[int]
    skipped: NotRequired[int]
    conflicts: NotRequired[list[MergeConflict]]
    files: NotRequired[int]
    bytes: NotRequired[int]
    archive: NotRequired[Archive]
    created: NotRequired[int]
    updated: NotRequired[int]
    failed: NotRequired[int]
    failures: NotRequired[list[ImportFailure]]


class TreeMkdir(TypedDict):
    """Creates missing parents too. A directory that already exists is a success.
    """
    op: Required[Literal["mkdir"]]
    path: Required[Path]


TreeMove = TypedDict("TreeMove", {
    "op": "Required[Literal[\"move\"]]",
    "from": "Required[Path]",
    "to": "Required[Path]",
})


class TreeNode(TypedDict):
    """One node of a Space's directory tree: a directory, a file, or, on a branch listing, a symlink. A file carries
    what a client needs to read it or write it conditionally: its Entry, version, size, media type, and `etag`.
    """
    path: Required[Path]
    name: Required[str]
    kind: Required[TreeNodeKind]
    entry_id: NotRequired[Id]
    version_id: NotRequired[Id]
    size_bytes: NotRequired[int]
    etag: NotRequired[str]
    sha256: NotRequired[str]
    media_type: NotRequired[str]
    modified_at: NotRequired[str]
    mode: NotRequired[Literal["644", "755"]]
    link_target: NotRequired[str]
    updated_at: Required[str]


TreeNodeKind: TypeAlias = Literal["dir", "file", "symlink"]


TreeOperation: TypeAlias = "TreeMkdir | TreeMove | TreeCopy | TreeDelete | TreeRestore | TreeSymlink | TreeChmod"


class TreeOperationsRequest(TypedDict):
    """Atomic: all operations apply in order, or none do. One request deletes, restores, or copies at most 200 nodes and
    moves at most 1000. With `branch`, `restore` and `copy` return 422 (roll back to a checkpoint instead).
    """
    operations: Required[list[TreeOperation]]


class TreeOperationsResponse(TypedDict):
    delete_batch_id: NotRequired[Id]
    copies: NotRequired[list[TreeCopied]]


class TreePage(TypedDict):
    """One page of a directory. With `recursive`, every descendant in a stable order that is not
    alphabetical; without it, the direct children sorted by name. A path that names a file returns
    that file. `/` or no `path` is the root.
    """
    data: Required[list[TreeNode]]
    next_cursor: NotRequired[Cursor]
    changes_cursor: Required[Cursor]
    as_of: NotRequired[TreeAsOf]


class TreeRestore(TypedDict):
    """Restore one file by `path`, or everything a request deleted by `delete_batch_id`: send exactly one. Missing parents
    are recreated. A name collision returns 409 `path_conflict`; nothing is renamed.
    """
    op: Required[Literal["restore"]]
    path: NotRequired[Path]
    delete_batch_id: NotRequired[Id]


class TreeSymlink(TypedDict):
    """Valid only with `branch`, and returns 422 without it: main has no symlinks. Merging skips them.
    """
    op: Required[Literal["symlink"]]
    path: Required[Path]
    target: Required[str]


class UpdateApiKeyRequest(TypedDict):
    token_limit: Required[KeyTokenLimit | None]


class UpdateBranchRequest(TypedDict):
    """Setting `ttl_days` also renews: `expires_at` becomes now plus that many days.
    """
    name: NotRequired[str]
    ttl_days: NotRequired[int]


class UpdateEntryRequest(TypedDict):
    """A new title is a new version: the title is part of what gets indexed, and versions do not change. The same title
    does nothing. A file's title is its name, so `title` on a file returns 422: rename it with `tree/operations`. Send
    at least one field.
    """
    title: NotRequired[str]
    metadata: NotRequired[Metadata]
    metadata_patch: NotRequired[dict[str, str | list[str] | None]]
    memory_exclude: NotRequired[bool]
    occurred_at: NotRequired[str | None]


class UpdateMemoryRequest(TypedDict):
    """Send at least one.
    """
    pinned: NotRequired[bool]
    valid_to: NotRequired[str]


class UpdateMemorySettingsRequest(TypedDict):
    """Give at least one field; a field left out keeps its value.
    """
    memory_dreaming: NotRequired[MemoryDreamingMode]
    dormancy: NotRequired[MemoryDormancyMode]
    d4: NotRequired[MemoryD4Mode]


class UpdatePrincipalRequest(TypedDict):
    """Give `grant_capabilities`, `display_name`, or both.
    """
    grant_capabilities: NotRequired[list[Capability]]
    display_name: NotRequired[str | None]


class UpdateSpaceRequest(TypedDict):
    """At least one field is required. `null` clears the description, the `external_id`, or the extraction settings.
    """
    name: NotRequired[str]
    description: NotRequired[str | None]
    external_id: NotRequired[str | None]
    extraction: NotRequired[ExtractionSettingsUpdate | None]
    require_if_match_for_agents: NotRequired[bool]


class UpdateVersionMessageRequest(TypedDict):
    message: Required[str]


class UpdateWebhookRequest(TypedDict):
    url: NotRequired[str]
    ops: NotRequired[list[ChangeOp]]
    description: NotRequired[str | None]
    status: NotRequired[WebhookStatus]
    reset_cursor: NotRequired[Literal[True]]


class Upload(TypedDict):
    id: Required[Id]
    path: Required[Path]
    part_size: Required[int]
    expires_at: Required[str]


UploadPartHeaders = TypedDict("UploadPartHeaders", {
    "content-type": "Required[str]",
})


class UploadPartTarget(TypedDict):
    part_number: Required[int]
    url: Required[str]


class UploadParts(TypedDict):
    """Parts already received are left out of `data`, so asking again resumes an upload.
    """
    data: Required[list[UploadPartTarget]]
    received: Required[list[CompletedPart]]
    expires_at: Required[str]
    required_headers: Required[UploadPartHeaders]


class UploadPartsRequest(TypedDict):
    part_numbers: Required[list[int]]


class UsageFigure(TypedDict):
    metric: Required[Literal["writes", "storage_bytes", "model_tokens", "model_spend_micro_usd"]]
    window_start: Required[str]
    used: Required[int]
    limit: NotRequired[int]


UsageHistoryGroup: TypeAlias = Literal["day", "key", "operation"]


UsageHistoryPage = TypedDict("UsageHistoryPage", {
    "data": "Required[list[UsageHistoryRow]]",
    "next_cursor": "NotRequired[Cursor]",
    "group_by": "Required[UsageHistoryGroup]",
    "from": "Required[str]",
    "to": "Required[str]",
})


class UsageHistoryRow(TypedDict):
    """Usage of one day, one API key or one operation. Exactly one of `day`, `api_key_id` and `operation` is present,
    the one `group_by` asked for. Counts only: the history carries no prices and no amounts.
    """
    day: NotRequired[str]
    api_key_id: NotRequired[Id | None]
    operation: NotRequired[str]
    requests: NotRequired[int]
    client_errors: NotRequired[int]
    server_errors: NotRequired[int]
    model_calls: Required[int]
    model_errors: Required[int]
    input_tokens: Required[int]
    output_tokens: Required[int]
    total_tokens: Required[int]
    audio_seconds: Required[float]
    images: Required[int]
    pages: Required[int]


class UsagePage(TypedDict):
    """Paginated like every list, with tenant-wide totals beside the page rather than inside it.
    """
    data: Required[list[SpaceUsageFigure]]
    next_cursor: NotRequired[Cursor]
    tenant_totals: NotRequired[list[UsageFigure]]
    plan: NotRequired[Plan]


class Version(TypedDict):
    """One immutable version of an Entry. Its content never changes; only `status` moves while it is processed.
    """
    id: Required[Id]
    entry_id: Required[Id]
    status: Required[VersionStatus]
    updated_from: NotRequired[Id]
    message: NotRequired[str]
    author_principal_id: NotRequired[Id]
    created_at: Required[str]
    edit: NotRequired[VersionEdit]
    written_by: Required[VersionWrittenBy | None]
    base_version_id: NotRequired[Id]
    stale_base: NotRequired[Literal[True]]
    proposal: NotRequired[VersionProposal]


class VersionDiff(TypedDict):
    """Two versions of one Entry. `identical` compares the bytes' SHA-256 without reading them, and an identical pair has
    an empty `unified_diff`. Text files of at most 1 MiB compare their original bytes; anything else compares the text
    processing extracted, once both versions are processed.
    """
    entry_id: Required[Id]
    from_version_id: Required[Id]
    to_version_id: Required[Id]
    identical: Required[bool]
    basis: Required[DiffBasis]
    unified_diff: NotRequired[str]
    diff_omitted: NotRequired[DiffOmitted]


class VersionEdit(TypedDict):
    kind: Required[VersionEditKind]
    edits: NotRequired[int]
    bytes_changed: NotRequired[int]
    size_bytes: NotRequired[int]
    previous_size_bytes: NotRequired[int]
    lines_added: NotRequired[int]
    lines_removed: NotRequired[int]


VersionEditKind: TypeAlias = Literal["create", "patch", "rewrite"]


VersionKind: TypeAlias = Literal["create", "edit", "revert", "title", "proposal_accept", "branch_merge", "copy"]


class VersionProposal(TypedDict):
    """The proposal a version was written as. `GET /v2/proposals/{proposal_id}` returns it in full.
    """
    id: Required[Id]
    status: Required[ProposalStatus]


VersionStatus: TypeAlias = Literal["accepted", "processing", "published", "no_recallable_content", "failed", "discarded"]


class VersionWriter(TypedDict):
    key_id: NotRequired[Id]
    client: NotRequired[str]
    client_name: NotRequired[str]
    client_version: NotRequired[str]


class VersionWrittenBy(TypedDict):
    """Who wrote a version. Everyone who can read the Space sees `writer_name` and the id of an OAuth or delegation
    connection. The key, the client and its version are shown only to a `tenant_admin` with `knowledge:manage` and a
    key without Space or metadata restrictions, as in the request log.
    """
    writer_name: Required[str | None]
    connection_id: NotRequired[Id]
    key_id: NotRequired[Id]
    client: NotRequired[str]
    client_name: NotRequired[str]
    client_version: NotRequired[str]


class Webhook(TypedDict):
    """A subscription to one Space's change feed (main only, not branches). Mirabase POSTs batches of up to 100 events in
    order, at least once, one batch in flight at a time. Each request carries
    `Mirabase-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256 of "t.body" keyed by the secret>`, `Mirabase-Webhook-Id`,
    and `Mirabase-Delivery-Id`; a retry resends the same batch with the same delivery id. The body is a
    `DevWebhookPayload`. Any 2xx within 10 seconds is success. Any other status, a redirect (redirects are not followed),
    or no answer within 10 seconds is a failure, and the batch is retried after 30 seconds, doubling each time up to an
    hour. Verify the signature in constant time, and reject a `t` more than 5 minutes from your clock.
    """
    id: Required[Id]
    space_id: Required[Id]
    url: Required[str]
    ops: Required[list[ChangeOp]]
    description: NotRequired[str]
    status: Required[WebhookStatus]
    disabled_reason: NotRequired[WebhookDisabledReason]
    cursor: Required[Cursor]
    consecutive_failures: Required[int]
    last_success_at: NotRequired[str]
    last_failure_at: NotRequired[str]
    next_attempt_at: NotRequired[str]
    created_by_principal_id: Required[Id]
    created_at: Required[str]
    updated_at: Required[str]


class WebhookDelivery(TypedDict):
    """One attempt. Neither the payload, the URL, nor the response body is kept. Kept 30 days.
    """
    id: Required[Id]
    delivery_id: Required[Id]
    first_seq: Required[int]
    last_seq: Required[int]
    event_count: Required[int]
    attempt: Required[int]
    outcome: Required[WebhookOutcome]
    http_status: NotRequired[int]
    error_code: NotRequired[WebhookErrorCode]
    duration_ms: Required[int]
    created_at: Required[str]


WebhookDisabledReason: TypeAlias = Literal["failing", "receiver_gone", "cursor_expired", "credential_revoked", "access_lost", "manual"]


WebhookErrorCode: TypeAlias = Literal["timeout", "network", "blocked_address", "http_status", "tls"]


WebhookOutcome: TypeAlias = Literal["delivered", "failed"]


class WebhookPayload(TypedDict):
    """The JSON body of a webhook request. `events` are filtered by the webhook's `ops`, as the creator
    would see them on `changes` now. `cursor` is the change-feed position after this batch: pass it to
    `changes` to catch up from the same point.
    """
    type: Required[Literal["space.changes"]]
    webhook_id: Required[Id]
    delivery_id: Required[Id]
    space_id: Required[Id]
    events: Required[list[Change]]
    cursor: Required[Cursor]


WebhookStatus: TypeAlias = Literal["active", "disabled"]


class Whoami(TypedDict):
    tenant_id: Required[Id]
    principal: Required[Principal]
    key: NotRequired[WhoamiKey]
    display_name: Required[str | None]
    key_name: NotRequired[str]
    effective_capabilities: Required[list[Capability]]


class WhoamiKey(TypedDict):
    id: Required[Id]
    prefix: Required[str]
    capabilities: Required[list[Capability]]
    allowed_space_ids: NotRequired[list[Id]]
    metadata_scope: NotRequired[MetadataScope]
    expires_at: NotRequired[str]
    management: NotRequired[Literal[True]]
    agent_use: NotRequired[bool]


class WriteEnrichments(TypedDict):
    """The steps that run once a version is searchable.
    """
    relations: Required[EnrichmentState]
    classification: Required[EnrichmentState]
    summary: Required[EnrichmentState]
    memory: Required[EnrichmentState]


WriteMode: TypeAlias = Literal["proposal", "direct"]


WriteState: TypeAlias = Literal["accepted", "searchable", "processed", "no_content", "failed", "discarded", "superseded"]


class WriteStatus(TypedDict):
    """The processing status of one version: the one a write produced, never "the latest". Write receipts carry it as
    `status`; `GET /v2/versions/{version_id}/status` and `POST /v2/versions/batch-status` return it. It is read when
    the response is built, also when a request with the same `Idempotency-Key` replays.
    """
    entry_id: Required[Id]
    version_id: Required[Id]
    state: Required[WriteState]
    searchable: Required[bool]
    searchable_at: NotRequired[str]
    memory: NotRequired[MemoryProcessing]
    error: NotRequired[ProcessingFailure]
    is_current: Required[bool]
    degraded: Required[bool]
    enrichments: NotRequired[WriteEnrichments]
    attempt: Required[int]
    terminal: Required[bool]
    retryable: NotRequired[bool]
    successor_version_id: NotRequired[Id]
    status_url: Required[str]


class WriteStatusNotFound(TypedDict):
    """A version in a batch that does not exist or that you cannot see. The two are indistinguishable.
    """
    version_id: Required[str]
    error: Required[dict[str, Any]]


WriteStatusResult: TypeAlias = "WriteStatus | WriteStatusNotFound"


WrittenEtagHeader: TypeAlias = dict[str, Any]
