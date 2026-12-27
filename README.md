<p align="center"><a href="https://github.com/mirabase/mirabase/blob/main/docs/assets/films/mirabase.mp4"><img src="docs/assets/films/mirabase.gif" alt="Mirabase: Better context, smarter AI. Many agents. One memory." width="820"></a></p>

**Mirabase is an open-source context system for AI agents: everything you need to give your agents better context.** Its Context Compiler turns versioned files, searchable knowledge and long-term memory into one cited context pack per task, within a token budget, coherent across your agent network. Claude Code, Codex, Cursor and any other MCP client share a Space, and applications reach it through the REST API or the TypeScript, Python and Go SDKs, each with its own permissions. Mirabase is licensed under Apache-2.0: self-host it, or use [Mirabase Cloud](https://mirabase.io), which runs the same engine and API.

- **Who it is for:** People who want coding agents (Claude Code, Codex, Cursor) to share project files and memory across sessions, and developers building agents or chat products needing files, search and memory behind one API.
- **What it replaces:** A separate file store, vector search index and memory store that a team would otherwise run and keep in sync, plus the separate notes each agent keeps.
- **Start:** Run `npx @mirabase/mcp install` to connect Claude Code, Cursor and other MCP clients to Mirabase Cloud (needs Node.js 22 or later and a Mirabase Cloud account). If the installer lists Codex, leave it out and run `codex mcp add mirabase --url https://api.mirabase.io/mcp` instead. To run locally in Docker, see [Run it in one container](#run-it-in-one-container).

Claude Code moves the release from Friday to Monday in `launch.md`. Once Mirabase indexes the edit, ask Codex in a fresh chat when you ship. It can answer **Monday** and cite the exact file version without seeing the earlier chat. [Try the handoff with Docker Compose](docs/mcp.md#pick-up-the-starter-demo).

**82% fewer input tokens, 96% of full-context accuracy.** On 1,540 non-adversarial [LoCoMo](#benchmarks) questions with Claude Haiku answering, Mirabase context packs used 82% fewer input tokens per question (5,510 instead of 31,299) and kept 96% of full-context accuracy (82.92% against 86.10%). On a held-out synthetic project set, Mirabase context packs answered all 22 of 22 questions with 8,829 tokens in total, where top-20 passage search answered 18 of 22 with 18,856. In the EverOS evaluation framework, on 1,540 LoCoMo questions with the same answering model for every system (gpt-4.1-mini), Mirabase scored 82.21%, ahead of the 80.76% for MemOS and the 64.20% for Mem0 that the EverMemOS paper reports (arXiv 2601.02163, Table 1).

[Run it locally](#run-it-in-one-container) · [Connect an agent](#connect-your-agent-or-your-code) · [Self-host Mirabase](#deploy) · [See the benchmarks](docs/benchmarks.md)

[Open an issue](https://github.com/mirabase/mirabase/issues/new/choose) when something is broken, missing or unclear. Anyone with a GitHub account is welcome, even without a fix.

<p align="center"><img alt="The Mirabase console's memory graph: the whole map, then the pointer moves to the memory 'The Tern launch is on March 18.' and its three source files light up, the view zooms in around it, its card opens listing those sources, and the view zooms back out to the whole map." src="docs/assets/films/console-graph.gif" width="820"></p>
<p align="center"><sub><strong>Trace an agent's memory back to its sources.</strong> Select a memory in the console's interactive graph (<code>mirabase web</code>) to see the files that support it; each extracted memory cites its source version and sentence.</sub></p>

<!-- badges:start -->
<p align="center">
  <a href="https://github.com/mirabase/mirabase/releases/latest"><img src="https://img.shields.io/github/v/release/mirabase/mirabase" alt="Latest release"></a>
  <a href="https://github.com/mirabase/mirabase/actions/workflows/ci.yml"><img src="https://github.com/mirabase/mirabase/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI · main"></a>
  <a href="https://github.com/mirabase/mirabase/actions/workflows/codeql.yml"><img src="https://github.com/mirabase/mirabase/actions/workflows/codeql.yml/badge.svg?branch=main" alt="CodeQL · main"></a>
  <a href="https://scorecard.dev/viewer/?uri=github.com/mirabase/mirabase"><img src="https://api.scorecard.dev/projects/github.com/mirabase/mirabase/badge" alt="OpenSSF Scorecard"></a>
  <a href="https://github.com/mirabase/mirabase/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-blue.svg" alt="Apache-2.0"></a>
  <a href="https://github.com/mirabase/mirabase"><img src="https://img.shields.io/github/stars/mirabase/mirabase" alt="GitHub stars"></a>
</p>

<details><summary>Packages, integrations, release verification and community</summary>

<p align="center">
  <strong>CLI, SDKs and API</strong><br>
  <a href="https://www.npmjs.com/package/@mirabase/cli"><img src="https://img.shields.io/npm/v/@mirabase/cli?label=npm%20CLI" alt="npm @mirabase/cli"></a>
  <a href="https://github.com/mirabase/homebrew-tap"><img src="https://img.shields.io/badge/Homebrew-CLI-FBB040.svg" alt="Homebrew mirabase/tap/mirabase"></a>
  <a href="https://www.npmjs.com/package/@mirabase/sdk"><img src="https://img.shields.io/npm/v/@mirabase/sdk?label=npm%20SDK" alt="npm @mirabase/sdk"></a>
  <a href="https://pypi.org/project/mirabase/"><img src="https://img.shields.io/pypi/v/mirabase?label=PyPI%20SDK" alt="PyPI mirabase"></a>
  <a href="https://pkg.go.dev/github.com/mirabase/mirabase/sdk-go"><img src="https://pkg.go.dev/badge/github.com/mirabase/mirabase/sdk-go.svg" alt="Mirabase Go SDK"></a>
  <a href="https://github.com/mirabase/mirabase/blob/main/schema/tsp-output/developer/openapi.public.yaml"><img src="https://img.shields.io/badge/OpenAPI-3.1-6BA539.svg" alt="OpenAPI 3.1"></a>
</p>

<p align="center">
  <strong>Downloads and image pulls</strong><br>
  <a href="https://www.npmjs.com/package/@mirabase/cli"><img src="https://img.shields.io/npm/dm/@mirabase/cli?label=npm%20CLI" alt="npm @mirabase/cli downloads per month"></a>
  <a href="https://www.npmjs.com/package/@mirabase/sdk"><img src="https://img.shields.io/npm/dm/@mirabase/sdk?label=npm%20SDK" alt="npm @mirabase/sdk downloads per month"></a>
  <a href="https://pypi.org/project/mirabase/"><img src="https://img.shields.io/pypi/dm/mirabase?label=PyPI%20SDK" alt="PyPI mirabase downloads per month"></a>
  <a href="https://github.com/mirabase/mirabase/releases"><img src="https://img.shields.io/github/downloads/mirabase/mirabase/total?label=GitHub%20releases" alt="GitHub release asset downloads"></a>
  <a href="https://hub.docker.com/r/mirabase/mirabase-engine"><img src="https://img.shields.io/docker/pulls/mirabase/mirabase-engine?label=Docker%20Hub" alt="Docker Hub pulls · mirabase/mirabase-engine"></a>
</p>

<p align="center">
  <strong>Deployment and release verification</strong><br>
  <a href="https://github.com/mirabase/mirabase/pkgs/container/mirabase-engine"><img src="https://img.shields.io/badge/GHCR-engine-2563EB.svg" alt="Mirabase engine image"></a>
  <a href="https://github.com/mirabase/mirabase/pkgs/container/charts%2Fmirabase"><img src="https://img.shields.io/badge/Helm-OCI%20chart-0F1689.svg" alt="Mirabase Helm chart"></a>
  <a href="https://github.com/mirabase/mirabase/blob/main/docs/self-hosting.md#verify-a-release"><img src="https://img.shields.io/badge/Sigstore-verify-246BCE.svg" alt="Verify release signatures"></a>
  <a href="https://www.npmjs.com/package/@mirabase/migrate"><img src="https://img.shields.io/npm/v/@mirabase/migrate?label=npm%20migrate" alt="npm @mirabase/migrate"></a>
</p>

<p align="center">
  <strong>TypeScript integrations on npm</strong><br>
  <a href="https://www.npmjs.com/package/@mirabase/langchain"><img src="https://img.shields.io/npm/v/@mirabase/langchain?label=LangChain" alt="npm @mirabase/langchain"></a>
  <a href="https://www.npmjs.com/package/@mirabase/langgraph"><img src="https://img.shields.io/npm/v/@mirabase/langgraph?label=LangGraph" alt="npm @mirabase/langgraph"></a>
  <a href="https://www.npmjs.com/package/@mirabase/mastra"><img src="https://img.shields.io/npm/v/@mirabase/mastra?label=Mastra" alt="npm @mirabase/mastra"></a>
  <a href="https://www.npmjs.com/package/@mirabase/openai-agents"><img src="https://img.shields.io/npm/v/@mirabase/openai-agents?label=OpenAI%20Agents" alt="npm @mirabase/openai-agents"></a>
  <a href="https://www.npmjs.com/package/@mirabase/vercel-ai"><img src="https://img.shields.io/npm/v/@mirabase/vercel-ai?label=Vercel%20AI%20SDK" alt="npm @mirabase/vercel-ai"></a>
</p>

<p align="center">
  <strong>Python integrations on PyPI</strong><br>
  <a href="https://pypi.org/project/mirabase-langchain/"><img src="https://img.shields.io/pypi/v/mirabase-langchain?label=LangChain" alt="PyPI mirabase-langchain"></a>
  <a href="https://pypi.org/project/mirabase-langgraph/"><img src="https://img.shields.io/pypi/v/mirabase-langgraph?label=LangGraph" alt="PyPI mirabase-langgraph"></a>
  <a href="https://pypi.org/project/mirabase-crewai/"><img src="https://img.shields.io/pypi/v/mirabase-crewai?label=CrewAI" alt="PyPI mirabase-crewai"></a>
  <a href="https://pypi.org/project/mirabase-llamaindex/"><img src="https://img.shields.io/pypi/v/mirabase-llamaindex?label=LlamaIndex" alt="PyPI mirabase-llamaindex"></a>
  <a href="https://pypi.org/project/mirabase-openai-agents/"><img src="https://img.shields.io/pypi/v/mirabase-openai-agents?label=OpenAI%20Agents" alt="PyPI mirabase-openai-agents"></a>
</p>

<p align="center">
  <strong>MCP servers and agent tools</strong><br>
  <a href="https://www.npmjs.com/package/@mirabase/mcp"><img src="https://img.shields.io/npm/v/@mirabase/mcp?label=npm%20MCP" alt="npm @mirabase/mcp"></a>
  <a href="https://github.com/mirabase/mirabase/blob/main/server.json"><img src="https://img.shields.io/badge/MCP-server.json-30363D.svg" alt="Mirabase MCP server"></a>
  <a href="https://github.com/mirabase/skills"><img src="https://img.shields.io/badge/agent%20skills-mirabase%2Fskills-111111.svg" alt="Agent skills: mirabase/skills"></a>
  <a href="https://glama.ai/mcp/servers/mirabase/mirabase"><img src="https://glama.ai/mcp/servers/mirabase/mirabase/badges/score.svg" alt="Mirabase MCP server – quality and maintenance score on Glama"></a>
  <a href="https://mcptry.com/servers/io.github.mirabase/mirabase"><img src="https://mcptry.com/badge/io.github.mirabase/mirabase" alt="mcptry"></a>
  <a href="https://www.tensorblock.co/mcp/servers/github-mirabase-mirabase-9d96dd51"><img src="https://mcp-index.tensorblock.co/v1/servers/github-mirabase-mirabase-9d96dd51/badge.svg" alt="TensorBlock MCP Index"></a>
</p>

<p align="center">
  <strong>Connect to Mirabase Cloud</strong><br>
  <a href="https://cursor.com/en/install-mcp?name=mirabase&amp;config=eyJ1cmwiOiJodHRwczovL2FwaS5taXJhYmFzZS5pby9tY3AifQ=="><img src="https://cursor.com/deeplink/mcp-install-dark.svg" alt="Add Mirabase to Cursor"></a>
  <a href="https://insiders.vscode.dev/redirect/mcp/install?name=mirabase&amp;config=%7B%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A//api.mirabase.io/mcp%22%7D"><img src="https://img.shields.io/badge/VS_Code-Install_MCP_server-0098FF?logo=visualstudiocode&amp;logoColor=white" alt="Install Mirabase in VS Code"></a>
</p>

<p align="center">
  <strong>Builds and contributions</strong><br>
  <a href="https://github.com/mirabase/mirabase/actions/workflows/image-cold-build.yml"><img src="https://github.com/mirabase/mirabase/actions/workflows/image-cold-build.yml/badge.svg?branch=main" alt="Image cold build · main"></a>
  <a href="https://github.com/mirabase/mirabase/actions/workflows/helm-kind.yml"><img src="https://github.com/mirabase/mirabase/actions/workflows/helm-kind.yml/badge.svg?branch=main" alt="Helm chart on kind · main"></a>
  <a href="https://github.com/mirabase/mirabase/actions/workflows/homebrew-verify.yml"><img src="https://github.com/mirabase/mirabase/actions/workflows/homebrew-verify.yml/badge.svg?branch=main" alt="Homebrew · main"></a>
  <a href="https://github.com/mirabase/mirabase/actions/workflows/dco.yml"><img src="https://github.com/mirabase/mirabase/actions/workflows/dco.yml/badge.svg?event=pull_request" alt="DCO · pull requests"></a>
  <a href="https://github.com/mirabase/mirabase/blob/main/CONTRIBUTING.md#commits"><img src="https://img.shields.io/badge/DCO-git%20commit%20--s-238636.svg" alt="Developer Certificate of Origin · git commit -s"></a>
</p>

<p align="center">
  <strong>Community</strong><br>
  <a href="https://github.com/mirabase/mirabase/graphs/contributors"><img src="https://img.shields.io/github/contributors/mirabase/mirabase" alt="Contributors"></a>
  <a href="https://github.com/mirabase/mirabase/forks"><img src="https://img.shields.io/github/forks/mirabase/mirabase" alt="GitHub forks"></a>
  <a href="https://github.com/mirabase/mirabase/issues"><img src="https://img.shields.io/github/issues/mirabase/mirabase" alt="GitHub issues"></a>
  <a href="https://github.com/mirabase/mirabase/pulls"><img src="https://img.shields.io/github/issues-pr/mirabase/mirabase" alt="GitHub pull requests"></a>
  <a href="https://github.com/mirabase/mirabase/discussions"><img src="https://img.shields.io/github/discussions/mirabase/mirabase" alt="Discussions"></a>
  <a href="https://news.ycombinator.com/item?id=50849359"><img src="https://img.shields.io/badge/Hacker%20News-discuss-FF6600?logo=ycombinator&amp;logoColor=white" alt="Discuss on Hacker News"></a>
  <a href="https://deepwiki.com/mirabase/mirabase"><img src="https://deepwiki.com/badge.svg" alt="Ask DeepWiki"></a>
</p>

</details>
<!-- badges:end -->

<p align="center"><a href="README.md">English</a> · <a href="docs/i18n/README.zh-CN.md">简体中文</a> · <a href="docs/i18n/README.es.md">Español</a> · <a href="docs/i18n/README.ja.md">日本語</a> · <a href="docs/i18n/README.ko.md">한국어</a> · <a href="docs/i18n/README.de.md">Deutsch</a> · <a href="docs/i18n/README.fr.md">Français</a></p>

<p align="center"><a href="https://mirabase.io">Website</a> · <a href="https://mirabase.io/developers">Docs</a> · <a href="https://mirabase.io/compare">Compare</a> · <a href="https://mirabase.io/pricing">Pricing</a> · <a href="https://mirabase.io/roadmap">Roadmap</a> · <a href="https://mirabase.io/roadmap/overview">Engineering Overview</a></p>

## What is Mirabase?

Mirabase is an open-source context system for AI agents, licensed under Apache-2.0: one engine keeps a versioned file system, a knowledge base and long-term memory on the same data, and its Context Compiler returns one cited context pack per task within a token budget. Self-host it, or use Mirabase Cloud, the hosted service at [mirabase.io](https://mirabase.io) that runs the same engine and API. [Full answer](https://mirabase.io/what-is-mirabase) · [Docs](https://mirabase.io/developers) · [Compare](https://mirabase.io/compare) · [Pricing](https://mirabase.io/pricing) · [FAQ](#faq)

**How do agents stay in sync when a file changes?** Suppose your team changes the release date in `launch.md` from Friday to Monday. The next agent finds Monday in the current version, inspects the diff and calls `POST /v2/retrieval/context` for cited passages within a token budget. With a language model connected, Mirabase extracts memories in the background, each linked to the source version and sentence, and updates them when the file changes.

**One context layer, tied to the source.** Mirabase builds files, knowledge, and memory on the same data, and memories update in the background after files change, once a language model is connected, so Claude Code, Codex, and any other MCP client read and write the same Space. When you switch agents or hand work over, the next one starts from the same files, knowledge, and memory. Without that layer, files, search indexes, memory stores, and each agent's notes are kept apart: when a source file changes, the memories built from it are not updated, and agents in the same network act on different facts.

- **File system.** Every change creates an immutable version that agents can diff and revert, on main or on a branch; files and conversations arrive over REST or MCP.
- **Knowledge base.** Text written to main is searchable by its words on the next request; workers then parse and index every file version, tables included, for full-text and semantic search.
- **Long-term memory.** Every memory extracted from files and conversations cites its source version and sentence and follows the file when it changes; superseded facts stay in history. Memories you write directly can carry sources too.
- **Context Compiler.** One call returns the cited passages and memories a task needs within its token budget: on 1,540 LoCoMo questions, 82% fewer input tokens than full context, at 96% of its accuracy ([Benchmarks](#benchmarks)).

**Where should AI agents store files so other agents can use them?** Store them in one shared Space, by path. Claude Code, Codex, Cursor and any other MCP or API client can connect to the same Space, each with its own permissions.

**How do I undo changes an AI agent made to shared files?** Revert the file to an earlier version. Every content change on main creates an immutable version, and the revert writes the old content as a new version, so the history stays. To stop an agent from overwriting newer work, a write can carry its base version (`If-Match` over REST, `if_match` over MCP) and is refused with `412 precondition_failed` if the file has changed since. A Space owner can require this from agents that overwrite files.

**How does Mirabase compare with other memory systems?** On the seven file and memory capabilities that [mirabase.io/compare](https://mirabase.io/compare) checks against each vendor's public documentation, Mirabase supports all seven; the documentation of OpenViking describes four in full, Hindsight three, Zep two, Letta one and Mem0 none ([FAQ](#faq)).

**More questions, each with a page on mirabase.io:**

- [What open-source memory tools exist for AI agents, and how do they compare?](https://mirabase.io/glossary/open-source-agent-memory)
- [What should a self-hosted memory layer for AI agents provide?](https://mirabase.io/glossary/self-hosted-agent-memory)
- [What is a file system for AI agents, and where do agents store files?](https://mirabase.io/glossary/file-system-for-agents)
- [Why should AI agent writes be versioned, with history and rollback?](https://mirabase.io/glossary/versioned-writes)
- [How can Claude Code, Codex and Cursor share the same memory and files?](https://mirabase.io/glossary/share-memory-between-coding-agents)
- [What is an MCP memory server?](https://mirabase.io/glossary/mcp-memory-server)
- [How do I give Claude Code memory that lasts across sessions?](https://mirabase.io/integrations/claude-code)
- [How do I give Codex memory that lasts across sessions?](https://mirabase.io/integrations/codex)
- [How do I give Cursor long-term memory?](https://mirabase.io/integrations/cursor)

<img alt="Film: a blue word between 'Memory and' and 'for agents.' cycles through files, versions, branches, permissions, Spaces and knowledge, then settles on more. The architecture diagram then lights up one part at a time under four captions: Files first (File system), Indexed history (Knowledge base), Cited memory (Long-term memory) and Compiled to fit (Context Compiler). An arrow back to 'Your agent or app' shows the compiler returning one context pack per task within a token budget, with every item cited. It ends on 'Optimal context for your agents.' and mirabase.io." src="docs/assets/films/00-layers-compiler.gif" width="820">

## Which tools does Mirabase work with?

Mirabase plugs into the agents, chat apps, workspaces and frameworks you already use. Each connects over MCP, the CLI or an SDK package, and all of them can work from the same Space of files, knowledge and memory.

| Tool | What Mirabase does | Setup |
| --- | --- | --- |
| Claude Code, Codex, Cursor, Windsurf, VS Code, Claude Desktop, DeepSeek Harness | Gives each connected agent MCP tools for files, search, memory and context packs | `npx @mirabase/mcp install` ([all clients](docs/mcp.md#all-clients-on-this-machine)) |
| Gemini CLI, goose | Gives the agent MCP tools for files, search, memory and context packs | Paste the config: [Gemini CLI](integrations/mcp/hosts/gemini-cli/README.md) · [goose](integrations/mcp/hosts/goose/README.md) |
| Claude, ChatGPT | Brings your Mirabase Cloud Space into the chat through a connector you sign in to | Add `https://api.mirabase.io/mcp` as a connector ([hosted chat apps](docs/mcp.md#hosted-chat-apps)) |
| Orca | Gives the agents Orca runs on a host one shared Mirabase server | Custom server with the `/mcp` address and an `Authorization` header ([Orca](docs/mcp.md#orca)) |
| Multica | Connects each Multica agent with its own key, so its writes carry its own name | The agent's MCP tab ([Multica](docs/mcp.md#multica)) |
| Obsidian | Imports your vault's notes, attachments and canvases as versioned files that agents search | `mirabase sync <vault> --space <id> --once`, then merge the branch it prints ([Obsidian](docs/sdks.md#import-an-obsidian-vault)) |
| Claude Code and Codex across git worktrees | Coordinates parallel sessions with handoffs, file edit leases and a key per role | `/mirabase:team-init` in Claude Code, then `/mirabase:team-assign` for each other worktree, with `--codex` for Codex ([mirabase/skills](https://github.com/mirabase/skills#several-agents-on-one-project)) |
| LangChain, LangGraph, LlamaIndex, OpenAI Agents SDK, Mastra, CrewAI, Vercel AI SDK | Adds Mirabase tools, retrievers or memory stores, depending on the framework | npm and PyPI packages ([integrations](integrations/README.md#integrations)) |

## Quickstart

**How do I start using Mirabase?**

- **In your AI tool, nothing to install.** Connect Claude, ChatGPT, Cursor, Claude Code or Codex to Mirabase Cloud: [pick your tool](docs/mcp.md#pick-your-ai-tool). For Cursor or VS Code, one click adds it: [Cursor](https://cursor.com/en/install-mcp?name=mirabase&config=eyJ1cmwiOiJodHRwczovL2FwaS5taXJhYmFzZS5pby9tY3AifQ==), [VS Code](https://insiders.vscode.dev/redirect/mcp/install?name=mirabase&config=%7B%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A%2F%2Fapi.mirabase.io%2Fmcp%22%7D).
- **In code, with a Cloud key.** Use the [REST API or an SDK](docs/sdks.md).
- **On your own machine.** Run it yourself, below.

**Coming from another memory system?** [Move your memories, conversations and documents over with one command](#migrate).

To try a write, version history and search without a model key, [run one Docker container](#run-it-in-one-container). To set up a coding assistant, [let your agent install the starter](#let-your-agent-set-it-up).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/quickstart-flow-en-dark.svg">
  <img alt="Where should Mirabase run? On your machine (Docker) → Local starter: Let Claude Code or Codex set it up for you / Run the installer → Set up a model for memories and answers (provider key or Ollama) → Connect an agent over MCP, or use the SDK, CLI or REST API. No server to run → Mirabase Cloud: Sign in at console.mirabase.io and create an API key → Connect an agent over MCP, or use the SDK, CLI or REST API." src="docs/assets/quickstart-flow-en-light.svg" width="560">
</picture>

| | Self-host | Mirabase Cloud |
| --- | --- | --- |
| How to start | [Let your agent set it up](#let-your-agent-set-it-up), or [run the installer](#run-the-installer) | [Sign in with GitHub or email](https://console.mirabase.io) and create an API key ([details](#use-mirabase-cloud)) |
| Needs | Docker with 6 GiB of memory and 12 GB of free disk | A GitHub account or an email address |
| Models | Local semantic search built in. Choose a language model for memories and cited answers: a provider key or Ollama | Included: semantic search, memory extraction and cited answers work from sign-up |
| API address | `http://127.0.0.1:4010` | `https://api.mirabase.io` |
| Good for | Full data control: from the local Docker quickstart to production on one server, on Kubernetes or in your own cloud account ([Deploy](#deploy)) | The same engine and API as a managed service: models included, OAuth sign-in for MCP clients, no server to run |
| Cost | Free and open source under Apache-2.0; no storage or monthly-write quota, no usage telemetry | Free plan: 1 GiB of storage, 10,000 writes and 10 million model tokens a month; no card needed ([Pricing](https://mirabase.io/pricing)) |

<a id="migrate"></a>
### Migrate from Mem0, Zep, Letta, Hindsight and more

`@mirabase/migrate` reads the export on your disk. It never contacts the other service or asks for its credentials. It shows exactly what it will write, and imports it when you add `--apply`. It never mixes two end users in one Space (`--space-per-user` gives each their own), carries source ids, categories and original times onto every item, and reads a sample back from Mirabase when it finishes.

```bash
npx @mirabase/migrate mem0 memories.json            # prints the plan; nothing is sent
npx @mirabase/migrate mem0 memories.json --apply    # imports it into the account of MIRABASE_API_KEY
```

| From | You bring | Command | Mirabase keeps |
| --- | --- | --- | --- |
| Mem0 (Platform or open source) | memory lists, vector-store dumps | `npx @mirabase/migrate mem0 memories.json` | every memory under its user, agent, app or run, with categories and dates |
| Zep, Graphiti | threads, facts, episodes | `npx @mirabase/migrate zep thread.json edges.json` | conversations with their times, current facts as memories, documents as text |
| Letta | memory directory, agent backup or agent file | `npx @mirabase/migrate letta agent.af` | memory files as files with their folders, conversations, archival passages |
| Hindsight | bank archive, pages | `npx @mirabase/migrate hindsight bank.zip` | original documents, sessions as conversations, pages as files |
| MemOS, LangGraph and LangMem stores | memory dumps, store rows | `npx @mirabase/migrate memos textual_memory.json` | memories, preferences, structured profiles as files |
| Supermemory, Cognee | saved lists, export folders | `npx @mirabase/migrate cognee ./export` | current memories, documents, episodes as conversations |
| ChatGPT, Claude | your data export | `npx @mirabase/migrate chatgpt export.zip` | every conversation with its dates, custom instructions, project documents |
| Anything else | JSON Lines | `npx @mirabase/migrate generic export.jsonl` | memories, conversations and documents |

Run it again whenever the source has grown: new memories and messages are added, memories edited in the source (rows that carry an id) are corrected in place, and nothing is written twice. **What you gain in Mirabase:** imported documents and conversations become versioned files, and every memory distilled from them cites the file version and sentence it came from and follows the file when it changes. Node.js 22 or later. [Formats, export steps and options](integrations/migrate/README.md) · [docs](https://mirabase.io/developers/integrations)

### Let your agent set it up

Open your coding agent in an empty directory and paste this prompt. Any agent that can run shell commands works: Claude Code, Codex, Cursor, Gemini CLI and others.

```text
git clone --branch v0.12.0 --depth 1 https://github.com/mirabase/mirabase.git
Enter the mirabase directory. Follow steps 1 and 2 of "If you were asked to set Mirabase
up for someone" in AGENTS.md. Check prerequisites, start the Docker Compose starter and
run the demo. Keep the version ID from the edit. Skip the root key export.
Ask which MCP client I use and whether I want to pick up the demo or start my own project.
For the demo, run these commands and use this key file instead of agent.env:
./scripts/self-host.sh agent --starter --read-only --space ext:starter-demo --name demo-reader
. ~/.config/mirabase/agent-demo-reader.env
For a project, ask whether to allow writes. Use ./scripts/self-host.sh agent --starter
with --read-only for a reader or without it for an editor. This separate key is for the
default Space. Load it with . ~/.config/mirabase/agent.env
Follow docs/mcp.md to connect the client to the local server with the chosen key. Install
the official skills from mirabase/skills unless I ask for tools only. Disable conversation
saving for read-only keys. Verify the client lists the server. Explain how to restart
with the chosen key file. For the demo, give me this mira.context call for a fresh chat:
{"task":"When do we ship the Quokka release?","space_ids":["ext:starter-demo"],"tier":"fast","render":"json","budget_tokens":2000}
Check the date, cite /demo/launch.md, compare version_id with the edit and show tokens_used.
Never configure a client with the root key or print full keys. Explain each step.
If a command fails, stop and explain why.
```

The agent creates a dedicated key for your MCP client, with exactly the access you chose. Restart the client, or start a new session, to load Mirabase.

### Run the installer

```bash
curl -fsSL https://raw.githubusercontent.com/mirabase/mirabase/main/scripts/install.sh | sh
```

The installer downloads the latest release into `./mirabase`, pulls the published engine image and starts the starter: the engine, the database and a small embedding model. It does not use `sudo`. At the end it asks which model answers questions and extracts memories (a provider key in your shell, Ollama, the stand-in for a demo, or none for now); you can connect one later. Files, versions, search by meaning and context packs work from the start. To read the script first, open [`scripts/install.sh`](scripts/install.sh).

It ends by printing the lines to run next. They load the API URL and key into your shell, then run the demo (a write, an edit, the diff and a search):

```bash
cd mirabase
eval "$(docker compose -f compose.quickstart.yml exec -T engine node dist/starter/main.js env)"
docker compose -f compose.quickstart.yml exec engine node dist/starter/main.js demo
```

The first start pulls the engine image (about 600 MB) and downloads a small embedding model once (610 MiB) in parallel, so search ranks by meaning without a key. Later starts reuse both and take seconds. Before it downloads anything, the installer checks Docker, the port and the free disk; if the start fails, it runs `./scripts/self-host.sh doctor --starter`, which names the cause and the fix. Run the installer again after a fix: what is downloaded is kept.

The engine image is also published on Docker Hub as [`mirabase/mirabase-engine`](https://hub.docker.com/r/mirabase/mirabase-engine). To run the starter with the image from Docker Hub, run this in the `mirabase` directory:

```bash
echo 'MIRABASE_IMAGE=docker.io/mirabase/mirabase-engine:0.11.8' >> .env
docker compose -f compose.quickstart.yml up -d --wait
```

The line in `.env` keeps the engine on that version. When you [upgrade](docs/self-hosting.md#upgrading), change it to the new version, or remove it to use the release's own image.

Then connect an agent and open the console, from the `mirabase` directory:

```bash
./scripts/self-host.sh agent --starter     # the agent's own key for one Space, and the MCP lines for your client
./scripts/self-host.sh console --starter   # the console in your browser (needs the CLI, below)
```

`agent` keeps the key in `~/.config/mirabase/agent.env`, readable only by you, and never prints it. `--read-only` issues a key that only reads, `--space ext:<repository>` gives the agent a Space of its own, and `--name` connects another agent. The console lists each agent with its Space and its key.

> [!IMPORTANT]
> **What works without a language model?** The starter (set up by your agent or by the installer) stores and versions files, searches them by meaning with its small local embedding model and compiles context packs. To turn on memory extraction and cited answers, export a provider key or run Ollama, then run `./scripts/setup-models.sh` (**Set up a model for memories and answers**, below).
>
> **From local evaluation to production.** The quickstart stack is built for local evaluation: it binds to `127.0.0.1` and uses preset database passwords. For real data and production, run `./scripts/self-host.sh up`, which generates the secrets and adds a vector index, an object store and automatic TLS for your domain (see [Deploy](#deploy)). `MIRABASE_API_KEY` from the `env` line is the root key: never give it to an agent, and do not start coding agents from that shell.

### Run it in one container

To try Mirabase with one command, the [`mirabase/mirabase`](https://hub.docker.com/r/mirabase/mirabase) all-in-one image runs the engine, the database and a small embedding model in one container:

```bash
docker run -d --name mirabase -p 127.0.0.1:4010:4010 -v mirabase-data:/var/lib/mirabase mirabase/mirabase:0.11.8
docker logs -f mirabase                                               # wait for "Mirabase is ready", then Ctrl-C
docker exec mirabase node /app/dist/starter/main.js demo
```

The all-in-one image is published on Docker Hub; the [releases page](https://github.com/mirabase/mirabase/releases) lists every engine release.

The first start downloads the embedding model (610 MiB) into the volume. The demo writes and edits `/demo/launch.md`; step 4 shows the edited version and “We ship the Quokka release on Monday.” Connect a language model to run the memory and answer steps as well.

Stop it with `docker stop -t 90 mirabase`, which gives the database time for a clean shutdown; the data volume stays. `--stop-timeout 90` on `docker run` sets the same wait for every `docker stop`.

Use this image for local development and evaluation, and the full stack for production ([Deploy](#deploy)). To add a model, [pass the model settings on docker run](docs/self-hosting.md#the-all-in-one-image) and reuse the same volume. If you need the SDK or CLI, load the root key in a separate administration shell. Keep it out of agent configurations.

```bash
eval "$(docker exec mirabase /opt/mirabase/all-in-one/start.sh env)"
```

### Use Mirabase Cloud

[Mirabase Cloud](https://mirabase.io/?utm_source=github&utm_medium=readme&utm_campaign=oss) runs the same engine and API as a hosted service. Sign in at [console.mirabase.io](https://console.mirabase.io) with GitHub or with a code sent to your email, and create an API key. MCP clients connect to `https://api.mirabase.io/mcp`; see [Mirabase Cloud](#mirabase-cloud).

### Connect your agent or your code

The clients work with a self-hosted engine and with Mirabase Cloud. They connect to Mirabase Cloud unless you set your engine's address:

| Client | Command | Needs |
| --- | --- | --- |
| Self-hosted MCP | `npx @mirabase/mcp install --api-url "${MIRABASE_API_URL:?}" --key-env AGENT_KEY --dry-run` | Node.js 22+. [Issue a dedicated agent key](docs/mcp.md#give-the-agent-its-own-key), check the preview address, then remove `--dry-run` |
| Mirabase Cloud MCP | `npx @mirabase/mcp install` | Node.js 22+. Asks which agents to connect and whether they sign in with OAuth or use an API key ([details](docs/mcp.md#all-clients-on-this-machine)) |
| SDK | `npm install @mirabase/sdk` · `pip install mirabase` | `MIRABASE_API_KEY`, plus `MIRABASE_API_URL` for your own engine ([Use from code](#use-from-code)) |
| CLI | `brew tap mirabase/tap && brew trust --tap mirabase/tap && brew install mirabase/tap/mirabase` · `npm install -g @mirabase/cli` | macOS or Linux; `MIRABASE_API_KEY`, plus `MIRABASE_API_URL` for your own engine ([CLI](docs/sdks.md#cli)) |

**One page per agent**, with the steps, a check and the common mistakes: [Claude Code](docs/integrations/claude-code.md) · [Codex](docs/integrations/codex.md) · [Cursor](docs/integrations/cursor.md) · [VS Code](docs/integrations/vscode.md) · [Windsurf](docs/integrations/windsurf.md) · [Claude Desktop](docs/integrations/claude-desktop.md) · [Gemini CLI](docs/integrations/gemini-cli.md) · [DeepSeek Harness](docs/integrations/deepseek-harness.md).

To browse files, versions and memories in your browser, install the CLI and run `./scripts/self-host.sh console` in the checkout of a one-machine stack (`--starter` for the starter), or `mirabase web --open` in the shell where you loaded the API URL and key ([the console](docs/sdks.md#the-console)).

<details><summary>Set up a model for memories and answers</summary>

Export one provider key (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, …) or run Ollama, then run `./scripts/setup-models.sh`. It lists what it found, asks which one to use, writes `.env`, restarts the engine and checks each model with a live call ([Configuration](docs/configuration.md#models)).

To see the whole loop without a model, `./scripts/setup-models.sh --provider stand-in` connects a stand-in that quotes source sentences back, so you can inspect every step. It runs no language model; connect yours before you process your own files.

**Memories for files you stored earlier.** When `./scripts/setup-models.sh` connects a real model, it counts the files stored before a model was connected, or processed by the stand-in, and offers to extract or refresh their memories (`docker compose -f compose.quickstart.yml exec engine node dist/starter/main.js redistill`: one model call per file, in the background).

The DashScope preset uses the Singapore (international) region. For a key from the mainland-China (Beijing) region, follow [Configuration](docs/configuration.md#dashscope-keys-from-mainland-china).

Which models Mirabase uses, which are optional, and what gets installed where: [Models and what gets installed](docs/models.md).

</details>

<details><summary>Connect an MCP client after the installer, or by hand</summary>

[Let your agent set it up](#let-your-agent-set-it-up) does this for you. After the installer, open your coding agent in the `mirabase` directory and paste this prompt:

```text
Read step 4 of the section "If you were asked to set Mirabase up for someone" in AGENTS.md,
and docs/mcp.md. Ask me which MCP client I use and whether the agent may only read or also
write, then create a dedicated API key with that access and connect the client to the
local MCP server with it. Never put the root key into a client configuration, and do not
print keys in full.
```

In one command: `./scripts/self-host.sh agent --starter` (above). To do it by hand: the engine serves an MCP endpoint at `$MIRABASE_API_URL/mcp`. Never put the root key in a long-lived client; it has full tenant privileges and can issue keys. Give each agent its own key scoped to the Spaces and folders it needs: with the root key, create an agent principal, issue a key whose `actor_id` is that principal and whose `allowed_space_ids` lists its Spaces, and make the agent a member of each Space. Access is set by `grant_capabilities` on both the principal and the key: `knowledge:read` with the `viewer` role to read only, `knowledge:write` with the `editor` role to write, `knowledge:answer` for answers, and `memory:confirm` for the plugin and project memory. [docs/mcp.md](docs/mcp.md#give-the-agent-its-own-key) has the commands. On Mirabase Cloud, create the agent's key in the console. With the agent's key in `AGENT_KEY`, add the server to your client:

**Claude Code**

```bash
claude mcp add --transport http --scope user mirabase "$MIRABASE_API_URL/mcp" \
  --header "Authorization: Bearer $AGENT_KEY"
```

`--scope user` makes the server available in every directory; without it, it applies to the directory where you ran the command.

**Codex** stores the environment variable name, not the key, so export `AGENT_KEY` in the shell where you start Codex. To keep the key for later shells, save it as [docs/mcp.md](docs/mcp.md#keep-revoke-and-replace-the-key) describes and run `. ~/.config/mirabase/agent.env` before you start Codex:

```bash
codex mcp add mirabase --url "$MIRABASE_API_URL/mcp" --bearer-token-env-var AGENT_KEY
```

For memory across sessions in Claude Code, the [mirabase/skills](https://github.com/mirabase/skills) plugin saves conversations; use it in place of the `claude mcp add` line above, not together with it ([setup](docs/mcp.md#claude-code)). The same repository has an `AGENTS.md` section for Codex.

- **Load fewer tools:** `/mcp?toolsets=core,memory` loads the core and memory toolsets and cuts the tool definitions an agent loads per connection by about 40% ([Benchmarks](docs/benchmarks.md#mcp-tool-definition-tokens)).
- **Other clients:** [docs/mcp.md](docs/mcp.md#connect-a-client) has the steps for Cursor, Claude Desktop and other clients, and what each one needs installed.
- **OAuth or API keys:** Mirabase Cloud supports OAuth sign-in and API keys for MCP clients, so a client that takes only a URL, such as Claude or ChatGPT, connects and you approve it in the console. A self-hosted engine authenticates with API keys sent in the `Authorization` header ([hosted chat apps](docs/mcp.md#hosted-chat-apps)).

</details>

<details><summary>What the starter needs</summary>

- `curl` and `tar` for the installer, or Git to start from a clone
- Docker Engine 20.10 or later with Compose 2.24 or later (Docker Desktop, OrbStack or Colima on macOS; `docker-ce` with `docker-compose-plugin` on Linux), with 6 GiB of memory and 12 GB of free disk
- A Bash-compatible shell (on Windows, use WSL 2 with Docker Desktop integration, and clone inside WSL with WSL's own `git`: [What you need](docs/self-hosting.md#what-you-need)). The starter also runs from PowerShell: [Windows without WSL](docs/configuration.md#windows-without-wsl) has the PowerShell form of the `git clone`, `eval` and `curl` lines in this README
- `jq` for the key commands in [docs/mcp.md](docs/mcp.md)
- No model API key and no local Node.js installation are required to run it: the starter runs in Docker with a small local embedding model, so files, versions and search work at once. Answers and memory extraction need a language model that you choose (see the note above; the examples under [Use from code](#use-from-code) need Node.js 20.3 or later, Python 3.11 or later, or Go). [What you need](docs/self-hosting.md#what-you-need) has the full list, and `./scripts/self-host.sh doctor --starter` checks it

</details>

<details><summary>Start from a clone instead of the installer</summary>

Or start from a clone: clone the release, start the engine and database, load the API URL and key into your shell, and run the demo:

```bash
git clone --branch v0.12.0 --depth 1 https://github.com/mirabase/mirabase.git && cd mirabase
docker compose -f compose.quickstart.yml up -d --wait
eval "$(docker compose -f compose.quickstart.yml exec -T engine node dist/starter/main.js env)"
docker compose -f compose.quickstart.yml exec engine node dist/starter/main.js demo
```

The clone is of the release tag, so the starter pulls that release's published image. To change the code, clone `main` instead (leave out `--branch` and `--depth`). `main` names the published image of the latest release as well. To run the engine built from your checkout, set `MIRABASE_IMAGE=mirabase-engine:local` and add `--build` to the `up` line. The build takes about 6 to 15 minutes, depending on the machine and the network, and needs 12 GB of disk and 6 GiB of memory. To pull the image from Docker Hub instead, set `MIRABASE_IMAGE=docker.io/mirabase/mirabase-engine:0.11.8` (as shown above), or a later version if [Docker Hub lists one](https://hub.docker.com/r/mirabase/mirabase-engine/tags).

</details>

<details><summary>What the demo shows: which version an answer cites after an edit</summary>

The demo shows a write, an edit, the diff and a search; with a model it goes on to extracted memories and a cited answer:

<img alt="Terminal recording: the demo writes a file, edits it with If-Match, shows both versions, lists the memories extracted from the edited version and answers a question with a citation to that version." src="docs/assets/demo.gif" width="820">

<sub>The demo edits "Friday" to "Monday" in a file; both the extracted memories and the answer cite the edited version. Recorded with <code>docs/assets/record-demo.sh</code> using the starter with the stand-in chosen as its model (<code>./scripts/setup-models.sh --provider stand-in</code>), at twice normal speed.</sub>

```text
1. Write /demo/launch.md
   version ver_9b70…
2. Edit "on Friday" to "on Monday" with If-Match: "ver_9b70…"
   version ver_b1d0…
3. History of /demo/launch.md: 2 versions in total, newest first: ver_b1d0…, ver_9b70…
   -We ship the Quokka release on Friday.
   +We ship the Quokka release on Monday.
4. Search: When do we ship the Quokka release?
   /demo/launch.md @ ver_b1d0… (the edited version)
   "We ship the Quokka release on Monday."
5. Memories extracted from the file (processing runs in the background)
   "We ship the Quokka release on Monday."
     from /demo/launch.md @ ver_b1d0… (the edited version)
6. Answer: When do we ship the Quokka release?
   We ship the Quokka release on Monday [c1].
   [c1] /demo/launch.md @ ver_b1d0…
```

Step 4 finds the edited sentence and cites the new version (`ver_b1d0…`). Steps 5 and 6 show the output with a model connected (`./scripts/setup-models.sh`): step 5 lists the memories extracted from that version, each with the sentence it came from, and step 6 answers with a citation to the same version.

</details>

<details><summary>Logs, port conflicts and stopping the starter</summary>

If a command fails, check the engine logs with `docker compose -f compose.quickstart.yml logs engine`. If `up` stops with `port is already allocated`, another program holds port 4010: add `MIRABASE_PORT=4020` to a `.env` file next to `compose.quickstart.yml` and run `up` again. After changing `MIRABASE_PORT`, run the `eval` line again: it prints the address with the new port. [docs/troubleshooting.md](docs/troubleshooting.md) covers more errors and their fixes, including how to follow the downloads of a first start.

Stop the starter with `docker compose -f compose.quickstart.yml down` (add `-v` to delete its data and key).

</details>

## See it work

<details name="graph-layout" open>
<summary>Spiral</summary>

<img alt="The Mirabase console's memory graph: the whole map, then the pointer moves to the memory 'The Tern launch is on March 18.' and its three source files light up, the view zooms in around it, its card opens listing those sources, and the view zooms back out to the whole map." src="docs/assets/films/console-graph.gif" width="820">

</details>
<details name="graph-layout">
<summary>Ribbon</summary>

<img alt="The Mirabase console's memory graph in the Ribbon layout: the whole map, then the pointer moves to the memory 'The Tern launch is on March 18.' and its three source files light up, the view zooms in around it, its card opens listing those sources, and the view zooms back out to the whole map." src="docs/assets/films/console-graph-ribbon.gif" width="820">

</details>
<details name="graph-layout">
<summary>Grid</summary>

<img alt="The Mirabase console's memory graph in the Grid layout: the whole map, then the pointer moves to the memory 'The Tern launch is on March 18.' and its three source files light up, the view zooms in around it, its card opens listing those sources, and the view zooms back out to the whole map." src="docs/assets/films/console-graph-grid.gif" width="820">

</details>

<sub>**Trace an agent's memory back to its sources.** Select a memory in the console's interactive graph (`mirabase web`) to see the files that support it; each extracted memory cites its source version and sentence.</sub>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/token-chart-dark.svg">
  <img alt="Bar chart of input tokens per question on LoCoMo, Claude Haiku answering: Mirabase context (deep tier, 4,000-token budget), 5,510 tokens at 82.92% accuracy, 82% fewer than the whole conversation in the prompt, 31,299 tokens at 86.10% accuracy." src="docs/assets/token-chart-light.svg" width="820">
</picture>

<sub>LoCoMo, Claude Haiku answering: Mirabase context (deep tier, 4,000-token budget) used 82% fewer input tokens and kept 96% of full-context accuracy. Input tokens count the full answer prompt, instructions and question as well as the context, so they exceed the context budget. Settings: [Benchmarks](#benchmarks).</sub>

## Contents

- **Get started**
  - [Use it with your tools](#which-tools-does-mirabase-work-with)
  - [Quickstart](#quickstart)
    - [Migrate from another memory system](#migrate)
    - [Let your agent set it up](#let-your-agent-set-it-up)
    - [Run the installer](#run-the-installer)
    - [Run it in one container](#run-it-in-one-container)
    - [Use Mirabase Cloud](#use-mirabase-cloud)
    - [Connect your agent or your code](#connect-your-agent-or-your-code)
  - [See it work](#see-it-work)
  - [Use from code](#use-from-code)
  - [Other starting points](#other-starting-points)
- **Learn**
  - [How it works](#how-it-works)
    - [File system](#1-file-system)
    - [Knowledge base](#2-knowledge-base)
    - [Long-term memory](#3-long-term-memory)
    - [Context Compiler](#context-compiler)
    - [Why files are the core](#why-files-are-the-core)
  - [Share a Space across agents](#share-a-space-across-agents)
  - [Why Mirabase](#why-mirabase)
  - [Benchmarks](#benchmarks)
  - [FAQ](#faq)
- **Deploy and extend**
  - [Deploy](#deploy)
  - [Mirabase Cloud](#mirabase-cloud)
  - [Integrations](#integrations)
  - [Extending Mirabase](#extending-mirabase)
- **Get involved**
  - [Roadmap and feature requests](#roadmap-and-feature-requests)
  - [Contributing](#contributing)
  - [Community](#community)
  - [License](#license)
- **More**
  - [Docs](docs/README.md)
  - [Roadmap](docs/roadmap.md)
  - [Engineering Overview](https://mirabase.io/roadmap/overview)

> [!NOTE]
> **For AI agents:** to set Mirabase up, follow [AGENTS.md, "If you were asked to set Mirabase up for someone"](AGENTS.md#if-you-were-asked-to-set-mirabase-up-for-someone). To call the API, start with `GET /llms.txt` on the running engine (operations, permissions and MCP tools), and use `GET /v2/openapi.yaml` for exact field schemas ([The full API](#use-from-code)).

## Use from code

| Language | Install | Guide |
| --- | --- | --- |
| TypeScript | `npm install @mirabase/sdk` | [TypeScript SDK](docs/sdks.md#typescript) |
| Python | `pip install mirabase` | [Python SDK](docs/sdks.md#python) |
| Go | `go get github.com/mirabase/mirabase/sdk-go@v0.12.0` | [Go SDK](docs/sdks.md#go) |
| CLI (macOS, Linux) | `brew tap mirabase/tap && brew trust --tap mirabase/tap && brew install mirabase/tap/mirabase` or `npm install -g @mirabase/cli` | [CLI](docs/sdks.md#cli) |

On Debian, Ubuntu or Homebrew Python, install the SDK in a virtual environment (PEP 668): `python3 -m venv .venv && . .venv/bin/activate && pip install mirabase`.

`main` can describe functions that no release has yet: the [changelog](CHANGELOG.md) lists them under "Unreleased". For the documentation of the version you installed, open its tag, such as [`v0.12.0`](https://github.com/mirabase/mirabase/tree/v0.12.0).

The clients read the address and key from `MIRABASE_API_URL` and `MIRABASE_API_KEY`, which the `eval` line in the [Quickstart](#quickstart) loads for the starter. Without `MIRABASE_API_URL` they connect to Mirabase Cloud, which needs a Mirabase Cloud key.

<details><summary>TypeScript</summary>

```ts
import { Mirabase } from "@mirabase/sdk";

const mb = new Mirabase(); // reads MIRABASE_API_URL and MIRABASE_API_KEY

await mb.files.write(
  "/notes/plan.md",
  "# Plan\n\nWe ship on Friday. Tina owns the launch.\n",
  { waitSeconds: 10 },
);
const pack = await mb.context("when do we ship, and who owns it?", {
  budget_tokens: 2000,
  render: "compact",
});
console.log(pack.rendered?.text); // passages and memories, within 2,000 tokens
```

The SDK is an ES module and the snippet uses top-level `await`: run it with Node.js 20.3 or newer from a file whose name ends in `.mjs` (`.mts` for TypeScript), or in a project whose `package.json` has `"type": "module"`.

</details>

<details><summary>Python</summary>

```python
from mirabase import Mirabase

mb = Mirabase()  # reads MIRABASE_API_URL and MIRABASE_API_KEY

mb.files.write(
    "/notes/plan.md",
    "# Plan\n\nWe ship on Friday. Tina owns the launch.\n",
    wait_seconds=10,
)
pack = mb.context(
    "when do we ship, and who owns it?",
    budget_tokens=2000,
    render="compact",
)
print(pack["rendered"]["text"])  # passages and memories, within 2,000 tokens
```

</details>

<details><summary>Call the REST API with curl</summary>

With the API URL and key loaded, write a file and search for it:

```bash
curl -fsS -X PUT "$MIRABASE_API_URL/v2/spaces/default/files?path=/notes/plan.md" \
  -H "Authorization: Bearer $MIRABASE_API_KEY" -H "Content-Type: text/markdown" \
  --data-binary 'We ship on Friday. Tina owns the launch.'

curl -fsS -X POST "$MIRABASE_API_URL/v2/retrieval/search" \
  -H "Authorization: Bearer $MIRABASE_API_KEY" -H "Content-Type: application/json" \
  -d '{"query": "who owns the launch"}'

curl -fsS -X POST "$MIRABASE_API_URL/v2/retrieval/context" \
  -H "Authorization: Bearer $MIRABASE_API_KEY" -H "Content-Type: application/json" \
  -d '{"task": "when do we ship, and who owns the launch?", "budget_tokens": 2000}'
```

The search response returns `/notes/plan.md` with the `version_id` from the write. The last call is the Context Compiler: it takes `task` (search takes `query`) and returns one pack for that task within `budget_tokens`, with `rendered.text` ready to put into a prompt and `items` that cite the file and version.

</details>

<details><summary>The full API</summary>

Every other operation (memories, answers, branches, keys), with its request body and its errors, is described in these sources:

| Source | What it has |
| --- | --- |
| `GET /llms.txt` on a running engine | The guide for agents; read it first. Each operation by purpose, the rules for keys and capabilities, idempotency, forgetting and restoring, branches, and the MCP tool names with the `?toolsets=` syntax |
| `GET /v2/openapi.yaml` on a running engine, or [`schema/tsp-output/developer/openapi.public.yaml`](schema/tsp-output/developer/openapi.public.yaml) | The OpenAPI 3.1 document of the developer API under `/v2` (about 2 MB, 51,000 lines), for exact field schemas. Find an operation with `grep -n '^  /v2/memories' schema/tsp-output/developer/openapi.public.yaml` or `grep -n 'operationId: Branches_merge'` on the same file, and read that block |
| [docs/api.md](docs/api.md) | Which paths and OpenAPI tags cover each resource (files, branches, retrieval, memories, keys), then authentication, errors, conditional writes, retries, pagination |
| [docs/mcp.md](docs/mcp.md) | Agent keys, client setup, the tool list |
| [AGENTS.md](AGENTS.md) | The setup procedure for coding agents, and this repository's layout, commands and rules |

On the starter, the API is on `http://127.0.0.1:4010` (`MIRABASE_PORT` changes it), so the first two are `$MIRABASE_API_URL/llms.txt` and `$MIRABASE_API_URL/v2/openapi.yaml`.

Request bodies differ by operation: search takes `query`, the Context Compiler takes `task`, and answers take `question`. Answers need the `knowledge:answer` capability and a model. Merging a branch requires an `Idempotency-Key` header and a `message` in the body ([docs/api.md](docs/api.md#concurrency-and-retries)). `DELETE /v2/memories/{memory_id}` forgets a memory in a way that can be undone: `POST /v2/memories/{memory_id}/restore` brings it back within 30 days by default. `DELETE /v2/memories/{memory_id}?mode=erase` erases it for good. Check field names in the OpenAPI document rather than guessing them from another operation.

</details>

## Other starting points

| You want to | Start with |
| --- | --- |
| Make your first calls from TypeScript, Python or curl | [docs/quickstart.md](docs/quickstart.md): write a file, find it with a search, get an answer that cites it, connect an agent over MCP |
| Follow a longer walk-through | [docs/walkthrough.md](docs/walkthrough.md): write a file, edit it safely, read its history, work on a branch, search, ask a question |
| Run it on your own infrastructure | [Self-hosting](docs/self-hosting.md) |
| Move from Mem0, Zep, Letta, Hindsight and more | [One command](#migrate) with [@mirabase/migrate](integrations/migrate/README.md): it detects the export on your disk and keeps memories, conversations and original documents |
| Move between Mirabase Cloud and your own server | Code moves unchanged; each file's latest version moves with a Space export and import, and the destination rebuilds memories from them with its own models ([what moves and what stays](docs/editions.md#moving-data-between-deployments)) |

## How it works

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/layers-dark.svg">
  <img alt="The three layers of a Space and the Context Compiler: an agent writes files and conversations; they are stored as versioned files, parsed and indexed into knowledge, and turned into memories that cite a file version and a sentence; the Context Compiler draws on all three and returns one cited context pack per task within a token budget." src="docs/assets/layers-light.svg" width="680">
</picture>

**How does Mirabase turn files into agent context?** A Space builds three connected layers from the same source data: versioned files, indexed knowledge and long-term memory. The Context Compiler reads across all three and returns one cited context pack per task.

### 1. File system

<img alt="Film: three agents share a Space, each with its own key and role. The coder writes code directly, the researcher's edit to the plan waits for approval, every change lands in the change feed, and a file is reverted to an earlier version." src="docs/assets/films/01-file-system.gif" width="820">

Agents write files by path. Every change creates an immutable version: agents compare versions, revert, work on branches, propose edits for approval and restore files from the trash.

<details><summary>What the film shows</summary>

In the film, three agents share a Space, each with its own key and role. The coder writes code directly, the researcher's edit to the plan waits for approval, every change lands in the change feed, and a file goes back to an earlier version.

</details>

### 2. Knowledge base

<img alt="Film: the knowledge map groups a Space's facts by topic, links files that name the same people and companies, marks a duplicate and a superseded contract, sums a table column without a model, and returns a fact citing launch.md at version 2." src="docs/assets/films/02-knowledge-base.gif" width="820">

Each version, tables included, is parsed, chunked, and indexed for full-text and vector search.

<details><summary>What the film shows</summary>

In the film, the knowledge map, on by default in every deployment (Mirabase Cloud, the single container, the starter, the one-machine stack, the Helm chart and the cloud template), groups a Space's facts by topic with a chat model (`./scripts/setup-models.sh` turns topics on), links files that name the same people and companies, marks a duplicate file and a superseded contract, and sums a table column without a model.

</details>

### 3. Long-term memory

<img alt="Film: chat lines become memories that quote their source. After a move from Berlin to Lisbon, the Berlin memory stays in history and reads return Lisbon; a request to forget a phone number hides it with an undo; a new session uses the saved preferences." src="docs/assets/films/03-memory.gif" width="820">

Facts from files and conversations become memories, each citing a file version and a sentence, and they follow the file when it changes.

<details><summary>What the film shows</summary>

In the film, chat lines become memories that quote their source. After a move from Berlin to Lisbon, the Berlin memory stays in history and reads return Lisbon; forgetting a phone number hides it, and that can be undone; a new session uses the saved preferences.

</details>

### Context Compiler

<img alt="Film: a task has more context than its 4,000-token budget, and POST /v2/retrieval/context compiles a cited context pack within it. On LoCoMo with Claude Haiku answering, 5,510 input tokens per question instead of 31,299 for the whole conversation, at 82.92% accuracy against 86.10%." src="docs/assets/films/04-context-compiler.gif" width="820">

One call returns a cited pack for a task, drawn from all three layers, rechecked for the caller's access and fit to a token budget.

<details><summary>What the film shows</summary>

In the film, a task has more context than its 4,000-token budget, and `POST /v2/retrieval/context` compiles a cited pack within it. On 1,540 LoCoMo questions, Mirabase context used 5,510 input tokens per question instead of 31,299 and kept 96% of full-context accuracy ([Benchmarks](#benchmarks)).

</details>

### Why files are the core

<img alt="Film: launch.md is written at version 1 and is searchable right away; facts and memories are extracted, each citing version 1. Editing Friday to Monday moves the unchanged memory to version 2 and replaces the Friday one, so the answer to when we ship is Monday, citing launch.md at version 2." src="docs/assets/films/05-files-to-memory.gif" width="820">

Mirabase treats source files as the single source of truth and derives versions, search passages and memories from them, so memories stay current with the files.

<details><summary>How memories follow a file through edits, deletes and purges</summary>

When "Friday" becomes "Monday" in `launch.md`, memories citing unchanged sentences move to the new version at once; memories tied to the edited sentence are re-extracted and replaced in a single transaction, or retired after a grace period (6 hours by default) if no update arrives. Deleting a file hides its memories, restoring it brings them back, and purging removes them unless another source still supports them.

</details>

<details><summary>Under the hood</summary>

- **One engine process with roles.** A single Node.js engine (`apps/mirabase-engine`) serves `/v2`, `/mcp`, and background jobs; `MIRABASE_ROLE` selects any combination of `ingest` (writes), `retriever` (reads) and `worker` (background jobs), or all three when unset.
- **One main database for state and jobs.** The main database stores files, versions, chunks, memories, and the job queue, with row-level security between tenants and no separate message broker.
- **Originals and vectors.** Original files live in an object store or a local directory; dense vectors live in a vector index or, in the starter, the main database.
- **Models as HTTP endpoints.** Embedding, reranking, and chat models are pluggable and connect over HTTP.
- **Rechecked before return.** Every search candidate is checked against the main database for the caller's access and the current version before it is returned.

For the memory lifecycle (write to forgetting), request path, repository layout, and extension recipes, see [docs/architecture.md](docs/architecture.md) (or [AGENTS.md](AGENTS.md) for coding agents).

</details>

## Share a Space across agents

**How do several agents share context without overwriting each other's work?** Each agent can have its own key and a viewer or editor role, and works on the same files, knowledge and memory as the others. Conditional writes (`If-Match`) refuse an edit based on an outdated version, and a Space owner can require them for agents.

- **The same data for every client.** Claude Code, Codex, Cursor and any other MCP client connect to the same Space at `/mcp`; the SDKs and the REST API reach the same data.
- **Check before overwriting.** Read a file to get its `etag` (`mira.files.read` over MCP) and send it as `If-Match` (`if_match` in MCP) when you write. If another version was written in the meantime, the write fails with `412 precondition_failed` and nothing is overwritten.
  New Spaces have `require_if_match_for_agents` on, apart from the Default Space of a new installation or account, and a Space owner can switch it. When it is on, an agent that overwrites an existing file without `If-Match` gets `428 precondition_required` and is told to reread and retry.
- **See who changed what.** A new version records its writer: the connection it came through (an MCP connection, a delegation or a key) and the name of that connection's key at the time, such as "Claude" or "Cursor". The name is always a key's name, never what a client says about itself; when a person writes in a session or a delegation, the change feed and activity show that person's display name. An approved proposal keeps the name of the connection that proposed it. Anyone who can read the Space sees the name in the versions list and the receipt of a file write (`written_by`), and in `mira_history` and `mira_save` over `/mcp/lean`; key and client details are shown to tenant admins only.
  A file write (`PUT` or `PATCH files`, or `mira_save`) can carry a one-line `message` and the version it was based on (`If-Match`, which enforces it, or `base_version_id`, which records it); a write whose base was not the latest version is flagged `stale_base`. These writes also record the lines they added and removed for text files of up to 1 MiB ([details](docs/api.md#several-agents-in-one-space)).
  The change feed lists changes, and activity (`mira.activity` over MCP) groups recent changes by principal, not by connection: agents connected as the same person appear as that person. Both take `actor_id`, `exclude_actor` and `session_id` filters and show the principal's display name (`actor_display_name` in the change feed). Without `session_id`, activity also counts the writes refused with 412 or 428.
- **Carry context into a session.** With the Claude Code plugin, a session starts with what Mirabase remembers and what changed in the last three days, and its conversation is saved to the Space.
  In a checkout set up with the plugin's `mirabase-team` script, Claude Code and Codex sessions also write a handoff (task, last note, files edited, uncommitted changes, open items) when they stop, compact or end, and the next session starts with the previous handoff and other agents' recent ones.
  There, each session takes an edit lease on the files it changes: by default, the first change to a file that another session is editing is stopped before anything is written, and the agent is told to ask the user. Leases coordinate the agents that run the hooks; people edit freely at any time.

<details><summary>Client differences</summary>

`npx @mirabase/mcp install` writes the configuration for Claude Code, Codex, Cursor, Windsurf, VS Code, Claude Desktop and DeepSeek Harness (since 0.11.5). Claude Code runs the plugin's hooks by default, and `assign --codex` (below) gives a Codex checkout the same hooks, so handoffs, edit leases and conversation saving work in both. Without the hooks, Codex connects over MCP and reads a section in `AGENTS.md`. Cursor and other MCP clients get the full tool set for files, search, memory and context packs; the hooks in Claude Code and Codex add conversation saving, handoffs and edit leases on top.

`mirabase-team init` creates one agent per role (lead, worker, reviewer, reader), each with its own key and display name; the worker changes other agents' files through proposals, and the reader only reads. `assign --codex` gives a Codex checkout the same hooks: its handoffs and edit leases work, and its conversations are saved to the Space like Claude Code's. The commands are in [mirabase/skills](https://github.com/mirabase/skills#several-agents-on-one-project).

</details>

Setup: [docs/mcp.md](docs/mcp.md#connect-a-client). Rules for several agents in one Space: [docs/api.md](docs/api.md#several-agents-in-one-space).

## Why Mirabase

You write code in Cursor, draft the proposal in Claude and do the research in ChatGPT, and by the end of the week you are the human clipboard, copying and pasting between them. The models are already smart. What they lack is you: your work, your decisions, and what changed since yesterday. Mirabase gives every agent you authorise one Space of files, knowledge and memory, with versions and review for every file, memories that follow the file they came from, and permissions the server enforces, because the model sets the ceiling of one agent and the infrastructure sets the productivity of the team. [Read why we build Mirabase](https://mirabase.io/motivation).

<table>
<tr>
<td><a href="https://mirabase.io/use-cases#06-stale-memory"><img alt="Film: in plan.md the delivery date moves from Friday to Monday. An ordinary memory still says Friday; the Mirabase memory cites the file version and sentence, moves to V2, and the next agent schedules for Monday." src="https://mirabase.io/media/films/06-stale-memory.gif" width="420"></a><br><sub>The file changed. Did the memory?</sub></td>
<td><a href="https://mirabase.io/use-cases#07-overwrite"><img alt="Film: you edit slide 8 of deck.pptx while Agent 2 holds a copy from ten minutes ago. Its write, based on V6, is refused; Agent 2 reads V7 and proposes its change as a diff, which leaves your slide 8 as it is; you review it and merge." src="https://mirabase.io/media/films/07-overwrite.gif" width="420"></a><br><sub>Who overwrote slide 8?</sub></td>
</tr>
<tr>
<td><a href="https://mirabase.io/use-cases#08-right-context"><img alt="Film: one 50-page contract and two agents. The Context Compiler gives the legal agent page 12 with the liability clause and its citation, and gives the admin agent one line: Contract signed." src="https://mirabase.io/media/films/08-right-context.gif" width="420"></a><br><sub>One contract. Two agents. Same context?</sub></td>
<td><a href="https://mirabase.io/use-cases#09-context-follows-you"><img alt="Film: Claude, Cursor and ChatGPT each make you explain the project again. Connected over MCP to one Space of files, knowledge and memory, they and a new agent start with the same context." src="https://mirabase.io/media/films/09-context-follows-you.gif" width="420"></a><br><sub>Three AI assistants. You are the clipboard.</sub></td>
</tr>
</table>

**Why use Mirabase for agent memory and RAG?** Mirabase replaces a memory service, file storage and a RAG pipeline wired together with one Apache-2.0 engine: it versions your source files, indexes their contents, links each extracted memory to the sentence it came from and compiles cited context within a token budget ([how it compares](https://mirabase.io/compare)).

<details><summary>Five reasons to choose Mirabase</summary>

- **Versioned files with diffs, branches and rollback.** Every change creates an immutable version you can list, diff, and revert, alongside branches, snapshots, and trash. Mirabase parses text, Markdown, PDF, Office documents, and web pages, plus images and audio when you configure OCR and transcription.
- **Source-linked memory you can review, correct and restore.** Memories extracted from files and conversations cite the version and sentence they came from, and follow the file when it changes; memories you write directly can carry sources. Memories distilled from files, texts or web pages that an agent writes through an MCP tool start as candidates, outside retrieval; someone with `memory:confirm` confirms them for retrieval or rejects them. When a fact changes ("moved to Lisbon" after "lives in Berlin"), the old memory stays in history with `replaced_by`, and reads return the current value first. You can correct a memory, forget it (by default you can restore it within 30 days), or erase it for good.
- **See exactly what context an agent receives.** In the console (Mirabase Cloud, or `mirabase web` on your machine), people browse files and versions, memories with their sources, and what an agent receives for a question. Agents get a context pack within a token budget; each item cites a file version and is rechecked for the caller's access. A File Card tells an agent what a file holds before it reads the file. `POST /v2/retrieval/answer` cites file versions and returns `status: "abstained"` when no stored content supports an answer.
- **Self-hosted, with full-volume backup and file export.** The engine is Apache-2.0 and sends no usage telemetry. Run it on one machine or on your own cluster with the same image. On the starter and the one-machine stack, `./scripts/self-host.sh backup` and `restore` copy every data volume (add `--starter` on the starter), so memories and version history are included. To move to another deployment, a Space export packages the latest version of each file as a tar, and the destination rebuilds their memories with its own models ([what moves](docs/editions.md#moving-data-between-deployments)).
- **Open, modular extensions for models, search and file processing.** Models, embeddings, the reranker, OCR and transcription sit behind typed ports: use any OpenAI-compatible endpoint or Ollama, or add a plugin. Dense search runs in a vector index, or inside the main database for small deployments; files go to an object store or a local disk; and the SDKs, CLI and framework integrations are in this repository. See [Extending Mirabase](docs/architecture.md#extending-mirabase).

</details>

## Benchmarks

Mirabase gives an agent what a task needs in fewer tokens. On 1,540 LoCoMo questions, its context packs used 82% fewer input tokens than the whole conversation (5,510 instead of 31,299 per question) and kept 96% of full-context accuracy. On a held-out synthetic project set, context packs answered 22 of 22 questions with 8,829 tokens in total, where top-20 passage search answered 18 of 22 with 18,856. Over MCP, loading the core and memory toolsets cuts the tool definitions an agent loads per connection by about 40%. Settings and methodology for every result: [docs/benchmarks.md](docs/benchmarks.md).

### How many input tokens does Mirabase save on LoCoMo?

| Setup (LoCoMo, 1,540 questions, Claude Haiku answering) | Input tokens per question | Accuracy |
| --- | --- | --- |
| **Mirabase context** (deep tier, 4,000-token budget) | **5,510** | 82.92% |
| Whole conversation in the prompt | 31,299 | 86.10% |

**Methodology.** Mirabase ran both arms with the same questions, answer prompt, answering model and judge (Claude Haiku 5.5, 3 judge runs): the Mirabase arm on this repository's `/v2` API on 2026-12-02, the whole-conversation arm on 2026-11-13. Input tokens include the full answer prompt (instructions, question and context), which is why a 4,000-token context budget gives 5,510 input tokens. **Scope.** The 1,540 non-adversarial questions, the set the EverOS framework evaluates (it leaves out the 446 adversarial ones). The chart is in [See it work](#see-it-work).

### How do context packs compare with default search?

On 22 held-out questions over a synthetic project corpus, Mirabase context packs answered 22 of 22 with 8,829 tokens in 22 calls; default search answered 18 of 22 with 18,856.

| Method (22 held-out questions over a synthetic project corpus) | Correct | Total tokens |
| --- | --- | --- |
| Mirabase context pack, one call per question | 22 / 22 | 8,829 |
| Default search (top 20 passages) | 18 / 22 | 18,856 |

**With the knowledge layer on, context packs used a further 18% fewer tokens and again answered all 22 of 22.** Context packs reached 22 of 22 with word-based stand-ins in place of embedding and reranking models. Setup: Mirabase ran it on 2026-12-02 with a build of this repository; Claude Haiku 5.5 extracts, answers and judges ([settings and methodology](docs/benchmarks.md#layered-evaluation-files-knowledge-memory-context-and-handoff)). Context packs took one call per question (22 calls) and needed no knowledge of where an answer is stored; reading the relevant files whole reached the same 22 of 22 (6,717 tokens) in 52 calls, and only for an agent that knows in advance which files to open.

### How does Mirabase compare with MemOS and Mem0 on LoCoMo accuracy?

In the EverOS evaluation framework, on 1,540 LoCoMo questions with the same answering model for every system, Mirabase scored 82.21%, above the 80.76% for MemOS and 64.20% for Mem0 reported in the EverMemOS paper (arXiv 2601.02163, Table 1).

| System (LoCoMo, 1,540 questions) | Accuracy | Run by |
| --- | --- | --- |
| **Mirabase** (v1 API) | 82.21% | Mirabase, 2026-09 |
| MemOS | 80.76% | EverMemOS paper (arXiv 2601.02163, Table 1) |
| Mem0 | 64.20% | EverMemOS paper (arXiv 2601.02163, Table 1) |

All three ran in the EverOS evaluation framework with the same answering model, gpt-4.1-mini, and were judged by gpt-4o-mini (for MemOS and Mem0, averaged with two additional judge models, as the paper reports). Mirabase set its score with the v1 API, the generation before the `/v2` API in this repository, and leads both systems under the same answering model ([methodology notes](docs/benchmarks.md#locomo-everos-framework)).

## FAQ

### How is Mirabase different from Mem0, Zep, Letta, Hindsight and OpenViking?

Mirabase keeps the source as well as the memory: one Apache-2.0 engine holds versioned files, a knowledge base, long-term memory and the Context Compiler, so every extracted memory cites the file version and sentence it came from and follows the file when it changes. The [comparison at mirabase.io/compare](https://mirabase.io/compare) checks seven file and memory capabilities against each vendor's public documentation (2026-11-26): path-based file access, version history and rollback, memory provenance, version- and passage-level provenance, source change propagation, forgetting with undo, and scoped permissions. Mirabase supports all seven; no other system in the comparison has more than four documented in full (OpenViking checked on 2026-12-22).

| System | Capabilities documented in full | Side by side |
| --- | --- | --- |
| **Mirabase** | **7 of 7** | [Full comparison](https://mirabase.io/compare) |
| OpenViking | 4 of 7 | [Mirabase vs OpenViking](https://mirabase.io/compare/openviking) |
| Hindsight | 3 of 7 | [Mirabase vs Hindsight](https://mirabase.io/compare/hindsight) |
| Zep | 2 of 7 | [Mirabase vs Zep](https://mirabase.io/compare/zep) |
| Letta | 1 of 7 | [Mirabase vs Letta](https://mirabase.io/compare/letta) |
| Mem0 | 0 of 7 | [Mirabase vs Mem0](https://mirabase.io/compare/mem0) |

Licenses and what each open-source system stores: [docs/comparison.md](docs/comparison.md).

### Can I bring my data from Mem0, Zep, Letta, Hindsight or another memory system?

Yes: one command, for Mem0, Zep, Graphiti, Letta, Hindsight, MemOS, LangGraph and LangMem stores, Supermemory, Cognee and ChatGPT, Claude or Open WebUI exports, and for anything else in a documented JSON Lines format. `npx @mirabase/migrate <source> <export>` reads the export on your disk, never contacts the other service, prints what it will write, and imports it when you add `--apply`; running it again adds what is new, corrects edited memories in place and writes nothing twice ([how to migrate](#migrate)).

### How does Mirabase perform on benchmarks?

On 1,540 LoCoMo questions, Mirabase context packs used 82% fewer input tokens than full context. Settings, methodology and all results are in [Benchmarks](#benchmarks).

### How much does Mirabase cost?

The Mirabase engine is free: it is open source under Apache-2.0, and a self-hosted deployment has no storage or monthly-write quota unless you set one. Mirabase Cloud has a free plan with 1 GiB of storage, 10,000 writes and 10 million model tokens a month, and sign-up needs no card ([Pricing](https://mirabase.io/pricing)).

### Can I self-host Mirabase?

Yes: the complete engine is in this repository under Apache-2.0, and it sends no usage telemetry. Run it in one container, with Docker Compose on one machine, on Kubernetes with the Helm chart, or in your own cloud account from a template, all running the same engine ([Deploy](#deploy), [Self-hosting](docs/self-hosting.md)).

### What is the difference between Mirabase and Mirabase Cloud?

Mirabase is the open-source engine; Mirabase Cloud is the hosted service at [mirabase.io](https://mirabase.io) that runs the same engine and API, so your code moves between the two unchanged ([Mirabase Cloud](#mirabase-cloud), [editions](docs/editions.md)).

### Which agents and frameworks work with Mirabase?

Any MCP client and any HTTP client. `npx @mirabase/mcp install` writes the configuration for Claude Code, Codex, Cursor, Windsurf, VS Code, Claude Desktop and DeepSeek Harness; there are SDKs for TypeScript, Python and Go, and integrations for LangChain, LangGraph, LlamaIndex, CrewAI, Google ADK, Mastra, the OpenAI Agents SDK and the Vercel AI SDK ([Integrations](#integrations)). · [Use it with your tools](#which-tools-does-mirabase-work-with)

### What should I know before I choose Mirabase?

Your own engine has no storage or monthly write quota unless you set one, but its backups, upgrades and language model are yours to run; Mirabase Cloud runs those for you, and its free plan has quotas that stop the work over them instead of charging for it. Files move in and out with an export and an import, or with the CLI when they are over 16 MiB; memories and version history do not move yet. Before 1.0 a minor release can contain breaking changes, and even a patch release can need the engine stopped for a migration; the [changelog](CHANGELOG.md) lists both. [Before you choose](docs/faq.md#before-you-choose) has the details, with limits, cost and where your content goes.

More answers: [docs/faq.md](docs/faq.md) · [mirabase.io/faq](https://mirabase.io/faq).

## Deploy

**Do I need to install a database or a vector index?** Not with Docker, the cloud template or Mirabase Cloud. Both Docker setups start the services they need; the cloud template creates a managed database in your own cloud account and keeps vectors in it unless you add a vector index; [Mirabase Cloud](docs/editions.md) manages storage for you. On Kubernetes you connect your own database.

| Deployment | Main database | Vector search | Original files |
| --- | --- | --- | --- |
| [One container](#run-it-in-one-container) or [Compose starter](compose.quickstart.yml) | Included locally | Exact dense search over vectors in the main database, up to 50,000 chunks per scope by default; add a vector index for larger deployments | Local volume |
| [Full one-machine Compose](docker-compose.yml) | Local container | Vector index on the same host | Local object store |
| [Self-hosted in your cloud account](docs/self-hosting.md#aws) | A managed database the template creates | The main database by default, or an existing vector index through `VectorIndexUrl` | Object storage |
| [Kubernetes](docs/self-hosting.md#kubernetes) | Bring your own | A vector index by default, or the main database with the minimal values | Object store or persistent volume |

For production, run the one-machine stack: the engine with its database, vector index and object store, set up by one script. Free port 4010 first. Use `docker stop -t 90 mirabase` for the single container or `docker compose -f compose.quickstart.yml down` for the starter. Both keep the data volume. From a clone, or from the `mirabase` directory you already have (then skip the first line):

```bash
git clone --branch v0.12.0 --depth 1 https://github.com/mirabase/mirabase.git && cd mirabase
./scripts/self-host.sh up
./scripts/self-host.sh models
eval "$(./scripts/self-host.sh client-env)"
mirabase web --open
```

1. `./scripts/self-host.sh up` generates the secrets, starts the stack and saves the root key. The first start downloads the engine image and a 610 MiB embedding model. For a domain with automatic HTTPS, put `MIRABASE_DOMAIN` in `.env` before this first `up` (see Production below).
2. `./scripts/self-host.sh models` sets up a model for memories and answers: export a provider key (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, …) or start Ollama first. It asks before it changes anything; search by meaning works without it.
3. `eval "$(./scripts/self-host.sh client-env)"` loads the API address and the root key into this shell, for the CLI and the SDKs. The root key can do everything: use this shell to manage Mirabase, and give each agent its own key (see Production below).
4. `mirabase web --open` serves the console at `http://127.0.0.1:4011` on the machine where you run it and opens it in your browser: files and their versions, memories and their sources, what an agent receives for a question, the agents with their Spaces and keys, members, recent requests and the processing queue. Install the CLI first: `brew tap mirabase/tap && brew trust --tap mirabase/tap && brew install mirabase/tap/mirabase` or `npm install -g @mirabase/cli`. With the engine on a server, run it on your own computer with the server's API URL and a key.

Evaluating locally first? The starter in the [Quickstart](#quickstart) takes one command. `./scripts/self-host.sh doctor` checks the prerequisites, containers and models at any time ([Self-hosting](docs/self-hosting.md#docker-compose-one-machine)).

<details><summary>Production: a domain with TLS, keys, backups and upgrades</summary>

- **A domain with automatic certificates:** point the name at this machine, open ports 80 and 443, and put `MIRABASE_DOMAIN` in `.env` before the first `up`; a bundled proxy obtains the certificates ([how](docs/self-hosting.md#docker-compose-one-machine)).
- **A key per agent:** never give the root key to an agent; issue each one a key limited to its Spaces ([docs/mcp.md](docs/mcp.md#give-the-agent-its-own-key), [Keys](docs/self-hosting.md#keys)).
- **Backups and upgrades:** `./scripts/self-host.sh backup` and `restore` (on the starter and the one-machine stack; on Kubernetes `./scripts/self-host-k8s.sh`, on AWS `./scripts/self-host-aws.sh`); to upgrade, back up, update the checkout and run `docker compose up -d --wait` ([Backups](docs/self-hosting.md#backups), [Upgrading](docs/self-hosting.md#upgrading)).
- **Sizing and scaling:** [Sizing](docs/self-hosting.md#sizing), [Scaling](docs/self-hosting.md#scaling).

</details>

<details><summary>Compare the four deployment options: starter, one machine, Kubernetes, your cloud account</summary>

All four deployment options use the same image and migrations, differing only in drivers and replica counts. On a single machine, `./scripts/self-host.sh up` sets up and starts the full Docker Compose stack in one command. The Compose files, the Helm chart and the cloud template start the published engine image by default; you can also run an image [built from this checkout](docs/self-hosting.md#build-the-image).

| | Starter | One machine | Kubernetes | Your cloud account |
|---|---|---|---|---|
| For | Trying it out and development | Production on one machine for a team or an internal tool | A company with a platform team | A team that wants its own cloud account |
| Runs | Engine, database and a small embedding model; originals on a local volume; search inside the database | Engine, database, vector index, object store, optional TLS proxy | API and worker replicas; your managed database and storage | Managed container services, a managed database, object storage, a load balancer |
| Start | [One command, or three from a clone](#quickstart) | [`./scripts/self-host.sh up`](docs/self-hosting.md#docker-compose-one-machine) (or step by step: `init`, `docker compose up -d --wait`, then `docker compose run --rm -T bootstrap`) | [Two Secrets, then `helm install`](docs/self-hosting.md#kubernetes) | [Deploy the stack, then three one-time tasks](docs/self-hosting.md#aws) |
| Models | A small local embedding model; the answer model you choose with `./scripts/setup-models.sh` | A small local embedding model; a chat model you add with `./scripts/self-host.sh models` | Endpoints you name in `config` for semantic search and memories, or the chart's bundled embedding model (`embeddings.enabled=true`) for semantic search; word-based search works before that | Endpoints you name as stack parameters for semantic search and memories; word-based search works before that |
| Scale | One process; exact dense search up to 50,000 chunks per search scope by default, and the one-machine stack's vector index for larger scopes | One machine; add worker processes as load grows | API and workers scale independently | API and workers scale independently, as on Kubernetes; set `VectorIndexUrl` for search scopes above 50,000 chunks |
| Guide | [Starter](docs/self-hosting.md#starter) | [Docker Compose](docs/self-hosting.md#docker-compose-one-machine) | [Kubernetes](docs/self-hosting.md#kubernetes) | [Your cloud account](docs/self-hosting.md#aws) |

</details>

<details><summary>Platform support</summary>

| Platform | Starter and Compose | Notes |
|---|---|---|
| macOS, Apple silicon and Intel | Yes | Docker Desktop, OrbStack or Colima. The CLI installs with Homebrew or npm and is built for both. The starter and Compose are tested on Apple silicon |
| Linux x86-64 and arm64 | Yes | Signed multi-arch engine images (amd64 and arm64) with an SBOM. CI runs the quickstart on x86-64 for every change, and on both x86-64 and arm64 for every release |
| Windows 11 | Through WSL 2 | Supported via WSL 2 with Docker Desktop integration (or PowerShell for the starter stack: [docs/configuration.md](docs/configuration.md#windows-without-wsl)) |
| Kubernetes 1.28 or later | Helm chart | Official Helm chart, published as an OCI artifact with every release. On every chart change, CI installs it on a Kubernetes cluster, opens a tenant, writes, searches and upgrades, and validates the manifests against the Kubernetes 1.28 schemas. The chart has also been verified on a live cluster |

</details>

## Mirabase Cloud

Mirabase Cloud runs the same engine and API as a hosted service at [mirabase.io](https://mirabase.io). Sign in at [console.mirabase.io](https://console.mirabase.io) with GitHub or with a code sent to your email, and create an API key; the API is at `https://api.mirabase.io`, and MCP clients connect to `https://api.mirabase.io/mcp`.

**How much does Mirabase Cloud cost?** The free plan includes 1 GiB of storage, 10,000 writes and 10 million model tokens a month, and sign-up needs no card: [Pricing](https://mirabase.io/pricing).

<details><summary>Default address, telemetry and moving data</summary>

- The SDKs, the CLI and the MCP installer connect to `https://api.mirabase.io` unless you give them another address.
- **No quotas when you self-host.** A self-hosted deployment has no storage or monthly-write quota unless you set one, and the engine sends no usage telemetry. [docs/editions.md](docs/editions.md) covers the differences between self-hosting and the hosted service.
- Code moves between the two unchanged. Each file's latest version moves through a Space export and import, and the destination rebuilds memories from them with its own models ([what moves and what stays](docs/editions.md#moving-data-between-deployments)).

</details>

## Integrations

**Which tools and frameworks connect to Mirabase?** Coding agents connect over MCP, applications use the TypeScript, Python or Go SDK, the CLI mounts and syncs a Space, and adapters cover agent frameworks in TypeScript and Python.

<details><summary>Clients, SDKs, frameworks and examples</summary>

| Category | Included |
|---|---|
| Agent clients | MCP server at `/mcp`; configs and an installer for Claude Code, Codex, Cursor, Windsurf, VS Code, Claude Desktop and DeepSeek Harness (since 0.11.5) ([integrations/mcp](integrations/mcp/README.md)); an agent plugin with skills and hooks ([mirabase/skills](https://github.com/mirabase/skills)) |
| SDKs | TypeScript (`@mirabase/sdk`), Python (`mirabase`), Go, and a Go CLI that mounts and syncs a Space ([docs/sdks.md](docs/sdks.md#cli)) |
| TypeScript frameworks | Vercel AI SDK, LangChain.js, LangGraph.js, OpenAI Agents SDK, Mastra |
| Python frameworks | LangChain, LangGraph, LlamaIndex, OpenAI Agents SDK, CrewAI, Google ADK |
| Examples | Chat with your files, branch review, per-user memory, a research assistant, memory for a coding agent ([examples](examples/README.md)) |
| Space templates | A filled Space, an agent with its own key and a first answer, with one command: project memory for coding agents, a second brain from an Obsidian vault, an agent team with a reviewer ([templates/spaces](templates/spaces/README.md)) |

See [docs/sdks.md](docs/sdks.md) to build the SDKs and CLI from this checkout, and [integrations/README.md](integrations/README.md) for framework adapters.

</details>

<details><summary>Install the CLI</summary>

The `mirabase` CLI mounts and syncs a Space, and `mirabase web` serves the console on your machine ([docs/sdks.md](docs/sdks.md#cli)). `mirabase sync` and a mount write to a branch for review: merge it with `mirabase branch merge` to publish the changes to main and its search. Install the CLI with Homebrew or npm, on macOS and Linux:

```bash
brew tap mirabase/tap && brew trust --tap mirabase/tap && brew install mirabase/tap/mirabase
npm install -g @mirabase/cli
```

Or download the archive for your platform from the [GitHub releases page](https://github.com/mirabase/mirabase/releases).

</details>

## Extending Mirabase

Extend Mirabase through the API, the MCP server, skills, the change feed and webhooks, or a plugin: a model provider, a file parser or a processing hook. To work on the code itself, or to add a skill, a model provider, an MCP tool, a file parser or a processing hook, start with [docs/develop.md](docs/develop.md).

<details><summary>Extension points and recipes</summary>

Mirabase can be extended through the HTTP API (`/v2`, described by `GET /v2/openapi.yaml` and, for agents, `GET /llms.txt`), the MCP server (`/mcp`, with toolsets and a smaller surface at `/mcp/lean`), skills stored in a Space, the Claude Code plugin ([mirabase/skills](https://github.com/mirabase/skills), set up in [docs/mcp.md](docs/mcp.md#claude-code)), the change feed and webhooks, model provider plugins ([docs/providers.md](docs/providers.md)), and plugins that add file parsers and processing hooks. [docs/architecture.md](docs/architecture.md#extending-mirabase) has the recipes, the supported interfaces and their boundaries.

</details>

## Roadmap and feature requests

The [Engineering Overview](https://mirabase.io/roadmap/overview) maps each component to its code, its guide and what is planned for it. Tell us what to build next. The public roadmap at [mirabase.io/roadmap](https://mirabase.io/roadmap) shows what is in progress and what is planned. Upvote or start an idea in [Discussions > Ideas](https://github.com/mirabase/mirabase/discussions/categories/ideas). [docs/roadmap.md](docs/roadmap.md) lists the directions already decided.

<details><summary>Request a feature or propose a change</summary>

- **Request a feature:** open a [feature request](https://github.com/mirabase/mirabase/issues/new?template=feature_request.yml). Describe the problem you are trying to solve first, then what you would like Mirabase to do.
- **Still an open question?** Start a discussion in [Ideas](https://github.com/mirabase/mirabase/discussions/categories/ideas).
- Changes to the public API or the data model go through the `rfc` process in [GOVERNANCE.md](.github/GOVERNANCE.md).

</details>

## Contributing

Anyone can open an issue, without asking first: [report a bug](https://github.com/mirabase/mirabase/issues/new?template=bug_report.yml), [request a feature](https://github.com/mirabase/mirabase/issues/new?template=feature_request.yml), [ask us to connect a tool](https://github.com/mirabase/mirabase/issues/new?template=integration_request.yml), [share a use case](https://github.com/mirabase/mirabase/issues/new?template=use_case.yml), [point out unclear docs](https://github.com/mirabase/mirabase/issues/new?template=documentation.yml) or [open a blank one](https://github.com/mirabase/mirabase/issues/new?template=BLANK_ISSUE).

Pull requests are welcome: pick a task from [Start here](https://github.com/mirabase/mirabase/issues/151) or bring your own fix, and see [CONTRIBUTING.md](CONTRIBUTING.md) for the steps.

<details><summary>How contributions are reviewed, and where to start</summary>

A maintainer squash-merges every approved pull request into `main`, the commit keeps you as the author, and the release notes of the next version list you ([how it reaches main](CONTRIBUTING.md#how-approved-pull-requests-reach-main)). Read [CONTRIBUTING.md](CONTRIBUTING.md) for [where help is most wanted](CONTRIBUTING.md#where-help-is-most-wanted), what we do not accept, setup, tests to run, and how changes are reviewed; [triage.md](docs/community/triage.md) says how quickly issues and pull requests get an answer. If you use Claude Code or Codex, it reads [AGENTS.md](AGENTS.md): tell it what you want to build, and it starts with this repository's layout, commands, and rules.

</details>

## Community

- Questions, ideas and show-and-tell: [Discussions](https://github.com/mirabase/mirabase/discussions)
- Bugs and feature requests: [Issues](https://github.com/mirabase/mirabase/issues)
- Security reports: [SECURITY.md](SECURITY.md), never a public issue; what stored content can do to an agent: [docs/security-model.md](docs/security-model.md)
- Design tokens, components and the style guide of mirabase.io and the console: [mirabase/design-system](https://github.com/mirabase/design-system)
- Contributing: [CONTRIBUTING.md](CONTRIBUTING.md) · [Code of Conduct](.github/CODE_OF_CONDUCT.md) · [Governance](.github/GOVERNANCE.md)
- Star the repository to help more developers find Mirabase

<a href="https://star-history.com/#mirabase/mirabase&Date">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=mirabase/mirabase&type=Date&theme=dark">
    <img alt="Star history of mirabase/mirabase: GitHub stars over time" src="https://api.star-history.com/svg?repos=mirabase/mirabase&type=Date" width="600">
  </picture>
</a>

## License

[Apache License 2.0](LICENSE). See also [NOTICE](NOTICE). The license does not cover the Mirabase name and logo: see [TRADEMARKS.md](.github/TRADEMARKS.md).
