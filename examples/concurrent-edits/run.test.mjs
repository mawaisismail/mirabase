import assert from "node:assert/strict";
import { test } from "node:test";
import { check, checkLostEdit, runCase } from "./run.mjs";

// One versioned file. The stale writer can overwrite the winner only without If-Match.
function file() {
  let text;
  let version = 0;
  return async ({ method, headers, body }) => {
    const etag = `"v${version}"`;
    if (method === "GET") return new Response(text, { headers: { etag } });
    if (headers["if-match"] && headers["if-match"] !== etag) {
      return Response.json({ error: { code: "precondition_failed" } }, { status: 412 });
    }
    text = body;
    version++;
    return Response.json({ version_id: `v${version}` }, { status: version === 1 ? 201 : 200 });
  };
}

test("a blind overwrite loses the first accepted edit, whichever agent goes first", async () => {
  for (const seed of [0, 1]) {
    const { steps, summary } = await runCase(1, file(), seed);
    assert.equal(summary.requests, 6);
    assert.deepEqual(check(1, steps).lost, [steps[3].task]);
    assert.equal(summary.result, "lost edit");
  }
});

test("the stale writer reads again and retries once with the winner's ETag", async () => {
  const { steps, summary } = await runCase(4, file());
  assert.deepEqual(steps.map((step) => step.status), [201, 200, 200, 200, 412, 200, 200, 200]);
  assert.equal(steps[6].ifMatch, '"v2"');
  assert.equal(summary.result, "recovered");
  assert.equal(summary.retries, 1);
});

test("a correct final list cannot hide a retry that reused the refused version", async () => {
  const { steps } = await runCase(4, file());
  const [, , , winner, conflict, reread, retry] = steps;
  winner.version = "v1";
  reread.etag = conflict.ifMatch;
  retry.ifMatch = conflict.ifMatch;
  assert.equal(check(4, steps).result, "no recovery");
});

test("removing the first accepted edit is detected without altering the recorded run", async () => {
  for (const seed of [0, 1]) {
    const { steps } = await runCase(4, file(), seed);
    const original = structuredClone(steps);
    assert.deepEqual(checkLostEdit(steps), { removed: steps[3].task, result: "lost edit", passed: true });
    assert.deepEqual(steps, original);
  }
});

test("a duplicate still fails when a plain overwrite also lost a task", async () => {
  const { steps } = await runCase(1, file());
  steps.at(-1).text += steps[4].task + "\n";
  assert.deepEqual(check(1, steps), { result: "duplicate edit", lost: [steps[3].task] });
});

test("a refusal cannot excuse a duplicated retry", async () => {
  const { steps } = await runCase(4, file());
  steps.at(-1).text += steps[6].task + "\n";
  assert.equal(check(4, steps).result, "duplicate edit");
});

test("a failed request stays in the trace and is not counted as a conflict", async () => {
  const send = file();
  const { steps, summary } = await runCase(4, (request) =>
    request.headers["if-match"] ? Response.json({ error: { code: "rate_limited" } }, { status: 429 }) : send(request),
  );
  assert.equal(summary.result, "error");
  assert.equal(summary.conflicts, 0);
  assert.equal(steps.at(-1).status, 429);
});
