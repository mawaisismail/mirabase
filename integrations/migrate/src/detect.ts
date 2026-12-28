/**
 * Which product an export came from, from its shape: the entry names of a folder or archive, and at most the first
 * 256 KiB of a file. Nothing is planned or sent here. Naming the source in the command skips this guess.
 */
import { closeSync, type Dirent, openSync, readdirSync, readSync, statSync } from "node:fs";
import { join } from "node:path";

import { isJsonLines, parseJsonLinesBytes, splitTopLevelArray } from "./files.js";
import { entryBase, hiddenFolderOf, type Input, openArchive, openFolderSkippingHidden } from "./inputs.js";
import { type Fields, isObject, type Source } from "./plan.js";
import { isInHiddenFolder } from "./sources/generic.js";
import { openwebuiChat, PULL_FORMAT, pullManifest } from "./sources/openwebui.js";

export interface Detection {
  readonly source: Source;
  readonly confidence: "sure" | "guess";
  /** What was recognised, for the line `Detected: Mem0 memory list.` */
  readonly what: string;
}

export const HEAD_BYTES = 256 * 1024;

const sure = (source: Source, what: string): Detection => ({ source, confidence: "sure", what });
const guess = (source: Source, what: string): Detection => ({ source, confidence: "guess", what });

function readHead(path: string, bytes = HEAD_BYTES): Buffer {
  const fd = openSync(path, "r");
  try {
    const buffer = Buffer.alloc(bytes);
    return buffer.subarray(0, readSync(fd, buffer, 0, bytes, 0));
  } finally {
    closeSync(fd);
  }
}

/** The value of a file's head: all of it when the file is small, else what parses of the first rows. */
function sample(name: string, head: Buffer, complete: boolean): unknown {
  if (isJsonLines(name)) {
    const cut = complete ? head.length : head.lastIndexOf(0x0a);
    try {
      return parseJsonLinesBytes(name, head.subarray(0, Math.max(cut, 0)));
    } catch {
      return undefined;
    }
  }
  if (complete) {
    try {
      return JSON.parse(new TextDecoder("utf-8").decode(head));
    } catch {
      // A JSON Lines file under another name.
      try {
        return parseJsonLinesBytes(name, head);
      } catch {
        return undefined;
      }
    }
  }
  const rows: unknown[] = [];
  try {
    for (const row of splitTopLevelArray(head)) {
      rows.push(row);
      if (rows.length >= 50) break;
    }
  } catch {
    // The head ends inside a row; what parsed before it is enough.
  }
  return rows.length > 0 ? rows : undefined;
}

const has = (row: Fields, ...names: string[]) => names.every((name) => row[name] !== undefined && row[name] !== null);
/** Statuses typical of MemOS. `archived` or `deleted` alone could be anyone's metadata. */
const MEMOS_STATUSES = new Set(["activated", "resolving"]);

function isMemosPayloadRow(row: Fields): boolean {
  return isObject(row.payload) && (typeof row.payload.memory === "string" || typeof row.payload.preference === "string");
}

function classifyRows(list: readonly unknown[]): Detection | undefined {
  const rows = list.filter(isObject).slice(0, 50);
  if (rows.length === 0) return undefined;
  const any = (test: (row: Fields) => boolean) => rows.some(test);
  if (any((row) => isObject(row.mapping))) return sure("chatgpt", "ChatGPT conversations");
  if (any((row) => Array.isArray(row.chat_messages))) return sure("claude", "Claude conversations");
  if (any((row) => openwebuiChat(row) !== undefined)) return sure("openwebui", "Open WebUI chats");
  if (any((row) => typeof row.message_type === "string" || (typeof row.id === "string" && row.id.startsWith("passage-")))) return sure("letta", "Letta messages or passages");
  if (any((row) => (Array.isArray(row.namespace) || typeof row.prefix === "string") && typeof row.key === "string" && "value" in row)) return sure("langgraph", "LangGraph store rows");
  if (any((row) => typeof row.group_id === "string" && (typeof row.fact === "string" || (typeof row.content === "string" && typeof row.source === "string")))) {
    return sure("graphiti", "Graphiti graph dump");
  }
  if (any((row) => typeof row.fact === "string" && (has(row, "source_node_uuid") || has(row, "valid_at") || has(row, "uuid")))) return sure("zep", "Zep facts");
  if (any((row) => typeof row.role_type === "string" || (typeof row.thread_id === "string" && typeof row.content === "string"))) return sure("zep", "Zep messages");
  if (any((row) => isObject(row.payload) && typeof row.payload.data === "string")) return sure("mem0", "Mem0 vector store rows");
  if (any(isMemosPayloadRow)) return sure("memos", "MemOS textual memory");
  if (any((row) => row.type === "document" || (typeof row.role === "string" && typeof row.content === "string" && typeof row.session_id === "string" && row.role_type === undefined))) {
    return guess("generic", "rows in the generic format");
  }
  if (any((row) => typeof row.memory === "string" && isObject(row.metadata) && typeof row.metadata.memory_type === "string")) return sure("memos", "MemOS textual memory");
  if (any((row) => typeof row.memory === "string" && (has(row, "user_id") || has(row, "agent_id") || has(row, "run_id") || has(row, "app_id") || has(row, "hash") || Array.isArray(row.categories)))) return sure("mem0", "Mem0 memory list");
  // Before the MemOS metadata rule: a Supermemory row can carry `metadata.user_id` too.
  if (any((row) => typeof row.isStatic === "boolean" || typeof row.isLatest === "boolean")) return sure("supermemory", "Supermemory memories");
  if (
    any(
      (row) =>
        typeof row.memory === "string" &&
        isObject(row.metadata) &&
        (typeof row.metadata.preference_type === "string" ||
          typeof row.metadata.user_id === "string" ||
          (typeof row.metadata.status === "string" && MEMOS_STATUSES.has(row.metadata.status)) ||
          Array.isArray(row.metadata.embedding)),
    )
  ) {
    return sure("memos", "MemOS textual memory");
  }
  if (any((row) => typeof row.fact_type === "string" && typeof row.text === "string")) return sure("hindsight", "Hindsight memory list");
  if (any((row) => typeof row.fact === "string")) return guess("zep", "Zep facts");
  if (any((row) => typeof row.memory === "string")) return guess("mem0", "Mem0 memory list");
  if (any((row) => typeof row.role === "string" && typeof row.content === "string" && ["string", "number"].includes(typeof row.session_id))) return guess("generic", "messages in the generic format");
  if (any((row) => typeof row.role === "string" && typeof row.content === "string")) return guess("zep", "Zep messages");
  if (any((row) => typeof row.text === "string" || row.type === "document")) return guess("generic", "rows in the generic format");
  return undefined;
}

/** What a parsed export (or the parsed start of one) looks like. */
export function classify(root: unknown): Detection | undefined {
  if (Array.isArray(root)) {
    const found = classifyRows(root);
    if (found !== undefined) return found;
    // Several saved responses (pages) in one array.
    for (const page of root.slice(0, 20)) {
      const inner = isObject(page) ? classify(page) : undefined;
      if (inner !== undefined) return inner;
    }
    return undefined;
  }
  if (!isObject(root)) return undefined;
  if (Array.isArray(root.files) && root.files.some((file) => isObject(file) && typeof file.path === "string" && typeof file.content === "string")) return sure("hindsight", "Hindsight pages");
  if (Array.isArray(root.items) && typeof root.total === "number" && root.items.some((row) => isObject(row) && typeof row.fact_type === "string")) return sure("hindsight", "Hindsight memory list");
  if (typeof root.id === "string" && "original_text" in root) return sure("hindsight", "Hindsight document");
  if (isObject(root.manifest) && Array.isArray(root.documents) && (root.manifest.source_bank_id !== undefined || root.manifest.schema_version !== undefined)) return sure("hindsight", "Hindsight bank");
  if (root.protocol_version !== undefined || root.cogx_version !== undefined) return sure("cognee", "Cognee memory export");
  if ((Array.isArray(root.agents) && Array.isArray(root.blocks)) || root.core_memory !== undefined) return sure("letta", "Letta agent file");
  if (Array.isArray(root.nodes) && root.nodes.some((node) => isObject(node) && typeof node.memory === "string" && isObject(node.metadata))) return sure("memos", "MemOS textual memory");
  const data = isObject(root.data) ? root.data : root;
  if (["memory_detail_list", "preference_detail_list", "event_detail_list"].some((name) => Array.isArray(data[name]))) return sure("memos", "MemOS Cloud response");
  if (isObject(root.result) && Array.isArray(root.result.points)) return sure("mem0", "Mem0 vector store dump (Qdrant)");
  if (isObject(root.pagination) && (Array.isArray(root.memories) || Array.isArray(root.documents))) return sure("supermemory", "Supermemory list");
  if (Array.isArray(root.memories) && root.memories.some((row) => isObject(row) && typeof row.content === "string" && row.memory === undefined)) return sure("mem0", "Mem0 export");
  if (Array.isArray(root.items) && typeof root.total_size === "number") return sure("zep", "Zep page");
  if (isObject(root.mapping)) return sure("chatgpt", "ChatGPT conversation");
  if (root.format === PULL_FORMAT) return sure("openwebui", "Open WebUI list of saved files");
  if (openwebuiChat(root) !== undefined) return sure("openwebui", "Open WebUI chat");
  if (Array.isArray(root.threads) || Array.isArray(root.sessions) || Array.isArray(root.edges) || Array.isArray(root.episodes)) {
    const rows = [root.edges, root.episodes].flatMap((list) => (Array.isArray(list) ? list : []));
    return rows.some((row) => isObject(row) && typeof row.group_id === "string") ? sure("graphiti", "Graphiti graph") : sure("zep", "Zep responses");
  }
  if (Array.isArray(root.messages) && (root.thread_id !== undefined || root.row_count !== undefined || root.total_count !== undefined)) return sure("zep", "Zep thread");
  for (const name of ["results", "memories", "items", "points", "messages", "facts", "passages", "archival_memory", "conversations"]) {
    const list = root[name];
    if (Array.isArray(list)) {
      if (name === "passages" || name === "archival_memory") return sure("letta", "Letta passages");
      const found = classifyRows(list);
      if (found !== undefined) return found;
    }
  }
  const values = Object.values(root);
  if (values.length > 0 && values.every(Array.isArray) && values.some((list) => list.some((row) => isObject(row) && isMemosPayloadRow(row)))) {
    return sure("memos", "MemOS preference memory");
  }
  if (typeof root.role === "string" || typeof root.text === "string") return classifyRows([root]);
  return undefined;
}

/** Signals in raw text, for a file too large to parse from its head. */
function classifyText(head: string): Detection | undefined {
  const contains = (...needles: string[]) => needles.every((needle) => head.includes(`"${needle}"`));
  if (contains("mapping", "current_node")) return sure("chatgpt", "ChatGPT conversations");
  if (contains("chat_messages")) return sure("claude", "Claude conversations");
  if (contains("history", "messages", "childrenIds")) return sure("openwebui", "Open WebUI chats");
  if (contains("agents", "blocks")) return sure("letta", "Letta agent file");
  if (contains("result", "points", "payload")) return sure("mem0", "Mem0 vector store dump (Qdrant)");
  // Before the Mem0 list: these rows can carry `user_id` too. Mem0's own vector rows keep the text under `data`.
  if (contains("vector", "payload") && /"memory"\s*:/u.test(head) && !/"data"\s*:/u.test(head)) return sure("memos", "MemOS textual memory");
  if (contains("memory", "user_id") || contains("memory", "hash")) return sure("mem0", "Mem0 memory list");
  if (contains("fact", "source_node_uuid")) return sure("zep", "Zep facts");
  if (contains("nodes", "memory_type")) return sure("memos", "MemOS textual memory");
  return undefined;
}

const IGNORED_OS_FILES = new Set([".ds_store", "thumbs.db", "desktop.ini"]);

function isIgnoredForDetection(name: string): boolean {
  const base = entryBase(name).toLowerCase();
  return base.startsWith(".") || IGNORED_OS_FILES.has(base);
}

/**
 * `hidden`: dot-folders the bundle passed over without listing them. An `.obsidian/` folder marks a vault only when no
 * folder above it is hidden: `.trash/Old/.obsidian/` is a vault that was thrown away, not the one being imported.
 */
function classifyNames(names: readonly string[], hidden: readonly string[], read: (name: string) => Buffer | undefined, kind: "zip" | "dir"): Detection | undefined {
  // Before every other rule: the user's own files are in the folder too, whatever they are called.
  const pulled = pullManifest(names);
  if (pulled !== undefined && read(pulled)?.includes(`"${PULL_FORMAT}"`) === true) return sure("openwebui", "Open WebUI memories and knowledge folder");
  const outermostHidden = [...hidden, ...names.map(hiddenFolderOf).filter((folder) => folder !== undefined)];
  if (outermostHidden.some((folder) => entryBase(folder) === ".obsidian")) return sure("markdown", "Obsidian vault");
  const visible = names.filter((name) => !isInHiddenFolder(name));
  const bases = new Set(visible.map(entryBase));
  const set = new Set(visible);
  if (kind === "zip" && set.has("manifest.json") && visible.some((name) => name.startsWith("documents/"))) return sure("hindsight", "Hindsight bank archive");
  if (set.has("manifest.json") && set.has("agent.json")) return sure("letta", "Letta agent backup");
  // Before the Letta rule: a Claude Code project's memory folder holds a MEMORY.md too. Only the markers at the root of
  // the folder count: a CLAUDE.md deeper down is just a file of a notes folder, and a `.claude` that holds only settings
  // (Claude Code writes `.claude/settings.local.json` into any folder where a permission is approved) is not a project.
  const isClaudeCodeMarker = (name: string) => name === "CLAUDE.md" || name === "CLAUDE.local.md" || name === ".claude/CLAUDE.md" || /^\.claude\/rules\/.*\.md$/iu.test(name);
  if (kind === "dir" && names.some(isClaudeCodeMarker)) {
    return sure("claude-code", "Claude Code project folder (only CLAUDE.md, rules and memory are read; name `markdown` to import every Markdown file)");
  }
  if (bases.has("MEMORY.md") || bases.has("memory.md")) return sure("letta", "Letta memory folder");
  if (bases.has("textual_memory.json")) return sure("memos", "MemOS MemCube dump");
  const conversations = visible.find((name) => entryBase(name) === "conversations.json" || entryBase(name) === "conversations-000.json");
  if (bases.has("export_manifest.json") || bases.has("chat.html") || bases.has("conversations-000.json")) return sure("chatgpt", "ChatGPT data export");
  if (conversations !== undefined) {
    const head = read(conversations)?.toString("utf8") ?? "";
    if (head.includes('"mapping"')) return sure("chatgpt", "ChatGPT data export");
    if (head.includes('"chat_messages"')) return sure("claude", "Claude data export");
  }
  if (visible.some((name) => /(?:^|\/)(?:projects|memories)\/[^/]+\.json$/u.test(name))) return sure("claude", "Claude data export");
  const manifest = visible.find((name) => entryBase(name) === "manifest.json");
  if (manifest !== undefined && (set.has("memories.jsonl") || visible.some((name) => entryBase(name) === "memories.jsonl"))) return sure("cognee", "Cognee memory export");
  const content = visible.filter((name) => !isIgnoredForDetection(name));
  if (content.length > 0) {
    let markdownFiles = 0;
    let textFiles = 0;
    for (const name of content) {
      if (/\.md$/iu.test(name)) {
        markdownFiles += 1;
        textFiles += 1;
      } else if (/\.txt$/iu.test(name)) {
        textFiles += 1;
      }
    }
    if (markdownFiles > 0 && textFiles === content.length) {
      return guess("markdown", markdownFiles === content.length ? "Markdown folder" : "folder of Markdown and text files");
    }
    if (textFiles === content.length) return guess("generic", "folder of text files");
    if (markdownFiles > 0 && markdownFiles * 2 > content.length) return guess("markdown", "Markdown folder");
  }
  return undefined;
}

/**
 * `.claude/CLAUDE.md` and the files below `.claude/rules/`, by name: a Claude Code project may have no other marker.
 * Nothing else in `.claude/` is listed further. Links are passed over, as in the rest of the folder, and a folder that
 * cannot be read holds nothing.
 */
function claudeFolderNames(root: string): string[] {
  const names: string[] = [];
  const entriesOf = (folder: string): Dirent[] => {
    try {
      return readdirSync(join(root, folder), { withFileTypes: true });
    } catch {
      return [];
    }
  };
  const walk = (folder: string) => {
    for (const entry of entriesOf(folder)) {
      if (entry.name === ".git" || entry.name === "node_modules") continue;
      if (entry.isDirectory()) walk(`${folder}/${entry.name}`);
      else if (entry.isFile()) names.push(`${folder}/${entry.name}`);
    }
  };
  for (const entry of entriesOf(".claude")) {
    if (entry.name === "CLAUDE.md" && entry.isFile()) names.push(".claude/CLAUDE.md");
    else if (entry.name === "rules" && entry.isDirectory()) walk(".claude/rules");
  }
  return names;
}

export function detectSource(input: Input, head?: Buffer): Detection | undefined {
  if (input.kind === "file") {
    const size = statSync(input.path).size;
    const bytes = head ?? readHead(input.path);
    const complete = bytes.length >= size;
    if (/\.txt$/iu.test(input.path)) return guess("chatgpt", "list of saved memories");
    if (/\.md$/iu.test(input.path)) return guess("markdown", "Markdown file");
    const parsed = sample(input.path, bytes, complete);
    const found = parsed === undefined ? undefined : classify(parsed);
    return found ?? classifyText(new TextDecoder("utf-8").decode(bytes));
  }
  // A folder's dot-folders are not read, except for the Claude Code files a `.claude/` at its root may hold.
  const bundle = input.kind === "zip" ? openArchive(input.path) : openFolderSkippingHidden(input.path);
  try {
    const hidden = bundle.hiddenFolders?.() ?? [];
    return classifyNames(
      hidden.includes(".claude") ? [...bundle.names(), ...claudeFolderNames(input.path)] : bundle.names(),
      hidden,
      (name) => {
        try {
          return input.kind === "dir" ? readHead(`${input.path}/${name}`) : bundle.read(name, 512 * 1024 * 1024).subarray(0, HEAD_BYTES);
        } catch {
          return undefined;
        }
      },
      input.kind,
    );
  } finally {
    bundle.close();
  }
}

/** The sources every input agrees on, or why they do not. */
export function detectAll(inputs: readonly Input[]): { detection: Detection } | { problem: string } {
  const found = inputs.map((input) => ({ input, detection: detectSource(input) }));
  const unknown = found.find((entry) => entry.detection === undefined);
  if (unknown !== undefined) return { problem: `${unknown.input.path}: the format was not recognised.` };
  const sources = new Set(found.map((entry) => entry.detection?.source));
  if (sources.size === 2 && sources.has("markdown") && sources.has("generic")) {
    // Both read a folder of Markdown and text files the same way (only the source name in the state file differs, and
    // each recognises the other's records), so a Markdown folder and a folder of text files go together. The markdown
    // reader also reads a single .md file; the generic reader also reads rows files.
    const bundles = (source: Source) => found.every((entry) => entry.detection?.source !== source || entry.input.kind !== "file");
    const chosen: Source | undefined = bundles("generic") ? "markdown" : bundles("markdown") ? "generic" : undefined;
    if (chosen !== undefined) {
      const of = found.filter((entry) => entry.detection?.source === chosen).map((entry) => entry.detection as Detection);
      const picked = of.find((detection) => detection.confidence === "sure") ?? (of[0] as Detection);
      // Name what each input looked like, and which reader reads them all.
      const whats = [...new Set(found.map((entry) => (entry.detection as Detection).what))];
      const listed = whats.length > 2 ? `${whats.slice(0, -1).join(", ")} and ${whats.at(-1)}` : whats.join(" and ");
      return { detection: { ...picked, what: `${listed}, read as ${chosen}` } };
    }
  }
  if (sources.size > 1) {
    return { problem: `The inputs come from different products (${found.map((entry) => `${entry.input.path}: ${entry.detection?.what ?? "?"}`).join("; ")}). Import them one source at a time.` };
  }
  const detection = found.find((entry) => entry.detection?.confidence === "sure")?.detection ?? (found[0]?.detection as Detection);
  return { detection };
}
