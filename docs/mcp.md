# Mirabase MCP memory server for AI agents

Mirabase gives agents tools for versioned files, search, memory, and context packs. Connect AI agents to Mirabase over the Model Context Protocol. The engine serves an MCP server at `/mcp` over Streamable HTTP. It answers each request with JSON, or with a single server-sent event when the client accepts `text/event-stream`; it does not push messages. It authenticates with the same API keys as the REST API, and `tools/list` only shows the tools the key's capabilities allow. On Mirabase Cloud a client can also sign in with OAuth instead of sending a key ([Sign in on Mirabase Cloud](#sign-in-on-mirabase-cloud)); a self-hosted engine accepts API keys only. Protocol versions `2025-11-25`, `2025-06-18`, `2025-03-26` and `2024-11-05` are accepted.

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
| ChatGPT | A custom MCP server at [chatgpt.com/plugins](https://chatgpt.com/plugins) with `https://api.mirabase.io/mcp` and OAuth ([steps](#hosted-chat-apps)) | Not supported (it cannot send a key) | On Business, Enterprise and Edu an admin decides who may add one |
| Claude Code | `claude mcp add --transport http --scope user mirabase https://api.mirabase.io/mcp`, then `/mcp` and Authenticate | The same command with `--header "Authorization: Bearer $AGENT_KEY"`, after exporting the agent key as `AGENT_KEY` (see [Give the agent its own key](#give-the-agent-its-own-key)) | `--scope user`, or it exists only in the current project |
| Cursor (now Grok Build), VS Code | One-click: [Cursor](https://cursor.com/en/install-mcp?name=mirabase&config=eyJ1cmwiOiJodHRwczovL2FwaS5taXJhYmFzZS5pby9tY3AifQ==), [VS Code](https://insiders.vscode.dev/redirect/mcp/install?name=mirabase&config=%7B%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A%2F%2Fapi.mirabase.io%2Fmcp%22%7D) | An entry that names the key's variable: [Cursor](#cursor), [VS Code](#vs-code) | Keep your other servers when you edit the file by hand |
| Codex | `codex mcp add mirabase --url https://api.mirabase.io/mcp`; Codex opens the sign-in page. With an agent key, add `--bearer-token-env-var AGENT_KEY` | `codex mcp add` with the agent key (not the root key) exported as `AGENT_KEY` | With a key, start Codex from a shell where `AGENT_KEY` is exported |
| OpenCode | Add `https://api.mirabase.io/mcp` (or `/mcp/full` for `mira.*`) under `mcp.servers` in `opencode.jsonc`, then `opencode mcp auth mirabase` | An entry with `"oauth": false` and `Authorization: Bearer {env:AGENT_KEY}` ([OpenCode](#opencode)) | Start OpenCode from a shell where `AGENT_KEY` is exported |
| Anything else | The address `https://api.mirabase.io/mcp` | The address and the header | A client that speaks MCP over HTTP |

The menus of each tool change; the sections below have the details and the current wording. A shorter page for each client on your computer has the steps, a check and the common mistakes: [Claude Code](integrations/claude-code.md), [Codex](integrations/codex.md), [Cursor](integrations/cursor.md), [VS Code](integrations/vscode.md), [Devin Desktop, formerly Windsurf](integrations/windsurf.md), [Claude Desktop](integrations/claude-desktop.md), [Gemini CLI](integrations/gemini-cli.md) and [DeepSeek Harness](integrations/deepseek-harness.md).

## Pick up the starter demo

Use a local checkout with [Docker Compose](self-hosting.md#what-you-need). The demo writes a Friday release plan and edits it to Monday. If you have already run it, go straight to the read-only key below.

```bash
docker compose -f compose.quickstart.yml up -d --wait
docker compose -f compose.quickstart.yml exec -T engine node dist/starter/main.js demo
```

Save the version ID from step 2. Without a chat model, step 5 prints the compact context, the edited version and the token count.

The file lives in `ext:starter-demo`, outside the `default` Space. Run this once from the repository root to create a read-only key for the demo.

```bash
./scripts/self-host.sh agent --starter --read-only --space ext:starter-demo --name demo-reader
```

In a new shell, load the key and check what the agent can see. This works without a chat model.

```bash
. ~/.config/mirabase/agent-demo-reader.env &&
curl -fsS "$MIRABASE_API_URL/mcp" -H "Authorization: Bearer $AGENT_KEY" \
  -H "Content-Type: application/json" -H "Accept: application/json" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"mira.context","arguments":{
    "task":"When do we ship the Quokka release?","space_ids":["ext:starter-demo"],
    "tier":"fast","render":"json","budget_tokens":2000}}}' \
  | jq -e '.result.content[0].text | fromjson |
      {tokens_used, budget_tokens, source: (.items[] | select(.path == "/demo/launch.md") |
        {citation_id, path, version_id, text})}'
```

Check that the passage says **Monday** and its `version_id` matches step 2 of the latest demo run. If the edit is still indexing, wait a few seconds and repeat the call. This request counts the JSON metadata, so its token count can differ from the compact text shown by a source build.

[Connect your client](#connect-a-client) with this key. Use `agent-demo-reader.env` in place of `agent.env` when starting it. In a fresh chat, try this prompt.

> Use `mira.context` with `space_ids: ["ext:starter-demo"]`, `tier: "fast"` and `render: "json"`. When do we ship the Quokka release? Cite the file path and version ID and report `tokens_used`.

For project work, [issue a separate key](#give-the-agent-its-own-key) for the project's Space.

### Pick up the demo from the all-in-one image

`self-host.sh agent` works with the Compose stacks only. With the [all-in-one image](self-hosting.md#the-all-in-one-image), run the demo, load the root key and choose read-only access to the demo Space:

```bash
docker exec mirabase node /app/dist/starter/main.js demo
eval "$(docker exec mirabase /opt/mirabase/all-in-one/start.sh env)"
CAPS='["knowledge:read"]'; MEMBER='{"role": "viewer"}'; SPACE=ext:starter-demo
```

In the same shell, run the block in [Give the agent its own key](#give-the-agent-its-own-key) that starts with `AUTH=`. Then save the agent's key:

```bash
mkdir -p ~/.config/mirabase
(umask 077; printf 'export MIRABASE_API_URL=%s\nexport AGENT_KEY=%s\nexport MIRABASE_CAPTURE=off\n' "$MIRABASE_API_URL" "$AGENT_KEY" > ~/.config/mirabase/agent-demo-reader.env)
```

Continue [above](#pick-up-the-starter-demo) from "In a new shell, load the key".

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

With `"write_mode": "proposal"` instead of `direct`, the agent still creates new files, and changes the files it created, directly, on `/mcp` and `/mcp/lean` alike; a write or edit to any other existing file becomes a [proposal](glossary.md) that waits for a reviewer (`mira.files.write` and `mira.files.edit` send `Prefer: handling=proposal` on their own; over REST a write without that header is refused with `403 proposal_required`). The Space's owner and the agent itself also find the proposed version in the file's history (`mira.files.history` without `lineage`, or `mira_history` on `/mcp/lean`), marked as a proposal with its status; it is never the current version. Deletes, reverts and moves of other files are refused. To have new files reviewed too, see [Reviews](access-and-reviews.md#reviews). The commands below use `AGENT_KEY`, so the client never holds the root key. Add `knowledge:answer` to both `grant_capabilities` lists (that is, to `CAPS`) if the agent should use `mira.answer`.

### Keep, revoke and replace the key

The token is shown when the key is issued. If the engine keeps sealed copies of keys (`MIRABASE_API_KEY_SEAL_KEYS`, see [Show a key again](#show-a-key-again)), an administrator can show it again; otherwise it is shown only once. `AGENT_KEY` exists only in the shell that created it. To use it in later shells, keep it in a file that only you can read, outside any repository, together with the address. This file holds the agent's key, never the root key:

```bash
mkdir -p ~/.config/mirabase
(umask 077; printf 'export MIRABASE_API_URL=%s\nexport AGENT_KEY=%s\n' "$MIRABASE_API_URL" "$AGENT_KEY" > ~/.config/mirabase/agent.env)
```

A later shell loads it with `. ~/.config/mirabase/agent.env`. A password manager's command-line tool does the same job if you use one. Do not put the key in a project's files, in a shell profile that is synchronized or shared, or in a chat with an agent.

If the key is lost or may have leaked, revoke it and issue a new one; there is nothing to recover. With the root key loaded (and `AUTH` set as above), list the keys, revoke the old one by its id, then run the commands above again from `AGENT_KEY=$(…)` for the same `AGENT_ID`:

```bash
curl -fsS "$MIRABASE_API_URL/v2/api-keys?limit=100" -H "$AUTH" | jq -r '.data[] | select(.revoked_at | not) | "\(.id)  \(.name)  \(.prefix)"'
curl -fsS -X DELETE "$MIRABASE_API_URL/v2/api-keys/<key id>" -H "$AUTH" > /dev/null
```

One page holds up to 100 keys, revoked ones included. If the answer has a `next_cursor`, add `&cursor=<next_cursor>` to read on.

A revoked key is refused with 401 from the next request on. `POST /v2/api-keys/{key_id}/rotate` does both steps in one call and returns the new token; send it with an `Idempotency-Key` header.

#### Show a key again

To connect a second agent or a second machine with a key you already issued, show the key again instead of issuing a new one. The engine can do this only when `MIRABASE_API_KEY_SEAL_KEYS` is set: it then keeps a copy of each new key's token, encrypted with AES-256-GCM under that key ring and bound to the account and the key's id, next to the hash it checks requests against. `./scripts/self-host.sh up` and the starter (Compose quickstart and the all-in-one image) generate a ring on their first start; on Mirabase Cloud it is on.

```bash
curl -fsS -X POST "$MIRABASE_API_URL/v2/api-keys/<key id>/reveal" -H "Authorization: Bearer $ROOT_KEY" | jq -r .token
```

- Showing a key needs a person, not an agent. On Mirabase Cloud that is the console (Show key, on the key in Agents); a request made with an API key is refused. On a self-hosted engine without OIDC sign-in, it is the root key the bootstrap command or the starter printed, which `mirabase web` uses for its console. Keys issued through the API, such as the agents' keys the console creates, cannot show keys, whatever their capabilities: an agent can often rotate keys, but a rotation is visible and a reveal is not.
- The caller also needs the authority that rotating the key needs: `tenant_admin`, no Space restriction, and capabilities that include the key's. A key never shows a key that could do more than it can. MCP connections and delegated tokens cannot show keys.
- Each call is recorded as the audit event `api_key.reveal` (`GET /v2/audit/events`). A principal can show keys 10 times an hour and an account 30 times an hour; beyond that the answer is `429 key_reveal_limit_reached` with `Retry-After`.
- The response is `Cache-Control: private, no-store`. Treat the token as you would a new one.
- `GET /v2/api-keys` says which keys can be shown (`revealable`), and why not when they cannot (`reveal_unavailable`). Keys issued before the variable was set, or with `"revealable": false`, have no copy: rotate them to get one that can be shown. Revoking a key deletes its copy.
- Without the variable, `revealable` is `false` for every key and the route answers `503 key_reveal_unavailable`.

To turn it off, set `MIRABASE_API_KEY_SEAL_KEYS=` (empty) in the engine's environment before the first start; `self-host.sh` also leaves it off when `MIRABASE_KEY_REVEAL=off` is set the first time it runs. To set it yourself, generate the key ring with `printf 'k1:%s\n' "$(openssl rand -base64 32)"`. Keep it in your secret store with the other engine secrets, and never use the value of `MIRABASE_DEVELOPER_WEBHOOK_SECRET_KEY` for it. To replace a seal key, put the new one first (`k2:…,k1:…`): new keys are sealed with the first, older copies still open with theirs. Removing a seal key makes the keys sealed with it impossible to show again (`seal_key_retired`); they keep working, and rotating them seals the new key with the current one.

A key that leaked may have issued others and acted with them: [Troubleshooting, "A key leaked"](troubleshooting.md#a-key-leaked) has the rest of the steps, and [secret-scanning](secret-scanning/) has rules that find Mirabase keys in a repository or before a commit.

### See and change what an agent reaches

The console's **Agents** page lists every agent that connects to the account and every API key, on a self-hosted engine (`mirabase web`, [the console](sdks.md#the-console)) and on Mirabase Cloud, where it also shows the agents connected by sign-in. It is one list in two groups, **Agents** and **API keys**, with what each may do and where, when it was last seen and when it expires. Filter by name, person or key, by kind, by Space or by access; **Expiring** keeps what ends within seven days. If a part cannot be read, the page names that part and does not say that there is nothing. On Mirabase Cloud, API keys and the agents that use them are visible to Owners and Admins only; a Member sees their own connections. What no longer works is behind **Revoked or expired**.

An API key that belongs to a person, such as one you made with **New API key** and pasted into an agent, is listed under Agents once the request log holds a request made with it over MCP. Its name is the key's, followed by the client's name: the product's name for a client the console knows (Codex calls itself `codex-mcp-client`), else the name the client gave. Requests from an SDK, the CLI or another HTTP client do not count, because they do not show whether an agent or your own program sent them; such a key is listed under API keys. Request logs are kept for 14 days by default, so a key that no agent used in that time is listed under API keys too. Before you revoke a person's key, remember that other programs may use the same key.

Select an agent to see:

- **Overview**: its last requests, and its access: each Space with the agent's role (`viewer` or `editor`) and the folders it is held to, and whether its changes to files that others made apply at once or wait for review. Review applies to agents only: a person's key writes directly, whatever the write mode of that person's membership. Under review, an agent still writes the files it creates directly; its edits to other files wait. When it cannot be read whether a key is an agent's or a person's, or what an agent may do in one of its Spaces, a key that can write is shown as "Read and write". On Mirabase Cloud this includes a principal that is not on the team list and has a key issued with another API key: it may be a person you added with `POST /v2/principals` (`kind: "human"`). An agent whose key has no Space limit is also shown as "Read and write" when another principal can create Spaces, because the page lists only the Spaces you are a member of.
- **Requests** and **Writes**: what the request log holds of its requests, and those of them that ask for a change.
- **Credential**: its keys, each with the Spaces it is limited to and whether it is revoked or expired, or the details of its sign-in. A key is shown again, rotated or replaced here.

The page shows the agent's display name, or the name of its newest key that still works if none is set. An admin sets the agent's display name with `display_name` on `PATCH /v2/principals/{principal_id}`, and other agents also see it in a Space's activity and on its changes ([Several agents in one Space](api.md#several-agents-in-one-space)). What an agent reaches is the Spaces where it is a member, cut down to the Spaces its keys allow. Where the two disagree, the Space is marked: a key that allows a Space where the agent is not a member cannot reach it, and neither can an agent that is a member of a Space none of its keys allows.

Changing what an agent may do, removing a Space and revoking access ask first. If one of the requests of an action fails, the page names that request and still completes the others; setting an agent read-only stops at the first one that fails.

| Action | What it does |
|---|---|
| This agent may: Read | Removes every capability that changes something (`knowledge:write`, `knowledge:manage`, `memory:candidate`, `memory:confirm`) from the agent, and makes it a `viewer` in each of its Spaces. A key can never do more than its agent, so every key of the agent stops writing at its next request. |
| This agent may: Read and write | Makes the agent an `editor` in each Space (the write mode is kept) and adds `knowledge:write`, if the console's own key holds it. Managing Spaces and confirming memories are not given back. A key can never do more than it was issued with either, so keys issued read-only stay read-only: the page then offers a new key, whose form starts with the settings of the current one. |
| Edits to files that others made | "Wait for review" sets the write mode of each membership to `proposal`: the agent's writes to files it did not create wait for a reviewer. "Apply at once" sets it back to `direct`. |
| Add or remove a Space | Adds or removes the membership. If the agent's keys list their Spaces, a Space you add is not reached until a key allows it: issue the agent a new key on the same page; its token is shown once. |
| Revoke access | Revokes every key of the agent and removes it from its Spaces. Its next request is refused with `401`. |

The same changes by hand, with the root key loaded and `AUTH` set as above:

```bash
# Read-only: the capability ceiling of the agent, then its role in the Space.
curl -fsS -X PATCH "$MIRABASE_API_URL/v2/principals/$AGENT_ID" -H "$AUTH" -H "Content-Type: application/json" \
  -d '{"grant_capabilities": ["knowledge:read"]}' > /dev/null
curl -fsS -X PUT "$MIRABASE_API_URL/v2/spaces/$SPACE_ID/members/$AGENT_ID" -H "$AUTH" -H "Content-Type: application/json" \
  -d '{"role": "viewer"}' > /dev/null
# Review: the agent stays an editor, and its changes to files of others become proposals (new files are still written).
curl -fsS -X PUT "$MIRABASE_API_URL/v2/spaces/$SPACE_ID/members/$AGENT_ID" -H "$AUTH" -H "Content-Type: application/json" \
  -d '{"role": "editor", "write_mode": "proposal"}' > /dev/null
# Remove the agent from a Space.
curl -fsS -X DELETE "$MIRABASE_API_URL/v2/spaces/$SPACE_ID/members/$AGENT_ID" -H "$AUTH" > /dev/null
```

**Connect an agent in the local console.** On the same page, **Connect agent** runs the recipe of [Give the agent its own key](#give-the-agent-its-own-key): choose the client, one Space and the access. The panel creates the key, shows the setup of that client with the key in it, and says when the first request arrives.

| Access | Capabilities | Role in each Space | Write mode |
|---|---|---|---|
| Read | `knowledge:read` | `viewer` | not applicable |
| Read and write, wait for review | `knowledge:read`, `knowledge:write`, `memory:candidate` | `editor` | `proposal` |
| Read and write, take effect at once | `knowledge:read`, `knowledge:write`, `memory:candidate` | `editor` | `direct` |
| Read and write, also confirm memories | `knowledge:read`, `knowledge:write`, `memory:candidate`, `memory:confirm` | `editor` | `direct` |

It creates the agent, makes it a member of the Space and issues one key limited to that Space. If a step fails, it removes what it created. For another Space, add it to the agent on the same page, then issue the agent a key that allows it.

In the local console the page also lists, under **Found on this computer**, the agent applications `mirabase connect` knows, and whether each one's configuration points at this engine. One that is set up and already has a row of its own is not listed again. **Connect** opens the setup of that application. An entry that an earlier version wrote reads **Not configured** when it names `MIRABASE_API_KEY`: the entry now names `MIRABASE_AUTH`. So does an entry that works under another name, such as `AGENT_AUTH`, or for another address or set of tools: the list compares with what `mirabase connect` writes without options.

**On Mirabase Cloud** the same list holds the connections made by sign-in, described under [Sign in on Mirabase Cloud](#sign-in-on-mirabase-cloud), and, for Owners and Admins, the API keys of the account, with the Spaces each key is limited to and the client that last used it. A key can be revoked there. Members do not see the keys: the key list needs an Owner or Admin. To set roles, write modes and capabilities for a key's agent on Mirabase Cloud, use the requests above with an API key of an Owner or Admin.

## Connect a client

With an API key, each client needs two things: the server's address and the agent's key. On Mirabase Cloud, a client that can sign in needs only the address ([Sign in on Mirabase Cloud](#sign-in-on-mirabase-cloud)). Run the commands in the shell where you created `AGENT_KEY` above (or loaded `agent.env`), which also has `MIRABASE_API_URL`: `http://127.0.0.1:4010` for the starter, the one-machine Compose stack and any server run from the image; `http://127.0.0.1:4379` for the source stack. Do not give a long-lived client the root key: it can do everything, including issuing keys.

- **Keys, or sign-in on Mirabase Cloud.** A self-hosted engine accepts API keys only: a client that can send an `Authorization` header connects, and a connector that offers only OAuth sign-in (it takes a URL and no request header), such as ChatGPT's, cannot. Mirabase Cloud also supports OAuth sign-in: such a connector signs in, and you approve it in the Mirabase console ([Sign in on Mirabase Cloud](#sign-in-on-mirabase-cloud), [Hosted chat apps](#hosted-chat-apps)).
- **Tool names.** The commands here use `/mcp` with an API key, whose tools are named `mira.*`: the names this page, the plugin's skills and its Codex section use. A client that [signs in](#sign-in-on-mirabase-cloud) at `/mcp` gets the lean set instead; it needs `/mcp/full` for the `mira.*` tools. `/mcp/lean` is a separate set of six tools with other names (`mira_search`, `mira_save`, …; see [Toolsets](#toolsets)); use it only with instructions written for those names.
- **More clients.** [integrations/mcp](../integrations/mcp/README.md) has a config file for each of Claude Code, Codex, Cursor, Devin Desktop (formerly Windsurf), VS Code, Claude Desktop and DeepSeek Harness (since 0.11.5), and an [installer](#all-clients-on-this-machine) that writes them; and copy-paste configs for Gemini CLI, goose, Cline and Zed. OpenCode reads `mcp.servers` in `opencode.jsonc` ([OpenCode](#opencode)). Orca and Multica take the address and a header in their own settings ([Orca](#orca), [Multica](#multica)).

### Claude Code

What you need: Claude Code. For the plugin also a Claude Code version with the `/plugin` command and Node.js 18 or newer on `PATH`, which runs the plugin's hooks.

Choose **one** of the two. Both give the agent the tools; with both installed, tools can be listed twice. If you added the tools-only entry earlier, remove it before you install the plugin (`claude mcp remove mirabase`).

**The plugin** from [mirabase/skills](https://github.com/mirabase/skills) is the default: the tools, skills that tell the agent what to store and when, and hooks that save each conversation so that memories can be distilled from it. Issue the key with the `memory:confirm` recipe [above](#give-the-agent-its-own-key).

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

What you need: the Codex CLI with `codex mcp add --url` (checked on codex-cli 0.166.0). To sign in on Mirabase Cloud at `/mcp/lean`, the address the installer writes, or at `/mcp/full`, use Codex 0.136 or newer.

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

What you need: DeepSeek Harness, the `dsh` command (checked on 0.3.0-rc.2), and Node.js 22 or newer for `npx`, or the [CLI](sdks.md#cli). dsh itself needs a newer Node.js: for 0.3.0-rc.4, 24.22.3 or a later 24, or 26.13.1 or later.

dsh connects an MCP server through a Cordis patch: a YAML file with one `@deepseek-ai/dsh-mcp-client` entry. The installer adds that entry to `~/.dsh/cordis.patch.yml` (`$DSH_HOME/cordis.patch.yml`), the file every profile reads, between two marker comments, and replaces only that block when run again:

```bash
npx @mirabase/mcp install --host deepseek-harness --auth key --api-url "$MIRABASE_API_URL" --key-env AGENT_KEY --tools full --yes
```

or, without Node.js, `mirabase connect deepseek-harness --key-env AGENT_KEY --tools full`. If that file holds something the installer cannot edit safely (a `mirabase` entry you added by hand, or a file that is not a patch list), it leaves the file alone and prints the entry for you to merge. To try it for one run without touching your settings, write the file and pass it with `--patch`:

```bash
npx @mirabase/mcp write-configs /tmp/mirabase-dsh --api-url "$MIRABASE_API_URL" --key-env AGENT_KEY --tools full
dsh web --patch /tmp/mirabase-dsh/deepseek-harness/mirabase.cordis.yml
```

The entry holds the variable's name, not the key: its header is a `!!js` expression that dsh evaluates when the entry starts. Start dsh from a shell where `AGENT_KEY` is exported, or put the line `AGENT_KEY=<the agent's key>` in `~/.dsh/.env` and make that file readable only by you (`chmod 600 ~/.dsh/.env`). Without the key the server answers `401` and dsh starts without the Mirabase tools. `dsh --profile headless --dump-config` shows the composed entry without starting a session. dsh has no project-level config, so there is no `--project` form for it.

Then install the skills. dsh reads Agent Skills from `~/.agents/skills/` (the folder Codex reads too), `~/.dsh/skills/`, and `.agents/skills/` or `.dsh/skills/` in a repository; copy the skill folders of mirabase/skills there as in the [Codex section](#codex). It reads instructions from `AGENTS.md` (and `CLAUDE.md`) in the project and its parents, and from `~/.agents/AGENTS.md` and `~/.dsh/AGENTS.md`, so the [codex/AGENTS.md](https://github.com/mirabase/skills/blob/main/codex/AGENTS.md) section works here the same way.

- **Tool names.** dsh names a tool `mcp__<server>__<tool>` and allows only letters, digits, `_` and `-`, so on `/mcp` a dotted name gets the dot replaced and a short hash added: `mira.search` becomes `mcp__mirabase__mira_search_<hash>`. The skills say `mira.search`, and the agent calls the renamed tool all the same; on `/mcp/lean` the names (`mira_search`, …) are kept.
- **No hooks.** The plugin's hooks, which save each conversation and put the Space's memory in front of the agent at session start, do not run in dsh. Its bridge for Claude Code hooks is experimental and not installed with the CLI, and it gives a hook no transcript and no session end. The `mirabase` skill tells the agent to save the conversation itself, which needs a key that writes; the agent reads the memory through the tools.
- **Credentials store.** dsh's `${credential:…}` references need its credentials provider, which the `headless` profile leaves out; the environment variable works in every profile.

### Cursor

What you need: Cursor (now Grok Build), and the agent's key in a variable that it can read. On macOS and Linux, Cursor reads the variables that your shell profile exports, also when you open it from the Dock or a menu; a variable set in one terminal only is there when you start Cursor from that terminal (`cursor <your project>`). To load the key from the [file you keep it in](#keep-revoke-and-replace-the-key), add these lines to your shell profile:

```bash
. ~/.config/mirabase/agent.env
export AGENT_AUTH="$AGENT_KEY"
```

On Windows, set a user variable named `AGENT_AUTH` to the agent's key. Restart Cursor after a change.

The second line copies the key to another name because Cursor's Agents Window on macOS and Linux does not pass a variable to MCP servers when its name ends in `_KEY`, `_TOKEN` or `_SECRET`, and the server then answers `401` ([Cursor's answer](https://forum.cursor.com/t/env-name-in-mcp-json-is-not-resolved-when-name-ends-in-token-or-key/179948/7)). From the version that has the fix, `AGENT_KEY` works again: Cursor [announced it for 3.37](https://forum.cursor.com/t/env-name-in-mcp-json-is-not-resolved-when-name-ends-in-token-or-key/179948/9), and we have not seen it yet.

Put this in `~/.cursor/mcp.json` (every project) or `.cursor/mcp.json` (one repository). Cursor's syntax for a variable is `${env:NAME}`, and the entry has no `type`:

```json
{
  "mcpServers": {
    "mirabase": {
      "url": "http://127.0.0.1:4010/mcp",
      "headers": { "Authorization": "Bearer ${env:AGENT_AUTH}" }
    }
  }
}
```

To check the connection, open Customize in the sidebar and select MCPs. A server from a repository's `.cursor/mcp.json` is off until you select Enable.

### OpenCode

What you need: OpenCode (checked on `v2.5.1`), started from a shell where `AGENT_KEY` is exported when using an API key.

OpenCode reads MCP servers under `mcp.servers` in `opencode.jsonc` (or `opencode.json`) in a repository for that project, or in `~/.config/opencode/opencode.jsonc` for every project (pass `--global` to `opencode mcp add`). Servers placed directly under `mcp` are deprecated in OpenCode's schema (`https://opencode.ai/config.json`, checked 2026-12-25).

**Self-hosted engine (API key).** Add this entry under `mcp.servers`. OpenCode enables OAuth by default for remote servers, so `"oauth": false` turns it off when sending a key. OpenCode expands `{env:NAME}` in header values; a shell `$NAME` is not expanded.

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "servers": {
      "mirabase": {
        "type": "remote",
        "url": "http://127.0.0.1:4010/mcp",
        "oauth": false,
        "headers": {
          "Authorization": "Bearer {env:AGENT_KEY}"
        }
      }
    }
  }
}
```

No key is written to the file. `/mcp` with a key gives every tool (`mira.*`); `/mcp/lean` is the six-tool set (`mira_search`, `mira_read`, `mira_save`, `mira_forget`, `mira_list_spaces`, `mira_history`).

**Mirabase Cloud (OAuth sign-in).** Leave out `oauth` and `headers`, then run `opencode mcp auth mirabase` and approve the connection in the Mirabase console. As of 2026-12-26, Mirabase Cloud sign-in from OpenCode has not been tested end to end. As described in [Tool names](#connect-a-client), a client that signs in at `/mcp` gets the lean tool set, so use `https://api.mirabase.io/mcp/full` when you want the `mira.*` tools:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "servers": {
      "mirabase": {
        "type": "remote",
        "url": "https://api.mirabase.io/mcp/full"
      }
    }
  }
}
```

To check the connection, run `opencode mcp list`: it prints `✓ mirabase  connected` once OpenCode connects. On `v2.5.1`, checking immediately after starting the server (or with `--standalone`) can print `No MCP servers configured` before MCP initialization finishes; run `opencode mcp list` again after a couple of seconds or run `opencode reload`. Format checked against [OpenCode's MCP documentation](https://opencode.ai/docs/mcp-servers/) and `opencode.ai/config.json` on 2026-12-25 (`opencode v2.5.1`).

### VS Code

What you need: VS Code 1.142 or newer, and `AGENT_KEY` in your shell profile (the line `. ~/.config/mirabase/agent.env`) or your Windows user variables. VS Code reads it once, when it starts.

Put this in `.mcp.json` in the root of a repository, or in `~/.copilot/mcp-config.json` for every project:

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

Claude Code reads the same `.mcp.json`, so one file serves both; GitHub Copilot CLI reads the same `~/.copilot/mcp-config.json`. To check the connection, run "Chat: Open Customizations" and select MCP Servers.

- **In a remote window** (SSH, WSL, a dev container) the agent runs on the remote machine: put `~/.copilot/mcp-config.json` and `AGENT_KEY` there.
- **Do not ask for the key with `${input:…}`.** VS Code's default agent does not load a server that does. Earlier versions of the installer wrote such an entry; the current one moves it to the file above.
- **VS Code 1.141 or older** does not fill in the variable in these files. Use `.vscode/mcp.json` in the repository, with `servers` in place of `mcpServers` and `${env:AGENT_KEY}` in place of `${AGENT_KEY}`.

### Devin Desktop

Windsurf has been called Devin Desktop since June 2026. What you need: the app, started from a shell where `AGENT_KEY` is exported.

Put this in `~/.config/devin/mcp_config.json` (Windows: `%APPDATA%\devin\mcp_config.json`) for every project, or in `.devin/mcp_config.json` in a repository:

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

Then open Customize in the Agents window, select MCPs, then This computer, and refresh the list.

If the server answers `401`, check that you started the app from a shell where `AGENT_KEY` is set. If you did, the app does not fill in the variable: its documentation names `${env:NAME}` in `headers` only for its JetBrains plugin. Then write the key itself into a file that stays on your computer: the one in your home folder, or `.devin/mcp_config.local.json` in a repository, which must not be committed. Make that file readable only by you (`chmod 600`). The installer and the CLI keep a key that you wrote into the file in your home folder.

An older Windsurf reads `~/.codeium/windsurf/mcp_config.json`, with `serverUrl` in place of `url`.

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
[Gemini CLI guide](../integrations/mcp/hosts/gemini-cli/README.md).

Free, Google AI Pro and Google AI Ultra accounts moved from Gemini CLI to Antigravity CLI (`agy`) on 18 June 2026
([Google's note](https://github.com/google-gemini/gemini-cli#readme)). We tried both `agy mcp add` commands below with
version 1.6.2, but not the sign-in.

- **Mirabase Cloud.** Run `agy mcp add mirabase https://api.mirabase.io/mcp`, start `agy`, run `/mcp`, select `mirabase`,
  choose Authenticate, and paste the code from the browser
  ([Google's documentation](https://antigravity.google/docs/mcp)).
- **A self-hosted engine.** In a shell where `AGENT_KEY` is exported, run:

  ```bash
  agy mcp add --header "Authorization: Bearer $AGENT_KEY" mirabase http://127.0.0.1:4010/mcp
  chmod 600 ~/.gemini/config/mcp_config.json
  ```

  Your shell fills in the key, and the first command writes it into `~/.gemini/config/mcp_config.json` in plain text;
  the second makes that file readable only by you. Antigravity CLI does not fill in a variable in `headers`: it sends
  `$AGENT_KEY`, `${AGENT_KEY}` and `${env:AGENT_KEY}` as they are written. It also reads `.agents/mcp_config.json` in a
  repository: never put the key into that file.

### goose

What you need: goose (checked on 1.64.0), started from a shell where `AGENT_KEY` is exported. goose calls MCP servers
extensions and reads them from `extensions` in `~/.config/goose/config.yaml`; merge this entry into that file, keeping
your other settings and extensions:

```yaml
extensions:
  mirabase:
    enabled: true
    type: streamable_http
    name: mirabase
    description: Mirabase memory and files
    uri: http://127.0.0.1:4010/mcp
    env_keys:
      - AGENT_KEY
    headers:
      Authorization: Bearer $AGENT_KEY
    timeout: 300
```

goose expands `$AGENT_KEY` in the header because `env_keys` lists it, so the file names the variable and never holds
the key. On `/mcp` goose shows a dotted tool name with underscores and a short hash: `mira.files.read` becomes
`mira_files_read_<hash>`. goose runs tools without asking first by default, so give it a key limited to one Space. The
[goose guide](../integrations/mcp/hosts/goose/README.md) covers Mirabase Cloud, the short tool list and goose's approval modes.

### Cline

What you need: Cline in the editor or the `cline` CLI. Since Cline 4.0.0 both read
`~/.cline/data/settings/cline_mcp_settings.json` (`CLINE_MCP_SETTINGS_PATH` overrides it for the CLI), the file the
extension's MCP panel opens (Configure, Configure MCP Servers). Add this entry under `mcpServers`, keeping your other
servers:

```json
{
  "mcpServers": {
    "mirabase": {
      "type": "streamableHttp",
      "url": "http://127.0.0.1:4010/mcp",
      "headers": { "Authorization": "Bearer ${env:AGENT_KEY}" }
    }
  }
}
```

`"type": "streamableHttp"` is required: without `type`, Cline falls back to the legacy SSE transport. The extension
expands `${env:AGENT_KEY}` in the URL and the headers (from 3.43.0), so with it the file names the variable and never
holds the key: export `AGENT_KEY` in the shell that starts Cline. If the variable is not set, the text stays as it is
and the server answers `401`. The `cline` CLI does not expand it, so for the CLI put the key itself in the file, with a
key limited to a single Space: the CLI runs tools without asking. An entry with the key in it works for both. One
command adds the server from the CLI:

```sh
cline mcp add mirabase http://127.0.0.1:4010/mcp --transport http --header "Authorization: Bearer $AGENT_KEY" --yes
```

`--yes` is required, or it only opens a wizard, and the double quotes let the shell expand `$AGENT_KEY`: the CLI saves
the header it is given and cannot expand it later. `cline "<prompt>"` runs tools without asking, even with an empty
`autoApprove`; `--auto-approve false` stops that. The entry uses `/mcp`, whose tools are named `mira.*`; `/mcp/lean` is
the six-tool list for memory and files (`mira_search`, `mira_save`, …), which costs an agent fewer tokens. For Mirabase
Cloud use `https://api.mirabase.io/mcp` (or `/mcp/lean`) instead; a self-hosted server takes the address above and the
agent's key. The [Cline guide](../integrations/mcp/hosts/cline/README.md) covers the settings file, the short tool list and the
key.

### Zed

What you need: Zed (checked on 1.33.0), with the agent's key. Zed reads MCP servers from `context_servers` in its settings file
(`zed: open settings file`); merge this entry into your own settings file, keeping your other settings and servers, and put the
agent's key after `Bearer`:

```json
{
  "context_servers": {
    "mirabase": {
      "url": "http://127.0.0.1:4010/mcp",
      "headers": { "Authorization": "Bearer <the agent's key>" }
    }
  }
}
```

Zed does not expand environment variables in a remote server's headers, so the key sits in the settings file: keep it
in your own settings, never in a project's `.zed/settings.json`, which is in the repository. Settings, AI, MCP Servers
shows a green dot next to `mirabase` when the server is connected. The
[Zed guide](../integrations/mcp/hosts/zed/README.md) covers Mirabase Cloud and the short tool list.

### Claude Desktop

What you need: Claude Desktop, and Node.js 18 or newer with `npx` on the `PATH` the app sees. Claude Desktop's config file starts local programs only, so the entry runs [`mcp-remote`](https://www.npmjs.com/package/mcp-remote), which `npx` downloads from npm on first start and which forwards the header to the server.

Merge this into `claude_desktop_config.json` (macOS `~/Library/Application Support/Claude/`, Linux `~/.config/Claude/`; on Windows the folder changed in November 2026, so open the file from the app with Edit config, in Settings, Developer, or in newer versions Settings, Desktop app, Extensions), replace the placeholder with the agent's key, and restart the app. Claude Desktop does not read your shell's environment, so this is the one client that always needs the key in a file, in plain text: keep that file on your machine, out of backups and synchronized folders that others can read, and readable only by you (`chmod 600 "$HOME/Library/Application Support/Claude/claude_desktop_config.json"` on macOS). Put the agent's key there, never the root key; if the file may have been copied, [revoke the key](#keep-revoke-and-replace-the-key). `mcp-remote` needs `--allow-http` for an `http` address other than `localhost` and `127.0.0.1`; here it does no harm. Leave it out for an `https` address.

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

1. **Add the address.** `https://api.mirabase.io/mcp` (or `/mcp/lean`) gives the six simpler tools of the [lean set](#toolsets); `https://api.mirabase.io/mcp/full` gives every tool, named `mira.*`. A sign-in is valid only at the address it was made for: a client that signs in for `/mcp/lean` or `/mcp/full` must send that address as the OAuth `resource` parameter; a sign-in without `resource` is made for `/mcp`. Codex sends it on its own since version 0.136 (with an older one, use `/mcp`): do not set `oauth_resource` there, or the address is sent twice and the sign-in is refused. The installer of 0.11.5 to 0.11.8 wrote that line: delete it, or run the current installer again.
2. **The client starts the sign-in.** Without a key the server answers `401` with a `WWW-Authenticate` header that points at its OAuth metadata; the client reads it and opens the sign-in page in your browser.
3. **Sign in to the [console](https://console.mirabase.io) and approve.** The page shows the app's name (apps that Mirabase has not verified are marked as such), the address the app returns to, the tool set and your account. Choose the Spaces the app may use: selected Spaces (none is ticked until you pick one), or all Spaces, which also covers Spaces you create later. Then choose what it may do, from the four permissions below. Reading and searching is always granted. Saving is ticked when the app asks for it; the last two are ticked only for a verified app that asks for them. You can change the ticks, or limit the connection to read-only.

| Permission (OAuth scope) | What the connection may do |
|---|---|
| `mcp:read` | Read and search (always granted) |
| `mcp:write` | Save notes, conversations, files and memories for review; delete memories and files |
| `mcp:memory` | Save memories that take effect without review |
| `mcp:answer` | Generate answers with citations (uses model tokens) |

A connection acts as the person who approved it and can never do more than that person's own role allows, at every request. If that person leaves the team, the connection stops working. A tool that needs a permission the connection was not given returns `403 insufficient_scope`, naming the scopes to request; a client that supports this asks you to approve again.

- **Seeing and revoking connections.** The console's "Agents" page lists each connection with its permissions, Spaces, tool set and last use. There you can revoke one (its next request is refused with `401`), make it read-only, or allow writes again, unless an Owner or Admin made it read-only. Owners and Admins see every connection in the account, can make another member's connections read-only or revoke them, and can turn off the switch "Allow writes over MCP" (on the Credential tab of any connection), which makes every MCP connection of the account read-only. Approving the same app again replaces its permissions; it does not add a second connection.
- **How long a sign-in lasts.** An access token lasts 15 minutes and the client renews it on its own; a sign-in ends after 30 days without use, or 90 days after it was made, and then the client has to sign in again.
- **MCP only.** A sign-in works on `/mcp`, `/mcp/lean` and `/mcp/full`, not on the REST API: `/v2` refuses its token with `401 token_audience_mismatch`. The Claude Code plugin's hooks call the REST API, so the plugin needs an API key.
- **API keys keep working.** On Mirabase Cloud a client that sends an `Authorization` header can keep using a key, as in the sections above.
- **What a client must support.** MCP authorization with PKCE (`S256`) and the `resource` parameter, and a return address that is `https`, `http` on `127.0.0.1`, `localhost` or `[::1]` (any port), or a private scheme in reverse-domain form such as `com.example.app:/callback`. A scheme of one word, such as `myapp://`, is refused. A client whose sign-in does not meet these gets an error page in the browser; give it an API key instead.

### Hosted chat apps

Hosted chat apps connect from their provider's servers, not from your machine. They reach Mirabase Cloud, or a self-hosted engine served over `https` on port 443 at a public address; they never reach one on `127.0.0.1`. With Mirabase Cloud they [sign in](#sign-in-on-mirabase-cloud), so no key is needed; with a self-hosted engine, which has no sign-in, the app must send the agent's API key in a request header.

**Claude (claude.ai).** Open [claude.ai/customize/connectors](https://claude.ai/customize/connectors), select Add, then "Add custom connector".

- **Mirabase Cloud.** Enter the URL `https://api.mirabase.io/mcp` and select Continue. Keep the sign-in choice marked "Detected", with no key or header, and select Add, then Connect. Approve the connection in the Mirabase console. This address gives the six simpler tools, named with underscores (`mira_search`, `mira_save`, …; see [Toolsets](#toolsets)); `https://api.mirabase.io/mcp/full` gives every tool.
- **A self-hosted engine** (or Mirabase Cloud with a key). Enter your engine's `https` address followed by `/mcp/lean` (`https://api.mirabase.io/mcp/lean` for Mirabase Cloud): the same six tools. Choose the sign-in method "API key", sent as `Authorization: Bearer`, and paste the agent's key. If the dialog does not offer it, add the header yourself under "Other options", "Add extra header": `authorization`, with the value `Bearer <the agent's key>`, the word `Bearer ` included.

Anthropic's [guide to custom connectors](https://support.claude.com/en/articles/11175166-getting-started-with-custom-connectors-using-remote-mcp) has the current dialog.

- On a Team or Enterprise plan, an Owner adds the connector (Organization settings, Connectors). With the API-key method, everyone who uses it reaches Mirabase with that one key: issue a read-only key limited to one Space for it ([Give the agent its own key](#give-the-agent-its-own-key)). With sign-in, each connection acts as the Mirabase account that approved it, with the Spaces chosen at approval.
- The Free plan allows one custom connector.
- For a self-hosted engine behind a firewall, let in [Anthropic's outbound IP addresses](https://platform.claude.com/docs/en/api/ip-addresses). On an Enterprise plan, an MCP tunnel reaches an engine on a private network; ask your Anthropic account team for access ([Anthropic's documentation](https://platform.claude.com/docs/en/agents-and-tools/mcp-tunnels/overview)).

**ChatGPT.** It connects with OAuth sign-in or with no authentication, and cannot send an API key. To use Mirabase Cloud, open [chatgpt.com/plugins](https://chatgpt.com/plugins), select the plus button, then "Add custom MCP server". Enter the name `Mirabase`, enter `https://api.mirabase.io/mcp` (or `https://api.mirabase.io/mcp/full` for every tool) under Connection and choose OAuth. Select "I understand and want to continue", then "Create as a plugin", and approve the connection in the Mirabase console. Then install the plugin, start a new conversation, type `@` and choose Mirabase. On Business, Enterprise and Edu an admin decides who may add a server. ChatGPT cannot connect to a self-hosted engine, which accepts API keys only; there, use the REST API, an SDK, or a client that sends request headers.

### All clients on this machine

The installer finds the clients installed on the machine and adds a `mirabase` entry to each one's own config file. With Node.js 22 or newer, `npx` fetches it from npm:

```bash
npx @mirabase/mcp install
```

In a terminal it asks:

1. **Which clients to connect.** The ones it found are selected.
2. **How they sign in.** *Sign in with OAuth (browser)* writes the address alone; each client signs in on its own, and the Mirabase console asks you to choose the Spaces and permissions for it ([Sign in on Mirabase Cloud](#sign-in-on-mirabase-cloud)). The installer prints where each client starts the sign-in (Claude Code: `/mcp`, then Authenticate; Codex: `codex mcp login mirabase`, which it offers to run; Cursor: Customize, MCPs, Sign In; Devin Desktop: Customize, MCPs, This computer, Authenticate; VS Code: Chat: Open Customizations, MCP Servers, Authenticate) and the steps for Claude and ChatGPT. *Use an API key* takes the key from `MIRABASE_API_KEY` (`--key-env` names another variable, and makes this the default answer) or asks for it with the input hidden, and checks it with the server before writing anything. The entries name the variable, and Cursor's names a copy of it (see "Cursor and `--key-env`" below); writing the key itself into each client's file is a separate choice, made after a warning. A self-hosted engine has no sign-in, so there the installer asks for a key only.
3. **What to do with an entry that is already there:** replace it or keep it, per client.

It shows the plan and asks once before writing; for Claude Code it offers to run `claude mcp add`. It sets up DeepSeek Harness with a key only, and Claude Desktop signs in through a custom connector rather than its config file.

**Without a terminal** (an agent running the command, a script) it asks nothing and takes flags; without `--yes` it only shows the plan:

```bash
npx @mirabase/mcp install --auth oauth --hosts claude-code,codex,cursor --yes
npx @mirabase/mcp install --auth key --api-url "$MIRABASE_API_URL" --key-env AGENT_KEY --tools full --dry-run
```

For Claude Code it prints the `claude mcp add` command, also with `--yes`; run that command yourself. `--auth oauth` refuses a server that does not offer sign-in, and a run for DeepSeek Harness alone. `--auth key` checks the key in the variable first and writes nothing if the server refuses it, or if the variable is empty (`--no-verify` skips the check and writes the entries for a key you set later); `--write-key` writes the key itself into the files. `--keep-existing` keeps an entry that is already there. Without `--auth`, the entries name the key's variable and nothing is sent over the network. Without `--api-url` the entries point at the server in `MIRABASE_API_URL` (0.11.8 and earlier do not read it), or at Mirabase Cloud when that is not set; the installer prints the address before it checks a key or writes anything; `--tools full` gives every tool (`mira.*`), at `/mcp` with a key and `/mcp/full` with sign-in, instead of `/mcp/lean`. The flags are listed in [integrations/mcp](../integrations/mcp/README.md#install-into-the-hosts-on-this-machine).

**Cursor and `--key-env`.** Cursor's Agents Window on macOS and Linux does not pass on a variable whose name ends in `_KEY`, `_TOKEN` or `_SECRET` ([details](#cursor)). Without `--key-env`, Cursor's entry names `MIRABASE_AUTH` (earlier versions: `MIRABASE_API_KEY`), and the installer prints the line for your shell profile that copies `MIRABASE_API_KEY` to that name. A name you give is kept, with a warning when it has such an ending. So for `AGENT_KEY`, set `AGENT_AUTH` as in the [Cursor section](#cursor), open a new shell, and run the installer for Cursor with that name; its entry then keeps it, also when you run the command for all clients again:

```bash
npx @mirabase/mcp install --hosts cursor --auth key --api-url "$MIRABASE_API_URL" --key-env AGENT_AUTH --tools full
```

If an earlier version wrote your Cursor entry, run the installer again for the same address: it changes only the variable's name, and your other settings in the entry stay. A `mirabase` entry in Cursor's file that does not look like the installer's, such as one that starts a command, is left as it is, and the entry to add by hand is printed. The CLI below does the same.

**Several agents.** Give each agent its own access, so you can see and revoke each one separately. With sign-in, each client signs in on its own and the console lists each connection under "Agents" with its Spaces and permissions. With keys, create one key per agent and run the installer once per client, each with its own variable:

```bash
npx @mirabase/mcp install --hosts claude-code --auth key --key-env CLAUDE_MIRABASE_KEY
npx @mirabase/mcp install --hosts cursor --auth key --key-env CURSOR_MIRABASE_AUTH
```

Without Node.js, the [CLI](sdks.md#cli) (macOS and Linux) writes the key-based entry for one client at a time. It has no `--api-url`: it reads the address from `MIRABASE_API_URL` in its environment and points at Mirabase Cloud when that is not set, so export it first:

```bash
export MIRABASE_API_URL
mirabase connect cursor --key-env AGENT_AUTH --tools full --dry-run
```

The clients it knows are `claude-code`, `codex`, `cursor`, `windsurf` (Devin Desktop; `devin-desktop` works too), `vscode`, `claude-desktop` and `deepseek-harness`. For `claude-code` it prints the `claude mcp add` command for you to run.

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

### Orca

Configure Mirabase once per Orca host over HTTP MCP, then choose which agents and workspaces on that host use it. Connect with an API key; this works for Mirabase Cloud and for a self-hosted engine.

1. Issue a key for Orca's agents and name it `orca` ([Give the agent its own key](#give-the-agent-its-own-key)). On the starter, `./scripts/self-host.sh agent --starter --name orca` writes it to `~/.config/mirabase/agent-orca.env`; on macOS, `(. ~/.config/mirabase/agent-orca.env && printf 'Bearer %s' "$AGENT_KEY" | pbcopy)` copies the header value without printing it.
2. In Orca, open Settings → MCP servers, pick the host at the top, then choose Add a server → Custom server.
3. In "Server URL, start command or config", paste `https://api.mirabase.io/mcp` for Mirabase Cloud, or your engine's address plus `/mcp` (`http://127.0.0.1:4010/mcp` for the starter). The address must be reachable from the host where Orca runs agents.
4. Before you choose Add, open Edit details. Name the server `mirabase`, then choose Headers → + Add header. Name: `Authorization`. Value: `Bearer ` followed by the key itself. Orca sends the value exactly as typed: it adds no `Bearer ` prefix and does not expand `${AGENT_KEY}`. Without this header, Orca does not add a self-hosted engine.
5. Choose Add. Orca turns the new server on for every agent and workspace on that host; on the server's page, turn it off for those that should not use it. Agents load it in their next session; `orca mcp list --json` on the host lists it.

Every agent that uses this server entry writes as the one principal behind the `orca` key, and from engine 0.11.5 new versions record `orca` as their writer. For a key per role and handoffs across git worktrees, set up a Mirabase team with `/mirabase:team-init` ([mirabase/skills](https://github.com/mirabase/skills#several-agents-on-one-project)). To replace the key, edit the header on the server's page.

### Paradev

In Paradev, Codex sessions in different Git worktrees pick up the same MCP entry when they use the same Codex profile. Point them at one Mirabase Space to share notes across branches.

1. **Connect once.** With the [starter](self-hosting.md#starter) running, issue an [agent key](#give-the-agent-its-own-key) from the Mirabase checkout and add the server to [Codex](#codex). Skip the second command if this profile already has the same entry.

   ```bash
   ./scripts/self-host.sh agent --starter --name paradev --space ext:paradev-demo
   (. ~/.config/mirabase/agent-paradev.env && codex mcp add mirabase --url "$MIRABASE_API_URL/mcp" --bearer-token-env-var AGENT_KEY)
   ```

2. **Save a note.** In a Paradev workspace terminal, run `(. ~/.config/mirabase/agent-paradev.env && codex)`. Ask Codex to check the key name with `mira.whoami`, then use `mira.files.write` to save “Lantern handoff. The lab opens in Room Willow on Friday.” at `/notes/lantern.md` in `ext:paradev-demo`.

3. **Check a new workspace.** Create a second worktree in Paradev. Run the same Codex command there and ask it to use `mira.search` for “Lantern handoff” in that Space. Check that it returns the path and room.

One key gives both sessions the same permissions and writer name. For separate attribution or revocation, issue a key per agent with a different `--name` and the same `--space`. Load the matching `agent-<name>.env` in each terminal. Add `--read-only` for a reviewer.

Codex stores the variable name in its user settings. Keep the key outside Git and out of `.paradev/config.json`. Paradev normally starts [setup scripts](https://github.com/ParadevAI/Paradev/blob/main/apps/docs/content/docs/setup-teardown-scripts.mdx) and the agent in parallel. An export in the setup terminal won't reach a separate agent terminal.

### Multica

Give each Multica agent its own Mirabase key in its own MCP entry, so each agent's writes carry its own name: the principal's `display_name` in activity and the change feed and, from engine 0.11.5, the key's name in `written_by` ([Several agents in one Space](api.md#several-agents-in-one-space)).

1. **One key per Multica agent.** Follow [Give the agent its own key](#give-the-agent-its-own-key) once for each agent. Set the key's `"name"` to the agent's name (for example `"frontend"`) and add `"display_name": "Frontend"` to the `POST /v2/principals` body. On the starter, run `./scripts/self-host.sh agent --starter --name frontend --space ext:acme-web` to issue the key into `~/.config/mirabase/agent-frontend.env`, then set the principal's `display_name` with the root key. The parentheses keep the root key out of your shell. On the one-machine stack, replace the `docker compose …` command with `./scripts/self-host.sh client-env`:

   ```bash
   (
     AGENT_ID=$(. ~/.config/mirabase/agent-frontend.env && curl -fsS "$MIRABASE_API_URL/v2/whoami" -H "Authorization: Bearer $AGENT_KEY" | jq -er .principal.id) &&
     eval "$(docker compose -f compose.quickstart.yml exec -T engine node dist/starter/main.js env)" &&
     curl -fsS -X PATCH "$MIRABASE_API_URL/v2/principals/$AGENT_ID" -H "Authorization: Bearer $MIRABASE_API_KEY" \
       -H "Content-Type: application/json" -d '{"display_name": "Frontend"}' > /dev/null
   )
   ```

2. **The agent's MCP entry.** In Multica, open the agent, then its MCP tab → Managed by Multica → Add MCP. Name the server `mirabase`. In the visual editor, choose Streamable HTTP, enter `https://api.mirabase.io/mcp` (or your engine's address plus `/mcp`, reachable from the runtime's computer), and add the header `Authorization` with the value `Bearer <the agent's key>`. Or switch to JSON and paste this one server's configuration:

   ```json
   {
     "type": "http",
     "url": "https://api.mirabase.io/mcp",
     "headers": { "Authorization": "Bearer <the agent's key>" }
   }
   ```

   Write the key itself: whether `${VAR}` in an entry is expanded depends on the tool the agent runs. In the Multica CLI, an update replaces the agent's whole MCP configuration, and `agent get` and `agent update` print it, keys included, unless told otherwise. These commands add Mirabase to the servers the agent already has and print only the agent's name and id:

   ```bash
   (
     . ~/.config/mirabase/agent-frontend.env
     multica agent get <multica-agent-id> --output json |
       jq --arg url "$MIRABASE_API_URL/mcp" 'if .mcp_config_redacted then error("this login cannot read the MCP configuration") else (.mcp_config // {}) | .mcpServers.mirabase = {type: "http", url: $url, headers: {Authorization: ("Bearer " + env.AGENT_KEY)}} end' |
       multica agent update <multica-agent-id> --mcp-config-stdin --output table
   )
   ```

3. **Add the skills.** The `mirabase` skill sends the agent to the others, so import those it needs as well; each import prints the skill's id:

   ```bash
   for skill in mirabase mirabase-files mirabase-recall mirabase-memories mirabase-team; do
     multica skill import --url "github.com/mirabase/skills/tree/main/skills/$skill" --output table
   done
   multica agent skills add <multica-agent-id> --skill-ids <id>,<id>,<id>,<id>,<id>
   ```

   The skills call the `mira.*` tools, so keep the entry at `/mcp` with a key.

To check, give the agent an issue that asks it to call `mira.whoami`; the result shows its `display_name` and `key_name`. After it writes, `GET /v2/spaces/{space_id}/activity` with a key that can read the Space lists its `display_name` with the files it changed. For each write by itself, call `GET /v2/spaces/{space_id}/changes?actor_id=<principal id>` before the agent writes, and again afterwards with `&cursor=` and the `cursor` of the first answer: each change it made with its key has `actor_display_name` and, from engine 0.11.5, `written_by.writer_name`. To share one key across agents instead, add Mirabase once in the workspace library (Settings → Shared MCP tools) and assign it to them; their writes then all carry that one principal's name.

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
| `mira.memory.list`, `mira.memory.remember`, `mira.memory.correct`, `mira.memory.review`, `mira.memory.forget`, `mira.memory.restore` | Memories: list, write, correct and review them; forget one (hidden at once, restorable for 30 days by default; an account memory is erased for good instead) and restore it. `mira.memory.remember` requires `scope` (`agent`, `project` or `account`), `kind` and `text`; a call without `scope` is refused as invalid arguments (a `validation_error` tool result from protocol `2025-11-25` on, JSON-RPC `-32602` before it) |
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
- **Several Spaces.** When a key sees two Spaces or more, the `instructions` list them: the name, the id and `own`, `write` or `read` for each, the user's own Space first, at most 12. They also say how to choose. To search, to answer or to list memories, the agent names no Space, and every Space is read; a search result says which one it is from. The other tools use the user's own Space when none is given. To save, it uses the Space the user named, else the one the item is already in, else the one the host ties to the folder, else the user's own; when unsure, or before private text about a person goes into a shared Space, it asks. The user's own Space that others were let into is listed as `own, shared`. Every save receipt says where it went (`space_id`, `space_name`, `own_space`, and `own_space_shared` when others are in it). A key with one Space gets no list; when others are in that Space, one line says so. An agent without a Space of its own that names none gets a 404 with the Spaces it can write in. Descriptions are not in the list: `mira_list_spaces` with `query` searches and shows them.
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
