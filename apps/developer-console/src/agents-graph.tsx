/**
 * The Connected agents diagram. When the account's Spaces are known it is a map (`SpaceMap`): the account, its Spaces,
 * and each active agent joined to every Space it can reach, so a reader sees at a glance which Spaces the account has,
 * which agents reach each Space, and with what access. An agent granted every Space is joined once, to the
 * "All Spaces" box at the top of the Spaces column. Without the Spaces (not read, or refused): the account in the
 * middle and one edge per agent. A solid edge can write, a dash-dot one writes under review, a dotted one only reads.
 * Revoked agents are not drawn; the page lists them apart. Geometry is in `agents-graph-layout.ts`; this file only
 * draws it and handles focus and selection. Plain SVG, sized in real pixels. The legend is drawn once per page
 * (`AgentsLegend`).
 */
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react"

export type { SpaceRef } from "./agents-graph-layout.ts"

import {
  accountRoom, ALL_SPACES, fitText, layoutAgents, layoutSpaceMap, MAX_SPACE_NODES, MORE_SPACES, NODE_H, textWidth, wrapText,
  type PlacedAgent, type SpaceRef,
} from "./agents-graph-layout.ts"
import { useI18n } from "./i18n.ts"

const NAME_SIZE = 12
const META_SIZE = 10.5
const INSET = 10
const LINE = 16

/**
 * One active agent in the diagram, whatever connects it (an MCP sign-in connection or an API key). The page words its
 * texts (`pages/ConnectedAgents.tsx`); the diagram reads nothing else.
 */
export type AgentLink = {
  readonly id: string
  readonly name: string
  /** A quiet note after the name that tells agents of the same name apart (the date it connected). */
  readonly note?: string
  /** The line under the name: access and how it signs in ("Read-only · OAuth"). */
  readonly meta: string
  /** The box's accessible name and tooltip: everything the box says, in a sentence. */
  readonly label: string
  /** The Spaces the map joins it to: `"all"` joins it to the "All Spaces" box. */
  readonly spaces: "all" | readonly string[]
  /** Can it write right now? A solid edge. */
  readonly writes: boolean
  /** Do its writes wait for review? A dash-dot edge. */
  readonly review?: boolean
}

/** The legend of the diagram's edges, drawn once above it. */
export function AgentsLegend() {
  const { t } = useI18n()
  return (
    <ul className="ag-legend" aria-hidden="true">
      <li><i className="ag-swatch" />{t("connections.readWrite")}</li>
      <li><i className="ag-swatch is-review" />{t("agentKeys.reviewShort")}</li>
      <li><i className="ag-swatch is-read" />{t("connections.readOnlyShort")}</li>
    </ul>
  )
}

const edgeStyle = (link: AgentLink | undefined) => link?.writes !== true ? " is-read" : link.review === true ? " is-review" : ""
const curve = (x1: number, y1: number, x2: number, y2: number) => {
  const mid = (x1 + x2) / 2
  return `M ${String(x1)} ${String(y1)} C ${String(mid)} ${String(y1)}, ${String(mid)} ${String(y2)}, ${String(x2)} ${String(y2)}`
}

export function AgentsGraph({ agents, counted, partial, spaces, label, account, accountTitle, centerNote, selected, onSelect }: {
  /** The active agents to draw. */
  readonly agents: readonly AgentLink[]
  /** Every active agent, where only some are drawn: each Space's count is of these, as the table's is. */
  readonly counted?: readonly Pick<AgentLink, "spaces">[] | undefined
  /** Not every agent is known (a read failed, or the viewer may not see them): a Space is not said to have none. */
  readonly partial?: boolean | undefined
  /**
   * The account's Spaces, in its order. With them the diagram is a map (account, its Spaces, and the agents joined to
   * each Space they can reach); without them (not read, or refused) the agents hang off the account alone.
   */
  readonly spaces?: readonly SpaceRef[] | undefined
  /** The name of the diagram for assistive technology. */
  readonly label: string
  /** The account's name (the team's name, or the email), under the "Account" label. */
  readonly account: string
  /** The full account, in the account box's tooltip and label, where it differs from `account`. */
  readonly accountTitle?: string | undefined
  /** A line under the account when nothing can write over MCP (MCP writes off for the account). */
  readonly centerNote?: string | undefined
  readonly selected: string | undefined
  readonly onSelect: (id: string | undefined) => void
}) {
  const host = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(880)
  // Measured before the first paint, so the drawing never jumps from a guessed width.
  useLayoutEffect(() => {
    const element = host.current
    if (element === null) return
    const measure = () => { if (element.clientWidth > 0) setWidth(element.clientWidth) }
    measure()
    if (typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => { observer.disconnect() }
  }, [])
  return (
    <div className="agents-graph" ref={host}>
      {spaces !== undefined && spaces.length > 0
        ? <SpaceMap width={width} agents={agents} counted={counted} partial={partial} spaces={spaces} label={label} account={account} accountTitle={accountTitle} centerNote={centerNote} selected={selected} onSelect={onSelect} host={host} />
        : <AccountGraph width={width} agents={agents} label={label} account={account} accountTitle={accountTitle} centerNote={centerNote} selected={selected} onSelect={onSelect} host={host} />}
    </div>
  )
}

type DrawingProps = {
  readonly width: number
  readonly agents: readonly AgentLink[]
  readonly label: string
  readonly account: string
  readonly accountTitle?: string | undefined
  readonly centerNote?: string | undefined
  readonly selected: string | undefined
  readonly onSelect: (id: string | undefined) => void
  readonly host: { readonly current: HTMLDivElement | null }
}

/** Arrow keys move between the boxes that take focus, Enter and Space pick, Escape clears. */
function useBoxKeys(host: DrawingProps["host"], clear: () => void) {
  return (event: KeyboardEvent<SVGGElement>, toggle: () => void) => {
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); toggle(); return }
    if (event.key === "Escape") { clear(); return }
    const step = event.key === "ArrowDown" || event.key === "ArrowRight" ? 1 : event.key === "ArrowUp" || event.key === "ArrowLeft" ? -1 : 0
    if (step === 0) return
    event.preventDefault()
    const nodes = [...(host.current?.querySelectorAll<SVGGElement>(".ag-node, .ag-space") ?? [])]
    const index = nodes.indexOf(event.currentTarget)
    nodes[(index + step + nodes.length) % nodes.length]?.focus()
  }
}

/** One agent's box: its name (with the note that tells it apart), and its access and sign-in under it. */
function AgentBox({ box, link, classes, selected, onPick, onKey }: {
  readonly box: PlacedAgent
  readonly link: AgentLink
  readonly classes: string
  readonly selected: boolean
  readonly onPick: () => void
  readonly onKey: (event: KeyboardEvent<SVGGElement>) => void
}) {
  const room = box.w - 2 * INSET
  const note = link.note === undefined ? undefined : ` · ${link.note}`
  // The note is what tells two boxes of one name apart: the name gives way first.
  const noteW = note === undefined ? 0 : Math.min(textWidth(note, NAME_SIZE), room / 2)
  return (
    <g
      className={classes} role="button" tabIndex={0} aria-pressed={selected} aria-label={link.label}
      onClick={onPick} onKeyDown={onKey}
    >
      <title>{link.label}</title>
      <rect className="ag-box" x={box.x + 0.5} y={box.y + 0.5} width={box.w - 1} height={NODE_H - 1} />
      <text className="ag-name" x={box.x + INSET} y={box.y + 20}>
        {fitText(link.name, room - noteW, NAME_SIZE)}
        {note !== undefined && <tspan className="ag-note">{fitText(note, noteW, NAME_SIZE)}</tspan>}
      </text>
      <text className="ag-meta" x={box.x + INSET} y={box.y + 37}>{fitText(link.meta.toUpperCase(), room, META_SIZE)}</text>
    </g>
  )
}

/** The account box's text: the label, the name on one line or two (never cut where it can wrap), a count, a note. */
function accountLines(account: string, room: number): readonly string[] {
  return room <= 0 ? [account] : wrapText(account, room, NAME_SIZE, 2)
}

/** Without the Spaces: the account in the middle, one edge per agent. */
function AccountGraph({ width, agents, label, account, accountTitle, centerNote, selected, onSelect, host }: DrawingProps) {
  const { t } = useI18n()
  const layout = layoutAgents(width, agents.map((agent) => agent.id), [], textWidth(account, NAME_SIZE) + 2 * INSET + 2)
  const byId = new Map(agents.map((agent) => [agent.id, agent]))
  const keys = useBoxKeys(host, () => { onSelect(undefined) })
  const { center } = layout
  return (
    <svg
      className="ag-svg" width={layout.width} height={layout.height} viewBox={`0 0 ${String(layout.width)} ${String(layout.height)}`}
      role="group" aria-label={label}
    >
      {layout.bus !== undefined && (
        <g className="ag-bus" aria-hidden="true">
          <line x1={layout.bus.from} y1={layout.bus.y} x2={layout.bus.x} y2={layout.bus.y} />
          <line x1={layout.bus.x} y1={layout.bus.y1} x2={layout.bus.x} y2={layout.bus.y2} />
        </g>
      )}
      {layout.edges.map((edge) => (
        <g key={edge.id} className={`ag-edge${edgeStyle(byId.get(edge.id))}${selected === edge.id ? " is-selected" : ""}`} aria-hidden="true">
          <line x1={edge.x1} y1={edge.y1} x2={edge.x2} y2={edge.y2} />
          <rect x={edge.x2 - (edge.x2 > edge.x1 ? 4 : 0)} y={edge.y2 - 2} width={4} height={4} />
        </g>
      ))}
      <g
        className={`ag-center${centerNote === undefined ? "" : " is-off"}`} role="img"
        aria-label={`${t("connections.account")}: ${accountTitle ?? account}${centerNote === undefined ? "" : `, ${centerNote}`}`}
      >
        <title>{accountTitle ?? account}</title>
        <rect className="ag-box" x={center.x + 0.5} y={center.y + 0.5} width={center.w - 1} height={center.h - 1} />
        <text className="ag-meta" x={center.x + INSET} y={center.y + 19}>{`/ ${t("connections.account").toUpperCase()}`}</text>
        <text className="ag-name" x={center.x + INSET} y={center.y + 37}>{fitText(account, center.w - 2 * INSET, NAME_SIZE)}</text>
        {centerNote !== undefined && (
          <text className="ag-meta ag-off" x={center.x + INSET} y={center.y + 53}>{fitText(centerNote.toUpperCase(), center.w - 2 * INSET, META_SIZE)}</text>
        )}
      </g>
      {layout.agents.map((box) => {
        const link = byId.get(box.id)
        if (link === undefined) return null
        const toggle = () => { onSelect(selected === box.id ? undefined : box.id) }
        return (
          <AgentBox
            key={box.id} box={box} link={link} selected={selected === box.id}
            classes={["ag-node", selected === box.id ? "is-selected" : ""].filter(Boolean).join(" ")}
            onPick={toggle} onKey={(event) => { keys(event, toggle) }}
          />
        )
      })}
    </svg>
  )
}

/**
 * The map: account, its Spaces, agents. Selecting an agent picks it (its details open below) and lights up the Spaces
 * it reaches; selecting a Space lights up the agents that reach it, those granted every Space included. The box of
 * folded Spaces unfolds them.
 */
function SpaceMap({ width, agents, counted = agents, partial = false, spaces, label, account, accountTitle, centerNote, selected, onSelect, host }: DrawingProps & {
  readonly spaces: readonly SpaceRef[]
  readonly counted?: readonly Pick<AgentLink, "spaces">[] | undefined
  readonly partial?: boolean | undefined
}) {
  const { t } = useI18n()
  const [space, setSpace] = useState<string | undefined>(undefined)
  const [unfolded, setUnfolded] = useState(false)
  // A pick made elsewhere (a table row) replaces the Space highlight.
  useEffect(() => { if (selected !== undefined) setSpace(undefined) }, [selected])

  const accountMeta = t("connections.spaceCount", { count: spaces.length })
  const room = accountRoom(width) - 2 * INSET - 2
  const names = accountLines(account, room)
  const notes = centerNote === undefined ? 0 : 1
  const accountH = 37 + LINE * names.length + LINE * notes + 11
  const fit = Math.max(...names.map((line) => textWidth(line, NAME_SIZE)), textWidth(accountMeta.toUpperCase(), META_SIZE)) + 2 * INSET + 2
  const layout = layoutSpaceMap(
    width, spaces.map((item) => item.id), agents.map((agent) => ({ id: agent.id, spaces: agent.spaces })),
    { accountFit: fit, accountH, maxSpaces: unfolded ? Number.POSITIVE_INFINITY : MAX_SPACE_NODES, everySpace: counted.some((agent) => agent.spaces === "all") },
  )
  const byId = new Map(agents.map((agent) => [agent.id, agent]))
  const nameOf = new Map(spaces.map((item) => [item.id, item.name]))
  // A Space id the drawing no longer has (the list changed) selects nothing.
  const lit = space !== undefined && layout.spaces.some((box) => box.id === space) ? space : undefined
  const linksOf = (id: string) => layout.links.filter((link) => link.space === id)
  /** The agents that reach a Space box: its own lines, and every agent granted all Spaces. */
  const reachersOf = (id: string) => new Set([...linksOf(id), ...(id === ALL_SPACES ? [] : linksOf(ALL_SPACES))].map((link) => link.agent))
  const spacesOfAgent = (id: string) => new Set(layout.links.filter((link) => link.agent === id).map((link) => link.space))
  // The agent highlight follows the selection only when its box is drawn; a Space highlight takes priority over it.
  const pick = lit === undefined && selected !== undefined && layout.agents.some((agent) => agent.id === selected) ? selected : undefined
  const litAgents = lit === undefined ? undefined : reachersOf(lit)
  const litSpaces = pick === undefined ? undefined : spacesOfAgent(pick)
  const focus = lit !== undefined || pick !== undefined
  const litLink = (link: { readonly space: string; readonly agent: string }) =>
    pick === link.agent || (lit !== undefined && (link.space === lit || (lit !== ALL_SPACES && link.space === ALL_SPACES && lit !== MORE_SPACES)))

  const keys = useBoxKeys(host, () => { onSelect(undefined); setSpace(undefined) })
  const pickAgent = (id: string) => {
    setSpace(undefined)
    // With a Space highlighted, picking the selected agent again brings its own highlight back instead of closing it.
    if (lit === undefined || selected !== id) onSelect(selected === id ? undefined : id)
  }
  // Highlighting a Space leaves the agent selection (and whatever its details show) alone; the folded box unfolds.
  const pickSpace = (id: string) => {
    if (id === MORE_SPACES) { setUnfolded(true); setSpace(undefined); return }
    setSpace(lit === id ? undefined : id)
  }

  const spaceName = (id: string, more?: number) => id === MORE_SPACES
    ? t("connections.mapMoreSpaces", { count: more ?? 0 })
    : id === ALL_SPACES ? t("connections.allSpacesLong") : nameOf.get(id) ?? t("common.unknown")
  /** How many agents reach a Space, those that are not drawn included. */
  const reachCount = (id: string) => counted.filter((agent) => agent.spaces === "all" || (id !== ALL_SPACES && agent.spaces.includes(id))).length
  const agentsOf = (id: string) => {
    const count = reachCount(id)
    return count > 0 ? t("connections.spaceAgents", { count }) : t(partial ? "agents.noneListed" : "connections.spaceNoAgents")
  }
  const spaceMeta = (id: string) => {
    const agentsText = agentsOf(id)
    if (id === MORE_SPACES) return t("agents.showAllSpaces")
    // The tag ("Space", "Includes new") only where the box has room for it: the count is what a narrow box keeps.
    const full = `${id === ALL_SPACES ? t("agents.allSpacesTag") : t("connections.space")} · ${agentsText}`
    const room = (layout.spaces[0]?.w ?? 0) - 2 * INSET
    return textWidth(full.toUpperCase(), META_SIZE) <= room ? full : agentsText
  }

  return (
    <>
      <svg
        className="ag-svg ag-map" width={layout.width} height={layout.height} viewBox={`0 0 ${String(layout.width)} ${String(layout.height)}`}
        role="group" aria-label={label}
      >
        {layout.account === undefined && layout.captionY !== undefined && (
          <text className="ag-meta ag-caption" x={layout.spaces[0]?.x ?? 0} y={layout.captionY}>
            <title>{accountTitle ?? account}</title>
            {fitText(`/ ${t("connections.account").toUpperCase()} · ${account} · ${accountMeta.toUpperCase()}${centerNote === undefined ? "" : ` · ${centerNote.toUpperCase()}`}`, layout.width - 16, META_SIZE)}
          </text>
        )}
        {layout.trunks.map((edge) => (
          <g key={edge.id} className={`ag-edge ag-trunk${lit === edge.id || litSpaces?.has(edge.id) === true ? " is-selected" : ""}`} aria-hidden="true">
            <path d={curve(edge.x1, edge.y1, edge.x2, edge.y2)} />
          </g>
        ))}
        {layout.links.map((edge) => {
          const on = litLink(edge)
          return (
            <g key={edge.id} className={`ag-edge${edgeStyle(byId.get(edge.agent))}${on ? " is-selected" : focus ? " is-dim" : ""}`} aria-hidden="true">
              <path d={curve(edge.x1, edge.y1, edge.x2, edge.y2)} />
              <rect x={edge.x2 - 4} y={edge.y2 - 2} width={4} height={4} />
            </g>
          )
        })}
        {layout.account !== undefined && (
          <g
            className={`ag-center${centerNote === undefined ? "" : " is-off"}`} role="img"
            aria-label={`${t("connections.account")}: ${accountTitle ?? account}, ${accountMeta}${centerNote === undefined ? "" : `, ${centerNote}`}`}
          >
            <title>{accountTitle ?? account}</title>
            <rect className="ag-box" x={layout.account.x + 0.5} y={layout.account.y + 0.5} width={layout.account.w - 1} height={layout.account.h - 1} />
            <text className="ag-meta" x={layout.account.x + INSET} y={layout.account.y + 19}>{`/ ${t("connections.account").toUpperCase()}`}</text>
            {names.map((line, index) => (
              <text key={index} className="ag-name" x={layout.account!.x + INSET} y={layout.account!.y + 37 + LINE * index}>{fitText(line, layout.account!.w - 2 * INSET, NAME_SIZE)}</text>
            ))}
            <text className="ag-meta" x={layout.account.x + INSET} y={layout.account.y + 37 + LINE * names.length}>{fitText(accountMeta.toUpperCase(), layout.account.w - 2 * INSET, META_SIZE)}</text>
            {centerNote !== undefined && (
              <text className="ag-meta ag-off" x={layout.account.x + INSET} y={layout.account.y + 37 + LINE * (names.length + 1)}>{fitText(centerNote.toUpperCase(), layout.account.w - 2 * INSET, META_SIZE)}</text>
            )}
          </g>
        )}
        {layout.spaces.map((box) => {
          const name = spaceName(box.id, box.more)
          const meta = spaceMeta(box.id)
          const empty = box.id !== MORE_SPACES && reachCount(box.id) === 0
          const related = litSpaces?.has(box.id) === true || (lit !== undefined && lit !== ALL_SPACES && lit !== MORE_SPACES && box.id === ALL_SPACES && reachCount(ALL_SPACES) > 0)
          const classes = ["ag-space", box.id === ALL_SPACES ? "is-all" : "", box.id === MORE_SPACES ? "is-more" : "", lit === box.id ? "is-selected" : "",
            related ? "is-related" : "", empty ? "is-empty" : "", focus && lit !== box.id && !related ? "is-dim" : ""].filter(Boolean).join(" ")
          const boxLabel = box.id === MORE_SPACES ? `${name}: ${meta}` : t("connections.spaceNodeLabel", { name, agents: agentsOf(box.id) })
          return (
            <g
              key={box.id} className={classes} role="button" tabIndex={0}
              {...(box.id === MORE_SPACES ? { "aria-expanded": false } : { "aria-pressed": lit === box.id })}
              aria-label={boxLabel}
              onClick={() => { pickSpace(box.id) }} onKeyDown={(event) => { keys(event, () => { pickSpace(box.id) }) }}
            >
              <title>{box.id === ALL_SPACES ? `${name} · ${t("connections.allSpacesNew")} · ${meta}` : `${name} · ${meta}`}</title>
              <rect className="ag-box" x={box.x + 0.5} y={box.y + 0.5} width={box.w - 1} height={box.h - 1} />
              <text className="ag-name" x={box.x + INSET} y={box.y + 20}>{fitText(name, box.w - 2 * INSET, NAME_SIZE)}</text>
              <text className="ag-meta" x={box.x + INSET} y={box.y + 37}>{fitText(meta.toUpperCase(), box.w - 2 * INSET, META_SIZE)}</text>
            </g>
          )
        })}
        {layout.agents.map((box) => {
          const link = byId.get(box.id)
          if (link === undefined) return null
          const related = litAgents?.has(box.id) === true
          const classes = ["ag-node", selected === box.id ? "is-selected" : "", related ? "is-related" : "", focus && pick !== box.id && !related ? "is-dim" : ""].filter(Boolean).join(" ")
          return (
            <AgentBox
              key={box.id} box={box} link={link} classes={classes} selected={selected === box.id}
              onPick={() => { pickAgent(box.id) }} onKey={(event) => { keys(event, () => { pickAgent(box.id) }) }}
            />
          )
        })}
      </svg>
      {unfolded && spaces.length > MAX_SPACE_NODES && (
        <p className="small">
          <button type="button" className="text-link link-button" onClick={() => { setUnfolded(false) }}>{t("agents.showFewerSpaces")}</button>
        </p>
      )}
    </>
  )
}
