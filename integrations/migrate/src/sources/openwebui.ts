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
 */
import { compact, conversation, digestOf, type Fields, finish, instant, isObject, type Plan, type PlanItem, type PlanMessage, SkipLog, strings, text, textItem } from "../plan.js";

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
