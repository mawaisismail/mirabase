import type { Db } from "@mirabase/database"
import { afterEach, beforeEach, expect, test } from "vitest"

import { acquireAdvisoryXactLock } from "../db/advisory-lock.js"
import { processUntilIdle } from "../ingest.js"
import { COMMITTED_FORGET_PURGE_LOCK_WAIT_MS } from "../lifecycle/purge-relational.js"
import { createApiKeyFixture, keyHeaders, type ApiKeyFixture, type SeededApiKey } from "./api-key-test-support.js"
import type { Json } from "./file-test-support.js"
import { openSharedSchema, type SharedSchema } from "../testing/concurrency.js"

// Forgetting an account memory commits the forget, which queues a background purge of the memory's entry, and then
// erases the entry in the request. Purges of one tenant take turns on a lock. The request used to give up at once when
// the lock was taken, often by its own background purge, and answer 409 for a forget that had taken effect (#516).

const TENANT = "tenant-acme"

let schema: SharedSchema
let fixture: ApiKeyFixture
let admin: SeededApiKey
/** A connection of its own, so that holding the lock does not take one of the engine's. */
let locker: Db

beforeEach(async () => {
  schema = await openSharedSchema()
  fixture = await createApiKeyFixture({ dataDir: schema.dataDir })
  admin = await fixture.seedKey({ principalId: "principal-alice", tenant: TENANT })
  locker = await schema.openUnscoped()
})

afterEach(async () => {
  await fixture.close()
  await schema.dispose()
})

function send(method: string, path: string, body?: unknown): Promise<Response> {
  return Promise.resolve(fixture.app.request(path, {
    method,
    headers: keyHeaders(admin.token, { "content-type": "application/json" }),
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  }))
}

async function saveAccountMemory(text: string): Promise<string> {
  const saved = await send("POST", "/v2/memories", { scope: "account", kind: "preference", text })
  expect(saved.status, await saved.clone().text()).toBe(201)
  await processUntilIdle(fixture.engine)
  return ((await saved.json()) as Json)["id"] as string
}

/** Holds the tenant's purge lock from another connection until the returned function is called. */
async function holdPurgeLock(): Promise<() => Promise<void>> {
  const name = (await locker.query<{ readonly name: string }>("SELECT current_schema() AS name")).rows[0]?.name
  let release = (): void => undefined
  const released = new Promise<void>((resolve) => { release = resolve })
  let locked = (): void => undefined
  const held = new Promise<void>((resolve) => { locked = resolve })
  const transaction = locker.transaction(async (tx) => {
    await acquireAdvisoryXactLock(tx, ["lifecycle-purge", name ?? "", TENANT])
    locked()
    await released
  })
  await held
  return async () => {
    release()
    await transaction
  }
}

test("a forget waits for a purge that holds the tenant's lock, then answers with its receipt", async () => {
  const id = await saveAccountMemory("I like green tea")
  const release = await holdPurgeLock()
  let settled = false
  const forget = send("DELETE", `/v2/memories/${id}`).then((response) => {
    settled = true
    return response
  })
  try {
    await new Promise((resolve) => setTimeout(resolve, 300))
    expect(settled).toBe(false)
  } finally {
    await release()
  }
  const response = await forget
  expect(response.status, await response.clone().text()).toBe(200)
  expect(await response.json()).toMatchObject({ memory_id: id, status: "forgotten", restorable: false })
  expect((await send("GET", `/v2/memories/${id}`)).status).toBe(404)
})

test("a forget that cannot get the lock in time is a retryable 409, but the memory is already gone", async () => {
  const id = await saveAccountMemory("I like black coffee")
  const release = await holdPurgeLock()
  try {
    const started = Date.now()
    const response = await send("DELETE", `/v2/memories/${id}`)
    expect(Date.now() - started).toBeGreaterThanOrEqual(COMMITTED_FORGET_PURGE_LOCK_WAIT_MS - 100)
    expect(response.status).toBe(409)
    expect(await response.json()).toMatchObject({ error: { code: "operation_in_progress", retryable: true } })
    expect((await send("GET", `/v2/memories/${id}`)).status).toBe(404)
  } finally {
    await release()
  }
  const again = await send("DELETE", `/v2/memories/${id}`)
  expect(again.status, await again.clone().text()).toBe(200)
}, 20_000)
