/**
 * Move memories, conversations and documents into Mirabase from other memory systems and chat exports. Import is
 * offline by design: it reads files you already have and never calls the other service.
 *
 * @example
 * const plan = planInputs("mem0", expandInputs(["memories.json"]));
 * console.log(summarize(plan));                       // what would be written; nothing is sent
 * await applyPlan(new Mirabase(), plan, { spacePerOwner: true });
 */
import type { Plan, Source } from "./plan.js";
import { planChatgpt, planChatgptBundle, planChatgptMemoryList } from "./sources/chatgpt.js";
import { planClaude, planClaudeBundle } from "./sources/claude.js";
import { isMemoryFolder, planClaudeCodeInputs } from "./sources/claude-code.js";
import { planCognee, planCogneeFolder } from "./sources/cognee.js";
import { planGeneric, planGenericFolder, planMarkdownFolder } from "./sources/generic.js";
import { type HindsightOptions, planHindsight } from "./sources/hindsight.js";
import { planLanggraph } from "./sources/langgraph.js";
import { planLetta, planLettaFolder } from "./sources/letta.js";
import { planMem0 } from "./sources/mem0.js";
import { planMemos, planMemosFolder } from "./sources/memos.js";
import { planOpenwebui, planOpenwebuiFolder } from "./sources/openwebui.js";
import { planSupermemory } from "./sources/supermemory.js";
import { planGraphiti, planZep, planZepFiles, zepOwnerMap } from "./sources/zep.js";

export type { Meta, PageCount, Plan, PlanItem, PlanMessage, Skipped, Source } from "./plan.js";
export { contentKey, digestOf, identityKey, keyOf, MEMORY_MAX_CHARACTERS, MESSAGES_PER_BATCH, pageNotes } from "./plan.js";
export {
  type ApplyOptions,
  applyPlan,
  type BlockPathOptions,
  checkBlockPaths,
  estimateRequests,
  type Failure,
  idempotencyKeyOf,
  type Ledger,
  mergePlans,
  ownerNotes,
  type Placement,
  placementProblem,
  PreflightError,
  type Progress,
  provenance,
  type Report,
  screenCredentials,
  type SpaceCount,
  type Summary,
  summarize,
  type Target,
  type UndoReport,
  undoImport,
  undoPlan,
  type Verification,
  verify,
  withOwner,
} from "./run.js";
export { defaultStateFile, type Destination, DestinationMismatchError, isStateFile, normaliseApi, readState, STATE_SUFFIX, type StateHeader, StateLog, type StateRecord, writeState } from "./state.js";
export { isJsonLines, parseJsonBytes, readExport, readJson, readJsonLines, splitTopLevelArray } from "./files.js";
export { type Bundle, expandInputs, fileBundle, type Input, looksLikeZip, openArchive, openFolder } from "./inputs.js";
export { classify, type Detection, detectAll, detectSource } from "./detect.js";
export { type LoadOptions, planInputs } from "./load.js";
export { isMemoryFolder, planClaudeCodeInputs };
/** What the agents of a computer remember: `scan`, `review`, `settle`, `runImport`, `undoLast`. */
export * as agents from "./agents/index.js";
export { looksLikeCredential } from "./secrets.js";
export { plural, SOURCE_LABELS, skipLabel } from "./labels.js";
export { HINDSIGHT_SCHEMA_VERSION, type HindsightArchive, type HindsightOptions, readHindsightArchive } from "./sources/hindsight.js";
export { type PullMem0Options, type PullMem0Result, pullMem0 } from "./pull/mem0.js";
export { type PullOpenwebuiOptions, type PullOpenwebuiResult, pullOpenwebui } from "./pull/openwebui.js";
export { fetchBytes, fetchJson, PullError } from "./pull/http.js";
export { ZIP_LIMITS, type ZipLimits } from "./zip.js";
export {
  planChatgpt,
  planChatgptBundle,
  planChatgptMemoryList,
  planClaude,
  planClaudeBundle,
  planCognee,
  planCogneeFolder,
  planGeneric,
  planGenericFolder,
  planGraphiti,
  planHindsight,
  planLanggraph,
  planLetta,
  planLettaFolder,
  planMarkdownFolder,
  planMem0,
  planMemos,
  planMemosFolder,
  planOpenwebui,
  planOpenwebuiFolder,
  planSupermemory,
  planZep,
  planZepFiles,
  zepOwnerMap,
};

export const SOURCES: readonly Source[] = ["mem0", "zep", "graphiti", "letta", "hindsight", "chatgpt", "claude", "claude-code", "openwebui", "langgraph", "memos", "supermemory", "cognee", "markdown", "generic"];

/**
 * Reads one parsed export file. `name` (the file's name) stands in for a thread or agent id the file does not carry.
 * `facts`, `bank` and `requireCompleteList` apply to Hindsight only.
 */
export function planExport(
  source: Source,
  root: unknown,
  options: { name?: string; now?: Date; includeHistory?: boolean; agentName?: string; owner?: string } & HindsightOptions = {},
): Plan {
  switch (source) {
    case "mem0":
      return planMem0(root, options);
    case "zep":
      return planZep(root, options);
    case "graphiti":
      return planGraphiti(root, options);
    case "letta":
      return planLetta(root, options);
    case "hindsight":
      return planHindsight(root, options);
    case "chatgpt":
      return planChatgpt(root);
    case "claude":
      return planClaude(root);
    case "claude-code":
      throw new Error("claude-code reads folders, not a parsed file: use planInputs, or planClaudeCodeInputs.");
    case "openwebui":
      return planOpenwebui(root);
    case "langgraph":
      return planLanggraph(root, options);
    case "memos":
      return planMemos(root);
    case "supermemory":
      return planSupermemory(root, options);
    case "cognee":
      return planCognee(root, options);
    case "markdown":
      throw new Error('Markdown imports read folders, archives or Markdown files; use planInputs("markdown", ...) or planMarkdownFolder().');
    case "agents":
      throw new Error("agents reads the memories on this computer, not a parsed file: use scan and review.");
    case "generic":
      return planGeneric(root, options);
    default:
      throw new Error(`Unknown source: ${String(source)}. Known: ${SOURCES.join(", ")}.`);
  }
}
