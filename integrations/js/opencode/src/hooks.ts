/**
 * The setup of the Mirabase plugin for OpenCode 2 (`Plugin.define`): every session starts with what the project's
 * Mirabase Space remembers, and what it says is saved there for later sessions.
 *
 * - `prompt`: the first prompt of a session starts one context request, with the prompt as the task (credentials
 *   masked first, `redact.ts`).
 * - `context`: every model call of the agent gets the pack as one system part, the same text each time. The first call
 *   waits for it until the time limit, then goes on without it. OpenCode runs `context` only before the agent's own
 *   requests: titles and compaction have hooks of their own, so the pack stays out of them.
 * - `experimental.idle`: when the session goes idle with `SAVE_EVERY` or more messages unsaved, they are saved.
 * - `compaction`: the unsaved messages are read before OpenCode replaces them with a summary, and saved. The hook
 *   leaves `result` alone, so OpenCode still writes its own summary.
 * - The cleanup that `setup` returns, which OpenCode runs when it exits, saves what is left of every session.
 *
 * Without `MIRABASE_API_KEY` the plugin registers nothing. `MIRABASE_RECALL=off` leaves out reading and
 * `MIRABASE_CAPTURE=off` leaves out saving.
 */
import type { Plugin } from "@opencode/plugin";
import { Mirabase } from "@mirabase/sdk/developer";

import { basename } from "node:path";

import { SessionRecall } from "./recall.js";
import { normalizeRepository, originOf, repositoryKey } from "./repository.js";
import { SAVE_EVERY, SessionSaver, textMessages, type TextMessage } from "./save.js";
import { type Settings, settingsOf } from "./settings.js";

export type Logger = (level: "info" | "warn", message: string) => void;

/** OpenCode shows a plugin's stderr in its log; one prefixed line, never the key. */
export const stderrLogger: Logger = (_level, message) => {
  console.error(`[mirabase] ${message}`);
};

/** The parts of OpenCode's plugin context this plugin uses; tests pass a stand-in. */
export type PluginContext = Pick<Plugin.Context, "options" | "location" | "session" | "storage">;

/**
 * The client pinned to the Space to read: `space` (or `MIRABASE_SPACE`) when it is set, else the Space of the
 * repository at `directory` (created on first use, as in `examples/coding-agent-memory`), else the default Space.
 */
export async function spaceClient(settings: Settings, directory: string, root?: Mirabase): Promise<Mirabase> {
  const mb = root ?? new Mirabase({ apiKey: settings.apiKey, baseUrl: settings.apiUrl });
  if (settings.space !== undefined) return mb.space(settings.space);
  const remote = await originOf(directory);
  if (remote === undefined) return mb;
  const identity = normalizeRepository(remote);
  return mb.spaceFor(repositoryKey(identity), { name: `Project memory: ${identity}`, maxRetries: 0, timeoutMs: settings.recallTimeoutMs });
}

export interface SetupOptions {
  /** Read from the environment and `ctx.options` when left out. */
  readonly settings?: Settings;
  readonly log?: Logger;
  /** Replaces the Space client; for tests. */
  readonly client?: () => Promise<Mirabase>;
}

/** Registers the plugin's hooks and returns the cleanup that removes them. */
export async function setup(ctx: PluginContext, options: SetupOptions = {}): Promise<(() => Promise<void>) | undefined> {
  const settings = options.settings ?? settingsOf(process.env, ctx.options ?? {});
  const log = options.log ?? stderrLogger;
  if (settings.apiKey === "" && options.client === undefined) {
    log("info", "MIRABASE_API_KEY is not set, so the project's memory is not read.");
    return undefined;
  }
  if (settings.apiProblem !== undefined) {
    log("warn", `MIRABASE_API_URL ${settings.apiProblem}; nothing is sent.`);
    return undefined;
  }
  if (!settings.recall && !settings.capture) return undefined;

  const directory = String(ctx.location.directory);
  let pinned: Promise<Mirabase> | undefined;
  const client = () => {
    pinned ??= options.client === undefined ? spaceClient(settings, directory) : options.client();
    // A failure (no access to the remote, a refused key) is not kept: the next request tries again.
    pinned.catch(() => {
      pinned = undefined;
    });
    return pinned;
  };
  const warn = (message: string) => log("warn", message);
  const recall = new SessionRecall({ client, budgetTokens: settings.budgetTokens, timeoutMs: settings.recallTimeoutMs, warn });
  const saver = new SessionSaver({
    client,
    storage: { get: (key) => ctx.storage.get(key), set: (key, value) => ctx.storage.set(key, { ...value }) },
    project: basename(directory) || directory,
    warn,
  });
  /** The sessions of this process, saved once more in the cleanup. */
  const sessions = new Set<string>();
  const messagesOf = async (sessionID: string): Promise<TextMessage[]> => {
    try {
      return textMessages(await ctx.session.context({ sessionID: sessionID as never }));
    } catch {
      return [];
    }
  };

  const registrations = await Promise.all([
    ctx.session.hook("prompt", (event) => {
      sessions.add(event.sessionID);
      if (settings.recall) recall.start(event.sessionID, event.prompt.text);
    }),
    ctx.session.hook("context", async (event) => {
      const block = settings.recall ? await recall.blockFor(event.sessionID) : "";
      if (block !== "") event.system.push({ type: "text", text: block });
      const note = saver.noteFor(event.sessionID);
      if (note !== "") event.system.push({ type: "text", text: note });
    }),
    ...(settings.capture
      ? [
          ctx.session.hook("experimental.idle", async (event) => {
            sessions.add(event.sessionID);
            const messages = await messagesOf(event.sessionID);
            if ((await saver.waiting(event.sessionID, messages)) >= SAVE_EVERY) void saver.save(event.sessionID, messages);
          }),
          ctx.session.hook("compaction", async (event) => {
            sessions.add(event.sessionID);
            // Read now, before the summary replaces them; sent without holding up the compaction.
            void saver.save(event.sessionID, await messagesOf(event.sessionID));
          }),
        ]
      : []),
  ]);
  return async () => {
    if (settings.capture) {
      await Promise.allSettled([...sessions].map(async (sessionID) => saver.save(sessionID, await messagesOf(sessionID))));
      await saver.settled();
    }
    await Promise.all(registrations.map((registration) => registration.dispose()));
  };
}
