/**
 * Connected agents: MCP sign-in connections and agents that use API keys, joined into one list (`ConnectedAgent`, at
 * the end of this file) for the Connected agents page (`pages/ConnectedAgents.tsx`). First, the agents that use API
 * keys: who they are, which Spaces they reach, and what they may do there. Pure joins and plans; the requests are in
 * `access-api.ts` and an agent's details in `pages/AgentKeys.tsx`.
 *
 * An agent is an Agent principal (`kind: "agent"`). It has no name of its own, so it carries the name of its newest
 * key that still works. What it reaches is decided in three places, and the page shows all three as one answer:
 *
 * - the principal's capabilities: the ceiling of every key it has;
 * - its Space memberships: role (`viewer`, `editor`) and write mode (`direct`, or `proposal` when writes wait for review);
 * - each key's `allowed_space_ids`: a narrowing of the Spaces, never a widening.
 *
 * An agent's Spaces are therefore its memberships, cut down to what its keys allow. Where the two disagree (a key
 * allows a Space the agent is not a member of, or the agent is a member of a Space none of its keys allows) the Space
 * is listed with the reason, because the agent reaches neither.
 *
 * Where principals cannot be read (a Mirabase Cloud console session), every key stands for one agent: its Spaces are
 * the key's own list, and the only action is to revoke it.
 *
 * A key of a person (made on the API keys page, say) stands for an agent only once an agent has used it: the request
 * log holds a request through MCP (`AGENT_CLIENT` in `access-api.ts`) made with it. No other client kind counts, since
 * an SDK or the CLI may be an agent or the person's own program. The person's other keys are `otherKeys`.
 */
import type { ApiKey, Capability, McpConnection, Session, Space } from "./api.ts"
import { connectClient, localText, parseConnectClient } from "./connect-clients.ts"
import type { Language } from "./i18n.ts"
import type { MetadataScope } from "./metadata-scope.ts"
import { AGENT_CLIENT, type AccessApi, type AccessKey, type LastRequest, type MemberRole, type Principal, type SpaceMember, type WriteMode } from "./access-api.ts"
import { isLive } from "./key-owners.ts"

/**
 * The prefix of a static API key's token. Keys of MCP sign-in connections carry the prefix `mcp_oauth` instead; the
 * page lists them as MCP connections (`agentOfConnection`), so they are left out here and never counted twice.
 */
const STATIC_KEY_PREFIX = "mb_live_"
/**
 * The start of the name of a key issued for an agent ("Connect an agent", `modules/connect/ConnectAgent.tsx`, and
 * "Copy prompt with key"). Where the engine cannot make an Agent principal for the key, Mirabase Cloud issues it for the
 * signed-in person's own principal, so the name is what marks it as an agent's key. It is the same in every language
 * ("Agent" is not translated), so the mark does not depend on the language the key was issued in. A server-side Agent
 * principal for these keys replaces it.
 */
export const AGENT_KEY_NAME_PREFIX = "Agent · "

/**
 * The name of a key issued for an agent on `day` (`YYYY-MM-DD`), with the client it runs in when that is known
 * (`Agent · cursor · 2026-12-18`).
 */
export function agentKeyName(day: string, client?: string): string {
  return `${AGENT_KEY_NAME_PREFIX}${client === undefined ? "" : `${client} · `}${day}`
}

/** A name for a key issued for an agent: the name as given when it already carries the mark, else with it in front. */
export function markedAgentKeyName(name: string): string {
  return isAgentKeyName(name) ? name : `${AGENT_KEY_NAME_PREFIX}${name}`
}

/**
 * The parts of a key name `agentKeyName` made ("Agent · cursor · 2026-12-18", or "… (2)" when the name was taken):
 * the client's id, the day and the number. `undefined` for any other name, which is shown as it was given.
 */
export function agentKeyParts(name: string): { readonly client: string; readonly day: string; readonly number?: number } | undefined {
  const found = /^Agent · ([a-z][a-z0-9-]*) · (\d{4}-\d{2}-\d{2})(?: \((\d+)\))?$/u.exec(name)
  if (found === null) return undefined
  return { client: found[1] ?? "", day: found[2] ?? "", ...(found[3] === undefined ? {} : { number: Number(found[3]) }) }
}

/**
 * The name an API key agent is shown under. A key "Connect an agent" issued ("Agent · cursor · 2026-12-18") is shown by
 * its client's name ("Cursor"), as an MCP connection is; the day it was issued is its connected date, which tells two
 * agents of one client apart. Any other key keeps the name it was given.
 */
export function keyAgentName(name: string, language: Language): string {
  const parts = agentKeyParts(name)
  const client = parseConnectClient(parts?.client)
  if (parts === undefined || client === undefined) return name
  const label = localText(connectClient(client).name, language)
  return parts.number === undefined ? label : `${label} (${String(parts.number)})`
}

/** Whether a key was issued for an agent by "Copy prompt with key". */
export function isAgentKeyName(name: string): boolean {
  return name.startsWith(AGENT_KEY_NAME_PREFIX)
}
/** The role tag of a principal that reaches every Space of the account without a membership. */
const TENANT_ADMIN_ROLE = "tenant_admin"
/**
 * Capabilities that change anything: writing files, managing Spaces and memberships, proposing or confirming memories.
 * An agent is made read-only by losing all of them.
 */
export const WRITE_CAPABILITIES: readonly Capability[] = ["knowledge:write", "knowledge:manage", "memory:candidate", "memory:confirm"]
/**
 * What "allow writes" gives back: file writes only, as the `editor` role of the connect form grants. Managing Spaces and
 * confirming memories are not given back by this action: they are granted on purpose, on a new key.
 */
export const ALLOW_WRITE_CAPABILITIES: readonly Capability[] = ["knowledge:write"]
/** Memberships are read for at most this many Spaces; beyond it the page says the list is incomplete. */
export const SPACE_SCAN_LIMIT = 50
/** The last client is looked up for at most this many keys per load: each lookup is one log read, or two (`readAgents`). */
export const CLIENT_LOOKUP_LIMIT = 40

export type SpaceIssue =
  /** A key allows the Space and the agent is not a member: the key cannot reach it. */
  | "not_member"
  /** The agent is a member and none of its keys allows the Space: no key reaches it. */
  | "no_key"

export type AgentSpace = {
  readonly id: string
  /** The Space's name; absent when the Space was not among those read (deleted, or beyond the scan limit). */
  readonly name?: string
  readonly role?: MemberRole
  /**
   * How its writes to other members' files take effect. The write mode of a membership binds agents only, so a person's
   * key is `direct` whatever the row says; absent where it is not known whether the key is an agent's or a person's.
   */
  readonly write_mode?: WriteMode
  readonly issue?: SpaceIssue
}

export type AgentKey = {
  readonly id: string
  readonly name: string
  readonly prefix: string
  /** The key's capabilities cut down to its principal's: what the key can do now. */
  readonly capabilities: readonly Capability[]
  readonly allowed_space_ids?: readonly string[]
  readonly scoped: boolean
  /** The key's metadata scope, kept so that a new key for the same agent keeps it. */
  readonly metadata_scope?: MetadataScope
  readonly expires_at?: string
  readonly created_by: string
  readonly created_at: string
  readonly last_used_at?: string
  readonly revoked_at?: string
  /** The deployment keeps a copy of the key's token: it can be shown again to connect the agent elsewhere. */
  readonly revealable?: true
}

export type Agent = {
  /** The principal id, or `key:<key id>` where principals cannot be read. */
  readonly id: string
  readonly principal_id: string
  /** `false` where principals cannot be read: the agent can be disconnected, nothing else. */
  readonly manageable: boolean
  /**
   * The agent uses a person's own key. Programs that are not agents may use it too, so the page does not revoke it as
   * the agent's: the key is managed on the API keys page.
   */
  readonly personal?: true
  readonly name: string
  /** The principal's capability ceiling; empty where principals cannot be read. */
  readonly capabilities: readonly Capability[]
  readonly keys: readonly AgentKey[]
  readonly spaces: "all" | readonly AgentSpace[]
  /** Set when a Space it may reach was not read: what it can do there is not known, and `spaces` may lack it. */
  readonly unread?: true
  /** Can it write anywhere right now? True as well when it may write in a Space that was not read. */
  readonly writes: boolean
  /** Do all its writes wait for review? Only for an agent, with every Space it can write to read and in write mode `proposal`. */
  readonly review: boolean
  /** `expired`: no key works any more, and at least one ran out rather than being revoked. */
  readonly status: "active" | "revoked" | "expired"
  /** The client named by the newest request of any of its keys; absent until a key is used. */
  readonly client?: { readonly label: string; readonly version?: string }
  readonly last_used_at?: string
  readonly created_at: string
}

export type AgentsInput = {
  /** `undefined` where the caller may not read principals. */
  readonly principals: readonly Principal[] | undefined
  readonly keys: readonly AccessKey[]
  readonly spaces: readonly Space[]
  /** Members of each Space that was read, by Space id. A Space that is not a key here was not read. */
  readonly members: ReadonlyMap<string, readonly SpaceMember[]>
  /** The newest request of each key that was looked up, by key id. */
  readonly lastRequests: ReadonlyMap<string, LastRequest>
  /** The newest request an agent made with a key, by key id: read for the keys that may be a person's (`readAgents`). */
  readonly agentRequests?: ReadonlyMap<string, LastRequest>
  /** Used keys for which it is not known whether an agent used them: the log was not readable, or beyond the limit. */
  readonly unchecked?: ReadonlySet<string>
  /** Only agents with a key issued by this principal. */
  readonly issuedBy?: string
  /**
   * Principals that are people, not agents: their keys are left out where principals cannot be read (the Owner's own
   * keys from the Keys page, a team member's personal keys), except keys issued for an agent (`isAgentKeyName`) and
   * keys an agent has used (`agentRequests`).
   * Read from `GET /v2/team/members`. Absent unless the whole list was read: a principal missing from it is then taken
   * for an agent, so an incomplete list must not be given.
   */
  readonly people?: ReadonlySet<string>
  /** The signed-in person's principal: a person, whether or not the list of people was read. */
  readonly self?: string
}

const newestFirst = (a: { readonly created_at: string; readonly id: string }, b: { readonly created_at: string; readonly id: string }) =>
  b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id)

function keyOf(key: AccessKey, ceiling: readonly Capability[] | undefined): AgentKey {
  return {
    id: key.id, name: key.name, prefix: key.prefix,
    capabilities: ceiling === undefined ? key.capabilities : key.capabilities.filter((capability) => ceiling.includes(capability)),
    ...(key.allowed_space_ids === undefined ? {} : { allowed_space_ids: key.allowed_space_ids }),
    scoped: key.metadata_scope !== undefined,
    ...(key.metadata_scope === undefined ? {} : { metadata_scope: key.metadata_scope }),
    ...(key.expires_at === undefined ? {} : { expires_at: key.expires_at }),
    created_by: key.created_by, created_at: key.created_at,
    ...(key.last_used_at === undefined ? {} : { last_used_at: key.last_used_at }),
    ...(key.revoked_at === undefined ? {} : { revoked_at: key.revoked_at }),
    ...(key.revealable === true && key.revoked_at === undefined ? { revealable: true as const } : {}),
  }
}

function clientOf(keys: readonly AgentKey[], lastRequests: ReadonlyMap<string, LastRequest>): Agent["client"] {
  const requests = keys.flatMap((key) => lastRequests.get(key.id) ?? []).toSorted((a, b) => b.created_at.localeCompare(a.created_at))
  const newest = requests[0]
  if (newest === undefined) return undefined
  return { label: newest.client_name ?? newest.client, ...(newest.client_version === undefined ? {} : { version: newest.client_version }) }
}

function lastUsedOf(keys: readonly AgentKey[]): string | undefined {
  return keys.flatMap((key) => key.last_used_at ?? []).toSorted().at(-1)
}

/** Active while one of the keys works; with none, expired when one ran out without being revoked. */
function statusOf(keys: readonly Pick<AgentKey, "revoked_at" | "expires_at">[]): Agent["status"] {
  if (keys.some((key) => isLive(key))) return "active"
  return keys.some((key) => key.revoked_at === undefined) ? "expired" : "revoked"
}

const canWrite = (capabilities: readonly Capability[]) => capabilities.includes("knowledge:write")
/** Capabilities that change something without a Space membership in write mode: Spaces, memberships, memories. */
const changesOtherwise = (capabilities: readonly Capability[]) =>
  WRITE_CAPABILITIES.some((capability) => capability !== "knowledge:write" && capabilities.includes(capability))
/**
 * Capabilities whose changes nobody reviews. `memory:candidate` is not one: a proposed memory waits until someone
 * confirms it, and "Writes need review" of the connect form grants it.
 */
const changesUnreviewed = (capabilities: readonly Capability[]) =>
  capabilities.includes("knowledge:manage") || capabilities.includes("memory:confirm")

/** The Spaces of one agent: memberships cut down to what its live keys allow, with the disagreements marked. */
function spacesOf(
  principal: Principal, live: readonly AgentKey[], input: Pick<AgentsInput, "spaces" | "members">,
): "all" | readonly AgentSpace[] {
  const unrestricted = live.some((key) => key.allowed_space_ids === undefined)
  const tenantAdmin = principal.roles.includes(TENANT_ADMIN_ROLE)
  if (unrestricted && tenantAdmin) return "all"
  const allowed = unrestricted || live.length === 0 ? undefined : new Set(live.flatMap((key) => key.allowed_space_ids ?? []))
  const names = new Map(input.spaces.map((space) => [space.id, space.name]))
  const out: AgentSpace[] = []
  const member = new Set<string>()
  for (const space of input.spaces) {
    const membership = input.members.get(space.id)?.find((item) => item.principal_id === principal.id)
    if (membership === undefined) continue
    member.add(space.id)
    out.push({
      id: space.id, name: space.name, role: membership.role, write_mode: membership.write_mode,
      ...(allowed !== undefined && !allowed.has(space.id) ? { issue: "no_key" as const } : {}),
    })
  }
  for (const id of allowed ?? []) {
    if (member.has(id)) continue
    const name = names.get(id)
    // A Space whose members were not read (beyond the scan limit, or deleted) is listed without a verdict.
    // A tenant admin reaches every Space without a membership, so a key that allows one is not a mismatch.
    out.push({ id, ...(name === undefined ? {} : { name }), ...(input.members.has(id) && !tenantAdmin ? { issue: "not_member" as const } : {}) })
  }
  return out
}

/** Whether a principal other than the console's own may make Spaces: the console lists only those it is a member of. */
const othersMakeSpaces = (input: Pick<AgentsInput, "principals" | "self">) =>
  input.principals?.some((item) => item.id !== input.self && item.capabilities.includes("knowledge:manage")) === true

function agentOfPrincipal(principal: Principal, input: AgentsInput): Agent | undefined {
  const all = input.keys.filter((key) => key.principal_id === principal.id && key.prefix.startsWith(STATIC_KEY_PREFIX))
    .toSorted(newestFirst).map((key) => keyOf(key, principal.capabilities))
  if (input.issuedBy !== undefined && !all.some((key) => key.created_by === input.issuedBy)) return undefined
  const live = all.filter((key) => isLive(key))
  const spaces = spacesOf(principal, live, input)
  // A principal with no key and no membership is what a failed "connect" leaves behind: nothing can act as it.
  if (all.length === 0 && (spaces === "all" || spaces.length === 0)) return undefined
  const reached = spaces === "all" ? [] : spaces.filter((space) => space.issue === undefined && space.role !== undefined)
  const writable = reached.filter((space) => space.role !== "viewer")
  // A Space whose members were not read may be one it writes to directly: never called read-only or reviewed on a guess.
  // A key without a Space limit also reaches Spaces the console is not shown, those another principal made and shared.
  const unread = spaces !== "all" && (spaces.some((space) => space.issue === undefined && space.role === undefined)
    || (live.some((key) => key.allowed_space_ids === undefined) && (input.spaces.some((space) => !input.members.has(space.id)) || othersMakeSpaces(input))))
  const writesFiles = live.some((key) => canWrite(key.capabilities)) && (spaces === "all" || writable.length > 0 || unread)
  const writes = writesFiles || live.some((key) => changesOtherwise(key.capabilities))
  const client = clientOf(all, input.lastRequests)
  const lastUsed = lastUsedOf(all)
  return {
    id: principal.id, principal_id: principal.id, manageable: true,
    name: live[0]?.name ?? all[0]?.name ?? principal.id,
    capabilities: principal.capabilities, keys: all, spaces, ...(unread ? { unread: true as const } : {}), writes,
    // An agent that can also manage Spaces or confirm memories is not "under review": nobody reviews those changes.
    review: writesFiles && !unread && !live.some((key) => changesUnreviewed(key.capabilities)) && spaces !== "all" && writable.every((space) => space.role === "owner" ? false : space.write_mode === "proposal"),
    status: statusOf(all),
    ...(client === undefined ? {} : { client }),
    ...(lastUsed === undefined ? {} : { last_used_at: lastUsed }),
    created_at: principal.created_at,
  }
}

/**
 * Whether a key acts as an agent; `undefined` when that is not known. It decides whether the write mode of its
 * memberships means anything: the engine holds back an agent's writes only, and gives a person's membership the write
 * mode `proposal` too, as the column's default, without applying it.
 *
 * Where principals cannot be read, a principal that is not one of the `people` is an agent only when no key of it, the
 * revoked ones included, was issued with an API key (`issued_by_key_id`). The console issues such keys for agents alone,
 * but an API key may also add a person who is not on the team list, and nothing the console can read tells the two apart.
 */
function actsAsAgent(key: AccessKey, input: Pick<AgentsInput, "principals" | "keys" | "people" | "self">): boolean | undefined {
  if (input.principals !== undefined) {
    const principal = input.principals.find((item) => item.id === key.principal_id)
    return principal === undefined ? undefined : principal.kind === "agent"
  }
  if (key.principal_id === input.self) return false
  if (input.people === undefined) return undefined
  if (input.people.has(key.principal_id)) return false
  return input.keys.some((item) => item.principal_id === key.principal_id && item.issued_by_key_id !== undefined) ? undefined : true
}

/**
 * One key as an agent. `personal`: a person's key and the newest request an agent made with it, which then gives the
 * client and the last use (the key's own last use may be a program's).
 */
function agentOfKey(key: AccessKey, input: AgentsInput, personal?: LastRequest): Agent {
  const view = keyOf(key, input.principals?.find((principal) => principal.id === key.principal_id)?.capabilities)
  const names = new Map(input.spaces.map((space) => [space.id, space.name]))
  const agent = actsAsAgent(key, input)
  const modeOf = (membership: SpaceMember) => (agent === undefined ? {} : { write_mode: agent ? membership.write_mode : "direct" as const })
  const spaces: "all" | readonly AgentSpace[] = key.allowed_space_ids === undefined ? "all" : key.allowed_space_ids.map((id) => {
    const membership = input.members.get(id)?.find((item) => item.principal_id === key.principal_id)
    const name = names.get(id)
    return {
      id, ...(name === undefined ? {} : { name }),
      ...(membership === undefined ? {} : { role: membership.role, ...modeOf(membership) }),
    }
  })
  const client = clientOf([view], personal === undefined ? input.lastRequests : new Map([[key.id, personal]]))
  const lastUsed = personal === undefined ? key.last_used_at : personal.created_at
  const writable = spaces === "all" ? [] : spaces.filter((space) => space.role !== "viewer")
  const unread = spaces !== "all" && spaces.some((space) => !input.members.has(space.id))
  const live = isLive(key)
  const writesFiles = live && canWrite(view.capabilities) && (spaces === "all" || writable.length > 0)
  return {
    id: `key:${key.id}`, principal_id: key.principal_id, manageable: false,
    ...(personal === undefined ? {} : { personal: true as const }),
    name: key.name, capabilities: [], keys: [view], spaces, ...(unread ? { unread: true as const } : {}),
    writes: writesFiles || (live && changesOtherwise(view.capabilities)),
    // Only an agent's, and only where every Space it can write to is known to take proposals: a person's key writes
    // directly, and an unread membership is not called reviewed.
    review: agent === true && writesFiles && !changesUnreviewed(view.capabilities) && spaces !== "all"
      && writable.every((space) => space.role === "editor" && space.write_mode === "proposal"),
    status: statusOf([key]),
    ...(client === undefined ? {} : { client }),
    ...(lastUsed === undefined ? {} : { last_used_at: lastUsed }),
    created_at: key.created_at,
  }
}

/** The static keys the caller asked for: all, or those one principal issued. */
function staticKeys(input: AgentsInput): readonly AccessKey[] {
  return input.keys.filter((key) => key.prefix.startsWith(STATIC_KEY_PREFIX) && (input.issuedBy === undefined || key.created_by === input.issuedBy))
}

/**
 * Whether a key is a person's own, so that only its requests can show an agent behind it. Where principals were read,
 * every key that is not an agent's; elsewhere a key of one of the `people` that was not issued for an agent.
 */
function isPersonal(key: AccessKey, input: Pick<AgentsInput, "principals" | "people" | "self">): boolean {
  if (input.principals !== undefined) return !input.principals.some((principal) => principal.id === key.principal_id && principal.kind === "agent")
  return (key.principal_id === input.self || input.people?.has(key.principal_id) === true) && !isAgentKeyName(key.name)
}

/**
 * Joins what was read into the agents to draw: active ones first, each group newest first. A person's key is among them
 * only while it works (not revoked, not expired) and once an agent has used it.
 */
export function buildAgents(input: AgentsInput): readonly Agent[] {
  const keys = staticKeys(input)
  const agents = [
    ...(input.principals === undefined
      ? keys.filter((key) => !isPersonal(key, input)).map((key) => agentOfKey(key, input))
      : input.principals.filter((principal) => principal.kind === "agent").flatMap((principal) => agentOfPrincipal(principal, input) ?? [])),
    ...keys.filter((key) => isPersonal(key, input) && isLive(key)).flatMap((key) => {
      const request = input.agentRequests?.get(key.id)
      return request === undefined ? [] : [agentOfKey(key, input, request)]
    }),
  ]
  return agents.toSorted((a, b) => Number(b.status === "active") - Number(a.status === "active") || newestFirst(a, b))
}

/** A person's working key that is not listed as an agent, and what is known about it. */
export type OtherKey = {
  readonly id: string
  readonly name: string
  readonly principal_id: string
  /** `none`: the request log holds no request an agent made with it. `unchecked`: the log could not be asked. */
  readonly agentUse: "none" | "unchecked"
  /** The client of its newest request, where the log still holds one. */
  readonly client?: Agent["client"]
  readonly last_used_at?: string
}

/** The working keys of people that `buildAgents` leaves out, the one used most recently first, never used ones last. */
export function otherKeys(input: AgentsInput): readonly OtherKey[] {
  return staticKeys(input)
    .filter((key) => isPersonal(key, input) && isLive(key) && input.agentRequests?.has(key.id) !== true)
    .toSorted((a, b) => (b.last_used_at ?? "").localeCompare(a.last_used_at ?? "") || newestFirst(a, b))
    .map((key) => {
      const client = clientOf([keyOf(key, undefined)], input.lastRequests)
      return {
        id: key.id, name: key.name, principal_id: key.principal_id, agentUse: input.unchecked?.has(key.id) === true ? "unchecked" : "none",
        ...(client === undefined ? {} : { client }),
        ...(key.last_used_at === undefined ? {} : { last_used_at: key.last_used_at }),
      }
    })
}

// ---- Reading ----

/**
 * A part that could not be read. Only what the page can say in its own words is kept: for memberships, the names of
 * the Spaces whose members could not be read. The error itself goes to the browser console.
 */
export type AgentsProblem =
  | { readonly part: "principals" | "clients" }
  | { readonly part: "members"; readonly spaces: readonly string[] }

export type AgentsRead = AgentsInput & {
  /** Spaces beyond the scan limit whose members were not read. */
  readonly spacesSkipped: number
  /** Keys or principals were not read to the end: an agent may be missing. */
  readonly truncated?: true
  /** Parts that could not be read, so the page can say what is missing. */
  readonly problems: readonly AgentsProblem[]
}

export type AgentsSource = Pick<AccessApi, "principals" | "keys" | "members" | "lastRequest" | "lastAgentRequest">

/**
 * Reads everything the join needs. Keys are required (without them there is nothing to list, and the error is the
 * caller's to show). Principals, memberships and the last clients are each optional: a part that cannot be read is
 * left out and named in `problems`.
 *
 * For a working key that may be a person's, the newest request an agent made with it is read too, unless its newest
 * request is already an agent's: the person may have used the same key with curl since. The team's people are not known
 * here, so where principals cannot be read that is every key not issued for an agent.
 */
export async function readAgents(
  source: AgentsSource, spaces: readonly Space[],
  options: { readonly issuedBy?: string; readonly people?: ReadonlySet<string>; readonly isRefused: (error: unknown) => boolean },
): Promise<AgentsRead> {
  const problems: AgentsProblem[] = []
  const report = (error: unknown) => { if (typeof console !== "undefined") console.error("[mirabase console] connected agents:", error) }
  const { items: keys, truncated: keysCut } = await source.keys()
  let principals: readonly Principal[] | undefined
  let principalsCut = false
  try {
    const page = await source.principals()
    principals = page.items
    principalsCut = page.truncated
  } catch (error) {
    // A refusal is the expected answer for a console session; anything else is worth saying.
    if (!options.isRefused(error)) {
      report(error)
      problems.push({ part: "principals" })
    }
  }
  const scanned = spaces.slice(0, SPACE_SCAN_LIMIT)
  const members = new Map<string, readonly SpaceMember[]>()
  const failed: string[] = []
  await Promise.all(scanned.map(async (space) => {
    try {
      const page = await source.members(space.id)
      // A list that was cut off does not show who is not a member, so it counts as not read.
      if (page.truncated) throw new Error(`the members of Space ${space.id} were not read to the end`)
      members.set(space.id, page.items)
    } catch (error) {
      report(error)
      failed.push(space.name)
    }
  }))
  if (failed.length > 0) problems.push({ part: "members", spaces: scanned.filter((space) => failed.includes(space.name)).map((space) => space.name) })

  // Keys that still work go first: past the limit it is revoked keys that lose their client.
  const used = keys.filter((key) => key.prefix.startsWith(STATIC_KEY_PREFIX) && key.last_used_at !== undefined)
    .toSorted((a, b) => Number(isLive(b)) - Number(isLive(a)) || (b.last_used_at ?? "").localeCompare(a.last_used_at ?? ""))
  const maybePersonal = (key: AccessKey) => isLive(key) && isPersonal(key, { principals, people: new Set([key.principal_id]) })
  const lastRequests = new Map<string, LastRequest>()
  const agentRequests = new Map<string, LastRequest>()
  const unchecked = new Set(used.slice(CLIENT_LOOKUP_LIMIT).filter(maybePersonal).map((key) => key.id))
  let clientsRefused = false
  await Promise.all(used.slice(0, CLIENT_LOOKUP_LIMIT).map(async (key) => {
    try {
      const request = await source.lastRequest(key.id)
      if (request !== undefined) lastRequests.set(key.id, request)
      if (!maybePersonal(key)) return
      const agentRequest = request === undefined || request.client === AGENT_CLIENT ? request : await source.lastAgentRequest(key.id)
      if (agentRequest !== undefined) agentRequests.set(key.id, agentRequest)
    } catch {
      clientsRefused = true
      if (maybePersonal(key)) unchecked.add(key.id)
    }
  }))
  if (clientsRefused && lastRequests.size === 0 && used.length > 0) problems.push({ part: "clients" })
  return {
    principals, keys, spaces, members, lastRequests, agentRequests, unchecked, problems,
    spacesSkipped: Math.max(0, spaces.length - scanned.length),
    ...(keysCut || principalsCut ? { truncated: true as const } : {}),
    ...(options.issuedBy === undefined ? {} : { issuedBy: options.issuedBy }),
    ...(options.people === undefined ? {} : { people: options.people }),
  }
}

// ---- Actions ----

/** One request of an action, in the order it is sent. */
export type AgentStep =
  | { readonly kind: "capabilities"; readonly principal_id: string; readonly capabilities: readonly Capability[] }
  | { readonly kind: "member"; readonly principal_id: string; readonly space_id: string; readonly role: "editor" | "viewer"; readonly write_mode?: WriteMode }
  | { readonly kind: "remove_member"; readonly principal_id: string; readonly space_id: string }
  | { readonly kind: "revoke_key"; readonly key_id: string }

/** Memberships an action may change: the agent's own rows. An owner's row is not a membership and cannot be set. */
function memberships(agent: Agent): readonly (AgentSpace & { readonly role: "editor" | "viewer" })[] {
  if (agent.spaces === "all") return []
  return agent.spaces.flatMap((space) => (space.role === "editor" || space.role === "viewer" ? [{ ...space, role: space.role }] : []))
}

/**
 * Make read-only: the principal loses every capability that changes something (`WRITE_CAPABILITIES`: file writes,
 * managing Spaces, proposing and confirming memories; its keys narrow with it, at once), and every membership becomes
 * `viewer`. The capability change goes first: it alone already stops every write.
 */
export function readOnlyPlan(agent: Agent): readonly AgentStep[] {
  return [
    { kind: "capabilities", principal_id: agent.principal_id, capabilities: agent.capabilities.filter((capability) => !WRITE_CAPABILITIES.includes(capability)) },
    ...memberships(agent).filter((space) => space.role !== "viewer")
      .map((space) => ({ kind: "member" as const, principal_id: agent.principal_id, space_id: space.id, role: "viewer" as const })),
  ]
}

/**
 * Allow writes: file writes back (`ALLOW_WRITE_CAPABILITIES`), up to what the console's own key can grant
 * (`grantable`, from `GET /v2/whoami`): a capability the console does not hold is not asked for. Memberships become
 * `editor` and keep their write mode, so an agent under review stays under review. Memberships first: until the
 * capability is back the agent cannot write, so no write lands with half the change applied.
 *
 * The engine intersects a key's capabilities with its principal's, so this only widens keys that already hold
 * `knowledge:write`. Keys issued read-only stay read-only: `needsWriteKey` then says a new key is needed.
 */
export function allowWritesPlan(agent: Agent, grantable: readonly Capability[]): readonly AgentStep[] {
  const added = ALLOW_WRITE_CAPABILITIES.filter((capability) => grantable.includes(capability) && !agent.capabilities.includes(capability))
  return [
    ...memberships(agent).filter((space) => space.role === "viewer")
      .map((space) => ({ kind: "member" as const, principal_id: agent.principal_id, space_id: space.id, role: "editor" as const })),
    { kind: "capabilities", principal_id: agent.principal_id, capabilities: [...agent.capabilities, ...added] },
  ]
}

/**
 * Whether the agent may write files (its ceiling allows it, and it is an editor somewhere) but no live key of it holds
 * `knowledge:write`: only a new key makes writes take effect.
 */
export function needsWriteKey(agent: Agent): boolean {
  if (!agent.manageable || agent.status !== "active" || !canWrite(agent.capabilities)) return false
  if (memberships(agent).every((space) => space.role !== "editor")) return false
  return agent.keys.filter((key) => isLive(key)).every((key) => !canWrite(key.capabilities))
}

/** Whether `allowWritesPlan` would change anything: a viewer membership to raise, or file writes to grant. */
export function canAllowWrites(agent: Agent, grantable: readonly Capability[]): boolean {
  const ceiling = canWrite(agent.capabilities) || grantable.includes("knowledge:write")
  return ceiling && (!canWrite(agent.capabilities) || memberships(agent).some((space) => space.role === "viewer"))
}

/** Require review, or stop requiring it: every membership's write mode, with its role unchanged. */
export function reviewPlan(agent: Agent, review: boolean): readonly AgentStep[] {
  const mode: WriteMode = review ? "proposal" : "direct"
  return memberships(agent).filter((space) => space.write_mode !== mode)
    .map((space) => ({ kind: "member" as const, principal_id: agent.principal_id, space_id: space.id, role: space.role, write_mode: mode }))
}

/** The membership a newly added Space gets: the agent's present role and write mode, so one agent has one answer. */
export function addSpaceStep(agent: Agent, spaceId: string): AgentStep {
  const own = memberships(agent)
  const writes = agent.capabilities.includes("knowledge:write") && (own.length === 0 || own.some((space) => space.role === "editor"))
  const review = own.length > 0 ? own.filter((space) => space.role === "editor").every((space) => space.write_mode === "proposal") : false
  return { kind: "member", principal_id: agent.principal_id, space_id: spaceId, role: writes ? "editor" : "viewer", write_mode: writes && !review ? "direct" : "proposal" }
}

export function removeSpaceStep(agent: Agent, spaceId: string): AgentStep {
  return { kind: "remove_member", principal_id: agent.principal_id, space_id: spaceId }
}

/** Whether the agent's live keys list their Spaces, so a Space added to the agent is not reached until a key allows it. */
export function keysLimitSpaces(agent: Agent): boolean {
  const live = agent.keys.filter((key) => isLive(key))
  return live.length > 0 && live.every((key) => key.allowed_space_ids !== undefined)
}

/**
 * The starting point of a new key for the agent in the Keys page's own form, taken from the newest live key (with
 * several live keys, that is the one the hints call "the current key"): its name, capabilities, metadata scope and
 * expiry. The form can only narrow from here: it keeps the metadata scope as it is and caps the expiry at the old key's.
 *
 * Without `writes` ("Issue key" for a Space the agent is a member of but no key allows) the Spaces are every Space the
 * agent is a member of. That is wider than the old key on purpose: reaching those Spaces is what the button is for, and
 * membership is what already grants the agent access to them.
 *
 * `writes`: the key that makes "allow writes" take effect. Its capabilities are the old key's plus file writes, as far
 * as the agent's own ceiling allows; scope, expiry and Spaces stay those of the old key, so the new key is never
 * broader than the one it replaces: a key limited to some Spaces stays limited to those (not to every Space the agent
 * is a member of), and a key with no Space limit stays without one. Of a limited key's Spaces only those the page has
 * read are kept, in the old key's order: a deleted Space, or one the console cannot see, could neither be shown nor
 * unticked in the form, and the engine refuses a key that names it. Dropping it only narrows the key. When none is
 * left the form says so instead of offering an empty list.
 */
export function newKeyBase(agent: Agent, writes: boolean): ApiKey | undefined {
  const live = agent.keys.find((key) => isLive(key))
  if (live === undefined || agent.spaces === "all") return undefined
  const member = agent.spaces.filter((space) => space.role !== undefined).map((space) => space.id)
  const added = writes ? ALLOW_WRITE_CAPABILITIES.filter((capability) => agent.capabilities.includes(capability) && !live.capabilities.includes(capability)) : []
  // Only the `writes` key keeps the old key's Spaces; "Issue key" widens to the memberships on purpose (see above).
  const known = new Set(agent.spaces.flatMap((space) => (space.name === undefined ? [] : [space.id])))
  const spaces = writes ? live.allowed_space_ids?.filter((id) => known.has(id)) : member
  return {
    id: live.id, name: live.name, prefix: live.prefix, capabilities: [...live.capabilities, ...added],
    ...(spaces === undefined ? {} : { allowed_space_ids: [...spaces] }),
    ...(live.metadata_scope === undefined ? {} : { metadata_scope: live.metadata_scope }),
    ...(live.expires_at === undefined ? {} : { expires_at: live.expires_at }),
    created_at: live.created_at,
  }
}

/**
 * Disconnect: every key that is not revoked, then every membership. Keys first: once they are revoked nothing can act
 * as the agent, whatever happens to the rest.
 */
export function disconnectPlan(agent: Agent): readonly AgentStep[] {
  return [
    ...agent.keys.filter((key) => key.revoked_at === undefined).map((key) => ({ kind: "revoke_key" as const, key_id: key.id })),
    ...(agent.manageable ? memberships(agent).map((space) => removeSpaceStep(agent, space.id)) : []),
  ]
}

/** A step that failed: the error itself (for the page's own sentence) and its raw message (for logs and tests). */
export type StepFailure = { readonly step: AgentStep; readonly error: unknown; readonly detail: string }
export type AgentActions = Pick<AccessApi, "setPrincipalCapabilities" | "setMember" | "removeMember" | "revokeKey">

async function runStep(api: AgentActions, step: AgentStep): Promise<void> {
  if (step.kind === "capabilities") await api.setPrincipalCapabilities(step.principal_id, step.capabilities)
  else if (step.kind === "member") {
    await api.setMember(step.space_id, step.principal_id, { role: step.role, ...(step.write_mode === undefined ? {} : { write_mode: step.write_mode }) })
  } else if (step.kind === "remove_member") await api.removeMember(step.space_id, step.principal_id)
  else await api.revokeKey(step.key_id)
}

/**
 * Sends the steps one after another and returns the ones that failed. A failed step does not stop the rest: each step
 * only takes access away or is independent of the others, so finishing what can be finished is the safer outcome.
 * The exception is a failed capability change, which later steps may rely on: `stopOnFailure` ends the run there.
 */
export async function runSteps(
  api: AgentActions, steps: readonly AgentStep[], options: { readonly stopOnFailure?: boolean } = {},
): Promise<readonly StepFailure[]> {
  const failures: StepFailure[] = []
  for (const step of steps) {
    try {
      await runStep(api, step)
    } catch (error) {
      failures.push({ step, error, detail: error instanceof Error ? error.message : String(error) })
      if (options.stopOnFailure === true) break
    }
  }
  return failures
}

// ---- MCP sign-in connections ----

/** Why an active MCP connection cannot write. */
export type ReadOnlyReason =
  /** Its scopes hold neither `mcp:write` nor `mcp:memory`: only a new sign-in can raise them. */
  | "not_granted"
  /** Set to read-only in the console by the person whose connection it is (or by nobody on record). */
  | "self"
  /** Set to read-only by an Owner or Admin: a member policy over every MCP connection of that person. */
  | "admin"
  /** MCP writes are off for the whole account. */
  | "account_off"

/**
 * What one MCP connection may do, and what the viewer may change about it. One answer for the diagram, the table and
 * the detail card, so the three never disagree.
 */
export type ConnectionAccess = {
  readonly state: "revoked" | "read_only" | "read_write"
  readonly reason?: ReadOnlyReason
  /** The switch the viewer may use: make it read-only, or allow writes again. Absent when neither applies. */
  readonly toggle?: "read_only" | "allow_writes"
  /** The connection is another person's: the engine applies the switch to every MCP connection of that person. */
  readonly others: boolean
}

const WRITE_SCOPES: readonly string[] = ["mcp:write", "mcp:memory"]

/**
 * The access of an MCP connection, checked in the engine's order: revoked; no write scope granted (the ceiling, raised
 * only by signing in again); read-only (the connection's own flag or a member policy set by an Owner or Admin); MCP
 * writes off for the account; otherwise read and write.
 *
 * Not covered: a person whose own capabilities exclude writes approves a write scope. The engine intersects the two on
 * every request but does not report the result; until it does, such a connection reads as "Read and write".
 */
export function accessOf(
  connection: McpConnection, writesEnabled: boolean, session: Pick<Session, "principal_id" | "role">,
): ConnectionAccess {
  const others = connection.principal_id !== session.principal_id
  if (connection.status !== "active") return { state: "revoked", others }
  if (!connection.scopes.some((scope) => WRITE_SCOPES.includes(scope))) return { state: "read_only", reason: "not_granted", others }
  const manages = session.role !== "member"
  if (connection.read_only) {
    const setBy = connection.read_only_by
    const byAdmin = setBy !== undefined && setBy !== connection.principal_id
    // The engine refuses to lift a lock that someone else set on your own connections, unless you are the Owner.
    const lockedForViewer = !others && setBy !== undefined && setBy !== session.principal_id && session.role !== "owner"
    const mayToggle = others ? manages : !lockedForViewer
    return { state: "read_only", reason: byAdmin ? "admin" : "self", others, ...(mayToggle ? { toggle: "allow_writes" as const } : {}) }
  }
  if (!writesEnabled) return { state: "read_only", reason: "account_off", others }
  return { state: "read_write", others, ...(others && !manages ? {} : { toggle: "read_only" as const }) }
}

/** Active connections first by last use (newest first; never used last, newest connection first), then revoked ones. */
export function sortConnections(connections: readonly McpConnection[]): readonly McpConnection[] {
  return connections.toSorted((a, b) => {
    if (a.status !== b.status) return a.status === "active" ? -1 : 1
    if (a.status !== "active") return (b.revoked_at ?? "").localeCompare(a.revoked_at ?? "") || b.created_at.localeCompare(a.created_at)
    return (b.last_used_at ?? "").localeCompare(a.last_used_at ?? "") || b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id)
  })
}

/**
 * Active connections that the same agent made again: same client name, same person. Each older connection maps to the
 * newest one (the client registered itself again on a new install or sign-in, and the old grant stayed).
 */
export function olderConnections(connections: readonly McpConnection[]): ReadonlyMap<string, McpConnection> {
  const groups = new Map<string, McpConnection[]>()
  for (const connection of connections) {
    if (connection.status !== "active") continue
    const key = `${connection.client.name}\u0000${connection.principal_id}`
    groups.set(key, [...(groups.get(key) ?? []), connection])
  }
  const older = new Map<string, McpConnection>()
  for (const group of groups.values()) {
    if (group.length < 2) continue
    const [newest, ...rest] = group.toSorted((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id))
    for (const connection of rest) older.set(connection.id, newest!)
  }
  return older
}

/** At most this many boxes in the diagram of MCP connections; the table lists every connection. */
export const GRAPH_BOX_LIMIT = 12

/**
 * Boxes for the diagram: connections that would draw the same box (same agent name, person, access and Spaces) become
 * one box named "Cursor ×3", identified by its first connection. `members` maps every connection id to its box's id,
 * so a connection selected in the table outlines its box. `boxes` holds at most `limit` boxes; `hidden` says how many
 * were left out.
 */
export function groupBoxes<T extends { readonly id: string }>(
  items: readonly T[], keyOf: (item: T) => string, limit = GRAPH_BOX_LIMIT,
): { readonly boxes: readonly { readonly first: T; readonly count: number }[]; readonly members: ReadonlyMap<string, string>; readonly hidden: number } {
  const order: string[] = []
  const groups = new Map<string, T[]>()
  for (const item of items) {
    const key = keyOf(item)
    if (!groups.has(key)) order.push(key)
    groups.set(key, [...(groups.get(key) ?? []), item])
  }
  const members = new Map<string, string>()
  const all = order.map((key) => {
    const group = groups.get(key)!
    for (const item of group) members.set(item.id, group[0]!.id)
    return { first: group[0]!, count: group.length }
  })
  return { boxes: all.slice(0, limit), members, hidden: Math.max(0, all.length - limit) }
}

// ---- Every connected agent, whatever connects it ----

/** How an agent signs in: an MCP sign-in connection (OAuth) or its own API key. */
export type AgentKind = "oauth" | "key"

/** What an agent may do right now, in one word for the diagram, the table and the details. */
export type AgentAccess = "read_write" | "review" | "read_only" | "revoked" | "expired"

/**
 * One connected agent on the Connected agents page: an MCP sign-in connection or an agent that uses API keys, in one
 * shape, so both are drawn in one diagram and listed in one table.
 *
 * - `spaces` is what it was granted: `"all"` (every Space, including new ones) or the ids of the Spaces it reaches.
 * - `reach` is what the diagram joins it to. It differs from `spaces` only for an `"all"` grant that is known to reach
 *   fewer Spaces: another person's MCP connection reaches that person's Spaces, and an API key without a Space limit
 *   reaches the Spaces its principal is a member of.
 * - `twin`: another active agent has the same name, so the page adds the date it connected to tell them apart.
 * - `older`: an MCP connection the same agent and person made again later (`olderConnections`).
 */
export type ConnectedAgent = {
  /** `mcp:<connection id>` or `key:<agent id>`. */
  readonly id: string
  readonly kind: AgentKind
  readonly name: string
  /** The agent's own name for itself, where `name` is that of a person's key it uses. */
  readonly client?: string
  readonly principal_id: string
  /** Who connected it: the person who signed in (MCP), or who issued its newest key. */
  readonly connected_by: string
  /** `expired`: an API key agent whose key ran out. */
  readonly status: "active" | "revoked" | "expired"
  readonly access: AgentAccess
  /** Why an active MCP connection is read-only. */
  readonly reason?: ReadOnlyReason
  readonly spaces: "all" | readonly string[]
  readonly reach: "all" | readonly string[]
  /** It may also reach Spaces that were not read (`Agent.unread`). */
  readonly unread?: true
  readonly created_at: string
  readonly last_used_at?: string
  /** When it lost its access: revoked, or its key ran out. */
  readonly ended_at?: string
  readonly twin: boolean
  readonly older: boolean
  /** Whether the name was confirmed (MCP connections only; an agent with a key is named by whoever issued the key). */
  readonly verified?: boolean
}

/** The id of the agent an MCP connection stands for on the page. */
export const connectionAgentId = (connection: Pick<McpConnection, "id">) => `mcp:${connection.id}`
/** The id of the agent an API key agent stands for on the page. */
export const keyAgentId = (agent: Pick<Agent, "id">) => `key:${agent.id}`

export type ConnectionContext = {
  readonly writesEnabled: boolean
  readonly session: Pick<Session, "principal_id" | "role">
  /** The ids of the account's Spaces; a granted Space that is not among them is left out: deleted, or not the viewer's to see. */
  readonly spaceIds?: ReadonlySet<string> | undefined
  /** The Spaces each person is a member of, where that was read: what another person's "all" grant reaches. */
  readonly memberSpaces?: ReadonlyMap<string, readonly string[]> | undefined
  /** Ids of the connections that are older than another of the same agent and person (`olderConnections`). */
  readonly older?: ReadonlySet<string> | undefined
}

const accessWord = (state: ConnectionAccess["state"]): AgentAccess => (state === "read_write" ? "read_write" : state)

/** One MCP connection as a connected agent; its access comes from `accessOf`, so every view of it agrees. */
export function agentOfConnection(connection: McpConnection, context: ConnectionContext): ConnectedAgent {
  const access = accessOf(connection, context.writesEnabled, context.session)
  const spaces: "all" | readonly string[] = connection.spaces === "all" || context.spaceIds === undefined
    ? connection.spaces
    : connection.spaces.filter((id) => context.spaceIds?.has(id) === true)
  const own = connection.principal_id === context.session.principal_id
  // Another person's Spaces that the viewer is not a member of are not listed to the viewer: not read, rather than none.
  const memberOf = context.memberSpaces?.get(connection.principal_id)
  const unread = !own && (connection.spaces === "all" ? context.memberSpaces !== undefined && memberOf === undefined : spaces.length < connection.spaces.length)
  const reach = spaces === "all" && !own && context.memberSpaces !== undefined
    ? memberOf ?? []
    : spaces
  return {
    id: connectionAgentId(connection), kind: "oauth", name: connection.client.name, principal_id: connection.principal_id,
    connected_by: connection.principal_id,
    status: connection.status, access: accessWord(access.state), ...(access.reason === undefined ? {} : { reason: access.reason }),
    spaces, reach, ...(unread ? { unread: true as const } : {}), created_at: connection.created_at,
    ...(connection.last_used_at === undefined ? {} : { last_used_at: connection.last_used_at }),
    ...(connection.revoked_at === undefined ? {} : { ended_at: connection.revoked_at }),
    twin: false, older: context.older?.has(connection.id) === true, verified: connection.client.verified,
  }
}

/**
 * One API key agent as a connected agent. Its Spaces are the ones it reaches (a Space with a mismatch between key and
 * membership is not reached and shows only in its details). Where the members of the Spaces were read and the agent
 * holds no Space limit but is no tenant admin (`spaces` is then a list) nothing changes; for a person's key, and where
 * principals could not be read, a key without a Space limit reaches the Spaces its principal is a member of (`members`).
 * Such a key of the signed-in person (`self`) reaches every Space the page lists, as that person's own MCP connection
 * for all Spaces does (`agentOfConnection`), and is joined once, to "All Spaces".
 */
export function agentOfKeyAgent(agent: Agent, members?: ReadonlyMap<string, readonly SpaceMember[]>, self?: string): ConnectedAgent {
  const spaces: "all" | readonly string[] = agent.spaces === "all"
    ? "all"
    : agent.spaces.filter((space) => space.issue === undefined).map((space) => space.id)
  const memberOf = spaces === "all" && !agent.manageable && agent.principal_id !== self && members !== undefined && members.size > 0
    ? [...members].filter(([, list]) => list.some((member) => member.principal_id === agent.principal_id)).map(([id]) => id)
    : undefined
  const endedAt = agent.status === "active" ? undefined
    : agent.keys.flatMap((key) => (agent.status === "revoked" ? key.revoked_at : key.revoked_at === undefined ? key.expires_at : undefined) ?? []).toSorted().at(-1)
  return {
    id: keyAgentId(agent), kind: "key", name: agent.name,
    ...(agent.personal === true && agent.client !== undefined ? { client: agent.client.label } : {}),
    principal_id: agent.principal_id,
    connected_by: (agent.keys.find((key) => key.revoked_at === undefined) ?? agent.keys[0])?.created_by ?? "", status: agent.status,
    access: agent.status !== "active" ? agent.status : !agent.writes ? "read_only" : agent.review ? "review" : "read_write",
    spaces, reach: memberOf === undefined || memberOf.length === 0 ? spaces : memberOf, ...(agent.unread === true ? { unread: true as const } : {}),
    created_at: agent.created_at,
    ...(agent.last_used_at === undefined ? {} : { last_used_at: agent.last_used_at }),
    ...(endedAt === undefined ? {} : { ended_at: endedAt }),
    twin: false, older: false,
  }
}

/**
 * Marks the active agents whose name another active agent shares (`twin`), ignoring case: two "Cursor" connections
 * are told apart by the date each connected. Active agents come first, the one used most recently first (never used:
 * newest first), then revoked and expired ones, the one that ended most recently first.
 */
export function finishAgents(agents: readonly ConnectedAgent[]): readonly ConnectedAgent[] {
  const counts = new Map<string, number>()
  for (const agent of agents) {
    if (agent.status !== "active") continue
    const key = agent.name.toLowerCase()
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return agents
    .map((agent) => (agent.status === "active" && (counts.get(agent.name.toLowerCase()) ?? 0) > 1 ? { ...agent, twin: true } : agent))
    .toSorted((a, b) => {
      if ((a.status === "active") !== (b.status === "active")) return a.status === "active" ? -1 : 1
      if (a.status !== "active") return (b.ended_at ?? "").localeCompare(a.ended_at ?? "") || b.created_at.localeCompare(a.created_at)
      return (b.last_used_at ?? "").localeCompare(a.last_used_at ?? "") || b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id)
    })
}

/** A group of the table: every Space (`"all"`), one Space, no Space at all, or none known because some were not read. */
export type SpaceGroup = {
  readonly id: string
  readonly kind: "all" | "space" | "none" | "unread"
  readonly agents: readonly ConnectedAgent[]
}

/**
 * The active agents by the Space they reach, in the account's order of Spaces: first the agents that reach every
 * Space, then one group per Space that some agent reaches (an agent with several Spaces is in each of their groups),
 * then the agents that reach none, those whose Spaces were not read apart. `empty` lists the Spaces that no agent reaches by name (an agent granted every
 * Space still reaches them: the page says so). A Space the agents reach that is not in `spaces` (not read) is left out
 * of the groups.
 */
export function groupBySpace(
  agents: readonly ConnectedAgent[], spaces: readonly { readonly id: string }[],
): { readonly groups: readonly SpaceGroup[]; readonly empty: readonly string[] } {
  const active = agents.filter((agent) => agent.status === "active")
  const all = active.filter((agent) => agent.reach === "all")
  const listed = active.filter((agent): agent is ConnectedAgent & { readonly reach: readonly string[] } => agent.reach !== "all")
  const known = new Set(spaces.map((space) => space.id))
  const groups: SpaceGroup[] = []
  if (all.length > 0) groups.push({ id: "all", kind: "all", agents: all })
  const empty: string[] = []
  for (const space of spaces) {
    const here = listed.filter((agent) => agent.reach.includes(space.id))
    if (here.length === 0) empty.push(space.id)
    else groups.push({ id: space.id, kind: "space", agents: here })
  }
  const none = listed.filter((agent) => !agent.reach.some((id) => known.has(id)))
  for (const [kind, here] of [["none", none.filter((agent) => agent.unread !== true)], ["unread", none.filter((agent) => agent.unread === true)]] as const) {
    if (here.length > 0) groups.push({ id: kind, kind, agents: here })
  }
  return { groups, empty }
}

/** How many active MCP connections can write, and how many cannot because write access was not granted. */
export function writeSummary(agents: readonly ConnectedAgent[]): { readonly total: number; readonly writable: number; readonly notGranted: number } {
  const connections = agents.filter((agent) => agent.kind === "oauth" && agent.status === "active")
  return {
    total: connections.length,
    writable: connections.filter((agent) => agent.access === "read_write" || agent.access === "review").length,
    notGranted: connections.filter((agent) => agent.reason === "not_granted").length,
  }
}
