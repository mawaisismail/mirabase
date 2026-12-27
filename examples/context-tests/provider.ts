import { type ContextItem, type ContextResponse, type Mirabase, MirabaseError } from "@mirabase/sdk";
import type { CallApiOptionsParams } from "promptfoo";

export type Question = { id: string; task: string } & (
  | { expect: { path: string; text: string } }
  | { expect: null; invented_facts: string[] }
);
type Passage = Pick<ContextItem, "text" | "version_id" | "path" | "is_current_version" | "freshness" | "flags">;
type Pack = Pick<ContextResponse, "tokens_used" | "budget_tokens" | "pending_processing" | "partial"> & { items: Passage[] };

export const settings = { tier: "fast", render: "json", budget_tokens: 2000 } as const;

// 8 March and Room Indigo are still correct in Harbor's calendar.
const retired = new Map([["/lantern/calendar.md", ["8 March", "Room Indigo"]]]);

// Keep punctuation literal and avoid matching 24 students inside 124 students.
function containsFact(text: string, fact: string, ignoreCase = false): boolean {
  const word = String.raw`[\p{L}\p{M}\p{N}_]`;
  const literal = RegExp.escape(fact.trim().replace(/\s+/gu, " "));
  if (!literal) return false;
  const pattern = new RegExp(`(?<!${word})${literal}(?!${word})`, ignoreCase ? "iu" : "u");
  return pattern.test(text.replace(/\s+/gu, " "));
}

export function checkPack(pack: Pack, question: Question, versions: ReadonlyMap<string, string>): string | undefined {
  const { tokens_used: used, budget_tokens: limit } = pack;
  if (!Number.isInteger(limit) || limit < 500 || limit > 16_000) return `Invalid pack budget: ${limit}`;
  if (!Number.isInteger(used) || used < 0 || used > limit || used > settings.budget_tokens) {
    return `Invalid token count: ${used} (pack budget ${limit}, requested ${settings.budget_tokens})`;
  }
  if (pack.partial !== false || pack.pending_processing || pack.items.some((item) => item.freshness === "pending_index")) {
    return "Incomplete retrieval or indexing";
  }
  const current = pack.items.filter((item) =>
    item.is_current_version !== false && !item.flags?.some(({ type }) => type === "stale" || type === "superseded")
  );
  for (const { path, version_id, text } of current) {
    if (!path || !versions.has(path) || versions.get(path) !== version_id) return `Unexpected source: ${path} @ ${version_id}`;
    const stale = retired.get(path)?.find((fact) => containsFact(text, fact, true));
    if (stale) return `Retired fact in ${path}: ${stale}`;
  }
  const { expect } = question;
  if (expect) {
    const found = current.some((item) =>
      item.path === expect.path && !item.flags?.some(({ type }) => type === "conflict") && containsFact(item.text, expect.text)
    );
    if (!found) {
      return `No current, conflict-free match for "${expect.text}" in ${expect.path}`;
    }
  } else {
    // Neither version ever supplied these facts. Irrelevant passages are fine.
    const invented = question.invented_facts.find((fact) =>
      pack.items.some((item) => containsFact(item.text, fact, true))
    );
    if (invented) return `Unsupported evidence: ${invented}`;
  }
}

export function contextProvider(mb: Mirabase, space: string) {
  return {
    id: () => "mirabase-context",
    async callApi(task: string, _context?: unknown, options?: CallApiOptionsParams) {
      const start = performance.now();
      try {
        const pack = await mb.context(task, { space, ...settings, signal: options?.abortSignal });
        const ms = performance.now() - start;
        return { output: JSON.stringify(pack), metadata: { tokens: pack.tokens_used, ms } };
      } catch (error) {
        if (error instanceof MirabaseError) return { error: error.message };
        throw error;
      }
    },
  };
}
