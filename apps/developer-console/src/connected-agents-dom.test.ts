// Connected agents with MCP sign-in (pages/ConnectedAgents.tsx with `signIn`, as Mirabase Cloud draws it): two Cursor
// connections (one for every Space, one for one Space, both read-only), two revoked ones, and one API key agent that
// writes to one Space, in an account with three Spaces. Rendered and clicked against a stand-in API.
import assert from "node:assert/strict"
import { after, before, beforeEach, test } from "node:test"
import { act, createElement, type ComponentType, type Context } from "react"
import type { Root } from "react-dom/client"
import { Window } from "happy-dom"
import { createServer, type ViteDevServer } from "vite"

type I18n = typeof import("./i18n.ts")
type Language = import("./i18n.ts").Language

const window = new Window({ url: "http://127.0.0.1:4012/connections", width: 1280, height: 900 })
const DOM_GLOBALS = [
  "window", "document", "location", "history", "sessionStorage", "localStorage", "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame",
  "Node", "Element", "HTMLElement", "SVGElement", "HTMLButtonElement", "HTMLInputElement", "Text", "Event", "KeyboardEvent",
  "MouseEvent", "FocusEvent", "InputEvent", "MutationObserver", "ResizeObserver", "dispatchEvent", "CSS",
] as const
for (const name of DOM_GLOBALS) {
  const value = (window as unknown as Record<string, unknown>)[name]
  Object.defineProperty(globalThis, name, { value: typeof value === "function" && name === "dispatchEvent" ? value.bind(window) : value, configurable: true, writable: true })
}
Object.defineProperty(globalThis, "navigator", { value: window.navigator, configurable: true })
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const SELF = "prn_owner"
type Sent = { readonly method: string; readonly path: string; readonly body?: unknown }
const sent: Sent[] = []
let signIn: "on" | "absent"
let writesOn: boolean
let revoked: Set<string>
/** Keys the owner made on the API keys page, and the requests the log holds for each key. */
let ownKeys: readonly Readonly<Record<string, unknown>>[]
let agentKey: Readonly<Record<string, unknown>>
let agentMode: "direct" | "proposal"
/** Requests that fail, by path and query, and with which status. */
let fail: RegExp | undefined
let failStatus: number
/** The owner's row of each Space's members. */
let ownRow: Readonly<Record<string, unknown>>
let noConnections: boolean
let logs: Readonly<Record<string, readonly { readonly created_at: string; readonly client: string; readonly client_name?: string }[]>>

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })
const client = (name: string, id: string) => ({ name, client_id: id, registration: "dcr", verified: false })
const connections = () => [
  { id: "oac_1", client: client("Cursor", "dcr_1"), principal_id: SELF, key_id: "key_m1", scopes: ["mcp:read"], toolset: "lean", read_only: false, spaces: "all", status: "active", created_at: "2026-12-11T09:00:00Z", last_used_at: "2026-12-11T10:00:00Z" },
  { id: "oac_2", client: client("Cursor", "dcr_2"), principal_id: SELF, key_id: "key_m2", scopes: ["mcp:read"], toolset: "lean", read_only: false, spaces: ["col_b"], status: "active", created_at: "2026-12-16T09:00:00Z" },
  { id: "oac_3", client: client("Claude Code", "dcr_3"), principal_id: SELF, key_id: "key_m3", scopes: ["mcp:read", "mcp:write"], toolset: "full", read_only: false, spaces: ["col_c"], status: "revoked", created_at: "2026-12-08T09:00:00Z", revoked_at: "2026-12-09T09:00:00Z" },
  { id: "oac_4", client: client("Claude Code", "dcr_4"), principal_id: SELF, key_id: "key_m4", scopes: ["mcp:read", "mcp:write"], toolset: "full", read_only: false, spaces: ["col_c"], status: "revoked", created_at: "2026-12-09T09:00:00Z", revoked_at: "2026-12-10T09:00:00Z" },
].map((item) => (revoked.has(item.id) ? { ...item, status: "revoked", revoked_at: "2026-12-18T00:00:00Z" } : item))

const fake: typeof fetch = async (input, init) => {
  const url = new URL(String(input))
  const path = url.pathname
  const method = init?.method ?? "GET"
  if (fail?.test(url.pathname + url.search) === true) return json({ error: { code: failStatus === 403 ? "forbidden" : "internal_error", message: "boom" } }, failStatus)
  sent.push({ method, path, ...(typeof init?.body === "string" ? { body: JSON.parse(init.body) as unknown } : {}) })
  if (path === "/v2/spaces") {
    return json({ data: [
      { id: "col_a", name: "Product", is_default: true, access_role: "owner", created_at: "2026-12-01T00:00:00Z" },
      { id: "col_b", name: "Research", is_default: false, access_role: "owner", created_at: "2026-12-02T00:00:00Z" },
      { id: "col_c", name: "Support notes", is_default: false, access_role: "owner", created_at: "2026-12-03T00:00:00Z" },
    ] })
  }
  if (path.startsWith("/v2/oauth/") && signIn === "absent") return json({ error: { code: "not_found", message: "not found" } }, 404)
  if (path === "/v2/oauth/settings" && method === "PATCH") {
    writesOn = (JSON.parse(String(init?.body)) as { mcp_writes_enabled: boolean }).mcp_writes_enabled
    return json({ mcp_writes_enabled: writesOn, default_connection_token_limit: null })
  }
  if (path === "/v2/oauth/settings") return json({ mcp_writes_enabled: writesOn, default_connection_token_limit: null })
  if (path === "/v2/oauth/connections") return json({ data: noConnections ? [] : connections() })
  const one = /^\/v2\/oauth\/connections\/([^/]+)$/u.exec(path)
  if (one !== null && method === "DELETE") { revoked.add(one[1]!); return json(connections().find((item) => item.id === one[1])) }
  if (path === "/v2/whoami") return json({ principal_id: SELF, effective_capabilities: ["knowledge:read", "knowledge:write"] })
  if (path === "/v2/principals") return json({ error: { code: "forbidden", message: "refused" } }, 403)
  if (path === "/v2/api-keys") {
    return json({ data: [{
      id: "key_a", name: "Agent · claude-code · 2026-12-15", prefix: "mb_live_a1b2", capabilities: ["knowledge:read", "knowledge:write"],
      allowed_space_ids: ["col_a"], principal_id: "prn_agent", created_by: SELF, created_at: "2026-12-15T11:00:00Z", last_used_at: "2026-12-17T16:20:00Z", ...agentKey,
    }, ...ownKeys] })
  }
  if (path === "/v2/team/members") return json({ data: [{ principal_id: SELF, label: "owner@example.com", role: "owner" }] })
  if (path === "/v2/request-logs") {
    const kind = url.searchParams.get("client")
    return json({ data: (logs[url.searchParams.get("key_id") ?? ""] ?? []).filter((log) => kind === null || log.client === kind).slice(0, 1) })
  }
  const members = /^\/v2\/spaces\/([^/]+)\/members$/u.exec(path)
  if (members !== null) {
    return json({ data: [{ principal_id: SELF, role: "owner", write_mode: "direct", ...ownRow }, ...(members[1] === "col_a" ? [{ principal_id: "prn_agent", role: "editor", write_mode: agentMode }] : [])] })
  }
  return json({ error: { code: "not_found", message: "not found" } }, 404)
}

let server: ViteDevServer
let createRoot: typeof import("react-dom/client").createRoot
let i18n: I18n
let ConnectedAgents: ComponentType<Readonly<Record<string, unknown>>>
let createApi: typeof import("./api.ts").createApi

before(async () => {
  ;({ createRoot } = await import("react-dom/client"))
  server = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent", optimizeDeps: { noDiscovery: true }, cacheDir: "node_modules/.vite/test-connected-agents-dom" })
  i18n = await server.ssrLoadModule("/src/i18n.ts") as I18n
  ;({ ConnectedAgents } = await server.ssrLoadModule("/src/pages/ConnectedAgents.tsx") as { ConnectedAgents: typeof ConnectedAgents })
  ;({ createApi } = await server.ssrLoadModule("/src/api.ts") as { createApi: typeof createApi })
})
after(async () => {
  await server.close()
  await window.happyDOM.close()
})

let root: Root | undefined
let connects = 0
beforeEach(() => {
  if (root !== undefined) act(() => { root?.unmount() })
  root = undefined
  document.body.innerHTML = '<main id="main"><div id="root"></div></main>'
  sent.length = 0
  signIn = "on"
  writesOn = true
  revoked = new Set()
  ownKeys = []
  agentKey = {}
  agentMode = "direct"
  fail = undefined
  failStatus = 500
  ownRow = {}
  noConnections = false
  logs = {}
  connects = 0
})

const settle = async () => { await act(async () => { await new Promise((resolve) => { setTimeout(resolve, 30) }) }) }

async function mount(language: Language = "en", role: "owner" | "member" = "owner"): Promise<HTMLElement> {
  const host = document.getElementById("root") as unknown as HTMLElement
  root = createRoot(host)
  const context = i18n.LanguageContext as Context<{ language: Language; t: import("./i18n.ts").Translate; setLanguage: (language: Language) => void }>
  const props = {
    api: createApi("http://api.test", fake), session: { principal_id: SELF, role }, manages: role === "owner", signIn: true,
    account: "owner@example.com", onConnect: () => { connects += 1 },
  }
  await act(async () => {
    root?.render(createElement(context.Provider, { value: { language, t: i18n.translator(language), setLanguage: () => undefined } }, createElement(ConnectedAgents, props)))
  })
  await settle()
  return host
}

const click = async (element: Element | null | undefined) => {
  assert.ok(element, "nothing to click")
  await act(async () => { (element as unknown as HTMLElement).dispatchEvent(new MouseEvent("click", { bubbles: true })) })
  await settle()
}
const arm = async (element: Element | null | undefined) => {
  await click(element)
  await act(async () => { await new Promise((resolve) => { setTimeout(resolve, 450) }) })
}
const buttonIn = (host: HTMLElement, selector: string, text: string | RegExp) => [...host.querySelectorAll(`${selector} button`)]
  .find((item) => (typeof text === "string" ? item.textContent?.trim() === text : text.test(item.textContent ?? "")))
const nodes = (host: HTMLElement) => [...host.querySelectorAll('.ag-node[role="button"]')].map((item) => item.getAttribute("aria-label") ?? "")
const writes = () => sent.filter((item) => item.method !== "GET").map((item) => `${item.method} ${item.path}`)

test("one diagram for both kinds: the account's Spaces, All Spaces, and each active agent once", async () => {
  const host = await mount()
  assert.deepEqual([...host.querySelectorAll(".ag-space")].map((item) => item.getAttribute("aria-label")), [
    "Space All Spaces: 1 agent", "Space Product: 2 agents", "Space Research: 2 agents", "Space Support notes: 1 agent",
  ])
  const labels = nodes(host)
  assert.equal(labels.length, 3, "revoked agents are not drawn")
  assert.ok(labels.some((label) => /^Cursor \(connected Dec 11\): Read-only · OAuth, All Spaces$/u.test(label)), labels.join(" | "))
  assert.ok(labels.some((label) => /^Cursor \(connected Dec 16\): Read-only · OAuth, Research$/u.test(label)), labels.join(" | "))
  assert.ok(labels.some((label) => /^Claude Code: Read and write · API key, Product$/u.test(label)), "a key Connect an agent issued is named by its client")
  assert.match(host.querySelector(".ag-center")?.textContent ?? "", /owner@example\.com/u, "the account is not cut")
  assert.doesNotMatch(host.querySelector(".agents-graph")?.textContent ?? "", /Unverified/iu, "no badge on every box")
  assert.equal(host.querySelectorAll(".ag-node .ag-note").length, 2, "the two Cursors carry the date each connected")
  assert.equal(writes().length, 0)
})

test("the table lists the agents by Space, with how each signs in and never a creation date as its last use", async () => {
  const host = await mount()
  const groups = [...host.querySelectorAll("table.ag-by-space tr.ag-group")].map((item) => item.textContent)
  assert.deepEqual(groups, ["All Spaces, including new ones · 1 agent", "Product · 1 agent · 1 more with all Spaces", "Research · 1 agent · 1 more with all Spaces"])
  const rows = [...host.querySelectorAll("table.ag-by-space tbody tr:not(.ag-group)")].map((item) => item.textContent ?? "")
  assert.match(rows[0] ?? "", /Cursor · connected Dec 11.*Older connection.*OAuth.*You.*Read-only.*Write access was not granted/u)
  assert.match(rows[1] ?? "", /Claude Code.*API key.*You.*Read and write/u)
  assert.match(rows[2] ?? "", /Cursor · connected Dec 16.*Not used yet/u)
  assert.doesNotMatch(host.textContent ?? "", /mcp:read/u, "permissions by name, never by code")
  assert.match(host.textContent ?? "", /Only the agents granted all Spaces reach this Space: Support notes\./u)
})

const ownKey = (id: string, name: string, extra: Readonly<Record<string, unknown>> = {}) => ({
  id, name, prefix: "mb_live_c3d4", capabilities: ["knowledge:read", "knowledge:write"], principal_id: SELF, created_by: SELF,
  created_at: "2026-12-12T11:00:00Z", last_used_at: "2026-12-20T08:00:00Z", ...extra,
})
const withOwnKeys = () => {
  ownKeys = [
    ownKey("key_own", "my laptop", { allowed_space_ids: ["col_b"], revealable: true }), ownKey("key_script", "nightly import"),
    ownKey("key_idle", "spare", { last_used_at: undefined }), ownKey("key_dead", "old laptop", { revoked_at: "2026-12-20T09:00:00Z" }),
  ]
  const agent = { created_at: "2026-12-20T08:00:00Z", client: "mcp", client_name: "claude-code" }
  logs = { key_own: [agent], key_script: [{ created_at: "2026-12-20T08:00:00Z", client: "sdk-python" }], key_dead: [agent] }
}

test("a key the owner made by hand and an agent uses is an agent, with the agent's name; revoking it is left to the API keys page", async () => {
  withOwnKeys()
  const host = await mount()
  assert.ok(nodes(host).some((label) => /^my laptop \(Claude Code\): Read and write · API key, Research$/u.test(label)), nodes(host).join(" | "))
  const row = [...host.querySelectorAll("table.ag-by-space tbody tr:not(.ag-group)")].find((item) => /my laptop/u.test(item.textContent ?? ""))
  assert.match(row?.textContent ?? "", /my laptop · Claude Code.*API key.*You.*Read and write/u)
  assert.doesNotMatch(host.textContent ?? "", /old laptop/u, "a revoked key of a person is not an agent")
  await click(row)
  assert.match(host.querySelector(".ag-detail")?.textContent ?? "", /Client\s*Claude Code.*uses a person's own API key.*Manage in API keys/u)
  assert.equal(buttonIn(host, ".ag-detail", "Revoke access"), undefined, "other programs may use the same key")
  assert.equal(buttonIn(host, ".ag-detail", "Show"), undefined)
})

test("the owner's other keys are told apart behind one link, with what the log says of each", async () => {
  withOwnKeys()
  const host = await mount()
  assert.doesNotMatch(host.textContent ?? "", /nightly import|spare/u, "not listed as agents")
  await click(buttonIn(host, ".ag-other-keys", "Show 2 other API keys"))
  const table = host.querySelector('table[aria-label="API keys without recorded agent use"]')
  const rows = [...(table?.querySelectorAll("tbody tr") ?? [])].map((item) => item.textContent ?? "")
  assert.equal(rows.length, 2)
  assert.match(rows[0] ?? "", /^nightly import.*You.*None recorded.*Python SDK/u)
  assert.match(rows[1] ?? "", /^spare.*You.*None recorded.*–.*Not used yet$/u)
  assert.match(host.querySelector(".ag-other-keys")?.textContent ?? "", /over MCP.*do not show whether an agent sent them/u)
})

test("Codex and Cursor are named by product, from the names they give themselves in MCP", async () => {
  ownKeys = [ownKey("key_codex", "build machine", { allowed_space_ids: ["col_b"] }), ownKey("key_cursor", "desk", { allowed_space_ids: ["col_b"] })]
  const request = { created_at: "2026-12-20T08:00:00Z", client: "mcp" }
  logs = { key_codex: [{ ...request, client_name: "codex-mcp-client" }], key_cursor: [{ ...request, client_name: "cursor-vscode" }] }
  const host = await mount()
  assert.ok(nodes(host).some((label) => label.startsWith("build machine (Codex): ")), nodes(host).join(" | "))
  assert.ok(nodes(host).some((label) => label.startsWith("desk (Cursor): ")), nodes(host).join(" | "))
  await click([...host.querySelectorAll("table.ag-by-space tbody tr:not(.ag-group)")].find((item) => /build machine · Codex/u.test(item.textContent ?? "")))
  assert.match(host.querySelector(".ag-detail")?.textContent ?? "", /Client\s*Codex/u)
  assert.doesNotMatch(host.textContent ?? "", /codex-mcp-client|cursor-vscode/u)
})

test("an agent whose writes need review says so in the diagram, the table and its details", async () => {
  agentKey = { capabilities: ["knowledge:read", "knowledge:write", "memory:candidate"] }
  agentMode = "proposal"
  const host = await mount()
  assert.ok(nodes(host).some((label) => /^Claude Code: Writes need review · API key, Product$/u.test(label)), nodes(host).join(" | "))
  assert.equal(host.querySelectorAll(".ag-edge.is-review").length, 1)
  await click(host.querySelector('.ag-node[aria-label^="Claude Code"]'))
  const detail = host.querySelector(".ag-detail")?.textContent ?? ""
  assert.match(detail, /Product · Editor · Writes need review/u)
  assert.match(detail, /Access\s*Read and write; writes need review/u)
  assert.match(detail, /writes need review\s*Files the agent creates are written directly\. Edits to other files become proposals/u, "what review leaves out")
  assert.match(detail, /Client\s*–/u, "the log holds no request of it any more: used, so never \"Not used yet\"")
})

test("the owner's key without a Space limit is one row under All Spaces, as the owner's own connection is", async () => {
  ownKeys = [ownKey("key_own", "my laptop")]
  logs = { key_own: [{ created_at: "2026-12-20T08:00:00Z", client: "mcp", client_name: "claude-code" }] }
  const host = await mount()
  const rows = [...host.querySelectorAll("table.ag-by-space tbody tr:not(.ag-group)")].filter((item) => /my laptop/u.test(item.textContent ?? ""))
  assert.equal(rows.length, 1)
  assert.equal(host.querySelector("table.ag-by-space tr.ag-group")?.textContent, "All Spaces, including new ones · 2 agents")
  assert.ok(nodes(host).some((label) => /^my laptop \(Claude Code\): Read and write · API key, All Spaces$/u.test(label)), nodes(host).join(" | "))
  await click(rows[0])
  assert.match(host.querySelector(".ag-detail")?.textContent ?? "", /Spaces\s*All Spaces, including new ones/u)
})

test("another person's key without a Space limit names the same Spaces in the table and in its details", async () => {
  agentKey = { allowed_space_ids: undefined, name: "coder" }
  const host = await mount()
  assert.ok(nodes(host).some((label) => /^coder: Read and write · API key, Product$/u.test(label)), nodes(host).join(" | "))
  await click(host.querySelector('.ag-node[aria-label^="coder"]'))
  assert.match(host.querySelector(".ag-detail dl")?.textContent ?? "", /Spaces\s*ProductKeys/u)
})

test("an agent whose key expired is not drawn; it is listed with the revoked ones, as expired", async () => {
  agentKey = { expires_at: "2026-01-01T00:00:00Z" }
  const host = await mount()
  assert.ok(nodes(host).every((label) => !label.startsWith("Claude Code")), nodes(host).join(" | "))
  await click(buttonIn(host, ".ag-revoked", "Show 3 revoked or expired agents"))
  const row = [...host.querySelectorAll('table[aria-label="Revoked and expired agents"] tbody tr')].find((item) => /API key expired/u.test(item.textContent ?? ""))
  assert.match(row?.textContent ?? "", /Claude Code/u)
  await click(row)
  assert.match(host.querySelector(".ag-detail h3")?.textContent ?? "", /Claude Code\s*API key expired/u)
})

test("a Member's page reads no keys and no request log, and names no key", async () => {
  withOwnKeys()
  const host = await mount("en", "member")
  assert.ok(sent.every((item) => item.path !== "/v2/api-keys" && item.path !== "/v2/request-logs"))
  assert.doesNotMatch(host.textContent ?? "", /my laptop|nightly import|spare|other API key/u)
})

test("revoked agents are behind one link and open their details from there", async () => {
  const host = await mount()
  assert.equal(host.querySelector('table[aria-label="Revoked and expired agents"]'), null)
  await click(buttonIn(host, ".ag-revoked", "Show 2 revoked or expired agents"))
  const table = host.querySelector('table[aria-label="Revoked and expired agents"]')
  assert.equal(table?.querySelectorAll("tbody tr").length, 2)
  await click(table?.querySelector("tbody tr"))
  assert.match(host.querySelector(".ag-detail h3")?.textContent ?? "", /Claude Code\s*Revoked/u)
  assert.equal(buttonIn(host, ".ag-detail", "Revoke access"), undefined)
})

test("a connection without write access offers to connect again, not Allow writes; revoking asks first", async () => {
  const host = await mount()
  await click(host.querySelector('.ag-node[aria-label^="Cursor (connected Dec 11)"]'))
  const detail = host.querySelector(".ag-detail")
  assert.ok(detail)
  assert.match(detail.textContent ?? "", /Publisher\s*Not confirmed\. The agent supplied its own name\./u, "the verification note is quiet and explained")
  assert.match(detail.textContent ?? "", /This agent connected again on Dec 16, 2026/u)
  assert.equal(buttonIn(host, ".ag-detail", "Allow writes"), undefined, "allowing writes would change nothing: the grant has no write scope")
  await click(buttonIn(host, ".ag-detail", /Connect again with write access/u))
  assert.equal(connects, 1)
  await arm(buttonIn(host, ".ag-detail", "Revoke access"))
  assert.deepEqual(writes(), [], "nothing is sent before the confirmation")
  await click(buttonIn(host, ".ag-detail", "Confirm revoke"))
  assert.deepEqual(writes(), ["DELETE /v2/oauth/connections/oac_1"])
  assert.equal(nodes(host).length, 2)
  assert.ok(buttonIn(host, ".ag-revoked", "Show 3 revoked or expired agents"))
})

test("the account switch says how many connections can write and asks before it changes every one", async () => {
  const host = await mount()
  assert.match(host.querySelector(".ag-writes")?.textContent ?? "", /0 of 2 MCP connections can write\. 2 were connected without write access; connect again to grant it\./u)
  await arm(buttonIn(host, ".ag-writes", "Turn off MCP writes"))
  assert.deepEqual(writes(), [])
  await click(buttonIn(host, ".ag-writes", "Confirm: turn off MCP writes"))
  assert.deepEqual(sent.filter((item) => item.method === "PATCH"), [{ method: "PATCH", path: "/v2/oauth/settings", body: { mcp_writes_enabled: false } }])
  assert.match(host.querySelector(".ag-center")?.textContent ?? "", /MCP WRITES OFF/u)
  assert.ok(buttonIn(host, ".ag-writes", "Turn on MCP writes"))
})

test("a deployment without MCP sign-in draws the API key agents alone, without an error", async () => {
  signIn = "absent"
  const host = await mount()
  assert.equal(host.querySelector(".ag-writes"), null)
  assert.equal(host.querySelector('[role="alert"]'), null)
  assert.deepEqual(nodes(host), ["Claude Code: Read and write · API key, Product"])
})

const EMPTY = /No agent is connected/u
const NOT_READ = /could not be read/u
/** No MCP connection, and the one agent's key is revoked: with everything read, there is no active agent. */
const withoutAgents = () => {
  noConnections = true
  agentKey = { revoked_at: "2026-12-18T00:00:00Z" }
}

test("a person's own key whose membership says proposal writes directly, in the diagram, the table and its details", async () => {
  noConnections = true
  ownRow = { role: "editor", write_mode: "proposal" }
  ownKeys = [ownKey("key_cursor", "Agent · cursor · 2026-12-18", { allowed_space_ids: ["col_b"] })]
  const host = await mount()
  assert.ok(nodes(host).some((label) => /^Cursor: Read and write · API key, Research$/u.test(label)), nodes(host).join(" | "))
  assert.equal(host.querySelectorAll(".ag-edge.is-review").length, 0)
  await click(host.querySelector('.ag-node[aria-label^="Cursor"]'))
  const detail = host.querySelector(".ag-detail")?.textContent ?? ""
  assert.match(detail, /Research · Editor · Writes apply directly/u)
  assert.doesNotMatch(detail, /need review|become proposals/u)
})

test("when the team's members cannot be read, no key is called reviewed and the page says what is missing", async () => {
  agentKey = { capabilities: ["knowledge:read", "knowledge:write"] }
  agentMode = "proposal"
  fail = /^\/v2\/team\/members/u
  const host = await mount()
  assert.ok(nodes(host).some((label) => /^Claude Code: Read and write · API key, Product$/u.test(label)), nodes(host).join(" | "))
  assert.match(host.querySelector(".ak-problems")?.textContent ?? "", /Team members could not be read\..*Retry/u)
  await click(host.querySelector('.ag-node[aria-label^="Claude Code"]'))
  assert.doesNotMatch(host.querySelector(".ag-detail")?.textContent ?? "", /writes need review/iu)
})

test("a key that may be a person's is not called reviewed, and its details say that this could not be confirmed", async () => {
  agentKey = { capabilities: ["knowledge:read", "knowledge:write"], issued_by_key_id: "key_root" }
  agentMode = "proposal"
  const host = await mount()
  assert.ok(nodes(host).some((label) => /^Claude Code: Read and write · API key, Product$/u.test(label)), nodes(host).join(" | "))
  await click(host.querySelector('.ag-node[aria-label^="Claude Code"]'))
  assert.match(host.querySelector(".ag-detail")?.textContent ?? "", /Whether writes made with this key need review could not be confirmed\./u)
})

test("\"No agent is connected\" is said only when every read succeeded", async () => {
  withoutAgents()
  const host = await mount()
  assert.match(host.textContent ?? "", EMPTY)
  assert.doesNotMatch(host.textContent ?? "", NOT_READ)
  assert.equal(host.querySelector(".ag-space")?.getAttribute("aria-label"), "Space Product: No agents")
})
for (const [label, path, told, status = 500] of [
  ["keys", /^\/v2\/api-keys/u, /API key agents could not be read\./u],
  ["keys, refused", /^\/v2\/api-keys/u, /API key agents could not be read\./u, 403],
  ["MCP connections", /^\/v2\/oauth\/connections/u, /MCP connections could not be read\./u],
  ["request logs, with only a person's used key", /^\/v2\/request-logs/u, /Request logs could not be read/u],
  ["team members", /^\/v2\/team\/members/u, /Team members could not be read\./u],
] as const) {
  test(`"No agent is connected" is not said when a read failed: ${label}`, async () => {
    withoutAgents()
    ownKeys = [ownKey("key_script", "nightly import")]
    fail = path
    failStatus = status
    const host = await mount()
    assert.doesNotMatch(host.textContent ?? "", EMPTY)
    assert.match(host.textContent ?? "", told)
    assert.equal(host.querySelector(".ag-space")?.getAttribute("aria-label"), "Space Product: No agents listed", "nor of one Space")
  })
}

test("a failed part is named, with the reason after it", async () => {
  fail = /^\/v2\/(?:api-keys|oauth\/connections)/u
  const host = await mount()
  const alerts = [...host.querySelectorAll('[role="alert"]')].map((item) => item.textContent ?? "")
  assert.equal(alerts.length, 2)
  assert.match(alerts[0] ?? "", /^MCP connections could not be read\. \S/u)
  assert.match(alerts[1] ?? "", /^API key agents could not be read\. \S/u)
})

test("a Member without connections is told who sees the API key agents, not that there are none", async () => {
  noConnections = true
  const host = await mount("en", "member")
  assert.doesNotMatch(host.textContent ?? "", EMPTY)
  assert.match(host.textContent ?? "", /You have not connected an agent.*Agents that use API keys are visible to Owners and Admins only\./u)
  assert.doesNotMatch(host.querySelector(".agents-graph")?.textContent ?? "", /NO AGENTS$|No agents$/u)
})

test("above 20 agents the diagram's count of each Space is the table's, those it does not draw included", async () => {
  noConnections = true
  // The agent used longest ago is the one that is not drawn, and the only one with every Space.
  ownKeys = [
    ownKey("key_all", "Agent · codex · 2026-12-01", { last_used_at: "2026-12-01T08:00:00Z" }),
    ...Array.from({ length: 24 }, (_, index) => ownKey(`key_${String(index)}`, "Agent · cursor · 2026-12-18", { allowed_space_ids: ["col_b"] })),
  ]
  const host = await mount()
  assert.equal(nodes(host).length, 20)
  assert.match(host.textContent ?? "", /The diagram shows 20 of 26 agents/u)
  assert.deepEqual([...host.querySelectorAll(".ag-space")].map((item) => item.getAttribute("aria-label")), [
    "Space All Spaces: 1 agent", "Space Product: 2 agents", "Space Research: 25 agents", "Space Support notes: 1 agent",
  ])
  assert.deepEqual([...host.querySelectorAll("table.ag-by-space tr.ag-group")].map((item) => item.textContent), [
    "All Spaces, including new ones · 1 agent", "Product · 1 agent · 1 more with all Spaces", "Research · 24 agents · 1 more with all Spaces",
  ])
})

test("Chinese: the same page in Chinese words", async () => {
  const host = await mount("zh")
  assert.match(host.querySelector("#agents-title")?.textContent ?? "", /按 Space 查看 Agent/u)
  assert.ok(nodes(host).some((label) => /^Cursor（12月11日 连接）|^Cursor \(12月11日 连接\)/u.test(label)), nodes(host).join(" | "))
  assert.match(host.textContent ?? "", /显示 2 个已吊销或已过期的 Agent/u)
  assert.match(host.textContent ?? "", /2 个 MCP 连接中有 0 个可写入。/u)
})
