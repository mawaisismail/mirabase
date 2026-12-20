import { type AnswerStream, createAnswerStream } from "./answer-stream.js";
import { type ClientContext, type SpaceFilterOption, type SpaceOption, spaceOf, type SpaceAlias } from "./context.js";
import { defined, requestOptions, spaceFilter } from "./context.js";
import { MirabaseConfigError } from "./errors.js";
import type { RelatedMemories } from "./generated/operations.js";
import { relatedMemories, type RelatedOptions } from "./memory-graph.js";
import type {
  Answer,
  AnswerRequest,
  Branch,
  BranchDiffItem,
  BranchObject,
  Checkpoint,
  CheckpointGit,
  ContextRequest,
  ContextResponse,
  CreateBranchRequest,
  ExplainSummary,
  CreateMemoryRequest,
  ForgetRequest,
  ForgetRequestUndoReceipt,
  Memory,
  MemoryForgetReceipt,
  MemoryProvenance,
  MemoryRestoreReceipt,
  MemoryScope,
  MemoryStatus,
  MemoryUndoReceipt,
  MergeRequest,
  MergeResult,
  JobReceipt,
  PendingProcessing,
  ReviewMemoryRequest,
  SearchHit,
  SearchMemory,
  SearchRequest,
  UpdateBranchRequest,
  UpdateMemoryRequest,
} from "./generated/operations.js";
import { operationMeta } from "./generated/operations.js";
import type { OperationDescriptor, RawResponse, RequestOptions } from "./http.js";
import { Paginator } from "./pagination.js";
import type { ListOptions } from "./resources.js";

/**
 * Which Spaces a retrieval call reads: a list of ids, or `"all"` for every Space the key can read. By default
 * the Space the client is pinned to (`mb.space(id)` or the `space` option), else every Space the key can read.
 */
export type RetrievalSpaces = string[] | "all";

/** `spaces` and its alias `spaceIds` (the REST field `space_ids`). Passing both with different values is an error. */
export interface RetrievalSpaceOptions {
  /** Read these Spaces. See {@link RetrievalSpaces} for the default. */
  readonly spaces?: RetrievalSpaces;
  /** Another spelling of `spaces`, as the REST field `space_ids` names it. */
  readonly spaceIds?: RetrievalSpaces;
}

export interface SearchOptions extends SpaceOption, RetrievalSpaceOptions, Omit<SearchRequest, "query" | "space_ids"> {}

/** What the response said about a search as a whole; on both {@link SearchHits} and {@link SearchMemories}. */
export interface SearchMeta {
  /** Identifies this search when you report a problem. */
  readonly traceId: string | undefined;
  /** True when part of the search failed or timed out, so the results may be incomplete. */
  readonly partial: boolean;
  /** With `explain: true`: how the search ran (terms, candidates per branch, reranking). Each hit has its own `explain`. */
  readonly explain: ExplainSummary | undefined;
  /**
   * Only when Entries in the searched Spaces are still being processed: their text may be missing from these results.
   * `GET /v2/spaces/{space_id}/processing` reports when they become searchable.
   */
  readonly pendingProcessing: PendingProcessing | undefined;
}

/**
 * What `mb.search` returns: the hits, best first, plus what the response said about the search as a whole. The extra
 * properties are left out of `JSON.stringify` and of a spread, like any array's.
 */
export type SearchHits = SearchHit[] & SearchMeta & {
  /**
   * Only with `output: "memories"`, where `mb.search` returns {@link SearchMemories} instead; kept for code that read
   * it from the hits.
   */
  readonly memories: SearchMemory[] | undefined;
};

/**
 * What `mb.search(query, { output: "memories" })` returns: the memory statements the hits stand for, best first, with
 * the same extra properties as {@link SearchHits}.
 */
export type SearchMemories = SearchMemory[] & SearchMeta;

export interface SearchResource {
  /** With `output: "memories"`: the memory statements, not passages. */
  (query: string, options: SearchOptions & { readonly output: "memories" }): Promise<SearchMemories>;
  (query: string, options?: SearchOptions): Promise<SearchHits>;
}

function sameSpaces(a: RetrievalSpaces, b: RetrievalSpaces): boolean {
  if (a === "all" || b === "all") return a === b;
  return a.length === b.length && a.every((id, index) => id === b[index]);
}

/** `spaces` or its alias `spaceIds`; throws `conflicting_spaces` when both are given and differ. */
function spacesOf(options: RetrievalSpaceOptions): RetrievalSpaces | undefined {
  const { spaces, spaceIds } = options;
  if (spaces !== undefined && spaceIds !== undefined && !sameSpaces(spaces, spaceIds)) {
    throw new MirabaseConfigError(
      "conflicting_spaces",
      '"spaces" and "spaceIds" name different Spaces. Pass one of them.',
      "fix_request",
    );
  }
  return spaces ?? spaceIds;
}

function splitRetrieval<T extends SpaceOption & RetrievalSpaceOptions>(
  options: T | undefined,
  pinnedSpace: string | undefined,
) {
  const {
    signal,
    timeoutMs,
    maxRetries,
    headers,
    idempotencyKey,
    onResponse,
    repeatable: _repeatable,
    space: _space,
    spaceId: _spaceId,
    spaces: _spaces,
    spaceIds: _spaceIds,
    ...body
  } = (options ?? {}) as T & RequestOptions;
  const space = spaceOf(options);
  const spaces = spacesOf(options ?? {});
  // One key per call, reused by every retry: the service charges a billable read (search, context, answer) once for a
  // key, API key, operation and body seen in the last 24 hours. A caller's own key, or header, wins.
  const given = Object.entries(headers ?? {}).find(([name]) => name.toLowerCase() === "idempotency-key")?.[1];
  const key = given ?? idempotencyKey ?? crypto.randomUUID();
  const request = defined({
    signal,
    timeoutMs,
    maxRetries,
    headers: { ...headers, "idempotency-key": key },
    idempotencyKey,
    onResponse,
  });
  // Spaces named by the caller come first (`spaces` before `space`), then the client's pinned Space; with none, the
  // field is omitted and the server searches all.
  const chosen = spaces ?? (space === undefined ? undefined : [space]) ?? (pinnedSpace === undefined ? undefined : [pinnedSpace]);
  const space_ids = chosen === "all" ? undefined : chosen;
  return { body, space_ids, request: { ...request, repeatable: true } as RequestOptions };
}

export function createSearch(context: ClientContext): SearchResource {
  /**
   * Finds passages by meaning across the files, knowledge and, with
   * `include: ["memory"]`, memories the key can read. A file written a moment ago is already found,
   * lexically, marked `freshness: "pending_index"`. `partial` on the result is true when the hits may be
   * incomplete. `explain: true` adds `explain` to each hit (which branches found it, its rank before and after
   * reranking, the terms it matched) and to the result; the hits and their order do not change.
   */
  const search = async (query: string, options?: SearchOptions): Promise<SearchHits | SearchMemories> => {
    const { body, space_ids, request } = splitRetrieval(options, context.pinnedSpace);
    const response = await context.ops.retrievalSearch(
      { body: { ...body, query, ...defined({ space_ids }) } as SearchRequest },
      request,
    );
    const meta = {
      traceId: { value: response.trace_id, enumerable: false },
      partial: { value: response.partial === true, enumerable: false },
      explain: { value: response.explain, enumerable: false },
      pendingProcessing: { value: response.pending_processing, enumerable: false },
    };
    // `output: "memories"` answers with memory statements and no hits: return them, not the empty hit list.
    if (options?.output === "memories") {
      return Object.defineProperties([...(response.memories ?? [])], meta) as SearchMemories;
    }
    return Object.defineProperties(response.data, {
      ...meta,
      memories: { value: response.memories, enumerable: false },
    }) as SearchHits;
  };
  return search as SearchResource;
}

export interface ContextOptions extends SpaceOption, RetrievalSpaceOptions, Omit<ContextRequest, "task" | "space_ids"> {}

export interface ContextResource {
  /**
   * Assembles the context for a task within a token budget. `route` explains which
   * sources were used and why.
   */
  (task: string, options?: ContextOptions): Promise<ContextResponse>;
  /** Reports which citations of a pack were actually used. */
  feedback(packId: string, usedCitationIds: string[], options?: RequestOptions): Promise<void>;
}

export function createContext(context: ClientContext): ContextResource {
  const build = async (task: string, options?: ContextOptions): Promise<ContextResponse> => {
    const { body, space_ids, request } = splitRetrieval(options, context.pinnedSpace);
    return context.ops.retrievalBuildContext(
      { body: { ...body, task, ...defined({ space_ids }) } as ContextRequest },
      request,
    );
  };
  return Object.assign(build, {
      feedback: (packId: string, usedCitationIds: string[], options?: RequestOptions) =>
      context.ops.retrievalContextFeedback(
        { pathParams: { pack_id: packId }, body: { used_citation_ids: usedCitationIds } },
        { ...options, repeatable: true },
      ),
  });
}

export interface AnswerOptions extends SpaceOption, RetrievalSpaceOptions, Omit<AnswerRequest, "question" | "space_ids" | "stream"> {
  /** `mb.answer` returns the whole answer. To read it as it is written, use `mb.answer.stream`. */
  readonly stream?: false;
}

export interface AnswerResource {
  /**
   * Answers a question from the evidence `context` would pick, citing it as `[cN]`; `citations` lists only what
   * the answer cites. Needs `knowledge:answer`. Retried like a read: the call carries one `Idempotency-Key` on every
   * attempt (pass `idempotencyKey` to choose it), and the service does not charge a repeat of it again. When you run
   * your own model, `context` is usually what you want.
   */
  (question: string, options?: AnswerOptions): Promise<Answer>;
  /**
   * The same answer, read as it is written: `for await` over the result yields `start`, `delta`, `replace` and
   * `final` events (see {@link AnswerEvent}), and a failure is thrown as `MirabaseError`. Takes what `mb.answer`
   * takes. Nothing is sent until the loop starts. Opening the stream is retried with the same `Idempotency-Key`; a
   * stream that has started is not retried, and a streamed answer is charged when it completes.
   */
  stream(question: string, options?: AnswerOptions): AnswerStream;
}

export function createAnswer(context: ClientContext): AnswerResource {
  const prepare = (question: string, options: AnswerOptions | undefined) => {
    if ((options as { stream?: unknown } | undefined)?.stream === true) {
      throw new MirabaseConfigError(
        "stream_not_supported",
        "mb.answer returns the whole answer. Use mb.answer.stream to stream it.",
        "use_answer_stream",
      );
    }
    const { body, space_ids, request } = splitRetrieval(options, context.pinnedSpace);
    const { stream: _stream, ...rest } = body as typeof body & { stream?: unknown };
    return { body: { ...rest, question, ...defined({ space_ids }) } as AnswerRequest, request };
  };
  /** 503 `answer_unavailable` and 502 `model_failed` are worth retrying later. */
  const answer = async (question: string, options?: AnswerOptions): Promise<Answer> => {
    const { body, request } = prepare(question, options);
    return context.ops.retrievalAnswer({ body }, request);
  };
  const stream = (question: string, options?: AnswerOptions): AnswerStream => {
    const { body, request } = prepare(question, options);
    const operation: OperationDescriptor = { ...operationMeta.Retrieval_answer, responseKind: "raw" };
    const open = (signal: AbortSignal) =>
      context.http.send(
        operation,
        { body: { ...body, stream: true }, headers: { accept: "text/event-stream" } },
        { ...request, signal },
      ) as Promise<RawResponse>;
    return createAnswerStream(open, operation, request.signal);
  };
  return Object.assign(answer, { stream });
}

/** Governed memory. */
export class MemoriesResource {
  constructor(private readonly context: ClientContext) {}

  /**
   * Newest first. `kind` keeps one kind (`preference`, `decision`, ...); `entry` keeps what came from one Entry,
   * such as the conversation you just ingested. On a pinned client, the memories of its Space, without account
   * memory (`spaces: "all"` lifts the pin).
   */
  list(
    options?: ListOptions &
      SpaceFilterOption & {
        readonly scope?: MemoryScope;
        readonly status?: MemoryStatus;
        readonly kind?: string;
        readonly entry?: string;
        /** Keep the memories whose text contains this: a literal match, not retrieval. */
        readonly q?: string;
        /**
         * An earlier moment within the last 90 days: the project and agent memories as they stood then (recorded by
         * then, with the status and the replacements known then). Forgotten memories never come back, and account
         * memories have no history.
         */
        readonly asOf?: string | Date;
      },
  ): Paginator<Memory> {
    const { scope, status, space: _space, spaceId: _spaceId, spaces, kind, entry, q, asOf, limit, ...rest } = options ?? {};
    const space = spaceOf(options);
    const space_id = spaceFilter({ space, spaces }, this.context.pinnedSpace);
    const as_of = asOf instanceof Date ? asOf.toISOString() : asOf;
    const filters = defined({ scope, status, space_id, kind, entry_id: entry, q, as_of, limit });
    return new Paginator((cursor) =>
      this.context.ops.memoriesList({ query: { ...filters, ...defined({ cursor }) } }, rest),
    );
  }

  /** `project` and `agent` scopes use the default Space unless `space_id` is set. */
  async create(body: CreateMemoryRequest, options?: RequestOptions): Promise<Memory> {
    const needsSpace = (body.scope === "project" || body.scope === "agent") && body.space_id === undefined;
    const resolved = needsSpace ? { ...body, space_id: await this.context.spaceId(undefined) } : body;
    return this.context.ops.memoriesCreate({ body: resolved }, options);
  }

  /** One memory. With `asOf`, as it stood at that moment (404 when it was not held then). */
  get(memoryId: string, options?: RequestOptions & { readonly asOf?: string | Date }): Promise<Memory> {
    const { asOf, ...rest } = options ?? {};
    const as_of = asOf instanceof Date ? asOf.toISOString() : asOf;
    return this.context.ops.memoriesRead({ pathParams: { memory_id: memoryId }, query: defined({ as_of }) }, rest);
  }

  update(memoryId: string, body: UpdateMemoryRequest, options?: RequestOptions): Promise<Memory> {
    return this.context.ops.memoriesUpdate({ pathParams: { memory_id: memoryId }, body }, options);
  }

  /**
   * Forgets a memory: hidden from every read and kept, so `restore` can bring it back. `mode: "erase"` removes it for
   * good instead. An account memory is always erased (`restorable: false`).
   */
  forget(
    memoryId: string,
    options?: RequestOptions & { readonly mode?: "forget" | "erase" },
  ): Promise<MemoryForgetReceipt> {
    const { mode, ...rest } = options ?? {};
    return this.context.ops.memoriesForget({ pathParams: { memory_id: memoryId }, query: defined({ mode }) }, rest);
  }

  /** Erases a memory for good, whether in effect or forgotten: `forget(id, { mode: "erase" })`. */
  erase(memoryId: string, options?: RequestOptions): Promise<MemoryForgetReceipt> {
    return this.forget(memoryId, { ...options, mode: "erase" });
  }

  /** Brings back a forgotten memory and what was forgotten with it. List them with `list({ status: "forgotten" })`. */
  restore(memoryId: string, options?: RequestOptions): Promise<MemoryRestoreReceipt> {
    return this.context.ops.memoriesRestore({ pathParams: { memory_id: memoryId } }, options);
  }

  /** Confirms or rejects a candidate memory. */
  review(memoryId: string, decision: ReviewMemoryRequest["decision"], options?: RequestOptions): Promise<Memory> {
    return this.context.ops.memoriesReview({ pathParams: { memory_id: memoryId }, body: { decision } }, options);
  }

  /** Writes a replacement and closes the old memory's validity. */
  correct(memoryId: string, text: string, options?: RequestOptions): Promise<Memory> {
    return this.context.ops.memoriesCorrect({ pathParams: { memory_id: memoryId }, body: { text } }, options);
  }

  undo(memoryId: string, options?: RequestOptions): Promise<MemoryUndoReceipt> {
    return this.context.ops.memoriesUndo({ pathParams: { memory_id: memoryId } }, options);
  }

  /** Where a memory came from. */
  provenance(memoryId: string, options?: RequestOptions): Promise<MemoryProvenance> {
    return this.context.ops.memoriesProvenance({ pathParams: { memory_id: memoryId } }, options);
  }

  /** The memories related to this one; on deployments with memory linking enabled (`memory-graph.ts`). */
  related(memoryId: string, options?: RelatedOptions): Promise<RelatedMemories> {
    return relatedMemories(this.context, memoryId, options);
  }

  /**
   * Requests to forget said in ingested conversations ("forget what I told you about X"), newest first, each with the
   * memories it retired. On a pinned client, the requests of its Space.
   */
  forgetRequests(options?: ListOptions & SpaceFilterOption): Paginator<ForgetRequest> {
    const { space: _space, spaceId: _spaceId, spaces, limit, ...rest } = options ?? {};
    const space = spaceOf(options);
    const space_id = spaceFilter({ space, spaces }, this.context.pinnedSpace);
    const filters = defined({ space_id, limit });
    return new Paginator((cursor) =>
      this.context.ops.forgetRequestsList({ query: { ...filters, ...defined({ cursor }) } }, rest),
    );
  }

  /** Undoes a request to forget: its memories come back and the request is withdrawn. Needs `memory:confirm`. */
  undoForgetRequest(requestId: string, options?: RequestOptions): Promise<ForgetRequestUndoReceipt> {
    return this.context.ops.forgetRequestsUndo({ pathParams: { request_id: requestId } }, options);
  }
}

/**
 * Copy-on-write branches over a Space. Reads check the branch first and fall through to main's latest.
 * Write into a branch with the `branch` option on `mb.files` and `mb.tree`, follow it with
 * `mb.changes.watch({ branch })`. Content on a branch is not parsed, indexed or turned into memories
 * until it is merged.
 */
export class BranchesResource {
  constructor(private readonly context: ClientContext) {}

  readonly checkpoints = {
    /** Newest first. */
    list: (branchId: string, options?: ListOptions & SpaceAlias): Paginator<Checkpoint> =>
      new Paginator(async (cursor) => {
        const { space: _space, spaceId: _spaceId, limit, ...rest } = options ?? {};
        const space = spaceOf(options);
        const space_id = await this.context.spaceId(space);
        return this.context.ops.branchesListCheckpoints(
          { pathParams: { space_id, branch_id: branchId }, query: defined({ limit, cursor }) },
          rest,
        );
      }),
    /** Saves the branch's own changes. `git` is stored and returned as sent. */
    create: async (
      branchId: string,
      name: string,
      options?: SpaceOption & { readonly git?: CheckpointGit },
    ): Promise<Checkpoint> => {
      const { git, ...rest } = options ?? {};
      const space_id = await this.context.spaceId(spaceOf(rest));
      return this.context.ops.branchesCreateCheckpoint(
        { pathParams: { space_id, branch_id: branchId }, body: { name, ...defined({ git }) } },
        requestOptions(rest),
      );
    },
  };

  /** Opaque blobs on a branch, such as Git bundles: never in `tree` or `changes`, never merged. */
  readonly objects = {
    /** Writing an object the branch already has is harmless. */
    put: async (
      branchId: string,
      sha256: string,
      content: Uint8Array,
      options?: SpaceOption & { readonly contentType?: string },
    ): Promise<BranchObject> => {
      const { contentType, ...rest } = options ?? {};
      const space_id = await this.context.spaceId(spaceOf(rest));
      return this.context.ops.branchesPutObject(
        {
          pathParams: { space_id, branch_id: branchId, sha256 },
          body: content,
          contentType: contentType ?? "application/octet-stream",
        },
        requestOptions(rest),
      );
    },
    /** The size in bytes. A missing object is 404 `object_not_found`. */
    head: async (branchId: string, sha256: string, options?: SpaceOption): Promise<number> => {
      const space_id = await this.context.spaceId(spaceOf(options));
      const response = await this.context.ops.branchesHeadObject(
        { pathParams: { space_id, branch_id: branchId, sha256 } },
        requestOptions(options),
      );
      return Number(response.headers.get("content-length") ?? 0);
    },
    /** Works on merged and abandoned branches until they are reclaimed. */
    get: async (branchId: string, sha256: string, options?: SpaceOption): Promise<Uint8Array> => {
      const space_id = await this.context.spaceId(spaceOf(options));
      const response = await this.context.ops.branchesGetObject(
        { pathParams: { space_id, branch_id: branchId, sha256 } },
        requestOptions(options),
      );
      return response.bytes();
    },
  };

  list(options?: ListOptions & SpaceAlias): Paginator<Branch> {
    return new Paginator(async (cursor) => {
      const { space: _space, spaceId: _spaceId, limit, ...rest } = options ?? {};
      const space = spaceOf(options);
      const space_id = await this.context.spaceId(space);
      return this.context.ops.branchesList({ pathParams: { space_id }, query: defined({ limit, cursor }) }, rest);
    });
  }

  /** 409 `branch_name_taken` and `branch_limit_reached` tell the two refusals apart. */
  async create(body: CreateBranchRequest, options?: SpaceOption): Promise<Branch> {
    const space_id = await this.context.spaceId(spaceOf(options));
    return this.context.ops.branchesCreate({ pathParams: { space_id }, body }, requestOptions(options));
  }

  /** `main_changed_paths` shows how far the main line has moved on. */
  async get(branchId: string, options?: SpaceOption): Promise<Branch> {
    const space_id = await this.context.spaceId(spaceOf(options));
    return this.context.ops.branchesRead({ pathParams: { space_id, branch_id: branchId } }, requestOptions(options));
  }

  /** Renames or renews. Setting `ttl_days` moves `expires_at` to now plus that many days. */
  async update(branchId: string, body: UpdateBranchRequest, options?: SpaceOption): Promise<Branch> {
    const space_id = await this.context.spaceId(spaceOf(options));
    return this.context.ops.branchesUpdate(
      { pathParams: { space_id, branch_id: branchId }, body },
      requestOptions(options),
    );
  }

  /** Stays readable for 7 days, then is reclaimed. Abandoning twice is fine; a merged branch is 409. */
  async abandon(branchId: string, options?: SpaceOption): Promise<Branch> {
    const space_id = await this.context.spaceId(spaceOf(options));
    return this.context.ops.branchesAbandon({ pathParams: { space_id, branch_id: branchId } }, requestOptions(options));
  }

  /** Returns to a checkpoint. Later checkpoints stay. Older `changes` cursors become 410: resync from `tree`. */
  async rollback(branchId: string, checkpointId: string, options?: SpaceOption): Promise<Branch> {
    const space_id = await this.context.spaceId(spaceOf(options));
    return this.context.ops.branchesRollback(
      { pathParams: { space_id, branch_id: branchId }, body: { checkpoint_id: checkpointId } },
      requestOptions(options),
    );
  }

  /** Paths this branch changed, text files with a unified diff. `path` narrows to a file or a directory. */
  diff(
    branchId: string,
    options?: ListOptions & SpaceAlias & { readonly path?: string },
  ): Paginator<BranchDiffItem> {
    return new Paginator(async (cursor) => {
      const { space: _space, spaceId: _spaceId, limit, path, ...rest } = options ?? {};
      const space = spaceOf(options);
      const space_id = await this.context.spaceId(space);
      return this.context.ops.branchesDiff(
        { pathParams: { space_id, branch_id: branchId }, query: defined({ path, limit, cursor }) },
        rest,
      );
    });
  }

  /**
   * Writes the branch into main, all paths or none. A conflict is 409 `merge_conflict` with the paths in
   * `error.conflicts` unless `on_conflict` says otherwise. `merged_items` and `skipped_items` have the
   * versions and the reasons.
   */
  async merge(branchId: string, body: MergeRequest, options?: SpaceOption): Promise<MergeResult> {
    const space_id = await this.context.spaceId(spaceOf(options));
    const merged = await this.context.ops.branchesMerge(
      { pathParams: { space_id, branch_id: branchId }, body },
      requestOptions(options),
    );
    // Without `Prefer: respond-async` the answer is never a job.
    return merged as MergeResult;
  }

  /**
   * `merge` with `Prefer: respond-async`: over 1000 paths it runs as a job and the result is a `JobReceipt`
   * (follow it with `jobs.get`); otherwise it merges right away.
   */
  async startMerge(branchId: string, body: MergeRequest, options?: SpaceOption): Promise<MergeResult | JobReceipt> {
    const space_id = await this.context.spaceId(spaceOf(options));
    const request = requestOptions(options);
    return this.context.ops.branchesMerge(
      { pathParams: { space_id, branch_id: branchId }, body },
      { ...request, headers: { Prefer: "respond-async", ...request.headers } },
    );
  }
}
