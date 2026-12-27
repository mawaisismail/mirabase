import assert from "node:assert/strict";
import { test } from "node:test";

import { Mirabase } from "@mirabase/sdk";
import { evaluateQuestions } from "./promptfooconfig.ts";
import { checkPack, contextProvider } from "./provider.ts";
import questions from "./questions.json" with { type: "json" };
import { report, runQuestions, selectQuestions } from "./run.ts";

const date = questions.find(({ id }) => id === "dev-01")!;
const fee = questions.find(({ id }) => id === "dev-06")!;
const lantern = { path: "/lantern/calendar.md", version_id: "v2", text: "Meet on 15 March in Room Willow." };
const harbor = { path: "/harbor/calendar.md", version_id: "h1", text: "Meet on 8 March in Room Indigo." };
const versions = new Map([[lantern.path, "v2"], [harbor.path, "h1"]]);
const pack = { items: [lantern, harbor], tokens_used: 120, budget_tokens: 2000, partial: false };

test("only current evidence from the expected file can answer a question", () => {
  assert.equal(checkPack(pack, date, versions), undefined);
  const swapped = [{ ...lantern, text: "Room Willow" }, { ...harbor, text: "15 March" }];
  assert.match(checkPack({ ...pack, items: swapped }, date, versions) ?? "", /15 March/);
  const historical = { ...lantern, is_current_version: false as const };
  assert.ok(checkPack({ ...pack, items: [historical] }, date, versions));
  const wrongVersion = { ...lantern, version_id: "v1" };
  assert.match(checkPack({ ...pack, items: [wrongVersion] }, date, versions) ?? "", /Unexpected source/);
});

test("flagged evidence alone cannot establish the expected fact", () => {
  for (const type of ["stale", "superseded", "conflict"] as const) {
    const flagged = { ...lantern, flags: [{ type }] };
    assert.ok(checkPack({ ...pack, items: [flagged, harbor] }, date, versions), type);
  }
});

test("a longer number, name or kit ID cannot satisfy a shorter fact", () => {
  for (const [id, text] of [
    ["held-out-02", "The lab accepts up to 124 students."],
    ["held-out-03", "The loan kit identifier is LT-420."],
    ["dev-04", "The coordinator is Ivory."],
  ]) {
    const question = questions.find((q) => q.id === id);
    assert.ok(question?.expect);
    const item = { ...lantern, path: question.expect.path, text };
    const current = new Map([[item.path, item.version_id]]);
    assert.ok(checkPack({ ...pack, items: [item] }, question, current), text);
  }
});

test("retired facts match whole phrases even when their case or spacing changes", () => {
  const withNote = (note: string) => ({ ...pack, items: [{ ...lantern, text: lantern.text + " " + note }] });
  assert.equal(checkPack(withNote("Lab on 18 March."), date, versions), undefined);
  assert.ok(checkPack(withNote("Meet on 8 MARCH."), date, versions));
  assert.ok(checkPack(withNote("Meet in Room\nIndigo."), date, versions));
});

test("rejects a stale item anywhere in the pack, except when explicitly historical", () => {
  const prior = { ...lantern, text: "Meet on 8 March.", version_id: "v1" };
  assert.ok(checkPack({ ...pack, items: [lantern, prior] }, date, versions));
  assert.ok(checkPack({ ...pack, items: [lantern, { ...prior, version_id: "v2" }] }, date, versions));
  assert.equal(checkPack({ ...pack, items: [lantern, { ...prior, is_current_version: false }] }, date, versions), undefined);
});

test("an unanswered question tolerates irrelevant hits but never invented evidence or incomplete retrieval", () => {
  assert.equal(checkPack(pack, fee, versions), undefined);
  assert.equal(checkPack({ ...pack, items: [] }, fee, versions), undefined);
  assert.ok(checkPack({ ...pack, items: [{ ...lantern, text: "Free admission" }] }, fee, versions));
  assert.ok(checkPack({ ...pack, partial: true }, fee, versions));
  assert.ok(checkPack({ ...pack, pending_processing: { entries: 1 } }, fee, versions));
  assert.ok(checkPack({ ...pack, items: [{ ...lantern, freshness: "pending_index" }] }, fee, versions));
});

test("an invented fee is still unsupported in a historical passage", () => {
  const historical = { ...lantern, is_current_version: false as const, text: "FREE\nadmission." };
  assert.match(checkPack({ ...pack, items: [lantern, historical] }, fee, versions) ?? "", /Unsupported evidence/);
});

test("an unanswerable question needs an explicit complete response", async () => {
  const mb = new Mirabase({
    baseUrl: "http://127.0.0.1:4010",
    apiKey: "test",
    fetch: async () => Response.json({ ...pack, items: [], partial: undefined }),
  });
  const [row] = await evaluateQuestions(mb, "spc_test", versions, [fee]);
  assert.equal(row.success, false);
  assert.match(row.reason, /Incomplete retrieval/);
});

test("enforces both the requested and returned token budgets, even without an answer", () => {
  assert.equal(checkPack({ ...pack, tokens_used: 2000 }, date, versions), undefined);
  assert.ok(checkPack({ ...pack, tokens_used: 2001, budget_tokens: 4000 }, date, versions));
  assert.ok(checkPack({ ...pack, tokens_used: 501, budget_tokens: 500 }, fee, versions));
  assert.ok(checkPack({ ...pack, tokens_used: -1 }, fee, versions));
  for (const budget_tokens of [0, 499, 16_001]) {
    assert.ok(checkPack({ ...pack, tokens_used: 0, budget_tokens }, fee, versions), String(budget_tokens));
  }
});

test("the provider sends only the question to the context endpoint in its test Space", async () => {
  let request: Request | undefined;
  const mb = new Mirabase({
    baseUrl: "http://127.0.0.1:4010",
    apiKey: "test",
    fetch: async (url, init) => {
      request = new Request(url, init);
      return Response.json(pack);
    },
  });
  const result = await contextProvider(mb, "spc_test").callApi(date.task);
  assert.equal(request?.method, "POST");
  assert.equal(request.url, "http://127.0.0.1:4010/v2/retrieval/context");
  assert.deepEqual(await request.json(), {
    task: date.task, space_ids: ["spc_test"], tier: "fast", render: "json", budget_tokens: 2000,
  });
  assert.ok(result.output);
  assert.deepEqual(JSON.parse(result.output), pack);
});

test("promptfoo cancellation reaches the SDK request", async () => {
  const mb = new Mirabase({
    baseUrl: "http://127.0.0.1:4010",
    apiKey: "test",
    fetch: async (_, init) => {
      init?.signal?.throwIfAborted();
      return Response.json(pack);
    },
  });
  const abortSignal = AbortSignal.abort(new Error("Evaluation cancelled"));
  await assert.rejects(contextProvider(mb, "spc_test").callApi(date.task, undefined, { abortSignal }), /Evaluation cancelled/);
});

test("promptfoo fails the run when the same fact is expected in the wrong calendar", async () => {
  const mb = new Mirabase({
    baseUrl: "http://127.0.0.1:4010",
    apiKey: "test",
    fetch: async () => Response.json(pack),
  });
  const wrong = { task: date.task, id: "control", expect: { path: harbor.path, text: "15 March" } };
  const rows = await evaluateQuestions(mb, "spc_test", versions, [date, wrong]);
  assert.deepEqual(rows.map(({ id, success }) => [id, success]), [["dev-01", true], ["control", false]]);
  assert.match(rows[1].reason, /harbor\/calendar.md/);
  assert.equal(rows[0].tokens, 120);
});

test("a failed request cannot pass an unanswerable question", async () => {
  const mb = new Mirabase({
    baseUrl: "http://127.0.0.1:4010",
    apiKey: "test",
    maxRetries: 0,
    fetch: async () => Response.json({ error: { code: "forbidden" } }, { status: 403 }),
  });
  const [row] = await evaluateQuestions(mb, "spc_test", versions, [fee]);
  assert.equal(row.success, false);
  assert.equal(row.tokens, undefined);
});

test("a typo cannot hide a question from the summary or turn off its checks", () => {
  const typo = { ...date, id: "heldout-01" };
  assert.throws(() => selectQuestions([date, typo]), /heldout-01/);
  assert.throws(() => selectQuestions([date, date], ["--dev"]), /dev-01/);
  assert.throws(() => selectQuestions([{ id: "dev-01", task: "Fee?", expect: null, invented_facts: [] }]), /dev-01/);
  assert.throws(() => selectQuestions([]), /no questions/i);
});

test("a full run needs both splits and a misspelled --dev must not run held-out questions", () => {
  const heldOut = { ...date, id: "held-out-01" };
  assert.throws(() => selectQuestions([date, heldOut], ["--dve"]), /--dev/);
  assert.throws(() => selectQuestions([date]), /held-out/);
  assert.throws(() => selectQuestions([heldOut]), /dev/);
  assert.deepEqual(selectQuestions([date], ["--dev"]), [date]);
});

test("the report keeps the two splits separate and fails the run on a single bad expectation", () => {
  const lines: string[] = [];
  const ok = { id: "dev-01", success: true, reason: "", ms: 14, tokens: 100 };
  const failed = { id: "dev-02", success: false, reason: "Wrong calendar", ms: 40, tokens: 200 };
  const other = { ...ok, id: "held-out-01", ms: 8, tokens: 70 };
  assert.equal(report([ok, failed, other], (line) => lines.push(line)), false);
  assert.ok(lines.includes("| dev | 1/2 | 150.0 | 14 / 40 |"));
  assert.ok(lines.includes("| held-out | 1/1 | 70.0 | 8 / 8 |"));
  assert.ok(lines.some((line) => line.includes("Wrong calendar")));
  assert.equal(report([ok, other], () => {}), true);
});

test("the development run leaves held-out questions alone and the full run checks all ten", async () => {
  const current = new Map<string, typeof lantern>();
  let version = 0;
  let calls = 0;
  let ready = false;
  let failures = 0;
  const mb = new Mirabase({
    baseUrl: "http://127.0.0.1:4010",
    apiKey: "test",
    fetch: async (url, init) => {
      const request = new Request(url, init);
      const path = new URL(request.url).searchParams.get("path");
      if (request.method === "PUT" && path) {
        const version_id = `version-${++version}`;
        ready = false;
        current.set(path, { path, version_id, text: await request.text() });
        return Response.json({ version_id, status: { version_id, state: "searchable" } });
      }
      if (request.url.endsWith("/processing")) {
        ready = true;
        return Response.json({ counts: { processing: 0, queued: 0, searchable: 0, ready: 5, failed: failures } });
      }
      calls++;
      return Response.json({
        ...pack, items: [...current.values()],
        ...(!ready && { pending_processing: { entries: 1 } }),
      });
    },
  });
  const dev = await runQuestions(mb, "spc_test", selectQuestions(questions, ["--dev"]));
  assert.equal(calls, 6);
  assert.ok(dev.every((row) => row.id.startsWith("dev-") && row.success));
  const all = await runQuestions(mb, "spc_test", selectQuestions(questions));
  assert.equal(new Set(all.map(({ id }) => id)).size, 10);
  assert.ok(all.every((row) => row.success));
  assert.equal(questions.filter((question) => question.expect === null).length, 2);
  failures = 1;
  await assert.rejects(runQuestions(mb, "spc_test", questions), /failed to process/);
  assert.equal(calls, 16);
});
