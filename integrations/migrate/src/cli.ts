#!/usr/bin/env node
/**
 * mirabase-migrate: move an export from another memory system, or a chat export, into Mirabase.
 *
 * Without --apply it reads the export and prints what it would write: no network request is made and no key is
 * needed. With --apply it writes to the Mirabase account of MIRABASE_API_KEY. Import never contacts the other
 * product; `pull mem0` and `pull openwebui` are separate, read-only commands. `langmem` is accepted as another name for `langgraph`.
 */
import { existsSync, readFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";

import { AGENTS_HELP, AGENTS_USAGE, agentsCommand } from "./agents/command.js";
import type { SpaceSource } from "./agents/space.js";
import { pageCommand } from "./agents-app/command.js";
import { detectAll, detectSource } from "./detect.js";
import { expandInputs, type Input } from "./inputs.js";
import { plural, SETTINGS_REASONS, SOURCE_LABELS, skipLabel } from "./labels.js";
import { planInputs } from "./load.js";
import type { Plan, PlanItem, Source } from "./plan.js";
import { pullMem0 } from "./pull/mem0.js";
import { pullOpenwebui } from "./pull/openwebui.js";
import { isMemoryFolder, MEMORY_FOLDER_NEEDS_NAME } from "./sources/claude-code.js";
import {
  applyPlan,
  estimateRequests,
  ownerNotes,
  type Placement,
  PreflightError,
  placementProblem,
  type Progress,
  type Report,
  screenCredentials,
  summarize,
  type Target,
  undoImport,
  undoPlan,
  withOwner,
} from "./run.js";
import { DestinationMismatchError, defaultStateFile, isStateFile, normaliseApi, StateLog } from "./state.js";

const SOURCES: readonly Source[] = ["mem0", "zep", "graphiti", "letta", "hindsight", "chatgpt", "claude", "claude-code", "openwebui", "langgraph", "memos", "supermemory", "cognee", "markdown", "generic"];
/** Names readers answer to besides their source name. */
const SOURCE_ALIASES: Readonly<Record<string, Source>> = { langmem: "langgraph", obsidian: "markdown", "open-webui": "openwebui" };
const SOURCE_LIST = SOURCES.map((source) =>
  source === "langgraph" ? "langgraph (or langmem)" : source === "markdown" ? "markdown (or obsidian)" : source,
).join(", ");
const DEFAULT_API = "https://api.mirabase.io";
/** Mirabase Cloud's free plan: write requests a minute and writes a month. */
const FREE_WRITES_PER_MINUTE = 60;
const FREE_WRITES_PER_MONTH = 10_000;

const PULL_MEM0_USAGE = "mirabase-migrate pull mem0 --out <file.jsonl> [--source-url <url>]";
const PULL_OPENWEBUI_USAGE = "mirabase-migrate pull openwebui --out <folder> --source-url <url>";
const UNDO_USAGE = "mirabase-migrate undo --state <file> [--apply] [--json] [--api-url <url>]";
const PULL_HELP = `Usage: ${PULL_MEM0_USAGE}
Reads memories from the Mem0 API into JSON Lines. Set MEM0_API_KEY; --source-url points at a self-hosted Mem0 API.

Usage: ${PULL_OPENWEBUI_USAGE}
Saves your memories and the files of your own knowledge bases from the Open WebUI at --source-url to a new folder,
which you can then import. Set OPENWEBUI_API_KEY.`;
const UNDO_HELP = `Usage: ${UNDO_USAGE}
Without --apply it lists what would be undone. --json prints the plan or report; --api-url overrides the destination in the state file.`;

const USAGE = `Usage:
  mirabase-migrate [<source>] <path>... [--apply | --dry-run] [--yes]
      [--space <id> | --space-per-user] [--space-prefix <p>] [--owner <id>] [--name <id>]
      [--state <file>] [--api-url <url>] [--no-redact-secrets] [--no-provenance] [--no-verify]
      [--include-history] [--facts] [--bank <id>] [--owner-from-tag <prefix>] [--show <n>] [--json] [-v | --version]
  ${PULL_MEM0_USAGE}
  ${PULL_OPENWEBUI_USAGE}
  ${UNDO_USAGE}
  ${AGENTS_USAGE}

\`agents\` finds what the coding agents on this computer remember (Claude Code, Codex, Cursor, Gemini CLI and others).
Sources: ${SOURCE_LIST}. Leave the source out and it is detected from the files.
Paths are JSON or JSON Lines files, folders and ZIP archives, as each source's export writes them.

Without --apply nothing is sent anywhere and no key is needed; the plan is printed. --dry-run never writes, whatever
else is given. With --apply (or --yes) the items are written
to the Mirabase account of MIRABASE_API_KEY (MIRABASE_API_URL or --api-url for a self-hosted engine). Import never
contacts the other product.

Exit codes: 0 done, 1 some items failed or the run stopped early, 2 usage, input or destination error (nothing was
sent), 130 interrupted.
Formats, export steps and options: https://github.com/mirabase/mirabase/tree/main/integrations/migrate`;

const VALUE_FLAGS = new Set(["--space", "--space-prefix", "--state", "--api-url", "--bank", "--owner", "--name", "--owner-from-tag", "--show", "--out", "--source-url", "--decisions"]);
const SWITCHES = new Set([
  "--apply",
  "--dry-run",
  "--yes",
  "--space-per-user",
  "--no-redact-secrets",
  "--no-provenance",
  "--no-verify",
  "--include-history",
  "--json",
  "--facts",
  "--count",
  "--text",
  "--help",
  "-h",
  "--version",
  "-v",
]);

class UsageError extends Error {}

/** Set once writing to Mirabase may have begun, so an error after it is not reported as "nothing was sent". */
let writing = false;

function parse(args: readonly string[]) {
  const positional: string[] = [];
  const values = new Map<string, string>();
  const switches = new Set<string>();
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index] as string;
    const equals = arg.startsWith("--") ? arg.indexOf("=") : -1;
    if (equals > 0) {
      const flag = arg.slice(0, equals);
      const value = arg.slice(equals + 1);
      if (!VALUE_FLAGS.has(flag)) throw new UsageError(SWITCHES.has(flag) ? `${flag} takes no value.` : `Unknown option: ${flag}`);
      if (value.trim() === "") throw new UsageError(`${flag} needs a value.`);
      values.set(flag, value);
    } else if (SWITCHES.has(arg)) switches.add(arg);
    else if (VALUE_FLAGS.has(arg)) {
      const value = args[index + 1];
      if (value === undefined || value.trim() === "" || value.startsWith("--") || SWITCHES.has(value)) throw new UsageError(`${arg} needs a value.`);
      values.set(arg, value);
      index += 1;
    } else if (arg.startsWith("-") && arg !== "-") throw new UsageError(`Unknown option: ${arg}`);
    else positional.push(arg);
  }
  return { positional, values, switches };
}

/** Refuse every known flag the command does not read, instead of accepting and silently ignoring it. */
function refuseUnusedFlags(parsed: ReturnType<typeof parse>, command: string, allowedValues: readonly string[], allowedSwitches: readonly string[]): void {
  const values = new Set(allowedValues);
  const switches = new Set(allowedSwitches);
  for (const flag of parsed.values.keys()) {
    if (!values.has(flag)) throw new UsageError(`${flag} does not apply to ${command}.`);
  }
  for (const flag of parsed.switches) {
    if (switches.has(flag)) continue;
    if (flag === "--yes" && command === "undo") throw new UsageError("--yes does not apply to undo; use --apply.");
    throw new UsageError(`${flag} does not apply to ${command}.`);
  }
}

function version(): string {
  try {
    const manifest = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { version?: string };
    return manifest.version ?? "unknown";
  } catch {
    return "unknown";
  }
}

const number = (value: number) => value.toLocaleString("en-US");

function originOf(url: string): string {
  try {
    return new URL(url).origin;
  } catch {
    return url;
  }
}

function destinationLine(plan: Plan, placement: Placement, api: string): string {
  if (placement.space !== undefined) return `Into: Space ${placement.space}`;
  if (placement.spacePerOwner === true) {
    const owners = new Set(plan.items.flatMap((item) => (item.owner === undefined ? [] : [item.owner])));
    return `Into: ${plural(owners.size, "Space", "Spaces")}, one per user (\`${placement.spacePrefix ?? ""}<user>\`)`;
  }
  return `Into: the default Space of ${originOf(api)}`;
}

function preview(item: PlanItem): string {
  const body = item.type === "conversation" ? item.messages.map((message) => `${message.role}: ${message.content}`).join(" ") : item.type === "file" ? `${item.path} ${item.text}` : item.text;
  return Array.from(body.replace(/\s+/gu, " ").trim()).slice(0, 120).join("");
}

function printPlan(plan: Plan, options: { detected?: string | undefined; files: number; placement: Placement; api: string; provenance: boolean; show: number }): void {
  const summary = summarize(plan);
  const { byType } = summary;
  if (options.detected !== undefined) console.log(`Detected: ${options.detected}.`);
  console.log(`Read ${plural(summary.read, "record", "records")} from ${plural(options.files, "input", "inputs")} (${SOURCE_LABELS[plan.source]}):`);
  const counts = [
    [byType.memory, "memory", "memories"],
    [summary.conversations, "conversation", "conversations"],
    [byType.text, "text", "texts"],
    [byType.file, "file", "files"],
  ] as const;
  const shown = counts.filter(([count]) => count > 0).map(([count, one, many]) => plural(count, one, many));
  console.log(`  ${shown.length === 0 ? "Nothing to write" : shown.join(" · ")}`);
  const owners = Object.entries(summary.owners).filter(([owner]) => owner !== "");
  if (owners.length > 0) {
    console.log(`  ${plural(owners.length, "user", "users")}: ${owners.slice(0, 5).map(([owner, count]) => `${owner} (${number(count)})`).join(", ")}${owners.length > 5 ? ", ..." : ""}`);
  }
  console.log(`  ${destinationLine(plan, options.placement, options.api)}`);
  const data = summary.skipped.filter(({ reason }) => !SETTINGS_REASONS.has(reason));
  const settings = summary.skipped.filter(({ reason }) => SETTINGS_REASONS.has(reason));
  if (data.length > 0) {
    console.log("  Left out:");
    for (const { reason, count } of data) console.log(`    ${skipLabel(reason)}: ${number(count)}`);
  }
  if (settings.length > 0) {
    console.log("  Settings, not data (never opened):");
    for (const { reason, count } of settings) console.log(`    ${skipLabel(reason)}: ${number(count)}`);
  }
  if (summary.withheld.length > 0) console.log(`    Held back as possible credentials: ${summary.withheld.slice(0, 10).join(", ")}${summary.withheld.length > 10 ? ", ... (--json lists all)" : ""}`);
  for (const note of [...summary.notes, ...ownerNotes(plan, options.placement)]) console.log(`  Note: ${note}`);
  if (plan.items.length > 0) {
    const estimate = estimateRequests(plan, { provenance: options.provenance });
    const parts = [plural(estimate.items, "item", "items"), ...(estimate.provenance > 0 ? [plural(estimate.provenance, "provenance update", "provenance updates")] : [])];
    console.log(`  About ${plural(estimate.requests, "write request", "write requests")} (${parts.join(", ")}).`);
    // Only Mirabase Cloud has these limits; a self-hosted engine sets its own.
    if (originOf(options.api) === DEFAULT_API) {
      const minutes = Math.max(1, Math.ceil(estimate.requests / FREE_WRITES_PER_MINUTE));
      console.log(`  On Mirabase Cloud's free plan (${String(FREE_WRITES_PER_MINUTE)} writes a minute) this takes about ${plural(minutes, "minute", "minutes")}.`);
      if (estimate.requests > FREE_WRITES_PER_MONTH) {
        console.log(`  This is more than the free plan's ${number(FREE_WRITES_PER_MONTH)} writes a month. The import stops cleanly at the quota; run the same command again to continue.`);
      }
    }
  }
  if (options.show > 0) {
    console.log("  First items:");
    for (const item of plan.items.slice(0, options.show)) console.log(`    ${item.type.padEnd(12)} ${(item.owner ?? "-").padEnd(16)} ${preview(item)}`);
  }
}

function leftOutTotal(plan: Plan, report: Report): number {
  return [...plan.skipped, ...report.leftOut].reduce((sum, entry) => sum + entry.count, 0);
}

function printReport(plan: Plan, report: Report, options: { api: string; stateFile: string }): void {
  console.log(`\nImported into Mirabase (${originOf(options.api)})`);
  const parts = [
    `Read ${number(plan.read)}`,
    `written ${number(report.written)}`,
    `updated ${number(report.updated)}`,
    `already imported ${number(report.alreadyDone)}`,
    `left out ${number(leftOutTotal(plan, report))}`,
    `failed ${number(report.failed.length)}`,
    ...(report.notAttempted > 0 ? [`not attempted ${number(report.notAttempted)}`] : []),
  ];
  console.log(`  ${parts.join(" · ")}`);
  if (report.spaces.length > 0) {
    console.log(`  Spaces: ${report.spaces.map((space) => `${space.externalId === undefined ? space.id : `ext:${space.externalId}`} (${number(space.written)})`).join(", ")}`);
  }
  for (const { reason, count } of report.leftOut) console.log(`  Left out now: ${skipLabel(reason)}: ${number(count)}`);
  if (report.provenancePending > 0) console.log(`  ${plural(report.provenancePending, "memory was", "memories were")} written with provenance still pending; running again adds it.`);
  if (report.waitedSeconds > 0) console.log(`  Waited ${number(report.waitedSeconds)} s on rate limits and lost connections.`);
  const verification = report.verification;
  if (verification !== undefined && verification.memories.checked + verification.entries.checked > 0) {
    console.log(
      `  Verified: ${number(verification.memories.matched)} of ${number(verification.memories.checked)} sampled memories and ${number(verification.entries.matched)} of ${number(verification.entries.checked)} sampled Entries read back from Mirabase.`,
    );
  }
  for (const failure of report.failed.slice(0, 10)) console.log(`  Failed: ${failure.type} ${failure.sourceId ?? failure.key}: ${failure.message}`);
  if (report.failed.length > 10) console.log(`  ... and ${number(report.failed.length - 10)} more (use --json for all).`);
  for (const note of report.notes) console.log(`  Note: ${note}`);
  if (plan.items.some((item) => item.type === "conversation" || item.type === "text" || item.type === "file")) {
    console.log("  Conversations and documents are being indexed; memories distilled from them appear as processing finishes.");
  }
  if (report.interrupted === true) console.log("  Interrupted. Nothing written so far is lost.");
  if (report.stopped !== undefined) console.log(`  Stopped early: ${report.stopped} Fix the cause and run the same command again.`);
  console.log(`  State: ${options.stateFile}. Run the same command again to continue, or after the source has grown.`);
  console.log(`  Undo: mirabase-migrate undo --state ${options.stateFile}`);
}

function progressPrinter(total: number, asJson: boolean): (progress: Progress) => void {
  if (asJson) return () => undefined;
  const tty = process.stderr.isTTY === true;
  const started = Date.now();
  let lastLine = -1;
  return (progress) => {
    const minutes = (Date.now() - started) / 60_000;
    const rate = minutes > 0 ? progress.done / minutes : 0;
    const left = rate > 0 ? Math.ceil((total - progress.done) / rate) : undefined;
    const line = `  ${number(progress.done)}/${number(total)} written · ${number(progress.failed)} failed · ${number(Math.round(rate))}/min${left === undefined ? "" : ` · about ${plural(left, "min", "min")} left`}`;
    if (tty) {
      process.stderr.write(`\r\u001b[2K${line}`);
      if (progress.done >= total) process.stderr.write("\n");
    } else if (progress.done - lastLine >= 100 || (progress.done >= total && lastLine !== progress.done)) {
      lastLine = progress.done;
      process.stderr.write(`${line}\n`);
    }
  };
}

async function ask(question: string): Promise<boolean> {
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const answer = await prompt.question(question);
    return /^y(?:es)?$/iu.test(answer.trim());
  } finally {
    prompt.close();
  }
}

function needKey(): void {
  if ((process.env.MIRABASE_API_KEY ?? "").trim() === "") {
    throw new UsageError("Set MIRABASE_API_KEY. Create a key at https://console.mirabase.io (Mirabase Cloud), or use your self-hosted key with --api-url.");
  }
}

async function client(api: string, apiKey?: string): Promise<Target & SpaceSource> {
  // Loaded only when something is to be written, so reading a file needs neither the SDK nor a key.
  const { Mirabase } = await import("@mirabase/sdk");
  return new Mirabase({ baseUrl: api, maxRetries: 5, maxRetryAfterMs: 600_000, ...(apiKey === undefined ? {} : { apiKey }) });
}

function apiOf(values: Map<string, string>): string {
  const env = process.env.MIRABASE_API_URL;
  return values.get("--api-url") ?? (env === undefined || env.trim() === "" ? DEFAULT_API : env);
}

async function pullCommand(args: readonly string[]): Promise<number> {
  const parsed = parse(args);
  const { positional, values, switches } = parsed;
  if (switches.has("--help") || switches.has("-h")) {
    console.log(PULL_HELP);
    return 0;
  }
  refuseUnusedFlags(parsed, "pull", ["--out", "--source-url"], ["--help", "-h"]);
  const product = positional[0];
  if ((product !== "mem0" && product !== "openwebui") || positional.length !== 1) throw new UsageError(`Usage: ${PULL_MEM0_USAGE}\n       ${PULL_OPENWEBUI_USAGE}`);
  const out = values.get("--out");
  const sourceUrl = values.get("--source-url");
  const deps = { fetch: globalThis.fetch, sleep: (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)), log: (line: string) => console.log(line) };
  if (product === "openwebui") {
    if (out === undefined) throw new UsageError("Name the folder to save to: --out <folder>.");
    if (sourceUrl === undefined) throw new UsageError("Name the address of your Open WebUI: --source-url <url>, such as http://localhost:3000.");
    const key = (process.env.OPENWEBUI_API_KEY ?? "").trim();
    if (key === "") throw new UsageError("Set OPENWEBUI_API_KEY to your Open WebUI API key. It is used only to read your memories and files and is never written anywhere.");
    await pullOpenwebui({ key, out, sourceUrl, ...deps });
    return 0;
  }
  if (out === undefined) throw new UsageError("Name the file to save to: --out <file.jsonl>.");
  const key = (process.env.MEM0_API_KEY ?? "").trim();
  if (key === "") throw new UsageError("Set MEM0_API_KEY to your Mem0 API key. It is used only to read your memories and is never written anywhere.");
  await pullMem0({ key, out, sourceUrl, ...deps });
  return 0;
}

async function undoCommand(args: readonly string[]): Promise<number> {
  const parsed = parse(args);
  const { positional, values, switches } = parsed;
  if (switches.has("--help") || switches.has("-h")) {
    console.log(UNDO_HELP);
    return 0;
  }
  refuseUnusedFlags(parsed, "undo", ["--state", "--api-url"], ["--apply", "--json", "--help", "-h"]);
  if (positional.length > 0) throw new UsageError(`Usage: ${UNDO_USAGE}`);
  const file = values.get("--state");
  if (file === undefined) throw new UsageError("Name the state file of the import to undo: --state <file>.");
  const log = StateLog.read(file);
  const { memories, entries, preexisting } = undoPlan(log.records());
  const api = values.get("--api-url") ?? log.header.destination.api;
  const asJson = switches.has("--json");
  if (!switches.has("--apply")) {
    if (asJson) console.log(JSON.stringify({ applied: false, memories: memories.length, entries: entries.length, preexisting }, null, 2));
    else {
      console.log(`Undo the import recorded in ${file} (${originOf(api)}, ${log.header.destination.placement}):`);
      console.log(`  ${plural(memories.length, "memory", "memories")} would be forgotten (restorable), ${plural(entries.length, "Entry", "Entries")} moved to the trash.`);
      if (preexisting > 0) console.log(`  ${plural(preexisting, "memory", "memories")} existed before the import and stay.`);
      console.log("  Spaces are left in place.\n\nNothing was changed. Add --apply to undo.");
    }
    return 0;
  }
  needKey();
  const target = await client(api);
  writing = true;
  const report = await undoImport(target, log.records(), {
    apiOrigin: originOf(api),
    onWait: (message) => process.stderr.write(`${message}\n`),
    onUndone: (key) => log.appendUndone(key),
  });
  if (asJson) console.log(JSON.stringify({ applied: true, report }, null, 2));
  else {
    console.log(`Forgot ${plural(report.forgotten, "memory", "memories")} and moved ${plural(report.deleted, "Entry", "Entries")} to the trash. Failed: ${number(report.failed.length)}.`);
    if (report.stopped !== undefined) console.log(`Stopped early: ${report.stopped}`);
  }
  return report.failed.length > 0 || report.stopped !== undefined ? 1 : 0;
}

async function agents(args: readonly string[]): Promise<number> {
  const parsed = parse(args);
  if (parsed.switches.has("--help") || parsed.switches.has("-h")) {
    console.log(AGENTS_HELP);
    return 0;
  }
  refuseUnusedFlags(parsed, "agents", ["--decisions", "--space", "--api-url"], ["--count", "--json", "--apply", "--text"]);
  const api = apiOf(parsed.values);
  if (parsed.positional.length === 0 && parsed.switches.size === 0 && !parsed.values.has("--decisions") && hasScreen()) return agentsPage(parsed.values.get("--space"), api);
  const asJson = parsed.switches.has("--json");
  const interrupt = interruptible(asJson);
  try {
    return await agentsCommand(parsed, {
      api,
      origin: originOf(api),
      usage: (message) => new UsageError(message),
      connect: async () => {
        needKey();
        return client(api);
      },
      beforeWriting: () => {
        writing = true;
      },
      progress: (total) => progressPrinter(total, asJson),
      signal: interrupt.signal,
    });
  } finally {
    interrupt.done();
  }
}

/** Whether a person sits at this computer. Over SSH the browser would open on the other one. */
function hasScreen(): boolean {
  const { SSH_CONNECTION, SSH_TTY, CI } = process.env;
  return process.stdin.isTTY === true && process.stdout.isTTY === true && !SSH_CONNECTION && !SSH_TTY && !CI;
}

async function agentsPage(space: string | undefined, api: string): Promise<number> {
  const interrupt = interruptible(true);
  const key = (process.env.MIRABASE_API_KEY ?? "").trim();
  try {
    return await pageCommand({
      api,
      origin: originOf(api),
      cloud: normaliseApi(api) === normaliseApi(DEFAULT_API),
      ...(space === undefined ? {} : { space }),
      ...(key === "" ? {} : { key }),
      connect: (one) => client(api, one),
      signal: interrupt.signal,
      interrupt: interrupt.stop,
    });
  } finally {
    interrupt.done();
  }
}

/** Ctrl-C stops after the item in flight; a second one quits at once. */
function interruptible(asJson: boolean): { readonly signal: AbortSignal; readonly stop: () => void; readonly done: () => void } {
  const controller = new AbortController();
  let interruptions = 0;
  const stop = () => {
    interruptions += 1;
    if (interruptions > 1) process.exit(130);
    if (!asJson) process.stderr.write("\nStopping after the item in flight. Press Ctrl-C again to quit at once.\n");
    controller.abort();
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  return {
    signal: controller.signal,
    stop,
    done: () => {
      process.off("SIGINT", stop);
      process.off("SIGTERM", stop);
    },
  };
}

/** Reads the inputs; when a named source refuses them and they look like another, says which. */
function plan(source: Source, inputs: readonly Input[], options: Parameters<typeof planInputs>[2], named: boolean): Plan {
  try {
    return planInputs(source, inputs, options);
  } catch (error) {
    if (!named || source === "claude-code" || !(error instanceof Error) || error.message.includes("--owner <group_id>")) throw error;
    for (const input of inputs) {
      let other: ReturnType<typeof detectSource>;
      try {
        other = detectSource(input);
      } catch {
        other = undefined;
      }
      if (other !== undefined && other.confidence === "sure" && other.source !== source) {
        const article = /^[aeiou]/iu.test(other.what) ? "an" : "a";
        const phrase = /(?:vault|folder|archive|export|file|backup|dump|\))$/iu.test(other.what) ? other.what : `${other.what} export`;
        throw new Error(`${error.message}\nThis looks like ${article} ${phrase}. Try: mirabase-migrate ${other.source} ${input.path}`);
      }
    }
    throw error;
  }
}

async function main(args: readonly string[]): Promise<number> {
  // A --version or -v right after a value flag is that flag's missing value, not a request for the version.
  if (args.some((arg, index) => (arg === "--version" || arg === "-v") && !VALUE_FLAGS.has(args[index - 1] ?? ""))) {
    console.log(`mirabase-migrate ${version()}`);
    return 0;
  }
  if (args[0] === "pull") return pullCommand(args.slice(1));
  if (args[0] === "undo") return undoCommand(args.slice(1));
  if (args[0] === "agents") return agents(args.slice(1));
  if (args[0] === "help") {
    if (args.length === 1) {
      console.log(USAGE);
      return 0;
    }
    if (args.length === 2 && args[1] === "pull") {
      console.log(PULL_HELP);
      return 0;
    }
    if (args.length === 2 && args[1] === "undo") {
      console.log(UNDO_HELP);
      return 0;
    }
    if (args.length === 2 && args[1] === "agents") {
      console.log(AGENTS_HELP);
      return 0;
    }
    throw new UsageError("Usage: mirabase-migrate help [pull|undo|agents]");
  }
  const { positional, values, switches } = parse(args);
  if (switches.has("--help") || switches.has("-h") || args.length === 0) {
    console.log(USAGE);
    return 0;
  }
  if (values.has("--out") || values.has("--source-url")) throw new UsageError("--out and --source-url apply to `pull mem0` and `pull openwebui`, not an import.");
  if (values.has("--decisions") || switches.has("--count")) throw new UsageError("--decisions and --count apply to `agents` only.");
  if (values.has("--space-prefix") && !switches.has("--space-per-user")) throw new UsageError("--space-prefix applies with --space-per-user only.");
  const first = positional[0];
  const alias = first !== undefined && Object.hasOwn(SOURCE_ALIASES, first) ? SOURCE_ALIASES[first] : undefined;
  const named = first !== undefined && (SOURCES.includes(first as Source) || alias !== undefined);
  const paths = named ? positional.slice(1) : positional;
  if (paths.length === 0) throw new UsageError(named ? "Name at least one export file." : `Name the export to import. ${USAGE.split("\n", 1)[0] ?? ""}`);
  if (!named && first !== undefined && !existsSync(first) && !/[*?/\\.]/u.test(first)) {
    throw new UsageError(`Unknown source: ${first}. Name the source first (${SOURCE_LIST}), or name the export and let its format be detected.`);
  }
  // A glob such as *.json also matches the import's own log, which sits next to the export: it is passed over.
  const inputs = expandInputs(paths).filter((input) => {
    if (input.kind !== "file" || !isStateFile(input.path)) return true;
    if (!switches.has("--json")) console.error(`Passed over ${input.path}: it is an import log, not an export.`);
    return false;
  });
  if (inputs.length === 0) throw new UsageError("Name the export to import: the paths name only import logs.");
  let source: Source;
  let detected: string | undefined;
  if (named) source = alias ?? (first as Source);
  else {
    const found = detectAll(inputs);
    if ("problem" in found) {
      throw new UsageError(`${found.problem} Name the source first (${SOURCE_LIST}), or convert the data to the generic format (see the README).`);
    }
    source = found.detection.source;
    detected = found.detection.what;
  }
  if (source !== "hindsight" && (switches.has("--facts") || values.has("--bank") || values.has("--owner-from-tag"))) throw new UsageError("--facts, --bank and --owner-from-tag apply to hindsight only.");
  if (source !== "letta" && source !== "claude-code" && values.has("--name")) throw new UsageError("--name applies to letta and claude-code only.");
  if (source === "claude-code" && !values.has("--name") && inputs.every((input) => input.kind === "dir" && isMemoryFolder(input.path))) throw new UsageError(MEMORY_FOLDER_NEEDS_NAME);
  if (!["zep", "graphiti", "cognee"].includes(source) && switches.has("--include-history")) throw new UsageError("--include-history applies to zep, graphiti and cognee only.");
  if (switches.has("--apply") && switches.has("--dry-run")) throw new UsageError("Choose --apply or --dry-run, not both.");
  const show = values.has("--show") ? Number(values.get("--show")) : 0;
  if (!Number.isInteger(show) || show < 0) throw new UsageError("--show needs a whole number.");

  let current = plan(
    source,
    inputs,
    {
      facts: switches.has("--facts"),
      bank: values.get("--bank"),
      ownerFromTag: values.get("--owner-from-tag"),
      includeHistory: switches.has("--include-history"),
      agentName: values.get("--name"),
      owner: values.get("--owner"),
      // --owner is filled in after planning, and only where no user is named, so files are then told apart across the
      // whole import.
      spacePerOwner: switches.has("--space-per-user") && !values.has("--owner"),
    },
    named,
  );
  const owner = values.get("--owner");
  if (owner !== undefined) current = withOwner(current, owner);
  const redact = !switches.has("--no-redact-secrets");
  if (redact) current = screenCredentials(current);
  const placement: Placement = { space: values.get("--space"), spacePerOwner: switches.has("--space-per-user"), spacePrefix: values.get("--space-prefix") };
  const problem = placementProblem(current, placement);
  const asJson = switches.has("--json");
  const api = apiOf(values);
  const provenance = !switches.has("--no-provenance");

  if (!asJson) printPlan(current, { detected, files: inputs.length, placement, api, provenance, show });
  // An empty plan has nothing to apply: do not ask for a key, make a state file,
  // or tell the user to add --apply for an import that would send nothing.
  if (current.items.length === 0) {
    if (asJson) {
      console.log(
        JSON.stringify(
          { applied: false, ...(detected === undefined ? {} : { detected }), summary: summarize(current), ownerNotes: ownerNotes(current, placement), estimate: estimateRequests(current, { provenance }), ...(problem === undefined ? {} : { problem }) },
          null,
          2,
        ),
      );
    } else {
      console.log(`\n${current.read === 0 ? "The export holds no records." : "Nothing to import: every record was left out (see above)."}`);
    }
    return 0;
  }
  // --dry-run wins over everything: a dry run never writes, with --yes or without.
  const dryRun = switches.has("--dry-run");
  let apply = !dryRun && (switches.has("--apply") || switches.has("--yes"));
  if (!apply && !dryRun && !asJson && problem === undefined && current.items.length > 0 && process.stdin.isTTY === true && process.stdout.isTTY === true) {
    apply = await ask(`\nImport ${plural(current.items.length, "item", "items")} now? [y/N] `);
  }
  if (!apply) {
    if (asJson) {
      console.log(
        JSON.stringify(
          { applied: false, ...(detected === undefined ? {} : { detected }), summary: summarize(current), ownerNotes: ownerNotes(current, placement), estimate: estimateRequests(current, { provenance }), ...(problem === undefined ? {} : { problem }) },
          null,
          2,
        ),
      );
    } else {
      if (problem !== undefined) console.log(`\n${problem}`);
      console.log("\nNothing was sent. Add --apply to import.");
    }
    return 0;
  }
  if (problem !== undefined) throw new UsageError(problem);
  needKey();
  const firstPath = (inputs[0] as Input).path.replace(/[/\\]+$/u, "");
  const stateFile = values.get("--state") ?? defaultStateFile(firstPath);
  const placementName = placement.space !== undefined ? `space:${placement.space}` : placement.spacePerOwner === true ? `per-owner:${placement.spacePrefix ?? ""}` : "default";
  const state = StateLog.open(stateFile, { source, destination: { api: normaliseApi(api), placement: placementName } });
  const target = await client(api);
  if (!asJson && target.usage?.limits !== undefined) {
    try {
      const limits = await target.usage.limits();
      const data = typeof limits === "object" && limits !== null && Array.isArray((limits as { data?: unknown }).data) ? (limits as { data: { name?: unknown; value?: unknown }[] }).data : [];
      const monthly = data.find((limit) => typeof limit.name === "string" && /write/u.test(limit.name) && /month/u.test(limit.name));
      if (monthly !== undefined && typeof monthly.value === "number") console.log(`\nYour plan allows ${number(monthly.value)} writes a month.`);
    } catch {
      // Best effort only.
    }
  }
  const interrupt = interruptible(asJson);
  let report: Report;
  writing = true;
  try {
    report = await applyPlan(target, current, {
      ...placement,
      state,
      redactSecrets: redact,
      provenance,
      verify: !switches.has("--no-verify"),
      signal: interrupt.signal,
      apiOrigin: originOf(api),
      onProgress: progressPrinter(current.items.length, asJson),
      onWait: asJson ? undefined : (message) => process.stderr.write(`\n${message}\n`),
    });
  } finally {
    interrupt.done();
  }
  if (asJson) console.log(JSON.stringify({ applied: true, summary: summarize(current), report, state: stateFile }, null, 2));
  else printReport(current, report, { api, stateFile });
  if (report.interrupted === true) return 130;
  return report.failed.length > 0 || report.stopped !== undefined ? 1 : 0;
}

const asJson = process.argv.includes("--json");
main(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    // Before the first write (usage, input, destination): nothing was sent. After it: what was written is kept.
    const beforeWriting = !writing || error instanceof DestinationMismatchError || error instanceof PreflightError || error instanceof UsageError;
    const shown = beforeWriting ? message : `Stopped: ${message.replace(/\.?\s*$/u, ".")} Items written so far are kept; run the same command again to continue.`;
    if (asJson) console.log(JSON.stringify({ error: { message: shown } }));
    else console.error(shown);
    process.exitCode = beforeWriting ? 2 : 1;
  },
);
