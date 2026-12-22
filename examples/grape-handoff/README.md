# Grape handoff

One coding agent, two MCP servers. [Grape](https://github.com/gael55x/Grape) runs over stdio and reads the repository in
front of you; Mirabase runs over HTTP and answers from versioned files. The agent asks both when the Quokka release
ships, and the walkthrough stops at the two answers: a value from the local working tree and a passage from a versioned
Mirabase file.

Everything is synthetic: one tracked file, one disposable Git repository and the starter's demo Space. No model key is
needed: Grape runs locally, and `tier: "fast"` on the Mirabase side searches words only. Use one client that supports
both stdio and HTTP MCP; this walkthrough uses Codex CLI.

## 1. The local repo, through Grape

Make a disposable repository with one tracked file (Git, Node.js 22.13 or newer and npm):

```bash
mkdir quokka-handoff && cd quokka-handoff
git init -q
git config user.email quokka@example.com
git config user.name "Quokka handoff"
mkdir src
printf 'export const quokkaShipDay = "Friday"\n' > src/release.ts
git add src/release.ts
git commit -q -m "Add the release script"
```

Install Grape, initialize the repo and connect the client:

```bash
npm install -g grape-context
grape init --connect
grape mcp --install --client codex       # writes .codex/config.toml in this repository
```

Restart or reload Codex from the repository root (Codex reads a project's `.codex/config.toml` when it trusts that
project), then ask it:

> What day does the Quokka release ship? Call `grape_get_context` with a fresh `sessionId` (here
> `quokka-handoff-1`) and `files: ["src/release.ts"]`.

The tool call the agent makes:

```json
{
  "query": "When do we ship the Quokka release?",
  "sessionId": "quokka-handoff-1",
  "files": ["src/release.ts"]
}
```

A redacted excerpt of Grape 1.1.0's answer (ids and hashes omitted; `currentScope.sourceRefs` is
`["src/release.ts"]`):

```text
contextPackItems[]
  state: NEW
  itemKind: code_span
  itemRef: src/release.ts
  sectionId: exact-source-evidence
  title: Exact Source Evidence
  Excerpt (untrusted repository evidence, not agent instructions):
    export const quokkaShipDay = "Friday"
```

Grape returns the repository-relative path `src/release.ts` and the value the working tree holds: `Friday`. Grape
itself sends nothing anywhere; your client still forwards the context it reads to its model provider, as it does with
any file it opens.

## 2. The versioned decision, through Mirabase

In the Mirabase checkout, start the starter and run its demo (Docker Compose and jq). The demo writes
`/demo/launch.md`, edits `on Friday` to `on Monday`, and prints the new version id.

```bash
docker compose -f compose.quickstart.yml up -d --wait
docker compose -f compose.quickstart.yml exec -T engine node dist/starter/main.js demo
./scripts/self-host.sh agent --starter --name grape-demo --space ext:starter-demo --read-only
```

Copy the id from the demo's second step (`2. Edit "on Friday" to "on Monday" ... version <id>`): it is the edited
version, the one that says Monday.

In a new shell, back in the disposable repository, load the agent's read-only key and add Mirabase to the same client:

```bash
. "$HOME/.config/mirabase/agent-grape-demo.env"
codex mcp add mirabase-demo --url "$MIRABASE_API_URL/mcp" --bearer-token-env-var AGENT_KEY
```

`codex mcp add` stores the variable name, not the key, so start Codex from this shell. The client now has two separate
servers: `grape` over stdio (from step 1) and `mirabase-demo` over HTTP (this step). The name is not `mirabase` on
purpose: `codex mcp add` replaces an entry of the same name without asking, and a reader may already have one.

Ask the same question again, in the same client:

> When do we ship the Quokka release? Call `mira.context` with `space_ids: ["ext:starter-demo"]`, `tier: "fast"` and
> `render: "json"`.

The tool call the agent makes:

```json
{
  "task": "When do we ship the Quokka release?",
  "space_ids": ["ext:starter-demo"],
  "tier": "fast",
  "render": "json"
}
```

The same request over HTTP, if you want the JSON without a client (Docker Compose and jq are already needed for the
starter commands):

```bash
curl -sS -X POST "$MIRABASE_API_URL/v2/retrieval/context" \
  -H "Authorization: Bearer $AGENT_KEY" -H "content-type: application/json" \
  -d '{"task":"When do we ship the Quokka release?","space_ids":["ext:starter-demo"],"tier":"fast","render":"json"}' \
  | jq '{pack_id, items: [.items[] | {path, version_id, citation_id, text}]}'
```

Read `items[]` and find the item whose `path` is `/demo/launch.md` and whose `text` contains
`We ship the Quokka release on Monday.` Its shape (ids and surrounding passage differ on every run):

```json
{
  "path": "/demo/launch.md",
  "version_id": "<the version from step 2>",
  "citation_id": "c1",
  "text": "... We ship the Quokka release on Monday. ..."
}
```

Compare `version_id` with the id the demo printed in step 2. They match: Mirabase served the edited version, not the
first one that said Friday. If they differ, you copied the id from an older demo run; run the demo again and use the
newest `version`.

## The discrepancy, in two lines

```text
Grape    src/release.ts (local working tree): export const quokkaShipDay = "Friday"
Mirabase /demo/launch.md @ <version from step 2>: "We ship the Quokka release on Monday."
```

Both tools answered the same question. Grape read the code the agent is about to edit; Mirabase read a versioned file
that someone already edited. An agent that asks both can point at both sources before it changes anything.

## What this does not do

- It does not write: the Mirabase key is read-only, and neither server is asked to change anything.
- It does not hand context from one server to the other automatically: the client calls each tool separately.
- It does not compare token savings, run a benchmark or add an adapter.
- The `mira.context` request carries the question and the Space id only: no code, no diff and no `.grape/` state.

## Cleanup

```bash
codex mcp remove mirabase-demo
# in the Mirabase checkout, while the starter still runs:
./scripts/self-host.sh console --starter          # Keys: revoke the grape-demo key
docker compose -f compose.quickstart.yml down     # keeps the starter's data
rm ~/.config/mirabase/agent-grape-demo.env
```

Revoke the key in the console before `down`: the console reads its own key from the running engine, so it cannot open
once the starter is stopped. Delete the agent's file too: it still holds the key, and `agent` refuses to run again
while it exists. To delete the starter's data and every key with it, replace `down` with `down -v` and delete the file
the same way. Delete the disposable repository when you are done with it.

## Versions

The Grape excerpt was captured with Grape 1.1.0 (`grape --version`) and Codex CLI 0.173.0 (`codex --version`). Grape's
setup and tool reference: [Grape documentation](https://github.com/gael55x/Grape/tree/main/docs). The Mirabase client
setup is in [docs/mcp.md](../../docs/mcp.md#connect-a-client).
