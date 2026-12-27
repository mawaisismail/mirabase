import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { Mirabase } from "@mirabase/sdk";

import { evaluateQuestions, type Row } from "./promptfooconfig.ts";
import type { Question } from "./provider.ts";
import questions from "./questions.json" with { type: "json" };

// Write both calendars before rescheduling only the Lantern workshop.
const files = [
  ["lantern-calendar-original.md", "/lantern/calendar.md"],
  ["harbor-calendar.md", "/harbor/calendar.md"],
  ["lantern-calendar.md", "/lantern/calendar.md"],
  ["lantern-lab.md", "/lantern/lab.md"],
  ["lantern-reading.md", "/lantern/reading.md"],
  ["harbor-lab.md", "/harbor/lab.md"],
];

export function selectQuestions(dataset: Question[], args: string[] = []): Question[] {
  if (args.some((arg) => arg !== "--dev" && arg !== "--")) throw new Error("Usage: pnpm start [--dev]");
  const ids = new Set<string>();
  for (const q of dataset) {
    if (!/^(dev|held-out)-\S+$/u.test(q.id) || ids.has(q.id)) throw new Error(`Invalid or duplicate question ID: ${q.id}`);
    ids.add(q.id);
    const facts = q.expect === null ? q.invented_facts : [q.expect.path, q.expect.text];
    if (!q.task.trim() || !facts?.length || facts.some((fact) => !fact.trim())) {
      throw new Error(`Missing task or expectation for ${q.id}`);
    }
  }
  const dev = dataset.filter(({ id }) => id.startsWith("dev-"));
  if (!dev.length) throw new Error("No questions in the dev split");
  if (args.includes("--dev")) return dev;
  if (dev.length === dataset.length) throw new Error("No questions in the held-out split");
  return dataset;
}

export async function runQuestions(mb: Mirabase, space: string, cases: Question[]) {
  const versions = new Map<string, string>();
  for (const [file, path] of files) {
    const text = await readFile(new URL(`./files/${file}`, import.meta.url), "utf8");
    const previous = versions.get(path);
    const receipt = await mb.files.write(path, text, {
      space, contentType: "text/markdown",
      ...(previous ? { ifMatch: `"${previous}"` } : { createOnly: true }),
    });
    await mb.processing.wait(receipt, { until: "searchable" });
    versions.set(path, receipt.version_id);
  }
  // A fresh write can be searchable before the Space finishes indexing it.
  const { counts } = await mb.spaces.waitUntil({ space, until: "ready" });
  if (counts.failed) throw new Error(`${counts.failed} files failed to process in ${space}`);
  return evaluateQuestions(mb, space, versions, cases);
}

export function report(rows: Row[], log: (line: string) => void = console.log): boolean {
  for (const row of rows) {
    const result = row.success ? "PASS" : `FAIL ${row.reason}`;
    log(`${row.id}  ${row.tokens ?? "—"} tokens  ${row.ms?.toFixed(1) ?? "—"} ms  ${result}`);
  }
  log("\n| Split | Passed | Mean context tokens | Retrieval p50 / p95 (ms) |");
  log("| --- | ---: | ---: | ---: |");
  for (const split of ["dev", "held-out"]) {
    const group = rows.filter(({ id }) => id.startsWith(`${split}-`));
    if (!group.length) continue;
    const passed = group.filter((row) => row.success).length;
    const tokens = group.reduce((sum, row) => sum + (row.tokens ?? Number.NaN), 0);
    const times = group.map((row) => row.ms ?? Number.NaN).sort((a, b) => a - b);
    const percentile = (p: number) => times[Math.ceil(p * group.length) - 1].toFixed(0);
    const mean = Number.isFinite(tokens) ? (tokens / group.length).toFixed(1) : "—";
    const latency = times.every(Number.isFinite) ? `${percentile(0.5)} / ${percentile(0.95)}` : "—";
    log(`| ${split} | ${passed}/${group.length} | ${mean} | ${latency} |`);
  }
  return rows.length > 0 && rows.every((row) => row.success);
}

if (import.meta.main) {
  const { MIRABASE_API_URL: baseUrl, MIRABASE_API_KEY: apiKey } = process.env;
  if (!baseUrl || !apiKey || !["localhost", "127.0.0.1", "[::1]"].includes(new URL(baseUrl).hostname)) {
    throw new Error("Load MIRABASE_API_URL and MIRABASE_API_KEY from the local starter first.");
  }
  const cases = selectQuestions(questions, process.argv.slice(2));
  const mb = new Mirabase({ baseUrl, apiKey });
  const space = await mb.spaces.create({ name: `Context tests ${randomUUID()}` });
  console.log("Test Space", space.id);
  const rows = await runQuestions(mb, space.id, cases);
  if (!report(rows)) process.exitCode = 1;
}
