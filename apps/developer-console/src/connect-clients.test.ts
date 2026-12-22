import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"

import {
  AGENT_CLIENT_IDS, clientOfName, CONNECT_CLIENT_IDS, CONNECT_CLIENTS, connectClient, connectGuide, connectModeOf, cursorInstallLink, localText, mcpAddress, parseConnectClient,
  vscodeInstallLink, type LocalText,
} from "./connect-clients.ts"
import { LANGUAGES } from "./i18n.ts"

const API = "https://api.mirabase.io"

/** Whether a list holds this exact item: a whole-element comparison, never a substring check. */
function hasItem(items: readonly string[], item: string): boolean {
  return items.some((each) => each === item)
}

/** A shell command's arguments: split on whitespace, with surrounding quotes stripped. */
function argsOf(command: string | undefined): readonly string[] {
  return (command ?? "").split(/\s+/u).filter((arg) => arg !== "").map((arg) => arg.replace(/^(["'])(.*)\1$/u, "$2"))
}

/** A Markdown or HTML document's link targets: `[text](target)` and `href="target"`, with `&amp;` read as `&`. */
function linksOf(text: string): readonly string[] {
  return [...text.matchAll(/\]\(([^)\s]+)\)|href="([^"]+)"/gu)].map((match) => (match[1] ?? match[2] ?? "").replaceAll("&amp;", "&"))
}

/** Whether a host's text is said in every language of the console. */
function inEveryLanguage(text: LocalText): boolean {
  return LANGUAGES.every((language) => text[language].trim() !== "")
}

test("every tile of the picker has a client, with its text in every console language in both modes", () => {
  assert.deepEqual(CONNECT_CLIENTS.map((client) => client.id), [...CONNECT_CLIENT_IDS])
  for (const client of CONNECT_CLIENTS) {
    assert.ok(inEveryLanguage(client.name), client.id)
    assert.ok(inEveryLanguage(client.hint), client.id)
    if (client.checkedOn !== undefined) assert.match(client.checkedOn, /^\d{4}-\d{2}-\d{2}$/u, client.id)
    for (const mode of ["cloud", "self-hosted"] as const) {
      const guide = connectGuide(client, { apiUrl: API, mode })
      assert.ok(guide.steps.length > 0, `${client.id} ${mode}`)
      for (const step of guide.steps) assert.ok(inEveryLanguage(step), `${client.id} ${mode}`)
      if (guide.link !== undefined) assert.ok(inEveryLanguage(guide.link.label), `${client.id} ${mode}`)
    }
    for (const requirement of client.requirements) assert.ok(inEveryLanguage(requirement), client.id)
    for (const step of client.keySteps?.("https://api.mirabase.io/mcp") ?? []) assert.ok(inEveryLanguage(step), client.id)
  }
})

test("the Spanish steps keep the address, paths and code of the English ones", () => {
  // What a person copies (the address, a config path, a header, a command name) is the same in every language.
  const tokens = (text: string) => [...text.matchAll(/https?:\/\/\S+?(?=[\s)}"]|\.\s|\.$|$)|~\/[\w./-]+|\/mcp\S*|\bAuthorization\b|\bBearer\b|\bAGENT_KEY\b|\bmcpServers\b|\bserverUrl\b|--scope user/gu)].map((match) => match[0]).sort()
  for (const client of CONNECT_CLIENTS) {
    for (const mode of ["cloud", "self-hosted"] as const) {
      const steps = [...connectGuide(client, { apiUrl: API, mode }).steps, ...client.requirements, ...(client.keySteps?.(`${API}/mcp`) ?? [])]
      for (const step of steps) assert.deepEqual(tokens(step.es), tokens(step.en), `${client.id} ${mode}: ${step.es}`)
    }
  }
  assert.equal(localText(connectClient("cursor").name, "es"), "Cursor")
  assert.equal(localText(connectClient("other").name, "es"), "Otros clientes MCP")
})

test("the Cloud steps say where to approve without pointing at this page: a local console pointed at Cloud is not where approval happens", () => {
  for (const client of CONNECT_CLIENTS) {
    for (const step of connectGuide(client, { apiUrl: API, mode: "cloud" }).steps) {
      assert.doesNotMatch(step.en, /\bhere\b/iu, `${client.id}: ${step.en}`)
      assert.doesNotMatch(step.zh, /这里/u, `${client.id}: ${step.zh}`)
      assert.doesNotMatch(step.es, /\baquí\b/iu, `${client.id}: ${step.es}`)
    }
  }
  for (const id of ["claude", "chatgpt", "cursor", "vscode", "other"] as const) {
    const steps = connectGuide(connectClient(id), { apiUrl: API, mode: "cloud" }).steps
    assert.ok(steps.some((step) => /approve (?:on the Mirabase page|in the browser) that opens/u.test(step.en)), `${id} says where to approve`)
    assert.ok(steps.some((step) => /在打开的(?: Mirabase 页面上|浏览器里)批准/u.test(step.zh)), `${id} 说在哪批准`)
    assert.ok(steps.some((step) => /aprueba en (?:la página de Mirabase|el navegador) que se abre/iu.test(step.es)), `${id}: dónde aprobar`)
  }
})

test("the Claude Code command adds the server for the user, not for one project", () => {
  const command = connectGuide(connectClient("claude-code"), { apiUrl: API, mode: "cloud" }).command
  assert.ok(command?.includes("--scope user"))
  assert.ok(hasItem(argsOf(command), "https://api.mirabase.io/mcp"))
  assert.ok(!command?.includes("Bearer"), "Cloud signs in; no key in the command")
  const selfHosted = connectGuide(connectClient("claude-code"), { apiUrl: "http://127.0.0.1:4379", mode: "self-hosted" }).command
  assert.ok(selfHosted?.includes("--scope user"))
  assert.ok(selfHosted?.includes("$AGENT_KEY"))
})

test("the Cursor and VS Code install links carry exactly the Cloud address and no key", () => {
  const cursor = new URL(cursorInstallLink(API))
  assert.equal(cursor.searchParams.get("name"), "mirabase")
  assert.deepEqual(JSON.parse(atob(cursor.searchParams.get("config") ?? "")), { url: "https://api.mirabase.io/mcp" })
  const vscode = new URL(vscodeInstallLink(API))
  assert.deepEqual(JSON.parse(vscode.searchParams.get("config") ?? ""), { type: "http", url: "https://api.mirabase.io/mcp" })
  assert.equal(connectGuide(connectClient("cursor"), { apiUrl: API, mode: "cloud" }).link?.href, cursorInstallLink(API))
  assert.equal(connectGuide(connectClient("cursor"), { apiUrl: API, mode: "self-hosted" }).link, undefined, "the links are keyless: Cloud only")
})

test("the README's Cursor link is the one the table builds", () => {
  const readme = readFileSync(new URL("../../../README.md", import.meta.url), "utf8")
  assert.ok(hasItem(linksOf(readme), cursorInstallLink(API)))
})

test("the addresses: one per host and mode, a trailing slash is not doubled", () => {
  assert.equal(mcpAddress(`${API}/`), "https://api.mirabase.io/mcp")
  assert.equal(connectGuide(connectClient("claude"), { apiUrl: API, mode: "cloud" }).url, "https://api.mirabase.io/mcp")
  assert.equal(connectGuide(connectClient("claude"), { apiUrl: API, mode: "self-hosted" }).url, "https://api.mirabase.io/mcp/lean")
})

test("auth is said per host: ChatGPT signs in on Cloud and cannot reach a self-hosted engine; Codex signs in with codex mcp login", () => {
  assert.equal(connectClient("chatgpt").auth.cloud, "oauth")
  assert.equal(connectClient("chatgpt").auth["self-hosted"], "unsupported")
  assert.equal(connectClient("codex").auth.cloud, "oauth")
  assert.deepEqual(connectGuide(connectClient("codex"), { apiUrl: API, mode: "cloud" }).command?.split("\n"), [
    "codex mcp add mirabase --url https://api.mirabase.io/mcp",
    "codex mcp login mirabase",
  ])
  assert.ok(connectClient("chatgpt").requirements.some((item) => /not on every/u.test(item.en)))
})

test("a ?connect value names a tile, or none", () => {
  assert.equal(parseConnectClient("claude-code"), "claude-code")
  assert.equal(parseConnectClient("pick"), undefined)
  assert.equal(parseConnectClient(null), undefined)
  assert.equal(parseConnectClient("bogus"), undefined)
})

test("no tile claims a comparison with the vendor's pages that a person has not made", () => {
  // `manualCheck` is the list still waiting for that comparison (listed in the release notes); a date is set only after it.
  for (const client of CONNECT_CLIENTS) {
    if (client.manualCheck) assert.equal(client.checkedOn, undefined, `${client.id} has no verified date yet`)
  }
  for (const id of ["other", "api"] as const) assert.equal(connectClient(id).checkedOn, undefined, "not a vendor's page")
  assert.deepEqual(CONNECT_CLIENTS.filter((client) => client.manualCheck).map((client) => client.id), ["claude", "chatgpt", "cursor", "vscode", "codex", "windsurf"])
})

test("no self-hosted command or step puts the deployment's root-key variable into a client", () => {
  for (const client of CONNECT_CLIENTS) {
    const guide = connectGuide(client, { apiUrl: "http://127.0.0.1:4379", mode: "self-hosted" })
    const text = [guide.command ?? "", ...guide.steps.flatMap((step) => [step.en, step.zh])].join("\n")
    assert.ok(!text.includes("MIRABASE_API_KEY"), `${client.id} must use the agent key's own variable`)
  }
  const code = connectGuide(connectClient("claude-code"), { apiUrl: "http://127.0.0.1:4379", mode: "self-hosted" }).command
  assert.ok(code?.includes("$AGENT_KEY"))
  assert.ok(connectGuide(connectClient("codex"), { apiUrl: "http://127.0.0.1:4379", mode: "self-hosted" }).command?.includes("--bearer-token-env-var AGENT_KEY"))
})

test("the chooser in the README and the table in docs/mcp.md carry the keyless links themselves", () => {
  for (const file of ["../../../README.md", "../../../docs/mcp.md"]) {
    const text = readFileSync(new URL(file, import.meta.url), "utf8")
    assert.ok(hasItem(linksOf(text), cursorInstallLink(API)), `${file}: Cursor link`)
    assert.ok(hasItem(linksOf(text), vscodeInstallLink(API)), `${file}: VS Code link`)
  }
})

test("a caller's own address (a chosen toolset) replaces the card's address, the one-click links and the command", () => {
  const own = "https://api.mirabase.io/mcp/toolsets/tls_1"
  for (const mode of ["cloud", "self-hosted"] as const) {
    for (const client of CONNECT_CLIENTS) {
      const guide = connectGuide(client, { apiUrl: API, mode, url: own })
      assert.equal(guide.url, own, `${client.id} ${mode}`)
      if (guide.command !== undefined) {
        assert.ok(hasItem(argsOf(guide.command), own), `${client.id} ${mode}: ${guide.command}`)
        assert.ok(!hasItem(argsOf(guide.command), `${API}/mcp`), `${client.id} ${mode}: no default address left`)
      }
    }
  }
  const cursor = connectGuide(connectClient("cursor"), { apiUrl: API, mode: "cloud", url: own }).link
  assert.ok(cursor)
  assert.deepEqual(JSON.parse(atob(new URL(cursor.href).searchParams.get("config") ?? "")), { url: own })
  const vscode = connectGuide(connectClient("vscode"), { apiUrl: API, mode: "cloud", url: own }).link
  assert.ok(vscode)
  assert.deepEqual(JSON.parse(new URL(vscode.href).searchParams.get("config") ?? ""), { type: "http", url: own })
  assert.equal(connectGuide(connectClient("cursor"), { apiUrl: API, mode: "self-hosted", url: own }).link, undefined, "still keyless: Cloud only")
  // Without one, nothing changes.
  assert.equal(connectGuide(connectClient("cursor"), { apiUrl: API, mode: "cloud" }).link?.href, cursorInstallLink(API))
})

test("the mode follows the engine's address: Mirabase Cloud signs in, any other engine is self-hosted", () => {
  assert.equal(connectModeOf("https://api.mirabase.io"), "cloud")
  assert.equal(connectModeOf("https://api.mirabase.io/"), "cloud")
  assert.equal(connectModeOf("http://127.0.0.1:4010"), "self-hosted")
  assert.equal(connectModeOf("https://mirabase.example.com"), "self-hosted")
  assert.equal(connectModeOf("https://api.mirabase.io.example.com"), "self-hosted")
  assert.equal(connectModeOf("not a url"), "self-hosted")
})

test("every agent client but ChatGPT has the steps for a key the console made; the api tile is not an agent client", () => {
  assert.deepEqual([...AGENT_CLIENT_IDS], CONNECT_CLIENT_IDS.filter((id) => id !== "api"))
  for (const id of AGENT_CLIENT_IDS) {
    const steps = connectClient(id).keySteps?.("https://api.mirabase.io/mcp")
    if (id === "chatgpt") {
      assert.equal(steps, undefined)
      continue
    }
    assert.ok(steps !== undefined && steps.length > 0, id)
    for (const step of steps) {
      assert.ok(step.en !== "" && step.zh !== "", id)
      // The key exists by then: no step sends the person to make one.
      assert.doesNotMatch(step.en, /Make an agent key/u, id)
    }
  }
})

test("Windsurf names the address serverUrl and signs in on Cloud", () => {
  const windsurf = connectClient("windsurf")
  assert.equal(windsurf.auth.cloud, "oauth")
  assert.ok(windsurf.steps("https://api.mirabase.io/mcp", "cloud").some((step) => step.en.includes('"serverUrl": "https://api.mirabase.io/mcp"')))
})

test("a client is known by the name its product gives itself in MCP; a name more than one product uses is not", () => {
  const names: Readonly<Record<string, string | undefined>> = {
    "codex-mcp-client": "codex", codex: "codex", "cursor-vscode": "cursor", cursor: "cursor", "claude-code": "claude-code", "Claude Code": "claude-code",
    "claude-ai": "claude", "claude-desktop": "claude", "visual-studio-code": "vscode", "visual-studio-code-insiders": "vscode", windsurf: "windsurf",
    "openai-mcp": undefined, "github-copilot": undefined, "claude-agent-sdk": undefined, "claude-code-router": undefined, codex_cli_rs: "codex", cursory: undefined, zed: undefined, other: undefined, mcp: undefined, "": undefined,
  }
  for (const [name, client] of Object.entries(names)) assert.equal(clientOfName(name), client, name)
})
