<p align="center"><a href="https://github.com/mirabase/mirabase/blob/main/docs/assets/films/mirabase.mp4"><img src="../assets/films/mirabase.gif" alt="Mirabase: Better context, smarter AI. Many agents. One memory." width="820"></a></p>

**Mirabase ist ein quelloffenes Kontextsystem für KI-Agenten: alles, was du brauchst, um deinen Agenten besseren Kontext zu geben.** Sein Context Compiler macht aus versionierten Dateien, durchsuchbarem Wissen und Langzeitgedächtnis pro Aufgabe ein Kontextpaket mit Quellenangaben, innerhalb eines Token-Budgets und stimmig über dein ganzes Agenten-Netzwerk. Claude Code, Codex, Cursor und jeder andere MCP-Client teilen sich einen Space, und Anwendungen erreichen ihn über die REST-API oder die SDKs für TypeScript, Python und Go, jeder mit eigenen Berechtigungen. Mirabase steht unter Apache-2.0: Betreibe es selbst oder nutze [Mirabase Cloud](https://mirabase.io), das dieselbe Engine und dieselbe API ausführt.

Claude Code verschiebt in `launch.md` den Veröffentlichungstermin von Freitag auf Montag. Sobald Mirabase die Änderung indexiert hat, fragst du Codex in einem neuen Chat nach dem Termin. Codex kann **Montag** nennen und die genaue Dateiversion als Quelle angeben, ohne den bisherigen Chat zu kennen. [Probiere die Übergabe mit Docker Compose aus](../mcp.md#pick-up-the-starter-demo).

**82% weniger Eingabe-Tokens, 96% der Genauigkeit des vollständigen Kontexts.** Bei 1.540 nicht-adversarialen [LoCoMo](#benchmarks)-Fragen, beantwortet von Claude Haiku, brauchten die Kontextpakete von Mirabase 82% weniger Eingabe-Tokens pro Frage (5.510 statt 31.299) und hielten 96% der Genauigkeit des vollständigen Kontexts (82,92% gegenüber 86,10%). Auf einem zurückgehaltenen synthetischen Projekt-Fragensatz beantworteten die Kontextpakete von Mirabase alle 22 von 22 Fragen mit insgesamt 8.829 Tokens, während die Suche nach den 20 besten Passagen 18 von 22 mit 18.856 beantwortete. Im EverOS-Evaluierungs-Framework erreichte Mirabase auf 1.540 LoCoMo-Fragen mit demselben Antwortmodell für jedes System (gpt-4.1-mini) 82,21% und lag damit über den 80,76% für MemOS und den 64,20% für Mem0, die das EverMemOS-Paper (arXiv 2601.02163, Tabelle 1) angibt.

[Lokal ausführen](#in-einem-einzelnen-container-ausführen) · [Agenten verbinden](#agenten-oder-code-verbinden) · [Mirabase selbst hosten](#deployment) · [Benchmarks ansehen](../benchmarks.md)

<p align="center"><img alt="Der Erinnerungsgraph der Mirabase-Konsole: zuerst der ganze Graph, dann bewegt sich der Zeiger auf die Erinnerung 'The Tern launch is on March 18.' und ihre drei Quelldateien leuchten auf, die Ansicht zoomt an sie heran, ihre Infokarte öffnet sich mit diesen Quellen, und die Ansicht zoomt zurück auf den ganzen Graphen." src="../assets/films/console-graph.gif" width="820"></p>
<p align="center"><sub><strong>Verfolge die Erinnerung eines Agenten bis zu ihren Quellen zurück.</strong> Wähle im interaktiven Graphen der Konsole (<code>mirabase web</code>) eine Erinnerung aus, um die Dateien zu sehen, die sie belegen; jede extrahierte Erinnerung nennt ihre Quellversion und ihren Quellsatz.</sub></p>

<!-- badges:start -->
<p align="center">
  <a href="https://github.com/mirabase/mirabase/releases/latest"><img src="https://img.shields.io/github/v/release/mirabase/mirabase" alt="Neuestes Release"></a>
  <a href="https://github.com/mirabase/mirabase/actions/workflows/ci.yml"><img src="https://github.com/mirabase/mirabase/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI · main"></a>
  <a href="https://github.com/mirabase/mirabase/actions/workflows/codeql.yml"><img src="https://github.com/mirabase/mirabase/actions/workflows/codeql.yml/badge.svg?branch=main" alt="CodeQL · main"></a>
  <a href="https://scorecard.dev/viewer/?uri=github.com/mirabase/mirabase"><img src="https://api.scorecard.dev/projects/github.com/mirabase/mirabase/badge" alt="OpenSSF Scorecard"></a>
  <a href="https://github.com/mirabase/mirabase/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-blue.svg" alt="Apache-2.0"></a>
  <a href="https://github.com/mirabase/mirabase"><img src="https://img.shields.io/github/stars/mirabase/mirabase" alt="GitHub stars"></a>
</p>

<details><summary>Pakete, Integrationen, Release-Verifizierung und Community</summary>

<p align="center">
  <strong>CLI, SDKs und API</strong><br>
  <a href="https://www.npmjs.com/package/@mirabase/cli"><img src="https://img.shields.io/npm/v/@mirabase/cli?label=npm%20CLI" alt="npm @mirabase/cli"></a>
  <a href="https://github.com/mirabase/homebrew-tap"><img src="https://img.shields.io/badge/Homebrew-CLI-FBB040.svg" alt="Homebrew mirabase/tap/mirabase"></a>
  <a href="https://www.npmjs.com/package/@mirabase/sdk"><img src="https://img.shields.io/npm/v/@mirabase/sdk?label=npm%20SDK" alt="npm @mirabase/sdk"></a>
  <a href="https://pypi.org/project/mirabase/"><img src="https://img.shields.io/pypi/v/mirabase?label=PyPI%20SDK" alt="PyPI mirabase"></a>
  <a href="https://pkg.go.dev/github.com/mirabase/mirabase/sdk-go"><img src="https://pkg.go.dev/badge/github.com/mirabase/mirabase/sdk-go.svg" alt="Mirabase Go SDK"></a>
  <a href="https://github.com/mirabase/mirabase/blob/main/schema/tsp-output/developer/openapi.public.yaml"><img src="https://img.shields.io/badge/OpenAPI-3.1-6BA539.svg" alt="OpenAPI 3.1"></a>
</p>

<p align="center">
  <strong>Downloads und Image-Pulls</strong><br>
  <a href="https://www.npmjs.com/package/@mirabase/cli"><img src="https://img.shields.io/npm/dm/@mirabase/cli?label=npm%20CLI" alt="npm @mirabase/cli downloads per month"></a>
  <a href="https://www.npmjs.com/package/@mirabase/sdk"><img src="https://img.shields.io/npm/dm/@mirabase/sdk?label=npm%20SDK" alt="npm @mirabase/sdk downloads per month"></a>
  <a href="https://pypi.org/project/mirabase/"><img src="https://img.shields.io/pypi/dm/mirabase?label=PyPI%20SDK" alt="PyPI mirabase downloads per month"></a>
  <a href="https://github.com/mirabase/mirabase/releases"><img src="https://img.shields.io/github/downloads/mirabase/mirabase/total?label=GitHub%20releases" alt="GitHub release asset downloads"></a>
  <a href="https://hub.docker.com/r/mirabase/mirabase-engine"><img src="https://img.shields.io/docker/pulls/mirabase/mirabase-engine?label=Docker%20Hub" alt="Docker Hub pulls · mirabase/mirabase-engine"></a>
</p>

<p align="center">
  <strong>Bereitstellung und Prüfung von Releases</strong><br>
  <a href="https://github.com/mirabase/mirabase/pkgs/container/mirabase-engine"><img src="https://img.shields.io/badge/GHCR-engine-2563EB.svg" alt="Mirabase Engine-Image"></a>
  <a href="https://github.com/mirabase/mirabase/pkgs/container/charts%2Fmirabase"><img src="https://img.shields.io/badge/Helm-OCI%20chart-0F1689.svg" alt="Mirabase Helm-Chart"></a>
  <a href="https://github.com/mirabase/mirabase/blob/main/docs/self-hosting.md#verify-a-release"><img src="https://img.shields.io/badge/Sigstore-verify-246BCE.svg" alt="Release-Signaturen prüfen"></a>
  <a href="https://www.npmjs.com/package/@mirabase/migrate"><img src="https://img.shields.io/npm/v/@mirabase/migrate?label=npm%20migrate" alt="npm @mirabase/migrate"></a>
</p>

<p align="center">
  <strong>TypeScript-Integrationen auf npm</strong><br>
  <a href="https://www.npmjs.com/package/@mirabase/langchain"><img src="https://img.shields.io/npm/v/@mirabase/langchain?label=LangChain" alt="npm @mirabase/langchain"></a>
  <a href="https://www.npmjs.com/package/@mirabase/langgraph"><img src="https://img.shields.io/npm/v/@mirabase/langgraph?label=LangGraph" alt="npm @mirabase/langgraph"></a>
  <a href="https://www.npmjs.com/package/@mirabase/mastra"><img src="https://img.shields.io/npm/v/@mirabase/mastra?label=Mastra" alt="npm @mirabase/mastra"></a>
  <a href="https://www.npmjs.com/package/@mirabase/openai-agents"><img src="https://img.shields.io/npm/v/@mirabase/openai-agents?label=OpenAI%20Agents" alt="npm @mirabase/openai-agents"></a>
  <a href="https://www.npmjs.com/package/@mirabase/vercel-ai"><img src="https://img.shields.io/npm/v/@mirabase/vercel-ai?label=Vercel%20AI%20SDK" alt="npm @mirabase/vercel-ai"></a>
</p>

<p align="center">
  <strong>Python-Integrationen auf PyPI</strong><br>
  <a href="https://pypi.org/project/mirabase-langchain/"><img src="https://img.shields.io/pypi/v/mirabase-langchain?label=LangChain" alt="PyPI mirabase-langchain"></a>
  <a href="https://pypi.org/project/mirabase-langgraph/"><img src="https://img.shields.io/pypi/v/mirabase-langgraph?label=LangGraph" alt="PyPI mirabase-langgraph"></a>
  <a href="https://pypi.org/project/mirabase-crewai/"><img src="https://img.shields.io/pypi/v/mirabase-crewai?label=CrewAI" alt="PyPI mirabase-crewai"></a>
  <a href="https://pypi.org/project/mirabase-llamaindex/"><img src="https://img.shields.io/pypi/v/mirabase-llamaindex?label=LlamaIndex" alt="PyPI mirabase-llamaindex"></a>
  <a href="https://pypi.org/project/mirabase-openai-agents/"><img src="https://img.shields.io/pypi/v/mirabase-openai-agents?label=OpenAI%20Agents" alt="PyPI mirabase-openai-agents"></a>
</p>

<p align="center">
  <strong>MCP-Server und Tools für Agenten</strong><br>
  <a href="https://www.npmjs.com/package/@mirabase/mcp"><img src="https://img.shields.io/npm/v/@mirabase/mcp?label=npm%20MCP" alt="npm @mirabase/mcp"></a>
  <a href="https://github.com/mirabase/mirabase/blob/main/server.json"><img src="https://img.shields.io/badge/MCP-server.json-30363D.svg" alt="Mirabase MCP-Server"></a>
  <a href="https://github.com/mirabase/skills"><img src="https://img.shields.io/badge/agent%20skills-mirabase%2Fskills-111111.svg" alt="Agent skills: mirabase/skills"></a>
  <a href="https://glama.ai/mcp/servers/mirabase/mirabase"><img src="https://glama.ai/mcp/servers/mirabase/mirabase/badges/score.svg" alt="Mirabase MCP server – quality and maintenance score on Glama"></a>
  <a href="https://mcptry.com/servers/io.github.mirabase/mirabase"><img src="https://mcptry.com/badge/io.github.mirabase/mirabase" alt="mcptry"></a>
  <a href="https://www.tensorblock.co/mcp/servers/github-mirabase-mirabase-9d96dd51"><img src="https://mcp-index.tensorblock.co/v1/servers/github-mirabase-mirabase-9d96dd51/badge.svg" alt="TensorBlock MCP Index"></a>
</p>

<p align="center">
  <strong>Mit Mirabase Cloud verbinden</strong><br>
  <a href="https://cursor.com/en/install-mcp?name=mirabase&amp;config=eyJ1cmwiOiJodHRwczovL2FwaS5taXJhYmFzZS5pby9tY3AifQ=="><img src="https://cursor.com/deeplink/mcp-install-dark.svg" alt="Mirabase zu Cursor hinzufügen"></a>
  <a href="https://insiders.vscode.dev/redirect/mcp/install?name=mirabase&amp;config=%7B%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A//api.mirabase.io/mcp%22%7D"><img src="https://img.shields.io/badge/VS_Code-Install_MCP_server-0098FF?logo=visualstudiocode&amp;logoColor=white" alt="Mirabase in VS Code installieren"></a>
</p>

<p align="center">
  <strong>Builds und Beiträge</strong><br>
  <a href="https://github.com/mirabase/mirabase/actions/workflows/image-cold-build.yml"><img src="https://github.com/mirabase/mirabase/actions/workflows/image-cold-build.yml/badge.svg?branch=main" alt="Image cold build · main"></a>
  <a href="https://github.com/mirabase/mirabase/actions/workflows/helm-kind.yml"><img src="https://github.com/mirabase/mirabase/actions/workflows/helm-kind.yml/badge.svg?branch=main" alt="Helm chart on kind · main"></a>
  <a href="https://github.com/mirabase/mirabase/actions/workflows/homebrew-verify.yml"><img src="https://github.com/mirabase/mirabase/actions/workflows/homebrew-verify.yml/badge.svg?branch=main" alt="Homebrew · main"></a>
  <a href="https://github.com/mirabase/mirabase/actions/workflows/dco.yml"><img src="https://github.com/mirabase/mirabase/actions/workflows/dco.yml/badge.svg?event=pull_request" alt="DCO · pull requests"></a>
  <a href="https://github.com/mirabase/mirabase/blob/main/CONTRIBUTING.md#commits"><img src="https://img.shields.io/badge/DCO-git%20commit%20--s-238636.svg" alt="Developer Certificate of Origin · git commit -s"></a>
</p>

<p align="center">
  <strong>Community</strong><br>
  <a href="https://github.com/mirabase/mirabase/graphs/contributors"><img src="https://img.shields.io/github/contributors/mirabase/mirabase" alt="Mitwirkende"></a>
  <a href="https://github.com/mirabase/mirabase/forks"><img src="https://img.shields.io/github/forks/mirabase/mirabase" alt="GitHub forks"></a>
  <a href="https://github.com/mirabase/mirabase/issues"><img src="https://img.shields.io/github/issues/mirabase/mirabase" alt="GitHub issues"></a>
  <a href="https://github.com/mirabase/mirabase/pulls"><img src="https://img.shields.io/github/issues-pr/mirabase/mirabase" alt="GitHub pull requests"></a>
  <a href="https://github.com/mirabase/mirabase/discussions"><img src="https://img.shields.io/github/discussions/mirabase/mirabase" alt="Discussions"></a>
  <a href="https://news.ycombinator.com/item?id=50849359"><img src="https://img.shields.io/badge/Hacker%20News-discuss-FF6600?logo=ycombinator&amp;logoColor=white" alt="Discuss on Hacker News"></a>
  <a href="https://deepwiki.com/mirabase/mirabase"><img src="https://deepwiki.com/badge.svg" alt="Ask DeepWiki"></a>
</p>

</details>
<!-- badges:end -->

<p align="center"><a href="../../README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.es.md">Español</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.de.md">Deutsch</a> · <a href="README.fr.md">Français</a></p>

<p align="center"><a href="https://mirabase.io">Website</a> · <a href="https://mirabase.io/developers">Dokumentation</a> · <a href="https://mirabase.io/compare">Vergleich</a> · <a href="https://mirabase.io/pricing">Preise</a> · <a href="https://mirabase.io/roadmap">Roadmap</a> · <a href="https://mirabase.io/roadmap/overview">Engineering-Überblick</a></p>

## Was ist Mirabase?

Mirabase ist ein quelloffenes Kontextsystem für KI-Agenten unter der Apache-2.0-Lizenz: Eine Engine hält ein versioniertes Dateisystem, eine Wissensbasis und ein Langzeitgedächtnis auf denselben Daten, und ihr Context Compiler liefert pro Aufgabe ein Kontextpaket mit Quellenangaben innerhalb eines Token-Budgets. Hoste es selbst oder nutze Mirabase Cloud, den gehosteten Dienst unter [mirabase.io](https://mirabase.io) mit derselben Engine und API. [Dokumentation](https://mirabase.io/developers) · [Vergleich](https://mirabase.io/compare) · [Preise](https://mirabase.io/pricing) · [Häufige Fragen](#häufige-fragen)

**Wie bleiben Agenten synchron, wenn sich eine Datei ändert?** Angenommen, dein Team verschiebt den Release-Termin in `launch.md` von Freitag auf Montag. Der nächste Agent findet Montag in der aktuellen Version, sieht sich den Diff an und ruft `POST /v2/retrieval/context` auf, um belegte Passagen innerhalb eines Token-Budgets zu erhalten. Mit angebundenem Sprachmodell extrahiert Mirabase im Hintergrund Erinnerungen, jede mit der Quellversion und dem Quellsatz verknüpft, und aktualisiert sie, wenn sich die Datei ändert.

**Eine Kontextschicht, an die Quelle gebunden.** Mirabase baut Dateien, Wissen und Gedächtnis auf denselben Daten auf, und sobald ein Sprachmodell verbunden ist, aktualisieren sich Erinnerungen im Hintergrund, wenn sich Dateien ändern; so lesen und schreiben Claude Code, Codex und jeder andere MCP-Client im selben Space. Wenn du den Agenten wechselst oder Arbeit übergibst, beginnt der nächste mit denselben Dateien, demselben Wissen und demselben Gedächtnis. Ohne diese Schicht liegen Dateien, Suchindizes, Erinnerungsspeicher und die Notizen jedes Agenten getrennt voneinander: Ändert sich eine Quelldatei, werden die daraus gebildeten Erinnerungen nicht aktualisiert, und Agenten im selben Netzwerk handeln nach unterschiedlichen Fakten.

- **Dateisystem.** Jede Änderung erzeugt eine unveränderliche Version, die Agenten vergleichen und zurücksetzen können, auf main oder auf einem Branch; Dateien und Gespräche kommen über REST oder MCP herein.
- **Wissensbasis.** Text, der auf main geschrieben wird, ist schon bei der nächsten Anfrage über seine Wörter durchsuchbar; danach parsen und indizieren Worker jede Dateiversion, Tabellen eingeschlossen, für Volltext- und semantische Suche.
- **Langzeitgedächtnis.** Jede aus Dateien und Gesprächen extrahierte Erinnerung nennt ihre Quellversion und ihren Quellsatz und folgt der Datei, wenn sie sich ändert; überholte Fakten bleiben in der Historie. Auch Erinnerungen, die du direkt schreibst, können Quellen mitführen.
- **Context Compiler.** Ein Aufruf liefert die belegten Passagen und Erinnerungen, die eine Aufgabe braucht, innerhalb ihres Token-Budgets: bei 1.540 LoCoMo-Fragen 82% weniger Eingabe-Tokens als der vollständige Kontext, bei 96% seiner Genauigkeit ([Benchmarks](#benchmarks)).

**Wie schneidet Mirabase im Vergleich zu anderen Gedächtnissystemen ab?** Bei den sieben Datei- und Gedächtnisfähigkeiten, die [mirabase.io/compare](https://mirabase.io/compare) anhand der öffentlichen Dokumentation jedes Anbieters prüft, unterstützt Mirabase alle sieben; die Dokumentation von OpenViking beschreibt vier vollständig, die von Hindsight drei, die von Zep zwei, die von Letta eine und die von Mem0 keine ([Häufige Fragen](#faq)).

<img alt="Film: Zwischen 'Memory and' und 'for agents.' erscheinen nacheinander in Blau files, versions, branches, permissions, Spaces und knowledge; am Ende bleibt more stehen. Danach leuchtet das Architekturdiagramm unter vier Überschriften Teil für Teil auf: Files first (Dateisystem), Indexed history (Wissensbasis), Cited memory (Langzeitgedächtnis) und Compiled to fit (Context Compiler). Ein Pfeil führt vom Compiler zurück zu 'Your agent or app': Der Compiler liefert pro Aufgabe ein Kontextpaket innerhalb eines Token-Budgets und gibt für jeden Eintrag die Quelle an. Zum Schluss erscheinen 'Optimal context for your agents.' und mirabase.io." src="../assets/films/00-layers-compiler.gif" width="820">

<a id="which-tools-does-mirabase-work-with"></a>
## Mit welchen Tools funktioniert Mirabase?

Mirabase lässt sich an die Agenten, Chat-Apps, Arbeitsumgebungen und Frameworks anbinden, die du schon nutzt. Jedes davon verbindet sich über MCP, die CLI oder ein SDK-Paket, und alle können mit demselben Space aus Dateien, Wissen und Gedächtnis arbeiten.

| Tool | Was Mirabase leistet | Einrichtung |
| --- | --- | --- |
| Claude Code, Codex, Cursor, Windsurf, VS Code, Claude Desktop, DeepSeek Harness | Gibt jedem verbundenen Agenten MCP-Tools für Dateien, Suche, Gedächtnis und Kontextpakete | `npx @mirabase/mcp install` ([alle Clients](../mcp.md#all-clients-on-this-machine)) |
| Gemini CLI, goose | Gibt dem Agenten MCP-Tools für Dateien, Suche, Gedächtnis und Kontextpakete | Konfiguration einfügen: [Gemini CLI](../../integrations/mcp/hosts/gemini-cli/README.md) · [goose](../../integrations/mcp/hosts/goose/README.md) |
| Claude, ChatGPT | Holt deinen Space aus Mirabase Cloud über einen Connector, bei dem du dich anmeldest, in den Chat | `https://api.mirabase.io/mcp` als Connector hinzufügen ([gehostete Chat-Apps](../mcp.md#hosted-chat-apps)) |
| Orca | Gibt den Agenten, die Orca auf einem Host ausführt, einen gemeinsamen Mirabase-Server | Custom server mit der `/mcp`-Adresse und einem `Authorization`-Header ([Orca](../mcp.md#orca)) |
| Multica | Verbindet jeden Multica-Agenten mit einem eigenen Schlüssel, sodass seine Schreibvorgänge seinen eigenen Namen tragen | Der MCP-Tab des Agenten ([Multica](../mcp.md#multica)) |
| Obsidian | Importiert die Notizen, Anhänge und Canvases deines Vaults als versionierte Dateien, die Agenten durchsuchen | `mirabase sync <vault> --space <id> --once`, dann den ausgegebenen Branch zusammenführen ([Obsidian](../sdks.md#import-an-obsidian-vault)) |
| Claude Code und Codex über mehrere Git-Worktrees | Koordiniert parallele Sitzungen mit Übergaben, Bearbeitungs-Leases und einem Schlüssel pro Rolle | `/mirabase:team-init` in Claude Code, dann `/mirabase:team-assign` für jeden weiteren Worktree, mit `--codex` für Codex ([mirabase/skills](https://github.com/mirabase/skills#several-agents-on-one-project)) |
| LangChain, LangGraph, LlamaIndex, OpenAI Agents SDK, Mastra, CrewAI, Vercel AI SDK | Ergänzt je nach Framework Mirabase-Tools, Retriever oder Memory-Stores | Pakete auf npm und PyPI ([Integrationen](../../integrations/README.md#integrations)) |

## Schnellstart

**Wie fange ich mit Mirabase an?**

- **In deinem KI-Tool, ohne Installation.** Verbinde Claude, ChatGPT, Cursor, Claude Code oder Codex mit Mirabase Cloud: [wähle dein Tool](../mcp.md#pick-your-ai-tool). Für Cursor oder VS Code genügt ein Klick: [Cursor](https://cursor.com/en/install-mcp?name=mirabase&config=eyJ1cmwiOiJodHRwczovL2FwaS5taXJhYmFzZS5pby9tY3AifQ==), [VS Code](https://insiders.vscode.dev/redirect/mcp/install?name=mirabase&config=%7B%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A%2F%2Fapi.mirabase.io%2Fmcp%22%7D).
- **Im Code, mit einem Cloud-Schlüssel.** Nutze die [REST-API oder ein SDK](../sdks.md).
- **Auf deinem eigenen Rechner.** Betreibe Mirabase selbst, wie unten beschrieben.

Um Schreiben, Versionshistorie und Suche ohne Modellschlüssel auszuprobieren, [starte einen Docker-Container](#in-einem-einzelnen-container-ausführen). Für einen Coding-Assistenten [lass deinen Agenten den Starter installieren](#vom-agenten-einrichten-lassen).

**Du kommst von einem anderen Gedächtnissystem?** [Bring deine Erinnerungen, Gespräche und Dokumente mit einem Befehl mit](#migrate).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/quickstart-flow-de-dark.svg">
  <img alt="Wo soll Mirabase laufen? Auf deinem Rechner (Docker) → Lokaler Starter: Von Claude Code oder Codex einrichten lassen / Installationsskript ausführen → Modell für Erinnerungen und Antworten einrichten (Anbieterschlüssel oder Ollama) → Agenten über MCP verbinden oder SDK, CLI oder REST-API nutzen. Ohne eigenen Server → Mirabase Cloud: Bei console.mirabase.io anmelden und einen API-Schlüssel erstellen → Agenten über MCP verbinden oder SDK, CLI oder REST-API nutzen." src="../assets/quickstart-flow-de-light.svg" width="560">
</picture>

| | Selbst hosten | Mirabase Cloud |
| --- | --- | --- |
| So startest du | [Vom Agenten einrichten lassen](#vom-agenten-einrichten-lassen) oder [das Installationsskript ausführen](#installationsskript-ausführen) | [Mit GitHub oder E-Mail anmelden](https://console.mirabase.io) und einen API-Schlüssel erstellen ([Details](#mirabase-cloud-verwenden)) |
| Voraussetzungen | Docker mit 6 GiB Arbeitsspeicher und 12 GB freiem Speicherplatz | Ein GitHub-Konto oder eine E-Mail-Adresse |
| Modelle | Lokale semantische Suche eingebaut. Wähle ein Sprachmodell für Erinnerungen und belegte Antworten: einen Anbieterschlüssel oder Ollama | Inklusive: semantische Suche, Extraktion von Erinnerungen und belegte Antworten funktionieren ab der Anmeldung |
| API-Adresse | `http://127.0.0.1:4010` | `https://api.mirabase.io` |
| Geeignet für | Volle Datenkontrolle: vom lokalen Docker-Schnellstart bis zur Produktion auf einem Server, in Kubernetes oder in deinem eigenen Cloud-Konto ([Deployment](#deployment)) | Dieselbe Engine und API als verwalteter Dienst: Modelle inklusive, OAuth-Anmeldung für MCP-Clients, kein Server zu betreiben |
| Kosten | Kostenlos und quelloffen unter Apache-2.0; kein Speicher- und kein monatliches Schreibkontingent, keine Nutzungstelemetrie | Kostenloser Tarif: 1 GiB Speicher, 10.000 Schreibvorgänge und 10 Millionen Modell-Tokens pro Monat; keine Karte nötig ([Preise](https://mirabase.io/pricing)) |

<a id="migrate"></a>
### Von Mem0, Zep, Letta, Hindsight und weiteren migrieren

`@mirabase/migrate` liest den Export auf deiner Festplatte. Es kontaktiert den anderen Dienst nie und fragt nicht nach dessen Zugangsdaten. Es zeigt genau, was es schreiben wird, und importiert es, wenn du `--apply` ergänzt. Es mischt nie zwei Endnutzer in einem Space (`--space-per-user` gibt jedem einen eigenen), überträgt Quell-IDs, Kategorien und ursprüngliche Zeitangaben auf jeden Eintrag und liest am Ende eine Stichprobe aus Mirabase zurück.

```bash
npx @mirabase/migrate mem0 memories.json            # gibt den Plan aus; nichts wird gesendet
npx @mirabase/migrate mem0 memories.json --apply    # importiert in das Konto von MIRABASE_API_KEY
```

| Von | Du bringst mit | Befehl | Mirabase behält |
| --- | --- | --- | --- |
| Mem0 (Platform oder Open Source) | Erinnerungslisten, Vektorspeicher-Dumps | `npx @mirabase/migrate mem0 memories.json` | jede Erinnerung unter ihrem Nutzer, Agenten, ihrer App oder ihrem Lauf, mit Kategorien und Datumsangaben |
| Zep, Graphiti | Threads, Fakten, Episoden | `npx @mirabase/migrate zep thread.json edges.json` | Gespräche mit ihren Zeiten, aktuelle Fakten als Erinnerungen, Dokumente als Text |
| Letta | Memory-Verzeichnis, Agenten-Backup oder Agentendatei | `npx @mirabase/migrate letta agent.af` | Memory-Dateien als Dateien mit ihren Ordnern, Gespräche, Archiv-Passagen |
| Hindsight | Bank-Archiv, Seiten | `npx @mirabase/migrate hindsight bank.zip` | Originaldokumente, Sitzungen als Gespräche, Seiten als Dateien |
| MemOS, LangGraph- und LangMem-Stores | Memory-Dumps, Store-Zeilen | `npx @mirabase/migrate memos textual_memory.json` | Erinnerungen, Präferenzen, strukturierte Profile als Dateien |
| Supermemory, Cognee | gespeicherte Listen, Exportordner | `npx @mirabase/migrate cognee ./export` | aktuelle Erinnerungen, Dokumente, Episoden als Gespräche |
| ChatGPT, Claude | dein Datenexport | `npx @mirabase/migrate chatgpt export.zip` | jedes Gespräch mit seinen Datumsangaben, benutzerdefinierte Anweisungen, Projektdokumente |
| Alles andere | JSON Lines | `npx @mirabase/migrate generic export.jsonl` | Erinnerungen, Gespräche und Dokumente |

Führe es erneut aus, sobald die Quelle gewachsen ist: Neue Erinnerungen und Nachrichten kommen hinzu, in der Quelle bearbeitete Erinnerungen (Zeilen mit einer ID) werden an Ort und Stelle korrigiert, und nichts wird doppelt geschrieben. **Was du in Mirabase gewinnst:** Importierte Dokumente und Gespräche werden zu versionierten Dateien, und jede daraus extrahierte Erinnerung nennt die Dateiversion und den Satz, aus dem sie stammt, und folgt der Datei, wenn sie sich ändert. Benötigt Node.js 22 oder neuer. [Formate, Exportschritte und Optionen](../../integrations/migrate/) · [Dokumentation](https://mirabase.io/developers/integrations)

### Vom Agenten einrichten lassen

Öffne deinen Coding-Agenten in einem leeren Verzeichnis und füge diesen Prompt ein. Jeder Agent, der Shell-Befehle ausführen kann, eignet sich: Claude Code, Codex, Cursor, Gemini CLI und andere.

```text
git clone --branch v0.12.0 --depth 1 https://github.com/mirabase/mirabase.git
Wechsle in das Verzeichnis mirabase. Folge den ersten beiden Schritten im Abschnitt
„If you were asked to set Mirabase up for someone“ in AGENTS.md. Prüfe die Voraussetzungen,
starte den Starter-Stack mit Docker Compose und führe die Demo aus. Notiere die Versions-ID
nach der Änderung. Überspringe den Export des Root-Schlüssels.
Frage mich nach meinem MCP-Client und ob ich die Demo fortsetzen oder ein Projekt beginnen will.
Führe für die Demo diese Befehle aus und verwende diese Schlüsseldatei anstelle von agent.env:
./scripts/self-host.sh agent --starter --read-only --space ext:starter-demo --name demo-reader
. ~/.config/mirabase/agent-demo-reader.env
Frage mich bei einem eigenen Projekt nach Schreibrechten. Erzeuge mit
./scripts/self-host.sh agent --starter einen eigenen Schlüssel für den Space default.
Füge für reinen Lesezugriff --read-only hinzu. Lade den Schlüssel mit . ~/.config/mirabase/agent.env
Verbinde den Client wie in docs/mcp.md beschrieben mit dem gewählten Schlüssel mit dem lokalen
MCP-Server. Installiere die offiziellen Skills aus mirabase/skills, sofern ich nicht nur die
Tools möchte. Schalte bei reinem Lesezugriff das Speichern von Gesprächen aus. Prüfe, ob der
Client den Server auflistet. Erkläre, wie ich den Client mit der gewählten Schlüsseldatei neu
starte. Gib mir für die Demo diesen Aufruf von mira.context für einen neuen Chat:
{"task":"When do we ship the Quokka release?","space_ids":["ext:starter-demo"],"tier":"fast","render":"json","budget_tokens":2000}
Prüfe den Termin, nenne /demo/launch.md als Quelle, vergleiche version_id mit der Versions-ID
nach der Änderung und zeige tokens_used an. Speichere den Root-Schlüssel nie im Client und
gib Schlüssel nie vollständig aus. Erkläre jeden Schritt. Halte bei Fehlern an und nenne den Grund.
```

Der Agent erstellt für deinen MCP-Client einen eigenen Schlüssel mit genau dem Zugriff, den du gewählt hast. Starte den Client neu oder beginne eine neue Sitzung, um Mirabase zu laden.

### Installationsskript ausführen

```bash
curl -fsSL https://raw.githubusercontent.com/mirabase/mirabase/main/scripts/install.sh | sh
```

Das Installationsskript lädt das neueste Release nach `./mirabase` herunter, holt das veröffentlichte Engine-Image und startet den Starter: Engine, Datenbank und ein kleines Embedding-Modell. Es verwendet kein `sudo`. Am Ende fragt es, welches Modell Fragen beantwortet und Erinnerungen extrahiert (ein Anbieterschlüssel in deiner Shell, Ollama, der Platzhalter für eine Demo oder vorerst keines); du kannst eines später anbinden. Dateien, Versionen, die Suche nach Bedeutung und Kontextpakete funktionieren von Anfang an. Wer das Skript vorher lesen möchte, findet es unter [`scripts/install.sh`](../../scripts/install.sh).

Am Ende gibt es die Zeilen für die nächsten Schritte aus. Sie laden API-URL und Schlüssel in deine Shell und starten dann die Demo (ein Schreibvorgang, eine Bearbeitung, der Diff und eine Suche):

```bash
cd mirabase
eval "$(docker compose -f compose.quickstart.yml exec -T engine node dist/starter/main.js env)"
docker compose -f compose.quickstart.yml exec engine node dist/starter/main.js demo
```

Der erste Start holt das Engine-Image (etwa 600 MB) und lädt parallel einmalig ein kleines Embedding-Modell (610 MiB), sodass die Suche ohne Schlüssel nach Bedeutung sortiert. Spätere Starts verwenden beides wieder und dauern Sekunden. Bevor es etwas herunterlädt, prüft das Installationsskript Docker, den Port und den freien Speicherplatz; schlägt der Start fehl, führt es `./scripts/self-host.sh doctor --starter` aus, das Ursache und Lösung nennt. Führe das Installationsskript nach der Behebung erneut aus: Bereits Heruntergeladenes bleibt erhalten.

Das Engine-Image wird auch auf Docker Hub als [`mirabase/mirabase-engine`](https://hub.docker.com/r/mirabase/mirabase-engine) veröffentlicht. Um den Starter mit dem Image von Docker Hub zu starten, führe im Verzeichnis `mirabase` Folgendes aus:

```bash
echo 'MIRABASE_IMAGE=docker.io/mirabase/mirabase-engine:0.11.8' >> .env
docker compose -f compose.quickstart.yml up -d --wait
```

Die Zeile in `.env` hält die Engine auf dieser Version. Ändere sie bei einem [Upgrade](../self-hosting.md#upgrading) auf die neue Version, oder entferne sie, um das Image des Releases zu verwenden.

Verbinde dann einen Agenten und öffne die Konsole, im Verzeichnis `mirabase`:

```bash
./scripts/self-host.sh agent --starter     # der eigene Schlüssel des Agenten für einen Space und die MCP-Zeilen für deinen Client
./scripts/self-host.sh console --starter   # die Konsole im Browser (braucht die CLI, unten)
```

`agent` legt den Schlüssel in `~/.config/mirabase/agent.env` ab, nur für dich lesbar, und gibt ihn nie aus. `--read-only` stellt einen Schlüssel aus, der nur liest, `--space ext:<repository>` gibt dem Agenten einen eigenen Space, und `--name` verbindet einen weiteren Agenten. Die Konsole zeigt jeden Agenten mit seinem Space und seinem Schlüssel.

> [!IMPORTANT]
> **Was funktioniert ohne Sprachmodell?** Der Starter (eingerichtet von deinem Agenten oder vom Installationsskript) speichert und versioniert Dateien, durchsucht sie mit seinem kleinen lokalen Embedding-Modell nach Bedeutung und erstellt Kontextpakete. Um die Extraktion von Erinnerungen und belegte Antworten einzuschalten, exportiere einen Anbieterschlüssel oder starte Ollama und führe dann `./scripts/setup-models.sh` aus (**Modell für Erinnerungen und Antworten einrichten**, unten).
>
> **Von der lokalen Evaluierung zur Produktion.** Der Schnellstart-Stack ist für die lokale Evaluierung gebaut: Er bindet sich an `127.0.0.1` und nutzt voreingestellte Datenbankpasswörter. Für echte Daten und die Produktion führe `./scripts/self-host.sh up` aus; es erzeugt die Geheimnisse und ergänzt einen Vektorindex, einen Objektspeicher und automatisches TLS für die eigene Domain (siehe [Deployment](#deployment)). `MIRABASE_API_KEY` aus der `env`-Zeile ist der Root-Schlüssel: Gib ihn niemals einem Agenten und starte aus dieser Shell keine Coding-Agenten.

### In einem einzelnen Container ausführen

Um Mirabase mit einem einzigen Befehl auszuprobieren, startet das All-in-one-Image [`mirabase/mirabase`](https://hub.docker.com/r/mirabase/mirabase) die Engine, die Datenbank und ein kleines Embedding-Modell in einem Container:

```bash
docker run -d --name mirabase -p 127.0.0.1:4010:4010 -v mirabase-data:/var/lib/mirabase mirabase/mirabase:0.11.8
docker logs -f mirabase                                               # auf "Mirabase is ready" warten, dann Ctrl-C
docker exec mirabase node /app/dist/starter/main.js demo
```

Das All-in-one-Image wird auf Docker Hub veröffentlicht; die [Release-Seite](https://github.com/mirabase/mirabase/releases) führt jedes Engine-Release auf.

Beim ersten Start wird das Embedding-Modell (610 MiB) in das Volume heruntergeladen. Die Demo schreibt und bearbeitet `/demo/launch.md`; in Schritt 4 erscheinen die bearbeitete Version und „We ship the Quokka release on Monday.“ Binde ein Sprachmodell an, damit auch die Schritte für Erinnerungen und Antworten laufen.

Beende den Container mit `docker stop -t 90 mirabase`; das gibt der Datenbank Zeit für ein sauberes Herunterfahren, und das Daten-Volume bleibt erhalten. Mit `--stop-timeout 90` bei `docker run` gilt dieselbe Wartezeit für jedes `docker stop`.

Verwende dieses Image für lokale Entwicklung und Evaluierung und den vollständigen Stack für die Produktion ([Deployment](#deployment)). Um ein Modell hinzuzufügen, [übergib die Modelleinstellungen bei docker run](../self-hosting.md#the-all-in-one-image) und verwende dasselbe Volume weiter. Wenn du SDK oder CLI brauchst, lade den Root-Schlüssel in einer separaten Administrations-Shell. Halte ihn aus Agenten-Konfigurationen heraus.

```bash
eval "$(docker exec mirabase /opt/mirabase/all-in-one/start.sh env)"
```

### Mirabase Cloud verwenden

[Mirabase Cloud](https://mirabase.io/?utm_source=github&utm_medium=readme&utm_campaign=oss) stellt dieselbe Engine und API als gehosteten Dienst bereit. Melde dich auf [console.mirabase.io](https://console.mirabase.io) mit GitHub oder mit einem per E-Mail gesendeten Code an und erstelle einen API-Schlüssel. MCP-Clients verbinden sich mit `https://api.mirabase.io/mcp`; siehe [Mirabase Cloud](#mirabase-cloud).

### Agenten oder Code verbinden

Die Clients funktionieren mit einer selbst gehosteten Engine und mit Mirabase Cloud. Ohne die Adresse deiner Engine verbinden sie sich mit Mirabase Cloud:

| Client | Befehl | Voraussetzungen |
| --- | --- | --- |
| Selbst gehostetes MCP | `npx @mirabase/mcp install --api-url "${MIRABASE_API_URL:?}" --key-env AGENT_KEY --dry-run` | Node.js 22+. [Stelle einen eigenen Agentenschlüssel aus](../mcp.md#give-the-agent-its-own-key), prüfe die Adresse in der Vorschau und entferne dann `--dry-run` |
| Mirabase Cloud MCP | `npx @mirabase/mcp install` | Node.js 22+. Fragt, welche Agenten verbunden werden sollen und ob sie sich per OAuth anmelden oder einen API-Schlüssel verwenden ([Details](../mcp.md#all-clients-on-this-machine)) |
| SDK | `npm install @mirabase/sdk` · `pip install mirabase` | `MIRABASE_API_KEY`, für deine eigene Engine zusätzlich `MIRABASE_API_URL` ([Im Code verwenden](#im-code-verwenden)) |
| CLI | `brew tap mirabase/tap && brew trust --tap mirabase/tap && brew install mirabase/tap/mirabase` · `npm install -g @mirabase/cli` | macOS oder Linux; `MIRABASE_API_KEY`, für deine eigene Engine zusätzlich `MIRABASE_API_URL` ([CLI](../sdks.md#cli)) |

**Eine Seite pro Agent** (auf Englisch), mit den Schritten, einer Prüfung und den häufigen Fehlern: [Claude Code](../integrations/claude-code.md) · [Codex](../integrations/codex.md) · [Cursor](../integrations/cursor.md) · [VS Code](../integrations/vscode.md) · [Windsurf](../integrations/windsurf.md) · [Claude Desktop](../integrations/claude-desktop.md) · [Gemini CLI](../integrations/gemini-cli.md) · [DeepSeek Harness](../integrations/deepseek-harness.md).

Um Dateien, Versionen und Erinnerungen im Browser anzusehen, installiere die CLI und führe `./scripts/self-host.sh console` im Checkout eines Stacks für einen Rechner aus (`--starter` für den Starter), oder `mirabase web --open` in der Shell, in die du API-Adresse und Schlüssel geladen hast ([die Konsole](../sdks.md#the-console)).

<details><summary>Modell für Erinnerungen und Antworten einrichten</summary>

Exportiere einen Anbieter-Schlüssel (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, …) oder starte Ollama und führe dann `./scripts/setup-models.sh` aus. Es listet auf, was es gefunden hat, fragt, welches Modell verwendet werden soll, schreibt `.env`, startet die Engine neu und prüft jedes Modell mit einem echten Aufruf ([Konfiguration](../configuration.md#models)).

Um den gesamten Ablauf ohne Modell zu sehen, bindet `./scripts/setup-models.sh --provider stand-in` einen Platzhalter an, der Quellsätze zurückzitiert, sodass du jeden Schritt prüfen kannst. Er führt kein Sprachmodell aus; binde dein eigenes an, bevor du deine eigenen Dateien verarbeitest.

**Erinnerungen für früher gespeicherte Dateien.** Wenn `./scripts/setup-models.sh` ein echtes Modell anbindet, zählt es die Dateien, die gespeichert wurden, bevor ein Modell angebunden war, oder die der Platzhalter verarbeitet hat, und bietet an, ihre Erinnerungen zu extrahieren oder zu erneuern (`docker compose -f compose.quickstart.yml exec engine node dist/starter/main.js redistill`: ein Modellaufruf pro Datei, im Hintergrund).

Das DashScope-Preset nutzt die Region Singapur (international). Für einen Schlüssel aus der Region Festlandchina (Peking) folge der [Konfiguration](../configuration.md#dashscope-keys-from-mainland-china).

Welche Modelle Mirabase verwendet, welche davon optional sind und was wo installiert wird: [Modelle und was installiert wird](../models.md).

</details>

<details><summary>MCP-Client nach dem Installationsskript oder von Hand verbinden</summary>

[Vom Agenten einrichten lassen](#vom-agenten-einrichten-lassen) erledigt das für dich. Öffne nach dem Installationsskript deinen Coding-Agenten im Verzeichnis `mirabase` und füge diesen Prompt ein:

```text
Lies Schritt 4 des Abschnitts "If you were asked to set Mirabase up for someone" in
AGENTS.md sowie docs/mcp.md. Frage mich, welchen MCP-Client ich verwende und ob der Agent
nur lesen oder auch schreiben darf, erstelle dann einen eigenen API-Schlüssel mit diesem
Zugriff und verbinde den Client damit mit dem lokalen MCP-Server. Schreibe niemals den
Root-Schlüssel in eine Client-Konfiguration und gib Schlüssel nicht vollständig aus.
```

Mit einem Befehl: `./scripts/self-host.sh agent --starter` (oben). Von Hand geht es so: Die Engine stellt unter `$MIRABASE_API_URL/mcp` einen MCP-Endpunkt bereit. Hinterlege niemals den Root-Schlüssel in einem dauerhaft laufenden Client; er besitzt volle Mandantenrechte, einschließlich der Ausstellung neuer Schlüssel. Gib jedem Agenten einen eigenen Schlüssel, der auf die benötigten Spaces und Ordner beschränkt ist: Lege mit dem Root-Schlüssel einen Principal für den Agenten an, stelle einen Schlüssel aus, dessen `actor_id` dieser Principal ist und dessen `allowed_space_ids` seine Spaces aufführt, und mache den Agenten zum Mitglied jedes dieser Spaces. Der Zugriff wird über `grant_capabilities` sowohl beim Principal als auch beim Schlüssel festgelegt: `knowledge:read` mit der Rolle `viewer` für reinen Lesezugriff, `knowledge:write` mit der Rolle `editor` für Schreibzugriff, `knowledge:answer` für Antworten und `memory:confirm` für das Plugin und Projekterinnerungen. Die Befehle stehen in [docs/mcp.md](../mcp.md#give-the-agent-its-own-key). Bei Mirabase Cloud erstellst du den Schlüssel des Agenten in der Konsole. Mit dem Schlüssel des Agenten in `AGENT_KEY` fügst du den Server zu deinem Client hinzu:

**Claude Code**

```bash
claude mcp add --transport http --scope user mirabase "$MIRABASE_API_URL/mcp" \
  --header "Authorization: Bearer $AGENT_KEY"
```

`--scope user` macht den Server in jedem Verzeichnis verfügbar; ohne diese Option gilt er für das Verzeichnis, in dem du den Befehl ausgeführt hast.

**Codex** speichert den Namen der Umgebungsvariablen, nicht den Schlüssel; exportiere `AGENT_KEY` daher in der Shell, in der du Codex startest. Um den Schlüssel für spätere Shells zu behalten, speichere ihn wie in [docs/mcp.md](../mcp.md#keep-revoke-and-replace-the-key) beschrieben und führe `. ~/.config/mirabase/agent.env` aus, bevor du Codex startest:

```bash
codex mcp add mirabase --url "$MIRABASE_API_URL/mcp" --bearer-token-env-var AGENT_KEY
```

Für ein Gedächtnis über Sitzungen hinweg in Claude Code speichert das Plugin [mirabase/skills](https://github.com/mirabase/skills) Gespräche; verwende es anstelle der obigen Zeile mit `claude mcp add`, nicht zusätzlich dazu ([Einrichtung](../mcp.md#claude-code)). Dasselbe Repository enthält einen `AGENTS.md`-Abschnitt für Codex.

- **Weniger Tools laden:** `/mcp?toolsets=core,memory` lädt die Toolsets core und memory und verringert die Tool-Definitionen, die ein Agent pro Verbindung lädt, um etwa 40% ([Benchmarks](../benchmarks.md#mcp-tool-definition-tokens)).
- **Weitere Clients:** [docs/mcp.md](../mcp.md#connect-a-client) beschreibt die Schritte für Cursor, Claude Desktop und weitere Clients und was für jeden Client installiert sein muss.
- **OAuth oder API-Schlüssel:** Mirabase Cloud unterstützt OAuth-Anmeldung und API-Schlüssel für MCP-Clients, sodass sich ein Client, der nur eine URL annimmt, etwa Claude oder ChatGPT, verbindet und du ihn in der Konsole bestätigst. Eine selbst gehostete Engine authentifiziert mit API-Schlüsseln im Header `Authorization` ([gehostete Chat-Apps](../mcp.md#hosted-chat-apps)).

</details>

<details><summary>Was der Starter braucht</summary>

- `curl` und `tar` für das Installationsskript, oder Git für den Start aus einem Klon
- Docker Engine 20.10 oder neuer mit Compose 2.24 oder neuer (Docker Desktop, OrbStack oder Colima unter macOS; `docker-ce` mit `docker-compose-plugin` unter Linux), mit 6 GiB Arbeitsspeicher und 12 GB freiem Speicherplatz
- Eine Bash-kompatible Shell (unter Windows WSL 2 mit Integration von Docker Desktop; das Repository innerhalb von WSL mit dessen eigenem `git` klonen: [Was du brauchst](../self-hosting.md#what-you-need)). Der Starter läuft auch aus PowerShell: [Windows ohne WSL](../configuration.md#windows-without-wsl) enthält die PowerShell-Form der Zeilen mit `git clone`, `eval` und `curl` aus dieser README
- `jq` für die Schlüsselbefehle in [docs/mcp.md](../mcp.md)
- Zum Ausführen sind kein Modell-API-Schlüssel und keine lokale Node.js-Installation nötig: Der Starter läuft in Docker mit einem kleinen lokalen Embedding-Modell, sodass Dateien, Versionen und Suche sofort funktionieren. Antworten und das Extrahieren von Erinnerungen brauchen ein Sprachmodell, das du selbst wählst (siehe den Hinweis oben; die Beispiele unter [Im Code verwenden](#im-code-verwenden) brauchen Node.js 20.3 oder neuer, Python 3.11 oder neuer oder Go). Die vollständige Liste steht unter [Was du brauchst](../self-hosting.md#what-you-need); `./scripts/self-host.sh doctor --starter` prüft sie

</details>

<details><summary>Aus einem Klon statt mit dem Installationsskript starten</summary>

Oder starte aus einem Klon: das Release klonen, Engine und Datenbank starten, API-URL und Schlüssel in die Shell laden und die Demo ausführen:

```bash
git clone --branch v0.12.0 --depth 1 https://github.com/mirabase/mirabase.git && cd mirabase
docker compose -f compose.quickstart.yml up -d --wait
eval "$(docker compose -f compose.quickstart.yml exec -T engine node dist/starter/main.js env)"
docker compose -f compose.quickstart.yml exec engine node dist/starter/main.js demo
```

Der Klon ist der Release-Tag, also lädt der Starter das veröffentlichte Image dieses Releases. Um den Code zu ändern, klone stattdessen `main` (ohne `--branch` und `--depth`). `main` nennt ebenfalls das veröffentlichte Image des neuesten Releases. Um die aus deinem Checkout gebaute Engine zu starten, setze `MIRABASE_IMAGE=mirabase-engine:local` und ergänze `--build` in der `up`-Zeile. Der Build dauert etwa 6 bis 15 Minuten, je nach Rechner und Netzwerk, und braucht 12 GB Speicherplatz und 6 GiB Arbeitsspeicher. Um das Image stattdessen von Docker Hub zu laden, setze `MIRABASE_IMAGE=docker.io/mirabase/mirabase-engine:0.11.8` (wie oben gezeigt) oder eine neuere Version, falls [Docker Hub eine listet](https://hub.docker.com/r/mirabase/mirabase-engine/tags).

</details>

<details><summary>Was die Demo zeigt: welche Version eine Antwort nach einer Bearbeitung zitiert</summary>

Die Demo zeigt einen Schreibvorgang, eine Bearbeitung, den Diff und eine Suche; mit einem Modell folgen extrahierte Erinnerungen und eine belegte Antwort:

<img alt="Terminal-Aufzeichnung: Die Demo schreibt eine Datei, bearbeitet sie mit If-Match, zeigt beide Versionen, listet die aus der bearbeiteten Version extrahierten Erinnerungen auf und beantwortet eine Frage mit Verweis auf diese Version." src="../assets/demo.gif" width="820">

<sub>Die Demo ändert in einer Datei "Friday" zu "Monday"; die extrahierten Erinnerungen und die Antwort verweisen beide auf die bearbeitete Version. Aufgezeichnet mit <code>docs/assets/record-demo.sh</code> auf dem Starter mit dem Platzhalter als gewähltem Modell (<code>./scripts/setup-models.sh --provider stand-in</code>), in doppelter Geschwindigkeit.</sub>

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

Schritt 4 findet den bearbeiteten Satz und verweist auf die neue Version (`ver_b1d0…`). Die Schritte 5 und 6 zeigen die Ausgabe mit angebundenem Modell (`./scripts/setup-models.sh`): Schritt 5 listet die aus dieser Version extrahierten Erinnerungen auf, jede mit dem Satz, aus dem sie stammt, und Schritt 6 verweist in seiner Antwort auf dieselbe Version.

</details>

<details><summary>Logs, Portkonflikte und Beenden des Starters</summary>

Schlägt ein Befehl fehl, prüfe die Engine-Logs mit `docker compose -f compose.quickstart.yml logs engine`. Bricht `up` mit `port is already allocated` ab, belegt ein anderes Programm Port 4010: Trage `MIRABASE_PORT=4020` in eine `.env`-Datei neben `compose.quickstart.yml` ein und führe `up` erneut aus. Nach einer Änderung von `MIRABASE_PORT` führe die `eval`-Zeile erneut aus: Sie gibt die Adresse mit dem neuen Port aus. [docs/troubleshooting.md](../troubleshooting.md) behandelt weitere Fehler und ihre Lösungen, auch wie du die Downloads eines ersten Starts verfolgst.

Mit `docker compose -f compose.quickstart.yml down` stoppst du den Starter (mit `-v` werden auch Daten und Schlüssel gelöscht).

</details>

## Mirabase in Aktion

<details name="graph-layout" open>
<summary>Spirale</summary>

<img alt="Der Erinnerungsgraph der Mirabase-Konsole: zuerst der ganze Graph, dann bewegt sich der Zeiger auf die Erinnerung 'The Tern launch is on March 18.' und ihre drei Quelldateien leuchten auf, die Ansicht zoomt an sie heran, ihre Infokarte öffnet sich mit diesen Quellen, und die Ansicht zoomt zurück auf den ganzen Graphen." src="../assets/films/console-graph.gif" width="820">

</details>
<details name="graph-layout">
<summary>Band</summary>

<img alt="Der Erinnerungsgraph der Mirabase-Konsole im Layout „Band“: zuerst der ganze Graph, dann bewegt sich der Zeiger auf die Erinnerung 'The Tern launch is on March 18.' und ihre drei Quelldateien leuchten auf, die Ansicht zoomt an sie heran, ihre Infokarte öffnet sich mit diesen Quellen, und die Ansicht zoomt zurück auf den ganzen Graphen." src="../assets/films/console-graph-ribbon.gif" width="820">

</details>
<details name="graph-layout">
<summary>Raster</summary>

<img alt="Der Erinnerungsgraph der Mirabase-Konsole im Layout „Raster“: zuerst der ganze Graph, dann bewegt sich der Zeiger auf die Erinnerung 'The Tern launch is on March 18.' und ihre drei Quelldateien leuchten auf, die Ansicht zoomt an sie heran, ihre Infokarte öffnet sich mit diesen Quellen, und die Ansicht zoomt zurück auf den ganzen Graphen." src="../assets/films/console-graph-grid.gif" width="820">

</details>

<sub>**Verfolge die Erinnerung eines Agenten bis zu ihren Quellen zurück.** Wähle im interaktiven Graphen der Konsole (`mirabase web`) eine Erinnerung aus, um die Dateien zu sehen, die sie belegen; jede extrahierte Erinnerung nennt ihre Quellversion und ihren Quellsatz.</sub>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/token-chart-dark.svg">
  <img alt="Balkendiagramm der Eingabe-Tokens pro Frage bei LoCoMo, Claude Haiku antwortet: Mirabase-Kontext (Deep-Stufe, 4.000-Token-Budget) mit 5.510 Tokens bei 82,92% Genauigkeit, 82% weniger als das gesamte Gespräch im Prompt mit 31.299 Tokens bei 86,10% Genauigkeit." src="../assets/token-chart-light.svg" width="820">
</picture>

<sub>LoCoMo, Claude Haiku antwortet: Der Mirabase-Kontext (Deep-Stufe, 4.000-Token-Budget) brauchte 82% weniger Eingabe-Tokens und hielt 96% der Genauigkeit des vollständigen Kontexts. Eingabe-Tokens zählen neben dem Kontext den vollständigen Antwort-Prompt, Anweisungen und Frage, und liegen daher über dem Kontext-Budget. Einstellungen: [Benchmarks](#benchmarks).</sub>

## Inhalt

- **Loslegen**
  - [Mit deinen Tools nutzen](#which-tools-does-mirabase-work-with)
  - [Schnellstart](#schnellstart)
    - [Von einem anderen Gedächtnissystem migrieren](#migrate)
    - [Vom Agenten einrichten lassen](#vom-agenten-einrichten-lassen)
    - [Installationsskript ausführen](#installationsskript-ausführen)
    - [In einem einzelnen Container ausführen](#in-einem-einzelnen-container-ausführen)
    - [Mirabase Cloud verwenden](#mirabase-cloud-verwenden)
    - [Agenten oder Code verbinden](#agenten-oder-code-verbinden)
  - [Mirabase in Aktion](#mirabase-in-aktion)
  - [Im Code verwenden](#im-code-verwenden)
  - [Weitere Einstiegspunkte](#weitere-einstiegspunkte)
- **Verstehen**
  - [Funktionsweise](#funktionsweise)
    - [Dateisystem](#1-dateisystem)
    - [Wissensbasis](#2-wissensbasis)
    - [Langzeitgedächtnis](#3-langzeitgedächtnis)
    - [Context Compiler](#context-compiler)
    - [Warum Dateien den Kern bilden](#warum-dateien-den-kern-bilden)
  - [Einen Space mit mehreren Agenten teilen](#einen-space-mit-mehreren-agenten-teilen)
  - [Warum Mirabase](#warum-mirabase)
  - [Benchmarks](#benchmarks)
  - [Häufige Fragen](#häufige-fragen)
- **Betreiben und erweitern**
  - [Deployment](#deployment)
  - [Mirabase Cloud](#mirabase-cloud)
  - [Integrationen](#integrationen)
  - [Mirabase erweitern](#mirabase-erweitern)
- **Mitmachen**
  - [Roadmap und Funktionswünsche](#roadmap-und-funktionswünsche)
  - [Mitwirken](#mitwirken)
  - [Community](#community)
  - [Lizenz](#lizenz)
- **Mehr**
  - [Dokumentation](../README.md)
  - [Roadmap](../roadmap.md)
  - [Engineering-Überblick](https://mirabase.io/roadmap/overview)

> [!NOTE]
> **Für KI-Agenten:** Zum Einrichten von Mirabase folge [AGENTS.md, Abschnitt "If you were asked to set Mirabase up for someone"](../../AGENTS.md#if-you-were-asked-to-set-mirabase-up-for-someone). Um die API aufzurufen, beginne mit `GET /llms.txt` auf der laufenden Engine (Operationen, Berechtigungen und MCP-Tools) und nutze `GET /v2/openapi.yaml` für genaue Feldschemas ([Die gesamte API](#im-code-verwenden)).

## Im Code verwenden

| Sprache | Installation | Anleitung |
| --- | --- | --- |
| TypeScript | `npm install @mirabase/sdk` | [TypeScript-SDK](../sdks.md#typescript) |
| Python | `pip install mirabase` | [Python-SDK](../sdks.md#python) |
| Go | `go get github.com/mirabase/mirabase/sdk-go@v0.12.0` | [Go-SDK](../sdks.md#go) |
| CLI (macOS, Linux) | `brew tap mirabase/tap && brew trust --tap mirabase/tap && brew install mirabase/tap/mirabase` oder `npm install -g @mirabase/cli` | [CLI](../sdks.md#cli) |

Unter Debian, Ubuntu oder mit Homebrew-Python installierst du das SDK in einer virtuellen Umgebung (PEP 668): `python3 -m venv .venv && . .venv/bin/activate && pip install mirabase`.

`main` kann Funktionen beschreiben, die noch in keinem Release enthalten sind: Das [Changelog](../../CHANGELOG.md) führt sie unter „Unreleased“ auf. Die Dokumentation der installierten Version findest du unter ihrem Tag, zum Beispiel [`v0.12.0`](https://github.com/mirabase/mirabase/tree/v0.12.0).

Die Clients lesen Adresse und Schlüssel aus `MIRABASE_API_URL` und `MIRABASE_API_KEY`; die `eval`-Zeile im [Schnellstart](#schnellstart) lädt sie für den Starter. Ohne `MIRABASE_API_URL` verbinden sie sich mit Mirabase Cloud und brauchen dann einen Schlüssel für Mirabase Cloud.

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

Das SDK ist ein ES-Modul, und das Snippet verwendet `await` auf oberster Ebene: Führe es mit Node.js 20.3 oder neuer aus einer Datei aus, deren Name auf `.mjs` endet (`.mts` für TypeScript), oder in einem Projekt, dessen `package.json` `"type": "module"` enthält.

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

<details><summary>REST-API mit curl aufrufen</summary>

Schreibe bei geladener API-URL und geladenem Schlüssel eine Datei und suche danach:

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

Die Suchantwort liefert `/notes/plan.md` zusammen mit der `version_id` des Schreibvorgangs. Der letzte Aufruf ist der Context Compiler: Er nimmt `task` (die Suche nimmt `query`) und liefert ein Paket für diese Aufgabe innerhalb von `budget_tokens`, mit `rendered.text` zum direkten Einfügen in einen Prompt und `items`, die auf Datei und Version verweisen.

</details>

<details><summary>Die gesamte API</summary>

Jede weitere Operation (Erinnerungen, Antworten, Branches, Schlüssel) ist mit Request-Body und Fehlern in diesen Quellen beschrieben:

| Quelle | Inhalt |
| --- | --- |
| `GET /llms.txt` auf einer laufenden Engine | Der Leitfaden für Agenten; lies ihn zuerst. Jede Operation nach Zweck, die Regeln für Schlüssel und Fähigkeiten, Idempotenz, Vergessen und Wiederherstellen, Branches sowie die Namen der MCP-Tools mit der `?toolsets=`-Syntax |
| `GET /v2/openapi.yaml` auf einer laufenden Engine, oder [`schema/tsp-output/developer/openapi.public.yaml`](../../schema/tsp-output/developer/openapi.public.yaml) | Das OpenAPI-3.1-Dokument der Entwickler-API unter `/v2` (etwa 2 MB, 51.000 Zeilen), für genaue Feldschemas. Finde eine Operation mit `grep -n '^  /v2/memories' schema/tsp-output/developer/openapi.public.yaml` oder `grep -n 'operationId: Branches_merge'` in derselben Datei und lies diesen Block |
| [docs/api.md](../api.md) | Welche Pfade und OpenAPI-Tags jede Ressource abdecken (Dateien, Branches, Retrieval, Erinnerungen, Schlüssel), danach Authentifizierung, Fehler, bedingte Schreibvorgänge, Wiederholungen, Paginierung |
| [docs/mcp.md](../mcp.md) | Schlüssel für Agenten, Client-Einrichtung, die Tool-Liste |
| [AGENTS.md](../../AGENTS.md) | Das Einrichtungsverfahren für Coding-Agenten sowie Struktur, Befehle und Regeln dieses Repositorys |

Beim Starter liegt die API unter `http://127.0.0.1:4010` (`MIRABASE_PORT` ändert das), die ersten beiden sind also `$MIRABASE_API_URL/llms.txt` und `$MIRABASE_API_URL/v2/openapi.yaml`.

Die Request-Bodys unterscheiden sich je nach Operation: Die Suche nimmt `query`, der Context Compiler `task` und Antworten `question`. Antworten brauchen die Fähigkeit `knowledge:answer` und ein Modell. Das Mergen eines Branches erfordert einen `Idempotency-Key`-Header und eine `message` im Body ([docs/api.md](../api.md#concurrency-and-retries)). `DELETE /v2/memories/{memory_id}` vergisst eine Erinnerung widerrufbar: `POST /v2/memories/{memory_id}/restore` stellt sie standardmäßig innerhalb von 30 Tagen wieder her. `DELETE /v2/memories/{memory_id}?mode=erase` löscht sie endgültig. Prüfe Feldnamen im OpenAPI-Dokument, statt sie aus einer anderen Operation abzuleiten.

</details>

## Weitere Einstiegspunkte

| Du willst | Starte mit |
| --- | --- |
| Die ersten Aufrufe mit TypeScript, Python oder curl machen | [docs/quickstart.md](../quickstart.md): eine Datei schreiben, sie per Suche finden, eine Antwort erhalten, die diese Datei als Quelle nennt, einen Agenten über MCP anbinden |
| Einer längeren Schritt-für-Schritt-Anleitung folgen | [docs/walkthrough.md](../walkthrough.md): eine Datei schreiben, sie sicher bearbeiten, ihre Historie lesen, auf einem Branch arbeiten, suchen, eine Frage stellen |
| Mirabase auf eigener Infrastruktur betreiben | [Self-Hosting](../self-hosting.md) |
| Von Mem0, Zep, Letta, Hindsight und weiteren umziehen | [Ein Befehl](#migrate) mit [@mirabase/migrate](../../integrations/migrate/): Es erkennt den Export auf deiner Festplatte und behält Erinnerungen, Gespräche und Originaldokumente |
| Zwischen Mirabase Cloud und dem eigenen Server umziehen | Code zieht unverändert um; die neueste Version jeder Datei zieht per Space-Export und -Import um, und das Ziel baut daraus mit seinen eigenen Modellen die Erinnerungen neu auf ([was umzieht und was bleibt](../editions.md#moving-data-between-deployments)) |

## Funktionsweise

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/layers-dark.svg">
  <img alt="Die drei Schichten eines Space und der Context Compiler: Ein Agent schreibt Dateien und Gespräche; sie werden als versionierte Dateien gespeichert, zu Wissen geparst und indiziert und in Erinnerungen überführt, die auf eine Dateiversion und einen Satz verweisen; der Context Compiler greift auf alle drei zurück und liefert pro Aufgabe ein belegtes Kontextpaket innerhalb eines Token-Budgets." src="../assets/layers-light.svg" width="680">
</picture>

**Wie macht Mirabase aus Dateien Kontext für Agenten?** Ein Space baut aus denselben Quelldaten drei verbundene Schichten auf: versionierte Dateien, indiziertes Wissen und Langzeitgedächtnis. Der Context Compiler liest über alle drei hinweg und liefert pro Aufgabe ein Kontextpaket mit Quellenangaben.

### 1. Dateisystem

<img alt="Film: Drei Agenten teilen sich einen Space, jeder mit eigenem Schlüssel und eigener Rolle. Der Coding-Agent schreibt Code direkt, die Planänderung des Recherche-Agenten wartet auf Freigabe, jede Änderung landet im Change Feed, und eine Datei wird auf eine frühere Version zurückgesetzt." src="../assets/films/01-file-system.gif" width="820">

Agenten schreiben Dateien über den Pfad. Jede Änderung erzeugt eine unveränderliche Version: Agenten vergleichen Versionen, setzen zurück, arbeiten auf Branches, schlagen Änderungen zur Freigabe vor und stellen Dateien aus dem Papierkorb wieder her.

<details><summary>Was der Film zeigt</summary>

Im Film teilen sich drei Agenten einen Space, jeder mit eigenem Schlüssel und eigener Rolle. Der Coding-Agent schreibt Code direkt, die Planänderung des Recherche-Agenten wartet auf Freigabe, jede Änderung landet im Change Feed, und eine Datei kehrt zu einer früheren Version zurück.

</details>

### 2. Wissensbasis

<img alt="Film: Die Wissenskarte ordnet die Fakten eines Spaces nach Themen, verknüpft Dateien, die dieselben Personen und Firmen nennen, markiert ein Duplikat und einen ersetzten Vertrag, summiert eine Tabellenspalte ohne Modell und liefert einen Fakt mit Verweis auf launch.md in Version 2." src="../assets/films/02-knowledge-base.gif" width="820">

Jede Version wird geparst, in Chunks zerlegt und für Volltext- und Vektorsuche indiziert, einschließlich Tabellen.

<details><summary>Was der Film zeigt</summary>

Im Film ordnet die Wissenskarte, standardmäßig eingeschaltet in jedem Deployment (Mirabase Cloud, einzelner Container, Starter, Stack für einen Rechner, Helm-Chart und Cloud-Vorlage), die Fakten eines Spaces mit einem Chat-Modell nach Themen (`./scripts/setup-models.sh` schaltet die Themen ein), verknüpft Dateien, die dieselben Personen und Firmen nennen, markiert eine doppelte Datei und einen ersetzten Vertrag und summiert eine Tabellenspalte ohne Modell.

</details>

### 3. Langzeitgedächtnis

<img alt="Film: Chatzeilen werden zu Erinnerungen, die ihre Quelle zitieren. Nach einem Umzug von Berlin nach Lissabon bleibt die Berlin-Erinnerung in der Historie, und Lesezugriffe liefern Lissabon; die Bitte, eine Telefonnummer zu vergessen, blendet sie widerrufbar aus; eine neue Sitzung nutzt die gespeicherten Vorlieben." src="../assets/films/03-memory.gif" width="820">

Fakten aus Dateien und Gesprächen werden zu Erinnerungen, jede mit Verweis auf eine Dateiversion und einen Satz, und sie folgen der Datei, wenn sie sich ändert.

<details><summary>Was der Film zeigt</summary>

Im Film werden Chatzeilen zu Erinnerungen, die ihre Quelle zitieren. Nach einem Umzug von Berlin nach Lissabon bleibt die Berlin-Erinnerung in der Historie, und Lesezugriffe liefern Lissabon; das Vergessen einer Telefonnummer blendet sie widerrufbar aus; eine neue Sitzung nutzt die gespeicherten Vorlieben.

</details>

### Context Compiler

<img alt="Film: Eine Aufgabe hat mehr Kontext als ihr Budget von 4.000 Tokens, und POST /v2/retrieval/context stellt innerhalb dieses Budgets ein belegtes Kontextpaket zusammen. Bei LoCoMo, mit Claude Haiku als antwortendem Modell: 5.510 Eingabe-Tokens pro Frage statt 31.299 für das gesamte Gespräch, bei 82,92% Genauigkeit gegenüber 86,10%." src="../assets/films/04-context-compiler.gif" width="820">

Ein einziger Aufruf liefert für eine Aufgabe ein belegtes Paket aus allen drei Schichten, erneut gegen die Zugriffsrechte des Aufrufers geprüft und auf ein Token-Budget zugeschnitten.

<details><summary>Was der Film zeigt</summary>

Im Film hat eine Aufgabe mehr Kontext als ihr Budget von 4.000 Tokens, und `POST /v2/retrieval/context` erstellt daraus ein belegtes Paket innerhalb des Budgets. Bei 1.540 LoCoMo-Fragen brauchte der Mirabase-Kontext 5.510 statt 31.299 Eingabe-Tokens pro Frage und hielt 96% der Genauigkeit des vollständigen Kontexts ([Benchmarks](#benchmarks)).

</details>

### Warum Dateien den Kern bilden

<img alt="Film: launch.md wird in Version 1 geschrieben und ist sofort durchsuchbar; Fakten und Erinnerungen werden extrahiert, jeweils mit Verweis auf Version 1. Wird Freitag in Montag geändert, wandert die unveränderte Erinnerung auf Version 2 und die zum Freitag wird ersetzt, sodass die Antwort auf die Frage, wann wir ausliefern, Montag lautet, mit Verweis auf launch.md in Version 2." src="../assets/films/05-files-to-memory.gif" width="820">

Mirabase behandelt die Quelldateien als maßgebliche Grundlage und leitet Versionen, Suchpassagen und Erinnerungen aus ihnen ab, sodass die Erinnerungen mit den Dateien aktuell bleiben.

<details><summary>Wie Erinnerungen einer Datei durch Bearbeiten, Löschen und endgültiges Löschen folgen</summary>

Wird in `launch.md` aus "Friday" "Monday", wandern Erinnerungen mit unverändertem Quellensatz sofort auf die neue Version; Erinnerungen zum bearbeiteten Satz werden neu extrahiert und in einer einzigen Transaktion ersetzt oder nach einer Übergangsfrist (standardmäßig 6 Stunden) ausgemustert, falls keine Aktualisierung eintrifft. Das Löschen einer Datei blendet ihre Erinnerungen aus, das Wiederherstellen bringt sie zurück, und das endgültige Löschen entfernt sie, sofern keine andere Quelle sie noch belegt.

</details>

<details><summary>Unter der Haube</summary>

- **Ein Engine-Prozess mit Rollen.** Eine einzige Node.js-Engine (`apps/mirabase-engine`) bedient `/v2`, `/mcp` und Hintergrundjobs. `MIRABASE_ROLE` wählt eine beliebige Kombination aus `ingest` (Schreiben), `retriever` (Lesen) und `worker` (Hintergrundjobs) oder alle drei, wenn nichts gesetzt ist.
- **Eine Hauptdatenbank für Zustand und Jobs.** Die Hauptdatenbank speichert Dateien, Versionen, Chunks, Erinnerungen und die Job-Warteschlange, mit Row-Level Security zwischen Mandanten und ohne separaten Message Broker.
- **Originale und Vektoren.** Originaldateien liegen in einem Objektspeicher oder einem lokalen Verzeichnis; Dense-Vektoren liegen in einem Vektorindex oder, im Starter, in der Hauptdatenbank.
- **Modelle als HTTP-Endpunkte.** Embedding-, Reranking- und Chat-Modelle sind austauschbar und werden über HTTP angebunden.
- **Prüfung vor der Rückgabe.** Jeder Suchkandidat wird vor der Rückgabe gegen die Hauptdatenbank auf die Zugriffsrechte des Aufrufers und die aktuelle Version geprüft.

Informationen zum Lebenszyklus einer Erinnerung vom Schreiben bis zum Vergessen, zum Anfragepfad, zur Repository-Struktur und zu Erweiterungen findest du in [docs/architecture.md](../architecture.md) (oder in [AGENTS.md](../../AGENTS.md) für Coding-Agenten).

</details>

## Einen Space mit mehreren Agenten teilen

**Wie teilen sich mehrere Agenten Kontext, ohne die Arbeit der anderen zu überschreiben?** Jeder Agent kann einen eigenen Schlüssel und eine Rolle als viewer oder editor haben und arbeitet mit denselben Dateien, demselben Wissen und demselben Gedächtnis wie die anderen. Bedingte Schreibvorgänge (`If-Match`) weisen eine Änderung ab, die auf einer veralteten Version beruht, und der Besitzer eines Space kann sie für Agenten vorschreiben.

- **Dieselben Daten für jeden Client.** Claude Code, Codex, Cursor und jeder andere MCP-Client verbinden sich unter `/mcp` mit demselben Space; die SDKs und die REST-API greifen auf dieselben Daten zu.
- **Vor dem Überschreiben prüfen.** Lies eine Datei, um ihr `etag` zu erhalten (`mira.files.read` über MCP), und sende es beim Schreiben als `If-Match` (`if_match` in MCP). Wurde inzwischen eine andere Version geschrieben, schlägt der Schreibvorgang mit `412 precondition_failed` fehl, und nichts wird überschrieben.
  Der Besitzer eines Space kann `require_if_match_for_agents` einschalten: Ein Agent, der eine vorhandene Datei ohne `If-Match` überschreibt, erhält dann `428 precondition_required` und wird aufgefordert, neu zu lesen und es erneut zu versuchen.
- **Sehen, wer was geändert hat.** Eine neue Version hält fest, wer sie geschrieben hat: die Verbindung, über die sie kam (eine MCP-Verbindung, eine Delegation oder ein Schlüssel), und den Namen des Schlüssels dieser Verbindung zum Zeitpunkt des Schreibens, etwa „Claude“ oder „Cursor“. Der Name ist immer der Name eines Schlüssels, nie das, was ein Client über sich selbst angibt; schreibt ein Mensch in einer Sitzung oder über eine Delegation, zeigen Change Feed und Aktivität den Anzeigenamen des Principals. Ein angenommener Vorschlag behält den Namen der Verbindung, die ihn vorgeschlagen hat. Wer den Space lesen kann, sieht den Namen in der Versionsliste und in der Quittung eines Datei-Schreibvorgangs (`written_by`) sowie in `mira_history` und `mira_save` über `/mcp/lean`; Angaben zu Schlüssel und Client sehen nur Mandanten-Admins.
  Ein Datei-Schreibvorgang (`PUT` oder `PATCH files` oder `mira_save`) kann eine einzeilige `message` und die Version mitgeben, auf der er beruht (`If-Match` erzwingt sie, `base_version_id` hält sie fest); ein Schreibvorgang, dessen Basis nicht die neueste Version war, wird mit `stale_base` markiert. Diese Schreibvorgänge halten bei Textdateien bis 1 MiB außerdem die hinzugefügten und entfernten Zeilen fest ([Details](../api.md#several-agents-in-one-space)).
  Der Change Feed listet Änderungen auf, und die Aktivität (`mira.activity` über MCP) gruppiert neue Änderungen nach Principal, nicht nach Verbindung: Agenten, die als dieselbe Person verbunden sind, erscheinen als diese Person. Beide unterstützen die Filter `actor_id`, `exclude_actor` und `session_id` und zeigen den Anzeigenamen des Principals (`actor_display_name` im Change Feed). Ohne `session_id` zählt die Aktivität außerdem die mit 412 oder 428 abgelehnten Schreibvorgänge.
- **Kontext in eine Sitzung mitnehmen.** Mit dem Claude-Code-Plugin beginnt eine Sitzung mit dem, was Mirabase sich merkt, und den Änderungen der letzten drei Tage, und ihr Gespräch wird im Space gespeichert.
  In einem Checkout, der mit dem Skript `mirabase-team` des Plugins eingerichtet wurde, schreiben Claude-Code- und Codex-Sitzungen außerdem eine Übergabe (Aufgabe, letzte Notiz, bearbeitete Dateien, nicht committete Änderungen, offene Punkte), wenn sie anhalten, kompaktieren oder enden, und die nächste Sitzung beginnt mit der vorherigen Übergabe und den neuen Übergaben anderer Agenten.
  Dort nimmt jede Sitzung eine Bearbeitungs-Lease auf die Dateien, die sie ändert: Standardmäßig wird die erste Änderung an einer Datei, die eine andere Sitzung gerade bearbeitet, gestoppt, bevor etwas geschrieben wird, und der Agent wird aufgefordert, den Nutzer zu fragen. Leases koordinieren die Agenten, die die Hooks ausführen; Menschen bearbeiten jederzeit frei.

<details><summary>Unterschiede zwischen Clients</summary>

`npx @mirabase/mcp install` schreibt die Konfiguration für Claude Code, Codex, Cursor, Windsurf, VS Code, Claude Desktop und DeepSeek Harness (ab 0.11.5). Claude Code führt die Hooks des Plugins standardmäßig aus, und `assign --codex` (unten) gibt einem Codex-Checkout dieselben Hooks, sodass Übergaben, Bearbeitungs-Leases und das Speichern von Gesprächen in beiden funktionieren. Ohne die Hooks verbindet sich Codex über MCP und liest einen Abschnitt in `AGENTS.md`. Cursor und andere MCP-Clients erhalten den vollen Tool-Satz für Dateien, Suche, Gedächtnis und Kontextpakete; die Hooks in Claude Code und Codex ergänzen das Speichern von Gesprächen, Übergaben und Bearbeitungs-Leases.

`mirabase-team init` legt pro Rolle (lead, worker, reviewer, reader) einen Agenten an, jeden mit eigenem Schlüssel und Anzeigenamen; der worker ändert Dateien anderer Agenten über Vorschläge, und der reader liest nur. `assign --codex` gibt einem Codex-Checkout dieselben Hooks: Seine Übergaben und Bearbeitungs-Leases funktionieren, und seine Gespräche werden wie bei Claude Code im Space gespeichert. Die Befehle stehen in [mirabase/skills](https://github.com/mirabase/skills#several-agents-on-one-project).

</details>

Einrichtung: [docs/mcp.md](../mcp.md#connect-a-client). Regeln für mehrere Agenten in einem Space: [docs/api.md](../api.md#several-agents-in-one-space).

## Warum Mirabase

Du schreibst Code in Cursor, das Konzept in Claude und recherchierst in ChatGPT, und am Ende der Woche bist du die menschliche Zwischenablage, die zwischen ihnen kopiert und einfügt. Die Modelle sind längst klug genug. Was ihnen fehlt, bist du: deine Arbeit, deine Entscheidungen und das, was sich seit gestern geändert hat. Mirabase gibt jedem Agenten, den du freigibst, denselben Space aus Dateien, Wissen und Erinnerungen, mit Versionen und Review für jede Datei, Erinnerungen, die der Datei folgen, aus der sie stammen, und Berechtigungen, die der Server durchsetzt; denn das Modell bestimmt die Obergrenze eines Agenten, die Infrastruktur die Produktivität des Teams. [Warum wir Mirabase bauen](https://mirabase.io/motivation)

<table>
<tr>
<td><a href="https://mirabase.io/use-cases#06-stale-memory"><img alt="Film: In plan.md verschiebt sich der Liefertermin von Freitag auf Montag. Eine gewöhnliche Erinnerung sagt weiter Freitag; die Mirabase-Erinnerung zitiert Dateiversion und Satz, wechselt auf V2, und der nächste Agent plant für Montag." src="https://mirabase.io/media/films/06-stale-memory.gif" width="420"></a><br><sub>Die Datei hat sich geändert. Die Erinnerung auch?</sub></td>
<td><a href="https://mirabase.io/use-cases#07-overwrite"><img alt="Film: Du bearbeitest Folie 8 von deck.pptx, während Agent 2 eine zehn Minuten alte Kopie hält. Sein Schreibvorgang auf Basis von V6 wird abgelehnt; Agent 2 liest V7 und schlägt seine Änderung als Diff vor, der deine Folie 8 unverändert lässt; du prüfst ihn und führst ihn zusammen." src="https://mirabase.io/media/films/07-overwrite.gif" width="420"></a><br><sub>Wer hat Folie 8 überschrieben?</sub></td>
</tr>
<tr>
<td><a href="https://mirabase.io/use-cases#08-right-context"><img alt="Film: Ein Vertrag mit 50 Seiten und zwei Agenten. Der Context Compiler gibt dem Rechtsagenten Seite 12 mit der Haftungsklausel und ihrer Quelle und dem Verwaltungsagenten eine Zeile: Vertrag unterschrieben." src="https://mirabase.io/media/films/08-right-context.gif" width="420"></a><br><sub>Ein Vertrag. Zwei Agenten. Derselbe Kontext?</sub></td>
<td><a href="https://mirabase.io/use-cases#09-context-follows-you"><img alt="Film: Claude, Cursor und ChatGPT lassen dich das Projekt jedes Mal neu erklären. Über MCP mit einem Space aus Dateien, Wissen und Erinnerungen verbunden, beginnen sie und ein neuer Agent mit demselben Kontext." src="https://mirabase.io/media/films/09-context-follows-you.gif" width="420"></a><br><sub>Drei KI-Assistenten. Du bist die Zwischenablage.</sub></td>
</tr>
</table>

**Warum Mirabase für Agenten-Gedächtnis und RAG?** Mirabase ersetzt einen zusammengesteckten Erinnerungsdienst, Dateispeicher und eine RAG-Pipeline durch eine einzige Apache-2.0-Engine: Sie versioniert deine Quelldateien, indiziert ihren Inhalt, verknüpft jede extrahierte Erinnerung mit dem Satz, aus dem sie stammt, und erstellt belegten Kontext innerhalb eines Token-Budgets ([wie es sich vergleicht](https://mirabase.io/compare)).

<details><summary>Fünf Gründe für Mirabase</summary>

- **Versionierte Dateien mit Diffs, Branches und Rollback.** Jede Änderung erzeugt eine unveränderliche Version, die du auflisten, vergleichen und zurücksetzen kannst, dazu Branches, Snapshots und einen Papierkorb. Mirabase parst Text, Markdown, PDF, Office-Dokumente und Webseiten sowie Bilder und Audio, wenn du OCR und Transkription konfigurierst.
- **Erinnerungen mit Quellenbezug, die du prüfen, korrigieren und wiederherstellen kannst.** Aus Dateien und Gesprächen extrahierte Erinnerungen nennen die Version und den Satz, aus dem sie stammen, und folgen der Datei, wenn sie sich ändert; Erinnerungen, die du direkt schreibst, können Quellen mitführen. Erinnerungen aus Dateien, Texten oder Webseiten, die ein Agent über ein MCP-Tool schreibt, beginnen als Kandidaten außerhalb der Suche; jemand mit `memory:confirm` bestätigt sie für die Suche oder lehnt sie ab. Ändert sich ein Fakt („zog nach Lissabon“ nach „wohnt in Berlin“), bleibt die alte Erinnerung mit `replaced_by` in der Historie, und Lesezugriffe liefern zuerst den aktuellen Wert. Du kannst eine Erinnerung korrigieren, vergessen (standardmäßig innerhalb von 30 Tagen wiederherstellbar) oder endgültig löschen.
- **Genau sehen, welchen Kontext ein Agent erhält.** In der Konsole (Mirabase Cloud oder `mirabase web` auf deinem Rechner) sehen Menschen Dateien und Versionen, Erinnerungen mit ihren Quellen und das, was ein Agent zu einer Frage erhält. Agenten bekommen ein Kontextpaket innerhalb eines Token-Budgets; jedes Element verweist auf eine Dateiversion und wird erneut auf die Zugriffsrechte des Aufrufers geprüft. Eine File Card sagt einem Agenten, was eine Datei enthält, bevor er sie liest. `POST /v2/retrieval/answer` zitiert Dateiversionen und liefert `status: "abstained"`, wenn kein gespeicherter Inhalt eine Antwort stützt.
- **Selbst gehostet, mit Backup aller Volumes und Dateiexport.** Die Engine steht unter Apache-2.0 und sendet keine Nutzungstelemetrie. Betreibe sie mit demselben Image auf einem Rechner oder in deinem eigenen Cluster. Beim Starter und beim Stack für einen Rechner kopieren `./scripts/self-host.sh backup` und `restore` jedes Datenvolume (beim Starter mit `--starter`), sodass Erinnerungen und Versionshistorie enthalten sind. Für den Umzug in ein anderes Deployment packt ein Space-Export die neueste Version jeder Datei als tar, und das Ziel baut ihre Erinnerungen mit seinen eigenen Modellen neu auf ([was umzieht](../editions.md#moving-data-between-deployments)).
- **Offene, modulare Erweiterungen für Modelle, Suche und Dateiverarbeitung.** Modelle, Embeddings, Reranker, OCR und Transkription liegen hinter typisierten Ports: Nutze einen beliebigen OpenAI-kompatiblen Endpunkt oder Ollama, oder ergänze ein Plugin. Die Dense-Suche läuft in einem Vektorindex oder bei kleinen Deployments in der Hauptdatenbank; Dateien liegen in einem Objektspeicher oder auf einer lokalen Platte; und SDKs, CLI und Framework-Integrationen liegen in diesem Repository. Siehe [Mirabase erweitern](../architecture.md#extending-mirabase).

</details>

## Benchmarks

Mirabase gibt einem Agenten mit weniger Tokens, was eine Aufgabe braucht. Bei 1.540 LoCoMo-Fragen brauchten seine Kontextpakete 82% weniger Eingabe-Tokens als das gesamte Gespräch (5.510 statt 31.299 pro Frage) und hielten 96% der Genauigkeit des vollständigen Kontexts. Auf einem zurückgehaltenen synthetischen Projekt-Fragensatz beantworteten Kontextpakete 22 von 22 Fragen mit insgesamt 8.829 Tokens, während die Suche nach den 20 besten Passagen 18 von 22 mit 18.856 beantwortete. Über MCP senkt das Laden der Toolsets core und memory die Tool-Definitionen, die ein Agent pro Verbindung lädt, um rund 40%. Einstellungen und Methodik zu jedem Ergebnis: [docs/benchmarks.md](../benchmarks.md).

### Wie viele Eingabe-Tokens spart Mirabase bei LoCoMo?

| Konfiguration (LoCoMo, 1.540 Fragen, Claude Haiku antwortet) | Eingabe-Tokens pro Frage | Genauigkeit |
| --- | --- | --- |
| **Mirabase-Kontext** (Deep-Stufe, 4.000-Token-Budget) | **5.510** | 82,92% |
| Gesamtes Gespräch im Prompt | 31.299 | 86,10% |

**Methodik.** Mirabase hat beide Arme mit denselben Fragen, demselben Antwort-Prompt, demselben Antwortmodell und demselben Bewertungsmodell ausgeführt (Claude Haiku 5.5, 3 Bewertungsläufe): den Mirabase-Arm auf der `/v2`-API dieses Repositorys am 2026-12-02, den Arm mit dem gesamten Gespräch am 2026-11-13. Die Eingabe-Tokens umfassen den vollständigen Antwort-Prompt (Anweisungen, Frage und Kontext); deshalb ergibt ein Kontext-Budget von 4.000 Tokens 5.510 Eingabe-Tokens. **Umfang.** Die 1.540 nicht-adversarialen Fragen, also der Satz, den das EverOS-Framework auswertet (ohne die 446 adversarialen). Das Diagramm steht unter [Mirabase in Aktion](#mirabase-in-aktion).

### Wie schneiden Kontextpakete gegenüber der Standardsuche ab?

Bei 22 zurückgehaltenen Fragen zu einem synthetischen Projektkorpus beantworteten die Kontextpakete von Mirabase 22 von 22 mit 8.829 Tokens in 22 Aufrufen; die Standardsuche beantwortete 18 von 22 mit 18.856.

| Methode (22 zurückgehaltene Fragen zu einem synthetischen Projektkorpus) | Richtig | Tokens gesamt |
| --- | --- | --- |
| Mirabase-Kontextpaket, ein Aufruf pro Frage | 22 / 22 | 8.829 |
| Standardsuche (die 20 besten Passagen) | 18 / 22 | 18.856 |

**Mit aktivierter Wissensschicht brauchten die Kontextpakete weitere 18% weniger Tokens und beantworteten erneut alle 22 von 22.** Die Kontextpakete erreichten 22 von 22 mit wortbasierten Platzhaltern anstelle von Embedding- und Reranking-Modellen. Aufbau: Mirabase hat den Test am 2026-12-02 mit einem Build dieses Repositorys ausgeführt; Claude Haiku 5.5 extrahiert, antwortet und bewertet ([Einstellungen und Methodik](../benchmarks.md#layered-evaluation-files-knowledge-memory-context-and-handoff)). Die Kontextpakete brauchten einen Aufruf pro Frage (22 Aufrufe) und kein Vorwissen darüber, wo eine Antwort liegt; das vollständige Lesen der relevanten Dateien erreichte dieselben 22 von 22 (6.717 Tokens) in 52 Aufrufen, und nur für einen Agenten, der vorab weiß, welche Dateien er öffnen muss.

### Wie genau ist Mirabase auf LoCoMo im Vergleich zu MemOS und Mem0?

Im Evaluations-Framework EverOS, auf 1.540 LoCoMo-Fragen und mit demselben Antwortmodell für jedes System, erreichte Mirabase 82,21% und lag damit über den 80,76% für MemOS und den 64,20% für Mem0, die das EverMemOS-Paper (arXiv 2601.02163, Tabelle 1) angibt.

| System (LoCoMo, 1.540 Fragen) | Genauigkeit | Ausgeführt von |
| --- | --- | --- |
| **Mirabase** (v1-API) | 82,21% | Mirabase, 2026-09 |
| MemOS | 80,76% | EverMemOS-Paper (arXiv 2601.02163, Tabelle 1) |
| Mem0 | 64,20% | EverMemOS-Paper (arXiv 2601.02163, Tabelle 1) |

Alle drei liefen im Evaluations-Framework EverOS mit demselben Antwortmodell, gpt-4.1-mini, und wurden von gpt-4o-mini bewertet (bei MemOS und Mem0 gemittelt mit zwei weiteren Bewertungsmodellen, wie im Paper angegeben). Mirabase erzielte seinen Wert mit der v1-API, der Generation vor der `/v2`-API in diesem Repository, und liegt mit demselben Antwortmodell vor beiden Systemen ([Hinweise zur Methodik](../benchmarks.md#locomo-everos-framework)).

<a id="faq"></a>
## Häufige Fragen

### Worin unterscheidet sich Mirabase von Mem0, Zep, Letta, Hindsight und OpenViking?

Mirabase bewahrt neben der Erinnerung auch die Quelle: Eine Apache-2.0-Engine enthält versionierte Dateien, eine Wissensbasis, ein Langzeitgedächtnis und den Context Compiler, sodass jede extrahierte Erinnerung die Dateiversion und den Satz nennt, aus dem sie stammt, und der Datei folgt, wenn sie sich ändert. Der [Vergleich auf mirabase.io/compare](https://mirabase.io/compare) prüft sieben Datei- und Gedächtnisfähigkeiten anhand der öffentlichen Dokumentation jedes Anbieters (Stand 2026-11-26): pfadbasierter Dateizugriff, Versionsverlauf und Rollback, Herkunft von Erinnerungen, Herkunft auf Versions- und Passagenebene, Weitergabe von Quelländerungen, Vergessen mit Rückgängig-Funktion und eingegrenzte Berechtigungen. Mirabase unterstützt alle sieben; bei keinem anderen System im Vergleich sind mehr als vier vollständig dokumentiert (OpenViking geprüft am 2026-12-22).

| System | Vollständig dokumentierte Fähigkeiten | Im direkten Vergleich |
| --- | --- | --- |
| **Mirabase** | **7 / 7** | [Gesamter Vergleich](https://mirabase.io/compare) |
| OpenViking | 4 / 7 | [Mirabase und OpenViking](https://mirabase.io/compare/openviking) |
| Hindsight | 3 / 7 | [Mirabase und Hindsight](https://mirabase.io/compare/hindsight) |
| Zep | 2 / 7 | [Mirabase und Zep](https://mirabase.io/compare/zep) |
| Letta | 1 / 7 | [Mirabase und Letta](https://mirabase.io/compare/letta) |
| Mem0 | 0 / 7 | [Mirabase und Mem0](https://mirabase.io/compare/mem0) |

Lizenzen und was jedes Open-Source-System speichert: [docs/comparison.md](../comparison.md) (auf Englisch).

### Kann ich meine Daten aus Mem0, Zep, Letta, Hindsight oder einem anderen Gedächtnissystem mitbringen?

Ja: mit einem Befehl, für Mem0, Zep, Graphiti, Letta, Hindsight, MemOS, LangGraph- und LangMem-Stores, Supermemory, Cognee und Exporte aus ChatGPT oder Claude, und für alles andere in einem dokumentierten JSON-Lines-Format. `npx @mirabase/migrate <Quelle> <Export>` liest den Export auf deiner Festplatte, kontaktiert den anderen Dienst nie, gibt aus, was es schreiben wird, und importiert es, wenn du `--apply` ergänzt; ein erneuter Lauf fügt Neues hinzu, korrigiert bearbeitete Erinnerungen an Ort und Stelle und schreibt nichts doppelt ([so migrierst du](#migrate)).

### Wie schneidet Mirabase in Benchmarks ab?

Bei 1.540 nicht-adversarialen [LoCoMo](#benchmarks)-Fragen, beantwortet von Claude Haiku, brauchten die Kontextpakete von Mirabase 82% weniger Eingabe-Tokens pro Frage (5.510 statt 31.299) und hielten 96% der Genauigkeit des vollständigen Kontexts (82,92% gegenüber 86,10%). Auf einem zurückgehaltenen synthetischen Projekt-Fragensatz beantworteten die Kontextpakete von Mirabase alle 22 von 22 Fragen mit insgesamt 8.829 Tokens, während die Suche nach den 20 besten Passagen 18 von 22 mit 18.856 beantwortete. Im EverOS-Evaluierungs-Framework erreichte Mirabase auf 1.540 LoCoMo-Fragen mit demselben Antwortmodell für jedes System (gpt-4.1-mini) 82,21% und lag damit über den 80,76% für MemOS und den 64,20% für Mem0, die das EverMemOS-Paper (arXiv 2601.02163, Tabelle 1) angibt. Einstellungen und Methodik: [Benchmarks](#benchmarks).

### Was kostet Mirabase?

Die Mirabase-Engine ist kostenlos: Sie ist quelloffen unter Apache-2.0, und ein selbst gehostetes Deployment hat kein Speicher- und kein monatliches Schreibkontingent, solange du keines festlegst. Mirabase Cloud hat einen kostenlosen Tarif mit 1 GiB Speicher, 10.000 Schreibvorgängen und 10 Millionen Modell-Tokens pro Monat; für die Anmeldung ist keine Karte nötig ([Preise](https://mirabase.io/pricing)).

### Kann ich Mirabase selbst hosten?

Ja: Die vollständige Engine liegt in diesem Repository unter Apache-2.0 und sendet keine Nutzungstelemetrie. Betreibe sie in einem einzelnen Container, mit Docker Compose auf einer Maschine, auf Kubernetes mit dem Helm-Chart oder per Vorlage in deinem eigenen Cloud-Konto, überall mit derselben Engine ([Deployment](#deployment), [Self-Hosting](../self-hosting.md)).

### Was ist der Unterschied zwischen Mirabase und Mirabase Cloud?

Mirabase ist die quelloffene Engine; Mirabase Cloud ist der gehostete Dienst unter [mirabase.io](https://mirabase.io), der dieselbe Engine und API betreibt, sodass dein Code unverändert zwischen beiden wechselt ([Mirabase Cloud](#mirabase-cloud), [Editionen](../editions.md)).

### Welche Agenten und Frameworks funktionieren mit Mirabase?

Jeder MCP-Client und jeder HTTP-Client. `npx @mirabase/mcp install` schreibt die Konfiguration für Claude Code, Codex, Cursor, Windsurf, VS Code, Claude Desktop und DeepSeek Harness; dazu kommen SDKs für TypeScript, Python und Go sowie Integrationen für LangChain, LangGraph, LlamaIndex, CrewAI, Google ADK, Mastra, das OpenAI Agents SDK und das Vercel AI SDK ([Integrationen](#integrationen)). · [Mit deinen Tools nutzen](#which-tools-does-mirabase-work-with)

Weitere Antworten: [docs/faq.md](../faq.md) · [mirabase.io/faq](https://mirabase.io/faq).

<a id="deploy"></a>
## Deployment

**Muss ich eine Datenbank oder einen Vektorindex installieren?** Nicht mit Docker, der Cloud-Vorlage oder Mirabase Cloud. Beide Docker-Varianten starten die Dienste, die sie brauchen; die Cloud-Vorlage legt in deinem eigenen Cloud-Konto eine verwaltete Datenbank an und speichert die Vektoren darin, solange du keinen Vektorindex hinzufügst; [Mirabase Cloud](../editions.md) verwaltet den Speicher für dich. Auf Kubernetes bindest du deine eigene Datenbank an.

| Deployment | Hauptdatenbank | Vektorsuche | Originaldateien |
| --- | --- | --- | --- |
| [Ein Container](#in-einem-einzelnen-container-ausführen) oder [Compose-Starter](../../compose.quickstart.yml) | Lokal enthalten | Exakte Vektorsuche über die Vektoren in der Hauptdatenbank, standardmäßig bis 50.000 Chunks pro Suchbereich; für größere Deployments kommt ein Vektorindex dazu | Lokales Volume |
| [Vollständiger Compose-Stack für einen Rechner](../../docker-compose.yml) | Lokaler Container | Vektorindex auf demselben Host | Lokaler Objektspeicher |
| [Selbst gehostet in deinem Cloud-Konto](../self-hosting.md#aws) | Eine verwaltete Datenbank, die die Vorlage anlegt | Standardmäßig die Hauptdatenbank oder ein vorhandener Vektorindex über `VectorIndexUrl` | Objektspeicher |
| [Kubernetes](../self-hosting.md#kubernetes) | Selbst bereitgestellt | Standardmäßig ein Vektorindex oder die Hauptdatenbank mit den minimalen Werten | Objektspeicher oder persistentes Volume |

Für den Produktivbetrieb nutze den Stack für einen Rechner: die Engine mit Datenbank, Vektorindex und Objektspeicher, eingerichtet von einem Skript. Läuft der Starter, beende ihn vorher (`docker compose -f compose.quickstart.yml down` in seinem Verzeichnis behält seine Daten): beide nutzen Port 4010. Aus einem Klon oder aus dem `mirabase`-Verzeichnis, das du schon hast (dann die erste Zeile überspringen):

```bash
git clone --branch v0.12.0 --depth 1 https://github.com/mirabase/mirabase.git && cd mirabase
./scripts/self-host.sh up
./scripts/self-host.sh models
eval "$(./scripts/self-host.sh client-env)"
mirabase web --open
```

1. `./scripts/self-host.sh up` erzeugt die Geheimnisse, startet den Stack und speichert den Root-Schlüssel. Der erste Start lädt das Engine-Image und ein Embedding-Modell mit 610 MiB herunter. Für eine Domain mit automatischem HTTPS trage `MIRABASE_DOMAIN` vor diesem ersten `up` in `.env` ein (siehe Produktion unten).
2. `./scripts/self-host.sh models` richtet ein Modell für Erinnerungen und Antworten ein: exportiere vorher einen Anbieterschlüssel (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, …) oder starte Ollama. Es fragt, bevor es etwas ändert; die Suche nach Bedeutung funktioniert auch ohne.
3. `eval "$(./scripts/self-host.sh client-env)"` lädt die API-Adresse und den Root-Schlüssel in diese Shell, für die CLI und die SDKs. Der Root-Schlüssel darf alles: verwalte Mirabase in dieser Shell und gib jedem Agenten einen eigenen Schlüssel (siehe Produktion unten).
4. `mirabase web --open` startet die Konsole unter `http://127.0.0.1:4011` auf dem Rechner, auf dem du es ausführst, und öffnet sie im Browser: Dateien und ihre Versionen, Erinnerungen und ihre Quellen, was ein Agent zu einer Frage bekommt, die verbundenen Agenten mit ihren Spaces, Schlüssel, Mitglieder und die Verarbeitungswarteschlange. Installiere vorher die CLI: `brew tap mirabase/tap && brew trust --tap mirabase/tap && brew install mirabase/tap/mirabase` oder `npm install -g @mirabase/cli`. Läuft die Engine auf einem Server, führe es auf deinem eigenen Rechner mit der API-Adresse des Servers und einem Schlüssel aus.

Erst lokal evaluieren? Der Starter unter [Schnellstart](#schnellstart) braucht einen Befehl. `./scripts/self-host.sh doctor` prüft jederzeit Voraussetzungen, Container und Modelle ([Selbst hosten](../self-hosting.md#docker-compose-one-machine)).

<details><summary>Produktion: Domain mit TLS, Schlüssel, Backups und Upgrades</summary>

- **Eine Domain mit automatischen Zertifikaten:** Lass den Namen auf diesen Rechner zeigen, öffne die Ports 80 und 443 und trage `MIRABASE_DOMAIN` vor dem ersten `up` in `.env` ein; ein mitgelieferter Proxy holt die Zertifikate ([wie](../self-hosting.md#docker-compose-one-machine)).
- **Ein Schlüssel pro Agent:** Gib nie den Root-Schlüssel an einen Agenten; gib jedem einen Schlüssel, der auf seine Spaces beschränkt ist ([docs/mcp.md](../mcp.md#give-the-agent-its-own-key), [Schlüssel](../self-hosting.md#keys)).
- **Backups und Upgrades:** `./scripts/self-host.sh backup` und `restore` (beim Starter und beim Stack für einen Rechner; unter Kubernetes `./scripts/self-host-k8s.sh`, auf AWS `./scripts/self-host-aws.sh`); für ein Upgrade sichern, den Checkout aktualisieren und `docker compose up -d --wait` ausführen ([Backups](../self-hosting.md#backups), [Upgrades](../self-hosting.md#upgrading)).
- **Dimensionierung und Skalierung:** [Dimensionierung](../self-hosting.md#sizing), [Skalierung](../self-hosting.md#scaling).

</details>

<details><summary>Die vier Bereitstellungsarten im Vergleich: Starter, ein Rechner, Kubernetes, dein Cloud-Konto</summary>

Alle vier Varianten nutzen dasselbe Image und dieselben Migrationen und unterscheiden sich nur in Treibern und Replikazahlen. Auf einem einzelnen Rechner richtet `./scripts/self-host.sh up` den vollständigen Docker-Compose-Stack mit einem Befehl ein und startet ihn. Die Compose-Dateien, das Helm-Chart und die Cloud-Vorlage starten standardmäßig das veröffentlichte Engine-Image; du kannst auch ein [aus diesem Checkout gebautes Image](../self-hosting.md#build-the-image) ausführen.

| | Starter | Ein Rechner | Kubernetes | Dein Cloud-Konto |
|---|---|---|---|---|
| Geeignet für | Ausprobieren und Entwicklung | Produktion auf einem Rechner für ein Team oder ein internes Tool | Unternehmen mit Plattform-Team | Team, das ein eigenes Cloud-Konto nutzen will |
| Betrieb | Engine, Datenbank und ein kleines Embedding-Modell; Originale auf einem lokalen Volume; Suche in der Datenbank | Engine, Datenbank, Vektorindex, Objektspeicher, optionaler TLS-Proxy | API- und Worker-Replikas; deine verwaltete Datenbank und dein Speicher | Verwaltete Container-Dienste, eine verwaltete Datenbank, Objektspeicher, ein Load Balancer |
| Start | [Ein Befehl, oder drei aus einem Klon](#schnellstart) | [`./scripts/self-host.sh up`](../self-hosting.md#docker-compose-one-machine) (oder schrittweise: `init`, `docker compose up -d --wait`, dann `docker compose run --rm -T bootstrap`) | [Zwei Secrets, dann `helm install`](../self-hosting.md#kubernetes) | [Stack bereitstellen, dann drei einmalige Schritte](../self-hosting.md#aws) |
| Modelle | Ein kleines lokales Embedding-Modell; das Antwortmodell wählst du mit `./scripts/setup-models.sh` | Ein kleines lokales Embedding-Modell; ein Chat-Modell fügst du mit `./scripts/self-host.sh models` hinzu | Endpunkte, die du in `config` für semantische Suche und Erinnerungen angibst, oder für die semantische Suche das mitgelieferte Embedding-Modell des Charts (`embeddings.enabled=true`); die wortbasierte Suche funktioniert schon vorher | Endpunkte, die du als Stack-Parameter für semantische Suche und Erinnerungen angibst; die wortbasierte Suche funktioniert schon vorher |
| Skalierung | Ein Prozess; exakte Dense-Suche standardmäßig bis 50.000 Chunks pro Suchbereich, für größere Bereiche der Vektorindex des Stacks für einen Rechner | Ein Rechner; weitere Worker-Prozesse bei wachsender Last | API und Worker skalieren unabhängig | API und Worker skalieren unabhängig, wie bei Kubernetes; setze `VectorIndexUrl` für Suchbereiche über 50.000 Chunks |
| Anleitung | [Starter](../self-hosting.md#starter) | [Docker Compose](../self-hosting.md#docker-compose-one-machine) | [Kubernetes](../self-hosting.md#kubernetes) | [Dein Cloud-Konto](../self-hosting.md#aws) |

</details>

<details><summary>Plattformunterstützung</summary>

| Plattform | Starter und Compose | Hinweise |
|---|---|---|
| macOS, Apple Silicon und Intel | Ja | Docker Desktop, OrbStack oder Colima. Die CLI wird mit Homebrew oder npm installiert und ist für beide Architekturen gebaut. Starter und Compose sind auf Apple Silicon getestet |
| Linux x86-64 und arm64 | Ja | Signierte Multi-Arch-Images der Engine (amd64 und arm64) mit SBOM. Die CI führt den Schnellstart bei jeder Änderung auf x86-64 aus, bei jedem Release auf x86-64 und arm64 |
| Windows 11 | Über WSL 2 | Unterstützt über WSL 2 mit Docker-Desktop-Integration (oder PowerShell für den Starter: [docs/configuration.md](../configuration.md#windows-without-wsl)) |
| Kubernetes 1.28 oder neuer | Helm-Chart | Offizielles Helm-Chart, mit jedem Release als OCI-Artefakt veröffentlicht. Bei jeder Änderung am Chart installiert die CI es auf einem Kubernetes-Cluster, eröffnet einen Mandanten, schreibt, sucht und führt ein Upgrade aus, und prüft die Manifeste gegen die Schemas von Kubernetes 1.28. Das Chart ist außerdem auf einem echten Cluster verifiziert |

</details>

## Mirabase Cloud

Mirabase Cloud betreibt dieselbe Engine und API als gehosteten Dienst unter [mirabase.io](https://mirabase.io). Melde dich auf [console.mirabase.io](https://console.mirabase.io) mit GitHub oder mit einem per E-Mail gesendeten Code an und erstelle einen API-Schlüssel; die API liegt unter `https://api.mirabase.io`, und MCP-Clients verbinden sich mit `https://api.mirabase.io/mcp`.

**Was kostet Mirabase Cloud?** Der kostenlose Tarif umfasst 1 GiB Speicher, 10.000 Schreibvorgänge und 10 Millionen Modell-Tokens pro Monat; für die Anmeldung ist keine Karte nötig: [Preise](https://mirabase.io/pricing).

<details><summary>Standardadresse, Telemetrie und Datenumzug</summary>

- Die SDKs, die CLI und der MCP-Installer verbinden sich mit `https://api.mirabase.io`, solange du keine andere Adresse angibst.
- **Keine Kontingente beim Self-Hosting.** Ein selbst gehostetes Deployment hat kein Speicher- und kein monatliches Schreibkontingent, solange du keines festlegst, und die Engine sendet keine Nutzungstelemetrie. Die Unterschiede zwischen Self-Hosting und dem gehosteten Dienst beschreibt [docs/editions.md](../editions.md).
- Code zieht unverändert zwischen beiden um. Die neueste Version jeder Datei zieht per Space-Export und -Import um, und das Ziel baut daraus mit seinen eigenen Modellen die Erinnerungen neu auf ([was umzieht und was bleibt](../editions.md#moving-data-between-deployments)).

</details>

<a id="integrations"></a>
## Integrationen

**Welche Tools und Frameworks lassen sich mit Mirabase verbinden?** Coding-Agenten verbinden sich über MCP, Anwendungen nutzen das SDK für TypeScript, Python oder Go, die CLI bindet einen Space ein und synchronisiert ihn, und Adapter decken Agenten-Frameworks in TypeScript und Python ab.

<details><summary>Clients, SDKs, Frameworks und Beispiele</summary>

| Kategorie | Enthalten |
|---|---|
| Agenten-Clients | MCP-Server unter `/mcp`; Konfigurationen und Installer für Claude Code, Codex, Cursor, Windsurf, VS Code, Claude Desktop und DeepSeek Harness (ab 0.11.5) ([integrations/mcp](../../integrations/mcp/)); ein Agenten-Plugin mit Skills und Hooks ([mirabase/skills](https://github.com/mirabase/skills)) |
| SDKs | TypeScript (`@mirabase/sdk`), Python (`mirabase`), Go sowie eine Go-CLI, die einen Space einbindet und synchronisiert ([docs/sdks.md](../sdks.md#cli)) |
| TypeScript-Frameworks | Vercel AI SDK, LangChain.js, LangGraph.js, OpenAI Agents SDK, Mastra |
| Python-Frameworks | LangChain, LangGraph, LlamaIndex, OpenAI Agents SDK, CrewAI, Google ADK |
| Beispiele | Chat mit eigenen Dateien, Branch-Review, nutzerbezogene Erinnerungen, Recherche-Assistent, Erinnerungen für einen Coding-Agenten ([examples](../../examples/README.md)) |

Wie du SDKs und CLI aus diesem Checkout baust, steht in [docs/sdks.md](../sdks.md). Framework-Adapter findest du in [integrations/README.md](../../integrations/README.md).

</details>

<details><summary>CLI installieren</summary>

Die `mirabase`-CLI bindet einen Space ein und synchronisiert ihn, und `mirabase web` stellt die Konsole auf deinem Rechner bereit ([docs/sdks.md](../sdks.md#cli)). `mirabase sync` und ein Mount schreiben zur Prüfung auf einen Branch: Führe ihn mit `mirabase branch merge` zusammen, um die Änderungen auf main und in dessen Suche zu veröffentlichen. Installiere die CLI mit Homebrew oder npm, unter macOS und Linux:

```bash
brew tap mirabase/tap && brew trust --tap mirabase/tap && brew install mirabase/tap/mirabase
npm install -g @mirabase/cli
```

Oder lade das Archiv für deine Plattform von der [Release-Seite auf GitHub](https://github.com/mirabase/mirabase/releases) herunter.

</details>

## Mirabase erweitern

Erweitere Mirabase über die API, den MCP-Server, Skills, den Change Feed und Webhooks oder ein Plugin: einen Modellanbieter, einen Dateiparser oder einen Verarbeitungs-Hook. Um am Code selbst zu arbeiten oder einen Skill, einen Modellanbieter, ein MCP-Tool, einen Dateiparser oder einen Verarbeitungs-Hook hinzuzufügen, beginne mit [docs/develop.md](../develop.md).

<details><summary>Erweiterungspunkte und Anleitungen</summary>

Mirabase lässt sich erweitern über die HTTP-API (`/v2`, beschrieben durch `GET /v2/openapi.yaml` und, für Agenten, `GET /llms.txt`), den MCP-Server (`/mcp`, mit Toolsets und einer kleineren Oberfläche unter `/mcp/lean`), in einem Space gespeicherte Skills, das Claude-Code-Plugin ([mirabase/skills](https://github.com/mirabase/skills), eingerichtet in [docs/mcp.md](../mcp.md#claude-code)), den Change-Feed und Webhooks, Plugins für Modellanbieter ([docs/providers.md](../providers.md)) sowie Plugins, die Datei-Parser und Verarbeitungs-Hooks hinzufügen. [docs/architecture.md](../architecture.md#extending-mirabase) enthält die Rezepte, die unterstützten Schnittstellen und ihre Grenzen.

</details>

## Roadmap und Funktionswünsche

Der [Engineering-Überblick](https://mirabase.io/roadmap/overview) ordnet jede Komponente ihrem Code, ihrer Anleitung und dem zu, was für sie geplant ist. Sag uns, was wir als Nächstes bauen sollen. Die öffentliche Roadmap unter [mirabase.io/roadmap](https://mirabase.io/roadmap) zeigt, was in Arbeit und was geplant ist. Stimme in [Discussions > Ideas](https://github.com/mirabase/mirabase/discussions/categories/ideas) für eine Idee oder bring eine neue ein. [docs/roadmap.md](../roadmap.md) listet die bereits beschlossenen Richtungen.

<details><summary>Feature anfragen oder eine Änderung vorschlagen</summary>

- **Funktion vorschlagen:** Eröffne einen [Feature Request](https://github.com/mirabase/mirabase/issues/new?template=feature_request.yml). Beschreibe zuerst das Problem, das du lösen möchtest, und dann, was Mirabase tun sollte.
- **Noch eine offene Frage?** Starte eine Diskussion unter [Ideas](https://github.com/mirabase/mirabase/discussions/categories/ideas).
- Änderungen an der öffentlichen API oder am Datenmodell laufen über den `rfc`-Prozess in [GOVERNANCE.md](../../.github/GOVERNANCE.md).

</details>

## Mitwirken

Jeder kann ein Issue eröffnen, ohne vorher zu fragen: [einen Fehler melden](https://github.com/mirabase/mirabase/issues/new?template=bug_report.yml), [eine Funktion vorschlagen](https://github.com/mirabase/mirabase/issues/new?template=feature_request.yml), [um die Anbindung eines Tools bitten](https://github.com/mirabase/mirabase/issues/new?template=integration_request.yml), [einen Anwendungsfall teilen](https://github.com/mirabase/mirabase/issues/new?template=use_case.yml), [auf unklare Dokumentation hinweisen](https://github.com/mirabase/mirabase/issues/new?template=documentation.yml) oder [ein Issue ohne Vorlage eröffnen](https://github.com/mirabase/mirabase/issues/new?template=BLANK_ISSUE).

Pull Requests sind willkommen: Such dir unter [Start here](https://github.com/mirabase/mirabase/issues/151) eine Aufgabe aus oder bring deinen eigenen Fix mit. Die Schritte stehen in [CONTRIBUTING.md](../../CONTRIBUTING.md).

<details><summary>Wie Beiträge geprüft werden und wo du anfangen kannst</summary>

Jeder genehmigte Pull Request landet auf `main`, in einem Commit, der dich mit einer `Co-authored-by`-Zeile nennt, und die Release Notes der nächsten Version führen dich auf; der Pull Request erhält dann das Label `landed` und wird mit einem Link auf diesen Commit geschlossen ([wie er auf main gelangt](../../CONTRIBUTING.md#how-approved-pull-requests-reach-main-for-now)). In [CONTRIBUTING.md](../../CONTRIBUTING.md) findest du, [wo Hilfe am meisten gebraucht wird](../../CONTRIBUTING.md#where-help-is-most-wanted), was wir nicht annehmen, die Einrichtung, auszuführende Tests und den Review-Ablauf; [triage.md](../community/triage.md) sagt, wie schnell Issues und Pull Requests eine Antwort bekommen. Wenn du Claude Code oder Codex nutzt, liest es [AGENTS.md](../../AGENTS.md): Sag ihm, was du bauen willst, und es beginnt mit dem Aufbau, den Befehlen und den Regeln dieses Repositorys.

</details>

## Community

- Fragen, Ideen und Projekte aus der Community: [Discussions](https://github.com/mirabase/mirabase/discussions)
- Fehlerberichte und Funktionswünsche: [Issues](https://github.com/mirabase/mirabase/issues)
- Sicherheitsmeldungen: [SECURITY.md](../../SECURITY.md), niemals als öffentliches Issue; was gespeicherte Inhalte bei einem Agenten bewirken können: [docs/security-model.md](../security-model.md)
- Design-Tokens, Komponenten und Styleguide von mirabase.io und der Konsole: [mirabase/design-system](https://github.com/mirabase/design-system)
- Mitwirken: [CONTRIBUTING.md](../../CONTRIBUTING.md) · [Verhaltenskodex](../../.github/CODE_OF_CONDUCT.md) · [Governance](../../.github/GOVERNANCE.md)
- Gib dem Repository einen Stern, damit mehr Entwickler Mirabase finden

<a href="https://star-history.com/#mirabase/mirabase&Date">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=mirabase/mirabase&type=Date&theme=dark">
    <img alt="Sternverlauf von mirabase/mirabase: GitHub-Sterne im Zeitverlauf" src="https://api.star-history.com/svg?repos=mirabase/mirabase&type=Date" width="600">
  </picture>
</a>

## Lizenz

[Apache License 2.0](../../LICENSE). Siehe auch [NOTICE](../../NOTICE). Name und Logo von Mirabase sind von der Lizenz nicht abgedeckt: siehe [TRADEMARKS.md](../../.github/TRADEMARKS.md).
