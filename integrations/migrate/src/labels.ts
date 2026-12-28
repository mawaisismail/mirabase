/** Words for the codes a plan and a report carry. */
import type { Source } from "./plan.js";

export const SOURCE_LABELS: Record<Source, string> = {
  mem0: "Mem0",
  zep: "Zep",
  graphiti: "Graphiti",
  letta: "Letta",
  hindsight: "Hindsight",
  chatgpt: "ChatGPT",
  claude: "Claude",
  "claude-code": "Claude Code",
  openwebui: "Open WebUI",
  langgraph: "LangGraph",
  memos: "MemOS",
  supermemory: "Supermemory",
  cognee: "Cognee",
  markdown: "Markdown",
  agents: "your agents",
  generic: "Generic",
};

/** Codes for settings rather than data: the plan lists them apart, as never opened. */
export const SETTINGS_REASONS = new Set(["directive", "webhook", "operation", "bank_configuration", "settings_file", "binary_cache", "session_transcript"]);

export function plural(count: number, one: string, many: string): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? one : many}`;
}

const LABELS: Record<string, string> = {
  duplicate: "repeated in the export",
  superseded_copy: "older copies of an item that a newer copy in the export replaces",
  conflicting_copy: "copies of an item that differ from an earlier copy, with no date to tell which is newer (the first is kept)",
  empty: "records without text",
  not_an_object: "not records",
  expired: "expired in the source",
  replaced: "replaced by a newer memory in the source",
  graph_relation: "graph relations (Mirabase derives its own)",
  possible_credential: "look like a credential (not sent; pass --no-redact-secrets to import them)",
  changed_conversation: "conversations whose earlier messages changed since the last import",
  changed_text: "texts that changed in the source since the last import (a text is never written twice)",
  message_role_tool: "tool messages",
  message_role_system: "system messages",
  message_role_function: "function messages",
  message_role_norole: "messages without a speaker",
  message_system: "system messages",
  message_tool: "tool messages",
  message_reasoning_message: "reasoning steps",
  message_tool_call_message: "tool calls",
  message_tool_return_message: "tool results",
  message_system_message: "system messages",
  message_hidden: "messages hidden in the source",
  message_thinking: "reasoning steps",
  message_code: "code runs",
  other_branch: "other branches of a chat (the one being shown is imported)",
  system_prompt: "system prompts",
  message_unknown: "messages without a speaker",
  no_text: "messages without text",
  event_login: "Letta runtime events",
  event_heartbeat: "Letta runtime events",
  event_system_alert: "Letta runtime events",
  empty_block: "empty memory blocks",
  deleted_passage: "passages deleted in the source",
  letta_file_chunk: "chunks of attached files (the files themselves are imported)",
  agent_file_tools: "tool definitions",
  agent_file_sources: "data source definitions",
  agent_file_files: "attached files without content",
  agent_file_mcp_servers: "MCP server settings",
  agent_file_groups: "agent groups",
  agent_file_skills: "skills",
  fact_no_longer_valid: "facts the source marked as no longer true",
  episode_of_a_thread_message: "episodes that repeat thread messages (the thread is imported)",
  graph_node: "graph nodes (Mirabase derives its own)",
  cognee_graph: "graph facts, entities and nodes (Mirabase derives its own)",
  zep_derived_summary: "summaries (Mirabase derives its own)",
  zep_user_record: "user records",
  zep_graph_record: "graph records",
  empty_thread: "threads without messages",
  fact_triple: "fact-triple episodes (the facts are imported)",
  original_document: "original documents (--facts imports the facts instead)",
  extracted_fact: "facts extracted by the source (the original text is imported instead)",
  document_without_text: "documents without text",
  observation: "observations (Mirabase derives its own)",
  mental_model: "mental models (Mirabase derives its own)",
  knowledge_page: "knowledge pages (Mirabase derives its own)",
  directive: "directives",
  webhook: "webhooks",
  attachment: "attachments",
  operation: "queued operations",
  invalidated_memory: "facts the source marked as no longer true",
  bank_configuration: "bank configuration",
  history_file: "history files",
  session_document: "documents that repeat a session (the session is imported)",
  saved_turn: "session turns already in the saved session document (the document is imported)",
  message_role_dropped: "session turns the source deleted after saving them (the saved document is imported)",
  settings_file: "settings and account files",
  binary_cache: "model caches and weights",
  working_memory: "working memory (short-lived)",
  outer_memory: "outer memory (retrieved from elsewhere)",
  context_memory: "context entries (short-lived)",
  archived: "archived in the source",
  deleted: "deleted in the source",
  starter_project: "starter projects",
  attachment_without_text: "attachments without extracted text",
  file_not_in_folder: "files that openwebui.json names and the folder no longer holds",
  file_not_listed: "files in the folder that openwebui.json does not name",
  not_text: "files that are not UTF-8 text",
  hidden_folder: "hidden folders (.obsidian, .trash, …)",
  too_large: "files over 16 MiB",
  chunk: "chunks (the documents are imported)",
  forgotten: "forgotten in the source",
  superseded: "superseded in the source",
  tombstone: "deleted in the source",
  unknown_row: "records of an unknown shape",
  zep_thread_record: "thread records (their messages are imported)",
  message_tool_call: "tool calls",
  not_latest: "older versions of a memory",
  session_transcript: "Claude Code session transcripts",
  agents_not_read: "AGENTS.md files (Claude Code reads one only when there is no CLAUDE.md)",
  other_claude_files: "other files in .claude (commands, agents, skills and the like)",
  not_markdown: "files that are not Markdown (never opened)",
  link_outside: "symbolic links that point outside the folder (not followed)",
  link_broken: "symbolic links that point nowhere",
  link_repeated: "symbolic links to a folder that was already read",
  link_parent: "symbolic links to the project folder, or to a folder above the one being read",
};

/** A plain phrase for a code; codes made from a value in the source (`message_role_critic`) are described by their kind. */
export function skipLabel(reason: string): string {
  const known = LABELS[reason];
  if (known !== undefined) return known;
  const words = (rest: string) => rest.replaceAll("_", " ");
  if (reason.startsWith("message_role_")) return `messages from the role "${reason.slice(13)}"`;
  if (reason.startsWith("message_")) return `${words(reason.slice(8))} messages`;
  if (reason.startsWith("event_")) return `runtime events (${words(reason.slice(6))})`;
  if (reason.startsWith("agent_file_")) return `agent file sections (${words(reason.slice(11))})`;
  return words(reason);
}
