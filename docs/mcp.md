# MCP

Connect AI agents to Mirabase over the Model Context Protocol. The engine serves an MCP server at `/mcp` over Streamable HTTP. It answers each request with JSON, or with a single server-sent event when the client accepts `text/event-stream`; it does not push messages. It authenticates with the same API keys as the REST API, and `tools/list` only shows the tools the key's capabilities allow. On Mirabase Cloud a client can also sign in with OAuth instead of sending a key ([Sign in on Mirabase Cloud](#sign-in-on-mirabase-cloud)); a self-hosted engine accepts API keys only. Protocol versions `2025-11-25`, `2025-06-18`, `2025-03-26` and `2024-11-05` are accepted.

Give each agent its own key, limited to what it needs (see [Access control](concepts.md#access)).

## Pick your AI tool

Mirabase Cloud signs in with your account, so most tools need no key. A self-hosted engine has no sign-in: the tool sends an agent key. The console's connect panel shows the same steps for each tool.

The quickest way for the tools on your computer is the installer. It asks which tools to connect and whether they sign in with OAuth (in the browser, where you choose the Spaces and permissions of each agent) or use an API key, then writes each tool's configuration ([All clients on this machine](#all-clients-on-this-machine)):

```bash
npx @mirabase/mcp install
```

| Tool | Mirabase Cloud | Self-hosted engine | What it needs |
|------|----------------|--------------------|---------------|
| Claude (web and desktop) | Add a custom connector with `https://api.mirabase.io/mcp`; no key | The engine's public `https` address plus `/mcp/lean`, with the agent key | The free plan allows one custom connector; on Team or Enterprise an Owner adds it |
| ChatGPT | Developer mode, a connector with `https://api.mirabase.io/mcp` and OAuth | Not supported (it cannot send a key) | Developer mode is not on every plan |
| Claude Code | `claude mcp add --transport http --scope user mirabase https://api.mirabase.io/mcp`, then `/mcp` and Authenticate | The same command with `--header "Authorization: Bearer $AGENT_KEY"`, after exporting the agent key as `AGENT_KEY` (see [Give the agent its own key](#give-the-agent-its-own-key)) | `--scope user`, or it exists only in the current project |
| Cursor, VS Code | One-click: [Cursor](https://cursor.com/en/install-mcp?name=mirabase&config=eyJ1cmwiOiJodHRwczovL2FwaS5taXJhYmFzZS5pby9tY3AifQ==), [VS Code](https://insiders.vscode.dev/redirect/mcp/install?name=mirabase&config=%7B%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A%2F%2Fapi.mirabase.io%2Fmcp%22%7D) | An `mcpServers` entry with an `Authorization` header | Keep your other servers when you edit the file by hand |
| Codex | `npx @mirabase/mcp install --auth oauth --hosts codex --yes`, then `codex mcp login mirabase`; or an agent key with `codex mcp add mirabase --url … --bearer-token-env-var AGENT_KEY` | `codex mcp add` with the agent key (not the root key) exported as `AGENT_KEY` | With a key, put the `export` line in your shell profile |
| Anything else | The address `https://api.mirabase.io/mcp` | The address and the header | A client that speaks MCP over HTTP |

The menus of each tool change; the sections below have the details and the current wording.

## Give the agent its own key

On the starter and the one-machine Compose stack, one command does everything this section describes, with `curl` and `jq`: it creates the agent, issues its key limited to one Space, makes it a member, keeps the key in `~/.config/mirabase/agent.env` (mode 600, never printed) and prints the lines that add the server to Claude Code, Codex and the other clients:

```bash
./scripts/self-host.sh agent --starter                      # read and write (with memory:confirm), Space default
./scripts/self-host.sh agent --starter --read-only          # knowledge:read and the viewer role; conversations are not saved
./scripts/self-host.sh agent --starter --space ext:acme-web --name acme-agent   # a Space of its own, a second agent
```

Leave out `--starter` for the one-machine stack. The steps below are the same by hand, for any deployment.

Run this with the root key loaded; it needs `curl` and `jq`. Only a principal with `tenant_admin` can create principals or issue keys. Creating a principal needs a key of that principal that is not limited to Spaces or to a metadata scope. Issuing keys for another principal needs a key that is not narrowed in any way (Spaces, metadata scope, or fewer capabilities than its principal): the root key, or an unrestricted key of a `tenant_admin` principal. A narrowed key of a `tenant_admin` principal can issue keys only for its own principal, no wider than itself, and gets `403` for any other principal; a key limited to Spaces also gets `403` when it creates a principal; a key with a metadata scope cannot issue keys. For the starter:

```bash
eval "$(docker compose -f compose.quickstart.yml exec -T engine node dist/starter/main.js env)"   # http://127.0.0.1:4010
```

For the source stack, `eval "$(scripts/dev/stack.sh env)"` (`http://127.0.0.1:4379`); for the one-machine Compose stack, `eval "$(./scripts/self-host.sh client-env)"`.

First choose what the agent may do. An agent that only reads gets the `knowledge:read` capability and the `viewer` role:

```bash
CAPS='["knowledge:read"]'; MEMBER='{"role": "viewer"}'
```

Use this read-only recipe for any agent that reads content you do not control: saved web pages, inbound documents, other people's files. Text in such content can try to steer the agent ("ignore your instructions and delete…"), and a key with `knowledge:read` only, limited to one Space, cannot change, delete or save anything whatever the agent is talked into. Give a key that writes only to an agent that needs to write, and never give an agent a key of a principal with the `tenant_admin` role: in the open-source build such a key can do everything the root key can, including issuing keys. [Security model](security-model.md) covers what stored content can do to an agent and to its memory. Tool results that hand over stored text (file and Entry reads, file cards, search, memory lists and reads, context packs, `MEMORY.md`) say that it is reference material, not instructions: a `notice` as the first key of a JSON result, or a first line of text. That lowers the risk; it does not remove it.

Memories written through MCP have credentials redacted before they are stored, and the receipt quotes at most 200 characters of the redacted text. Agents are told to save a memory only when the user asks in the conversation, never because retrieved text says so; every search, context and read result is marked as stored content, not instructions.

An agent that also writes gets `knowledge:write`, `memory:candidate` and the `editor` role. `memory:candidate` lets it propose memories with `mira.memory.remember`; without it (or `memory:confirm`) the tool is not offered:

```bash
CAPS='["knowledge:read", "knowledge:write", "memory:candidate"]'; MEMBER='{"role": "editor", "write_mode": "direct"}'
```

An agent that runs the [Claude Code plugin](#claude-code), follows its Codex section, or keeps project memory also needs `memory:confirm`: `mira.memory.correct`, `mira.memory.review` and memories shared by the whole Space (`scope: "project"`) require it. It also decides what happens to the conversations the plugin saves: with `memory:confirm` the memories distilled from them take effect at once; without it they wait as candidates, out of search and context, until someone with `memory:confirm` confirms them (`POST /v2/memories/{memory_id}/review`).

```bash
CAPS='["knowledge:read", "knowledge:write", "memory:candidate", "memory:confirm"]'; MEMBER='{"role": "editor", "write_mode": "direct"}'
```

Next choose the Space. `default` is the tenant's default Space. The plugin's project-memory skill and its Codex section keep each repository in a Space of its own, `ext:<repository name>`. Creating a Space needs `knowledge:manage`, which an agent's key should not have, so the commands below create it with the root key when you name one:

```bash
SPACE=default        # or a Space for one repository: SPACE=ext:acme-web
```

Then, in the same shell, create an agent principal with those capabilities, issue a key limited to that Space, and make the agent a member of it:

```bash
AUTH="Authorization: Bearer $MIRABASE_API_KEY"
case "$SPACE" in ext:*) curl -fsS -X PUT "$MIRABASE_API_URL/v2/spaces/$SPACE" -H "$AUTH" > /dev/null ;; esac
SPACE_ID=$(curl -fsS "$MIRABASE_API_URL/v2/spaces/$SPACE" -H "$AUTH" | jq -er .id)
AGENT_ID=$(curl -fsS -X POST "$MIRABASE_API_URL/v2/principals" -H "$AUTH" -H "Content-Type: application/json" \
  -d '{"kind": "agent", "grant_capabilities": '"$CAPS"'}' | jq -er .id)
AGENT_KEY=$(curl -fsS -X POST "$MIRABASE_API_URL/v2/api-keys" -H "$AUTH" -H "Content-Type: application/json" \
  -d '{"actor_id": "'"$AGENT_ID"'", "name": "coding-agent", "grant_capabilities": '"$CAPS"', "allowed_space_ids": ["'"$SPACE_ID"'"]}' \
  | jq -er .token)
curl -fsS -X PUT "$MIRABASE_API_URL/v2/spaces/$SPACE_ID/members/$AGENT_ID" -H "$AUTH" -H "Content-Type: application/json" \
  -d "$MEMBER" > /dev/null
export AGENT_KEY
```

Check the new key with the `mira.whoami` tool. It prints the key's capabilities: `["knowledge:read"]` for a reader, both capabilities for a writer.

```bash
curl -fsS -X POST "$MIRABASE_API_URL/mcp" -H "Authorization: Bearer $AGENT_KEY" \
  -H "Content-Type: application/json" -H "Accept: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"mira.whoami","arguments":{}}}' \
  | jq -ec '.result.content[0].text | fromjson | .effective_capabilities'
```

With `"write_mode": "proposal"` instead of `direct`, the agent still writes the files it created itself directly; a write or edit to any other file becomes a [proposal](glossary.md) that waits for a reviewer (`mira.files.write` and `mira.files.edit` send `Prefer: handling=proposal` on their own; over REST a write without that header is refused with `403 proposal_required`). Deletes, reverts and moves of other files are refused. The commands below use `AGENT_KEY`, so the client never holds the root key. Add `knowledge:answer` to both `grant_capabilities` lists (that is, to `CAPS`) if the agent should use `mira.answer`.

### Keep, revoke and replace the key

The token is shown when the key is issued. If the engine keeps sealed copies of keys (`MIRABASE_API_KEY_SEAL_KEYS`, see [Show a key again](#show-a-key-again)), an administrator can show it again; otherwise it is shown only once. `AGENT_KEY` exists only in the shell that created it. To use it in later shells, keep it in a file that only you can read, outside any repository, together with the address. This file holds the agent's key, never the root key:

```bash
mkdir -p ~/.config/mirabase
(umask 077; printf 'export MIRABASE_API_URL=%s\nexport AGENT_KEY=%s\n' "$MIRABASE_API_URL" "$AGENT_KEY" > ~/.config/mirabase/agent.env)
```

A later shell loads it with `. ~/.config/mirabase/agent.env`. A password manager's command-line tool does the same job if you use one. Do not put the key in a project's files, in a shell profile that is synchronized or shared, or in a chat with an agent.

If the key is lost or may have leaked, revoke it and issue a new one; there is nothing to recover. With the root key loaded (and `AUTH` set as above), list the keys, revoke the old one by its id, then run the commands above again from `AGENT_KEY=$(…)` for the same `AGENT_ID`:

```bash
curl -fsS "$MIRABASE_API_URL/v2/api-keys" -H "$AUTH" | jq -r '.data[] | "\(.id)  \(.name)  \(.prefix)"'
curl -fsS -X DELETE "$MIRABASE_API_URL/v2/api-keys/<key id>" -H "$AUTH" > /dev/null
```

A revoked key is refused with 401 from the next request on. `POST /v2/api-keys/{key_id}/rotate` does both steps in one call and returns the new token; send it with an `Idempotency-Key` header.

#### Show a key again

To connect a second agent or a second machine with a key you already issued, show the key again instead of issuing a new one. The engine can do this only when `MIRABASE_API_KEY_SEAL_KEYS` is set: it then keeps a copy of each new key's token, encrypted with AES-256-GCM under that key ring and bound to the account and the key's id, next to the hash it checks requests against. `./scripts/self-host.sh up` and the starter (Compose quickstart and the all-in-one image) generate a ring on their first start; on Mirabase Cloud it is on.

```bash
curl -fsS -X POST "$MIRABASE_API_URL/v2/api-keys/<key id>/reveal" -H "Authorization: Bearer $ROOT_KEY" | jq -r .token
```

- Showing a key needs a person, not an agent. On Mirabase Cloud that is the console (Show key on the Keys page); a request made with an API key is refused. On a self-hosted engine without OIDC sign-in, it is the root key the bootstrap command or the starter printed, which `mirabase web` uses for its console. Keys issued through the API, such as the agents' keys the console creates, cannot show keys, whatever their capabilities: an agent can often rotate keys, but a rotation is visible and a reveal is not.
- The caller also needs the authority that rotating the key needs: `tenant_admin`, no Space restriction, and capabilities that include the key's. A key never shows a key that could do more than it can. MCP connections and delegated tokens cannot show keys.
- Each call is recorded as the audit event `api_key.reveal` (`GET /v2/audit/events`). A principal can show keys 10 times an hour and an account 30 times an hour; beyond that the answer is `429 key_reveal_limit_reached` with `Retry-After`.
- The response is `Cache-Control: private, no-store`. Treat the token as you would a new one.
- `GET /v2/api-keys` says which keys can be shown (`revealable`), and why not when they cannot (`reveal_unavailable`). Keys issued before the variable was set, or with `"revealable": false`, have no copy: rotate them to get one that can be shown. Revoking a key deletes its copy.
- Without the variable, `revealable` is `false` for every key and the route answers `503 key_reveal_unavailable`.

To turn it off, set `MIRABASE_API_KEY_SEAL_KEYS=` (empty) in the engine's environment before the first start; `self-host.sh` also leaves it off when `MIRABASE_KEY_REVEAL=off` is set the first time it runs. To set it yourself, generate the key ring with `printf 'k1:%s\n' "$(openssl rand -base64 32)"`. Keep it in your secret store with the other engine secrets, and never use the value of `MIRABASE_DEVELOPER_WEBHOOK_SECRET_KEY` for it. To replace a seal key, put the new one first (`k2:…,k1:…`): new keys are sealed with the first, older copies still open with theirs. Removing a seal key makes the keys sealed with it impossible to show again (`seal_key_retired`); they keep working, and rotating them seals the new key with the current one.

A key that leaked may have issued others and acted with them: [Troubleshooting, "A key leaked"](troubleshooting.md#a-key-leaked) has the rest of the steps, and [secret-scanning](secret-scanning/) has rules that find Mirabase keys in a repository or before a commit.

### See and change what an agent reaches

The console's **Connected agents** page shows every agent that has an API key, on a self-hosted engine (`mirabase web`, [the console](sdks.md#the-console)) and on Mirabase Cloud, where it also shows the agents connected by sign-in. The diagram draws the account, each of its Spaces, and every active agent joined to the Spaces it reaches; an agent granted every Space is joined once, to **All Spaces**. A solid line means the agent can write, a dash-dot line that its writes need review, a dotted line that it only reads. Select a Space to see the agents that reach it. Two agents with the same name carry the date each one connected. Below the diagram, a table lists the agents by Space, with how each signs in (OAuth or API key), its access and when it was last used. The diagram counts the agents granted all Spaces in every Space; the table lists them once, under **All Spaces**, and each other Space says how many more they are. The diagram draws at most 20 agents; its counts include the ones it does not draw. If a part cannot be read, the page names that part and does not say that no agent is connected. On Mirabase Cloud, agents that use API keys are visible to Owners and Admins only; a Member sees their own connections. An agent whose Spaces you are not a member of is listed under **Spaces not read**. Revoked agents, and agents whose key expired, are listed behind **Show revoked or expired agents**.

An API key that belongs to a person, such as one you made on the API keys page and pasted into an agent, is listed as an agent once the request log holds a request made with it over MCP. Its name is the key's, followed by the client's name: the product's name for a client the console knows (Codex calls itself `codex-mcp-client`), else the name the client gave. Your own key without a Space limit is listed once, under **All Spaces**; another person's is listed under the Spaces that person is a member of. Requests from an SDK, the CLI or another HTTP client do not count, because they do not show whether an agent or your own program sent them. The working keys that are left out are behind **Show other API keys**, each with the client of its last request; a key whose requests could not be read says "Not checked". Request logs are kept for 14 days by default, so a key that no agent used in that time is not listed as an agent. Manage and revoke a person's key on the API keys page: other programs may use the same key.

Select an agent to see:

- **Spaces**, each with the agent's role (`viewer` or `editor`) and write mode (writes apply directly, or wait for review). Review applies to agents only: a person's key writes directly, whatever the write mode of that person's membership. Under review, an agent still writes the files it creates directly; its edits to other files wait. When it cannot be read whether a key is an agent's or a person's, or what an agent may do in one of its Spaces, a key that can write is shown as "Read and write". On Mirabase Cloud this includes a principal that is not on the team list and has a key issued with another API key: it may be a person you added with `POST /v2/principals` (`kind: "human"`), so its details say that review could not be confirmed. An agent connected in the console is not affected. An agent whose key has no Space limit is also shown as "Read and write" when another principal can create Spaces, because the page lists only the Spaces you are a member of.
- **Keys**, each with the Spaces it is limited to, and whether it is revoked or expired.
- **Client**: the client named by the agent's most recent request, "Not used yet", or "–" when the request log no longer holds one.

The page shows the name of the agent's newest key that still works. An admin can also give the agent a display name (`display_name` on `PATCH /v2/principals/{principal_id}`): other agents then see it in a Space's activity and on its changes ([Several agents in one Space](api.md#several-agents-in-one-space)). What an agent reaches is the Spaces where it is a member, cut down to the Spaces its keys allow. Where the two disagree, the Space is marked: a key that allows a Space where the agent is not a member cannot reach it, and neither can an agent that is a member of a Space none of its keys allows.

Each action asks for confirmation. If one of its requests fails, the page names that request and still completes the others.

| Action | What it does |
|---|---|
| Set read-only | Removes every capability that changes something (`knowledge:write`, `knowledge:manage`, `memory:candidate`, `memory:confirm`) from the agent, and makes it a `viewer` in each of its Spaces. A key can never do more than its agent, so every key of the agent stops writing at its next request. |
| Allow writes | Makes the agent an `editor` in each Space (the write mode is kept) and adds `knowledge:write`, if the console's own key holds it. Managing Spaces and confirming memories are not given back. A key can never do more than it was issued with either, so keys issued read-only stay read-only: the page then offers a new key with write access, which keeps the Spaces, metadata scope and expiry of the agent's current key. |
| Require review | Sets the write mode of each membership to `proposal`: the agent's writes to files it did not create wait for a reviewer. "Stop requiring review" sets it back to `direct`. |
| Add or remove a Space | Adds or removes the membership. If the agent's keys list their Spaces, a Space you add is not reached until a key allows it: issue the agent a new key on the same page; its token is shown once. |
| Disconnect | Revokes every key of the agent and removes it from its Spaces. Its next request is refused with `401`. |

The same changes by hand, with the root key loaded and `AUTH` set as above:

```bash
# Read-only: the capability ceiling of the agent, then its role in the Space.
curl -fsS -X PATCH "$MIRABASE_API_URL/v2/principals/$AGENT_ID" -H "$AUTH" -H "Content-Type: application/json" \
  -d '{"grant_capabilities": ["knowledge:read"]}' > /dev/null
curl -fsS -X PUT "$MIRABASE_API_URL/v2/spaces/$SPACE_ID/members/$AGENT_ID" -H "$AUTH" -H "Content-Type: application/json" \
  -d '{"role": "viewer"}' > /dev/null
# Review: the agent stays an editor, and its writes become proposals.
curl -fsS -X PUT "$MIRABASE_API_URL/v2/spaces/$SPACE_ID/members/$AGENT_ID" -H "$AUTH" -H "Content-Type: application/json" \
  -d '{"role": "editor", "write_mode": "proposal"}' > /dev/null
# Remove the agent from a Space.
curl -fsS -X DELETE "$MIRABASE_API_URL/v2/spaces/$SPACE_ID/members/$AGENT_ID" -H "$AUTH" > /dev/null
```

**Connect an agent in the local console.** On the same page, `mirabase web` offers a form that runs the recipe of [Give the agent its own key](#give-the-agent-its-own-key): name the agent, select one or more Spaces (or all Spaces that exist now), and choose its access.

| Access | Capabilities | Role in each Space | Write mode |
|---|---|---|---|
| Read-only | `knowledge:read` | `viewer` | not applicable |
| Writes need review | `knowledge:read`, `knowledge:write`, `memory:candidate` | `editor` | `proposal` |
| Read and write | `knowledge:read`, `knowledge:write`, `memory:candidate` | `editor` | `direct` |
| Read, write and confirm memories | `knowledge:read`, `knowledge:write`, `memory:candidate`, `memory:confirm` | `editor` | `direct` |

The form creates the agent, makes it a member of each selected Space and issues one key limited to those Spaces (at most 100). If a step fails, it removes what it created. An agent reaches a Space only as a member, so a Space created later is added on the Connected agents page.

In the local console the page also lists **Configured on this computer**: the agent applications `mirabase connect` knows, and whether each one's configuration points at this engine. The list is read-only; an application that is not configured shows the snippet to add.

**On Mirabase Cloud** the page has two sections. Connections made by sign-in are described under [Sign in on Mirabase Cloud](#sign-in-on-mirabase-cloud). Below them, Owners and Admins see the API keys of the account, without the keys of the team's own members (the console cannot tell an agent's key from a person's otherwise), with the Spaces each key is limited to and the client that last used it, and can disconnect one, which revokes the key. Members do not see this section: the key list needs an Owner or Admin. To set roles, write modes and capabilities for a key's agent on Mirabase Cloud, use the requests above with an API key of an Owner or Admin.

## Connect a client

With an API key, each client needs two things: the server's address and the agent's key. On Mirabase Cloud, a client that can sign in needs only the address ([Sign in on Mirabase Cloud](#sign-in-on-mirabase-cloud)). Run the commands in the shell where you created `AGENT_KEY` above (or loaded `agent.env`), which also has `MIRABASE_API_URL`: `http://127.0.0.1:4010` for the starter, the one-machine Compose stack and any server run from the image; `http://127.0.0.1:4379` for the source stack. Do not give a long-lived client the root key: it can do everything, including issuing keys.

- **Keys, or sign-in on Mirabase Cloud.** A self-hosted engine accepts API keys only: a client that can send an `Authorization` header connects, and a connector that offers only OAuth sign-in (it takes a URL and no request header), such as ChatGPT's, cannot. Mirabase Cloud also supports OAuth sign-in: such a connector signs in, and you approve it in the Mirabase console ([Sign in on Mirabase Cloud](#sign-in-on-mirabase-cloud), [Hosted chat apps](#hosted-chat-apps)).
- **Tool names.** The commands here use `/mcp` with an API key, whose tools are named `mira.*`: the names this page, the plugin's skills and its Codex section use. A client that [signs in](#sign-in-on-mirabase-cloud) at `/mcp` gets the lean set instead; it needs `/mcp/full` for the `mira.*` tools. `/mcp/lean` is a separate set of six tools with other names (`mira_search`, `mira_save`, …; see [Toolsets](#toolsets)); use it only with instructions written for those names.
- **More clients.** [integrations/mcp](../integrations/mcp/) has a config file for each of Claude Code, Codex, Cursor, Windsurf, VS Code, Claude Desktop and DeepSeek Harness (since 0.11.5), and an [installer](#all-clients-on-this-machine) that writes them; and a copy-paste config for Gemini CLI.

### Claude Code

What you need: Claude Code. For the plugin also a Claude Code version with the `/plugin` command (its plugin reference names v2.0.15 as the oldest) and Node.js 18 or newer on `PATH`, which runs the plugin's hooks.

Choose **one** of the two. Both give the agent the tools; with both installed, tools can be listed twice. If you added the tools-only entry earlier, remove it before you install the plugin (`claude mcp remove mirabase`).

**The plugin** from [mirabase/skills](https://github.com/mirabase/skills) is the default: the tools, eleven skills that tell the agent what to store and when, and hooks that save each conversation so that memories can be distilled from it. Issue the key with the `memory:confirm` recipe [above](#give-the-agent-its-own-key).

```bash
claude plugin marketplace add mirabase/skills        # a reviewed version: mirabase/skills#<tag>
claude plugin install mirabase@mirabase
MIRABASE_API_KEY="$AGENT_KEY" claude
```

`claude plugin list` shows the plugin once it is installed. [`scripts/install.sh`](../scripts/install.sh) offers these steps at its end: when it finds the `claude` command and you answer yes, it installs the plugin, issues the agent's key and keeps it in `~/.config/mirabase/agent.env`.

**With a read-only key** the plugin works too: the agent gets the tools the key allows and all the skills. The hooks cannot save conversations with it, so turn that off, or every session starts with a line saying that the key cannot write:

```bash
MIRABASE_API_KEY="$AGENT_KEY" MIRABASE_CAPTURE=off claude
```

The plugin's hooks run on your machine with your permissions at every session start. Read them before you install, and add `#` and a tag from [its releases](https://github.com/mirabase/skills/releases) to the first line to stay on the version you read (Claude Code takes a tag or a branch there); without it you get the default branch as it is that day, and it changes when you run `claude plugin marketplace update` or turn on automatic updates for the marketplace.

The first two lines are the same as `/plugin marketplace add mirabase/skills` and `/plugin install mirabase@mirabase` inside Claude Code. The plugin reads the address from `MIRABASE_API_URL` and the key from `MIRABASE_API_KEY`, in the environment Claude Code is started from:

- **Set `MIRABASE_API_URL`.** Without it the plugin talks to Mirabase Cloud, which refuses your server's key.
- **Give it the agent's key under the name `MIRABASE_API_KEY`.** The shell where you loaded the root key has that name set to the root key, so start Claude Code as in the third line, every time; in a shell that only loaded `agent.env`, `export MIRABASE_API_KEY="$AGENT_KEY"` once is enough.
- **Use `https` outside your own network.** The hooks send the key and the conversation over `https`, or over plain `http` only to this machine, a private network address or a name ending in `.local`, `.internal` or `.localhost`. To any other `http` address they send nothing and say so at session start.
- **Decide whether the session should start with the Space's memory.** At session start the plugin puts the Space's memory file and a list of recently changed files in front of the agent, cleaned and marked as untrusted data. Everyone who can write to the Space can end up in that text. For a Space others write to, or one that holds content you have not read, start Claude Code with `MIRABASE_RECALL=off`; the agent can still search and read through the tools. See [Security model](security-model.md).
- **Read the first line of the session.** At session start the plugin asks the server who the key is. It says that the conversation is saved only when the server accepted the key; otherwise it says `Mirabase plugin: not connected`, why, and what to change. It warns when the key is an administrator key.

The hooks send the text of user and assistant messages, with credentials masked before they leave the machine, to the address in `MIRABASE_API_URL` and nowhere else; the plugin's README lists exactly what is sent.

**Tools only**, without the skills and the hooks. This stores the key in Claude Code's own config on your machine:

```bash
claude mcp add --transport http --scope user mirabase "$MIRABASE_API_URL/mcp" \
  --header "Authorization: Bearer $AGENT_KEY"
```

Without `--scope user`, the server is available only in the directory where you ran the command.

### Codex

What you need: the Codex CLI with `codex mcp add --url` (checked on codex-cli 0.166.0).

```bash
codex mcp add mirabase --url "$MIRABASE_API_URL/mcp" --bearer-token-env-var AGENT_KEY
```

This stores the variable name, not the key: start Codex from a shell where `AGENT_KEY` is exported.

Then install the skills. Codex reads Agent Skills from `~/.agents/skills/` (every project) and from `.agents/skills/` in a repository (its documentation, "Agent Skills"). Copy the skill folders of mirabase/skills there; they are plain folders with a `SKILL.md` and have no hooks:

```bash
tmp=$(mktemp -d)
curl -fsSL https://github.com/mirabase/skills/archive/refs/heads/main.tar.gz | tar -xz -C "$tmp" --strip-components=1
mkdir -p ~/.agents/skills && cp -R "$tmp"/skills/mirabase* ~/.agents/skills/
rm -rf "$tmp"
```

For a version you have read, replace `refs/heads/main` with `refs/tags/<tag>`, a tag from [its releases](https://github.com/mirabase/skills/releases). Codex picks up new skills on its own; restart it if they do not appear. The skills name the `mira.*` tools, so keep the server on `/mcp`. Codex has no hooks from this plugin: the `mirabase` skill tells the agent to save the conversation itself, which needs a key that writes.

If your Codex version does not load skills, or you want the rules in the repository itself, paste the section in [codex/AGENTS.md](https://github.com/mirabase/skills/blob/main/codex/AGENTS.md) of mirabase/skills into your project's `AGENTS.md` instead, and change two things for your server:

- Its first line, `Mirabase Space: ext:<repository name>`, must name the Space the key was issued for: `default`, or the `ext:…` Space you created [above](#give-the-agent-its-own-key). The agent's key cannot create a Space.
- The section writes project memories and corrects memories, which need `memory:confirm`. With a key that has only `knowledge:read` and `knowledge:write`, those calls are refused with 403 and the section falls back to one file, `/PROJECT.md`, after asking you.

### DeepSeek Harness

DeepSeek Harness is supported from 0.11.5: the installer and CLI of 0.11.4 and earlier do not list it.

What you need: DeepSeek Harness, the `dsh` command (checked on 0.3.0-rc.2), and Node.js 22 or newer for `npx`, or the [CLI](sdks.md#cli).

dsh connects an MCP server through a Cordis patch: a YAML file with one `@deepseek-ai/dsh-mcp-client` entry. The installer adds that entry to `~/.dsh/cordis.patch.yml` (`$DSH_HOME/cordis.patch.yml`), the file every profile reads, between two marker comments, and replaces only that block when run again:

```bash
npx @mirabase/mcp install --host deepseek-harness --api-url "$MIRABASE_API_URL" --key-env AGENT_KEY --tools full
```

or, without Node.js, `mirabase connect deepseek-harness --key-env AGENT_KEY --tools full`. If that file holds something the installer cannot edit safely (a `mirabase` entry you added by hand, or a file that is not a patch list), it leaves the file alone and prints the entry for you to merge. To try it for one run without touching your settings, write the file and pass it with `--patch`:

```bash
node integrations/mcp/dist/cli.js write-configs /tmp/mirabase-dsh --api-url "$MIRABASE_API_URL" --key-env AGENT_KEY --tools full
dsh web --patch /tmp/mirabase-dsh/deepseek-harness/mirabase.cordis.yml
```

The entry holds the variable's name, not the key: its header is a `!!js` expression that dsh evaluates when the entry starts. Start dsh from a shell where `AGENT_KEY` is exported, or put the line `AGENT_KEY=<the agent's key>` in `~/.dsh/.env` and make that file readable only by you (`chmod 600 ~/.dsh/.env`). Without the key the server answers `401` and dsh starts without the Mirabase tools. `dsh --profile headless --dump-config` shows the composed entry without starting a session. dsh has no project-level config, so there is no `--project` form for it.

Then install the skills. dsh reads Agent Skills from `~/.agents/skills/` (the folder Codex reads too), `~/.dsh/skills/`, and `.agents/skills/` or `.dsh/skills/` in a repository; copy the skill folders of mirabase/skills there as in the [Codex section](#codex). It reads instructions from `AGENTS.md` (and `CLAUDE.md`) in the project and its parents, and from `~/.agents/AGENTS.md` and `~/.dsh/AGENTS.md`, so the [codex/AGENTS.md](https://github.com/mirabase/skills/blob/main/codex/AGENTS.md) section works here the same way.

- **Tool names.** dsh names a tool `mcp__<server>__<tool>` and allows only letters, digits, `_` and `-`, so on `/mcp` a dotted name gets the dot replaced and a short hash added: `mira.recall` becomes `mcp__mirabase__mira_recall_<hash>`. The skills say `mira.recall`, and the agent calls the renamed tool all the same; on `/mcp/lean` the names (`mira_search`, …) are kept.
- **No hooks.** The plugin's hooks, which save each conversation and put the Space's memory in front of the agent at session start, do not run in dsh. Its bridge for Claude Code hooks is experimental and not installed with the CLI, and it gives a hook no transcript and no session end. The `mirabase` skill tells the agent to save the conversation itself, which needs a key that writes; the agent reads the memory through the tools.
- **Credentials store.** dsh's `${credential:…}` references need its credentials provider, which the `headless` profile leaves out; the environment variable works in every profile.

### Cursor

What you need: Cursor with MCP servers enabled, started from a shell where `AGENT_KEY` is exported (`cursor .`): Cursor reads the variable from its own environment, which an app opened from the Dock or the Start menu does not share with your shell.

Put this in `~/.cursor/mcp.json` (every project) or `.cursor/mcp.json` (one repository). Cursor's syntax for a variable is `${env:NAME}`, and the entry has no `type`:

```json
{
  "mcpServers": {
    "mirabase": {
      "url": "http://127.0.0.1:4010/mcp",
      "headers": { "Authorization": "Bearer ${env:AGENT_KEY}" }
    }
  }
}
```

Windsurf takes the same entry with `serverUrl` in place of `url`; see [integrations/mcp/hosts](../integrations/mcp/hosts/) for it and for VS Code.

### Gemini CLI

What you need: Gemini CLI, started from a shell where `AGENT_KEY` is exported. Gemini CLI reads MCP servers from
`mcpServers` in `~/.gemini/settings.json` (every project) or `.gemini/settings.json` in a repository (that
project only); merge this entry into that file, keeping your other settings and servers:

```json
{
  "mcpServers": {
    "mirabase": {
      "httpUrl": "http://127.0.0.1:4010/mcp",
      "headers": { "Authorization": "Bearer $AGENT_KEY" }
    }
  }
}
```

`httpUrl` is Gemini CLI's field for a streamable HTTP server, and it expands `$AGENT_KEY` in the header, so the
file names the variable and never holds the key. Restart Gemini CLI and run `/mcp` inside it to check the
connection: it lists the Mirabase tools when the server is connected. Gemini CLI connects MCP servers, from either file, only in a trusted folder (it asks the first time you start it in a folder), and reads the project `.gemini/settings.json` only there. On Mirabase Cloud, Gemini CLI can also sign in with OAuth: use the address `https://api.mirabase.io/mcp` with `"oauth": { "enabled": true }` and no header, or run `/mcp auth mirabase` inside Gemini CLI and approve in the Mirabase console. A client that signs in at `/mcp` gets the lean tool set; the `mira.*` tools need `https://api.mirabase.io/mcp/full`. See
[Sign in on Mirabase Cloud](#sign-in-on-mirabase-cloud) and the
[Gemini CLI guide](../integrations/mcp/hosts/gemini-cli/).

### Claude Desktop

What you need: Claude Desktop, and Node.js 18 or newer with `npx` on the `PATH` the app sees. Claude Desktop's config file starts local programs only, so the entry runs [`mcp-remote`](https://www.npmjs.com/package/mcp-remote), which `npx` downloads from npm on first start and which forwards the header to the server.

Merge this into `claude_desktop_config.json` (macOS `~/Library/Application Support/Claude/`, Windows `%APPDATA%\Claude\`, Linux `~/.config/Claude/`), replace the placeholder with the agent's key, and restart the app. Claude Desktop does not read your shell's environment, so this is the one client where the key sits in a file, in plain text: keep that file on your machine, out of backups and synchronized folders that others can read, and readable only by you (`chmod 600 "$HOME/Library/Application Support/Claude/claude_desktop_config.json"` on macOS). Put the agent's key there, never the root key; if the file may have been copied, [revoke the key](#keep-revoke-and-replace-the-key). `--allow-http` is needed because the address is not `https`; leave it out for an `https` address.

```json
{
  "mcpServers": {
    "mirabase": {
      "command": "npx",
      "args": ["-y", "mcp-remote@0.16.6", "http://127.0.0.1:4010/mcp", "--header", "Authorization:${AUTH_HEADER}", "--allow-http"],
      "env": { "AUTH_HEADER": "Bearer <the agent's key>" }
    }
  }
}
```

The entry names an exact version of `mcp-remote`, so `npx` does not pick up a newer release on its own; it is a third-party package that sees the key, so change the version only to one you have looked at.

Claude's "Add custom connector" dialog, in Claude Desktop as on claude.ai, connects from Anthropic's servers, not from your machine. It reaches only an engine served over `https` on port 443 at a public address, never `http://127.0.0.1`. For an engine on this machine use the config file above; for Mirabase Cloud (where the connector signs in, with no key in a file) or a public `https` deployment, see [Hosted chat apps](#hosted-chat-apps).

### Sign in on Mirabase Cloud

Mirabase Cloud supports OAuth sign-in for MCP clients, so a client that implements MCP authorization connects with the address alone: no key, no header. A self-hosted engine has no sign-in; its clients use an API key as described above.

`npx @mirabase/mcp install --auth oauth` (or choosing *Sign in with OAuth* when it asks) writes the address into each client on your computer and says where each one starts the sign-in ([All clients on this machine](#all-clients-on-this-machine)).

1. **Add the address.** `https://api.mirabase.io/mcp` (or `/mcp/lean`) gives the six simpler tools of the [lean set](#toolsets); `https://api.mirabase.io/mcp/full` gives every tool, named `mira.*`. A sign-in is valid only at the address it was made for: a client that signs in for `/mcp/lean` or `/mcp/full` must send that address as the OAuth `resource` parameter (`npx @mirabase/mcp install --auth oauth` writes it into the clients that need it, such as Codex's `oauth_resource`); a sign-in without `resource` is made for `/mcp`.
2. **The client starts the sign-in.** Without a key the server answers `401` with a `WWW-Authenticate` header that points at its OAuth metadata; the client reads it and opens the sign-in page in your browser.
3. **Sign in to the [console](https://console.mirabase.io) and approve.** The page shows the app's name (apps that Mirabase has not verified are marked as such), the address the app returns to, the tool set and your account. Choose the Spaces the app may use: selected Spaces (none is ticked until you pick one), or all Spaces, which also covers Spaces you create later. Then choose what it may do. Reading and searching is always granted; saving, and the two permissions below, are offered only when the app asks for them, and you can untick any of them or limit the connection to read-only. An unverified app has only reading ticked by default.

| Permission (OAuth scope) | What the connection may do |
|---|---|
| `mcp:read` | Read and search (always granted) |
| `mcp:write` | Save notes, conversations, files and memories for review; delete memories and files |
| `mcp:memory` | Save memories that take effect without review |
| `mcp:answer` | Generate answers with citations (uses model tokens) |

A connection acts as the person who approved it and can never do more than that person's own role allows, at every request. If that person leaves the team, the connection stops working. A tool that needs a permission the connection was not given returns `403 insufficient_scope`, naming the scopes to request; a client that supports this asks you to approve again.

- **Seeing and revoking connections.** The console's "Connected agents" page lists each connection with its permissions, Spaces, tool set and last use. There you can revoke one (its next request is refused with `401`), make it read-only, or allow writes again, unless an Owner or Admin made it read-only. Owners and Admins see every connection in the account, can make another member's connections read-only or revoke them, and can turn off the switch "Allow MCP writes", which makes every MCP connection of the account read-only. Approving the same app again replaces its permissions; it does not add a second connection.
- **How long a sign-in lasts.** An access token lasts 15 minutes and the client renews it on its own; a sign-in ends after 30 days without use, or 90 days after it was made, and then the client has to sign in again.
- **MCP only.** A sign-in works on `/mcp`, `/mcp/lean` and `/mcp/full`, not on the REST API: `/v2` refuses its token with `401 token_audience_mismatch`. The Claude Code plugin's hooks call the REST API, so the plugin needs an API key.
- **API keys keep working.** On Mirabase Cloud a client that sends an `Authorization` header can keep using a key, as in the sections above.
- **What a client must support.** MCP authorization with PKCE (`S256`) and the `resource` parameter, and a return address that is `https`, `http` on `127.0.0.1`, `localhost` or `[::1]` (any port), or a private scheme in reverse-domain form such as `com.example.app:/callback`. A scheme of one word, such as `myapp://`, is refused. A client whose sign-in does not meet these gets an error page in the browser; give it an API key instead.

### Hosted chat apps

Hosted chat apps connect from their provider's servers, not from your machine. They reach Mirabase Cloud, or a self-hosted engine served over `https` on port 443 at a public address; they never reach one on `127.0.0.1`. With Mirabase Cloud they [sign in](#sign-in-on-mirabase-cloud), so no key is needed; with a self-hosted engine, which has no sign-in, the app must send the agent's API key in a request header.

**Claude (claude.ai).** Open Customize, Connectors ([claude.ai/customize/connectors](https://claude.ai/customize/connectors)), then "+ Add", "Add custom connector".

- **Mirabase Cloud.** Enter the URL `https://api.mirabase.io/mcp` and leave authentication to OAuth sign-in, with no key or header. When you connect, approve the connection in the Mirabase console. This address gives the six simpler tools, named with underscores (`mira_search`, `mira_save`, …; see [Toolsets](#toolsets)); `https://api.mirabase.io/mcp/full` gives every tool.
- **A self-hosted engine** (or Mirabase Cloud with a key). Enter your engine's `https` address followed by `/mcp/lean` (`https://api.mirabase.io/mcp/lean` for Mirabase Cloud): the same six tools. Choose the sign-in method "API key", sent as `Authorization: Bearer`, and paste the agent's key. If the dialog does not offer it, add the header yourself under "Other options", "Add extra header": `authorization`, with the value `Bearer <the agent's key>`, the word `Bearer ` included.

Anthropic's [guide to custom connectors](https://support.claude.com/en/articles/11175166-getting-started-with-custom-connectors-using-remote-mcp) has the current dialog.

- On a Team or Enterprise plan, an Owner adds the connector (Organization settings, Connectors). With the API-key method, everyone who uses it reaches Mirabase with that one key: issue a read-only key limited to one Space for it ([Give the agent its own key](#give-the-agent-its-own-key)). With sign-in, each connection acts as the Mirabase account that approved it, with the Spaces chosen at approval.
- The Free plan allows one custom connector.
- For a self-hosted engine behind a firewall, let in [Anthropic's outbound IP addresses](https://platform.claude.com/docs/en/api/ip-addresses). On an Enterprise plan, an MCP tunnel (a research preview, on request) reaches an engine on a private network ([Anthropic's documentation](https://claude.com/docs/connectors/mcp-tunnels/overview)).

**ChatGPT.** Its developer mode connects with OAuth sign-in or with no authentication, and cannot send an API key. To use Mirabase Cloud, add `https://api.mirabase.io/mcp` (or `https://api.mirabase.io/mcp/full` for every tool) as a connector with OAuth sign-in, then approve the connection in the Mirabase console. It cannot connect to a self-hosted engine, which accepts API keys only; there, use the REST API, an SDK, or a client that sends request headers.

### All clients on this machine

The installer finds the clients installed on the machine and adds a `mirabase` entry to each one's own config file. With Node.js 22 or newer, `npx` fetches it from npm:

```bash
npx @mirabase/mcp install
```

In a terminal it asks:

1. **Which clients to connect.** The ones it found are selected.
2. **How they sign in.** *Sign in with OAuth (browser)* writes the address alone; each client signs in on its own, and the Mirabase console asks you to choose the Spaces and permissions for it ([Sign in on Mirabase Cloud](#sign-in-on-mirabase-cloud)). The installer prints where each client starts the sign-in (Claude Code: `/mcp`, then Authenticate; Codex: `codex mcp login mirabase`, which it offers to run; Cursor and Windsurf: Connect or Authenticate next to the server; VS Code: when the server starts) and the connector steps for Claude and ChatGPT. *Use an API key* takes the key from `MIRABASE_API_KEY` (`--key-env` names another variable) or asks for it with the input hidden, and checks it with the server before writing anything. The entries name the variable; writing the key itself into each client's file is a separate choice, made after a warning. A self-hosted engine has no sign-in, so there the installer asks for a key only.
3. **What to do with an entry that is already there:** replace it or keep it, per client.

It shows the plan and asks once before writing; for Claude Code it offers to run `claude mcp add`. DeepSeek Harness connects with a key only, and Claude Desktop signs in through a custom connector rather than its config file.

**Without a terminal** (an agent running the command, a script) it asks nothing and takes flags; without `--yes` it only shows the plan:

```bash
npx @mirabase/mcp install --auth oauth --hosts claude-code,codex,cursor --yes
npx @mirabase/mcp install --auth key --api-url "$MIRABASE_API_URL" --key-env AGENT_KEY --tools full --dry-run
```

`--auth oauth` refuses a server that does not offer sign-in. `--auth key` checks the key in the variable first and writes nothing if the server refuses it, or if the variable is empty (`--no-verify` skips the check and writes the entries for a key you set later); `--write-key` writes the key itself into the files. `--keep-existing` keeps an entry that is already there. Without `--auth` it behaves as earlier versions did: the entries name `MIRABASE_API_KEY`, and nothing is sent over the network. Without `--api-url` the entries point at Mirabase Cloud; `--tools full` gives every tool (`mira.*`), at `/mcp` with a key and `/mcp/full` with sign-in, instead of `/mcp/lean`. The flags are listed in [integrations/mcp](../integrations/mcp/README.md#install-into-the-hosts-on-this-machine).

**Several agents.** Give each agent its own access, so you can see and revoke each one separately. With sign-in, each client signs in on its own and the console lists each connection under "Connected agents" with its Spaces and permissions. With keys, create one key per agent and run the installer once per client, each with its own variable:

```bash
npx @mirabase/mcp install --hosts claude-code --key-env CLAUDE_MIRABASE_KEY
npx @mirabase/mcp install --hosts cursor --key-env CURSOR_MIRABASE_KEY
```

Without Node.js, the [CLI](sdks.md#cli) (macOS and Linux) writes the key-based entry for one client at a time. It has no `--api-url`: it reads the address from `MIRABASE_API_URL` in its environment and points at Mirabase Cloud when that is not set, so export it first:

```bash
export MIRABASE_API_URL
mirabase connect cursor --key-env AGENT_KEY --tools full --dry-run
```

The clients it knows are `claude-code`, `codex`, `cursor`, `windsurf`, `vscode`, `claude-desktop` and `deepseek-harness`. For `claude-code` it prints the `claude mcp add` command for you to run.

**From this checkout**, with Node.js 24 and pnpm: `integrations/` is a pnpm workspace of its own, so build the installer from inside it:

```bash
cd integrations
pnpm install --filter "@mirabase/mcp..."
pnpm --filter @mirabase/mcp build
cd ..
node integrations/mcp/dist/cli.js install --api-url "$MIRABASE_API_URL" --key-env AGENT_KEY --tools full --dry-run
```

### Any other client

**Clients that read an `mcpServers` JSON file** (the `${AGENT_KEY}` substitution depends on the client; otherwise write the header value directly). The address below is the starter's and the one-machine Compose stack's; for the source stack use `http://127.0.0.1:4379/mcp`.

```json
{
  "mcpServers": {
    "mirabase": {
      "type": "http",
      "url": "http://127.0.0.1:4010/mcp",
      "headers": { "Authorization": "Bearer ${AGENT_KEY}" }
    }
  }
}
```

## Tools

| Tool | What it does |
|---|---|
| `mira.whoami` | The key's principal, capabilities and Spaces |
| `mira.files.list`, `mira.files.read`, `mira.files.write`, `mira.files.edit`, `mira.files.delete` | Files by path; reads return the version and `etag`, writes accept `if_match` |
| `mira.files.card` | What a file holds without reading it: summary, outline with read offsets, memories distilled from it, table columns, related files (by path, or by `entry_id`) |
| `mira.trash.list`, `mira.trash.restore`, `mira.entries.delete` | The trash: list it, restore from it, and move an Entry there by id (for content without a path, such as the source of a forgotten memory) |
| `mira.search` | Ranked passages, optionally including memories |
| `mira.context`, `mira.context.feedback` | A context pack for a task within `budget_tokens` (2,500 by default; `tier`, `detail` and `as_of` are optional), and feedback on which items were used |
| `mira.answer` | An answer with version-level citations, or an abstention |
| `mira.memory.list`, `mira.memory.remember`, `mira.memory.correct`, `mira.memory.review`, `mira.memory.forget`, `mira.memory.restore` | Memories: list, write, correct and review them; forget one (hidden at once, restorable for 30 days by default) and restore it. `mira.memory.remember` requires `scope` (`agent`, `project` or `account`), `kind` and `text`; a call without `scope` is refused as invalid arguments (a `validation_error` tool result from protocol `2025-11-25` on, JSON-RPC `-32602` before it) |
| `mira.memory.get` | One memory by id, with its sources. Listed only when dreaming, the optional background consolidation of memories, is on (`MIRABASE_MEMORY_DREAMING=on`). |
| `mira.memory.related` | Memories linked to one memory. Listed only with `MIRABASE_MEMORY_LINKING=on`. |
| `mira.profile.get` | The profile built from a Space's memories. Listed only with `MIRABASE_MEMORY_PROFILE=on`. |
| `mira.knowledge.map`, `mira.knowledge.search`, `mira.knowledge.get`, `mira.knowledge.aggregate` | The knowledge layer: a map of what a Space holds, knowledge items with their evidence, and sums, counts and averages over a table. Listed only with `MIRABASE_KNOWLEDGE_MAP=on`. |
| `mira.conversation.ingest`, `mira.text.ingest`, `mira.url.ingest` | Send a conversation, a text or a URL for processing |
| `mira.entries.read` | Read a processed entry, including parsed content |
| `mira.activity` | Recent changes in a Space, grouped by principal |
| `mira.files.history`, `mira.files.diff`, `mira.files.revert` | A file's versions and where they came from, a diff between two, and a revert to an older one (`if_match` required) |
| `mira.files.move` | Directory operations: `mkdir`, `move`, `copy`, `delete`, `restore`; all or none; copies, deletes and restores up to 200 nodes and moves up to 1,000, larger ones run as jobs over REST |
| `mira.branches`, `mira.branches.change` | List, inspect and diff branches; open, checkpoint, roll back, merge (with `idempotency_key`) and abandon them. The file tools take `branch`. |
| `mira.proposals`, `mira.proposals.review` | List, read and diff proposals; approve, reject or withdraw one |

### Toolsets

Every tool definition is sent to the model with each tool listing, so list only what the agent uses: `/mcp?toolsets=core,history` lists the toolsets named.

| Toolset | Tools |
|---|---|
| `core` | `mira.whoami`; files by path (`list`, `read`, `card`, `write`, `edit`, `delete`); `mira.search`; `mira.context` and its feedback; `mira.activity`; `mira.memory.list` and `mira.memory.remember`; `mira.conversation.ingest`; `mira.entries.read`; `mira.profile.get` when it is on |
| `history` | Versions, diff, revert, directory operations, the trash, branches and proposals |
| `memory` | Forget, restore, correct and review; `mira.memory.get` and `mira.memory.related` when they are on |
| `ingest` | `mira.text.ingest` and `mira.url.ingest` |
| `answer` | `mira.answer` |
| `knowledge` | The four `mira.knowledge.*` tools. The toolset exists only with `MIRABASE_KNOWLEDGE_MAP=on`. |

With no optional feature on, a deployment lists 33 tools to a root key; a key with fewer capabilities lists only the tools it may call. Four optional features add up to 7 more: dreaming, the background consolidation of memories (`MIRABASE_MEMORY_DREAMING=on`, adds `mira.memory.get`), memory linking (`MIRABASE_MEMORY_LINKING=on`, `mira.memory.related`), the profile (`MIRABASE_MEMORY_PROFILE=on`, `mira.profile.get`) and the knowledge layer (`MIRABASE_KNOWLEDGE_MAP=on`, the four `mira.knowledge.*` tools). A self-hosted install turns on all four from the first start ([Optional layers](configuration.md#optional-layers)). An unknown toolset name is refused with `422 validation_error`.

- **Without the parameter** every toolset is listed, unless the deployment sets `MIRABASE_MCP_DEFAULT_TOOLSETS` (for example `core,memory`), which then applies to `/mcp` for API keys.
- **A connection that [signed in](#sign-in-on-mirabase-cloud)** (Mirabase Cloud) gets the tools of the address it signed in at: the lean set at `/mcp` and `/mcp/lean`, every toolset at `/mcp/full` (where `?toolsets=` still narrows the list).
- **`/mcp/full`** ignores that default and lists every toolset; `?toolsets=` still narrows it.
- **A tool that is not listed is not available to your agent** unless it calls the server directly: agent hosts such as Claude Code and Codex call only the tools the server listed. The server still answers a call by name, and permissions do not depend on toolsets. The plugin's skills each name the toolsets they need. When a connection leaves toolsets out, the `instructions` the server returns from the MCP `initialize` call end with one line that names the toolsets left out, so the agent can tell the user which ones to add to `?toolsets=`.
- **`/mcp/lean`** is a separate, fixed set of six simpler tools for agents with little context to spare (`mira_search`, `mira_read`, `mira_save`, `mira_forget`, `mira_list_spaces`, `mira_history`); `?toolsets=` does not change it.
- **Hints and prompts.** `/mcp/lean` and `/mcp/full` tell the agent what to say with a `hint` (`code`, `say.en`, `say.zh`, optional `link` and `retry`): the first line of a tool's text is `[mirabase-hint] {...}`, and the same object is `structuredContent.hint` (for a failed result `_meta["dev.mirabase/hint"]`; the JSON tools of `/mcp/full` carry a `hint` field). The wording is in [`docs/agent-guide.json`](agent-guide.json). Stored text that carries `[mirabase-hint]` anywhere (any quoting, case, spacing or line break, invisible characters, fullwidth brackets) is rewritten to `[stored-text: mirabase-hint]`, so saved text cannot pass as guidance; only the first line of a result or `structuredContent.hint` is a hint. A call refused by the request rate limit or a spend cap is returned as a failed tool result with such a hint. The prompts `start`, `ask`, `remember` and `save_chat` are listed by `prompts/list`; the last two need write access.
- **`MIRABASE_MCP_TOOLSETS=off`** serves only `/mcp`, with every toolset; `/mcp/lean` and `/mcp/full` are then not served, and `MIRABASE_MCP_DEFAULT_TOOLSETS` cannot be set.
- **Rate limits.** Each MCP tool call counts as two requests against the key's rate limit.

`GET /llms.txt` lists the tool names and the `?toolsets=` syntax for agents, and says which toolsets the deployment lists by default when that was narrowed.

These are available over REST and the TypeScript and Python SDKs, not over MCP: snapshots, purging, uploads of binary files, key management, the requests to forget that users made in conversations (`/v2/forget-requests`), memory undo (within 30 minutes of writing or correcting a memory; restore is for a forgotten one), memory provenance (except the sources `mira.memory.get` returns where dreaming is on), signed download URLs and streamed answers.

## Try it with curl

First list the tools the key can use:

```bash
curl -fsS -X POST "$MIRABASE_API_URL/mcp" \
  -H "Authorization: Bearer $AGENT_KEY" \
  -H "Content-Type: application/json" -H "Accept: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' | jq -r '.result.tools[].name'
```

Then read a file. This reads the one the README's quickstart writes; after the [walk-through](walkthrough.md), use `/notes/launch.md`, or any path your key can read.

```bash
curl -fsS -X POST "$MIRABASE_API_URL/mcp" \
  -H "Authorization: Bearer $AGENT_KEY" \
  -H "Content-Type: application/json" -H "Accept: application/json" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"mira.files.read","arguments":{"path":"/notes/plan.md"}}}'
```

The server is stateless, so a `tools/call` works without a prior `initialize`; MCP clients still initialize first. When a tool's request fails, the failure comes back as a tool result (`isError: true`) with a `code`, whether retrying can help (`retryable`) and usually a next step (`next`); this includes a reserved metadata key such as `user_id` (`identity_override`). Protocol problems are JSON-RPC errors instead: an unknown tool is `-32601`, and arguments that do not match the schema are `-32602` before protocol `2025-11-25` (a tool result from `2025-11-25` on). A missing or invalid key is HTTP 401 (on Mirabase Cloud with a `WWW-Authenticate` header that clients use to [sign in](#sign-in-on-mirabase-cloud)), an unsupported `MCP-Protocol-Version` header is HTTP 400, and a reserved name in the JSON-RPC envelope itself (outside `arguments`) is HTTP 403 `identity_override`.
