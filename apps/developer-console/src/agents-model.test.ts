// Connected agents: the join of API key agents and MCP connections into one list (agents-model.ts) and the requests of
// each action (access-api.ts).
import assert from "node:assert/strict"
import { test } from "node:test"

import { createAccessApi, isRefused, type AccessKey, type LastRequest, type Principal, type SpaceMember } from "./access-api.ts"
import {
  accessOf, addSpaceStep, agentKeyName, agentKeyParts, agentOfConnection, agentOfKeyAgent, allowWritesPlan, buildAgents, canAllowWrites,
  disconnectPlan, finishAgents, groupBoxes, groupBySpace, keyAgentName, keysLimitSpaces, needsWriteKey, newKeyBase, olderConnections,
  otherKeys, readAgents, readOnlyPlan, reviewPlan, runSteps, sortConnections, writeSummary, type Agent, type AgentsInput,
  type ConnectedAgent,
} from "./agents-model.ts"
import type { McpConnection, Space } from "./api.ts"

const space = (id: string, name: string): Space => ({ id, name, is_default: id === "col_a", access_role: "owner", created_at: "2026-12-01T00:00:00Z" })
const SPACES = [space("col_a", "Product"), space("col_b", "Research")]

const PRINCIPALS: Principal[] = [
  { id: "prn_owner", kind: "human", roles: ["tenant_admin"], capabilities: ["knowledge:read", "knowledge:write", "knowledge:manage", "memory:confirm"], created_at: "2026-12-01T00:00:00Z" },
  { id: "prn_a", kind: "agent", roles: [], capabilities: ["knowledge:read", "knowledge:write", "memory:confirm"], created_at: "2026-12-02T00:00:00Z" },
  { id: "prn_b", kind: "agent", roles: [], capabilities: ["knowledge:read"], created_at: "2026-12-03T00:00:00Z" },
]

const key = (id: string, principal: string, extra: Partial<AccessKey>): AccessKey => ({
  id, name: id, prefix: "mb_live_abcd", capabilities: ["knowledge:read", "knowledge:write", "memory:confirm"], created_at: "2026-12-05T00:00:00Z",
  principal_id: principal, created_by: "prn_owner", ...extra,
})
const KEYS: AccessKey[] = [
  key("key_1", "prn_a", { name: "coder", allowed_space_ids: ["col_a", "col_b"], last_used_at: "2026-12-10T08:00:00Z", created_at: "2026-12-06T00:00:00Z" }),
  key("key_2", "prn_a", { name: "coder-old", allowed_space_ids: ["col_a"], revoked_at: "2026-12-06T00:00:00Z", created_at: "2026-12-04T00:00:00Z" }),
  key("key_3", "prn_b", { name: "reader", allowed_space_ids: ["col_a"], capabilities: ["knowledge:read", "knowledge:write"] }),
]

const MEMBERS: Record<string, SpaceMember[]> = {
  col_a: [
    { principal_id: "prn_owner", role: "owner", write_mode: "direct" },
    { principal_id: "prn_a", role: "editor", write_mode: "proposal" },
    { principal_id: "prn_b", role: "viewer", write_mode: "proposal" },
  ],
  col_b: [
    { principal_id: "prn_owner", role: "owner", write_mode: "direct" },
    { principal_id: "prn_a", role: "editor", write_mode: "direct" },
  ],
}

type Sent = { readonly method: string; readonly path: string; readonly body?: unknown }

/** A stand-in engine: answers the access routes from the fixtures and records every request. */
function engine(options: { readonly fail?: (sent: Sent) => boolean; readonly principals?: "refused" } = {}) {
  const sent: Sent[] = []
  const fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = new URL(String(input))
    const method = init?.method ?? "GET"
    const record: Sent = { method, path: `${url.pathname}${method === "GET" ? url.search : ""}`, ...(typeof init?.body === "string" ? { body: JSON.parse(init.body) as unknown } : {}) }
    sent.push(record)
    const error = (status: number, code: string) => new Response(JSON.stringify({ error: { code, message: `${code} at ${url.pathname}` } }), { status, headers: { "content-type": "application/json" } })
    if (options.fail?.(record) === true) return error(409, "space_busy")
    if (method !== "GET") return Response.json({})
    if (url.pathname === "/v2/principals") return options.principals === "refused" ? error(403, "api_key_required") : Response.json({ data: PRINCIPALS })
    if (url.pathname === "/v2/api-keys") return Response.json({ data: KEYS })
    if (url.pathname === "/v2/request-logs") {
      return Response.json({ data: url.searchParams.get("key_id") === "key_1" ? [{ created_at: "2026-12-10T08:00:00Z", client: "mcp", client_name: "Claude Code", client_version: "2.1.0" }] : [] })
    }
    const members = /^\/v2\/spaces\/([^/]+)\/members$/u.exec(url.pathname)
    if (members !== null) return Response.json({ data: MEMBERS[members[1]!] ?? [] })
    return error(404, "not_found")
  }
  return { sent, api: createAccessApi({ baseUrl: "https://api.test", fetch }) }
}

const writes = (sent: readonly Sent[]) => sent.filter((item) => item.method !== "GET")

test("two agent principals, three keys (one revoked) and memberships in two Spaces join into two agents", async () => {
  const { api, sent } = engine()
  const agents = buildAgents(await readAgents(api, SPACES, { isRefused }))
  assert.deepEqual(agents.map((agent) => agent.id), ["prn_b", "prn_a"], "agents only, newest first; the human is not one")
  const [reader, coder] = agents

  assert.equal(coder!.name, "coder", "the name of the newest key that is not revoked")
  assert.equal(coder!.status, "active")
  assert.deepEqual(coder!.keys.map((item) => [item.id, item.revoked_at !== undefined]), [["key_1", false], ["key_2", true]])
  assert.deepEqual(coder!.spaces, [
    { id: "col_a", name: "Product", role: "editor", write_mode: "proposal" },
    { id: "col_b", name: "Research", role: "editor", write_mode: "direct" },
  ])
  assert.equal(coder!.writes, true)
  assert.equal(coder!.review, false, "one Space still takes direct writes")
  assert.deepEqual(coder!.client, { label: "Claude Code", version: "2.1.0" })
  assert.equal(coder!.last_used_at, "2026-12-10T08:00:00Z")

  assert.equal(reader!.name, "reader")
  assert.deepEqual(reader!.spaces, [{ id: "col_a", name: "Product", role: "viewer", write_mode: "proposal" }])
  assert.deepEqual(reader!.keys[0]!.capabilities, ["knowledge:read"], "a key's capabilities are cut down to its principal's")
  assert.equal(reader!.writes, false)
  assert.equal(reader!.client, undefined, "not used yet")

  assert.deepEqual(sent.filter((item) => item.path.startsWith("/v2/request-logs")).map((item) => item.path), ["/v2/request-logs?key_id=key_1&limit=1"],
    "the last client is looked up only for keys that were used")
  assert.equal(writes(sent).length, 0)
})

test("a Space the key allows without a membership, and a membership no key allows, are both marked", () => {
  const agents = buildAgents({
    principals: PRINCIPALS, spaces: SPACES, lastRequests: new Map(),
    keys: [key("key_9", "prn_b", { allowed_space_ids: ["col_b"] })],
    members: new Map(Object.entries(MEMBERS)),
  })
  assert.deepEqual(agents[0]!.spaces, [
    { id: "col_a", name: "Product", role: "viewer", write_mode: "proposal", issue: "no_key" },
    { id: "col_b", name: "Research", issue: "not_member" },
  ])
})

test("all Spaces: a tenant-wide principal with a key that lists no Spaces", () => {
  const admin: Principal = { ...PRINCIPALS[1]!, id: "prn_c", roles: ["tenant_admin"] }
  const agents = buildAgents({ principals: [admin], spaces: SPACES, lastRequests: new Map(), members: new Map(), keys: [key("key_8", "prn_c", {})] })
  assert.equal(agents[0]!.spaces, "all")
  assert.equal(agents[0]!.writes, true)
})

test("sign-in connection keys are left to the other diagram; a Member sees only agents whose keys it issued", () => {
  const input = {
    principals: PRINCIPALS, spaces: SPACES, lastRequests: new Map(), members: new Map(Object.entries(MEMBERS)),
    keys: [...KEYS, key("key_m", "prn_b", { prefix: "mcp_oauth", name: "Claude" }), key("key_4", "prn_b", { created_by: "prn_member", name: "mine" })],
  }
  assert.ok(buildAgents(input).every((agent) => agent.keys.every((item) => item.id !== "key_m")))
  assert.deepEqual(buildAgents({ ...input, issuedBy: "prn_member" }).map((agent) => agent.id), ["prn_b"])
})

test("a key with write access keeps the current key's Spaces, not every Space the agent is a member of", () => {
  const editor: Principal = { ...PRINCIPALS[2]!, id: "prn_w", capabilities: ["knowledge:read", "knowledge:write"] }
  const both = new Map([
    ["col_a", [{ principal_id: "prn_w", role: "editor" as const, write_mode: "direct" as const }]],
    ["col_b", [{ principal_id: "prn_w", role: "editor" as const, write_mode: "direct" as const }]],
  ])
  const limited = key("key_w", "prn_w", {
    allowed_space_ids: ["col_a"], capabilities: ["knowledge:read"], metadata_scope: { team: "ops" }, expires_at: "2027-02-01T00:00:00Z",
  })
  const agent = buildAgents({ principals: [editor], spaces: SPACES, lastRequests: new Map(), members: both, keys: [limited] })[0]!
  assert.equal(needsWriteKey(agent), true)
  const base = newKeyBase(agent, true)
  assert.deepEqual(base?.allowed_space_ids, ["col_a"], "member of A and B, key limited to A: the new key starts with A only")
  assert.deepEqual(base?.capabilities, ["knowledge:read", "knowledge:write"])
  assert.deepEqual(base?.metadata_scope, { team: "ops" })
  assert.equal(base?.expires_at, "2027-02-01T00:00:00Z")

  // A current key without a Space limit: the new key has none either, as the hint says, rather than a list it never had.
  const unlimitedKey = key("key_u", "prn_w", { capabilities: ["knowledge:read"] })
  const open = buildAgents({ principals: [editor], spaces: SPACES, lastRequests: new Map(), members: both, keys: [unlimitedKey] })[0]!
  const unlimited = newKeyBase(open, true)
  assert.ok(unlimited !== undefined && !("allowed_space_ids" in unlimited), "no Space limit is kept as no Space limit")

  // A Space the page has not read (deleted, or one the console cannot see) is dropped: the form could neither show nor
  // untick it, and the engine would refuse the key. The rest keep the old key's order; nothing is added.
  const withGone = key("key_g", "prn_w", { allowed_space_ids: ["col_b", "col_gone", "col_a"], capabilities: ["knowledge:read"] })
  const gone = buildAgents({ principals: [editor], spaces: SPACES, lastRequests: new Map(), members: both, keys: [withGone] })[0]!
  assert.deepEqual(newKeyBase(gone, true)?.allowed_space_ids, ["col_b", "col_a"])
  const onlyB = new Map([["col_b", [{ principal_id: "prn_w", role: "editor" as const, write_mode: "direct" as const }]]])
  const narrow = key("key_n", "prn_w", { allowed_space_ids: ["col_gone"], capabilities: ["knowledge:read"] })
  const none = buildAgents({ principals: [editor], spaces: SPACES, lastRequests: new Map(), members: onlyB, keys: [narrow] })[0]!
  assert.deepEqual(newKeyBase(none, true)?.allowed_space_ids, [], "every Space gone: still limited (to none), never unlimited")
  const empty = key("key_e", "prn_w", { allowed_space_ids: [], capabilities: ["knowledge:read"] })
  const emptyAgent = buildAgents({ principals: [editor], spaces: SPACES, lastRequests: new Map(), members: both, keys: [empty] })[0]!
  assert.deepEqual(newKeyBase(emptyAgent, true)?.allowed_space_ids, [], "a key limited to no Space stays limited to none")
})

test("where principals cannot be read each key is one agent that can only be disconnected", async () => {
  const { api } = engine({ principals: "refused" })
  const read = await readAgents(api, SPACES, { isRefused })
  assert.equal(read.principals, undefined)
  assert.deepEqual(read.problems, [], "a refusal is the expected answer, not a problem to report")
  const agents = buildAgents(read)
  assert.deepEqual(agents.map((agent) => [agent.id, agent.manageable, agent.status]), [["key:key_1", false, "active"], ["key:key_3", false, "active"], ["key:key_2", false, "revoked"]])
  assert.deepEqual(disconnectPlan(agents[0]!), [{ kind: "revoke_key", key_id: "key_1" }])
})

test("make read-only sends exactly PATCH principal with the reduced capabilities and PUT viewer on each membership", async () => {
  const { api, sent } = engine()
  const coder = buildAgents(await readAgents(api, SPACES, { isRefused })).find((agent) => agent.id === "prn_a")!
  sent.length = 0
  assert.deepEqual(await runSteps(api, readOnlyPlan(coder), { stopOnFailure: true }), [])
  assert.deepEqual(sent, [
    { method: "PATCH", path: "/v2/principals/prn_a", body: { grant_capabilities: ["knowledge:read"] } },
    { method: "PUT", path: "/v2/spaces/col_a/members/prn_a", body: { role: "viewer" } },
    { method: "PUT", path: "/v2/spaces/col_b/members/prn_a", body: { role: "viewer" } },
  ])
})

test("allow writes grants only what the console's key holds; review changes the write mode and keeps the role", async () => {
  const { api } = engine()
  const agents = buildAgents(await readAgents(api, SPACES, { isRefused }))
  const reader = agents.find((agent) => agent.id === "prn_b")!
  assert.deepEqual(allowWritesPlan(reader, ["knowledge:read", "knowledge:write"]), [
    { kind: "member", principal_id: "prn_b", space_id: "col_a", role: "editor" },
    { kind: "capabilities", principal_id: "prn_b", capabilities: ["knowledge:read", "knowledge:write"] },
  ])
  const coder = agents.find((agent) => agent.id === "prn_a")!
  assert.deepEqual(reviewPlan(coder, true), [{ kind: "member", principal_id: "prn_a", space_id: "col_b", role: "editor", write_mode: "proposal" }])
  assert.deepEqual(reviewPlan(coder, false), [{ kind: "member", principal_id: "prn_a", space_id: "col_a", role: "editor", write_mode: "direct" }])
  assert.equal(keysLimitSpaces(coder), true)
  assert.deepEqual(addSpaceStep(reader, "col_b"), { kind: "member", principal_id: "prn_b", space_id: "col_b", role: "viewer", write_mode: "proposal" })
})

test("disconnect revokes every live key and deletes every membership; one failure is reported and the rest is done", async () => {
  const { api, sent } = engine({ fail: (item) => item.method === "DELETE" && item.path === "/v2/spaces/col_a/members/prn_a" })
  const coder = buildAgents(await readAgents(api, SPACES, { isRefused })).find((agent) => agent.id === "prn_a")!
  sent.length = 0
  const failures = await runSteps(api, disconnectPlan(coder))
  assert.deepEqual(sent.map((item) => `${item.method} ${item.path}`), [
    "DELETE /v2/api-keys/key_1", "DELETE /v2/spaces/col_a/members/prn_a", "DELETE /v2/spaces/col_b/members/prn_a",
  ], "the revoked key is not revoked again; the failure does not stop the next membership")
  assert.equal(failures.length, 1)
  assert.deepEqual(failures[0]!.step, { kind: "remove_member", principal_id: "prn_a", space_id: "col_a" })
  assert.match(failures[0]!.detail, /space_busy/u)
})

test("a new key for a tag-scoped agent with an expiring key keeps the metadata scope and the expiry", () => {
  const scoped = key("key_s", "prn_b", {
    allowed_space_ids: ["col_b"], capabilities: ["knowledge:read"], metadata_scope: { customer: ["acme"] }, expires_at: "2027-01-15T08:00:00Z",
  })
  // The agent is a member of col_a, which its key does not allow: the page offers "Issue key" for it.
  const [agent] = buildAgents({ principals: PRINCIPALS, spaces: SPACES, lastRequests: new Map(), members: new Map(Object.entries(MEMBERS)), keys: [scoped] })
  assert.ok(agent!.spaces !== "all" && agent!.spaces.some((space) => space.issue === "no_key"))
  const base = newKeyBase(agent!, false)
  assert.deepEqual(base?.metadata_scope, { customer: ["acme"] }, "the form locks the scope it is given; without it the new key would be unscoped")
  assert.equal(base?.expires_at, "2027-01-15T08:00:00Z", "the form caps the new key's expiry at this")
  assert.deepEqual(base?.capabilities, ["knowledge:read"])
  assert.deepEqual(base?.allowed_space_ids, ["col_a"], "only Spaces where the agent is a member")
})

test("read-only removes every capability that changes something, and an agent that can manage Spaces is not called read-only", () => {
  const manager: Principal = { ...PRINCIPALS[2]!, id: "prn_m", capabilities: ["knowledge:read", "knowledge:manage", "memory:candidate"] }
  const [agent] = buildAgents({
    principals: [manager], spaces: SPACES, lastRequests: new Map(), members: new Map(Object.entries(MEMBERS)),
    keys: [key("key_m", "prn_m", { allowed_space_ids: ["col_a"], capabilities: ["knowledge:read", "knowledge:manage", "memory:candidate"] })],
  })
  assert.equal(agent!.writes, true, "it can still change Spaces")
  assert.equal(agent!.review, false)
  assert.deepEqual(readOnlyPlan(agent!)[0], { kind: "capabilities", principal_id: "prn_m", capabilities: ["knowledge:read"] })
})

test("allow writes for an agent connected read-only: its keys stay read-only, so a new key with write access is needed", () => {
  const viewer: Principal = { ...PRINCIPALS[2]!, id: "prn_v", capabilities: ["knowledge:read"] }
  const scopedKey = key("key_v", "prn_v", { allowed_space_ids: ["col_a"], capabilities: ["knowledge:read"], metadata_scope: { team: "ops" } })
  const viewerMembers = new Map([["col_a", [{ principal_id: "prn_v", role: "viewer" as const, write_mode: "direct" as const }]], ["col_b", []]])
  const before = buildAgents({ principals: [viewer], spaces: SPACES, lastRequests: new Map(), members: viewerMembers, keys: [scopedKey] })[0]!
  assert.equal(canAllowWrites(before, ["knowledge:read", "knowledge:write", "memory:confirm"]), true)
  assert.deepEqual(allowWritesPlan(before, ["knowledge:read", "knowledge:write", "memory:confirm"]), [
    { kind: "member", principal_id: "prn_v", space_id: "col_a", role: "editor" },
    { kind: "capabilities", principal_id: "prn_v", capabilities: ["knowledge:read", "knowledge:write"] },
  ], "memory:confirm is not added: the editor role never had it")
  assert.equal(needsWriteKey(before), false)

  // What the engine holds after the plan: the principal may write, the key was issued with knowledge:read only.
  const after = buildAgents({
    principals: [{ ...viewer, capabilities: ["knowledge:read", "knowledge:write"] }], spaces: SPACES, lastRequests: new Map(),
    members: new Map([["col_a", [{ principal_id: "prn_v", role: "editor" as const, write_mode: "direct" as const }]], ["col_b", []]]), keys: [scopedKey],
  })[0]!
  assert.equal(after.writes, false, "the key's capabilities are the intersection, so the agent still cannot write")
  assert.equal(canAllowWrites(after, ["knowledge:read", "knowledge:write"]), false, "running the plan again would change nothing")
  assert.equal(needsWriteKey(after), true)
  const base = newKeyBase(after, true)
  assert.deepEqual(base?.capabilities, ["knowledge:read", "knowledge:write"])
  assert.deepEqual(base?.metadata_scope, { team: "ops" })
  assert.deepEqual(base?.allowed_space_ids, ["col_a"])
})

test("where principals cannot be read, the keys of people (the session's own, team members') are not listed as agents", () => {
  const input = {
    principals: undefined, spaces: SPACES, lastRequests: new Map(), members: new Map(Object.entries(MEMBERS)),
    keys: [...KEYS, key("key_own", "prn_owner", { name: "my laptop" })],
  }
  assert.ok(buildAgents(input).some((agent: Agent) => agent.id === "key:key_own"))
  assert.deepEqual(buildAgents({ ...input, people: new Set(["prn_owner", "prn_b"]) }).map((agent) => agent.id), ["key:key_1", "key:key_2"])
})

/** People's keys and what the request log holds for each, newest first, answered as the engine does (`client`, `limit`). */
function peopleEngine(input: {
  readonly keys: readonly AccessKey[]
  readonly logs: Readonly<Record<string, readonly LastRequest[]>>
  readonly principals?: readonly Principal[]
  readonly logFails?: (keyId: string) => boolean
}) {
  const asked: string[] = []
  const refused = (status: number) => Response.json({ error: { code: "refused", message: "refused" } }, { status })
  const fetch = async (address: RequestInfo | URL): Promise<Response> => {
    const url = new URL(String(address))
    if (url.pathname === "/v2/principals") return input.principals === undefined ? refused(403) : Response.json({ data: input.principals })
    if (url.pathname === "/v2/api-keys") return Response.json({ data: input.keys })
    if (url.pathname === "/v2/request-logs") {
      const id = url.searchParams.get("key_id") ?? ""
      const client = url.searchParams.get("client")
      asked.push(`${id}${client === null ? "" : ` ${client}`}`)
      if (input.logFails?.(id) === true) return refused(503)
      return Response.json({ data: (input.logs[id] ?? []).filter((log) => client === null || log.client === client).slice(0, 1), retention_days: 14 })
    }
    return Response.json({ data: [] })
  }
  return { asked, api: createAccessApi({ baseUrl: "https://api.test", fetch }) }
}
const used = { last_used_at: "2026-12-20T08:00:00Z" }
const PEOPLE = new Set(["prn_owner", "prn_member"])

test("a person's own key is an agent once an agent used it, whatever its name and whatever used it since", async () => {
  const { api, asked } = peopleEngine({
    keys: [
      key("key_mcp", "prn_owner", { name: "my laptop", ...used }),
      key("key_both", "prn_member", { name: "shared", last_used_at: "2026-12-21T08:00:00Z" }),
    ],
    logs: {
      key_mcp: [{ created_at: "2026-12-20T08:00:00Z", client: "mcp", client_name: "claude-code", client_version: "2.1.0" }],
      key_both: [{ created_at: "2026-12-21T08:00:00Z", client: "curl" }, { created_at: "2026-12-19T08:00:00Z", client: "mcp", client_name: "cursor" }],
    },
  })
  const read = { ...await readAgents(api, SPACES, { isRefused }), people: PEOPLE }
  const agents = new Map(buildAgents(read).map((agent) => [agent.id, agent]))
  assert.deepEqual([...agents.keys()].toSorted(), ["key:key_both", "key:key_mcp"])
  assert.deepEqual(agents.get("key:key_mcp")?.client, { label: "claude-code", version: "2.1.0" })
  assert.equal(agents.get("key:key_mcp")?.personal, true)
  assert.deepEqual(agents.get("key:key_both")?.client, { label: "cursor" }, "the agent, not curl")
  assert.equal(agents.get("key:key_both")?.last_used_at, "2026-12-19T08:00:00Z", "the agent's last use, not the key's")
  assert.equal(agentOfKeyAgent(agents.get("key:key_mcp")!).client, "claude-code")
  assert.deepEqual(otherKeys(read), [])
  assert.deepEqual(asked.toSorted(), ["key_both", "key_both mcp", "key_mcp"], "a second read only where the newest request is not an agent's")
})

test("no other client makes a person's key an agent: an SDK, the CLI or curl may be the person's own program", async () => {
  const clients = ["sdk-typescript", "sdk-python", "cli", "console", "curl", "browser", "postman", "python", "node", "go", "other", "unknown"]
  const { api } = peopleEngine({
    keys: clients.map((client) => key(`key_${client}`, "prn_owner", used)),
    logs: Object.fromEntries(clients.map((client) => [`key_${client}`, [{ created_at: "2026-12-20T08:00:00Z", client }]])),
  })
  const read = { ...await readAgents(api, SPACES, { isRefused }), people: PEOPLE }
  assert.deepEqual(buildAgents(read), [])
  const others = otherKeys(read)
  assert.deepEqual(others.map((item) => item.client?.label).toSorted(), clients.toSorted())
  assert.ok(others.every((item) => item.agentUse === "none"))
})

test("a revoked, expired or never used key of a person is no agent, even with an agent's request on record", async () => {
  const log: readonly LastRequest[] = [{ created_at: "2026-12-10T08:00:00Z", client: "mcp", client_name: "cursor" }]
  const { api, asked } = peopleEngine({
    keys: [
      key("key_revoked", "prn_owner", { ...used, revoked_at: "2026-12-21T00:00:00Z" }),
      key("key_expired", "prn_owner", { ...used, expires_at: "2020-01-01T00:00:00Z" }),
      key("key_unused", "prn_owner", {}),
      key("key_oauth", "prn_owner", { ...used, prefix: "mcp_oauth_ab" }),
    ],
    logs: { key_revoked: log, key_expired: log, key_unused: log, key_oauth: log },
  })
  const read = { ...await readAgents(api, SPACES, { isRefused }), people: PEOPLE }
  assert.deepEqual(buildAgents(read), [])
  assert.deepEqual(otherKeys(read).map((item) => [item.id, item.agentUse]), [["key_unused", "none"]], "only a key that works is worth telling apart")
  assert.ok(!asked.includes("key_unused") && !asked.includes("key_oauth"))
  assert.deepEqual(buildAgents({ ...read, agentRequests: new Map([["key_revoked", log[0]!], ["key_expired", log[0]!]]) }), [])
})

test("a key whose requests could not be read, or beyond the lookup limit, is not checked: neither an agent nor cleared", async () => {
  const many = Array.from({ length: 41 }, (_, index) => key(`key_${String(index).padStart(2, "0")}`, "prn_owner", { last_used_at: `2026-12-20T08:00:${String(59 - index)}Z` }))
  const revoked = key("key_gone", "prn_owner", { last_used_at: "2026-12-21T00:00:00Z", revoked_at: "2026-12-21T01:00:00Z" })
  const { api, asked } = peopleEngine({ keys: [...many, revoked], logs: {}, logFails: (id) => id === "key_03" })
  const read = { ...await readAgents(api, SPACES, { isRefused }), people: PEOPLE }
  assert.deepEqual(buildAgents(read), [])
  assert.deepEqual(otherKeys(read).filter((item) => item.agentUse === "unchecked").map((item) => item.id), ["key_03", "key_40"])
  assert.ok(!asked.includes("key_gone"), "a revoked key does not take the place of one that works")
})

test("where principals are read, a person's key an agent used is listed too, within the person's own capabilities", async () => {
  const { api } = peopleEngine({
    principals: [{ ...PRINCIPALS[0]!, capabilities: ["knowledge:read"] }],
    keys: [key("key_mcp", "prn_owner", { name: "my laptop", ...used }), key("key_curl", "prn_owner", used)],
    logs: { key_mcp: [{ created_at: "2026-12-20T08:00:00Z", client: "mcp" }], key_curl: [{ created_at: "2026-12-20T08:00:00Z", client: "curl" }] },
  })
  const read = await readAgents(api, SPACES, { isRefused })
  const [agent, ...rest] = buildAgents(read)
  assert.equal(rest.length, 0)
  assert.deepEqual([agent?.id, agent?.personal, agent?.writes, agent?.keys[0]?.capabilities], ["key:key_mcp", true, false, ["knowledge:read"]])
  assert.deepEqual(otherKeys(read).map((item) => item.id), ["key_curl"])
})

test("a tenant admin agent whose keys list Spaces reaches them without a membership: no mismatch is marked", () => {
  const admin: Principal = { ...PRINCIPALS[1]!, id: "prn_t", roles: ["tenant_admin"] }
  const [agent] = buildAgents({
    principals: [admin], spaces: SPACES, lastRequests: new Map(), members: new Map(Object.entries(MEMBERS)),
    keys: [key("key_t", "prn_t", { allowed_space_ids: ["col_b"] })],
  })
  assert.deepEqual(agent!.spaces, [{ id: "col_b", name: "Research" }])
})

test("a key issued for an agent by \"Copy prompt with key\" is listed although it belongs to a person", () => {
  const input = {
    principals: undefined, spaces: SPACES, lastRequests: new Map(), members: new Map(Object.entries(MEMBERS)),
    keys: [key("key_own", "prn_owner", { name: "my laptop" }), key("key_agent", "prn_owner", { name: agentKeyName("2026-12-17") })],
    people: new Set(["prn_owner"]),
  }
  assert.deepEqual(buildAgents(input).map((agent) => agent.id), ["key:key_agent"])
  assert.equal(agentKeyName("2026-12-17"), "Agent · 2026-12-17", "the mark does not depend on the language")
})

test("a Space whose members cannot be read is named, without the error's text", async () => {
  const { api } = engine({ fail: (item) => item.path.startsWith("/v2/spaces/col_b/members") })
  const logged: unknown[] = []
  const original = console.error
  console.error = (...args: unknown[]) => { logged.push(args) }
  try {
    const read = await readAgents(api, SPACES, { isRefused })
    assert.deepEqual(read.problems, [{ part: "members", spaces: ["Research"] }])
    assert.equal(logged.length, 1, "the raw error goes to the browser console")
  } finally {
    console.error = original
  }
})

const mcp = (id: string, extra: Partial<McpConnection> = {}): McpConnection => ({
  id, client: { name: "Cursor", client_id: `client_${id}`, registration: "dcr", verified: false }, principal_id: "prn_owner",
  key_id: `key_${id}`, scopes: ["mcp:read", "mcp:write"], toolset: "lean", read_only: false, spaces: "all", status: "active",
  created_at: "2026-12-01T00:00:00Z", ...extra,
})
const OWNER = { principal_id: "prn_owner", role: "owner" as const }
const ADMIN = { principal_id: "prn_admin", role: "admin" as const }
const MEMBER = { principal_id: "prn_chen", role: "member" as const }

test("accessOf: one state per MCP connection, with its reason and the switch the viewer may use", () => {
  assert.deepEqual(accessOf(mcp("a"), true, OWNER), { state: "read_write", others: false, toggle: "read_only" })
  assert.deepEqual(accessOf(mcp("a", { status: "revoked" }), true, OWNER), { state: "revoked", others: false })
  // No write scope: read-only whatever the flag says, and no switch, since only signing in again raises the scopes.
  assert.deepEqual(accessOf(mcp("a", { scopes: ["mcp:read"] }), true, OWNER), { state: "read_only", reason: "not_granted", others: false })
  assert.deepEqual(accessOf(mcp("a", { scopes: ["mcp:read"], read_only: true }), true, OWNER), { state: "read_only", reason: "not_granted", others: false })
  assert.equal(accessOf(mcp("a", { scopes: ["mcp:read", "mcp:memory"] }), true, OWNER).state, "read_write", "mcp:memory writes too")
  // Read-only set by the person themselves.
  assert.deepEqual(accessOf(mcp("a", { read_only: true, read_only_by: "prn_owner" }), true, OWNER), { state: "read_only", reason: "self", others: false, toggle: "allow_writes" })
  // Read-only checked before the account switch, as the engine does.
  assert.equal(accessOf(mcp("a", { read_only: true }), false, OWNER).reason, "self")
  assert.deepEqual(accessOf(mcp("a"), false, OWNER), { state: "read_only", reason: "account_off", others: false })
  // A member's own connection locked by an Admin: the member cannot lift it.
  const locked = mcp("a", { principal_id: "prn_chen", read_only: true, read_only_by: "prn_admin" })
  assert.deepEqual(accessOf(locked, true, MEMBER), { state: "read_only", reason: "admin", others: false })
  // The Admin sees the same connection as another person's, and may lift it for all of that person's connections.
  assert.deepEqual(accessOf(locked, true, ADMIN), { state: "read_only", reason: "admin", others: true, toggle: "allow_writes" })
  assert.deepEqual(accessOf(mcp("a", { principal_id: "prn_chen" }), true, ADMIN), { state: "read_write", others: true, toggle: "read_only" })
  // An Admin's own connection locked by the Owner: only the Owner may lift it.
  assert.equal(accessOf(mcp("a", { principal_id: "prn_admin", read_only: true, read_only_by: "prn_owner" }), true, ADMIN).toggle, undefined)
})

test("connections sort by last use; the older of two connections of one agent and person is marked", () => {
  const list = [
    mcp("old", { created_at: "2026-12-01T00:00:00Z", last_used_at: "2026-12-11T00:00:00Z" }),
    mcp("never", { created_at: "2026-12-12T00:00:00Z", client: { name: "Zed", client_id: "z", registration: "dcr", verified: false } }),
    mcp("gone", { status: "revoked", revoked_at: "2026-12-13T00:00:00Z" }),
    mcp("new", { created_at: "2026-12-10T00:00:00Z", last_used_at: "2026-12-16T00:00:00Z" }),
    mcp("other", { principal_id: "prn_chen", created_at: "2026-12-14T00:00:00Z", last_used_at: "2026-12-15T00:00:00Z" }),
  ]
  assert.deepEqual(sortConnections(list).map((item) => item.id), ["new", "other", "old", "never", "gone"])
  const older = olderConnections(list)
  assert.deepEqual([...older.keys()], ["old"], "another person's Cursor and a revoked one are not the same connection")
  assert.equal(older.get("old")?.id, "new")
})

test("groupBoxes: same key, one box with a count; at most the limit, the rest counted", () => {
  const items = ["a", "b", "c", "d", "e"].map((id, index) => ({ id, key: index < 3 ? "x" : id }))
  const grouped = groupBoxes(items, (item) => item.key, 2)
  assert.deepEqual(grouped.boxes.map((box) => [box.first.id, box.count]), [["a", 3], ["d", 1]])
  assert.equal(grouped.hidden, 1)
  assert.equal(grouped.members.get("c"), "a")
})


// ---- One list of every connected agent ----

const SPACE_IDS = new Set(["col_a", "col_b", "col_c"])
const ctx = { writesEnabled: true, session: OWNER, spaceIds: SPACE_IDS }

test("an MCP connection as an agent: its access and reason from accessOf, deleted Spaces left out, the older one marked", () => {
  const all = agentOfConnection(mcp("a", { scopes: ["mcp:read"], last_used_at: "2026-12-11T00:00:00Z" }), { ...ctx, older: new Set(["a"]) })
  assert.equal(all.id, "mcp:a")
  assert.equal(all.kind, "oauth")
  assert.equal(all.access, "read_only")
  assert.equal(all.reason, "not_granted")
  assert.equal(all.spaces, "all")
  assert.equal(all.reach, "all", "one's own grant of every Space reaches every Space")
  assert.equal(all.older, true)
  assert.equal(all.last_used_at, "2026-12-11T00:00:00Z")
  assert.equal(all.verified, false)
  const one = agentOfConnection(mcp("b", { spaces: ["col_b", "col_gone"] }), ctx)
  assert.deepEqual(one.spaces, ["col_b"], "a Space that no longer exists is not reached")
  assert.equal(one.access, "read_write")
  assert.equal(one.last_used_at, undefined, "never used stays never used: no fall back to the date it connected")
  assert.equal(agentOfConnection(mcp("c", { status: "revoked", revoked_at: "2026-12-09T00:00:00Z" }), ctx).access, "revoked")
  assert.equal(agentOfConnection(mcp("d"), { ...ctx, writesEnabled: false }).reason, "account_off")
})

test("another person's grant of every Space reaches that person's Spaces, where they are known", () => {
  const theirs = mcp("a", { principal_id: "prn_chen" })
  assert.equal(agentOfConnection(theirs, ctx).reach, "all", "unknown memberships: drawn to All Spaces")
  const known = agentOfConnection(theirs, { ...ctx, memberSpaces: new Map([["prn_chen", ["col_b"]]]) })
  assert.equal(known.spaces, "all")
  assert.deepEqual(known.reach, ["col_b"])
  assert.deepEqual(agentOfConnection(theirs, { ...ctx, memberSpaces: new Map() }).reach, [], "a member of no Space reaches none")
})

test("an API key agent as an agent: Spaces it reaches, access in one word, who issued its key", () => {
  const built = buildAgents({ principals: PRINCIPALS, keys: KEYS, spaces: SPACES, members: new Map(Object.entries(MEMBERS)), lastRequests: new Map() })
  const coder = built.find((item) => item.principal_id === "prn_a")
  const reader = built.find((item) => item.principal_id === "prn_b")
  const a = agentOfKeyAgent(coder!)
  assert.equal(a.id, "key:prn_a")
  assert.equal(a.kind, "key")
  assert.equal(a.access, "read_write", "one Space takes direct writes")
  assert.equal(agentOfKeyAgent({ ...coder!, review: true }).access, "review")
  assert.equal(a.connected_by, "prn_owner")
  assert.deepEqual(a.reach, a.spaces)
  const b = agentOfKeyAgent(reader!)
  assert.equal(b.access, "read_only")
  // Where principals cannot be read, a key without a Space limit reaches the Spaces its principal is a member of.
  const keyed = buildAgents({ principals: undefined, keys: [key("key_9", "prn_a", { name: "Agent · cursor · 2026-12-15" })], spaces: SPACES, members: new Map(), lastRequests: new Map() })
  const members = new Map<string, readonly SpaceMember[]>([["col_a", [{ principal_id: "prn_a", role: "editor", write_mode: "direct" }]], ["col_b", []]])
  assert.deepEqual(agentOfKeyAgent(keyed[0]!, members).reach, ["col_a"])
  assert.equal(agentOfKeyAgent(keyed[0]!).reach, "all")
})

const agent = (id: string, extra: Partial<ConnectedAgent> = {}): ConnectedAgent => ({
  id, kind: "oauth", name: "Cursor", principal_id: "prn_owner", connected_by: "prn_owner", status: "active", access: "read_only",
  spaces: "all", reach: "all", created_at: "2026-12-01T00:00:00Z", twin: false, older: false, ...extra,
})

test("finishAgents: two active agents of one name are twins, whatever the case; active first, by last use", () => {
  const out = finishAgents([
    agent("mcp:old", { created_at: "2026-12-11T00:00:00Z", last_used_at: "2026-12-11T10:00:00Z" }),
    agent("mcp:new", { name: "cursor", created_at: "2026-12-16T00:00:00Z" }),
    agent("key:x", { kind: "key", name: "Claude Code", last_used_at: "2026-12-17T00:00:00Z" }),
    agent("mcp:gone", { status: "revoked", access: "revoked", ended_at: "2026-12-10T00:00:00Z" }),
  ])
  assert.deepEqual(out.map((item) => item.id), ["key:x", "mcp:old", "mcp:new", "mcp:gone"])
  assert.deepEqual(out.map((item) => item.twin), [false, true, true, false], "a revoked agent of the same name does not make a twin")
})

test("groupBySpace: every-Space agents first, then each Space in the account's order, then none; Spaces nobody reaches named", () => {
  const spaces = [{ id: "col_a" }, { id: "col_b" }, { id: "col_c" }]
  const { groups, empty } = groupBySpace([
    agent("mcp:all"),
    agent("key:two", { kind: "key", reach: ["col_b", "col_a"], spaces: ["col_b", "col_a"] }),
    agent("mcp:none", { reach: [], spaces: "all", principal_id: "prn_chen" }),
    agent("mcp:gone", { status: "revoked", reach: ["col_c"], spaces: ["col_c"] }),
  ], spaces)
  assert.deepEqual(groups.map((group) => [group.id, group.agents.map((item) => item.id)]), [
    ["all", ["mcp:all"]], ["col_a", ["key:two"]], ["col_b", ["key:two"]], ["none", ["mcp:none"]],
  ])
  assert.deepEqual(empty, ["col_c"], "a revoked agent reaches nothing")
})

test("writeSummary counts MCP connections that can write, and those that were connected without write access", () => {
  assert.deepEqual(writeSummary([
    agent("mcp:a", { access: "read_write" }), agent("mcp:b", { reason: "not_granted" }), agent("mcp:c", { reason: "account_off" }),
    agent("key:d", { kind: "key", access: "read_write" }), agent("mcp:e", { status: "revoked", access: "revoked" }),
  ]), { total: 3, writable: 1, notGranted: 1 })
})

test("a key Connect an agent issued is shown by its client's name; any other key keeps its own", () => {
  assert.deepEqual(agentKeyParts("Agent · cursor · 2026-12-18"), { client: "cursor", day: "2026-12-18" })
  assert.deepEqual(agentKeyParts("Agent · claude-code · 2026-12-18 (2)"), { client: "claude-code", day: "2026-12-18", number: 2 })
  assert.equal(agentKeyParts("coder"), undefined)
  assert.equal(keyAgentName("Agent · cursor · 2026-12-18", "en"), "Cursor")
  assert.equal(keyAgentName("Agent · claude-code · 2026-12-18 (2)", "en"), "Claude Code (2)")
  assert.equal(keyAgentName("Agent · unknown-tool · 2026-12-18", "en"), "Agent · unknown-tool · 2026-12-18")
  assert.equal(keyAgentName("coder", "zh"), "coder")
})

/** An agent key of the hosted "Connect an agent" (`POST /v2/agent-keys`), read by a console session: no principals. */
function hostedAgent(input: {
  readonly capabilities: AccessKey["capabilities"]
  readonly spaces?: readonly string[]
  readonly members: Readonly<Record<string, SpaceMember["write_mode"] | "viewer" | "owner">>
}): ConnectedAgent {
  const members = new Map<string, readonly SpaceMember[]>(Object.entries(input.members).map(([id, how]) => [id, [
    how === "viewer" || how === "owner" ? { principal_id: "prn_x", role: how, write_mode: "proposal" } : { principal_id: "prn_x", role: "editor", write_mode: how },
  ]]))
  const [built] = buildAgents({
    principals: undefined, spaces: SPACES, members, lastRequests: new Map(), people: new Set(["prn_owner"]),
    keys: [key("key_x", "prn_x", { capabilities: input.capabilities, ...(input.spaces === undefined ? {} : { allowed_space_ids: input.spaces }) })],
  })
  return agentOfKeyAgent(built!, members, "prn_owner")
}

test("where principals cannot be read, an agent whose every write is a proposal is under review; any direct change ends that", () => {
  // What the connect form's "Writes need review" grants: memory:candidate too, since a proposed memory waits as well.
  const granted = ["knowledge:read", "knowledge:write", "memory:candidate"] as const
  const two = ["col_a", "col_b"]
  assert.equal(hostedAgent({ capabilities: granted, spaces: ["col_a"], members: { col_a: "proposal" } }).access, "review")
  assert.equal(hostedAgent({ capabilities: granted, spaces: two, members: { col_a: "proposal", col_b: "viewer" } }).access, "review")
  assert.equal(hostedAgent({ capabilities: granted, spaces: two, members: { col_a: "proposal", col_b: "direct" } }).access, "read_write")
  assert.equal(hostedAgent({ capabilities: granted, spaces: two, members: { col_a: "proposal", col_b: "owner" } }).access, "read_write")
  assert.equal(hostedAgent({ capabilities: granted, spaces: two, members: { col_a: "proposal" } }).access, "read_write", "an unread membership is not called reviewed")
  assert.equal(hostedAgent({ capabilities: granted, members: { col_a: "proposal" } }).access, "read_write", "no list of Spaces")
  assert.equal(hostedAgent({ capabilities: [...granted, "memory:confirm"], spaces: ["col_a"], members: { col_a: "proposal" } }).access, "read_write")
  assert.equal(hostedAgent({ capabilities: ["knowledge:read"], spaces: ["col_a"], members: { col_a: "proposal" } }).access, "read_only")
})

test("where principals are read, an agent that proposes files and memories is under review too", () => {
  const capabilities = ["knowledge:read", "knowledge:write", "memory:candidate"] as const
  const input = {
    principals: [{ ...PRINCIPALS[1]!, capabilities }], spaces: SPACES, lastRequests: new Map(), members: new Map(Object.entries(MEMBERS)),
    keys: [key("key_r", "prn_a", { capabilities, allowed_space_ids: ["col_a"] })],
  }
  assert.equal(buildAgents(input)[0]?.review, true)
})

test("one's own key without a Space limit reaches All Spaces once; another person's reaches that person's Spaces", () => {
  const spaces = Array.from({ length: 12 }, (_, index) => space(`col_${String(index)}`, `Space ${String(index)}`))
  const owner: SpaceMember = { principal_id: "prn_owner", role: "owner", write_mode: "direct" }
  const members = new Map(spaces.map((item, index) => [item.id, index < 2 ? [owner, { ...owner, principal_id: "prn_chen", role: "editor" as const }] : [owner]]))
  const request: LastRequest = { created_at: "2026-12-20T08:00:00Z", client: "mcp", client_name: "claude-code" }
  const agents = buildAgents({
    principals: undefined, spaces, members, lastRequests: new Map(), people: new Set(["prn_owner", "prn_chen"]),
    keys: [key("key_own", "prn_owner", {}), key("key_theirs", "prn_chen", {})],
    agentRequests: new Map([["key_own", request], ["key_theirs", request]]),
  }).map((item) => agentOfKeyAgent(item, members, "prn_owner"))
  assert.deepEqual(new Map(agents.map((item) => [item.id, item.reach])), new Map<string, unknown>([["key:key:key_own", "all"], ["key:key:key_theirs", ["col_0", "col_1"]]]))
  assert.deepEqual(groupBySpace(agents, spaces).groups.map((group) => [group.id, group.agents.length]), [["all", 1], ["col_0", 1], ["col_1", 1]])
})

test("an agent whose key expired is no active agent, and is not called revoked", () => {
  const ended = key("key_x", "prn_x", { allowed_space_ids: ["col_a"], expires_at: "2026-01-01T00:00:00Z" })
  const hosted = { principals: undefined, spaces: SPACES, members: new Map(), lastRequests: new Map(), people: new Set(["prn_owner"]), keys: [ended] }
  const [one] = finishAgents(buildAgents(hosted).map((item) => agentOfKeyAgent(item)))
  assert.deepEqual([one?.status, one?.access, one?.ended_at], ["expired", "expired", "2026-01-01T00:00:00Z"])
  assert.deepEqual(groupBySpace([one!], SPACES).groups, [])
  const principals = [{ ...PRINCIPALS[1]!, id: "prn_x" }]
  const status = (keys: readonly AccessKey[]) => buildAgents({ ...hosted, principals, keys })[0]?.status
  assert.equal(status([ended]), "expired")
  assert.equal(status([ended, key("key_y", "prn_x", {})]), "active", "another key of the agent still works")
  assert.equal(status([{ ...ended, revoked_at: "2025-12-31T00:00:00Z" }]), "revoked")
})

// ---- Never shown as safer than it is ----

const MODES = { col_a: "proposal" } as const
/** One key of `principal`, editor in write mode `proposal` in Product: what the engine writes for a person's membership too. */
function personKey(principal: string, extra: Partial<AccessKey>, input: Partial<AgentsInput>): Agent {
  const members = new Map<string, readonly SpaceMember[]>([["col_a", [{ principal_id: principal, role: "editor", write_mode: "proposal" }]]])
  const request = { created_at: "2026-12-20T08:00:00Z", client: "mcp", client_name: "codex-mcp-client" }
  const [built] = buildAgents({
    principals: undefined, spaces: SPACES, members, lastRequests: new Map(), agentRequests: new Map([["key_x", request]]),
    keys: [key("key_x", principal, { capabilities: ["knowledge:read", "knowledge:write"], allowed_space_ids: ["col_a"], last_used_at: request.created_at, ...extra })],
    ...input,
  })
  assert.ok(built)
  return built
}
const modeOf = (agent: Agent) => (agent.spaces === "all" ? undefined : agent.spaces[0]?.write_mode)

test("a person's key is never under review: the write mode of a person's membership is not applied", () => {
  const people = new Set(["prn_owner", "prn_member"])
  for (const [label, agent] of [
    ["a teammate's key", personKey("prn_member", {}, { people, self: "prn_owner" })],
    ["an Admin's own key Connect an agent issued", personKey("prn_admin", { name: "Agent · cursor · 2026-12-18" }, { people: new Set([...people, "prn_admin"]), self: "prn_admin" })],
    ["the same key, the list of people not read", personKey("prn_admin", { name: "Agent · cursor · 2026-12-18" }, { self: "prn_admin" })],
    ["a person's key where principals are read", personKey("prn_bob", {}, { principals: [{ id: "prn_bob", kind: "human", roles: ["member"], capabilities: ["knowledge:read", "knowledge:write"], created_at: "2026-12-01T00:00:00Z" }] })],
  ] as const) {
    assert.equal(agentOfKeyAgent(agent).access, "read_write", label)
    assert.equal(modeOf(agent), "direct", label)
  }
})

test("a key whose principal may be a person is not called reviewed, and its write mode is left out", () => {
  const unknown = personKey("prn_x", {}, { self: "prn_owner" })
  assert.equal(agentOfKeyAgent(unknown).access, "read_write")
  assert.equal(modeOf(unknown), undefined)
  const known = personKey("prn_x", {}, { people: new Set(["prn_owner"]), self: "prn_owner" })
  assert.equal(agentOfKeyAgent(known).access, "review")
  assert.equal(modeOf(known), "proposal")
})

test("where principals are read, a Space that was not read ends \"read-only\" and \"review\"", () => {
  const capabilities = ["knowledge:read", "knowledge:write"] as const
  const access = (spaces: readonly string[] | undefined, modes: Readonly<Record<string, "proposal" | "viewer">>, granted: AccessKey["capabilities"] = capabilities) => {
    const [built] = buildAgents({
      principals: [{ id: "prn_x", kind: "agent", roles: ["agent"], capabilities: granted, created_at: "2026-12-01T00:00:00Z" }], spaces: SPACES, lastRequests: new Map(),
      members: new Map(Object.entries(modes).map(([id, how]) => [id, [{ principal_id: "prn_x", role: how === "viewer" ? "viewer" : "editor", write_mode: "proposal" }]] as const)),
      keys: [key("key_x", "prn_x", { capabilities: granted, ...(spaces === undefined ? {} : { allowed_space_ids: spaces }) })],
    })
    return agentOfKeyAgent(built!)
  }
  const both = ["col_a", "col_b"]
  assert.equal(access(["col_a"], {}).access, "read_write", "its only Space was not read")
  assert.equal(access(both, MODES).access, "read_write", "one proposal, one not read")
  assert.equal(access(both, { col_a: "viewer" }).access, "read_write", "one viewer, one not read")
  assert.equal(access(undefined, {}).access, "read_write", "no Space limit, nothing read")
  assert.equal(access(undefined, MODES).access, "read_write", "no Space limit, one not read")
  assert.equal(access(both, {}, ["knowledge:read"]).access, "read_only", "a key without a write capability writes nowhere")
  assert.equal(access(["col_a"], MODES).access, "review", "every Space it reaches was read")
  assert.equal(access(["col_a"], { col_a: "viewer" }).access, "read_only")
  const unread = access(undefined, {})
  assert.deepEqual(groupBySpace([unread], SPACES).groups.map((group) => group.kind), ["unread"], "not listed as an agent without Spaces")
})

test("a principal that is not on the team list is not called an agent once a key of it was issued with an API key", () => {
  const input = { people: new Set(["prn_owner"]), self: "prn_owner" }
  const access = (agent: Agent) => [agentOfKeyAgent(agent).access, modeOf(agent)]
  assert.deepEqual(access(personKey("prn_user", {}, input)), ["review", "proposal"], "issued in the console: an agent's")
  assert.deepEqual(access(personKey("prn_user", { issued_by_key_id: "key_root" }, input)), ["read_write", undefined], "it may be a person added over the API")
  const request = { created_at: "2026-12-20T08:00:00Z", client: "mcp" }
  const rotated = buildAgents({
    ...input, principals: undefined, spaces: SPACES, lastRequests: new Map(), agentRequests: new Map([["key_new", request]]),
    members: new Map([["col_a", [{ principal_id: "prn_user", role: "editor", write_mode: "proposal" }]]]),
    keys: [
      key("key_old", "prn_user", { allowed_space_ids: ["col_a"], issued_by_key_id: "key_root", revoked_at: "2026-12-19T00:00:00Z" }),
      key("key_new", "prn_user", { allowed_space_ids: ["col_a"], capabilities: ["knowledge:read", "knowledge:write"] }),
    ],
  })
  assert.equal(agentOfKeyAgent(rotated[0]!).access, "read_write", "rotating the key in the console does not make the person an agent")
})

test("an agent whose key has no Space limit may write in a Space the console is not shown", () => {
  const access = (others: readonly Principal[], self: string, allowed?: readonly string[], role: "editor" | "viewer" = "editor") => agentOfKeyAgent(buildAgents({
    self, principals: [{ ...PRINCIPALS[1]!, capabilities: ["knowledge:read", "knowledge:write"] }, ...others], spaces: [SPACES[0]!], lastRequests: new Map(),
    members: new Map([["col_a", [{ principal_id: "prn_a", role, write_mode: "proposal" }]]]),
    keys: [key("key_x", "prn_a", { capabilities: ["knowledge:read", "knowledge:write"], ...(allowed === undefined ? {} : { allowed_space_ids: allowed }) })],
  })[0]!).access
  const owner = PRINCIPALS[0]!
  assert.equal(access([owner], "prn_owner"), "review", "nobody else makes Spaces: every Space is listed")
  const second = { ...owner, id: "prn_second" }
  assert.equal(access([owner, second], "prn_owner"), "read_write")
  assert.equal(access([owner, second], "prn_owner", undefined, "viewer"), "read_write")
  assert.equal(access([owner, second], "prn_owner", ["col_a"]), "review", "a key limited to Spaces that were read")
})

test("Spaces the viewer is not shown are not read, rather than none", () => {
  const [hidden] = buildAgents({
    principals: undefined, people: new Set(["prn_owner"]), self: "prn_owner", spaces: SPACES, members: new Map(), lastRequests: new Map(),
    keys: [key("key_x", "prn_x", { allowed_space_ids: ["col_private"] })],
  })
  const kinds = (agent: ConnectedAgent) => groupBySpace([agent], SPACES).groups.map((group) => group.kind)
  assert.deepEqual(kinds(agentOfKeyAgent(hidden!)), ["unread"])
  const connection = (spaces: McpConnection["spaces"], principal: string): McpConnection => ({
    id: "oac_x", client: { name: "Cursor", client_id: "dcr_x", registration: "dcr", verified: false }, principal_id: principal, key_id: "key_m", scopes: ["mcp:read", "mcp:write"],
    toolset: "lean", read_only: false, spaces, status: "active", created_at: "2026-12-11T09:00:00Z",
  } as McpConnection)
  const context = { writesEnabled: true, session: { principal_id: "prn_owner", role: "owner" as const }, spaceIds: new Set(["col_a", "col_b"]), memberSpaces: new Map([["prn_owner", ["col_a"]]]) }
  assert.deepEqual(kinds(agentOfConnection(connection(["col_private"], "prn_chen"), context)), ["unread"])
  assert.deepEqual(kinds(agentOfConnection(connection("all", "prn_chen"), context)), ["unread"])
  assert.deepEqual(kinds(agentOfConnection(connection(["col_deleted"], "prn_owner"), context)), ["none"], "one's own Spaces are all listed: the Space was deleted")
})

test("a list that was cut off counts as not read", async () => {
  const cut = { items: [], truncated: true }
  const { api } = engine()
  const members = await readAgents({ ...api, members: async () => cut }, SPACES, { isRefused })
  assert.deepEqual(members.problems, [{ part: "members", spaces: ["Product", "Research"] }])
  assert.equal(members.truncated, undefined)
  assert.equal((await readAgents({ ...api, keys: async () => cut }, SPACES, { isRefused })).truncated, true)
  assert.equal((await readAgents({ ...api, principals: async () => cut }, SPACES, { isRefused })).truncated, true)
})
