import { type ClientContext, type SpaceFilterOption, type SpaceOption, spaceOf, type SpaceAlias } from "./context.js";
import { defined, requestOptions, spaceFilter } from "./context.js";
import type {
  AccountQueue,
  ArchiveUrl,
  CreateExportRequest,
  CreateForkRequest,
  CreateImportRequest,
  ContentUrl,
  ApiKey,
  AuditEvent,
  Acknowledged,
  BillingAlert,
  BillingBalance,
  BillingControls,
  LedgerEntry,
  PublicPriceSheet,
  TokenUsagePage,
  TokenUsageRow,
  RequestClient,
  RequestLog,
  RetrievalTrace,
  CreateApiKeyRequest,
  ConversationMessage,
  CreateSpaceRequest,
  Entry,
  EntryContent,
  EntryCopy,
  EntryProcessing,
  FileDeletion,
  SpaceProcessing,
  IngestConversation,
  IngestReceipt,
  IngestRequest,
  IssuedApiKey,
  RevealedApiKey,
  Job,
  JobReceipt,
  PurgeTrashReceipt,
  Limits,
  Metadata,
  Principal,
  CreatePrincipalRequest,
  SetSpaceMemberRequest,
  Space,
  SpaceDeletion,
  SpaceMember,
  SpaceUsageFigure,
  TreeNode,
  TreeOperation,
  TreeOperationsResponse,
  UpdateEntryRequest,
  UpdateSpaceRequest,
  UsageFigure,
  Version,
  VersionDiff,
  Lineage,
  FileCard,
  SourceDossier,
  FileWrite,
  Proposal,
  ProposalReceipt,
  ProposalStatus,
  Snapshot,
  CreateWebhookRequest,
  CreatedWebhook,
  RotatedWebhookSecret,
  UpdateWebhookRequest,
  Webhook,
  WebhookDelivery,
} from "./generated/operations.js";
import { MirabaseError } from "./errors.js";
import type { RequestOptions } from "./http.js";
import { type DossierOptions, entryDossier } from "./knowledge-map.js";
import { Paginator, recordCursor } from "./pagination.js";
import type { TextWindowOptions } from "./files.js";

/** An Entry by id, or by the path of its file. */
export type EntryRef = string | ({ readonly path: string } & SpaceAlias);

async function entryIdOf(context: ClientContext, entry: EntryRef, options?: RequestOptions): Promise<string> {
  if (typeof entry === "string") return entry;
  const space_id = await context.spaceId(spaceOf(entry));
  const response = await context.ops.filesHead(
    { pathParams: { space_id }, query: { path: entry.path } },
    requestOptions(options),
  );
  return response.headers.get("mirabase-entry-id") ?? "";
}

export interface ListOptions extends RequestOptions {
  /**
   * Page size: how many items each request fetches, 1 to 100. It is not a total, and iterating still walks every
   * page. For the first N items use `.take(N)` on the result.
   */
  readonly limit?: number;
}

function pageQuery(limit: number | undefined, cursor: string | undefined) {
  return defined({ limit, cursor });
}

function withoutLimit(options: ListOptions | undefined): RequestOptions {
  const { limit: _limit, ...rest } = options ?? {};
  return rest;
}

/** Options of `mb.entries.content`. */
export interface EntryContentOptions extends RequestOptions {
  readonly version?: string;
  /** An earlier moment, however old: the version the Entry had then. Not with `version`. */
  readonly asOf?: string | Date;
}

export class EntriesResource {
  constructor(private readonly context: ClientContext) {}

  /**
   * Every Entry the key can read, or on a pinned client the Entries of its Space (`spaces: "all"` lifts the pin).
   * Order is stable but not by time.
   * `trashed: true` lists the trash instead: Entries that were deleted and can still be restored. Each has
   * `trash`, with `deleted_at` and, for a file, the `path` it had.
   */
  list(
    options?: ListOptions &
      SpaceFilterOption & {
        readonly trashed?: boolean;
        /** Keep the Entries whose metadata has every one of these values, such as `{ status: "final" }`. */
        readonly metadata?: Readonly<Record<string, string>>;
        /** Keep the Entries whose title or file path contains this, ignoring case. A literal match, not search. */
        readonly q?: string;
        /** Keep the Entries in this processing state, such as `"failed"`. */
        readonly state?: Entry["knowledge"]["state"];
      },
  ): Paginator<Entry> {
    const { space: _space, spaceId: _spaceId, spaces, trashed, metadata, q, state, ...rest } = options ?? {};
    const space = spaceOf(options);
    const space_id = spaceFilter({ space, spaces }, this.context.pinnedSpace);
    const match = metadata === undefined ? undefined : JSON.stringify(metadata);
    return new Paginator((cursor) =>
      this.context.ops.entriesList(
        { query: { ...pageQuery(rest.limit, cursor), ...defined({ space_id, trashed, metadata: match, q, state }) } },
        withoutLimit(rest),
      ),
    );
  }

  async get(entry: EntryRef, options?: RequestOptions): Promise<Entry> {
    const entry_id = await entryIdOf(this.context, entry, options);
    return this.context.ops.entriesRead({ pathParams: { entry_id } }, options);
  }

  /**
   * Send at least one field. A new `title` is a new version; a file's title is its name, so rename it with
   * `mb.tree.move`. `metadata` replaces the Entry's metadata as a whole (`{}` clears it) and makes no version.
   * `metadata_patch` changes it key by key instead: a value sets the key, `null` removes it, and the keys you do not
   * mention stay, so two callers changing different keys do not overwrite each other.
   * `memory_exclude: true` retires the facts distilled from the Entry and stops distilling it.
   */
  /** The File Card of an Entry: summary, outline, memories, table shape and related Entries, without reading it. */
  async card(entry: EntryRef, options?: RequestOptions): Promise<FileCard> {
    const entry_id = await entryIdOf(this.context, entry, options);
    return this.context.ops.entriesCard({ pathParams: { entry_id } }, options);
  }

  /**
   * The source dossier of an Entry: who stored each version, its metadata, how it was processed and what came out, its
   * dates, related sources and why, and how it was used. On deployments with the knowledge layer enabled.
   */
  async dossier(entry: EntryRef, options?: DossierOptions): Promise<SourceDossier> {
    const entry_id = await entryIdOf(this.context, entry, options);
    return entryDossier(this.context, entry_id, options);
  }

  async update(entry: EntryRef, body: UpdateEntryRequest, options?: RequestOptions): Promise<Entry> {
    const entry_id = await entryIdOf(this.context, entry, options);
    return this.context.ops.entriesUpdate({ pathParams: { entry_id }, body }, { ...options, repeatable: true });
  }

  /** Moves the Entry to the trash; `restore` brings it back and `purge` erases it. */
  async delete(entry: EntryRef, options?: RequestOptions & { readonly ifMatch?: string }): Promise<FileDeletion> {
    const entry_id = await entryIdOf(this.context, entry, options);
    const { ifMatch, ...rest } = options ?? {};
    return this.context.ops.entriesDelete(
      { pathParams: { entry_id }, headers: defined({ "If-Match": ifMatch }) },
      rest,
    );
  }

  /**
   * Same views as `mb.files.read`, by id. The default raw view is on `mb.raw.entriesContent`. With `view: "text"`,
   * `offset` and `maxChars` read a window of a long text: one that does not reach the end has
   * `content_window.truncated` and a `content_window.next_offset`. `maxChars` is 1 to 100,000 (16,000 when only
   * `offset` is given).
   */
  async content(
    entry: EntryRef,
    options: EntryContentOptions & TextWindowOptions & { readonly view: "text" },
  ): Promise<EntryContent>;
  async content(
    entry: EntryRef,
    options: EntryContentOptions & { readonly view: "text" | "table" | "recognized" },
  ): Promise<EntryContent>;
  async content(
    entry: EntryRef,
    options: EntryContentOptions & TextWindowOptions & { readonly view: "text" | "table" | "recognized" },
  ): Promise<EntryContent> {
    const entry_id = await entryIdOf(this.context, entry, options);
    const { view, version, asOf, offset, maxChars, ...rest } = options;
    const response = await this.context.ops.entriesContent(
      {
        pathParams: { entry_id },
        query: defined({
          view,
          version,
          as_of: asOf instanceof Date ? asOf.toISOString() : asOf,
          offset,
          max_chars: maxChars,
        }),
      },
      rest,
    );
    return JSON.parse(new TextDecoder().decode(await response.bytes())) as EntryContent;
  }

  /**
   * A signed URL for the original bytes, valid for `expiresIn` seconds (60 to 300, default 60). Until it expires
   * anyone holding it can fetch them, so handle it like the key. A URL Entry has none (422 `view_not_available`).
   */
  async contentUrl(
    entry: EntryRef,
    options?: RequestOptions & { readonly version?: string; readonly asOf?: string | Date; readonly expiresIn?: number },
  ): Promise<ContentUrl> {
    const entry_id = await entryIdOf(this.context, entry, options);
    const { version, asOf, expiresIn, ...rest } = options ?? {};
    return this.context.ops.entriesContentUrl(
      {
        pathParams: { entry_id },
        query: defined({ version, as_of: asOf instanceof Date ? asOf.toISOString() : asOf, expires_in: expiresIn }),
      },
      rest,
    );
  }

  async processing(entry: EntryRef, options?: RequestOptions): Promise<EntryProcessing> {
    const entry_id = await entryIdOf(this.context, entry, options);
    return this.context.ops.entriesProcessing({ pathParams: { entry_id } }, options);
  }

  /**
   * What distilling a conversation batch changed in memory: each memory as `added`, `updated` (with the value it
   * `replaces`) or `unchanged`. `undefined` until distillation has finished (`processing().memory.state` is `ready`),
   * and for an Entry that is not a conversation.
   */
  async memoryChanges(entry: EntryRef, options?: RequestOptions): Promise<NonNullable<EntryProcessing["memory_changes"]> | undefined> {
    const entry_id = await entryIdOf(this.context, entry, options);
    const processing = await this.context.ops.entriesProcessing({ pathParams: { entry_id }, query: { include: "memory_changes" } }, options);
    return processing.memory_changes;
  }

  /**
   * Polls the Entry's processing until search finds it (`until: "searchable"`, the default: `stage` is `enriching` or
   * `ready`) or until every step has finished (`until: "ready"`), and returns the last status. A failed version is
   * returned, not thrown: read `error`. `onProgress` gets every status it reads, `stage`, `progress` and `queue`
   * included. Throws `MirabaseError` with code `wait_timeout` when the time runs out; processing continues.
   */
  async waitUntil(entry: EntryRef, options: ProcessingWaitOptions<EntryProcessing> = {}): Promise<EntryProcessing> {
    const entry_id = await entryIdOf(this.context, entry, options);
    const until = options.until ?? "searchable";
    return pollProcessing(this.context, options, `Entry ${entry_id}`, "Entries_processing",
      () => this.context.ops.entriesProcessing({ pathParams: { entry_id } }, withoutWait(options)),
      (status) => status.stage === "failed" || status.stage === "ready" || (until === "searchable" && status.stage === "enriching"));
  }

  async reprocess(entry: EntryRef, options?: RequestOptions): Promise<JobReceipt> {
    const entry_id = await entryIdOf(this.context, entry, options);
    return this.context.ops.entriesReprocess({ pathParams: { entry_id } }, options);
  }

  async restore(entry: string, options?: RequestOptions): Promise<Entry> {
    return this.context.ops.entriesRestore({ pathParams: { entry_id: entry } }, options);
  }

  /** Erases the Entry for good, live or trashed. Requires owner and `knowledge:manage`. */
  async purge(entry: EntryRef, options?: RequestOptions): Promise<JobReceipt> {
    const entry_id = await entryIdOf(this.context, entry, options);
    return this.context.ops.entriesPurge({ pathParams: { entry_id } }, options);
  }

  /**
   * Erases what is in a Space's trash, at most 100 Entries a call: while `has_more` is true, call again.
   * `deleteBatchId` erases only what one delete removed. Requires owner and `knowledge:manage`.
   */
  async purgeTrash(options?: SpaceOption & { readonly deleteBatchId?: string }): Promise<PurgeTrashReceipt> {
    const { deleteBatchId, ...rest } = options ?? {};
    const space_id = await this.context.spaceId(spaceOf(rest));
    return this.context.ops.trashPurge(
      { pathParams: { space_id }, body: defined({ delete_batch_id: deleteBatchId }) },
      requestOptions(rest),
    );
  }

  /** Brings in something without a path: a URL, or text. Follow the receipt's `job_id`. */
  async ingest(body: IngestRequest, options?: SpaceOption): Promise<IngestReceipt> {
    const space_id = await this.context.spaceId(spaceOf(options));
    return this.context.ops.ingestIngest({ pathParams: { space_id }, body }, requestOptions(options));
  }
}

export interface ConversationAddOptions extends SpaceOption {
  /** Your id for the conversation. Batches with the same id are one conversation. */
  readonly sessionId: string;
  readonly title?: string | undefined;
  readonly metadata?: Metadata | undefined;
  /** Replace API keys, tokens and passwords in the messages before they are stored. */
  readonly redactSecrets?: boolean | undefined;
  /** What to distill and what to leave out, in natural language. */
  readonly memoryInstructions?: string | undefined;
  /** Store the conversation without distilling memories from it. */
  readonly memoryExclude?: boolean | undefined;
  /** The language to write the distilled memories in, such as `en`, `zh-CN` or `pt-BR`. Defaults to the conversation's own. */
  readonly memoryOutputLanguage?: string | undefined;
  /** Hold the response up to this many seconds (at most 10) while the batch is processed. */
  readonly waitSeconds?: number | undefined;
  /**
   * Hold the response up to this many seconds (at most 30) until the batch is distilled: the receipt then carries
   * `memory_changes`, the memories it added, updated or left unchanged. When distillation takes longer the receipt has
   * `memory.state: "pending"`; read the changes later with `mb.entries.memoryChanges(receipt.entry_id)`. Takes
   * precedence over `waitSeconds`.
   */
  readonly waitForMemoriesSeconds?: number | undefined;
}

/** Chat history in, memories out. */
export class ConversationsResource {
  constructor(private readonly context: ClientContext) {}

  /**
   * Stores a batch of chat messages as one Entry; memories are distilled from it afterwards. `messages` are
   * `{ role, content }` the way chat APIs write them. Follow the receipt's `job_id` with `mb.jobs.wait`, then list
   * what was learned with `mb.memories.list({ entry: receipt.entry_id })`. The same as
   * `mb.entries.ingest({ kind: "conversation", ... })`. Sending a batch identical to one this key already stored in the Space
   * returns the stored Entry's receipt with `deduplicated: true` instead of a second Entry; `idempotencyKey` is still
   * checked first.
   */
  async add(messages: readonly ConversationMessage[], options: ConversationAddOptions): Promise<IngestReceipt> {
    const {
      sessionId, title, metadata, redactSecrets, memoryInstructions, memoryExclude, memoryOutputLanguage, waitSeconds, waitForMemoriesSeconds, ...rest
    } = options;
    const space_id = await this.context.spaceId(spaceOf(rest));
    const body: IngestConversation = {
      kind: "conversation",
      session_id: sessionId,
      messages: [...messages],
      ...defined({
        title,
        metadata,
        redact_secrets: redactSecrets,
        memory_instructions: memoryInstructions,
        memory_exclude: memoryExclude,
        memory_output_language: memoryOutputLanguage,
      }),
    };
    const request = requestOptions(rest);
    const prefer = waitForMemoriesSeconds !== undefined ? `wait=${waitForMemoriesSeconds}; for=memories`
      : waitSeconds !== undefined ? `wait=${waitSeconds}` : undefined;
    const headers = prefer === undefined ? request.headers : { Prefer: prefer, ...request.headers };
    return this.context.ops.ingestIngest({ pathParams: { space_id }, body }, { ...request, ...defined({ headers }) });
  }
}

export class VersionsResource {
  constructor(private readonly context: ClientContext) {}

  list(entry: EntryRef, options?: ListOptions): Paginator<Version> {
    let entry_id: Promise<string> | undefined;
    return new Paginator(async (cursor) => {
      entry_id ??= entryIdOf(this.context, entry, withoutLimit(options));
      return this.context.ops.entriesListVersions(
        { pathParams: { entry_id: await entry_id }, query: pageQuery(options?.limit, cursor) },
        withoutLimit(options),
      );
    });
  }

  async get(entry: EntryRef, versionId: string, options?: RequestOptions): Promise<Version> {
    const entry_id = await entryIdOf(this.context, entry, options);
    return this.context.ops.entriesReadVersion({ pathParams: { entry_id, version_id: versionId } }, options);
  }

  /** Compares two versions; `to` defaults to the latest. Text files compare bytes, anything else its extracted text. */
  async diff(entry: EntryRef, from: string, options?: RequestOptions & { readonly to?: string }): Promise<VersionDiff> {
    const entry_id = await entryIdOf(this.context, entry, options);
    const { to, ...rest } = options ?? {};
    return this.context.ops.entriesDiff({ pathParams: { entry_id }, query: defined({ from, to }) }, rest);
  }

  /**
   * Not live yet (x-mirabase-stage: planned): calls fail, and the operation may change before it ships.
   * The Entries copied from this one that you can see, newest first.
   */
  copies(entry: EntryRef, options?: ListOptions): Paginator<EntryCopy> {
    let entry_id: Promise<string> | undefined;
    const { limit, ...rest } = options ?? {};
    return new Paginator(async (cursor) => {
      entry_id ??= entryIdOf(this.context, entry, withoutLimit(options));
      return this.context.ops.entriesListCopies(
        { pathParams: { entry_id: await entry_id }, query: pageQuery(limit, cursor) },
        rest,
      );
    });
  }

  /** Where the Entry came from (created, copied, merged from a branch) and one page of how each version came about. */
  async lineage(entry: EntryRef, options?: ListOptions & { readonly cursor?: string }): Promise<Lineage> {
    const entry_id = await entryIdOf(this.context, entry, withoutLimit(options));
    const { cursor, limit, ...rest } = options ?? {};
    return this.context.ops.entriesLineage({ pathParams: { entry_id }, query: pageQuery(limit, cursor) }, rest);
  }

  /** At most 120 characters. */
  async setMessage(entry: EntryRef, versionId: string, message: string, options?: RequestOptions): Promise<Version> {
    const entry_id = await entryIdOf(this.context, entry, options);
    return this.context.ops.entriesUpdateVersionMessage(
      { pathParams: { entry_id, version_id: versionId }, body: { message } },
      { ...options, repeatable: true },
    );
  }

  /** Makes an old version the latest by writing a new one. `ifMatch` guards against overwriting a fix. */
  async revert(
    entry: EntryRef,
    versionId: string,
    options?: RequestOptions & { readonly ifMatch?: string },
  ): Promise<Entry> {
    const entry_id = await entryIdOf(this.context, entry, options);
    const { ifMatch, ...rest } = options ?? {};
    return this.context.ops.entriesRevert(
      {
        pathParams: { entry_id },
        headers: defined({ "If-Match": ifMatch }),
        body: { version_id: versionId },
      },
      rest,
    );
  }
}

export interface TreeListOptions extends ListOptions, SpaceAlias {
  readonly recursive?: boolean;
  /** A branch id or the name of an active branch. Without it the request reads main. */
  readonly branch?: string;
  /** A snapshot id or name: list the tree as that snapshot recorded it. Not with `branch`. */
  readonly snapshot?: string;
  /**
   * An earlier moment within the last 90 days: list the tree as it was then, rebuilt from the change history. Files
   * carry the version they had; `as_of.complete` on the page says whether every file could be placed. Not with
   * `branch` or `snapshot`.
   */
  readonly asOf?: string | Date;
}

export interface TreeWriteOptions extends SpaceOption {
  /** A branch id or the name of an active branch. Without it the request acts on main. */
  readonly branch?: string;
}

export interface TreeResource {
  /** Lists a directory, by default the root. `recursive` walks everything under it. */
  (path?: string, options?: TreeListOptions): Paginator<TreeNode>;
  /** Every node plus the cursor to start `mb.changes.watch` from, with no gap between the two. */
  snapshot(path?: string, options?: TreeListOptions): Promise<{ nodes: TreeNode[]; changesCursor: string }>;
  mkdir(path: string, options?: TreeWriteOptions): Promise<TreeOperationsResponse>;
  /** Moves or renames. `to` is the complete new path; an occupied `to` is 409 `path_conflict`. */
  move(from: string, to: string, options?: TreeWriteOptions): Promise<TreeOperationsResponse>;
  delete(
    path: string,
    options?: TreeWriteOptions & { readonly recursive?: boolean },
  ): Promise<TreeOperationsResponse>;
  /** Restores one file by `path`, or everything a request deleted by `delete_batch_id`. */
  restore(
    target: { readonly path: string } | { readonly delete_batch_id: string },
    options?: SpaceOption,
  ): Promise<TreeOperationsResponse>;
  /** Several operations, all or none, in order. `symlink` and `chmod` need a `branch`. */
  apply(operations: readonly TreeOperation[], options?: TreeWriteOptions): Promise<TreeOperationsResponse>;
  /**
   * One `move`, `copy`, recursive `delete` or `restore` by `delete_batch_id`, with `Prefer: respond-async`: over
   * the synchronous limit it runs as a job and the result is a `JobReceipt` (follow it with `jobs.get`), under the
   * limit it runs right away. Main only.
   */
  start(operation: TreeOperation, options?: SpaceOption): Promise<TreeOperationsResponse | JobReceipt>;
}

export function createTree(context: ClientContext): TreeResource {
  const pageOf = async (path: string | undefined, options: TreeListOptions | undefined, cursor?: string) => {
    const { space: _space, spaceId: _spaceId, recursive, branch, snapshot, asOf, ...rest } = options ?? {};
    const space = spaceOf(options);
    const space_id = await context.spaceId(space);
    return context.ops.treeList(
      {
        pathParams: { space_id },
        query: {
          ...pageQuery(rest.limit, cursor),
          ...defined({ path, recursive, branch, snapshot, as_of: asOf instanceof Date ? asOf.toISOString() : asOf }),
        },
      },
      withoutLimit(rest),
    );
  };
  const apply: TreeResource["apply"] = async (operations, options) => {
    const space_id = await context.spaceId(spaceOf(options));
    const { branch, ...rest } = options ?? {};
    const done = await context.ops.treeOperations(
      { pathParams: { space_id }, query: defined({ branch }), body: { operations: [...operations] } },
      requestOptions(rest),
    );
    // Without `Prefer: respond-async` the answer is never a job.
    return done as TreeOperationsResponse;
  };
  const start: TreeResource["start"] = async (operation, options) => {
    const space_id = await context.spaceId(spaceOf(options));
    const request = requestOptions(options);
    return context.ops.treeOperations(
      { pathParams: { space_id }, body: { operations: [operation] } },
      { ...request, headers: { Prefer: "respond-async", ...request.headers } },
    );
  };
  const list = (path?: string, options?: TreeListOptions) =>
    new Paginator<TreeNode>((cursor) => pageOf(path, options, cursor));
  return Object.assign(list, {
    snapshot: async (path?: string, options?: TreeListOptions) => {
      const first = await pageOf(path, options);
      const nodes = [...first.data];
      const seen = new Set<string>();
      for (let cursor = first.next_cursor; cursor !== undefined; ) {
        recordCursor(seen, cursor);
        const page = await pageOf(path, options, cursor);
        nodes.push(...page.data);
        cursor = page.next_cursor;
      }
      return { nodes, changesCursor: first.changes_cursor };
    },
    apply,
    start,
    mkdir: (path: string, options?: TreeWriteOptions) => apply([{ op: "mkdir", path }], options),
    move: (from: string, to: string, options?: TreeWriteOptions) => apply([{ op: "move", from, to }], options),
    delete: (path: string, options?: TreeWriteOptions & { readonly recursive?: boolean }) => {
      const { recursive, ...rest } = options ?? {};
      return apply([{ op: "delete", path, ...defined({ recursive }) }], rest);
    },
    restore: (target: { readonly path: string } | { readonly delete_batch_id: string }, options?: SpaceOption) =>
      apply([{ op: "restore", ...target }], options),
  });
}

export class SpacesResource {
  constructor(private readonly context: ClientContext) {}

  readonly members = {
    list: (options?: ListOptions & SpaceAlias): Paginator<SpaceMember> =>
      new Paginator(async (cursor) => {
        const space_id = await this.context.spaceId(spaceOf(options));
        const { space: _space, spaceId: _spaceId, ...rest } = options ?? {};
        return this.context.ops.spacesListMembers(
          { pathParams: { space_id }, query: pageQuery(rest.limit, cursor) },
          withoutLimit(rest),
        );
      }),
    set: async (principalId: string, body: SetSpaceMemberRequest, options?: SpaceOption): Promise<SpaceMember> => {
      const space_id = await this.context.spaceId(spaceOf(options));
      return this.context.ops.spacesSetMember(
        { pathParams: { space_id, principal_id: principalId }, body },
        requestOptions(options),
      );
    },
    remove: async (principalId: string, options?: SpaceOption): Promise<void> => {
      const space_id = await this.context.spaceId(spaceOf(options));
      await this.context.ops.spacesRemoveMember(
        { pathParams: { space_id, principal_id: principalId } },
        requestOptions(options),
      );
    },
  };

  /**
   * Processing progress of a Space: counts by stage, the rate at which Entries become searchable, an estimate of the
   * time left, and whether work waits for a free worker. Counts only Entries the key can see.
   */
  async processing(options?: SpaceOption): Promise<SpaceProcessing> {
    const space_id = await this.context.spaceId(spaceOf(options));
    return this.context.ops.spacesProcessing({ pathParams: { space_id } }, requestOptions(options));
  }

  /**
   * Polls the Space's processing until every Entry in it is searchable (`until: "searchable"`, the default) or
   * finished (`until: "ready"`), and returns the last summary. Failed Entries count as finished: read
   * `counts.failed`. `onProgress` gets every summary it reads, for a progress bar. Throws `MirabaseError` with code
   * `wait_timeout` when the time runs out; processing continues.
   */
  async waitUntil(options: ProcessingWaitOptions<SpaceProcessing> & SpaceAlias = {}): Promise<SpaceProcessing> {
    const space_id = await this.context.spaceId(spaceOf(options));
    const until = options.until ?? "searchable";
    return pollProcessing(this.context, options, `Space ${space_id}`, "Spaces_processing",
      () => this.context.ops.spacesProcessing({ pathParams: { space_id } }, withoutWait(options)),
      ({ counts }) => counts.queued + counts.processing === 0 && (until === "searchable" || counts.searchable === 0));
  }

  list(options?: ListOptions): Paginator<Space> {
    return new Paginator((cursor) =>
      this.context.ops.spacesList({ query: pageQuery(options?.limit, cursor) }, withoutLimit(options)),
    );
  }

  /**
   * The Space you gave this `external_id` (your own id for it, such as your user id), or `undefined` when there is
   * none or you cannot see it.
   */
  async findByExternalId(externalId: string, options?: RequestOptions): Promise<Space | undefined> {
    const page = await this.context.ops.spacesList({ query: { external_id: externalId } }, options);
    return page.data[0];
  }

  /**
   * The Space that carries your own id for it (such as your user id), created when there is none. `name` and
   * `description` are used only when it is created. Calling it again is safe, so one call before the first write for
   * a new end user is enough. Creating needs `knowledge:manage`. Anywhere a Space id goes, `ext:<externalId>` names
   * the same Space.
   */
  ensure(
    externalId: string,
    options?: RequestOptions & { readonly name?: string | undefined; readonly description?: string | undefined },
  ): Promise<Space> {
    const { name, description, ...rest } = options ?? {};
    const body = defined({ name, description });
    return this.context.ops.spacesEnsure(
      { pathParams: { space_id: `ext:${externalId}` }, ...(Object.keys(body).length === 0 ? {} : { body }) },
      { ...rest, repeatable: true },
    );
  }

  /** The Space used when a call names none. */
  async default(options?: RequestOptions): Promise<Space> {
    return this.get(await this.context.spaceId(undefined), options);
  }

  get(spaceId: string, options?: RequestOptions): Promise<Space> {
    return this.context.ops.spacesRead({ pathParams: { space_id: spaceId } }, options);
  }

  create(body: CreateSpaceRequest, options?: RequestOptions): Promise<Space> {
    return this.context.ops.spacesCreate({ body }, options);
  }

  update(spaceId: string, body: UpdateSpaceRequest, options?: RequestOptions): Promise<Space> {
    return this.context.ops.spacesUpdate({ pathParams: { space_id: spaceId }, body }, options);
  }

  /**
   * Deletes a Space and everything in it. It cannot be undone. The Space is gone at once and its
   * content is erased in the background; `entries` says how many Entries it held. Owner only, never
   * the default Space, and not while a job runs in the Space (409 `job_in_flight`).
   */
  delete(spaceId: string, options?: RequestOptions): Promise<SpaceDeletion> {
    return this.context.ops.spacesDelete({ pathParams: { space_id: spaceId } }, options);
  }
}

export class KeysResource {
  constructor(private readonly context: ClientContext) {}

  list(options?: ListOptions): Paginator<ApiKey> {
    return new Paginator((cursor) =>
      this.context.ops.apiKeysList({ query: pageQuery(options?.limit, cursor) }, withoutLimit(options)),
    );
  }

  /** The `token` appears once. An idempotent replay leaves it out, because it is never stored. */
  create(body: CreateApiKeyRequest, options?: RequestOptions): Promise<IssuedApiKey> {
    return this.context.ops.apiKeysCreate({ body }, options);
  }

  get(keyId: string, options?: RequestOptions): Promise<ApiKey> {
    return this.context.ops.apiKeysRead({ pathParams: { key_id: keyId } }, options);
  }

  /** Repeating it returns the same revoked key. */
  revoke(keyId: string, options?: RequestOptions): Promise<ApiKey> {
    return this.context.ops.apiKeysRevoke({ pathParams: { key_id: keyId } }, { ...options, repeatable: true });
  }

  /** Revokes the key and issues a replacement at once. A key cannot rotate itself. */
  rotate(keyId: string, options?: RequestOptions): Promise<IssuedApiKey> {
    return this.context.ops.apiKeysRotate({ pathParams: { key_id: keyId } }, options);
  }

  /**
   * Returns a live key's token again, to add the same key to another client. Only for keys with `revealable: true`;
   * every call is audited and counts against an hourly limit. Keep the token out of logs.
   */
  reveal(keyId: string, options?: RequestOptions): Promise<RevealedApiKey> {
    return this.context.ops.apiKeysReveal({ pathParams: { key_id: keyId } }, options);
  }
}

export class PrincipalsResource {
  constructor(private readonly context: ClientContext) {}

  list(options?: ListOptions): Paginator<Principal> {
    return new Paginator((cursor) =>
      this.context.ops.principalsList({ query: pageQuery(options?.limit, cursor) }, withoutLimit(options)),
    );
  }

  create(body: CreatePrincipalRequest, options?: RequestOptions): Promise<Principal> {
    return this.context.ops.principalsCreate({ body }, options);
  }

  get(principalId: string, options?: RequestOptions): Promise<Principal> {
    return this.context.ops.principalsRead({ pathParams: { principal_id: principalId } }, options);
  }

  /** Replaces the principal's capabilities. */
  update(principalId: string, capabilities: string[], options?: RequestOptions): Promise<Principal> {
    return this.context.ops.principalsUpdate(
      { pathParams: { principal_id: principalId }, body: { grant_capabilities: capabilities as never } },
      options,
    );
  }
}

export class AuditResource {
  constructor(private readonly context: ClientContext) {}

  /** Newest first. On a pinned client, the events of its Space (`spaces: "all"` lifts the pin). */
  events(
    options?: ListOptions &
      SpaceFilterOption & {
        readonly keyId?: string;
        readonly actorId?: string;
      },
  ): Paginator<AuditEvent> {
    const { space: _space, spaceId: _spaceId, spaces, keyId, actorId, ...rest } = options ?? {};
    const space = spaceOf(options);
    const space_id = spaceFilter({ space, spaces }, this.context.pinnedSpace);
    const filters = defined({ space_id, key_id: keyId, actor_id: actorId });
    return new Paginator((cursor) =>
      this.context.ops.auditEvents({ query: { ...pageQuery(rest.limit, cursor), ...filters } }, withoutLimit(rest)),
    );
  }
}

/**
 * Request logs and retrieval traces require a key without Space or metadata restrictions.
 * `list` and `get` require `tenant_admin` and `knowledge:manage`. Use `trace` to read your own retrievals.
 */
export class RequestLogsResource {
  constructor(private readonly context: ClientContext) {}

  /** Requests, newest first, kept for `retention_days` (14 by default). `route` is written as in the log: `POST /v2/retrieval/search`. */
  list(
    options?: ListOptions & {
      readonly statusClass?: "2xx" | "3xx" | "4xx" | "5xx";
      readonly route?: string;
      readonly keyId?: string;
      readonly errorCode?: string;
      readonly client?: RequestClient;
      /** `api_key` leaves out the console's own requests. */
      readonly auth?: "api_key" | "console" | "token";
      /** RFC 3339. */
      readonly since?: string;
      /** RFC 3339. */
      readonly until?: string;
      readonly requestId?: string;
      readonly traceId?: string;
    },
  ): Paginator<RequestLog> {
    const { statusClass, route, keyId, errorCode, client, auth, since, until, requestId, traceId, ...rest } = options ?? {};
    const filters = defined({
      status_class: statusClass, route, key_id: keyId, error_code: errorCode, client, auth, since, until,
      request_id: requestId, trace_id: traceId,
    });
    return new Paginator((cursor) =>
      this.context.ops.requestLogsList({ query: { ...pageQuery(rest.limit, cursor), ...filters } }, withoutLimit(rest)),
    );
  }

  get(logId: string, options?: RequestOptions): Promise<RequestLog> {
    return this.context.ops.requestLogsGet({ pathParams: { log_id: logId } }, options);
  }

  /**
   * Read a search by `hits.traceId` or a context or answer by `pack_id`. Requires `knowledge:read`.
   * Reading another principal's trace also requires `tenant_admin` and `knowledge:manage`.
   */
  trace(traceId: string, options?: RequestOptions): Promise<RetrievalTrace> {
    return this.context.ops.requestLogsTrace({ pathParams: { trace_id: traceId } }, options);
  }
}

/**
 * Prepaid tokens, on deployments that sell them (elsewhere these calls get 404). Needs a key of a `tenant_admin` with
 * no Space or metadata restrictions. Tokens are bought in the console.
 */
export class BillingResource {
  constructor(private readonly context: ClientContext) {}

  /** The balance (unexpired tokens, of which purchased and granted, reserved by calls in flight), the rate tier and the price sheet. */
  balance(options?: RequestOptions): Promise<BillingBalance> {
    return this.context.ops.billingBalance({}, options);
  }

  /** Every change of the balance, newest first: grants, purchases, debits with what they were for, refunds, expiries. */
  ledger(options?: ListOptions): Paginator<LedgerEntry> {
    const rest = options ?? {};
    return new Paginator((cursor) => this.context.ops.billingLedger({ query: pageQuery(rest.limit, cursor) }, withoutLimit(rest)));
  }

  /** The price sheet and the usage categories. Needs no credentials: estimate a request before sending it. */
  prices(options?: RequestOptions): Promise<PublicPriceSheet> {
    return this.context.ops.usageControlPrices(options);
  }

  /** The monthly budget, alert thresholds, low-balance threshold, email switch and alert webhook, with this month's usage. */
  controls(options?: RequestOptions): Promise<BillingControls> {
    return this.context.ops.usageControlControls({}, options);
  }

  /** Billing alerts, newest first. */
  alerts(options?: ListOptions & { readonly unacknowledged?: boolean }): Paginator<BillingAlert> {
    const { unacknowledged, ...rest } = options ?? {};
    return new Paginator((cursor) => this.context.ops.usageControlAlerts({
      query: { ...pageQuery(rest.limit, cursor), ...(unacknowledged === undefined ? {} : { unacknowledged }) },
    }, withoutLimit(rest)));
  }

  /** Marks one alert as read, or every alert when `alertId` is left out. */
  acknowledgeAlerts(alertId?: string, options?: RequestOptions): Promise<Acknowledged> {
    return alertId === undefined
      ? this.context.ops.usageControlAcknowledgeAll({}, options)
      : this.context.ops.usageControlAcknowledge({ pathParams: { alert_id: alertId } }, options);
  }

  /**
   * Tokens charged, grouped by any of `day`, `api_key`, `space`, `category`, `operation`, over up to 366 days (default the
   * last 30). The rows add up exactly to the ledger's usage entries.
   */
  usage(options: TokenUsageOptions & ListOptions = {}): Paginator<TokenUsageRow> {
    const { limit, ...rest } = options;
    return new Paginator((cursor) => this.context.ops.usageControlUsage({
      query: { ...tokenUsageQuery(rest), ...pageQuery(limit, cursor) },
    }, withoutLimit(rest)));
  }

  /** The first page with the totals of the whole query. */
  usagePage(options: TokenUsageOptions & { readonly limit?: number; readonly cursor?: string } = {}): Promise<TokenUsagePage> {
    return this.context.ops.usageControlUsage({ query: { ...tokenUsageQuery(options), ...pageQuery(options.limit, options.cursor) } });
  }

  /** The same rows as CSV text (at most 50,000). */
  exportUsage(options: TokenUsageOptions = {}, requestOptions?: RequestOptions): Promise<string> {
    return this.context.ops.usageControlExportUsage({ query: tokenUsageQuery(options) }, requestOptions);
  }
}

export interface TokenUsageOptions {
  readonly groupBy?: readonly ("day" | "api_key" | "space" | "category" | "operation")[];
  /** `YYYY-MM-DD` (UTC), inclusive. */
  readonly from?: string;
  readonly to?: string;
  readonly apiKeyId?: string;
  readonly spaceId?: string;
  readonly category?: "writes" | "retrieval" | "context" | "answers" | "model_stages" | "storage";
}

function tokenUsageQuery(options: TokenUsageOptions) {
  return defined({
    group_by: options.groupBy === undefined ? undefined : options.groupBy.join(","),
    from: options.from, to: options.to, api_key_id: options.apiKeyId, space_id: options.spaceId, category: options.category,
  });
}

/**
 * Proposals: an Agent in `proposal` mode changing a file it does not own. `submit` sends
 * `Prefer: handling=proposal`; a reviewer approves or rejects, the author can withdraw.
 */
export class ProposalsResource {
  constructor(private readonly context: ClientContext) {}

  /**
   * Writes the file like `files.write`, at most 16 MiB, with `Prefer: handling=proposal`. Where the write
   * would be 403 `proposal_required` the result is a `ProposalReceipt` (`applied: false`) and the file does
   * not change; on your own files and new files it is an ordinary `FileWrite`.
   */
  async submit(
    path: string,
    content: string | Uint8Array,
    options?: SpaceOption & { readonly contentType?: string; readonly ifMatch?: string },
  ): Promise<FileWrite | ProposalReceipt> {
    const space_id = await this.context.spaceId(spaceOf(options));
    const { contentType, ifMatch, ...rest } = options ?? {};
    const request = requestOptions(rest);
    const written = await this.context.ops.filesWrite(
      {
        pathParams: { space_id },
        query: { path },
        headers: defined({ "If-Match": ifMatch }),
        body: content,
        contentType: contentType ?? (typeof content === "string" ? "text/plain" : "application/octet-stream"),
      },
      { ...request, headers: { Prefer: "handling=proposal", ...request.headers } },
    );
    // Without `branch` the answer is never a branch write.
    return written as FileWrite | ProposalReceipt;
  }

  /** Proposals in the Space you can see, oldest first. `status` defaults to `open`. */
  list(
    options?: ListOptions & SpaceAlias & {
      readonly status?: ProposalStatus;
      readonly entryId?: string;
      readonly authorId?: string;
    },
  ): Paginator<Proposal> {
    const { space: _space, spaceId: _spaceId, status, entryId, authorId, ...rest } = options ?? {};
    const space = spaceOf(options);
    const filters = defined({ status, entry_id: entryId, author_id: authorId });
    return new Paginator(async (cursor) => {
      const space_id = await this.context.spaceId(space);
      return this.context.ops.proposalsList(
        { pathParams: { space_id }, query: { ...pageQuery(rest.limit, cursor), ...filters } },
        withoutLimit(rest),
      );
    });
  }

  /** Poll this to wait for a review: `status` leaves `open` once someone acts on it. */
  get(proposalId: string, options?: RequestOptions): Promise<Proposal> {
    return this.context.ops.proposalsRead({ pathParams: { proposal_id: proposalId } }, options);
  }

  /** Against `base` (default), the version it was made from, or the file's `latest`. */
  diff(proposalId: string, options?: RequestOptions & { readonly against?: "base" | "latest" }): Promise<VersionDiff> {
    const { against, ...rest } = options ?? {};
    return this.context.ops.proposalsDiff({ pathParams: { proposal_id: proposalId }, query: defined({ against }) }, rest);
  }

  /** Writes the proposed content as a new version. 409 `proposal_conflict` when the file moved on since. */
  approve(proposalId: string, options?: RequestOptions & { readonly message?: string }): Promise<Proposal> {
    const { message, ...rest } = options ?? {};
    return this.context.ops.proposalsApprove({ pathParams: { proposal_id: proposalId }, body: defined({ message }) }, rest);
  }

  reject(proposalId: string, options?: RequestOptions): Promise<Proposal> {
    return this.context.ops.proposalsReject({ pathParams: { proposal_id: proposalId }, body: {} }, options);
  }

  /** The author only. */
  withdraw(proposalId: string, options?: RequestOptions): Promise<Proposal> {
    return this.context.ops.proposalsWithdraw({ pathParams: { proposal_id: proposalId }, body: {} }, options);
  }
}

/**
 * Read-only pictures of a whole Space: every file's path and the version it had at one moment. Read one back with
 * `snapshot` on `mb.tree`, `mb.files.read`, `stat`, `stream` and `contentUrl`.
 */
export class SnapshotsResource {
  constructor(private readonly context: ClientContext) {}

  /**
   * Takes a snapshot now. Its `changes_cursor` continues `mb.changes` from the same moment. 409 `snapshot_name_taken`,
   * `too_many_snapshots` (100 per Space) and `snapshot_too_large` (10000 files) tell the refusals apart.
   */
  async create(name: string, options?: SpaceOption): Promise<Snapshot> {
    const space_id = await this.context.spaceId(spaceOf(options));
    return this.context.ops.snapshotsCreate({ pathParams: { space_id }, body: { name } }, requestOptions(options));
  }

  /** Newest first. */
  list(options?: ListOptions & SpaceAlias): Paginator<Snapshot> {
    const { space: _space, spaceId: _spaceId, ...rest } = options ?? {};
    const space = spaceOf(options);
    return new Paginator(async (cursor) => {
      const space_id = await this.context.spaceId(space);
      return this.context.ops.snapshotsList(
        { pathParams: { space_id }, query: pageQuery(rest.limit, cursor) },
        withoutLimit(rest),
      );
    });
  }

  get(snapshotId: string, options?: RequestOptions): Promise<Snapshot> {
    return this.context.ops.snapshotsRead({ pathParams: { snapshot_id: snapshotId } }, options);
  }

  /** Its creator or the Space owner. The versions it pinned stay. */
  async delete(snapshotId: string, options?: RequestOptions): Promise<void> {
    await this.context.ops.snapshotsDelete({ pathParams: { snapshot_id: snapshotId } }, options);
  }
}

/**
 * Subscriptions that push a Space's changes to your HTTPS endpoint (Space owner, `knowledge:manage`). Check each
 * request with `verifyWebhookSignature` or `parseWebhook`, and dedupe on `delivery_id`.
 */
export class WebhooksResource {
  constructor(private readonly context: ClientContext) {}

  /**
   * The `secret` is in this response only. A replay of the same `Idempotency-Key` (including an automatic retry after
   * a lost response) omits it: call `rotateSecret` when it is missing.
   */
  async create(body: CreateWebhookRequest, options?: SpaceOption): Promise<CreatedWebhook> {
    const space_id = await this.context.spaceId(spaceOf(options));
    return this.context.ops.webhooksCreate({ pathParams: { space_id }, body }, requestOptions(options));
  }

  /** Newest first. */
  list(options?: ListOptions & SpaceAlias): Paginator<Webhook> {
    const { space: _space, spaceId: _spaceId, ...rest } = options ?? {};
    const space = spaceOf(options);
    return new Paginator(async (cursor) => {
      const space_id = await this.context.spaceId(space);
      return this.context.ops.webhooksList({ pathParams: { space_id }, query: pageQuery(rest.limit, cursor) }, withoutLimit(rest));
    });
  }

  get(webhookId: string, options?: RequestOptions): Promise<Webhook> {
    return this.context.ops.webhooksRead({ pathParams: { webhook_id: webhookId } }, options);
  }

  /** `{status: "active"}` reopens a disabled webhook; add `reset_cursor: true` after `cursor_expired`. */
  update(webhookId: string, body: UpdateWebhookRequest, options?: RequestOptions): Promise<Webhook> {
    return this.context.ops.webhooksUpdate({ pathParams: { webhook_id: webhookId }, body }, options);
  }

  async delete(webhookId: string, options?: RequestOptions): Promise<void> {
    await this.context.ops.webhooksDelete({ pathParams: { webhook_id: webhookId } }, options);
  }

  /** A new secret, effective at once. */
  rotateSecret(webhookId: string, options?: RequestOptions): Promise<RotatedWebhookSecret> {
    return this.context.ops.webhooksRotateSecret({ pathParams: { webhook_id: webhookId } }, options);
  }

  /** Attempts, newest first, kept 30 days. */
  deliveries(webhookId: string, options?: ListOptions): Paginator<WebhookDelivery> {
    return new Paginator((cursor) =>
      this.context.ops.webhooksDeliveries(
        { pathParams: { webhook_id: webhookId }, query: pageQuery(options?.limit, cursor) },
        withoutLimit(options),
      ),
    );
  }
}

/**
 * Space export and import. Both run as jobs: follow the receipt with `mb.jobs.get`. An exported archive imports back
 * with the same paths and media types, so snapshot, export and import into a new Space is how to copy a Space today.
 */
export class TransfersResource {
  constructor(private readonly context: ClientContext) {}

  /**
   * Exports the Space (or `path`, or a `snapshot`) as a tar archive. When the job succeeds, `result.archive` describes
   * it and `archiveUrl` signs a download, for 7 days. 409 `export_too_large` means export a `path` at a time.
   */
  async startExport(body: CreateExportRequest = {}, options?: SpaceOption): Promise<JobReceipt> {
    const space_id = await this.context.spaceId(spaceOf(options));
    return this.context.ops.transfersCreateExport({ pathParams: { space_id }, body }, requestOptions(options));
  }

  /**
   * Imports a tar or gzip-compressed tar that is already an Entry you can read (`source_entry_id`), under `path`.
   * Members that cannot be written are counted in `result.failed` and listed by index in `result.failures`.
   */
  async startImport(body: CreateImportRequest, options?: SpaceOption): Promise<JobReceipt> {
    const space_id = await this.context.spaceId(spaceOf(options));
    return this.context.ops.transfersCreateImport({ pathParams: { space_id }, body }, requestOptions(options));
  }

  /** A signed download of a finished export, valid `expiresIn` seconds (60 to 300, default 300). */
  archiveUrl(jobId: string, options?: RequestOptions & { readonly expiresIn?: number }): Promise<ArchiveUrl> {
    const { expiresIn, ...rest } = options ?? {};
    return this.context.ops.transfersArchiveUrl(
      { pathParams: { job_id: jobId }, query: defined({ expires_in: expiresIn }) },
      rest,
    );
  }

  /**
   * Not live yet (x-mirabase-stage: planned): calls fail, and the operation may change before it ships.
   * Copies this Space into a new Space you own.
   */
  async fork(body: CreateForkRequest, options?: SpaceOption): Promise<JobReceipt> {
    const space_id = await this.context.spaceId(spaceOf(options));
    return this.context.ops.transfersCreateFork({ pathParams: { space_id }, body }, requestOptions(options));
  }
}

export interface ProcessingWaitOptions<T> extends RequestOptions {
  /** `searchable` (the default): stop once search finds the content. `ready`: also wait for enrichment. */
  readonly until?: "searchable" | "ready" | undefined;
  /** Called with every status read, the first one included. */
  readonly onProgress?: ((status: T) => void) | undefined;
  /** Give up after this long. Default ten minutes. */
  readonly waitTimeoutMs?: number | undefined;
  /** Delay before the second poll; later polls back off to five seconds. Default one second. */
  readonly pollIntervalMs?: number | undefined;
}

function withoutWait<T>(options: ProcessingWaitOptions<T> & SpaceAlias): RequestOptions {
  const { until: _until, onProgress: _onProgress, waitTimeoutMs: _timeout, pollIntervalMs: _interval, ...rest } = options;
  const { space: _space, ...request } = rest as RequestOptions & SpaceAlias;
  return request;
}

async function pollProcessing<T>(
  context: ClientContext,
  options: ProcessingWaitOptions<T>,
  subject: string,
  operation: string,
  read: () => Promise<T>,
  settled: (status: T) => boolean,
): Promise<T> {
  const waitTimeoutMs = options.waitTimeoutMs ?? 600_000;
  const deadline = Date.now() + waitTimeoutMs;
  let delay = options.pollIntervalMs ?? 1000;
  for (;;) {
    const status = await read();
    options.onProgress?.(status);
    if (settled(status)) return status;
    const remaining = deadline - Date.now();
    if (remaining <= 0) {
      throw new MirabaseError({
        status: 0,
        code: "wait_timeout",
        message: `${subject} is still processing after ${String(waitTimeoutMs)} ms`,
        action: "wait_and_retry",
        retryable: true,
        operation,
      });
    }
    await context.http.wait(Math.min(delay, remaining), options.signal);
    delay = Math.min(delay * 1.5, 5000);
  }
}

export interface JobWaitOptions extends RequestOptions {
  /** Give up after this long. Default five minutes. */
  readonly waitTimeoutMs?: number | undefined;
  /** Delay before the second poll; later polls back off to five seconds. Default one second. */
  readonly pollIntervalMs?: number | undefined;
}

const SETTLED_JOB_STATUSES: ReadonlySet<string> = new Set(["succeeded", "failed", "cancelled"]);

export class JobsResource {
  constructor(private readonly context: ClientContext) {}

  /** A processing job, or a tree job (`tjb_`): tree operations, merges, exports and imports report `progress` and `result`. */
  get(jobId: string, options?: RequestOptions): Promise<Job> {
    return this.context.ops.jobsRead({ pathParams: { job_id: jobId } }, options);
  }

  /**
   * Polls a job until it is `succeeded`, `failed` or `cancelled`, and returns it. A failed job is returned, not
   * thrown: read `job.error`. A processing job (from `ingest` or `reprocess`) is `succeeded` only once its version is
   * indexed, so the content is searchable when this returns. Throws `MirabaseError` with code `wait_timeout` when the
   * time runs out; the job keeps running.
   */
  async wait(jobId: string, options: JobWaitOptions = {}): Promise<Job> {
    const { waitTimeoutMs = 300_000, pollIntervalMs = 1000, ...request } = options;
    const deadline = Date.now() + waitTimeoutMs;
    let delay = pollIntervalMs;
    for (;;) {
      const job = await this.get(jobId, request);
      if (SETTLED_JOB_STATUSES.has(job.status)) return job;
      const remaining = deadline - Date.now();
      if (remaining <= 0) {
        throw new MirabaseError({
          status: 0,
          code: "wait_timeout",
          message: `Job ${jobId} is still ${job.status} after ${String(waitTimeoutMs)} ms`,
          action: "wait_and_retry",
          retryable: true,
          jobId,
          operation: "Jobs_read",
        });
      }
      await this.context.http.wait(Math.min(delay, remaining), request.signal);
      delay = Math.min(delay * 1.5, 5000);
    }
  }

  /**
   * Stops a job and returns it as read afterwards. Safe to repeat: a finished job comes back unchanged. A queued job
   * ends at once; a running tree job stops before its next chunk, so poll it (`wait`). A cancelled job ends `failed`
   * with `error.code: "cancelled"` (a side stage of processing reports `cancelled`). Work already done stays done.
   * Needs `knowledge:write`.
   */
  cancel(jobId: string, options?: RequestOptions): Promise<Job> {
    return this.context.ops.jobsCancel({ pathParams: { job_id: jobId } }, options);
  }
}

export interface UsageSummary {
  readonly data: SpaceUsageFigure[];
  /** For an unrestricted `tenant_admin` key. */
  readonly tenant_totals?: UsageFigure[];
}

export interface UsageResource {
  /** Usage of every visible Space, all pages. */
  (options?: RequestOptions): Promise<UsageSummary>;
  /** The limits this deployment actually enforces. */
  limits(options?: RequestOptions): Promise<Limits>;
  /**
   * The account's processing queue: jobs waiting and running, whether processing is paused, and an estimate of how long
   * the due jobs need. Needs an unrestricted `tenant_admin` key.
   */
  queue(options?: RequestOptions): Promise<AccountQueue>;
}

export function createUsage(context: ClientContext): UsageResource {
  const summary = async (options?: RequestOptions): Promise<UsageSummary> => {
    const data: SpaceUsageFigure[] = [];
    const seen = new Set<string>();
    let totals: UsageFigure[] | undefined;
    let cursor: string | undefined;
    do {
      const page = await context.ops.usageUsage({ query: defined({ cursor }) }, options);
      data.push(...page.data);
      totals ??= page.tenant_totals;
      cursor = page.next_cursor;
      recordCursor(seen, cursor);
    } while (cursor !== undefined);
    return totals === undefined ? { data } : { data, tenant_totals: totals };
  };
  return Object.assign(summary, {
    limits: (options?: RequestOptions) => context.ops.usageLimits({}, options),
    queue: (options?: RequestOptions) => context.ops.usageQueue({}, options),
  });
}
