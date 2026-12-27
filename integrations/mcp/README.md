# @mirabase/mcp

[Website](https://mirabase.io) · [Documentation](https://mirabase.io/developers/agents) · [Console](https://console.mirabase.io) · [GitHub](https://github.com/mirabase/mirabase) ·
[Example: MCP setup and prompts](../../examples/mcp-setup/) · [Use case: coding agent memory](https://mirabase.io/use-cases/coding-agent-memory)

[Mirabase](https://mirabase.io) gives your agents precise context. It is the Agentic Dropbox: files in, context out.
Agents and people share one Space of versioned files, searchable knowledge and long-term memory. Search results, answers
and extracted memories name the source they came from.

This package connects your agent hosts to the Mirabase MCP server. `npx @mirabase/mcp install` finds the applications on
your computer and lets each one sign in with OAuth or use an API key; there are also one-click install links and
copy-paste configs for Claude Code, Codex, Cursor, Devin Desktop (formerly Windsurf), VS Code, Claude Desktop, DeepSeek
Harness (`dsh`), Gemini CLI, goose, Cline and Zed. Once connected, an agent can save notes, files and memories in your
Spaces and find them again in a later session, or from another application, with their source.

**What you need.** An account on the [console](https://console.mirabase.io) (sign in with GitHub or a code sent to your
email; the free plan needs no card), or [your own engine](https://mirabase.io/developers/self-hosting) and a key it issued.

Status: `0.12.0`, released with the SDKs under the same version. Apache-2.0.

## Install into the hosts on this machine

```sh
npx @mirabase/mcp install          # Node.js 22 or newer
```

In a terminal the installer asks, in this order:

1. **Which applications to connect.** The ones found on this computer are selected; enter numbers (`1,3`), names or
   `all` to change the selection.
2. **How they sign in** (Mirabase Cloud, or another server that offers MCP sign-in):
   - **Sign in with OAuth (browser).** Each entry is the address alone, with no key and no header. Each application
     signs in on its own; the browser opens the Mirabase console, where you choose the Spaces and the permissions for
     that agent and approve. The installer then prints where each application starts the sign-in, and offers to run
     `codex mcp login mirabase` for Codex.
   - **Use an API key.** The key comes from `MIRABASE_API_KEY` (`--key-env` names another variable, and makes this the
     default answer) or is typed with the input hidden. It is checked with `GET /v2/whoami` on the server before
     anything is written, and the installer shows the key's name, prefix and Spaces, never the key. By default each
     entry names the variable and no file holds the key; writing the key itself into each application's configuration
     file is a separate choice, made after a warning that the files then hold it in plain text. A self-hosted engine
     accepts keys only, so the installer does not offer sign-in there.
3. **What to do with an entry that is already there**: replace it or keep it, per application.

It then shows the plan, asks once before writing, and for Claude Code offers to run `claude mcp add` (and
`claude mcp remove` first when an older entry is in the way).

| Application | Sign in with OAuth | API key |
| --- | --- | --- |
| Claude Code | `claude mcp add --transport http --scope user mirabase <url>`; then `/mcp`, select `mirabase`, Authenticate | the same command with `--header "Authorization: Bearer $MIRABASE_API_KEY"` (Claude Code keeps the key in `~/.claude.json`; while the command runs, other users of the computer can see the key in the process list) |
| Codex | `url` in `~/.codex/config.toml`; then `codex mcp login mirabase` (Codex 0.136 or newer) | `url` and `bearer_token_env_var` |
| Cursor | `url` in `~/.cursor/mcp.json`; then Customize, MCPs, Sign In | `url` and an `Authorization` header with `${env:MIRABASE_AUTH}`, a copy of the variable (see below) |
| Devin Desktop (formerly Windsurf) | `url` in `~/.config/devin/mcp_config.json`; then Customize, MCPs, This computer, Authenticate | `url` and an `Authorization` header with `${env:MIRABASE_API_KEY}` |
| VS Code | `type` and `url` in `~/.copilot/mcp-config.json`; then Chat: Open Customizations, MCP Servers, Authenticate | `type`, `url` and an `Authorization` header with `${MIRABASE_API_KEY}` (VS Code 1.142 or newer) |
| Claude Desktop, claude.ai | a custom connector with the address ([claude.ai/customize/connectors](https://claude.ai/customize/connectors)); the config file is not changed | `mcp-remote` in `claude_desktop_config.json`, with a placeholder to replace |
| ChatGPT | a custom MCP server at [chatgpt.com/plugins](https://chatgpt.com/plugins), with the address and OAuth | not supported (it sends no key) |
| DeepSeek Harness | not set up by the installer | the entry in `~/.dsh/cordis.patch.yml` |
| Gemini CLI | `httpUrl` with `"oauth": { "enabled": true }`, or `/mcp auth mirabase` | `httpUrl` and an `Authorization` header with `$AGENT_KEY` |

**Several agents.** With sign-in, each application signs in on its own and the console lists each connection under
Agents, with its Spaces and permissions; revoking one leaves the others. With keys, give each agent its own
key and run the installer once per application with its own variable:

```sh
npx @mirabase/mcp install --hosts claude-code --auth key --key-env CLAUDE_MIRABASE_KEY
npx @mirabase/mcp install --hosts cursor --auth key --key-env CURSOR_MIRABASE_AUTH
```

For Codex sessions in separate Git worktrees, see [Share a Space across Paradev workspaces](../../docs/mcp.md#paradev).

**Without a terminal**, or with `--yes`, it asks nothing and takes the flags:

| Flag | Meaning |
| --- | --- |
| `--auth oauth` | Sign in through the browser; no key is written. Refused for a server that does not offer sign-in, and when the installer can set up the chosen applications with a key only (DeepSeek Harness). |
| `--auth key` | Entries name the key's variable; the key in it is checked first. A refused key, or an empty variable, stops the installer with nothing written and exit status 1; `--no-verify` skips the check and writes the entries for a key set later. |
| `--write-key` | With `--auth key`: write the key itself into the configuration files (plain text). Never into project files. |
| `--hosts a,b` | The applications to connect (`--host <name>` repeats). Default: the ones found. `devin-desktop` is another name for `windsurf`. |
| `--keep-existing` | Keep an entry of the same name that is already there instead of replacing it. |
| `--yes` | Write without asking. Without a terminal, nothing is written unless it is given. |
| `--dry-run` | Show the plan and write nothing. |

Without `--auth` it writes entries that name the key's variable and makes no network request; it says how to choose.

```sh
npx @mirabase/mcp install --auth oauth --hosts claude-code,cursor --yes
MIRABASE_API_KEY=... npx @mirabase/mcp install --auth key --hosts codex --yes
```

For Claude Code this prints the `claude mcp add` command and does not run it: run it yourself.

From this checkout (Node.js 24 and pnpm; `integrations/` is a pnpm workspace of its own, and this installs only what
this package needs):

```sh
cd integrations
pnpm install --filter "@mirabase/mcp..."
pnpm --filter @mirabase/mcp build
cd ..
node integrations/mcp/dist/cli.js install
```

- It looks for each host's config folder under your home directory and adds a `mirabase` entry to the ones you
  choose. `--project` writes the repository files (`.mcp.json` for Claude Code and VS Code, `.cursor/mcp.json`,
  `.codex/config.toml`, `.devin/mcp_config.json`) in the current directory instead; they never hold a key.
- The only network requests are the key check (`/v2/whoami`) and, for a server other than Mirabase Cloud, the
  question whether it offers sign-in (its protected resource metadata). Only the `mirabase` entry is touched; when it is
  replaced, settings you added to it are only in the backup. A file it changes is first copied to
  `<file>.mirabase-backup`, readable by its owner only; a file it cannot read as plain JSON is left alone and the
  snippet to add by hand is printed (with the variable, never the key). Running it again changes nothing.
- Claude Code keeps its user-level servers in a state file it rewrites itself, so the installer reads that file
  only to see whether an entry is there, and runs or prints the `claude mcp` command (or use `--project`).
- Cursor's Agents Window on macOS and Linux does not pass a variable to MCP servers when its name ends in `_KEY`,
  `_TOKEN` or `_SECRET`, and the server then answers `401` ([Cursor's answer](https://forum.cursor.com/t/env-name-in-mcp-json-is-not-resolved-when-name-ends-in-token-or-key/179948/7)).
  So Cursor's entry names `MIRABASE_AUTH`, and the installer prints the line to add to your shell profile:
  `export MIRABASE_AUTH="$MIRABASE_API_KEY"`. A name you give with `--key-env` is kept, with a warning when it has
  such an ending. When an earlier version wrote an entry for the same address, running the installer again changes only
  the variable's name in it; your other settings stay. A `mirabase` entry that does not look like the installer's, such
  as one that starts a command, is left alone, and the entry to add by hand is printed. Cursor
  [announced a fix for 3.37](https://forum.cursor.com/t/env-name-in-mcp-json-is-not-resolved-when-name-ends-in-token-or-key/179948/9);
  we have not seen it yet.
- VS Code's entry goes into `~/.copilot/mcp-config.json` (`$COPILOT_HOME`), a file its default agent reads itself;
  GitHub Copilot CLI reads it too. A `mirabase` entry in the user's `mcp.json` or `.vscode/mcp.json`, where earlier
  versions of the installer wrote it, is removed there. For VS Code 1.141 or older, see [hosts/vscode](hosts/vscode/).
- Devin Desktop reads `~/.config/devin/mcp_config.json`, and Windsurf before it `~/.codeium/windsurf/mcp_config.json`.
  The installer writes the first if Devin Desktop has run on this computer, and the second if its folder is there; with
  neither, the first. A key for the same server that you wrote into one of them by hand is kept.
- Claude Desktop on Windows keeps its file in a new folder since November 2026. When the installer finds that folder it
  prints the entry, and you add it to the file the application opens with Edit config.
- DeepSeek Harness has no config file per project: the installer adds the entry to `~/.dsh/cordis.patch.yml`
  (`$DSH_HOME`), the patch layer every dsh profile reads, between two marker comments; running it again replaces only
  that block. A file it cannot extend safely (not a YAML list of patches, or a `mirabase` entry added by hand) is left
  alone and the item to add is printed.
- `--tools full` points at every tool, named `mira.*` (`/mcp` with a key, `/mcp/full` with sign-in), instead of
  `/mcp/lean`; `--api-url`, or `MIRABASE_API_URL` in the environment, names another server and `--key-env` the variable
  that holds the key. The address is printed before a key is checked or anything is written.

**For a self-hosted server**, pass its address, the variable that holds the agent's key, and the full tool list (the
one the documentation and the plugin's skills name). The starter and every server run from the image listen on
`http://127.0.0.1:4010`; the source stack on `http://127.0.0.1:4379`:

```sh
node integrations/mcp/dist/cli.js install --api-url http://127.0.0.1:4010 --key-env AGENT_KEY --tools full
```

Issue that key first ([docs/mcp.md](../../docs/mcp.md#give-the-agent-its-own-key), or `./scripts/self-host.sh agent`
in the server's checkout): a self-hosted server has no OAuth sign-in, so every host connects to it with a key in the
`Authorization` header. Mirabase Cloud also lets a host that supports MCP sign-in connect without a key
([docs/mcp.md](../../docs/mcp.md#sign-in-on-mirabase-cloud)).

For Cursor, that command writes an entry that names `AGENT_KEY`, and prints a warning. Add
`export AGENT_AUTH="$AGENT_KEY"` to your shell profile, below the line that sets `AGENT_KEY`, open a new shell, and run it
once more with `--hosts cursor --key-env AGENT_AUTH`. Cursor's entry then names `AGENT_AUTH`, also after you run the first
command again.

## Copy-paste configs

One folder per host under [`hosts/`](hosts/), each with a short README. A test keeps the files in step with the code
and sends each one's handshake to a stand-in MCP server.

No link or snippet contains a key: each names an environment variable that holds the agent's key (Claude Desktop takes a
placeholder you replace), so they can be published as they are. The files under `hosts/` and the documentation name it
`AGENT_KEY`, so that a shell where the root key is loaded as `MIRABASE_API_KEY` does not hand that key to an agent. The
installer and the functions below default to `MIRABASE_API_KEY`; pass `--key-env AGENT_KEY` (`keyEnv: "AGENT_KEY"` in
code) to match. For Cursor, both name a copy of the variable instead: `AGENT_AUTH` and `MIRABASE_AUTH`.

| Host | Files | What you need | Checked against |
| --- | --- | --- | --- |
| [Claude Code](hosts/claude-code/) | `add.sh`, `.mcp.json` | Claude Code | code.claude.com/docs/en/mcp |
| [Codex](hosts/codex/) | `add.sh`, `config.toml` | Codex CLI with `codex mcp add --url` | Codex configuration reference; `codex mcp list` (codex-cli 0.166.0) reads the file |
| [Cursor](hosts/cursor/) | `install-link.txt`, `mcp.json` | Cursor, with the key variable and its copy in your shell profile | cursor.com/docs/mcp and /install-links |
| [Devin Desktop (formerly Windsurf)](hosts/windsurf/) | `mcp_config.json` | Devin Desktop, started from a shell that has the key variable | Devin's MCP configuration documentation |
| [VS Code](hosts/vscode/) | `.mcp.json` | VS Code 1.142 or newer, with the key variable in your shell profile | VS Code MCP configuration reference, and VS Code's source at 1.149.1 |
| [DeepSeek Harness](hosts/deepseek-harness/) (since 0.11.5) | `mirabase.cordis.yml` | DeepSeek Harness (`dsh`), started from a shell that has the key variable (or with it in `~/.dsh/.env`) | dsh's MCP client README and memory-server guide, plus `dsh --dump-config` and a headless session on the [tested dsh version](../../docs/mcp.md#deepseek-harness) |
| [Gemini CLI](hosts/gemini-cli/) | `settings.json` | Gemini CLI, started from a shell that has the key variable | Gemini CLI MCP server and configuration documentation |
| [goose](hosts/goose/) | `config.yaml` | goose, started from a shell that has the key variable | goose configuration documentation, and a session on goose 1.64.0 |
| [Cline](hosts/cline/) | `cline_mcp_settings.json` | Cline in the editor, started from a shell that has the key variable, or the `cline` CLI with the key itself in its settings file | Cline MCP documentation |
| [Zed](hosts/zed/) | `settings.json` | Zed, with the agent's key in your own settings file (Zed does not expand variables in headers) | Zed's Model Context Protocol documentation, and a session on Zed 1.33.0 |
| [Claude Desktop](hosts/claude-desktop/) | `claude_desktop_config.json` | Claude Desktop, and Node.js for `npx`, which downloads `mcp-remote` from npm on first start | the `mcp-remote` README (pinned to 0.16.6) |
| Claude on the web ([claude.ai](https://claude.ai/customize/connectors)) | None: add a custom connector with the address; sign in on Mirabase Cloud, or use the key for a self-hosted server ([docs/mcp.md](../../docs/mcp.md#hosted-chat-apps)) | Mirabase Cloud, or a server on a public `https` address: the connector connects from Anthropic's servers | claude.com/docs/connectors/custom/add-unlisted (read, not yet tried end to end) |

The installer itself needs Node.js 22 or newer; building it from this checkout needs Node.js 24 and pnpm. The files
under `hosts/` point at Mirabase Cloud; each README says how to point them at a self-hosted server.

Formats were read on 2026-11-17 (Cursor links), 2026-11-26 (Claude Code, Codex, Claude Desktop), 2026-12-14 (DeepSeek
Harness), 2026-12-18 (Gemini CLI), 2026-12-22 (Cursor, Devin Desktop, VS Code, goose, Zed) and 2026-12-23 (Cline).

**Lean by default.** The configs use `https://api.mirabase.io/mcp/lean`: a short list of tools for memory and files,
which costs an agent the fewest tokens per turn. Its six tools have their own names (`mira_search`, `mira_read`,
`mira_save`, `mira_forget`, `mira_list_spaces`, `mira_history`). `/mcp` is the full list (branches, proposals, cited
answers, more), named `mira.*`: the names the documentation, the plugin's skills and its Codex section use, so pass
`--tools full` when you follow those. `/mcp?toolsets=core,history` lists chosen groups. Before 2026-11-26 this package generated `/mcp`; configs that
point there keep working.

## In code

```ts
import { installAssets, oauthInstallAssets } from "@mirabase/mcp";

const assets = installAssets();                        // or { tools: "full" }, { apiUrl: "http://127.0.0.1:4010" }
console.log(assets.cursor.link);                       // cursor://anysphere.cursor-deeplink/mcp/install?...
console.log(assets.vscode.config);                     // for .mcp.json or ~/.copilot/mcp-config.json
console.log(assets.claudeCode.command);                // claude mcp add --transport http mirabase ...
console.log(assets.codex.configToml);                  // [mcp_servers.mirabase] ...
console.log(assets.deepseekHarness.patch);            // a Cordis patch: - insert: [@deepseek-ai/dsh-mcp-client]

const signIn = oauthInstallAssets();                   // the same without a key, for sign-in with OAuth
console.log(signIn.cursor.config);                     // { mcpServers: { mirabase: { url: "https://api.mirabase.io/mcp/lean" } } }
console.log(signIn.vscode.link);                       // vscode:mcp/install?...
console.log(signIn.codex.configToml);                  // url; then `codex mcp login mirabase`
console.log(signIn.connector.claude);                  // the steps for a custom connector in Claude
```

`mirabase-mcp links` prints the same as JSON (`--auth oauth` for the sign-in set), and `mirabase-mcp write-configs
<dir>` writes the `hosts/` files (`--hosts a,b` for some of the hosts).

Notes:

- A web page can link `vscode:` and `cursor://` URLs directly, and this package generates those. GitHub Markdown does
  not render `vscode:` links, so [docs/mcp.md](../../docs/mcp.md#pick-your-ai-tool) and the console link VS Code's
  redirect page instead, `https://insiders.vscode.dev/redirect/mcp/install?name=mirabase&config=<URL-encoded JSON>`,
  which opens the same install in VS Code. That page is not described in VS Code's docs, so this package does not
  generate it.
- VS Code's install link and `code --add-mcp` write into the user's `mcp.json`. Its default agent does not load an entry
  from there that names a variable, and none that asks for the key. Use them for sign-in, and `vscode.config` with a key.
  VS Code may offer to move such an entry to `~/.copilot/mcp-config.json`, where the installer writes it.
- Claude Desktop's config file starts local programs only, so the entry runs `mcp-remote`, which forwards the header.
- The user's `mcp.json` of VS Code, from which the installer takes out an earlier entry (`<config>/Code/User/mcp.json`),
  is the file that the "MCP: Open User Configuration" command opens; VS Code's docs name the command, not the path.

## Test

```sh
pnpm --dir integrations --filter @mirabase/mcp test
```
