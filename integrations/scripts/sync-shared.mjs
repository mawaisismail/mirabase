#!/usr/bin/env node
// Copies the shared sources into the packages that use them, so every package is complete on its own when it is
// packed. `--check` fails when a copy differs (the TypeScript and Python tests run it too).
//
//   node integrations/scripts/sync-shared.mjs [--check]
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const COPIES = [
  ["js/_shared/tools.ts", ["js/vercel-ai", "js/langchain", "js/openai-agents", "js/mastra"].map((p) => `${p}/src/shared/tools.ts`)],
  ["js/_shared/memory-core.ts", ["js/vercel-ai", "js/mastra"].map((p) => `${p}/src/shared/memory-core.ts`)],
  // The SDK's own file, until it exports the memory layer: which context was sent with which user message.
  ["../sdk/src/developer/context-turns.ts", ["js/vercel-ai", "js/mastra"].map((p) => `${p}/src/shared/context-turns.ts`)],
  ["js/_shared/conversation.ts", ["js/langchain", "js/openai-agents"].map((p) => `${p}/src/shared/conversation.ts`)],
  [
    "js/_shared/limits.ts",
    [
      ...["js/vercel-ai", "js/langchain", "js/openai-agents", "js/mastra", "js/langgraph", "js/opencode"].map((p) => `${p}/src/shared/limits.ts`),
      // n8n loads a node from its own folder in dist/, so the copy sits next to the node rather than in src/.
      "js/n8n/nodes/Mirabase/shared/limits.ts",
    ],
  ],
  [
    "python/_shared/_shared.py",
    ["langchain", "llamaindex", "openai-agents", "crewai", "langgraph", "google-adk", "hermes", "pydantic-ai", "agent-framework", "haystack"].map(
      (p) => `python/${p}/src/mirabase_${p.replace("-", "_")}/_shared.py`,
    ).concat("dify/_shared.py"),
  ],
];

const check = process.argv.includes("--check");
const stale = [];
for (const [source, targets] of COPIES) {
  const text = readFileSync(join(root, source), "utf8");
  for (const target of targets) {
    const path = join(root, target);
    if (check) {
      if (!existsSync(path) || readFileSync(path, "utf8") !== text) stale.push(target);
      continue;
    }
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  }
}
if (stale.length > 0) {
  console.error(`out of date (run node integrations/scripts/sync-shared.mjs): ${stale.join(", ")}`);
  process.exit(1);
}
