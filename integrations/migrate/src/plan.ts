/**
 * What an export becomes: a list of things to write to Mirabase. Each item has a key that names the source item (the
 * same every time it is read, even after its content changed) and a digest of its content, so an import can be run
 * again: what is unchanged is passed over, what grew or changed is handled as such, and nothing is written twice.
 */
import { createHash } from "node:crypto";

export type Source =
  | "mem0"
  | "zep"
  | "graphiti"
  | "letta"
  | "hindsight"
  | "chatgpt"
  | "claude"
  | "claude-code"
  | "openwebui"
  | "langgraph"
  | "memos"
  | "supermemory"
  | "cognee"
  | "markdown"
  | "agents"
  | "generic";

/** Provenance carried onto Mirabase metadata: string values, or lists of them. */
export type Meta = Record<string, string | readonly string[]>;

export interface PlanMessage {
  readonly role: string;
  readonly content: string;
  readonly timestamp?: string;
  /** The message's id in the source. Not sent; it only makes the digest notice an edited message. */
  readonly id?: string;
}

interface ItemBase {
  /** Names the source item. Stable when its content changes. Items of different owners can share one: an id is not always unique across users. */
  readonly key: string;
  /** sha256 (hex) of the content: the memory's text, the text body, the messages or the file's text. */
  readonly digest: string;
  /** Keys that version 0.11.7 gave the same item, so its state files still match. */
  readonly aliases?: readonly string[];
  /** The end user (or agent) the source filed this under. Items with different owners should not share a Space. */
  readonly owner?: string;
  /** The item's id in the source, for reports and provenance. */
  readonly sourceId?: string;
  /** Provenance from the source, written as metadata. */
  readonly meta?: Meta;
  /** When the source says it happened (RFC 3339). */
  readonly occurredAt?: string;
}

export type PlanItem =
  | (ItemBase & { readonly type: "memory"; readonly text: string; readonly memoryKind: string })
  | (ItemBase & { readonly type: "text"; readonly title: string; readonly text: string })
  | (ItemBase & { readonly type: "conversation"; readonly sessionId: string; readonly title?: string; readonly messages: readonly PlanMessage[]; readonly start: number })
  | (ItemBase & {
      readonly type: "file";
      readonly path: string;
      readonly text: string;
      /** Mirabase stores and finds the file, and distils no memories from it. */
      readonly memoryExclude?: true;
    });

export interface Skipped {
  /** A code; `skipLabel` turns it into words. */
  readonly reason: string;
  readonly count: number;
}

export interface Plan {
  readonly source: Source;
  /** Source records seen: every one is an item or counted in `skipped`. */
  readonly read: number;
  readonly items: readonly PlanItem[];
  readonly skipped: readonly Skipped[];
  /** Things the reader should know about how the export was read. */
  readonly notes: readonly string[];
  /** Source ids of items that were not planned because they look like a credential. */
  readonly withheld?: readonly string[];
  /** Totals that pages of a list promise, reconciled across files by {@link pageNotes}. */
  readonly pages?: readonly PageCount[];
}

/** What one page of a paged list says about the whole list. */
export interface PageCount {
  /** The list it is a page of, such as `mem0` or `zep thread t-1`. Pages with the same scope are added up. */
  readonly scope: string;
  /** What the list holds, for the note: `memories`, `messages of thread t-1`. */
  readonly what: string;
  readonly total: number;
  readonly rows: number;
}

/** A note for every list whose pages, all files together, hold fewer rows than the list's total. */
export function pageNotes(pages: readonly PageCount[]): string[] {
  const scopes = new Map<string, { what: string; total: number; rows: number }>();
  for (const page of pages) {
    const seen = scopes.get(page.scope) ?? { what: page.what, total: 0, rows: 0 };
    seen.total = Math.max(seen.total, page.total);
    seen.rows += page.rows;
    scopes.set(page.scope, seen);
  }
  return [...scopes.values()]
    .filter((scope) => scope.rows < scope.total)
    .map((scope) => `${scope.rows.toLocaleString("en-US")} of ${scope.total.toLocaleString("en-US")} ${scope.what} are in these files: export the other pages too.`);
}

/** One memory is at most this long in Mirabase; a longer statement is imported as a text Entry. */
export const MEMORY_MAX_CHARACTERS = 2000;
/** Messages per conversation batch (the API takes up to 1000; smaller batches are distilled sooner). */
export const MESSAGES_PER_BATCH = 200;

/** The key function of version 0.11.7: it hashed the content in, so it changed with the content. */
export function keyOf(source: Source, type: string, id: string, content: string): string {
  const digest = createHash("sha256").update([source, type, id, content].join("\u0000")).digest("hex");
  return `migrate-${source}-${digest.slice(0, 40)}`;
}

/** The key of an item that has an id in the source. */
export function identityKey(source: Source, type: string, id: string): string {
  return keyOf(source, type, id, "");
}

/** The key of a row that has no id in the source: its content, and who it belongs to. */
export function contentKey(source: Source, type: string, body: string, owner: string | undefined): string {
  return keyOf(source, type, "", `${owner ?? ""}\u0000${body}`);
}

export function digestOf(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/** The digest of a list of messages; the digest of a prefix of it is how a grown conversation is recognised. */
export function messagesDigest(messages: readonly PlanMessage[]): string {
  return digestOf(JSON.stringify(messages));
}

export type Fields = Record<string, unknown>;

export function isObject(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function text(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() !== "" ? value : undefined;
}

/** An RFC 3339 time with seconds, or nothing when the source's value cannot be read as a time. */
export function instant(value: unknown): string | undefined {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    // Seconds or milliseconds since 1970.
    const ms = value < 1e11 ? value * 1000 : value;
    const date = new Date(ms);
    return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
  }
  if (typeof value !== "string" || value === "") return undefined;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? undefined : new Date(parsed).toISOString();
}

/** Strings of a list, or a single string as a list of one. */
export function strings(value: unknown): string[] {
  if (typeof value === "string") return value.trim() === "" ? [] : [value];
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string" && entry.trim() !== "") : [];
}

/** Drops the keys whose value is undefined or an empty list, so optional properties stay absent. */
export function compact(meta: Record<string, string | readonly string[] | undefined>): Meta {
  const out: Record<string, string | readonly string[]> = {};
  for (const [key, value] of Object.entries(meta)) {
    if (value === undefined) continue;
    if (typeof value !== "string" && value.length === 0) continue;
    if (typeof value === "string" && value.trim() === "") continue;
    out[key] = value;
  }
  return out;
}

/** Counts why items were left out, so the report can say so without listing every one. */
export class SkipLog {
  private readonly counts = new Map<string, number>();

  add(reason: string, count = 1): void {
    if (count > 0) this.counts.set(reason, (this.counts.get(reason) ?? 0) + count);
  }

  list(): Skipped[] {
    return [...this.counts].map(([reason, count]) => ({ reason, count }));
  }

  total(): number {
    let sum = 0;
    for (const count of this.counts.values()) sum += count;
    return sum;
  }
}

const optional = <K extends string, V>(key: K, value: V | undefined): { [P in K]?: V } => (value === undefined ? {} : ({ [key]: value } as { [P in K]: V }));

export interface StatementOptions {
  readonly owner?: string | undefined;
  readonly memoryKind?: string | undefined;
  readonly occurredAt?: string | undefined;
  readonly label: string;
  readonly meta?: Meta | undefined;
  /** The id version 0.11.7 used for a row without one (`row-3`), for its key. */
  readonly legacyId?: string | undefined;
  /** The id shown and carried as `source_id`, when `id` is made unique with more than the source's own id. */
  readonly sourceId?: string | undefined;
}

/**
 * A statement as a memory, or as a text Entry when it is too long to be one. `id` is the source's own id, or
 * undefined when the row has none: the key is then made from the content, so reordered rows keep their keys.
 */
export function statement(source: Source, id: string | undefined, body: string, options: StatementOptions): PlanItem {
  const isMemory = Array.from(body).length <= MEMORY_MAX_CHARACTERS;
  const type = isMemory ? "memory" : "text";
  // Keyed by the source id alone, not by what it became: a memory that grows past the limit is still the same item.
  const key = id === undefined ? contentKey(source, type, body, options.owner) : identityKey(source, "statement", id);
  const aliasId = id ?? options.legacyId;
  const base = {
    key,
    digest: digestOf(body),
    ...(aliasId === undefined ? {} : { aliases: [keyOf(source, type, aliasId, body)] }),
    ...optional("owner", options.owner),
    ...optional("sourceId", options.sourceId ?? id),
    ...(options.meta === undefined || Object.keys(options.meta).length === 0 ? {} : { meta: options.meta }),
    ...optional("occurredAt", options.occurredAt),
  };
  if (isMemory) return { type: "memory", text: body, memoryKind: options.memoryKind ?? "decision", ...base };
  const firstLine = body.trim().split("\n", 1)[0] ?? "";
  return { type: "text", title: `${options.label}: ${Array.from(firstLine).slice(0, 80).join("")}`, text: body, ...base };
}

/** A text Entry with an id in the source (or none: then its key is made from its content). */
export function textItem(
  source: Source,
  id: string | undefined,
  title: string,
  body: string,
  options: { owner?: string | undefined; occurredAt?: string | undefined; meta?: Meta | undefined; legacyKey?: string | undefined; sourceId?: string | undefined } = {},
): PlanItem {
  const key = id === undefined ? contentKey(source, "text", body, options.owner) : identityKey(source, "text", id);
  const legacy = options.legacyKey ?? (id === undefined ? undefined : keyOf(source, "text", id, body));
  return {
    type: "text",
    key,
    digest: digestOf(body),
    title: Array.from(title).slice(0, 512).join(""),
    text: body,
    ...(legacy === undefined ? {} : { aliases: [legacy] }),
    ...optional("owner", options.owner),
    ...optional("sourceId", options.sourceId ?? id),
    ...(options.meta === undefined || Object.keys(options.meta).length === 0 ? {} : { meta: options.meta }),
    ...optional("occurredAt", options.occurredAt),
  };
}

/** A file at `path`. The path is its identity; a later run with other contents writes a new version. */
export function fileItem(
  source: Source,
  path: string,
  body: string,
  options: {
    owner?: string | undefined;
    sourceId?: string | undefined;
    occurredAt?: string | undefined;
    meta?: Meta | undefined;
    legacyKey?: string | undefined;
    aliases?: readonly string[] | undefined;
  } = {},
): PlanItem {
  const aliases = [...new Set([options.legacyKey ?? keyOf(source, "file", path, body), ...(options.aliases ?? [])])];
  return {
    type: "file",
    key: identityKey(source, "file", path),
    digest: digestOf(body),
    path,
    text: body,
    aliases,
    ...optional("owner", options.owner),
    ...optional("sourceId", options.sourceId),
    ...(options.meta === undefined || Object.keys(options.meta).length === 0 ? {} : { meta: options.meta }),
    ...optional("occurredAt", options.occurredAt),
  };
}

/** A conversation as batches of at most {@link MESSAGES_PER_BATCH} messages under one session id. */
export function conversation(
  source: Source,
  sessionId: string,
  messages: readonly PlanMessage[],
  options: { owner?: string | undefined; title?: string | undefined; meta?: Meta | undefined; occurredAt?: string | undefined },
): PlanItem[] {
  const items: PlanItem[] = [];
  for (let start = 0; start < messages.length; start += MESSAGES_PER_BATCH) {
    const batch = messages.slice(start, start + MESSAGES_PER_BATCH);
    const part = Math.floor(start / MESSAGES_PER_BATCH);
    // 0.11.7 hashed role, content and timestamp only.
    const legacy = batch.map((message) => ({ role: message.role, content: message.content, ...optional("timestamp", message.timestamp) }));
    items.push({
      type: "conversation",
      key: identityKey(source, "conversation", `${sessionId}#${String(start)}`),
      digest: messagesDigest(batch),
      aliases: [keyOf(source, "conversation", `${sessionId}#${String(part)}`, JSON.stringify(legacy))],
      sessionId,
      start,
      messages: batch,
      sourceId: sessionId,
      ...optional("title", options.title),
      ...optional("owner", options.owner),
      ...(options.meta === undefined || Object.keys(options.meta).length === 0 ? {} : { meta: options.meta }),
      ...optional("occurredAt", options.occurredAt ?? batch[0]?.timestamp),
    });
  }
  return items;
}

/** When the source says an item last changed: its update time, else when it happened, else when it was made. */
function timeOf(item: PlanItem): string | undefined {
  const meta = item.meta ?? {};
  const updated = meta.source_updated_at;
  const created = meta.source_created_at;
  return (typeof updated === "string" ? updated : undefined) ?? item.occurredAt ?? (typeof created === "string" ? created : undefined);
}

/** The project the source filed an item under, or "" when it names none. */
function projectOf(item: PlanItem): string {
  const project = item.meta?.source_project;
  return typeof project === "string" ? project : "";
}

/** True when the source says `item` changed after `other`. */
export function changedLater(item: PlanItem, other: PlanItem): boolean {
  const mine = timeOf(item);
  const theirs = timeOf(other);
  return mine !== undefined && theirs !== undefined && mine > theirs;
}

/**
 * The same item read twice (two files that overlap, a list that repeats a row) is planned once. When the two copies
 * differ, the one the source changed last is kept, whatever order the files were named in; without dates to tell,
 * the first is kept and counted as such. Rows of two users are never copies of each other, also with the same id, and
 * neither are the same words of two projects: each says something about its own.
 */
export function unique(items: readonly PlanItem[], skipped: SkipLog): PlanItem[] {
  const at = new Map<string, number>();
  const kept: PlanItem[] = [];
  for (const item of items) {
    const byKey = `${item.key}\u0000${item.owner ?? ""}`;
    const byText = item.type === "memory" ? `memory\u0000${item.owner ?? ""}\u0000${projectOf(item)}\u0000${item.text.trim()}` : undefined;
    const index = at.get(byKey) ?? (byText === undefined ? undefined : at.get(byText));
    if (index === undefined) {
      at.set(byKey, kept.length);
      if (byText !== undefined) at.set(byText, kept.length);
      kept.push(item);
      continue;
    }
    const other = kept[index] as PlanItem;
    if (other.key !== item.key || other.digest === item.digest) {
      skipped.add("duplicate");
      continue;
    }
    const mine = timeOf(item);
    const theirs = timeOf(other);
    if (mine === undefined || theirs === undefined || mine === theirs) {
      skipped.add("conflicting_copy");
      continue;
    }
    skipped.add("superseded_copy");
    if (changedLater(item, other)) {
      kept[index] = item;
      if (byText !== undefined) at.set(byText, index);
    }
  }
  return kept;
}

const INVISIBLE = /\p{Default_Ignorable_Code_Point}/gu;

/** Unicode case folding as the engine does it (`ı` is left alone). */
function caseFold(value: string): string {
  let folded = "";
  for (const codePoint of value) folded += codePoint === "ı" ? codePoint : codePoint.toUpperCase().toLowerCase();
  return folded;
}

/** The key the engine resolves a path by: `/Team/Persona.md` and `/team/persona.md` are one file. */
export function pathKey(path: string): string {
  const once = caseFold(path.normalize("NFKC")).normalize("NFKC");
  return caseFold(once).normalize("NFKC").replace(INVISIBLE, "");
}

/** `a/b.md` with `-tag` before its extension: `a/b-tag.md`. */
function withSuffix(path: string, tag: string): string {
  const slash = path.lastIndexOf("/");
  const dot = path.lastIndexOf(".");
  return dot > slash + 1 ? `${path.slice(0, dot)}-${tag}${path.slice(dot)}` : `${path}-${tag}`;
}

/**
 * Different source files whose names become the same Mirabase path once made safe (`a b.md` and `a-b.md`), or that
 * differ only in case, would overwrite each other. Every one after the first gets a short, stable tag made from its
 * source id, so each is kept. With `spacePerOwner` only the files of one owner can meet: two owners' files at one path
 * go to different Spaces, and keep the names they have when each owner is imported alone.
 */
export function separateFiles(source: Source, items: readonly PlanItem[], options: { spacePerOwner?: boolean | undefined } = {}): { items: PlanItem[]; renamed: string[] } {
  const placeOf = (item: PlanItem, path: string) => `${options.spacePerOwner === true ? (item.owner ?? "") : ""}\u0000${pathKey(path)}`;
  const taken = new Map<string, PlanItem & { type: "file" }>();
  const renamed: string[] = [];
  const out: PlanItem[] = [];
  for (const item of items) {
    if (item.type !== "file") {
      out.push(item);
      continue;
    }
    const first = taken.get(placeOf(item, item.path));
    if (first === undefined || (first.sourceId === item.sourceId && first.text === item.text)) {
      if (first === undefined) taken.set(placeOf(item, item.path), item);
      out.push(item);
      continue;
    }
    const tag = digestOf(item.sourceId ?? item.text).slice(0, 8);
    let path = withSuffix(item.path, tag);
    for (let n = 2; taken.has(placeOf(item, path)); n += 1) path = withSuffix(item.path, `${tag}-${String(n)}`);
    // No 0.11.7 alias: version 0.11.7 wrote this file over the first one, so it is written again under its own name.
    // `markdown` and `generic` folder imports still recognise each other's renamed key so switching between them stays idempotent.
    const { aliases: _aliases, ...rest } = item;
    const mirrorSource: Source | undefined = source === "markdown" ? "generic" : source === "generic" ? "markdown" : undefined;
    const moved: PlanItem & { type: "file" } = {
      ...rest,
      path,
      key: identityKey(source, "file", path),
      ...(mirrorSource === undefined ? {} : { aliases: [identityKey(mirrorSource, "file", path)] }),
    };
    taken.set(placeOf(item, path), moved);
    renamed.push(`${item.sourceId ?? item.path} → ${path}`);
    out.push(moved);
  }
  return { items: out, renamed };
}

/** The note for files that were given a distinct name. */
export function renamedNote(renamed: readonly string[]): string {
  const shown = renamed.slice(0, 3).join(", ");
  const many = renamed.length !== 1;
  return `${renamed.length.toLocaleString("en-US")} ${many ? "files have names" : "file has a name"} that another file also takes once made safe for a path, so ${many ? "each was" : "it was"} given its own: ${shown}${renamed.length > 3 ? ", ..." : ""}.`;
}

/** The finished plan of one reader: colliding file names separated, duplicates removed, every record accounted for. */
export function finish(source: Source, items: readonly PlanItem[], skipped: SkipLog, notes: readonly string[]): Plan {
  const separated = separateFiles(source, items);
  const kept = unique(separated.items, skipped);
  const extra = separated.renamed.length === 0 ? [] : [renamedNote(separated.renamed)];
  return { source, read: kept.length + skipped.total(), items: kept, skipped: skipped.list(), notes: [...new Set([...notes, ...extra])] };
}

/** A path segment made safe for a Mirabase file path. */
export function segment(value: string): string {
  const safe = trimDashesAndDots(value.normalize("NFKC").replace(/[^\p{L}\p{N}._-]+/gu, "-"));
  return safe === "" ? "unnamed" : safe.slice(0, 80);
}

/** A relative path made of safe segments (`a/b c/d.md` → `a/b-c/d.md`); `..` and empty parts are dropped. */
export function safePath(relative: string): string {
  return relative
    .replaceAll("\\", "/")
    .split("/")
    .filter((part) => part !== "" && part !== "." && part !== "..")
    .map(segment)
    .join("/");
}

/** Drops leading and trailing "-" and "." in one linear pass (a `[-.]+$` pattern backtracks on long runs). */
function trimDashesAndDots(value: string): string {
  let start = 0;
  let end = value.length;
  while (start < end && (value[start] === "-" || value[start] === ".")) start += 1;
  while (end > start && (value[end - 1] === "-" || value[end - 1] === ".")) end -= 1;
  return value.slice(start, end);
}
