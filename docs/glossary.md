# Mirabase glossary

The terms used in the API, the SDKs, MCP and these docs. API names are in `code`.

| Term | Meaning |
|---|---|
| Abstain | What an answer does when nothing the key can read supports it: it returns `status: "abstained"` with an empty `answer` and a `reason` instead of guessing. |
| Activity | A summary of recent changes in a Space, grouped by principal and entry. Built from the change feed. |
| Agent key | An API key for an agent principal (`kind: "agent"`), limited to the capabilities and Spaces that agent needs. It should not be a `tenant_admin` key or hold root authority. See [MCP](mcp.md#give-the-agent-its-own-key). |
| Answer | `POST /v2/retrieval/answer`. An LLM answer written from retrieved passages, with citations. Needs a configured LLM. |
| API key | A bearer token that belongs to one principal. It can be limited by capability, Space, tag and expiry; directory limits are set on the principal's Space membership. The token is shown once. |
| `as_of` | An earlier time. A read picks, among what you can read now, what was there at that time: it is a selection under today's permissions, not time travel. A file read by id takes any time; reads of a Space's state (by path, the tree, memories, retrieval) take the last 90 days. Retrieval filters today's index rather than replaying the past, and a context pack at a time leaves out its memory view and other sections of the present. |
| Branch | A separate working tree within a Space. Its changes reach main when the branch is merged. |
| Capability | A permission on a key, such as `knowledge:read` or `knowledge:write`. Each operation names the capability it needs in `x-mirabase-capability`. |
| Change feed | The ordered list of changes in a Space (`GET /v2/spaces/{space_id}/changes`). Webhooks deliver it. |
| Checkpoint | A named snapshot of a branch. You can roll the branch back to it. |
| Chunk | A passage of a parsed file, with its exact offsets in the source. Search returns chunks, and memories too when asked (`include: ["memory"]`). |
| Citation | A reference in an answer or context pack to a passage. It names the entry, the version and the location. |
| Context Compiler | `POST /v2/retrieval/context`. It draws on files, knowledge and memory in every Space the key can read (or the `space_ids` given), rechecks each item against the caller's access and packs the evidence for one task into a cited context pack within a token budget. See [Architecture](architecture.md#the-context-compiler). |
| Context pack | `POST /v2/retrieval/context`. Evidence for a task, packed to fit a token budget (2,500 tokens by default), ready to put in a prompt: the best items whole, further ones as excerpts, the rest as pointers. See [Architecture](architecture.md#the-context-compiler). |
| Conversation | A batch of chat messages sent with `ingest` (`kind: conversation`). Memories are distilled from it. |
| Default Space | The Space every tenant has. Its id alias is `default`; for a caller limited to one Space, such as a key limited to one Space, `default` is that Space. |
| Dense search | Search that compares embeddings, so it finds passages with similar meaning even when the words differ. |
| Diff | The difference between two versions of a file, or between a branch and main. |
| Distillation | The background step that extracts memories from files and conversations. Needs an LLM. |
| Dreaming | Optional consolidation of memories extracted from files and conversations: it checks their quotes and reports unused ones. `MIRABASE_MEMORY_DREAMING`, on in a self-hosted install as on Mirabase Cloud. Only its model-judged stage (`MIRABASE_MEMORY_DREAM_D4`, off by default) calls a model and proposes merges and corrections for review. |
| Embedding | A list of numbers that represents the meaning of a passage. Computed by an embedding model. |
| Entry | The record behind every file, text, URL or conversation you store. It has versions and processing state. A file is an entry with a path. |
| Erase | Removing a memory's text for good (`DELETE /v2/memories/{memory_id}?mode=erase`). Nothing restores it. |
| ETag | The id of the version you read, in quotes. Send it back as `If-Match` to make a write conditional. |
| External id (`ext:`) | A caller-supplied identifier for a Space, written as `ext:<external_id>` and accepted wherever a Space id is used; it lets one call find or create the same Space for an end user without a mapping table. See [Concepts](concepts.md#space-per-user). |
| File card | `GET /v2/spaces/{space_id}/files/card`. What a file holds without reading it: summary, outline with read offsets, memories distilled from it, table columns and the files it was copied or derived from. |
| Forget | Hiding a memory from every read (`DELETE /v2/memories/{memory_id}`). It can be restored for 30 days by default, then it is erased. A forgotten account memory is erased at once. |
| Idempotency key | The `Idempotency-Key` header. On operations that accept it, a retry within 24 hours with the same key, credentials and input replays the first result instead of writing twice. See [REST API](api.md#concurrency-and-retries). |
| Ingest | `POST /v2/spaces/{space_id}/ingest`. Stores a text, a URL or a conversation as an entry. |
| Job | Background work on an entry, such as parsing, indexing or distillation. `GET /v2/jobs/{job_id}` reports its state. |
| Knowledge base | What Mirabase builds from your files for retrieval: chunks with their offsets, embeddings (vectors), the full-text index and summaries. It is derived from the versions and rebuilt as they change. |
| Knowledge item | A fact extracted from a document, kept with the sentence that supports it. Part of the optional knowledge layer (`MIRABASE_KNOWLEDGE_MAP`, on in a self-hosted install and on Mirabase Cloud). |
| Lean MCP endpoint (`/mcp/lean`) | The fixed six-tool MCP endpoint for agents with little context to spare, with short `mira_search`-style names. A Cloud sign-in at plain `/mcp` also gets the lean set; `/mcp` with a key lists every toolset, so `/mcp/full` is not the only way to reach `mira.*`. See [MCP](mcp.md#toolsets). |
| Lexical search | Search that matches the words of the query in the text. Also called full-text search. |
| LLM | Large language model. Mirabase uses one for answers, memory distillation and summaries. |
| Main | The current file tree of a Space, outside any branch. |
| MCP | Model Context Protocol, the standard way for AI agents to call tools. Mirabase serves it at `/mcp`. |
| Memory | A short statement Mirabase keeps about a person, project or decision. It is distilled or written directly, and keeps its provenance. |
| Memory scope | `scope` on a memory: `agent` (only that agent and the Space owner see it), `project` (shared by the whole Space; writing it needs `memory:confirm`) or `account` (only that person). `mira.memory.remember` requires it. See [MCP](mcp.md#tools) and [Security model](security-model.md). |
| `MEMORY.md` | `/.mirabase/memory/MEMORY.md`, a generated, read-only file per Space that indexes its confirmed memories, for an agent starting a session. |
| Merge | Applying a branch to main. A merge of up to 1,000 paths lands all at once or not at all; a larger branch can only be merged by a background job, in chunks (see [Concepts](concepts.md)). |
| Pointer | A one-line item in a context pack: one sentence and the path or entry id and version, for content the agent can read on demand. |
| Principal | Who acts: a person, an agent or an end user. Every version and memory change records its principal. |
| Proposal | A change that waits for a reviewer before it lands on main. |
| Provenance | Where a memory or a version came from: the source text, the principal and the time. |
| Purge | Permanent deletion of an entry from the trash. It cannot be undone. Memories that only this entry supported are deleted with it, and so are the file and any identical copies on the Space's branches. |
| Rerank | A second scoring pass on retrieved passages by a reranking model. Optional. |
| Revert | Writing an earlier version's content as a new version. History is kept. |
| Root key | One principal's key: the tenant's first `tenant_admin` (the Owner). It is created when the tenant is opened: by `bootstrap`, by the starter for tenant `local`, or kept in `.self-host/root-key.json` on the one-machine stack. It can do everything, including issuing keys, so never give it to an agent. |
| Search | `POST /v2/retrieval/search`. Ranked passages, each with its file, version and offsets. |
| Skill | A `SKILL.md` under `/.mirabase/skills/<name>/` in a Space. Context packs offer it to agents by name and description. |
| Snapshot | A read-only copy of a Space's tree at one moment. |
| Space | A container for files and memories, like a project folder. A tenant has one or more. Keys can be limited to some Spaces. |
| Stand-in model | `./scripts/setup-models.sh --provider stand-in`. It is the starter's idle stand-in for a chat model (`examples/stub-model`), for demos, examples and tests. It isn't a language model, so don't use it with your own files. See [Stub model](../examples/stub-model/README.md). |
| Starter | The `compose.quickstart.yml` deployment: it runs the engine, PostgreSQL and a small local embedding model for trying Mirabase and development; it is not for real data. See [Self-hosting](self-hosting.md#starter). |
| Tenant | One account's isolated data in an installation. The database enforces the isolation. |
| Tier | How hard a context request searches: `fast` (lexical search only, no embedding or reranking model), `standard` (the default: lexical and dense search with reranking) or `deep` (as `standard`, with twice as many candidates). |
| Tokens | Units of model text. Context packs and memory files are sized in tokens. |
| Toolset | A named group of MCP tools (`core`, `history`, `memory`, `ingest`, `answer`, `knowledge`). `/mcp?toolsets=` lists only the ones named. See [MCP](mcp.md#toolsets). |
| Trash | Where deleted files go. They can be restored until they are purged: `GET /v2/entries?trashed=true` lists the trash, `POST /v2/entries/{entry_id}/restore` brings an item back at its path. |
| Version | An immutable state of an entry's content. Writing new content creates one; writing identical bytes returns the existing one (`version_created: false`). |
| Webhook | An HTTPS endpoint that receives signed change events from a Space. |
