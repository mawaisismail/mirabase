import assert from "node:assert/strict"
import { test } from "node:test"

import { endpointKey, formatLatency, logRoute, playgroundTarget, statusTone } from "./observe/logs-model.ts"
import type { RequestLog } from "./observe/types.ts"

const LOG: RequestLog = {
  id: "log_1", created_at: "2026-12-26T10:00:00Z", method: "POST", route: "POST /v2/retrieval/context", status: 200,
  duration_ms: 120, auth: "api_key", principal_id: "prn_1", request_id: "req_1", client: "cli",
}

test("formatLatency: milliseconds below one second, two decimals from one second, one from ten", () => {
  assert.equal(formatLatency(999, "en"), "999 ms")
  assert.equal(formatLatency(1000, "en"), "1.00 s")
  assert.equal(formatLatency(1500, "en"), "1.50 s")
  assert.equal(formatLatency(9990, "en"), "9.99 s")
  assert.equal(formatLatency(10_000, "en"), "10.0 s")
})

test("formatLatency: the decimal mark is the language's", () => {
  assert.equal(formatLatency(1500, "es"), "1,50 s")
  assert.equal(formatLatency(12_340, "es"), "12,3 s")
  assert.equal(formatLatency(1500, "zh"), "1.50 s")
})

test("statusTone: one tone for each class of status", () => {
  assert.equal(statusTone(200), "ok")
  assert.equal(statusTone(302), "redirect")
  assert.equal(statusTone(404), "client")
  assert.equal(statusTone(500), "server")
})

test("endpointKey: a common route has a name, any other has none", () => {
  assert.equal(endpointKey("PUT /v2/spaces/:space_id/files"), "logs.endpoint.writeFile")
  assert.equal(endpointKey("GET /v2/unknown"), undefined)
})

test("logRoute: a short name stands for its full route, and a full route stays as it is", () => {
  assert.equal(logRoute("retrieval.context"), "POST /v2/retrieval/context")
  assert.equal(logRoute(" retrieval.search "), "POST /v2/retrieval/search")
  assert.equal(logRoute("GET /v2/entries"), "GET /v2/entries")
})

test("playgroundTarget: only a retrieval with a trace opens in Context", () => {
  assert.deepEqual(playgroundTarget({ ...LOG, trace_id: "trc_1" }), { mode: "context", trace: "trc_1" })
  assert.equal(playgroundTarget(LOG), undefined)
  assert.equal(playgroundTarget({ ...LOG, route: "GET /v2/entries", trace_id: "trc_1" }), undefined)
})
