/**
 * The command palette's model, without React: what a query is, which row Enter runs, where the rows that need no read
 * lead (Ask, Go to, the create rows). The reads are in `shell/palette-search.ts`, which loads with the first search.
 */
import { placeHref, placePath, queryText, type Place } from "../routes.ts"
import { cutKeys } from "../x/key-text.ts"
import { fileName } from "../x/paths.ts"
import { hrefOf, NEW_ID } from "../x/open.ts"
import type { IconName } from "../x/types.ts"
import type { PaletteKey } from "./palette.strings.ts"

export type PaletteItem = {
  readonly id: string
  readonly group: string
  readonly label: string
  /** The label's language when it is not the page's (a language named in its own language). */
  readonly lang?: string | undefined
  readonly meta?: string | undefined
  readonly keywords: string
  readonly current?: boolean | undefined
  readonly run: () => void
}

/** The text as it is compared: in lower case and without accents, however the accents are encoded. */
function folded(text: string): string {
  return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "")
}

/**
 * The rows that match every word of the query, whatever its case and accents: in the label first, then in the keywords,
 * then in the group name.
 * Without a query every row, in the given order; with one, the best match first and equal matches in the given order.
 */
export function filterPaletteItems<T extends Pick<PaletteItem, "label" | "keywords" | "group">>(items: readonly T[], query: string): readonly T[] {
  const trimmed = folded(query).trim()
  if (trimmed === "") return items
  const tokens = trimmed.split(/\s+/u).filter(Boolean)
  return items
    .map((item, at) => {
      const label = folded(item.label)
      const keywords = folded(item.keywords)
      const group = folded(item.group)
      let score = 0
      for (const token of tokens) {
        if (label.startsWith(token)) score += 6
        else if (label.includes(token)) score += 4
        else if (keywords.includes(token)) score += 3
        else if (group.includes(token)) score += 1
        else return { item, at, score: -1 }
      }
      return { item, at, score }
    })
    .filter((entry) => entry.score >= 0)
    .sort((a, b) => b.score - a.score || a.at - b.at)
    .map((entry) => entry.item)
}

/** Records are searched from this many characters on. */
export const MIN_QUERY = 2
/** The text a search may carry (the API takes 1 to 200 characters). */
export const MAX_QUERY = 200

/** The query as it is sent: trimmed, at most `MAX_QUERY` characters. */
export function queryOf(text: string): string {
  return [...text.trim()].slice(0, MAX_QUERY).join("")
}

/** Whether the text is long enough to search records with. */
export function searchable(text: string): boolean {
  return [...queryOf(text)].length >= MIN_QUERY
}

/** The record sections, in the order they are drawn. Ask, Go to and Actions follow them. */
export const RECORD_SECTIONS = ["files", "memory", "knowledge"] as const
export type RecordSection = (typeof RECORD_SECTIONS)[number]

/** How many rows a record section shows: three when all three sections exist, five when Knowledge is not searched. */
export function rowCap(sections: number): number {
  return sections >= 3 ? 3 : 5
}

/** What a record is called in the head of its actions: the file's name, else its title, else its text. */
export function recordName(record: { readonly file?: { readonly path: string } | null; readonly title?: string; readonly text?: string; readonly id: string }): string {
  return record.file?.path === undefined ? record.title ?? record.text ?? record.id : fileName(record.file.path)
}

/** The number beside a section's name: the rows shown, with `+` when the search found more than are shown. */
export function countText(shown: number, more: boolean): string {
  return `${String(shown)}${more ? "+" : ""}`
}

/** A text cut where the query occurs in it, so each occurrence can be marked. Case is ignored; the text is kept as written. */
export function markParts(text: string, query: string): readonly { readonly text: string; readonly hit: boolean }[] {
  const needle = query.trim().toLowerCase()
  if (needle === "") return [{ text, hit: false }]
  const lower = text.toLowerCase()
  // A letter whose lower case has another length would move every later position: such a text is not marked.
  if (lower.length !== text.length) return [{ text, hit: false }]
  const parts: { text: string; hit: boolean }[] = []
  let from = 0
  for (let at = lower.indexOf(needle); at >= 0; at = lower.indexOf(needle, from)) {
    if (at > from) parts.push({ text: text.slice(from, at), hit: false })
    parts.push({ text: text.slice(at, at + needle.length), hit: true })
    from = at + needle.length
  }
  if (from < text.length) parts.push({ text: text.slice(from), hit: false })
  return parts
}

/** What a pasted id names. `log` is a request-log row (`rql_`), `request` the id a response carries (`req_`). */
export type PastedId = { readonly kind: "file" | "memory" | "log" | "request" | "key"; readonly id: string }

const ID_PREFIXES: readonly (readonly [string, PastedId["kind"]])[] = [["ent_", "file"], ["mem_", "memory"], ["rql_", "log"], ["req_", "request"], ["mb_", "key"]]

/** The id of a memory learned from a file, as `Copy ID` gives it: `distill:<entry id>:<fact id>`. */
const LEARNED_ID = /^distill:ent_[A-Za-z0-9_-]{4,}:[A-Za-z0-9_-]+$/u

/**
 * The record a pasted id names, or `undefined` for ordinary text. An id is one word that starts with a known prefix
 * (`ent_`, `mem_`, `rql_`, `req_`, or `mb_` for the visible prefix of an API key) followed by at least four more
 * characters, or the id of a memory learned from a file. A whole key is never looked up or searched for as text.
 */
export function pastedId(text: string): PastedId | undefined {
  const word = text.trim()
  if (LEARNED_ID.test(word)) return { kind: "memory", id: word }
  if (!/^[A-Za-z]+_[A-Za-z0-9_-]{4,}$/u.test(word)) return undefined
  const found = ID_PREFIXES.find(([prefix]) => word.startsWith(prefix))
  if (found === undefined) return undefined
  // Of a key only its visible prefix.
  return { kind: found[1], id: found[1] === "key" ? cutKeys(word) : word }
}

/** `Ask <Space>: "<q>"`: Home with the question filled in and run once. The one billed row, with the next. */
export function askHref(spaceId: string, question: string): string {
  return `/${queryText(new URLSearchParams({ space: spaceId, q: question, run: "1" }))}`
}

/** `Compile context for "<q>"`: Context with the question filled in; nothing is sent until the person runs it. */
export function compileHref(spaceId: string, question: string): string {
  return `/context${queryText(new URLSearchParams({ space: spaceId, q: question }))}`
}

/** `Files filtered by "<q>"`: the Files page with the filter field filled in. */
export function filteredFilesHref(spaceId: string, query: string): string {
  return `/files${queryText(new URLSearchParams({ space: spaceId, q: query }))}`
}

/**
 * The page a pasted request id or key belongs on, by its path and by the address that looks the id up there: Activity
 * opens the request, Agents lists the keys that start with the prefix. `undefined` for a record, which is read instead.
 */
export function pastedPage(pasted: PastedId): { readonly path: string; readonly href: string } | undefined {
  if (pasted.kind === "log" || pasted.kind === "request") return { path: placePath("activity"), href: placeHref("activity", { q: pasted.id }) }
  return pasted.kind === "key" ? { path: placePath("agents.keys"), href: placeHref("agents.keys", { q: pasted.id }) } : undefined
}

/** More words a page is found by, in the three languages: what is made there. Never shown. */
export const PAGE_KEYWORDS: Readonly<Record<string, string>> = {
  [placePath("agents.newKey")]: "new create 新建 nueva crear clave",
}

/** What a create row does: open an address, the upload dock's picker, or the Space switcher's form. */
export type CreateTarget = { readonly href: string } | { readonly upload: { readonly spaceId: string; readonly folder: string } } | { readonly newSpace: true }

/** A create row of the Actions section. */
export type CreateRow = {
  readonly id: string
  readonly label: PaletteKey | "x.uploadFiles"
  readonly icon: IconName
  /** Words the row is also found by, in the three languages; never shown. */
  readonly keywords: string
  /** The row needs a Space in view (a file or a memory is created in one). */
  readonly needsSpace: boolean
  /** The page the row opens, for the check that this session has it; none for a row that opens no page. */
  readonly page: string | undefined
  /** `folder`: where this person's writes start in the Space (`write_root`), the root by default. */
  readonly target: (spaceId: string | undefined, folder?: string) => CreateTarget | undefined
}

const inSpace = (spaceId: string): URLSearchParams => new URLSearchParams({ space: spaceId })
const place = (name: Place) => (): { readonly href: string } => ({ href: placeHref(name) })

/** The create rows, in the order the palette lists them. An API key is made on its page, which Go to lists. */
export const CREATE_ROWS: readonly CreateRow[] = [
  {
    id: "new:upload", label: "x.uploadFiles", icon: "upload", needsSpace: true, page: "/files", keywords: "upload add files import 上传 文件 添加 subir cargar archivos",
    target: (spaceId, folder = "/") => (spaceId === undefined ? undefined : { upload: { spaceId, folder } }),
  },
  {
    id: "new:file", label: "pal.new.file", icon: "file", needsSpace: true, page: "/files", keywords: "new file note write create 新建 文件 笔记 nuevo archivo nota crear",
    target: (spaceId, folder = "/") => (spaceId === undefined ? undefined
      : { href: `/files${queryText(new URLSearchParams({ space: spaceId, new: "file", ...(folder === "/" ? {} : { path: folder }) }))}` }),
  },
  {
    id: "new:memory", label: "pal.new.memory", icon: "memory", needsSpace: true, page: "/memory", keywords: "add memory remember new create 添加 记忆 记住 añadir memoria recordar",
    target: (spaceId) => (spaceId === undefined ? undefined : { href: hrefOf("/memory", { kind: "memory", id: NEW_ID }, inSpace(spaceId)) }),
  },
  { id: "new:space", label: "pal.new.space", icon: "space", needsSpace: false, page: undefined, keywords: "new space create 新建 空间 nuevo crear", target: () => ({ newSpace: true }) },
  { id: "new:agent", label: "pal.new.agent", icon: "agent", needsSpace: false, page: placePath("agents.connect"), keywords: "connect agent mcp client setup 连接 接入 conectar agente cliente", target: place("agents.connect") },
]

/** The create rows that add content to a Space; an edition whose console adds none (`fileAdds`) does not list them. */
export const ADDS_CONTENT: ReadonlySet<string> = new Set(["new:upload", "new:file", "new:memory"])

/**
 * The row Enter runs when the person has not moved the highlight: the first record, page or action row. The rows that
 * are there for any text (`ask`: the two Ask rows, Files filtered by the text) are passed by: a question is asked only
 * when nothing matches the text, or when the person moves onto the row.
 */
export function autoRow<R extends { readonly id: string; readonly ask?: boolean; readonly disabled?: boolean }>(rows: readonly R[]): R | undefined {
  const open = rows.filter((row) => row.disabled !== true)
  return open.find((row) => row.ask !== true) ?? open[0]
}

/** The row `by` steps from the highlighted one, round the ends; disabled rows are stepped over. */
export function stepRow<R extends { readonly id: string; readonly disabled?: boolean }>(rows: readonly R[], current: string | undefined, by: number): R | undefined {
  const open = rows.filter((row) => row.disabled !== true)
  if (open.length === 0) return undefined
  const at = open.findIndex((row) => row.id === current)
  if (at < 0) return by > 0 ? open[0] : open[open.length - 1]
  return open[(at + by + open.length) % open.length]
}
