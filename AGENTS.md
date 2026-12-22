# AGENTS.md

Guide for coding agents working in this repository (Claude Code reads it through `CLAUDE.md`; Codex and other agents
read it directly). People can read it too, but the human entry points are [README.md](README.md),
[CONTRIBUTING.md](CONTRIBUTING.md) and [docs/architecture.md](docs/architecture.md), which this file condenses.
Everything here was checked against the code. If this file and the code disagree, the code and its tests decide: fix
this file in the same pull request.

## What this repository is

Mirabase is one self-hosted engine that gives AI agents a file system, a knowledge base and long-term memory. An
agent writes files, text, web pages and conversations into a **Space**; Mirabase keeps every version, extracts
searchable knowledge and long-term memories (each memory records the file version and the sentence it came from), and
returns what a task needs: a file, search passages, memories, a file card, or a context pack that the context compiler
fits into a token budget.

It is one TypeScript service, the **engine** (`apps/mirabase-engine`), exposing a REST API under `/v2` and an MCP
server at `/mcp`, plus SDKs (TypeScript, Python, Go), a Go CLI and framework integrations. License:
Apache-2.0. Mirabase Cloud, the hosted service, runs the same engine and adds sign-in, teams and billing that are
not in this repository (see [The hosted seam](#the-hosted-seam)); a self-hosted engine has its own console
(`mirabase web`).

## If you were asked to set Mirabase up for someone

This is what the "Let your agent set it up" prompt in the README expects. It needs Git, Docker
(Engine 20.10 or newer with Compose 2.24 or newer, 6 GiB of memory, 12 GB of free disk), a Bash-compatible shell (on
Windows, WSL 2 with Docker Desktop's WSL integration), `curl` and `jq`; no model key and no Node.js. Run every command
from the repository root (after cloning, `cd mirabase`). `./scripts/self-host.sh doctor --starter` checks all of this
and, once the starter runs, its containers and models.

1. Start the starter (engine, PostgreSQL and a small local embedding model; it chooses no answer model). The first
   start pulls the published engine image (about 600 MB to download: a minute on a fast connection, longer on a slow
   one) and downloads the embedding model once (610 MiB); later starts take seconds.

   **Run it in the background and poll.** The first start can outlast the command timeout of most agent tools, and a
   timeout is not a failure: do not start over, do not delete anything. Start it detached with its output in a file,
   then check every 30 to 60 seconds until the log's last line is `up exit 0` (any other number: read the lines above
   it):

   ```bash
   nohup sh -c 'docker compose -f compose.quickstart.yml up -d --wait; echo "up exit $?"' > .mirabase-up.log 2>&1 &
   ```

   ```bash
   tail -n 3 .mirabase-up.log; docker compose -f compose.quickstart.yml ps --format '{{.Service}} {{.State}} {{.Health}}'
   ```

   While the image is pulled, `ps` prints nothing; while the model downloads,
   `docker compose -f compose.quickstart.yml logs --tail 2 embed-model` shows the progress. If your tool has its own
   way to run a command in the background and read its output later, use that instead of `nohup`.

   If `up` fails with `port is already allocated`, another program holds port 4010: ask the user whether to stop
   it, or add `MIRABASE_PORT=4020` to `.env` in the repository root and run `up` again. If `up` fails otherwise,
   `./scripts/self-host.sh doctor --starter` names the cause and the fix (a failed model download, a blocked network,
   too little memory or disk); `docker compose -f compose.quickstart.yml logs engine` says why a later step fails.

2. Show the loop (write, edit, history, search; with a model also memories and a cited answer). The demo runs inside
   the container and needs no variables. Without a model it says which steps it skipped; that is not a failure:

   ```bash
   docker compose -f compose.quickstart.yml exec -T engine node dist/starter/main.js demo
   ```

3. Load the API URL and the root key. Shell variables do not survive between separate commands in most agent tools,
   so put this line at the start of every command that uses `MIRABASE_API_URL` or `MIRABASE_API_KEY`, in the same
   shell invocation:

   ```bash
   eval "$(docker compose -f compose.quickstart.yml exec -T engine node dist/starter/main.js env)" && test -n "$MIRABASE_API_KEY"
   ```

   The API is on `http://127.0.0.1:4010` (`MIRABASE_PORT` changes it). Do not print the key in full.

4. Connect the user's client and install the official skills for it. Ask which client they use, and whether the
   agent may only read or also write (the `viewer` or `editor` role). In one shell invocation that starts with
   step 3, create a key for the agent for the `default` Space
   ([docs/mcp.md, "Give the agent its own key"](docs/mcp.md#give-the-agent-its-own-key)): the `memory:confirm` recipe
   for an agent that writes, the read-only recipe for one that only reads. Save it as
   [docs/mcp.md](docs/mcp.md#keep-revoke-and-replace-the-key) describes (`~/.config/mirabase/agent.env`).
   `./scripts/self-host.sh agent --starter` (add `--read-only` for a reader) does all of this in one command and
   prints the client lines; it needs no step 3. Never write the root key into a client configuration: it can do
   everything in the tenant, including issuing keys.

   Then set the client up with the skills from [mirabase/skills](https://github.com/mirabase/skills), as
   [docs/mcp.md, "Connect a client"](docs/mcp.md#connect-a-client) describes:

   - **Claude Code:** install the plugin (`claude plugin marketplace add mirabase/skills`, then
     `claude plugin install mirabase@mirabase`). Before you run them, tell the user that its hooks run at every
     session start and save the text of each conversation to this Mirabase. The plugin brings its own MCP entry:
     do not also run `claude mcp add`, and if `claude mcp get mirabase` shows an entry added earlier, ask the user
     before you remove it. The plugin reads the key from the shell that starts Claude Code, so give the user the
     line to start it with: `. ~/.config/mirabase/agent.env && MIRABASE_API_KEY="$AGENT_KEY" claude`. Check with
     `claude plugin list`.
   - **Codex:** add the server (`codex mcp add`, which stores the variable's name, not the key) and copy the skill
     folders into `~/.agents/skills/`; tell the user to load `agent.env` before starting Codex. Check with
     `codex mcp list`.
   - **Another client:** add the server from its section or the `mcpServers` JSON. If the client reads Agent
     Skills, copy the skill folders into its skills directory; if not, say that it gets the tools only.

   With a read-only key the skills are installed all the same; conversations cannot be saved with it, so for Claude
   Code add `export MIRABASE_CAPTURE=off` to `agent.env`. Use the tools-only setup (for Claude Code,
   `claude mcp add --scope user`; without `--scope user` the server is available only in the directory where you
   ran the command) only when the user asks for it.

   **The new server appears only after the client restarts.** A client reads its MCP configuration and its plugins
   when it starts, so the session you are running in, if it is that client, will not see the `mira.*` tools or the
   skills: the client's own list (above) is the check that it worked. Tell the user to quit and
   reopen the client, or to start a new session, before they try the tools; do not report failure because the tools
   are missing from your own tool list.

Afterwards:

- Tell the user how to open the console: `./scripts/self-host.sh console --starter` (it needs the CLI:
  `brew tap mirabase/tap && brew trust --tap mirabase/tap && brew install mirabase/tap/mirabase` or
  `npm install -g @mirabase/cli`). It lists the files, memories, the agent with its Space and its key.

- No answer model is chosen. Search by meaning already works (the bundled embedding model); answers return
  `503 answer_not_configured` and no memories are extracted until a model is connected. Tell the user so, and ask them
  to export one provider key in the shell you run in (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`,
  `GEMINI_API_KEY`, `DASHSCOPE_API_KEY`, `OPENROUTER_API_KEY`, …) or to start Ollama, then run
  `./scripts/setup-models.sh --yes`: it writes `.env`, restarts the engine and prints a pass or fail line per model
  ([docs/configuration.md](docs/configuration.md#models)). Never ask the user to paste a key into the conversation.
  Always pass `-f compose.quickstart.yml` to Compose: without it, Compose uses `docker-compose.yml`, which is a
  different deployment.
- The starter is for local evaluation on `127.0.0.1`, with evaluation data; keep it there. For real data, with automatic
  TLS, generated secrets, a vector index and an object store, run `./scripts/self-host.sh up` (docs/self-hosting.md).
- `docker compose -f compose.quickstart.yml down` stops the starter and keeps its data;
  `docker compose -f compose.quickstart.yml down -v` deletes the data and the key too.

A running engine also describes itself to agents at `GET /llms.txt`, and the full API at `GET /v2/openapi.yaml`.

## Layout

```
apps/mirabase-engine/      the engine (package @mirabase/engine); source in src/, one directory per module
packages/                  pure building blocks, each its own package: chunking, database, document-parsing,
                           evidence, lexical, plugin-api (the published plugin interface), retrieval-policy,
                           text-boundaries
templates/                 create-mirabase-plugin: scaffolds a plugin project (not in the pnpm workspace)
schema/                    TypeSpec source of the API (developer.tsp, developer/); output in tsp-output/developer/
sdk/                       TypeScript SDK (@mirabase/sdk; source in src/developer/)
sdk-python/                Python SDK (mirabase)
sdk-go/                    Go SDK
clients/mirabase-cli/      Go CLI: mount, sync and archive a Space
integrations/              separate pnpm workspace: framework integrations (js/, python/), MCP host configs and
                           installer (mcp/), importers from other memory services (migrate/)
examples/                  runnable examples, and a stand-in for a model for demos and tests (stub-model/)
deploy/                    Helm chart (helm/), AWS template (aws/), Caddy TLS proxy (caddy/), embedding model
                           setup (embeddings/), starter database init (quickstart/)
docs/                      user, operator and contributor documentation
scripts/                   dev stack and setup (dev/), boundary checks (architecture/), quality checks (quality/),
                           Git hooks (hooks/), release publishing (publish/)
compose.quickstart.yml     the starter; docker-compose.yml is the one-machine deployment
architecture.modules.json  module boundaries and the engine's layers, enforced by pnpm check:boundaries
```

Inside `apps/mirabase-engine/src/`, the main directories have a short `README.md` (entry points and invariants):
`access`, `adapters`, `cloud-api`, `consolidation`, `developer-api`, `entries`, `ingest`, `jobs`, `lifecycle`,
`memory`, `paths`, `recall`, `search-projection`. Read the one for the directory you change.

Two directory names are historical: `cloud-api/` is the delivery of the API (HTTP `/v2` and MCP) together with many
of its use cases; `developer-api/` is the API's deployment configuration and its integration test suite, not routes.

## Build, test, run

Toolchain: Node.js 24 (`.nvmrc`), pnpm through Corepack (`corepack enable pnpm`; the version is in `package.json`),
Docker with Compose v2. Python 3.11+ for the Python SDK, Go (version in `clients/mirabase-cli/go.mod`) for the CLI and
the Go SDK. `./scripts/dev/setup.sh` checks all of them and sets up the checkout; it never installs system packages.

| Task | Command |
|---|---|
| Install | `pnpm install --frozen-lockfile` |
| Build every package of the root workspace | `pnpm build` |
| Type-check every package of the root workspace, engine tests included | `pnpm typecheck` |
| Lint, versions and module boundaries | `pnpm lint` (includes `pnpm check:boundaries`) |
| Tests that need no database or network | `pnpm test` (`test:packages`, `test:unit`, `test:sdk`) |
| Python SDK, CLI, Go SDK | `pnpm test:python`, `pnpm test:go`, `(cd sdk-go && go test ./...)` |
| One engine test file without a database | `pnpm --filter @mirabase/engine exec vitest run --config vitest.unit.config.ts src/<dir>/<file>.test.ts` (a file that needs the database is not in this tier and reports "No test files found") |
| Database-backed engine tests | `pnpm test:stack:up`, then `pnpm test:integration` (all) or `pnpm --filter @mirabase/engine test src/<dir>/<file>.test.ts`; `pnpm test:stack:down` |
| Engine and console from source, reloading on change (foreground; Ctrl-C stops, data stays) | `pnpm dev`; API on `http://127.0.0.1:4379`, console on `http://127.0.0.1:4380`; [docs/develop.md](docs/develop.md) |
| Lint, type-check and the engine's unit tests in one command | `pnpm check` |
| Engine from source in the background, with data | `pnpm dev:stack`, then `eval "$(scripts/dev/stack.sh env)"`; API on `http://127.0.0.1:4379` |
| Rebuild and restart the API, keeping data | `./scripts/dev/start-api.sh` |
| Stop the source stack and delete its data | `pnpm dev:stack:down` |
| Integrations (a separate pnpm workspace) | `cd integrations && pnpm install && pnpm sdk && pnpm -r test`; `pnpm test:python` there for the Python ones |
| Regenerate the API document | `npm --prefix schema run compile` |
| Regenerate SDK types from it | `pnpm --filter @mirabase/sdk codegen` |
| Regenerate the environment reference and `.env.example` | `pnpm env:reference` |

Notes:

- `pnpm test:unit` runs the engine test files that never open a database. Which files those are is decided
  mechanically (`src/testing/unit-tier.ts`); the unit tier installs a database driver that throws, so a misclassified
  test fails loudly instead of connecting to whatever is running.
- The test stack is `docker-compose.test.yml` (PostgreSQL on port 54329; `MIRABASE_TEST_PG_URL` and
  `MIRABASE_TEST_QDRANT_URL` point elsewhere). One test database serves one run at a time.
- Some integration tests need `ffmpeg`, `ffprobe`, LibreOffice or an S3-compatible store; without them those cases
  are skipped with a reason (outside CI).
- Before you finish: `pnpm check` (`pnpm lint`, `pnpm typecheck` and `pnpm test:unit`), and the tests for each area
  you changed (CONTRIBUTING.md has the table "Which tests to run").
- `docs/quickstart.md` is the four-step quickstart also published on mirabase.io; the longer tour with curl is
  `docs/walkthrough.md`. Pages with `site:` in their front matter follow `docs/contributing-docs.md`.

## The three layers and the context compiler in the code

Paths are relative to `apps/mirabase-engine/src/` unless they start with `packages/` or `schema/`.

| Part | What it is | Where it lives |
|---|---|---|
| 1. Versioned files | Spaces of path-addressed files; every write of new content is an immutable version; branches, diffs, reverts, trash | `paths/` (the path tree; `store.ts` is the only writer), `entries/` (Entries and versions), `branches/`, `snapshots/`, `lifecycle/` (delete, purge, retention); HTTP in `cloud-api/file-write.ts`, `cloud-api/resources/developer-file-routes.ts` |
| 2. Extracted knowledge | Each version parsed, chunked, embedded and indexed (full text, vectors, tables) | `jobs/` (the queue), `ingest/` (one `stage-*.ts` per job stage), `adapters/parsers.ts` and `adapters/extraction.ts` (parsing in isolated threads), `packages/chunking`, `packages/lexical`, `search-projection/` (vector index), `tables/`, `fresh-text/` (small text searchable at once) |
| 3. Memory with provenance | Memories distilled from files and conversations, one provenance row per supporting sentence; edits re-anchor, deletes suspend, purges remove | `consolidation/entry-distillation.ts` (called from `ingest/stage-distill.ts`), `memory/facts.ts` (the one path that writes distilled facts), `memory/provenance.ts`, `memory/forgetting.ts`, `memory-store/` (memories written directly), `dreaming/` (optional consolidation) |
| Context compiler | One pack per task within a token budget; cited answers that abstain without evidence; file cards | `recall/` (candidates, fusion, `recall-authority.ts`), `recall/context-router/` (`route-context.ts`), `cloud-api/resources/developer-retrieval-routes.ts` (search, context, answer), `cloud-api/resources/file-card.ts` |

The request path, step by step with file names, is in
[docs/architecture.md, "The request lifecycle in code"](docs/architecture.md#the-request-lifecycle-in-code).

## Conventions

For pull request reviews, follow the [repository review rules](docs/review-bot.md#review-rules).

Before merging, a reviewer checks that a pull request meets the bar in
[CONTRIBUTING.md](CONTRIBUTING.md#what-we-check-before-merging): one change per pull request; a bug fix or behaviour
change comes with a test that fails without it; where the TypeScript, Python and Go SDKs share a function, all three
behave the same; `CHANGELOG.md`, the docs, README files and help text are literally true. Confirmed bugs, regressions
and security issues are fixed before merge; nits and pre-existing issues can be follow-ups.

The rules below are enforced by tests or checks; the check is named so you can run it.

**Layers and boundaries.** Every engine directory belongs to one layer in `architecture.modules.json`
(`featureReport.layers`): kernel < platform < providers < engine < domain < pipelines < delivery < composition. A new
directory fails `pnpm check:boundaries` until it is placed. A new import from an inner layer to an outer one fails
unless it is listed in `scripts/architecture/engine-upward-edges.json`; fix the import instead of adding to the list.
Nothing outside delivery and composition imports them. The packages under `packages/` are imported only through
their root export.

**Tenancy and permissions.**

- Identity, tenant and capabilities come from the server-side directory, never from a request body: identity fields
  such as `tenant_id`, `user_id` or `principal_id` in a request body are refused with `403 identity_override`
  (`access/auth/context.ts`).
- Every SQL statement runs with the tenant set, and row-level security isolates tenants. A new table with a `tenant`
  column gets row-level security, enabled and forced, with the statements of `migrations/tenant-rls-sql.ts`;
  `migrations/core-baseline.test.ts` pins the tables that have none, and a table missing from both fails there.
- Reads of an Entry go through the SQL predicates of `access/space-access.ts` (Space membership, directory limits,
  key tag limits). Narrowing is applied in SQL there, so every read that uses the predicates gets it; do not
  re-implement a visibility check elsewhere.
- Retrieval candidates are only leads. A new retrieval source returns candidate ids; it does not read content or decide
  access. Every candidate goes through `rehydrateAuthorizedRecallCandidates` (`recall/recall-authority.ts`), which
  rechecks access and the current version against the main database.
- Check capabilities with `requireCapability` (`access/auth/capabilities.ts`).
- An MCP tool is exactly one `/v2` request (`cloud-api/mcp/developer-bridge.ts`), so it has no authorization rules of
  its own.

**Writes.** A write route with a Space in its path takes the Space write slot (`withSpaceWriteSlot`,
`cloud-api/developer-limits.ts`) and writes inside `cloud-api/space-write-transaction.ts`. The path tables are written
only through a `PathWriter`, which `openPathWriter` (`paths/store.ts`) hands out under the Space write lock. Versions
are never changed after they are written; a revert or rename writes a new version. A write that changes what an
Entry looks like records it in the change feed with `recordChange` (`change-feed/feed.ts`). Enqueueing a job calls
`signalJobReady` (`jobs/wakeup.ts`).

**Untrusted bytes.** Parsers of uploaded or fetched content run only in the isolated worker threads of
`adapters/extraction.ts`, with time and memory limits; a DOM is built only through `adapters/dom.ts`.
`adapters/extraction-isolation.test.ts` fails when other runtime code calls a parser directly.

**Migrations.** Numbered, checksummed, and never edited after release; fix a mistake with a new migration. Migrations
never run when the server starts (`node dist/migrate.js` is a separate step); only the starter (`dist/starter/main.js`) runs them itself on start. The sequence is `open-registry.ts`: it
starts at the baseline (migration 1) and the next migration takes the next number. The number in a pull request is
provisional. Rules: `migrations/README.md`.

**Configuration.** The engine reads settings through `engine.env`, which only carries the names in `CONFIG_KEYS`
(`engine.ts`); `contract-tests/engine-env-reads.test.ts` fails when a name read through it is not allowed. Describe a
new variable in `docs/environment-variables.json`, then run `pnpm env:reference`.

**Errors.** An error code returned by `/v2` has a remediation entry in `cloud-api/developer-remediation.ts`.

**Text.** Comments, commit messages and user-facing text are in English. Commits are signed off (`git commit -s`)
and use `kind(area): summary` (`feat`, `fix`, `docs`, `test`, `perf`, `refactor`, `build`, `ci`, `chore`).

### Tests that pin public surfaces

When one of these fails, the surface changed: update the description on purpose, do not loosen the test.

| Test | Pins |
|---|---|
| `contract-tests/open-route-spec.test.ts` | Every route the open build registers is in `schema/tsp-output/developer/openapi.public.yaml`, and the reverse |
| `contract-tests/mcp-tool-spec.test.ts` | The MCP tool list in the API description (`-u` regenerates it) |
| `cloud-api/mcp/token-budget.test.ts` | The size of the tool definitions, which are resent on every connection |
| `developer-api/mcp-routes.test.ts` | Every MCP tool against its REST route |
| `developer-api/write-root-guard.test.ts`, `read-root-guard.test.ts`, `space-write-slot.test.ts`, `key-metadata-scope.test.ts` | Every `/v2` route has a case for directory limits, the Space write slot and key tag limits |
| `migrations/core-baseline.test.ts` | The core migration sequence and its released checksums, and the pinned list of tables without row-level security |
| `node scripts/quality/env-reference.mjs --check` | `docs/environment-variables.md` and `.env.example` match the variables the code reads |
| `pnpm --filter @mirabase/sdk codegen:check` | The SDK types match the API document |

## Before you change these, ask in an issue

Authentication, permissions, tenancy, migrations, `paths/normalize.ts` (its results are stored: changing it changes
which stored paths match), the public API and the data model. These need a maintainer from the start, and changes to
the public API or the data model follow the `rfc` process in [GOVERNANCE.md](GOVERNANCE.md).

## Recipes

See [Extending Mirabase](docs/architecture.md#extending-mirabase) for worked examples.

**Start a self-hosted plugin.** From the repository root, run `pnpm --filter @mirabase/plugin-api build`, then
`node templates/create-mirabase-plugin/index.mjs ../my-plugin --plugin-api "file:$PWD/packages/plugin-api"`.
Adapt the sample provider, MCP tool and tests in `../my-plugin`. In that directory run `npm install`,
`npm run check` and `npm test`. The check calls providers, so use a local stub for paid services.
Set `MIRABASE_PROVIDER_PLUGINS` to the absolute path of `plugin.mjs` inside the deployment and restart the engine.
Plugins run with engine privileges. See [Package a plugin](docs/develop.md#package-a-plugin).

**Add a model provider or MCP tool.** Register the provider under a new id and select it with the port's setting
(`adapters/fixtures/example-embedding-plugin.mjs`). A new built-in protocol goes in `adapters/` and the port's
`create*FromEnv`. Plugin tools use `api.mcpTool.register`. Their `run` receives only `forward` and `signal` as
context and forwards requests to `/v2` as the caller (`cloud-api/mcp/plugin-tools.ts`).

**Add a text-like file type.** Adapt `adapters/fixtures/example-ics-parser-plugin.mjs` as your `plugin.mjs`. Use
`api.parser.register(id, { extensions, mediaTypes, parse })` with at least one unclaimed extension or media type.
Built-in formats are reserved. The extraction worker loads the plugin file and calls `parse({ filename, mime, bytes })`
under its time and memory limits. Return `{ content }` with text or add `format: "markdown"`.
The CLI checks parser registration. To verify output, replace the sample MCP tool test with a test that imports
`checkFileParser` from `@mirabase/plugin-api` and asserts `(await checkFileParser(id, parser, { sample })).ok`
for a representative file. See [Add a file parser](docs/develop.md#add-a-file-parser) for the registry and worker tests.

**Add a built-in parser for a new modality.** Route it in `adapters/parsers.ts` and `ingest/stage-parse.ts`.
Register it in `EXTRACTION_TASKS` (`adapters/extraction-tasks.ts`) and call it through `adapters/extraction.ts`.
Update `IN_THREAD_PARSERS` and `PARSER_MODULES` in `adapters/extraction-isolation.test.ts`.

**Add a processing hook.** Use `api.hooks.register` with `beforeIngest` for parsed text or `afterRetrieve` to drop
or rewrite results in an authorized context pack. See `adapters/fixtures/example-pii-redaction-plugin.mjs` and
[hook coverage](docs/providers.md#hooks).

**Add a `/v2` route.** Describe it in TypeSpec under `schema/developer/` and compile; register the handler in the
matching `cloud-api/resources/developer-*-routes.ts` with the use case in its own module; call `requireCapability`,
and `withSpaceWriteSlot` for a write with a Space in its path; add the route to the four route-table checks above;
add any new error code to `cloud-api/developer-remediation.ts`; regenerate the SDK types
(`pnpm --filter @mirabase/sdk codegen`); add a `CHANGELOG.md` entry.

**Add an MCP tool.** One `developerTool` definition in `cloud-api/mcp/developer-tools.ts` whose `run` forwards one
`/v2` request; add it to `DEVELOPER_MCP_TOOLS`, `DEVELOPER_MCP_TOOL_NAMES` (with a `group` from
`DEVELOPER_MCP_TOOLSETS`) and `DevMcpToolName` in `schema/developer/mcp.tsp`; regenerate the tool list with
`pnpm --filter @mirabase/engine exec vitest run --config vitest.unit.config.ts src/contract-tests/mcp-tool-spec.test.ts -u`,
then `npm --prefix schema run compile`; run `token-budget.test.ts` (unit tier, same command without `-u`) and
`developer-api/mcp-routes.test.ts` (needs the test stack). Example: `cloud-api/mcp/tool-recipe.test.ts`.

**Add a migration.** Next free number in `migrations/`, listed at the end of `CORE_MIGRATIONS` (`open-registry.ts`),
with a `verify` function; give a new table with a `tenant` column the statements of `tenant-rls-sql.ts` (tables
without one are pinned in `core-baseline.test.ts`; rules in `migrations/README.md`); declare
`backwardCompatible: true` only when the previous release works unchanged on the migrated database.

**Add a background step on every version.** A `stage-*.ts` in `ingest/` and the stage in `jobs/types.ts`. A stage
commits under its job lease; a worker that lost the lease cannot commit.

## The hosted seam

The open build is the engine as it is self-hosted. The hosted service reaches into it through two typed seams and
nothing else:

- `cloud-api/hosted-extension.ts` (HTTP): hooks that `registerDeveloperRoutes` calls; the open app
  (`developer-app.ts`) passes none.
- `hosted-seam/ports.ts` (deep): ports such as usage charges and model-call admission. With no port installed, each
  behaves as "feature off". Ports are read when they are called, never at module load.

Hosted-only code is not in this repository. Do not add code that assumes it, and do not import around the seams:
`pnpm check:boundaries` fails when an open entry point reaches hosted-only code, and configuring a hosted-only
feature (for example `MIRABASE_DEVELOPER_BILLING=on`) stops the open build at startup with a message.

Some comments mention *the App* (Mirabase's own apps, which use the hosted service) or *evo* (an older name for the
API those apps call). Their code is not in this repository either: such a comment explains why the open code behaves
as it does, and the behaviour it describes is all you need.
