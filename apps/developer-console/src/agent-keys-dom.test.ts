// The Connected agents page of the local edition (edition/local.tsx, pages/ConnectedAgents.tsx, pages/AgentKeys.tsx), rendered and clicked
// against a stand-in engine through the edition's real transport.
import assert from "node:assert/strict"
import { after, before, beforeEach, test } from "node:test"
import { act, createElement, type ComponentType, type Context } from "react"
import type { Root } from "react-dom/client"
import { Window } from "happy-dom"
import { createServer, type ViteDevServer } from "vite"

type I18n = typeof import("./i18n.ts")
type Language = import("./i18n.ts").Language
type Props = Readonly<Record<string, unknown>>

const window = new Window({ url: "http://127.0.0.1:4011/connections", width: 1280, height: 900 })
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

type Sent = { readonly method: string; readonly path: string; readonly body?: unknown }
const sent: Sent[] = []
let members: Record<string, { principal_id: string; role: string; write_mode: string }[]>
let capabilities: string[]
let revoked: Set<string>
/** Fields of the agent's key that a test changes: its capabilities, Spaces, metadata scope, expiry. */
let keyFields: Record<string, unknown>
/** The principals route refuses, as Mirabase Cloud's does for a console session. */
let principalsRefused = false

/** The engine and the serving process in one: every request the page makes arrives here. */
const realFetch = globalThis.fetch
globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
  const url = new URL(String(input), "http://127.0.0.1:4011")
  const method = init?.method ?? "GET"
  sent.push({ method, path: url.pathname.replace(/^\/api\/mirabase/u, ""), ...(typeof init?.body === "string" ? { body: JSON.parse(init.body) as unknown } : {}) })
  // The engine's routes arrive through the serving process's proxy (`/api/mirabase/v2/…`); its own are `/api/…`.
  const path = url.pathname.replace(/^\/api\/mirabase/u, "")
  if (path === "/api/agents") {
    return Response.json({ data: [
      { host: "claude-code", name: "Claude Code", status: "connected", steps: [{ host: "claude-code", status: "connected" }] },
      { host: "cursor", name: "Cursor", status: "pending", steps: [{ host: "cursor", status: "pending", snippet: "{\"mcpServers\":{}}" }] },
    ] })
  }
  if (path === "/v2/whoami") return Response.json({ principal_id: "prn_owner", effective_capabilities: ["knowledge:read", "knowledge:write", "knowledge:manage", "memory:confirm"] })
  if (path === "/v2/spaces" && method === "GET") {
    return Response.json({ data: [
      { id: "col_a", name: "Product", is_default: true, access_role: "owner", created_at: "2026-12-01T00:00:00Z" },
      { id: "col_b", name: "Research", is_default: false, access_role: "owner", created_at: "2026-12-01T00:00:00Z" },
    ] })
  }
  if (path === "/v2/principals") {
    // Mirabase Cloud: a console session does not read principals.
    if (principalsRefused) return new Response(JSON.stringify({ error: { code: "forbidden", message: "refused" } }), { status: 403, headers: { "content-type": "application/json" } })
    return Response.json({ data: [{ id: "prn_a", kind: "agent", roles: [], capabilities, created_at: "2026-12-02T00:00:00Z" }] })
  }
  if (path === "/v2/principals/prn_a" && method === "PATCH") {
    capabilities = (JSON.parse(String(init?.body)) as { grant_capabilities: string[] }).grant_capabilities
    return Response.json({})
  }
  if (path === "/v2/api-keys" && method === "POST") {
    const input = JSON.parse(String(init?.body)) as { name: string; grant_capabilities: string[] }
    return Response.json({
      id: "key_2", name: input.name, prefix: "mb_live_efgh", capabilities: input.grant_capabilities, principal_id: "prn_a",
      created_by: "prn_owner", created_at: "2026-12-11T00:00:00Z", token: "mb_live_efgh_test",
    })
  }
  if (path === "/v2/api-keys") {
    return Response.json({ data: [{
      id: "key_1", name: "coder", prefix: "mb_live_abcd", capabilities: ["knowledge:read", "knowledge:write"], allowed_space_ids: ["col_a", "col_b"],
      principal_id: "prn_a", created_by: "prn_owner", created_at: "2026-12-06T00:00:00Z", last_used_at: "2026-12-10T08:00:00Z", ...keyFields,
      ...(revoked.has("key_1") ? { revoked_at: "2026-12-11T00:00:00Z" } : {}),
    }] })
  }
  if (path === "/v2/api-keys/key_1" && method === "DELETE") { revoked.add("key_1"); return Response.json({}) }
  if (path === "/v2/api-keys/key_1/reveal" && method === "POST") {
    return Response.json({ id: "key_1", name: "coder", prefix: "mb_live_abcd", capabilities: ["knowledge:read"], revealable: true, token: "mb_live_abcd_shown" })
  }
  if (path === "/v2/request-logs") return Response.json({ data: [{ created_at: "2026-12-10T08:00:00Z", client: "mcp", client_name: "Claude Code" }] })
  const list = /^\/v2\/spaces\/([^/]+)\/members$/u.exec(path)
  if (list !== null) return Response.json({ data: members[list[1]!] ?? [] })
  const one = /^\/v2\/spaces\/([^/]+)\/members\/([^/]+)$/u.exec(path)
  if (one !== null && method === "PUT") {
    const change = JSON.parse(String(init?.body)) as { role: string; write_mode?: string }
    members[one[1]!] = (members[one[1]!] ?? []).map((item) => (item.principal_id === one[2] ? { ...item, ...change } : item))
    return Response.json({})
  }
  if (one !== null && method === "DELETE") {
    if (one[1] === "col_b") return new Response(JSON.stringify({ error: { code: "space_busy", message: "The Space is busy." } }), { status: 409, headers: { "content-type": "application/json" } })
    members[one[1]!] = (members[one[1]!] ?? []).filter((item) => item.principal_id !== one[2])
    return new Response(null, { status: 204 })
  }
  return new Response(JSON.stringify({ error: { code: "not_found", message: "not found" } }), { status: 404, headers: { "content-type": "application/json" } })
}

let server: ViteDevServer
let createRoot: typeof import("react-dom/client").createRoot
let i18n: I18n
let edition: { readonly hasRoute: (path: string) => boolean; readonly createApi: (lost: () => void) => unknown; readonly Page: ComponentType<Props> }

before(async () => {
  ;({ createRoot } = await import("react-dom/client"))
  server = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent", optimizeDeps: { noDiscovery: true }, cacheDir: "node_modules/.vite/test-agent-keys-dom" })
  i18n = await server.ssrLoadModule("/src/i18n.ts") as I18n
  ;({ edition } = await server.ssrLoadModule("/src/edition/local.tsx") as { edition: typeof edition })
  // The edition reads its pages when first drawn (React.lazy): transformed here once, so a test waits for the page,
  // not for the dev server to compile it.
  for (const page of ["ConnectedAgents", "LocalAgentConnect", "Members", "Processing"]) await server.ssrLoadModule(`/src/pages/${page}.tsx`)
})
after(async () => {
  await server.close()
  await window.happyDOM.close()
  globalThis.fetch = realFetch
})

let root: Root | undefined
beforeEach(() => {
  if (root !== undefined) act(() => { root?.unmount() })
  root = undefined
  document.body.innerHTML = '<main id="main"><div id="root"></div></main>'
  sent.length = 0
  revoked = new Set()
  keyFields = {}
  capabilities = ["knowledge:read", "knowledge:write"]
  principalsRefused = false
  members = {
    col_a: [{ principal_id: "prn_a", role: "editor", write_mode: "proposal" }],
    col_b: [{ principal_id: "prn_a", role: "editor", write_mode: "proposal" }],
  }
})

const settle = async () => { await act(async () => { await new Promise((resolve) => { setTimeout(resolve, 30) }) }) }

async function mount(language: Language = "en"): Promise<HTMLElement> {
  const host = document.getElementById("root") as unknown as HTMLElement
  root = createRoot(host)
  const context = i18n.LanguageContext as Context<{ language: Language; t: import("./i18n.ts").Translate; setLanguage: (language: Language) => void }>
  const props = { api: edition.createApi(() => undefined), route: "/connections", session: { principal_id: "prn_owner" }, features: new Set<string>(), navigate: () => undefined }
  await act(async () => {
    root?.render(createElement(context.Provider, { value: { language, t: i18n.translator(language), setLanguage: () => undefined } }, createElement(edition.Page, props)))
  })
  await settle()
  return host
}

const click = async (element: Element | null | undefined) => {
  assert.ok(element, "nothing to click")
  await act(async () => { (element as unknown as HTMLElement).dispatchEvent(new MouseEvent("click", { bubbles: true })) })
  await settle()
}
/** The confirm button ignores a click that lands on it within a moment of appearing (a double click on the trigger). */
const arm = async (element: Element | null | undefined) => {
  await click(element)
  await act(async () => { await new Promise((resolve) => { setTimeout(resolve, 450) }) })
}
const button = (host: HTMLElement, text: string) => [...host.querySelectorAll(".ag-detail button")].find((item) => item.textContent?.trim() === text)
const agentNode = (host: HTMLElement) => host.querySelector('.ag-node[role="button"]')
const writes = () => sent.filter((item) => item.method !== "GET").map((item) => `${item.method} ${item.path}`)

test("the local edition lists /connections and draws it without one request to the sign-in routes", async () => {
  assert.equal(edition.hasRoute("/connections"), true)
  const host = await mount()
  assert.equal(host.querySelector("h1")?.textContent, "Connected agents")
  assert.ok(sent.some((item) => item.path === "/v2/principals") && sent.some((item) => item.path === "/api/agents"))
  assert.deepEqual(sent.filter((item) => item.path.startsWith("/v2/oauth")), [], "no /v2/oauth request: the local transport would answer 404")
  assert.equal(writes().length, 0, "drawing the page changes nothing")
  const label = agentNode(host)?.getAttribute("aria-label") ?? ""
  assert.match(label, /coder/u)
  assert.match(label, /Writes need review/u)
  assert.match(label, /API key/u)
  assert.match(label, /Product, Research/u, "the box names the Spaces it reaches")
  const spaces = [...host.querySelectorAll(".ag-space")].map((item) => item.getAttribute("aria-label"))
  assert.deepEqual(spaces, ["Space Product: 1 agent", "Space Research: 1 agent"], "every Space of the account is drawn with its agents")
  assert.match(host.querySelector(".ag-howto")?.textContent ?? "", /Connect another agent/u)
  const hosts = host.querySelector(".ak-hosts")
  assert.match(hosts?.textContent ?? "", /Configured on this computer/u)
  assert.match(hosts?.textContent ?? "", /Claude Code\s*Configured/u)
  assert.match(hosts?.textContent ?? "", /Cursor\s*Not configured/u)
  assert.ok(hosts?.querySelector("details"), "a host that is not configured offers its snippet")
})

test("selecting the agent shows both Spaces with role and write mode, its key and the client it last used", async () => {
  const host = await mount()
  await click(agentNode(host))
  const detail = host.querySelector(".ag-detail")?.textContent ?? ""
  assert.match(detail, /Claude Code/u)
  assert.match(detail, /Product · Editor · Writes need review/u)
  assert.match(detail, /Research · Editor · Writes need review/u)
  assert.match(detail, /Keys\s*coder · Limited to 2 Spaces/u)
  assert.doesNotMatch(detail, /mb_live_/u, "no key prefix code")
  assert.match(detail, /Capabilities\s*Read and search, Write files/u, "capabilities by name, not code")
  assert.ok(host.querySelector('.ag-detail a[href="/logs?key=key_1&range=7d"]'), "View requests links to the agent's key")
  assert.match(host.querySelector(".ag-detail .ag-tech")?.textContent ?? "", /Agent ID\s*prn_a/u)
})

test("a key the deployment keeps a copy of can be shown again from the agent, to connect it on another machine", async () => {
  const host = await mount()
  await click(agentNode(host))
  assert.equal(button(host, "Show key"), undefined, "a key without a copy offers nothing to show")
  if (root !== undefined) act(() => { root?.unmount() })
  document.body.innerHTML = '<main id="main"><div id="root"></div></main>'
  keyFields = { revealable: true }
  const again = await mount()
  await click(agentNode(again))
  await click(button(again, "Show key"))
  assert.ok(writes().includes("POST /v2/api-keys/key_1/reveal"))
  assert.match(again.querySelector(".ag-detail")?.textContent ?? "", /mb_live_abcd_shown/u)
  await click(button(again, "Hide key"))
  assert.doesNotMatch(again.querySelector(".ag-detail")?.textContent ?? "", /mb_live_abcd_shown/u)
})

test("make read-only asks for confirmation, then sends the capability change and one viewer membership per Space", async () => {
  const host = await mount()
  await click(agentNode(host))
  await arm(button(host, "Set read-only"))
  assert.equal(writes().length, 0, "nothing is sent before the confirmation")
  await click(button(host, "Confirm read-only"))
  assert.deepEqual(sent.filter((item) => item.method !== "GET"), [
    { method: "PATCH", path: "/v2/principals/prn_a", body: { grant_capabilities: ["knowledge:read"] } },
    { method: "PUT", path: "/v2/spaces/col_a/members/prn_a", body: { role: "viewer" } },
    { method: "PUT", path: "/v2/spaces/col_b/members/prn_a", body: { role: "viewer" } },
  ])
  assert.match(agentNode(host)?.getAttribute("aria-label") ?? "", /Read-only/u)
  assert.ok(button(host, "Allow writes"), "the reverse is offered: the console's key holds knowledge:write")
})

test("disconnect revokes the key and removes the memberships; the one that failed is named and the rest is done", async () => {
  const host = await mount()
  await click(agentNode(host))
  await arm(button(host, "Revoke access"))
  await click(button(host, "Confirm revoke"))
  assert.deepEqual(writes(), ["DELETE /v2/api-keys/key_1", "DELETE /v2/spaces/col_a/members/prn_a", "DELETE /v2/spaces/col_b/members/prn_a"])
  const alert = host.querySelector('[role="alert"]')?.textContent ?? ""
  assert.match(alert, /Some changes were not applied/u)
  assert.match(alert, /Remove from Research: This Space is busy/u)
  assert.equal(agentNode(host), null, "a revoked agent is not drawn in the diagram")
  const revealed = [...host.querySelectorAll(".ag-revoked button")].find((item) => /Show 1 revoked or expired agent/u.test(item.textContent ?? ""))
  assert.ok(revealed, "the revoked agent is behind one link")
  await click(revealed)
  assert.match(host.querySelector('table[aria-label="Revoked and expired agents"]')?.textContent ?? "", /coder\s*API key/u)
})

test("Chinese: the page and the section are named", async () => {
  const host = await mount("zh")
  assert.equal(host.querySelector("h1")?.textContent, "已连接的 Agent")
  assert.match(host.textContent ?? "", /按 Space 查看 Agent/u)
  assert.match(agentNode(host)?.getAttribute("aria-label") ?? "", /Product、Research/u)
  assert.match(host.textContent ?? "", /本机配置/u)
})

test("Issue key for a tag-scoped agent with an expiring key: the form keeps the scope and caps the expiry", async () => {
  keyFields = { allowed_space_ids: ["col_a"], metadata_scope: { customer: ["acme"] }, expires_at: "2027-01-15T08:00:00Z" }
  const host = await mount()
  await click(agentNode(host))
  assert.match(host.querySelector(".ag-detail")?.textContent ?? "", /Member; no key allows it/u)
  await click(button(host, "Issue key"))
  const form = host.querySelector(".ag-detail form")
  assert.ok(form, "the key form opens")
  const scope = form.querySelectorAll('input[type="checkbox"]')
  const locked = [...scope].find((item) => (item as unknown as HTMLInputElement).disabled && (item as unknown as HTMLInputElement).checked)
  assert.ok(locked, "the metadata scope option is checked and cannot be cleared")
  assert.match(form.textContent ?? "", /customer/u)
  const date = form.querySelector('input[type="date"]') as unknown as HTMLInputElement
  assert.equal(date.value, "2027-01-15", "the expiry starts at the old key's")
  assert.equal(date.getAttribute("max"), "2027-01-15")
})

test("allow writes for an agent connected read-only changes the agent, then opens a key with write access", async () => {
  capabilities = ["knowledge:read"]
  keyFields = { capabilities: ["knowledge:read"] }
  members = { col_a: [{ principal_id: "prn_a", role: "viewer", write_mode: "direct" }], col_b: [{ principal_id: "prn_a", role: "viewer", write_mode: "direct" }] }
  const host = await mount()
  await click(agentNode(host))
  await arm(button(host, "Allow writes"))
  await click(button(host, "Confirm allow writes"))
  assert.deepEqual(writes(), [
    "PUT /v2/spaces/col_a/members/prn_a", "PUT /v2/spaces/col_b/members/prn_a", "PATCH /v2/principals/prn_a",
  ])
  assert.deepEqual(capabilities, ["knowledge:read", "knowledge:write"])
  assert.match(agentNode(host)?.getAttribute("aria-label") ?? "", /Read-only/u, "the key was issued read-only, so the agent still cannot write")
  const form = host.querySelector(".ag-detail form")
  assert.match(form?.querySelector("h2")?.textContent ?? "", /Issue a key with write access for “coder”/u)
  const checked = [...(form?.querySelectorAll('input[type="checkbox"]') ?? [])]
    .filter((item) => (item as unknown as HTMLInputElement).checked).map((item) => item.parentElement?.textContent ?? "")
  assert.ok(checked.some((text) => /write/iu.test(text)), "file writes are offered and selected")
  assert.equal(button(host, "Allow writes"), undefined, "running the change again would do nothing")
})

/** Opens "Issue a key with write access" for the agent (its key read-only, the agent allowed to write). */
async function openWriteKeyForm(): Promise<{ host: HTMLElement; form: Element }> {
  const host = await mount()
  await click(agentNode(host))
  await click([...host.querySelectorAll(".ag-detail button")].find((item) => item.textContent?.trim() === "Issue key"
    && /write/iu.test(item.parentElement?.textContent ?? "")))
  const form = host.querySelector(".ag-detail form")
  assert.ok(form, "the key form opens")
  assert.match(form.querySelector("h2")?.textContent ?? "", /Issue a key with write access for “coder”/u)
  return { host, form }
}
const limitBox = (form: Element) => [...form.querySelectorAll("label.check")]
  .find((item) => item.textContent?.trim() === "Limit to specific Spaces")?.querySelector("input") as unknown as HTMLInputElement | null
const spaceLabels = (form: Element, onlyTicked = false) => [...form.querySelectorAll(".check-grid label")]
  .filter((item) => !onlyTicked || (item.querySelector("input") as unknown as HTMLInputElement | null)?.checked === true)
  .map((item) => item.textContent?.trim())
  .filter((text) => text === "Product" || text === "Research")
const submitForm = async (form: Element) => {
  await act(async () => { form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }) as unknown as globalThis.Event) })
  await settle()
}
const createBody = () => sent.find((item) => item.method === "POST" && item.path === "/v2/api-keys")?.body as Record<string, unknown> | undefined

test("the key with write access keeps the current key's Spaces: member of both, key limited to one, limit locked", async () => {
  capabilities = ["knowledge:read", "knowledge:write"]
  keyFields = { capabilities: ["knowledge:read"], allowed_space_ids: ["col_a"] }
  const { form } = await openWriteKeyForm()
  assert.deepEqual(spaceLabels(form), ["Product"], "a Space the current key does not allow is not offered, though the agent is a member")
  assert.deepEqual(spaceLabels(form, true), ["Product"], "only the current key's Space starts ticked")
  const limit = limitBox(form)
  assert.ok(limit, "the Space limit option is shown")
  assert.equal(limit.checked, true)
  assert.equal(limit.disabled, true, "the limit cannot be cleared, so the new key cannot reach every Space")
  await submitForm(form)
  const body = createBody()
  assert.ok(body, "the key is requested")
  assert.deepEqual(body.allowed_space_ids, ["col_a"])
  assert.deepEqual(body.grant_capabilities, ["knowledge:read", "knowledge:write"])
})

test("the key with write access drops a Space the console cannot see instead of sending it unseen", async () => {
  capabilities = ["knowledge:read", "knowledge:write"]
  keyFields = { capabilities: ["knowledge:read"], allowed_space_ids: ["col_a", "col_gone"] }
  const { form } = await openWriteKeyForm()
  assert.deepEqual(spaceLabels(form, true), ["Product"])
  await submitForm(form)
  assert.deepEqual(createBody()?.allowed_space_ids, ["col_a"])
})

test("the key with write access for a key without a Space limit opens without one and sends none", async () => {
  capabilities = ["knowledge:read", "knowledge:write"]
  keyFields = { capabilities: ["knowledge:read"], allowed_space_ids: undefined }
  const { form } = await openWriteKeyForm()
  const limit = limitBox(form)
  assert.ok(limit)
  assert.equal(limit.checked, false, "the limit starts unticked, as the current key has none")
  assert.deepEqual(spaceLabels(form), [], "no Space list until the limit is ticked")
  await submitForm(form)
  const body = createBody()
  assert.ok(body, "the key is requested")
  assert.equal("allowed_space_ids" in body, false)
})

test("the key with write access for a key limited to no Space says so and sends nothing", async () => {
  capabilities = ["knowledge:read", "knowledge:write"]
  keyFields = { capabilities: ["knowledge:read"], allowed_space_ids: [] }
  const { form } = await openWriteKeyForm()
  assert.match(form.textContent ?? "", /None of the current key's Spaces is available/u)
  assert.equal(limitBox(form)?.disabled, true)
  await submitForm(form)
  assert.equal(createBody(), undefined)
  assert.match(form.textContent ?? "", /Select at least one Space/u)
})

test("where principals cannot be read, each key is one agent: its details offer revoking and name the API keys page", async () => {
  principalsRefused = true
  keyFields = { name: "Agent · cursor · 2026-12-06", principal_id: "prn_owner" }
  const host = await mount()
  const label = agentNode(host)?.getAttribute("aria-label") ?? ""
  assert.match(label, /^Cursor: /u, "a key Connect an agent issued is named by its client")
  await click(agentNode(host))
  const detail = host.querySelector(".ag-detail")?.textContent ?? ""
  assert.match(detail, /Revoking access revokes this key\.\s*Manage in API keys/u)
  assert.equal(button(host, "Set read-only"), undefined, "a key alone cannot be made read-only here")
  assert.ok(button(host, "Revoke access"))
})

test("the page is drawn once: a placeholder until every read settles, then the diagram, never a section after it", async () => {
  const host = document.getElementById("root") as unknown as HTMLElement
  root = createRoot(host)
  const context = i18n.LanguageContext as Context<{ language: Language; t: import("./i18n.ts").Translate; setLanguage: (language: Language) => void }>
  const props = { api: edition.createApi(() => undefined), route: "/connections", session: { principal_id: "prn_owner" }, features: new Set<string>(), navigate: () => undefined }
  act(() => {
    root?.render(createElement(context.Provider, { value: { language: "en", t: i18n.translator("en"), setLanguage: () => undefined } }, createElement(edition.Page, props)))
  })
  assert.equal(host.querySelector(".ag-section")?.getAttribute("aria-busy"), "true")
  assert.ok(host.querySelector(".ag-pending"), "the diagram's place is held")
  assert.equal(host.querySelector(".agents-graph"), null)
  await settle()
  assert.equal(host.querySelector(".ag-pending"), null)
  assert.ok(host.querySelector(".agents-graph svg"))
  assert.ok(host.querySelector("table.ag-by-space"))
})
