/**
 * Where the Connected agents diagram puts its boxes (`agents-graph.tsx`). Pure geometry, in CSS pixels of the drawing's
 * own width, so text stays at its real size and nothing is scaled.
 *
 * `layoutSpaceMap` is the usual drawing: account, Spaces, agents in three columns (below). `layoutAgents` is the one
 * used when the Spaces could not be read: the account sits in the middle; agents stand in one column on each side of it
 * (one column, to its right, when the drawing is narrow). In two columns each edge is a straight line from its own port
 * on the account's side to the middle of the agent's facing side; ports keep the agents' top-to-bottom order, so edges
 * never cross each other, and every edge stays in the empty band between the account and its column. In one column the
 * lines hang off a vertical bus instead.
 */

export type Box = { readonly x: number; readonly y: number; readonly w: number; readonly h: number }
export type PlacedAgent = Box & { readonly id: string; readonly side: "left" | "right" | "revoked" }
export type Edge = { readonly id: string; readonly x1: number; readonly y1: number; readonly x2: number; readonly y2: number }
export type AgentsLayout = {
  readonly width: number
  readonly height: number
  readonly center: Box
  readonly agents: readonly PlacedAgent[]
  readonly edges: readonly Edge[]
  /** One column only: the shared line the edges hang off (`x`, from `y1` to `y2`), fed from the account at `y`. */
  readonly bus?: { readonly x: number; readonly y1: number; readonly y2: number; readonly from: number; readonly y: number }
  /** The rule above the revoked agents and the baseline of its label; absent when none is revoked. */
  readonly revokedRule?: { readonly y: number; readonly labelY: number }
}

export const NODE_H = 48
const ROW_GAP = 12
const PITCH = NODE_H + ROW_GAP
const CENTER_H = 64
const CENTER_W_WIDE = 168
const CENTER_W_NARROW = 104
/** The account box grows to fit its name up to these widths, as long as the agents keep their minimum width. */
const CENTER_W_WIDE_MAX = 240
const CENTER_W_NARROW_MAX = 136
const MIN_NODE_W = 180
const MAX_NODE_W = 240
const EDGE_BAND = 64
const EDGE_BAND_NARROW = 40
const MAX_BAND = 120
/** Room above and below the drawing for the 2px focus outline. */
const PAD = 4
const REVOKED_GAP = 28
const REVOKED_LABEL = 24
const COLUMN_GAP = 12

/** Two columns need room for both, the account, and the two bands of edges. */
export function twoColumns(width: number): boolean {
  return width >= 2 * MIN_NODE_W + CENTER_W_WIDE + 2 * EDGE_BAND
}

/**
 * `centerFit`: the width the account's name needs. The account box grows towards it (never below its usual width,
 * never so far that the agents' boxes get narrower than their minimum).
 */
export function layoutAgents(width: number, active: readonly string[], revoked: readonly string[], centerFit = 0): AgentsLayout {
  const w = Math.max(280, Math.floor(width))
  const wide = twoColumns(w)
  const centerW = wide
    ? Math.max(CENTER_W_WIDE, Math.min(Math.ceil(centerFit), CENTER_W_WIDE_MAX, w - 2 * MIN_NODE_W - 2 * EDGE_BAND))
    : Math.max(CENTER_W_NARROW, Math.min(Math.ceil(centerFit), CENTER_W_NARROW_MAX, w - MIN_NODE_W - EDGE_BAND_NARROW))
  const nodeW = wide
    ? Math.min(MAX_NODE_W, Math.floor((w - centerW - 2 * EDGE_BAND) / 2))
    : w - centerW - EDGE_BAND_NARROW
  // Right column first, so one agent sits to the right of the account.
  const rightCount = wide ? Math.ceil(active.length / 2) : active.length
  const columns: readonly { readonly side: "left" | "right"; readonly ids: readonly string[] }[] = [
    { side: "right", ids: active.slice(0, rightCount) },
    { side: "left", ids: active.slice(rightCount) },
  ]
  const rows = Math.max(rightCount, active.length - rightCount)
  const graphH = Math.max(CENTER_H, rows * PITCH - ROW_GAP)
  // A wide drawing keeps the edges short: the bands stop growing at MAX_BAND and the group is centred.
  const band = wide ? Math.min(MAX_BAND, Math.floor((w - centerW - 2 * nodeW) / 2)) : EDGE_BAND_NARROW
  // With nothing on the left (no agent or one), the account and its one column are centred together instead.
  const oneSided = wide && active.length - rightCount === 0
  const left = !wide ? 0 : oneSided
    ? Math.round((w - centerW - band - (active.length > 0 ? nodeW : -band)) / 2) - nodeW - band
    : Math.round((w - centerW - 2 * nodeW - 2 * band) / 2)
  const center: Box = { x: wide ? left + nodeW + band : 0, y: PAD + Math.round((graphH - CENTER_H) / 2), w: centerW, h: CENTER_H }

  const agents: PlacedAgent[] = []
  const edges: Edge[] = []
  for (const { side, ids } of columns) {
    const top = PAD + Math.round((graphH - (ids.length * PITCH - ROW_GAP)) / 2)
    const x = side === "right" ? center.x + centerW + band : left
    ids.forEach((id, row) => {
      const box: PlacedAgent = { id, side, x, y: top + row * PITCH, w: nodeW, h: NODE_H }
      agents.push(box)
      const port = center.y + Math.round((CENTER_H * (row + 1)) / (ids.length + 1))
      edges.push(!wide
        ? { id, x1: center.x + center.w + band / 2, y1: box.y + NODE_H / 2, x2: box.x, y2: box.y + NODE_H / 2 }
        : side === "right"
        ? { id, x1: center.x + center.w, y1: port, x2: box.x, y2: box.y + NODE_H / 2 }
        : { id, x1: center.x, y1: port, x2: box.x + box.w, y2: box.y + NODE_H / 2 })
    })
  }

  let height = PAD + graphH + PAD
  let revokedRule: AgentsLayout["revokedRule"]
  if (revoked.length > 0) {
    const ruleY = PAD + graphH + REVOKED_GAP
    revokedRule = { y: ruleY, labelY: ruleY + 16 }
    const cellW = Math.min(MAX_NODE_W, w)
    const perRow = Math.max(1, Math.floor((w + COLUMN_GAP) / (cellW + COLUMN_GAP)))
    const top = ruleY + REVOKED_LABEL
    revoked.forEach((id, index) => {
      agents.push({ id, side: "revoked", x: (index % perRow) * (cellW + COLUMN_GAP), y: top + Math.floor(index / perRow) * PITCH, w: cellW, h: NODE_H })
    })
    height = top + Math.ceil(revoked.length / perRow) * PITCH - ROW_GAP + PAD
  }
  const mids = edges.map((edge) => edge.y1)
  const centerMid = center.y + CENTER_H / 2
  const bus = !wide && edges.length > 0
    ? { x: center.x + center.w + band / 2, y1: Math.min(centerMid, ...mids), y2: Math.max(centerMid, ...mids), from: center.x + center.w, y: centerMid }
    : undefined
  return { width: w, height, center, agents, edges, ...(bus === undefined ? {} : { bus }), ...(revokedRule === undefined ? {} : { revokedRule }) }
}

/** A Space of the account, in the order the account lists them. */
export type SpaceRef = { readonly id: string; readonly name: string }
/** A box in the Spaces column; `more` counts the Spaces folded into the last box when there are too many to draw. */
export type PlacedSpace = Box & { readonly id: string; readonly more?: number }
/** A line from a Space box to an agent that can reach it, keyed by both. */
export type SpaceLink = Edge & { readonly space: string; readonly agent: string }
export type SpaceMapLayout = {
  readonly width: number
  readonly height: number
  /** The account box; absent when the drawing is narrow, where the account is the caption above the Spaces. */
  readonly account?: Box
  /** The baseline of the account caption in a narrow drawing. */
  readonly captionY?: number
  /** The Spaces column: "All Spaces" first when an agent reaches every Space, then the Spaces, then the folded rest. */
  readonly spaces: readonly PlacedSpace[]
  readonly agents: readonly PlacedAgent[]
  /** Account to Space, one per Space box (wide drawings only). */
  readonly trunks: readonly Edge[]
  readonly links: readonly SpaceLink[]
}

/** Space boxes drawn at most before the rest fold into one box (which unfolds them when selected). */
export const MAX_SPACE_NODES = 12
/** The id of the box that stands for the folded Spaces. */
export const MORE_SPACES = "\u0000more"
/**
 * The id of the box that stands for every Space of the account, including Spaces created later. An agent granted every
 * Space is joined to it once, instead of to each Space: with several such agents, one line each to every Space would
 * hide the lines that say something.
 */
export const ALL_SPACES = "\u0000all"
const ACCOUNT_W_MIN = 140
/** The account box grows up to this width to show the account's name whole; a longer name wraps onto a second line. */
const ACCOUNT_W_MAX = 280
const SPACE_W = 180
const TRUNK_BAND = 48
const LINK_BAND_MIN = 96
const LINK_BAND_MAX = 200
const LINK_BAND_NARROW = 40
const CAPTION_H = 28
const PORT_INSET = 8

/** Three columns (account, Spaces, agents) need this much room; below it the account becomes a caption. */
export function spaceMapWide(width: number): boolean {
  return width >= ACCOUNT_W_MIN + TRUNK_BAND + SPACE_W + LINK_BAND_MIN + MIN_NODE_W
}

/**
 * The width the account box may take in a drawing `width` pixels wide: up to `ACCOUNT_W_MAX`, never so wide that the
 * agents fall below their minimum width. 0 in a narrow drawing, where the account is a caption.
 */
export function accountRoom(width: number): number {
  const w = Math.max(280, Math.floor(width))
  return spaceMapWide(w) ? Math.max(ACCOUNT_W_MIN, Math.min(ACCOUNT_W_MAX, w - TRUNK_BAND - SPACE_W - LINK_BAND_MIN - MIN_NODE_W)) : 0
}

/** Points spread evenly down one side of a box, one per line, in the order given. */
function ports(box: Box, count: number): number[] {
  const room = box.h - 2 * PORT_INSET
  return Array.from({ length: count }, (_unused, index) => Math.round(box.y + PORT_INSET + (room * (index + 1)) / (count + 1)))
}

export type SpaceMapOptions = {
  /** The width the account's name needs; the box grows towards it up to `accountRoom`. */
  readonly accountFit?: number
  /** The account box's height (it grows with a wrapped name and a note). */
  readonly accountH?: number
  /** Space boxes drawn before the rest fold into one box; `Infinity` draws them all. */
  readonly maxSpaces?: number
  /** Draw the "All Spaces" box although none of the agents drawn is granted every Space: one that is not drawn is. */
  readonly everySpace?: boolean
}

/**
 * The Space map: the account, its Spaces, and the active agents, each agent joined to every Space it can reach.
 * Columns run left to right: account, Spaces, agents; in a narrow drawing the account is a caption above the Spaces.
 * An agent that reaches every Space is joined once, to the "All Spaces" box at the top of the Spaces column
 * (`ALL_SPACES`). Agents are ordered by the average position of their Spaces, so lines cross as little as they can.
 * Every line stays in the band between two columns, so no line passes over a box. More than `maxSpaces` Spaces fold
 * into a last box that stands for the rest (Spaces with agents are kept first). Revoked agents are not drawn: the page
 * lists them apart.
 */
export function layoutSpaceMap(
  width: number,
  spaces: readonly string[],
  active: readonly { readonly id: string; readonly spaces: "all" | readonly string[] }[],
  options: SpaceMapOptions = {},
): SpaceMapLayout {
  const w = Math.max(280, Math.floor(width))
  const wide = spaceMapWide(w)
  const accountH = options.accountH ?? CENTER_H
  const max = Math.max(1, options.maxSpaces ?? MAX_SPACE_NODES)
  const used = new Set<string>()
  for (const agent of active) if (agent.spaces !== "all") agent.spaces.forEach((id) => used.add(id))
  const everySpace = options.everySpace === true || active.some((agent) => agent.spaces === "all")
  // Keep the Spaces that have agents first when some must fold, otherwise the account's own order.
  const known = new Set(spaces)
  const ordered = spaces.length > max ? [...spaces.filter((id) => used.has(id)), ...spaces.filter((id) => !used.has(id))] : [...spaces]
  const shown = ordered.length > max ? ordered.slice(0, max - 1) : ordered
  const folded = ordered.length - shown.length
  const nodeIds = [...(everySpace ? [ALL_SPACES] : []), ...shown, ...(folded > 0 ? [MORE_SPACES] : [])]
  const nodeOf = new Map<string, string>(ordered.map((id) => [id, shown.includes(id) ? id : MORE_SPACES]))
  const targets = (agent: { readonly spaces: "all" | readonly string[] }) => agent.spaces === "all"
    ? [ALL_SPACES]
    : [...new Set(agent.spaces.filter((id) => known.has(id)).map((id) => nodeOf.get(id) ?? MORE_SPACES))]
  const rank = new Map(nodeIds.map((id, index) => [id, index]))
  const centre = (agent: { readonly spaces: "all" | readonly string[] }) => {
    const hits = targets(agent).map((id) => rank.get(id) ?? 0)
    return hits.length === 0 ? Number.POSITIVE_INFINITY : hits.reduce((sum, value) => sum + value, 0) / hits.length
  }
  const agentsInOrder = active.map((agent, index) => ({ agent, index, at: centre(agent) }))
    .sort((a, b) => a.at - b.at || a.index - b.index).map(({ agent }) => agent)

  // The account box grows to fit its name, never so far that the agents fall below their minimum width.
  const accountW = wide ? Math.max(ACCOUNT_W_MIN, Math.min(Math.ceil(options.accountFit ?? 0), accountRoom(w))) : 0
  const spaceW = wide ? SPACE_W : Math.max(112, Math.floor((w - LINK_BAND_NARROW) * 0.42))
  const agentW = wide
    ? Math.min(MAX_NODE_W, w - accountW - TRUNK_BAND - spaceW - LINK_BAND_MIN)
    : w - spaceW - LINK_BAND_NARROW
  const linkBand = wide ? Math.min(LINK_BAND_MAX, w - accountW - TRUNK_BAND - spaceW - agentW) : LINK_BAND_NARROW
  const groupW = wide ? accountW + TRUNK_BAND + spaceW + linkBand + agentW : w
  const left = Math.round((w - groupW) / 2)
  const top = PAD + (wide ? 0 : CAPTION_H)
  const columnH = (count: number) => Math.max(0, count * PITCH - ROW_GAP)
  const graphH = Math.max(wide ? accountH : 0, columnH(nodeIds.length), columnH(agentsInOrder.length), NODE_H)

  const spaceX = left + accountW + (wide ? TRUNK_BAND : 0)
  const agentX = spaceX + spaceW + linkBand
  const spaceTop = top + Math.round((graphH - columnH(nodeIds.length)) / 2)
  const agentTop = top + Math.round((graphH - columnH(agentsInOrder.length)) / 2)
  const placedSpaces: PlacedSpace[] = nodeIds.map((id, row) => ({
    id, x: spaceX, y: spaceTop + row * PITCH, w: spaceW, h: NODE_H, ...(id === MORE_SPACES ? { more: folded } : {}),
  }))
  const placedAgents: PlacedAgent[] = agentsInOrder.map((agent, row) => ({ id: agent.id, side: "right", x: agentX, y: agentTop + row * PITCH, w: agentW, h: NODE_H }))
  const spaceBox = new Map(placedSpaces.map((box) => [box.id, box]))
  const agentBox = new Map(placedAgents.map((box) => [box.id, box]))

  // Each line leaves its Space at a port ordered by the agent's row and enters its agent at a port ordered by the
  // Space's row, so lines that share a box fan out instead of meeting at one point.
  const pairs = agentsInOrder.flatMap((agent) => targets(agent).map((space) => ({ space, agent: agent.id })))
  const out = new Map<string, number>()
  for (const id of nodeIds) {
    const mine = pairs.filter((pair) => pair.space === id).sort((a, b) => (agentBox.get(a.agent)?.y ?? 0) - (agentBox.get(b.agent)?.y ?? 0))
    const box = spaceBox.get(id)
    if (box === undefined) continue
    ports(box, mine.length).forEach((y, index) => out.set(`${id}\u0000${mine[index]?.agent ?? ""}`, y))
  }
  const into = new Map<string, number>()
  for (const agent of agentsInOrder) {
    const mine = pairs.filter((pair) => pair.agent === agent.id).sort((a, b) => (spaceBox.get(a.space)?.y ?? 0) - (spaceBox.get(b.space)?.y ?? 0))
    const box = agentBox.get(agent.id)
    if (box === undefined) continue
    ports(box, mine.length).forEach((y, index) => into.set(`${mine[index]?.space ?? ""}\u0000${agent.id}`, y))
  }
  const links: SpaceLink[] = pairs.map(({ space, agent }) => {
    const key = `${space}\u0000${agent}`
    return { id: key, space, agent, x1: spaceX + spaceW, y1: out.get(key) ?? 0, x2: agentX, y2: into.get(key) ?? 0 }
  })

  let account: Box | undefined
  const trunks: Edge[] = []
  if (wide) {
    account = { x: left, y: top + Math.round((graphH - accountH) / 2), w: accountW, h: accountH }
    const from = ports(account, placedSpaces.length)
    placedSpaces.forEach((box, index) => {
      trunks.push({ id: box.id, x1: left + accountW, y1: from[index] ?? 0, x2: spaceX, y2: box.y + NODE_H / 2 })
    })
  }

  return {
    width: w, height: top + graphH + PAD, spaces: placedSpaces, agents: placedAgents, trunks, links,
    ...(account === undefined ? { captionY: PAD + 16 } : { account }),
  }
}

const WIDE_CHAR = /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6]/u
const cells = (char: string) => (WIDE_CHAR.test(char) ? 2 : 1)

/** The width of `text` in the monospace label font at `size` pixels. */
export function textWidth(text: string, size: number): number {
  return [...text].reduce((sum, char) => sum + cells(char), 0) * size * 0.6
}

/**
 * Cuts `text` to what fits in `room` pixels of the monospace label font at `size` pixels, ending in "…". A Latin glyph
 * of Geist Mono is 0.6em wide; CJK and other wide characters take two cells.
 */
export function fitText(text: string, room: number, size: number): string {
  const cell = size * 0.6
  const chars = [...text]
  const total = chars.reduce((sum, char) => sum + cells(char), 0)
  if (total * cell <= room) return text
  let used = 1
  let out = ""
  for (const char of chars) {
    if ((used + cells(char)) * cell > room) break
    used += cells(char)
    out += char
  }
  return `${out.trimEnd()}…`
}

/**
 * Breaks `text` into at most `lines` lines of the monospace label font that each fit in `room` pixels, preferring a
 * break after "@", ".", "-", "_" or a space (an email breaks before its domain). The last line is cut with "…" only
 * when the text does not fit in all of them.
 */
export function wrapText(text: string, room: number, size: number, lines = 2): readonly string[] {
  const out: string[] = []
  let rest = text
  while (rest !== "" && out.length < lines - 1) {
    if (textWidth(rest, size) <= room) break
    const chars = [...rest]
    let fits = 0
    let used = 0
    for (const char of chars) {
      if ((used + cells(char)) * size * 0.6 > room) break
      used += cells(char)
      fits += 1
    }
    if (fits === 0) break
    // The last good break inside what fits; a break that would leave less than a third of the line falls back to a cut.
    let cut = fits
    for (let index = fits - 1; index >= Math.ceil(fits / 3); index -= 1) {
      const char = chars[index]
      if (char === " " || char === "." || char === "-" || char === "_") { cut = index + 1; break }
      if (char === "@") { cut = index; break }
    }
    out.push(chars.slice(0, cut).join("").trimEnd())
    rest = chars.slice(cut).join("").trimStart()
  }
  if (rest !== "") out.push(fitText(rest, room, size))
  return out
}
