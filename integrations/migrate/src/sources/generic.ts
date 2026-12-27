/**
 * The generic format: the way in from any system without its own reader. A JSON array or JSON Lines, one row each:
 *
 * - a message: `{ role, content, session_id, user_id?, timestamp? | created_at?, id? }`. Messages are grouped into
 *   conversations by user and `session_id`, in file order: two users who share a session id get two conversations.
 * - a memory: `{ text | memory | content, id?, user_id? | owner?, kind?, tags? | categories?, created_at?, metadata? }`.
 *   `kind` is `preference`, `decision` or `progress`; a memory over 2,000 characters becomes a text Entry.
 * - a document: `{ type: "document", title?, text, id?, user_id?, created_at?, metadata? }`, a text Entry.
 *
 * A folder: every `.md` and `.txt` file becomes a file under `/imports/<folder name>/<relative path>`.
 */
import { type Bundle, hiddenFolderOf, textOf } from "../inputs.js";
import {
  compact,
  conversation,
  type Fields,
  fileItem,
  finish,
  identityKey,
  instant,
  isObject,
  type Meta,
  type Plan,
  type PlanItem,
  type PlanMessage,
  safePath,
  SkipLog,
  segment,
  statement,
  strings,
  text,
  textItem,
} from "../plan.js";

const KINDS = new Set(["preference", "decision", "progress"]);

function rowsOf(root: unknown): unknown[] {
  if (Array.isArray(root)) return root;
  if (isObject(root)) {
    for (const name of ["items", "rows", "memories", "messages", "documents", "data"]) if (Array.isArray(root[name])) return root[name] as unknown[];
    return [root];
  }
  throw new Error("Not a generic export: expected a JSON array or JSON Lines of messages, memories and documents.");
}

/** An id as text: a database often writes its ids as numbers. */
function idText(value: unknown): string | undefined {
  return typeof value === "number" ? String(value) : text(value);
}

/**
 * The id of a user or a conversation. A number above 2^53 was already rounded when the JSON was read, so the ids of two
 * users can have become one: the import stops instead of filing them together.
 */
function groupIdOf(row: Fields, name: "user_id" | "owner" | "session_id" | "conversation_id"): string | undefined {
  const value = row[name];
  if (typeof value === "number" && Math.abs(value) > Number.MAX_SAFE_INTEGER) {
    throw new Error(`A \`${name}\` is a number too large to be read exactly. Write these ids as strings in a copy of the export.`);
  }
  return idText(value);
}

function metaOf(row: Fields): Meta {
  const extra: Record<string, string> = {};
  if (isObject(row.metadata)) {
    for (const [key, value] of Object.entries(row.metadata)) if (typeof value === "string" && /^[a-z0-9_.-]{1,64}$/u.test(key)) extra[key] = value;
  }
  return compact({
    ...extra,
    source_categories: [...strings(row.tags), ...strings(row.categories)],
    source_created_at: instant(row.created_at),
    source_updated_at: instant(row.updated_at),
    source_session: groupIdOf(row, "session_id"),
  });
}

function ownerOf(row: Fields): string | undefined {
  return groupIdOf(row, "user_id") ?? groupIdOf(row, "owner");
}

export function planGeneric(root: unknown, options: { name?: string | undefined } = {}): Plan {
  const skipped = new SkipLog();
  const items: PlanItem[] = [];
  const sessions = new Map<string, { session: string; owner: string | undefined; messages: PlanMessage[] }>();
  rowsOf(root).forEach((row, index) => {
    if (!isObject(row)) return skipped.add("not_an_object");
    const role = text(row.role);
    if (role !== undefined && typeof row.content === "string") {
      const content = text(row.content);
      if (content === undefined) return skipped.add("empty");
      const session = groupIdOf(row, "session_id") ?? groupIdOf(row, "conversation_id") ?? options.name ?? "default";
      const owner = ownerOf(row);
      // Keyed by the user as well: a session id such as "1" is not unique across users.
      const group = `${owner ?? ""}\u0000${session}`;
      const entry = sessions.get(group) ?? { session, owner, messages: [] };
      const timestamp = instant(row.timestamp) ?? instant(row.created_at);
      const id = idText(row.id);
      entry.messages.push({ role, content, ...(timestamp === undefined ? {} : { timestamp }), ...(id === undefined ? {} : { id }) });
      sessions.set(group, entry);
      return;
    }
    if (row.type === "document") {
      const body = text(row.text) ?? text(row.content);
      if (body === undefined) return skipped.add("empty");
      const title = text(row.title) ?? Array.from(body.trim().split("\n", 1)[0] ?? "").slice(0, 80).join("");
      items.push(textItem("generic", idText(row.id), title, body, { owner: ownerOf(row), occurredAt: instant(row.created_at), meta: metaOf(row) }));
      return;
    }
    const body = text(row.text) ?? text(row.memory) ?? text(row.content);
    if (body === undefined) return skipped.add(role === undefined ? "unknown_row" : "empty");
    const kind = text(row.kind);
    items.push(
      statement("generic", idText(row.id), body.trim(), {
        owner: ownerOf(row),
        memoryKind: kind !== undefined && KINDS.has(kind) ? kind : "decision",
        occurredAt: instant(row.created_at),
        label: "Imported memory",
        meta: metaOf(row),
        legacyId: `row-${String(index)}`,
      }),
    );
  });
  const owners = new Map<string, number>();
  for (const { session } of sessions.values()) owners.set(session, (owners.get(session) ?? 0) + 1);
  for (const { session, owner, messages } of sessions.values()) {
    // A session id that only one user has keeps its plain name, as earlier versions wrote it.
    const shared = (owners.get(session) ?? 0) > 1 && owner !== undefined;
    items.push(...conversation("generic", shared ? `generic-${owner}-${session}` : `generic-${session}`, messages, { owner, title: `Conversation ${session}` }));
  }
  return finish("generic", items, skipped, []);
}

const MAX_FILE_BYTES = 16 * 1024 * 1024;

/** True when an entry sits inside a dot-folder such as `.obsidian/` or `.trash/`. Plain `.` segments (such as `./a.md` in a zip) are not hidden folders. */
export function isInHiddenFolder(name: string): boolean {
  return hiddenFolderOf(name) !== undefined;
}

/** A folder of Markdown and text files. Hidden dot-folders (`.obsidian/`, `.trash/`, ...) are skipped, and each is counted once. */
export function planGenericFolder(bundle: Bundle, source: "generic" | "markdown" = "generic"): Plan {
  const skipped = new SkipLog();
  const items: PlanItem[] = [];
  const folder = segment(bundle.name);
  const mirrorSource = source === "markdown" ? "generic" : "markdown";
  const names = bundle.names();
  const hidden = new Set(bundle.hiddenFolders?.() ?? []);
  for (const name of names) {
    const hiddenFolder = hiddenFolderOf(name);
    if (hiddenFolder !== undefined) hidden.add(hiddenFolder);
  }
  skipped.add("hidden_folder", hidden.size);
  for (const name of names) {
    if (hiddenFolderOf(name) !== undefined) continue;
    const lower = name.toLowerCase();
    if (!lower.endsWith(".md") && !lower.endsWith(".txt")) {
      skipped.add("not_text");
      continue;
    }
    if ((bundle.size(name) ?? 0) > MAX_FILE_BYTES) {
      skipped.add("too_large");
      continue;
    }
    const body = textOf(bundle.read(name, MAX_FILE_BYTES));
    if (body === undefined) {
      skipped.add("not_text");
      continue;
    }
    if (body.trim() === "") {
      skipped.add("empty");
      continue;
    }
    const path = `/imports/${folder}/${safePath(name)}`;
    const aliases = [identityKey(mirrorSource, "file", path)];
    items.push(fileItem(source, path, body, { sourceId: name, aliases }));
  }
  return finish(source, items, skipped, []);
}

/** A Markdown folder or Obsidian vault, read with the folder reader under the `markdown` source. */
export function planMarkdownFolder(bundle: Bundle): Plan {
  return planGenericFolder(bundle, "markdown");
}
