import { join } from "node:path";
import type { Mirabase } from "@mirabase/sdk";
import { checkPack, contextProvider, type Question } from "./provider.ts";

export interface Row {
  id: string;
  success: boolean;
  reason: string;
  tokens?: number;
  ms?: number;
}

export async function evaluateQuestions(
  mb: Mirabase,
  space: string,
  versions: ReadonlyMap<string, string>,
  questions: Question[],
): Promise<Row[]> {
  // Keep the example independent of the caller's global promptfoo settings.
  process.env.PROMPTFOO_CONFIG_DIR = join(import.meta.dirname, ".cache", "promptfoo");
  process.env.PROMPTFOO_DISABLE_TELEMETRY = "1";
  const { evaluate } = await import("promptfoo");
  const run = await evaluate({
    prompts: ["{{task}}"],
    providers: [contextProvider(mb, space)],
    writeLatestResults: false,
    sharing: false,
    tests: questions.map((question) => ({
      description: question.id,
      vars: { task: question.task },
      assert: [{
        type: "javascript" as const,
        value: (output: string) => {
          const error = checkPack(JSON.parse(output), question, versions);
          return { pass: !error, score: error ? 0 : 1, reason: error ?? "OK" };
        },
      }],
    })),
  }, { cache: false, maxConcurrency: 1, silent: true });

  const { results } = await run.toEvaluateSummary();
  if (results.length !== questions.length) throw new Error(`Expected ${questions.length} results, got ${results.length}`);
  return results.map(({ testIdx, success, error, gradingResult, response }) => ({
    id: questions[testIdx].id,
    success,
    reason: error ?? gradingResult?.reason ?? "",
    tokens: response?.metadata?.tokens,
    ms: response?.metadata?.ms,
  }));
}
