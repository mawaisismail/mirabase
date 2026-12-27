/**
 * What an import has written, so the same command can be run again. Version 2 is an append-only JSON Lines log:
 * a header that ties the log to one destination, then one record per item written. A later record for the same key
 * replaces the earlier one. Records are appended one at a time, so an interrupted run loses nothing it wrote.
 *
 * Version 1 (`{ version: 1, done: [...] }`, written by 0.11.7) is still read, and upgraded on the first `--apply`:
 * the old file is kept beside it as `<file>.v1.bak`.
 */
import { randomUUID } from "node:crypto";
import { appendFileSync, closeSync, existsSync, openSync, readFileSync, readSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";

import { isObject, type PlanItem } from "./plan.js";

export const STATE_VERSION = 2;

/** The log's default name is the first input's with this added: no export glob (`*.json`, `*.jsonl`) matches it. */
export const STATE_SUFFIX = ".mirabase-import.state";
/** The name earlier builds gave the log; still found and used when it is the one that exists. */
export const LEGACY_STATE_SUFFIX = ".mirabase-import.json";

function isDirectoryPath(targetPath: string): boolean {
  try {
    return statSync(targetPath).isDirectory();
  } catch {
    return false;
  }
}

/** The log of an import whose first input is `firstPath`: the existing one, else a new one with {@link STATE_SUFFIX}. */
export function defaultStateFile(firstPath: string): string {
  const abs = resolve(firstPath);
  const formatStatePath = (target: string): string =>
    isAbsolute(firstPath) ? target : relative(process.cwd(), target);

  const current = `${abs}${STATE_SUFFIX}`;
  const legacy = `${abs}${LEGACY_STATE_SUFFIX}`;
  if (existsSync(current)) return formatStatePath(current);
  if (existsSync(legacy)) return formatStatePath(legacy);

  if (isDirectoryPath(abs)) {
    const insideState = join(abs, `.${STATE_SUFFIX}`);
    if (existsSync(insideState)) return formatStatePath(insideState);
    const insideLegacy = join(abs, `.${LEGACY_STATE_SUFFIX}`);
    if (existsSync(insideLegacy)) return formatStatePath(insideLegacy);
  }

  return formatStatePath(current);
}

/** True for an import log (by its name, or by its header line), which a glob of export files can pick up. */
export function isStateFile(path: string): boolean {
  if (path.endsWith(STATE_SUFFIX) || path.endsWith(LEGACY_STATE_SUFFIX) || path.endsWith(`${LEGACY_STATE_SUFFIX}.v1.bak`)) return true;
  let head = "";
  try {
    const fd = openSync(path, "r");
    try {
      const buffer = Buffer.alloc(512);
      head = buffer.subarray(0, readSync(fd, buffer, 0, 512, 0)).toString("utf8");
    } finally {
      closeSync(fd);
    }
  } catch {
    return false;
  }
  return /^\s*\{\s*"mirabase_migrate_state"\s*:/u.test(head);
}

export interface Destination {
  /** The API's origin and path, normalised. */
  readonly api: string;
  /** `default`, `space:<id>` or `per-owner:<prefix>`. */
  readonly placement: string;
}

export interface StateHeader {
  readonly mirabase_migrate_state: 2;
  readonly source: string;
  readonly destination: Destination;
  readonly created_at: string;
}

export interface StateRecord {
  /** The item's key. */
  readonly k: string;
  /** The first 16 hex digits of the content digest. Absent: written, content unknown (upgraded from version 1). */
  readonly d?: string;
  readonly t?: PlanItem["type"];
  /** The Space written to (`""` for the default Space). */
  readonly sp?: string;
  /** The memory's id. */
  readonly id?: string;
  /** The Entry's id. */
  readonly e?: string;
  /** Messages written, for a conversation batch. */
  readonly n?: number;
  /** 0 while the provenance update is still owed. */
  readonly p?: 0 | 1;
  /** 1 when the memory already existed before this import (a deduplicated write): undo leaves it alone. */
  readonly pre?: 1;
  readonly sid?: string;
  /** The owner the item was filed under. Absent: it named none, or the record is from before owners were kept. */
  readonly o?: string;
  /** Set by undo: the item is no longer in Mirabase. */
  readonly undone?: true;
  /** The run that wrote it, when the import keeps its runs apart. */
  readonly r?: string;
  /** The record this one replaced: what was in Mirabase before the run changed it. Undo puts it back. */
  readonly pv?: StateRecord;
  /** The version a file write made. */
  readonly v?: string;
}

export type ItemState = "done" | "changed" | "new";

export class DestinationMismatchError extends Error {
  constructor(recorded: Destination, current: Destination) {
    super(
      `This import was recorded for ${recorded.api} (${recorded.placement}). You are now importing into ${current.api} (${current.placement}). Use --state <another file> to import the same export somewhere else.`,
    );
    this.name = "DestinationMismatchError";
  }
}

/** `https://API.example.com:443/` and `https://api.example.com` are one destination. */
export function normaliseApi(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.origin}${trimTrailingSlashes(parsed.pathname)}`;
  } catch {
    return trimTrailingSlashes(url);
  }
}

/** Drops trailing `/` in one linear pass (a `/\/+$/` regex backtracks on long runs of `/`). */
function trimTrailingSlashes(text: string): string {
  let end = text.length;
  while (end > 0 && text.charCodeAt(end - 1) === 47) end -= 1;
  return text.slice(0, end);
}

export function digestMark(digest: string): string {
  return digest.slice(0, 16);
}

function decode(file: string, bytes: Buffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new Error(`${file}: expected valid UTF-8 JSON for import state.`);
  }
}

type Parsed = { version: 1; done: string[] } | { version: 2; header: StateHeader; records: Map<string, StateRecord>; counts: Map<string, number> };

function isHeader(value: unknown): value is StateHeader {
  return (
    isObject(value) &&
    value.mirabase_migrate_state === STATE_VERSION &&
    typeof value.source === "string" &&
    isObject(value.destination) &&
    typeof value.destination.api === "string" &&
    typeof value.destination.placement === "string"
  );
}

function parse(file: string): Parsed | undefined {
  if (!existsSync(file)) return undefined;
  const body = decode(file, readFileSync(file));
  const firstLine = body.split("\n", 1)[0] ?? "";
  let first: unknown;
  try {
    first = JSON.parse(firstLine);
  } catch {
    first = undefined;
  }
  if (isHeader(first)) {
    const records = new Map<string, StateRecord>();
    const counts = new Map<string, number>();
    const lines = body.split("\n");
    for (let index = 1; index < lines.length; index += 1) {
      const line = lines[index] as string;
      if (line.trim() === "") continue;
      let record: unknown;
      try {
        record = JSON.parse(line);
      } catch {
        // A line cut short by a crash can only be the last one.
        if (lines.slice(index + 1).every((rest) => rest.trim() === "")) break;
        throw new Error(`${file}: line ${String(index + 1)} is not valid JSON. It is not an import state file this version can read.`);
      }
      if (!isObject(record) || typeof record.k !== "string") throw new Error(`${file}: line ${String(index + 1)} is not an import state record.`);
      records.delete(record.k);
      records.set(record.k, record as unknown as StateRecord);
      counts.set(record.k, (counts.get(record.k) ?? 0) + 1);
    }
    return { version: 2, header: first, records, counts };
  }
  let whole: unknown;
  try {
    whole = JSON.parse(body);
  } catch {
    throw new Error(`${file}: expected valid UTF-8 JSON for import state.`);
  }
  if (!isObject(whole) || whole.version !== 1 || Object.keys(whole).length !== 2 || !Array.isArray(whole.done) || !whole.done.every((key) => typeof key === "string")) {
    throw new Error(`${file} is not an import state file.`);
  }
  return { version: 1, done: whole.done as string[] };
}

/** The log of one import, open for appending. */
export class StateLog {
  private readonly live = new Map<string, StateRecord>();
  private readonly order = new Map<string, number>();
  private sequence = 0;

  private constructor(
    readonly file: string,
    readonly header: StateHeader,
    records: Map<string, StateRecord>,
    private readonly counts: Map<string, number>,
    private readonly writable: boolean,
  ) {
    for (const [key, record] of records) {
      if (record.undone !== true) {
        this.live.set(key, record);
        this.order.set(key, (this.sequence += 1));
      }
    }
  }

  /**
   * Opens the log of `file` for an import into `destination`, creating it, or upgrading a version 1 file, as needed.
   * Throws {@link DestinationMismatchError} when the log was written for another destination.
   */
  static open(file: string, header: { source: string; destination: Destination }, now: () => Date = () => new Date()): StateLog {
    const parsed = parse(file);
    const fresh: StateHeader = { mirabase_migrate_state: 2, source: header.source, destination: header.destination, created_at: now().toISOString() };
    if (parsed === undefined) {
      const fd = openSync(file, "wx", 0o600);
      try {
        writeFileSync(fd, `${JSON.stringify(fresh)}\n`);
      } finally {
        closeSync(fd);
      }
      return new StateLog(file, fresh, new Map(), new Map(), true);
    }
    if (parsed.version === 1) {
      const records = new Map(parsed.done.map((key) => [key, { k: key } as StateRecord]));
      const temporary = join(dirname(file), `.mirabase-${randomUUID()}.tmp`);
      const fd = openSync(temporary, "wx", 0o600);
      try {
        try {
          writeFileSync(fd, [fresh, ...records.values()].map((line) => `${JSON.stringify(line)}\n`).join(""));
        } finally {
          closeSync(fd);
        }
        renameSync(file, `${file}.v1.bak`);
        renameSync(temporary, file);
      } catch (error) {
        rmSync(temporary, { force: true });
        throw error;
      }
      return new StateLog(file, fresh, records, new Map([...records.keys()].map((key) => [key, 1])), true);
    }
    const recorded = parsed.header.destination;
    if (normaliseApi(recorded.api) !== normaliseApi(header.destination.api) || recorded.placement !== header.destination.placement) {
      throw new DestinationMismatchError(recorded, header.destination);
    }
    // Check that we can append before anything is sent.
    appendFileSync(file, "", { mode: 0o600 });
    return new StateLog(file, parsed.header, parsed.records, parsed.counts, true);
  }

  /** Reads a version 2 log without changing it (for undo and reports). */
  static read(file: string): StateLog {
    const parsed = parse(file);
    if (parsed === undefined) throw new Error(`${file}: no such file.`);
    if (parsed.version === 1) throw new Error(`${file} was written by version 0.11.7, which kept no ids. Run the import once with this version first.`);
    return new StateLog(file, parsed.header, parsed.records, parsed.counts, false);
  }

  /** The most recent live record of an item, across its key and earlier aliases. */
  recordOf(item: Pick<PlanItem, "key" | "aliases">): StateRecord | undefined {
    let latest: StateRecord | undefined;
    let latestOrder = -1;
    for (const key of [item.key, ...(item.aliases ?? [])]) {
      const record = this.live.get(key);
      if (record === undefined) continue;
      const order = this.order.get(key) ?? 0;
      if (order > latestOrder) {
        latest = record;
        latestOrder = order;
      }
    }
    return latest;
  }

  /** All recorded lines for an item, including earlier writes and undo, across its key and aliases. */
  recordCount(item: Pick<PlanItem, "key" | "aliases">): number {
    let count = 0;
    for (const key of new Set([item.key, ...(item.aliases ?? [])])) count += this.counts.get(key) ?? 0;
    return count;
  }

  has(item: Pick<PlanItem, "key" | "aliases" | "digest">): ItemState {
    const record = this.recordOf(item);
    if (record === undefined) return "new";
    if (record.d === undefined) return "done";
    return record.d === digestMark(item.digest) ? "done" : "changed";
  }

  record(record: StateRecord): void {
    if (!this.writable) throw new Error("The state file is open for reading only.");
    appendFileSync(this.file, `${JSON.stringify(record)}\n`, { mode: 0o600 });
    this.counts.set(record.k, (this.counts.get(record.k) ?? 0) + 1);
    if (record.undone === true) {
      this.live.delete(record.k);
      this.order.delete(record.k);
    } else {
      this.live.delete(record.k);
      this.live.set(record.k, record);
      this.order.set(record.k, (this.sequence += 1));
    }
  }

  /** Appends without the read-only check: undo writes its lines to a log it opened with {@link read}. */
  appendUndone(key: string): void {
    appendFileSync(this.file, `${JSON.stringify({ k: key, undone: true })}\n`, { mode: 0o600 });
    this.counts.set(key, (this.counts.get(key) ?? 0) + 1);
    this.live.delete(key);
    this.order.delete(key);
  }

  records(): Iterable<StateRecord> {
    return this.live.values();
  }

  get size(): number {
    return this.live.size;
  }
}

/** The keys an earlier run wrote (either version). */
export function readState(file: string): Set<string> {
  const parsed = parse(file);
  if (parsed === undefined) return new Set();
  if (parsed.version === 1) return new Set(parsed.done);
  return new Set([...parsed.records.values()].filter((record) => record.undone !== true).map((record) => record.k));
}

/** Writes a version 1 state file (kept for library callers of 0.11.7). */
export function writeState(file: string, done: ReadonlySet<string>): void {
  const temporary = join(dirname(file), `.mirabase-${randomUUID()}.tmp`);
  const fd = openSync(temporary, "wx", 0o600);
  try {
    try {
      writeFileSync(fd, `${JSON.stringify({ version: 1, done: [...done] })}\n`);
    } finally {
      closeSync(fd);
    }
    renameSync(temporary, file);
  } catch (error) {
    rmSync(temporary, { force: true });
    throw error;
  }
}
