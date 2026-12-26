/**
 * Saving a session's conversation to the Space it reads from, so later sessions (in OpenCode or any other agent on
 * the same Space) can recall what was decided.
 *
 * - **What.** User and assistant text only. No tool calls, tool output, reasoning or files. Credentials are masked on
 *   this machine (`redact.ts`) and again by the service (`redact_secrets: true`).
 * - **When.** Every `SAVE_EVERY` new messages (checked when the session goes idle), before a compaction, and in the
 *   plugin's cleanup when OpenCode exits. Never after every turn.
 * - **Where it stands.** The id of the last message saved, per session, in OpenCode's plugin storage
 *   (`ctx.storage`). It moves only past a batch the service accepted, so a failed save is tried again next time.
 * - **One at a time.** The saves of a session run one after the other, so two triggers close together never send the
 *   same messages twice. Each batch also carries an `Idempotency-Key` made from the session id and its first and last
 *   message ids, so a batch that is sent twice is stored once.
 *
 * A refused key (401 or 403) stops later saves for that session. Nothing here ever fails or holds up the session.
 */
import { createHash } from "node:crypto";

import type { Mirabase } from "@mirabase/sdk/developer";

import { redactSecrets } from "./redact.js";

/** Save once this many messages are waiting (the maintainer's number on mirabase/mirabase#423). */
export const SAVE_EVERY = 20;
/** At most this many messages, and about this many characters, in one batch (one Entry). */
export const BATCH_MESSAGES = 50;
export const BATCH_CHARS = 200_000;
/** The time limit of one save request. */
export const SAVE_TIMEOUT_MS = 30_000;

export interface TextMessage {
  readonly id: string;
  readonly role: "user" | "assistant";
  readonly content: string;
  readonly timestamp?: string;
}

/** What `ctx.storage` keeps per session. */
interface Cursor {
  readonly last_id: string;
  readonly parts: number;
  readonly saved_at: string;
}

/** The part of OpenCode's plugin storage this module uses. */
export interface CursorStore {
  readonly get: (key: string) => Promise<unknown>;
  readonly set: (key: string, value: Cursor) => Promise<void>;
}

const cursorKey = (sessionID: string) => `mirabase/save/${sessionID}`;

const record = (value: unknown): Record<string, unknown> | undefined =>
  value !== null && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : undefined;

function timestampOf(message: Record<string, unknown>): string | undefined {
  const created = record(message.time)?.created;
  return typeof created === "number" && Number.isFinite(created) ? new Date(created).toISOString() : undefined;
}

/**
 * The user and assistant text of OpenCode's session messages (`ctx.session.context`), in order. A user message is
 * its `text`; an assistant message is the `text` parts of its `content`, joined. Everything else (tool calls,
 * reasoning, compaction summaries, switches of agent or model, synthetic and shell messages) is left out.
 */
export function textMessages(raw: readonly unknown[]): TextMessage[] {
  const out: TextMessage[] = [];
  for (const item of raw) {
    const message = record(item);
    if (message === undefined || typeof message.id !== "string") continue;
    let content = "";
    if (message.type === "user" && typeof message.text === "string") content = message.text;
    else if (message.type === "assistant" && Array.isArray(message.content)) {
      content = message.content
        .map(record)
        .filter((part) => part?.type === "text" && typeof part.text === "string")
        .map((part) => String(part?.text))
        .join("\n\n");
    } else continue;
    content = content.trim();
    if (content === "") continue;
    const timestamp = timestampOf(message);
    out.push({ id: message.id, role: message.type === "user" ? "user" : "assistant", content, ...(timestamp === undefined ? {} : { timestamp }) });
  }
  return out;
}

/**
 * The messages not saved yet: those after `lastId`. After a compaction the saved message may no longer be in the
 * list OpenCode returns; its ids are ascending, so the messages with a later id are the new ones. Nothing is pending
 * until the assistant has said something, so a prompt that was never answered waits.
 */
export function pendingMessages(messages: readonly TextMessage[], lastId: string | undefined): TextMessage[] {
  let pending: readonly TextMessage[] = messages;
  if (lastId !== undefined) {
    const index = messages.findIndex((message) => message.id === lastId);
    pending = index >= 0 ? messages.slice(index + 1) : messages.filter((message) => message.id > lastId);
  }
  return pending.some((message) => message.role === "assistant") ? [...pending] : [];
}

/** The messages in batches of at most `BATCH_MESSAGES` and about `BATCH_CHARS` characters. */
export function batchesOf(messages: readonly TextMessage[]): TextMessage[][] {
  const out: TextMessage[][] = [];
  let current: TextMessage[] = [];
  let chars = 0;
  for (const message of messages) {
    if (current.length > 0 && (current.length === BATCH_MESSAGES || chars + message.content.length > BATCH_CHARS)) {
      out.push(current);
      current = [];
      chars = 0;
    }
    current.push(message);
    chars += message.content.length;
  }
  if (current.length > 0) out.push(current);
  return out;
}

/** The same key for the same batch of the same session, in any process. */
export function idempotencyKey(sessionID: string, batch: readonly TextMessage[]): string {
  const first = batch[0]?.id ?? "";
  const last = batch[batch.length - 1]?.id ?? "";
  return `opencode-${createHash("sha256").update(JSON.stringify([sessionID, first, last])).digest("hex").slice(0, 48)}`;
}

/** Given once to a session's agent when its conversation stopped being saved. */
export const NOT_SAVED_NOTE =
  "Mirabase refused this session's key, so this conversation is not being saved to the project's memory. " +
  "Mention this only if the user asks about Mirabase or about saving.";

export interface SaverOptions {
  /** The client pinned to the Space; the same one recall uses. */
  readonly client: () => Promise<Mirabase>;
  readonly storage: CursorStore;
  /** The project folder's name, for the Entry's title. */
  readonly project: string;
  /** One line for the person, the first time something goes wrong in this process. */
  readonly warn: (message: string) => void;
  readonly timeoutMs?: number;
}

const statusOf = (error: unknown): number | undefined => {
  const status = record(error)?.status;
  return typeof status === "number" ? status : undefined;
};

export class SessionSaver {
  /** The save running for each session; the next one waits for it. */
  private readonly queues = new Map<string, Promise<number>>();
  /** Sessions whose key was refused: nothing more is sent for them. */
  private readonly refused = new Set<string>();
  /** Sessions whose agent has been told that saving stopped. */
  private readonly told = new Set<string>();
  private warned = false;

  constructor(private readonly options: SaverOptions) {}

  private warnOnce(message: string): void {
    if (this.warned) return;
    this.warned = true;
    this.options.warn(message);
  }

  /** How many messages wait to be saved, from what is stored now. */
  async waiting(sessionID: string, messages: readonly TextMessage[]): Promise<number> {
    return pendingMessages(messages, (await this.cursor(sessionID))?.last_id).length;
  }

  /** Saves the session's unsaved messages after any save of it that is still running; resolves to how many went. */
  save(sessionID: string, messages: readonly TextMessage[]): Promise<number> {
    const previous = this.queues.get(sessionID) ?? Promise.resolve(0);
    const next = previous.catch(() => 0).then(() => this.run(sessionID, messages));
    this.queues.set(sessionID, next);
    void next.finally(() => {
      if (this.queues.get(sessionID) === next) this.queues.delete(sessionID);
    });
    return next;
  }

  /** Waits for every save that is running. */
  async settled(): Promise<void> {
    await Promise.allSettled([...this.queues.values()]);
  }

  /** The note for the agent, once, after the session's key was refused; "" otherwise. */
  noteFor(sessionID: string): string {
    if (!this.refused.has(sessionID) || this.told.has(sessionID)) return "";
    this.told.add(sessionID);
    return NOT_SAVED_NOTE;
  }

  private async cursor(sessionID: string): Promise<Cursor | undefined> {
    try {
      const value = record(await this.options.storage.get(cursorKey(sessionID)));
      if (typeof value?.last_id !== "string") return undefined;
      const parts = typeof value.parts === "number" && Number.isInteger(value.parts) && value.parts >= 0 ? value.parts : 1;
      return { last_id: value.last_id, parts, saved_at: typeof value.saved_at === "string" ? value.saved_at : "" };
    } catch {
      return undefined;
    }
  }

  private async run(sessionID: string, messages: readonly TextMessage[]): Promise<number> {
    if (this.refused.has(sessionID)) return 0;
    let saved = 0;
    try {
      const cursor = await this.cursor(sessionID);
      const batches = batchesOf(pendingMessages(messages, cursor?.last_id));
      if (batches.length === 0) return 0;
      const mb = await this.options.client();
      let parts = cursor?.parts ?? 0;
      for (const batch of batches) {
        const title = `OpenCode session in ${redactSecrets(this.options.project)}${parts === 0 ? "" : `, part ${parts + 1}`}`;
        await mb.conversations.add(
          batch.map(({ role, content, timestamp }) => ({ role, content: redactSecrets(content), ...(timestamp === undefined ? {} : { timestamp }) })),
          {
            // One id for every part, so the parts are listed and read together.
            sessionId: sessionID,
            title,
            metadata: { client: "opencode" },
            redactSecrets: true,
            idempotencyKey: idempotencyKey(sessionID, batch),
            timeoutMs: this.options.timeoutMs ?? SAVE_TIMEOUT_MS,
            maxRetries: 1,
          },
        );
        parts += 1;
        const last = batch[batch.length - 1];
        if (last !== undefined) {
          await this.options.storage.set(cursorKey(sessionID), { last_id: last.id, parts, saved_at: new Date().toISOString() });
        }
        saved += batch.length;
      }
    } catch (error) {
      const status = statusOf(error);
      if (status === 401 || status === 403) {
        this.refused.add(sessionID);
        this.warnOnce(`the key was refused (HTTP ${String(status)}), so this session is not saved.`);
      } else {
        this.warnOnce(`saving the session failed (${status === undefined ? (error instanceof Error ? error.name : "error") : `HTTP ${String(status)}`}); it is tried again later.`);
      }
    }
    return saved;
  }
}
