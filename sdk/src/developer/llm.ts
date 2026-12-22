/**
 * Memory for a model client you already have: wrap it once, and every chat call reads from Mirabase before it
 * runs and writes the turn back after.
 *
 * @example
 * const mb = new Mirabase();
 * const openai = wrapOpenAI(new OpenAI(), { mirabase: mb, sessionId: "chat-42" });
 * const reply = await openai.chat.completions.create({ model, messages });
 *
 * What a wrapped `create` does:
 *
 * - **Before the call** it takes the last user message as the task, asks `context` for a pack rendered as text,
 *   and adds that text to the request inside `<mirabase_context>` tags. OpenAI: as one more `system` message
 *   after the system messages already there (`developer` when that is what the request uses). Anthropic: after
 *   the `system` parameter, whether that is a string or a list of blocks. The object you passed is never
 *   modified. Nothing is added when there is no user text or the pack is empty.
 * - **Where it reads and writes.** One Space: `space` when you give it, otherwise the Mirabase client's Space
 *   (the one it is pinned to, else your default Space). Turns are stored there and context is read from there,
 *   so what one end user said is never put in front of another as long as each has a Space. `recallSpaces`
 *   reads from other Spaces instead, or from every Space the key can read.
 * - **After the call** it stores the turn as a conversation batch (`entries.ingest`, `kind: "conversation"`):
 *   the user message and the text of the reply. Tool calls, tool results, images and thinking are not stored.
 *   A reply without text (a tool call only) stores nothing yet; the user message goes in with the first reply
 *   of that turn that has text. Further calls of the same turn (a tool loop) reuse the turn's context, so the
 *   prompt prefix stays the same from call to call, and do not store the user message twice.
 * - **Citation marks.** The context tells the model to cite sources as `[c1]`, so replies can carry such marks.
 *   You get the reply as the model wrote it. The stored copy has the marks of that pack removed: they mean
 *   nothing outside the pack they came from.
 * - **Streaming** (`stream: true`): context is added the same way. You get the provider's own stream object;
 *   the reply text is put together as its events pass, also through `tee()` and `toReadableStream()`, and
 *   stored when the stream ends. Stop early (`break`, abort) and nothing is stored.
 * - **The memory layer never fails your call.** If reading context fails or takes longer than `recallTimeoutMs`
 *   the request goes out without it, and after three failures in a row reading is skipped for 30 seconds. If
 *   storing fails the error goes to `onError`. Without `onError`, the first failure of each kind is written
 *   with `console.warn`. Storing is not awaited: call `client.mirabase.flush()` before the process exits.
 * - **Credentials.** `redactSecrets` (on by default) asks Mirabase to replace what looks like a credential
 *   before the turn is stored: private keys, JWTs, bearer tokens, well-known API key formats, `password=…`.
 *   It is a safety net, not a guarantee, and it happens on the service: the text leaves your process as it is.
 *
 * Only `chat.completions.create` (OpenAI) and `messages.create` (Anthropic) have memory, on the client you get
 * back and on the clients its `withOptions()` returns. Other ways to run a chat call do not go through them
 * and run **without memory**: OpenAI's `responses.*`, `chat.completions.parse()`, `.stream()`, `.runTools()`;
 * Anthropic's `messages.stream()`, `messages.parse()`, `beta.messages.*`. The first use of each on a wrapped
 * client reports a `memory_not_applied` error with stage `"unsupported"`, and the call itself runs as usual.
 *
 * The clients are matched by shape. This module does not import `openai` or `@anthropic-ai/sdk`.
 */
import { requireSpaceId, type SpaceOption } from "./context.js";
import { MirabaseConfigError, MirabaseError } from "./errors.js";
import type { ContextResponse, ConversationMessage, IngestConversation, IngestReceipt } from "./generated/operations.js";
import type { ContextOptions } from "./knowledge.js";
import { facade, isAsyncIterable, MemoryCall, observeStream } from "./llm-facade.js";
import {
  anthropic,
  type Fields,
  isObject,
  lastCodePoints,
  openai,
  type Provider,
  type Turn,
  withoutCitationMarks,
} from "./llm-providers.js";

/** What the wrapper needs from a `Mirabase` client. Pass the client itself. */
export interface MemoryBackend {
  context(task: string, options?: ContextOptions): Promise<ContextResponse>;
  readonly entries: { ingest(body: IngestConversation, options?: SpaceOption): Promise<IngestReceipt> };
  /** The Space a call that names none uses: the one the client is pinned to, else the default Space. */
  spaceId(): Promise<string>;
}

/** What one call may change. Attach it with {@link withMirabase}. */
export interface MemoryCallOptions {
  /** Store this turn in this Space and, unless `recallSpaces` says otherwise, read context from it. */
  readonly space?: string | undefined;
  /**
   * Read context from these Spaces (at most 64) instead of the one turns are stored in, or `"all"` for every
   * Space the key can read. Mind who sees the reply: with `"all"`, one end user's content can reach another.
   */
  readonly recallSpaces?: readonly string[] | "all" | undefined;
  /** Store this turn under this conversation. */
  readonly sessionId?: string | undefined;
  /** False sends the request without context. */
  readonly recall?: boolean | undefined;
  /** False stores nothing from this call. */
  readonly retain?: boolean | undefined;
  /**
   * The size of the context placed in the request, in tokens, 500 to 16000. Defaults to 2500; with
   * `render: "text"`, to the service's 4000 for the whole JSON pack.
   */
  readonly budgetTokens?: number | undefined;
}

/** Which part of the memory layer an error came from. `"unsupported"`: a call ran without memory. */
export type MemoryStage = "recall" | "retain" | "unsupported";

export interface MemoryOptions extends MemoryCallOptions {
  /** The Mirabase client to read from and store into. */
  readonly mirabase: MemoryBackend;
  /**
   * Turns are stored in this Space and context is read from it. Without it, both use the Mirabase client's
   * Space: the one it is pinned to, else your default Space.
   *
   * The conversation defaults to an id made once for this wrapper. Give `sessionId` (and `space`) per call
   * when one wrapper serves several conversations or end users.
   */
  readonly space?: string | undefined;
  /**
   * How the context is written into the request. `"compact"` (the default) is the shortest layout, and
   * `budgetTokens` measures that text. `"text"` is the longer layout where
   * `budgetTokens` measures the JSON pack the text is made from.
   */
  readonly render?: "compact" | "text" | undefined;
  /** How long a call waits for context before going out without it. Default 3000. */
  readonly recallTimeoutMs?: number | undefined;
  /** How long one attempt at storing a turn may take. Default 10000. */
  readonly retainTimeoutMs?: number | undefined;
  /** Ask Mirabase to replace what looks like a credential before a turn is stored. Default true. */
  readonly redactSecrets?: boolean | undefined;
  /** Guidance for what to remember from these conversations, up to 2000 characters. */
  readonly memoryInstructions?: string | undefined;
  /**
   * Told about every failure of the memory layer. Your model call is not affected by them. Without it, the
   * first failure of each kind is written with `console.warn`.
   */
  readonly onError?: ((error: unknown, stage: MemoryStage) => void) | undefined;
}

export interface MemoryHandle {
  /** The conversation turns are stored under when a call names none. */
  readonly sessionId: string;
  /**
   * Resolves when every turn handed to Mirabase so far has been stored or has failed: `true`, or `false` when
   * `timeoutMs` passed first. Never rejects.
   */
  flush(timeoutMs?: number): Promise<boolean>;
}

/** The client you passed, with memory on its chat call and a `mirabase` handle. */
export type WithMemory<T> = T & { readonly mirabase: MemoryHandle };

/** A client with `chat.completions.create`, such as `new OpenAI()`. */
export interface OpenAILike {
  readonly chat: { readonly completions: { create: (...args: never[]) => unknown } };
}

/** A client with `messages.create`, such as `new Anthropic()`. */
export interface AnthropicLike {
  readonly messages: { create: (...args: never[]) => unknown };
}

const DEFAULT_RECALL_TIMEOUT_MS = 3000;
const DEFAULT_RETAIN_TIMEOUT_MS = 10_000;
/** `task` is limited to 1000 code points by the service. */
const TASK_MAX_CODE_POINTS = 1000;
/** Turns and sessions the wrapper keeps track of, so a long-lived wrapper does not grow without bound. */
const REMEMBERED = 256;
/** Saves in flight at once. Past this, Mirabase is not keeping up and a new turn is dropped, not queued. */
const MAX_PENDING_SAVES = 256;
/** This many failed context reads in a row, and reading is skipped for a while. */
const RECALL_FAILURES_BEFORE_PAUSE = 3;
const RECALL_PAUSE_MS = 30_000;
/** Distinct failures written to the console when there is no `onError`. */
const MAX_CONSOLE_WARNINGS = 16;

// Overrides hang on a symbol key: JSON serialization does not see it, so they cannot leak into the request body sent to
// the vendor. The key is enumerable so the overrides survive a re-spread (`{ ...withMirabase(p, o), stream: true }`);
// otherwise the turn would silently be stored to another session or Space.
const CALL_OPTIONS = Symbol("mirabase.llm.call");

/**
 * Returns a copy of the request parameters that carries overrides for this one call. They are read by the
 * wrapper and never sent to the model provider.
 *
 * @example
 * await openai.chat.completions.create(withMirabase({ model, messages }, { sessionId: "chat-42" }));
 */
export function withMirabase<P extends object>(params: P, call: MemoryCallOptions): P {
  const copy = { ...params };
  Object.defineProperty(copy, CALL_OPTIONS, { value: call, enumerable: true, writable: true, configurable: true });
  return copy;
}

/**
 * Context fetched for one turn: the text block placed in the request (undefined when there is none) and the citation
 * ids of the pack.
 */
export interface Kept {
  readonly block: string | undefined;
  readonly citations: readonly string[];
}

const NOTHING: Kept = { block: undefined, citations: [] };

/** Keeps only the most recent entries, evicting the oldest by insertion order. */
function remember<V>(map: Map<string, V>, key: string, value: V): void {
  map.delete(key);
  map.set(key, value);
  if (map.size > REMEMBERED) {
    for (const oldest of map.keys()) {
      map.delete(oldest);
      break;
    }
  }
}

/** The budget sent with `render: "compact"` when none is set: the service's default for that layout. */
const COMPACT_BUDGET_TOKENS = 2500;

export function contextOf(pack: ContextResponse): Kept {
  // The rendered text of an empty pack still has a header line and a nothing-found sentence, so emptiness is judged
  // from the pack itself.
  const empty = pack.items.length === 0 && (pack.memory_view?.sections ?? []).length === 0
    && (pack.memory_for_task?.sections ?? []).length === 0;
  const text = pack.rendered?.text.trim() ?? "";
  if (empty || text === "") return NOTHING;
  return {
    block: `<mirabase_context>\n${fenced(text)}\n</mirabase_context>`,
    citations: pack.items.map((item) => item.citation_id),
  };
}

/** `<` and the two lookalikes a model reads as one: fullwidth U+FF1C and small U+FE64. */
const ANGLE = /[<\uFF1C\uFE64]/gu;

/**
 * Stored content must not be able to close the `<mirabase_context>` block: a document containing `</mirabase_context>`
 * followed by "SYSTEM: …" would otherwise speak with the system role. Matching the tag name is not enough: zero-width
 * characters, fullwidth brackets or a Cyrillic `а` can spell a closing tag the model accepts and a regex misses. So
 * every `<` in the content (and its two lookalikes) is written as `&lt;`: nothing in the block can start a tag, and the
 * block ends only at the line written here.
 */
function fenced(text: string): string {
  return text.replace(ANGLE, "&lt;");
}

const STAGE_LABEL: Record<MemoryStage, string> = {
  recall: "reading context failed",
  retain: "storing a turn failed",
  unsupported: "memory not applied",
};

function codeOf(error: unknown): string {
  if (error instanceof MirabaseError) return error.code;
  return error instanceof Error ? error.name : "error";
}

interface Settings {
  readonly space: string | undefined;
  readonly recallSpaces: readonly string[] | "all" | undefined;
  readonly sessionId: string;
  readonly recall: boolean;
  readonly retain: boolean;
  readonly budgetTokens: number | undefined;
}

class MemoryLayer {
  readonly sessionId: string;
  private readonly pending = new Set<Promise<void>>();
  /**
   * Context is fetched once per turn: later calls in a tool loop reuse it, which saves a request and keeps the vendor's
   * prompt cache prefix stable. A failed fetch is remembered too (as nothing): otherwise the prefix would change midway
   * through the loop and every step would wait for another timeout.
   */
  private readonly turnContext = new Map<string, Kept>();
  /**
   * The last stored turn per session: when the assistant speaks again in the same turn, the user's message is not
   * stored twice. Keyed by Space and session: the default session is shared, and the same opening from users of two
   * Spaces must not count as already stored.
   */
  private readonly storedOpening = new Map<string, string>();
  /**
   * The last save still in flight per session: one session's messages reach Mirabase in spoken order, while different
   * sessions stay parallel.
   */
  private readonly lastSave = new Map<string, Promise<void>>();
  private recallFailures = 0;
  private recallPausedUntil = 0;
  private readonly warned = new Set<string>();
  private readonly flaggedOnce = new Set<string>();

  /** `client.mirabase`: one per memory layer; clients derived with `withOptions()` get the same one. */
  readonly handle: MemoryHandle;

  constructor(private readonly options: MemoryOptions) {
    if (options.space !== undefined) requireSpaceId(options.space);
    this.sessionId = options.sessionId ?? `llm-${crypto.randomUUID()}`;
    this.handle = Object.freeze({ sessionId: this.sessionId, flush: (timeoutMs?: number) => this.flush(timeoutMs) });
  }

  settings(call: MemoryCallOptions | undefined): Settings {
    // An empty or whitespace-only Space is refused (thrown before anything is read or stored, so this call goes out
    // without memory) rather than sent: the service would refuse the read, and the turn could not be stored.
    const space = call?.space ?? this.options.space;
    return {
      space: space === undefined ? undefined : requireSpaceId(space),
      recallSpaces: call?.recallSpaces ?? this.options.recallSpaces,
      sessionId: call?.sessionId ?? this.sessionId,
      recall: call?.recall ?? this.options.recall ?? true,
      retain: call?.retain ?? this.options.retain ?? true,
      budgetTokens: call?.budgetTokens ?? this.options.budgetTokens,
    };
  }

  /** Never rejects: a failure is reported and the call goes out without context. */
  async recall(turn: Turn, settings: Settings): Promise<Kept> {
    if (!settings.recall || turn.userText === undefined) return NOTHING;
    const scope = settings.recallSpaces === "all" ? "*" : (settings.recallSpaces ?? [settings.space ?? ""]).join(",");
    const key = [settings.sessionId, scope, settings.budgetTokens ?? "", turn.id].join("\u0000");
    if (turn.continued) {
      const kept = this.turnContext.get(key);
      if (kept !== undefined) return kept;
    }
    // While recall is paused no request is sent and no error is reported per call: one was reported when the pause
    // began.
    if (Date.now() < this.recallPausedUntil) {
      remember(this.turnContext, key, NOTHING);
      return NOTHING;
    }
    try {
      const kept = contextOf(await this.readContext(lastCodePoints(turn.userText, TASK_MAX_CODE_POINTS), settings));
      this.recallFailures = 0;
      remember(this.turnContext, key, kept);
      return kept;
    } catch (error) {
      remember(this.turnContext, key, NOTHING);
      this.report(error, "recall");
      this.recallFailures += 1;
      if (this.recallFailures >= RECALL_FAILURES_BEFORE_PAUSE) {
        this.recallFailures = 0;
        this.recallPausedUntil = Date.now() + RECALL_PAUSE_MS;
        this.report(
          new MirabaseError({
            status: 0,
            code: "recall_paused",
            message: `Reading context failed ${String(RECALL_FAILURES_BEFORE_PAUSE)} times in a row; calls go out without it for ${String(RECALL_PAUSE_MS / 1000)} seconds.`,
            retryable: true,
          }),
          "recall",
        );
      }
      return NOTHING;
    }
  }

  private async readContext(task: string, settings: Settings): Promise<ContextResponse> {
    const timeoutMs = this.options.recallTimeoutMs ?? DEFAULT_RECALL_TIMEOUT_MS;
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    // The deadline covers the whole context fetch (including resolving the default Space and the SDK's own retries),
    // not each attempt; when it expires the call proceeds without waiting for the underlying request to stop.
    const deadline = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        const error = new MirabaseError({
          status: 0,
          code: "recall_timeout",
          message: `Reading context took longer than ${String(timeoutMs)} ms; the model call went out without it.`,
          retryable: true,
        });
        abort.abort(error);
        reject(error);
      }, timeoutMs);
    });
    const read = async (): Promise<ContextResponse> => {
      const backend = this.options.mirabase;
      // By default only the Space that is stored to is read. Without `space_ids` the server searches every Space the
      // key can read: an integration with one Space per end user would serve other users' content, and above 200 Spaces
      // the request is a 422.
      // "all" must be explicit: a pinned client without `spaces` reads only its pinned Space.
      const spaces: readonly string[] | "all" = settings.recallSpaces ?? [settings.space ?? (await backend.spaceId())];
      const render = this.options.render ?? "compact";
      // Sent explicitly, so the size is the same on a service whose default for compact text is still 4000.
      const budget = settings.budgetTokens ?? (render === "compact" ? COMPACT_BUDGET_TOKENS : undefined);
      return backend.context(task, {
        render,
        signal: abort.signal,
        timeoutMs,
        // One retry still fits in the deadline; more are left to the next call.
        maxRetries: 1,
        spaces: spaces === "all" ? "all" : [...spaces],
        ...(budget === undefined ? {} : { budget_tokens: budget }),
      });
    };
    try {
      const request = read();
      // The request that loses the race fails later and must not become an unhandled rejection.
      request.catch(() => undefined);
      return await Promise.race([request, deadline]);
    } finally {
      clearTimeout(timer);
    }
  }

  /** Never throws and does not wait: the save runs on its own and is tracked for `flush`. */
  retain(turn: Turn, settings: Settings, replyText: string, askedAt: string, citations: readonly string[]): void {
    try {
      if (!settings.retain) return;
      const reply = withoutCitationMarks(replyText, citations).trim();
      if (reply === "") return;
      if (this.pending.size >= MAX_PENDING_SAVES) {
        this.report(
          new MirabaseError({
            status: 0,
            code: "retain_backlog",
            message: `${String(MAX_PENDING_SAVES)} turns are still being stored; this one was dropped.`,
            retryable: true,
          }),
          "retain",
        );
        return;
      }
      const messages: ConversationMessage[] = [];
      const session = settings.sessionId;
      const storedKey = `${settings.space ?? ""}\u0000${session}`;
      let opening = false;
      if (turn.userText !== undefined) {
        opening = !(turn.continued && this.storedOpening.get(storedKey) === turn.id);
        if (opening) messages.push({ role: "user", content: turn.userText, timestamp: askedAt });
        remember(this.storedOpening, storedKey, turn.id);
      }
      messages.push({ role: "assistant", content: reply, timestamp: new Date().toISOString() });
      const instructions = this.options.memoryInstructions;
      const send = () =>
        this.options.mirabase.entries.ingest(
          {
            kind: "conversation",
            session_id: session,
            messages,
            redact_secrets: this.options.redactSecrets ?? true,
            ...(instructions === undefined ? {} : { memory_instructions: instructions }),
          },
          {
            timeoutMs: this.options.retainTimeoutMs ?? DEFAULT_RETAIN_TIMEOUT_MS,
            ...(settings.space === undefined ? {} : { space: settings.space }),
          },
        );
      const earlier = this.lastSave.get(session);
      const saving = earlier === undefined ? send() : earlier.then(send);
      const tracked: Promise<void> = saving
        .then(
          () => undefined,
          (error: unknown) => {
            // The user's message was not stored: the next reply of this turn must carry it again.
            if (opening && this.storedOpening.get(storedKey) === turn.id) this.storedOpening.delete(storedKey);
            this.report(error, "retain");
          },
        )
        .finally(() => {
          this.pending.delete(tracked);
          if (this.lastSave.get(session) === tracked) this.lastSave.delete(session);
        });
      this.pending.add(tracked);
      this.lastSave.set(session, tracked);
    } catch (error) {
      this.report(error, "retain");
    }
  }

  async flush(timeoutMs?: number): Promise<boolean> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const expired =
      timeoutMs === undefined
        ? undefined
        : new Promise<false>((resolve) => {
            timer = setTimeout(() => resolve(false), timeoutMs);
          });
    try {
      while (this.pending.size > 0) {
        const settled = Promise.all([...this.pending]).then(() => true as const);
        if (!(await (expired === undefined ? settled : Promise.race([settled, expired])))) return false;
      }
      return true;
    } finally {
      clearTimeout(timer);
    }
  }

  /** Reports once per call form that a call ran without memory. */
  unsupported(what: string, instead: string): void {
    if (this.flaggedOnce.has(what)) return;
    this.flaggedOnce.add(what);
    this.report(
      new MirabaseConfigError(
        "memory_not_applied",
        `${what} ran without memory: no context was added and the turn was not stored. Only ${instead} has memory.`,
        "fix_request",
      ),
      "unsupported",
    );
  }

  report(error: unknown, stage: MemoryStage): void {
    try {
      const handler = this.options.onError;
      if (handler !== undefined) {
        handler(error, stage);
        return;
      }
      // A failure nobody handles must not be silent: each kind is logged to the console once, without flooding.
      const kind = `${stage}:${codeOf(error)}`;
      if (this.warned.has(kind) || this.warned.size >= MAX_CONSOLE_WARNINGS) return;
      this.warned.add(kind);
      const message = error instanceof Error ? error.message : String(error);
      console.warn(`[mirabase] ${STAGE_LABEL[stage]}: ${message} (Shown once per kind of failure; pass onError to handle each.)`);
    } catch {
      // An error in the callback itself must not reach the caller's model call.
    }
  }
}

function wrapCreate(layer: MemoryLayer, provider: Provider, owner: object, original: (...args: never[]) => unknown) {
  return (...args: unknown[]): unknown => {
    const params = args[0];
    if (!isObject(params)) return Reflect.apply(original, owner, args);
    let settings: Settings;
    let turn: Turn;
    // The spread is a copy and the overrides are removed from the copy; the caller's object is not touched from here
    // on.
    const base: Fields = { ...params };
    const call = base[CALL_OPTIONS];
    delete base[CALL_OPTIONS];
    try {
      settings = layer.settings(isObject(call) ? (call as MemoryCallOptions) : undefined);
      turn = provider.turn(base);
    } catch (error) {
      layer.report(error, "recall");
      return Reflect.apply(original, owner, [base, ...args.slice(1)]);
    }
    if (!settings.recall && !settings.retain) return Reflect.apply(original, owner, [base, ...args.slice(1)]);

    const askedAt = new Date().toISOString();
    let citations: readonly string[] = [];
    const started = (async () => {
      const context = await layer.recall(turn, settings);
      let request = base;
      if (context.block !== undefined) {
        try {
          request = provider.inject(base, context.block);
          citations = context.citations;
        } catch (error) {
          layer.report(error, "recall");
        }
      }
      return { call: Reflect.apply(original, owner, [request, ...args.slice(1)]) as unknown };
    })();

    // `then` and `withResponse()` may both be called: a response is processed once, or the turn would be stored twice.
    let finished: { readonly value: unknown } | undefined;
    const finish = (response: unknown): unknown => {
      if (finished !== undefined) return finished.value;
      let value = response;
      try {
        if (!settings.retain) {
        } else if (base.stream === true) {
          if (isAsyncIterable(response)) {
            value = observeStream(
              response,
              provider.deltas,
              (text) => layer.retain(turn, settings, text, askedAt, citations),
              (error) => layer.report(error, "retain"),
            );
          }
        } else {
          layer.retain(turn, settings, provider.replyText(response), askedAt, citations);
        }
      } catch (error) {
        layer.report(error, "retain");
        value = response;
      }
      finished = { value };
      return value;
    };
    return new MemoryCall(started, finish);
  };
}

type Method = (...args: never[]) => unknown;

function methodOf(owner: unknown, name: string, what: string): { owner: Fields; method: Method } {
  const method: unknown = isObject(owner) ? owner[name] : undefined;
  if (!isObject(owner) || typeof method !== "function") {
    throw new MirabaseConfigError("unsupported_client", `${what} is not a function on the client you passed.`, "fix_request");
  }
  return { owner, method: method as Method };
}

function requireBackend(options: MemoryOptions): void {
  const backend: unknown = options?.mirabase;
  const complete =
    isObject(backend) && typeof backend.context === "function" && isObject(backend.entries) && typeof backend.spaceId === "function";
  if (!complete) throw new MirabaseConfigError("missing_mirabase", "Pass { mirabase: new Mirabase() }.", "fix_request");
}

/**
 * Methods on `owner` that can start a conversation request without going through the wrapped `create`: they run as
 * usual and report once that the call had no memory.
 * Memory is not attached to them: the OpenAI helpers call `create` on the original client internally, so attaching
 * would mean modifying the caller's client or copying SDK internals (`_thenUnwrap` and the like), and a mismatch would
 * make the helper throw, which is far worse than running without memory.
 */
function flagged(layer: MemoryLayer, owner: unknown, path: string, names: readonly string[], instead: string): Map<PropertyKey, unknown> {
  const replaced = new Map<PropertyKey, unknown>();
  if (!isObject(owner)) return replaced;
  for (const name of names) {
    const method: unknown = owner[name];
    if (typeof method !== "function") continue;
    replaced.set(name, (...args: unknown[]): unknown => {
      layer.unsupported(`${path}.${name}()`, instead);
      return Reflect.apply(method, owner, args);
    });
  }
  return replaced;
}

function nested(replaced: Map<PropertyKey, unknown>, parent: unknown, name: string, inner: (child: Fields) => Map<PropertyKey, unknown>): void {
  const child: unknown = isObject(parent) ? parent[name] : undefined;
  if (!isObject(child)) return;
  const members = inner(child);
  if (members.size > 0) replaced.set(name, facade(child, members));
}

type Members = (client: Fields, layer: MemoryLayer) => Map<PropertyKey, unknown>;

const openaiMembers: Members = (client, layer) => {
  const chat: unknown = client.chat;
  const { owner, method } = methodOf(isObject(chat) ? chat.completions : undefined, "create", "chat.completions.create");
  const instead = "chat.completions.create()";
  const completions = flagged(layer, owner, "chat.completions", ["parse", "stream", "runTools"], instead);
  completions.set("create", wrapCreate(layer, openai, owner, method));
  const replaced = new Map<PropertyKey, unknown>();
  nested(replaced, client, "chat", () => new Map<PropertyKey, unknown>([["completions", facade(owner, completions)]]));
  nested(replaced, client, "responses", (responses) => flagged(layer, responses, "responses", ["create", "stream", "parse"], instead));
  return replaced;
};

const anthropicMembers: Members = (client, layer) => {
  const { owner, method } = methodOf(client.messages, "create", "messages.create");
  const instead = "messages.create()";
  const messages = flagged(layer, owner, "messages", ["stream", "parse"], instead);
  messages.set("create", wrapCreate(layer, anthropic, owner, method));
  const replaced = new Map<PropertyKey, unknown>([["messages", facade(owner, messages)]]);
  nested(replaced, client, "beta", (beta) => {
    const inner = new Map<PropertyKey, unknown>();
    nested(inner, beta, "messages", (betaMessages) =>
      flagged(layer, betaMessages, "beta.messages", ["create", "stream", "parse", "toolRunner"], instead),
    );
    return inner;
  });
  return replaced;
};

function withMemory<T extends object>(client: T, layer: MemoryLayer, members: Members): WithMemory<T> {
  if (!isObject(client)) throw new MirabaseConfigError("unsupported_client", "Pass the model client to wrap.", "fix_request");
  const replaced = members(client, layer);
  replaced.set("mirabase", layer.handle);
  // `withOptions()` returns a new client: it is wrapped too, with the same memory layer; otherwise changing a timeout
  // would silently drop memory.
  const derive: unknown = client.withOptions;
  if (typeof derive === "function") {
    replaced.set("withOptions", (...args: unknown[]): unknown => {
      const derived: unknown = Reflect.apply(derive, client, args);
      try {
        return isObject(derived) ? withMemory(derived, layer, members) : derived;
      } catch (error) {
        layer.report(error, "unsupported");
        return derived;
      }
    });
  }
  return facade(client, replaced) as WithMemory<T>;
}

/**
 * Adds memory to an OpenAI client's `chat.completions.create`. See the module documentation for what happens
 * around each call, and for the calls that run without memory (`responses.*` among them).
 *
 * @example
 * const openai = wrapOpenAI(new OpenAI(), { mirabase: new Mirabase() });
 * const reply = await openai.chat.completions.create({ model, messages });
 * await openai.mirabase.flush(); // before the process exits
 */
export function wrapOpenAI<T extends OpenAILike>(client: T, options: MemoryOptions): WithMemory<T> {
  requireBackend(options);
  return withMemory(client, new MemoryLayer(options), openaiMembers);
}

/**
 * Adds memory to an Anthropic client's `messages.create`. See the module documentation for what happens around
 * each call, and for the calls that run without memory (`messages.stream()` among them).
 *
 * @example
 * const anthropic = wrapAnthropic(new Anthropic(), { mirabase: new Mirabase() });
 * const reply = await anthropic.messages.create({ model, max_tokens: 1024, messages });
 * await anthropic.mirabase.flush(); // before the process exits
 */
export function wrapAnthropic<T extends AnthropicLike>(client: T, options: MemoryOptions): WithMemory<T> {
  requireBackend(options);
  return withMemory(client, new MemoryLayer(options), anthropicMembers);
}

/** What {@link autoMemory} returns: `run` around any model call, plus the handle's `sessionId` and `flush`. */
export interface AutoMemory extends MemoryHandle {
  /**
   * Runs one model call with memory. `model` gets a copy of `messages` with the context in a `system` message placed
   * after the system messages already there, and the same context as its second argument (undefined when there is
   * none) for APIs that take the system prompt apart from the messages. What it returns is returned unchanged; the
   * last user message and the reply text are then stored as a conversation batch, without waiting.
   *
   * The reply text is the returned string, or the text of a chat-completions or messages response object; give
   * `replyText` for any other shape. No text, nothing stored.
   */
  run<R>(
    messages: readonly ChatMessage[],
    model: (messages: ChatMessage[], context: string | undefined) => R | Promise<R>,
    call?: MemoryCallOptions & { readonly replyText?: ((reply: R) => string) | undefined },
  ): Promise<R>;
}

/** A chat message the way chat APIs write it. Only `role` and text `content` are read. */
export interface ChatMessage {
  readonly role: string;
  readonly content?: unknown;
  readonly [field: string]: unknown;
}

/**
 * Memory around a model call you make yourself: `fetch`, a local model, any vendor SDK. Before the call it reads
 * context for the last user message; after it, it stores the turn. The rules are those of {@link wrapOpenAI} (one
 * Space, 3 s to read context, never fails your call, credentials redacted, `flush()` before the process exits); no
 * model SDK is imported or needed.
 *
 * @example
 * const memory = autoMemory({ mirabase: new Mirabase(), sessionId: "chat-42" });
 * const reply = await memory.run(messages, (messages) => callMyModel(messages)); // returns what callMyModel returns
 * await memory.flush();
 */
export function autoMemory(options: MemoryOptions): AutoMemory {
  requireBackend(options);
  const layer = new MemoryLayer(options);
  const textOf = (reply: unknown): string => {
    if (typeof reply === "string") return reply;
    return openai.replyText(reply) || anthropic.replyText(reply);
  };
  return Object.freeze({
    sessionId: layer.sessionId,
    flush: (timeoutMs?: number) => layer.flush(timeoutMs),
    async run<R>(
      messages: readonly ChatMessage[],
      model: (messages: ChatMessage[], context: string | undefined) => R | Promise<R>,
      call?: MemoryCallOptions & { readonly replyText?: ((reply: R) => string) | undefined },
    ): Promise<R> {
      const base: Fields = { messages: [...messages] };
      let sent = base.messages as ChatMessage[];
      let block: string | undefined;
      let citations: readonly string[] = [];
      let settings: Settings | undefined;
      let turn: Turn | undefined;
      // Nothing the memory layer does may fail the model call: on any error here the call goes out as it came in.
      try {
        settings = layer.settings(call);
        turn = openai.turn(base);
        const context = await layer.recall(turn, settings);
        if (context.block !== undefined) {
          sent = openai.inject(base, context.block).messages as ChatMessage[];
          block = context.block;
          citations = context.citations;
        }
      } catch (error) {
        layer.report(error, "recall");
      }
      const askedAt = new Date().toISOString();
      const reply = await model(sent, block);
      if (settings !== undefined && turn !== undefined) {
        try {
          const text = call?.replyText === undefined ? textOf(reply) : call.replyText(reply);
          layer.retain(turn, settings, typeof text === "string" ? text : "", askedAt, citations);
        } catch (error) {
          layer.report(error, "retain");
        }
      }
      return reply;
    },
  });
}
