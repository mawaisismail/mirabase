# Mirabase documentation

Mirabase is an open-source context system for AI agents: everything you need to give your agents better context. Agents put anything in and get it back in the shape a task needs: the original with every version, searchable knowledge, memories that cite their source, and one cited context pack per task, compiled within a token budget and coherent across your agent network. [Architecture](architecture.md) shows how the three layers (files, knowledge, memory) and the context compiler form one chain.

Start with the [Quickstart](quickstart.md). The pages marked "also on mirabase.io" are published at [mirabase.io/developers](https://mirabase.io/developers) from these files, in English and Chinese; [Writing documentation](contributing-docs.md) has the format. Look up any term in the [Glossary](glossary.md).

## Use Mirabase

| Page | What it covers |
|---|---|
| [Quickstart](quickstart.md) | First calls in four steps, on Mirabase Cloud or your own engine: write a file, search, get a cited answer, connect MCP. Also on mirabase.io. |
| [Work with versioned files in Mirabase using curl](walkthrough.md) | The longer tour on the starter: write, edit and revert a file, use a branch, search, connect MCP |
| [Concepts](concepts.md) | Spaces, Entries and versions, files, knowledge, memory, branches and access control. Also on mirabase.io. |
| [MCP memory server](mcp.md) | Connect Claude Code, Codex and other MCP clients. The tool list. |
| One page per agent | [Claude Code](integrations/claude-code.md) · [Codex](integrations/codex.md) · [Cursor](integrations/cursor.md) · [VS Code](integrations/vscode.md) · [Windsurf](integrations/windsurf.md) · [Claude Desktop](integrations/claude-desktop.md) · [Gemini CLI](integrations/gemini-cli.md) · [DeepSeek Harness](integrations/deepseek-harness.md): the steps, a check and the common mistakes for each |
| [Framework integrations](integrations.md) | LangGraph, CrewAI, the Vercel AI SDK, LlamaIndex, Google ADK, Haystack, Strands Agents, Open Multi-Agent and the OpenAI Agents SDK: install, a short example and a guide for each. Also on mirabase.io. |
| [SDKs and CLI](sdks.md) | The TypeScript, Python and Go SDKs, the Go CLI, and where the Claude Code plugin is |
| [REST API](api.md) | Authentication, errors, conditional writes, retries, pagination. Where the OpenAPI document is. |
| [Members, Space access and reviews](access-and-reviews.md) | Who may use an engine, each member's role and folders in a Space, and approving the changes agents propose: the console pages and the API calls behind them |
| [One context from several Spaces](context-pool.md) | A shared context pool, as a worked example: one request returns three facts from two Spaces, each with its current source, in 500 tokens |
| [Glossary](glossary.md) ([中文](zh-CN/glossary.md)) | The terms used across the API and these pages |
| [Comparison](comparison.md) ([中文](zh-CN/comparison.md)) | Open-source memory and context systems for AI agents: licenses, what each stores, and where Mirabase fits |
| [FAQ](faq.md) ([中文](zh-CN/faq.md)) | Short answers: what Mirabase is, self-hosting, models, MCP, SDKs, moving from another memory system |

## Run Mirabase

| Page | What it covers |
|---|---|
| [Self-host agent memory with Mirabase](self-hosting-overview.md) | The short version: start the starter, choose a deployment, connect a model, point clients at your server. Also on mirabase.io. |
| [Self-hosting](self-hosting.md) | The starter, Docker Compose on one machine, Kubernetes (Helm), AWS, migrations, keys, sizing, logs, security, backups, upgrades |
| [Configuration](configuration.md) | Required settings, models, processes and limits |
| [Models and what gets installed](models.md) | Every model role, which are required, local and hosted options, and the containers each stack installs |
| [Use a local model for agent memory in Mirabase](local-models.md) | Connect Ollama, LM Studio or another local model server: the two presets, how many requests at once, context size, waits |
| [Operations](operations.md) | Check, back up and restore a Compose, Kubernetes or AWS deployment; rebuild the vector index |
| [Monitoring](monitoring.md) | Scraping `/metrics`, the bundled alert rules and Grafana dashboard, what each alert means |
| [Guide: a personal Mac with local models](guides/mac-local-models.md) | One person, the one-machine stack, Ollama or LM Studio, nothing sent to a hosted model |
| [Guide: a small team on one VM](guides/small-team-vm.md) | The one-machine stack on a domain with TLS, keys per person, nightly backups |
| [Guide: Kubernetes in production](guides/kubernetes-production.md) | The Helm chart with managed storage, monitoring, backups and restores |
| [Queue operations](queue-operations.md) | Seeing the job queue, what the engine retries on its own, and what to do when work does not move |
| [Providers and plugins](providers.md) | Model ports, built-in adapters, provider plugins, retrieval profiles |
| [Environment variables](environment-variables.md) | Every variable the engine reads, generated from the source, each marked required, common or advanced |
| [Architecture](architecture.md) | How the engine, the workers and storage fit together |
| [Troubleshooting](troubleshooting.md) | Common errors and their fixes |
| [Security model](security-model.md) | What stored files, pages and conversations can do to an agent, who can make memories take effect, recommended settings |
| [Lexical side index](runbooks/lexical-index.md) | Turning the optional lexical side index on and off, repairing it, moving the database |

## Project

| Page | What it covers |
|---|---|
| [Develop and extend](develop.md) | Change Mirabase itself: one command for the engine and the console with reload, then a Skill, a model provider, an MCP tool, a file parser and a processing hook, each as a worked example. Also on mirabase.io. |
| [Open source and Mirabase Cloud](editions.md) | What this repository includes, and what only the hosted service runs |
| [Versioning and compatibility](versioning.md) | Version numbers, breaking changes, deprecation |
| [Measuring quality](measuring.md) | How we measure: accuracy, tokens and latency together, on a held-out set |
| [Benchmarks](benchmarks.md) | Earlier LoCoMo and token measurements, with their settings, caveats and the rules they miss |
| [Roadmap](roadmap.md) | What comes in the first weeks after the release, what comes after, what we do not plan |
| [Contributing](../CONTRIBUTING.md) | Where help is wanted, the local setup, tests, and how a pull request lands |
| [Start here (#151)](https://github.com/mirabase/mirabase/issues/151) | The tasks open now, from a few hours of work to bigger projects, and how to claim one |
| [Issues and pull requests](community/triage.md) | What happens after you open one, how long it takes, what each label means |
| [Writing documentation](contributing-docs.md) | The Markdown format of the pages that are also published on mirabase.io, and the check to run |
| [Releasing](releasing.md) | How a version is tagged, signed and published to the registries |
