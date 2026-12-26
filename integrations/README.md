# Mirabase integrations and examples

Mirabase for the frameworks people build agents with, and small projects that run end to end. The integrations that
provide tools offer the same five under the same names (`mirabase_search`, `mirabase_answer`, `mirabase_read_file`,
`mirabase_write_file`, `mirabase_list_files`); the table says what each package provides. Sources are cited with the
file path and version, and an integration keeps one Space per end user when you give it a client pinned with
`mb.spaceFor(userId)` (`mb.space_for(user_id)` in Python). MCP clients use the engine's own `mira.*` tools.

`mirabase_read_file` gives a long file in parts (20,000 characters each, `maxReadChars` or `max_read_chars` to change
it), with `next_offset` to read on. `mirabase_write_file` replaces a file that is longer than one part only when the
agent has read it to its end, or wrote it; otherwise it answers `not_read_to_the_end` and writes nothing. An agent that
is given the writing tool without the reading tool is not checked.

**Status.** Everything here is `0.12.0`, Apache-2.0, and released with the SDKs under the same version, by the
same release tag: each package is on npm or PyPI and takes the SDK of its own minor version. To change one,
build it from this checkout (see "Develop").

## Integrations

| Integration | Package | What it gives you | Tested against |
| --- | --- | --- | --- |
| [Vercel AI SDK](js/vercel-ai/) | `@mirabase/vercel-ai` | Tools; memory middleware (context in, turns out); Mirabase's cited answer as a streaming model with sources | `ai` 7.0.173 |
| [LangChain.js](js/langchain/) | `@mirabase/langchain` | Retriever (cited documents), chat message history on Mirabase conversations, document loader, tools | `@langchain/core` 1.4.1 |
| [LangChain (Python)](python/langchain/) | `mirabase-langchain` | The same four, for Python | `langchain-core` 1.9.5 |
| [LangGraph (Python)](python/langgraph/) | `mirabase-langgraph` | Long-term memory store (`BaseStore`): items are versioned JSON files, `search` by meaning with no embedder | `langgraph` 1.3.5, `langgraph-checkpoint` 4.4.1 |
| [LangGraph.js](js/langgraph/) | `@mirabase/langgraph` | The same store for LangGraph.js; same file layout, so both can share a Space | `@langchain/langgraph` 1.7.5, `@langchain/langgraph-checkpoint` 1.2.3 |
| [LlamaIndex](python/llamaindex/) | `mirabase-llamaindex` | Five agent tools, retriever, query engine with citations and abstention, reader and memory block for `Memory` | `llama-index-core` 0.14.26 |
| [OpenAI Agents SDK (TS)](js/openai-agents/) | `@mirabase/openai-agents` | Strict tools; `Session` on Mirabase conversations | `@openai/agents` 0.22.0 |
| [OpenAI Agents SDK (Python)](python/openai-agents/) | `mirabase-openai-agents` | Strict tools; `SessionABC` on Mirabase conversations | `openai-agents` 0.28.0 |
| [OpenCode](js/opencode/) (in development) | `@mirabase/opencode` | Plugin: each session starts with a cited context pack from the repository's Space, and what is said is saved there | `@opencode/cli` 2.6.7 |
| [Mastra](js/mastra/) | `@mirabase/mastra` | Tools; memory processor (input: context, output: store the turn) | `@mastra/core` 1.83.0 |
| [CrewAI](python/crewai/) | `mirabase-crewai` | Tools; `Knowledge` searched in Mirabase (no local vector store or embedder); unified `Memory` on Mirabase | `crewai` 1.15.54 |
| [Google ADK](python/google-adk/) | `mirabase-google-adk` | Memory service (`BaseMemoryService`: sessions stored as conversations, memories searched by meaning, one Space per app and user); tools | `google-adk` 2.17.1 |
| [Pydantic AI](python/pydantic-ai/) | `mirabase-pydantic-ai` | Strict `FunctionToolset` (`MirabaseToolset`); memory capability (`MirabaseMemory`: recalled context, background turn storage with `flush()`, per-Space history) | `pydantic-ai-slim` 2.84.0 |
| [Microsoft Agent Framework](python/agent-framework/) | `mirabase-agent-framework` | Recall from a pinned Space before a model call via `MirabaseContextProvider` | `agent-framework-core` 1.29.0 |
| [Haystack](python/haystack/) | `mirabase-haystack` | Retriever (cited passages as `Document`s) for pipelines, saved and loaded without the key | `haystack-ai` 3.6.0 |
| [Hermes Agent](python/hermes/) (in development) | `mirabase-hermes` | Memory provider: recalls memories with their source before a turn, saves the turn after it through an outbox on disk; one Space per profile | `hermes-agent` 0.19.0 |
| [Dify](dify/) | [Mirabase plugin](https://marketplace.dify.ai/plugin/mirabase/mirabase) on the Dify Marketplace | Two read-only tools: file search, and answers with citations | Plugin 0.1.0 |
| [MCP install](mcp/) | `@mirabase/mcp` | Interactive installer that adds Mirabase to the hosts found on a machine, signing in with OAuth or using an API key; copy-paste configs and install links for Claude Code, Codex, Cursor, Devin Desktop (formerly Windsurf), VS Code, Claude Desktop and DeepSeek Harness (since 0.11.5) (`/mcp/lean` by default) | formats checked 2026-11-17 to 2026-12-22, see its README |
| [Import from Mem0, Zep, Graphiti, Letta, Hindsight, MemOS, LangGraph stores, Supermemory, Cognee, ChatGPT, Claude and Open WebUI exports](migrate/) | `@mirabase/migrate` | One command: detects the export on disk (JSON, JSON Lines, a folder or a ZIP archive) and writes memories, conversations, documents and files to Mirabase with their source ids and times; dry run by default, re-runs add only what is new | shapes read 2026-11-26; Hindsight 2026-12-18; other sources 2026-12-19 |

**Held back from releases:** `mirabase-google-adk`, `mirabase-hermes`, `mirabase-pydantic-ai`, `mirabase-agent-framework` and `mirabase-haystack`. CI tests them with the others, but their
`pyproject.toml` has `[tool.mirabase] release = false`, so the release workflow does not build, check or upload them.
Delete that table to release one with the next version. `@mirabase/opencode` is held back too: its `package.json`
has `"private": true`, so it is not published to npm.

Not built, and why:

- **A LangGraph checkpointer.** A checkpointer writes every step of every thread and lists them by checkpoint id: that
  is short-term state, better kept in LangGraph's own checkpoint savers, and it would make one versioned,
  indexed file per step. Mirabase is the long-term store (`BaseStore`) next to it.
- **Mastra's own `Memory` storage adapters** are thread stores, so Mirabase plugs in as a processor next to them.
- **CrewAI's `StorageBackend`** receives embeddings, not text, so `MirabaseMemory` subclasses CrewAI's `Memory`
  instead (it overrides `model_post_init` and the store and recall methods; the tests run a real `Crew` on 1.15.54).
  Checked against the 1.15.44 source and https://docs.crewai.com/concepts/memory on 2026-11-22.

## Examples

| Example | Stack | Shows | One command |
| --- | --- | --- | --- |
| [chat-with-your-files](../examples/chat-with-your-files/) | Next.js, Vercel AI SDK | Streamed answers with citations (path and version), uploads | `pnpm start` |
| [branch-review](../examples/branch-review/) | Node, Vercel AI SDK | Agent works on a branch, reviewable diff, merge, answer cites the merged version | `pnpm start` |
| [per-user-memory](../examples/per-user-memory/) | Node, Vercel AI SDK | A Space per end user via `ext:` ids, so one user's memories are not recalled for another; distilled memories | `pnpm start` |
| [research-assistant](../examples/research-assistant/) | Python, LlamaIndex | Cited answers, retriever, reader, versioned report file | `uv run --env-file .env research.py` |
| [mcp-setup](../examples/mcp-setup/) | MCP | Configs for four clients, smoke test (MCP and REST see the same version), prompt pack | `pnpm start` |
| [coding-agent-memory](../examples/coding-agent-memory/) | Node, TypeScript SDK | Project memory for a coding agent: a Space per repository, decision records as versioned files, pinned preferences, cited "why did we choose X?" | `pnpm start` |
| [core-loop](../examples/core-loop/) | TypeScript and Python SDKs | Write a file, store a conversation, a context pack for a task, a cited answer | `pnpm start`, `uv run --env-file .env main.py` |
| [langgraph-to-openai-agents](../examples/langgraph-to-openai-agents/) | Python, LangGraph, OpenAI Agents SDK | A LangGraph agent and an OpenAI Agents SDK agent hand off versioned files; a plan goes back when the research it was based on changes | `uv run run.py` |
| [open-multi-agent](../examples/open-multi-agent/) | Node, `@open-multi-agent/core`, TypeScript SDK | A `MemoryStore` in one file to copy: agents in two processes share memory, and a reviewer in a third approves an action | `pnpm start` |

`pnpm dev:stack` on its own has no answer or distillation model. The examples set it up with their **stub model**
([examples/stub-model](../examples/stub-model/)), which quotes evidence and is not a language model; the READMEs say
so where it matters. See [examples/README.md](../examples/README.md) to run them.

## Design

- **Same tools everywhere.** The tool names, descriptions and strict JSON schemas are defined once
  (`js/_shared/tools.ts`, `python/_shared/_shared.py`) and wrapped per framework. `branch` sends file reads and writes
  to a branch for review, `readOnly`/`read_only` drops the writing tool, `include` picks tools, `spaces` widens
  retrieval.
- **Memory never breaks the model call.** The middleware, the processor, the LlamaIndex memory block and the CrewAI
  memory follow the SDK's `wrapOpenAI` rules where they apply: 3 s
  recall timeout, a 30 s pause after three failures, `<` escaped inside `<mirabase_context>`, citation marks removed
  from stored replies, secrets redaction on, `flush()` for short-lived processes. Context is read for every new
  message; the steps of one tool loop share it.
- **Context stays with its message (Vercel AI, Mastra and LlamaIndex's `MirabaseMemory`).** It goes at the end of the
  user message it was read for, and later requests send it there again. As long as a conversation only grows at its end,
  each request is a complete prefix of the next one and the provider's prompt cache stays usable. The memory object
  remembers what it sent, so keep one per conversation. For Vercel AI and Mastra, `saveContext()` and `restoreContext()`
  carry it to another process, or to the next request when each makes a new object.
- **One Space per end user.** Pass `await mb.spaceFor(userId)`; histories and sessions read only that Space, so two
  users with the same session id never share a history. The pinned client selects the Space; who may read it is still
  decided by the key's scope and its principal's role in the Space.
- **Nothing a user types makes a request the service refuses for its length.** The limits of the retrieval endpoints
  (1,000 characters for a search query or a context task, 4,000 for a question, ten earlier turns of 4,000 characters
  for an answer) are kept in one file per language (`js/_shared/limits.ts`, `python/_shared/_shared.py`), checked
  against the specification by a test. A longer query, task or question is cut to its end, and `mirabaseAnswerModel`
  sends the most recent turns.
- **Histories read the recent turns.** A history or session reads the most recent 20 batches (`maxBatches`,
  `max_batches`), one request each, and lists what it left out in `skipped`. See "SDK and API changes", item 5.
- **Framework stores keep the framework's semantics.** The LangGraph stores map `(namespace, key)` to one JSON file
  each under `/langgraph`, with every label and key encoded so Mirabase's case-insensitive names cannot merge two
  keys; Python and TypeScript share the layout (`testing/langgraph-paths.json`). Their files are left out of memory
  distillation unless asked.
- **Shared code is copied, not depended on.** `scripts/sync-shared.mjs` copies the shared files into each package,
  so each publishes on its own; every package's tests fail if a copy is stale.

## Why a separate workspace

The integrations are their own pnpm workspace (`integrations/pnpm-workspace.yaml`) and uv projects, not members of
the core workspace:

- They are built against the SDK users install: the package packed from `sdk/` (`scripts/sdk.mjs`), not the
  workspace sources.
- The frameworks bring several hundred packages (Mastra, LangChain, OpenAI Agents, Next.js). In the core lockfile
  they would enter the engine's installs, its supply-chain checks and `pnpm -r` runs.
- Their dependencies change on their own cadence; the packages are released with the SDKs (`docs/releasing.md`).

So the core's `pnpm -r typecheck` is unchanged, and the integrations have their own gates (below). Biome uses the
root config (with `integrations/biome.json` excluding Python environments).

## Develop

```sh
pnpm install                                   # repository root, once (packing the SDK compiles it)
cd integrations
node scripts/sdk.mjs                           # pack the SDK (sdk/) into .sdk/ (gitignored)
pnpm install && pnpm build && pnpm typecheck && pnpm test && pnpm lint
pnpm test:python && pnpm lint:python           # uv, Python 3.13, one environment per package; the SDK is ../sdk-python, editable
```

Tests run against the SDKs' own fake API servers (`sdk/test-support/fake-developer-server.ts`,
`sdk-python/tests/fake_server.py`) and the frameworks' mock or scripted models: no production calls, no model calls,
and framework telemetry and tracing off.

## SDK and API changes these integrations need

1. **Done: a pinned client scopes `entries.list`, `memories.list` and `audit.events`**
   (TypeScript and Python), as it already did `search`, `context` and `answer`. The conversation store still names
   the Space on its own list call, so it reads one Space whatever client it is given.
2. **Export the memory layer** (`<mirabase_context>` block with escaping, `withoutCitationMarks`, recall timeout and
   pause, background retain, which context was sent with which message) from `@mirabase/sdk/developer` and `mirabase`.
   It is copied into the Vercel AI and Mastra packages now; security-relevant code should live in one place.
3. **Ship the tool specs** (names, descriptions, strict schemas, handlers) in the SDKs, so the integrations and any
   new framework wrap the same definitions.
4. **Done: both SDKs read `MIRABASE_API_URL` from the environment**, as the CLI, the agent plugin
   and `pnpm dev:stack` do.
5. **A structured read of a conversation** (its messages with roles, tool calls and ids). Histories and sessions
   parse the Entry's text view today, so tool calls and their results are not kept. The text view escapes nothing,
   so the conversation store writes and checks its own encoding (`js/_shared/conversation.ts`,
   `python/_shared/_shared.py`): a line inside a message that starts with `[` is escaped, and every batch is marked
   with the number of messages and a digest of their roles. Batches written by other code are not read back.
   It would also end the cost of reading: the API has no way to read the text of several Entries in one request, so a
   new history or session object costs one list request per 100 batches of the session plus one request per batch
   read. The store therefore reads the most recent 20 batches only (`maxBatches`, `max_batches`); at 120
   reads a minute that is still about five new history objects a minute per key (a self-hosted server allows 600
   reads a minute per key by default). The smallest change that removes
   it: `include=text` on `GET /v2/entries`, returning each listed Entry's text view inline up to a size cap, so a
   session is read in one request per page.
6. **`Prefer: wait` on merge** (or a merged-and-indexed signal): right after a merge, an answer still cited the
   previous version for about two seconds, until indexing caught up; `branch-review` polls `files.stat` meanwhile.
7. **Publishing the SDKs** to npm and PyPI, so the integrations' dependencies install without `file:` and path
   sources.
