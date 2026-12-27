import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { isAbsolute, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, expect, test } from "vitest";

import {
  type Bundle,
  type Detection,
  detectAll,
  detectSource,
  expandInputs,
  idempotencyKeyOf,
  keyOf,
  looksLikeCredential,
  openArchive,
  openFolder,
  type Plan,
  planChatgptBundle,
  planClaudeBundle,
  planInputs,
  planMarkdownFolder,
  planMemosFolder,
  planSupermemory,
  provenance,
  pullMem0,
  readExport,
  type Source,
  skipLabel,
  splitTopLevelArray,
  summarize,
  withOwner,
} from "../src/index.js";
import { openFolderSkippingHidden } from "../src/inputs.js";
import { folderZip, hindsightArchive, zip } from "./zip-fixture.js";

const fixtures = fileURLToPath(new URL("./fixtures/", import.meta.url));
const at = (name: string) => join(fixtures, name);
const fixture = (name: string): any => JSON.parse(readFileSync(at(name), "utf8"));
const now = new Date("2026-11-26T00:00:00Z");
const skippedOf = (plan: Plan) => Object.fromEntries(plan.skipped.map(({ reason, count }) => [reason, count]));
const load = (source: Source, names: string[], options: Parameters<typeof planInputs>[2] = {}) =>
  planInputs(source, expandInputs(names.map((name) => (isAbsolute(name) ? name : at(name)))), { now, ...options });
const reconciled = (plan: Plan) => plan.read === plan.items.length + plan.skipped.reduce((sum, entry) => sum + entry.count, 0);

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "mirabase-migrate-new-"));
});
const write = (name: string, bytes: string | Uint8Array): string => {
  const path = join(dir, name);
  writeFileSync(path, bytes);
  return path;
};

/** A bundle that records every entry it is asked to read. */
function spy(bundle: Bundle): { bundle: Bundle; read: string[] } {
  const read: string[] = [];
  return {
    read,
    bundle: {
      name: bundle.name,
      path: bundle.path,
      names: () => bundle.names(),
      size: (name) => bundle.size(name),
      read: (name, maxBytes) => {
        read.push(name);
        return bundle.read(name, maxBytes);
      },
      close: () => bundle.close(),
    },
  };
}

describe("auto-detection", () => {
  const expected: Record<string, Source | undefined> = {
    "chatgpt-export": "chatgpt",
    "chatgpt-saved-memories.txt": "chatgpt",
    "chatgpt-sharded": "chatgpt",
    "claude-code": "claude-code",
    "claude-export": "claude",
    "cognee-cogx": "cognee",
    "cognee-omp": "cognee",
    "generic.jsonl": "generic",
    "graphiti-dump.jsonl": "graphiti",
    "graphiti-rest": "graphiti",
    "hindsight-bank.json": "hindsight",
    "hindsight-document.json": "hindsight",
    "hindsight-memories-page-1.json": "hindsight",
    "hindsight-memories-page-2.json": "hindsight",
    "hindsight-pages-bundle.json": "hindsight",
    "langgraph-search.json": "langgraph",
    "langgraph-store.jsonl": "langgraph",
    "letta-agent-file-v2.json": "letta",
    "letta-agent-file.json": "letta",
    "letta-backup": "letta",
    "letta-json-user-message.json": "letta",
    "letta-memfs": "letta",
    "letta-messages-api.json": "letta",
    "letta-passages.json": "letta",
    "letta-two-agents-a.json": "letta",
    "letta-two-agents-b.json": "letta",
    "markdown-vault": "markdown",
    "mem0-array.json": "mem0",
    "mem0-export-job.json": "mem0",
    "mem0-list.json": "mem0",
    "mem0-pgvector.jsonl": "mem0",
    "mem0-qdrant-scroll.json": "mem0",
    "mem0-v3-page.json": "mem0",
    "memos-cube": "memos",
    "memos-flat.json": "memos",
    "memos-general.json": "memos",
    "openwebui-0.14.3.json": "openwebui",
    "openwebui-0.6.15.json": "openwebui",
    "openwebui-legacy.json": "openwebui",
    "supermemory-v3.json": "supermemory",
    "supermemory-v5-documents.json": "supermemory",
    "supermemory-v5-memories.json": "supermemory",
    "zep-bundle.json": "zep",
    "zep-edges-v4.json": "zep",
    "zep-incomplete-thread.json": "zep",
    "zep-mixed-list.json": "zep",
    "zep-thread-v3.json": "zep",
    "zep-v4-pages.json": "zep",
  };

  // A fixture that holds several inputs is detected from the one that carries the markers.
  const within: Record<string, string> = { "claude-code": "claude-code/my-project", "graphiti-rest": "graphiti-rest/household-episodes.json" };

  test("every fixture, old and new, is recognised", () => {
    expect(readdirSync(fixtures).sort()).toEqual(Object.keys(expected).sort());
    for (const [name, source] of Object.entries(expected)) {
      const [input] = expandInputs([at(within[name] ?? name)]);
      expect([name, detectSource(input as never)?.source]).toEqual([name, source]);
    }
  });

  test("archives are recognised by their entry names", () => {
    const chatgpt = write("export.zip", folderZip(at("chatgpt-export")));
    expect(detectSource({ path: chatgpt, kind: "zip" })).toMatchObject({ source: "chatgpt", confidence: "sure" });
    const claude = write("claude.zip", folderZip(at("claude-export")));
    expect(detectSource({ path: claude, kind: "zip" })).toMatchObject({ source: "claude" });
    const bank = write("bank.zip", hindsightArchive(fixture("hindsight-bank.json")));
    expect(detectSource({ path: bank, kind: "zip" })).toMatchObject({ source: "hindsight", what: "Hindsight bank archive" });
  });

  test("a large file is recognised from its first 256 KiB", () => {
    const rows = Array.from({ length: 4000 }, (_, index) => ({ id: `m${String(index)}`, memory: `Memory number ${String(index)} with some padding text`, user_id: "nora" }));
    const path = write("big.json", JSON.stringify(rows));
    expect(statSync(path).size).toBeGreaterThan(256 * 1024);
    expect(detectSource({ path, kind: "file" })).toMatchObject({ source: "mem0" });
  });

  test("Supermemory markers win over MemOS metadata, so an outdated row is still left out", () => {
    const row = { id: "s1", memory: "Tea", isStatic: true, metadata: { user_id: "u" } };
    expect(detectSource({ path: write("static.json", JSON.stringify([row])), kind: "file" })).toMatchObject({ source: "supermemory" });

    const versions = [
      { id: "s2", memory: "Lives in Oslo", isLatest: false, metadata: { user_id: "u" } },
      { id: "s3", memory: "Lives in Bergen", isLatest: true, metadata: { user_id: "u" } },
    ];
    const [input] = expandInputs([write("versions.json", JSON.stringify(versions))]);
    const found = detectSource(input as never);
    expect(found).toMatchObject({ source: "supermemory" });
    const plan = planInputs((found as Detection).source, [input as never], { now });
    expect(plan.items.map((item) => item.sourceId)).toEqual(["s3"]);
    expect(reconciled(plan)).toBe(true);
  });

  test("a flat MemOS row is recognised by metadata.user_id alone", () => {
    const path = write("flat.json", JSON.stringify([{ id: "f1", memory: "Tea", metadata: { user_id: "deniz" } }]));
    expect(detectSource({ path, kind: "file" })).toMatchObject({ source: "memos", confidence: "sure" });
  });

  test("a large MemOS preference dump is recognised from its text, also when its rows have user_id", () => {
    const rows = Array.from({ length: 2000 }, (_, index) => ({
      id: `p${String(index)}`,
      vector: [0.1, 0.2],
      payload: { memory: `Preference number ${String(index)} with some padding text`, user_id: "deniz", metadata: { user_id: "deniz" } },
    }));
    const path = write("big-preferences.json", JSON.stringify({ explicit_preference: rows }));
    expect(statSync(path).size).toBeGreaterThan(256 * 1024);
    expect(detectSource({ path, kind: "file" })).toMatchObject({ source: "memos" });
  });

  test("Mem0 rows that resemble MemOS rows stay Mem0", () => {
    for (const extra of [{ category: "memory" }, { memory: "long-term" }]) {
      const rows = Array.from({ length: 3000 }, (_, index) => ({
        id: `m${String(index)}`,
        vector: [0.1, 0.2],
        payload: { data: `Memory number ${String(index)} with some padding text`, user_id: "nora", hash: "h", ...extra },
      }));
      const big = write("big-points.json", JSON.stringify({ points: rows }));
      expect(statSync(big).size).toBeGreaterThan(256 * 1024);
      expect(detectSource({ path: big, kind: "file" })).toMatchObject({ source: "mem0" });
    }

    const own = write("own-status.json", JSON.stringify([{ id: "1", memory: "Tea", metadata: { status: "archived" } }]));
    expect(detectSource({ path: own, kind: "file" })).toMatchObject({ source: "mem0" });
    for (const owner of [{ run_id: "r" }, { app_id: "a" }]) {
      const scoped = write("scoped.json", JSON.stringify([{ id: "1", memory: "Tea", ...owner, metadata: { user_id: "u" } }]));
      expect(detectSource({ path: scoped, kind: "file" })).toMatchObject({ source: "mem0" });
    }
  });

  test("a flat MemOS row is recognised by an activated status alone", () => {
    const path = write("status.json", JSON.stringify([{ id: "f1", memory: "Tea", metadata: { status: "activated" } }]));
    expect(detectSource({ path, kind: "file" })).toMatchObject({ source: "memos", confidence: "sure" });
  });

  test("something unknown is not guessed", () => {
    expect(detectSource({ path: write("x.json", '{"hello":"world"}'), kind: "file" })).toBeUndefined();
  });
});

describe("large files", () => {
  test("the array splitter keeps brackets and escapes inside strings", () => {
    const value = [{ a: "]", b: "[{\"x\":1}]" }, "a \\\"quoted\\\" ] string", [1, [2, [3]]], { nested: { list: ["}", "{"] } }, null, 4.5];
    expect([...splitTopLevelArray(Buffer.from(JSON.stringify(value)))]).toEqual(value);
    expect([...splitTopLevelArray(Buffer.from(`  \n${JSON.stringify(value, null, 2)}\n`))]).toEqual(value);
    expect([...splitTopLevelArray(Buffer.from('{"not":"an array"}'))]).toEqual([{ not: "an array" }]);
    expect([...splitTopLevelArray(Buffer.from("[]"))]).toEqual([]);
  });

  test("a 70 MiB export is read row by row", () => {
    const row = JSON.stringify({ id: "x", memory: "y".repeat(1000), user_id: "nora" });
    const count = Math.ceil((70 * 1024 * 1024) / (row.length + 1));
    const path = join(dir, "huge.json");
    writeFileSync(path, `[${Array.from({ length: count }, () => row).join(",")}]`);
    expect(statSync(path).size).toBeGreaterThan(64 * 1024 * 1024);
    const rows = readExport(path) as unknown[];
    expect(rows).toHaveLength(count);
    expect(rows[count - 1]).toEqual(JSON.parse(row));
  });

  test("JSON Lines with a byte order mark and blank lines", () => {
    expect(readExport(write("rows.jsonl", '﻿{"a":1}\n\n{"a":2}\r\n'))).toEqual([{ a: 1 }, { a: 2 }]);
  });
});

describe("inputs", () => {
  test("an unexpanded glob is matched against its folder; a miss is named", () => {
    write("a-1.json", "[]");
    write("a-2.json", "[]");
    write("b.json", "[]");
    expect(expandInputs([join(dir, "a-*.json")]).map((input) => input.path)).toEqual([join(dir, "a-1.json"), join(dir, "a-2.json")]);
    expect(() => expandInputs([join(dir, "z-*.json")])).toThrow(/no file matches/u);
    expect(() => expandInputs([join(dir, "nope.json")])).toThrow(/nope.json: no such file./u);
  });

  test("folders and archives are told apart from files", () => {
    const zip = write("x.zip", folderZip(at("letta-memfs")));
    expect(expandInputs([dir, zip, at("mem0-array.json")]).map((input) => input.kind)).toEqual(["dir", "zip", "file"]);
  });
});

describe("Mem0, fixed", () => {
  test("the export job's file is read, with a note that the list can be incomplete", () => {
    const plan = load("mem0", ["mem0-export-job.json"]);
    expect(plan.items.map((item) => (item.type === "memory" ? item.text : ""))).toEqual(["Prefers aisle seats", "Allergic to penicillin", "Runs a bakery in Ghent"]);
    expect(plan.items[0]).toMatchObject({ memoryKind: "preference", meta: { source_categories: ["travel"] } });
    expect(plan.notes.join(" ")).toContain("`mirabase-migrate pull mem0` reads the full list");
  });

  test("vector store dumps: Qdrant scroll and pgvector rows", () => {
    const qdrant = load("mem0", ["mem0-qdrant-scroll.json"]);
    expect(qdrant.items.map((item) => [item.owner, item.sourceId, item.type === "memory" ? item.text : ""])).toEqual([
      ["sofia", "6f0c3b9e-1111-4c1e-9d10-000000000001", "Likes jazz on Sunday mornings"],
      ["sofia", "6f0c3b9e-1111-4c1e-9d10-000000000002", "Commutes by bike"],
      ["run:onboarding-7", "6f0c3b9e-1111-4c1e-9d10-000000000003", "Works night shifts at the hospital"],
    ]);
    expect(qdrant.items[0]).toMatchObject({ occurredAt: "2026-04-01T17:00:00.000Z", meta: { mem0_category: "music" } });
    expect(qdrant.items[1]?.meta).toMatchObject({ source_agent: "travel-agent" });
    expect(JSON.stringify(qdrant.items)).not.toContain("lemmatized");
    const pg = load("mem0", ["mem0-pgvector.jsonl"]);
    expect(pg.items.map((item) => [item.owner, item.meta])).toEqual([
      ["tariq", expect.objectContaining({ source_role: "user" })],
      ["tariq", expect.objectContaining({ source_actor: "tariq" })],
    ]);
  });

  test("a page that is not the last says how many memories are missing; flat metadata and synthesized rows are carried", () => {
    const plan = load("mem0", ["mem0-v3-page.json"]);
    expect(plan.notes).toContain("2 of 3 memories are in these files: export the other pages too.");
    expect(plan.items[0]).toMatchObject({ memoryKind: "preference", meta: { mem0_source: "chat", mem0_confidence: "high", source_updated_at: "2026-05-02T00:00:00.000Z" } });
    expect(plan.items[1]).toMatchObject({ memoryKind: "progress", meta: { source_kind: "synthesized" } });
  });

  test("exactly 100 rows without paging are flagged as possibly cut off", () => {
    const rows = Array.from({ length: 100 }, (_, index) => ({ id: `r${String(index)}`, memory: `Fact ${String(index)}`, user_id: "nora" }));
    expect(load("mem0", [write("rows.json", JSON.stringify(rows))]).notes.join(" ")).toContain("Exactly 100 rows");
  });
});

describe("Zep and Graphiti, fixed", () => {
  test("a list that mixes facts, messages and nodes: chat rows become a conversation, never memories", () => {
    const plan = load("zep", ["zep-mixed-list.json"]);
    expect(plan.items.map((item) => item.type)).toEqual(["memory", "conversation"]);
    expect(plan.items[1]).toMatchObject({ sessionId: "zep-run-log", messages: [{ role: "user", content: "I ran 20 km today." }, { role: "assistant" }] });
    expect(skippedOf(plan)).toEqual({ zep_derived_summary: 1 });
    expect(reconciled(plan)).toBe(true);
  });

  test("v4 pages: users, threads and graphs name the owner of rows that carry only a uuid", () => {
    // Shapes of Zep's v4 schemas: a thread names its user by user_uuid, a message its thread by thread_uuid, an edge
    // of a standalone graph its graph by graph_uuid.
    const plan = load("zep", ["zep-v4-pages.json"]);
    expect(plan.items.map((item) => [item.type, item.owner])).toEqual([
      ["conversation", "ravi"],
      ["memory", "ravi"],
      ["memory", "graph:team-handbook"],
      ["conversation", "ravi"],
    ]);
    // reference_time wins over created_at; the display name in `name` is kept as a speaker.
    expect(plan.items[0]).toMatchObject({ sessionId: "zep-coach", messages: [{ timestamp: "2026-07-09T08:00:00.000Z" }, { role: "assistant" }], meta: { source_speakers: ["Ravi", "Coach"] } });
    expect(plan.items[1]?.meta).toMatchObject({ source_kind: "TRAINS_FOR", source_episodes: ["ep-1"], source_attr_distance_km: "42" });
    // A message episode of a thread repeats it; one added to the graph directly is kept.
    expect(plan.items[3]).toMatchObject({ sessionId: "zep-graph-ravi", messages: [{ role: "Ravi", content: "I switched to the night shift." }] });
    expect(skippedOf(plan)).toEqual({ zep_user_record: 1, zep_thread_record: 1, zep_graph_record: 1, zep_derived_summary: 1, episode_of_a_thread_message: 1 });
    expect(plan.notes.join(" ")).not.toContain("no user");
  });

  test("Zep v3 recipe files: edges with their episodes, owners from the file names, pages of one thread put together", () => {
    const edge = { uuid: "e1", name: "LIVES_IN", fact: "Nora lives in Ghent", episodes: ["ep1"], attributes: { since: "2025" }, created_at: "2026-02-01T00:00:01Z" };
    const page = (uuid: string, content: string, at: string) => ({ messages: [{ uuid, role: "user", name: "Nora", content, created_at: at }], row_count: 1, total_count: 2, user_id: "nora" });
    const plan = load("zep", [
      write("edges-nora-0.json", JSON.stringify([edge])),
      write("thread-t-b-1.json", JSON.stringify(page("m2", "I bought a bike.", "2026-02-02T00:00:00Z"))),
      write("thread-t-b-0.json", JSON.stringify(page("m1", "I moved to Ghent.", "2026-02-01T00:00:00Z"))),
    ]);
    expect(plan.items).toMatchObject([
      { type: "memory", owner: "nora", text: "Nora lives in Ghent", meta: { source_attr_since: "2025" } },
      { type: "conversation", owner: "nora", sessionId: "zep-t-b", messages: [{ content: "I moved to Ghent." }, { content: "I bought a bike." }] },
    ]);
    expect(plan.notes.join(" ")).not.toContain("of 2 messages");
    // A wrapped page names its thread itself.
    const wrapped = load("zep", [write("p.json", JSON.stringify({ thread_id: "t-c", ...page("m3", "Hi", "2026-02-03T00:00:00Z") }))]);
    expect(wrapped.items).toMatchObject([{ sessionId: "zep-t-c" }]);
  });

  test("a flat list of messages from two threads gives two conversations", () => {
    const rows = [
      { uuid: "a1", thread_id: "t-alice", role: "user", content: "Alice here", created_at: "2026-01-01T00:00:00Z" },
      { uuid: "b1", thread_id: "t-bob", role: "user", content: "Bob here", created_at: "2026-01-02T00:00:00Z" },
    ];
    const plan = load("zep", [write("rows.json", JSON.stringify(rows))]);
    expect(plan.items).toMatchObject([
      { sessionId: "zep-t-alice", messages: [{ content: "Alice here" }] },
      { sessionId: "zep-t-bob", messages: [{ content: "Bob here" }] },
    ]);
  });

  test("a thread page with fewer messages than its total says so", () => {
    expect(load("zep", ["zep-incomplete-thread.json"]).notes).toContain("2 of 5 messages of thread long-chat are in these files: export the other pages too.");
  });

  test("an unknown role is kept as written", () => {
    const plan = load("zep", [write("t.json", JSON.stringify({ thread_id: "t", messages: [{ role: "Coach", content: "Run easy." }] }))]);
    expect(plan.items[0]).toMatchObject({ messages: [{ role: "Coach", content: "Run easy." }] });
  });

  test("Graphiti: chat episodes become one conversation per group, current facts memories, ended facts dated texts with --include-history", () => {
    const plan = load("graphiti", ["graphiti-dump.jsonl"]);
    expect(plan.source).toBe("graphiti");
    expect(plan.items.map((item) => [item.type, item.owner])).toEqual([
      ["memory", "household"],
      ["memory", "studio"],
      ["text", "household"],
      ["conversation", "household"],
    ]);
    expect(plan.items[3]).toMatchObject({ sessionId: "graphiti-household", messages: [{ role: "Lena", content: "We need a new kettle." }, { role: "assistant", content: "The blue one is on sale." }] });
    expect(skippedOf(plan)).toEqual({ fact_no_longer_valid: 1 });
    expect(provenance(plan.items[0] as never, "graphiti")).toMatchObject({ imported_from: "graphiti", source_kind: "NEEDS" });
    const history = load("graphiti", ["graphiti-dump.jsonl"], { includeHistory: true });
    expect(history.items.find((item) => item.type === "text" && item.title.startsWith("Earlier fact"))).toMatchObject({
      title: "Earlier fact (ended 2026-05-03)",
      text: "The household owns a red kettle",
      sourceId: "edge-2",
    });
  });

  test("Graphiti REST responses: facts take their owner from the file name, message episodes become a conversation", () => {
    // POST /search or /get-memory saved as <group_id>.json; GET /episodes/{group_id} as a list. The facts name no
    // group, so the file name does; the episodes name theirs.
    const plan = load("graphiti", ["graphiti-rest/household.json", "graphiti-rest/household-episodes.json"]);
    expect(plan.source).toBe("graphiti");
    expect(plan.items.map((item) => [item.type, item.owner])).toEqual([
      ["memory", "household"],
      ["text", "household"],
      ["text", "household"],
      ["conversation", "household"],
    ]);
    expect(plan.items[0]).toMatchObject({
      text: "The household needs a new kettle",
      sourceId: "fact-1",
      occurredAt: "2026-05-01T09:00:00.000Z",
      meta: { source_kind: "NEEDS", source_episodes: ["ep-1"] },
    });
    // Text and JSON episodes are dated by valid_at, not created_at.
    expect(plan.items[1]).toMatchObject({ title: "Graphiti episode: warranty note", occurredAt: "2026-05-02T00:00:00.000Z", meta: { source_kind: "text" } });
    expect(plan.items[2]).toMatchObject({ title: "Graphiti episode: order record", text: '{"item": "kettle", "colour": "blue"}', meta: { source_kind: "json" } });
    expect(plan.items[3]).toMatchObject({
      sessionId: "graphiti-household",
      messages: [
        { role: "Lena", content: "We need a new kettle.", timestamp: "2026-05-01T09:00:00.000Z" },
        { role: "assistant", content: "The blue one is on sale.", timestamp: "2026-05-01T09:00:10.000Z" },
        // POST /messages writes speakers as `name(role)` or `(role)`: the name, or the role alone, is kept.
        { role: "Lena", content: "The kettle is leaking.", timestamp: "2026-05-05T09:00:00.000Z" },
        { role: "assistant", content: "I will order a replacement.", timestamp: "2026-05-05T09:00:10.000Z" },
      ],
    });
    // The invalidated fact is left out, and kept as a dated text with --include-history, under the same owner.
    expect(skippedOf(plan)).toEqual({ fact_no_longer_valid: 1 });
    expect(reconciled(plan)).toBe(true);
    const history = load("graphiti", ["graphiti-rest/household.json"], { includeHistory: true });
    expect(history.items.find((item) => item.type === "text")).toMatchObject({
      title: "Earlier fact (ended 2026-05-03)",
      text: "The household owns a red kettle",
      owner: "household",
      sourceId: "fact-2",
    });
  });

  test("Graphiti REST facts without a group need --owner, and are refused without it", () => {
    const facts = JSON.stringify({ facts: [{ uuid: "f1", name: "NEEDS", fact: "The household needs a new kettle", valid_at: "2026-05-01T09:00:00Z", invalid_at: null, episodes: [] }] });
    // Neither the rows nor the generic file name give a group: a clear error naming both ways to give one.
    expect(() => load("graphiti", [write("facts.json", facts)])).toThrow(/save the response as `<group_id>\.json`, or pass `--owner <group_id>`/u);
    // --owner files them, and a -facts ending in the file name does too.
    expect(load("graphiti", [write("facts.json", facts)], { owner: "household" }).items.map((item) => item.owner)).toEqual(["household"]);
    expect(load("graphiti", [write("household-facts.json", facts)]).items.map((item) => item.owner)).toEqual(["household"]);
    // A row's own group_id wins, an empty response is an empty plan, and a fact left out as no longer
    // valid needs no owner unless it is kept with --include-history.
    const grouped = JSON.stringify({ facts: [{ uuid: "f1", group_id: "studio", name: "NEEDS", fact: "The studio needs a lamp", episodes: [] }] });
    expect(load("graphiti", [write("facts.json", grouped)]).items.map((item) => item.owner)).toEqual(["studio"]);
    expect(load("graphiti", [write("facts.json", '{"facts": []}')]).items).toEqual([]);
    const ended = JSON.stringify({ facts: [{ uuid: "f2", name: "OWNS", fact: "The household owns a red kettle", invalid_at: "2026-05-03T00:00:00Z", episodes: [] }] });
    expect(load("graphiti", [write("facts.json", ended)]).items).toEqual([]);
    expect(() => load("graphiti", [write("facts.json", ended)], { includeHistory: true })).toThrow(/--owner <group_id>/u);
    // Zep facts without a user are unchanged: ownerless, for --owner to file.
    const zep = load("zep", [write("facts.json", facts)]);
    expect(zep.items.map((item) => item.owner)).toEqual([undefined]);
    expect(withOwner(zep, "household").items.map((item) => item.owner)).toEqual(["household"]);
    // The file name files only REST facts with no `group_id` key. An empty `group_id` is Graphiti's default
    // group: ownerless (the default Space), in a dump row and in a REST response alike, whatever the file is
    // called; an episode with no `group_id` is ownerless too, not filed under the file name.
    const defaultFact = JSON.stringify({ uuid: "f3", group_id: "", name: "NEEDS", fact: "The household needs a new kettle", episodes: [] });
    expect(load("graphiti", [write("facts.jsonl", defaultFact)]).items.map((item) => item.owner)).toEqual([undefined]);
    expect(load("graphiti", [write("household.json", JSON.stringify({ facts: [JSON.parse(defaultFact)] }))]).items.map((item) => item.owner)).toEqual([undefined]);
    const defaultChat = JSON.stringify({ uuid: "ep-2", group_id: "", source: "message", content: "Lena: We need a new kettle.", valid_at: "2026-05-01T09:00:00Z" });
    const kitchen = load("graphiti", [write("kitchen.jsonl", defaultChat)]).items[0];
    expect(kitchen).toMatchObject({ type: "conversation", sessionId: "graphiti-default" });
    expect(kitchen?.owner).toBeUndefined();
    const episodes = JSON.stringify([{ uuid: "ep-1", source: "text", content: "Kettle warranty runs until 2028.", valid_at: "2026-05-02T00:00:00Z" }]);
    expect(load("graphiti", [write("studio-episodes.json", episodes)]).items.map((item) => item.owner)).toEqual([undefined]);
  });

  test("Graphiti REST rows that cannot be read are counted, never guessed", () => {
    const plan = load("graphiti", [
      write(
        "household.json",
        JSON.stringify({
          facts: [
            { uuid: "f1", name: "NEEDS" },
            { uuid: "f2", name: "OWNS", fact: "The household owns a red kettle", invalid_at: "not-a-date", episodes: ["ep-1"] },
            null,
          ],
        }),
      ),
      write("household-episodes.json", JSON.stringify([{ uuid: "ep-1", group_id: "household", source: "text", valid_at: "2026-05-02T00:00:00Z" }])),
    ]);
    expect(plan.items).toEqual([]);
    expect(skippedOf(plan)).toEqual({ unknown_row: 2, fact_no_longer_valid: 1, empty: 1 });
    expect(reconciled(plan)).toBe(true);
    expect(() => load("graphiti", [write("household.json", '{"hello": "world"}')])).toThrow(/Not a Graphiti response/u);
    // A `(system)` message is an instruction to a model, not something a person or agent said: left out, and counted.
    const chat = (uuid: string, content: string) => ({ uuid, group_id: "household", source: "message", content, valid_at: "2026-05-01T09:00:00Z" });
    const spoken = load("graphiti", [write("chat-episodes.json", JSON.stringify([chat("ep-2", "(system): Be brief."), chat("ep-3", "Lena(user): We need a new kettle.")]))]);
    expect(spoken.items).toMatchObject([{ messages: [{ role: "Lena", content: "We need a new kettle." }] }]);
    expect(skippedOf(spoken)).toEqual({ message_role_system: 1 });
  });
});

describe("Letta, fixed", () => {
  test("renumbered agent files are named after their agent and keep their 0.11.7 keys", () => {
    const plan = load("letta", ["letta-two-agents-a.json", "letta-two-agents-b.json"]);
    expect(plan.items.map((item) => [item.type, item.owner, item.type === "conversation" ? item.sessionId : item.type === "file" ? item.path : ""])).toEqual([
      ["file", "agent:garden-planner", "/imports/letta/Garden-Planner/human.md"],
      ["conversation", "agent:garden-planner", "letta-garden-planner"],
      ["file", "agent:recipe-coach", "/imports/letta/Recipe-Coach/human.md"],
      ["conversation", "agent:recipe-coach", "letta-recipe-coach"],
    ]);
    const conversation = plan.items[1];
    expect(conversation?.aliases).toContain(
      keyOf("letta", "conversation", "letta-agent-0#0", JSON.stringify([{ role: "user", content: "Remind me to water on Fridays.", timestamp: "2026-09-01T09:00:00.000Z" }, { role: "assistant", content: "Noted.", timestamp: "2026-09-01T09:00:03.000Z" }])),
    );
    expect(plan.items[0]).toMatchObject({ text: '---\ndescription: "What the agent knows about the user"\n---\n\nGardener: Ines. Grows tomatoes on a balcony.\n' });
  });

  test("--name overrides the agent id", () => {
    const plan = load("letta", ["letta-two-agents-a.json"], { agentName: "balcony" });
    expect(plan.items.map((item) => item.owner)).toEqual(["agent:balcony", "agent:balcony"]);
  });

  test("a user message whose body is JSON is kept unless it is a runtime event", () => {
    const plan = load("letta", ["letta-json-user-message.json"]);
    expect(plan.items[0]).toMatchObject({
      messages: [
        { role: "user", content: "Book the dentist for Tuesday." },
        { role: "user", content: '{"order": 1042, "status": "late"}' },
        { role: "assistant", content: "Booked for Tuesday at 10." },
      ],
    });
    expect(skippedOf(plan)).toEqual({ event_heartbeat: 1, event_login: 1 });
  });

  test("a memory folder: every Markdown file as it is, frontmatter included", () => {
    const plan = load("letta", ["letta-memfs"]);
    expect(plan.items.map((item) => (item.type === "file" ? item.path : ""))).toEqual(["/imports/letta/letta-memfs/MEMORY.md", "/imports/letta/letta-memfs/human.md", "/imports/letta/letta-memfs/projects/garden.md"]);
    expect(plan.items[1]).toMatchObject({ owner: "agent:letta-memfs", text: readFileSync(at("letta-memfs/human.md"), "utf8") });
    const zipped = planInputs("letta", expandInputs([write("memfs.zip", folderZip(at("letta-memfs")))]), { agentName: "beekeeper" });
    expect(zipped.items.map((item) => item.owner)).toEqual(["agent:beekeeper", "agent:beekeeper", "agent:beekeeper"]);
  });

  test("a Cloud backup folder: memory files and the runs' messages in order", () => {
    const plan = load("letta", ["letta-backup"]);
    expect(plan.items.map((item) => (item.type === "file" ? item.path : item.type))).toEqual(["/imports/letta/letta-backup/human.md", "/imports/letta/letta-backup/persona.md", "conversation"]);
    expect(plan.items[2]).toMatchObject({
      messages: [{ content: "How many jars for Saturday?" }, { content: "Bring forty jars, as last week." }, { content: "Candles sold out." }, { content: "Noted: make more candles." }],
    });
    expect(skippedOf(plan)).toMatchObject({ message_reasoning_message: 1, settings_file: 2 });
  });
});

describe("Hindsight, fixed", () => {
  const sessions = [
    { name: "data\\sessions.json", data: JSON.stringify([{ session_id: "s-1", title: "Refund call", document_id: "ticket-4812" }]) },
    {
      name: "data\\session_turns.json",
      data: JSON.stringify([
        { session_id: "s-1", seq: 2, role: "assistant", text: "Refund issued.", message_id: "t-2", created_at: "2026-10-04T14:31:00Z" },
        { session_id: "s-1", seq: 1, role: "user", text: "Where is my refund?", message_id: "t-1", created_at: "2026-10-04T14:30:00Z" },
      ]),
    },
  ];

  test("sessions become conversations in order, and the document they saved into is imported once", () => {
    const plan = planInputs("hindsight", expandInputs([write("bank.zip", hindsightArchive(fixture("hindsight-bank.json"), sessions))]));
    const chat = plan.items.find((item) => item.type === "conversation");
    expect(chat).toMatchObject({ sessionId: "hindsight-support-team-s-1", title: "Refund call", messages: [{ role: "user", id: "t-1" }, { role: "assistant", content: "Refund issued." }] });
    expect(plan.items.filter((item) => item.type === "text").map((item) => item.sourceId)).toEqual(["notes/2026-10 retro"]);
    expect(skippedOf(plan)).toMatchObject({ session_document: 1 });
  });

  test("--bank with an archive is refused; a manifest without a document count is not checked", () => {
    const bank = write("bank.zip", hindsightArchive(fixture("hindsight-bank.json")));
    expect(() => planInputs("hindsight", expandInputs([bank]), { bank: "other" })).toThrow("--bank applies to memory list pages and pages bundles; an archive names its own bank.");
    const loose = fixture("hindsight-bank.json");
    delete loose.manifest.document_count;
    const plan = planInputs("hindsight", expandInputs([write("loose.zip", hindsightArchive(loose))]));
    expect(plan.notes.join(" ")).not.toContain("0 documents");
  });

  test("pages become files under the bank", () => {
    const plan = load("hindsight", ["hindsight-pages-bundle.json"]);
    expect(plan.items.map((item) => (item.type === "file" ? [item.path, item.owner] : []))).toEqual([
      ["/imports/hindsight/support-team/pages/index.md", "support-team"],
      ["/imports/hindsight/support-team/pages/policies/refunds.md", "support-team"],
    ]);
  });

  test("--owner-from-tag files facts under the user their tag names", () => {
    const plan = load("hindsight", ["hindsight-memories-page-1.json", "hindsight-memories-page-2.json"], { bank: "support-team", ownerFromTag: "user:" });
    expect(new Set(plan.items.map((item) => item.owner)).size).toBeGreaterThan(0);
    for (const item of plan.items) expect(item.meta).toHaveProperty("source_bank", "support-team");
  });
});

describe("generic", () => {
  test("messages, memories and documents from JSON Lines", () => {
    const plan = load("generic", ["generic.jsonl"]);
    expect(plan.items.map((item) => [item.type, item.owner])).toEqual([
      ["memory", "amara"],
      ["memory", "amara"],
      ["text", "amara"],
      ["conversation", "amara"],
    ]);
    expect(plan.items[0]).toMatchObject({ memoryKind: "preference", meta: { source_categories: ["music"] }, occurredAt: "2026-07-01T00:00:00.000Z" });
    expect(plan.items[1]).toMatchObject({ memoryKind: "progress" });
    expect(plan.items[3]).toMatchObject({ sessionId: "generic-lessons", messages: [{ id: "g-1" }, { id: "g-2", timestamp: "2026-08-01T09:00:04.000Z" }] });
  });

  test("a folder of Markdown and text files", () => {
    const plan = load("generic", ["letta-memfs"]);
    expect(plan.items.map((item) => (item.type === "file" ? item.path : ""))).toEqual(["/imports/letta-memfs/MEMORY.md", "/imports/letta-memfs/human.md", "/imports/letta-memfs/projects/garden.md"]);
  });
});

describe("Markdown and Obsidian vaults", () => {
  test("markdown-vault fixture: nested notes with front matter are imported, hidden folders skipped and counted, and images counted as left out", () => {
    const vaultPath = at("markdown-vault");
    expect(detectSource({ path: vaultPath, kind: "dir" })).toEqual({ source: "markdown", confidence: "sure", what: "Obsidian vault" });
    const inspected = spy(openFolder(vaultPath));
    const plan = planInputs("markdown", expandInputs([vaultPath]));
    expect(plan.source).toBe("markdown");
    expect(plan.items.map((item) => (item.type === "file" ? item.path : ""))).toEqual([
      "/imports/markdown-vault/index.md",
      "/imports/markdown-vault/projects/garden.md",
    ]);
    const home = plan.items[0];
    expect(home?.type === "file" && home.text.startsWith("---\ntags:\n  - overview")).toBe(true);
    expect(skippedOf(plan)).toEqual({ hidden_folder: 2, not_text: 1 });
    expect(reconciled(plan)).toBe(true);
    expect(provenance(plan.items[0] as never, "markdown")).toMatchObject({ imported_from: "markdown", source_id: "index.md" });
    // Hidden folders are never opened by the reader.
    const fromSpy = planMarkdownFolder(inspected.bundle);
    expect(fromSpy.items).toHaveLength(2);
    expect(inspected.read).toEqual(["index.md", "projects/garden.md"]);
    expect(inspected.bundle.names()).toContain(".obsidian/app.json");
    expect(inspected.bundle.names()).toContain(".trash/deleted.md");
  });

  test("folder reader skips and counts hidden dot-folders (.obsidian, .trash, nested .hidden) for both markdown and generic", () => {
    const folder = join(dir, "my-vault");
    mkdirSync(join(folder, ".obsidian"), { recursive: true });
    mkdirSync(join(folder, ".trash"), { recursive: true });
    mkdirSync(join(folder, "notes", ".hidden"), { recursive: true });
    writeFileSync(join(folder, ".obsidian", "workspace.json"), '{"main":{}}');
    writeFileSync(join(folder, ".trash", "trashed.md"), "# Trashed note\n");
    writeFileSync(join(folder, "notes", ".hidden", "secret.md"), "# Hidden draft\n");
    writeFileSync(join(folder, "notes", "kept.md"), "# Kept note\n");
    for (const source of ["markdown", "generic"] as const) {
      const plan = planInputs(source, expandInputs([folder]));
      expect(plan.items.map((item) => (item.type === "file" ? item.path : ""))).toEqual([`/imports/my-vault/notes/kept.md`]);
      expect(skippedOf(plan)).toEqual({ hidden_folder: 3 });
      expect(reconciled(plan)).toBe(true);
    }
  });

  test("the Markdown and text folder reader and detection never open dot-folders, and other readers still list them", () => {
    const folder = join(dir, "locked-vault");
    mkdirSync(join(folder, ".obsidian"), { recursive: true });
    mkdirSync(join(folder, "notes", ".drafts"), { recursive: true });
    mkdirSync(join(folder, ".private"));
    writeFileSync(join(folder, ".obsidian", "app.json"), "{}");
    writeFileSync(join(folder, "notes", ".drafts", "draft.md"), "# Draft\n");
    writeFileSync(join(folder, "notes", "kept.md"), "# Kept\n");
    const listed = openFolder(folder);
    expect(listed.names()).toEqual([".obsidian/app.json", "notes/.drafts/draft.md", "notes/kept.md"]);
    const skipping = openFolderSkippingHidden(folder);
    expect(skipping.names()).toEqual(["notes/kept.md"]);
    expect(skipping.hiddenFolders?.()).toEqual([".obsidian", ".private", "notes/.drafts"]);
    // A dot-folder that cannot be read stops neither detection nor the import.
    chmodSync(join(folder, ".private"), 0o000);
    try {
      // Windows has no such permission, and root reads it anyway.
      if (process.platform !== "win32" && process.getuid?.() !== 0) expect(() => openFolder(folder)).toThrow(/EACCES/u);
      expect(detectSource({ path: folder, kind: "dir" })).toEqual({ source: "markdown", confidence: "sure", what: "Obsidian vault" });
      for (const source of ["markdown", "generic"] as const) {
        const plan = planInputs(source, expandInputs([folder]));
        expect(plan.items.map((item) => (item.type === "file" ? item.path : ""))).toEqual(["/imports/locked-vault/notes/kept.md"]);
        expect(skippedOf(plan)).toEqual({ hidden_folder: 3 });
        expect(reconciled(plan)).toBe(true);
      }
    } finally {
      chmodSync(join(folder, ".private"), 0o755);
    }
  });

  test(".obsidian/ marks a vault only when no folder above it is hidden", () => {
    const chatgpt = join(dir, "chatgpt-export");
    mkdirSync(join(chatgpt, ".trash", "Old", ".obsidian"), { recursive: true });
    writeFileSync(join(chatgpt, "conversations.json"), '[{"mapping":{}}]');
    writeFileSync(join(chatgpt, ".trash", "Old", ".obsidian", "app.json"), "{}");
    expect(detectSource({ path: chatgpt, kind: "dir" })).toEqual({ source: "chatgpt", confidence: "sure", what: "ChatGPT data export" });
    const chatgptZip = write(
      "chatgpt-trash.zip",
      zip([
        { name: "conversations.json", data: '[{"mapping":{}}]' },
        { name: ".trash/Old/.obsidian/app.json", data: "{}" },
      ]),
    );
    expect(detectSource({ path: chatgptZip, kind: "zip" })).toEqual({ source: "chatgpt", confidence: "sure", what: "ChatGPT data export" });
    // A vault zipped with its folder: `.obsidian/` sits under a visible folder.
    const vaultZip = write(
      "vault-in-folder.zip",
      zip([
        { name: "Vault/.obsidian/app.json", data: "{}" },
        { name: "Vault/note.md", data: "# Note\n" },
        { name: "Vault/agents/memory.md", data: "# Agent memory\n" },
      ]),
    );
    expect(detectSource({ path: vaultZip, kind: "zip" })).toEqual({ source: "markdown", confidence: "sure", what: "Obsidian vault" });
    // On disk a dot-folder is not opened, so an empty `.obsidian/` marks a vault and counts as one hidden folder. A zip
    // keeps no empty folders, so there an empty `.obsidian/` does neither.
    const bare = join(dir, "bare-vault");
    mkdirSync(join(bare, ".obsidian"), { recursive: true });
    mkdirSync(join(bare, "notes"));
    writeFileSync(join(bare, "notes", "n.md"), "# N\n");
    expect(detectSource({ path: bare, kind: "dir" })).toEqual({ source: "markdown", confidence: "sure", what: "Obsidian vault" });
    expect(skippedOf(planInputs("markdown", expandInputs([bare])))).toEqual({ hidden_folder: 1 });
    // One hidden folder however its entries are spelled.
    const spelled = write(
      "trash-spellings.zip",
      zip([
        { name: "notes/.trash/a.md", data: "# A\n" },
        { name: "notes/./.trash/b.md", data: "# B\n" },
        { name: "notes/kept.md", data: "# Kept\n" },
      ]),
    );
    expect(skippedOf(planInputs("markdown", expandInputs([spelled])))).toEqual({ hidden_folder: 1 });
  });

  test("a Markdown folder goes with a folder of text files, or with rows files, in either order", () => {
    const notes = join(dir, "Notes");
    const transcripts = join(dir, "Transcripts");
    mkdirSync(notes);
    mkdirSync(transcripts);
    writeFileSync(join(notes, "a.md"), "# A\n");
    writeFileSync(join(transcripts, "t.txt"), "Transcript\n");
    const rows = write("rows.json", JSON.stringify([{ id: "r1", text: "Likes tea" }]));
    const note = write("note.md", "# Single note\n");
    expect(detectSource({ path: notes, kind: "dir" })?.source).toBe("markdown");
    expect(detectSource({ path: transcripts, kind: "dir" })?.source).toBe("generic");
    expect(detectSource({ path: rows, kind: "file" })?.source).toBe("generic");

    for (const paths of [
      [notes, transcripts],
      [transcripts, notes],
      [note, transcripts],
    ]) {
      const found = detectAll(expandInputs(paths));
      const whats = paths.map((path) => (path === note ? "Markdown file" : path === notes ? "Markdown folder" : "folder of text files"));
      expect(found).toEqual({ detection: { source: "markdown", confidence: "guess", what: `${whats.join(" and ")}, read as markdown` } });
    }
    // Three or more kinds are listed with commas and a final "and".
    const vault = join(dir, "Vault");
    mkdirSync(join(vault, ".obsidian"), { recursive: true });
    writeFileSync(join(vault, ".obsidian", "app.json"), "{}");
    writeFileSync(join(vault, "v.md"), "# V\n");
    expect(detectAll(expandInputs([vault, notes, transcripts]))).toEqual({
      detection: { source: "markdown", confidence: "sure", what: "Obsidian vault, Markdown folder and folder of text files, read as markdown" },
    });
    const together = planInputs("markdown", expandInputs([transcripts, notes]));
    expect(together.items.map((item) => (item.type === "file" ? item.path : ""))).toEqual(["/imports/Transcripts/t.txt", "/imports/Notes/a.md"]);

    // The generic reader reads rows files and folders alike, as before the markdown source.
    for (const paths of [
      [notes, rows],
      [rows, notes],
    ]) {
      const found = detectAll(expandInputs(paths));
      expect("detection" in found && found.detection).toMatchObject({ source: "generic", what: paths[0] === notes ? "Markdown folder and rows in the generic format, read as generic" : "rows in the generic format and Markdown folder, read as generic" });
      const plan = planInputs("generic", expandInputs(paths));
      expect(plan.items.map((item) => item.type).sort()).toEqual(["file", "memory"]);
    }

    // A single .md file is read by the markdown reader only, and a rows file by the generic reader only.
    expect(detectAll(expandInputs([note, rows]))).toEqual({ problem: expect.stringContaining("different products") });
  });

  test(".obsidian/ wins over filename rules, and filename rules ignore hidden dot-folders", () => {
    const withAgentMemory = join(dir, "vault-agents-memory");
    mkdirSync(join(withAgentMemory, ".obsidian"), { recursive: true });
    mkdirSync(join(withAgentMemory, "agents"), { recursive: true });
    writeFileSync(join(withAgentMemory, ".obsidian", "app.json"), "{}");
    writeFileSync(join(withAgentMemory, "n.md"), "# Note\n");
    writeFileSync(join(withAgentMemory, "agents", "memory.md"), "# Agent memory\n");
    expect(detectSource({ path: withAgentMemory, kind: "dir" })).toEqual({ source: "markdown", confidence: "sure", what: "Obsidian vault" });

    const withTrashMemory = join(dir, "vault-trash-memory");
    mkdirSync(join(withTrashMemory, ".obsidian"), { recursive: true });
    mkdirSync(join(withTrashMemory, ".trash"), { recursive: true });
    writeFileSync(join(withTrashMemory, ".obsidian", "app.json"), "{}");
    writeFileSync(join(withTrashMemory, "n.md"), "# Note\n");
    writeFileSync(join(withTrashMemory, ".trash", "memory.md"), "# Trashed memory\n");
    expect(detectSource({ path: withTrashMemory, kind: "dir" })).toEqual({ source: "markdown", confidence: "sure", what: "Obsidian vault" });

    const withProjectsJson = join(dir, "vault-projects-json");
    mkdirSync(join(withProjectsJson, ".obsidian"), { recursive: true });
    mkdirSync(join(withProjectsJson, "projects"), { recursive: true });
    writeFileSync(join(withProjectsJson, ".obsidian", "app.json"), "{}");
    writeFileSync(join(withProjectsJson, "n.md"), "# Note\n");
    writeFileSync(join(withProjectsJson, "projects", "settings.json"), '{"theme":"dark"}');
    expect(detectSource({ path: withProjectsJson, kind: "dir" })).toEqual({ source: "markdown", confidence: "sure", what: "Obsidian vault" });

    // Even without .obsidian/, a file inside .trash/ does not trigger Letta detection.
    const plainWithTrashMemory = join(dir, "plain-trash-memory");
    mkdirSync(join(plainWithTrashMemory, ".trash"), { recursive: true });
    writeFileSync(join(plainWithTrashMemory, "n.md"), "# Note\n");
    writeFileSync(join(plainWithTrashMemory, ".trash", "memory.md"), "# Trashed memory\n");
    expect(detectSource({ path: plainWithTrashMemory, kind: "dir" })).toEqual({ source: "markdown", confidence: "guess", what: "Markdown folder" });
  });

  test("auto-detection recognises Markdown folders with attachments or OS metadata files, skips code repos, and handles single .md files", () => {
    const mdWithAssets = join(dir, "docs-folder");
    mkdirSync(join(mdWithAssets, "assets"), { recursive: true });
    writeFileSync(join(mdWithAssets, "a.md"), "# A\n");
    writeFileSync(join(mdWithAssets, "b.md"), "# B\n");
    writeFileSync(join(mdWithAssets, "assets", "pic.png"), Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    expect(detectSource({ path: mdWithAssets, kind: "dir" })).toEqual({ source: "markdown", confidence: "guess", what: "Markdown folder" });

    const withOsJunk = join(dir, "notes-with-ds-store");
    mkdirSync(withOsJunk);
    writeFileSync(join(withOsJunk, "note.md"), "# Note\n");
    writeFileSync(join(withOsJunk, ".DS_Store"), "junk");
    writeFileSync(join(withOsJunk, "Thumbs.db"), "junk");
    expect(detectSource({ path: withOsJunk, kind: "dir" })).toEqual({ source: "markdown", confidence: "guess", what: "Markdown folder" });

    const codeRepo = join(dir, "code-repo");
    mkdirSync(codeRepo);
    writeFileSync(join(codeRepo, "README.md"), "# App\n");
    writeFileSync(join(codeRepo, "package.json"), '{"name":"app"}');
    writeFileSync(join(codeRepo, "index.ts"), "export const x = 1;\n");
    expect(detectSource({ path: codeRepo, kind: "dir" })).toBeUndefined();

    const single = write("note.md", "# Single note\n");
    expect(detectSource({ path: single, kind: "file" })).toEqual({ source: "markdown", confidence: "guess", what: "Markdown file" });
  });

  test("same-name and case-colliding notes are both kept and renamed with a note", () => {
    const casedZip = write(
      "vault-case.zip",
      zip([
        { name: ".obsidian/app.json", data: "{}" },
        { name: ".trash/old.md", data: "trashed" },
        { name: "Note.md", data: "upper" },
        { name: "note.md", data: "lower" },
      ]),
    );
    expect(detectSource({ path: casedZip, kind: "zip" })).toEqual({ source: "markdown", confidence: "sure", what: "Obsidian vault" });
    const plan = planInputs("markdown", expandInputs([casedZip]));
    expect(plan.items.map((item) => (item.type === "file" ? item.path : ""))).toEqual([
      "/imports/vault-case/Note.md",
      expect.stringMatching(/^\/imports\/vault-case\/note-[0-9a-f]{8}\.md$/u),
    ]);
    expect(skippedOf(plan)).toEqual({ hidden_folder: 2 });
    expect(plan.notes.join(" ")).toContain("given its own");

    const spaceFolder = join(dir, "vault-spaces");
    mkdirSync(spaceFolder);
    writeFileSync(join(spaceFolder, "a b.md"), "space");
    writeFileSync(join(spaceFolder, "a-b.md"), "dash");
    const spaced = planInputs("markdown", expandInputs([spaceFolder]));
    expect(spaced.items).toHaveLength(2);
    expect(new Set(spaced.items.map((item) => (item.type === "file" ? item.path : ""))).size).toBe(2);
    expect(spaced.notes.join(" ")).toContain("given its own");
  });

  test("zips whose entries start with ./ are detected and imported cleanly for Markdown and other sources", () => {
    const mdZip = write(
      "dot-slash-md.zip",
      zip([
        { name: "./a.md", data: "# Alpha\n" },
        { name: "././c.md", data: "# Gamma\n" },
        { name: "./sub/b.md", data: "# Beta\n" },
        { name: "./.trash/old.md", data: "# Old\n" },
      ]),
    );
    expect(detectSource({ path: mdZip, kind: "zip" })).toEqual({ source: "markdown", confidence: "guess", what: "Markdown folder" });
    for (const source of ["markdown", "generic"] as const) {
      const plan = planInputs(source, expandInputs([mdZip]));
      expect(plan.items.map((item) => (item.type === "file" ? item.path : ""))).toEqual([
        "/imports/dot-slash-md/a.md",
        "/imports/dot-slash-md/c.md",
        "/imports/dot-slash-md/sub/b.md",
      ]);
      expect(skippedOf(plan)).toEqual({ hidden_folder: 1 });
    }

    const chatgptZip = write(
      "dot-slash-chatgpt.zip",
      zip([
        { name: "./conversations.json", data: '[{"mapping":{}}]' },
        { name: "./chat.html", data: "<html></html>" },
      ]),
    );
    expect(detectSource({ path: chatgptZip, kind: "zip" })).toEqual({ source: "chatgpt", confidence: "sure", what: "ChatGPT data export" });

    const lettaZip = write(
      "dot-slash-letta.zip",
      zip([
        { name: "./MEMORY.md", data: "# Memory\n" },
        { name: "./human.md", data: "# Human\n" },
      ]),
    );
    expect(detectSource({ path: lettaZip, kind: "zip" })).toEqual({ source: "letta", confidence: "sure", what: "Letta memory folder" });

    const claudeZip = write(
      "dot-slash-claude.zip",
      zip([{ name: "./conversations.json", data: '[{"chat_messages":[]}]' }]),
    );
    expect(detectSource({ path: claudeZip, kind: "zip" })).toEqual({ source: "claude", confidence: "sure", what: "Claude data export" });

    // A ./-prefixed Letta backup zip (as bsdtar `tar -a -cf x.zip .` writes) is both detected and read in full.
    const lettaBackupZip = write("dot-slash-letta-backup.zip", folderZip(at("letta-backup"), { prefix: "./" }));
    expect(detectSource({ path: lettaBackupZip, kind: "zip" })).toEqual({ source: "letta", confidence: "sure", what: "Letta agent backup" });
    const lettaBackupPlan = planInputs("letta", expandInputs([lettaBackupZip]));
    expect(lettaBackupPlan.items.map((item) => (item.type === "file" ? item.path : item.type))).toEqual([
      "/imports/letta/dot-slash-letta-backup/human.md",
      "/imports/letta/dot-slash-letta-backup/persona.md",
      "conversation",
    ]);
    expect(skippedOf(lettaBackupPlan)).toEqual({ message_reasoning_message: 1, settings_file: 2 });
    expect(skippedOf(lettaBackupPlan).not_text).toBeUndefined();

    // A ./-prefixed Hindsight transfer archive is both detected and read in full.
    const bank = fixture("hindsight-bank.json");
    const hindsightZip = write(
      "dot-slash-hindsight.zip",
      zip([
        ...bank.documents.map((document: unknown, index: number) => ({ name: `./documents/${String(index).padStart(6, "0")}.json`, data: JSON.stringify(document) })),
        { name: "./manifest.json", data: JSON.stringify(bank.manifest) },
      ]),
    );
    expect(detectSource({ path: hindsightZip, kind: "zip" })).toEqual({ source: "hindsight", confidence: "sure", what: "Hindsight bank archive" });
    const hindsightPlan = planInputs("hindsight", expandInputs([hindsightZip]));
    expect(hindsightPlan.items.map((item) => [item.type, item.sourceId])).toEqual([
      ["text", "ticket-4812"],
      ["text", "notes/2026-10 retro"],
    ]);
  });

  test("separate single-file Markdown imports name their folder after the parent directory so common filenames do not collide", () => {
    const projA = join(dir, "projA");
    const projB = join(dir, "projB");
    mkdirSync(projA);
    mkdirSync(projB);
    const fileA = join(projA, "CLAUDE.md");
    const fileB = join(projB, "CLAUDE.md");
    writeFileSync(fileA, "# Project A rules\n");
    writeFileSync(fileB, "# Project B rules\n");

    const planA = planInputs("markdown", expandInputs([fileA]));
    const planB = planInputs("markdown", expandInputs([fileB]));
    expect(planA.items.map((item) => (item.type === "file" ? item.path : ""))).toEqual(["/imports/projA/CLAUDE.md"]);
    expect(planB.items.map((item) => (item.type === "file" ? item.path : ""))).toEqual(["/imports/projB/CLAUDE.md"]);
    expect(planA.items[0]?.key).not.toBe(planB.items[0]?.key);

    // Relative single-file path resolved from inside the project folder keeps the real parent directory name.
    const previousCwd = process.cwd();
    try {
      process.chdir(projA);
      const relativePlan = planInputs("markdown", expandInputs(["CLAUDE.md"]));
      expect(relativePlan.items.map((item) => (item.type === "file" ? item.path : ""))).toEqual(["/imports/projA/CLAUDE.md"]);
    } finally {
      process.chdir(previousCwd);
    }
  });
});

describe("ChatGPT", () => {
  test("the branch last shown, without system, tool, hidden or reasoning messages; custom instructions as preferences", () => {
    const plan = load("chatgpt", ["chatgpt-export"]);
    const trip = plan.items.find((item) => item.type === "conversation" && item.sessionId === "chatgpt-6750a1b2-0001");
    expect(trip).toMatchObject({
      title: "Field trip",
      meta: { source_project: "g-p-6750abc" },
      messages: [
        { role: "user", content: "Plan a field trip for 30 students.", id: "u1", timestamp: "2025-10-09T08:53:30.000Z" },
        { role: "assistant", content: "Visit the science museum  on a Tuesday.", id: "a1" },
        { role: "user", content: "Thanks, book Tuesday." },
      ],
    });
    expect(JSON.stringify(plan.items)).not.toContain("regenerated");
    expect(plan.items.filter((item) => item.type === "memory").map((item) => [item.type === "memory" ? item.memoryKind : "", item.type === "memory" ? item.text : ""])).toEqual([
      ["preference", "I teach chemistry in Porto."],
      ["preference", "Answer briefly, in metric units."],
    ]);
    const sheet = plan.items.find((item) => item.type === "conversation" && item.sessionId === "chatgpt-6750a1b2-0002");
    expect(sheet).toMatchObject({ messages: [{ content: "Sum the column in this sheet." }, { content: "The total is 412." }] });
    expect(reconciled(plan)).toBe(true);
  });

  test("the account files are never opened, in a folder or a ZIP", () => {
    for (const watched of [spy(openFolder(at("chatgpt-export"))), spy(openArchive(write("export.zip", folderZip(at("chatgpt-export")))))]) {
      const plan = planChatgptBundle(watched.bundle);
      expect(watched.read).toEqual(["conversations.json"]);
      expect(JSON.stringify(plan)).not.toContain("never-read");
    }
  });

  test("a sharded export is read in order and checked against its manifest", () => {
    const sharded = load("chatgpt", ["chatgpt-sharded"]);
    expect(sharded.items.map((item) => item.key)).toEqual(load("chatgpt", ["chatgpt-export"]).items.map((item) => item.key));
    const broken = join(dir, "broken");
    mkdirSync(broken);
    for (const name of ["conversations-000.json", "export_manifest.json"]) writeFileSync(join(broken, name), readFileSync(at(`chatgpt-sharded/${name}`)));
    expect(() => planInputs("chatgpt", expandInputs([broken]))).toThrow(/The export is incomplete: its manifest lists 2 conversation files/u);
  });

  test("a ZIP of the export reads like its folder", () => {
    const zipped = planInputs("chatgpt", expandInputs([write("export.zip", folderZip(at("chatgpt-export")))]));
    expect(zipped.items.map((item) => item.key)).toEqual(load("chatgpt", ["chatgpt-export"]).items.map((item) => item.key));
  });

  test("a pasted list of saved memories: one per line", () => {
    const plan = load("chatgpt", ["chatgpt-saved-memories.txt"]);
    expect(plan.items.map((item) => (item.type === "memory" ? item.text : ""))).toEqual(["Teaches chemistry in Porto", "Prefers metric units", "Has a field trip in October"]);
  });
});

describe("Claude", () => {
  test("the newest branch of each conversation, attachments, projects and memory; users.json is never read", () => {
    const watched = spy(openFolder(at("claude-export")));
    const plan = planClaudeBundle(watched.bundle);
    expect(watched.read.some((name) => /users\.json|login_history/u.test(name))).toBe(false);
    expect(JSON.stringify(plan)).not.toContain("never-read");
    const chat = plan.items.find((item) => item.type === "conversation");
    expect(chat).toMatchObject({
      sessionId: "claude-c0a1-0001",
      title: "Kitchen renovation",
      messages: [
        { role: "user", content: "Which tiles for a small kitchen?" },
        { role: "assistant", content: "Large light tiles make it look bigger." },
        { role: "user", content: "And the grout?" },
        { role: "assistant", content: "Use a warm grey grout." },
      ],
    });
    expect(JSON.stringify(chat)).not.toContain("first answer");
    expect(plan.items.filter((item) => item.type === "file").map((item) => (item.type === "file" ? item.path : ""))).toEqual([
      "/imports/claude/memory/kitchen/preferences.md",
      "/imports/claude/projects/Renovation/instructions.md",
      "/imports/claude/projects/Renovation/budget.md",
    ]);
    expect(plan.items.filter((item) => item.type === "text").map((item) => (item.type === "text" ? item.title : ""))).toEqual([
      "floorplan.txt (attachment)",
      "Claude memory",
      "Claude project memory p-1",
    ]);
    expect(skippedOf(plan)).toMatchObject({ starter_project: 1, settings_file: 1, message_thinking: 1 });
  });

  test("naming users.json directly is refused", () => {
    expect(() => load("claude", ["claude-export/users.json"])).toThrow(/never read/u);
  });
});

describe("LangGraph and LangMem", () => {
  test("memories by content, other values as JSON files, expired rows left out", () => {
    const plan = load("langgraph", ["langgraph-store.jsonl"]);
    expect(plan.items.map((item) => [item.type, item.owner, item.sourceId])).toEqual([
      ["memory", "kofi", "memories.kofi/m-1"],
      ["memory", "kofi", "memories.kofi/m-2"],
      ["file", "kofi", "profiles.kofi/profile"],
    ]);
    expect(plan.items[2]).toMatchObject({ path: "/imports/langgraph/profiles/kofi/profile.md" });
    expect(plan.items[2]?.type === "file" ? plan.items[2].text : "").toContain('"timezone": "Africa/Accra"');
    expect(skippedOf(plan)).toEqual({ expired: 1 });
  });

  test("a search response keeps each user's rows in their own Space", () => {
    const plan = load("langgraph", ["langgraph-search.json"]);
    expect(plan.items.map((item) => [item.type, item.owner, item.sourceId])).toEqual([
      ["memory", "kofi", "memories.kofi/m-1"],
      ["memory", "ama", "memories.ama/m-1"],
      ["file", "ama", "profiles.ama/profile"],
    ]);
    expect(plan.items[1]).toMatchObject({ text: "Ama reviews changes on Fridays" });
    expect(plan.items[2]).toMatchObject({ path: "/imports/langgraph/profiles/ama/profile.md" });
    expect(reconciled(plan)).toBe(true);
  });
});

describe("MemOS", () => {
  test("memory types map to memories, preferences and texts; only textual_memory.json is opened", () => {
    const watched = spy(openFolder(at("memos-cube")));
    const plan = planMemosFolder(watched.bundle);
    expect(watched.read).toEqual(["textual_memory.json"]);
    expect(plan.items.map((item) => [item.type, item.type === "memory" ? item.memoryKind : item.type === "text" ? item.title : ""])).toEqual([
      ["memory", "decision"],
      ["memory", "preference"],
      ["text", "Weather lookups"],
    ]);
    expect(plan.items[0]).toMatchObject({ owner: "yusuf", meta: { source_session: "s-1", source_categories: ["home"] }, occurredAt: "2026-04-01T00:00:00.000Z" });
    expect(skippedOf(plan)).toMatchObject({ working_memory: 1, archived: 1, binary_cache: 1, settings_file: 1 });
    expect(reconciled(plan)).toBe(true);
  });

  test("general-backend { id, vector, payload } rows become decision unless preference_type/preference is set; deleted counts separately and vector/embedding/history/sources stay out", () => {
    const plan = load("memos", ["memos-general.json"]);
    expect(plan.items.map((item) => [item.sourceId, item.type, item.type === "memory" ? item.memoryKind : "", item.type === "memory" ? item.text : ""])).toEqual([
      ["gen-1", "memory", "decision", "Deniz runs PostgreSQL for primary storage"],
      ["gen-2", "memory", "preference", "Deniz prefers concise release notes"],
      ["gen-3", "memory", "preference", "Deniz prefers morning standups"],
    ]);
    expect(plan.items[0]).toMatchObject({
      owner: "deniz",
      occurredAt: "2026-04-10T09:00:00.000Z",
      meta: {
        source_kind: "LongTermMemory",
        source_session: "s-10",
        source_categories: ["infra"],
        source_created_at: "2026-04-10T09:00:00.000Z",
        source_updated_at: "2026-04-11T10:00:00.000Z",
      },
    });
    expect(skippedOf(plan)).toEqual({ archived: 1, deleted: 1 });
    expect(skipLabel("archived")).toBe("archived in the source");
    expect(skipLabel("deleted")).toBe("deleted in the source");
    expect(reconciled(plan)).toBe(true);

    const serialized = JSON.stringify(plan.items);
    for (const forbidden of ["vector", "embedding", "history", "sources", "0.125", "0.912", "SENTINEL_HISTORY_ENTRY", "SENTINEL_SOURCE_QUOTE"]) {
      expect(serialized).not.toContain(forbidden);
    }
    expect(plan.notes.join(" ")).toMatch(/vectors, embeddings, history and sources/u);
  });

  test("flat list without memory_type plans plain rows as decision and separates deleted from archived", () => {
    const plan = load("memos", ["memos-flat.json"]);
    expect(plan.items.map((item) => [item.sourceId, item.type, item.type === "memory" ? item.memoryKind : ""])).toEqual([
      ["flat-1", "memory", "decision"],
      ["flat-2", "memory", "preference"],
    ]);
    expect(plan.items[0]).toMatchObject({
      owner: "deniz",
      occurredAt: "2026-04-12T08:30:00.000Z",
      meta: { source_kind: "LongTermMemory", source_session: "s-20", source_categories: ["ops"] },
    });
    expect(skippedOf(plan)).toEqual({ archived: 1, deleted: 1 });
    expect(plan.notes).toEqual([]);
    expect(reconciled(plan)).toBe(true);
  });

  test("preference collection dump marks payload rows as preference even without preference_type", () => {
    const dump = {
      explicit_preference: [
        { id: "pref-1", vector: [0.3, -0.4], payload: { memory: "Prefers tea over coffee", metadata: { user_id: "deniz", status: "activated" } } },
      ],
    };
    const path = write("memos-prefs.json", JSON.stringify(dump));
    expect(detectSource({ path, kind: "file" })).toMatchObject({ source: "memos", confidence: "sure" });
    const plan = planInputs("memos", expandInputs([path]), { now });
    expect(plan.items).toMatchObject([{ type: "memory", sourceId: "pref-1", text: "Prefers tea over coffee", memoryKind: "preference", owner: "deniz" }]);
    expect(JSON.stringify(plan.items)).not.toContain("vector");
    expect(plan.notes.join(" ")).toContain("vectors");
    expect(reconciled(plan)).toBe(true);
  });

  test("tree export with metadata.embedding, history and sources strips them and notes they were left behind", () => {
    const tree = {
      nodes: [
        {
          id: "t1",
          memory: "Deniz leads the database team",
          metadata: {
            memory_type: "LongTermMemory",
            user_id: "deniz",
            status: "activated",
            embedding: [0.77, -0.88],
            history: [{ event: "UPDATE", previous: "TREE_HISTORY_SENTINEL" }],
            sources: [{ id: "src-9", snippet: "TREE_SOURCE_SENTINEL" }],
          },
        },
      ],
      edges: [],
    };
    const plan = planInputs("memos", expandInputs([write("tree.json", JSON.stringify(tree))]), { now });
    expect(plan.items).toMatchObject([{ type: "memory", sourceId: "t1", memoryKind: "decision", text: "Deniz leads the database team" }]);
    const serialized = JSON.stringify(plan.items);
    for (const forbidden of ["embedding", "history", "sources", "0.77", "TREE_HISTORY_SENTINEL", "TREE_SOURCE_SENTINEL"]) {
      expect(serialized).not.toContain(forbidden);
    }
    expect(plan.notes.join(" ")).toMatch(/embeddings, history and sources/u);
  });

  test("MemOS Cloud responses count deleted separately from archived", () => {
    const data = {
      memory_detail_list: [
        { id: "m1", memory_key: "City", memory_value: "Lives in Izmir", memory_type: "LongTermMemory", create_time: 1733000000000, status: "activated" },
        { id: "m2", memory_key: "Old", memory_value: "Lived in Ankara", memory_type: "LongTermMemory", create_time: 1733000000000, status: "archived" },
        { id: "m3", memory_key: "Removed", memory_value: "Deleted note", memory_type: "LongTermMemory", create_time: 1733000000000, status: "deleted" },
      ],
    };
    const plan = planInputs("memos", expandInputs([write("memos-cloud.json", JSON.stringify({ code: 200, data }))]), { now });
    expect(plan.items).toHaveLength(1);
    expect(skippedOf(plan)).toEqual({ archived: 1, deleted: 1 });
    expect(reconciled(plan)).toBe(true);
  });
});

describe("Supermemory", () => {
  test("v5 memories: latest and unforgotten ones; static ones as preferences", () => {
    const plan = load("supermemory", ["supermemory-v5-memories.json"]);
    expect(plan.items.map((item) => [item.type, item.sourceId, item.type === "memory" ? item.memoryKind : ""])).toEqual([
      ["memory", "sm-1", "decision"],
      ["memory", "sm-2", "preference"],
      ["memory", "sm-4", "decision"],
    ]);
    expect(plan.items[1]).toMatchObject({ occurredAt: "2026-09-02T00:00:00.000Z", meta: { supermemory_src: "chat", source_updated_at: "2026-09-03T00:00:00.000Z" } });
    expect(plan.items[2]?.meta).toMatchObject({ source_kind: "inferred" });
    expect(skippedOf(plan)).toEqual({ not_latest: 1, forgotten: 1, expired: 1 });
    expect(reconciled(plan)).toBe(true);
  });

  test("v5 documents: content becomes a text Entry, chunks are counted, both content flags are named", () => {
    const plan = load("supermemory", ["supermemory-v5-documents.json"]);
    expect(plan.items.map((item) => [item.type, item.sourceId, item.type === "text" ? item.title : ""])).toEqual([["text", "doc-1", "Team offsite notes"]]);
    expect(plan.items[0]).toMatchObject({ owner: "elif", occurredAt: "2026-08-20T00:00:00.000Z", meta: { source_url: "https://example.com/offsite" } });
    expect(skippedOf(plan)).toEqual({ document_without_text: 1, chunk: 2 });
    expect(plan.notes.join(" ")).toContain("include");
    expect(plan.notes.join(" ")).toContain("includeContent");
    expect(plan.notes.join(" ")).toContain("one page of a longer list");
  });

  test("v3 document lists are read from their own fixture", () => {
    const plan = load("supermemory", ["supermemory-v3.json"]);
    expect(plan.items).toMatchObject([{ type: "text", sourceId: "doc-1", title: "Offsite", meta: { source_url: "https://example.com/offsite", source_kind: "webpage" } }]);
    expect(skippedOf(plan)).toEqual({ document_without_text: 1 });
    expect(plan.notes.join(" ")).toContain("includeContent");
  });

  test("hasMore or nextCursor marks a page of a longer list, an empty pagination does not", () => {
    const page = { memories: [], pagination: { hasMore: true } };
    expect(planSupermemory(page).notes.join(" ")).toContain("one page of a longer list");
    expect(planSupermemory({ ...page, pagination: { nextCursor: "abc" } }).notes.join(" ")).toContain("one page of a longer list");
    expect(planSupermemory({ ...page, pagination: {} }).notes.join(" ")).not.toContain("one page of a longer list");
  });

  test("a response without memories, documents or chunks is refused", () => {
    expect(() => planSupermemory({ pagination: {} })).toThrow("Not a Supermemory response");
  });
});

describe("Cognee", () => {
  test("an Open Memory Protocol export: one text per memory, forgotten and superseded ones left out", () => {
    const plan = load("cognee", ["cognee-omp"]);
    expect(plan.items.map((item) => (item.type === "text" ? [item.title, item.text] : []))).toEqual([
      ["Allergy", "Noor is allergic to walnuts."],
      ["Office", "Noor works from the Amsterdam office."],
    ]);
    expect(skippedOf(plan)).toEqual({ superseded: 1, tombstone: 1 });
  });

  test("a COGX archive: memories, current facts, episodes as conversations; ended facts with --include-history", () => {
    const plan = load("cognee", ["cognee-cogx"]);
    expect(plan.items.map((item) => [item.type, item.owner])).toEqual([
      ["conversation", "noor"],
      ["memory", "noor"],
      ["memory", "noor"],
    ]);
    expect(skippedOf(plan)).toEqual({ graph_node: 1, fact_no_longer_valid: 1 });
    const history = load("cognee", ["cognee-cogx"], { includeHistory: true });
    expect(history.items.find((item) => item.type === "text")).toMatchObject({ title: "Earlier fact (ended 2026-10-05)", sourceId: "cf-2" });
  });
});

describe("credentials", () => {
  test.each([
    "-----BEGIN RSA PRIVATE KEY-----",
    "key sk-abcdefghijklmnopqrstuvwx",
    "AKIAABCDEFGHIJKLMNOP",
    `token ghp_${"a".repeat(36)}`,
    "xoxb-1234-abcdefgh",
    "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl",
    "Authorization: Bearer abcdefghijklmnopqrstuvwxyz",
    "my password is pa55word",
    "API_KEY=abcd1234",
  ])("%s looks like a credential", (value) => {
    expect(looksLikeCredential(value)).toBe(true);
  });

  test.each(["Prefers window seats", "The token ring network was retired", "Password reset emails go to support"])("%s does not", (value) => {
    expect(looksLikeCredential(value)).toBe(false);
  });
});

describe("labels", () => {
  test("every code a fixture produces has a plain phrase", () => {
    const plans: Plan[] = [];
    for (const name of readdirSync(fixtures)) {
      const [input] = expandInputs([at(name)]);
      const found = detectSource(input as never);
      if (found === undefined) continue;
      try {
        plans.push(planInputs(found.source, [input as never], { now, includeHistory: false }));
      } catch {
        // Single memory list pages are incomplete on their own.
      }
    }
    for (const plan of plans) for (const { reason } of plan.skipped) expect([reason, skipLabel(reason)]).not.toEqual([reason, reason.replaceAll("_", " ")]);
    expect(skipLabel("message_role_critic")).toBe('messages from the role "critic"');
  });

  test("reading a fixture never breaks read = items + left out", () => {
    for (const name of readdirSync(fixtures)) {
      const [input] = expandInputs([at(name)]);
      const found = detectSource(input as never);
      if (found === undefined) continue;
      let plan: Plan;
      try {
        plan = planInputs(found.source, [input as never], { now });
      } catch {
        continue;
      }
      expect([name, reconciled(plan)]).toEqual([name, true]);
      expect(summarize(plan).read).toBe(plan.read);
    }
  });
});

describe("exports with colliding names, shared ids and revisions", () => {
  test("two users who share a session id get a conversation each", () => {
    const rows = [
      { role: "user", content: "I am Alice", session_id: "1", user_id: "alice" },
      { role: "user", content: "I am Bob", session_id: "1", user_id: "bob" },
    ];
    const plan = load("generic", [write("sess.jsonl", rows.map((row) => JSON.stringify(row)).join("\n"))]);
    expect(plan.items).toMatchObject([
      { owner: "alice", sessionId: "generic-alice-1", messages: [{ content: "I am Alice" }] },
      { owner: "bob", sessionId: "generic-bob-1", messages: [{ content: "I am Bob" }] },
    ]);
    // A session id only one user has keeps its plain name.
    expect(load("generic", [write("one.jsonl", JSON.stringify(rows[0]))]).items).toMatchObject([{ sessionId: "generic-1" }]);
  });

  test("keeps users and sessions apart when their ids are numbers", () => {
    const rows = [
      { role: "user", content: "I am Alice", session_id: 1, user_id: 7 },
      { role: "user", content: "I am Bob", session_id: 1, user_id: 8 },
      { role: "user", content: "Bob again", conversation_id: 2, user_id: 8 },
      { text: "Alice likes tea", user_id: 7, session_id: 1 },
      { text: "Bob likes tea", owner: 8 },
    ];
    const file = write("numbers.jsonl", rows.map((row) => JSON.stringify(row)).join("\n"));
    const items = load("generic", [file]).items;
    expect(items).toHaveLength(5);
    expect(items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ owner: "7", sessionId: "generic-7-1", messages: [{ role: "user", content: "I am Alice" }] }),
        expect.objectContaining({ owner: "8", sessionId: "generic-8-1", messages: [{ role: "user", content: "I am Bob" }] }),
        expect.objectContaining({ owner: "8", sessionId: "generic-2", messages: [{ role: "user", content: "Bob again" }] }),
        expect.objectContaining({ owner: "7", text: "Alice likes tea", meta: { source_session: "1" } }),
        expect.objectContaining({ owner: "8", text: "Bob likes tea" }),
      ]),
    );
    expect(detectSource({ path: write("chat.jsonl", JSON.stringify(rows[0])), kind: "file" })?.source).toBe("generic");
  });

  test.each(["user_id", "owner", "session_id", "conversation_id"])("stops at a numeric %s too large to be read exactly", (name) => {
    // Written by hand: as numbers in JavaScript the two ids are the same already.
    const rows = (first: string, second: string) => [first, second].map((id, index) => `{"role":"user","content":"Hello ${String(index)}","${name}":${id}}`).join("\n");
    expect(() => load("generic", [write("large.jsonl", rows("1234567890123456781", "1234567890123456782"))])).toThrow(`A \`${name}\` is a number too large to be read exactly.`);
    expect(load("generic", [write("strings.jsonl", rows('"1234567890123456781"', '"1234567890123456782"'))]).items).toHaveLength(2);
    expect(load("generic", [write("largest.jsonl", rows("9007199254740990", "9007199254740991"))]).items).toHaveLength(2);
  });

  test("still reads a row whose own id is a very large number", () => {
    expect(load("generic", [write("row.jsonl", '{"id":1234567890123456781,"text":"Alice likes tea","user_id":7}')]).items).toMatchObject([{ owner: "7", text: "Alice likes tea" }]);
  });

  test("files whose names collide once made safe, or differ only in case, are all kept", () => {
    const folder = join(dir, "notes");
    mkdirSync(folder);
    for (const [name, body] of [
      ["a b.md", "one"],
      ["a-b.md", "two"],
      ["a?b.md", "three"],
    ]) {
      try {
        writeFileSync(join(folder, name as string), body as string);
      } catch {
        // A file system that refuses `?` in a name.
      }
    }
    const plan = load("generic", [folder]);
    const paths = plan.items.map((item) => (item.type === "file" ? item.path : ""));
    expect(new Set(paths).size).toBe(plan.items.length);
    expect(plan.items.length).toBe(readdirSync(folder).length);
    expect(skippedOf(plan).duplicate).toBeUndefined();
    expect(plan.notes.join(" ")).toContain("given its own");

    // The engine resolves Notes.md and notes.md to one file.
    const cased = load("generic", [
      write(
        "case.zip",
        zip([
          { name: "Notes.md", data: "upper" },
          { name: "notes.md", data: "lower" },
        ]),
      ),
    ]);
    expect(cased.items.map((item) => (item.type === "file" ? item.path : ""))).toEqual(["/imports/case/Notes.md", expect.stringMatching(/^\/imports\/case\/notes-[0-9a-f]{8}\.md$/u)]);
  });

  test("two Claude projects with one name keep their own folders", () => {
    const projects = [
      { uuid: "p-1aaaaaaa", name: "Work", prompt_template: "Always answer in German.", docs: [{ uuid: "d1", filename: "plan.md", content: "Q1 plan" }] },
      { uuid: "p-2bbbbbbb", name: "Work", prompt_template: "Use metric units.", docs: [{ uuid: "d2", filename: "plan.md", content: "Wedding plan" }] },
    ];
    const folder = join(dir, "claude-export");
    mkdirSync(folder);
    writeFileSync(join(folder, "projects.json"), JSON.stringify(projects));
    const plan = load("claude", [folder]);
    expect(plan.items.map((item) => (item.type === "file" ? item.path : ""))).toEqual([
      "/imports/claude/projects/Work/instructions.md",
      "/imports/claude/projects/Work/plan.md",
      "/imports/claude/projects/Work-p-2bbbbb/instructions.md",
      "/imports/claude/projects/Work-p-2bbbbb/plan.md",
    ]);
  });
});

describe("formats as their makers write them", () => {
  test("a Cognee COGX 1.0 bundle is read as Open Memory Protocol; its graph is counted, not imported", () => {
    const folder = join(dir, "cogx10");
    mkdirSync(join(folder, "cognee", "graph"), { recursive: true });
    writeFileSync(
      join(folder, "manifest.json"),
      JSON.stringify({
        protocol_version: "0.6",
        cogx_version: "1.0",
        files: [
          { path: "memories.jsonl", kind: "memories", count: 2 },
          { path: "tombstones.jsonl", kind: "tombstones", count: 0 },
        ],
        "cognee.files": [{ path: "cognee/graph/facts.jsonl", kind: "fact", count: 1 }],
      }),
    );
    writeFileSync(
      join(folder, "memories.jsonl"),
      [
        // Edited once: the current revision names the one it replaces.
        { identifier: "m-1", rev: "r2", ancestors: ["r1"], title: "Kettle", body: "Warranty until 2029.", links: [{ rel: "supersedes", target: "m-1", rev: "r1" }] },
        { identifier: "m-2", rev: "r1", title: "Offsite", body: "Offsite in Bursa." },
      ]
        .map((row) => JSON.stringify(row))
        .join("\n"),
    );
    writeFileSync(join(folder, "tombstones.jsonl"), "");
    writeFileSync(join(folder, "cognee", "graph", "facts.jsonl"), JSON.stringify({ kind: "fact", external_id: "f-1", fact_text: "Kettle HAS_WARRANTY 2029" }));
    const plan = load("cognee", [folder]);
    expect(plan.items.map((item) => (item.type === "text" ? item.text : item.type))).toEqual(["Warranty until 2029.", "Offsite in Bursa."]);
    expect(skippedOf(plan)).toEqual({ cognee_graph: 1 });
  });

  test("an OMP revision another revision supersedes is left out, the current one is kept", () => {
    const folder = join(dir, "omp");
    mkdirSync(folder);
    writeFileSync(join(folder, "manifest.json"), JSON.stringify({ protocol_version: "0.6" }));
    writeFileSync(
      join(folder, "memories.jsonl"),
      [
        { identifier: "m-1", rev: "r1", body: "Old wording" },
        { identifier: "m-1", rev: "r2", body: "New wording", links: [{ rel: "supersedes", target: "m-1", rev: "r1" }] },
        { identifier: "m-3", rev: "r1", body: "Merged in", links: [{ rel: "supersedes", target: "m-4" }] },
        { identifier: "m-4", rev: "r1", body: "Merged away" },
      ]
        .map((row) => JSON.stringify(row))
        .join("\n"),
    );
    const plan = load("cognee", [folder]);
    expect(plan.items.map((item) => (item.type === "text" ? item.text : ""))).toEqual(["New wording", "Merged in"]);
    expect(skippedOf(plan)).toEqual({ superseded: 2 });
  });

  test("a MemOS Cloud get/memory response: events, skills, tools and profiles by their own fields", () => {
    const data = {
      memory_detail_list: [
        { id: "m1", memory_key: "Home city", memory_value: "Lives in Izmir", memory_type: "LongTermMemory", create_time: 1733000000000, status: "activated", update_time: 1733000000000 },
        { id: "m2", memory_key: "Draft", memory_value: "Drafting a reply", memory_type: "WorkingMemory", create_time: 1733000000000, status: "activated" },
      ],
      preference_detail_list: [{ id: "p1", preference_type: "explicit_preference", preference: "Prefers short answers", create_time: 1733000000000, status: "activated" }],
      profile_detail_list: [{ id: "pr1", properties: { name: "Yusuf", job: "Teacher" }, status: "activated", created_at: "2026-01-01T00:00:00Z" }],
      event_detail_list: [{ id: "e1", event_key: "Moved house", event_value: "Moved from Ankara to Izmir", event_type: "life", create_time: 1733000000000, event_time: "2025-11-01" }],
      tool_memory_detail_list: [{ id: "t1", tool_type: "ToolTrajectoryMemory", tool_value: "Call weather with the city name", create_time: 1733000000000 }],
      skill_detail_list: [{ id: "s1", skill_value: "Writes formal letters", skill_type: "writing", create_time: 1733000000000 }],
      total: 7,
      size: 10,
      current: 1,
      pages: 2,
    };
    const plan = load("memos", [write("memos.json", JSON.stringify({ code: 200, data }))]);
    expect(plan.items.map((item) => (item.type === "text" ? `${item.title}: ${item.text}` : item.type === "memory" ? item.text : item.type))).toEqual([
      "Home city: Lives in Izmir",
      "Prefers short answers",
      "name: Yusuf",
      "job: Teacher",
      "Moved house: Moved from Ankara to Izmir",
      "MemOS skill: writing: Writes formal letters",
      "MemOS tool memory: ToolTrajectoryMemory: Call weather with the city name",
    ]);
    expect(plan.items[4]).toMatchObject({ occurredAt: "2025-11-01T00:00:00.000Z" });
    expect(plan.items[1]).toMatchObject({ memoryKind: "preference", occurredAt: "2024-11-30T20:53:20.000Z" });
    expect(skippedOf(plan)).toEqual({ working_memory: 1 });
    expect(plan.notes.join(" ")).toContain("page 1 of 2");
  });

  test("a MemOS preference memory dump ({ <collection>: [{ id, payload }] })", () => {
    const dump = { explicit_preference: [{ id: "11111111-1111-4111-8111-111111111111", payload: { memory: "Prefers tea", user_id: "yusuf", preference_type: "explicit_preference" } }] };
    const plan = load("memos", [write("textual_memory.json", JSON.stringify(dump))]);
    expect(plan.items).toMatchObject([{ type: "memory", text: "Prefers tea", memoryKind: "preference", owner: "yusuf" }]);
  });

  test("a Hindsight session whose saved turns were dropped keeps its saved document and the turns after it", () => {
    const sessions = [
      { name: "data/sessions.json", data: JSON.stringify([{ session_id: "s-1", title: "Refund call", document_id: "ticket-4812", saved_seq: 2, last_seq: 3, message_count: 3 }]) },
      {
        name: "data/session_turns.json",
        data: JSON.stringify([
          { session_id: "s-1", seq: 1, role: "dropped", message_id: "t-1" },
          { session_id: "s-1", seq: 2, role: "dropped", message_id: "t-2" },
          { session_id: "s-1", seq: 3, role: "user", text: "Thanks!", message_id: "t-3", created_at: "2026-10-04T14:32:00Z" },
        ]),
      },
    ];
    const plan = planInputs("hindsight", expandInputs([write("bank.zip", hindsightArchive(fixture("hindsight-bank.json"), sessions))]));
    expect(plan.items.filter((item) => item.type === "text").map((item) => item.sourceId)).toContain("ticket-4812");
    expect(plan.items.find((item) => item.type === "conversation")).toMatchObject({ messages: [{ content: "Thanks!" }] });
    expect(skippedOf(plan).session_document).toBeUndefined();
    expect(skippedOf(plan)).toMatchObject({ message_role_dropped: 2 });
  });

  test("a Hindsight pages bundle passed with an archive is filed under the archive's bank", () => {
    const pages = write("pages.json", JSON.stringify({ files: [{ path: "people/ravi.md", content: "# Ravi" }] }));
    const plan = planInputs("hindsight", expandInputs([write("bank.zip", hindsightArchive(fixture("hindsight-bank.json"))), pages]));
    expect(plan.items.find((item) => item.type === "file")).toMatchObject({ path: "/imports/hindsight/support-team/pages/people/ravi.md", owner: "support-team" });
    expect(new Set(plan.items.map((item) => item.owner))).toEqual(new Set(["support-team"]));
  });

  test("a Qdrant scroll page that is not the last says so", () => {
    const plan = load("mem0", [write("qd.json", JSON.stringify({ result: { points: [{ id: "p1", payload: { data: "Likes tea", user_id: "u1" } }], next_page_offset: "b" } }))]);
    expect(plan.notes.join(" ")).toContain("next_page_offset");
  });
});

describe("pull mem0", () => {
  const KEY = "m0-test-0000000000000000000000000000";
  const pages: Record<string, unknown> = {
    "GET /v1/ping/": { status: "ok" },
    "GET /v1/entities/": { count: 3, next: "https://api.mem0.ai/v1/entities/?page=2", previous: null, results: [{ id: "e1", name: "nora", type: "user" }, { id: "e2", name: "helpdesk", type: "agent" }] },
    "GET /v1/entities/?page=2": { count: 3, next: null, previous: null, results: [{ id: "e3", name: "x", type: "unknown" }] },
    'POST /v3/memories/?page=1&page_size=200 {"filters":{"user_id":"nora"},"show_expired":true}': { count: 3, next: "https://api.mem0.ai/v3/memories/?page=2&page_size=200", results: [{ id: "m1", memory: "Likes tea", user_id: "nora" }, { id: "m2", memory: "Lives in Oslo", user_id: "nora" }] },
    'POST /v3/memories/?page=2&page_size=200 {"filters":{"user_id":"nora"},"show_expired":true}': { count: 3, next: null, results: [{ id: "m3", memory: "Has a cat", user_id: "nora" }] },
    'POST /v3/memories/?page=1&page_size=200 {"filters":{"agent_id":"helpdesk"},"show_expired":true}': { count: 2, next: null, results: [{ id: "m1", memory: "Likes tea", user_id: "nora" }, { id: "m4", memory: "Answers in French", agent_id: "helpdesk" }] },
  };
  const fake = (override: (key: string, attempt: number) => Response | undefined = () => undefined) => {
    const seen: string[] = [];
    const counts = new Map<string, number>();
    const fetch = (async (url: string, init: RequestInit) => {
      const parsed = new URL(url);
      const key = `${init.method ?? "GET"} ${parsed.pathname}${parsed.search}${init.body === undefined ? "" : ` ${String(init.body)}`}`;
      seen.push(key);
      expect((init.headers as Record<string, string>).Authorization).toBe(`Token ${KEY}`);
      const attempt = (counts.get(key) ?? 0) + 1;
      counts.set(key, attempt);
      const special = override(key, attempt);
      if (special !== undefined) return special;
      const body = pages[key];
      return body === undefined ? new Response("{}", { status: 404 }) : new Response(JSON.stringify(body), { status: 200 });
    }) as typeof globalThis.fetch;
    return { fetch, seen };
  };

  test("pages through every entity, dedupes by id, and saves a private JSON Lines file without the key", async () => {
    const out = join(dir, "mem0.jsonl");
    const lines: string[] = [];
    const { fetch } = fake();
    const result = await pullMem0({ key: KEY, out, fetch, sleep: async () => undefined, log: (line) => lines.push(line) });
    expect(result).toEqual({ entities: 2, memories: 4, file: out });
    const rows = readFileSync(out, "utf8").trim().split("\n").map((line) => JSON.parse(line));
    expect(rows.map((row) => [row.id, row._entity])).toEqual([
      ["m1", { type: "user", id: "nora" }],
      ["m2", { type: "user", id: "nora" }],
      ["m3", { type: "user", id: "nora" }],
      ["m4", { type: "agent", id: "helpdesk" }],
    ]);
    if (process.platform !== "win32") expect(statSync(out).mode & 0o777).toBe(0o600);
    expect(lines).toContain("  user nora: 3/3");
    expect(lines.at(-1)).toBe(`Next: mirabase-migrate mem0 ${out}`);
    expect(`${readFileSync(out, "utf8")}${lines.join("\n")}`).not.toContain(KEY);
    // The pulled file plans like any other Mem0 list.
    const plan = planInputs("mem0", expandInputs([out]));
    expect(plan.items.map((item) => item.owner)).toEqual(["nora", "nora", "nora", "agent:helpdesk"]);
    await expect(pullMem0({ key: KEY, out, fetch, sleep: async () => undefined })).rejects.toThrow(/exists already/u);
  });

  test("a next page on another host is refused", async () => {
    const { fetch } = fake((key) => (key === "GET /v1/entities/" ? new Response(JSON.stringify({ next: "https://evil.example/v1/entities/?page=2", results: [] }), { status: 200 }) : undefined));
    await expect(pullMem0({ key: KEY, out: join(dir, "x.jsonl"), fetch, sleep: async () => undefined })).rejects.toThrow(/another host \(https:\/\/evil\.example\)/u);
  });

  test("a pull that fails part way leaves no file an import could take for the whole list", async () => {
    const { fetch } = fake((key) => (key.includes("agent_id") ? new Response("{}", { status: 500 }) : undefined));
    const out = join(dir, "pulled.jsonl");
    await expect(pullMem0({ key: KEY, out, fetch, sleep: async () => undefined })).rejects.toThrow(/500/u);
    expect(existsSync(out)).toBe(false);
    expect(existsSync(`${out}.partial`)).toBe(false);
  });

  test("a rate limit is waited out; a refused key stops with method, path and status only", async () => {
    const waits: number[] = [];
    const limited = fake((key, attempt) => (key === "GET /v1/ping/" && attempt === 1 ? new Response("{}", { status: 429, headers: { "retry-after": "3" } }) : undefined));
    await pullMem0({ key: KEY, out: join(dir, "a.jsonl"), fetch: limited.fetch, sleep: async (ms) => void waits.push(ms) });
    expect(waits).toEqual([3000]);
    const refused = fake((key) => (key === "GET /v1/ping/" ? new Response('{"detail":"bad"}', { status: 401 }) : undefined));
    const error = await pullMem0({ key: KEY, out: join(dir, "b.jsonl"), fetch: refused.fetch, sleep: async () => undefined }).catch((caught: Error) => caught);
    expect(String(error)).toContain("GET /v1/ping/: 401. Check the key.");
    expect(String(error)).not.toContain(KEY);
  });
});

describe("idempotency keys", () => {
  test("a changed item, or the tail of a grown conversation, gets a key of its own", () => {
    const base = idempotencyKeyOf("mem0", "k", "d1");
    expect(base).toMatch(/^migrate-mem0-[0-9a-f]{40}$/u);
    expect(idempotencyKeyOf("mem0", "k", "d2")).not.toBe(base);
    expect(idempotencyKeyOf("mem0", "k", "d1", 3)).not.toBe(base);
  });
});
