import { execFile } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, test } from "vitest";

import {
  applyPlan,
  DestinationMismatchError,
  digestOf,
  idempotencyKeyOf,
  keyOf,
  mergePlans,
  ownerNotes,
  type Plan,
  type PlanItem,
  placementProblem,
  planGeneric,
  planLetta,
  planMem0,
  planZep,
  provenance,
  readState,
  type Report,
  StateLog,
  type Target,
  undoImport,
  undoPlan,
  withOwner,
  writeState,
} from "../src/index.js";

const fixture = (name: string): unknown => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8"));
const now = new Date("2026-11-26T00:00:00Z");
const tmp = () => mkdtempSync(join(tmpdir(), "mirabase-migrate-"));
const destination = { api: "https://api.mirabase.io", placement: "default" };

interface Call {
  readonly space: string;
  readonly method: string;
  readonly args: unknown[];
}

/** A stand-in for the Mirabase client that records what it is asked to do and answers like the API. */
/** `ids`: put before every memory id, so two recorders that stand for one API do not hand out the same id. */
function recorder(fail?: (call: Call) => unknown, options: { createdAt?: string; ids?: string } = {}) {
  const calls: Call[] = [];
  const made: { externalId: string; options: unknown }[] = [];
  let serial = 0;
  const at = (space: string): Target => {
    const record =
      (method: string, answer: (args: unknown[]) => unknown = () => ({})) =>
      async (...args: unknown[]) => {
        const call = { space, method, args };
        const error = fail?.(call);
        if (error !== undefined) throw error;
        calls.push(call);
        return answer(args);
      };
    return {
      memories: {
        create: record("memories.create", (args) => {
          serial += 1;
          return { id: `mem_${options.ids ?? ""}${String(serial)}`, entry_id: `ent_m${String(serial)}`, text: (args[0] as { text: string }).text, created_at: options.createdAt ?? new Date().toISOString() };
        }),
        correct: record("memories.correct", (args) => {
          serial += 1;
          return { id: `mem_${String(serial)}`, entry_id: `ent_m${String(serial)}`, text: args[1] };
        }),
        get: record("memories.get", (args) => ({ id: args[0], text: "Likes oolong tea" })),
        forget: record("memories.forget"),
      },
      entries: {
        ingest: record("entries.ingest", () => ({ entry_id: `ent_${String((serial += 1))}` })),
        update: record("entries.update"),
        get: record("entries.get", (args) => ({ id: args[0] })),
        delete: record("entries.delete"),
      },
      conversations: { add: record("conversations.add", () => ({ entry_id: `ent_c${String((serial += 1))}` })) },
      // A file is one Entry per Space, whichever write put it there.
      files: { write: record("files.write", (args) => ({ entry: { id: `ent_f:${space}:${String(args[0])}` } })) },
      spaces: { get: record("spaces.get") },
      space: (id) => at(id),
      spaceFor: async (externalId, spaceOptions) => {
        const error = fail?.({ space, method: "spaceFor", args: [externalId] });
        if (error !== undefined) throw error;
        made.push({ externalId, options: spaceOptions });
        return at(`for:${externalId}`);
      },
    };
  };
  return { target: at("default"), calls, made, methods: () => calls.map((call) => call.method) };
}

const apiError = (status: number, extra: Record<string, unknown> = {}) => Object.assign(new Error(`HTTP ${String(status)}`), { status, ...extra });
const noSleep = { sleep: async () => undefined };
const ledger = (file = join(tmp(), "state.json")) => StateLog.open(file, { source: "mem0", destination });

/** read = written + updated + already + left out + failed + not attempted, for every run. */
function reconciles(plan: Plan, report: Report): boolean {
  const skipped = plan.skipped.reduce((sum, entry) => sum + entry.count, 0);
  const leftOut = report.leftOut.reduce((sum, entry) => sum + entry.count, 0);
  return plan.read === report.written + report.updated + report.alreadyDone + skipped + leftOut + report.failed.length + report.notAttempted;
}

describe("placement", () => {
  test("several users in one file need a decision; one user does not", () => {
    const several = planMem0(fixture("mem0-list.json"), { now });
    expect(placementProblem(several, {})).toContain("3 different users");
    expect(placementProblem(several, { spacePerOwner: true })).toBeUndefined();
    expect(placementProblem(several, { space: "spc_1" })).toBeUndefined();
    expect(placementProblem(several, { space: "spc_1", spacePerOwner: true })).toContain("not both");
    expect(placementProblem(planMem0(fixture("mem0-array.json"), { now }), {})).toBeUndefined();
  });

  test("applyPlan refuses before writing anything", async () => {
    const { target, calls } = recorder();
    await expect(applyPlan(target, planMem0(fixture("mem0-list.json"), { now }))).rejects.toThrow(/different users/u);
    expect(calls).toEqual([]);
  });

  test("items with no user id are named, and --owner files them under one user", () => {
    const plan = planGeneric([{ text: "Prefers tea" }, { text: "Lives in Oslo" }]);
    expect(ownerNotes(plan, {})).toEqual(["These items name no user and go into the default Space (pass --owner <id> to file them under one user)."]);
    expect(ownerNotes(planGeneric([{ text: "Prefers tea" }, { text: "Lives in Oslo", user_id: "ana" }]), {})[0]).toBe(
      "1 item names no user and goes into the default Space (pass --owner <id> to file it under one user).",
    );
    // A personal data export names no user, and needs no note about it.
    expect(ownerNotes({ ...plan, source: "chatgpt" }, {})).toEqual([]);
    expect(ownerNotes(plan, { space: "spc_1" })).toEqual([]);
    const owned = withOwner(plan, "nora");
    expect(owned.items.map((item) => item.owner)).toEqual(["nora", "nora"]);
    expect(ownerNotes(owned, {})).toEqual([]);
  });
});

describe("applying a plan", () => {
  test("a Space per user, named after the source; each memory, then its provenance", async () => {
    const { target, calls, made } = recorder();
    const plan = planMem0(fixture("mem0-list.json"), { now });
    const report = await applyPlan(target, plan, { spacePerOwner: true, spacePrefix: "mem0:" });
    expect(report).toMatchObject({ written: 4, updated: 0, alreadyDone: 0, failed: [], provenancePending: 0 });
    expect(made).toEqual([
      { externalId: "mem0:nora", options: { name: "Mem0 nora", description: "Imported from Mem0 with @mirabase/migrate." } },
      { externalId: "mem0:omar", options: { name: "Mem0 omar", description: "Imported from Mem0 with @mirabase/migrate." } },
      { externalId: "mem0:agent:helpdesk", options: { name: "Mem0 agent:helpdesk", description: "Imported from Mem0 with @mirabase/migrate." } },
    ]);
    expect(calls.map((call) => [call.space, call.method])).toEqual([
      ["for:mem0:nora", "memories.create"],
      ["for:mem0:nora", "entries.update"],
      ["for:mem0:nora", "memories.create"],
      ["for:mem0:nora", "entries.update"],
      ["for:mem0:omar", "memories.create"],
      ["for:mem0:omar", "entries.update"],
      ["for:mem0:agent:helpdesk", "memories.create"],
      ["for:mem0:agent:helpdesk", "entries.update"],
    ]);
    const item = plan.items[0] as PlanItem;
    expect(calls[0]?.args).toEqual([{ scope: "project", kind: "preference", text: "Prefers window seats on long flights" }, { idempotencyKey: idempotencyKeyOf("mem0", item.key, item.digest) }]);
    expect(calls[1]?.args).toEqual([
      "ent_m1",
      {
        metadata_patch: {
          imported_from: "mem0",
          source_id: "7b1f3c1e-0001-4a10-9a01-000000000001",
          source_owner: "nora",
          source_categories: ["travel", "preferences"],
          source_created_at: "2026-03-02T09:15:00.000Z",
          source_updated_at: "2026-03-02T09:15:00.000Z",
        },
        occurred_at: "2026-03-02T09:15:00.000Z",
      },
    ]);
    expect(report.spaces).toEqual([
      { id: "ext:mem0:nora", externalId: "mem0:nora", written: 2 },
      { id: "ext:mem0:omar", externalId: "mem0:omar", written: 1 },
      { id: "ext:mem0:agent:helpdesk", externalId: "mem0:agent:helpdesk", written: 1 },
    ].map((space) => ({ ...space, id: space.externalId })));
    expect(reconciles(plan, report)).toBe(true);
  });

  test("--no-provenance writes one request per memory", async () => {
    const { target, methods } = recorder();
    await applyPlan(target, planMem0(fixture("mem0-array.json"), { now }), { provenance: false });
    expect(methods()).toEqual(["memories.create", "entries.ingest"]);
  });

  test("conversations, texts and files carry where they came from; credentials are redacted unless told otherwise", async () => {
    const { target, calls } = recorder();
    const plan = mergePlans([planZep(fixture("zep-bundle.json")), planZep(fixture("zep-thread-v3.json"), { name: "friday" })]);
    await applyPlan(target, plan, { space: "spc_nora" });
    expect(calls.map((call) => [call.space, call.method])).toEqual([
      ["default", "spaces.get"],
      ["spc_nora", "conversations.add"],
      ["spc_nora", "memories.create"],
      ["spc_nora", "entries.update"],
      ["spc_nora", "entries.ingest"],
      ["spc_nora", "conversations.add"],
    ]);
    expect(calls[1]?.args[1]).toMatchObject({ sessionId: "zep-trip-planning", redactSecrets: true, metadata: { imported_from: "zep", source_id: "zep-trip-planning" } });
    expect(calls[4]?.args[0]).toMatchObject({ kind: "text", title: "Zep episode: packing note", occurred_at: "2026-06-02T00:00:00.000Z", redact_secrets: true });

    const letta = recorder();
    await applyPlan(letta.target, planLetta(fixture("letta-agent-file.json")), { redactSecrets: false });
    expect(letta.calls.map((call) => call.method)).toEqual(["files.write", "files.write", "conversations.add", "files.write"]);
    expect(letta.calls[0]?.args.slice(0, 2)).toEqual(["/imports/letta/Travel-Buddy/human.md", "Name: Nora. Vegetarian. Prefers early dinners.\n"]);
    expect(letta.calls[0]?.args[2]).toMatchObject({ metadata: { imported_from: "letta", source_owner: "agent:travel-buddy" } });
    expect(letta.calls[2]?.args[1]).toMatchObject({ redactSecrets: false });
  });

  test("provenance never carries an identity or reserved key, from any fixture", () => {
    const hostile = planGeneric([
      { text: "Prefers tea", user_id: "nora", metadata: { user_id: "x", tenantId: "t", roles: "admin", "mirabase.scope": "all", capabilities: "write", fine: "kept" } },
    ]);
    const plans: Plan[] = [
      hostile,
      planMem0(fixture("mem0-list.json"), { now }),
      planMem0(fixture("mem0-array.json"), { now }),
      planZep(fixture("zep-bundle.json")),
      planZep(fixture("zep-edges-v4.json")),
      planLetta(fixture("letta-agent-file.json")),
      planLetta(fixture("letta-agent-file-v2.json")),
    ];
    const forbidden = /^(?:user_?id|tenant_?id|principal_?id|roles|entitlements|capabilities|mirabase\..*)$/iu;
    for (const plan of plans) {
      for (const item of plan.items) {
        const keys = Object.keys(provenance(item, plan.source));
        expect(keys.filter((key) => forbidden.test(key))).toEqual([]);
        expect(keys.every((key) => /^[a-z0-9_.-]+$/u.test(key))).toBe(true);
      }
    }
    expect(provenance(hostile.items[0] as PlanItem, "generic")).toMatchObject({ imported_from: "generic", source_owner: "nora" });
  });

  test("a session id that exceeds the metadata byte limit still identifies the conversation", async () => {
    const { target, calls } = recorder();
    const id = "旅".repeat(84); // 256 UTF-8 bytes with the zep- prefix.
    const messages = [{ role: "user", content: "Window seat" }];
    const plan = planZep({ threads: [{ thread_id: id, messages }, { thread_id: `${id}a`, messages }] });
    await applyPlan(target, plan);
    expect(calls.map((call) => call.args[1])).toMatchObject([
      { sessionId: `zep-${id}`, metadata: { imported_from: "zep", source_id: `zep-${id}` } },
      { sessionId: `zep-${id}a`, metadata: { imported_from: "zep" } },
    ]);
    expect(calls[1]?.args[1]).not.toHaveProperty("metadata.source_id");
  });

  test("a memory or file that looks like a credential is not sent, unless told otherwise", async () => {
    const plan = planGeneric([
      { id: "m1", text: "Prefers tea" },
      { id: "m2", text: "The staging password is hunter2-staging" },
      { id: "m3", text: "Deploy key sk-testABCDEFGHIJKLMNOPQRSTUV" },
    ]);
    const { target, calls } = recorder();
    const report = await applyPlan(target, plan, { provenance: false });
    expect(calls.map((call) => (call.args[0] as { text: string }).text)).toEqual(["Prefers tea"]);
    expect(report.leftOut).toEqual([{ reason: "possible_credential", count: 2 }]);
    expect(report.withheld).toEqual(["m2", "m3"]);
    expect(reconciles(plan, report)).toBe(true);
    const all = recorder();
    expect((await applyPlan(all.target, plan, { provenance: false, redactSecrets: false })).written).toBe(3);
  });

  test("a second run with the saved state writes nothing; a new row in the export is the only write", async () => {
    const done = new Set<string>();
    const first = recorder();
    await applyPlan(first.target, planMem0(fixture("mem0-array.json"), { now }), { done, provenance: false });
    expect(first.calls).toHaveLength(2);
    const second = recorder();
    expect(await applyPlan(second.target, planMem0(fixture("mem0-array.json"), { now }), { done })).toMatchObject({ written: 0, alreadyDone: 2, failed: [] });
    expect(second.calls).toEqual([]);
    const grown = [...(fixture("mem0-array.json") as unknown[]), { id: "a9", memory: "Has a cat named Miso", user_id: "nora" }];
    const third = recorder();
    expect((await applyPlan(third.target, planMem0(grown, { now }), { done, provenance: false })).written).toBe(1);
    expect(third.calls[0]?.args[0]).toMatchObject({ text: "Has a cat named Miso" });
  });

  test("a failure to save progress stops the run after the successful write", async () => {
    const { target, calls } = recorder();
    const plan = planMem0(fixture("mem0-array.json"), { now });
    const done = new Set<string>();
    const error = new Error("disk full");
    await expect(applyPlan(target, plan, { done, provenance: false, onWritten: () => { throw error; } })).rejects.toBe(error);
    expect(calls).toHaveLength(1);
    expect([...done]).toEqual([plan.items[0]?.key]);
    expect(await applyPlan(target, plan, { done, provenance: false })).toMatchObject({ written: 1, alreadyDone: 1, failed: [] });
    expect(calls.map((call) => call.method)).toEqual(["memories.create", "entries.ingest"]);
  });

  test("a stop signal finishes the item in flight and reports the rest as not attempted", async () => {
    const controller = new AbortController();
    const { target, calls } = recorder((call) => {
      if (call.method === "memories.create") controller.abort();
      return undefined;
    });
    const plan = planGeneric([{ text: "One" }, { text: "Two" }, { text: "Three" }]);
    const report = await applyPlan(target, plan, { signal: controller.signal, provenance: false });
    expect(report).toMatchObject({ written: 1, interrupted: true, notAttempted: 2 });
    expect(calls).toHaveLength(1);
    expect(reconciles(plan, report)).toBe(true);
  });

  test("verification reads a sample of what was written back", async () => {
    const { target, methods } = recorder();
    const report = await applyPlan(target, planMem0(fixture("mem0-array.json"), { now }), { verify: true });
    expect(report.verification).toEqual({ memories: { checked: 1, matched: 1 }, entries: { checked: 1, matched: 1 } });
    expect(methods().filter((method) => method.endsWith(".get"))).toEqual(["memories.get", "entries.get"]);
  });
});

describe("stopping instead of failing every item", () => {
  const plan = () => planGeneric([{ text: "One" }, { text: "Two" }, { text: "Three" }]);

  test.each([401, 402, 403])("%i stops at once", async (status) => {
    const { target, calls } = recorder(() => apiError(status));
    const report = await applyPlan(target, plan(), noSleep);
    expect(report).toMatchObject({ written: 0, stopped: `HTTP ${String(status)}`, notAttempted: 2 });
    expect(report.failed).toHaveLength(1);
    expect(calls).toEqual([]);
  });

  test("a used-up monthly quota stops the run", async () => {
    const { target } = recorder(() => apiError(429, { code: "quota_exceeded" }));
    const report = await applyPlan(target, plan(), noSleep);
    expect(report.stopped).toBe("Your plan's monthly write quota is used up.");
    expect(report.notAttempted).toBe(2);
  });

  test("a rate limit is waited out and the same item retried", async () => {
    let refusals = 2;
    const waits: number[] = [];
    const messages: string[] = [];
    const { target, calls } = recorder((call) => (call.method === "memories.create" && refusals-- > 0 ? apiError(429, { retryAfterSeconds: 7 }) : undefined));
    const report = await applyPlan(target, plan(), { provenance: false, sleep: async (ms) => void waits.push(ms), onWait: (message) => messages.push(message) });
    expect(report).toMatchObject({ written: 3, failed: [], waitedSeconds: 14 });
    expect(waits).toEqual([7000, 7000]);
    expect(messages).toEqual(["Rate limited. Waiting 7 s.", "Rate limited. Waiting 7 s."]);
    expect(calls).toHaveLength(3);
  });

  test("a busy Space is waited out like a rate limit, capped at ten minutes a wait", async () => {
    let refusals = 1;
    const waits: number[] = [];
    const { target } = recorder(() => (refusals-- > 0 ? apiError(409, { code: "space_busy", retryAfterSeconds: 3600 }) : undefined));
    expect((await applyPlan(target, plan(), { provenance: false, sleep: async (ms) => void waits.push(ms) })).written).toBe(3);
    expect(waits).toEqual([600_000]);
  });

  test("a rate limit that does not lift after five waits stops the run", async () => {
    const waits: number[] = [];
    const { target } = recorder(() => apiError(429));
    const report = await applyPlan(target, plan(), { sleep: async (ms) => void waits.push(ms) });
    expect(waits).toEqual([5000, 5000, 5000, 5000, 5000]);
    expect(report.stopped).toMatch(/rate limited/u);
    expect(report.notAttempted).toBe(2);
  });

  test("a lost connection is retried after 2, 8 and 30 seconds, then the run stops", async () => {
    const waits: number[] = [];
    const { target } = recorder(() => Object.assign(new Error("socket hang up"), { status: 0, code: "connection_error" }));
    const report = await applyPlan(target, plan(), { sleep: async (ms) => void waits.push(ms), apiOrigin: "https://api.mirabase.io" });
    expect(waits).toEqual([2000, 8000, 30_000]);
    expect(report.stopped).toBe("Cannot reach https://api.mirabase.io.");
    expect(report.waitedSeconds).toBe(40);
  });

  test("one failed item does not stop the rest, and is not marked done", async () => {
    const done = new Set<string>();
    const { target, calls } = recorder((call) => ((call.args[0] as { text?: string }).text === "Is allergic to shellfish" ? apiError(400, { code: "invalid_request" }) : undefined));
    const plan = planMem0(fixture("mem0-list.json"), { now });
    const report = await applyPlan(target, plan, { spacePerOwner: true, done, provenance: false });
    expect(report.written).toBe(3);
    expect(report.failed).toMatchObject([{ type: "memory", sourceId: "7b1f3c1e-0001-4a10-9a01-000000000002", message: "HTTP 400", status: 400, code: "invalid_request" }]);
    expect(calls).toHaveLength(3);
    expect(done.has(plan.items[1]?.key ?? "")).toBe(false);
    expect(reconciles(plan, report)).toBe(true);
  });

  test("five items in a row failing the same way stop the run", async () => {
    const rows = Array.from({ length: 8 }, (_, index) => ({ text: `Memory ${String(index)}` }));
    const { target } = recorder(() => apiError(500, { code: "internal" }));
    const report = await applyPlan(target, planGeneric(rows), noSleep);
    expect(report.failed).toHaveLength(5);
    expect(report.notAttempted).toBe(3);
    expect(report.stopped).toMatch(/Five items in a row/u);
  });

  test("a Space that cannot be found or made stops the run before anything is written", async () => {
    const perUser = recorder((call) => (call.method === "spaceFor" && call.args[0] === "omar" ? apiError(400, { code: "invalid_external_id" }) : undefined));
    await expect(applyPlan(perUser.target, planMem0(fixture("mem0-list.json"), { now }), { spacePerOwner: true })).rejects.toThrow(/The Space for omar cannot be found or made/u);
    expect(perUser.calls).toEqual([]);
    const pinned = recorder((call) => (call.method === "spaces.get" ? apiError(404, { code: "space_not_found" }) : undefined));
    await expect(applyPlan(pinned.target, planMem0(fixture("mem0-array.json"), { now }), { space: "spc_gone" })).rejects.toThrow(/Space spc_gone cannot be used/u);
    expect(pinned.calls).toEqual([]);
  });
});

describe("the state file", () => {
  test("is an append-only log, private to its owner, one line per write", async () => {
    const file = join(tmp(), "state.json");
    const state = ledger(file);
    const { target } = recorder();
    await applyPlan(target, planMem0(fixture("mem0-array.json"), { now }), { state });
    const lines = readFileSync(file, "utf8").trim().split("\n").map((line) => JSON.parse(line));
    expect(lines[0]).toMatchObject({ mirabase_migrate_state: 2, source: "mem0", destination });
    expect(lines.slice(1)).toMatchObject([
      { t: "memory", sp: "", id: "mem_1", e: "ent_m1", p: 1, sid: "a1" },
      { t: "text", sp: "", e: expect.stringMatching(/^ent_/u), sid: "a3" },
    ]);
    if (process.platform !== "win32") expect(statSync(file).mode & 0o777).toBe(0o600);
    expect(readState(file).size).toBe(2);
  });

  test("counts all log lines across aliases, including undo, without changing live records", () => {
    const file = join(tmp(), "state.json");
    const state = ledger(file);
    const item = { key: "current", aliases: ["earlier", "current", "earlier"] };
    expect(state.recordCount(item)).toBe(0);
    state.record({ k: "earlier", d: "a" });
    state.record({ k: "earlier", d: "b" });
    state.record({ k: "current", d: "c" });
    state.record({ k: "unrelated" });
    expect(state.recordCount(item)).toBe(3);
    expect(state.recordOf(item)).toEqual({ k: "current", d: "c" });
    state.record({ k: "earlier", undone: true });
    expect(state.recordCount(item)).toBe(4);

    const read = StateLog.read(file);
    expect(read.recordCount(item)).toBe(4);
    read.appendUndone("current");
    expect(read.recordCount(item)).toBe(5);
    expect(read.recordOf(item)).toBeUndefined();
    expect([...read.records()]).toEqual([{ k: "unrelated" }]);

    const reopened = ledger(file);
    expect(reopened.recordCount(item)).toBe(5);
    reopened.record({ k: "earlier", d: "a" });
    expect(reopened.recordCount(item)).toBe(6);
    expect(StateLog.read(file).recordCount(item)).toBe(6);
  });

  test("counts the records written when a version 1 log is upgraded", () => {
    const file = join(tmp(), "state.json");
    writeState(file, new Set(["earlier"]));
    const item = { key: "current", aliases: ["earlier"] };
    expect(ledger(file).recordCount(item)).toBe(1);
    expect(StateLog.read(file).recordCount(item)).toBe(1);
  });

  test("is tied to its destination: another API or placement is refused, not skipped", () => {
    const file = join(tmp(), "state.json");
    ledger(file);
    expect(() => StateLog.open(file, { source: "mem0", destination: { api: "https://api.mirabase.io/", placement: "default" } })).not.toThrow();
    expect(() => StateLog.open(file, { source: "mem0", destination: { api: "http://127.0.0.1:4010", placement: "default" } })).toThrow(DestinationMismatchError);
    expect(() => StateLog.open(file, { source: "mem0", destination: { api: "https://api.mirabase.io", placement: "space:spc_1" } })).toThrow(
      "This import was recorded for https://api.mirabase.io (default). You are now importing into https://api.mirabase.io (space:spc_1). Use --state <another file> to import the same export somewhere else.",
    );
  });

  test("a 0.11.7 file is upgraded in place, kept as .v1.bak, and its keys still match", async () => {
    const file = join(tmp(), "state.json");
    const plan = planMem0(fixture("mem0-array.json"), { now });
    // The keys 0.11.7 wrote: content in the key.
    const old = [keyOf("mem0", "memory", "a1", "Likes oolong tea")];
    writeState(file, new Set(old));
    const state = ledger(file);
    expect(existsSync(`${file}.v1.bak`)).toBe(true);
    expect(JSON.parse(readFileSync(`${file}.v1.bak`, "utf8"))).toEqual({ version: 1, done: old });
    expect(state.has(plan.items[0] as PlanItem)).toBe("done");
    const { target, methods } = recorder();
    expect(await applyPlan(target, plan, { state, provenance: false })).toMatchObject({ written: 1, alreadyDone: 1 });
    expect(methods()).toEqual(["entries.ingest"]);
  });

  test("an edited memory is corrected in place, once", async () => {
    const state = ledger();
    const first = recorder();
    await applyPlan(first.target, planMem0([{ id: "a1", memory: "Likes green tea", user_id: "nora" }]), { state, provenance: false });
    const second = recorder();
    const edited = planMem0([{ id: "a1", memory: "Likes oolong tea", user_id: "nora" }]);
    expect(await applyPlan(second.target, edited, { state, provenance: false })).toMatchObject({ written: 0, updated: 1 });
    expect(second.calls.map((call) => [call.method, ...call.args.slice(0, 2)])).toEqual([["memories.correct", "mem_1", "Likes oolong tea"]]);
    const third = recorder();
    expect(await applyPlan(third.target, edited, { state, provenance: false })).toMatchObject({ written: 0, updated: 0, alreadyDone: 1 });
    expect(third.calls).toEqual([]);
  });

  test("a changed memory uses a different idempotency key, and retrying the change keeps that key", async () => {
    const file = join(tmp(), "state.json");
    const original = planMem0([{ id: "a1", memory: "Likes green tea", user_id: "nora" }]);
    const edited = planMem0([{ id: "a1", memory: "Likes oolong tea", user_id: "nora" }]);
    const first = recorder();
    await applyPlan(first.target, original, { state: ledger(file), provenance: false });
    const edit = recorder();
    await applyPlan(edit.target, edited, { state: ledger(file), provenance: false });

    let attempted: unknown;
    const refused = recorder((call) => {
      if (call.method !== "memories.correct") return undefined;
      attempted = call.args[2];
      return apiError(401);
    });
    const stopped = await applyPlan(refused.target, original, { state: ledger(file), provenance: false });
    expect(stopped).toMatchObject({ updated: 0, stopped: expect.any(String) });
    expect(attempted).toMatchObject({ idempotencyKey: expect.stringMatching(/^migrate-mem0-[0-9a-f]{40}$/u) });
    expect(attempted).not.toEqual(first.calls[0]?.args[1]);
    expect(attempted).not.toEqual(edit.calls[0]?.args[2]);
    const retry = recorder();
    expect(await applyPlan(retry.target, original, { state: ledger(file), provenance: false })).toMatchObject({ updated: 1, failed: [] });
    expect(retry.calls[0]?.args[2]).toEqual(attempted);
  });

  test("an edited memory imported by 0.11.7 is written once more, and reverting it updates Mirabase again", async () => {
    const file = join(tmp(), "state.json");
    writeState(file, new Set([keyOf("mem0", "memory", "a1", "Likes green tea")]));
    const state = ledger(file);
    // The 0.11.7 key matched on content only; the identity key carries no record, so the edit is new.
    const { target, methods } = recorder();
    const report = await applyPlan(target, planMem0([{ id: "a1", memory: "Likes oolong tea", user_id: "nora" }]), { state, provenance: false });
    expect(report.written).toBe(1);
    expect(methods()).toEqual(["memories.create"]);

    // Reverting back to the 0.11.7 text must not be masked by the stale v1 alias record.
    const reverted = recorder();
    const revertPlan = planMem0([{ id: "a1", memory: "Likes green tea", user_id: "nora" }]);
    expect(await applyPlan(reverted.target, revertPlan, { state: ledger(file), provenance: false })).toMatchObject({ written: 0, updated: 1, alreadyDone: 0 });
    expect(reverted.calls.map((call) => [call.method, ...call.args.slice(0, 2)])).toEqual([["memories.correct", "mem_1", "Likes green tea"]]);

    // And a re-run after reverting writes nothing.
    const again = recorder();
    expect(await applyPlan(again.target, revertPlan, { state: ledger(file), provenance: false })).toMatchObject({ written: 0, updated: 0, alreadyDone: 1 });
    expect(again.calls).toEqual([]);
  });

  test("rows without ids keep their keys when reordered: nothing is written twice", async () => {
    const state = ledger();
    const rows = [{ memory: "Likes tea", user_id: "nora" }, { memory: "Lives in Oslo", user_id: "nora" }, { memory: "Has a cat", user_id: "nora" }];
    await applyPlan(recorder().target, planMem0(rows), { state, provenance: false });
    const again = recorder();
    expect(await applyPlan(again.target, planMem0([...rows].reverse()), { state })).toMatchObject({ written: 0, alreadyDone: 3 });
    expect(again.calls).toEqual([]);
  });

  test("a conversation that grew sends only its new messages: 3 to 4, and 450 to 451", async () => {
    const say = (count: number) => Array.from({ length: count }, (_, index) => ({ role: index % 2 === 0 ? "user" : "assistant", content: `Message ${String(index)}` }));
    for (const [before, after] of [
      [3, 4],
      [450, 451],
    ] as const) {
      const state = ledger();
      const first = recorder();
      await applyPlan(first.target, planZep({ thread_id: "trip", messages: say(before) }), { state });
      expect(first.calls.map((call) => (call.args[0] as unknown[]).length)).toEqual(before === 3 ? [3] : [200, 200, 50]);
      const second = recorder();
      const grown = planZep({ thread_id: "trip", messages: say(after) });
      const report = await applyPlan(second.target, grown, { state });
      expect(second.calls).toHaveLength(1);
      expect(second.calls[0]?.args[0]).toEqual([{ role: before % 2 === 0 ? "user" : "assistant", content: `Message ${String(before)}` }]);
      expect(second.calls[0]?.args[1]).toMatchObject({ sessionId: "zep-trip" });
      expect(report).toMatchObject({ written: 1, alreadyDone: before === 3 ? 0 : 2 });
      // A third run with the same messages sends nothing.
      const third = recorder();
      await applyPlan(third.target, grown, { state });
      expect(third.calls).toEqual([]);
    }
  });

  test("a conversation whose earlier messages changed is left out, never resent", async () => {
    const state = ledger();
    await applyPlan(recorder().target, planZep({ thread_id: "trip", messages: [{ role: "user", content: "Kyoto" }, { role: "assistant", content: "Autumn" }] }), { state });
    const again = recorder();
    const plan = planZep({ thread_id: "trip", messages: [{ role: "user", content: "Osaka" }, { role: "assistant", content: "Autumn" }, { role: "user", content: "Thanks" }] });
    const report = await applyPlan(again.target, plan, { state });
    expect(again.calls).toEqual([]);
    expect(report.leftOut).toEqual([{ reason: "changed_conversation", count: 1 }]);
    expect(reconciles(plan, report)).toBe(true);
  });

  test("a changed text is left out; a changed file is written as a new version", async () => {
    const state = ledger();
    await applyPlan(recorder().target, planGeneric([{ id: "d1", type: "document", title: "Plan", text: "Version one" }]), { state });
    const again = recorder();
    const report = await applyPlan(again.target, planGeneric([{ id: "d1", type: "document", title: "Plan", text: "Version two" }]), { state });
    expect(again.calls).toEqual([]);
    expect(report.leftOut).toEqual([{ reason: "changed_text", count: 1 }]);

    const files = ledger();
    const block = (value: string) => planLetta({ agents: [{ id: "agent-7", name: "Helper", core_memory: [{ label: "persona", value }] }] });
    await applyPlan(recorder().target, block("Calm"), { state: files });
    const rewrite = recorder();
    expect((await applyPlan(rewrite.target, block("Cheerful"), { state: files })).written).toBe(1);
    expect(rewrite.calls[0]?.args.slice(0, 2)).toEqual(["/imports/letta/Helper/persona.md", "Cheerful\n"]);
  });

  test("a provenance update that failed is retried alone on the next run", async () => {
    const state = ledger();
    const first = recorder((call) => (call.method === "entries.update" ? apiError(500, { code: "internal" }) : undefined));
    const plan = planMem0([{ id: "a1", memory: "Likes tea", user_id: "nora" }]);
    expect(await applyPlan(first.target, plan, { state })).toMatchObject({ written: 1, provenancePending: 1, failed: [] });
    const second = recorder();
    expect(await applyPlan(second.target, plan, { state })).toMatchObject({ written: 0, alreadyDone: 1, provenancePending: 0 });
    expect(second.calls.map((call) => [call.method, call.args[0]])).toEqual([["entries.update", "ent_m1"]]);
    const third = recorder();
    await applyPlan(third.target, plan, { state });
    expect(third.calls).toEqual([]);
  });

  test("a memory that existed before the import keeps its own metadata and time", async () => {
    const state = ledger();
    const old = recorder(undefined, { createdAt: "2025-01-01T00:00:00Z" });
    const report = await applyPlan(old.target, planGeneric([{ id: "m-1", text: "Likes tea", created_at: "2020-05-05T00:00:00Z" }]), { state });
    expect(old.calls.map((call) => call.method)).toEqual(["memories.create"]);
    expect(report.provenancePending).toBe(0);
    // Nothing is owed on the next run either.
    const again = recorder(undefined, { createdAt: "2025-01-01T00:00:00Z" });
    await applyPlan(again.target, planGeneric([{ id: "m-1", text: "Likes tea", created_at: "2020-05-05T00:00:00Z" }]), { state });
    expect(again.calls).toEqual([]);
  });

  test("a memory that grows past 2,000 characters becomes a text, and the old memory is forgotten", async () => {
    const state = ledger();
    const short = "a".repeat(1990);
    const long = "a".repeat(2100);
    await applyPlan(recorder().target, planMem0([{ id: "m-1", memory: short, user_id: "nora" }]), { state, provenance: false });
    const grown = recorder();
    const report = await applyPlan(grown.target, planMem0([{ id: "m-1", memory: long, user_id: "nora" }]), { state, provenance: false });
    expect(grown.calls.map((call) => [call.method, call.args[0]])).toEqual([
      ["entries.ingest", expect.objectContaining({ text: long })],
      ["memories.forget", "mem_1"],
    ]);
    expect(report).toMatchObject({ written: 0, updated: 1 });
    expect(report.notes.join(" ")).toContain("grew past 2,000 characters");
    // And back: the text goes to the trash and a memory is written.
    const shrunk = recorder();
    await applyPlan(shrunk.target, planMem0([{ id: "m-1", memory: "Short again", user_id: "nora" }]), { state, provenance: false });
    expect(shrunk.calls.map((call) => call.method)).toEqual(["memories.create", "entries.delete"]);
  });

  test("of two copies of an item in several files, the newer one is kept whatever the order", () => {
    const old = planMem0([{ id: "m1", memory: "Lives in Berlin", user_id: "u1", updated_at: "2026-01-01T00:00:00Z" }]);
    const fresh = planMem0([{ id: "m1", memory: "Moved to Zurich", user_id: "u1", updated_at: "2026-12-01T00:00:00Z" }]);
    for (const plan of [mergePlans([old, fresh]), mergePlans([fresh, old])]) {
      expect(plan.items.map((item) => (item.type === "memory" ? item.text : ""))).toEqual(["Moved to Zurich"]);
      expect(plan.skipped).toEqual([{ reason: "superseded_copy", count: 1 }]);
    }
    // Without dates the first is kept, and counted apart from plain repeats.
    const undated = planGeneric([
      { id: "d", text: "A" },
      { id: "d", text: "B" },
    ]);
    expect(undated.items.map((item) => (item.type === "memory" ? item.text : ""))).toEqual(["A"]);
    expect(undated.skipped).toEqual([{ reason: "conflicting_copy", count: 1 }]);
  });

  test("a memory that existed before the import is marked, and undo leaves it", async () => {
    const file = join(tmp(), "state.json");
    const state = ledger(file);
    const old = recorder(undefined, { createdAt: "2025-01-01T00:00:00Z", ids: "old" });
    await applyPlan(old.target, planGeneric([{ id: "x", text: "Likes tea" }]), { state, provenance: false });
    await applyPlan(recorder().target, planGeneric([{ id: "y", text: "Lives in Oslo" }, { id: "z", type: "document", title: "Notes", text: "Notes" }]), { state, provenance: false });
    const read = StateLog.read(file);
    const undo = recorder();
    const report = await undoImport(undo.target, read.records(), { ...noSleep, onUndone: (key) => read.appendUndone(key) });
    expect(report).toMatchObject({ forgotten: 1, deleted: 1, keptPreexisting: 1, failed: [] });
    expect(undo.calls.map((call) => [call.method, call.args[0]])).toEqual([
      ["memories.forget", "mem_1"],
      ["entries.delete", "ent_2"],
    ]);
    expect(readFileSync(file, "utf8")).toContain('"undone":true');
    expect([...StateLog.read(file).records()].map((record) => record.sid)).toEqual(["x"]);
  });

  test("undo forgets each memory and trashes each Entry once, however many records name it, and marks every one of them undone", async () => {
    const file = join(tmp(), "state.json");
    const state = ledger(file);
    // A file written under generic, then edited and written under markdown: one Entry, a record under each key.
    state.record({ k: "generic:file:/imports/n/a.md", d: "1111111111111111", t: "file", sp: "", e: "ent_a" });
    state.record({ k: "markdown:file:/imports/n/a.md", d: "2222222222222222", t: "file", sp: "", e: "ent_a" });
    state.record({ k: "generic:file:/imports/n/b.md", d: "3333333333333333", t: "file", sp: "", e: "ent_b" });
    state.record({ k: "m1", d: "4444444444444444", t: "memory", sp: "", id: "mem_1" });
    // The same memory written again later under another key: the API answered with the memory this import made.
    state.record({ k: "m2", d: "5555555555555555", t: "memory", sp: "", id: "mem_1", pre: 1 });
    // Ids are unique across Spaces: a record of the same Entry under another Space id (the default Space by its id) is the same Entry.
    state.record({ k: "other", d: "6666666666666666", t: "file", sp: "spc_default", e: "ent_a" });
    // A memory that only ever existed before the import stays.
    state.record({ k: "m3", d: "7777777777777777", t: "memory", sp: "", id: "mem_3", pre: 1 });
    const read = StateLog.read(file);
    const planned = undoPlan(read.records());
    expect(planned.memories.map((record) => record.k)).toEqual(["m1"]);
    expect(planned.entries.map((record) => record.k)).toEqual(["generic:file:/imports/n/a.md", "generic:file:/imports/n/b.md"]);
    expect(planned.preexisting).toBe(1);
    const undo = recorder();
    const undone: string[] = [];
    const report = await undoImport(undo.target, read.records(), { ...noSleep, onUndone: (key) => (undone.push(key), read.appendUndone(key)) });
    expect(report).toMatchObject({ forgotten: 1, deleted: 2, keptPreexisting: 1, failed: [] });
    expect(undo.calls.map((call) => [call.method, call.args[0]])).toEqual([
      ["memories.forget", "mem_1"],
      ["entries.delete", "ent_a"],
      ["entries.delete", "ent_b"],
    ]);
    // The record undo acted on is marked last, so an undo stopped in between still finds what it has to finish.
    expect(undone).toEqual(["m2", "m1", "markdown:file:/imports/n/a.md", "other", "generic:file:/imports/n/a.md", "generic:file:/imports/n/b.md"]);
    expect([...StateLog.read(file).records()].map((record) => record.k)).toEqual(["m3"]);
  });

  test("the version 1 helpers keep working for library callers", () => {
    const file = join(tmp(), "state.json");
    writeFileSync(`${file}.tmp`, "other data");
    expect(readState(file).size).toBe(0);
    writeState(file, new Set(["a", "b"]));
    expect(readFileSync(`${file}.tmp`, "utf8")).toBe("other data");
    expect([...readState(file)]).toEqual(["a", "b"]);
    copyFileSync(new URL("./fixtures/mem0-array.json", import.meta.url), file);
    expect(() => readState(file)).toThrow(/not an import state file/u);
  });

  test("a digest is the hash of the content", () => {
    expect(digestOf("x")).toMatch(/^[0-9a-f]{64}$/u);
  });
});

describe("users whose rows share an id", () => {
  const rows = [
    { id: 1, user_id: "ada", text: "Ada is vegetarian." },
    { id: 2, user_id: "ada", text: "Ada lives in Oslo." },
    { id: 1, user_id: "bob", text: "Bob is allergic to nuts." },
    { id: 2, user_id: "bob", text: "Bob works nights." },
  ];
  const placements = [{ spacePerOwner: true }, { space: "spc_1" }] as const;
  type Shared = (typeof placements)[number];
  const spaceOf = (placement: Shared, owner: string) => ("space" in placement ? placement.space : `for:${owner}`);
  const open = (file = join(tmp(), "state.json")) => StateLog.open(file, { source: "generic", destination });
  /** The log of a version that knew a row by its id alone, after it wrote Ada's rows and passed over Bob's. */
  const earlier = (placement: Shared, file = join(tmp(), "state.json")) => {
    const state = open(file);
    for (const [index, row] of rows.slice(0, 2).entries()) {
      const sp = "space" in placement ? placement.space : "ada";
      state.record({ k: keyOf("generic", "statement", String(row.id), ""), d: digestOf(row.text).slice(0, 16), t: "memory", sp, id: `mem_ada${String(index)}`, e: `ent_ada${String(index)}`, p: 1, sid: String(row.id) });
    }
    return state;
  };
  /** What was written, without the requests that only read. */
  const written = (calls: readonly Call[]) => calls.filter((call) => !call.method.endsWith(".get")).map((call) => [call.space, call.method, ...(call.method === "memories.correct" ? call.args.slice(0, 2) : [(call.args[0] as { text: string }).text])]);

  test("every row is planned, and only a repeat within one user is a copy", () => {
    const plan = planGeneric([...rows, rows[3], { ...rows[0], text: "Ada eats fish." }]);
    expect(plan.items.map((item) => [item.owner, item.type === "memory" ? item.text : ""])).toEqual(rows.map((row) => [row.user_id, row.text]));
    expect(plan.skipped).toEqual([
      { reason: "duplicate", count: 1 },
      { reason: "conflicting_copy", count: 1 },
    ]);
    expect(mergePlans([planGeneric(rows.slice(0, 2)), planGeneric(rows.slice(2))]).items).toHaveLength(4);
  });

  test("each user's row is written, passed over when run again, and corrected on its own", async () => {
    for (const placement of placements) {
      const file = join(tmp(), "state.json");
      const first = recorder();
      expect(await applyPlan(first.target, planGeneric(rows), { ...placement, state: open(file), provenance: false })).toMatchObject({ written: 4, failed: [] });
      expect(written(first.calls)).toEqual(rows.map((row) => [spaceOf(placement, row.user_id), "memories.create", row.text]));
      expect(new Set(first.calls.filter((call) => call.method === "memories.create").map((call) => (call.args[1] as { idempotencyKey: string }).idempotencyKey)).size).toBe(4);

      const again = recorder();
      expect(await applyPlan(again.target, planGeneric([...rows].reverse()), { ...placement, state: open(file), provenance: false })).toMatchObject({ written: 0, updated: 0, alreadyDone: 4 });

      // Alone in a file, a user's row is still known as theirs.
      const edited = recorder();
      const plan = planGeneric([{ ...rows[2], text: "Bob is allergic to eggs." }]);
      expect(await applyPlan(edited.target, plan, { ...placement, state: open(file), provenance: false })).toMatchObject({ written: 0, updated: 1 });
      expect(written(edited.calls)).toEqual([[spaceOf(placement, "bob"), "memories.correct", "mem_3", "Bob is allergic to eggs."]]);
    }
  });

  test("an import interrupted between two such rows goes on with the second, also with a plain set of keys", async () => {
    const dated = rows.map((row, index) => ({ ...row, created_at: `2026-0${String(index + 1)}-01T00:00:00Z` }));
    for (const log of [{ state: open() }, { done: new Set<string>() }]) {
      const stop = new AbortController();
      await applyPlan(recorder().target, planGeneric(dated), { spacePerOwner: true, ...log, provenance: false, signal: stop.signal, onProgress: ({ done }) => (done === 1 ? stop.abort() : undefined) });
      const rest = recorder();
      const report = await applyPlan(rest.target, planGeneric(dated), { spacePerOwner: true, ...log, provenance: false });
      expect(report.written + report.alreadyDone).toBe(4);
      expect(written(rest.calls)).toEqual(rows.slice(4 - report.written).map((row) => [`for:${row.user_id}`, "memories.create", row.text]));
    }
  });

  test("a log from before writes only the rows that were missing", async () => {
    for (const placement of placements) {
      const file = join(tmp(), "state.json");
      earlier(placement, file);
      const run = recorder();
      expect(await applyPlan(run.target, planGeneric(rows), { ...placement, state: open(file), provenance: false })).toMatchObject({ written: 2, updated: 0, alreadyDone: 2 });
      expect(written(run.calls)).toEqual(rows.slice(2).map((row) => [spaceOf(placement, "bob"), "memories.create", row.text]));
      const again = recorder();
      expect(await applyPlan(again.target, planGeneric(rows), { ...placement, state: open(file), provenance: false })).toMatchObject({ written: 0, updated: 0, alreadyDone: 4 });
      // Now that Bob's rows have records of their own, the earlier ones are Ada's: an edit corrects them.
      const edited = recorder();
      await applyPlan(edited.target, planGeneric([{ ...rows[0], text: "Ada is vegan." }, ...rows.slice(1)]), { ...placement, state: open(file), provenance: false });
      expect(written(edited.calls)).toEqual([[spaceOf(placement, "ada"), "memories.correct", "mem_ada0", "Ada is vegan."]]);
    }
  });

  test("a log from before is never used to overwrite another user's memory", async () => {
    // One user's file at a time: the Space in the log says the row is not Bob's.
    const alone = recorder();
    expect(await applyPlan(alone.target, planGeneric(rows.slice(2)), { spacePerOwner: true, state: earlier({ spacePerOwner: true }), provenance: false })).toMatchObject({ written: 2, updated: 0 });
    // One Space for all, and both rows changed since: nothing says whose the earlier one is.
    const both = recorder();
    const changed = [{ ...rows[0], text: "Ada is vegan." }, rows[2]];
    expect(await applyPlan(both.target, planGeneric(changed), { space: "spc_1", state: earlier({ space: "spc_1" }), provenance: false })).toMatchObject({ written: 2, updated: 0 });
  });

  test("a log from before does not name the user, so the owner written on the Entry decides whose record it is", async () => {
    const shared = { space: "spc_1" } as const;
    /** Every Entry of the earlier import was filed under `owner`; `null`: it cannot be read. */
    const world = (owner: string | null) => {
      const run = recorder();
      const space = run.target.space;
      const target: Target = {
        ...run.target,
        space: (id) => {
          const inner = space(id);
          const get = async () => {
            if (owner === null) throw apiError(404);
            return { id: "ent", metadata: { source_owner: owner } };
          };
          return { ...inner, entries: { ...inner.entries, get } };
        },
      };
      return { target, calls: run.calls };
    };
    // Bob's file alone, into the Space that holds Ada's rows: his rows are new, not corrections of hers.
    for (const owner of ["ada", null]) {
      const alone = world(owner);
      expect(await applyPlan(alone.target, planGeneric(rows.slice(2)), { ...shared, state: earlier(shared), provenance: false })).toMatchObject({ written: 2, updated: 0 });
      expect(written(alone.calls)).toEqual(rows.slice(2).map((row) => ["spc_1", "memories.create", row.text]));
    }
    // Both users' rows changed since: Ada's memory is corrected, and Bob's row is written.
    const both = world("ada");
    await applyPlan(both.target, planGeneric([rows[2], { ...rows[0], text: "Ada is vegan." }]), { ...shared, state: earlier(shared), provenance: false });
    expect(written(both.calls)).toEqual([
      ["spc_1", "memories.create", "Bob is allergic to nuts."],
      ["spc_1", "memories.correct", "mem_ada0", "Ada is vegan."],
    ]);
  });

  test("rows that version 0.11.7 wrote for both users are not written again", async () => {
    const file = join(tmp(), "state.json");
    writeState(file, new Set(rows.map((row) => keyOf("generic", "memory", String(row.id), row.text))));
    const run = recorder();
    expect(await applyPlan(run.target, planGeneric(rows), { spacePerOwner: true, state: open(file) })).toMatchObject({ written: 0, alreadyDone: 4 });
    expect(run.calls).toEqual([]);
  });

  test("an import made without an owner is not repeated when one is named, nor the other way round", async () => {
    const plan = planGeneric([{ id: 1, text: "Likes tea" }]);
    for (const [before, after] of [
      [plan, withOwner(plan, "nora")],
      [withOwner(plan, "nora"), plan],
    ] as const) {
      const state = open();
      await applyPlan(recorder().target, before, { state, provenance: false });
      expect(await applyPlan(recorder().target, after, { state, provenance: false })).toMatchObject({ written: 0, alreadyDone: 1 });
    }
  });

  test("conversations with one session id in two users' files stay apart, and each goes on where it was", async () => {
    const say = (user: string, count: number) => Array.from({ length: count }, (_, index) => ({ role: "user", content: `${user} ${String(index)}`, session_id: "1", user_id: user }));
    const plan = (ada: number, bob: number) => mergePlans([planGeneric(say("ada", ada)), planGeneric(say("bob", bob))]);
    for (const placement of placements) {
      const state = open();
      const first = recorder();
      await applyPlan(first.target, plan(250, 3), { ...placement, state });
      const sent = first.calls.filter((call) => call.method === "conversations.add");
      expect(sent.map((call) => [call.space, (call.args[0] as unknown[]).length])).toEqual([
        [spaceOf(placement, "ada"), 200],
        [spaceOf(placement, "ada"), 50],
        [spaceOf(placement, "bob"), 3],
      ]);
      const sessions = sent.map((call) => (call.args[1] as { sessionId: string }).sessionId);
      expect(sessions.slice(0, 2)).toEqual(["generic-1", "generic-1"]);
      if ("space" in placement) expect(sessions[2]).toMatch(/^generic-1-[0-9a-f]{8}$/u);
      else expect(sessions[2]).toBe("generic-1");

      const grown = recorder();
      await applyPlan(grown.target, plan(251, 4), { ...placement, state });
      const more = grown.calls.filter((call) => call.method === "conversations.add");
      expect(more.map((call) => [(call.args[0] as { content: string }[]).map((message) => message.content), (call.args[1] as { sessionId: string }).sessionId])).toEqual([
        [["ada 250"], sessions[1]],
        [["bob 3"], sessions[2]],
      ]);
    }
  });
});

describe("the command", () => {
  // The built command: the package's test script compiles before it runs the tests.
  const cli = fileURLToPath(new URL("../dist/cli.js", import.meta.url));
  let dir: string;
  let server: Server;
  let requests: { method: string; path: string; key: string | undefined; idempotency: string | undefined; body: any }[];
  let fileContents: Map<string, string>;
  let deleted: Set<string>;
  let failSecondEntryDelete: boolean;
  let refuseFileWrite: boolean;

  beforeEach(async () => {
    dir = mkdtempSync(join(tmpdir(), "mirabase-migrate-cli-"));
    for (const name of ["mem0-list.json", "mem0-array.json", "langgraph-search.json"]) copyFileSync(new URL(`./fixtures/${name}`, import.meta.url), join(dir, name));
    requests = [];
    let serial = 0;
    const texts = new Map<string, string>();
    // The Space's files route plus the file path (in the query) to its Entry, and the Entries deleted.
    const fileEntries = new Map<string, string>();
    fileContents = new Map();
    deleted = new Set();
    failSecondEntryDelete = false;
    refuseFileWrite = false;
    const fileWrites = new Map<string, string>();
    // A stand-in Mirabase API on loopback.
    server = createServer((request, response) => {
      let raw = "";
      request.on("data", (chunk) => {
        raw += String(chunk);
      });
      request.on("end", () => {
        const path = request.url ?? "";
        const method = request.method ?? "";
        const isJson = (request.headers["content-type"] ?? "").includes("json");
        const body = raw === "" ? undefined : isJson ? JSON.parse(raw) : raw;
        requests.push({ method, path, key: request.headers.authorization, idempotency: request.headers["idempotency-key"] as string | undefined, body });
        const reply = (status: number, value: unknown) => response.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(value));
        serial += 1;
        if (path === "/v2/spaces/default") return reply(200, { id: "spc_default", name: "Default", is_default: true });
        if (path === "/v2/limits") return reply(200, { data: [{ name: "writes_per_month", value: 10_000 }] });
        if (method === "POST" && path === "/v2/memories") texts.set(`mem_${String(serial)}`, body.text);
        if (method === "POST" && path === "/v2/memories") return reply(201, { id: `mem_${String(serial)}`, entry_id: `ent_${String(serial)}`, scope: "project", kind: "decision", text: body.text, status: "confirmed", created_at: new Date().toISOString() });
        if (method === "GET" && path.startsWith("/v2/memories/")) return reply(200, { id: path.slice(13), text: texts.get(path.slice(13)) });
        if (method === "PATCH" && path.startsWith("/v2/entries/")) return reply(200, { id: path.slice(12) });
        if (method === "GET" && path.startsWith("/v2/entries/")) return reply(200, { id: path.slice(12) });
        // A file is one Entry per Space, whichever write put it there.
        if (method === "PUT" && path.includes("/files")) {
          if (refuseFileWrite) return reply(401, { error: { code: "unauthorized", message: "invalid key" } });
          const url = new URL(path, "http://127.0.0.1");
          const file = `${url.pathname}?${url.searchParams.get("path") ?? ""}`;
          const idempotency = request.headers["idempotency-key"] as string | undefined;
          const replay = idempotency === undefined ? undefined : fileWrites.get(idempotency);
          // Replaying a write returns its old response without changing the file or taking it out of the trash.
          if (replay !== undefined) return reply(200, { entry: { id: replay }, version_id: "ver_1", version_created: true });
          const entry = fileEntries.get(file) ?? `ent_f${String(fileEntries.size + 1)}`;
          fileEntries.set(file, entry);
          fileContents.set(entry, raw);
          deleted.delete(`/v2/entries/${entry}`);
          if (idempotency !== undefined) fileWrites.set(idempotency, entry);
          return reply(200, { entry: { id: entry }, version_id: "ver_1", version_created: true });
        }
        if (method === "DELETE" && path.startsWith("/v2/memories/")) {
          if (deleted.has(path)) return reply(404, { error: { code: "not_found", message: "no such memory" } });
          deleted.add(path);
          return reply(200, { memory_id: path.slice(13), status: "forgotten", restorable: true });
        }
        if (method === "DELETE" && path.startsWith("/v2/entries/")) {
          if (failSecondEntryDelete && requests.filter((request) => request.method === "DELETE" && request.path.startsWith("/v2/entries/")).length === 2) {
            return reply(401, { error: { code: "unauthorized", message: "invalid key" } });
          }
          if (deleted.has(path)) return reply(404, { error: { code: "not_found", message: "no such entry" } });
          deleted.add(path);
          return reply(200, { entry_id: path.slice(12), deleted: true });
        }
        if (path.endsWith("/ingest")) return reply(202, { entry_id: `ent_${String(serial)}`, version_id: "ver_1", job_id: "job_1", knowledge: { state: "pending" } });
        if (path.endsWith("/conversations")) return reply(202, { entry_id: `ent_${String(serial)}` });
        return reply(404, { error: { code: "not_found", message: "no route" } });
      });
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  });

  afterEach(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  // Asynchronous on purpose: the stand-in API runs in this process and must be able to answer while the command runs.
  const run = (args: string[], environment: Record<string, string>, cwd = dir) =>
    new Promise<{ status: number; stdout: string; stderr: string }>((resolve) => {
      execFile(process.execPath, [cli, ...args], { cwd, encoding: "utf8", env: environment, timeout: 10_000 }, (error, stdout, stderr) => {
        const code = error === null ? 0 : typeof error.code === "number" ? error.code : 1;
        resolve({ status: code, stdout, stderr });
      });
    });

  const offline = () => ({ PATH: process.env.PATH ?? "" });
  const env = () => ({ ...offline(), MIRABASE_API_KEY: "mb_test_local_only", MIRABASE_API_URL: `http://127.0.0.1:${String((server.address() as AddressInfo).port)}` });
  const posts = () => requests.filter((request) => request.method !== "GET");

  test("no arguments print the usage; --version and -v print the version", async () => {
    const usage = await run([], offline());
    expect(usage.status).toBe(0);
    expect(usage.stdout).toContain("Usage:");
    expect(usage.stdout).toContain("mirabase-migrate undo --state <file>");
    const expected = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version as string;
    for (const args of [["--version"], ["-v"], ["undo", "--state", "f", "--version"], ["pull", "--version"], ["pull", "-v"]]) {
      const version = await run(args, offline());
      expect(version.status).toBe(0);
      expect(version.stdout.trim()).toBe(`mirabase-migrate ${expected}`);
    }
  });

  test("pull and undo answer --help and help without reading a key or state", async () => {
    const before = readdirSync(dir);
    const cases = [
      [["pull", "--help"], "MEM0_API_KEY"],
      [["pull", "mem0", "--help"], "--source-url"],
      [["pull", "openwebui", "--help"], "OPENWEBUI_API_KEY"],
      [["pull", "-h"], "MEM0_API_KEY"],
      [["undo", "--help"], "--apply"],
      [["undo", "-h"], "--json"],
      [["undo", "--help", "--yes"], "--apply"],
      [["pull", "--help", "--apply"], "MEM0_API_KEY"],
      [["help", "pull"], "MEM0_API_KEY"],
      [["help", "undo"], "--api-url"],
    ] as const;
    for (const [args, expected] of cases) {
      const result = await run([...args], offline());
      expect(result.status).toBe(0);
      expect(result.stdout).toContain(expected);
    }
    const help = await run(["help"], offline());
    const usage = await run(["--help"], offline());
    expect(help.status).toBe(0);
    expect(help.stdout).toBe(usage.stdout);
    expect(readdirSync(dir)).toEqual(before);
  });

  test("pull and undo without their required parts still fail with usage errors", async () => {
    const pull = await run(["pull"], offline());
    expect(pull.status).toBe(2);
    expect(pull.stderr).toContain("Usage: mirabase-migrate pull mem0");
    expect(pull.stderr).toContain("mirabase-migrate pull openwebui --out <folder> --source-url <url>");
    for (const [args, message] of [
      [["pull", "openwebui", "--source-url", "http://127.0.0.1:9"], "Name the folder to save to"],
      [["pull", "openwebui", "--out", "pulled"], "Name the address of your Open WebUI"],
      [["pull", "openwebui", "--out", "pulled", "--source-url", "http://127.0.0.1:9"], "Set OPENWEBUI_API_KEY"],
    ] as const) {
      const result = await run([...args], offline());
      expect(result.status).toBe(2);
      expect(result.stderr).toContain(message);
    }
    const undo = await run(["undo"], offline());
    expect(undo.status).toBe(2);
    expect(undo.stderr).toContain("Name the state file of the import to undo");
  });

  test("commands refuse flags they do not read", async () => {
    const before = readdirSync(dir);
    const cases: [string[], string][] = [
      [["mem0", "mem0-array.json", "--space-prefix", "mem0:"], "--space-prefix applies with --space-per-user only."],
      [["mem0", "mem0-array.json", "--out", "out.jsonl"], "`pull mem0` and `pull openwebui`"],
      [["mem0", "mem0-array.json", "--source-url", "http://127.0.0.1:4010"], "pull mem0"],
      [["undo", "--state", "missing.json", "--yes"], "use --apply"],
      [["undo", "--state", "missing.json", "--space", "spc_x"], "--space does not apply to undo."],
      [["pull", "mem0", "--apply"], "--apply does not apply to pull."],
      [["pull", "mem0", "--space", "spc_x"], "--space does not apply to pull."],
    ];
    for (const [args, message] of cases) {
      const result = await run(args, offline());
      expect(result.status).toBe(2);
      expect(result.stdout).toBe("");
      expect(result.stderr).toContain(message);
    }
    // A --json error stays JSON, as the README promises for every command.
    const json = await run(["pull", "mem0", "--out", "out.jsonl", "--json"], offline());
    expect(json.status).toBe(2);
    expect(json.stderr).toBe("");
    expect(JSON.parse(json.stdout).error.message).toContain("--json does not apply to pull.");
    const sourced = await run(["pull", "mem0", "--out", "out.jsonl", "--source-url", "http://127.0.0.1:9"], offline());
    expect(sourced.status).toBe(2);
    expect(sourced.stderr).toContain("Set MEM0_API_KEY");
    expect(requests).toEqual([]);
    expect(readdirSync(dir)).toEqual(before);
  });

  test.each(["--state", "--space", "--space-prefix", "--api-url"])("%s rejects blank values and help flags before writing", async (flag) => {
    const before = readdirSync(dir);
    for (const value of ["", " \t ", "-h", "--help", "--version", "-v"]) {
      const result = await run(["mem0", "mem0-array.json", "--apply", flag, value], env());
      expect(result.status).toBe(2);
      expect(result.stderr).toContain(`${flag} needs a value`);
      expect(requests).toEqual([]);
      expect(readdirSync(dir)).toEqual(before);
    }
  });

  test("--flag=value is the same as --flag value", async () => {
    const result = await run(["mem0", "mem0-list.json", "--space-per-user", "--space-prefix=mem0:", "--show=2"], offline());
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("Into: 3 Spaces, one per user (`mem0:<user>`)");
    expect(result.stdout).toContain("First items:");
    expect((await run(["mem0", "mem0-list.json", "--apply=yes"], offline())).stderr).toContain("--apply takes no value");
  });

  test("a state path may start with a single dash and contain spaces", async () => {
    const file = "-history 1.json";
    const result = await run(["mem0", "mem0-array.json", "--apply", "--state", file], env());
    expect(result.status).toBe(0);
    expect(readState(join(dir, file)).size).toBe(2);
  });

  test("without --apply it prints the plan, sends nothing and needs no key", async () => {
    const { stdout: out } = await run(["mem0", join(dir, "mem0-list.json")], offline());
    expect(out).toContain("Read 7 records from 1 input (Mem0):");
    expect(out).toContain("  4 memories\n");
    expect(out).toContain("3 users: nora (2), omar (1), agent:helpdesk (1)");
    expect(out).toContain("Into: the default Space of https://api.mirabase.io");
    expect(out).toContain("expired in the source: 1");
    expect(out).toContain("replaced by a newer memory in the source: 1");
    expect(out).toContain("About 8 write requests (4 items, 4 provenance updates).");
    expect(out).toContain("On Mirabase Cloud's free plan (60 writes a minute) this takes about 1 minute.");
    expect(out).toContain("--space-per-user");
    expect(out).toContain("Nothing was sent. Add --apply to import.");
    expect(requests).toEqual([]);
    expect(existsSync(join(dir, "mem0-list.json.mirabase-import.state"))).toBe(false);
  });

  test.each([
    ["an empty list", []],
    ["a list whose only row has no text", [{ id: "m1", user_id: "nora" }]],
  ])("a plan with nothing to write from %s stops without a key or a state file", async (_label, records) => {
    const file = "empty.json";
    writeFileSync(join(dir, file), JSON.stringify(records));
    const before = readdirSync(dir);

    const planned = await run(["mem0", file], offline());
    expect(planned.status).toBe(0);
    expect(planned.stdout).not.toContain("free plan");
    expect(planned.stdout).not.toContain("Add --apply to import.");
    expect(planned.stdout.trimEnd().split("\n").at(-1)).toMatch(/^(Nothing to import: every record was left out \(see above\)\.|The export holds no records\.)$/);

    const applied = await run(["mem0", file, "--apply"], offline());
    expect(applied.status).toBe(0);
    expect(applied.stdout).not.toContain("free plan");
    expect(applied.stdout).not.toContain("Add --apply to import.");
    expect(applied.stdout).not.toContain("Imported into Mirabase");
    expect(requests).toEqual([]);
    expect(readdirSync(dir)).toEqual(before);

    const json = await run(["mem0", file, "--json", "--apply"], offline());
    expect(json.status).toBe(0);
    const parsed = JSON.parse(json.stdout) as { applied: boolean; summary: { total: number } };
    expect(parsed.applied).toBe(false);
    expect(parsed.summary.total).toBe(0);
    expect(requests).toEqual([]);
    expect(readdirSync(dir)).toEqual(before);
  });

  test("a self-hosted engine is not told about Mirabase Cloud's limits", async () => {
    const { stdout: out } = await run(["mem0", "mem0-array.json"], { ...offline(), MIRABASE_API_URL: "http://127.0.0.1:4010" });
    expect(out).toContain("About 3 write requests (2 items, 1 provenance update).");
    expect(out).not.toContain("free plan");
  });

  test("--dry-run never writes, with --yes or without", async () => {
    const result = await run(["mem0", "mem0-array.json", "--dry-run", "--yes"], env());
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("Nothing was sent.");
    expect(requests).toEqual([]);
    expect(existsSync(join(dir, "mem0-array.json.mirabase-import.state"))).toBe(false);
  });

  test("a glob run again passes over the import's own log", async () => {
    const first = await run(["mem0", "mem0-a*.json", "--apply"], env());
    expect(first.status).toBe(0);
    expect(existsSync(join(dir, "mem0-array.json.mirabase-import.state"))).toBe(true);
    const again = await run(["mem0", "mem0-a*", "--apply"], env());
    expect(again.status).toBe(0);
    expect(again.stderr).toContain("Passed over mem0-array.json.mirabase-import.state: it is an import log, not an export.");
    expect(again.stdout).toContain("already imported 2");
  });

  test("the source is detected when it is not named", async () => {
    const result = await run(["mem0-list.json"], offline());
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("Detected: Mem0 memory list.");
    expect(result.stdout).toContain("4 memories");
    write("notes.json", '{"hello":"world"}');
    const unknown = await run(["notes.json"], offline());
    expect(unknown.status).toBe(2);
    expect(unknown.stderr).toContain("the format was not recognised");
    expect(unknown.stderr).toContain("generic");
  });

  test("langmem is an alias of langgraph", async () => {
    const result = await run(["langmem", "langgraph-search.json"], offline());
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("Read 3 records from 1 input (LangGraph):");
    expect(result.stdout).toContain("2 memories");
    expect(result.stdout).toContain("1 file");
    expect((await run(["--help"], offline())).stdout).toContain("langgraph (or langmem)");
    const inherited = await run(["constructor", "mem0-array.json"], offline());
    expect(inherited.status).toBe(2);
    expect(inherited.stderr).toContain("Unknown source: constructor");
  });

  const write = (name: string, body: string) => writeFileSync(join(dir, name), body);

  test("a named source that refuses a file says which source it looks like", async () => {
    const result = await run(["zep", "mem0-list.json"], offline());
    expect(result.status).toBe(2);
    expect(result.stderr).toContain("This looks like a Mem0 memory list export. Try: mirabase-migrate mem0 mem0-list.json");
  });

  test("a glob the shell did not expand is matched against the folder", async () => {
    write("part-1.json", JSON.stringify([{ id: "p1", memory: "Likes tea", user_id: "nora" }]));
    write("part-2.json", JSON.stringify([{ id: "p2", memory: "Lives in Oslo", user_id: "nora" }]));
    const result = await run(["mem0", "part-*.json"], offline());
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("from 2 inputs");
    expect(result.stdout).toContain("2 memories");
    expect((await run(["mem0", "nothing-*.json"], offline())).stderr).toContain("nothing-*.json: no file matches.");
  });

  test("a folder is refused by a source that reads files", async () => {
    const result = await run(["mem0", "."], offline());
    expect(result.status).toBe(2);
    expect(result.stderr).toContain("is a folder. This source reads files; name them, or use *.json.");
  });

  test("--json prints errors as JSON on stdout", async () => {
    const result = await run(["mem0", "missing.json", "--json"], offline());
    expect(result.status).toBe(2);
    expect(JSON.parse(result.stdout)).toEqual({ error: { message: expect.stringContaining("missing.json") } });
    expect(result.stderr).toBe("");
  });

  test("--apply without a key says where to get one", async () => {
    const result = await run(["mem0", "mem0-array.json", "--apply"], offline());
    expect(result.status).toBe(2);
    expect(result.stderr).toContain("Set MIRABASE_API_KEY. Create a key at https://console.mirabase.io (Mirabase Cloud), or use your self-hosted key with --api-url.");
  });

  test("--apply sends nothing when the state directory is missing", async () => {
    const state = join(dir, "missing", "state.json");
    const result = await run(["mem0", join(dir, "mem0-array.json"), "--apply", "--state", state], env());
    expect(result.status).toBe(2);
    expect(result.stderr).toContain("missing");
    expect(requests).toEqual([]);
  });

  test.each([
    ["invalid UTF-8", Buffer.from('{"version":1,"done":["migrate-mem0-\xff"]}', "latin1")],
    ["invalid JSON", Buffer.from('{"version":1,"done":[Q7PRIVATE]}')],
  ] as const)("--apply preserves state with %s and reports only the path and problem", async (_, bytes) => {
    const state = join(dir, "progress.json");
    writeFileSync(state, bytes);
    const result = await run(["mem0", join(dir, "mem0-array.json"), "--apply", "--state", state], env());
    expect(result.status).toBe(2);
    expect(result.stderr).toContain("progress.json");
    expect(result.stderr).not.toContain("Q7PRIVATE");
    expect(readFileSync(state)).toEqual(bytes);
    expect(requests).toEqual([]);
  });

  test("--apply refuses foreign or damaged state without replacing it or sending data", async () => {
    const state = join(dir, "state.json");
    for (const data of [{ version: 1, done: [], results: [] }, { version: 2, done: [] }, { version: 1, done: ["a", null] }]) {
      writeFileSync(state, JSON.stringify(data));
      const result = await run(["mem0", join(dir, "mem0-array.json"), "--apply", "--state", state], env());
      expect(result.status).toBe(2);
      expect(readFileSync(state, "utf8")).toBe(JSON.stringify(data));
      expect(requests).toEqual([]);
    }
  });

  test("--apply writes through the SDK with idempotency keys and provenance, verifies, and a second run sends nothing", async () => {
    const file = join(dir, "mem0-array.json");
    const first = JSON.parse((await run(["mem0", file, "--apply", "--json"], env())).stdout);
    expect(first.report).toMatchObject({ written: 2, alreadyDone: 0, failed: [], verification: { memories: { checked: 1, matched: 1 }, entries: { checked: 1, matched: 1 } } });
    const writes = posts();
    expect(writes.map((request) => `${request.method} ${request.path.replace(/ent_\d+/u, "ent_N")}`)).toEqual(["POST /v2/memories", "PATCH /v2/entries/ent_N", "POST /v2/spaces/spc_default/ingest"]);
    expect(writes.every((request) => request.key === "Bearer mb_test_local_only")).toBe(true);
    expect(writes.filter((request) => request.method === "POST").map((request) => request.idempotency)).toEqual([expect.stringMatching(/^migrate-mem0-[0-9a-f]{40}$/u), expect.stringMatching(/^migrate-mem0-[0-9a-f]{40}$/u)]);
    expect(writes[0]?.body).toEqual({ scope: "project", kind: "decision", text: "Likes oolong tea", space_id: "spc_default" });
    expect(writes[1]?.body).toEqual({ metadata_patch: { imported_from: "mem0", source_id: "a1", source_owner: "nora", source_created_at: "2026-02-01T00:00:00.000Z" }, occurred_at: "2026-02-01T00:00:00.000Z" });
    expect(writes[2]?.body).toMatchObject({ kind: "text", occurred_at: "2026-02-03T10:00:00.000Z", redact_secrets: true, metadata: { imported_from: "mem0", source_id: "a3" } });

    requests.length = 0;
    const second = JSON.parse((await run(["mem0", file, "--apply", "--json"], env())).stdout);
    expect(second.report).toMatchObject({ written: 0, alreadyDone: 2, failed: [] });
    expect(posts()).toEqual([]);
  });

  test("the summary reconciles what was read, and names the state file and the undo command", async () => {
    write("rows.json", JSON.stringify([{ id: "r1", memory: "Likes tea", user_id: "nora" }, { id: "r2", memory: "  ", user_id: "nora" }]));
    const result = await run(["mem0", "rows.json", "--apply"], env());
    expect(result.status).toBe(0);
    expect(result.stdout).toContain(`Imported into Mirabase (${env().MIRABASE_API_URL})`);
    expect(result.stdout).toContain("Read 2 · written 1 · updated 0 · already imported 0 · left out 1 · failed 0");
    expect(result.stdout).toContain("Spaces: default (1)");
    expect(result.stdout).toContain("Verified: 1 of 1 sampled memories and 0 of 0 sampled Entries read back from Mirabase.");
    expect(result.stdout).toContain("State: rows.json.mirabase-import.state. Run the same command again to continue, or after the source has grown.");
    expect(result.stdout).toContain("Undo: mirabase-migrate undo --state rows.json.mirabase-import.state");
  });

  test("a second destination with the same state file is refused", async () => {
    const file = join(dir, "mem0-array.json");
    expect((await run(["mem0", file, "--apply"], env())).status).toBe(0);
    requests.length = 0;
    const other = await run(["mem0", file, "--apply", "--space", "spc_other"], env());
    expect(other.status).toBe(2);
    expect(other.stderr).toContain("This import was recorded for");
    expect(other.stderr).toContain("(space:spc_other)");
    expect(requests).toEqual([]);
  });

  test("undo lists what it would take out, and takes it out with --apply", async () => {
    const file = join(dir, "mem0-array.json");
    await run(["mem0", file, "--apply"], env());
    requests.length = 0;
    const state = `${file}.mirabase-import.state`;
    const dry = await run(["undo", "--state", state], env());
    expect(dry.stdout).toContain("1 memory would be forgotten (restorable), 1 Entry moved to the trash.");
    expect(requests).toEqual([]);
    // undo reads --json and --api-url; they must survive the unused-flag check.
    const json = await run(["undo", "--state", state, "--json", "--api-url", "http://127.0.0.1:9"], env());
    expect(JSON.parse(json.stdout)).toMatchObject({ applied: false, memories: 1, entries: 1 });
    expect(requests).toEqual([]);
    const done = await run(["undo", "--state", state, "--apply"], env());
    expect(done.stdout).toContain("Forgot 1 memory and moved 1 Entry to the trash.");
    expect(requests.map((request) => request.method)).toEqual(["DELETE", "DELETE"]);
  });

  test.each([
    ["invalid UTF-8", Buffer.from('[{"memory":"Q7PRIVATE\xff"}]', "latin1")],
    ["invalid JSON", Buffer.from('[{"memory":Q7PRIVATE}]')],
  ] as const)("a later file with %s stops the whole import without printing its contents", async (_, bytes) => {
    const first = join(dir, "first.json");
    const last = join(dir, "last.json");
    writeFileSync(first, '[{"memory":"first"}]');
    writeFileSync(last, bytes);
    const result = await run(["mem0", first, last, "--apply"], env());
    expect(result.status).toBe(2);
    expect(result.stderr).toContain("last.json");
    expect(result.stderr).not.toContain("Q7PRIVATE");
    expect(result.stdout).toBe("");
    expect(requests).toEqual([]);
    expect(existsSync(`${first}.mirabase-import.state`)).toBe(false);
  });

  test("a UTF-8 byte order mark and a literal replacement character are valid input", async () => {
    const file = join(dir, "unicode.json");
    const memory = "Tea 茶 �";
    writeFileSync(file, `﻿${JSON.stringify([{ memory }])}`);
    const result = await run(["mem0", file, "--apply", "--no-provenance"], env());
    expect(result.status).toBe(0);
    expect(posts().map((request) => request.body.text)).toEqual([memory]);
  });

  test("renaming a Zep page keeps its session and resumes from the same state", async () => {
    const file = join(dir, "page.json");
    const renamed = join(dir, "copy.json");
    const state = join(dir, "state.json");
    writeFileSync(file, JSON.stringify({ thread_id: "travel", items: [{ role: "user", content: "Window seat" }] }));
    copyFileSync(file, renamed);
    const flags = ["--apply", "--state", state, "--json"];
    const first = await run(["zep", file, ...flags], env());
    expect(first.status).toBe(0);
    expect(posts()).toMatchObject([{ body: { session_id: "zep-travel", metadata: { source_id: "zep-travel" } } }]);
    requests.length = 0;
    const retry = await run(["zep", renamed, ...flags], env());
    expect(retry.status).toBe(0);
    expect(JSON.parse(retry.stdout).report).toMatchObject({ written: 0, alreadyDone: 1, failed: [] });
    expect(posts()).toEqual([]);
  });

  test("two Letta agents with the same name stop the import before any request", async () => {
    const files = ["Team Helper", "team-helper"].map((name, index) => {
      const file = join(dir, `agent-${String(index)}.af`);
      const block = { label: "persona", value: `Private note ${String(index)}` };
      writeFileSync(file, JSON.stringify({ agents: [{ name, core_memory: [block] }] }));
      return file;
    });
    const state = join(dir, "progress.json");
    for (const flags of [[], ["--apply"]]) {
      const result = await run(["letta", ...files, "--state", state, ...flags], env());
      expect(result.status).toBe(2);
      expect(result.stderr).toContain("Two agents are both named team-helper. Pass each file separately with --name <id>.");
      expect(result.stderr).not.toContain("Private note");
    }
    expect(requests).toEqual([]);
    expect(existsSync(state)).toBe(false);
  });

  test("markdown-vault fixture works with markdown, obsidian alias, auto-detection, and natural wrong-source hint", async () => {
    const vault = fileURLToPath(new URL("./fixtures/markdown-vault", import.meta.url));
    for (const sourceArg of ["markdown", "obsidian"]) {
      const explicit = await run([sourceArg, vault], offline());
      expect(explicit.status).toBe(0);
      expect(explicit.stdout).toContain("Read 5 records from 1 input (Markdown):");
      expect(explicit.stdout).toContain("  2 files\n");
      // Each hidden folder is counted once, under a label that says folders.
      expect(explicit.stdout).toContain("\n    hidden folders (.obsidian, .trash, …): 2\n");
      expect(explicit.stdout).toContain("files that are not UTF-8 text: 1");
      expect(explicit.stdout).not.toContain("Deleted Draft");
      expect(explicit.stdout).toContain("Nothing was sent. Add --apply to import.");
    }

    const usage = await run(["--help"], offline());
    expect(usage.stdout).toContain("markdown (or obsidian)");

    const wrong = await run(["mem0", vault], offline());
    expect(wrong.status).toBe(2);
    expect(wrong.stderr).toContain(`This looks like an Obsidian vault. Try: mirabase-migrate markdown ${vault}`);

    const lettaBackup = fileURLToPath(new URL("./fixtures/letta-backup", import.meta.url));
    const wrongBackup = await run(["mem0", lettaBackup], offline());
    expect(wrongBackup.status).toBe(2);
    expect(wrongBackup.stderr).toContain(`This looks like a Letta agent backup. Try: mirabase-migrate letta ${lettaBackup}`);

    const detected = await run([`${vault}/`, "--json"], offline());
    expect(detected.status).toBe(0);
    const parsed = JSON.parse(detected.stdout);
    expect(parsed.detected).toBe("Obsidian vault");
    expect(parsed.summary.source).toBe("markdown");
    expect(parsed.summary.byType.file).toBe(2);
    expect(parsed.summary.skipped).toEqual([
      { reason: "hidden_folder", count: 2 },
      { reason: "not_text", count: 1 },
    ]);
    expect(requests).toEqual([]);
  });

  test.each(["generic", "markdown"])("reverting a file under %s sends a fresh idempotency key", async (source) => {
    const notes = join(dir, "Notes");
    mkdirSync(notes);
    const file = join(notes, "a.md");
    const original = "# Original note\n";
    const edited = "# Edited note\n";
    const args = [source, notes, "--apply", "--json"];
    const keys: (string | undefined)[] = [];
    for (const text of [original, edited, original]) {
      writeFileSync(file, text);
      requests.length = 0;
      const result = await run(args, env());
      expect(result.status).toBe(0);
      expect(JSON.parse(result.stdout).report).toMatchObject({ written: 1, alreadyDone: 0, failed: [] });
      const writes = posts();
      expect(writes).toHaveLength(1);
      expect(writes[0]?.method).toBe("PUT");
      expect(writes[0]?.idempotency).toMatch(/^migrate-[a-z]+-[0-9a-f]{40}$/u);
      keys.push(writes[0]?.idempotency);
      expect(new Set(keys).size).toBe(keys.length);
      expect([...fileContents.values()]).toEqual([text]);
    }
    requests.length = 0;
    const rerun = await run(args, env());
    expect(rerun.status).toBe(0);
    expect(JSON.parse(rerun.stdout).report).toMatchObject({ written: 0, alreadyDone: 1, failed: [] });
    expect(posts()).toEqual([]);
  });

  test.each([
    ["generic", "generic", "generic", "generic"],
    ["markdown", "markdown", "markdown", "markdown"],
    ["generic", "markdown", "generic", "markdown"],
  ])("repeated edits under %s, %s, %s, %s write the latest content", async (...sources) => {
    const notes = join(dir, "Notes");
    mkdirSync(notes);
    const file = join(notes, "a.md");
    const original = "# Original note\n";
    const edited = "# Edited note\n";
    const state = `${notes}.mirabase-import.state`;
    const keys: (string | undefined)[] = [];
    let previousDigest: string | undefined;
    for (const [index, text] of [original, edited, original, edited].entries()) {
      writeFileSync(file, text);
      requests.length = 0;
      const source = sources[index] as string;
      const result = await run([source, notes, "--apply", "--json"], env());
      expect(result.status).toBe(0);
      expect(JSON.parse(result.stdout).report).toMatchObject({ written: 1, alreadyDone: 0, failed: [] });
      const writes = posts();
      expect(writes).toHaveLength(1);
      expect(writes[0]?.method).toBe("PUT");
      expect([...fileContents.values()]).toEqual([text]);
      const record = [...StateLog.read(state).records()].at(-1);
      // The fourth write must count all three earlier records, even across sources.
      expect(writes[0]?.idempotency).toBe(idempotencyKeyOf(source, record?.k ?? "", digestOf(text), undefined, previousDigest, index));
      previousDigest = record?.d;
      keys.push(writes[0]?.idempotency);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });

  test.each(["generic", "markdown"])("a full undo followed by re-import as %s restores the file", async (source) => {
    const notes = join(dir, "Notes");
    mkdirSync(notes);
    const text = "# Original note\n";
    writeFileSync(join(notes, "a.md"), text);
    const state = `${notes}.mirabase-import.state`;
    const args = [source, notes, "--apply", "--json"];
    const first = await run(args, env());
    expect(first.status).toBe(0);
    expect(JSON.parse(first.stdout).report).toMatchObject({ written: 1, failed: [] });
    const key = posts()[0]?.idempotency;
    const records = [...StateLog.read(state).records()];
    expect(records).toHaveLength(1);
    expect(records[0]?.e).toBeDefined();
    const entryPath = `/v2/entries/${records[0]?.e}`;

    requests.length = 0;
    const undo = await run(["undo", "--state", state, "--apply", "--json"], env());
    expect(undo.status).toBe(0);
    expect(JSON.parse(undo.stdout).report).toMatchObject({ deleted: 1, failed: [] });
    expect([...deleted]).toEqual([entryPath]);
    expect([...StateLog.read(state).records()]).toEqual([]);

    requests.length = 0;
    const restored = await run(args, env());
    expect(restored.status).toBe(0);
    expect(JSON.parse(restored.stdout).report).toMatchObject({ written: 1, alreadyDone: 0, failed: [] });
    expect(posts()).toHaveLength(1);
    expect([...deleted]).toEqual([]);
    expect([...fileContents.values()]).toEqual([text]);
    expect(posts()[0]?.idempotency).not.toBe(key);
    expect([...StateLog.read(state).records()]).toHaveLength(1);
  });

  test.each(["generic", "markdown"])("a failed file write under %s keeps its key on retry", async (source) => {
    const notes = join(dir, "Notes");
    mkdirSync(notes);
    const file = join(notes, "a.md");
    const state = `${notes}.mirabase-import.state`;
    const args = [source, notes, "--apply", "--json"];
    const keys: (string | undefined)[] = [];
    for (const text of ["# Original note\n", "# Edited note\n"]) {
      writeFileSync(file, text);
      const previous = existsSync(state) ? readFileSync(state, "utf8").trim().split("\n").slice(1) : [];
      requests.length = 0;
      refuseFileWrite = true;
      const failed = await run(args, env());
      expect(failed.status).toBe(1);
      expect(JSON.parse(failed.stdout).report).toMatchObject({ written: 0, stopped: expect.any(String) });
      expect(posts()).toHaveLength(1);
      const key = posts()[0]?.idempotency;
      expect(key).toMatch(/^migrate-[a-z]+-[0-9a-f]{40}$/u);
      expect(readFileSync(state, "utf8").trim().split("\n").slice(1)).toEqual(previous);

      requests.length = 0;
      refuseFileWrite = false;
      const retried = await run(args, env());
      expect(retried.status).toBe(0);
      expect(JSON.parse(retried.stdout).report).toMatchObject({ written: 1, failed: [] });
      expect(posts()).toHaveLength(1);
      expect(posts()[0]?.idempotency).toBe(key);
      expect([...fileContents.values()]).toEqual([text]);
      keys.push(key);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });

  test.each(["generic", "markdown"])("an interrupted undo restores the first file when re-imported as %s", async (source) => {
    const notes = join(dir, "Notes");
    mkdirSync(notes);
    writeFileSync(join(notes, "a.md"), "# Note A\n");
    writeFileSync(join(notes, "b.md"), "# Note B\n");
    const state = `${notes}.mirabase-import.state`;
    const first = await run(["generic", notes, "--apply", "--json"], env());
    expect(first.status).toBe(0);
    expect(JSON.parse(first.stdout).report).toMatchObject({ written: 2, failed: [] });
    const edited = "# Edited note A\n";
    writeFileSync(join(notes, "a.md"), edited);
    const edit = await run(["markdown", notes, "--apply", "--json"], env());
    expect(edit.status).toBe(0);
    expect(JSON.parse(edit.stdout).report).toMatchObject({ written: 1, alreadyDone: 1, failed: [] });
    const before = [...StateLog.read(state).records()];
    expect(before).toHaveLength(3);
    const a = before.filter((record) => record.sid === "a.md");
    const b = before.filter((record) => record.sid === "b.md");
    expect(a).toHaveLength(2);
    expect(b).toHaveLength(1);
    expect(a[0]?.e).toBeDefined();
    expect(a[1]?.e).toBe(a[0]?.e);
    expect(b[0]?.e).toBeDefined();
    expect(b[0]?.e).not.toBe(a[0]?.e);
    const aPath = `/v2/entries/${a[0]?.e}`;
    const bPath = `/v2/entries/${b[0]?.e}`;

    requests.length = 0;
    failSecondEntryDelete = true;
    const undo = await run(["undo", "--state", state, "--apply", "--json"], env());
    expect(undo.status).toBe(1);
    expect(JSON.parse(undo.stdout).report).toMatchObject({ deleted: 1, failed: [{ key: b[0]?.k, message: expect.any(String) }], stopped: expect.any(String) });
    expect(requests.filter((request) => request.method === "DELETE").map((request) => request.path)).toEqual([aPath, bPath]);
    expect([...deleted]).toEqual([aPath]);
    expect([...StateLog.read(state).records()]).toEqual(b);

    requests.length = 0;
    const restored = await run([source, notes, "--apply", "--json"], env());
    expect(restored.status).toBe(0);
    expect(JSON.parse(restored.stdout).report).toMatchObject({ written: 1, alreadyDone: 1, failed: [] });
    expect(posts()).toHaveLength(1);
    expect(posts()[0]).toMatchObject({ method: "PUT", body: edited });
    expect(new URL(posts()[0]?.path ?? "", "http://127.0.0.1").searchParams.get("path")).toMatch(/\/a\.md$/u);
    expect([...deleted]).toEqual([]);
    expect([...StateLog.read(state).records()]).toHaveLength(2);
  });

  test("memos-general and memos-flat fixtures auto-detect, count deleted separately from archived, and note left-behind fields", async () => {
    const general = fileURLToPath(new URL("./fixtures/memos-general.json", import.meta.url));
    const dryRun = await run([general], offline());
    expect(dryRun.status).toBe(0);
    expect(dryRun.stdout).toContain("Detected: MemOS textual memory.");
    expect(dryRun.stdout).toContain("Read 5 records from 1 input (MemOS):");
    expect(dryRun.stdout).toContain("archived in the source: 1");
    expect(dryRun.stdout).toContain("deleted in the source: 1");
    expect(dryRun.stdout).toContain("Left behind from MemOS records: vectors, embeddings, history and sources");

    const flat = fileURLToPath(new URL("./fixtures/memos-flat.json", import.meta.url));
    const flatJson = await run([flat, "--json"], offline());
    expect(flatJson.status).toBe(0);
    const parsed = JSON.parse(flatJson.stdout);
    expect(parsed.summary.source).toBe("memos");
    expect(parsed.summary.byType.memory).toBe(2);
    expect(parsed.summary.skipped).toEqual([
      { reason: "archived", count: 1 },
      { reason: "deleted", count: 1 },
    ]);
    expect(requests).toEqual([]);
  });

  test("folder imports stay idempotent both ways between generic and markdown (including colliding names), write only edited notes, and ignore .trash additions", async () => {
    const notes = join(dir, "Notes");
    mkdirSync(join(notes, "sub"), { recursive: true });
    writeFileSync(join(notes, "a.md"), "# Note A\n");
    writeFileSync(join(notes, "sub", "b.md"), "# Note B\n");
    writeFileSync(join(notes, "c.txt"), "Plain text note\n");
    writeFileSync(join(notes, "a b.md"), "# Space name\n");
    writeFileSync(join(notes, "a-b.md"), "# Dash name\n");

    // 1. Import as generic (5 files, including colliding pair a b.md + a-b.md).
    const first = await run(["generic", notes, "--apply", "--json"], env());
    expect(first.status).toBe(0);
    expect(JSON.parse(first.stdout).report).toMatchObject({ written: 5, updated: 0, alreadyDone: 0, failed: [] });
    expect(posts()).toHaveLength(5);

    // 2. Re-running without a source (auto-detected as markdown) writes nothing, including the renamed collision file.
    requests.length = 0;
    const rerun = await run([notes, "--apply", "--json"], env());
    expect(rerun.status).toBe(0);
    const rerunJson = JSON.parse(rerun.stdout);
    expect(rerunJson.summary.source).toBe("markdown");
    expect(rerunJson.report).toMatchObject({ written: 0, updated: 0, alreadyDone: 5, failed: [] });
    expect(posts()).toEqual([]);
    expect(readState(`${notes}.mirabase-import.state`).size).toBe(5);

    // 3. Editing one note writes only that file, and switching back to generic writes nothing.
    requests.length = 0;
    writeFileSync(join(notes, "a.md"), "# Note A (updated)\n");
    const edited = await run([notes, "--apply", "--json"], env());
    expect(edited.status).toBe(0);
    expect(JSON.parse(edited.stdout).report).toMatchObject({ written: 1, updated: 0, alreadyDone: 4, failed: [] });
    expect(posts()).toHaveLength(1);

    requests.length = 0;
    const backToGeneric = await run(["generic", notes, "--apply", "--json"], env());
    expect(backToGeneric.status).toBe(0);
    expect(JSON.parse(backToGeneric.stdout).report).toMatchObject({ written: 0, updated: 0, alreadyDone: 5, failed: [] });
    expect(posts()).toEqual([]);

    // 3b. Reverting the edited note back to its original text writes it once (not masked by the older generic record), then 0 on re-run under either source.
    requests.length = 0;
    writeFileSync(join(notes, "a.md"), "# Note A\n");
    const revertedAsGeneric = await run(["generic", notes, "--apply", "--json"], env());
    expect(revertedAsGeneric.status).toBe(0);
    expect(JSON.parse(revertedAsGeneric.stdout).report).toMatchObject({ written: 1, updated: 0, alreadyDone: 4, failed: [] });
    expect(posts()).toHaveLength(1);

    requests.length = 0;
    const afterRevertGeneric = await run(["generic", notes, "--apply", "--json"], env());
    expect(afterRevertGeneric.status).toBe(0);
    expect(JSON.parse(afterRevertGeneric.stdout).report).toMatchObject({ written: 0, updated: 0, alreadyDone: 5, failed: [] });
    const afterRevertAuto = await run([notes, "--apply", "--json"], env());
    expect(afterRevertAuto.status).toBe(0);
    expect(JSON.parse(afterRevertAuto.stdout).report).toMatchObject({ written: 0, updated: 0, alreadyDone: 5, failed: [] });
    expect(posts()).toEqual([]);

    // 4. Adding a note under .trash/ writes nothing and counts it under hidden_folder.
    requests.length = 0;
    mkdirSync(join(notes, ".trash"), { recursive: true });
    writeFileSync(join(notes, ".trash", "discarded.md"), "# Discarded\n");
    const trashed = await run([notes, "--apply", "--json"], env());
    expect(trashed.status).toBe(0);
    const trashedJson = JSON.parse(trashed.stdout);
    expect(trashedJson.report).toMatchObject({ written: 0, updated: 0, alreadyDone: 5, failed: [] });
    expect(trashedJson.summary.skipped).toEqual([{ reason: "hidden_folder", count: 1 }]);
    expect(posts()).toEqual([]);

    // 4b. a.md was written under both sources and has a record under each; undo moves each of the 5 Entries to the trash once.
    const notesState = `${notes}.mirabase-import.state`;
    const undoDry = await run(["undo", "--state", notesState, "--json"], env());
    expect(undoDry.status).toBe(0);
    expect(JSON.parse(undoDry.stdout)).toMatchObject({ applied: false, memories: 0, entries: 5 });
    requests.length = 0;
    const undone = await run(["undo", "--state", notesState, "--apply", "--json"], env());
    expect(undone.status).toBe(0);
    expect(JSON.parse(undone.stdout).report).toMatchObject({ forgotten: 0, deleted: 5, failed: [] });
    const deletes = requests.filter((request) => request.method === "DELETE").map((request) => request.path);
    expect(deletes).toHaveLength(5);
    expect(new Set(deletes).size).toBe(5);
    expect(readState(notesState).size).toBe(0);

    // 5. Reverse direction: fresh folder imported via auto-detect (markdown), re-run as generic -> 0 writes, edit -> generic writes 1 -> auto writes 0.
    const vault = join(dir, "VaultReverse");
    mkdirSync(vault);
    writeFileSync(join(vault, "one.md"), "# One\n");
    writeFileSync(join(vault, "a b.md"), "# Space\n");
    writeFileSync(join(vault, "a-b.md"), "# Dash\n");
    requests.length = 0;
    const mdFirst = await run([vault, "--apply", "--json"], env());
    expect(mdFirst.status).toBe(0);
    expect(JSON.parse(mdFirst.stdout).summary.source).toBe("markdown");
    expect(JSON.parse(mdFirst.stdout).report).toMatchObject({ written: 3, updated: 0, alreadyDone: 0, failed: [] });

    requests.length = 0;
    const genRerun = await run(["generic", vault, "--apply", "--json"], env());
    expect(genRerun.status).toBe(0);
    expect(JSON.parse(genRerun.stdout).report).toMatchObject({ written: 0, updated: 0, alreadyDone: 3, failed: [] });
    expect(posts()).toEqual([]);
    expect(readState(`${vault}.mirabase-import.state`).size).toBe(3);

    requests.length = 0;
    writeFileSync(join(vault, "one.md"), "# One (edited)\n");
    const genEdited = await run(["generic", vault, "--apply", "--json"], env());
    expect(genEdited.status).toBe(0);
    expect(JSON.parse(genEdited.stdout).report).toMatchObject({ written: 1, updated: 0, alreadyDone: 2, failed: [] });
    expect(posts()).toHaveLength(1);

    requests.length = 0;
    const backToAuto = await run([vault, "--apply", "--json"], env());
    expect(backToAuto.status).toBe(0);
    expect(JSON.parse(backToAuto.stdout).report).toMatchObject({ written: 0, updated: 0, alreadyDone: 3, failed: [] });
    expect(posts()).toEqual([]);

    // Reverting back to the original content writes 1 under auto (markdown), then 0 on subsequent runs under either source.
    requests.length = 0;
    writeFileSync(join(vault, "one.md"), "# One\n");
    const revertedAsAuto = await run([vault, "--apply", "--json"], env());
    expect(revertedAsAuto.status).toBe(0);
    expect(JSON.parse(revertedAsAuto.stdout).report).toMatchObject({ written: 1, updated: 0, alreadyDone: 2, failed: [] });
    expect(posts()).toHaveLength(1);

    requests.length = 0;
    const afterVaultRevertAuto = await run([vault, "--apply", "--json"], env());
    expect(afterVaultRevertAuto.status).toBe(0);
    expect(JSON.parse(afterVaultRevertAuto.stdout).report).toMatchObject({ written: 0, updated: 0, alreadyDone: 3, failed: [] });
    const afterVaultRevertGeneric = await run(["generic", vault, "--apply", "--json"], env());
    expect(afterVaultRevertGeneric.status).toBe(0);
    expect(JSON.parse(afterVaultRevertGeneric.stdout).report).toMatchObject({ written: 0, updated: 0, alreadyDone: 3, failed: [] });
    expect(posts()).toEqual([]);
  });

  test("separate single-file Markdown imports from different folders write to distinct parent-named paths, including relative paths", async () => {
    const projA = join(dir, "projA");
    const projB = join(dir, "projB");
    mkdirSync(projA);
    mkdirSync(projB);
    const fileA = join(projA, "CLAUDE.md");
    const fileB = join(projB, "CLAUDE.md");
    writeFileSync(fileA, "# Project A\n");
    writeFileSync(fileB, "# Project B\n");

    const first = await run(["CLAUDE.md", "--apply", "--json"], env(), projA);
    expect(first.status).toBe(0);
    expect(JSON.parse(first.stdout).report).toMatchObject({ written: 1, alreadyDone: 0, failed: [] });
    const second = await run([fileB, "--apply", "--json"], env());
    expect(second.status).toBe(0);
    expect(JSON.parse(second.stdout).report).toMatchObject({ written: 1, alreadyDone: 0, failed: [] });

    const paths = posts().map((request) => decodeURIComponent(request.path));
    expect(paths).toEqual([
      expect.stringContaining("/imports/projA/CLAUDE.md"),
      expect.stringContaining("/imports/projB/CLAUDE.md"),
    ]);
  });

  test("several users without a placement, a missing file and an unknown source are errors that write nothing", async () => {
    const several = await run(["mem0", join(dir, "mem0-list.json"), "--apply"], env());
    expect(several.status).toBe(2);
    expect(several.stderr).toContain("different users");
    const missing = await run(["mem0", join(dir, "nope.json")], env());
    expect(missing.status).toBe(2);
    expect(missing.stderr).toContain("nope.json: no such file.");
    expect((await run(["notion", join(dir, "mem0-list.json")], env())).stderr).toContain("Unknown source: notion.");
    expect(posts()).toEqual([]);
  });
});
