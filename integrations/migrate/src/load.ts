/** Reads the inputs of one command into one plan, the way each source needs them read. */
import { basename, extname } from "node:path";

import { readExport } from "./files.js";
import { entryBase, fileBundle, type Input, openArchive, openFolder, openFolderSkippingHidden } from "./inputs.js";
import { mergePlans } from "./run.js";
import { isObject, pageNotes, type Plan, type Source } from "./plan.js";
import { planChatgpt, planChatgptBundle, planChatgptText } from "./sources/chatgpt.js";
import { planClaude, planClaudeBundle } from "./sources/claude.js";
import { planClaudeCodeInputs } from "./sources/claude-code.js";
import { planCognee, planCogneeFolder } from "./sources/cognee.js";
import { planGeneric, planGenericFolder, planMarkdownFolder } from "./sources/generic.js";
import { planHindsight, readHindsightArchive } from "./sources/hindsight.js";
import { planLanggraph } from "./sources/langgraph.js";
import { lettaAgents, planLetta, planLettaFolder } from "./sources/letta.js";
import { planMem0 } from "./sources/mem0.js";
import { planMemos, planMemosFolder } from "./sources/memos.js";
import { planOpenwebui, planOpenwebuiFolder } from "./sources/openwebui.js";
import { planSupermemory } from "./sources/supermemory.js";
import { planZepFiles, zepOwnerMap } from "./sources/zep.js";
import { readFileSync } from "node:fs";

export interface LoadOptions {
  /** Hindsight: import its extracted facts instead of the original documents. */
  readonly facts?: boolean | undefined;
  /** Hindsight: the bank memory list pages came from. */
  readonly bank?: string | undefined;
  /** Hindsight: file documents and facts under the value of a tag with this prefix. */
  readonly ownerFromTag?: string | undefined;
  /** Zep, Graphiti, Cognee: keep facts the source marked as no longer true, as dated text Entries. */
  readonly includeHistory?: boolean | undefined;
  /** Letta: the agent id to use. Claude Code: the project name (`--name`). */
  readonly agentName?: string | undefined;
  /** `--owner`: Graphiti facts that name no group (and whose file name gives none) are filed under this group. */
  readonly owner?: string | undefined;
  /** `--space-per-user`, as for `applyPlan`: two users' files at one path keep their names, as each goes to a Space of its own. */
  readonly spacePerOwner?: boolean | undefined;
  readonly now?: Date | undefined;
}

/** Sources that read folders (and archives) as well as files. */
export const FOLDER_SOURCES = new Set<Source>(["letta", "chatgpt", "claude", "claude-code", "openwebui", "memos", "generic", "cognee", "markdown"]);

function named<T>(file: string, read: () => T): T {
  try {
    return read();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(message.startsWith(file) ? message : `${file}: ${message}`);
  }
}

const stem = (path: string) => basename(path, extname(path));

function refuseFolder(source: Source, input: Input): void {
  if (input.kind === "dir") throw new Error(`${input.path} is a folder. This source reads files; name them, or use *.json.`);
  if (input.kind === "zip" && source !== "hindsight") throw new Error(`${input.path} is a ZIP archive. This source reads JSON files; unzip it and name them.`);
}

function planHindsightInputs(inputs: readonly Input[], options: LoadOptions): Plan[] {
  const plans: Plan[] = [];
  const loose: { input: Input; root: unknown }[] = [];
  const banks = new Set<string>();
  const common = { facts: options.facts, ownerFromTag: options.ownerFromTag };
  for (const input of inputs) {
    refuseFolder("hindsight", input);
    if (input.kind === "zip") {
      const archive = named(input.path, () => readHindsightArchive(input.path));
      const bank = isObject(archive.manifest) && typeof archive.manifest.source_bank_id === "string" ? archive.manifest.source_bank_id : undefined;
      if (bank !== undefined) banks.add(bank);
      plans.push(named(input.path, () => planHindsight(archive, common)));
      continue;
    }
    loose.push({ input, root: named(input.path, () => readExport(input.path)) });
  }
  if (options.bank !== undefined && loose.length === 0) throw new Error("--bank applies to memory list pages and pages bundles; an archive names its own bank.");
  // A pages bundle or a memory list names no bank: with one archive beside it, it is that archive's bank.
  const bank = options.bank ?? (banks.size === 1 ? [...banks][0] : undefined);
  const roots: unknown[] = [];
  for (const { input, root } of loose) {
    // Read once alone, so that a file of the wrong shape is named.
    named(input.path, () => planHindsight(root, { ...common, bank, name: stem(input.path), requireCompleteList: false }));
    if (Array.isArray(root)) roots.push(...root);
    else roots.push(root);
  }
  if (roots.length > 0) plans.push(planHindsight(roots, { ...common, bank, name: loose.length === 1 ? stem((loose[0] as { input: Input }).input.path) : undefined }));
  return plans;
}

function planLettaInputs(inputs: readonly Input[], options: LoadOptions): Plan[] {
  const plans = inputs.map((input) =>
    named(input.path, () =>
      input.kind === "file"
        ? planLetta(readExport(input.path), { name: stem(input.path), agentName: options.agentName })
        : planLettaFolder(input.kind === "dir" ? openFolder(input.path) : openArchive(input.path), { agentName: options.agentName }),
    ),
  );
  const seen = new Map<string, string>();
  plans.forEach((plan, index) => {
    for (const agent of lettaAgents(plan)) {
      const other = seen.get(agent);
      if (other !== undefined) throw new Error(`Two agents are both named ${agent}. Pass each file separately with --name <id>.`);
      seen.set(agent, (inputs[index] as Input).path);
    }
  });
  return plans;
}

/** `skipHidden`: dot-folders of a folder on disk are passed over without being read (the Markdown and text folder reader never reads them). */
function bundleOf(input: Input, skipHidden: boolean) {
  return input.kind === "dir" ? (skipHidden ? openFolderSkippingHidden(input.path) : openFolder(input.path)) : input.kind === "zip" ? openArchive(input.path) : fileBundle(input.path);
}

function withBundle<T>(input: Input, read: (bundle: ReturnType<typeof bundleOf>) => T, options: { skipHidden?: boolean } = {}): T {
  const bundle = bundleOf(input, options.skipHidden === true);
  try {
    return read(bundle);
  } finally {
    bundle.close();
  }
}

const CLAUDE_PARTS = /(?:^|\/)(?:projects|memories)[^/]*\.json$/iu;

function planOne(source: Source, input: Input, options: LoadOptions): Plan {
  const name = stem(input.path);
  switch (source) {
    case "mem0":
      refuseFolder(source, input);
      return planMem0(readExport(input.path), { now: options.now });
    case "langgraph":
      refuseFolder(source, input);
      return planLanggraph(readExport(input.path), { now: options.now });
    case "supermemory":
      refuseFolder(source, input);
      return planSupermemory(readExport(input.path), { now: options.now });
    case "chatgpt":
      if (input.kind !== "file") return withBundle(input, planChatgptBundle);
      if (/\.txt$/iu.test(input.path)) return planChatgptText(readFileSync(input.path), input.path);
      return planChatgpt(readExport(input.path));
    case "claude": {
      if (input.kind !== "file") return withBundle(input, planClaudeBundle);
      const base = entryBase(input.path.replaceAll("\\", "/")).toLowerCase();
      if (base === "users.json" || base === "login_history.json") throw new Error("This file holds account data and is never read. Pass conversations.json, the projects and the memories.");
      if (CLAUDE_PARTS.test(base)) return withBundle(input, planClaudeBundle);
      return planClaude(readExport(input.path));
    }
    case "openwebui":
      return input.kind === "file" ? planOpenwebui(readExport(input.path)) : withBundle(input, planOpenwebuiFolder);
    case "memos":
      return input.kind === "file" ? planMemos(readExport(input.path)) : withBundle(input, planMemosFolder);
    case "markdown":
      return withBundle(input, planMarkdownFolder, { skipHidden: true });
    case "generic":
      return input.kind === "file" ? planGeneric(readExport(input.path), { name }) : withBundle(input, planGenericFolder, { skipHidden: true });
    case "cognee":
      return input.kind === "file" ? planCognee(readExport(input.path), { includeHistory: options.includeHistory }) : withBundle(input, (bundle) => planCogneeFolder(bundle, { includeHistory: options.includeHistory }));
    default:
      throw new Error(`Unknown source: ${String(source)}.`);
  }
}

/** The plan of every input of one command, merged; notes about incomplete pages are made across all files. */
export function planInputs(source: Source, inputs: readonly Input[], options: LoadOptions = {}): Plan {
  if (inputs.length === 0) throw new Error("Name at least one export file.");
  let plans: Plan[];
  if (source === "hindsight") plans = planHindsightInputs(inputs, options);
  else if (source === "letta") plans = planLettaInputs(inputs, options);
  else if (source === "claude-code") plans = planClaudeCodeInputs(inputs, { name: options.agentName });
  else if (source === "zep" || source === "graphiti") {
    for (const input of inputs) refuseFolder(source, input);
    const roots = inputs.map((input) => named(input.path, () => readExport(input.path)));
    const owners = zepOwnerMap(roots);
    // Read together, so pages of one thread saved in several files become one conversation.
    plans = [planZepFiles(roots.map((root, index) => ({ root, name: stem((inputs[index] as Input).path), path: (inputs[index] as Input).path })), { flavour: source, owners, includeHistory: options.includeHistory, owner: options.owner })];
  } else plans = inputs.map((input) => named(input.path, () => planOne(source, input, options)));
  const merged = mergePlans(plans, { spacePerOwner: options.spacePerOwner });
  const notes = pageNotes(merged.pages ?? []);
  return notes.length === 0 ? merged : { ...merged, notes: [...merged.notes, ...notes] };
}
