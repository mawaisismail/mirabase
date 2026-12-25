/**
 * The setup of the Mirabase plugin for OpenCode 2 (`Plugin.define`): every session starts with what the project's
 * Mirabase Space remembers.
 *
 * - `prompt`: the first prompt of a session starts one context request, with the prompt as the task.
 * - `context`: every model call of the agent gets the pack as one system part, the same text each time. The first call
 *   waits for it until the time limit, then goes on without it. OpenCode runs `context` only before the agent's own
 *   requests: titles and compaction have hooks of their own, which this plugin leaves alone, so the pack stays out of
 *   them.
 *
 * Nothing about the session is sent in this release except the first prompt (its last 1,000 characters), as the task of
 * the context request, with credentials masked first (`redact.ts`); and, when no Space is set, the repository's host,
 * owner and name, to find or create its Space.
 * Without `MIRABASE_API_KEY`, or with `MIRABASE_RECALL=off`, the plugin registers nothing.
 */
import type { Plugin } from "@opencode/plugin";
import { Mirabase } from "@mirabase/sdk/developer";

import { SessionRecall } from "./recall.js";
import { normalizeRepository, originOf, repositoryKey } from "./repository.js";
import { type Settings, settingsOf } from "./settings.js";

export type Logger = (level: "info" | "warn", message: string) => void;

/** OpenCode shows a plugin's stderr in its log; one prefixed line, never the key. */
export const stderrLogger: Logger = (_level, message) => {
  console.error(`[mirabase] ${message}`);
};

/** The parts of OpenCode's plugin context this plugin uses; tests pass a stand-in. */
export type PluginContext = Pick<Plugin.Context, "options" | "location" | "session">;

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
  if (!settings.recall) return undefined;

  const directory = String(ctx.location.directory);
  let pinned: Promise<Mirabase> | undefined;
  const recall = new SessionRecall({
    client: () => {
      pinned ??= options.client === undefined ? spaceClient(settings, directory) : options.client();
      // A failure (no access to the remote, a refused key) is not kept: the next session tries again.
      pinned.catch(() => {
        pinned = undefined;
      });
      return pinned;
    },
    budgetTokens: settings.budgetTokens,
    timeoutMs: settings.recallTimeoutMs,
    warn: (message) => log("warn", message),
  });

  const registrations = await Promise.all([
    ctx.session.hook("prompt", (event) => {
      recall.start(event.sessionID, event.prompt.text);
    }),
    ctx.session.hook("context", async (event) => {
      const block = await recall.blockFor(event.sessionID);
      if (block !== "") event.system.push({ type: "text", text: block });
    }),
  ]);
  return async () => {
    await Promise.all(registrations.map((registration) => registration.dispose()));
  };
}
