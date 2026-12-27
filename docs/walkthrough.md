# Work with versioned files in Mirabase using curl

In this walkthrough, you use curl to write a file, edit it, compare versions, revert a change and work on a branch. It runs on a self-hosted starter and ends with search and connecting an MCP client. The [Quickstart](quickstart.md) is shorter: it makes the first calls in four steps.

## 1. Start the starter

You need Git and Docker; `curl` and `jq` for the examples below. No Node.js, Python or database on your machine.

| | Needed |
|---|---|
| Machine | macOS (Apple Silicon or Intel) or Linux (amd64 or arm64); on Windows, WSL2, with the repository cloned inside WSL by WSL's own `git` ([Self-hosting](self-hosting.md#what-you-need) has the repair for a clone made by Git for Windows) |
| Docker | Engine 20.10 or newer with Compose 2.24 or newer (Docker Desktop, OrbStack, Colima, or `docker-ce` with `docker-compose-plugin`), with 6 GiB of memory |
| Disk | 12 GB free before the first start |
| Tools | `git`, `curl`, `bash`; `jq` for the examples on this page |

[Self-hosting](self-hosting.md#what-you-need) says why each is needed, and `./scripts/self-host.sh doctor --starter` checks them.

```bash
git clone --branch v0.12.0 --depth 1 https://github.com/mirabase/mirabase.git && cd mirabase
docker compose -f compose.quickstart.yml up -d --wait
eval "$(docker compose -f compose.quickstart.yml exec -T engine node dist/starter/main.js env)"   # MIRABASE_API_URL, MIRABASE_API_KEY
```

`curl -fsSL https://raw.githubusercontent.com/mirabase/mirabase/main/scripts/install.sh | sh` does the first two lines without Git: it downloads the latest release into `./mirabase`, starts it, asks which model to use when it finds a provider key or Ollama, and prints the `eval` line to run next ([Starter](self-hosting.md#starter)).

This is the [starter](self-hosting.md#starter): the engine, PostgreSQL, and a small embedding model that runs on your CPU. No answer model is chosen for you. It is for trying Mirabase, not for real data. The first start pulls the published engine image (about 600 MB to download: a minute on a fast connection, longer on a slow one) and downloads the embedding model once (610 MiB); later starts take seconds. If you change `MIRABASE_PORT`, run the `eval` line again. The first start migrates the database, opens a tenant called `local` with a root key, and serves the API on `http://127.0.0.1:4010`. If a command fails, `docker compose -f compose.quickstart.yml logs engine` shows why.

To work on Mirabase itself, run the source stack instead: with Node.js 24 (`.nvmrc`), pnpm (`corepack enable pnpm`) and `openssl`, `pnpm install && pnpm dev:stack && eval "$(scripts/dev/stack.sh env)"` builds the engine, starts the main database, the vector index and an object store in Docker, and serves the API on `http://127.0.0.1:4379`. Running it again reuses the data and the key (also in `.dev-stack/bootstrap.json`).

Steps 1 to 6 and step 8 need no model key: search ranks by meaning with the bundled embedding model. Step 7 (an answer) and memory extraction need a language model, and none is chosen for you: export one provider key (or run Ollama) and run `./scripts/setup-models.sh`, which asks which model to use ([Configuration](configuration.md#models)). To walk through step 7 without a model, `./scripts/setup-models.sh --provider stand-in` connects a stand-in that quotes the best-matching sentence back; it is not a language model, so do not import your own files with it.

The commands below use `curl -fsS`: a failed request stops with an error instead of printing an error body as if it were a result. To see the error body, run the command again with `--fail-with-body` in place of `-f`.

```bash
curl -fsS "$MIRABASE_API_URL/v2/whoami" -H "Authorization: Bearer $MIRABASE_API_KEY" | jq .
```

## 2. Write a file

The request body is the file. The path is in the query; `default` is the Space every tenant has.

```bash
FILES="$MIRABASE_API_URL/v2/spaces/default/files"
V1=$(curl -fsS -X PUT "$FILES?path=/notes/launch.md" \
  -H "Authorization: Bearer $MIRABASE_API_KEY" -H "Content-Type: text/markdown" \
  --data-binary $'The launch is on March 14.\nTina owns the checklist.\n' | jq -er .version_id)
echo "$V1"
```

## 3. Read it, then edit it safely

The `ETag` header is the id of the version you read, in quotes. Sending it back as `If-Match` makes the edit fail with `412` if someone changed the file in between; the example builds the header from `$V1`, which is the same value.

```bash
curl -fsS -i "$FILES?path=/notes/launch.md" -H "Authorization: Bearer $MIRABASE_API_KEY"

curl -fsS -X PATCH "$FILES?path=/notes/launch.md" \
  -H "Authorization: Bearer $MIRABASE_API_KEY" -H "If-Match: \"$V1\"" -H "Content-Type: application/json" \
  -d '{"edits": [{"old_text": "March 14", "new_text": "March 21"}]}' | jq -e '{version_id, previous_version_id}'

curl -fsS "$FILES?path=/notes/launch.md" -H "Authorization: Bearer $MIRABASE_API_KEY"
```

The last command prints the edited file:

```text
The launch is on March 21.
Tina owns the checklist.
```

## 4. Look at the history

```bash
curl -fsS "$FILES/versions?path=/notes/launch.md" -H "Authorization: Bearer $MIRABASE_API_KEY" | jq -e '[.data[].id]'

curl -fsS "$FILES/diff?path=/notes/launch.md&from=$V1" -H "Authorization: Bearer $MIRABASE_API_KEY" | jq -er .unified_diff

curl -fsS -X POST "$FILES/revert?path=/notes/launch.md" \
  -H "Authorization: Bearer $MIRABASE_API_KEY" -H "Content-Type: application/json" \
  -d '{"version_id": "'"$V1"'"}' | jq -e '{latest_version_id}'
```

A revert writes the old content as a new version; nothing is lost.

## 5. An agent works on a branch

Main does not change until the merge, and the merge applies everything or nothing.

```bash
BRANCHES="$MIRABASE_API_URL/v2/spaces/default/branches"
BRANCH_ID=$(curl -fsS -X POST "$BRANCHES" -H "Authorization: Bearer $MIRABASE_API_KEY" \
  -H "Content-Type: application/json" -d '{"name": "agent/checklist"}' | jq -er .id)

curl -fsS -X PUT "$FILES?path=/notes/checklist.md&branch=$BRANCH_ID" \
  -H "Authorization: Bearer $MIRABASE_API_KEY" -H "Content-Type: text/markdown" \
  --data-binary $'- [ ] Freeze the API\n- [ ] Publish the SDK\n' | jq -e '{path, changed}'

curl -fsS "$BRANCHES/$BRANCH_ID/diff" -H "Authorization: Bearer $MIRABASE_API_KEY" | jq -er '.data[] | "\(.change) \(.path)"'

curl -fsS -X POST "$BRANCHES/$BRANCH_ID/merge" -H "Authorization: Bearer $MIRABASE_API_KEY" \
  -H "Idempotency-Key: merge-$BRANCH_ID" -H "Content-Type: application/json" \
  -d '{"message": "Add the launch checklist", "on_conflict": "abort"}' | jq -e '{state, merged}'
```

## 6. Search your files

```bash
curl -fsS -X POST "$MIRABASE_API_URL/v2/retrieval/search" \
  -H "Authorization: Bearer $MIRABASE_API_KEY" -H "Content-Type: application/json" \
  -d '{"query": "who owns the checklist"}' | jq -e '[.data[:3][] | {path, version_id}]'
```

Each hit names the file and the exact version it came from. Without `space_ids`, search covers every Space the key can read. A text file of up to 64 KiB written to main is searchable on the next request. Larger text, other formats (PDF, Office documents, images, audio) and files that arrive through a branch merge, such as the checklist from step 5, become searchable once a worker has processed them; embeddings and memories are also added in the background. If a file is missing, take its current version id and check its status, then search again:

```bash
V=$(curl -fsS "$FILES/versions?path=/notes/checklist.md" -H "Authorization: Bearer $MIRABASE_API_KEY" | jq -er '.data[0].id')
curl -fsS "$MIRABASE_API_URL/v2/versions/$V/status" -H "Authorization: Bearer $MIRABASE_API_KEY" | jq -e '{state, searchable}'
```

## 7. Ask a question

```bash
curl -fsS -X POST "$MIRABASE_API_URL/v2/retrieval/answer" \
  -H "Authorization: Bearer $MIRABASE_API_KEY" -H "Content-Type: application/json" \
  -d '{"question": "When is the launch, and who owns the checklist?"}' | jq .
```

This step needs a language model: until you choose one, the request returns `503 answer_not_configured`. Export one provider key (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, …) or run Ollama, then run `./scripts/setup-models.sh` ([Configuration](configuration.md#models)); `--provider stand-in` connects the stand-in instead, which quotes the best matching sentence. By hand: put `LLM_BASE_URL`, `LLM_MODEL` and `LLM_API_KEY` in `.env` next to `compose.quickstart.yml` and run `docker compose -f compose.quickstart.yml up -d --wait` again (with the source stack, add them to `.env.dev` and run `pnpm dev:stack`; on the [one-machine Compose stack](self-hosting.md#docker-compose-one-machine), add them to `.self-host/engine.env` and run `docker compose up -d --wait`). Then the answer cites `/notes/launch.md` at the version the revert created, or abstains when nothing supports an answer.

## 8. Connect an agent over MCP

This step uses Claude Code; [MCP](mcp.md) has the commands for other clients. First give the agent [its own key](mcp.md#give-the-agent-its-own-key), which sets `AGENT_KEY`. Never put the root key into a client configuration: it can do anything in the tenant, including issuing keys.

```bash
claude mcp add --transport http --scope user mirabase "$MIRABASE_API_URL/mcp" \
  --header "Authorization: Bearer $AGENT_KEY"
```

Without `--scope user`, the server is available only in the directory where you ran the command.

The agent now has the tools listed in [MCP](mcp.md#tools), such as `mira.files.read`, `mira.search` and `mira.context`, on the same files and versions.

## Next

- This whole page as one script: `examples/quickstart.sh` with curl, or `examples/quickstart.mjs` with the TypeScript SDK. Write, edit, revert and search with the Python SDK: `examples/quickstart.py`.
- [Concepts](concepts.md), [REST API](api.md), [Self-hosting](self-hosting.md).
- Stop the starter and keep its data: `docker compose -f compose.quickstart.yml down`. Start it again with `docker compose -f compose.quickstart.yml up -d --wait`.

To start over, delete the data. This cannot be undone:

For the starter (deletes its database, files and root key):

```bash
docker compose -f compose.quickstart.yml down -v
```

For the source stack (stops it and deletes its containers, volumes and `.dev-stack/`, the data and key included):

```bash
pnpm dev:stack:down
```
