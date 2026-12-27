/**
 * `mirabase-migrate pull openwebui`: saves the memories and the knowledge-base files of one Open WebUI account to a
 * folder, read-only, with the user's own API key. Open WebUI has no export for either; import never contacts it.
 *
 * The key is read by the caller from `OPENWEBUI_API_KEY` and is never printed or written. It is sent only after the
 * address has answered as an Open WebUI. The folder is built under a temporary name beside `out` and gets its name
 * only when everything was read, so a folder under that name is always complete:
 *
 * - `openwebui.json`: the Open WebUI version, and every knowledge base and file with its ids, dates and saved path
 * - `memories.json`: the memories as the API lists them
 * - `files/<knowledge base>/<name>`: each file as it was uploaded
 * - `text/<knowledge base>/<name>.txt`: the text Open WebUI holds for the file, when it is not what the file says
 *   itself: the text taken out of a PDF, or a note that was edited in Open WebUI after its upload
 *
 * Checked against Open WebUI 0.14.3 and 0.6.15, whose lists differ: the older one is a single array of every
 * knowledge base with its files, the newer one has pages.
 */
import { existsSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";

import { plural } from "../labels.js";
import { isObject, pathKey, segment } from "../plan.js";
import { type FetchDeps, fetchBytes, fetchJson, PullError } from "./http.js";

type Row = Record<string, unknown>;

export interface PullOpenwebuiOptions extends FetchDeps {
  readonly key: string;
  /** The folder to make. It must not exist. */
  readonly out: string;
  /** The address Open WebUI is opened at, such as `http://localhost:3000`. */
  readonly sourceUrl: string;
  /** Told about the memories, each knowledge base and the total. */
  readonly log?: ((line: string) => void) | undefined;
}

export interface PullOpenwebuiResult {
  /** `undefined` when Open WebUI does not let the account read memories. */
  readonly memories: number | undefined;
  readonly knowledgeBases: number;
  readonly files: number;
  /** Files Open WebUI lists but holds neither the original nor any text of. */
  readonly unavailable: number;
  readonly folder: string;
}

const RESERVED_ON_WINDOWS = /^(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/iu;

function baseOf(sourceUrl: string): string {
  let url: URL | undefined;
  try {
    url = new URL(sourceUrl);
  } catch {
    // Reported below.
  }
  if (url === undefined || !/^https?:$/u.test(url.protocol) || url.username !== "" || url.password !== "") {
    throw new PullError("--source-url must be the http or https address of your Open WebUI, such as http://localhost:3000.");
  }
  let path = url.pathname;
  while (path.endsWith("/")) path = path.slice(0, -1);
  return `${url.origin}${path}`;
}

const text = (value: unknown): string | undefined => (typeof value === "string" && value !== "" ? value : undefined);

/** A name another account may have chosen, safe to print. */
const printable = (value: string): string => value.replace(/\p{C}/gu, "");

/** Gives each name a path of its own below `folder`, also where case does not tell files apart. */
function namer(): (folder: string, name: string, extension?: string) => string {
  const taken = new Set<string>();
  return (folder, name, extension = "") => {
    const ending = segment(extname(name)) === "unnamed" ? "" : `.${segment(extname(name)).slice(0, 16)}`;
    const safe = segment(ending === "" ? name : name.slice(0, -extname(name).length)).slice(0, 80 - ending.length);
    const stem = RESERVED_ON_WINDOWS.test(`${safe}${ending}`) ? `_${safe}` : safe;
    let path = `${folder}/${stem}${ending}${extension}`;
    for (let n = 2; taken.has(pathKey(path)); n += 1) path = `${folder}/${stem}-${String(n)}${ending}${extension}`;
    taken.add(pathKey(path));
    return path;
  };
}

/** The bytes as text, or undefined when they are not UTF-8 text. */
function decoded(bytes: Uint8Array): string | undefined {
  if (bytes.includes(0)) return undefined;
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return undefined;
  }
}

const sameText = (left: string, right: string): boolean => left.replaceAll("\r\n", "\n").trim() === right.replaceAll("\r\n", "\n").trim();

export async function pullOpenwebui(options: PullOpenwebuiOptions): Promise<PullOpenwebuiResult> {
  const base = baseOf(options.sourceUrl);
  const log = options.log ?? (() => undefined);
  const out = resolve(options.out);
  const init = { method: "GET", headers: { Authorization: `Bearer ${options.key}`, Accept: "application/json" } };
  const json = (path: string) => fetchJson(`${base}${path}`, init, options);
  /** As `read`, or undefined when Open WebUI answers that it does not have it (0.6.15 says 400 for a file that is gone). */
  const ifHeld = async <T>(read: Promise<T>): Promise<T | undefined> => {
    try {
      return await read;
    } catch (error) {
      if (error instanceof PullError && (error.status === 404 || error.status === 400)) return undefined;
      throw error;
    }
  };

  // Open WebUI shows a key in full only when it is made, and shortened (`sk-…3cb`) after that. Such a key cannot be sent.
  if (!/^[\x21-\x7e]+$/u.test(options.key)) throw new PullError("The API key is not complete. Open WebUI shows a key in full only when it is made: copy it then, or make a new one.");
  // Refuses to overwrite, before anything is fetched.
  if (existsSync(out)) throw new PullError(`${options.out} exists already. Name another folder with --out.`);

  // Open WebUI answers an address it does not know with its web page, so the key waits until the address is right.
  const about = await fetchJson(`${base}/api/version`, { method: "GET", headers: { Accept: "application/json" } }, options).catch((error: unknown) => {
    throw error instanceof PullError ? new PullError(`${error.message} Check --source-url.`, error.status) : error;
  });
  const version = isObject(about) ? text(about.version) : undefined;
  if (version === undefined) throw new PullError(`${base} does not answer as an Open WebUI. Check --source-url.`);

  /** Every row of a paged list, or an error: a list that is cut short is never saved as the whole. */
  const everyPage = async (path: string, what: string): Promise<Row[]> => {
    const rows = new Map<string, Row>();
    let total = 0;
    for (let number = 1; ; number += 1) {
      const page = await json(`${path}${path.includes("?") ? "&" : "?"}page=${String(number)}`);
      if (!isObject(page) || !Array.isArray(page.items) || typeof page.total !== "number") throw new PullError(`${what}: Open WebUI ${version} answered with a list of a shape this command does not know.`);
      total = page.total;
      const before = rows.size;
      for (const row of page.items) if (isObject(row) && typeof row.id === "string") rows.set(row.id, row);
      // A page with nothing new also ends the list: a server or proxy that ignores `page` would repeat it for ever.
      if (rows.size === before || rows.size >= total) break;
    }
    if (rows.size !== total) throw new PullError(`${what}: read ${String(rows.size)} of ${String(total)}. The list may have changed meanwhile; run the command again.`);
    return [...rows.values()];
  };

  /** The knowledge bases this account made, and how many of other people's it can open. */
  const ownKnowledge = async (): Promise<{ own: Row[]; others: number }> => {
    const first = await json("/api/v1/knowledge/?page=1");
    if (Array.isArray(first)) {
      const me = await json("/api/v1/auths/");
      const id = isObject(me) ? text(me.id) : undefined;
      if (id === undefined) throw new PullError(`Open WebUI ${version} did not say whose key this is.`);
      const rows = first.filter(isObject);
      const own = rows.filter((row) => row.user_id === id);
      return { own, others: rows.length - own.length };
    }
    const own = await everyPage("/api/v1/knowledge/search?view_option=created", "Knowledge bases");
    return { own, others: isObject(first) && typeof first.total === "number" ? Math.max(0, first.total - own.length) : 0 };
  };

  const filesOf = async (row: Row, name: string): Promise<Row[]> => {
    if (Array.isArray(row.files)) return row.files.filter(isObject);
    const files = await everyPage(`/api/v1/knowledge/${encodeURIComponent(String(row.id))}/files`, `Files of ${name}`);
    // Open WebUI answers with an empty list when its database fails, so the count of the base is checked too.
    if (typeof row.file_count === "number" && row.file_count !== files.length) {
      throw new PullError(`Files of ${name}: read ${String(files.length)} of ${String(row.file_count)}. The list may have changed meanwhile; run the command again.`);
    }
    return files;
  };

  const partial = mkdtempSync(join(dirname(out), ".openwebui-pull-"));
  let complete = false;
  try {
    const write = (path: string, content: string | Uint8Array): void => {
      const target = join(partial, path);
      mkdirSync(dirname(target), { recursive: true, mode: 0o700 });
      writeFileSync(target, content, { flag: "wx", mode: 0o600 });
    };

    let memories: Row[] | undefined;
    try {
      const listed = await json("/api/v1/memories/");
      if (!Array.isArray(listed)) throw new PullError(`Memories: Open WebUI ${version} answered with a list of a shape this command does not know.`);
      // `user` repeats the account's name on every memory; `user_id` says the same.
      memories = listed.filter(isObject).map(({ user: _user, ...memory }) => memory);
      log(`  ${plural(memories.length, "memory", "memories")}`);
    } catch (error) {
      if (!(error instanceof PullError) || (error.status !== 404 && error.status !== 403)) throw error;
      log(`  Memories left out: they are turned off in this Open WebUI, or your account may not use them (${String(error.status)}).`);
    }
    if (memories !== undefined) write("memories.json", `${JSON.stringify(memories, null, 2)}\n`);

    const { own, others } = await ownKnowledge();
    const nameFolder = namer();
    const nameFile = namer();
    const knowledge: Row[] = [];
    let files = 0;
    let unavailable = 0;
    let external = 0;
    for (const row of own) {
      const name = printable(text(row.name) ?? String(row.id));
      // The files of an external knowledge base are in another system.
      if (isObject(row.meta) && row.meta.source === "external") {
        external += 1;
        continue;
      }
      const folder = nameFolder("", name.replaceAll(".", "-"));
      const saved: Row[] = [];
      for (const file of await filesOf(row, name)) {
        const id = String(file.id);
        const meta = isObject(file.meta) ? file.meta : {};
        const fileName = text(meta.name) ?? text(file.filename) ?? id;
        const at = `/api/v1/files/${encodeURIComponent(id)}`;
        const original = await ifHeld(fetchBytes(`${base}${at}/content`, init, options));
        const extracted = await ifHeld(json(`${at}/data/content`));
        const held = isObject(extracted) ? text(extracted.content) : undefined;
        const itself = original === undefined ? undefined : decoded(original);
        const path = original === undefined ? undefined : nameFile(`files${folder}`, fileName);
        const textPath = held === undefined || held.trim() === "" || (itself !== undefined && sameText(held, itself)) ? undefined : nameFile(`text${folder}`, fileName, ".txt");
        if (path !== undefined && original !== undefined) write(path, original);
        if (textPath !== undefined && held !== undefined) write(textPath, held);
        if (path === undefined && textPath === undefined) unavailable += 1;
        else files += 1;
        saved.push({
          id,
          user_id: file.user_id,
          name: fileName,
          directory: text(file.directory_path),
          content_type: text(meta.content_type),
          created_at: file.created_at,
          updated_at: file.updated_at,
          path,
          text_path: textPath,
        });
      }
      knowledge.push({ id: row.id, user_id: row.user_id, name: row.name, description: row.description, created_at: row.created_at, updated_at: row.updated_at, files: saved });
      log(`  ${name}: ${plural(saved.length, "file", "files")}`);
    }
    if (others > 0) log(`  Left out: ${plural(others, "knowledge base", "knowledge bases")} of other people that your account can open.`);
    if (external > 0) log(`  Left out: ${plural(external, "knowledge base", "knowledge bases")} kept in another system.`);
    if (unavailable > 0) log(`  ${plural(unavailable, "file is", "files are")} listed, but Open WebUI holds no content for ${unavailable === 1 ? "it" : "them"}.`);

    write("openwebui.json", `${JSON.stringify({ format: "mirabase-pull-openwebui", format_version: 1, openwebui_version: version, knowledge }, null, 2)}\n`);
    if (existsSync(out)) throw new PullError(`${options.out} exists already. Name another folder with --out.`);
    renameSync(partial, out);
    complete = true;
    log(`Saved ${memories === undefined ? "no memories" : plural(memories.length, "memory", "memories")} and ${plural(files, "file", "files")} of ${plural(knowledge.length, "knowledge base", "knowledge bases")} to ${options.out}.`);
    return { memories: memories?.length, knowledgeBases: knowledge.length, files, unavailable, folder: options.out };
  } finally {
    // An incomplete folder is never left where an import would read it as the whole.
    if (!complete) rmSync(partial, { recursive: true, force: true });
  }
}
