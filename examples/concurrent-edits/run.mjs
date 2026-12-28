import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";

const tasks = { A: "- Review the release notes", B: "- Check the download link" };
const initial = "- Prepare the release";
const elapsed = (start) => Math.round(performance.now() - start);
const refused = (step) => step.status === 412 && step.code === "precondition_failed";

// Count the intended addition of each accepted write, not every line it happened to carry forward.
export function check(scenario, steps) {
  const final = steps.at(-1);
  if (final?.action !== "verify" || final.status !== 200) return { result: "error" };
  const lines = final.text.split("\n");
  const accepted = steps.filter((s) => s.task && (s.status === 200 || s.status === 201));
  const count = (task) => lines.filter((line) => line === task).length;
  const lost = accepted.map((s) => s.task).filter((task) => count(task) === 0);
  if (accepted.some((s) => count(s.task) > 1)) return { result: "duplicate edit", lost };
  if (lost.length) return { result: "lost edit", lost };

  if (scenario === 1) return { result: steps.some(refused) ? "visible conflict" : "preserved", lost };

  // A correct final list alone cannot show that the refused writer recovered.
  const [winner, conflict, reread, retry] = steps.slice(3);
  const recovered =
    steps.length === 8 && winner.action === "append" && winner.status === 200 &&
    conflict.action === "append" && refused(conflict) && conflict.ifMatch === winner.ifMatch &&
    conflict.actor !== winner.actor &&
    reread.action === "reread" && reread.actor === conflict.actor && reread.text === winner.body &&
    reread.etag !== conflict.ifMatch && reread.etag === `"${winner.version}"` &&
    retry.action === "retry" && retry.actor === conflict.actor && retry.status === 200 &&
    retry.ifMatch === reread.etag && retry.task === conflict.task &&
    Object.values(tasks).every((task) => count(task) === 1);
  return { result: recovered ? "recovered" : "no recovery", lost };
}

// Replay the successful recovery with one accepted line missing. Keep the real read intact.
export function checkLostEdit(steps) {
  const removed = steps[3].task;
  const final = steps.at(-1);
  const altered = { ...final, text: final.text.replace(removed + "\n", "") };
  const { result, lost } = check(4, [...steps.slice(0, -1), altered]);
  return { removed, result, passed: result === "lost edit" && lost.length === 1 && lost[0] === removed };
}

export async function runCase(scenario, send, seed = 0) {
  const steps = [];
  const start = performance.now();
  const [first, second] = seed % 2 === 0 ? ["A", "B"] : ["B", "A"];

  async function request(actor, action, task, base) {
    const method = task ? "PUT" : "GET";
    const headers = {};
    const step = { actor, action, method };
    steps.push(step);
    if (task) {
      headers["content-type"] = "text/markdown";
      step.task = task;
      step.body = (base?.text ?? "") + task + "\n";
      if (!base) {
        step.ifNoneMatch = "*";
        headers["if-none-match"] = step.ifNoneMatch;
      } else {
        step.base = base.etag;
        if (scenario === 4) {
          step.ifMatch = base.etag;
          headers["if-match"] = step.ifMatch;
        }
      }
    }
    const sent = performance.now();
    try {
      const response = await send({ method, headers, body: step.body });
      step.status = response.status;
      if (method === "GET" && response.ok) {
        step.text = await response.text();
        step.etag = response.headers.get("etag");
        if (!step.etag || step.status !== 200) throw new Error("invalid read or missing ETag");
      } else {
        const data = await response.json();
        if (response.ok) {
          step.version = data.version_id;
          step.previousVersion = data.previous_version_id;
          if (!step.version || step.status !== (base ? 200 : 201)) throw new Error("invalid write");
        } else {
          step.code = data.error?.code;
          step.currentVersion = data.error?.current_version_id;
          if (action !== "append" || actor !== second || !refused(step)) throw new Error("request refused");
        }
      }
      return step;
    } finally {
      step.ms = elapsed(sent);
    }
  }

  let outcome;
  try {
    await request("setup", "create", initial);
    // Both snapshots precede either edit. There are no sleeps or races between promises.
    const firstRead = await request(first, "read");
    const secondRead = await request(second, "read");
    if (firstRead.etag !== secondRead.etag || firstRead.text !== secondRead.text) throw new Error("different snapshots");
    await request(first, "append", tasks[first], firstRead);
    const write = await request(second, "append", tasks[second], secondRead);
    if (scenario === 4 && refused(write)) {
      const latest = await request(second, "reread");
      await request(second, "retry", tasks[second], latest);
    }
    await request("checker", "verify");
    outcome = check(scenario, steps);
  } catch (error) {
    steps.at(-1).error = error.constructor === Error ? error.message : error.name;
    outcome = { result: "error" };
  }
  const summary = {
    scenario, mode: scenario === 1 ? "plain PUT" : "If-Match", result: outcome.result, lost: outcome.lost?.length ?? null,
    conflicts: steps.filter(refused).length, retries: steps.filter((s) => s.action === "retry").length,
    requests: steps.length, llmTokens: 0, ms: elapsed(start),
  };
  return { summary, lost: outcome.lost, steps };
}

async function main() {
  const { values } = parseArgs({ options: { seed: { type: "string", default: "0" } } });
  const seed = Number(values.seed);
  if (!Number.isSafeInteger(seed) || seed < 0) throw new Error("Use a non-negative integer seed");
  const { MIRABASE_API_URL: address, MIRABASE_API_KEY: key } = process.env;
  if (!key || !URL.canParse(address)) throw new Error("Set MIRABASE_API_URL and MIRABASE_API_KEY from the starter");
  const url = new URL(address);
  if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) || !["http:", "https:"].includes(url.protocol)
    || url.username || url.password || url.pathname !== "/" || /[?#]/u.test(address)) {
    throw new Error("Use the local starter origin, e.g. http://127.0.0.1:4010");
  }
  const space = "ext:example-concurrent-edits";
  const endpoint = `${url.origin}/v2/spaces/${space}`;
  const send = (target, options) => fetch(target, {
    ...options, headers: { ...options.headers, authorization: `Bearer ${key}` },
    redirect: "error", signal: AbortSignal.timeout(15_000),
  });
  const id = randomUUID();
  const path = `.cache/concurrent-edits/${id}.json`;
  mkdirSync(".cache/concurrent-edits", { recursive: true });
  const commit = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  const run = { id, commit, seed, space, origin: url.origin, node: process.version, cases: [] };
  try {
    const start = performance.now();
    const setup = await send(endpoint, { method: "PUT" });
    run.setup = { method: "PUT", status: setup.status, ms: elapsed(start) };
    await setup.body?.cancel();
    if (!setup.ok) throw new Error(`Cannot ensure the example Space (HTTP ${setup.status})`);
    for (const scenario of [1, 4]) {
      const file = `/${id}/case-${scenario}.md`;
      const target = new URL(`${endpoint}/files`);
      target.searchParams.set("path", file);
      const result = await runCase(scenario, (options) => send(target, options), seed);
      run.cases.push({ file, ...result });
      const observed = result.summary.result;
      if (observed === "recovered") {
        run.selfCheck = checkLostEdit(result.steps);
        if (!run.selfCheck.passed) process.exitCode = 1;
      }
      if (observed === "error" || observed === "duplicate edit" || (scenario === 4 && observed !== "recovered")) {
        process.exitCode = 1;
      }
    }
  } finally {
    writeFileSync(path, JSON.stringify(run, null, 2) + "\n");
    console.table(run.cases.map((item) => item.summary));
    if (run.selfCheck) {
      const { removed, result, passed } = run.selfCheck;
      console.log(`Checker self-test (${passed ? "PASS" : "FAIL"}): removed "${removed}" in memory, got "${result}"`);
    }
    console.log(`Run log: ${path}`);
  }
}

if (import.meta.main) await main();
