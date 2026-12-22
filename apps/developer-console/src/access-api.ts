/**
 * The access routes of the open engine, as the Connected agents page uses them: principals, Space memberships and the
 * key list with the fields that tie a key to its principal. Every route here is served by a self-hosted engine; none is
 * part of the account system.
 *
 * - `GET /v2/principals`, `PATCH /v2/principals/{id}`: a tenant admin key. A Mirabase Cloud console session is refused
 *   (403 `api_key_required`); the page then lists keys without their principals (`readAgents` in `agents-model.ts`).
 * - `GET /v2/spaces/{id}/members`, `PUT` and `DELETE /v2/spaces/{id}/members/{principal}`: `knowledge:manage` and the
 *   Space's owner for the writes.
 * - `GET /v2/api-keys`: the same list the Keys page reads, typed with `principal_id` and `created_by`.
 * - `GET /v2/request-logs?key_id=…&limit=1`: the last request of a key, for the client it named. With `client=mcp`, the
 *   last request an agent made with it (`lastAgentRequest`).
 * - `POST /v2/principals`: a tenant admin key adds a person or an agent. The body says `grant_capabilities`, never
 *   `capabilities`: the engine reads that key in a body as an identity override and refuses it.
 * - Proposals (`GET /v2/spaces/{id}/proposals`, `GET /v2/proposals/{id}`, `…/diff`, `POST /v2/proposals/{id}/approve`
 *   and `…/reject`): an agent whose membership says `write_mode: "proposal"` does not change another member's file; its
 *   write waits until someone who can edit the file directly decides. The engine names the decisions `approve`,
 *   `reject` and `withdraw` (the author's); the console offers the reviewer's two. A Mirabase Cloud console session is
 *   refused on all of them (403 `api_key_required`).
 */
import { ApiError, errorOf, type Api, type ApiKey, type Capability, type Page } from "./api.ts"

export type Principal = {
  readonly id: string
  readonly kind: "human" | "agent"
  readonly roles: readonly string[]
  readonly capabilities: readonly Capability[]
  readonly created_at: string
}

export type MemberRole = "owner" | "editor" | "viewer"
export type WriteMode = "proposal" | "direct"

export type SpaceMember = {
  readonly principal_id: string
  readonly role: MemberRole
  readonly write_mode: WriteMode
  readonly write_root?: string
  readonly read_root?: string
}

/** What a membership write may set. Roots are left out on purpose: an omitted root keeps its value. */
export type MemberChange = { readonly role: "editor" | "viewer"; readonly write_mode?: WriteMode }

/** A key as `GET /v2/api-keys` returns it: `ApiKey` plus whose key it is and who issued it. */
export type AccessKey = ApiKey & {
  readonly principal_id: string
  readonly created_by: string
  readonly issued_by_key_id?: string
}

/** The part of a request log line that says which client made the request. */
export type LastRequest = {
  readonly created_at: string
  readonly client: string
  readonly client_name?: string
  readonly client_version?: string
}

/**
 * The one client kind of the request log that shows an agent at work: the engine records `mcp` for a request that came
 * through its MCP endpoint, which is how an agent host (Claude Code, Codex, Cursor, …) uses a key, and `console` for the
 * console's own. Every other kind is read from the `User-Agent` (an SDK, the CLI, curl, a browser, …) and says which
 * library sent the request, not whether an agent or a program of one's own did.
 */
export const AGENT_CLIENT = "mcp"

/** The role the engine gives the principal the root key belongs to. The console calls it Owner. */
export const TENANT_ADMIN_ROLE = "tenant_admin"

export const ASSIGNABLE_ROLES = ["editor", "viewer"] as const
export const WRITE_MODES = ["direct", "proposal"] as const satisfies readonly WriteMode[]

/** The whole body of a membership write, as the Space access panel sends it: every field, `null` for "no folder". */
export type MemberSettings = {
  readonly role: (typeof ASSIGNABLE_ROLES)[number]
  readonly write_mode: WriteMode
  readonly read_root: string | null
  readonly write_root: string | null
}

/** One read of a Space's proposals returns at most this many (`limit`); `truncated` says there are more. */
export const PROPOSALS_PER_SPACE = 100

export const PROPOSAL_STATUSES = ["open", "approved", "rejected", "withdrawn"] as const
export type ProposalStatus = (typeof PROPOSAL_STATUSES)[number]

/** The reviewer's two decisions, as the engine registers them: `POST /v2/proposals/{id}/approve` and `…/reject`. */
export const REVIEW_DECISIONS = ["approve", "reject"] as const
export type ReviewDecision = (typeof REVIEW_DECISIONS)[number]

export type Proposal = {
  readonly id: string
  readonly space_id: string
  readonly entry_id: string
  readonly path?: string
  readonly status: ProposalStatus
  readonly base_version_id?: string
  readonly proposed_version_id?: string
  readonly approved_version_id?: string
  readonly author_principal_id?: string
  readonly reviewed_by_principal_id?: string
  readonly size_bytes?: number
  readonly media_type?: string
  readonly created_at: string
  readonly reviewed_at?: string
}

export type ProposalDiff = {
  readonly identical: boolean
  readonly unified_diff?: string
  readonly diff_omitted?: string
}

/**
 * A folder as the member form holds it becomes the value the engine takes: trimmed, with one leading slash and no
 * trailing one; an empty field or the Space's own root (`/`) is `null`, which clears the folder.
 */
export function rootValue(text: string): string | null {
  let trimmed = text.trim()
  while (trimmed.endsWith("/")) trimmed = trimmed.slice(0, -1)
  if (trimmed === "") return null
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`
}

/** Whether a write folder lies inside a read folder (the engine refuses one that does not, 422). No read folder: anywhere. */
export function writeRootInsideReadRoot(readRoot: string | null, writeRoot: string | null): boolean {
  if (readRoot === null || writeRoot === null) return true
  return writeRoot === readRoot || writeRoot.startsWith(`${readRoot}/`)
}

/** What the caller's own capabilities allow it to hand out: never more than it holds, in the console's fixed order. */
export function grantable(all: readonly Capability[], own: readonly Capability[] | undefined): readonly Capability[] {
  return own === undefined ? [] : all.filter((capability) => own.includes(capability))
}

export type AccessApi = ReturnType<typeof createAccessApi>

/** Pages of 100, at most this many: 2,000 principals or keys. More than that is reported as truncated. */
const MAX_PAGES = 20

/** Whether the error says this caller may not use the route at all (a console session, a narrowed key, a Member). */
export function isRefused(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 403 || error.status === 404 || error.status === 405)
}

export function createAccessApi(api: Pick<Api, "baseUrl" | "fetch">) {
  async function send(path: string, init: { readonly method?: string; readonly body?: unknown } = {}): Promise<Response> {
    let response: Response
    try {
      response = await api.fetch(`${api.baseUrl}${path}`, {
        method: init.method ?? "GET",
        credentials: "include",
        ...(init.body === undefined ? {} : { headers: { "content-type": "application/json" }, body: JSON.stringify(init.body) }),
      })
    } catch {
      throw new ApiError(0, "network_error", "could not reach the API")
    }
    if (!response.ok) throw await errorOf(response)
    return response
  }
  const json = async <T>(path: string, init?: { readonly method?: string; readonly body?: unknown }): Promise<T> =>
    await (await send(path, init)).json() as T

  async function all<T>(path: string): Promise<{ readonly items: readonly T[]; readonly truncated: boolean }> {
    const items: T[] = []
    let cursor: string | undefined
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const result = await json<Page<T>>(`${path}?limit=100${cursor === undefined ? "" : `&cursor=${encodeURIComponent(cursor)}`}`)
      items.push(...result.data)
      cursor = result.next_cursor
      if (cursor === undefined) return { items, truncated: false }
    }
    return { items, truncated: true }
  }

  const member = (spaceId: string, principalId: string) =>
    `/v2/spaces/${encodeURIComponent(spaceId)}/members/${encodeURIComponent(principalId)}`

  return {
    principals: () => all<Principal>("/v2/principals"),
    /** Sets the principal's capability ceiling. Its keys use the new intersection from their next request. */
    setPrincipalCapabilities: (id: string, capabilities: readonly Capability[]) =>
      json<Principal>(`/v2/principals/${encodeURIComponent(id)}`, { method: "PATCH", body: { grant_capabilities: capabilities } }),
    keys: () => all<AccessKey>("/v2/api-keys"),
    members: (spaceId: string) => all<SpaceMember>(`/v2/spaces/${encodeURIComponent(spaceId)}/members`),
    setMember: (spaceId: string, principalId: string, change: MemberChange) =>
      json<SpaceMember>(member(spaceId, principalId), { method: "PUT", body: change }),
    removeMember: async (spaceId: string, principalId: string): Promise<void> => {
      await send(member(spaceId, principalId), { method: "DELETE" })
    },
    revokeKey: (id: string) => json<AccessKey>(`/v2/api-keys/${encodeURIComponent(id)}`, { method: "DELETE" }),
    /** Adds a principal with these capabilities. It has no key until one is issued for it (`POST /v2/api-keys`, `actor_id`). */
    createPrincipal: (kind: Principal["kind"], capabilities: readonly Capability[]) =>
      json<Principal>("/v2/principals", { method: "POST", body: { kind, grant_capabilities: capabilities } }),
    /** Sets a membership whole: role, write mode and both folders (`null` clears one). */
    setMemberSettings: (spaceId: string, principalId: string, settings: MemberSettings) =>
      json<SpaceMember>(member(spaceId, principalId), { method: "PUT", body: settings }),
    /** The oldest `PROPOSALS_PER_SPACE` proposals of a Space in one status; `truncated` when there are more. */
    proposals: async (spaceId: string, status: ProposalStatus = "open"): Promise<{ readonly items: readonly Proposal[]; readonly truncated: boolean }> => {
      const page = await json<Page<Proposal>>(`/v2/spaces/${encodeURIComponent(spaceId)}/proposals?status=${status}&limit=${PROPOSALS_PER_SPACE}`)
      return { items: page.data, truncated: page.next_cursor !== undefined }
    },
    proposal: (id: string) => json<Proposal>(`/v2/proposals/${encodeURIComponent(id)}`),
    proposalDiff: (id: string) => json<ProposalDiff>(`/v2/proposals/${encodeURIComponent(id)}/diff`),
    decide: (id: string, decision: ReviewDecision) =>
      json<Proposal>(`/v2/proposals/${encodeURIComponent(id)}/${decision}`, { method: "POST", body: {} }),
    /** The newest request made with the key, or `undefined` when it has made none (or logs are not readable here). */
    lastRequest: async (keyId: string): Promise<LastRequest | undefined> =>
      (await json<Page<LastRequest>>(`/v2/request-logs?key_id=${encodeURIComponent(keyId)}&limit=1`)).data[0],
    /** The newest request an agent made with the key (`AGENT_CLIENT`) that the log still holds, or `undefined`. */
    lastAgentRequest: async (keyId: string): Promise<LastRequest | undefined> =>
      (await json<Page<LastRequest>>(`/v2/request-logs?key_id=${encodeURIComponent(keyId)}&client=${AGENT_CLIENT}&limit=1`)).data[0],
  }
}
