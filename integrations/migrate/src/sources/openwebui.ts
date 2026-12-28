/**
 * Open WebUI: the JSON file its chat export writes, for all chats or for one. The format is described in its
 * documentation (Chat Export & Import Format); this also follows what versions 0.6.15 and 0.14.3 write.
 *
 * A row keeps the chat under `chat`, beside the chat's id, its user and its times. Older exports hold the chat
 * itself, with `title` and `history` at the top of the row. `history.messages` is a tree: a regenerated answer or an
 * edited prompt starts another branch, and `history.currentId` names the last message of the branch being shown.
 *
 * Each chat becomes one Mirabase conversation (`openwebui-<id>`) holding that branch, under the user the row names.
 * Only what the user and the model wrote is kept: reasoning, tool calls and code runs are left out, both as the
 * separate `output` items of newer versions and as the `<details>` blocks that older versions put in the text. The
 * extracted text of an attachment, which older versions store in the chat, becomes a text Entry. Other branches,
 * system prompts and attachments without their text are counted.
 *
 * And the folder that `pull openwebui` saves, with the memories and the knowledge-base files of one account: see
 * {@link planOpenwebuiFolder}.
 */
import { extname } from "node:path";

import { readBundleJson } from "../files.js";
import { type Bundle, textOf } from "../inputs.js";
import {
  compact,
  conversation,
  digestOf,
  type Fields,
  fileItem,
  finish,
  identityKey,
  instant,
  isObject,
  pathKey,
  type Plan,
  type PlanItem,
  type PlanMessage,
  safePath,
  segment,
  SkipLog,
  statement,
  strings,
  text,
  textItem,
} from "../plan.js";

/** The chat a row holds and the messages of its tree, or nothing when it is not an Open WebUI chat. */
export function openwebuiChat(row: Fields): { chat: Fields; history: Fields; messages: Fields } | undefined {
  const chat = isObject(row.chat) ? row.chat : row;
  const history = chat.history;
  return isObject(history) && isObject(history.messages) ? { chat, history, messages: history.messages } : undefined;
}

/** The kinds of `<details>` block that Open WebUI writes into an answer, and the reason each is left out. */
const DETAILS: Readonly<Record<string, string>> = { reasoning: "message_thinking", tool_calls: "message_tool_call", code_interpreter: "message_code" };
const DETAILS_START = /^<details type="(reasoning|tool_calls|code_interpreter)"/u;
const OUTPUT: Readonly<Record<string, string>> = {
  reasoning: "message_thinking",
  function_call: "message_tool_call",
  function_call_output: "message_tool_return_message",
  code_interpreter: "message_code",
};

/** An answer without the blocks Open WebUI added to it. A block it never closed is kept: where it ends is not known. */
function withoutDetails(content: string, dropped: (reason: string) => void): string {
  const lines = content.split("\n");
  const kept: string[] = [];
  let block: { reason: string; from: number } | undefined;
  lines.forEach((line, index) => {
    if (block !== undefined) {
      // Reasoning is quoted (`> `) and tool results are escaped, so a block ends at the first line that closes it.
      if (!line.startsWith("</details>")) return;
      dropped(block.reason);
      block = undefined;
      const rest = line.slice("</details>".length);
      if (rest.trim() !== "") kept.push(rest);
      return;
    }
    const kind = DETAILS_START.exec(line)?.[1];
    if (kind === undefined) kept.push(line);
    else block = { reason: DETAILS[kind] as string, from: index };
  });
  if (block !== undefined) kept.push(...lines.slice((block as { from: number }).from));
  return kept.join("\n");
}

/** What a message shows: the text of its `output` when it has one, else its `content`. */
function messageText(message: Fields, role: string, skipped: SkipLog): string | undefined {
  const content = typeof message.content === "string" ? message.content : "";
  if (role !== "assistant") return text(content)?.trim();
  const output = Array.isArray(message.output) ? message.output.filter(isObject) : [];
  const parts: string[] = [];
  for (const item of output) {
    const type = (text(item.type) ?? "unknown").replace(/^open_webui:/u, "");
    if (type !== "message") {
      skipped.add(OUTPUT[type] ?? `message_${type}`);
      continue;
    }
    for (const part of Array.isArray(item.content) ? item.content : []) {
      if (isObject(part) && part.type === "output_text" && typeof part.text === "string") parts.push(part.text);
    }
  }
  const written = text(parts.join("\n"));
  if (written !== undefined) return written.trim();
  // With an `output`, what was left out has been counted from it already.
  return text(withoutDetails(content, (reason) => output.length === 0 && skipped.add(reason)))?.trim();
}

/** The branch being shown, root first, and how many other branches the tree has. */
function shownBranch(tree: Fields, current: string | undefined): { path: { id: string; message: Fields }[]; others: number } {
  const nodes = new Map<string, Fields>();
  for (const [id, message] of Object.entries(tree)) if (isObject(message)) nodes.set(id, message);
  const parents = new Set([...nodes.values()].map((message) => text(message.parentId)));
  const leaves = [...nodes.keys()].filter((id) => !parents.has(id));
  let leaf = current !== undefined && nodes.has(current) ? current : undefined;
  if (leaf === undefined) {
    // As Open WebUI does: the newest message that nothing follows.
    let newest = -Infinity;
    for (const id of leaves) {
      const time = nodes.get(id)?.timestamp;
      const at = typeof time === "number" ? time : 0;
      if (at < newest) continue;
      newest = at;
      leaf = id;
    }
  }
  const path = new Map<string, Fields>();
  while (leaf !== undefined && !path.has(leaf)) {
    const message = nodes.get(leaf);
    if (message === undefined) break;
    path.set(leaf, message);
    leaf = text(message.parentId);
  }
  return { path: [...path].map(([id, message]) => ({ id, message })).reverse(), others: leaves.filter((id) => !path.has(id)).length };
}

export function planOpenwebui(root: unknown): Plan {
  const rows = Array.isArray(root) ? root : isObject(root) && openwebuiChat(root) !== undefined ? [root] : undefined;
  if (isObject(root) && root.format === PULL_FORMAT) throw new Error("This file lists what `pull openwebui` saved: pass the folder it is in.");
  if (rows === undefined) throw new Error("Not an Open WebUI chat export: expected a list of chats with `history.messages`.");
  const items: PlanItem[] = [];
  const skipped = new SkipLog();
  for (const row of rows) {
    if (!isObject(row)) {
      skipped.add("not_an_object");
      continue;
    }
    const found = openwebuiChat(row);
    if (found === undefined) {
      skipped.add("unknown_row");
      continue;
    }
    const { chat, history, messages: tree } = found;
    const { path, others } = shownBranch(tree, text(history.currentId));
    const first = path[0];
    if (first === undefined) {
      skipped.add("empty_thread");
      continue;
    }
    // An older export may carry no chat id. The first message names the chat then: it stays when the chat grows.
    const id = text(row.id) ?? text(chat.id) ?? digestOf(JSON.stringify([first.id, first.message.content, first.message.timestamp])).slice(0, 32);
    const session = `openwebui-${id}`;
    const owner = text(row.user_id);
    const messages: PlanMessage[] = [];
    for (const { id: messageId, message } of path) {
      const role = text(message.role);
      if (role !== "user" && role !== "assistant") {
        skipped.add(`message_role_${role ?? "unknown"}`);
        continue;
      }
      const timestamp = instant(message.timestamp);
      (Array.isArray(message.files) ? message.files : []).forEach((attached, index) => {
        if (!isObject(attached)) return;
        const file = isObject(attached.file) ? attached.file : {};
        const extracted = isObject(file.data) ? text(file.data.content) : undefined;
        if (extracted === undefined) return skipped.add("attachment_without_text");
        const name = text(attached.name) ?? text(file.filename) ?? "File";
        items.push(
          textItem("openwebui", `${messageId}#attachment-${String(index)}`, `${name} (attachment)`, extracted, {
            owner,
            occurredAt: timestamp,
            meta: compact({ source_session: session, source_kind: "attachment", source_created_at: timestamp }),
          }),
        );
      });
      const body = messageText(message, role, skipped);
      if (body === undefined) {
        skipped.add("no_text");
        continue;
      }
      messages.push({ role, content: body, ...(timestamp === undefined ? {} : { timestamp }), id: messageId });
    }
    skipped.add("other_branch", others);
    if (text(chat.system) !== undefined || (isObject(chat.params) && text(chat.params.system) !== undefined)) skipped.add("system_prompt");
    if (messages.length === 0) {
      skipped.add("empty_thread");
      continue;
    }
    const tags = isObject(row.meta) ? strings(row.meta.tags) : [];
    const created = instant(row.created_at) ?? instant(chat.timestamp);
    items.push(
      ...conversation("openwebui", session, messages, {
        owner,
        title: text(row.title) ?? text(chat.title) ?? `Open WebUI chat ${id}`,
        occurredAt: created,
        meta: compact({
          source_created_at: created,
          source_updated_at: instant(row.updated_at),
          source_categories: tags.length > 0 ? tags : strings(chat.tags),
        }),
      }),
    );
  }
  return finish("openwebui", items, skipped, []);
}

/** The `format` of the `openwebui.json` that `pull openwebui` writes. */
export const PULL_FORMAT = "mirabase-pull-openwebui";
const PULL_FORMAT_VERSION = 1;

/**
 * Where a folder or archive keeps the `openwebui.json` of a pull: at its top, or in the one folder that everything is
 * in, as in a ZIP archive of the folder. A file of that name anywhere else is a user's own.
 */
export function pullManifest(names: readonly string[]): string | undefined {
  // macOS adds this folder to the archives it makes.
  const own = names.filter((name) => !name.startsWith("__MACOSX/"));
  if (own.includes("openwebui.json")) return "openwebui.json";
  const top = own[0]?.split("/", 1)[0] ?? "";
  const nested = `${top}/openwebui.json`;
  return own.includes(nested) && own.every((name) => name.startsWith(`${top}/`)) ? nested : undefined;
}

const MAX_FILE_BYTES = 16 * 1024 * 1024;
/** Text files that Open WebUI does not keep as they are: the text it holds has lost the table or the markup. */
const RESHAPED = new Set([".csv", ".htm", ".html", ".rst", ".tsv", ".xml"]);

/** How PDF and RTF files start. Some hold nothing but plain characters, and are no text to read all the same. */
const DOCUMENT_CODE = /^\s*(?:%PDF-|\{\\rtf)/u;

/**
 * Text as Open WebUI stores it on upload, near enough to tell an edit from that: it straightens quotation marks and
 * turns full-width characters, such as Chinese punctuation, into plain ones.
 */
const asStored = (value: string): string =>
  value
    .normalize("NFKC")
    .replace(/[\u2018-\u201b]/gu, "'")
    .replace(/[\u201c-\u201f]/gu, '"')
    .replace(/\s+/gu, " ")
    .trim();

/** Oldest first, whatever order Open WebUI listed them in, so of two with one name the same one keeps it every time. */
function byAge(left: Fields, right: Fields): number {
  const age = (row: Fields) => (typeof row.created_at === "number" ? row.created_at : 0);
  return age(left) - age(right) || (String(left.id) < String(right.id) ? -1 : 1);
}

/** A file's name as a path segment, its extension kept when the name is cut. */
function fileSegment(name: string): string {
  const base = name.split(/[\\/]/u).at(-1) ?? name;
  const ending = extname(base).slice(0, 16);
  return base.length <= 80 || ending === "" ? segment(base) : segment(`${segment(base.slice(0, -extname(base).length)).slice(0, 80 - ending.length)}${ending}`);
}

/**
 * The folder that `pull openwebui` saves. Each memory becomes a memory with its dates, and each file of a knowledge
 * base a file at `/imports/openwebui/<knowledge base>/<directory>/<name>`, all under the account they were pulled for.
 *
 * A text file is written as it was uploaded, or as it was edited in Open WebUI since. Of any other file (a PDF, a Word
 * document) the text Open WebUI took out of it is written, at its name with `.txt` added.
 */
export function planOpenwebuiFolder(bundle: Bundle): Plan {
  const all = bundle.names();
  const at = pullManifest(all);
  const manifest = at === undefined ? undefined : readBundleJson(bundle, at);
  if (at === undefined || !isObject(manifest) || manifest.format !== PULL_FORMAT || !Array.isArray(manifest.knowledge)) {
    throw new Error(`${bundle.path} is not a folder that \`pull openwebui\` saved. For chats, pass the JSON file that Open WebUI's chat export wrote.`);
  }
  if (manifest.format_version !== PULL_FORMAT_VERSION) throw new Error(`${bundle.path} was saved by a newer version of mirabase-migrate. Import it with that version.`);
  const root = at.slice(0, -"openwebui.json".length);
  const names = new Set(all);
  const known = new Set([at, `${root}memories.json`]);
  const skipped = new SkipLog();
  const items: PlanItem[] = [];

  const memories = names.has(`${root}memories.json`) ? readBundleJson(bundle, `${root}memories.json`) : [];
  if (!Array.isArray(memories)) throw new Error(`${bundle.path}: memories.json is not a list of memories.`);
  for (const row of memories) {
    if (!isObject(row)) {
      skipped.add("not_an_object");
      continue;
    }
    const body = text(row.content);
    if (body === undefined) {
      skipped.add(typeof row.content === "string" ? "empty" : "unknown_row");
      continue;
    }
    const created = instant(row.created_at);
    items.push(
      statement("openwebui", text(row.id), body.trim(), {
        owner: text(row.user_id),
        occurredAt: created,
        label: "Open WebUI memory",
        meta: compact({ source_kind: "memory", source_created_at: created, source_updated_at: instant(row.updated_at) }),
      }),
    );
  }

  /** What is written for a file, or why nothing is. */
  const contentOf = (file: Fields, name: string): { body: string; extracted: boolean } | { reason: string } => {
    const paths = [text(file.path), text(file.text_path)].map((path) => (path === undefined ? undefined : `${root}${path}`));
    for (const path of paths) if (path !== undefined) known.add(path);
    const [original, extracted] = paths.map((path) => (path !== undefined && names.has(path) ? path : undefined));
    if (original === undefined && extracted === undefined) return { reason: paths.some((path) => path !== undefined) ? "file_not_in_folder" : "document_without_text" };
    let reason = "document_without_text";
    const read = (path: string | undefined): string | undefined => {
      if (path === undefined) return undefined;
      if ((bundle.size(path) ?? 0) > MAX_FILE_BYTES) {
        reason = "too_large";
        return undefined;
      }
      const body = textOf(bundle.read(path, MAX_FILE_BYTES));
      return body === undefined || body.includes("\u0000") || DOCUMENT_CODE.test(body) ? undefined : body;
    };
    const uploaded = read(original);
    const held = read(extracted);
    if (uploaded === undefined) return held === undefined || held.trim() === "" ? { reason } : { body: held, extracted: true };
    const edited = held !== undefined && held.trim() !== "" && !RESHAPED.has(extname(name).toLowerCase()) && asStored(held) !== asStored(uploaded);
    const body = edited ? held : uploaded;
    return body.trim() === "" ? { reason: "empty" } : { body, extracted: false };
  };

  const folders = new Set<string>();
  for (const base of manifest.knowledge.filter(isObject).sort(byAge)) {
    const id = String(base.id);
    const title = text(base.name) ?? id;
    let folder = segment(title);
    // Two knowledge bases can have one name.
    if (folders.has(pathKey(folder))) folder = `${folder}-${digestOf(id).slice(0, 8)}`;
    folders.add(pathKey(folder));
    for (const file of (Array.isArray(base.files) ? base.files : []).filter(isObject).sort(byAge)) {
      const name = text(file.name) ?? String(file.id);
      const content = contentOf(file, name);
      if ("reason" in content) {
        skipped.add(content.reason);
        continue;
      }
      const directory = safePath(text(file.directory) ?? "");
      const created = instant(file.created_at);
      // The account that made the knowledge base: others may have added files to it.
      const owner = text(base.user_id);
      const path = `/imports/openwebui/${folder}/${directory === "" ? "" : `${directory}/`}${fileSegment(name)}${content.extracted ? ".txt" : ""}`;
      items.push(
        fileItem("openwebui", path, content.body, {
          owner,
          sourceId: text(file.id),
          occurredAt: created,
          meta: compact({ source_kind: "knowledge_file", source_knowledge_base: title, source_created_at: created, source_updated_at: instant(file.updated_at) }),
        }),
      );
    }
  }
  skipped.add("file_not_listed", all.filter((name) => name.startsWith(root) && !known.has(name) && !/(?:^|\/)(?:\.[^/]*|thumbs\.db|desktop\.ini)$/iu.test(name)).length);
  const plan = finish("openwebui", items, skipped, []);
  // Accounts imported one after the other can have the same file at the same path, each in a Space of its own.
  return { ...plan, items: plan.items.map((item) => (item.type === "file" ? { ...item, key: identityKey("openwebui", "file", `${item.owner ?? ""}\u0000${item.path}`) } : item)) };
}
