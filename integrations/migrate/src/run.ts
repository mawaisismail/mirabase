/** Applies a plan to Mirabase, or describes what applying it would do. */
import { createHash } from "node:crypto";

import { SOURCE_LABELS } from "./labels.js";
import { changedLater, digestOf, isObject, type Meta, messagesDigest, pathKey, type Plan, type PlanItem, renamedNote, separateFiles, SkipLog, type Skipped, type Source, unique } from "./plan.js";
import { looksLikeCredential } from "./secrets.js";
import { digestMark, type ItemState, type StateRecord } from "./state.js";

export type Metadata = Record<string, string | string[]>;

/** What the importer needs from a `Mirabase` client. Pass the client itself. Optional members are used when present. */
export interface Target {
  readonly memories: {
    create(body: { scope: "project"; kind: string; text: string }, options?: { idempotencyKey?: string }): Promise<unknown>;
    correct?(memoryId: string, text: string, options?: { idempotencyKey?: string }): Promise<unknown>;
    get?(memoryId: string): Promise<unknown>;
    list?(options?: { limit?: number; status?: "confirmed" | "superseded" }): AsyncIterable<unknown>;
    forget?(memoryId: string): Promise<unknown>;
  };
  readonly entries: {
    ingest(
      body: { kind: "text"; text: string; title?: string; occurred_at?: string; metadata?: Metadata; redact_secrets?: boolean },
      options?: { idempotencyKey?: string },
    ): Promise<unknown>;
    update?(entry: string, body: { metadata_patch?: Metadata; occurred_at?: string }): Promise<unknown>;
    get?(entry: string): Promise<unknown>;
    delete?(entry: string): Promise<unknown>;
  };
  readonly conversations: {
    add(
      messages: readonly { role: string; content: string; timestamp?: string }[],
      options: { sessionId: string; title?: string; metadata?: Metadata; redactSecrets?: boolean; idempotencyKey?: string },
    ): Promise<unknown>;
  };
  readonly files: {
    write(path: string, body: string, options?: { idempotencyKey?: string; metadata?: Metadata; occurredAt?: string; memoryExclude?: boolean }): Promise<unknown>;
    revert?(path: string, versionId: string): Promise<unknown>;
  };
  readonly usage?: { limits?(): Promise<unknown> } | undefined;
  readonly spaces?: { get?(spaceId: string): Promise<unknown> } | undefined;
  space(spaceId: string): Target;
  spaceFor(externalId: string, options?: { name?: string; description?: string }): Promise<Target>;
  spaceId?(): Promise<string>;
}

export interface Placement {
  /** Put everything in this Space, whoever the source filed it under. */
  readonly space?: string | undefined;
  /** Give each owner in the source a Space of their own, found or made by this id (`<prefix><owner>`). */
  readonly spacePerOwner?: boolean | undefined;
  readonly spacePrefix?: string | undefined;
}

/** Where a run keeps what it wrote: a {@link StateLog}, or anything with the same three methods. */
export interface Ledger {
  has(item: PlanItem): ItemState;
  recordOf(item: PlanItem): StateRecord | undefined;
  record(record: StateRecord): void;
  /** Total recorded lines for the item, including undo and aliases, when the ledger keeps history. */
  recordCount?(item: PlanItem): number;
}

export interface ApplyOptions extends Placement {
  /** What earlier runs wrote. Takes precedence over `done`. */
  readonly state?: Ledger | undefined;
  /** Keys already written, from an earlier run (version 0.11.7 style). Updated as items are written. */
  readonly done?: Set<string> | undefined;
  /** Called after each successful write. Throw to stop the import if progress cannot be saved. */
  readonly onWritten?: ((key: string) => void) | undefined;
  /** Ask Mirabase to replace what looks like a credential in conversations and texts, and hold back memories and files that look like one. Default true. */
  readonly redactSecrets?: boolean | undefined;
  /** Write provenance metadata onto each memory's Entry (one more request per memory). Default true. */
  readonly provenance?: boolean | undefined;
  /**
   * Names this run in the log, so it can be undone alone: every record carries it, and a record that replaces another
   * keeps the earlier one. It is also part of every idempotency key: what a run wrote and an undo took back is written
   * again by the next run, and a run that was cut short goes on under its own name.
   */
  readonly run?: string | undefined;
  /** Read a sample back after writing. Default false. */
  readonly verify?: boolean | undefined;
  /** Stops the run after the item in flight. */
  readonly signal?: AbortSignal | undefined;
  readonly sleep?: ((ms: number) => Promise<void>) | undefined;
  readonly now?: (() => Date) | undefined;
  /** The API's origin, for messages. */
  readonly apiOrigin?: string | undefined;
  readonly onProgress?: ((progress: Progress) => void) | undefined;
  /** Told when the run waits on a rate limit or a lost connection. */
  readonly onWait?: ((message: string, wait: Wait) => void) | undefined;
}

/** What a run waits for, for a caller that says it in its own words. */
export interface Wait {
  readonly reason: "rate_limit" | "connection";
  readonly seconds: number;
}

/** Why no further call could succeed: the key was refused, may not do this, or its plan is unpaid; the quota is used up;
 * still too busy after waiting; out of reach; the settings are wrong; or item after item failed the same way. */
export type StopReason = "key" | "not_allowed" | "plan" | "quota" | "busy" | "unreachable" | "settings" | "repeated";

export interface Progress {
  readonly done: number;
  readonly total: number;
  readonly written: number;
  readonly failed: number;
}

export interface Summary {
  readonly source: string;
  readonly read: number;
  readonly total: number;
  readonly byType: Record<PlanItem["type"], number>;
  /** Conversations, counted once however many batches a long one is sent in. */
  readonly conversations: number;
  /** Owner (`""` for none) to the number of items filed under it. */
  readonly owners: Record<string, number>;
  readonly skipped: Plan["skipped"];
  readonly notes: readonly string[];
  readonly withheld: readonly string[];
}

export interface Failure {
  readonly key: string;
  readonly type: PlanItem["type"];
  readonly sourceId?: string;
  readonly message: string;
  readonly status?: number;
  readonly code?: string;
}

export interface SpaceCount {
  readonly id: string;
  readonly externalId?: string;
  readonly written: number;
}

export interface Verification {
  readonly memories: { readonly checked: number; readonly matched: number };
  readonly entries: { readonly checked: number; readonly matched: number };
}

export interface Report {
  readonly written: number;
  readonly updated: number;
  readonly alreadyDone: number;
  readonly failed: readonly Failure[];
  /** Items passed over while applying (changed texts, changed conversations, credentials). */
  readonly leftOut: readonly Skipped[];
  /** Items not reached because the run stopped. */
  readonly notAttempted: number;
  /** Memories written whose provenance update is still owed; the next run retries only that. */
  readonly provenancePending: number;
  readonly waitedSeconds: number;
  readonly spaces: readonly SpaceCount[];
  /** Source ids of items held back because they look like a credential. */
  readonly withheld: readonly string[];
  readonly notes: readonly string[];
  /** Set when the run stopped early because no further write could succeed. */
  readonly stopped?: string;
  readonly stoppedBy?: StopReason;
  readonly interrupted?: boolean;
  readonly verification?: Verification;
}

export function summarize(plan: Plan): Summary {
  const byType: Summary["byType"] = { memory: 0, text: 0, conversation: 0, file: 0 };
  const owners = new Map<string, number>();
  const conversations = new Set<string>();
  for (const item of plan.items) {
    byType[item.type] += 1;
    if (item.type === "conversation") conversations.add(`${item.owner ?? ""}\u0000${item.sessionId}`);
    const owner = item.owner ?? "";
    owners.set(owner, (owners.get(owner) ?? 0) + 1);
  }
  return {
    source: plan.source,
    read: plan.read,
    total: plan.items.length,
    byType,
    conversations: conversations.size,
    owners: Object.fromEntries(owners),
    skipped: plan.skipped,
    notes: plan.notes,
    withheld: plan.withheld ?? [],
  };
}

export interface BlockPathOptions {
  /** What the user can do about it; ends the message. */
  readonly remedy?: string | undefined;
  /** Also refuse two different source files with the same text: each source file must keep a path of its own. */
  readonly strict?: boolean | undefined;
  /** Each owner gets a Space, so files of different owners never meet. */
  readonly spacePerOwner?: boolean | undefined;
}

/** A file write replaces the current contents even if the two writes have different idempotency keys. */
export function checkBlockPaths(items: readonly PlanItem[], options: BlockPathOptions = {}): void {
  const files = new Map<string, { text: string; sourceId: string | undefined }>();
  for (const item of items) {
    if (item.type !== "file") continue;
    const key = `${options.spacePerOwner === true ? (item.owner ?? "") : ""}\u0000${pathKey(item.path)}`;
    const previous = files.get(key);
    if (previous !== undefined && (options.strict === true ? previous.sourceId !== item.sourceId : previous.text !== item.text)) {
      const sources = previous.sourceId !== undefined && item.sourceId !== undefined ? `: ${previous.sourceId} and ${item.sourceId}` : "";
      const same = options.strict === true ? "" : "different contents ";
      throw new Error(`Two items would write ${same}to the same file (${item.path}${sources}). ${options.remedy ?? "Rename an agent or block label in a copy of the export."}`);
    }
    files.set(key, { text: item.text, sourceId: item.sourceId });
  }
}

export function mergePlans(plans: readonly Plan[], options: Pick<Placement, "spacePerOwner"> = {}): Plan {
  const first = plans[0];
  if (first === undefined) throw new Error("No file to import.");
  if (plans.length === 1) return first;
  const skipped = new SkipLog();
  let read = 0;
  for (const plan of plans) {
    read += plan.read;
    for (const { reason, count } of plan.skipped) skipped.add(reason, count);
  }
  // The same rules as within one file: names that collide are separated, and of two copies the newer one is kept.
  const separated = separateFiles(first.source, plans.flatMap((plan) => plan.items), options);
  const items = unique(separated.items, skipped);
  checkBlockPaths(items, { spacePerOwner: options.spacePerOwner });
  const withheld = plans.flatMap((plan) => plan.withheld ?? []);
  const pages = plans.flatMap((plan) => plan.pages ?? []);
  const notes = [...plans.flatMap((plan) => plan.notes), ...(separated.renamed.length === 0 ? [] : [renamedNote(separated.renamed)])];
  return {
    ...(pages.length === 0 ? {} : { pages }),
    source: first.source,
    read,
    items,
    skipped: skipped.list(),
    notes: [...new Set(notes)],
    ...(withheld.length === 0 ? {} : { withheld }),
  };
}

/** Memories and files that look like a credential are taken out of the plan and counted (Mirabase stores both as written). */
export function screenCredentials(plan: Plan): Plan {
  const withheld = [...(plan.withheld ?? [])];
  let count = 0;
  const items = plan.items.filter((item) => {
    if ((item.type === "memory" || item.type === "file") && looksLikeCredential(item.text)) {
      count += 1;
      withheld.push(item.sourceId ?? (item.type === "file" ? item.path : item.key));
      return false;
    }
    return true;
  });
  if (count === 0) return plan;
  const skipped = [...plan.skipped.filter((entry) => entry.reason !== "possible_credential")];
  const before = plan.skipped.find((entry) => entry.reason === "possible_credential")?.count ?? 0;
  skipped.push({ reason: "possible_credential", count: before + count });
  return { ...plan, items, skipped, withheld };
}

/** Files every item that carries no owner under `owner`. */
export function withOwner(plan: Plan, owner: string): Plan {
  return { ...plan, items: plan.items.map((item) => (item.owner === undefined ? { ...item, owner } : item)) };
}

/**
 * Why the plan cannot be applied as asked, or undefined. Items filed under different end users must not land in one
 * Space by accident: memories of one would be recalled for another.
 */
export function placementProblem(plan: Plan, placement: Placement): string | undefined {
  if (placement.space !== undefined && placement.spacePerOwner === true) return "Choose --space or --space-per-user, not both.";
  if (placement.space !== undefined || placement.spacePerOwner === true) return undefined;
  const owners = new Set(plan.items.map((item) => item.owner ?? ""));
  if (owners.size <= 1) return undefined;
  return `The export holds data of ${String(owners.size)} different users. Pass --space-per-user to give each a Space of their own, or --space <id> to put everything in one Space on purpose.`;
}

/** What the user should know about items that carry no owner. */
export function ownerNotes(plan: Plan, placement: Placement): string[] {
  if (placement.space !== undefined) return [];
  // A personal data export (ChatGPT, Claude) belongs to one person and names no user.
  if (plan.source === "chatgpt" || plan.source === "claude") return [];
  const ownerless = plan.items.filter((item) => item.owner === undefined).length;
  if (ownerless === 0) return [];
  const all = ownerless === plan.items.length;
  const what = all ? "These items name no user and go" : `${ownerless.toLocaleString("en-US")} ${ownerless === 1 ? "item names no user and goes" : "items name no user and go"}`;
  return [`${what} into the default Space (pass --owner <id> to file ${ownerless === 1 ? "it" : "them"} under one user).`];
}

/** Write requests the plan needs: one per item, and one more per memory for its provenance. */
export function estimateRequests(plan: Plan, options: { provenance?: boolean | undefined } = {}): { requests: number; items: number; provenance: number } {
  const provenance = options.provenance === false ? 0 : plan.items.filter((item) => item.type === "memory").length;
  return { requests: plan.items.length + provenance, items: plan.items.length, provenance };
}

const FORBIDDEN_KEYS = new Set(["user_id", "userid", "tenant_id", "tenantid", "principal_id", "principalid", "roles", "entitlements", "capabilities"]);
const MAX_VALUES = 32;
const MAX_CATEGORIES = 16;
const MAX_VALUE_BYTES = 256;

function allowedKey(key: string): boolean {
  return /^[a-z0-9_.-]{1,64}$/u.test(key) && !FORBIDDEN_KEYS.has(key.toLowerCase()) && !key.startsWith("mirabase.");
}

function fits(value: string): boolean {
  const bytes = Buffer.byteLength(value, "utf8");
  return bytes >= 1 && bytes <= MAX_VALUE_BYTES && value.trim() !== "";
}

/** The metadata an imported item carries: where it came from, and what the source said about it. */
export function provenance(item: PlanItem, source: Source | string): Record<string, string | string[]> {
  const out: Record<string, string | string[]> = {};
  let values = 0;
  const put = (key: string, value: string | readonly string[] | undefined) => {
    if (value === undefined || !allowedKey(key) || key in out || values >= MAX_VALUES) return;
    if (typeof value === "string") {
      if (!fits(value)) return;
      out[key] = value;
      values += 1;
      return;
    }
    const cap = key === "source_categories" ? MAX_CATEGORIES : MAX_VALUES;
    const list = [...new Set(value.filter(fits))].slice(0, Math.min(cap, MAX_VALUES - values));
    if (list.length === 0) return;
    out[key] = list;
    values += list.length;
  };
  put("imported_from", source);
  put("source_id", item.sourceId);
  put("source_owner", item.owner);
  const meta: Meta = item.meta ?? {};
  for (const key of ["source_agent", "source_app", "source_session", "source_categories", "source_kind", "source_created_at", "source_updated_at"]) put(key, meta[key]);
  for (const [key, value] of Object.entries(meta)) put(key, value);
  return out;
}

/** The idempotency key of one write, including its history, a changed item's previous digest and the start of a conversation tail. */
export function idempotencyKeyOf(source: string, key: string, digest: string, start?: number, previousDigest?: string, recordCount = 0): string {
  const parts = [
    key,
    digest,
    ...(start === undefined ? [] : [String(start)]),
    ...(previousDigest === undefined ? [] : ["previous", previousDigest]),
    ...(recordCount > 0 ? ["history", String(recordCount)] : []),
  ];
  return `migrate-${source}-${createHash("sha256").update(parts.join("\u0000")).digest("hex").slice(0, 40)}`;
}

/** Errors after which trying the next item is pointless. */
export class Stop extends Error {
  constructor(
    message: string,
    readonly reason: StopReason,
  ) {
    super(message);
  }
}

export interface ErrorFacts {
  readonly status: number | undefined;
  readonly code: string | undefined;
  readonly retryAfterSeconds: number | undefined;
  readonly limit: string | undefined;
  readonly name: string | undefined;
}

export function factsOf(error: unknown): ErrorFacts {
  const fields = isObject(error) || error instanceof Error ? (error as unknown as Record<string, unknown>) : {};
  return {
    status: typeof fields.status === "number" ? fields.status : undefined,
    code: typeof fields.code === "string" ? fields.code : undefined,
    retryAfterSeconds: typeof fields.retryAfterSeconds === "number" ? fields.retryAfterSeconds : undefined,
    limit: typeof fields.limit === "string" ? fields.limit : undefined,
    name: typeof fields.name === "string" ? fields.name : undefined,
  };
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

const NETWORK_WAITS = [2, 8, 30];
const MAX_RATE_WAITS = 5;

export interface Runner {
  waited: number;
  attempt<T>(call: () => Promise<T>): Promise<T>;
}

/** Repeats a call that a rate limit or a lost connection stopped, and throws {@link Stop} when no call can succeed. */
export function runner(options: Pick<ApplyOptions, "sleep" | "onWait" | "apiOrigin">): Runner {
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const state = {
    waited: 0,
    async attempt<T>(call: () => Promise<T>): Promise<T> {
      let rateWaits = 0;
      let networkTries = 0;
      for (;;) {
        try {
          return await call();
        } catch (error) {
          const facts = factsOf(error);
          const { status, code } = facts;
          if (status === 401 || status === 402 || status === 403) throw new Stop(messageOf(error), status === 401 ? "key" : status === 402 ? "plan" : "not_allowed");
          const quota = code === "quota_exceeded" || facts.limit === "quota_exceeded" || (facts.retryAfterSeconds === undefined && code?.includes("quota") === true);
          if (status === 429 && quota) throw new Stop("Your plan's monthly write quota is used up.", "quota");
          if (status === 429 || (status === 409 && code === "space_busy")) {
            if (rateWaits >= MAX_RATE_WAITS) throw new Stop(`Still rate limited after ${String(MAX_RATE_WAITS)} waits: ${messageOf(error)}`, "busy");
            const seconds = Math.min(facts.retryAfterSeconds ?? 5, 600);
            options.onWait?.(`Rate limited. Waiting ${String(seconds)} s.`, { reason: "rate_limit", seconds });
            rateWaits += 1;
            state.waited += seconds;
            await sleep(seconds * 1000);
            continue;
          }
          const configError = facts.name === "MirabaseConfigError" || (status === 0 && code !== undefined && code !== "connection_error");
          if (configError) throw new Stop(messageOf(error), "settings");
          if (status === undefined || status === 0) {
            const seconds = NETWORK_WAITS[networkTries];
            if (seconds === undefined) throw new Stop(`Cannot reach ${options.apiOrigin ?? "Mirabase"}.`, "unreachable");
            options.onWait?.(`Connection lost. Retrying in ${String(seconds)} s.`, { reason: "connection", seconds });
            networkTries += 1;
            state.waited += seconds;
            await sleep(seconds * 1000);
            continue;
          }
          throw error;
        }
      }
    },
  };
  return state;
}

interface Destination {
  readonly target: Target;
  /** The Space id for the state file (`""` for the default Space). */
  readonly id: string;
  readonly label: string;
  readonly externalId?: string;
}

/** A Space name or description of at most `limit` characters. */
function clip(value: string, limit: number): string {
  const chars = Array.from(value);
  return chars.length <= limit ? value : `${chars.slice(0, limit - 1).join("")}…`;
}

/**
 * Resolves every Space the plan writes to, before the first write: a Space that cannot be reached is an error that
 * leaves nothing half done.
 */
async function preflight(target: Target, plan: Plan, options: ApplyOptions, run: Runner): Promise<(owner: string | undefined) => Destination> {
  const root: Destination = { target, id: "", label: "default" };
  if (options.space !== undefined) {
    const space = options.space;
    try {
      if (target.spaces?.get !== undefined) await run.attempt(() => (target.spaces?.get?.(space) as Promise<unknown>));
    } catch (error) {
      throw new PreflightError(`Space ${space} cannot be used: ${messageOf(error)}`);
    }
    const pinned: Destination = { target: target.space(space), id: space, label: space };
    return () => pinned;
  }
  if (options.spacePerOwner !== true) return () => root;
  const label = SOURCE_LABELS[plan.source as Source] ?? plan.source;
  const spaces = new Map<string, Destination>();
  for (const item of plan.items) {
    const owner = item.owner;
    if (owner === undefined || spaces.has(owner)) continue;
    const externalId = `${options.spacePrefix ?? ""}${owner}`;
    try {
      const pinned = await run.attempt(() =>
        target.spaceFor(externalId, { name: clip(`${label} ${owner}`, 512), description: `Imported from ${label} with @mirabase/migrate.` }),
      );
      const id = pinned.spaceId === undefined ? externalId : await pinned.spaceId();
      spaces.set(owner, { target: pinned, id, label: `ext:${externalId}`, externalId });
    } catch (error) {
      throw new PreflightError(`The Space for ${owner} cannot be found or made: ${messageOf(error)}`);
    }
  }
  return (owner) => (owner === undefined ? root : (spaces.get(owner) ?? root));
}

export class PreflightError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PreflightError";
  }
}

/** A ledger kept in a set of keys, as 0.11.7 kept it. */
function setLedger(done: Set<string>, onWritten: ((key: string) => void) | undefined): Ledger {
  return {
    has: (item) => (done.has(item.key) || (item.aliases ?? []).some((alias) => done.has(alias)) ? "done" : "new"),
    recordOf: (item) => (done.has(item.key) ? { k: item.key } : undefined),
    record: (record) => {
      done.add(record.k);
      onWritten?.(record.k);
    },
  };
}

/** True when `record` was written for this item as it is now, or for a conversation that has only grown since. */
function wrote(record: StateRecord, item: PlanItem): boolean {
  if (record.d === digestMark(item.digest)) return true;
  return item.type === "conversation" && record.n !== undefined && record.n < item.messages.length && digestMark(messagesDigest(item.messages.slice(0, record.n))) === record.d;
}

/**
 * Gives every item a key of its own. The source's ids can repeat from user to user, so items of different owners can
 * share a key: one of them keeps it, and the others get one made from the key and their owner. Which one keeps it
 * is read from the log, so a later run finds each user's own record. Records from before owners were kept do not say
 * whose they are: their Space tells, then their content, then the owner written on their Entry (`writtenFor`: `null`
 * when the Entry cannot be read, undefined when it names none). A record that is another user's, or that several could
 * claim, is left alone; one that names nobody goes to the only item that could be its own.
 */
async function separateOwners(
  items: readonly PlanItem[],
  ledger: Ledger,
  options: Placement,
  spaceOf: (owner: string | undefined) => string,
  writtenFor: (record: StateRecord, item: PlanItem) => Promise<string | null | undefined>,
): Promise<PlanItem[]> {
  // The batches of one conversation go together: they are added to one session.
  const groups = new Map<string, Map<string, PlanItem>>();
  const groupOf = (item: PlanItem) => (item.type === "conversation" ? `session\u0000${item.sessionId}` : item.key);
  for (const item of items) {
    const group = groups.get(groupOf(item)) ?? new Map<string, PlanItem>();
    if (!group.has(item.owner ?? "")) group.set(item.owner ?? "", item);
    groups.set(groupOf(item), group);
  }
  const ownKey = (item: PlanItem) => `${item.key}-${digestOf(item.owner ?? "").slice(0, 16)}`;
  const recordAt = (item: PlanItem, key: string) => ledger.recordOf({ ...item, key, aliases: [] });
  const holders = new Map<string, PlanItem | undefined>();
  for (const [name, group] of groups) {
    const open = [...group.values()].filter((item) => recordAt(item, ownKey(item)) === undefined);
    const first = open[0];
    if (first === undefined) continue;
    const latest = open.reduce((kept, item) => (changedLater(item, kept) ? item : kept));
    const record = recordAt(first, first.key);
    if (record === undefined) holders.set(name, latest);
    else if (record.o !== undefined) holders.set(name, open.find((item) => item.owner === record.o) ?? open.find((item) => item.owner === undefined && wrote(record, item)));
    else {
      const there = open.filter((item) => record.sp === undefined || record.sp === spaceOf(item.owner));
      let holder = record.d === undefined ? latest : there.find((item) => wrote(record, item));
      if (holder === undefined && there[0] !== undefined) {
        // A Space of its own is one user's already. A Space that several share is not.
        const shared = options.spacePerOwner !== true && there.some((item) => item.owner !== undefined);
        const owner = shared ? await writtenFor(record, there[0]) : undefined;
        if (typeof owner === "string") holder = there.find((item) => item.owner === owner);
        else if (owner === undefined && there.length === 1) holder = there[0];
      }
      holders.set(name, holder);
    }
  }
  return items.map((item) => {
    const holder = holders.get(groupOf(item));
    if (holder !== undefined && holder.owner === item.owner) return item;
    const own = { ...item, key: ownKey(item) };
    // In one Space, two users' conversations with one session id would run into each other.
    return own.type === "conversation" && options.spacePerOwner !== true ? { ...own, sessionId: `${own.sessionId}-${digestOf(own.owner ?? "").slice(0, 8)}` } : own;
  });
}

function field(value: unknown, name: string): string | undefined {
  return isObject(value) && typeof value[name] === "string" ? (value[name] as string) : undefined;
}

function entryIdOf(result: unknown): string | undefined {
  return field(result, "entry_id") ?? (isObject(result) ? field(result.entry, "id") : undefined);
}

interface Sample {
  readonly target: Target;
  readonly kind: "memory" | "entry";
  readonly id: string;
  readonly text?: string;
}

export async function applyPlan(target: Target, plan: Plan, options: ApplyOptions = {}): Promise<Report> {
  const problem = placementProblem(plan, options);
  if (problem !== undefined) throw new Error(problem);
  const ledger = options.state ?? setLedger(options.done ?? new Set<string>(), options.onWritten);
  const redact = options.redactSecrets ?? true;
  const withProvenance = options.provenance ?? true;
  const now = options.now ?? (() => new Date());
  const runStart = now().getTime();
  const run = runner(options);
  const destinationOf = await preflight(target, plan, options, run);

  let written = 0;
  let updated = 0;
  let alreadyDone = 0;
  let provenancePending = 0;
  let changedWithoutId = 0;
  let grewIntoText = 0;
  let grewKept = 0;
  let shrankIntoMemory = 0;
  const failed: Failure[] = [];
  const leftOut = new Map<string, number>();
  const withheld: string[] = [];
  const spaceCounts = new Map<string, { id: string; externalId?: string; written: number }>();
  const samples: Sample[] = [];
  let stopped: string | undefined;
  let stoppedBy: StopReason | undefined;
  let interrupted = false;
  let notAttempted = 0;
  let lastFailure = "";
  let sameFailures = 0;

  const leave = (reason: string) => leftOut.set(reason, (leftOut.get(reason) ?? 0) + 1);
  const count = (destination: Destination) => {
    const entry = spaceCounts.get(destination.label) ?? { id: destination.id || "default", ...(destination.externalId === undefined ? {} : { externalId: destination.externalId }), written: 0 };
    entry.written += 1;
    spaceCounts.set(destination.label, entry);
  };

  /** Writes provenance onto a memory's Entry. True when done, false when it is still owed. */
  const patch = async (destination: Destination, item: PlanItem, entry: string | undefined): Promise<boolean> => {
    const update = destination.target.entries.update;
    if (!withProvenance || entry === undefined || update === undefined) return true;
    try {
      await run.attempt(() => update.call(destination.target.entries, entry, { metadata_patch: provenance(item, plan.source), ...(item.occurredAt === undefined ? {} : { occurred_at: item.occurredAt }) }));
      return true;
    } catch (error) {
      if (error instanceof Stop) throw error;
      return false;
    }
  };

  const base = (item: PlanItem, destination: Destination, replaced?: StateRecord): StateRecord => ({
    k: item.key,
    d: digestMark(item.digest),
    t: item.type,
    sp: destination.id,
    ...(item.sourceId === undefined ? {} : { sid: item.sourceId }),
    ...(item.owner === undefined ? {} : { o: item.owner }),
    ...(options.run === undefined ? {} : { r: options.run, ...(replaced === undefined ? {} : { pv: replaced }) }),
  });

  const writeMemory = async (item: PlanItem & { type: "memory" }, destination: Destination, record: StateRecord | undefined, correcting: boolean, idempotencyKey: string): Promise<void> => {
    const memories = destination.target.memories;
    const result =
      correcting && record?.id !== undefined && memories.correct !== undefined
        ? await run.attempt(() => (memories.correct as NonNullable<Target["memories"]["correct"]>).call(memories, record.id as string, item.text, { idempotencyKey }))
        : await run.attempt(() => memories.create({ scope: "project", kind: item.memoryKind, text: item.text }, { idempotencyKey }));
    const id = field(result, "id");
    const entry = field(result, "entry_id");
    const created = Date.parse(field(result, "created_at") ?? "");
    const pre = !correcting && Number.isFinite(created) && created < runStart - 5000;
    // A memory that was already there before the import is the user's own: its metadata and time are left as they are.
    let patched = pre;
    let stop: Stop | undefined;
    if (!pre) {
      try {
        patched = await patch(destination, item, entry);
      } catch (error) {
        stop = error as Stop;
      }
    }
    ledger.record({ ...base(item, destination, correcting ? record : undefined), ...(id === undefined ? {} : { id }), ...(entry === undefined ? {} : { e: entry }), p: patched ? 1 : 0, ...(pre ? { pre: 1 as const } : {}) });
    if (!patched) provenancePending += 1;
    if (id !== undefined) samples.push({ target: destination.target, kind: "memory", id, text: item.text });
    if (stop !== undefined) {
      if (correcting) updated += 1;
      else written += 1;
      count(destination);
      throw stop;
    }
  };

  /** The owner an earlier run wrote on the Entry of `record`, which is in the Space of `item`. */
  const writtenFor = async (record: StateRecord, item: PlanItem): Promise<string | null | undefined> => {
    const { entries } = destinationOf(item.owner).target;
    const { get } = entries;
    if (record.e === undefined || get === undefined) return undefined;
    try {
      const entry = await run.attempt(() => get.call(entries, record.e as string));
      return isObject(entry) ? field(entry.metadata, "source_owner") : undefined;
    } catch {
      return null;
    }
  };

  const items = await separateOwners(plan.items, ledger, options, (owner) => destinationOf(owner).id, writtenFor);
  for (let index = 0; index < items.length; index += 1) {
    const item = items[index] as PlanItem;
    if (options.signal?.aborted === true) {
      interrupted = true;
      notAttempted = items.length - index;
      break;
    }
    options.onProgress?.({ done: index, total: items.length, written: written + updated, failed: failed.length });
    if (redact && (item.type === "memory" || item.type === "file") && looksLikeCredential(item.text)) {
      leave("possible_credential");
      withheld.push(item.sourceId ?? (item.type === "file" ? item.path : item.key));
      continue;
    }
    const state = ledger.has(item);
    const record = ledger.recordOf(item);
    // A new write after an edit or undo must not replay an earlier one. A failed write appends nothing, so its retry keeps the key.
    const named = options.run === undefined ? item.key : `${item.key}\u0000${options.run}`;
    const recordCount = ledger.recordCount?.(item) ?? 0;
    const keyFor = (start?: number) => idempotencyKeyOf(plan.source, named, item.digest, start, state === "changed" ? record?.d : undefined, recordCount);
    const destination = destinationOf(item.owner);
    let counted: "written" | "updated" | "done" | "left" = "written";
    try {
      if (state === "done") {
        counted = "done";
        if (record?.p === 0 && record.pre !== 1 && item.type === "memory") {
          if (await patch(destination, item, record.e)) ledger.record({ ...record, p: 1 });
          else provenancePending += 1;
        }
      } else if (item.type === "memory") {
        // A text in the source that is now short enough to be a memory: the memory is written, the old text goes to the trash.
        const shrank = state === "changed" && record?.t === "text";
        const correcting = !shrank && state === "changed" && record?.id !== undefined && destination.target.memories.correct !== undefined;
        if (state === "changed" && !correcting && !shrank) changedWithoutId += 1;
        counted = correcting || shrank ? "updated" : "written";
        await writeMemory(item, destination, record, correcting, keyFor());
        if (shrank) {
          shrankIntoMemory += 1;
          const remove = destination.target.entries.delete;
          if (record?.e !== undefined && remove !== undefined) {
            try {
              await run.attempt(() => remove.call(destination.target.entries, record.e as string));
            } catch (error) {
              if (error instanceof Stop) throw error;
            }
          }
        }
      } else if (item.type === "text") {
        // A memory in the source that grew past 2,000 characters: it becomes a text, and the old memory is forgotten.
        const grew = state === "changed" && record?.t === "memory";
        if (state === "changed" && !grew) {
          counted = "left";
          leave("changed_text");
        } else {
          const result = await run.attempt(() =>
            destination.target.entries.ingest(
              {
                kind: "text",
                text: item.text,
                title: item.title,
                metadata: provenance(item, plan.source),
                redact_secrets: redact,
                ...(item.occurredAt === undefined ? {} : { occurred_at: item.occurredAt }),
              },
              { idempotencyKey: keyFor() },
            ),
          );
          const entry = entryIdOf(result);
          ledger.record({ ...base(item, destination), ...(entry === undefined ? {} : { e: entry }) });
          if (entry !== undefined) samples.push({ target: destination.target, kind: "entry", id: entry });
          if (grew) {
            counted = "updated";
            grewIntoText += 1;
            const forget = destination.target.memories.forget;
            if (record?.id === undefined || record.pre === 1 || forget === undefined) grewKept += 1;
            else {
              try {
                await run.attempt(() => forget.call(destination.target.memories, record.id as string));
              } catch (error) {
                if (error instanceof Stop) throw error;
                grewKept += 1;
              }
            }
          }
        }
      } else if (item.type === "conversation") {
        let messages = item.messages;
        let start: number | undefined;
        if (state === "changed") {
          const sent = record?.n;
          if (record === undefined || !wrote(record, item)) {
            counted = "left";
            leave("changed_conversation");
          } else {
            messages = item.messages.slice(sent);
            start = sent;
          }
        }
        if (counted !== "left") {
          const result = await run.attempt(() =>
            destination.target.conversations.add(
              messages.map((message) => ({ role: message.role, content: message.content, ...(message.timestamp === undefined ? {} : { timestamp: message.timestamp }) })),
              {
                sessionId: item.sessionId,
                metadata: provenance(item, plan.source),
                redactSecrets: redact,
                idempotencyKey: keyFor(start),
                ...(item.title === undefined ? {} : { title: item.title }),
              },
            ),
          );
          const entry = entryIdOf(result) ?? record?.e;
          ledger.record({ ...base(item, destination), n: item.messages.length, ...(entry === undefined ? {} : { e: entry }) });
          if (entry !== undefined && start === undefined) samples.push({ target: destination.target, kind: "entry", id: entry });
        }
      } else {
        const result = await run.attempt(() =>
          destination.target.files.write(item.path, item.text, {
            idempotencyKey: keyFor(),
            metadata: provenance(item, plan.source),
            ...(item.occurredAt === undefined ? {} : { occurredAt: item.occurredAt }),
            ...(item.memoryExclude === true ? { memoryExclude: true } : {}),
          }),
        );
        const entry = entryIdOf(result);
        const version = field(result, "version_id");
        // A file that was at this path before this import is not taken away with it.
        const there = options.run !== undefined && record === undefined && isObject(result) && (result.previous_version_id !== undefined || result.version_created === false);
        ledger.record({ ...base(item, destination, record), ...(entry === undefined ? {} : { e: entry }), ...(options.run === undefined || version === undefined ? {} : { v: version }), ...(there ? { pre: 1 as const } : {}) });
        if (entry !== undefined) samples.push({ target: destination.target, kind: "entry", id: entry });
      }
    } catch (error) {
      const facts = factsOf(error);
      const message = messageOf(error);
      if (error instanceof Stop) {
        // A memory written before its provenance update hit a stop is counted in writeMemory.
        const wroteFirst = item.type === "memory" && ledger.has(item) === "done" && state !== "done";
        if (!wroteFirst) failed.push({ key: item.key, type: item.type, message, ...(item.sourceId === undefined ? {} : { sourceId: item.sourceId }) });
        notAttempted = items.length - index - 1;
        stopped = message;
        stoppedBy = error.reason;
        break;
      }
      // Not an API error (progress could not be saved, for one): stop here and say why.
      if (facts.status === undefined) throw error;
      failed.push({
        key: item.key,
        type: item.type,
        message,
        ...(item.sourceId === undefined ? {} : { sourceId: item.sourceId }),
        ...(facts.status === undefined ? {} : { status: facts.status }),
        ...(facts.code === undefined ? {} : { code: facts.code }),
      });
      const signature = `${String(facts.status)}:${facts.code ?? ""}`;
      sameFailures = signature === lastFailure ? sameFailures + 1 : 1;
      lastFailure = signature;
      if (sameFailures >= 5) {
        stopped = `Five items in a row failed the same way: ${message}`;
        stoppedBy = "repeated";
        notAttempted = items.length - index - 1;
        break;
      }
      continue;
    }
    if (counted === "done") alreadyDone += 1;
    else if (counted === "updated") {
      updated += 1;
      count(destination);
    } else if (counted === "written") {
      written += 1;
      count(destination);
    }
    if (counted !== "left") {
      lastFailure = "";
      sameFailures = 0;
    }
  }
  options.onProgress?.({ done: items.length - notAttempted, total: items.length, written: written + updated, failed: failed.length });

  const notes: string[] = [];
  if (changedWithoutId > 0) {
    notes.push(`${changedWithoutId.toLocaleString("en-US")} ${changedWithoutId === 1 ? "memory" : "memories"} changed in the source; the earlier wording imported by 0.11.7 is still in Mirabase.`);
  }
  if (grewIntoText > 0) {
    notes.push(
      `${grewIntoText.toLocaleString("en-US")} ${grewIntoText === 1 ? "memory" : "memories"} grew past 2,000 characters in the source and ${grewIntoText === 1 ? "is" : "are"} now ${grewIntoText === 1 ? "a text" : "texts"}; the earlier ${grewIntoText === 1 ? "memory was" : "memories were"} forgotten (restorable)${grewKept > 0 ? `, except ${grewKept.toLocaleString("en-US")} that could not be and ${grewKept === 1 ? "is" : "are"} still in Mirabase` : ""}.`,
    );
  }
  if (shrankIntoMemory > 0) {
    notes.push(`${shrankIntoMemory.toLocaleString("en-US")} ${shrankIntoMemory === 1 ? "text is" : "texts are"} now short enough to be ${shrankIntoMemory === 1 ? "a memory" : "memories"}; the earlier ${shrankIntoMemory === 1 ? "text was" : "texts were"} moved to the trash.`);
  }
  const report: Report = {
    written,
    updated,
    alreadyDone,
    failed,
    leftOut: [...leftOut].map(([reason, n]) => ({ reason, count: n })),
    notAttempted,
    provenancePending,
    waitedSeconds: run.waited,
    spaces: [...spaceCounts.values()],
    withheld,
    notes,
    ...(stopped === undefined ? {} : { stopped }),
    ...(stoppedBy === undefined ? {} : { stoppedBy }),
    ...(interrupted ? { interrupted } : {}),
  };
  if (options.verify === true) return { ...report, verification: await verify(samples) };
  return report;
}

function pick<T>(list: readonly T[], count: number): T[] {
  const copy = [...list];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[other]] = [copy[other] as T, copy[index] as T];
  }
  return copy.slice(0, count);
}

/** Reads up to five memories and five Entries written in this run back from Mirabase. Reads only. */
export async function verify(samples: readonly Sample[]): Promise<Verification> {
  const result = { memories: { checked: 0, matched: 0 }, entries: { checked: 0, matched: 0 } };
  for (const sample of pick(
    samples.filter((entry) => entry.kind === "memory"),
    5,
  )) {
    const get = sample.target.memories.get;
    if (get === undefined) continue;
    result.memories.checked += 1;
    try {
      const memory = await get.call(sample.target.memories, sample.id);
      if (field(memory, "text")?.trim() === sample.text?.trim()) result.memories.matched += 1;
    } catch {
      // Counted as not matched.
    }
  }
  for (const sample of pick(
    samples.filter((entry) => entry.kind === "entry"),
    5,
  )) {
    const get = sample.target.entries.get;
    if (get === undefined) continue;
    result.entries.checked += 1;
    try {
      const entry = await get.call(sample.target.entries, sample.id);
      if (field(entry, "id") === sample.id || isObject(entry)) result.entries.matched += 1;
    } catch {
      // Counted as not matched.
    }
  }
  return result;
}

export interface UndoReport {
  readonly forgotten: number;
  readonly deleted: number;
  readonly keptPreexisting: number;
  /** Memories and files whose earlier contents were put back. Only for an import that keeps its runs apart. */
  readonly restored?: number;
  readonly failed: readonly { readonly key: string; readonly message: string }[];
  readonly stopped?: string;
  readonly stoppedBy?: StopReason;
}

/** The memory or Entry a record names in Mirabase (ids are unique across Spaces), or undefined when it names none. */
function undoTarget(record: StateRecord): string | undefined {
  if (record.t === "memory") return record.id === undefined ? undefined : `memory\u0000${record.id}`;
  return record.e === undefined ? undefined : `entry\u0000${record.e}`;
}

/** The records of a state file by the memory or Entry they name, in file order. */
function byTarget(records: Iterable<StateRecord>): { groups: Map<string, StateRecord[]>; unnamed: StateRecord[] } {
  const groups = new Map<string, StateRecord[]>();
  const unnamed: StateRecord[] = [];
  for (const record of records) {
    const target = undoTarget(record);
    if (target === undefined) unnamed.push(record);
    else {
      const group = groups.get(target);
      if (group === undefined) groups.set(target, [record]);
      else group.push(record);
    }
  }
  return { groups, unnamed };
}

/**
 * What undo would do with the records of a state file: each memory and Entry once, even when several records name it
 * (a file written under both `generic` and `markdown` keeps a record under each). A memory is left alone only when
 * every record of it says it existed before the import. A caller that carries out the plan itself must mark as undone
 * every record that names the same memory or Entry id, as {@link undoImport} does, or the next undo tries it again.
 */
export function undoPlan(records: Iterable<StateRecord>): { memories: StateRecord[]; entries: StateRecord[]; preexisting: number } {
  const memories: StateRecord[] = [];
  const entries: StateRecord[] = [];
  const { groups, unnamed } = byTarget(records);
  let preexisting = unnamed.filter((record) => record.t === "memory" && record.pre === 1).length;
  for (const group of groups.values()) {
    const first = group[0] as StateRecord;
    if (first.t !== "memory") entries.push(first);
    else {
      const ours = group.find((record) => record.pre !== 1);
      if (ours === undefined) preexisting += 1;
      else memories.push(ours);
    }
  }
  return { memories, entries, preexisting };
}

/**
 * Takes an import back out: memories it created are forgotten (restorable), Entries it created are moved to the
 * trash. Memories that existed before the import are left alone, and so are the Spaces.
 */
export async function undoImport(
  target: Target,
  records: Iterable<StateRecord>,
  options: Pick<ApplyOptions, "sleep" | "apiOrigin" | "onWait" | "signal"> & { onUndone: (key: string) => void },
): Promise<UndoReport> {
  const all = [...records];
  const { memories, entries, preexisting } = undoPlan(all);
  // Every record that names the same memory or Entry is marked undone with it.
  const { groups } = byTarget(all);
  const run = runner(options);
  let forgotten = 0;
  let deleted = 0;
  const failed: { key: string; message: string }[] = [];
  const steps: { record: StateRecord; call: () => Promise<unknown> }[] = [
    ...memories.map((record) => ({
      record,
      call: () => {
        const forget = target.memories.forget;
        if (forget === undefined) throw new Error("This client cannot forget memories.");
        return forget.call(target.memories, record.id as string);
      },
    })),
    ...entries.map((record) => ({
      record,
      call: () => {
        const remove = target.entries.delete;
        if (remove === undefined) throw new Error("This client cannot delete Entries.");
        return remove.call(target.entries, record.e as string);
      },
    })),
  ];
  for (const { record, call } of steps) {
    if (options.signal?.aborted === true) break;
    try {
      await run.attempt(call);
    } catch (error) {
      if (error instanceof Stop) return { forgotten, deleted, keptPreexisting: preexisting, failed: [...failed, { key: record.k, message: error.message }], stopped: error.message };
      // Already gone counts as undone.
      if (factsOf(error).status !== 404) {
        failed.push({ key: record.k, message: messageOf(error) });
        continue;
      }
    }
    if (record.t === "memory") forgotten += 1;
    else deleted += 1;
    // The record undo acted on goes last: if the run stops in between, the next undo still finds it.
    for (const named of groups.get(undoTarget(record) as string) ?? []) if (named !== record) options.onUndone(named.k);
    options.onUndone(record.k);
  }
  return { forgotten, deleted, keptPreexisting: preexisting, failed };
}
