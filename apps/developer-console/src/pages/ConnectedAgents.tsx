import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react"

import { createAccessApi, isRefused } from "../access-api.ts"
import { AgentsGraph, AgentsLegend, type AgentLink } from "../agents-graph.tsx"
import {
  accessOf, agentOfConnection, agentOfKeyAgent, buildAgents, connectionAgentId, finishAgents, groupBySpace, keyAgentId, keyAgentName, olderConnections,
  otherKeys, readAgents, writeSummary, type Agent, type AgentAccess, type AgentsRead, type ConnectedAgent, type ConnectionAccess,
  type OtherKey, type ReadOnlyReason,
} from "../agents-model.ts"
import { ApiError, type Api, type Capability, type McpConnection, type McpSettings, type Session, type Space } from "../api.ts"
import { joinNames, lookup, sentenceGap, useI18n, type Language, type MessageKey, type Translate } from "../i18n.ts"
import { Disclosure } from "../layers/Disclosure.tsx"
import { NextLink } from "../modules/kit/AppLink.tsx"
import { formatShortDate } from "../time.ts"
import { ConfirmButton, CopyButton, DocsLink, ErrorNote, ErrorState, formatDate, Skeleton, StateBlock, Time } from "../ui.tsx"
import { clientLabel, KeyAgentDetail, peopleOf } from "./AgentKeys.tsx"

/**
 * Connected agents, in both editions: every agent that can reach this account, whatever connects it, in one diagram
 * and one table. An MCP sign-in connection (OAuth, Mirabase Cloud only: `signIn`) and an agent with its own API key
 * are drawn alike, so the page answers at a glance which Spaces the account has, which agents reach each Space, and
 * with what access (read-only, read and write, or writes that need review).
 *
 * - The diagram (`agents-graph.tsx`): the account, its Spaces, the active agents. An agent granted every Space is
 *   joined once, to "All Spaces". Two agents of one name carry the date each connected.
 * - The table: the active agents by Space, each with how it signs in, its access and why it is read-only, and when it
 *   was last used ("Not used yet" when never, not the date it connected).
 * - Revoked agents, and those whose key expired, are behind one link, in a table of their own.
 * - Selecting an agent opens its details under the table: an MCP connection's (`ConnectionDetail`) or an API key
 *   agent's (`KeyAgentDetail`, `AgentKeys.tsx`), with the actions each allows; every action asks for confirmation.
 * - A person's own API key that an agent uses is an agent of the list, with the agent's name after the key's. The
 *   person's other working keys are behind one link (`OtherKeys`), with what is known of each: no request of an agent on
 *   record, or not checked.
 * - Owner and Admin: the account switch for MCP writes (`WritesSwitch`), with the number of connections that can write.
 *
 * Everything is read before anything is drawn in its place (a placeholder holds the diagram's place), so nothing pops in
 * after the page has drawn. A part that cannot be read is left out and said so; the rest is drawn.
 *
 * What is read: the Spaces (`GET /v2/spaces`); for Owner and Admin the API key agents (`readAgents`: keys, principals
 * where the session may read them, members of the first 50 Spaces, the last client of each key, the last agent that used
 * a person's key) and the team's people
 * (`GET /v2/team/members`, for "Connected by" and to leave people's own keys out); with `signIn` the MCP settings and
 * connections (`GET /v2/oauth/settings`, `GET /v2/oauth/connections`; 404 or 403 means the deployment has none).
 */
export function ConnectedAgents({ api, session, manages, signIn, account, accountTitle, aside, onConnect }: {
  readonly api: Api
  readonly session: Pick<Session, "principal_id" | "role">
  /** Owner or Admin (an administrator's key in the local edition): reads the account's API key agents and every connection. */
  readonly manages: boolean
  /** The deployment may have MCP sign-in (Mirabase Cloud). The local edition passes `false`: no `/v2/oauth` request is made. */
  readonly signIn: boolean
  /** The account's name in the diagram. */
  readonly account: string
  /** The full account (an email), in the account box's tooltip. */
  readonly accountTitle?: string | undefined
  /** Drawn beside the diagram: what the local edition knows about the agents configured on this computer. */
  readonly aside?: ReactNode
  /** Brings "Connect an agent" into view: the page's next step, named in its one-line how-to. */
  readonly onConnect?: (() => void) | undefined
}) {
  const { t, language } = useI18n()
  const access = useMemo(() => createAccessApi(api), [api])
  const [data, setData] = useState<Loaded | undefined>(undefined)
  const [loadError, setLoadError] = useState<unknown>(undefined)
  const [grantable, setGrantable] = useState<readonly Capability[]>([])
  const [selected, setSelected] = useState<string | undefined>(undefined)
  const [showRevoked, setShowRevoked] = useState(false)
  const [busy, setBusy] = useState(false)
  /** The last MCP action that failed and where it was started: `writes` (the account switch) or an agent's id. */
  const [actionError, setActionError] = useState<{ readonly where: string; readonly error: unknown } | undefined>(undefined)

  const load = useCallback(async () => {
    try {
      const spaces: Space[] = []
      let cursor: string | undefined
      do {
        const page = await api.listSpaces(cursor)
        spaces.push(...page.data)
        cursor = page.next_cursor
      } while (cursor !== undefined && spaces.length < 1000)
      const [keys, mcp] = await Promise.all([
        readKeyAgents(access, spaces, manages),
        signIn ? readSignIn(api) : Promise.resolve<SignInRead>({ state: "none" }),
      ])
      // People's names: for "Connected by", and to leave people's own keys out where principals cannot be read.
      const needPeople = (keys.read !== undefined && keys.read.principals === undefined) || (manages && mcp.state === "read")
      const people = needPeople ? await peopleOf(api, session.principal_id, "") : undefined
      setData({ spaces, keys, mcp, ...(people === undefined ? {} : { people }) })
      setLoadError(undefined)
    } catch (caught) {
      setLoadError(caught)
    }
  }, [access, api, manages, session.principal_id, signIn])
  useEffect(() => { void load() }, [load])
  useEffect(() => {
    if (!manages) return
    api.whoami().then((who) => { setGrantable(who.effective_capabilities) }, () => { setGrantable([]) })
  }, [api, manages])

  const view = useMemo(() => (data === undefined ? undefined : buildView(data, session, language)), [data, session, language])

  const act = async (where: string, action: () => Promise<unknown>) => {
    setBusy(true)
    setActionError(undefined)
    try {
      await action()
      await load()
    } catch (caught) {
      setActionError({ where, error: caught })
    } finally {
      setBusy(false)
    }
  }
  const select = (id: string | undefined) => {
    setSelected(id)
    setActionError(undefined)
  }

  const title = t("agents.title")
  const howTo = (
    <p className="small ag-howto">
      {t("agents.howTo")}
      {onConnect !== undefined && (
        <>{sentenceGap(language)}<button type="button" className="text-link next-link link-button" onClick={onConnect}>{t("agents.connectAnother")}<span aria-hidden="true"> →</span></button></>
      )}
    </p>
  )

  if (view === undefined || data === undefined) {
    return (
      <section className="panel ag-section" aria-labelledby="agents-title" aria-busy={loadError === undefined}>
        <h2 id="agents-title" className="section-title">{title}</h2>
        {howTo}
        {loadError !== undefined
          ? <ErrorState error={loadError} onRetry={() => { void load() }} />
          : <div className="ag-pending" aria-hidden="true"><Skeleton height={240} /><Skeleton height={120} /></div>}
      </section>
    )
  }

  const { agents, active, revoked, connections, keyAgents } = view
  const person = (principalId: string): string | undefined => principalId === session.principal_id ? t("connections.you") : data.people?.names.get(principalId)
  const spaceName = (id: string) => data.spaces.find((space) => space.id === id)?.name ?? t("common.unknown")
  const accessLabel = (agent: ConnectedAgent) => t(ACCESS_LABEL[agent.access])
  const kindLabel = (agent: ConnectedAgent) => t(agent.kind === "oauth" ? "agents.kind.oauth" : "agents.kind.key")
  const agentClient = (agent: ConnectedAgent) => (agent.client === undefined ? undefined : clientLabel(agent.client, language))
  const twinNote = (agent: ConnectedAgent) => (agent.twin ? formatShortDate(agent.created_at, language) : undefined)
  const spacesText = (agent: ConnectedAgent) => agent.reach === "all"
    ? t("connections.allSpacesLong")
    : agent.reach.length === 0 ? t(agent.unread === true ? "agents.spacesUnread" : "agentKeys.noSpaces") : joinNames(agent.reach.map(spaceName), language)
  const links: readonly AgentLink[] = active.slice(0, GRAPH_AGENT_LIMIT).map((agent) => {
    const twin = twinNote(agent)
    const note = [agentClient(agent) ?? [], twin ?? []].flat().join(", ")
    const told = [agentClient(agent) ?? [], twin === undefined ? [] : t("agents.connectedOn", { date: twin })].flat().join(", ")
    const meta = `${t(ACCESS_SHORT[agent.access])} · ${kindLabel(agent)}`
    return {
      id: agent.id, name: agent.name, meta, spaces: agent.reach,
      label: t("agents.nodeLabel", { name: told === "" ? agent.name : `${agent.name} (${told})`, access: meta, spaces: spacesText(agent) }),
      ...(note === "" ? {} : { note }),
      writes: agent.access === "read_write" || agent.access === "review", review: agent.access === "review",
    }
  })
  const chosen = agents.find((agent) => agent.id === selected)
  const { groups, empty } = groupBySpace(agents, data.spaces)
  const everySpace = groups.find((group) => group.kind === "all")?.agents.length ?? 0
  const summary = writeSummary(agents)
  const mcp = data.mcp.state === "read" ? data.mcp : undefined
  const writesEnabled = mcp?.settings.mcp_writes_enabled !== false
  const showPerson = manages && connections.size > 0
  const keysRead = data.keys.read
  // Who the people are is needed only to tell a person's key from an agent's, where principals cannot be read.
  const peopleUnread = keysRead !== undefined && keysRead.principals === undefined && data.people?.complete !== true
  // "No agent" is said only of an account that was read whole.
  const complete = data.mcp.state !== "failed" && data.keys.error === undefined && !peopleUnread
    && (keysRead === undefined || (keysRead.problems.length === 0 && keysRead.truncated !== true)) && view.otherKeys.every((key) => key.agentUse !== "unchecked")
  // The same for one Space: a Member's page has no API key agents, and Spaces past the scan limit were not asked.
  const spacesComplete = manages && complete && (keysRead === undefined || keysRead.spacesSkipped === 0)

  const detail = (agent: ConnectedAgent) => {
    const connection = connections.get(agent.id)
    if (connection !== undefined) {
      return (
        <ConnectionDetail
          key={agent.id} connection={connection} agent={agent} access={view.accessOf(connection)} person={person(connection.principal_id)}
          newer={view.newer.get(connection.id)} spaceName={spaceName} busy={busy}
          error={actionError?.where === agent.id ? actionError.error : undefined} onConnect={onConnect}
          onClose={() => { select(undefined) }}
          onToggle={(readOnly) => act(agent.id, () => api.setMcpConnectionReadOnly(connection.id, readOnly))}
          onRevoke={() => act(agent.id, () => api.revokeMcpConnection(connection.id))}
        />
      )
    }
    const keyAgent = keyAgents.get(agent.id)
    if (keyAgent === undefined || keysRead === undefined) return null
    return (
      <KeyAgentDetail
        key={agent.id} api={api} agent={keyAgent} title={agent.name} reach={agent.reach === "all" ? undefined : agent.reach.map(spaceName)} spaces={data.spaces} members={keysRead.members} grantable={grantable}
        onChanged={load} onClose={() => { select(undefined) }}
      />
    )
  }

  const row = (agent: ConnectedAgent, key: string, cells: ReactNode) => (
    <SelectableRow key={key} selected={agent.id === selected} onSelect={() => { select(agent.id === selected ? undefined : agent.id) }}>
      <td className="cell-title" data-label={t("connections.app")}>
        <span className="ag-name-cell" title={agent.name}>{agent.name}</span>
        {agent.client !== undefined && <span className="muted small"> · {agentClient(agent)}</span>}
        {agent.twin && <span className="muted small ag-twin"> · {t("agents.connectedOn", { date: formatShortDate(agent.created_at, language) })}</span>}
        {agent.status === "expired" && <span className="badge badge-revoked">{accessLabel(agent)}</span>}
        {agent.older && <span className="badge">{t("connections.older")}</span>}
      </td>
      <td className="small" data-label={t("agents.signIn")}>{kindLabel(agent)}</td>
      {cells}
    </SelectableRow>
  )

  return (
    <section className="panel ag-section" aria-labelledby="agents-title">
      <h2 id="agents-title" className="section-title">{title}</h2>
      {howTo}
      {manages && mcp !== undefined && (
        <WritesSwitch settings={mcp.settings} busy={busy} summary={summary} onChange={(on) => act("writes", () => api.updateMcpSettings({ mcp_writes_enabled: on }))}>
          {actionError?.where === "writes" && <ErrorNote error={actionError.error} />}
        </WritesSwitch>
      )}
      <AgentsLegend />
      <div className={aside === undefined ? undefined : "ak-split"}>
        <div>
          <AgentsGraph
            agents={links} counted={active.map((agent) => ({ spaces: agent.reach }))} partial={!spacesComplete} spaces={data.spaces.map((space) => ({ id: space.id, name: space.name }))} label={title} account={account}
            accountTitle={accountTitle} centerNote={mcp !== undefined && !writesEnabled ? t("connections.writesOff") : undefined}
            selected={chosen?.status === "active" ? chosen.id : undefined} onSelect={select}
          />
          {active.length > GRAPH_AGENT_LIMIT && <p className="small muted">{t("agents.graphLimit", { shown: GRAPH_AGENT_LIMIT, count: active.length })}</p>}
        </div>
        {aside}
      </div>
      {active.length === 0 && complete && (
        <StateBlock
          title={t(manages ? "agents.empty.title" : "agents.empty.memberTitle")}
          action={onConnect === undefined
            ? <DocsLink path="/agents">{t("connections.empty.link")}</DocsLink>
            : <button type="button" className="text-link next-link link-button" onClick={onConnect}>{t("connections.empty.link")}<span aria-hidden="true"> →</span></button>}
        >
          {t(manages ? "agents.empty.body" : "agents.memberScope")}
        </StateBlock>
      )}
      {active.length > 0 && !manages && <p className="small muted">{t("agents.memberScope")}</p>}
      {data.mcp.state === "failed" && <ErrorNote error={data.mcp.error}>{t("agents.problem.connections")}</ErrorNote>}
      {data.keys.error !== undefined && <ErrorNote error={data.keys.error}>{t("agents.problem.keys")}</ErrorNote>}
      {keysRead !== undefined && keysRead.spacesSkipped > 0 && <p className="small muted">{t("agentKeys.spacesSkipped", { count: keysRead.spacesSkipped })}</p>}
      {keysRead !== undefined && (keysRead.problems.length > 0 || peopleUnread) && (
        <div className="ak-problems">
          {keysRead.problems.map((problem) => (
            <p className="small muted" key={problem.part}>
              {problem.part === "members"
                ? (problem.spaces.length === 1
                  ? t("agentKeys.problem.membersOne", { names: problem.spaces.join(", ") })
                  : t("agentKeys.problem.members", { count: problem.spaces.length, names: problem.spaces.join(", ") }))
                : t(problem.part === "principals" ? "agentKeys.problem.principals" : "agentKeys.problem.clients")}
            </p>
          ))}
          {peopleUnread && <p className="small muted">{t("agentKeys.problem.people")}</p>}
          <button type="button" className="button button-quiet button-small" onClick={() => { void load() }}>{t("common.retry")}</button>
        </div>
      )}
      {active.length > 0 && (
        <div className="table-wrap table-cards">
          <table className="table table-pick ag-table ag-by-space" aria-label={t("agents.tableLabel")}>
            <thead>
              <tr>
                <th>{t("connections.app")}</th>
                <th>{t("agents.signIn")}</th>
                {showPerson && <th>{t("connections.connectedBy")}</th>}
                <th>{t("connections.access")}</th>
                <th>{t("connections.lastUsed")}</th>
              </tr>
            </thead>
            {groups.map((group) => (
              <tbody key={group.id}>
                <tr className="ag-group">
                  <th scope="rowgroup" colSpan={showPerson ? 5 : 4}>
                    {group.kind === "all" ? t("connections.allSpacesNew") : group.kind === "none" ? t("agentKeys.noSpaces") : group.kind === "unread" ? t("agents.spacesUnread") : spaceName(group.id)}
                    <span className="muted">
                      {" · "}{t("connections.spaceAgents", { count: group.agents.length })}
                      {/* The diagram counts the agents granted all Spaces in every Space: said here, so the two agree. */}
                      {group.kind === "space" && everySpace > 0 && ` · ${t("agents.moreAllSpaces", { count: everySpace })}`}
                    </span>
                  </th>
                </tr>
                {group.agents.map((agent) => row(agent, `${group.id}:${agent.id}`, (
                  <>
                    {showPerson && <td className="small" data-label={t("connections.connectedBy")}>{agent.connected_by === "" ? "–" : person(agent.connected_by) ?? t("common.unknown")}</td>}
                    <td className="small" data-label={t("connections.access")}>
                      {accessLabel(agent)}
                      {agent.reason !== undefined && <div className="muted">{t(REASON[agent.reason])}</div>}
                    </td>
                    <td className="small nowrap" data-label={t("connections.lastUsed")}>
                      {agent.last_used_at === undefined ? t("agentKeys.notUsed") : <Time value={agent.last_used_at} />}
                    </td>
                  </>
                )))}
              </tbody>
            ))}
          </table>
        </div>
      )}
      {active.length > 0 && empty.length > 0 && spacesComplete && (
        <p className="small muted">
          {t(groups.some((group) => group.kind === "all") ? "agents.spacesOnlyAll" : "agents.spacesWithoutAgents", { count: empty.length, names: joinNames(empty.map(spaceName), language) })}
        </p>
      )}
      {/* The card opens under the table, so the row that was clicked does not move away from the pointer. */}
      {chosen !== undefined && chosen.status === "active" && detail(chosen)}
      {revoked.length > 0 && (
        <div className="ag-revoked">
          <button type="button" className="text-link link-button" aria-expanded={showRevoked} onClick={() => { setShowRevoked((now) => !now) }}>
            {showRevoked ? t("agents.hideRevoked") : t("agents.showRevoked", { count: revoked.length })}
          </button>
          {showRevoked && (
            <div className="table-wrap table-cards">
              <table className="table table-pick ag-table" aria-label={t("agents.revokedTable")}>
                <thead>
                  <tr>
                    <th>{t("connections.app")}</th>
                    <th>{t("agents.signIn")}</th>
                    <th>{t("connections.connected")}</th>
                    <th>{t("agents.endedAt")}</th>
                  </tr>
                </thead>
                <tbody>
                  {revoked.map((agent) => row(agent, agent.id, (
                    <>
                      <td className="small nowrap" data-label={t("connections.connected")}><Time value={agent.created_at} /></td>
                      <td className="small nowrap" data-label={t("agents.endedAt")}>{agent.ended_at === undefined ? "–" : <Time value={agent.ended_at} />}</td>
                    </>
                  )))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
      {chosen !== undefined && chosen.status !== "active" && detail(chosen)}
      {view.otherKeys.length > 0 && <OtherKeys keys={view.otherKeys} person={data.people === undefined ? undefined : person} />}
    </section>
  )
}

/**
 * People's working API keys that are not in the agent list, behind one link: whose each is, whether an agent used it as
 * far as the request log tells, and the client of its last request. Keys that could not be checked are said at once.
 */
function OtherKeys({ keys, person }: {
  readonly keys: readonly OtherKey[]
  /** A person's name; undefined where the page has not read who the people are. */
  readonly person: ((principalId: string) => string | undefined) | undefined
}) {
  const { t, language } = useI18n()
  const [shown, setShown] = useState(false)
  const unchecked = keys.filter((key) => key.agentUse === "unchecked").length
  return (
    <div className="ag-revoked ag-other-keys">
      {unchecked > 0 && <p className="small muted">{t("agents.otherKeys.uncheckedNote", { count: unchecked })}</p>}
      <button type="button" className="text-link link-button" aria-expanded={shown} onClick={() => { setShown((now) => !now) }}>
        {shown ? t("agents.otherKeys.hide") : t("agents.otherKeys.show", { count: keys.length })}
      </button>
      {shown && (
        <>
          <p className="small muted">{t("agents.otherKeys.rule")} <NextLink href="/keys">{t("agentKeys.manageInKeys")}</NextLink></p>
          <div className="table-wrap table-cards">
            <table className="table ag-table" aria-label={t("agents.otherKeys.table")}>
              <thead>
                <tr>
                  <th>{t("agents.kind.key")}</th>
                  {person !== undefined && <th>{t("keys.belongsTo")}</th>}
                  <th>{t("agents.otherKeys.agentUse")}</th>
                  <th>{t("agents.otherKeys.lastClient")}</th>
                  <th>{t("connections.lastUsed")}</th>
                </tr>
              </thead>
              <tbody>
                {keys.map((key) => (
                  <tr key={key.id}>
                    <td className="cell-title" data-label={t("agents.kind.key")}><span className="ag-name-cell" title={key.name}>{key.name}</span></td>
                    {person !== undefined && <td className="small" data-label={t("keys.belongsTo")}>{person(key.principal_id) ?? t("common.unknown")}</td>}
                    <td className="small" data-label={t("agents.otherKeys.agentUse")}>{t(key.agentUse === "none" ? "agents.otherKeys.none" : "agents.otherKeys.unchecked")}</td>
                    <td className="small" data-label={t("agents.otherKeys.lastClient")}>{key.client === undefined ? "–" : clientLabel(key.client.label, language)}</td>
                    <td className="small nowrap" data-label={t("connections.lastUsed")}>{key.last_used_at === undefined ? t("agentKeys.notUsed") : <Time value={key.last_used_at} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}

/** Boxes drawn at most; the table lists every agent. */
export const GRAPH_AGENT_LIMIT = 20

const ACCESS_LABEL: Readonly<Record<AgentAccess, MessageKey>> = {
  read_write: "connections.readWrite",
  review: "agentKeys.reviewLong",
  read_only: "connections.readOnlyShort",
  revoked: "connections.revoked",
  expired: "agents.keyExpired",
}

/** The same, short, for the line under an agent's name in the diagram. */
const ACCESS_SHORT: Readonly<Record<AgentAccess, MessageKey>> = { ...ACCESS_LABEL, review: "agentKeys.reviewShort" }

const REASON: Readonly<Record<ReadOnlyReason, MessageKey>> = {
  not_granted: "connections.reason.notGranted",
  self: "connections.reason.self",
  admin: "connections.reason.admin",
  account_off: "connections.reason.accountOff",
}

type KeysRead = {
  /** `undefined` for a team Member, whose page does not ask for keys, and when the read failed or was refused (`error`). */
  readonly read?: AgentsRead
  readonly error?: unknown
}
type SignInRead =
  | { readonly state: "none" }
  | { readonly state: "read"; readonly settings: McpSettings; readonly connections: readonly McpConnection[] }
  | { readonly state: "failed"; readonly error: unknown }
type Loaded = {
  readonly spaces: readonly Space[]
  readonly keys: KeysRead
  readonly mcp: SignInRead
  readonly people?: Awaited<ReturnType<typeof peopleOf>>
}

/** The API key agents, for Owner and Admin. A refusal is an error to them: the agents exist or not, the page cannot tell. */
async function readKeyAgents(access: ReturnType<typeof createAccessApi>, spaces: readonly Space[], manages: boolean): Promise<KeysRead> {
  if (!manages) return {}
  try {
    return { read: await readAgents(access, spaces, { isRefused }) }
  } catch (error) {
    return { error }
  }
}

/** The MCP settings and connections. 404 or 403: this deployment has no MCP sign-in, and nothing is said. */
async function readSignIn(api: Api): Promise<SignInRead> {
  try {
    const settings = await api.mcpSettings()
    const connections = (await api.mcpConnections()).data
    return { state: "read", settings, connections }
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 403)) return { state: "none" }
    return { state: "failed", error }
  }
}

type View = {
  readonly agents: readonly ConnectedAgent[]
  readonly active: readonly ConnectedAgent[]
  readonly revoked: readonly ConnectedAgent[]
  /** The MCP connection behind each agent id. */
  readonly connections: ReadonlyMap<string, McpConnection>
  /** The API key agent behind each agent id. */
  readonly keyAgents: ReadonlyMap<string, Agent>
  /** People's working keys that are not among the agents. */
  readonly otherKeys: readonly OtherKey[]
  /** For each older connection, the newer one of the same agent and person. */
  readonly newer: ReadonlyMap<string, McpConnection>
  readonly accessOf: (connection: McpConnection) => ConnectionAccess
}

/** Joins what was read into the page's agents. */
function buildView(data: Loaded, session: Pick<Session, "principal_id" | "role">, language: Language): View {
  const read = data.keys.read
  const people = data.people
  const input = read === undefined ? undefined
    : { ...read, self: session.principal_id, ...(people?.complete === true ? { people: new Set(people.names.keys()) } : {}) }
  const keyAgents = input === undefined ? [] : buildAgents(input)
  const connections = data.mcp.state === "read" ? data.mcp.connections : []
  const writesEnabled = data.mcp.state === "read" ? data.mcp.settings.mcp_writes_enabled : true
  const newer = olderConnections(connections)
  // What another person's "all" grant reaches: the Spaces that person is a member of, where every Space's members were
  // read. Otherwise unknown, and the grant is drawn to "All Spaces".
  const complete = read !== undefined && read.spacesSkipped === 0 && !read.problems.some((problem) => problem.part === "members")
  const memberSpaces = new Map<string, string[]>()
  if (complete) {
    for (const [space, members] of read.members) for (const member of members) memberSpaces.set(member.principal_id, [...(memberSpaces.get(member.principal_id) ?? []), space])
  }
  const spaceIds = new Set(data.spaces.map((space) => space.id))
  const context = {
    writesEnabled, session, spaceIds, older: new Set(newer.keys()),
    ...(complete ? { memberSpaces } : {}),
  }
  const agents = finishAgents([
    ...connections.map((connection) => agentOfConnection(connection, context)),
    ...keyAgents.map((agent) => ({ ...agentOfKeyAgent(agent, read?.principals === undefined || agent.personal === true ? read?.members : undefined, session.principal_id), name: keyAgentName(agent.name, language) })),
  ])
  return {
    agents,
    active: agents.filter((agent) => agent.status === "active"),
    revoked: agents.filter((agent) => agent.status !== "active"),
    connections: new Map(connections.map((connection) => [connectionAgentId(connection), connection])),
    keyAgents: new Map(keyAgents.map((agent) => [keyAgentId(agent), agent])),
    otherKeys: input === undefined ? [] : otherKeys(input),
    newer,
    accessOf: (connection) => accessOf(connection, writesEnabled, session),
  }
}

/** A table row that opens the agent's details: by click, Enter or Space. The row carries no buttons. */
function SelectableRow({ selected, onSelect, children }: { readonly selected: boolean; readonly onSelect: () => void; readonly children: ReactNode }) {
  return (
    <tr
      className={selected ? "is-selected" : undefined} tabIndex={0} aria-selected={selected} onClick={onSelect}
      onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onSelect() } }}
    >
      {children}
    </tr>
  )
}

/**
 * The account switch: whether any MCP connection of the account may write. Both directions ask for confirmation, since
 * each changes every connection. One line says how many connections can write and why the others cannot.
 */
function WritesSwitch({ settings, busy, summary, onChange, children }: {
  readonly settings: McpSettings
  readonly busy: boolean
  readonly summary: ReturnType<typeof writeSummary>
  readonly onChange: (on: boolean) => Promise<void>
  readonly children?: ReactNode
}) {
  const { t, language } = useI18n()
  const on = settings.mcp_writes_enabled
  return (
    <div className="ag-writes">
      <div className="ag-writes-state">
        <span>{t("connections.writes.label")}</span>
        <strong className="ag-state">{t(on ? "connections.writes.on" : "connections.writes.off")}</strong>
        <Disclosure help label={t("connections.writes.helpLabel")} className="help-pop help-pop-end">
          <p>{t("connections.writes.help.what")}</p>
          <p>{t("connections.writes.help.grant")}</p>
          <p>{t("connections.writes.help.off")} <DocsLink path="/agents">{t("common.readDocs")}</DocsLink></p>
        </Disclosure>
      </div>
      <div className="actions-row">
        {on
          ? <ConfirmButton
              label={t("connections.writes.turnOff")} confirmLabel={t("connections.writes.turnOffConfirm")}
              consequence={t("connections.writes.turnOffConsequence")} disabled={busy} onConfirm={() => onChange(false)}
            />
          : <ConfirmButton
              label={t("connections.writes.turnOn")} confirmLabel={t("connections.writes.turnOnConfirm")}
              consequence={t("connections.writes.turnOnConsequence")} disabled={busy} onConfirm={() => onChange(true)}
            />}
      </div>
      <p className="small muted ag-writes-hint">
        {t("connections.writes.hint")}
        {summary.total > 0 && <>{sentenceGap(language)}{t("agents.writesSummary", { writable: summary.writable, total: summary.total })}</>}
        {summary.notGranted > 0 && <>{sentenceGap(language)}{t("agents.writesNotGranted", { count: summary.notGranted })}</>}
      </p>
      {children}
    </div>
  )
}

/** The details of one MCP connection, with the actions the viewer may take on it. */
function ConnectionDetail({ connection, agent, access, person, newer, spaceName, busy, error, onConnect, onClose, onToggle, onRevoke }: {
  readonly connection: McpConnection
  readonly agent: ConnectedAgent
  readonly access: ConnectionAccess
  /** The person who connected it; undefined when the team list could not be read. */
  readonly person: string | undefined
  /** The newest connection of the same agent and person, when this one is older. */
  readonly newer: McpConnection | undefined
  readonly spaceName: (id: string) => string
  readonly busy: boolean
  readonly error: unknown
  readonly onConnect: (() => void) | undefined
  readonly onClose: () => void
  readonly onToggle: (readOnly: boolean) => Promise<void>
  readonly onRevoke: () => Promise<void>
}) {
  const { t, language } = useI18n()
  const card = useRef<HTMLDivElement>(null)
  // Opened from a row far down the table (or on a phone), the card would sit out of view: bring it in.
  useLayoutEffect(() => { card.current?.scrollIntoView?.({ block: "nearest" }) }, [connection.id])
  const isActive = connection.status === "active"
  const resembles = connection.client.resembles
  const toggle = toggleOf(access, person, t)
  const own = !access.others
  return (
    <div className="ag-detail" aria-live="polite" ref={card}>
      <header>
        <h3>
          {connection.client.name}
          {isActive && newer !== undefined && <span className="badge">{t("connections.older")}</span>}
          {!isActive && <span className="badge badge-revoked">{t("connections.revoked")}</span>}
        </h3>
        <button type="button" className="button button-quiet button-small" onClick={onClose}>{t("common.close")}</button>
      </header>
      {resembles !== undefined && (
        <p className="note note-warning">{resembles === "Mirabase" ? t("connections.notMirabase") : t("connections.resembles", { name: resembles })}</p>
      )}
      {isActive && newer !== undefined && <p className="small">{t("connections.olderNote", { date: formatDate(newer.created_at, language) })}</p>}
      <dl>
        <dt>{t("agents.signIn")}</dt>
        <dd>{t("agents.kind.oauth")}</dd>
        <dt>{t("agents.publisher")}</dt>
        <dd className={connection.client.verified ? undefined : "muted"}>{t(connection.client.verified ? "agents.publisher.confirmed" : "agents.publisher.unconfirmed")}</dd>
        <dt>{t("connections.access")}</dt>
        <dd>
          {t(ACCESS_LABEL[agent.access])}
          {agent.reason !== undefined && <div className="small muted">{t(REASON[agent.reason])}</div>}
        </dd>
        <dt>{t("connections.granted")}</dt>
        {/* One permission per line: a name may contain its own punctuation, so a joined line misreads (scope-join). */}
        <dd>
          <ul className="plain-list">
            {connection.scopes.map((scope) => <li key={scope} title={scope}>{lookup(language, `scope.${scope}`, t("common.unknown"))}</li>)}
          </ul>
        </dd>
        <dt>{t("connections.connectedBy")}</dt>
        <dd>{person ?? t("common.unknown")}</dd>
        <dt>{t("connections.spaces")}</dt>
        <dd>
          {agent.spaces === "all"
            ? t(own ? "connections.allSpacesNew" : "agents.allSpacesOfPerson")
            : agent.spaces.length === 0 ? t(agent.unread === true ? "agents.spacesUnread" : "agentKeys.noSpaces") : (
              <ul className="plain-list">{agent.spaces.map((id) => <li key={id}>{spaceName(id)}</li>)}</ul>
            )}
          {isActive && <div className="small muted">{t("agents.changeSpaces")}</div>}
        </dd>
        <dt>{t("connections.toolset")}</dt>
        <dd>
          {/* The same words as the consent page that granted it (agents-20). */}
          {t(connection.toolset === "full" ? "onboard.tools.full" : "onboard.tools.minimal")}
          <div className="small muted">{t(connection.toolset === "full" ? "onboard.tools.full.detail" : "onboard.tools.minimal.detail")}</div>
        </dd>
        <dt>{t("connections.connected")}</dt>
        <dd><Time value={connection.created_at} /></dd>
        {isActive
          ? (<><dt>{t("connections.lastUsed")}</dt><dd>{connection.last_used_at === undefined ? t("agentKeys.notUsed") : <Time value={connection.last_used_at} />}</dd></>)
          : connection.revoked_at !== undefined && (<><dt>{t("connections.revokedAt")}</dt><dd><Time value={connection.revoked_at} /></dd></>)}
      </dl>
      <Disclosure label={t("common.technical")} className="ag-tech">
        <dl>
          <dt>{t("connections.clientId")}</dt>
          <dd><code>{connection.client.client_id}</code> <CopyButton value={connection.client.client_id} label={t("connections.copyClientId")} /></dd>
        </dl>
      </Disclosure>
      <p className="small"><NextLink href={`/logs?key=${encodeURIComponent(connection.key_id)}&range=7d`}>{t("connections.viewRequests")}</NextLink></p>
      {isActive && agent.reason === "not_granted" && (
        <p className="small">
          {t("agents.reconnectHint")}
          {onConnect !== undefined && (
            <>{sentenceGap(language)}<button type="button" className="text-link next-link link-button" onClick={onConnect}>{t("agents.reconnect")}<span aria-hidden="true"> →</span></button></>
          )}
        </p>
      )}
      {isActive && (
        <div className="actions-row">
          {toggle !== undefined && (
            <ConfirmButton
              label={toggle.label} confirmLabel={toggle.confirm} disabled={busy}
              consequence={access.others ? t("connections.personConsequence") : undefined}
              onConfirm={() => onToggle(toggle.readOnly)}
            />
          )}
          <ConfirmButton
            label={t("connections.revoke")} confirmLabel={t("connections.revokeConfirm")} danger disabled={busy}
            consequence={t("connections.revokeConsequence")} onConfirm={onRevoke}
          />
        </div>
      )}
      {error !== undefined && <ErrorNote error={error} />}
    </div>
  )
}

/** The switch the viewer may use on a connection, in words: make it read-only, or allow writes again. */
function toggleOf(access: ConnectionAccess, person: string | undefined, t: Translate) {
  if (access.toggle === undefined) return undefined
  if (access.toggle === "read_only") {
    return {
      label: !access.others ? t("connections.makeReadOnly") : person === undefined ? t("connections.makeReadOnlyOther") : t("connections.makeReadOnlyPerson", { person }),
      confirm: t("connections.makeReadOnlyConfirm"), readOnly: true,
    }
  }
  return {
    label: !access.others ? t("connections.allowWritesOne") : person === undefined ? t("connections.allowWritesOther") : t("connections.allowWritesPerson", { person }),
    confirm: t("connections.allowWritesConfirm"), readOnly: false,
  }
}
