// The command palette's model (`shell/palette.ts`) and its reads (`shell/palette-search.ts`): which rows a text finds,
// when each section reads, what stays on screen meanwhile, and that typing never sends a billed request.
import assert from "node:assert/strict"
import test from "node:test"

import { ApiError } from "./api.ts"
import type { FactItem, ItemPage } from "./knowledge-api.ts"
import {
  askHref, autoRow, compileHref, countText, CREATE_ROWS, filteredFilesHref, filterPaletteItems, markParts, MIN_QUERY, PAGE_KEYWORDS, pastedId, pastedPage, queryOf, recordName,
  rowCap, searchable, stepRow, type PaletteItem,
} from "./shell/palette.ts"
import {
  createSearch, FACT_SPACES_MAX, FACTS_DELAY_MS, FILES_DELAY_MS, PATH_LOOKUPS_MAX, searchBusy, unlistedFacts, type SearchApi, type SearchScope,
} from "./shell/palette-search.ts"
import { PALETTE_STRINGS } from "./shell/palette.strings.ts"
import type { Entry, Memory } from "./space-data.ts"
import { stringsProblems } from "./x/strings-check.ts"

const ITEMS: readonly PaletteItem[] = [
  { id: "route:/", group: "Start", label: "Overview", meta: "/", keywords: "/ nav.overview", run: () => {} },
  { id: "route:/agents", group: "Manage", label: "Agents", meta: "/agents", keywords: "/agents nav.agents api key", run: () => {} },
  { id: "route:/files", group: "Data", label: "Files", meta: "/files", keywords: "/files nav.files", run: () => {} },
  { id: "action:theme", group: "Actions", label: "Switch to light mode", keywords: "theme dark light", run: () => {} },
]

test("filterPaletteItems returns all items for an empty query, in the given order", () => {
  assert.deepEqual(filterPaletteItems(ITEMS, "").map((item) => item.id), ITEMS.map((item) => item.id))
  assert.equal(filterPaletteItems(ITEMS, "   ").length, ITEMS.length)
})

test("filterPaletteItems matches by label prefix, route path, and action keywords", () => {
  assert.deepEqual(filterPaletteItems(ITEMS, "api").map((item) => item.id), ["route:/agents"])
  assert.deepEqual(filterPaletteItems(ITEMS, "/files").map((item) => item.id), ["route:/files"])
  assert.deepEqual(filterPaletteItems(ITEMS, "dark").map((item) => item.id), ["action:theme"])
  assert.deepEqual(filterPaletteItems(ITEMS, "nonexistent"), [])
})

test("filterPaletteItems puts a label match before a keyword match and keeps equal matches in the given order", () => {
  const rows = [
    { label: "Theme", keywords: "light dark", group: "Actions" },
    { label: "Light table", keywords: "", group: "Go to" },
    { label: "Lightning", keywords: "", group: "Go to" },
  ]
  assert.deepEqual(filterPaletteItems(rows, "light").map((row) => row.label), ["Light table", "Lightning", "Theme"])
})

test("filterPaletteItems finds a row with or without accents in the label, the keywords and the group name", () => {
  const label = { label: "Añadir memoria", keywords: "", group: "" }
  const keywords = { label: "Tema", keywords: "configuración", group: "" }
  const group = { label: "Archivos", keywords: "", group: "Más páginas" }
  const plain = { label: "Resume import", keywords: "", group: "" }
  const rows = [label, keywords, group, plain]
  for (const query of ["anadir", "Añadir", "AÑADIR"]) assert.deepEqual(filterPaletteItems(rows, query), [label], query)
  for (const query of ["configuracion", "configuración"]) assert.deepEqual(filterPaletteItems(rows, query), [keywords], query)
  for (const query of ["paginas", "páginas"]) assert.deepEqual(filterPaletteItems(rows, query), [group], query)
  for (const query of ["resume", "résumé"]) assert.deepEqual(filterPaletteItems(rows, query), [plain], query)
  // The query may carry accents that the keywords or the group name do not have.
  assert.equal(filterPaletteItems([{ label: "Import", keywords: "resume", group: "" }], "résumé").length, 1)
  assert.equal(filterPaletteItems([{ label: "Import", keywords: "", group: "Resume" }], "résumé").length, 1)
})

test("filterPaletteItems treats a letter with its accent as one character like a letter with a combining accent", () => {
  const composed = { label: "A\u00f1adir", keywords: "", group: "" }
  const combining = { label: "An\u0303adir", keywords: "", group: "" }
  for (const query of ["a\u00f1adir", "an\u0303adir", "anadir"]) {
    assert.deepEqual(filterPaletteItems([composed, combining], query), [composed, combining])
  }
})

test("filterPaletteItems ranks rows with accents by the same rules and returns their labels as written", () => {
  const rows = [
    { label: "Ayuda", keywords: "página", group: "" },
    { label: "Abrir página", keywords: "", group: "" },
    { label: "Página nueva", keywords: "", group: "" },
    { label: "Página anterior", keywords: "", group: "" },
  ]
  assert.deepEqual(filterPaletteItems(rows, "pagina").map((row) => row.label), ["Página nueva", "Página anterior", "Abrir página", "Ayuda"])
})

test("filterPaletteItems finds Chinese rows", () => {
  const rows = [
    { label: "添加记忆", keywords: "", group: "操作" },
    { label: "文件", keywords: "", group: "前往" },
  ]
  assert.deepEqual(filterPaletteItems(rows, "记忆").map((row) => row.label), ["添加记忆"])
  assert.deepEqual(filterPaletteItems(rows, "前往").map((row) => row.label), ["文件"])
})

// ---- The model ----

test("records are searched from two characters on, and a query is at most 200 characters", () => {
  assert.equal(MIN_QUERY, 2)
  assert.equal(searchable("r"), false)
  assert.equal(searchable(" r "), false)
  assert.equal(searchable("re"), true)
  assert.equal(searchable("退款"), true)
  assert.equal([...queryOf("x".repeat(500))].length, 200)
  assert.equal(queryOf("  refund  "), "refund")
})

test("a section shows three rows beside two others and five without Knowledge; its count carries + when more was found", () => {
  assert.equal(rowCap(3), 3)
  assert.equal(rowCap(2), 5)
  assert.equal(countText(2, false), "2")
  assert.equal(countText(3, true), "3+")
})

test("every occurrence of the query is marked, whatever its case, and the text stays as written", () => {
  assert.deepEqual(markParts("Refunds are not refundable", "refund"), [
    { text: "Refund", hit: true }, { text: "s are not ", hit: false }, { text: "refund", hit: true }, { text: "able", hit: false },
  ])
  assert.deepEqual(markParts("pricing.md", ""), [{ text: "pricing.md", hit: false }])
  assert.deepEqual(markParts("pricing.md", "zzz"), [{ text: "pricing.md", hit: false }])
  assert.equal(markParts("İstanbul refund", "refund").map((part) => part.text).join(""), "İstanbul refund")
})

test("a pasted id is told from ordinary text, and only the visible prefix of a key leaves the field", () => {
  assert.deepEqual(pastedId("ent_0a1b2c3d"), { kind: "file", id: "ent_0a1b2c3d" })
  assert.deepEqual(pastedId(" mem_0a1b2c3d "), { kind: "memory", id: "mem_0a1b2c3d" })
  assert.deepEqual(pastedId("rql_0a1b2c3d"), { kind: "log", id: "rql_0a1b2c3d" })
  assert.deepEqual(pastedId("req_0a1b2c3d"), { kind: "request", id: "req_0a1b2c3d" })
  assert.deepEqual(pastedId("mb_live_a1b2c3d4e5f6g7h8"), { kind: "key", id: "mb_live_a1b2" })
  // `Copy ID` of a memory learned from a file gives the file's id and the fact's.
  const learned = "distill:ent_0a1b2c3d:fact_9f8e7d6c"
  assert.deepEqual(pastedId(` ${learned} `), { kind: "memory", id: learned })
  for (const text of ["distill:ent_0a1b2c3d", "distill:ent_0a1b2c3d:", "distill: ent_0a1b2c3d:fact_1"]) assert.equal(pastedId(text), undefined, text)
  for (const text of ["refund", "ent_", "ent_ab", "two words ent_0a1b2c3d", "xyz_0a1b2c3d", "ent 0a1b2c3d"]) assert.equal(pastedId(text), undefined, text)
})

test("a pasted request id or key belongs on a page, which opens on what it finds; a file or memory id is read instead", () => {
  assert.deepEqual(pastedPage({ kind: "log", id: "rql_1234" }), { path: "/activity", href: "/activity?q=rql_1234" })
  assert.deepEqual(pastedPage({ kind: "request", id: "req_1234" }), { path: "/activity", href: "/activity?q=req_1234" })
  assert.deepEqual(pastedPage({ kind: "key", id: "mb_live_a1b2" }), { path: "/agents", href: "/agents?kind=key&q=mb_live_a1b2" })
  assert.equal(pastedPage({ kind: "file", id: "ent_1234" }), undefined)
  assert.equal(pastedPage({ kind: "memory", id: "mem_1234" }), undefined)
})

test("a record is named in the head of its actions by its file, else its title, else its text", () => {
  assert.equal(recordName({ id: "ent_1", title: "Returns", file: { path: "/policies/returns.md" } }), "returns.md")
  assert.equal(recordName({ id: "ent_2", title: "Call with Lin", file: null }), "Call with Lin")
  assert.equal(recordName({ id: "mem_1", text: "Refunds take 30 days." }), "Refunds take 30 days.")
  assert.equal(recordName({ id: "row_1" }), "row_1")
})

test("the Ask rows and the filtered Files row are addresses: Home runs the question once, Context only fills it in", () => {
  assert.equal(askHref("col_1", "refund policy"), "/?space=col_1&q=refund+policy&run=1")
  assert.equal(compileHref("col_1", "refund"), "/context?space=col_1&q=refund")
  assert.equal(filteredFilesHref("col_1", "refund"), "/files?space=col_1&q=refund")
})

test("the create rows: a file and a memory in the Space in view, a Space in the switcher's form, an agent on its page", () => {
  assert.deepEqual(CREATE_ROWS.map((row) => row.id), ["new:upload", "new:file", "new:memory", "new:space", "new:agent"])
  const targets = Object.fromEntries(CREATE_ROWS.map((row) => [row.id, row.target("col_1")]))
  assert.deepEqual(targets, {
    "new:upload": { upload: { spaceId: "col_1", folder: "/" } },
    "new:file": { href: "/files?space=col_1&new=file" },
    "new:memory": { href: "/memory?space=col_1&open=memory:new" },
    "new:space": { newSpace: true },
    "new:agent": { href: "/agents?connect=1" },
  })
  for (const row of CREATE_ROWS) assert.equal(row.target(undefined) === undefined, row.needsSpace, row.id)
  // Someone whose writes start in a folder uploads there and starts the file there.
  const own = Object.fromEntries(CREATE_ROWS.map((row) => [row.id, row.target("col_1", "/drafts")]))
  assert.deepEqual(own["new:upload"], { upload: { spaceId: "col_1", folder: "/drafts" } })
  assert.deepEqual(own["new:file"], { href: "/files?space=col_1&new=file&path=/drafts" })
  // A key is made on its page: the page is found by the words for making one.
  const keys = { id: "route:/agents", group: "Account", label: "Agents", keywords: `api key token ${PAGE_KEYWORDS["/agents"] ?? ""}`, run: () => {} }
  assert.deepEqual(filterPaletteItems([keys], "new api key"), [keys])
})

test("Enter runs the first record, page or action row; a question is asked only when nothing else is listed", () => {
  const ask = { id: "ask:answer", ask: true }
  const page = { id: "route:/files" }
  const file = { id: "file:ent_1" }
  assert.equal(autoRow([file, ask, page])?.id, "file:ent_1")
  assert.equal(autoRow([ask, page])?.id, "route:/files")
  assert.equal(autoRow([ask])?.id, "ask:answer")
  assert.equal(autoRow([{ id: "verb:trash", disabled: true }, ask])?.id, "ask:answer")
  assert.equal(autoRow([]), undefined)
})

test("the arrows step over disabled rows and go round the ends", () => {
  const rows = [{ id: "a" }, { id: "b", disabled: true }, { id: "c" }]
  assert.equal(stepRow(rows, "a", 1)?.id, "c")
  assert.equal(stepRow(rows, "c", 1)?.id, "a")
  assert.equal(stepRow(rows, "a", -1)?.id, "c")
  assert.equal(stepRow(rows, undefined, 1)?.id, "a")
  assert.equal(stepRow(rows, undefined, -1)?.id, "c")
  assert.equal(stepRow([{ id: "x", disabled: true }], undefined, 1), undefined)
})

test("the palette's texts exist in the three languages with the same variables", () => {
  assert.deepEqual(stringsProblems(PALETTE_STRINGS), [])
})

// ---- The reads ----

const entry = (id: string, path: string, space = "col_1"): Entry => ({
  id, space_id: space, title: path.slice(path.lastIndexOf("/") + 1), created_at: "2026-12-01T00:00:00Z", updated_at: "2026-12-01T00:00:00Z",
  file: { path, size: 10, media_type: "text/markdown" }, knowledge: { state: "indexed" },
})
const memory = (id: string, text: string, source?: string): Memory => ({
  id, kind: "fact", status: "confirmed", text, pinned: false, created_at: "2026-12-01T00:00:00Z", updated_at: "2026-12-01T00:00:00Z",
  ...(source === undefined ? {} : { entry_id: source }),
})
const fact = (memoryId: string, text: string): FactItem => ({ id: `fact:${memoryId}`, type: "fact", memory_id: memoryId, text, kind: "fact", status: "confirmed", sources: { files: 1, independent: 1 }, dates: {} })

type Answer<T> = { readonly data: readonly T[]; readonly next_cursor?: string }

/** A clock the test moves, and an API that records every call it is given. */
function harness(given: {
  readonly entries?: (q: string) => Answer<Entry> | Promise<Answer<Entry>>
  readonly memories?: (q: string) => Answer<Memory> | Promise<Answer<Memory>>
  readonly facts?: ((spaceId: string, q: string) => ItemPage<FactItem> | Promise<ItemPage<FactItem>>) | false
  readonly entry?: (id: string) => Entry | Promise<Entry>
  readonly memory?: (id: string) => Memory | Promise<Memory>
} = {}) {
  const calls: string[] = []
  let now = 0
  let nextId = 1
  const timers = new Map<number, { readonly at: number; readonly run: () => void }>()
  const none = <T>(): Answer<T> => ({ data: [] })
  const api: SearchApi = {
    findEntries: async (spaceId, query) => { calls.push(`findEntries ${spaceId} ${query.q ?? ""}`); return await (given.entries ?? none<Entry>)(query.q ?? "") },
    findMemories: async (spaceId, query) => {
      const asked = typeof query === "string" ? { q: query } : query
      calls.push(`findMemories ${spaceId} ${asked.q ?? ""} ${asked.status ?? "every list"}`)
      return await (given.memories ?? none<Memory>)(asked.q ?? "")
    },
    entriesEverywhere: async (query = {}) => { calls.push(`entriesEverywhere ${query.q ?? ""}`); return await (given.entries ?? none<Entry>)(query.q ?? "") },
    memoriesEverywhere: async (query = {}) => { calls.push(`memoriesEverywhere ${query.q ?? ""}`); return await (given.memories ?? none<Memory>)(query.q ?? "") },
    entry: async (id) => { calls.push(`entry ${id}`); if (given.entry === undefined) throw new ApiError(404, "not_found", "no such entry"); return await given.entry(id) },
    memory: async (id) => { calls.push(`memory ${id}`); if (given.memory === undefined) throw new ApiError(404, "not_found", "no such memory"); return await given.memory(id) },
  }
  const factsOf = given.facts
  const readFacts = factsOf === false ? undefined : async (spaceId: string, q: string): Promise<ItemPage<FactItem>> => {
    calls.push(`facts ${spaceId} ${q}`)
    return await (factsOf === undefined ? { data: [] } : factsOf(spaceId, q))
  }
  const search = createSearch({
    api, facts: readFacts,
    timers: {
      set: (run, ms) => { const id = nextId++; timers.set(id, { at: now + ms, run }); return id },
      clear: (handle) => { timers.delete(handle as number) },
    },
  })
  /** Lets answers that are ready arrive. */
  const settle = async () => { for (let i = 0; i < 12; i += 1) await Promise.resolve() }
  const advance = async (ms: number) => {
    now += ms
    for (const [id, timer] of [...timers]) if (timer.at <= now) { timers.delete(id); timer.run() }
    await settle()
  }
  return { search, calls, advance, settle }
}

const SPACE: SearchScope = { all: false, spaceId: "col_1" }

test("one character reads nothing; two characters read Files and Memory after 250 ms and Knowledge after 600 ms", async () => {
  const { search, calls, advance } = harness()
  search.ask("r", SPACE)
  await advance(5000)
  assert.deepEqual(calls, [])
  assert.equal(search.state().files.status, "off")

  search.ask("re", SPACE)
  assert.equal(search.state().files.status, "waiting")
  await advance(FILES_DELAY_MS - 1)
  assert.deepEqual(calls, [])
  await advance(1)
  assert.deepEqual(calls, ["findEntries col_1 re", "findMemories col_1 re in_effect"])
  await advance(FACTS_DELAY_MS - FILES_DELAY_MS - 1)
  assert.equal(calls.length, 2)
  await advance(1)
  assert.deepEqual(calls.slice(2), ["facts col_1 re"])
  assert.equal(FILES_DELAY_MS, 250)
  assert.equal(FACTS_DELAY_MS, 600)
})

test("a text typed on restarts the pause: only the last text is read", async () => {
  const { search, calls, advance } = harness()
  search.ask("re", SPACE)
  await advance(200)
  search.ask("ref", SPACE)
  await advance(200)
  search.ask("refund", SPACE)
  await advance(249)
  assert.deepEqual(calls, [])
  await advance(400)
  assert.deepEqual(calls, ["findEntries col_1 refund", "findMemories col_1 refund in_effect", "facts col_1 refund"])
})

test("typing never sends a retrieval, context or answer request: only the literal reads are called", async () => {
  const { search, calls, advance } = harness({
    entries: () => ({ data: [entry("ent_1", "/support/refund-policy.md")] }),
    memories: () => ({ data: [memory("mem_1", "Refunds are granted within 30 days.", "ent_9")] }),
    entry: (id) => entry(id, "/support/faq.md"),
  })
  for (const text of ["r", "re", "ref", "refu", "refun", "refund"]) { search.ask(text, SPACE); await advance(80) }
  await advance(1000)
  search.flush()
  await advance(1000)
  const allowed = /^(findEntries|findMemories|facts|entry) /u
  assert.ok(calls.length > 0)
  for (const call of calls) assert.match(call, allowed)
  assert.ok(!calls.some((call) => /retriev|context|answer|search/iu.test(call)))
})

test("a section keeps its place while it reads again: the rows that still contain the text stay until the answer replaces them", async () => {
  const found: Record<string, readonly Entry[]> = {
    ref: [entry("ent_1", "/support/refund-policy.md"), entry("ent_2", "/eng/refactor-notes.md")],
    refu: [entry("ent_1", "/support/refund-policy.md"), entry("ent_3", "/legal/refusals.md")],
  }
  const { search, advance } = harness({ entries: (q) => ({ data: found[q] ?? [] }) })
  search.ask("ref", SPACE)
  await advance(FILES_DELAY_MS)
  assert.deepEqual(search.state().files.items.map((row) => row.item.id), ["ent_1", "ent_2"])

  search.ask("refu", SPACE)
  // At once, before any read: the row that still matches stays, the other is gone, and the section says it is reading.
  assert.equal(search.state().files.status, "waiting")
  assert.deepEqual(search.state().files.items.map((row) => row.item.id), ["ent_1"])
  assert.equal(searchBusy(search.state()), true)
  await advance(FILES_DELAY_MS)
  assert.equal(search.state().files.status, "ready")
  assert.deepEqual(search.state().files.items.map((row) => row.item.id), ["ent_1", "ent_3"])
  assert.equal(searchBusy(search.state()), false)
})

test("each section answers on its own: a slow Memory read does not hold Files back, and a late answer to an old text is dropped", async () => {
  let release: (answer: Answer<Memory>) => void = () => undefined
  const { search, advance, settle } = harness({
    entries: (q) => ({ data: [entry("ent_1", `/notes/${q}.md`)] }),
    memories: () => new Promise<Answer<Memory>>((resolve) => { release = resolve }),
  })
  search.ask("refund", SPACE)
  await advance(FILES_DELAY_MS)
  assert.equal(search.state().files.status, "ready")
  assert.equal(search.state().memory.status, "waiting")

  const old = release
  search.ask("invoice", SPACE)
  await advance(FILES_DELAY_MS)
  old({ data: [memory("mem_old", "Refunds are granted within 30 days.")] })
  await settle()
  assert.deepEqual(search.state().memory.items, [])
  assert.equal(search.state().memory.status, "waiting")
  release({ data: [memory("mem_new", "An invoice is sent on the first of the month.")] })
  await settle()
  assert.deepEqual(search.state().memory.items.map((row) => row.item.id), ["mem_new"])
})

test("a fact whose memory is listed under Memory is dropped from Knowledge", () => {
  const listed = [{ item: memory("mem_1", "Refunds are granted within 30 days."), spaceId: "col_1" }]
  const facts = [{ item: fact("mem_1", "Refunds are granted within 30 days."), spaceId: "col_1" }, { item: fact("mem_2", "Refund requests are answered within one business day."), spaceId: "col_1" }]
  assert.deepEqual(unlistedFacts(facts, listed).map((row) => row.item.memory_id), ["mem_2"])
  assert.deepEqual(unlistedFacts(facts, []).length, 2)
})

test("a section knows when the search has another page", async () => {
  const { search, advance } = harness({
    entries: () => ({ data: [entry("ent_1", "/a/refund.md")] }),
    memories: () => ({ data: [memory("mem_1", "refund one"), memory("mem_2", "refund two"), memory("mem_3", "refund three")], next_cursor: "next" }),
    facts: () => ({ data: [fact("mem_9", "refund fact")], truncated: true }),
  })
  search.ask("refund", SPACE)
  await advance(FACTS_DELAY_MS)
  assert.equal(search.state().files.more, false)
  assert.equal(search.state().memory.more, true)
  assert.equal(search.state().knowledge.more, true)
  assert.equal(countText(3, search.state().memory.more), "3+")
})

test("a pasted request id reads nothing; a pasted file or memory id resolves to that one record", async () => {
  const { search, calls, advance } = harness({ entry: (id) => entry(id, "/support/refund-policy.md"), memory: (id) => memory(id, "Refunds are granted within 30 days.") })
  for (const id of ["req_0a1b2c3d", "rql_0a1b2c3d", "mb_live_a1b2c3d4e5"]) {
    search.ask(id, SPACE)
    await advance(1000)
    assert.equal(search.state().id?.status, "page", id)
    assert.equal(search.state().files.status, "off")
  }
  assert.deepEqual(calls, [])

  search.ask("ent_0a1b2c3d", SPACE)
  assert.equal(search.state().id?.status, "waiting")
  assert.equal(searchBusy(search.state()), true)
  await advance(FILES_DELAY_MS)
  const file = search.state().id
  assert.equal(file?.status === "file" && file.entry.file?.path, "/support/refund-policy.md")
  search.ask("mem_0a1b2c3d", SPACE)
  await advance(FILES_DELAY_MS)
  const found = search.state().id
  assert.equal(found?.status === "memory" && found.memory.id, "mem_0a1b2c3d")
  assert.deepEqual(calls, ["entry ent_0a1b2c3d", "memory mem_0a1b2c3d"])
})

test("a pasted id no record has says so instead of searching for it as text", async () => {
  const { search, calls, advance } = harness()
  search.ask("ent_doesnotexist", SPACE)
  await advance(FILES_DELAY_MS)
  assert.equal(search.state().id?.status, "none")
  assert.deepEqual(calls, ["entry ent_doesnotexist"])
})

test("a pasted id that could not be read does not say that no record has it, and Retry reads it again", async () => {
  for (const problem of [new ApiError(0, "network_error", "offline"), new ApiError(403, "forbidden", "no"), new ApiError(429, "rate_limited", "slow down"), new ApiError(500, "internal", "boom")]) {
    let fail = true
    const { search, calls, advance, settle } = harness({ entry: (id) => { if (fail) throw problem; return entry(id, "/support/refund-policy.md") } })
    search.ask("ent_0a1b2c3d", SPACE)
    await advance(FILES_DELAY_MS)
    const failed = search.state().id
    assert.equal(failed?.status, "failed", String(problem.status))
    assert.equal(failed?.status === "failed" && failed.error, problem)
    assert.equal(searchBusy(search.state()), false, "Enter has nothing to wait for")
    fail = false
    search.retry("id")
    assert.equal(search.state().id?.status, "waiting")
    await settle()
    assert.equal(search.state().id?.status, "file")
    search.retry("id")
    assert.equal(calls.length, 2, "only a failed read is read again")
  }
})

test("Enter does not wait for the pause: flush reads at once what is still pending", async () => {
  const { search, calls, settle } = harness({ entries: () => ({ data: [entry("ent_1", "/a/refund.md")] }) })
  search.ask("refund", SPACE)
  search.flush()
  await settle()
  assert.deepEqual(calls, ["findEntries col_1 refund", "findMemories col_1 refund in_effect", "facts col_1 refund"])
  assert.equal(search.state().files.status, "ready")
  assert.equal(searchBusy(search.state()), false)
})

test("a failed section says so, the others stand, and Retry reads it again", async () => {
  let fail = true
  const { search, calls, advance, settle } = harness({
    entries: () => { if (fail) throw new ApiError(500, "internal", "boom"); return { data: [entry("ent_1", "/a/refund.md")] } },
    memories: () => ({ data: [memory("mem_1", "refund")] }),
  })
  search.ask("refund", SPACE)
  await advance(FILES_DELAY_MS)
  assert.equal(search.state().files.status, "failed")
  assert.ok(search.state().files.error instanceof ApiError)
  assert.equal(search.state().memory.status, "ready")
  assert.equal(searchBusy(search.state()), false)
  fail = false
  search.retry("files")
  assert.equal(search.state().files.status, "waiting")
  await settle()
  assert.equal(search.state().files.status, "ready")
  assert.equal(calls.filter((call) => call.startsWith("findEntries")).length, 2)
  // Retry of a section that did not fail reads nothing.
  search.retry("memory")
  assert.equal(calls.filter((call) => call.startsWith("findMemories")).length, 1)
})

test("a session that may not list facts gets no Knowledge section, and is not asked again", async () => {
  const { search, calls, advance } = harness({ facts: () => { throw new ApiError(403, "api_key_required", "key only") } })
  search.ask("refund", SPACE)
  await advance(FACTS_DELAY_MS)
  assert.equal(search.state().knowledge.status, "off")
  search.ask("invoice", SPACE)
  await advance(FACTS_DELAY_MS)
  assert.equal(search.state().knowledge.status, "off")
  assert.equal(calls.filter((call) => call.startsWith("facts")).length, 1)
})

test("a deployment without the knowledge map never reads facts", async () => {
  const { search, calls, advance } = harness({ facts: false })
  search.ask("refund", SPACE)
  await advance(5000)
  assert.equal(search.state().knowledge.status, "off")
  assert.ok(!calls.some((call) => call.startsWith("facts")))
})

test("All Spaces reads files and memories without a Space; the facts wait to be asked for and read at most five Spaces", async () => {
  const spaces = ["col_1", "col_2", "col_3", "col_4", "col_5", "col_6", "col_7"]
  const { search, calls, advance, settle } = harness({
    entries: () => ({ data: [entry("ent_1", "/a/refund.md", "col_2")] }),
    memories: () => ({ data: [{ ...memory("mem_1", "refund"), space_id: "col_3" }] }),
    facts: (spaceId) => ({ data: [fact(`mem_${spaceId}`, `refund in ${spaceId}`)] }),
  })
  search.ask("refund", { all: true, spaceIds: spaces })
  await advance(5000)
  assert.deepEqual(calls, ["entriesEverywhere refund", "memoriesEverywhere refund"])
  assert.equal(search.state().files.items[0]?.spaceId, "col_2")
  assert.equal(search.state().memory.items[0]?.spaceId, "col_3")
  assert.equal(search.state().knowledge.status, "ask")

  search.askFacts()
  await settle()
  assert.equal(FACT_SPACES_MAX, 5)
  assert.deepEqual(calls.slice(2), spaces.slice(0, 5).map((id) => `facts ${id} refund`))
  assert.equal(search.state().knowledge.status, "ready")
  assert.deepEqual(search.state().knowledge.items.map((row) => row.spaceId), spaces.slice(0, 5))
})

test("a change of scope starts again: nothing of one scope is shown as a result of the other", async () => {
  const { search, advance } = harness({ entries: () => ({ data: [entry("ent_1", "/a/refund.md")] }) })
  search.ask("refund", SPACE)
  await advance(FILES_DELAY_MS)
  assert.equal(search.state().files.items.length, 1)
  search.ask("refund", { all: true, spaceIds: ["col_1"] })
  assert.equal(search.state().files.status, "waiting")
  assert.deepEqual(search.state().files.items, [])
})

test("the source file of a listed memory is looked up once per file, for the first rows only, and a refused read is left out", async () => {
  const sources = Array.from({ length: PATH_LOOKUPS_MAX + 2 }, (_, at) => `ent_src${String(at)}`)
  const { search, calls, advance } = harness({
    entries: () => ({ data: [entry("ent_src0", "/support/refund-policy.md")] }),
    memories: () => ({ data: [...sources.map((source, at) => memory(`mem_${String(at)}`, `refund ${String(at)}`, source)), memory("mem_dup", "refund again", "ent_src1")] }),
    entry: (id) => { if (id === "ent_src2") throw new ApiError(403, "forbidden", "no"); return entry(id, `/files/${id}.md`) },
  })
  search.ask("refund", SPACE)
  await advance(FILES_DELAY_MS)
  // ent_src0 is among the files found: no read. The rest of the first rows: one read each.
  assert.deepEqual(calls.filter((call) => call.startsWith("entry ")).sort(), sources.slice(1, PATH_LOOKUPS_MAX).map((id) => `entry ${id}`))
  assert.equal(search.state().paths.get("ent_src0"), "/support/refund-policy.md")
  assert.equal(search.state().paths.get("ent_src1"), "/files/ent_src1.md")
  assert.equal(search.state().paths.has("ent_src2"), false)

  search.ask("refund p", SPACE)
  await advance(FILES_DELAY_MS)
  assert.equal(calls.filter((call) => call.startsWith("entry ")).length, PATH_LOOKUPS_MAX - 1)
})

test("without a Space in view and outside All Spaces nothing is read", async () => {
  const { search, calls, advance } = harness()
  search.ask("refund", { all: false, spaceId: undefined })
  await advance(5000)
  assert.deepEqual(calls, [])
  assert.equal(searchBusy(search.state()), false)
})

test("a stopped search drops its timers and its rows, and can be asked again", async () => {
  const { search, calls, advance } = harness({ entries: () => ({ data: [entry("ent_1", "/a/refund.md")] }) })
  search.ask("refund", SPACE)
  search.stop()
  await advance(5000)
  assert.deepEqual(calls, [])
  assert.equal(searchBusy(search.state()), false)
  search.ask("refund", SPACE)
  await advance(FILES_DELAY_MS)
  assert.deepEqual(search.state().files.items.map((row) => row.item.id), ["ent_1"])
})
