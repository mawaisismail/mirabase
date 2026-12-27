<p align="center"><a href="https://github.com/mirabase/mirabase/blob/main/docs/assets/films/mirabase.mp4"><img src="../assets/films/mirabase.gif" alt="Mirabase: Better context, smarter AI. Many agents. One memory." width="820"></a></p>

**Mirabase est un système de contexte open source pour les agents IA : tout ce dont vous avez besoin pour donner un meilleur contexte à vos agents.** Son Context Compiler transforme des fichiers versionnés, des connaissances interrogeables et une mémoire à long terme en un pack de contexte sourcé par tâche, dans la limite d'un budget de tokens et cohérent dans tout votre réseau d'agents. Claude Code, Codex, Cursor et tout autre client MCP partagent un Space, et les applications y accèdent par l'API REST ou les SDK TypeScript, Python et Go, chacun avec ses propres permissions. Mirabase est sous licence Apache-2.0 : hébergez-le vous-même ou utilisez [Mirabase Cloud](https://mirabase.io), qui exécute le même moteur et la même API.

Dans `launch.md`, Claude Code reporte la sortie du vendredi au lundi. Une fois la modification indexée par Mirabase, ouvrez une nouvelle conversation avec Codex et demandez-lui la date de sortie. Codex peut répondre **« lundi »** et citer la version exacte du fichier sans avoir lu la conversation précédente. [Essayez ce passage de relais avec Docker Compose](../mcp.md#pick-up-the-starter-demo).

**82 % de tokens d'entrée en moins, 96 % de l'exactitude du contexte complet.** Sur 1 540 questions non adverses de [LoCoMo](#benchmarks), avec Claude Haiku pour répondre, les packs de contexte de Mirabase ont utilisé 82 % de tokens d'entrée en moins par question (5 510 au lieu de 31 299) et conservé 96 % de l'exactitude du contexte complet (82,92 % contre 86,10 %). Sur un jeu de questions mis de côté portant sur un projet synthétique, les packs de contexte de Mirabase ont répondu aux 22 questions sur 22 avec 8 829 tokens au total, là où la recherche des 20 meilleurs passages en a réussi 18 sur 22 avec 18 856. Dans le framework d'évaluation EverOS, sur 1 540 questions de LoCoMo et avec le même modèle de réponse pour tous les systèmes (gpt-4.1-mini), Mirabase a obtenu 82,21 %, au-dessus des 80,76 % de MemOS et des 64,20 % de Mem0 que rapporte l'article EverMemOS (arXiv 2601.02163, tableau 1).

[Lancer en local](#lancer-dans-un-seul-conteneur) · [Connecter un agent](#connecter-votre-agent-ou-votre-code) · [Auto-héberger Mirabase](#déploiement) · [Voir les benchmarks](../benchmarks.md)

<p align="center"><img alt="Le graphe des mémoires de la console Mirabase : d'abord la carte entière, puis le pointeur se place sur la mémoire « The Tern launch is on March 18. » et ses trois fichiers sources s'allument, la vue zoome autour d'elle, sa fiche s'ouvre en listant ces sources, et la vue revient à la carte entière." src="../assets/films/console-graph.gif" width="820"></p>
<p align="center"><sub><strong>Remontez la mémoire d'un agent jusqu'à ses sources.</strong> Sélectionnez une mémoire dans le graphe interactif de la console (<code>mirabase web</code>) pour voir les fichiers qui l'étayent ; chaque mémoire extraite cite sa version et sa phrase sources.</sub></p>

<!-- badges:start -->
<p align="center">
  <a href="https://github.com/mirabase/mirabase/releases/latest"><img src="https://img.shields.io/github/v/release/mirabase/mirabase" alt="Dernière version"></a>
  <a href="https://github.com/mirabase/mirabase/actions/workflows/ci.yml"><img src="https://github.com/mirabase/mirabase/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI · main"></a>
  <a href="https://github.com/mirabase/mirabase/actions/workflows/codeql.yml"><img src="https://github.com/mirabase/mirabase/actions/workflows/codeql.yml/badge.svg?branch=main" alt="CodeQL · main"></a>
  <a href="https://scorecard.dev/viewer/?uri=github.com/mirabase/mirabase"><img src="https://api.scorecard.dev/projects/github.com/mirabase/mirabase/badge" alt="OpenSSF Scorecard"></a>
  <a href="https://github.com/mirabase/mirabase/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-blue.svg" alt="Apache-2.0"></a>
  <a href="https://github.com/mirabase/mirabase"><img src="https://img.shields.io/github/stars/mirabase/mirabase" alt="GitHub stars"></a>
</p>

<details><summary>Paquets, intégrations, vérification des versions et communauté</summary>

<p align="center">
  <strong>CLI, SDK et API</strong><br>
  <a href="https://www.npmjs.com/package/@mirabase/cli"><img src="https://img.shields.io/npm/v/@mirabase/cli?label=npm%20CLI" alt="npm @mirabase/cli"></a>
  <a href="https://github.com/mirabase/homebrew-tap"><img src="https://img.shields.io/badge/Homebrew-CLI-FBB040.svg" alt="Homebrew mirabase/tap/mirabase"></a>
  <a href="https://www.npmjs.com/package/@mirabase/sdk"><img src="https://img.shields.io/npm/v/@mirabase/sdk?label=npm%20SDK" alt="npm @mirabase/sdk"></a>
  <a href="https://pypi.org/project/mirabase/"><img src="https://img.shields.io/pypi/v/mirabase?label=PyPI%20SDK" alt="PyPI mirabase"></a>
  <a href="https://pkg.go.dev/github.com/mirabase/mirabase/sdk-go"><img src="https://pkg.go.dev/badge/github.com/mirabase/mirabase/sdk-go.svg" alt="SDK Go de Mirabase"></a>
  <a href="https://github.com/mirabase/mirabase/blob/main/schema/tsp-output/developer/openapi.public.yaml"><img src="https://img.shields.io/badge/OpenAPI-3.1-6BA539.svg" alt="OpenAPI 3.1"></a>
</p>

<p align="center">
  <strong>Téléchargements de paquets et d’images</strong><br>
  <a href="https://www.npmjs.com/package/@mirabase/cli"><img src="https://img.shields.io/npm/dm/@mirabase/cli?label=npm%20CLI" alt="npm @mirabase/cli downloads per month"></a>
  <a href="https://www.npmjs.com/package/@mirabase/sdk"><img src="https://img.shields.io/npm/dm/@mirabase/sdk?label=npm%20SDK" alt="npm @mirabase/sdk downloads per month"></a>
  <a href="https://pypi.org/project/mirabase/"><img src="https://img.shields.io/pypi/dm/mirabase?label=PyPI%20SDK" alt="PyPI mirabase downloads per month"></a>
  <a href="https://github.com/mirabase/mirabase/releases"><img src="https://img.shields.io/github/downloads/mirabase/mirabase/total?label=GitHub%20releases" alt="GitHub release asset downloads"></a>
  <a href="https://hub.docker.com/r/mirabase/mirabase-engine"><img src="https://img.shields.io/docker/pulls/mirabase/mirabase-engine?label=Docker%20Hub" alt="Docker Hub pulls · mirabase/mirabase-engine"></a>
</p>

<p align="center">
  <strong>Déploiement et vérification des versions</strong><br>
  <a href="https://github.com/mirabase/mirabase/pkgs/container/mirabase-engine"><img src="https://img.shields.io/badge/GHCR-engine-2563EB.svg" alt="Image du moteur Mirabase"></a>
  <a href="https://github.com/mirabase/mirabase/pkgs/container/charts%2Fmirabase"><img src="https://img.shields.io/badge/Helm-OCI%20chart-0F1689.svg" alt="Chart Helm de Mirabase"></a>
  <a href="https://github.com/mirabase/mirabase/blob/main/docs/self-hosting.md#verify-a-release"><img src="https://img.shields.io/badge/Sigstore-verify-246BCE.svg" alt="Vérifier les signatures de la version"></a>
  <a href="https://www.npmjs.com/package/@mirabase/migrate"><img src="https://img.shields.io/npm/v/@mirabase/migrate?label=npm%20migrate" alt="npm @mirabase/migrate"></a>
</p>

<p align="center">
  <strong>Intégrations TypeScript sur npm</strong><br>
  <a href="https://www.npmjs.com/package/@mirabase/langchain"><img src="https://img.shields.io/npm/v/@mirabase/langchain?label=LangChain" alt="npm @mirabase/langchain"></a>
  <a href="https://www.npmjs.com/package/@mirabase/langgraph"><img src="https://img.shields.io/npm/v/@mirabase/langgraph?label=LangGraph" alt="npm @mirabase/langgraph"></a>
  <a href="https://www.npmjs.com/package/@mirabase/mastra"><img src="https://img.shields.io/npm/v/@mirabase/mastra?label=Mastra" alt="npm @mirabase/mastra"></a>
  <a href="https://www.npmjs.com/package/@mirabase/openai-agents"><img src="https://img.shields.io/npm/v/@mirabase/openai-agents?label=OpenAI%20Agents" alt="npm @mirabase/openai-agents"></a>
  <a href="https://www.npmjs.com/package/@mirabase/vercel-ai"><img src="https://img.shields.io/npm/v/@mirabase/vercel-ai?label=Vercel%20AI%20SDK" alt="npm @mirabase/vercel-ai"></a>
</p>

<p align="center">
  <strong>Intégrations Python sur PyPI</strong><br>
  <a href="https://pypi.org/project/mirabase-langchain/"><img src="https://img.shields.io/pypi/v/mirabase-langchain?label=LangChain" alt="PyPI mirabase-langchain"></a>
  <a href="https://pypi.org/project/mirabase-langgraph/"><img src="https://img.shields.io/pypi/v/mirabase-langgraph?label=LangGraph" alt="PyPI mirabase-langgraph"></a>
  <a href="https://pypi.org/project/mirabase-crewai/"><img src="https://img.shields.io/pypi/v/mirabase-crewai?label=CrewAI" alt="PyPI mirabase-crewai"></a>
  <a href="https://pypi.org/project/mirabase-llamaindex/"><img src="https://img.shields.io/pypi/v/mirabase-llamaindex?label=LlamaIndex" alt="PyPI mirabase-llamaindex"></a>
  <a href="https://pypi.org/project/mirabase-openai-agents/"><img src="https://img.shields.io/pypi/v/mirabase-openai-agents?label=OpenAI%20Agents" alt="PyPI mirabase-openai-agents"></a>
</p>

<p align="center">
  <strong>Serveurs MCP et outils pour les agents</strong><br>
  <a href="https://www.npmjs.com/package/@mirabase/mcp"><img src="https://img.shields.io/npm/v/@mirabase/mcp?label=npm%20MCP" alt="npm @mirabase/mcp"></a>
  <a href="https://github.com/mirabase/mirabase/blob/main/server.json"><img src="https://img.shields.io/badge/MCP-server.json-30363D.svg" alt="Serveur MCP de Mirabase"></a>
  <a href="https://github.com/mirabase/skills"><img src="https://img.shields.io/badge/agent%20skills-mirabase%2Fskills-111111.svg" alt="Agent skills: mirabase/skills"></a>
  <a href="https://glama.ai/mcp/servers/mirabase/mirabase"><img src="https://glama.ai/mcp/servers/mirabase/mirabase/badges/score.svg" alt="Mirabase MCP server – quality and maintenance score on Glama"></a>
  <a href="https://mcptry.com/servers/io.github.mirabase/mirabase"><img src="https://mcptry.com/badge/io.github.mirabase/mirabase" alt="mcptry"></a>
  <a href="https://www.tensorblock.co/mcp/servers/github-mirabase-mirabase-9d96dd51"><img src="https://mcp-index.tensorblock.co/v1/servers/github-mirabase-mirabase-9d96dd51/badge.svg" alt="TensorBlock MCP Index"></a>
</p>

<p align="center">
  <strong>Connexion à Mirabase Cloud</strong><br>
  <a href="https://cursor.com/en/install-mcp?name=mirabase&amp;config=eyJ1cmwiOiJodHRwczovL2FwaS5taXJhYmFzZS5pby9tY3AifQ=="><img src="https://cursor.com/deeplink/mcp-install-dark.svg" alt="Ajouter Mirabase à Cursor"></a>
  <a href="https://insiders.vscode.dev/redirect/mcp/install?name=mirabase&amp;config=%7B%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A//api.mirabase.io/mcp%22%7D"><img src="https://img.shields.io/badge/VS_Code-Install_MCP_server-0098FF?logo=visualstudiocode&amp;logoColor=white" alt="Installer Mirabase dans VS Code"></a>
</p>

<p align="center">
  <strong>Builds et contributions</strong><br>
  <a href="https://github.com/mirabase/mirabase/actions/workflows/image-cold-build.yml"><img src="https://github.com/mirabase/mirabase/actions/workflows/image-cold-build.yml/badge.svg?branch=main" alt="Image cold build · main"></a>
  <a href="https://github.com/mirabase/mirabase/actions/workflows/helm-kind.yml"><img src="https://github.com/mirabase/mirabase/actions/workflows/helm-kind.yml/badge.svg?branch=main" alt="Helm chart on kind · main"></a>
  <a href="https://github.com/mirabase/mirabase/actions/workflows/homebrew-verify.yml"><img src="https://github.com/mirabase/mirabase/actions/workflows/homebrew-verify.yml/badge.svg?branch=main" alt="Homebrew · main"></a>
  <a href="https://github.com/mirabase/mirabase/actions/workflows/dco.yml"><img src="https://github.com/mirabase/mirabase/actions/workflows/dco.yml/badge.svg?event=pull_request" alt="DCO · pull requests"></a>
  <a href="https://github.com/mirabase/mirabase/blob/main/CONTRIBUTING.md#commits"><img src="https://img.shields.io/badge/DCO-git%20commit%20--s-238636.svg" alt="Developer Certificate of Origin · git commit -s"></a>
</p>

<p align="center">
  <strong>Communauté</strong><br>
  <a href="https://github.com/mirabase/mirabase/graphs/contributors"><img src="https://img.shields.io/github/contributors/mirabase/mirabase" alt="Contributeurs"></a>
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

<p align="center"><a href="https://mirabase.io">Site web</a> · <a href="https://mirabase.io/developers">Documentation</a> · <a href="https://mirabase.io/compare">Comparatif</a> · <a href="https://mirabase.io/pricing">Tarifs</a> · <a href="https://mirabase.io/roadmap">Feuille de route</a> · <a href="https://mirabase.io/roadmap/overview">Vue d'ensemble technique</a></p>

## Qu'est-ce que Mirabase ?

Mirabase est un système de contexte open source pour les agents IA, sous licence Apache-2.0 : un seul moteur maintient un système de fichiers versionné, une base de connaissances et une mémoire à long terme sur les mêmes données, et son Context Compiler renvoie un pack de contexte sourcé par tâche, dans la limite d'un budget de tokens. Hébergez-le vous-même ou utilisez Mirabase Cloud, le service hébergé sur [mirabase.io](https://mirabase.io), avec le même moteur et la même API. [Documentation](https://mirabase.io/developers) · [Comparatif](https://mirabase.io/compare) · [Tarifs](https://mirabase.io/pricing) · [Questions fréquentes](#questions-fréquentes)

**Comment les agents restent-ils synchronisés quand un fichier change ?** Supposons que votre équipe déplace la date de sortie dans `launch.md` du vendredi au lundi. L'agent suivant trouve lundi dans la version actuelle, consulte le diff et appelle `POST /v2/retrieval/context` pour obtenir des passages sourcés dans la limite d'un budget de tokens. Avec un modèle de langage connecté, Mirabase extrait des mémoires en arrière-plan, chacune reliée à la version et à la phrase sources, et les met à jour quand le fichier change.

**Une seule couche de contexte, reliée à la source.** Mirabase construit les fichiers, les connaissances et la mémoire sur les mêmes données, et, dès qu'un modèle de langage est connecté, les mémoires se mettent à jour en arrière-plan chaque fois qu'un fichier change, si bien que Claude Code, Codex et tout autre client MCP lisent et écrivent dans le même Space. Quand vous changez d'agent ou passez le relais, l'agent suivant part des mêmes fichiers, connaissances et mémoire. Sans cette couche, les fichiers, les index de recherche, les stockages de mémoire et les notes de chaque agent restent séparés : quand un fichier source change, les mémoires qui en sont tirées ne sont pas mises à jour, et les agents d'un même réseau agissent sur des faits différents.

- **Système de fichiers.** Chaque modification crée une version immuable que les agents peuvent comparer et restaurer, sur main ou sur une branche ; les fichiers et les conversations arrivent via REST ou MCP.
- **Base de connaissances.** Un texte écrit sur main est interrogeable par ses mots dès la requête suivante ; les workers analysent et indexent ensuite chaque version de fichier, tableaux compris, pour la recherche plein texte et sémantique.
- **Mémoire à long terme.** Chaque mémoire extraite des fichiers et des conversations cite sa version et sa phrase sources et suit le fichier quand il change ; les faits remplacés restent dans l'historique. Les mémoires que vous écrivez directement peuvent aussi porter des sources.
- **Context Compiler.** Un seul appel renvoie les passages sourcés et les mémoires dont une tâche a besoin, dans la limite de son budget de tokens : sur 1 540 questions LoCoMo, 82 % de tokens d'entrée en moins que le contexte complet, pour 96 % de son exactitude ([Benchmarks](#benchmarks)).

**Comment Mirabase se compare-t-il aux autres systèmes de mémoire ?** Sur les sept capacités de fichiers et de mémoire que [mirabase.io/compare](https://mirabase.io/compare) vérifie dans la documentation publique de chaque éditeur, Mirabase prend en charge les sept ; la documentation d'OpenViking en décrit quatre intégralement, celle de Hindsight trois, celle de Zep deux, celle de Letta une et celle de Mem0 aucune ([Questions fréquentes](#faq)).

<img alt="Film : entre « Memory and » et « for agents. », un mot en bleu passe par files, versions, branches, permissions, Spaces et knowledge, puis s'arrête sur more. Le schéma d'architecture s'allume ensuite partie par partie sous quatre titres : Files first (Système de fichiers), Indexed history (Base de connaissances), Cited memory (Mémoire à long terme) et Compiled to fit (Context Compiler). Une flèche de retour vers « Your agent or app » indique que le compilateur renvoie un pack de contexte par tâche dans la limite d'un budget de tokens, avec une source pour chaque élément. Le film se termine sur « Optimal context for your agents. » et mirabase.io." src="../assets/films/00-layers-compiler.gif" width="820">

<a id="which-tools-does-mirabase-work-with"></a>
## Avec quels outils Mirabase fonctionne-t-il ?

Mirabase se branche sur les agents, les applications de chat, les espaces de travail et les frameworks que vous utilisez déjà. Chacun se connecte via MCP, la CLI ou un paquet SDK, et tous peuvent travailler à partir du même Space de fichiers, de connaissances et de mémoire.

| Outil | Ce que fait Mirabase | Configuration |
| --- | --- | --- |
| Claude Code, Codex, Cursor, Windsurf, VS Code, Claude Desktop, DeepSeek Harness | Donne à chaque agent connecté des outils MCP pour les fichiers, la recherche, la mémoire et les packs de contexte | `npx @mirabase/mcp install` ([tous les clients](../mcp.md#all-clients-on-this-machine)) |
| Gemini CLI, goose | Donne à l'agent des outils MCP pour les fichiers, la recherche, la mémoire et les packs de contexte | Collez la configuration : [Gemini CLI](../../integrations/mcp/hosts/gemini-cli/README.md) · [goose](../../integrations/mcp/hosts/goose/README.md) |
| Claude, ChatGPT | Fait entrer votre Space Mirabase Cloud dans la conversation via un connecteur auquel vous vous connectez | Ajoutez `https://api.mirabase.io/mcp` comme connecteur ([applications de chat hébergées](../mcp.md#hosted-chat-apps)) |
| Orca | Donne aux agents qu'Orca exécute sur un hôte un seul serveur Mirabase partagé | Serveur personnalisé avec l'adresse `/mcp` et un en-tête `Authorization` ([Orca](../mcp.md#orca)) |
| Multica | Connecte chaque agent Multica avec sa propre clé, si bien que ses écritures portent son propre nom | L'onglet MCP de l'agent ([Multica](../mcp.md#multica)) |
| Obsidian | Importe les notes, les pièces jointes et les canvas de votre coffre sous forme de fichiers versionnés que les agents peuvent rechercher | `mirabase sync <vault> --space <id> --once`, puis fusionnez la branche qu'il affiche ([Obsidian](../sdks.md#import-an-obsidian-vault)) |
| Claude Code et Codex sur plusieurs worktrees git | Coordonne les sessions parallèles avec des passations, des baux d'édition sur les fichiers et une clé par rôle | `/mirabase:team-init` dans Claude Code, puis `/mirabase:team-assign` pour chaque autre worktree, avec `--codex` pour Codex ([mirabase/skills](https://github.com/mirabase/skills#several-agents-on-one-project)) |
| LangChain, LangGraph, LlamaIndex, OpenAI Agents SDK, Mastra, CrewAI, Vercel AI SDK | Ajoute des outils Mirabase, des retrievers ou des stockages de mémoire, selon le framework | Paquets npm et PyPI ([intégrations](../../integrations/README.md#integrations)) |

## Démarrage rapide

**Comment commencer avec Mirabase ?**

- **Dans votre outil d'IA, sans rien installer.** Connectez Claude, ChatGPT, Cursor, Claude Code ou Codex à Mirabase Cloud : [choisissez votre outil](../mcp.md#pick-your-ai-tool). Pour Cursor ou VS Code, un clic suffit : [Cursor](https://cursor.com/en/install-mcp?name=mirabase&config=eyJ1cmwiOiJodHRwczovL2FwaS5taXJhYmFzZS5pby9tY3AifQ==), [VS Code](https://insiders.vscode.dev/redirect/mcp/install?name=mirabase&config=%7B%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A%2F%2Fapi.mirabase.io%2Fmcp%22%7D).
- **Dans votre code, avec une clé Cloud.** Utilisez l'[API REST ou un SDK](../sdks.md).
- **Sur votre propre machine.** Faites-le tourner vous-même, ci-dessous.

Pour essayer une écriture, l'historique des versions et la recherche sans clé de modèle, [lancez un conteneur Docker](#lancer-dans-un-seul-conteneur). Pour configurer un assistant de code, [laissez votre agent installer le starter](#laisser-votre-agent-faire-linstallation).

**Vous venez d'un autre système de mémoire ?** [Emportez vos mémoires, vos conversations et vos documents en une commande](#migrate).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/quickstart-flow-fr-dark.svg">
  <img alt="Où faire tourner Mirabase ? Sur votre machine (Docker) → Starter local: Laisser Claude Code ou Codex faire l'installation / Lancer le script d'installation → Configurer un modèle pour les mémoires et les réponses (clé de fournisseur ou Ollama) → Connecter un agent via MCP, ou utiliser le SDK, la CLI ou l'API REST. Sans serveur à gérer → Mirabase Cloud: Se connecter à console.mirabase.io et créer une clé d'API → Connecter un agent via MCP, ou utiliser le SDK, la CLI ou l'API REST." src="../assets/quickstart-flow-fr-light.svg" width="560">
</picture>

| | Auto-hébergement | Mirabase Cloud |
| --- | --- | --- |
| Pour commencer | [Laisser votre agent faire l'installation](#laisser-votre-agent-faire-linstallation), ou [lancer le script d'installation](#lancer-le-script-dinstallation) | [Se connecter avec GitHub ou par e-mail](https://console.mirabase.io) et créer une clé API ([détails](#utiliser-mirabase-cloud)) |
| Prérequis | Docker avec 6 Gio de mémoire et 12 Go d'espace disque libre | Un compte GitHub ou une adresse e-mail |
| Modèles | Recherche sémantique locale intégrée. Choisissez un modèle de langage pour les mémoires et les réponses sourcées : une clé de fournisseur ou Ollama | Inclus : la recherche sémantique, l'extraction des mémoires et les réponses sourcées fonctionnent dès l'inscription |
| Adresse de l'API | `http://127.0.0.1:4010` | `https://api.mirabase.io` |
| Idéal pour | Contrôle total des données : du démarrage rapide Docker en local à la production sur un serveur, sur Kubernetes ou dans votre propre compte cloud ([Déploiement](#déploiement)) | Le même moteur et la même API en service géré : modèles inclus, connexion OAuth pour les clients MCP, aucun serveur à faire tourner |
| Coût | Gratuit et open source sous Apache-2.0 ; aucun quota de stockage ni d'écritures mensuelles, aucune télémétrie d'usage | Offre gratuite : 1 Gio de stockage, 10 000 écritures et 10 millions de tokens de modèle par mois ; sans carte bancaire ([Tarifs](https://mirabase.io/pricing)) |

<a id="migrate"></a>
### Migrer depuis Mem0, Zep, Letta, Hindsight et d'autres

`@mirabase/migrate` lit l'export présent sur votre disque. Il ne contacte jamais l'autre service et ne demande pas ses identifiants. Il montre exactement ce qu'il va écrire et l'importe quand vous ajoutez `--apply`. Il ne mélange jamais deux utilisateurs finaux dans un même Space (`--space-per-user` donne à chacun le sien), reporte sur chaque élément les identifiants sources, les catégories et les dates d'origine, et relit un échantillon depuis Mirabase une fois terminé.

```bash
npx @mirabase/migrate mem0 memories.json            # affiche le plan ; rien n'est envoyé
npx @mirabase/migrate mem0 memories.json --apply    # l'importe dans le compte de MIRABASE_API_KEY
```

| Depuis | Ce que vous apportez | Commande | Ce que Mirabase conserve |
| --- | --- | --- | --- |
| Mem0 (Platform ou open source) | listes de mémoires, dumps du stockage vectoriel | `npx @mirabase/migrate mem0 memories.json` | chaque mémoire sous son utilisateur, son agent, son application ou son exécution, avec catégories et dates |
| Zep, Graphiti | fils, faits, épisodes | `npx @mirabase/migrate zep thread.json edges.json` | les conversations avec leurs horaires, les faits en vigueur comme mémoires, les documents comme texte |
| Letta | répertoire de mémoire, sauvegarde d'agent ou fichier d'agent | `npx @mirabase/migrate letta agent.af` | les fichiers de mémoire comme fichiers avec leurs dossiers, les conversations, les passages d'archive |
| Hindsight | archive de banque, pages | `npx @mirabase/migrate hindsight bank.zip` | les documents d'origine, les sessions comme conversations, les pages comme fichiers |
| MemOS, stores LangGraph et LangMem | dumps de mémoire, lignes du store | `npx @mirabase/migrate memos textual_memory.json` | les mémoires, les préférences, les profils structurés comme fichiers |
| Supermemory, Cognee | listes enregistrées, dossiers d'export | `npx @mirabase/migrate cognee ./export` | les mémoires en vigueur, les documents, les épisodes comme conversations |
| ChatGPT, Claude | votre export de données | `npx @mirabase/migrate chatgpt export.zip` | chaque conversation avec ses dates, les instructions personnalisées, les documents de projet |
| Tout le reste | JSON Lines | `npx @mirabase/migrate generic export.jsonl` | mémoires, conversations et documents |

Relancez-le dès que la source a grandi : les nouvelles mémoires et les nouveaux messages sont ajoutés, les mémoires modifiées dans la source (les lignes qui portent un identifiant) sont corrigées sur place, et rien n'est écrit deux fois. **Ce que vous gagnez dans Mirabase :** les documents et les conversations importés deviennent des fichiers versionnés, et chaque mémoire qui en est extraite cite la version du fichier et la phrase dont elle provient, et suit le fichier quand il change. Nécessite Node.js 22 ou plus récent. [Formats, étapes d'export et options](../../integrations/migrate/) · [documentation](https://mirabase.io/developers/integrations)

### Laisser votre agent faire l'installation

Ouvrez votre agent de code dans un dossier vide et collez ce prompt. Tout agent capable d'exécuter des commandes shell convient : Claude Code, Codex, Cursor, Gemini CLI et d'autres.

```text
git clone --branch v0.12.0 --depth 1 https://github.com/mirabase/mirabase.git
Entrez dans le dossier mirabase. Suivez les deux premières étapes de la section
« If you were asked to set Mirabase up for someone » dans AGENTS.md. Vérifiez les prérequis,
démarrez la pile starter avec Docker Compose et lancez la démo. Notez l’ID de la version
modifiée. Sautez l’export de la clé racine. Demandez-moi quel client MCP j’utilise et si je
souhaite reprendre la démo ou démarrer mon propre projet.
Pour la démo, exécutez ces commandes et utilisez ce fichier de clé à la place de agent.env :
./scripts/self-host.sh agent --starter --read-only --space ext:starter-demo --name demo-reader
. ~/.config/mirabase/agent-demo-reader.env
Pour mon projet, demandez-moi si j’autorise l’écriture. Créez une clé distincte pour le Space
default avec ./scripts/self-host.sh agent --starter en ajoutant --read-only pour un accès en
lecture seule. Chargez la clé avec . ~/.config/mirabase/agent.env
Suivez docs/mcp.md pour connecter le client au serveur MCP local avec la clé choisie.
Installez les skills officielles de mirabase/skills sauf si je demande uniquement les outils.
En lecture seule, désactivez l’enregistrement des conversations. Vérifiez que le client liste
le serveur. Expliquez-moi comment le redémarrer avec le fichier choisi. Pour la démo, donnez-moi
ces paramètres pour appeler mira.context dans une nouvelle conversation :
{"task":"When do we ship the Quokka release?","space_ids":["ext:starter-demo"],"tier":"fast","render":"json","budget_tokens":2000}
Vérifiez la date, citez /demo/launch.md, comparez version_id à l’ID de la version modifiée et
affichez tokens_used. Ne configurez jamais le client avec la clé racine. N’affichez aucune clé
en entier. Expliquez chaque étape. Si une commande échoue, arrêtez-vous et expliquez pourquoi.
```

L'agent crée une clé dédiée pour votre client MCP, avec exactement l'accès que vous avez choisi. Redémarrez le client, ou ouvrez une nouvelle session, pour charger Mirabase.

### Lancer le script d'installation

```bash
curl -fsSL https://raw.githubusercontent.com/mirabase/mirabase/main/scripts/install.sh | sh
```

Le script d'installation télécharge la dernière version dans `./mirabase`, récupère l'image publiée du moteur et lance le starter : le moteur, la base de données et un petit modèle d'embeddings. Il n'utilise pas `sudo`. À la fin, il demande quel modèle répond aux questions et extrait les mémoires (une clé de fournisseur dans votre shell, Ollama, le substitut pour une démo, ou aucun pour l'instant) ; vous pouvez en connecter un plus tard. Les fichiers, les versions, la recherche par le sens et les packs de contexte fonctionnent dès le départ. Pour lire le script d'abord, ouvrez [`scripts/install.sh`](../../scripts/install.sh).

Il termine en affichant les lignes à exécuter ensuite. Elles chargent l'URL et la clé API dans votre shell, puis lancent la démo (une écriture, une modification, le diff et une recherche) :

```bash
cd mirabase
eval "$(docker compose -f compose.quickstart.yml exec -T engine node dist/starter/main.js env)"
docker compose -f compose.quickstart.yml exec engine node dist/starter/main.js demo
```

Le premier démarrage récupère l'image du moteur (environ 600 Mo) et télécharge une seule fois, en parallèle, un petit modèle d'embeddings (610 Mio), de sorte que la recherche classe par le sens sans aucune clé. Les démarrages suivants réutilisent les deux et prennent quelques secondes. Avant de télécharger quoi que ce soit, le script d'installation vérifie Docker, le port et l'espace disque libre ; si le démarrage échoue, il exécute `./scripts/self-host.sh doctor --starter`, qui indique la cause et la correction. Relancez le script d'installation après correction : ce qui a été téléchargé est conservé.

L'image du moteur est aussi publiée sur Docker Hub sous le nom [`mirabase/mirabase-engine`](https://hub.docker.com/r/mirabase/mirabase-engine). Pour lancer le starter avec l'image de Docker Hub, exécutez ceci dans le répertoire `mirabase` :

```bash
echo 'MIRABASE_IMAGE=docker.io/mirabase/mirabase-engine:0.11.8' >> .env
docker compose -f compose.quickstart.yml up -d --wait
```

La ligne de `.env` maintient le moteur sur cette version. Lors d'une [mise à niveau](../self-hosting.md#upgrading), remplacez-la par la nouvelle version, ou supprimez-la pour utiliser l'image de la version installée.

Connectez ensuite un agent et ouvrez la console, depuis le répertoire `mirabase` :

```bash
./scripts/self-host.sh agent --starter     # la clé propre de l'agent pour un Space, et les lignes MCP pour votre client
./scripts/self-host.sh console --starter   # la console dans le navigateur (nécessite la CLI, ci-dessous)
```

`agent` conserve la clé dans `~/.config/mirabase/agent.env`, lisible par vous seul, et ne l'affiche jamais. `--read-only` émet une clé qui ne fait que lire, `--space ext:<dépôt>` donne à l'agent son propre Space, et `--name` connecte un autre agent. La console liste chaque agent avec son Space et sa clé.

> [!IMPORTANT]
> **Qu'est-ce qui fonctionne sans modèle de langage ?** Le starter (installé par votre agent ou par le script d'installation) stocke et versionne les fichiers, y recherche par le sens avec son petit modèle d'embeddings local et compile des packs de contexte. Pour activer l'extraction des mémoires et les réponses sourcées, exportez une clé de fournisseur ou lancez Ollama, puis exécutez `./scripts/setup-models.sh` (**Configurer un modèle pour les mémoires et les réponses**, ci-dessous).
>
> **De l'évaluation locale à la production.** La pile de démarrage rapide est conçue pour l'évaluation locale : elle écoute sur `127.0.0.1` et utilise des mots de passe de base de données prédéfinis. Pour des données réelles et la production, exécutez `./scripts/self-host.sh up`, qui génère les secrets et ajoute un index vectoriel, un stockage objet et TLS automatique pour votre domaine (voir [Déploiement](#déploiement)). `MIRABASE_API_KEY` issue de la ligne `env` est la clé racine : ne la donnez jamais à un agent et ne lancez pas d'agents de code depuis ce shell.

### Lancer dans un seul conteneur

Pour essayer Mirabase en une commande, l'image tout-en-un [`mirabase/mirabase`](https://hub.docker.com/r/mirabase/mirabase) exécute le moteur, la base de données et un petit modèle d'embeddings dans un seul conteneur :

```bash
docker run -d --name mirabase -p 127.0.0.1:4010:4010 -v mirabase-data:/var/lib/mirabase mirabase/mirabase:0.11.8
docker logs -f mirabase                                               # attendre "Mirabase is ready", puis Ctrl-C
docker exec mirabase node /app/dist/starter/main.js demo
```

L'image tout-en-un est publiée sur Docker Hub ; la [page des versions](https://github.com/mirabase/mirabase/releases) liste toutes les versions du moteur.

Le premier démarrage télécharge le modèle d'embeddings (610 Mio) dans le volume. La démo écrit et modifie `/demo/launch.md` ; l'étape 4 affiche la version modifiée et « We ship the Quokka release on Monday. » Connectez un modèle de langage pour exécuter aussi les étapes de mémoire et de réponse.

Arrêtez le conteneur avec `docker stop -t 90 mirabase`, qui laisse à la base de données le temps d'un arrêt propre ; le volume de données est conservé. `--stop-timeout 90` sur `docker run` fixe la même attente pour chaque `docker stop`.

Utilisez cette image pour le développement et l'évaluation en local, et la pile complète pour la production ([Déploiement](#déploiement)). Pour ajouter un modèle, [passez les réglages du modèle à docker run](../self-hosting.md#the-all-in-one-image) et réutilisez le même volume. Si vous avez besoin du SDK ou de la CLI, chargez la clé racine dans un shell d'administration distinct. Gardez-la hors des configurations des agents.

```bash
eval "$(docker exec mirabase /opt/mirabase/all-in-one/start.sh env)"
```

### Utiliser Mirabase Cloud

[Mirabase Cloud](https://mirabase.io/?utm_source=github&utm_medium=readme&utm_campaign=oss) fournit le même moteur et la même API sous forme de service hébergé. Connectez-vous sur [console.mirabase.io](https://console.mirabase.io) avec GitHub ou avec un code reçu par e-mail, et créez une clé API. Les clients MCP se connectent à `https://api.mirabase.io/mcp` ; voir [Mirabase Cloud](#mirabase-cloud).

### Connecter votre agent ou votre code

Les clients fonctionnent avec un moteur auto-hébergé comme avec Mirabase Cloud. Sans l'adresse de votre moteur, ils se connectent à Mirabase Cloud :

| Client | Commande | Prérequis |
| --- | --- | --- |
| MCP auto-hébergé | `npx @mirabase/mcp install --api-url "${MIRABASE_API_URL:?}" --key-env AGENT_KEY --dry-run` | Node.js 22+. [Émettez une clé dédiée à l'agent](../mcp.md#give-the-agent-its-own-key), vérifiez l'adresse dans l'aperçu, puis retirez `--dry-run` |
| MCP Mirabase Cloud | `npx @mirabase/mcp install` | Node.js 22+. Demande quels agents connecter et s'ils se connectent avec OAuth ou utilisent une clé d'API ([détails](../mcp.md#all-clients-on-this-machine)) |
| SDK | `npm install @mirabase/sdk` · `pip install mirabase` | `MIRABASE_API_KEY` et, pour votre propre moteur, `MIRABASE_API_URL` ([Utiliser depuis le code](#utiliser-depuis-le-code)) |
| CLI | `brew tap mirabase/tap && brew trust --tap mirabase/tap && brew install mirabase/tap/mirabase` · `npm install -g @mirabase/cli` | macOS ou Linux ; `MIRABASE_API_KEY` et, pour votre propre moteur, `MIRABASE_API_URL` ([CLI](../sdks.md#cli)) |

**Une page par agent** (en anglais), avec les étapes, une vérification et les erreurs courantes : [Claude Code](../integrations/claude-code.md) · [Codex](../integrations/codex.md) · [Cursor](../integrations/cursor.md) · [VS Code](../integrations/vscode.md) · [Windsurf](../integrations/windsurf.md) · [Claude Desktop](../integrations/claude-desktop.md) · [Gemini CLI](../integrations/gemini-cli.md) · [DeepSeek Harness](../integrations/deepseek-harness.md).

Pour parcourir fichiers, versions et mémoires dans le navigateur, installez la CLI et lancez `./scripts/self-host.sh console` dans la copie d'une pile sur une machine (`--starter` pour le starter), ou `mirabase web --open` dans le shell où vous avez chargé l'adresse et la clé de l'API ([la console](../sdks.md#the-console)).

<details><summary>Configurer un modèle pour les mémoires et les réponses</summary>

Exportez une clé de fournisseur (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, …) ou lancez Ollama, puis exécutez `./scripts/setup-models.sh`. Il affiche ce qu'il a trouvé, demande lequel utiliser, écrit `.env`, redémarre le moteur et vérifie chaque modèle par un appel réel ([Configuration](../configuration.md#models)).

Pour voir tout le parcours sans modèle, `./scripts/setup-models.sh --provider stand-in` connecte un substitut qui renvoie les phrases sources citées, pour que vous puissiez inspecter chaque étape. Il n'exécute aucun modèle de langage ; connectez le vôtre avant de traiter vos propres fichiers.

**Des mémoires pour les fichiers stockés plus tôt.** Quand `./scripts/setup-models.sh` connecte un vrai modèle, il compte les fichiers stockés avant qu'un modèle soit connecté, ou traités par le substitut, et propose d'extraire ou d'actualiser leurs mémoires (`docker compose -f compose.quickstart.yml exec engine node dist/starter/main.js redistill` : un appel au modèle par fichier, en arrière-plan).

Le préréglage DashScope utilise la région de Singapour (internationale). Pour une clé de la région Chine continentale (Pékin), suivez [Configuration](../configuration.md#dashscope-keys-from-mainland-china).

Les modèles utilisés par Mirabase, ceux qui sont optionnels et ce qui est installé à quel endroit : [Modèles et éléments installés](../models.md).

</details>

<details><summary>Connecter un client MCP après le script d'installation, ou à la main</summary>

[Laisser votre agent faire l'installation](#laisser-votre-agent-faire-linstallation) s'en charge pour vous. Après le script d'installation, ouvrez votre agent de code dans le dossier `mirabase` et collez ce prompt :

```text
Lisez l'étape 4 de la section "If you were asked to set Mirabase up for someone" dans
AGENTS.md, ainsi que docs/mcp.md. Demandez-moi quel client MCP j'utilise et si l'agent doit
uniquement pouvoir lire ou aussi écrire, puis créez une clé API dédiée avec cet accès et
connectez le client au serveur MCP local avec cette clé. Ne mettez jamais la clé racine dans
une configuration de client et n'affichez pas les clés en entier.
```

En une commande : `./scripts/self-host.sh agent --starter` (ci-dessus). Pour le faire à la main : le moteur expose un endpoint MCP à l'adresse `$MIRABASE_API_URL/mcp`. Ne mettez jamais la clé racine dans un client persistant : elle dispose de tous les privilèges du locataire, y compris la création de clés. Attribuez à chaque agent sa propre clé limitée aux Spaces et dossiers dont il a besoin : avec la clé racine, créez un principal d'agent, émettez une clé dont l'`actor_id` est ce principal et dont `allowed_space_ids` liste ses Spaces, puis faites de l'agent un membre de chaque Space. L'accès est défini par `grant_capabilities`, à la fois sur le principal et sur la clé : `knowledge:read` avec le rôle `viewer` pour la lecture seule, `knowledge:write` avec le rôle `editor` pour l'écriture, `knowledge:answer` pour les réponses et `memory:confirm` pour le plugin et la mémoire de projet. [docs/mcp.md](../mcp.md#give-the-agent-its-own-key) donne les commandes. Sur Mirabase Cloud, créez la clé de l'agent dans la console. Avec la clé de l'agent dans `AGENT_KEY`, ajoutez le serveur à votre client :

**Claude Code**

```bash
claude mcp add --transport http --scope user mirabase "$MIRABASE_API_URL/mcp" \
  --header "Authorization: Bearer $AGENT_KEY"
```

`--scope user` rend le serveur disponible dans tous les répertoires ; sans cette option, il s'applique au répertoire dans lequel vous avez lancé la commande.

**Codex** enregistre le nom de la variable d'environnement, et non la clé ; exportez donc `AGENT_KEY` dans le shell où vous démarrez Codex. Pour conserver la clé dans les shells suivants, enregistrez-la comme décrit dans [docs/mcp.md](../mcp.md#keep-revoke-and-replace-the-key) et exécutez `. ~/.config/mirabase/agent.env` avant de démarrer Codex :

```bash
codex mcp add mirabase --url "$MIRABASE_API_URL/mcp" --bearer-token-env-var AGENT_KEY
```

Pour une mémoire d'une session à l'autre dans Claude Code, le plugin [mirabase/skills](https://github.com/mirabase/skills) enregistre les conversations ; utilisez-le à la place de la ligne `claude mcp add` ci-dessus, pas en plus ([configuration](../mcp.md#claude-code)). Le même dépôt contient une section `AGENTS.md` pour Codex.

- **Charger moins d'outils :** `/mcp?toolsets=core,memory` charge les ensembles d'outils core et memory et réduit d'environ 40 % les définitions d'outils qu'un agent charge par connexion ([Benchmarks](../benchmarks.md#mcp-tool-definition-tokens)).
- **Autres clients :** [docs/mcp.md](../mcp.md#connect-a-client) détaille les étapes pour Cursor, Claude Desktop et les autres clients, ainsi que ce que chacun nécessite d'avoir installé.
- **OAuth ou clés d'API :** Mirabase Cloud prend en charge la connexion OAuth et les clés d'API pour les clients MCP, si bien qu'un client qui n'accepte qu'une URL, comme Claude ou ChatGPT, se connecte et vous l'approuvez dans la console. Un moteur auto-hébergé s'authentifie avec des clés d'API envoyées dans l'en-tête `Authorization` ([applications de chat hébergées](../mcp.md#hosted-chat-apps)).

</details>

<details><summary>Ce dont le starter a besoin</summary>

- `curl` et `tar` pour le script d'installation, ou Git pour partir d'un clone
- Docker Engine 20.10 ou ultérieur avec Compose 2.24 ou ultérieur (Docker Desktop, OrbStack ou Colima sur macOS ; `docker-ce` avec `docker-compose-plugin` sur Linux), avec 6 Gio de mémoire et 12 Go d'espace disque libre
- Un shell compatible Bash (sous Windows, utilisez WSL 2 avec l'intégration Docker Desktop et clonez dans WSL avec son propre `git` : [Ce qu'il vous faut](../self-hosting.md#what-you-need)). Le starter fonctionne aussi depuis PowerShell : [Windows sans WSL](../configuration.md#windows-without-wsl) donne la forme PowerShell des lignes `git clone`, `eval` et `curl` de ce README
- `jq` pour les commandes de gestion des clés dans [docs/mcp.md](../mcp.md)
- Aucune clé API de modèle ni installation locale de Node.js n'est requise pour le lancer : le starter tourne dans Docker avec un petit modèle d'embeddings local, si bien que les fichiers, les versions et la recherche fonctionnent tout de suite. Les réponses et l'extraction de mémoires demandent un modèle de langage que vous choisissez (voir la note ci-dessus ; les exemples de [Utiliser depuis le code](#utiliser-depuis-le-code) demandent Node.js 20.3 ou plus récent, Python 3.11 ou plus récent, ou Go). La liste complète se trouve dans [Ce qu'il vous faut](../self-hosting.md#what-you-need), et `./scripts/self-host.sh doctor --starter` la vérifie

</details>

<details><summary>Partir d'un clone plutôt que du script d'installation</summary>

Ou partez d'un clone : clonez la version publiée, démarrez le moteur et la base de données, chargez l'URL et la clé API dans votre shell, puis lancez la démo :

```bash
git clone --branch v0.12.0 --depth 1 https://github.com/mirabase/mirabase.git && cd mirabase
docker compose -f compose.quickstart.yml up -d --wait
eval "$(docker compose -f compose.quickstart.yml exec -T engine node dist/starter/main.js env)"
docker compose -f compose.quickstart.yml exec engine node dist/starter/main.js demo
```

Le clone est celui de l'étiquette de la version, donc le starter récupère l'image publiée de cette version. Pour modifier le code, clonez plutôt `main` (sans `--branch` ni `--depth`). `main` nomme lui aussi l'image publiée de la dernière version. Pour lancer le moteur construit à partir de votre dépôt cloné, définissez `MIRABASE_IMAGE=mirabase-engine:local` et ajoutez `--build` à la ligne `up`. La construction prend environ 6 à 15 minutes, selon la machine et le réseau, et demande 12 Go de disque et 6 Gio de mémoire. Pour récupérer plutôt l'image depuis Docker Hub, définissez `MIRABASE_IMAGE=docker.io/mirabase/mirabase-engine:0.11.8` (comme indiqué plus haut), ou une version plus récente si [Docker Hub en liste une](https://hub.docker.com/r/mirabase/mirabase-engine/tags).

</details>

<details><summary>Ce que montre la démo : quelle version une réponse cite après une modification</summary>

La démo montre une écriture, une modification, le diff et une recherche ; avec un modèle, elle se poursuit avec les mémoires extraites et une réponse sourcée :

<img alt="Enregistrement terminal : la démo écrit un fichier, le modifie avec If-Match, affiche les deux versions, liste les mémoires extraites de la version modifiée et répond à une question en citant cette version." src="../assets/demo.gif" width="820">

<sub>La démo remplace « Friday » par « Monday » dans un fichier ; les mémoires extraites et la réponse citent toutes la version modifiée. Enregistré avec <code>docs/assets/record-demo.sh</code> à l'aide du starter, avec le substitut choisi comme modèle (<code>./scripts/setup-models.sh --provider stand-in</code>), en vitesse doublée.</sub>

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

L'étape 4 trouve la phrase modifiée et cite la nouvelle version (`ver_b1d0…`). Les étapes 5 et 6 montrent la sortie avec un modèle connecté (`./scripts/setup-models.sh`) : l'étape 5 liste les mémoires extraites de cette version, chacune avec la phrase dont elle provient, et l'étape 6 répond en citant cette même version.

</details>

<details><summary>Journaux, conflits de port et arrêt du starter</summary>

Si une commande échoue, consultez les journaux du moteur avec `docker compose -f compose.quickstart.yml logs engine`. Si `up` s'arrête avec `port is already allocated`, un autre programme occupe le port 4010 : ajoutez `MIRABASE_PORT=4020` à un fichier `.env` à côté de `compose.quickstart.yml` et relancez `up`. Après avoir changé `MIRABASE_PORT`, relancez la ligne `eval` : elle affiche l'adresse avec le nouveau port. [docs/troubleshooting.md](../troubleshooting.md) couvre d'autres erreurs et leurs corrections, y compris comment suivre les téléchargements d'un premier démarrage.

Arrêtez le starter avec `docker compose -f compose.quickstart.yml down` (ajoutez `-v` pour supprimer ses données et sa clé).

</details>

## Mirabase en action

<details name="graph-layout" open>
<summary>Spirale</summary>

<img alt="Le graphe des mémoires de la console Mirabase : d'abord la carte entière, puis le pointeur se place sur la mémoire « The Tern launch is on March 18. » et ses trois fichiers sources s'allument, la vue zoome autour d'elle, sa fiche s'ouvre en listant ces sources, et la vue revient à la carte entière." src="../assets/films/console-graph.gif" width="820">

</details>
<details name="graph-layout">
<summary>Ruban</summary>

<img alt="Le graphe des mémoires de la console Mirabase avec la disposition « Ruban » : d'abord la carte entière, puis le pointeur se place sur la mémoire « The Tern launch is on March 18. » et ses trois fichiers sources s'allument, la vue zoome autour d'elle, sa fiche s'ouvre en listant ces sources, et la vue revient à la carte entière." src="../assets/films/console-graph-ribbon.gif" width="820">

</details>
<details name="graph-layout">
<summary>Grille</summary>

<img alt="Le graphe des mémoires de la console Mirabase avec la disposition « Grille » : d'abord la carte entière, puis le pointeur se place sur la mémoire « The Tern launch is on March 18. » et ses trois fichiers sources s'allument, la vue zoome autour d'elle, sa fiche s'ouvre en listant ces sources, et la vue revient à la carte entière." src="../assets/films/console-graph-grid.gif" width="820">

</details>

<sub>**Remontez la mémoire d'un agent jusqu'à ses sources.** Sélectionnez une mémoire dans le graphe interactif de la console (`mirabase web`) pour voir les fichiers qui l'étayent ; chaque mémoire extraite cite sa version et sa phrase sources.</sub>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/token-chart-dark.svg">
  <img alt="Diagramme en barres des tokens d'entrée par question sur LoCoMo, réponses par Claude Haiku : contexte Mirabase (niveau approfondi, budget de 4 000 tokens), 5 510 tokens pour 82,92 % d'exactitude, 82 % de moins que toute la conversation dans le prompt, 31 299 tokens pour 86,10 % d'exactitude." src="../assets/token-chart-light.svg" width="820">
</picture>

<sub>LoCoMo, réponses par Claude Haiku : le contexte Mirabase (niveau approfondi, budget de 4 000 tokens) a utilisé 82 % de tokens d'entrée en moins et conservé 96 % de l'exactitude du contexte complet. Les tokens d'entrée comptent le prompt de réponse complet, instructions et question, en plus du contexte, et dépassent donc le budget de contexte. Paramètres : [Benchmarks](#benchmarks).</sub>

## Sommaire

- **Démarrer**
  - [Utiliser Mirabase avec vos outils](#which-tools-does-mirabase-work-with)
  - [Démarrage rapide](#démarrage-rapide)
    - [Migrer depuis un autre système de mémoire](#migrate)
    - [Laisser votre agent faire l'installation](#laisser-votre-agent-faire-linstallation)
    - [Lancer le script d'installation](#lancer-le-script-dinstallation)
    - [Lancer dans un seul conteneur](#lancer-dans-un-seul-conteneur)
    - [Utiliser Mirabase Cloud](#utiliser-mirabase-cloud)
    - [Connecter votre agent ou votre code](#connecter-votre-agent-ou-votre-code)
  - [Mirabase en action](#mirabase-en-action)
  - [Utiliser depuis le code](#utiliser-depuis-le-code)
  - [Autres points de départ](#autres-points-de-départ)
- **Comprendre**
  - [Fonctionnement](#fonctionnement)
    - [Système de fichiers](#1-système-de-fichiers)
    - [Base de connaissances](#2-base-de-connaissances)
    - [Mémoire à long terme](#3-mémoire-à-long-terme)
    - [Context Compiler](#context-compiler)
    - [Pourquoi tout repose sur les fichiers](#pourquoi-tout-repose-sur-les-fichiers)
  - [Partager un Space entre agents](#partager-un-space-entre-agents)
  - [Pourquoi Mirabase](#pourquoi-mirabase)
  - [Benchmarks](#benchmarks)
  - [Questions fréquentes](#questions-fréquentes)
- **Déployer et étendre**
  - [Déploiement](#déploiement)
  - [Mirabase Cloud](#mirabase-cloud)
  - [Intégrations](#intégrations)
  - [Étendre Mirabase](#étendre-mirabase)
- **Participer**
  - [Feuille de route et demandes de fonctionnalités](#feuille-de-route-et-demandes-de-fonctionnalités)
  - [Contribuer](#contribuer)
  - [Communauté](#communauté)
  - [Licence](#licence)
- **Plus**
  - [Documentation](../README.md)
  - [Feuille de route](../roadmap.md)
  - [Vue d'ensemble technique](https://mirabase.io/roadmap/overview)

> [!NOTE]
> **Pour les agents IA :** pour installer Mirabase, suivez [AGENTS.md, section « If you were asked to set Mirabase up for someone »](../../AGENTS.md#if-you-were-asked-to-set-mirabase-up-for-someone). Pour appeler l'API, commencez par `GET /llms.txt` sur le moteur en cours d'exécution (opérations, permissions et outils MCP), et utilisez `GET /v2/openapi.yaml` pour les schémas exacts des champs ([L'API complète](#utiliser-depuis-le-code)).

## Utiliser depuis le code

| Langage | Installation | Guide |
| --- | --- | --- |
| TypeScript | `npm install @mirabase/sdk` | [SDK TypeScript](../sdks.md#typescript) |
| Python | `pip install mirabase` | [SDK Python](../sdks.md#python) |
| Go | `go get github.com/mirabase/mirabase/sdk-go@v0.12.0` | [SDK Go](../sdks.md#go) |
| CLI (macOS, Linux) | `brew tap mirabase/tap && brew trust --tap mirabase/tap && brew install mirabase/tap/mirabase` ou `npm install -g @mirabase/cli` | [CLI](../sdks.md#cli) |

Sous Debian, Ubuntu ou avec le Python de Homebrew, installez le SDK dans un environnement virtuel (PEP 668) : `python3 -m venv .venv && . .venv/bin/activate && pip install mirabase`.

`main` peut décrire des fonctions qui ne sont encore dans aucune version publiée : le [journal des modifications](../../CHANGELOG.md) les liste sous « Unreleased ». Pour la documentation de la version installée, ouvrez son étiquette, par exemple [`v0.12.0`](https://github.com/mirabase/mirabase/tree/v0.12.0).

Les clients lisent l'adresse et la clé dans `MIRABASE_API_URL` et `MIRABASE_API_KEY` ; la ligne `eval` du [Démarrage rapide](#démarrage-rapide) les charge pour le starter. Sans `MIRABASE_API_URL`, ils se connectent à Mirabase Cloud et ont besoin d'une clé Mirabase Cloud.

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

Le SDK est un module ES et l'extrait utilise un `await` de premier niveau : exécutez-le avec Node.js 20.3 ou plus récent depuis un fichier dont le nom se termine par `.mjs` (`.mts` pour TypeScript), ou dans un projet dont le `package.json` contient `"type": "module"`.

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

<details><summary>Appeler l'API REST avec curl</summary>

Avec l'URL et la clé API chargées, écrivez un fichier et recherchez-le :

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

La réponse de recherche renvoie `/notes/plan.md` avec le `version_id` issu de l'écriture. Le dernier appel est le Context Compiler : il prend `task` (la recherche prend `query`) et renvoie un pack pour cette tâche dans la limite de `budget_tokens`, avec `rendered.text` prêt à placer dans un prompt et des `items` qui citent le fichier et la version.

</details>

<details><summary>L'API complète</summary>

Toutes les autres opérations (mémoires, réponses, branches, clés), avec leur corps de requête et leurs erreurs, sont décrites dans ces sources :

| Source | Contenu |
| --- | --- |
| `GET /llms.txt` sur un moteur en cours d'exécution | Le guide destiné aux agents, à lire en premier. Chaque opération selon son usage, les règles des clés et des capacités, l'idempotence, l'oubli et la restauration, les branches, et les noms des outils MCP avec la syntaxe `?toolsets=` |
| `GET /v2/openapi.yaml` sur un moteur en cours d'exécution, ou [`schema/tsp-output/developer/openapi.public.yaml`](../../schema/tsp-output/developer/openapi.public.yaml) | Le document OpenAPI 3.1 de l'API développeur sous `/v2` (environ 2 Mo, 51 000 lignes), pour les schémas exacts des champs. Trouvez une opération avec `grep -n '^  /v2/memories' schema/tsp-output/developer/openapi.public.yaml` ou `grep -n 'operationId: Branches_merge'` sur le même fichier, et lisez ce bloc |
| [docs/api.md](../api.md) | Les chemins et les tags OpenAPI qui couvrent chaque ressource (fichiers, branches, récupération, mémoires, clés), puis l'authentification, les erreurs, les écritures conditionnelles, les nouvelles tentatives et la pagination |
| [docs/mcp.md](../mcp.md) | Les clés d'agent, la configuration des clients, la liste des outils |
| [AGENTS.md](../../AGENTS.md) | La procédure d'installation destinée aux agents de code, ainsi que l'organisation, les commandes et les règles de ce dépôt |

Sur le starter, l'API se trouve à l'adresse `http://127.0.0.1:4010` (`MIRABASE_PORT` la modifie) ; les deux premières sources sont donc `$MIRABASE_API_URL/llms.txt` et `$MIRABASE_API_URL/v2/openapi.yaml`.

Les corps de requête diffèrent selon l'opération : la recherche prend `query`, le Context Compiler prend `task` et les réponses prennent `question`. Les réponses nécessitent la capacité `knowledge:answer` et un modèle. La fusion d'une branche requiert un en-tête `Idempotency-Key` et un `message` dans le corps ([docs/api.md](../api.md#concurrency-and-retries)). `DELETE /v2/memories/{memory_id}` oublie une mémoire de façon réversible : `POST /v2/memories/{memory_id}/restore` la rétablit, par défaut sous 30 jours. `DELETE /v2/memories/{memory_id}?mode=erase` l'efface définitivement. Vérifiez les noms de champs dans le document OpenAPI plutôt que de les déduire d'une autre opération.

</details>

## Autres points de départ

| Vous voulez | Commencez par |
| --- | --- |
| Effectuer vos premiers appels avec TypeScript, Python ou curl | [docs/quickstart.md](../quickstart.md) : écrire un fichier, le retrouver par une recherche, obtenir une réponse qui le cite, connecter un agent par MCP |
| Suivre un parcours guidé plus complet | [docs/walkthrough.md](../walkthrough.md) : écrire un fichier, le modifier sans risque, lire son historique, travailler sur une branche, rechercher, poser une question |
| L'exécuter sur votre propre infrastructure | [Auto-hébergement](../self-hosting.md) |
| Migrer depuis Mem0, Zep, Letta, Hindsight et d'autres | [Une commande](#migrate) avec [@mirabase/migrate](../../integrations/migrate/) : elle détecte l'export présent sur votre disque et conserve les mémoires, les conversations et les documents d'origine |
| Passer de Mirabase Cloud à votre propre serveur, et inversement | Le code passe tel quel ; la dernière version de chaque fichier passe par un export et un import de Space, et la destination en reconstruit les mémoires avec ses propres modèles ([ce qui est transféré et ce qui reste](../editions.md#moving-data-between-deployments)) |

## Fonctionnement

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/layers-dark.svg">
  <img alt="Les trois couches d'un Space et le Context Compiler : un agent écrit des fichiers et des conversations ; ils sont stockés en fichiers versionnés, analysés et indexés en connaissances, puis transformés en mémoires qui citent une version de fichier et une phrase ; le Context Compiler puise dans les trois couches et renvoie un pack de contexte sourcé par tâche dans la limite d'un budget de tokens." src="../assets/layers-light.svg" width="680">
</picture>

**Comment Mirabase transforme-t-il des fichiers en contexte pour les agents ?** Un Space construit trois couches reliées à partir des mêmes données sources : des fichiers versionnés, des connaissances indexées et une mémoire à long terme. Le Context Compiler lit les trois et renvoie un pack de contexte sourcé par tâche.

### 1. Système de fichiers

<img alt="Film : trois agents partagent un Space, chacun avec sa propre clé et son propre rôle. L'agent de code écrit du code directement, la modification du plan par l'agent de recherche attend une approbation, chaque changement arrive dans le flux de changements, et un fichier revient à une version antérieure." src="../assets/films/01-file-system.gif" width="820">

Les agents écrivent des fichiers par chemin. Chaque modification crée une version immuable : les agents comparent des versions, restaurent, travaillent sur des branches, proposent des modifications à approuver et récupèrent des fichiers dans la corbeille.

<details><summary>Ce que montre le film</summary>

Dans le film, trois agents partagent un Space, chacun avec sa propre clé et son propre rôle. L'agent de code écrit du code directement, la modification du plan par l'agent de recherche attend une approbation, chaque changement arrive dans le flux de changements, et un fichier revient à une version antérieure.

</details>

### 2. Base de connaissances

<img alt="Film : la carte des connaissances regroupe les faits d'un Space par thème, relie les fichiers qui nomment les mêmes personnes et entreprises, signale un doublon et un contrat remplacé, additionne une colonne de tableau sans modèle et renvoie un fait qui cite launch.md en version 2." src="../assets/films/02-knowledge-base.gif" width="820">

Chaque version, tableaux compris, est analysée, découpée en fragments et indexée pour la recherche plein texte et vectorielle.

<details><summary>Ce que montre le film</summary>

Dans le film, la carte des connaissances, activée par défaut dans chaque déploiement (Mirabase Cloud, le conteneur unique, le starter, la pile sur une machine, le chart Helm et le modèle cloud), regroupe les faits d'un Space par thème avec un modèle de chat (`./scripts/setup-models.sh` active les thèmes), relie les fichiers qui nomment les mêmes personnes et entreprises, signale un fichier en double et un contrat remplacé, et additionne une colonne de tableau sans modèle.

</details>

### 3. Mémoire à long terme

<img alt="Film : des lignes de chat deviennent des mémoires qui citent leur source. Après un déménagement de Berlin à Lisbonne, la mémoire de Berlin reste dans l'historique et les lectures renvoient Lisbonne ; une demande d'oublier un numéro de téléphone le masque, avec possibilité d'annuler ; une nouvelle session utilise les préférences enregistrées." src="../assets/films/03-memory.gif" width="820">

Les faits tirés des fichiers et des conversations deviennent des mémoires, chacune citant une version de fichier et une phrase, et elles suivent le fichier quand il change.

<details><summary>Ce que montre le film</summary>

Dans le film, des lignes de chat deviennent des mémoires qui citent leur source. Après un déménagement de Berlin à Lisbonne, la mémoire de Berlin reste dans l'historique et les lectures renvoient Lisbonne ; oublier un numéro de téléphone le masque, avec possibilité d'annuler ; une nouvelle session utilise les préférences enregistrées.

</details>

### Context Compiler

<img alt="Film : une tâche a plus de contexte que son budget de 4 000 tokens, et POST /v2/retrieval/context compile un pack de contexte sourcé qui y tient. Sur LoCoMo (réponses par Claude Haiku), 5 510 tokens d'entrée par question au lieu de 31 299 pour toute la conversation, avec 82,92 % d'exactitude contre 86,10 %." src="../assets/films/04-context-compiler.gif" width="820">

Un seul appel renvoie un pack sourcé pour une tâche, puisé dans les trois couches, revérifié selon les droits de l'appelant et ajusté à un budget de tokens.

<details><summary>Ce que montre le film</summary>

Dans le film, une tâche dispose de plus de contexte que son budget de 4 000 tokens, et `POST /v2/retrieval/context` compile un pack sourcé qui tient dans ce budget. Sur 1 540 questions LoCoMo, le contexte Mirabase a utilisé 5 510 tokens d'entrée par question au lieu de 31 299 et conservé 96 % de l'exactitude du contexte complet ([Benchmarks](#benchmarks)).

</details>

### Pourquoi tout repose sur les fichiers

<img alt="Film : launch.md est écrit en version 1 et peut être recherché aussitôt ; des faits et des mémoires en sont extraits, chacun citant la version 1. Remplacer « Friday » par « Monday » fait passer la mémoire inchangée à la version 2 et remplace celle qui mentionne « Friday », si bien que la réponse à la question de la date de livraison est « Monday », en citant launch.md en version 2." src="../assets/films/05-files-to-memory.gif" width="820">

Mirabase traite les fichiers sources comme la référence et en dérive les versions, les passages de recherche et les mémoires, si bien que les mémoires restent à jour avec les fichiers.

<details><summary>Comment les mémoires suivent un fichier à travers les modifications, suppressions et purges</summary>

Lorsque « Friday » devient « Monday » dans `launch.md`, les mémoires qui citent des phrases inchangées passent aussitôt à la nouvelle version ; celles qui dépendent de la phrase modifiée sont réextraites et remplacées en une seule transaction, ou retirées après un délai de grâce (6 heures par défaut) si aucune mise à jour n'arrive. Supprimer un fichier masque ses mémoires, le restaurer les fait réapparaître, et le purger les supprime sauf si une autre source les étaye encore.

</details>

<details><summary>Sous le capot</summary>

- **Un seul processus moteur avec des rôles.** Un unique moteur Node.js (`apps/mirabase-engine`) sert `/v2`, `/mcp` et les tâches en arrière-plan. `MIRABASE_ROLE` sélectionne n'importe quelle combinaison de `ingest` (écritures), `retriever` (lectures) et `worker` (tâches en arrière-plan), ou les trois s'il n'est pas défini.
- **Une base de données principale pour l'état et les tâches.** La base de données principale stocke les fichiers, les versions, les fragments, les mémoires et la file de tâches, avec une sécurité au niveau des lignes entre locataires et sans broker de messages séparé.
- **Originaux et vecteurs.** Les fichiers d'origine sont stockés dans un stockage objet ou un répertoire local ; les vecteurs denses dans un index vectoriel ou, dans le starter, dans la base de données principale.
- **Modèles sous forme d'endpoints HTTP.** Les modèles d'embeddings, de reranking et de chat sont interchangeables et se connectent via HTTP.
- **Revérifié avant le renvoi.** Chaque candidat de recherche est vérifié auprès de la base de données principale, pour l'accès de l'appelant et la version actuelle, avant d'être renvoyé.

Pour le cycle de vie d'une mémoire de l'écriture à l'oubli, le chemin de requête, l'organisation du dépôt et les guides d'extension, voir [docs/architecture.md](../architecture.md) (ou [AGENTS.md](../../AGENTS.md) pour les agents de code).

</details>

## Partager un Space entre agents

**Comment plusieurs agents partagent-ils le contexte sans écraser le travail des autres ?** Chaque agent peut avoir sa propre clé et un rôle viewer ou editor, et travaille sur les mêmes fichiers, les mêmes connaissances et la même mémoire que les autres. Les écritures conditionnelles (`If-Match`) refusent une modification fondée sur une version dépassée, et le propriétaire d'un Space peut les imposer aux agents.

- **Les mêmes données pour chaque client.** Claude Code, Codex, Cursor et tout autre client MCP se connectent au même Space sur `/mcp` ; les SDK et l'API REST accèdent aux mêmes données.
- **Vérifier avant d'écraser.** Lisez un fichier pour obtenir son `etag` (`mira.files.read` via MCP) et envoyez-le comme `If-Match` (`if_match` dans MCP) lors de l'écriture. Si une autre version a été écrite entre-temps, l'écriture échoue avec `412 precondition_failed` et rien n'est écrasé.
  Le propriétaire d'un Space peut activer `require_if_match_for_agents` : un agent qui écrase un fichier existant sans `If-Match` reçoit alors `428 precondition_required` et est invité à relire puis à réessayer.
- **Voir qui a modifié quoi.** Une nouvelle version enregistre qui l'a écrite : la connexion par laquelle elle est arrivée (une connexion MCP, une délégation ou une clé) et le nom qu'avait alors la clé de cette connexion, par exemple « Claude » ou « Cursor ». Le nom est toujours celui d'une clé, jamais ce qu'un client dit de lui-même ; quand une personne écrit dans une session ou via une délégation, le flux de changements et l'activité affichent le nom d'affichage du principal. Une proposition approuvée garde le nom de la connexion qui l'a proposée. Quiconque peut lire le Space voit le nom dans la liste des versions et dans le reçu d'une écriture de fichier (`written_by`), ainsi que dans `mira_history` et `mira_save` via `/mcp/lean` ; les détails de la clé et du client ne sont montrés qu'aux administrateurs du locataire.
  Une écriture de fichier (`PUT` ou `PATCH files`, ou `mira_save`) peut porter un `message` d'une ligne et la version sur laquelle elle s'appuie (`If-Match`, qui l'impose, ou `base_version_id`, qui l'enregistre) ; une écriture dont la base n'était pas la dernière version est signalée par `stale_base`. Ces écritures enregistrent aussi les lignes ajoutées et supprimées pour les fichiers texte d'au plus 1 Mio ([détails](../api.md#several-agents-in-one-space)).
  Le flux de changements liste les modifications, et l'activité (`mira.activity` via MCP) regroupe les modifications récentes par principal, et non par connexion : des agents connectés en tant que la même personne apparaissent comme cette personne. Les deux acceptent les filtres `actor_id`, `exclude_actor` et `session_id` et affichent le nom d'affichage du principal (`actor_display_name` dans le flux de changements). Sans `session_id`, l'activité compte aussi les écritures refusées avec 412 ou 428.
- **Apporter le contexte dans une session.** Avec le plugin Claude Code, une session démarre avec ce dont Mirabase se souvient et ce qui a changé au cours des trois derniers jours, et sa conversation est enregistrée dans le Space.
  Dans un checkout configuré avec le script `mirabase-team` du plugin, les sessions Claude Code et Codex écrivent aussi une note de passation (tâche, dernière note, fichiers modifiés, changements non commités, points ouverts) quand elles s'arrêtent, se compactent ou se terminent, et la session suivante démarre avec la passation précédente et les passations récentes des autres agents.
  Dans ce checkout, chaque session prend un bail d'édition sur les fichiers qu'elle modifie : par défaut, la première modification d'un fichier qu'une autre session est en train de modifier est arrêtée avant toute écriture, et l'agent est invité à demander à l'utilisateur. Les baux coordonnent les agents qui exécutent les hooks ; les personnes modifient librement à tout moment.

<details><summary>Différences entre clients</summary>

`npx @mirabase/mcp install` écrit la configuration pour Claude Code, Codex, Cursor, Windsurf, VS Code, Claude Desktop et DeepSeek Harness (depuis 0.11.5). Claude Code exécute les hooks du plugin par défaut, et `assign --codex` (ci-dessous) donne les mêmes hooks à une copie de travail Codex, si bien que les passations, les baux d'édition et l'enregistrement des conversations fonctionnent dans les deux. Sans les hooks, Codex se connecte via MCP et lit une section de `AGENTS.md`. Cursor et les autres clients MCP obtiennent l'ensemble complet des outils pour les fichiers, la recherche, la mémoire et les packs de contexte ; les hooks de Claude Code et de Codex y ajoutent l'enregistrement des conversations, les passations et les baux d'édition.

`mirabase-team init` crée un agent par rôle (lead, worker, reviewer, reader), chacun avec sa propre clé et son nom d'affichage ; le worker modifie les fichiers des autres agents au moyen de propositions, et le reader ne fait que lire. `assign --codex` donne les mêmes hooks à un checkout Codex : ses passations et baux d'édition fonctionnent, et ses conversations sont enregistrées dans le Space comme celles de Claude Code. Les commandes se trouvent dans [mirabase/skills](https://github.com/mirabase/skills#several-agents-on-one-project).

</details>

Configuration : [docs/mcp.md](../mcp.md#connect-a-client). Règles pour plusieurs agents dans un Space : [docs/api.md](../api.md#several-agents-in-one-space).

## Pourquoi Mirabase

Vous codez dans Cursor, rédigez la proposition dans Claude et faites vos recherches dans ChatGPT, et en fin de semaine vous êtes devenu le presse-papiers humain qui copie et colle entre eux. Les modèles sont déjà intelligents. Ce qui leur manque, c'est vous : votre travail, vos décisions et ce qui a changé depuis hier. Mirabase donne à chaque agent que vous autorisez un même Space de fichiers, de connaissances et de mémoire, avec des versions et une relecture pour chaque fichier, des souvenirs qui suivent le fichier dont ils proviennent et des permissions appliquées par le serveur, car le modèle fixe le plafond d'un agent et l'infrastructure fixe la productivité de l'équipe. [Pourquoi nous construisons Mirabase](https://mirabase.io/motivation)

<table>
<tr>
<td><a href="https://mirabase.io/use-cases#06-stale-memory"><img alt="Film : dans plan.md, la date de livraison passe du vendredi au lundi. Une mémoire ordinaire dit toujours vendredi ; la mémoire Mirabase cite la version et la phrase du fichier, passe à V2, et l'agent suivant planifie pour lundi." src="https://mirabase.io/media/films/06-stale-memory.gif" width="420"></a><br><sub>Le fichier a changé. Et la mémoire ?</sub></td>
<td><a href="https://mirabase.io/use-cases#07-overwrite"><img alt="Film : vous modifiez la diapositive 8 de deck.pptx pendant que l'agent 2 détient une copie vieille de dix minutes. Son écriture, fondée sur V6, est refusée ; l'agent 2 lit V7 et propose sa modification sous forme de diff, qui laisse votre diapositive 8 intacte ; vous la relisez et la fusionnez." src="https://mirabase.io/media/films/07-overwrite.gif" width="420"></a><br><sub>Qui a écrasé la diapositive 8 ?</sub></td>
</tr>
<tr>
<td><a href="https://mirabase.io/use-cases#08-right-context"><img alt="Film : un contrat de 50 pages et deux agents. Le Context Compiler donne à l'agent juridique la page 12 avec la clause de responsabilité et sa source, et à l'agent administratif une ligne : contrat signé." src="https://mirabase.io/media/films/08-right-context.gif" width="420"></a><br><sub>Un contrat. Deux agents. Le même contexte ?</sub></td>
<td><a href="https://mirabase.io/use-cases#09-context-follows-you"><img alt="Film : Claude, Cursor et ChatGPT vous font chacun réexpliquer le projet. Reliés par MCP à un même Space de fichiers, de connaissances et de mémoire, eux et un nouvel agent partent du même contexte." src="https://mirabase.io/media/films/09-context-follows-you.gif" width="420"></a><br><sub>Trois assistants IA. Le presse-papiers, c'est vous.</sub></td>
</tr>
</table>

**Pourquoi utiliser Mirabase pour la mémoire des agents et le RAG ?** Mirabase remplace un service de mémoire, un stockage de fichiers et un pipeline RAG assemblés par un seul moteur Apache-2.0 : il versionne vos fichiers sources, indexe leur contenu, relie chaque mémoire extraite à la phrase dont elle provient et compile un contexte sourcé dans la limite d'un budget de tokens ([comment il se compare](https://mirabase.io/compare)).

<details><summary>Cinq raisons de choisir Mirabase</summary>

- **Des fichiers versionnés avec diffs, branches et retour arrière.** Chaque modification crée une version immuable que vous pouvez lister, comparer et restaurer, avec des branches, des snapshots et une corbeille. Mirabase analyse le texte, le Markdown, les PDF, les documents Office et les pages web, ainsi que les images et l'audio lorsque vous configurez l'OCR et la transcription.
- **Une mémoire liée à ses sources, que vous pouvez vérifier, corriger et restaurer.** Les mémoires extraites des fichiers et des conversations citent la version et la phrase dont elles proviennent, et suivent le fichier quand il change ; les mémoires que vous écrivez directement peuvent porter des sources. Les mémoires tirées des fichiers, textes ou pages web qu'un agent écrit via un outil MCP commencent comme candidates, hors de la recherche ; une personne disposant de `memory:confirm` les confirme pour la recherche ou les rejette. Quand un fait change (« a déménagé à Lisbonne » après « habite à Berlin »), l'ancienne mémoire reste dans l'historique avec `replaced_by`, et les lectures renvoient d'abord la valeur actuelle. Vous pouvez corriger une mémoire, l'oublier (par défaut, vous pouvez la restaurer pendant 30 jours) ou l'effacer définitivement.
- **Voir exactement quel contexte un agent reçoit.** Dans la console (Mirabase Cloud, ou `mirabase web` sur votre machine), les personnes parcourent les fichiers et les versions, les mémoires avec leurs sources, et ce qu'un agent reçoit pour une question. Les agents reçoivent un pack de contexte dans la limite d'un budget de tokens ; chaque élément cite une version de fichier et est revérifié pour l'accès de l'appelant. Une File Card indique à un agent ce que contient un fichier avant qu'il le lise. `POST /v2/retrieval/answer` cite des versions de fichiers et renvoie `status: "abstained"` quand aucun contenu stocké n'étaye une réponse.
- **Auto-hébergé, avec sauvegarde de tous les volumes et export des fichiers.** Le moteur est sous Apache-2.0 et n'envoie aucune télémétrie d'usage. Exécutez-le sur une machine ou sur votre propre cluster avec la même image. Pour le starter et la pile sur une machine, `./scripts/self-host.sh backup` et `restore` copient chaque volume de données (ajoutez `--starter` pour le starter), si bien que les mémoires et l'historique des versions sont inclus. Pour passer à un autre déploiement, un export de Space regroupe la dernière version de chaque fichier dans une archive tar, et la destination reconstruit leurs mémoires avec ses propres modèles ([ce qui est transféré](../editions.md#moving-data-between-deployments)).
- **Des extensions ouvertes et modulaires pour les modèles, la recherche et le traitement des fichiers.** Les modèles, les embeddings, le reranker, l'OCR et la transcription sont derrière des ports typés : utilisez n'importe quel endpoint compatible OpenAI ou Ollama, ou ajoutez un plugin. La recherche dense s'exécute dans un index vectoriel, ou dans la base de données principale pour les petits déploiements ; les fichiers vont dans un stockage objet ou sur un disque local ; et les SDK, la CLI et les intégrations de frameworks sont dans ce dépôt. Voir [Étendre Mirabase](../architecture.md#extending-mirabase).

</details>

## Benchmarks

Mirabase donne à un agent ce dont une tâche a besoin avec moins de tokens. Sur 1 540 questions LoCoMo, ses packs de contexte ont utilisé 82 % de tokens d'entrée en moins que toute la conversation (5 510 au lieu de 31 299 par question) et conservé 96 % de l'exactitude du contexte complet. Sur un jeu de questions mis de côté portant sur un projet synthétique, les packs de contexte ont répondu à 22 questions sur 22 avec 8 829 tokens au total, là où la recherche des 20 meilleurs passages en a réussi 18 sur 22 avec 18 856. Via MCP, charger les jeux d'outils core et memory réduit d'environ 40 % les définitions d'outils qu'un agent charge par connexion. Paramètres et méthodologie de chaque résultat : [docs/benchmarks.md](../benchmarks.md).

### Combien de tokens d'entrée Mirabase économise-t-il sur LoCoMo ?

| Configuration (LoCoMo, 1 540 questions, réponses par Claude Haiku) | Tokens d'entrée par question | Exactitude |
| --- | --- | --- |
| **Contexte Mirabase** (niveau approfondi, budget de 4 000 tokens) | **5 510** | 82,92 % |
| Toute la conversation dans le prompt | 31 299 | 86,10 % |

**Méthodologie.** Mirabase a exécuté les deux bras avec les mêmes questions, le même prompt de réponse, le même modèle de réponse et le même juge (Claude Haiku 5.5, 3 passes du juge) : le bras Mirabase sur l'API `/v2` de ce dépôt le 2026-12-02, le bras « conversation entière » le 2026-11-13. Les tokens d'entrée comprennent le prompt de réponse complet (instructions, question et contexte), ce qui explique qu'un budget de contexte de 4 000 tokens donne 5 510 tokens d'entrée. **Périmètre.** Les 1 540 questions non adverses, soit le jeu qu'évalue le framework EverOS (sans les 446 questions adverses). Le graphique se trouve dans [Mirabase en action](#mirabase-en-action).

### Comment les packs de contexte se comparent-ils à la recherche par défaut ?

Sur 22 questions mises de côté portant sur un corpus de projet synthétique, les packs de contexte de Mirabase ont répondu à 22 sur 22 avec 8 829 tokens en 22 appels ; la recherche par défaut en a réussi 18 sur 22 avec 18 856.

| Méthode (22 questions mises de côté sur un corpus de projet synthétique) | Correctes | Tokens au total |
| --- | --- | --- |
| Pack de contexte Mirabase, un appel par question | 22 / 22 | 8 829 |
| Recherche par défaut (les 20 meilleurs passages) | 18 / 22 | 18 856 |

**Avec la couche de connaissances activée, les packs de contexte ont utilisé encore 18 % de tokens en moins et ont de nouveau répondu aux 22 sur 22.** Les packs de contexte ont atteint 22 sur 22 avec des substituts fondés sur les mots à la place des modèles d'embeddings et de reranking. Dispositif : Mirabase l'a exécuté le 2026-12-02 avec une build de ce dépôt ; Claude Haiku 5.5 extrait, répond et juge ([paramètres et méthodologie](../benchmarks.md#layered-evaluation-files-knowledge-memory-context-and-handoff)). Les packs de contexte ont fait un appel par question (22 appels) sans avoir à savoir où se trouve la réponse ; lire en entier les fichiers pertinents a atteint les mêmes 22 sur 22 (6 717 tokens) en 52 appels, et seulement pour un agent qui sait à l'avance quels fichiers ouvrir.

### Quelle est l'exactitude de Mirabase sur LoCoMo par rapport à MemOS et Mem0 ?

Dans le framework d'évaluation EverOS, sur 1 540 questions de LoCoMo et avec le même modèle de réponse pour tous les systèmes, Mirabase a obtenu 82,21 %, au-dessus des 80,76 % de MemOS et des 64,20 % de Mem0 que rapporte l'article EverMemOS (arXiv 2601.02163, tableau 1).

| Système (LoCoMo, 1 540 questions) | Exactitude | Exécuté par |
| --- | --- | --- |
| **Mirabase** (API v1) | 82,21 % | Mirabase, 2026-09 |
| MemOS | 80,76 % | Article EverMemOS (arXiv 2601.02163, tableau 1) |
| Mem0 | 64,20 % | Article EverMemOS (arXiv 2601.02163, tableau 1) |

Les trois ont été exécutés dans le framework d'évaluation EverOS avec le même modèle de réponse, gpt-4.1-mini, et ont été jugés par gpt-4o-mini (pour MemOS et Mem0, en faisant la moyenne avec deux autres modèles juges, comme l'indique l'article). Mirabase a obtenu son résultat avec l'API v1, la génération qui précède l'API `/v2` de ce dépôt, et devance les deux systèmes avec le même modèle de réponse ([notes méthodologiques](../benchmarks.md#locomo-everos-framework)).

<a id="faq"></a>
## Questions fréquentes

### En quoi Mirabase diffère-t-il de Mem0, Zep, Letta, Hindsight et OpenViking ?

Mirabase conserve la source en plus de la mémoire : un seul moteur Apache-2.0 réunit des fichiers versionnés, une base de connaissances, une mémoire à long terme et le Context Compiler, si bien que chaque mémoire extraite cite la version du fichier et la phrase dont elle provient, et suit le fichier quand il change. Le [comparatif de mirabase.io/compare](https://mirabase.io/compare) vérifie sept capacités de fichiers et de mémoire dans la documentation publique de chaque éditeur (2026-11-26) : accès aux fichiers par chemin, historique des versions et retour arrière, provenance des mémoires, provenance au niveau de la version et du passage, propagation des changements de la source, oubli avec annulation et permissions délimitées. Mirabase prend en charge les sept ; aucun autre système du comparatif n'en a plus de quatre entièrement documentées (OpenViking vérifié le 2026-12-22).

| Système | Capacités entièrement documentées | Face à face |
| --- | --- | --- |
| **Mirabase** | **7 / 7** | [Comparatif complet](https://mirabase.io/compare) |
| OpenViking | 4 / 7 | [Mirabase et OpenViking](https://mirabase.io/compare/openviking) |
| Hindsight | 3 / 7 | [Mirabase et Hindsight](https://mirabase.io/compare/hindsight) |
| Zep | 2 / 7 | [Mirabase et Zep](https://mirabase.io/compare/zep) |
| Letta | 1 / 7 | [Mirabase et Letta](https://mirabase.io/compare/letta) |
| Mem0 | 0 / 7 | [Mirabase et Mem0](https://mirabase.io/compare/mem0) |

Licences et contenu stocké par chaque système open source : [docs/comparison.md](../comparison.md) (en anglais).

### Puis-je apporter mes données de Mem0, Zep, Letta, Hindsight ou d'un autre système de mémoire ?

Oui : en une commande, pour Mem0, Zep, Graphiti, Letta, Hindsight, MemOS, les stores LangGraph et LangMem, Supermemory, Cognee et les exports ChatGPT ou Claude, et pour tout le reste dans un format JSON Lines documenté. `npx @mirabase/migrate <source> <export>` lit l'export présent sur votre disque, ne contacte jamais l'autre service, affiche ce qu'il va écrire et l'importe quand vous ajoutez `--apply` ; le relancer ajoute ce qui est nouveau, corrige sur place les mémoires modifiées et n'écrit rien deux fois ([comment migrer](#migrate)).

### Quels résultats Mirabase obtient-il sur les benchmarks ?

Sur 1 540 questions non adverses de [LoCoMo](#benchmarks), avec Claude Haiku pour répondre, les packs de contexte de Mirabase ont utilisé 82 % de tokens d'entrée en moins par question (5 510 au lieu de 31 299) et conservé 96 % de l'exactitude du contexte complet (82,92 % contre 86,10 %). Sur un jeu de questions mis de côté portant sur un projet synthétique, les packs de contexte de Mirabase ont répondu aux 22 questions sur 22 avec 8 829 tokens au total, là où la recherche des 20 meilleurs passages en a réussi 18 sur 22 avec 18 856. Dans le framework d'évaluation EverOS, sur 1 540 questions de LoCoMo et avec le même modèle de réponse pour tous les systèmes (gpt-4.1-mini), Mirabase a obtenu 82,21 %, au-dessus des 80,76 % de MemOS et des 64,20 % de Mem0 que rapporte l'article EverMemOS (arXiv 2601.02163, tableau 1). Paramètres et méthodologie : [Benchmarks](#benchmarks).

### Combien coûte Mirabase ?

Le moteur Mirabase est gratuit : il est open source sous Apache-2.0, et un déploiement auto-hébergé n'a ni quota de stockage ni quota d'écritures mensuelles, sauf si vous en définissez un. Mirabase Cloud propose une offre gratuite avec 1 GiB de stockage, 10 000 écritures et 10 millions de tokens de modèle par mois, et l'inscription ne demande pas de carte ([Tarifs](https://mirabase.io/pricing)).

### Puis-je auto-héberger Mirabase ?

Oui : le moteur complet se trouve dans ce dépôt sous Apache-2.0 et n'envoie aucune télémétrie d'usage. Lancez-le dans un seul conteneur, avec Docker Compose sur une machine, sur Kubernetes avec le chart Helm ou dans votre propre compte cloud à partir d'un modèle, toujours avec le même moteur ([Déploiement](#déploiement), [Auto-hébergement](../self-hosting.md)).

### Quelle est la différence entre Mirabase et Mirabase Cloud ?

Mirabase est le moteur open source ; Mirabase Cloud est le service hébergé sur [mirabase.io](https://mirabase.io) qui exécute le même moteur et la même API, si bien que votre code passe de l'un à l'autre sans modification ([Mirabase Cloud](#mirabase-cloud), [éditions](../editions.md)).

### Quels agents et frameworks fonctionnent avec Mirabase ?

Tout client MCP et tout client HTTP. `npx @mirabase/mcp install` écrit la configuration pour Claude Code, Codex, Cursor, Windsurf, VS Code, Claude Desktop et DeepSeek Harness ; il existe des SDK pour TypeScript, Python et Go, ainsi que des intégrations pour LangChain, LangGraph, LlamaIndex, CrewAI, Google ADK, Mastra, l'OpenAI Agents SDK et le Vercel AI SDK ([Intégrations](#intégrations)). · [Utiliser Mirabase avec vos outils](#which-tools-does-mirabase-work-with)

Plus de réponses : [docs/faq.md](../faq.md) · [mirabase.io/faq](https://mirabase.io/faq).

<a id="deploy"></a>
## Déploiement

**Dois-je installer une base de données ou un index vectoriel ?** Pas avec Docker, le modèle cloud ou Mirabase Cloud. Les deux configurations Docker démarrent les services dont elles ont besoin ; le modèle cloud crée une base de données gérée dans votre propre compte cloud et y conserve les vecteurs, sauf si vous ajoutez un index vectoriel ; [Mirabase Cloud](../editions.md) gère le stockage pour vous. Sur Kubernetes, vous connectez votre propre base de données.

| Déploiement | Base de données principale | Recherche vectorielle | Fichiers d'origine |
| --- | --- | --- | --- |
| [Un conteneur](#lancer-dans-un-seul-conteneur) ou [starter Compose](../../compose.quickstart.yml) | Incluse en local | Recherche dense exacte sur les vecteurs de la base de données principale, jusqu'à 50 000 fragments par périmètre par défaut ; ajoutez un index vectoriel pour les déploiements plus importants | Volume local |
| [Compose complet sur une machine](../../docker-compose.yml) | Conteneur local | Index vectoriel sur le même hôte | Stockage objet local |
| [Auto-hébergé dans votre compte cloud](../self-hosting.md#aws) | Une base de données managée créée par le modèle | La base de données principale par défaut, ou un index vectoriel existant via `VectorIndexUrl` | Stockage objet |
| [Kubernetes](../self-hosting.md#kubernetes) | À fournir | Un index vectoriel par défaut, ou la base de données principale avec les valeurs minimales | Stockage objet ou volume persistant |

En production, utilisez la pile sur une seule machine : le moteur avec sa base de données, son index vectoriel et son stockage d'objets, configurés par un script. Si le starter tourne, arrêtez-le d'abord (`docker compose -f compose.quickstart.yml down` dans son répertoire conserve ses données) : les deux utilisent le port 4010. Depuis un clone, ou depuis le répertoire `mirabase` que vous avez déjà (sautez alors la première ligne) :

```bash
git clone --branch v0.12.0 --depth 1 https://github.com/mirabase/mirabase.git && cd mirabase
./scripts/self-host.sh up
./scripts/self-host.sh models
eval "$(./scripts/self-host.sh client-env)"
mirabase web --open
```

1. `./scripts/self-host.sh up` génère les secrets, démarre la pile et enregistre la clé racine. Le premier démarrage télécharge l'image du moteur et un modèle d'embeddings de 610 Mio. Pour un domaine avec HTTPS automatique, mettez `MIRABASE_DOMAIN` dans `.env` avant ce premier `up` (voir Production plus bas).
2. `./scripts/self-host.sh models` configure un modèle pour les mémoires et les réponses : exportez d'abord une clé de fournisseur (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, …) ou lancez Ollama. Il demande avant de modifier quoi que ce soit ; la recherche par le sens fonctionne sans.
3. `eval "$(./scripts/self-host.sh client-env)"` charge l'adresse de l'API et la clé racine dans ce shell, pour la CLI et les SDK. La clé racine peut tout faire : administrez Mirabase depuis ce shell et donnez à chaque agent sa propre clé (voir Production plus bas).
4. `mirabase web --open` sert la console sur `http://127.0.0.1:4011` sur la machine où vous le lancez et l'ouvre dans le navigateur : les fichiers et leurs versions, les mémoires et leurs sources, ce qu'un agent reçoit pour une question, les agents connectés avec leurs Spaces, les clés, les membres et la file de traitement. Installez d'abord la CLI : `brew tap mirabase/tap && brew trust --tap mirabase/tap && brew install mirabase/tap/mirabase` ou `npm install -g @mirabase/cli`. Si le moteur tourne sur un serveur, lancez-le sur votre propre ordinateur avec l'adresse de l'API du serveur et une clé.

Vous voulez d'abord évaluer en local ? Le starter de [Démarrage rapide](#démarrage-rapide) démarre en une commande. `./scripts/self-host.sh doctor` vérifie à tout moment les prérequis, les conteneurs et les modèles ([Auto-hébergement](../self-hosting.md#docker-compose-one-machine)).

<details><summary>Production : domaine avec TLS, clés, sauvegardes et mises à jour</summary>

- **Un domaine avec certificats automatiques :** faites pointer le nom vers cette machine, ouvrez les ports 80 et 443 et mettez `MIRABASE_DOMAIN` dans `.env` avant le premier `up` ; un proxy fourni obtient les certificats ([comment](../self-hosting.md#docker-compose-one-machine)).
- **Une clé par agent :** ne donnez jamais la clé racine à un agent ; émettez pour chacun une clé limitée à ses Spaces ([docs/mcp.md](../mcp.md#give-the-agent-its-own-key), [Clés](../self-hosting.md#keys)).
- **Sauvegardes et mises à jour :** `./scripts/self-host.sh backup` et `restore` (pour le starter et la pile sur une machine ; sur Kubernetes, `./scripts/self-host-k8s.sh` ; sur AWS, `./scripts/self-host-aws.sh`) ; pour mettre à jour, sauvegardez, mettez à jour la copie de travail et exécutez `docker compose up -d --wait` ([Sauvegardes](../self-hosting.md#backups), [Mises à jour](../self-hosting.md#upgrading)).
- **Dimensionnement et mise à l'échelle :** [Dimensionnement](../self-hosting.md#sizing), [Mise à l'échelle](../self-hosting.md#scaling).

</details>

<details><summary>Comparer les quatre options de déploiement : starter, une machine, Kubernetes, votre compte cloud</summary>

Les quatre options de déploiement utilisent la même image et les mêmes migrations, et ne diffèrent que par les pilotes et le nombre de réplicas. Sur une seule machine, `./scripts/self-host.sh up` installe et démarre la pile Docker Compose complète en une commande. Les fichiers Compose, le chart Helm et le modèle cloud démarrent par défaut l'image publiée du moteur ; vous pouvez aussi exécuter une image [construite depuis cette copie](../self-hosting.md#build-the-image).

| | Starter | Une machine | Kubernetes | Votre compte cloud |
|---|---|---|---|---|
| Pour | Essayer et développer | La production sur une machine pour une équipe ou un outil interne | Une entreprise dotée d'une équipe plateforme | Une équipe qui veut son propre compte cloud |
| Exécute | Moteur, base de données et un petit modèle d'embeddings ; originaux sur un volume local ; recherche dans la base de données | Moteur, base de données, index vectoriel, stockage objet, proxy TLS facultatif | Réplicas d'API et de workers ; votre base de données et votre stockage managés | Services de conteneurs managés, une base de données managée, un stockage objet, un équilibreur de charge |
| Démarrage | [Une commande, ou trois depuis un clone](#démarrage-rapide) | [`./scripts/self-host.sh up`](../self-hosting.md#docker-compose-one-machine) (ou étape par étape : `init`, `docker compose up -d --wait`, puis `docker compose run --rm -T bootstrap`) | [Deux Secrets, puis `helm install`](../self-hosting.md#kubernetes) | [Déployer la pile, puis trois tâches ponctuelles](../self-hosting.md#aws) |
| Modèles | Un petit modèle d'embeddings local ; le modèle de réponse que vous choisissez avec `./scripts/setup-models.sh` | Un petit modèle d'embeddings local ; un modèle de chat que vous ajoutez avec `./scripts/self-host.sh models` | Les endpoints que vous indiquez dans `config` pour la recherche sémantique et les mémoires, ou le modèle d'embeddings fourni avec le chart (`embeddings.enabled=true`) pour la recherche sémantique ; la recherche par mots fonctionne avant cela | Les endpoints que vous indiquez comme paramètres de la pile pour la recherche sémantique et les mémoires ; la recherche par mots fonctionne avant cela |
| Échelle | Un processus ; recherche dense exacte jusqu'à 50 000 fragments par périmètre de recherche par défaut, et l'index vectoriel de la pile sur une machine pour les périmètres plus grands | Une machine ; ajoutez des processus workers quand la charge augmente | L'API et les workers passent à l'échelle indépendamment | L'API et les workers passent à l'échelle indépendamment, comme sur Kubernetes ; définissez `VectorIndexUrl` pour les périmètres de recherche de plus de 50 000 fragments |
| Guide | [Starter](../self-hosting.md#starter) | [Docker Compose](../self-hosting.md#docker-compose-one-machine) | [Kubernetes](../self-hosting.md#kubernetes) | [Votre compte cloud](../self-hosting.md#aws) |

</details>

<details><summary>Plateformes prises en charge</summary>

| Plateforme | Starter et Compose | Notes |
|---|---|---|
| macOS, Apple Silicon et Intel | Oui | Docker Desktop, OrbStack ou Colima. La CLI s'installe avec Homebrew ou npm et est compilée pour les deux architectures. Le starter et Compose sont testés sur Apple Silicon |
| Linux x86-64 et arm64 | Oui | Images multi-architectures du moteur signées (amd64 et arm64), avec SBOM. La CI exécute le démarrage rapide sur x86-64 à chaque modification, et sur x86-64 et arm64 à chaque version |
| Windows 11 | Via WSL 2 | Pris en charge via WSL 2 avec l'intégration Docker Desktop (ou PowerShell pour le starter : [docs/configuration.md](../configuration.md#windows-without-wsl)) |
| Kubernetes 1.28 ou ultérieur | Chart Helm | Chart Helm officiel, publié comme artefact OCI à chaque version. À chaque modification du chart, la CI l'installe sur un cluster Kubernetes, ouvre un tenant, écrit, recherche et le met à jour, et valide les manifestes avec les schémas de Kubernetes 1.28. Le chart est aussi vérifié sur un cluster réel |

</details>

## Mirabase Cloud

Mirabase Cloud exécute le même moteur et la même API en tant que service hébergé sur [mirabase.io](https://mirabase.io). Connectez-vous sur [console.mirabase.io](https://console.mirabase.io) avec GitHub ou avec un code reçu par e-mail, et créez une clé API ; l'API se trouve à l'adresse `https://api.mirabase.io`, et les clients MCP se connectent à `https://api.mirabase.io/mcp`.

**Combien coûte Mirabase Cloud ?** L'offre gratuite comprend 1 GiB de stockage, 10 000 écritures et 10 millions de tokens de modèle par mois, et l'inscription ne demande pas de carte : [Tarifs](https://mirabase.io/pricing).

<details><summary>Adresse par défaut, télémétrie et migration des données</summary>

- Les SDK, la CLI et l'installateur MCP se connectent à `https://api.mirabase.io` sauf si vous indiquez une autre adresse.
- **Aucun quota en auto-hébergement.** Un déploiement auto-hébergé n'a ni quota de stockage ni quota d'écritures mensuelles, sauf si vous en définissez un, et le moteur n'envoie aucune télémétrie d'usage. [docs/editions.md](../editions.md) décrit les différences entre l'auto-hébergement et le service hébergé.
- Le code passe de l'un à l'autre sans modification. La dernière version de chaque fichier passe par un export et un import de Space, et la destination en reconstruit les mémoires avec ses propres modèles ([ce qui est transféré et ce qui reste](../editions.md#moving-data-between-deployments)).

</details>

<a id="integrations"></a>
## Intégrations

**Quels outils et frameworks se connectent à Mirabase ?** Les agents de code se connectent via MCP, les applications utilisent le SDK TypeScript, Python ou Go, la CLI monte et synchronise un Space, et des adaptateurs couvrent les frameworks d'agents en TypeScript et en Python.

<details><summary>Clients, SDK, frameworks et exemples</summary>

| Catégorie | Inclus |
|---|---|
| Clients d'agents | Serveur MCP sur `/mcp` ; configurations et installateur pour Claude Code, Codex, Cursor, Windsurf, VS Code, Claude Desktop et DeepSeek Harness (depuis la 0.11.5) ([integrations/mcp](../../integrations/mcp/)) ; plugin d'agent avec skills et hooks ([mirabase/skills](https://github.com/mirabase/skills)) |
| SDK | TypeScript (`@mirabase/sdk`), Python (`mirabase`), Go et une CLI Go qui monte et synchronise un Space ([docs/sdks.md](../sdks.md#cli)) |
| Frameworks TypeScript | Vercel AI SDK, LangChain.js, LangGraph.js, OpenAI Agents SDK, Mastra |
| Frameworks Python | LangChain, LangGraph, LlamaIndex, OpenAI Agents SDK, CrewAI, Google ADK |
| Exemples | Discussion avec vos fichiers, revue de branche, mémoire par utilisateur, assistant de recherche, mémoire pour un agent de code ([exemples](../../examples/README.md)) |

Voir [docs/sdks.md](../sdks.md) pour compiler les SDK et la CLI depuis ce dépôt cloné, et [integrations/README.md](../../integrations/README.md) pour les adaptateurs de frameworks.

</details>

<details><summary>Installer la CLI</summary>

La CLI `mirabase` monte et synchronise un Space, et `mirabase web` sert la console sur votre machine ([docs/sdks.md](../sdks.md#cli)). `mirabase sync` et un montage écrivent sur une branche pour relecture : fusionnez-la avec `mirabase branch merge` pour publier les changements sur main et dans sa recherche. Installez la CLI avec Homebrew ou npm, sous macOS et Linux :

```bash
brew tap mirabase/tap && brew trust --tap mirabase/tap && brew install mirabase/tap/mirabase
npm install -g @mirabase/cli
```

Vous pouvez aussi télécharger l'archive correspondant à votre plateforme depuis la [page des versions sur GitHub](https://github.com/mirabase/mirabase/releases).

</details>

## Étendre Mirabase

Étendez Mirabase par l'API, le serveur MCP, les skills, le flux de changements et les webhooks, ou un plugin : fournisseur de modèles, analyseur de fichiers ou hook de traitement. Pour travailler sur le code lui-même, ou ajouter une skill, un fournisseur de modèles, un outil MCP, un analyseur de fichiers ou un hook de traitement, commencez par [docs/develop.md](../develop.md).

<details><summary>Points d'extension et recettes</summary>

Mirabase s'étend via l'API HTTP (`/v2`, décrite par `GET /v2/openapi.yaml` et, pour les agents, `GET /llms.txt`), le serveur MCP (`/mcp`, avec des ensembles d'outils et une surface réduite sur `/mcp/lean`), des skills stockées dans un Space, le plugin Claude Code ([mirabase/skills](https://github.com/mirabase/skills), configuré dans [docs/mcp.md](../mcp.md#claude-code)), le flux de changements et les webhooks, des plugins de fournisseurs de modèles ([docs/providers.md](../providers.md)), et des plugins qui ajoutent des analyseurs de fichiers et des hooks de traitement. [docs/architecture.md](../architecture.md#extending-mirabase) contient les recettes, les interfaces prises en charge et leurs limites.

</details>

## Feuille de route et demandes de fonctionnalités

La [Vue d'ensemble de l'ingénierie](https://mirabase.io/roadmap/overview) relie chaque composant à son code, à son guide et à ce qui est prévu pour lui. Dites-nous quoi construire ensuite. La feuille de route publique sur [mirabase.io/roadmap](https://mirabase.io/roadmap) montre ce qui est en cours et ce qui est prévu. Votez pour une idée ou proposez-en une dans [Discussions > Ideas](https://github.com/mirabase/mirabase/discussions/categories/ideas). [docs/roadmap.md](../roadmap.md) liste les orientations déjà décidées.

<details><summary>Demander une fonctionnalité ou proposer un changement</summary>

- **Demander une fonctionnalité :** ouvrez une [demande de fonctionnalité](https://github.com/mirabase/mirabase/issues/new?template=feature_request.yml). Décrivez d'abord le problème que vous cherchez à résoudre, puis ce que vous aimeriez que Mirabase fasse.
- **Encore une question ouverte ?** Lancez une discussion dans [Ideas](https://github.com/mirabase/mirabase/discussions/categories/ideas).
- Les changements de l'API publique ou du modèle de données passent par le processus `rfc` décrit dans [GOVERNANCE.md](../../.github/GOVERNANCE.md).

</details>

## Contribuer

Tout le monde peut ouvrir une issue, sans demander au préalable : [signaler un bug](https://github.com/mirabase/mirabase/issues/new?template=bug_report.yml), [demander une fonctionnalité](https://github.com/mirabase/mirabase/issues/new?template=feature_request.yml), [demander la connexion d'un outil](https://github.com/mirabase/mirabase/issues/new?template=integration_request.yml), [partager un cas d'usage](https://github.com/mirabase/mirabase/issues/new?template=use_case.yml), [signaler une documentation peu claire](https://github.com/mirabase/mirabase/issues/new?template=documentation.yml) ou [ouvrir une issue vierge](https://github.com/mirabase/mirabase/issues/new?template=BLANK_ISSUE).

Les pull requests sont les bienvenues : choisissez une tâche dans [Start here](https://github.com/mirabase/mirabase/issues/151) ou apportez votre propre correctif. Les étapes sont dans [CONTRIBUTING.md](../../CONTRIBUTING.md).

<details><summary>Comment les contributions sont revues, et par où commencer</summary>

Chaque pull request approuvée arrive sur `main` dans un commit qui vous crédite par une ligne `Co-authored-by`, et les notes de la version suivante vous citent ; la pull request reçoit ensuite le label `landed` et est fermée avec un lien vers ce commit ([comment elle arrive sur main](../../CONTRIBUTING.md#how-approved-pull-requests-reach-main-for-now)). Lisez [CONTRIBUTING.md](../../CONTRIBUTING.md) pour savoir [où l'aide est la plus attendue](../../CONTRIBUTING.md#where-help-is-most-wanted), ce que nous n'acceptons pas, l'installation, les tests à lancer et la relecture des changements ; [triage.md](../community/triage.md) indique sous quel délai les issues et les pull requests reçoivent une réponse. Si vous utilisez Claude Code ou Codex, il lit [AGENTS.md](../../AGENTS.md) : dites-lui ce que vous voulez construire, et il part de la structure, des commandes et des règles de ce dépôt.

</details>

## Communauté

- Questions, idées et retours d'expérience : [Discussions](https://github.com/mirabase/mirabase/discussions)
- Bugs et demandes de fonctionnalités : [Issues](https://github.com/mirabase/mirabase/issues)
- Signalements de sécurité : [SECURITY.md](../../SECURITY.md), jamais dans une issue publique ; ce que le contenu stocké peut faire à un agent : [docs/security-model.md](../security-model.md)
- Jetons de design, composants et guide de style de mirabase.io et de la console : [mirabase/design-system](https://github.com/mirabase/design-system)
- Contribuer : [CONTRIBUTING.md](../../CONTRIBUTING.md) · [Code de conduite](../../.github/CODE_OF_CONDUCT.md) · [Gouvernance](../../.github/GOVERNANCE.md)
- Ajoutez une étoile au dépôt pour aider davantage de développeurs à trouver Mirabase

<a href="https://star-history.com/#mirabase/mirabase&Date">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=mirabase/mirabase&type=Date&theme=dark">
    <img alt="Historique des étoiles de mirabase/mirabase : étoiles GitHub au fil du temps" src="https://api.star-history.com/svg?repos=mirabase/mirabase&type=Date" width="600">
  </picture>
</a>

## Licence

[Apache License 2.0](../../LICENSE). Voir aussi [NOTICE](../../NOTICE). La licence ne couvre pas le nom ni le logo Mirabase : voir [TRADEMARKS.md](../../.github/TRADEMARKS.md).
