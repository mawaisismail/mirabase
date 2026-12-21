/**
 * The Mirabase Developer API (`/v2`). In the published package this is both `@mirabase/sdk` and
 * `@mirabase/sdk/developer`.
 *
 * @example
 * const mb = new Mirabase(); // MIRABASE_API_KEY
 * await mb.files.write("/notes/plan.md", "# Plan");
 * for await (const node of mb.tree("/notes")) console.log(node.path);
 */
export { type AnswerEvent, type AnswerStream } from "./answer-stream.js";
export { type ChangesWatchOptions, type ChangeStream, ChangesResource } from "./changes.js";
export { Mirabase, type MirabaseOptions } from "./client.js";
export type { SpaceAlias, SpaceFilterOption, SpaceOption } from "./context.js";
export {
  MirabaseAuthenticationError,
  MirabaseConfigError,
  MirabaseConflictError,
  MirabaseConnectionError,
  MirabaseError,
  type MirabaseFieldError,
  MirabaseGoneError,
  MirabaseNotFoundError,
  MirabasePaymentRequiredError,
  MirabasePermissionError,
  MirabasePreconditionFailedError,
  MirabaseRateLimitError,
  MirabaseServerError,
  MirabaseValidationError,
  PAYMENT_REQUIRED_CODES,
  ProcessingError,
  ProcessingTimeout,
} from "./errors.js";
export {
  FileContent,
  type FileBody,
  type FileReadOptions,
  type FileStat,
  type BranchOption,
  type FileWriteOptions,
  FilesResource,
  type TextWindowOptions,
} from "./files.js";
export * from "./generated/operations.js";
export type { components, operations, paths } from "./generated/schema.js";
export {
  DEFAULT_BASE_URL,
  type RateLimitInfo,
  type RawResponse,
  type RequestOptions,
  type ResponseMeta,
  responseMeta,
  type TokenUsage,
} from "./http.js";
export {
  type AnswerOptions,
  type AnswerResource,
  BranchesResource,
  type ContextOptions,
  type ContextResource,
  MemoriesResource,
  type SearchHits,
  type SearchMemories,
  type SearchMeta,
  type RetrievalSpaceOptions,
  type SearchOptions,
  type SearchResource,
} from "./knowledge.js";
export {
  type AnthropicLike,
  type AutoMemory,
  autoMemory,
  type ChatMessage,
  type MemoryBackend,
  type MemoryCallOptions,
  type MemoryHandle,
  type MemoryOptions,
  type MemoryStage,
  type OpenAILike,
  type WithMemory,
  withMirabase,
  wrapAnthropic,
  wrapOpenAI,
} from "./llm.js";
export { type DreamListOptions, DreamsResource, MemoryResource, MemorySettingsResource, type MemorySettingsUpdate } from "./memory.js";
export { type GraphOptions, type GraphStart, type ProfileOptions, ProfileResource, type RelatedOptions } from "./memory-graph.js";
export {
  type DossierOptions,
  type KnowledgeGetOptions,
  type KnowledgeItemsOptions,
  type KnowledgeItemType,
  type KnowledgeMapOptions,
  KnowledgeResource,
} from "./knowledge-map.js";
export type { RecallCitation, Recalled, RecallOptions, Remembered, RememberOptions } from "./simple.js";
export { type Page, Paginator } from "./pagination.js";
export {
  PROCESSING_BACKOFF_MS,
  ProcessingResource,
  type ProcessingTarget,
  type ProcessingTiming,
  type WriteWaitOptions,
} from "./processing.js";
export {
  AuditResource,
  type ConversationAddOptions,
  ConversationsResource,
  EntriesResource,
  type EntryContentOptions,
  type EntryRef,
  JobsResource,
  type JobWaitOptions,
  KeysResource,
  type ListOptions,
  PrincipalsResource,
  ProposalsResource,
  RequestLogsResource,
  BillingResource,
  type TokenUsageOptions,
  SnapshotsResource,
  SpacesResource,
  TransfersResource,
  type TreeListOptions,
  type TreeResource,
  type TreeWriteOptions,
  type UsageResource,
  type UsageSummary,
  VersionsResource,
  WebhooksResource,
} from "./resources.js";
export {
  parseBillingAlert,
  parseWebhook,
  type VerifyStandardWebhookOptions,
  type VerifyWebhookOptions,
  verifyStandardWebhook,
  verifyWebhookSignature,
} from "./webhooks.js";
export { MAX_PUT_BYTES } from "./uploads.js";
export { SDK_VERSION } from "./version.js";
