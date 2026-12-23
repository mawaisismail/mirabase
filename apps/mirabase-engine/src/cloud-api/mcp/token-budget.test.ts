import { describe, expect, test } from "vitest"

import { countContextTokensUncached } from "../../adapters/context-tokenizer.js"
import { PrincipalIdSchema, TenantIdSchema, type AuthContext } from "../../access/auth/model.js"
import { developerMcpInstructions } from "./developer-register.js"
import { availableDeveloperMcpTools, DEVELOPER_MCP_TOOLSETS, developerMcpToolsets, type DeveloperMcpToolset } from "./developer-tools.js"
import { availableLeanMcpTools, leanMcpInstructions } from "./lean-tools.js"
import { DIRECTORY_MAX_SPACES, spaceDirectoryLines } from "./space-directory.js"

// The resident cost of the developer MCP: tool definitions are resent with every tool listing and the instructions on
// every connection, so an agent pays them on every turn. These budgets fail when a change makes them grow; raise one
// only on purpose, with the new number in the commit message; the commit history of this file has the earlier figures.
// Last measured (cl100k): every toolset 8,951 tokens, core 4,480, core+history 7,023, core+memory 5,253 (8,943 and
// 5,245 before mira.memory.forget and mira.memory.restore said that an account memory is erased, not forgotten),
// lean 2,260 (2,254 before mira_forget said the same; 2,195 before mira_save took `message` and `base_version_id` for a file's version).
// Instructions (agent guide, `agent-guide.ts`): lean 259, full 743 with the knowledge layer on (777 at the largest
// toolset subset). They grew from 220 and 600 on purpose: both now say what Mirabase is, that only `hint` fields are
// guidance, when to look in Mirabase (from before this conversation), one save policy, and the shared citation rule.
// Short tool and parameter descriptions and the `compactInputSchema` rules keep these down. The default `/mcp` list of
// `MIRABASE_MCP_DEFAULT_TOOLSETS=core,memory` plus its instructions is budgeted below.

/** Handshake instruction budgets in tokens; see the note at the top. */
const PRESENT_INSTRUCTIONS = { lean: 280, full: 790 }

/** The list of Spaces for six Spaces, and for twelve with names of 40 Chinese characters. Measured: 237 and 826.
 * They hold the rule on private text: a client without the skill gets it nowhere else. */
const SPACE_LIST_BUDGET = { team: 242, longest: 832 }

const AGENT: AuthContext = {
  principal_id: PrincipalIdSchema.parse("prn_budget"), tenant_id: TenantIdSchema.parse("ten_budget"), roles: ["agent"], entitlements: [],
  capabilities: ["knowledge:read", "knowledge:answer", "knowledge:write", "knowledge:manage", "memory:candidate", "memory:confirm"],
  api_key: { key_id: "key_budget" },
}
const LANES = { servesReads: true, servesWrites: true }
const FEATURES = { memoryDreaming: true }
const LATEST = "2025-11-25"

function tokens(value: unknown): number {
  return countContextTokensUncached(typeof value === "string" ? value : JSON.stringify(value))
}

describe("resident token budget of the developer MCP", () => {
  test("every tool description is at most 300 characters, in the full and the lean list", () => {
    for (const tool of [...availableDeveloperMcpTools(AGENT, LANES, FEATURES, LATEST), ...availableLeanMcpTools(AGENT, LANES, LATEST)]) {
      expect(tool.description.length, tool.name).toBeLessThanOrEqual(300)
    }
  })

  test.each([
    [undefined, 8_960],
    [["core"], 4_530],
    [["core", "history"], 7_050],
    [["core", "memory"], 5_260],
  ] as const)("toolsets %j: tool list within %i tokens", (toolsets, budget) => {
    expect(tokens(availableDeveloperMcpTools(AGENT, LANES, FEATURES, LATEST, toolsets as readonly DeveloperMcpToolset[] | undefined))).toBeLessThanOrEqual(budget)
  })

  test("the lean list and both sets of instructions stay small", async () => {
    expect(tokens(availableLeanMcpTools(AGENT, LANES, LATEST))).toBeLessThanOrEqual(2_260)
    expect(tokens(leanMcpInstructions(AGENT))).toBeLessThanOrEqual(PRESENT_INSTRUCTIONS.lean)
    expect(tokens(await developerMcpInstructions(LANES, FEATURES)(AGENT))).toBeLessThanOrEqual(PRESENT_INSTRUCTIONS.full)
  })

  test("a default list that leaves toolsets out names them in the instructions, within the same instruction budget", async () => {
    const text = await developerMcpInstructions(LANES, FEATURES, ["core", "memory"], ["history", "ingest", "answer"])(AGENT)
    expect(text).toContain("Not listed on this connection: history (versions, trash, branches, proposals), ingest (text and web pages), answer (cited answers).")
    expect(text).toContain("/mcp/full")
    expect(tokens(text)).toBeLessThanOrEqual(PRESENT_INSTRUCTIONS.full)
    expect(await developerMcpInstructions(LANES, FEATURES, ["core", "memory"])(AGENT)).not.toContain("Not listed on this connection")
  })

  // Only a connection that sees two Spaces or more pays this, on top of the instructions above. Clients cut long
  // instructions at the end, so it must not push the rules after it out.
  test("the list of Spaces in the instructions stays small, for a team and at its longest", () => {
    const names = ["Amy", "Mirabase 设计", "Mirabase 产品", "Mirabase 文案", "共用", "研发"]
    const longest = Array.from({ length: DIRECTORY_MAX_SPACES }, () => "用于存放全公司设计规范与品牌素材的共享资料空间".repeat(4))
    const measure = (list: readonly string[], total: number) => spaceDirectoryLines({
      spaces: { spaces: list.map((name, index) => ({ id: "col_9f3a61c07be24d58", name, own: index === 0, access_role: "editor" as const })), total },
      canWrite: true,
    }, { argument: "space_id", lister: "mira_list_spaces" }).join("\n")
    const team = measure(names, names.length)
    const full = measure(longest, 40)
    console.info(`Space list: team ${String(tokens(team))} tokens, ${String(team.length)} characters; longest ${String(tokens(full))} tokens, ${String(full.length)} characters`)
    expect(tokens(team)).toBeLessThanOrEqual(SPACE_LIST_BUDGET.team)
    expect(tokens(full)).toBeLessThanOrEqual(SPACE_LIST_BUDGET.longest)
  })

  test("toolsets cover every tool exactly once", () => {
    const all = availableDeveloperMcpTools(AGENT, LANES, FEATURES, LATEST).map((tool) => tool.name)
    const byToolset = DEVELOPER_MCP_TOOLSETS.flatMap((toolset) => availableDeveloperMcpTools(AGENT, LANES, FEATURES, LATEST, [toolset]).map((tool) => tool.name))
    expect(byToolset.toSorted()).toEqual(all.toSorted())
  })
})

// The knowledge toolset: four tools outside `core`, listed
// only with the switch on. Budgets are the measured value plus a small margin (see the commit message); with the switch
// off the budgets above are unchanged.
describe("resident token budget with the knowledge layer on", () => {
  const ON = { memoryDreaming: true, knowledgeMap: true }

  test("full list, knowledge toolset and instructions", async () => {
    const full = tokens(availableDeveloperMcpTools(AGENT, LANES, ON, LATEST))
    const knowledge = tokens(availableDeveloperMcpTools(AGENT, LANES, ON, LATEST, ["knowledge"]))
    const core = tokens(availableDeveloperMcpTools(AGENT, LANES, ON, LATEST, ["core"]))
    const instructions = tokens(await developerMcpInstructions(LANES, ON)(AGENT))
    console.info(`knowledge MCP budget: full ${String(full)}, knowledge ${String(knowledge)}, core ${String(core)}, instructions ${String(instructions)}`)
    expect(full).toBeLessThanOrEqual(KNOWLEDGE_BUDGET.full)
    expect(knowledge).toBeLessThanOrEqual(KNOWLEDGE_BUDGET.knowledge)
    expect(core).toBe(tokens(availableDeveloperMcpTools(AGENT, LANES, FEATURES, LATEST, ["core"])))
    expect(instructions).toBeLessThanOrEqual(PRESENT_INSTRUCTIONS.full)
    for (const tool of availableDeveloperMcpTools(AGENT, LANES, ON, LATEST, ["knowledge"])) expect(tool.description.length, tool.name).toBeLessThanOrEqual(300)
  })

  // A client's `?toolsets=` names the toolsets it leaves out too, so every subset is a possible handshake.
  test("instructions for every toolset subset, with the groups left out named, stay within the budget", async () => {
    const all = developerMcpToolsets(ON)
    let largest = 0
    for (let mask = 1; mask < 2 ** all.length; mask += 1) {
      const listed = all.filter((_name, index) => (mask & (1 << index)) !== 0)
      const omitted = all.filter((name) => !listed.includes(name))
      largest = Math.max(largest, tokens(await developerMcpInstructions(LANES, ON, listed, omitted)(AGENT)))
    }
    console.info(`instructions, largest over toolset subsets: ${String(largest)}`)
    expect(largest).toBeLessThanOrEqual(PRESENT_INSTRUCTIONS.full)
  })

  test("the knowledge toolset is empty and the lists unchanged with the switch off", () => {
    expect(availableDeveloperMcpTools(AGENT, LANES, FEATURES, LATEST, ["knowledge"])).toEqual([])
    const all = availableDeveloperMcpTools(AGENT, LANES, ON, LATEST).map((tool) => tool.name)
    const byToolset = DEVELOPER_MCP_TOOLSETS.flatMap((toolset) => availableDeveloperMcpTools(AGENT, LANES, ON, LATEST, [toolset]).map((tool) => tool.name))
    expect(byToolset.toSorted()).toEqual(all.toSorted())
  })
})

/**
 * Last measured (cl100k), with dreaming and knowledge on: full list 10,001, knowledge toolset 1,139. The commit history
 * of this file has the earlier figures.
 */
const KNOWLEDGE_BUDGET = { full: 10_100, knowledge: 1_175 }
