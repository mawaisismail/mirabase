// The Keys page with keys that can be shown again (`POST /v2/api-keys/{id}/reveal`), rendered and clicked against a
// stand-in engine: Show key on revealable keys, Reissue on keys without a copy, the shown key hiding itself, the
// errors, and the option to issue a key that is shown only once.
import assert from "node:assert/strict"
import { after, before, beforeEach, test } from "node:test"
import { act, createElement, type ComponentType, type Context } from "react"
import type { Root } from "react-dom/client"
import { Window } from "happy-dom"
import { createServer, defaultClientConditions, defaultServerConditions, type ViteDevServer } from "vite"

type I18n = typeof import("./i18n.ts")
type Language = import("./i18n.ts").Language
type Props = Readonly<Record<string, unknown>>

const ENGINE = "http://127.0.0.1:4010"
const window = new Window({ url: "http://127.0.0.1:4011/keys", width: 1280, height: 900 })
const DOM_GLOBALS = [
  "window", "document", "location", "history", "sessionStorage", "localStorage", "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame",
  "Node", "Element", "HTMLElement", "SVGElement", "HTMLButtonElement", "HTMLInputElement", "Text", "Event", "KeyboardEvent",
  "MouseEvent", "FocusEvent", "InputEvent", "MutationObserver", "ResizeObserver", "dispatchEvent", "CSS", "matchMedia",
] as const
for (const name of DOM_GLOBALS) {
  const value = (window as unknown as Record<string, unknown>)[name]
  Object.defineProperty(globalThis, name, { value: typeof value === "function" && !/^[A-Z]/u.test(name) ? value.bind(window) : value, configurable: true, writable: true })
}
Object.defineProperty(globalThis, "navigator", { value: window.navigator, configurable: true })
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const TOKEN = `mb_live_test_${"x".repeat(32)}`
const KEY = { prefix: "mb_live_abcd", capabilities: ["knowledge:read"], created_at: "2026-12-01T00:00:00Z" }
const KEYS = [
  { ...KEY, id: "key_shown", name: "laptop", revealable: true },
  { ...KEY, id: "key_old", name: "old agent", revealable: false, reveal_unavailable: "not_sealed" },
  { ...KEY, id: "key_once", name: "ci", revealable: false, reveal_unavailable: "opted_out" },
]
const json = (status: number, body: unknown): Response => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })

type Sent = { readonly method: string; readonly path: string; readonly body?: unknown }
let sent: Sent[] = []
let keys: readonly Record<string, unknown>[] = KEYS
let revealAnswer: () => Response = () => json(200, { ...KEYS[0], token: TOKEN })
let features: readonly string[] = []

function engine(method: string, path: string, body: unknown): Response {
  if (method === "GET" && path === "/v2/api-keys") return json(200, { data: keys })
  if (method === "GET" && path === "/.well-known/mirabase") return json(200, { service: "mirabase-service", features })
  if (method === "POST" && path === "/v2/api-keys/key_shown/reveal") return revealAnswer()
  if (method === "POST" && path === "/v2/api-keys") {
    const input = body as { name: string; grant_capabilities: string[]; revealable?: boolean }
    return json(201, { ...KEY, id: "key_new", name: input.name, capabilities: input.grant_capabilities, revealable: input.revealable !== false, token: TOKEN })
  }
  if (method === "DELETE" && path === "/v2/api-keys/key_shown") return json(200, { ...KEYS[0], revoked_at: "2026-12-18T00:00:00Z" })
  if (method === "GET" && path === "/v2/spaces") return json(200, { data: [{ id: "col_a", name: "Default", is_default: true, created_at: "2026-12-01T00:00:00Z" }] })
  if (method === "GET") return json(200, { data: [] })
  return json(404, { error: { code: "not_found", message: "Not Found" } })
}

let server: ViteDevServer
let createRoot: typeof import("react-dom/client").createRoot
let i18n: I18n
let Keys: ComponentType<Props>
let ShownKey: ComponentType<Props>
let createApi: typeof import("./api.ts").createApi

before(async () => {
  ;({ createRoot } = await import("react-dom/client"))
  server = await createServer({
    mode: "selfhost",
    server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", logLevel: "silent", optimizeDeps: { noDiscovery: true },
    cacheDir: "node_modules/.vite/test-key-reveal-dom",
    resolve: { conditions: ["mirabase-local", ...defaultClientConditions] },
    ssr: { resolve: { conditions: ["mirabase-local", ...defaultServerConditions] } },
  })
  i18n = await server.ssrLoadModule("/src/i18n.ts") as I18n
  ;({ createApi } = await server.ssrLoadModule("/src/api.ts") as typeof import("./api.ts"))
  ;({ Keys } = await server.ssrLoadModule("/src/pages/Keys.tsx") as { Keys: ComponentType<Props> })
  ;({ ShownKey } = await server.ssrLoadModule("/src/pages/KeyPanels.tsx") as { ShownKey: ComponentType<Props> })
})
after(async () => {
  if (root !== undefined) act(() => { root?.unmount() })
  root = undefined
  await new Promise((resolve) => setTimeout(resolve, 100))
  await server.close()
  await window.happyDOM.close()
})

let root: Root | undefined
beforeEach(() => {
  if (root !== undefined) act(() => { root?.unmount() })
  root = undefined
  document.body.innerHTML = '<main id="main"><div id="root"></div></main>'
  sent = []
  keys = KEYS
  features = []
  revealAnswer = () => json(200, { ...KEYS[0], token: TOKEN })
})

const pause = (ms: number) => new Promise((resolve) => { setTimeout(resolve, ms) })
const settle = async () => { await act(async () => { await pause(30) }) }
const textOf = (element: Element | null | undefined): string => (element?.textContent ?? "").replace(/\s+/gu, " ").trim()

const api = () => createApi(ENGINE, async (input, init) => {
  const url = new URL(String(input))
  const method = (init?.method ?? "GET").toUpperCase()
  const body = typeof init?.body === "string" ? JSON.parse(init.body) as unknown : undefined
  sent.push({ method, path: url.pathname, ...(body === undefined ? {} : { body }) })
  return engine(method, url.pathname, body)
})

async function mount(page: ComponentType<Props>, props: Props, language: Language = "en"): Promise<HTMLElement> {
  const host = document.getElementById("root") as unknown as HTMLElement
  root = createRoot(host)
  const context = i18n.LanguageContext as Context<{ language: Language; t: import("./i18n.ts").Translate; setLanguage: (language: Language) => void }>
  await act(async () => {
    root?.render(createElement(context.Provider, { value: { language, t: i18n.translator(language), setLanguage: () => undefined } }, createElement(page, props)))
  })
  await settle()
  return host
}
const OWNER = { account_id: "ten_local", tenant_id: "ten_local", principal_id: "prn_root", role: "owner" }
const mountKeys = (language: Language = "en") => mount(Keys, { api: api(), session: OWNER }, language)

const click = async (element: Element | null | undefined) => {
  assert.ok(element, "nothing to click")
  await act(async () => { (element as unknown as HTMLElement).dispatchEvent(new MouseEvent("click", { bubbles: true })) })
  await settle()
}
const row = (host: HTMLElement, name: string) => [...host.querySelectorAll(".key-table tbody tr")].find((item) => item.querySelector(".key-open")?.textContent === name)
const buttonIn = (scope: Element | null | undefined, label: string) => [...(scope?.querySelectorAll("button") ?? [])].find((item) => item.textContent?.trim() === label) as unknown as HTMLButtonElement | undefined
const writes = () => sent.filter((item) => item.method !== "GET")

test("Show key is offered only on keys that can be shown again; a key without a copy offers Reissue and says why", async () => {
  const host = await mountKeys()
  assert.ok(buttonIn(row(host, "laptop"), "Show key"))
  assert.ok(buttonIn(row(host, "laptop"), "Rotate"))
  const old = row(host, "old agent")
  assert.equal(buttonIn(old, "Show key"), undefined)
  assert.ok(buttonIn(old, "Reissue"), "rotation is offered as Reissue")
  assert.equal(buttonIn(old, "Rotate"), undefined)
  assert.match(textOf(old), /Cannot be shown again/u)
  const once = row(host, "ci")
  assert.equal(buttonIn(once, "Show key"), undefined)
  assert.ok(buttonIn(once, "Rotate"), "a key issued to be shown once is rotated as usual")
  assert.doesNotMatch(textOf(once), /Cannot be shown again/u)
  assert.equal(writes().length, 0, "drawing the page changes nothing")
})

test("the detail of a key says whether it can be shown again, and why not", async () => {
  const host = await mountKeys()
  await click(row(host, "old agent")?.querySelector(".key-open"))
  assert.match(textOf(host.querySelector(".key-detail")), /Show again\s*Not available: issued before keys could be shown again\. Reissue the key to show it again\./u)
  await click(row(host, "laptop")?.querySelector(".key-open"))
  assert.match(textOf(host.querySelector(".key-detail")), /Show again\s*Available to administrators/u)
})

test("Show key asks the engine, shows the token with a copy button, locks the other actions, and Hide key removes it", async () => {
  const host = await mountKeys()
  await click(buttonIn(row(host, "laptop"), "Show key"))
  assert.deepEqual(writes(), [{ method: "POST", path: "/v2/api-keys/key_shown/reveal" }])
  const panel = host.querySelector(".reveal")
  assert.equal(textOf(panel?.querySelector("h2")), "Key “laptop”")
  assert.match(textOf(panel), /hidden again after 60 seconds/u)
  assert.equal(panel?.querySelector("pre code")?.textContent, TOKEN)
  assert.ok(panel?.querySelector(".code-bar button"), "a copy button")
  // One filled button in the key list: Hide key. New key and the actions that would replace the token wait until it is
  // hidden. (The local edition's agent form above the list is its own view.)
  assert.deepEqual([...host.querySelectorAll(".button-primary:not([disabled])")].filter((item) => item.closest(".agent-connect") === null).map((item) => item.textContent), ["Hide key"])
  assert.equal(buttonIn(panel, "Hide key")?.className.includes("button-primary"), true)
  assert.equal(buttonIn(row(host, "laptop"), "Show key")?.disabled, true)
  assert.equal(buttonIn(row(host, "laptop"), "Rotate")?.disabled, true)
  await click(buttonIn(panel, "Hide key"))
  assert.equal(host.querySelector(".reveal"), null)
  assert.ok(!(host.textContent ?? "").includes(TOKEN), "the token is gone from the page")
})

test("a shown key hides itself after its time", async () => {
  // The panel's own timer is caught and fired by hand. With a real one, a slow machine can hide the key before the
  // first check runs.
  const hideAfterMs = 60_123
  const realSetTimeout = globalThis.setTimeout
  const caught: (() => void)[] = []
  globalThis.setTimeout = ((run: () => void, ms?: number, ...rest: unknown[]) => {
    if (ms !== hideAfterMs) return realSetTimeout(run, ms, ...rest)
    caught.push(run)
    return realSetTimeout(() => {}, 0)
  }) as typeof setTimeout
  try {
    let hidden = 0
    const host = await mount(ShownKey, { shown: { ...KEYS[0], token: TOKEN }, hideAfterMs, onHide: () => { hidden += 1 } })
    assert.equal(host.querySelector("pre code")?.textContent, TOKEN)
    assert.equal(hidden, 0)
    assert.ok(caught.length > 0, "the panel starts a timer of hideAfterMs")
    await act(async () => { caught.at(-1)?.() })
    assert.equal(hidden, 1)
  } finally {
    globalThis.setTimeout = realSetTimeout
  }
})

test("revoking the key on screen hides it", async () => {
  const host = await mountKeys()
  await click(buttonIn(row(host, "laptop"), "Show key"))
  assert.ok(host.querySelector(".reveal"))
  await click(buttonIn(row(host, "laptop"), "Revoke"))
  await act(async () => { await pause(450) })
  await click(buttonIn(row(host, "laptop"), "Confirm revocation") ?? buttonIn(row(host, "laptop"), i18n.translator("en")("common.confirmRevoke")))
  assert.ok(writes().some((item) => item.method === "DELETE" && item.path === "/v2/api-keys/key_shown"))
  assert.equal(host.querySelector(".reveal"), null)
})

test("a refusal is said in words, in both languages", async () => {
  revealAnswer = () => json(429, { error: { code: "key_reveal_limit_reached", message: "limit", retryable: true } })
  const host = await mountKeys()
  await click(buttonIn(row(host, "laptop"), "Show key"))
  assert.equal(host.querySelector(".reveal"), null)
  assert.match(textOf(host.querySelector('[role="alert"]')), /Keys were shown too often in the last hour\. Try again later\./u)
  act(() => { root?.unmount() })
  root = undefined
  document.body.innerHTML = '<main id="main"><div id="root"></div></main>'
  revealAnswer = () => json(403, { error: { code: "recent_sign_in_required", message: "sign in" } })
  const zh = await mountKeys("zh")
  await click(buttonIn(row(zh, "laptop"), "显示 Key"))
  assert.match(textOf(zh.querySelector('[role="alert"]')), /请重新登录后再显示此 Key。/u)
})

test("the new key form offers a key shown only once when the deployment keeps copies, and sends revealable: false", async () => {
  const host = await mountKeys()
  await click(buttonIn(host, "New key"))
  const form = host.querySelector("form.panel:not(.agent-connect)")
  assert.ok(form)
  const option = [...form.querySelectorAll("label.check")].find((item) => /Show this key only when it is issued/u.test(item.textContent ?? ""))
  assert.ok(option, "the option is offered")
  const box = option.querySelector("input") as unknown as HTMLInputElement
  assert.equal(box.checked, false, "keys can be shown again by default")
  ;(form.querySelector("input[maxlength]") as unknown as HTMLInputElement | null)?.focus()
  const name = form.querySelector("input[maxlength]") as unknown as HTMLInputElement
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(name) as object, "value")?.set
    setter?.call(name, "ci")
    name.dispatchEvent(new Event("input", { bubbles: true }) as unknown as globalThis.Event)
  })
  await click(box)
  assert.equal(box.checked, true)
  await act(async () => { form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }) as unknown as globalThis.Event) })
  await settle()
  const body = writes().find((item) => item.method === "POST" && item.path === "/v2/api-keys")?.body as Record<string, unknown> | undefined
  assert.ok(body, "the key is requested")
  assert.equal(body.revealable, false)
  assert.match(textOf(host.querySelector(".reveal")), /This is the only time it is shown/u)
})

test("on a deployment that keeps no copies the form offers no such option, and the page shows nothing new", async () => {
  keys = KEYS.map((key) => ({ ...key, revealable: false, reveal_unavailable: "not_configured" }))
  const host = await mountKeys()
  assert.equal(buttonIn(row(host, "laptop"), "Show key"), undefined)
  assert.ok(buttonIn(row(host, "laptop"), "Rotate"))
  assert.doesNotMatch(textOf(host), /Cannot be shown again/u)
  await click(buttonIn(host, "New key"))
  assert.doesNotMatch(textOf(host.querySelector("form.panel:not(.agent-connect)")), /Show this key only when it is issued/u)
})

test("a deployment that says it keeps copies offers the option for its very first key", async () => {
  keys = []
  features = ["key_reveal"]
  const host = await mountKeys()
  await click(buttonIn(host, "New key"))
  assert.match(textOf(host.querySelector("form.panel:not(.agent-connect)")), /Show this key only when it is issued/u)
})

test("the setup dialog's key: the New key form's capabilities, never Manage Spaces, and it expires in 90 days", async () => {
  const panels = await server.ssrLoadModule("/src/pages/KeyPanels.tsx") as typeof import("./pages/KeyPanels.tsx")
  const key = panels.setupKey("prn_1", "First key", new Date("2026-12-19T10:00:00Z"))
  assert.deepEqual(key.grant_capabilities, panels.FORM_CAPABILITIES)
  assert.ok(!key.grant_capabilities.includes("knowledge:manage"))
  assert.equal(key.expires_at, "2027-03-19T10:00:00.000Z")
  assert.equal(key.name, "First key")
})
