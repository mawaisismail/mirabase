import { useLayoutEffect, useMemo, useRef, useState } from "react"

import { edition } from "#edition"
import { createAccessApi } from "../access-api.ts"
import {
  addSpaceStep, allowWritesPlan, canAllowWrites, disconnectPlan, keysLimitSpaces, needsWriteKey, newKeyBase, readOnlyPlan,
  removeSpaceStep, reviewPlan, runSteps, type Agent, type AgentSpace, type AgentStep, type StepFailure,
} from "../agents-model.ts"
import type { Api, Capability, IssuedKey, Space } from "../api.ts"
import { clientOfName, connectClient, localText } from "../connect-clients.ts"
import { isLive } from "../key-owners.ts"
import { lookup, useI18n, type Language, type Translate } from "../i18n.ts"
import { NextLink } from "../modules/kit/AppLink.tsx"
import { capabilityNames, ConfirmButton, CopyButton, ErrorNote, errorText, Time } from "../ui.tsx"
import { Picker } from "../picker.tsx"
import { Disclosure } from "../layers/Disclosure.tsx"
import { KeyForm, ShownKey, TokenReveal } from "./KeyPanels.tsx"

/**
 * The details of one agent that uses API keys, under the Connected agents page's table (`pages/ConnectedAgents.tsx`):
 * its Spaces with role and write mode, its keys, the client it last used, and the actions: make read-only, allow
 * writes, require review, add or remove a Space, revoke access. Every action asks for confirmation and reports each
 * request that failed; `onChanged` reads the page again afterwards.
 *
 * Where principals cannot be read (a Mirabase Cloud console session) the agent is one key (`manageable` false): its
 * only action is to revoke it, and the key itself is managed on the API keys page. An agent that uses a person's own
 * key (`personal`) has no action here at all: the key may serve the person's programs too.
 */
export function KeyAgentDetail({ api, agent, title, reach, spaces, members, grantable, onChanged, onClose }: {
  readonly api: Api
  readonly agent: Agent
  /** The name the page shows the agent under (its client's, for a key "Connect an agent" issued); its key keeps its own. */
  readonly title?: string
  /** The names of the Spaces it reaches where its key has no Space limit but its principal does not reach every Space. */
  readonly reach?: readonly string[] | undefined
  /** The account's Spaces, for names and for "Add a Space". */
  readonly spaces: readonly Space[]
  /** Spaces whose members were read: a Space beyond them is not offered, the agent may already be a member there. */
  readonly members: ReadonlyMap<string, unknown>
  /** What the console's own key may grant (`GET /v2/whoami`). */
  readonly grantable: readonly Capability[]
  readonly onChanged: () => Promise<void>
  readonly onClose: () => void
}) {
  const { t, language } = useI18n()
  const access = useMemo(() => createAccessApi(api), [api])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(undefined)
  const [failures, setFailures] = useState<readonly StepFailure[]>([])
  const [adding, setAdding] = useState("")
  /** A new key being issued for the agent; `writes` when it is the one that makes "allow writes" take effect. */
  const [keyFor, setKeyFor] = useState<{ readonly writes: boolean } | undefined>(undefined)
  const [issued, setIssued] = useState<IssuedKey | undefined>(undefined)
  /** A key of the agent shown again, to connect the same agent on another machine without a new key. */
  const [shown, setShown] = useState<IssuedKey | undefined>(undefined)
  const show = async (keyId: string) => {
    setError(undefined)
    try {
      setShown(await api.revealKey(keyId))
    } catch (caught) {
      setError(caught)
    }
  }
  const card = useRef<HTMLDivElement>(null)
  // Opened from a row far down the table (or on a phone), the card would sit out of view: bring it in.
  useLayoutEffect(() => { card.current?.scrollIntoView?.({ block: "nearest" }) }, [agent.id])

  /** Runs the steps and reads the page again. `true` when every step went through. */
  const run = async (steps: readonly AgentStep[], options: { readonly stopOnFailure?: boolean } = {}): Promise<boolean> => {
    setBusy(true)
    setError(undefined)
    setFailures([])
    try {
      const failed = await runSteps(access, steps, options)
      setFailures(failed)
      await onChanged()
      return failed.length === 0
    } catch (caught) {
      setError(caught)
      return false
    } finally {
      setBusy(false)
    }
  }
  const apply = async (steps: readonly AgentStep[], options: { readonly stopOnFailure?: boolean } = {}): Promise<void> => {
    await run(steps, options)
  }
  /** Allow writes; when no live key of the agent can write, the engine keeps those keys read-only, so a new key follows. */
  const allowWrites = async () => {
    const keysRead = agent.keys.filter((key) => isLive(key)).every((key) => !key.capabilities.includes("knowledge:write"))
    if (await run(allowWritesPlan(agent, grantable)) && keysRead) {
      setIssued(undefined)
      setKeyFor({ writes: true })
    }
  }
  /** The key the "View requests" link filters by: the newest live key, else the newest one. */
  const requestKey = agent.keys.find((key) => key.revoked_at === undefined) ?? agent.keys[0]

  return (
    <div className="ag-detail" aria-live="polite" ref={card}>
      <header>
        <h3>
          {title ?? agent.name}
          {agent.status !== "active" && <span className="badge badge-revoked">{accessText(agent, t)}</span>}
        </h3>
        <button type="button" className="button button-quiet button-small" onClick={onClose}>{t("common.close")}</button>
      </header>
      <dl>
        <dt>{t("agents.signIn")}</dt>
        <dd>{t("agents.kind.key")}</dd>
        <dt>{t("agentKeys.client")}</dt>
        {/* Used, but the request log no longer holds a request of it: the client is not known. */}
        <dd>{agent.client === undefined ? (agent.last_used_at === undefined ? t("agentKeys.notUsed") : "–") : `${clientLabel(agent.client.label, language)}${agent.client.version === undefined ? "" : ` ${agent.client.version}`}`}</dd>
        <dt>{t("connections.access")}</dt>
        <dd>
          {accessText(agent, t)}
          {/* What review leaves out, in the words of the form that sets it: the agent's own files are written directly. */}
          {agent.status === "active" && agent.writes && agent.review && <div className="small muted">{t("local.agent.editor_review.hint")}</div>}
          {agent.status === "active" && agent.writes && agent.spaces !== "all" && agent.spaces.some((space) => space.role === "editor" && space.write_mode === undefined)
            && <div className="small muted">{t("agentKeys.mode.unknown")}</div>}
        </dd>
        {agent.manageable && (
          <>
            <dt>{t("connections.permissions")}</dt>
            <dd title={agent.capabilities.join(", ")}>{agent.capabilities.length === 0 ? "–" : capabilityNames(agent.capabilities, language, t)}</dd>
          </>
        )}
        <dt>{t("connections.spaces")}</dt>
        <dd>
          {agent.spaces === "all" ? (reach === undefined ? t("connections.allSpacesNew") : (
            <ul className="plain-list">{reach.map((name, index) => <li key={index}>{name}</li>)}</ul>
          )) : agent.spaces.length === 0 ? t(agent.unread === true ? "agents.spacesUnread" : "agentKeys.noSpaces") : (
            <ul className="ak-spaces">
              {agent.spaces.map((space) => (
                <li key={space.id} data-issue={space.issue}>
                  <span>
                    <strong>{space.name ?? t("common.unknown")}</strong>
                    {space.role !== undefined && <span className="muted"> · {t(`agentKeys.role.${space.role}`)}</span>}
                    {space.role === "editor" && space.write_mode !== undefined && <span className="muted"> · {t(`agentKeys.mode.${space.write_mode}`)}</span>}
                    {space.issue !== undefined && <span className="badge badge-revoked">{t(`agentKeys.issue.${space.issue}`)}</span>}
                  </span>
                  {agent.manageable && agent.status === "active" && (space.role === "editor" || space.role === "viewer") && (
                    <ConfirmButton
                      label={t("agentKeys.removeSpace")} confirmLabel={t("agentKeys.removeSpaceConfirm")} danger disabled={busy}
                      onConfirm={() => apply([removeSpaceStep(agent, space.id)])}
                    />
                  )}
                </li>
              ))}
            </ul>
          )}
        </dd>
        <dt>{t("agentKeys.keys")}</dt>
        <dd>
          <ul className="ak-keys">
            {agent.keys.map((key) => (
              <li key={key.id}>
                {key.name}
                {!isLive(key) && <span className="badge badge-revoked">{t(key.revoked_at === undefined ? "keys.expired" : "connections.revoked")}</span>}
                <span className="muted small">
                  {" · "}{key.allowed_space_ids === undefined ? t("agentKeys.keyAllSpaces") : t("agentKeys.keySpaces", { count: key.allowed_space_ids.length })}
                  {key.metadata_scope === undefined ? "" : ` · ${t("agentKeys.keyScoped", { tags: scopeTags(key.metadata_scope) })}`}
                </span>
                {key.revealable === true && agent.personal !== true && (
                  <>
                    {" "}
                    <button
                      type="button" className="button button-quiet button-small" disabled={busy || issued !== undefined}
                      onClick={() => { void show(key.id) }}
                    >
                      {t("keys.show")}
                    </button>
                  </>
                )}
              </li>
            ))}
            {agent.keys.length === 0 && <li className="muted">{t("agentKeys.noKeys")}</li>}
          </ul>
        </dd>
        <dt>{t("connections.connected")}</dt>
        <dd><Time value={agent.created_at} /></dd>
        <dt>{t("connections.lastUsed")}</dt>
        <dd>{agent.last_used_at === undefined ? t("agentKeys.notUsed") : <Time value={agent.last_used_at} />}</dd>
      </dl>
      {agent.manageable && agent.principal_id !== "" && (
        <Disclosure label={t("common.technical")} className="ag-tech">
          <dl>
            <dt>{t("agentKeys.agentId")}</dt>
            <dd><code>{agent.principal_id}</code> <CopyButton value={agent.principal_id} label={t("agentKeys.copyAgentId")} /></dd>
          </dl>
        </Disclosure>
      )}
      {requestKey !== undefined && (
        <p className="small"><NextLink href={`/logs?key=${encodeURIComponent(requestKey.id)}&range=7d`}>{t("connections.viewRequests")}</NextLink></p>
      )}
      {agent.status === "active" && agent.manageable && (
        <AddSpace
          agent={agent} spaces={spaces} scanned={members} value={adding} busy={busy} onChange={setAdding}
          onAdd={async (spaceId) => { await run([addSpaceStep(agent, spaceId)]); setAdding("") }}
        />
      )}
      {needsWriteKey(agent) && keyFor === undefined && issued === undefined && (
        <p className="small">
          {t("agentKeys.needsWriteKey")}{" "}
          <button type="button" className="button button-small" onClick={() => { setKeyFor({ writes: true }) }}>{t("agentKeys.issueKey")}</button>
        </p>
      )}
      {!needsWriteKey(agent) && agent.status === "active" && agent.manageable && agent.spaces !== "all" && agent.spaces.some((space) => space.issue === "no_key") && keyFor === undefined && issued === undefined && (
        <p className="small">
          {t("agentKeys.needsKey")}{" "}
          <button type="button" className="button button-small" onClick={() => { setKeyFor({ writes: false }) }}>{t("agentKeys.issueKey")}</button>
        </p>
      )}
      {keyFor !== undefined && issued === undefined && (
        <KeyForm
          api={api} principalId={agent.principal_id} spaces={spaces} base={newKeyBase(agent, keyFor.writes)}
          {...(keyFor.writes ? { heading: { title: t("agentKeys.writeKeyTitle", { name: agent.name }), hint: t("agentKeys.writeKeyHint") } } : {})}
          onCreated={(key) => { setIssued(key); setKeyFor(undefined); void onChanged() }} onCancel={() => { setKeyFor(undefined) }}
        />
      )}
      {shown !== undefined && <ShownKey shown={shown} onHide={() => { setShown(undefined) }} />}
      {issued !== undefined && (
        <TokenReveal issued={issued} awaitingApproval={false}>
          <div className="row"><button type="button" className="button button-primary" onClick={() => { setIssued(undefined) }}>{t("common.done")}</button></div>
        </TokenReveal>
      )}
      {/* An expired agent can still be revoked: that also removes its memberships. */}
      {agent.status !== "revoked" && agent.personal !== true && (
        <div className="actions-row">
          {agent.status === "active" && agent.manageable && (agent.writes
            ? <ConfirmButton label={t("connections.makeReadOnly")} confirmLabel={t("agentKeys.readOnlyConfirm")} disabled={busy} onConfirm={() => apply(readOnlyPlan(agent), { stopOnFailure: true })} />
            : canAllowWrites(agent, grantable) && agent.spaces !== "all" && agent.spaces.some((space) => space.role === "viewer" || space.role === "editor")
              && <ConfirmButton label={t("connections.allowWritesOne")} confirmLabel={t("agentKeys.allowWritesConfirm")} disabled={busy} onConfirm={allowWrites} />)}
          {agent.status === "active" && agent.manageable && agent.writes && agent.spaces !== "all" && (agent.review
            ? <ConfirmButton label={t("agentKeys.stopReview")} confirmLabel={t("agentKeys.stopReviewConfirm")} disabled={busy} onConfirm={() => apply(reviewPlan(agent, false))} />
            // "Writes need review" only where the edition has Reviews to decide the proposals.
            : edition.hasRoute("/reviews") && <ConfirmButton label={t("agentKeys.requireReview")} confirmLabel={t("agentKeys.requireReviewConfirm")} disabled={busy} onConfirm={() => apply(reviewPlan(agent, true))} />)}
          <ConfirmButton
            label={t("agentKeys.disconnect")} confirmLabel={t("agentKeys.disconnectConfirm")} danger disabled={busy}
            consequence={agent.status === "active" ? t("connections.revokeConsequence") : undefined} onConfirm={() => apply(disconnectPlan(agent))}
          />
        </div>
      )}
      {/* One short line; what each action does is behind "?" (agentkeys-hint-length). */}
      {agent.status === "active" && (agent.manageable
        ? (
          <div className="row">
            <p className="small muted">{t("agentKeys.actionsLine")}</p>
            <Disclosure help label={t("agentKeys.actionsHelp")} className="help-pop"><p>{t("agentKeys.actionsHint")}</p></Disclosure>
          </div>
        )
        : <p className="small muted">{t(agent.personal === true ? "agentKeys.personalHint" : "agentKeys.actionsHintKeys")} <NextLink href="/keys">{t("agentKeys.manageInKeys")}</NextLink></p>)}
      {error !== undefined && <ErrorNote error={error} />}
      {failures.length > 0 && (
        <div className="note note-warning" role="alert">
          <p>{t("agentKeys.partial")}</p>
          <ul className="ak-failures">
            {failures.map((failure, index) => <li key={index}>{stepText(failure.step, t, spaces, agent)}: {errorText(failure.error, language)}</li>)}
          </ul>
        </div>
      )}
    </div>
  )
}

/**
 * A client slug from the request logs ("mcp", "sdk-typescript") by its name, and a client the console knows by the name
 * it gives itself ("claude-code", "codex-mcp-client") by its product's name; any other client's own name stays as it is.
 */
export function clientLabel(client: string, language: Language): string {
  const host = clientOfName(client)
  if (host !== undefined) return localText(connectClient(host).name, language)
  return lookup(language, `agentKeys.clientName.${client}`, client)
}

/** A key's metadata scope as "customer: acme, beta · team: ops". */
function scopeTags(scope: Readonly<Record<string, string | readonly string[]>>): string {
  return Object.entries(scope).map(([key, value]) => `${key}: ${typeof value === "string" ? value : value.join(", ")}`).join(" · ")
}

function accessText(agent: Agent, t: Translate): string {
  if (agent.status !== "active") return t(agent.status === "expired" ? "agents.keyExpired" : "agentKeys.disconnected")
  if (!agent.writes) return t("connections.readOnlyShort")
  return agent.review ? t("agentKeys.reviewLong") : t("connections.readWrite")
}

/** One failed request in words: which change, on which Space or key. */
function stepText(step: AgentStep, t: Translate, spaces: readonly Space[], agent: Agent | undefined): string {
  const spaceName = (id: string) => spaces.find((space) => space.id === id)?.name ?? t("common.unknown")
  if (step.kind === "capabilities") return t("agentKeys.step.capabilities")
  if (step.kind === "member") return t("agentKeys.step.member", { space: spaceName(step.space_id) })
  if (step.kind === "remove_member") return t("agentKeys.step.removeMember", { space: spaceName(step.space_id) })
  return t("agentKeys.step.revokeKey", { key: agent?.keys.find((key) => key.id === step.key_id)?.name ?? t("common.unknown") })
}

/**
 * The people of the account by principal: the session's own and every team member's, with the name the team list
 * gives them. Read where principals cannot be (Mirabase Cloud), so that their keys are not listed as agents, and for
 * "Connected by". `complete` is false when the list was refused, failed or was cut off: a principal missing from it may
 * then be a person, and nothing may be concluded from that (`AgentsInput.people`).
 */
export async function peopleOf(api: Api, self: string, selfLabel: string): Promise<{ readonly names: ReadonlyMap<string, string>; readonly complete: boolean }> {
  const people = new Map([[self, selfLabel]])
  try {
    let cursor: string | undefined
    do {
      const page = await api.listMembers(cursor)
      for (const member of page.data) if (member.principal_id !== self) people.set(member.principal_id, member.label)
      cursor = page.next_cursor
    } while (cursor !== undefined && people.size < 1000)
    return { names: people, complete: cursor === undefined }
  } catch {
    // The team list is optional here, but the page says that it is missing.
    return { names: people, complete: false }
  }
}

function AddSpace({ agent, spaces, scanned, value, busy, onChange, onAdd }: {
  readonly agent: Agent
  readonly spaces: readonly Space[]
  /** Spaces whose members were read. A Space beyond them is not offered: the agent may already be a member there. */
  readonly scanned: ReadonlyMap<string, unknown>
  readonly value: string
  readonly busy: boolean
  readonly onChange: (value: string) => void
  readonly onAdd: (spaceId: string) => Promise<void>
}) {
  const { t } = useI18n()
  const member = new Set((agent.spaces === "all" ? [] : agent.spaces).filter((space: AgentSpace) => space.role !== undefined).map((space) => space.id))
  const offered = spaces.filter((space) => !member.has(space.id) && scanned.has(space.id))
  if (agent.spaces === "all" || offered.length === 0) return null
  const chosen = offered.some((space) => space.id === value) ? value : ""
  return (
    <div className="ak-add">
      <div className="field field-short">
        <span>{t("agentKeys.addSpace")}</span>
        <Picker
          className="ak-add-space" label={t("agentKeys.addSpace")} disabled={busy}
          options={[{ value: "", label: t("agentKeys.chooseSpace") }, ...offered.map((space) => ({ value: space.id, label: space.name }))]}
          value={chosen} onChange={onChange}
        />
      </div>
      {chosen !== "" && (
        <ConfirmButton label={t("agentKeys.addSpaceAction")} confirmLabel={t("agentKeys.addSpaceConfirm")} disabled={busy} onConfirm={() => onAdd(chosen)} />
      )}
      {chosen !== "" && keysLimitSpaces(agent) && <p className="small muted">{t("agentKeys.addSpaceNeedsKey")}</p>}
    </div>
  )
}
