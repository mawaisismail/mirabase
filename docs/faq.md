# Frequently asked questions

Short answers to what people ask first, each with the page that has the detail. Terms are defined in the [Glossary](glossary.md).

## What Mirabase is

### What is Mirabase?

Mirabase is an open-source context system for AI agents: everything you need to give your agents better context. Agents share versioned files, a knowledge base, long-term memory, and the Context Compiler. They write files and conversations over REST or MCP. Mirabase versions every write, parses and indexes the content for search, extracts memories that cite the file version and sentence they came from, and compiles the context a task needs within a token budget. See [Concepts](concepts.md).

### Is Mirabase related to other products with similar names?

Mirabase is an open-source context system for AI agents; official addresses are [mirabase.io](https://mirabase.io), [github.com/mirabase/mirabase](https://github.com/mirabase/mirabase), npm [@mirabase/sdk](https://www.npmjs.com/package/@mirabase/sdk), and PyPI [mirabase](https://pypi.org/project/mirabase/). It is not related to products or repositories with the same or a similar name from other companies or authors.

### How is Mirabase different from a memory layer for agents?

Services that only store memories keep short facts. Mirabase keeps the source too: it extracts memories from versioned files and conversations, each memory cites the file version and sentence it came from, and it follows the file when the file changes. [mirabase.io/compare](https://mirabase.io/compare) compares it with other memory systems, capability by capability, with a link to each vendor's documentation.

### Is Mirabase a vector database or a RAG framework?

Neither. It uses full-text and vector search internally, but what it stores and returns are files with versions, passages, memories with sources, and a context pack for a task. A Space has three layers over the same data: versioned files, extracted knowledge and memory with provenance. The context compiler reads across all three. See [Architecture](architecture.md).

### What happens to a memory when its source file changes?

Memories tied to sentences that did not change move to the new version immediately. Background jobs re-distill the changed text and replace the memories that came from it. Deleting a file hides its memories, restoring the file brings them back, and purging removes them unless another source still supports them. See [Architecture](architecture.md).

### Can a memory be forgotten, and can that be undone?

Yes. Forgetting a memory hides it immediately, and by default you can restore it within 30 days. A forgotten account memory, one that belongs to a person and to no Space, is erased at once. Erasing a memory is permanent.

## Running it

### Is Mirabase open source?

Yes. The engine, the TypeScript, Python and Go SDKs, the CLI and the framework integrations are under the [Apache License 2.0](../LICENSE). The license does not cover the Mirabase name and logo; see [TRADEMARKS.md](../.github/TRADEMARKS.md).

### Can I self-host Mirabase?

Yes, in four ways that use the same image and migrations: a starter for trying it out, Docker Compose on one machine, Kubernetes with a Helm chart, and an AWS template. A self-hosted deployment has no storage or monthly-write quota unless you set one. See [Self-hosting](self-hosting.md).

### What do I need to try it?

Git and Docker with Compose, 6 GiB of memory and 12 GB of free disk. No model API key and no local Node.js are needed: the starter runs a small local embedding model, and files, versions and search work at once. Answers and memories need a language model that you choose with `./scripts/setup-models.sh`. See the [Quickstart](quickstart.md).

### Does Mirabase need a model API key?

Not to run. Storing, versioning and searching files work without one. On the starter and the one-machine stack search ranks by meaning with a small local embedding model; the Helm chart and the AWS template rank by shared words until you name an embedding endpoint. Extracting memories and writing answers need a chat model, and none is chosen for you: until you connect one, answers return `503 answer_not_configured` and no memories are made. To connect one, export one provider key or run Ollama and run `./scripts/setup-models.sh`. To see the flow without a model, `./scripts/setup-models.sh --provider stand-in` connects a stand-in that quotes sentences back; it is not a language model. See [Configuration](configuration.md#models).

### What does Mirabase run on?

One engine process (Node.js) that serves the API, the MCP server and the background jobs, and PostgreSQL for files, versions, chunks, memories and the job queue. Original files live in an object store or a local directory, and dense vectors in a vector index or, in the starter, in PostgreSQL. There is no separate message broker. See [Architecture](architecture.md).

### Does the engine send telemetry?

No. The engine does not send usage data to us or to anyone else. See [Open source and Mirabase Cloud](editions.md).

### What is the difference between this repository and Mirabase Cloud?

This repository is the complete engine. Mirabase Cloud is the hosted service at [mirabase.io](https://mirabase.io): it runs the same engine and API and adds sign-in, teams and billing, and runs scaling, backups and upgrades for you. The console is in both: a self-hosted engine has it on your machine with `mirabase web`. See [Open source and Mirabase Cloud](editions.md).

### Can I move between Mirabase Cloud and a self-hosted engine?

Your code can: both run the same API, so only the address and the key change. Your files can: export each Space as an archive and import it on the other side. The archive format is the same everywhere. The [steps](self-hosting.md#from-the-starter-to-the-one-machine-stack) are written for moving from the starter to the one-machine stack; for Mirabase Cloud, use its address and a key issued there. Memories, texts and conversations added through `ingest`, and version history do not move; the destination distills the imported files again. [Open source and Mirabase Cloud](editions.md#moving-data-between-deployments) lists what moves and what stays behind.

## Connecting agents and code

### Does Mirabase have an MCP server?

Yes. The engine serves an MCP server at `/mcp`, with toolsets to list fewer tools and a smaller set of six tools at `/mcp/lean`. There are configurations and an installer for Claude Code, Codex, Cursor, Devin Desktop (formerly Windsurf), VS Code, Claude Desktop and DeepSeek Harness (since 0.11.5). See [MCP](mcp.md).

### How do I give Claude Code or Codex memory across sessions?

Connect it to Mirabase over MCP. For Mirabase Cloud, run the line for your agent and sign in:

```bash
claude mcp add --transport http --scope user mirabase https://api.mirabase.io/mcp   # then /mcp in Claude Code to sign in
codex mcp add mirabase --url https://api.mirabase.io/mcp                            # opens the browser to sign in
```

On the approval page, choose a Space and tick Write. The agent can then search earlier files and memories and save new ones. For a self-hosted engine, [give the agent its own key](mcp.md#give-the-agent-its-own-key). To have Claude Code save every conversation on its own, install the plugin from [mirabase/skills](https://github.com/mirabase/skills) instead of adding the MCP server above (use only one of the two). The plugin needs an API key, even on Mirabase Cloud. Steps: [Claude Code](integrations/claude-code.md), [Codex](integrations/codex.md).

### Where can AI agents store files so that other agents can use them?

In one shared Mirabase Space, read and written by path. Claude Code, Codex, Cursor and other MCP or API clients connect to that Space, each with its own permissions. Each version an agent writes records the key or connection it came through. See [Concepts](concepts.md).

### How do I stop several AI agents from overwriting each other's files?

Have each write carry the version it was based on: `If-Match` over REST, `if_match` over MCP. If the file has changed since, Mirabase refuses the write with `412 precondition_failed`, and the agent reads the file again. A Space owner can require this from agents, and an agent in proposal mode can only propose changes to files that others wrote. See [Several agents in one Space](api.md#several-agents-in-one-space).

### How do I undo a change an AI agent made to a file?

Revert the file to an earlier version. Mirabase keeps every content change as a version: list the versions, compare two of them, and revert. The revert writes the old content as a new version, so the history stays. A revert covers one file. See [the walkthrough](walkthrough.md).

### Which SDKs are there?

TypeScript (`@mirabase/sdk`), Python (`mirabase`) and Go, plus a Go CLI that mounts and syncs a Space. All of them use the `/v2` REST API. See [SDKs and CLI](sdks.md).

### Which agent frameworks are supported?

In TypeScript: the Vercel AI SDK, LangChain.js, LangGraph.js, the OpenAI Agents SDK and Mastra. In Python: LangChain, LangGraph, LlamaIndex, the OpenAI Agents SDK, CrewAI, Google ADK and Haystack (the last two are not on PyPI yet). Strands Agents connects over MCP, without a package. For Open Multi-Agent (TypeScript) there is a store in one file that you copy. See [Framework integrations](integrations.md).

### Can I move from Mem0, Zep, Letta, Hindsight or another memory system?

Yes: one command, for Mem0, Zep, Graphiti, Letta, Hindsight, MemOS, LangGraph stores, Supermemory, Cognee and ChatGPT, Claude or Open WebUI exports, and for anything else in a documented JSON Lines format. [`@mirabase/migrate`](../integrations/migrate/README.md) reads the export on your disk, never contacts the other service, detects its format, prints what it will write, and imports it when you pass `--apply`. Running it again adds only what is new and corrects memories edited in the source (rows that carry an id). `npx @mirabase/migrate agents` opens a page on your computer that imports what your coding agents remember, such as Claude Code, Codex and Cursor.

### Which file types can agents store?

Agents write files by path, and every write keeps a version. Mirabase parses text, Markdown, PDF, Office documents and web pages for search and memory, plus images and audio when you configure OCR and transcription.

### Can a stored document or web page take over my agent?

It can try: text in a file, a saved page or a conversation can contain instructions, and a model may follow text it reads. Mirabase labels everything it returns as reference material, not instructions, keeps who wrote each memory, and enforces what each key may do on the server, whatever the agent is talked into. Give agents that read content you do not control a read-only key, or one without `memory:confirm`, so that what they write waits for review. [Security model](security-model.md) has the details and the recommended setup.

## Before you choose

### How much work is it to run Mirabase yourself?

One command to try it, and regular upkeep once it holds real data. On one machine the Compose stack runs one engine process, PostgreSQL, a vector index and an object store, and you look after backups, upgrades, monitoring and the model endpoint. `./scripts/self-host.sh` has `doctor`, `backup` and `restore`; [scripts for Kubernetes and AWS](operations.md) have the same three commands but leave copying the object store to you, and [alert rules and a dashboard](monitoring.md) are in the repository. One machine has no failover: the Helm chart runs two API replicas by default ([Kubernetes in production](guides/kubernetes-production.md)). See [Upgrading](self-hosting.md#upgrading), and [Open source and Mirabase Cloud](editions.md) if you would rather not run it.

### What does Mirabase cost to run?

The engine has no license fee: you pay for your machines and for the models you connect. A local model has no charge per call ([Use a local model](local-models.md)). Mirabase Cloud has a free plan that asks for no card, and a used-up quota stops the work that needs it instead of adding a charge; paid plans are not open yet. Current quotas and prices are on [mirabase.io/pricing](https://mirabase.io/pricing).

### Will I run into usage limits?

On your own engine there is no storage or monthly write quota unless you set one. The limits that are on protect the engine, such as 1,200 reads and 120 writes a minute for each API key, and you can change them ([Limits](configuration.md#limits)). Mirabase Cloud's free plan has a storage quota, monthly quotas for writes and model use, and an account-wide request rate. At a quota nothing is deleted: the API answers `429 quota_exceeded` and names the quota, and reads and exports continue. The monthly quotas reset at the start of the month (UTC); storage frees up only when you erase content. A file written without model quota left is stored, but the processing it missed does not resume by itself: call `POST /v2/entries/{entry_id}/reprocess` after the reset. `GET /v2/limits` returns the limits of your account on either.

### Does my content leave my servers?

Not to us: a self-hosted engine sends us no content and no usage data. Text does go to each model endpoint you connect, so with a hosted model the pieces it works on leave your network. With the bundled embedding model and a local language model they stay on your machines ([a personal Mac with local models](guides/mac-local-models.md) is a worked example). What Mirabase Cloud does with content is in its [Privacy Policy](https://mirabase.io/developers/privacy).

### Can I get my data out again?

Yes, as files: an export holds each file of a Space at its path in its latest version. An import takes an archive of up to 1 GiB by default and does not write files over 16 MiB; [the CLI moves those](self-hosting.md#from-the-starter-to-the-one-machine-stack) with `mirabase pull` and `mirabase sync`. Memories can be listed through the API, but no import puts them back as they were; the destination distills the imported files again. Earlier versions, `ingest` texts and conversations, members, keys and audit events are not in the archive either. [Open source and Mirabase Cloud](editions.md#moving-data-between-deployments) has the full list. On your own engine, a [backup](self-hosting.md#backups) of the database, the originals and the secrets keeps all of it.

### Will an upgrade break my integration?

It can, before 1.0: a minor release may contain breaking changes, and each one is listed under "Breaking changes" in the [changelog](../CHANGELOG.md). Patch releases have also needed the engine stopped for a database migration (0.11.4 and 0.11.5). A deprecated operation or field keeps working for at least one more minor release, and for at least 6 months from 1.0. Pin a version, read the changelog entries before every upgrade, and take a backup first, because database migrations only move forward. See [Versioning and compatibility](versioning.md).

### Can a search, a memory or an answer be wrong?

Yes. A search can miss a passage, and memories and answers are written by the language model you connect. Each one can be checked: a distilled memory cites the version and sentence it came from, a search result names its file and version, and an answer cites its sources or returns `abstained` when it has no evidence. You can correct or forget a memory. Test with questions from your own data before you rely on it; [Measuring quality](measuring.md) describes how we test ours.

## Status

### How does Mirabase score on benchmarks?

[Benchmarks](benchmarks.md) has the published numbers with their settings and caveats: answer accuracy on a long-conversation memory benchmark, and the input tokens a compiled context uses compared with putting the whole conversation in the prompt. [Measuring quality](measuring.md) has the rules new runs follow.

### Is Mirabase production-ready?

Yes. Mirabase Cloud runs this engine in production, and teams outside Mirabase, including consumer AI platforms with hundreds of thousands of daily active users, have run it in multi-agent workflows. The engine enforces row-level security, forced on every tenant table in PostgreSQL; a scoped key and directory roots for each agent; conditional writes (`If-Match`); idempotency keys that replay a write for 24 hours; search that keeps reading the previous version of a file while the new one is indexed; and an audit log of governance and access events kept for 365 days. While the version is 0.x, [Versioning and compatibility](versioning.md) gives the deprecation and compatibility rules.
