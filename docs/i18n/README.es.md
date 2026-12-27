<p align="center"><a href="https://github.com/mirabase/mirabase/blob/main/docs/assets/films/mirabase.mp4"><img src="../assets/films/mirabase.gif" alt="Mirabase: Better context, smarter AI. Many agents. One memory." width="820"></a></p>

**Mirabase es un sistema de contexto de código abierto para agentes de IA: todo lo que necesitas para dar mejor contexto a tus agentes.** Su Context Compiler convierte archivos versionados, conocimiento buscable y memoria a largo plazo en un único paquete de contexto con citas por tarea, dentro de un presupuesto de tokens y coherente en toda tu red de agentes. Claude Code, Codex, Cursor y cualquier otro cliente MCP comparten un Space, y las aplicaciones acceden a él mediante la API REST o los SDK de TypeScript, Python y Go, cada uno con sus propios permisos. Mirabase tiene licencia Apache-2.0: alójalo tú mismo o usa [Mirabase Cloud](https://mirabase.io), que ejecuta el mismo motor y la misma API.

Claude Code cambia la fecha de lanzamiento del viernes al lunes en `launch.md`. Una vez que Mirabase indexa el cambio, pregúntale a Codex en un chat nuevo cuándo es el lanzamiento. Codex puede responder **«el lunes»** y citar la versión exacta del archivo sin leer el chat anterior. [Prueba el relevo entre agentes con Docker Compose](../mcp.md#pick-up-the-starter-demo).

**Un 82 % menos de tokens de entrada, con el 96 % de la exactitud del contexto completo.** En 1 540 preguntas no adversarias de [LoCoMo](#benchmarks) respondidas por Claude Haiku, los paquetes de contexto de Mirabase usaron un 82 % menos de tokens de entrada por pregunta (5 510 en lugar de 31 299) y mantuvieron el 96 % de la exactitud del contexto completo (82,92 % frente a 86,10 %). En un conjunto de reserva sobre un proyecto sintético, los paquetes de contexto de Mirabase respondieron las 22 preguntas de 22 con 8 829 tokens en total, mientras que la búsqueda de los 20 mejores pasajes respondió 18 de 22 con 18 856. En el marco de evaluación EverOS, sobre 1 540 preguntas de LoCoMo y con el mismo modelo de respuesta para todos los sistemas (gpt-4.1-mini), Mirabase obtuvo un 82,21 %, por encima del 80,76 % de MemOS y del 64,20 % de Mem0 que recoge el artículo de EverMemOS (arXiv 2601.02163, tabla 1).

[Ejecútalo en local](#ejecútalo-en-un-solo-contenedor) · [Conecta un agente](#conecta-tu-agente-o-tu-código) · [Autoaloja Mirabase](#despliegue) · [Consulta los benchmarks](../benchmarks.md)

<p align="center"><img alt="El grafo de memorias de la consola de Mirabase: primero el mapa completo; luego el puntero pasa a la memoria 'The Tern launch is on March 18.' y se iluminan sus tres archivos fuente, la vista se amplía en torno a esa memoria, se abre su tarjeta con esas fuentes y la vista se aleja de nuevo hasta el mapa completo." src="../assets/films/console-graph.gif" width="820"></p>
<p align="center"><sub><strong>Rastrea la memoria de un agente hasta sus fuentes.</strong> Selecciona una memoria en el grafo interactivo de la consola (<code>mirabase web</code>) para ver los archivos que la respaldan; cada memoria extraída cita su versión y su frase de origen.</sub></p>

<!-- badges:start -->
<p align="center">
  <a href="https://github.com/mirabase/mirabase/releases/latest"><img src="https://img.shields.io/github/v/release/mirabase/mirabase" alt="Última versión"></a>
  <a href="https://github.com/mirabase/mirabase/actions/workflows/ci.yml"><img src="https://github.com/mirabase/mirabase/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI · main"></a>
  <a href="https://github.com/mirabase/mirabase/actions/workflows/codeql.yml"><img src="https://github.com/mirabase/mirabase/actions/workflows/codeql.yml/badge.svg?branch=main" alt="CodeQL · main"></a>
  <a href="https://scorecard.dev/viewer/?uri=github.com/mirabase/mirabase"><img src="https://api.scorecard.dev/projects/github.com/mirabase/mirabase/badge" alt="OpenSSF Scorecard"></a>
  <a href="https://github.com/mirabase/mirabase/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-blue.svg" alt="Apache-2.0"></a>
  <a href="https://github.com/mirabase/mirabase"><img src="https://img.shields.io/github/stars/mirabase/mirabase" alt="GitHub stars"></a>
</p>

<details><summary>Paquetes, integraciones, verificación de versiones y comunidad</summary>

<p align="center">
  <strong>CLI, SDK y API</strong><br>
  <a href="https://www.npmjs.com/package/@mirabase/cli"><img src="https://img.shields.io/npm/v/@mirabase/cli?label=npm%20CLI" alt="npm @mirabase/cli"></a>
  <a href="https://github.com/mirabase/homebrew-tap"><img src="https://img.shields.io/badge/Homebrew-CLI-FBB040.svg" alt="Homebrew mirabase/tap/mirabase"></a>
  <a href="https://www.npmjs.com/package/@mirabase/sdk"><img src="https://img.shields.io/npm/v/@mirabase/sdk?label=npm%20SDK" alt="npm @mirabase/sdk"></a>
  <a href="https://pypi.org/project/mirabase/"><img src="https://img.shields.io/pypi/v/mirabase?label=PyPI%20SDK" alt="PyPI mirabase"></a>
  <a href="https://pkg.go.dev/github.com/mirabase/mirabase/sdk-go"><img src="https://pkg.go.dev/badge/github.com/mirabase/mirabase/sdk-go.svg" alt="SDK de Go de Mirabase"></a>
  <a href="https://github.com/mirabase/mirabase/blob/main/schema/tsp-output/developer/openapi.public.yaml"><img src="https://img.shields.io/badge/OpenAPI-3.1-6BA539.svg" alt="OpenAPI 3.1"></a>
</p>

<p align="center">
  <strong>Descargas de paquetes e imágenes</strong><br>
  <a href="https://www.npmjs.com/package/@mirabase/cli"><img src="https://img.shields.io/npm/dm/@mirabase/cli?label=npm%20CLI" alt="npm @mirabase/cli downloads per month"></a>
  <a href="https://www.npmjs.com/package/@mirabase/sdk"><img src="https://img.shields.io/npm/dm/@mirabase/sdk?label=npm%20SDK" alt="npm @mirabase/sdk downloads per month"></a>
  <a href="https://pypi.org/project/mirabase/"><img src="https://img.shields.io/pypi/dm/mirabase?label=PyPI%20SDK" alt="PyPI mirabase downloads per month"></a>
  <a href="https://github.com/mirabase/mirabase/releases"><img src="https://img.shields.io/github/downloads/mirabase/mirabase/total?label=GitHub%20releases" alt="GitHub release asset downloads"></a>
  <a href="https://hub.docker.com/r/mirabase/mirabase-engine"><img src="https://img.shields.io/docker/pulls/mirabase/mirabase-engine?label=Docker%20Hub" alt="Docker Hub pulls · mirabase/mirabase-engine"></a>
</p>

<p align="center">
  <strong>Despliegue y verificación de versiones</strong><br>
  <a href="https://github.com/mirabase/mirabase/pkgs/container/mirabase-engine"><img src="https://img.shields.io/badge/GHCR-engine-2563EB.svg" alt="Imagen del motor de Mirabase"></a>
  <a href="https://github.com/mirabase/mirabase/pkgs/container/charts%2Fmirabase"><img src="https://img.shields.io/badge/Helm-OCI%20chart-0F1689.svg" alt="Chart de Helm de Mirabase"></a>
  <a href="https://github.com/mirabase/mirabase/blob/main/docs/self-hosting.md#verify-a-release"><img src="https://img.shields.io/badge/Sigstore-verify-246BCE.svg" alt="Verificar las firmas de la versión"></a>
  <a href="https://www.npmjs.com/package/@mirabase/migrate"><img src="https://img.shields.io/npm/v/@mirabase/migrate?label=npm%20migrate" alt="npm @mirabase/migrate"></a>
</p>

<p align="center">
  <strong>Integraciones de TypeScript en npm</strong><br>
  <a href="https://www.npmjs.com/package/@mirabase/langchain"><img src="https://img.shields.io/npm/v/@mirabase/langchain?label=LangChain" alt="npm @mirabase/langchain"></a>
  <a href="https://www.npmjs.com/package/@mirabase/langgraph"><img src="https://img.shields.io/npm/v/@mirabase/langgraph?label=LangGraph" alt="npm @mirabase/langgraph"></a>
  <a href="https://www.npmjs.com/package/@mirabase/mastra"><img src="https://img.shields.io/npm/v/@mirabase/mastra?label=Mastra" alt="npm @mirabase/mastra"></a>
  <a href="https://www.npmjs.com/package/@mirabase/openai-agents"><img src="https://img.shields.io/npm/v/@mirabase/openai-agents?label=OpenAI%20Agents" alt="npm @mirabase/openai-agents"></a>
  <a href="https://www.npmjs.com/package/@mirabase/vercel-ai"><img src="https://img.shields.io/npm/v/@mirabase/vercel-ai?label=Vercel%20AI%20SDK" alt="npm @mirabase/vercel-ai"></a>
</p>

<p align="center">
  <strong>Integraciones de Python en PyPI</strong><br>
  <a href="https://pypi.org/project/mirabase-langchain/"><img src="https://img.shields.io/pypi/v/mirabase-langchain?label=LangChain" alt="PyPI mirabase-langchain"></a>
  <a href="https://pypi.org/project/mirabase-langgraph/"><img src="https://img.shields.io/pypi/v/mirabase-langgraph?label=LangGraph" alt="PyPI mirabase-langgraph"></a>
  <a href="https://pypi.org/project/mirabase-crewai/"><img src="https://img.shields.io/pypi/v/mirabase-crewai?label=CrewAI" alt="PyPI mirabase-crewai"></a>
  <a href="https://pypi.org/project/mirabase-llamaindex/"><img src="https://img.shields.io/pypi/v/mirabase-llamaindex?label=LlamaIndex" alt="PyPI mirabase-llamaindex"></a>
  <a href="https://pypi.org/project/mirabase-openai-agents/"><img src="https://img.shields.io/pypi/v/mirabase-openai-agents?label=OpenAI%20Agents" alt="PyPI mirabase-openai-agents"></a>
</p>

<p align="center">
  <strong>Servidores MCP y herramientas para agentes</strong><br>
  <a href="https://www.npmjs.com/package/@mirabase/mcp"><img src="https://img.shields.io/npm/v/@mirabase/mcp?label=npm%20MCP" alt="npm @mirabase/mcp"></a>
  <a href="https://github.com/mirabase/mirabase/blob/main/server.json"><img src="https://img.shields.io/badge/MCP-server.json-30363D.svg" alt="Servidor MCP de Mirabase"></a>
  <a href="https://github.com/mirabase/skills"><img src="https://img.shields.io/badge/agent%20skills-mirabase%2Fskills-111111.svg" alt="Agent skills: mirabase/skills"></a>
  <a href="https://glama.ai/mcp/servers/mirabase/mirabase"><img src="https://glama.ai/mcp/servers/mirabase/mirabase/badges/score.svg" alt="Mirabase MCP server – quality and maintenance score on Glama"></a>
  <a href="https://mcptry.com/servers/io.github.mirabase/mirabase"><img src="https://mcptry.com/badge/io.github.mirabase/mirabase" alt="mcptry"></a>
  <a href="https://www.tensorblock.co/mcp/servers/github-mirabase-mirabase-9d96dd51"><img src="https://mcp-index.tensorblock.co/v1/servers/github-mirabase-mirabase-9d96dd51/badge.svg" alt="TensorBlock MCP Index"></a>
</p>

<p align="center">
  <strong>Conectar con Mirabase Cloud</strong><br>
  <a href="https://cursor.com/en/install-mcp?name=mirabase&amp;config=eyJ1cmwiOiJodHRwczovL2FwaS5taXJhYmFzZS5pby9tY3AifQ=="><img src="https://cursor.com/deeplink/mcp-install-dark.svg" alt="Añadir Mirabase a Cursor"></a>
  <a href="https://insiders.vscode.dev/redirect/mcp/install?name=mirabase&amp;config=%7B%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A//api.mirabase.io/mcp%22%7D"><img src="https://img.shields.io/badge/VS_Code-Install_MCP_server-0098FF?logo=visualstudiocode&amp;logoColor=white" alt="Instalar Mirabase en VS Code"></a>
</p>

<p align="center">
  <strong>Compilaciones y contribuciones</strong><br>
  <a href="https://github.com/mirabase/mirabase/actions/workflows/image-cold-build.yml"><img src="https://github.com/mirabase/mirabase/actions/workflows/image-cold-build.yml/badge.svg?branch=main" alt="Image cold build · main"></a>
  <a href="https://github.com/mirabase/mirabase/actions/workflows/helm-kind.yml"><img src="https://github.com/mirabase/mirabase/actions/workflows/helm-kind.yml/badge.svg?branch=main" alt="Helm chart on kind · main"></a>
  <a href="https://github.com/mirabase/mirabase/actions/workflows/homebrew-verify.yml"><img src="https://github.com/mirabase/mirabase/actions/workflows/homebrew-verify.yml/badge.svg?branch=main" alt="Homebrew · main"></a>
  <a href="https://github.com/mirabase/mirabase/actions/workflows/dco.yml"><img src="https://github.com/mirabase/mirabase/actions/workflows/dco.yml/badge.svg?event=pull_request" alt="DCO · pull requests"></a>
  <a href="https://github.com/mirabase/mirabase/blob/main/CONTRIBUTING.md#commits"><img src="https://img.shields.io/badge/DCO-git%20commit%20--s-238636.svg" alt="Developer Certificate of Origin · git commit -s"></a>
</p>

<p align="center">
  <strong>Comunidad</strong><br>
  <a href="https://github.com/mirabase/mirabase/graphs/contributors"><img src="https://img.shields.io/github/contributors/mirabase/mirabase" alt="Colaboradores"></a>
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

<p align="center"><a href="https://mirabase.io/es">Sitio web</a> · <a href="https://mirabase.io/developers">Documentación</a> · <a href="https://mirabase.io/compare">Comparativa</a> · <a href="https://mirabase.io/pricing">Precios</a> · <a href="https://mirabase.io/roadmap">Hoja de ruta</a> · <a href="https://mirabase.io/roadmap/overview">Visión general de ingeniería</a></p>

## ¿Qué es Mirabase?

Mirabase es un sistema de contexto de código abierto para agentes de IA, con licencia Apache-2.0: un solo motor mantiene un sistema de archivos versionado, una base de conocimiento y memoria a largo plazo sobre los mismos datos, y su Context Compiler devuelve un paquete de contexto con citas por tarea dentro de un presupuesto de tokens. Autoalójalo o usa Mirabase Cloud, el servicio alojado en [mirabase.io](https://mirabase.io/es) con el mismo motor y la misma API. [Documentación](https://mirabase.io/developers) · [Comparativa](https://mirabase.io/compare) · [Precios](https://mirabase.io/pricing) · [Preguntas frecuentes](#preguntas-frecuentes)

**¿Cómo se mantienen sincronizados los agentes cuando cambia un archivo?** Supón que tu equipo cambia la fecha de lanzamiento en `launch.md` de viernes a lunes. El siguiente agente encuentra el lunes en la versión actual, revisa el diff y llama a `POST /v2/retrieval/context` para obtener pasajes con citas dentro de un presupuesto de tokens. Con un modelo de lenguaje conectado, Mirabase extrae memorias en segundo plano, cada una vinculada a la versión y la frase de origen, y las actualiza cuando cambia el archivo.

**Una sola capa de contexto, vinculada a la fuente.** Mirabase construye archivos, conocimiento y memoria sobre los mismos datos, y, una vez conectado un modelo de lenguaje, las memorias se actualizan en segundo plano cada vez que cambian los archivos, de modo que Claude Code, Codex y cualquier otro cliente MCP leen y escriben en el mismo Space. Cuando cambias de agente o pasas el trabajo a otro, el siguiente empieza con los mismos archivos, conocimiento y memoria. Sin esa capa, los archivos, los índices de búsqueda, los almacenes de memoria y las notas de cada agente se guardan por separado: cuando cambia un archivo fuente, las memorias creadas a partir de él no se actualizan, y los agentes de la misma red actúan con hechos distintos.

- **Sistema de archivos.** Cada cambio crea una versión inmutable que los agentes pueden comparar y revertir, en main o en una rama; los archivos y las conversaciones llegan mediante REST o MCP.
- **Base de conocimiento.** El texto escrito en main se puede buscar por sus palabras desde la siguiente petición; después, los workers analizan e indexan cada versión de archivo, tablas incluidas, para la búsqueda de texto completo y semántica.
- **Memoria a largo plazo.** Cada memoria extraída de archivos y conversaciones cita su versión y su frase de origen y sigue al archivo cuando cambia; los hechos superados quedan en el historial. Las memorias que escribes directamente también pueden llevar fuentes.
- **Context Compiler.** Una sola llamada devuelve los pasajes con citas y las memorias que necesita una tarea dentro de su presupuesto de tokens: en 1 540 preguntas de LoCoMo, un 82 % menos de tokens de entrada que el contexto completo, con el 96 % de su exactitud ([Benchmarks](#benchmarks)).

**¿Cómo se compara Mirabase con otros sistemas de memoria?** En las siete capacidades de archivos y memoria que [mirabase.io/compare](https://mirabase.io/compare) contrasta con la documentación pública de cada proveedor, Mirabase admite las siete; la documentación de OpenViking describe cuatro por completo, la de Hindsight tres, la de Zep dos, la de Letta una y la de Mem0 ninguna ([Preguntas frecuentes](#faq)).

<img alt="Vídeo: entre 'Memory and' y 'for agents.' aparece una palabra en azul que pasa por files, versions, branches, permissions, Spaces y knowledge, hasta quedarse en more. Después, el diagrama de arquitectura se ilumina parte por parte bajo cuatro títulos: Files first (Sistema de archivos), Indexed history (Base de conocimiento), Cited memory (Memoria a largo plazo) y Compiled to fit (Context Compiler). Una flecha de vuelta a 'Your agent or app' indica que el compilador devuelve un paquete de contexto por tarea dentro de un presupuesto de tokens, con cada elemento citado. Termina con 'Optimal context for your agents.' y mirabase.io." src="../assets/films/00-layers-compiler.gif" width="820">

<a id="which-tools-does-mirabase-work-with"></a>
## ¿Con qué herramientas funciona Mirabase?

Mirabase se conecta a los agentes, las aplicaciones de chat, los espacios de trabajo y los frameworks que ya usas. Cada uno se conecta por MCP, la CLI o un paquete de SDK, y todos pueden trabajar sobre el mismo Space de archivos, conocimiento y memoria.

| Herramienta | Qué hace Mirabase | Configuración |
| --- | --- | --- |
| Claude Code, Codex, Cursor, Windsurf, VS Code, Claude Desktop, DeepSeek Harness | Da a cada agente conectado herramientas MCP para archivos, búsqueda, memoria y paquetes de contexto | `npx @mirabase/mcp install` ([todos los clientes](../mcp.md#all-clients-on-this-machine)) |
| Gemini CLI, goose | Da al agente herramientas MCP para archivos, búsqueda, memoria y paquetes de contexto | Pega la configuración: [Gemini CLI](../../integrations/mcp/hosts/gemini-cli/README.md) · [goose](../../integrations/mcp/hosts/goose/README.md) |
| Claude, ChatGPT | Lleva tu Space de Mirabase Cloud al chat mediante un conector en el que inicias sesión | Añade `https://api.mirabase.io/mcp` como conector ([aplicaciones de chat alojadas](../mcp.md#hosted-chat-apps)) |
| Orca | Da a los agentes que Orca ejecuta en un host un servidor de Mirabase compartido | Servidor personalizado con la dirección `/mcp` y una cabecera `Authorization` ([Orca](../mcp.md#orca)) |
| Multica | Conecta cada agente de Multica con su propia clave, para que sus escrituras lleven su propio nombre | La pestaña MCP del agente ([Multica](../mcp.md#multica)) |
| Obsidian | Importa las notas, los adjuntos y los lienzos de tu bóveda como archivos versionados en los que buscan los agentes | `mirabase sync <vault> --space <id> --once` y después fusiona la rama que muestra ([Obsidian](../sdks.md#import-an-obsidian-vault)) |
| Claude Code y Codex en varios worktrees de git | Coordina sesiones en paralelo con traspasos, concesiones de edición de archivos y una clave por rol | `/mirabase:team-init` en Claude Code y después `/mirabase:team-assign` para cada worktree adicional, con `--codex` para Codex ([mirabase/skills](https://github.com/mirabase/skills#several-agents-on-one-project)) |
| LangChain, LangGraph, LlamaIndex, OpenAI Agents SDK, Mastra, CrewAI, Vercel AI SDK | Añade herramientas, recuperadores o almacenes de memoria de Mirabase, según el framework | Paquetes de npm y PyPI ([integraciones](../../integrations/README.md#integrations)) |

## Inicio rápido

**¿Cómo empiezo a usar Mirabase?**

- **En tu herramienta de IA, sin instalar nada.** Conecta Claude, ChatGPT, Cursor, Claude Code o Codex a Mirabase Cloud: [elige tu herramienta](../mcp.md#pick-your-ai-tool). En Cursor o VS Code basta un clic: [Cursor](https://cursor.com/en/install-mcp?name=mirabase&config=eyJ1cmwiOiJodHRwczovL2FwaS5taXJhYmFzZS5pby9tY3AifQ==), [VS Code](https://insiders.vscode.dev/redirect/mcp/install?name=mirabase&config=%7B%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A%2F%2Fapi.mirabase.io%2Fmcp%22%7D).
- **En código, con una clave de Cloud.** Usa la [API REST o un SDK](../sdks.md).
- **En tu propia máquina.** Ejecútalo tú mismo, como se explica abajo.

Para probar una escritura, el historial de versiones y la búsqueda sin clave de modelo, [ejecuta un contenedor de Docker](#ejecútalo-en-un-solo-contenedor). Para configurar un asistente de código, [deja que tu agente instale el entorno inicial](#deja-que-tu-agente-lo-configure).

**¿Vienes de otro sistema de memoria?** [Trae tus memorias, conversaciones y documentos con un solo comando](#migrate).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/quickstart-flow-es-dark.svg">
  <img alt="¿Dónde se ejecuta Mirabase? En tu máquina (Docker) → Entorno inicial local: Deja que Claude Code o Codex lo configure por ti / Ejecuta el instalador → Configura un modelo para memorias y respuestas (clave de proveedor u Ollama) → Conecta un agente por MCP o usa el SDK, la CLI o la API REST. Sin servidor propio → Mirabase Cloud: Inicia sesión en console.mirabase.io y crea una clave de API → Conecta un agente por MCP o usa el SDK, la CLI o la API REST." src="../assets/quickstart-flow-es-light.svg" width="560">
</picture>

| | Autoalojado | Mirabase Cloud |
| --- | --- | --- |
| Cómo empezar | [Deja que tu agente lo configure](#deja-que-tu-agente-lo-configure) o [ejecuta el instalador](#ejecuta-el-instalador) | [Inicia sesión con GitHub o con tu correo](https://console.mirabase.io) y crea una clave de API ([detalles](#usa-mirabase-cloud)) |
| Requisitos | Docker con 6 GiB de memoria y 12 GB de disco libre | Una cuenta de GitHub o una dirección de correo |
| Modelos | Búsqueda semántica local incluida. Elige un modelo de lenguaje para las memorias y las respuestas con citas: una clave de proveedor u Ollama | Incluidos: la búsqueda semántica, la extracción de memorias y las respuestas con citas funcionan desde el registro |
| Dirección de la API | `http://127.0.0.1:4010` | `https://api.mirabase.io` |
| Ideal para | Control total de los datos: desde el inicio rápido local con Docker hasta producción en un servidor, en Kubernetes o en tu propia cuenta en la nube ([Despliegue](#despliegue)) | El mismo motor y la misma API como servicio gestionado: modelos incluidos, inicio de sesión con OAuth para clientes MCP, ningún servidor que ejecutar |
| Coste | Gratuito y de código abierto bajo Apache-2.0; sin cuota de almacenamiento ni de escrituras mensuales, sin telemetría de uso | Plan gratuito: 1 GiB de almacenamiento, 10 000 escrituras y 10 millones de tokens de modelo al mes; sin tarjeta ([Precios](https://mirabase.io/pricing)) |

<a id="migrate"></a>
### Migrar desde Mem0, Zep, Letta, Hindsight y más

`@mirabase/migrate` lee la exportación que tienes en disco. Nunca contacta con el otro servicio ni pide sus credenciales. Muestra exactamente lo que va a escribir y lo importa cuando añades `--apply`. Nunca mezcla a dos usuarios finales en un mismo Space (`--space-per-user` da a cada uno el suyo), traslada a cada elemento los identificadores de origen, las categorías y las fechas originales, y al terminar vuelve a leer una muestra desde Mirabase.

```bash
npx @mirabase/migrate mem0 memories.json            # imprime el plan; no se envía nada
npx @mirabase/migrate mem0 memories.json --apply    # lo importa en la cuenta de MIRABASE_API_KEY
```

| Origen | Qué aportas | Comando | Qué conserva Mirabase |
| --- | --- | --- | --- |
| Mem0 (Platform o código abierto) | listas de memorias, volcados del almacén vectorial | `npx @mirabase/migrate mem0 memories.json` | cada memoria bajo su usuario, agente, aplicación o ejecución, con categorías y fechas |
| Zep, Graphiti | hilos, hechos, episodios | `npx @mirabase/migrate zep thread.json edges.json` | conversaciones con sus horas, hechos vigentes como memorias, documentos como texto |
| Letta | directorio de memoria, copia de seguridad del agente o archivo de agente | `npx @mirabase/migrate letta agent.af` | archivos de memoria como archivos con sus carpetas, conversaciones, pasajes de archivo |
| Hindsight | archivo del banco, páginas | `npx @mirabase/migrate hindsight bank.zip` | documentos originales, sesiones como conversaciones, páginas como archivos |
| MemOS, almacenes de LangGraph y LangMem | volcados de memoria, filas del almacén | `npx @mirabase/migrate memos textual_memory.json` | memorias, preferencias, perfiles estructurados como archivos |
| Supermemory, Cognee | listas guardadas, carpetas de exportación | `npx @mirabase/migrate cognee ./export` | memorias vigentes, documentos, episodios como conversaciones |
| ChatGPT, Claude | tu exportación de datos | `npx @mirabase/migrate chatgpt export.zip` | cada conversación con sus fechas, instrucciones personalizadas, documentos de proyectos |
| Cualquier otro | JSON Lines | `npx @mirabase/migrate generic export.jsonl` | memorias, conversaciones y documentos |

Vuelve a ejecutarlo cuando el origen haya crecido: se añaden las memorias y los mensajes nuevos, las memorias editadas en el origen (filas con un identificador) se corrigen en su sitio y nada se escribe dos veces. **Lo que ganas en Mirabase:** los documentos y las conversaciones importados se convierten en archivos versionados, y cada memoria extraída de ellos cita la versión del archivo y la frase de la que procede y sigue al archivo cuando cambia. Requiere Node.js 22 o posterior. [Formatos, pasos de exportación y opciones](../../integrations/migrate/) · [documentación](https://mirabase.io/developers/integrations)

### Deja que tu agente lo configure

Abre tu agente de programación en un directorio vacío y pega este prompt. Sirve cualquier agente que pueda ejecutar comandos de shell: Claude Code, Codex, Cursor, Gemini CLI y otros.

```text
git clone --branch v0.12.0 --depth 1 https://github.com/mirabase/mirabase.git
Entra en el directorio mirabase. Sigue los dos primeros pasos de la sección
«If you were asked to set Mirabase up for someone» de AGENTS.md. Comprueba los requisitos,
inicia el entorno con Docker Compose y ejecuta la demo. Anota el ID de la versión editada.
Omite la exportación de la clave raíz. Pregúntame qué cliente MCP uso y si quiero retomar
la demo o iniciar mi propio proyecto.
Para la demo, ejecuta estos comandos y usa este archivo de clave en lugar de agent.env:
./scripts/self-host.sh agent --starter --read-only --space ext:starter-demo --name demo-reader
. ~/.config/mirabase/agent-demo-reader.env
Para mi proyecto, pregúntame si permito la escritura. Crea una clave independiente para el
Space default con ./scripts/self-host.sh agent --starter y añade --read-only si el acceso
es de solo lectura. Carga la clave con . ~/.config/mirabase/agent.env
Sigue docs/mcp.md para conectar el cliente al servidor MCP local con la clave elegida.
Instala las skills oficiales de mirabase/skills salvo que pida solo las herramientas.
Con una clave de solo lectura, desactiva el guardado de conversaciones. Comprueba que el
cliente lista el servidor. Explícame cómo reiniciarlo con el archivo elegido. Para la demo,
dame estos parámetros para llamar a mira.context en un chat nuevo:
{"task":"When do we ship the Quokka release?","space_ids":["ext:starter-demo"],"tier":"fast","render":"json","budget_tokens":2000}
Comprueba la fecha, cita /demo/launch.md, compara version_id con el ID de la versión editada
y muestra tokens_used. Nunca configures el cliente con la clave raíz ni imprimas claves
completas. Explica cada paso. Si falla un comando, detente y explica por qué.
```

El agente crea una clave propia para tu cliente MCP, con exactamente el acceso que elegiste. Reinicia el cliente, o abre una sesión nueva, para cargar Mirabase.

### Ejecuta el instalador

```bash
curl -fsSL https://raw.githubusercontent.com/mirabase/mirabase/main/scripts/install.sh | sh
```

El instalador descarga la última versión en `./mirabase`, obtiene la imagen publicada del motor e inicia el entorno inicial: el motor, la base de datos y un pequeño modelo de embeddings. No usa `sudo`. Al final pregunta qué modelo responde a las preguntas y extrae las memorias (una clave de proveedor en tu shell, Ollama, el sustituto para una demostración o ninguno por ahora); puedes conectar uno más tarde. Los archivos, las versiones, la búsqueda por significado y los paquetes de contexto funcionan desde el principio. Para leer el script antes, abre [`scripts/install.sh`](../../scripts/install.sh).

Al terminar imprime las líneas que hay que ejecutar después. Cargan la URL y la clave de la API en tu shell y, a continuación, ejecutan la demo (una escritura, una edición, el diff y una búsqueda):

```bash
cd mirabase
eval "$(docker compose -f compose.quickstart.yml exec -T engine node dist/starter/main.js env)"
docker compose -f compose.quickstart.yml exec engine node dist/starter/main.js demo
```

El primer inicio obtiene la imagen del motor (unos 600 MB) y descarga una sola vez, en paralelo, un pequeño modelo de embeddings (610 MiB), así que la búsqueda ordena por significado sin ninguna clave. Los inicios posteriores reutilizan ambos y tardan segundos. Antes de descargar nada, el instalador comprueba Docker, el puerto y el espacio libre en disco; si el inicio falla, ejecuta `./scripts/self-host.sh doctor --starter`, que indica la causa y la solución. Vuelve a ejecutar el instalador tras corregirlo: lo ya descargado se conserva.

La imagen del motor también se publica en Docker Hub como [`mirabase/mirabase-engine`](https://hub.docker.com/r/mirabase/mirabase-engine). Para iniciar el entorno inicial con la imagen de Docker Hub, ejecuta esto en el directorio `mirabase`:

```bash
echo 'MIRABASE_IMAGE=docker.io/mirabase/mirabase-engine:0.11.8' >> .env
docker compose -f compose.quickstart.yml up -d --wait
```

La línea de `.env` mantiene el motor en esa versión. Al [actualizar](../self-hosting.md#upgrading), cámbiala a la nueva versión o elimínala para usar la imagen propia de la versión.

Después conecta un agente y abre la consola, desde el directorio `mirabase`:

```bash
./scripts/self-host.sh agent --starter     # la clave propia del agente para un Space y las líneas MCP para tu cliente
./scripts/self-host.sh console --starter   # la consola en el navegador (necesita la CLI, abajo)
```

`agent` guarda la clave en `~/.config/mirabase/agent.env`, legible solo por ti, y nunca la muestra. `--read-only` emite una clave que solo lee, `--space ext:<repositorio>` da al agente un Space propio y `--name` conecta otro agente. La consola muestra cada agente con su Space y su clave.

> [!IMPORTANT]
> **¿Qué funciona sin un modelo de lenguaje?** El entorno inicial (lo configure tu agente o el instalador) almacena y versiona archivos, los busca por significado con su pequeño modelo de embeddings local y compila paquetes de contexto. Para activar la extracción de memorias y las respuestas con citas, exporta una clave de proveedor o ejecuta Ollama y luego ejecuta `./scripts/setup-models.sh` (**Configurar un modelo para memorias y respuestas**, más abajo).
>
> **De la evaluación local a producción.** El stack de inicio rápido está pensado para la evaluación local: escucha en `127.0.0.1` y usa contraseñas de base de datos predefinidas. Para datos reales y producción, ejecuta `./scripts/self-host.sh up`, que genera los secretos y añade un índice vectorial, un almacén de objetos y TLS automático para tu dominio (consulta [Despliegue](#despliegue)). `MIRABASE_API_KEY` de la línea `env` es la clave raíz: nunca se la des a un agente y no inicies agentes de código desde esa shell.

### Ejecútalo en un solo contenedor

Para probar Mirabase con un solo comando, la imagen todo en uno [`mirabase/mirabase`](https://hub.docker.com/r/mirabase/mirabase) ejecuta el motor, la base de datos y un pequeño modelo de embeddings en un solo contenedor:

```bash
docker run -d --name mirabase -p 127.0.0.1:4010:4010 -v mirabase-data:/var/lib/mirabase mirabase/mirabase:0.11.8
docker logs -f mirabase                                               # espera a "Mirabase is ready" y pulsa Ctrl-C
docker exec mirabase node /app/dist/starter/main.js demo
```

La imagen todo en uno se publica en Docker Hub; la [página de versiones](https://github.com/mirabase/mirabase/releases) lista todas las versiones del motor.

El primer inicio descarga el modelo de embeddings (610 MiB) en el volumen. La demo escribe y edita `/demo/launch.md`; el paso 4 muestra la versión editada y "We ship the Quokka release on Monday." Conecta un modelo de lenguaje para ejecutar también los pasos de memoria y respuesta.

Detén el contenedor con `docker stop -t 90 mirabase`, que da a la base de datos tiempo para un apagado limpio; el volumen de datos se conserva. `--stop-timeout 90` en `docker run` fija la misma espera para cada `docker stop`.

Usa esta imagen para el desarrollo y la evaluación en local, y el stack completo para producción ([Despliegue](#despliegue)). Para añadir un modelo, [pasa la configuración del modelo en docker run](../self-hosting.md#the-all-in-one-image) y reutiliza el mismo volumen. Si necesitas el SDK o la CLI, carga la clave raíz en una shell de administración aparte. Mantenla fuera de las configuraciones de los agentes.

```bash
eval "$(docker exec mirabase /opt/mirabase/all-in-one/start.sh env)"
```

### Usa Mirabase Cloud

[Mirabase Cloud](https://mirabase.io/?utm_source=github&utm_medium=readme&utm_campaign=oss) ofrece el mismo motor y la misma API como servicio alojado. Inicia sesión en [console.mirabase.io](https://console.mirabase.io) con GitHub o con un código enviado a tu correo, y crea una clave de API. Los clientes MCP se conectan a `https://api.mirabase.io/mcp`; consulta [Mirabase Cloud](#mirabase-cloud).

### Conecta tu agente o tu código

Los clientes funcionan con un motor autoalojado y con Mirabase Cloud. Se conectan a Mirabase Cloud salvo que les des la dirección de tu motor:

| Cliente | Comando | Requisitos |
| --- | --- | --- |
| MCP autoalojado | `npx @mirabase/mcp install --api-url "${MIRABASE_API_URL:?}" --key-env AGENT_KEY --dry-run` | Node.js 22+. [Emite una clave propia para el agente](../mcp.md#give-the-agent-its-own-key), comprueba la dirección en la vista previa y luego quita `--dry-run` |
| MCP de Mirabase Cloud | `npx @mirabase/mcp install` | Node.js 22+. Pregunta qué agentes conectar y si inician sesión con OAuth o usan una clave de API ([detalles](../mcp.md#all-clients-on-this-machine)) |
| SDK | `npm install @mirabase/sdk` · `pip install mirabase` | `MIRABASE_API_KEY` y, para tu propio motor, `MIRABASE_API_URL` ([Uso desde código](#uso-desde-código)) |
| CLI | `brew tap mirabase/tap && brew trust --tap mirabase/tap && brew install mirabase/tap/mirabase` · `npm install -g @mirabase/cli` | macOS o Linux; `MIRABASE_API_KEY` y, para tu propio motor, `MIRABASE_API_URL` ([CLI](../sdks.md#cli)) |

**Una página por agente** (en inglés), con los pasos, una comprobación y los errores habituales: [Claude Code](../integrations/claude-code.md) · [Codex](../integrations/codex.md) · [Cursor](../integrations/cursor.md) · [VS Code](../integrations/vscode.md) · [Windsurf](../integrations/windsurf.md) · [Claude Desktop](../integrations/claude-desktop.md) · [Gemini CLI](../integrations/gemini-cli.md) · [DeepSeek Harness](../integrations/deepseek-harness.md).

Para ver archivos, versiones y memorias en el navegador, instala la CLI y ejecuta `./scripts/self-host.sh console` en la copia de un stack de una máquina (`--starter` para el entorno inicial), o `mirabase web --open` en la shell donde cargaste la dirección y la clave de la API ([la consola](../sdks.md#the-console)).

<details><summary>Configurar un modelo para memorias y respuestas</summary>

Exporta una clave de proveedor (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, …) o inicia Ollama y ejecuta `./scripts/setup-models.sh`. Muestra lo que ha encontrado, pregunta cuál usar, escribe `.env`, reinicia el motor y comprueba cada modelo con una llamada real ([Configuración](../configuration.md#models)).

Para ver todo el flujo sin un modelo, `./scripts/setup-models.sh --provider stand-in` conecta un sustituto que devuelve citadas las frases de origen, para que puedas inspeccionar cada paso. No ejecuta ningún modelo de lenguaje; conecta el tuyo antes de procesar tus propios archivos.

**Memorias para archivos guardados antes.** Cuando `./scripts/setup-models.sh` conecta un modelo real, cuenta los archivos guardados antes de conectar un modelo, o procesados por el sustituto, y ofrece extraer o actualizar sus memorias (`docker compose -f compose.quickstart.yml exec engine node dist/starter/main.js redistill`: una llamada al modelo por archivo, en segundo plano).

El preajuste de DashScope usa la región de Singapur (internacional). Para una clave de la región de China continental (Pekín), sigue [Configuración](../configuration.md#dashscope-keys-from-mainland-china).

Qué modelos usa Mirabase, cuáles son opcionales y qué se instala en cada lugar: [Modelos y qué se instala](../models.md).

</details>

<details><summary>Conectar un cliente MCP después del instalador, o a mano</summary>

[Deja que tu agente lo configure](#deja-que-tu-agente-lo-configure) lo hace por ti. Después del instalador, abre tu agente de programación en el directorio `mirabase` y pega este prompt:

```text
Lee el paso 4 de la sección "If you were asked to set Mirabase up for someone" de
AGENTS.md, y docs/mcp.md. Pregúntame qué cliente MCP uso y si el agente solo puede leer o
también escribir; después crea una clave de API dedicada con ese acceso y conecta el
cliente al servidor MCP local con ella. Nunca pongas la clave raíz en la configuración de
un cliente ni imprimas claves completas.
```

En un comando: `./scripts/self-host.sh agent --starter` (arriba). Para hacerlo a mano: el motor expone un endpoint MCP en `$MIRABASE_API_URL/mcp`. Nunca pongas la clave raíz en un cliente de larga duración; tiene privilegios totales sobre el tenant, incluida la emisión de claves. Asigna a cada agente su propia clave con alcance limitado a los Spaces y carpetas que necesita: con la clave raíz, crea un principal de agente, emite una clave cuyo `actor_id` sea ese principal y cuyo `allowed_space_ids` enumere sus Spaces, y haz al agente miembro de cada Space. El acceso se define con `grant_capabilities` tanto en el principal como en la clave: `knowledge:read` con el rol `viewer` para solo leer, `knowledge:write` con el rol `editor` para escribir, `knowledge:answer` para las respuestas y `memory:confirm` para el plugin y la memoria del proyecto. [docs/mcp.md](../mcp.md#give-the-agent-its-own-key) contiene los comandos. En Mirabase Cloud, crea la clave del agente en la consola. Con la clave del agente en `AGENT_KEY`, añade el servidor a tu cliente:

**Claude Code**

```bash
claude mcp add --transport http --scope user mirabase "$MIRABASE_API_URL/mcp" \
  --header "Authorization: Bearer $AGENT_KEY"
```

`--scope user` hace que el servidor esté disponible en todos los directorios; sin esa opción, se aplica al directorio en el que ejecutaste el comando.

**Codex** guarda el nombre de la variable de entorno, no la clave, así que exporta `AGENT_KEY` en el shell donde inicies Codex. Para conservar la clave en shells posteriores, guárdala como describe [docs/mcp.md](../mcp.md#keep-revoke-and-replace-the-key) y ejecuta `. ~/.config/mirabase/agent.env` antes de iniciar Codex:

```bash
codex mcp add mirabase --url "$MIRABASE_API_URL/mcp" --bearer-token-env-var AGENT_KEY
```

Para tener memoria entre sesiones en Claude Code, el plugin [mirabase/skills](https://github.com/mirabase/skills) guarda las conversaciones; úsalo en lugar de la línea `claude mcp add` anterior, no junto con ella ([configuración](../mcp.md#claude-code)). El mismo repositorio tiene una sección de `AGENTS.md` para Codex.

- **Cargar menos herramientas:** `/mcp?toolsets=core,memory` carga los conjuntos de herramientas core y memory y reduce en torno a un 40 % las definiciones de herramientas que un agente carga por conexión ([Benchmarks](../benchmarks.md#mcp-tool-definition-tokens)).
- **Otros clientes:** [docs/mcp.md](../mcp.md#connect-a-client) recoge los pasos para Cursor, Claude Desktop y otros clientes, y lo que cada uno necesita tener instalado.
- **OAuth o claves de API:** Mirabase Cloud admite el inicio de sesión con OAuth y las claves de API para clientes MCP, así que un cliente que solo acepta una URL, como Claude o ChatGPT, se conecta y tú lo apruebas en la consola. Un motor autoalojado se autentica con claves de API enviadas en la cabecera `Authorization` ([aplicaciones de chat alojadas](../mcp.md#hosted-chat-apps)).

</details>

<details><summary>Qué necesita el entorno inicial</summary>

- `curl` y `tar` para el instalador, o Git para empezar desde un clon
- Docker Engine 20.10 o superior con Compose 2.24 o superior (Docker Desktop, OrbStack o Colima en macOS; `docker-ce` con `docker-compose-plugin` en Linux), con 6 GiB de memoria y 12 GB de disco libre
- Un shell compatible con Bash (en Windows, usa WSL 2 con integración de Docker Desktop y clona dentro de WSL con su propio `git`: [Qué necesitas](../self-hosting.md#what-you-need)). El entorno inicial también funciona desde PowerShell: [Windows sin WSL](../configuration.md#windows-without-wsl) da la forma en PowerShell de las líneas de `git clone`, `eval` y `curl` de este README
- `jq` para los comandos de claves en [docs/mcp.md](../mcp.md)
- Para ejecutarlo no hace falta una clave de API de modelo ni instalar Node.js en local: el entorno inicial se ejecuta en Docker con un pequeño modelo de embeddings local, así que los archivos, las versiones y la búsqueda funcionan desde el primer momento. Las respuestas y la extracción de memorias necesitan un modelo de lenguaje que eliges tú (consulta la nota de más arriba; los ejemplos de [Uso desde código](#uso-desde-código) necesitan Node.js 20.3 o posterior, Python 3.11 o posterior, o Go). La lista completa está en [Qué necesitas](../self-hosting.md#what-you-need), y `./scripts/self-host.sh doctor --starter` la comprueba

</details>

<details><summary>Empezar desde un clon en lugar del instalador</summary>

O empieza desde un clon: clona la versión publicada, inicia el motor y la base de datos, carga la URL y la clave de la API en tu shell y ejecuta la demo:

```bash
git clone --branch v0.12.0 --depth 1 https://github.com/mirabase/mirabase.git && cd mirabase
docker compose -f compose.quickstart.yml up -d --wait
eval "$(docker compose -f compose.quickstart.yml exec -T engine node dist/starter/main.js env)"
docker compose -f compose.quickstart.yml exec engine node dist/starter/main.js demo
```

El clon es la etiqueta de la versión, así que el entorno inicial descarga la imagen publicada de esa versión. Para modificar el código, clona `main` en su lugar (sin `--branch` ni `--depth`). `main` también nombra la imagen publicada de la última versión. Para ejecutar el motor compilado desde tu copia local, define `MIRABASE_IMAGE=mirabase-engine:local` y añade `--build` a la línea `up`. La compilación tarda unos 6 a 15 minutos, según la máquina y la red, y necesita 12 GB de disco y 6 GiB de memoria. Para descargar la imagen desde Docker Hub en su lugar, define `MIRABASE_IMAGE=docker.io/mirabase/mirabase-engine:0.11.8` (como se muestra arriba), o una versión posterior si [Docker Hub la lista](https://hub.docker.com/r/mirabase/mirabase-engine/tags).

</details>

<details><summary>Qué muestra la demo: qué versión cita una respuesta tras una edición</summary>

La demo muestra una escritura, una edición, el diff y una búsqueda; con un modelo continúa con las memorias extraídas y una respuesta citada:

<img alt="Grabación de terminal: la demo escribe un archivo, lo edita con If-Match, muestra ambas versiones, lista las memorias extraídas de la versión editada y responde una pregunta con una cita a esa versión." src="../assets/demo.gif" width="820">

<sub>La demo cambia "Friday" por "Monday" en un archivo; tanto las memorias extraídas como la respuesta citan la versión editada. Grabado con <code>docs/assets/record-demo.sh</code> usando el entorno inicial con el sustituto elegido como modelo (<code>./scripts/setup-models.sh --provider stand-in</code>), al doble de la velocidad normal.</sub>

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

El paso 4 encuentra la frase editada y cita la nueva versión (`ver_b1d0…`). Los pasos 5 y 6 muestran la salida con un modelo conectado (`./scripts/setup-models.sh`): el paso 5 muestra las memorias extraídas de esa versión, cada una con la frase de la que procede, y el paso 6 responde citando esa misma versión.

</details>

<details><summary>Registros, conflictos de puertos y detener el entorno inicial</summary>

Si un comando falla, revisa los registros del motor con `docker compose -f compose.quickstart.yml logs engine`. Si `up` se detiene con `port is already allocated`, otro programa ocupa el puerto 4010: añade `MIRABASE_PORT=4020` a un archivo `.env` junto a `compose.quickstart.yml` y vuelve a ejecutar `up`. Tras cambiar `MIRABASE_PORT`, ejecuta de nuevo la línea `eval`: imprime la dirección con el nuevo puerto. [docs/troubleshooting.md](../troubleshooting.md) cubre más errores y sus soluciones, incluido cómo seguir las descargas de un primer inicio.

Detén el entorno inicial con `docker compose -f compose.quickstart.yml down` (añade `-v` para borrar sus datos y su clave).

</details>

## Míralo en acción

<details name="graph-layout" open>
<summary>Espiral</summary>

<img alt="El grafo de memorias de la consola de Mirabase: primero el mapa completo; luego el puntero pasa a la memoria 'The Tern launch is on March 18.' y se iluminan sus tres archivos fuente, la vista se amplía en torno a esa memoria, se abre su tarjeta con esas fuentes y la vista se aleja de nuevo hasta el mapa completo." src="../assets/films/console-graph.gif" width="820">

</details>
<details name="graph-layout">
<summary>Cinta</summary>

<img alt="El grafo de memorias de la consola de Mirabase con la disposición «Cinta»: primero el mapa completo; luego el puntero pasa a la memoria 'The Tern launch is on March 18.' y se iluminan sus tres archivos fuente, la vista se amplía en torno a esa memoria, se abre su tarjeta con esas fuentes y la vista se aleja de nuevo hasta el mapa completo." src="../assets/films/console-graph-ribbon.gif" width="820">

</details>
<details name="graph-layout">
<summary>Cuadrícula</summary>

<img alt="El grafo de memorias de la consola de Mirabase con la disposición «Cuadrícula»: primero el mapa completo; luego el puntero pasa a la memoria 'The Tern launch is on March 18.' y se iluminan sus tres archivos fuente, la vista se amplía en torno a esa memoria, se abre su tarjeta con esas fuentes y la vista se aleja de nuevo hasta el mapa completo." src="../assets/films/console-graph-grid.gif" width="820">

</details>

<sub>**Rastrea la memoria de un agente hasta sus fuentes.** Selecciona una memoria en el grafo interactivo de la consola (`mirabase web`) para ver los archivos que la respaldan; cada memoria extraída cita su versión y su frase de origen.</sub>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/token-chart-dark.svg">
  <img alt="Gráfico de barras de los tokens de entrada por pregunta en LoCoMo, con Claude Haiku respondiendo: contexto de Mirabase (nivel profundo, presupuesto de 4 000 tokens), 5 510 tokens con un 82,92 % de exactitud, un 82 % menos que toda la conversación en el prompt, 31 299 tokens con un 86,10 % de exactitud." src="../assets/token-chart-light.svg" width="820">
</picture>

<sub>LoCoMo, con Claude Haiku respondiendo: el contexto de Mirabase (nivel profundo, presupuesto de 4 000 tokens) usó un 82 % menos de tokens de entrada y mantuvo el 96 % de la exactitud del contexto completo. Los tokens de entrada cuentan el prompt de respuesta completo, instrucciones y pregunta además del contexto, por lo que superan el presupuesto de contexto. Configuración: [Benchmarks](#benchmarks).</sub>

## Contenido

- **Empezar**
  - [Úsalo con tus herramientas](#which-tools-does-mirabase-work-with)
  - [Inicio rápido](#inicio-rápido)
    - [Migrar desde otro sistema de memoria](#migrate)
    - [Deja que tu agente lo configure](#deja-que-tu-agente-lo-configure)
    - [Ejecuta el instalador](#ejecuta-el-instalador)
    - [Ejecútalo en un solo contenedor](#ejecútalo-en-un-solo-contenedor)
    - [Usa Mirabase Cloud](#usa-mirabase-cloud)
    - [Conecta tu agente o tu código](#conecta-tu-agente-o-tu-código)
  - [Míralo en acción](#míralo-en-acción)
  - [Uso desde código](#uso-desde-código)
  - [Otros puntos de partida](#otros-puntos-de-partida)
- **Entender**
  - [Cómo funciona](#cómo-funciona)
    - [Sistema de archivos](#1-sistema-de-archivos)
    - [Base de conocimiento](#2-base-de-conocimiento)
    - [Memoria a largo plazo](#3-memoria-a-largo-plazo)
    - [Context Compiler](#context-compiler)
    - [Por qué los archivos son el núcleo](#por-qué-los-archivos-son-el-núcleo)
  - [Compartir un Space entre agentes](#compartir-un-space-entre-agentes)
  - [Por qué Mirabase](#por-qué-mirabase)
  - [Benchmarks](#benchmarks)
  - [Preguntas frecuentes](#preguntas-frecuentes)
- **Desplegar y ampliar**
  - [Despliegue](#despliegue)
  - [Mirabase Cloud](#mirabase-cloud)
  - [Integraciones](#integraciones)
  - [Extender Mirabase](#extender-mirabase)
- **Participar**
  - [Hoja de ruta y solicitudes de funciones](#hoja-de-ruta-y-solicitudes-de-funciones)
  - [Contribuir](#contribuir)
  - [Comunidad](#comunidad)
  - [Licencia](#licencia)
- **Más**
  - [Documentación](../README.md)
  - [Hoja de ruta](../roadmap.md)
  - [Visión general de ingeniería](https://mirabase.io/roadmap/overview)

> [!NOTE]
> **Para agentes de IA:** para configurar Mirabase, sigue [AGENTS.md, sección "If you were asked to set Mirabase up for someone"](../../AGENTS.md#if-you-were-asked-to-set-mirabase-up-for-someone). Para llamar a la API, empieza por `GET /llms.txt` en el motor en ejecución (operaciones, permisos y herramientas MCP) y usa `GET /v2/openapi.yaml` para los esquemas exactos de los campos ([La API completa](#uso-desde-código)).

## Uso desde código

| Lenguaje | Instalación | Guía |
| --- | --- | --- |
| TypeScript | `npm install @mirabase/sdk` | [SDK de TypeScript](../sdks.md#typescript) |
| Python | `pip install mirabase` | [SDK de Python](../sdks.md#python) |
| Go | `go get github.com/mirabase/mirabase/sdk-go@v0.12.0` | [SDK de Go](../sdks.md#go) |
| CLI (macOS, Linux) | `brew tap mirabase/tap && brew trust --tap mirabase/tap && brew install mirabase/tap/mirabase` o `npm install -g @mirabase/cli` | [CLI](../sdks.md#cli) |

En Debian, Ubuntu o con el Python de Homebrew, instala el SDK en un entorno virtual (PEP 668): `python3 -m venv .venv && . .venv/bin/activate && pip install mirabase`.

`main` puede describir funciones que aún no están en ninguna versión publicada: el [registro de cambios](../../CHANGELOG.md) las lista en «Unreleased». Para ver la documentación de la versión que instalaste, abre su etiqueta, por ejemplo [`v0.12.0`](https://github.com/mirabase/mirabase/tree/v0.12.0).

Los clientes leen la dirección y la clave de `MIRABASE_API_URL` y `MIRABASE_API_KEY`; la línea `eval` del [Inicio rápido](#inicio-rápido) las carga para el entorno inicial. Sin `MIRABASE_API_URL`, se conectan a Mirabase Cloud y necesitan una clave de Mirabase Cloud.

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

El SDK es un módulo ES y el fragmento usa `await` de nivel superior: ejecútalo con Node.js 20.3 o posterior desde un archivo cuyo nombre termine en `.mjs` (`.mts` para TypeScript), o en un proyecto cuyo `package.json` tenga `"type": "module"`.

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

<details><summary>Llamar a la API REST con curl</summary>

Con la URL y la clave de la API cargadas, escribe un archivo y búscalo:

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

La respuesta de búsqueda devuelve `/notes/plan.md` con el `version_id` de la escritura. La última llamada es el Context Compiler: recibe `task` (la búsqueda recibe `query`) y devuelve un paquete para esa tarea dentro de `budget_tokens`, con `rendered.text` listo para poner en un prompt e `items` que citan el archivo y la versión.

</details>

<details><summary>La API completa</summary>

Todas las demás operaciones (memorias, respuestas, ramas, claves), con su cuerpo de solicitud y sus errores, se describen en estas fuentes:

| Fuente | Qué contiene |
| --- | --- |
| `GET /llms.txt` en un motor en ejecución | La guía para agentes; léela primero. Cada operación según su propósito, las reglas de claves y capacidades, la idempotencia, el olvido y la restauración, las ramas, y los nombres de las herramientas MCP con la sintaxis `?toolsets=` |
| `GET /v2/openapi.yaml` en un motor en ejecución, o [`schema/tsp-output/developer/openapi.public.yaml`](../../schema/tsp-output/developer/openapi.public.yaml) | El documento OpenAPI 3.1 de la API para desarrolladores bajo `/v2` (unos 2 MB, 51 000 líneas), para los esquemas exactos de los campos. Encuentra una operación con `grep -n '^  /v2/memories' schema/tsp-output/developer/openapi.public.yaml` o `grep -n 'operationId: Branches_merge'` en el mismo archivo, y lee ese bloque |
| [docs/api.md](../api.md) | Qué rutas y etiquetas de OpenAPI cubren cada recurso (archivos, ramas, recuperación, memorias, claves) y, después, la autenticación, los errores, las escrituras condicionales, los reintentos y la paginación |
| [docs/mcp.md](../mcp.md) | Claves de agente, configuración de clientes, la lista de herramientas |
| [AGENTS.md](../../AGENTS.md) | El procedimiento de configuración para agentes de programación, y la estructura, los comandos y las reglas de este repositorio |

En el entorno inicial, la API está en `http://127.0.0.1:4010` (`MIRABASE_PORT` lo cambia), así que las dos primeras son `$MIRABASE_API_URL/llms.txt` y `$MIRABASE_API_URL/v2/openapi.yaml`.

Los cuerpos de solicitud varían según la operación: la búsqueda recibe `query`, el Context Compiler recibe `task` y las respuestas reciben `question`. Las respuestas necesitan la capacidad `knowledge:answer` y un modelo. Fusionar una rama requiere una cabecera `Idempotency-Key` y un `message` en el cuerpo ([docs/api.md](../api.md#concurrency-and-retries)). `DELETE /v2/memories/{memory_id}` olvida una memoria de forma reversible: `POST /v2/memories/{memory_id}/restore` la recupera, por defecto, durante los 30 días siguientes. `DELETE /v2/memories/{memory_id}?mode=erase` la borra definitivamente. Comprueba los nombres de los campos en el documento OpenAPI en lugar de deducirlos de otra operación.

</details>

## Otros puntos de partida

| Quieres | Empieza por |
| --- | --- |
| Hacer las primeras llamadas con TypeScript, Python o curl | [docs/quickstart.md](../quickstart.md): escribir un archivo, encontrarlo con una búsqueda, obtener una respuesta que lo cita, conectar un agente por MCP |
| Seguir un recorrido más extenso | [docs/walkthrough.md](../walkthrough.md): escribir un archivo, editarlo de forma segura, leer su historial, trabajar en una rama, buscar, hacer una pregunta |
| Ejecutarlo en tu propia infraestructura | [Autoalojamiento](../self-hosting.md) |
| Migrar desde Mem0, Zep, Letta, Hindsight y más | [Un solo comando](#migrate) con [@mirabase/migrate](../../integrations/migrate/): detecta la exportación que tienes en disco y conserva memorias, conversaciones y documentos originales |
| Moverse entre Mirabase Cloud y tu propio servidor | El código se mueve sin cambios; la última versión de cada archivo se mueve con una exportación e importación de Space, y el destino reconstruye a partir de ellas las memorias con sus propios modelos ([qué se mueve y qué se queda](../editions.md#moving-data-between-deployments)) |

## Cómo funciona

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/layers-dark.svg">
  <img alt="Las tres capas de un Space y el Context Compiler: un agente escribe archivos y conversaciones; se guardan como archivos versionados, se analizan e indexan en conocimiento y se convierten en memorias que citan una versión de archivo y una frase; el Context Compiler toma información de las tres capas y devuelve un paquete de contexto citado por tarea dentro de un presupuesto de tokens." src="../assets/layers-light.svg" width="680">
</picture>

**¿Cómo convierte Mirabase los archivos en contexto para agentes?** Un Space construye tres capas conectadas a partir de los mismos datos de origen: archivos versionados, conocimiento indexado y memoria a largo plazo. El Context Compiler lee en las tres y devuelve un único paquete de contexto con citas por tarea.

### 1. Sistema de archivos

<img alt="Vídeo: tres agentes comparten un Space, cada uno con su propia clave y su propio rol. El agente programador escribe código directamente, la edición del plan que hace el agente investigador espera aprobación, cada cambio llega al flujo de cambios y un archivo vuelve a una versión anterior." src="../assets/films/01-file-system.gif" width="820">

Los agentes escriben archivos por ruta. Cada cambio crea una versión inmutable: los agentes comparan versiones, revierten, trabajan en ramas, proponen ediciones para su aprobación y restauran archivos desde la papelera.

<details><summary>Qué muestra el vídeo</summary>

En el vídeo, tres agentes comparten un Space, cada uno con su propia clave y su propio rol. El agente programador escribe código directamente, la edición del plan que hace el agente investigador espera aprobación, cada cambio llega al flujo de cambios y un archivo vuelve a una versión anterior.

</details>

### 2. Base de conocimiento

<img alt="Vídeo: el mapa de conocimiento agrupa los hechos de un Space por tema, enlaza archivos que nombran a las mismas personas y empresas, marca un duplicado y un contrato sustituido, suma una columna de una tabla sin modelo y devuelve un hecho que cita launch.md en la versión 2." src="../assets/films/02-knowledge-base.gif" width="820">

Cada versión, incluidas las tablas, se analiza, se fragmenta y se indexa para búsqueda de texto completo y búsqueda vectorial.

<details><summary>Qué muestra el vídeo</summary>

En el vídeo, el mapa de conocimiento, activado por defecto en todos los despliegues (Mirabase Cloud, el contenedor único, el entorno inicial, el stack de una máquina, el chart de Helm y la plantilla de nube), agrupa los hechos de un Space por tema con un modelo de chat (`./scripts/setup-models.sh` activa los temas), enlaza archivos que nombran a las mismas personas y empresas, marca un archivo duplicado y un contrato sustituido, y suma una columna de una tabla sin modelo.

</details>

### 3. Memoria a largo plazo

<img alt="Vídeo: las líneas de un chat se convierten en memorias que citan su fuente. Tras una mudanza de Berlín a Lisboa, la memoria de Berlín queda en el historial y las lecturas devuelven Lisboa; pedir que se olvide un número de teléfono lo oculta, con opción de deshacer; una sesión nueva usa las preferencias guardadas." src="../assets/films/03-memory.gif" width="820">

Los hechos de archivos y conversaciones se convierten en memorias, cada una con la cita de una versión de archivo y una frase, y siguen al archivo cuando cambia.

<details><summary>Qué muestra el vídeo</summary>

En el vídeo, las líneas de un chat se convierten en memorias que citan su fuente. Tras una mudanza de Berlín a Lisboa, la memoria de Berlín queda en el historial y las lecturas devuelven Lisboa; olvidar un número de teléfono lo oculta, con opción de deshacer; una sesión nueva usa las preferencias guardadas.

</details>

### Context Compiler

<img alt="Vídeo: una tarea tiene más contexto que su presupuesto de 4 000 tokens, y POST /v2/retrieval/context compila dentro de él un paquete de contexto citado. En LoCoMo, con Claude Haiku respondiendo, 5 510 tokens de entrada por pregunta en lugar de 31 299 para toda la conversación, con 82,92 % de exactitud frente a 86,10 %." src="../assets/films/04-context-compiler.gif" width="820">

Una sola llamada devuelve un paquete citado para una tarea, extraído de las tres capas, reverificado según el acceso del solicitante y ajustado a un presupuesto de tokens.

<details><summary>Qué muestra el vídeo</summary>

En el vídeo, una tarea tiene más contexto que su presupuesto de 4 000 tokens, y `POST /v2/retrieval/context` compila dentro de él un paquete con citas. En 1 540 preguntas de LoCoMo, el contexto de Mirabase usó 5 510 tokens de entrada por pregunta en lugar de 31 299 y mantuvo el 96 % de la exactitud del contexto completo ([Benchmarks](#benchmarks)).

</details>

### Por qué los archivos son el núcleo

<img alt="Vídeo: launch.md se escribe en la versión 1 y se puede buscar de inmediato; se extraen hechos y memorias, cada uno con una cita de la versión 1. Al cambiar viernes por lunes, la memoria sin cambios pasa a la versión 2 y la del viernes se sustituye, así que la respuesta a la pregunta de cuándo lanzamos es el lunes, con una cita de launch.md en la versión 2." src="../assets/films/05-files-to-memory.gif" width="820">

Mirabase trata los archivos fuente como la referencia de verdad y deriva de ellos las versiones, los pasajes de búsqueda y las memorias, para que las memorias se mantengan al día con los archivos.

<details><summary>Cómo siguen las memorias a un archivo cuando se edita, se elimina o se purga</summary>

Cuando "Friday" pasa a ser "Monday" en `launch.md`, las memorias que citan frases sin cambios pasan de inmediato a la nueva versión; las memorias ligadas a la frase editada se vuelven a extraer y se reemplazan en una sola transacción, o se retiran tras un periodo de gracia (6 horas por defecto) si no llega ninguna actualización. Eliminar un archivo oculta sus memorias, restaurarlo las recupera y purgarlo las borra salvo que otra fuente siga respaldándolas.

</details>

<details><summary>Por dentro</summary>

- **Un proceso de motor con roles.** Un único motor en Node.js (`apps/mirabase-engine`) atiende `/v2`, `/mcp` y las tareas en segundo plano. `MIRABASE_ROLE` selecciona cualquier combinación de `ingest` (escrituras), `retriever` (lecturas) y `worker` (tareas en segundo plano), o los tres si no está definido.
- **Una base de datos principal para el estado y las tareas.** La base de datos principal almacena archivos, versiones, fragmentos, memorias y la cola de tareas, con seguridad a nivel de fila entre tenants y sin un broker de mensajes aparte.
- **Originales y vectores.** Los archivos originales se guardan en un almacén de objetos o en un directorio local; los vectores densos, en un índice vectorial o, en el entorno inicial, en la base de datos principal.
- **Modelos como endpoints HTTP.** Los modelos de embeddings, de reordenación y de chat son intercambiables y se conectan por HTTP.
- **Verificación antes de devolver.** Cada candidato de búsqueda se comprueba contra la base de datos principal, según el acceso del llamante y la versión actual, antes de devolverse.

Para ver el ciclo de vida de una memoria desde la escritura hasta el olvido, el flujo de solicitudes, la estructura del repositorio y las recetas de extensión, consulta [docs/architecture.md](../architecture.md) (o [AGENTS.md](../../AGENTS.md) para agentes de programación).

</details>

## Compartir un Space entre agentes

**¿Cómo comparten contexto varios agentes sin sobrescribir el trabajo de los demás?** Cada agente puede tener su propia clave y un rol de viewer o editor, y trabaja sobre los mismos archivos, el mismo conocimiento y la misma memoria que los demás. Las escrituras condicionales (`If-Match`) rechazan una edición basada en una versión desactualizada, y el propietario de un Space puede exigirlas a los agentes.

- **Los mismos datos para todos los clientes.** Claude Code, Codex, Cursor y cualquier otro cliente MCP se conectan al mismo Space en `/mcp`; los SDK y la API REST acceden a los mismos datos.
- **Comprobar antes de sobrescribir.** Lee un archivo para obtener su `etag` (`mira.files.read` por MCP) y envíalo como `If-Match` (`if_match` en MCP) al escribir. Si entretanto se escribió otra versión, la escritura falla con `412 precondition_failed` y no se sobrescribe nada.
  El propietario de un Space puede activar `require_if_match_for_agents`: entonces, un agente que sobrescribe un archivo existente sin `If-Match` recibe `428 precondition_required` y se le indica que vuelva a leerlo y lo reintente.
- **Ver quién cambió qué.** Una versión nueva registra quién la escribió: la conexión por la que llegó (una conexión MCP, una delegación o una clave) y el nombre que tenía en ese momento la clave de esa conexión, como "Claude" o "Cursor". El nombre es siempre el de una clave, nunca lo que un cliente dice de sí mismo; cuando una persona escribe en una sesión o mediante una delegación, el flujo de cambios y la actividad muestran el nombre visible del principal. Una propuesta aprobada conserva el nombre de la conexión que la propuso. Quien puede leer el Space ve el nombre en la lista de versiones y en el recibo de una escritura de archivo (`written_by`), y en `mira_history` y `mira_save` por `/mcp/lean`; los datos de la clave y del cliente solo los ven los administradores del tenant.
  Una escritura de archivo (`PUT` o `PATCH files`, o `mira_save`) puede llevar un `message` de una línea y la versión en la que se basó (`If-Match`, que la exige, o `base_version_id`, que la registra); una escritura cuya base no era la última versión se marca con `stale_base`. Estas escrituras también registran las líneas añadidas y eliminadas en archivos de texto de hasta 1 MiB ([detalles](../api.md#several-agents-in-one-space)).
  El flujo de cambios lista los cambios, y la actividad (`mira.activity` por MCP) agrupa los cambios recientes por principal, no por conexión: los agentes conectados como la misma persona aparecen como esa persona. Ambos admiten los filtros `actor_id`, `exclude_actor` y `session_id` y muestran el nombre visible del principal (`actor_display_name` en el flujo de cambios). Sin `session_id`, la actividad también cuenta las escrituras rechazadas con 412 o 428.
- **Llevar el contexto a una sesión.** Con el plugin de Claude Code, una sesión empieza con lo que Mirabase recuerda y lo que cambió en los últimos tres días, y su conversación se guarda en el Space.
  En un checkout configurado con el script `mirabase-team` del plugin, las sesiones de Claude Code y Codex también escriben un traspaso (tarea, última nota, archivos editados, cambios sin confirmar, puntos pendientes) cuando se detienen, se compactan o terminan, y la siguiente sesión empieza con el traspaso anterior y los recientes de otros agentes.
  Allí, cada sesión toma una concesión de edición sobre los archivos que cambia: por defecto, el primer cambio en un archivo que otra sesión está editando se detiene antes de escribir nada, y se indica al agente que pregunte al usuario. Las concesiones coordinan a los agentes que ejecutan los hooks; las personas editan libremente en cualquier momento.

<details><summary>Diferencias entre clientes</summary>

`npx @mirabase/mcp install` escribe la configuración para Claude Code, Codex, Cursor, Windsurf, VS Code, Claude Desktop y DeepSeek Harness (desde 0.11.5). Claude Code ejecuta los hooks del plugin por defecto, y `assign --codex` (abajo) da a una copia de Codex los mismos hooks, así que los traspasos, los bloqueos de edición y el guardado de conversaciones funcionan en ambos. Sin los hooks, Codex se conecta por MCP y lee una sección de `AGENTS.md`. Cursor y otros clientes MCP obtienen el conjunto completo de herramientas para archivos, búsqueda, memoria y paquetes de contexto; los hooks de Claude Code y Codex añaden el guardado de conversaciones, los traspasos y los bloqueos de edición.

`mirabase-team init` crea un agente por rol (lead, worker, reviewer, reader), cada uno con su propia clave y nombre visible; el worker cambia los archivos de otros agentes mediante propuestas, y el reader solo lee. `assign --codex` da a un checkout de Codex los mismos hooks: sus traspasos y concesiones de edición funcionan, y sus conversaciones se guardan en el Space como las de Claude Code. Los comandos están en [mirabase/skills](https://github.com/mirabase/skills#several-agents-on-one-project).

</details>

Configuración: [docs/mcp.md](../mcp.md#connect-a-client). Reglas para varios agentes en un Space: [docs/api.md](../api.md#several-agents-in-one-space).

## Por qué Mirabase

Programas en Cursor, redactas la propuesta en Claude e investigas en ChatGPT, y al final de la semana eres el portapapeles humano que copia y pega entre ellos. Los modelos ya son inteligentes. Lo que les falta eres tú: tu trabajo, tus decisiones y lo que ha cambiado desde ayer. Mirabase da a cada agente que autorices un mismo Space de archivos, conocimiento y memoria, con versiones y revisión para cada archivo, recuerdos que siguen al archivo del que proceden y permisos que aplica el servidor, porque el modelo fija el techo de un agente y la infraestructura fija la productividad del equipo. [Por qué construimos Mirabase](https://mirabase.io/es/motivation)

<table>
<tr>
<td><a href="https://mirabase.io/use-cases#06-stale-memory"><img alt="Vídeo: en plan.md la fecha de entrega pasa del viernes al lunes. Una memoria corriente sigue diciendo viernes; la memoria de Mirabase cita la versión y la frase del archivo, pasa a V2 y el siguiente agente planifica para el lunes." src="https://mirabase.io/media/films/06-stale-memory.gif" width="420"></a><br><sub>El archivo cambió. ¿Y la memoria?</sub></td>
<td><a href="https://mirabase.io/use-cases#07-overwrite"><img alt="Vídeo: editas la diapositiva 8 de deck.pptx mientras el agente 2 tiene una copia de hace diez minutos. Su escritura, basada en V6, se rechaza; el agente 2 lee V7 y propone su cambio como un diff que deja tu diapositiva 8 tal como está; lo revisas y lo fusionas." src="https://mirabase.io/media/films/07-overwrite.gif" width="420"></a><br><sub>¿Quién sobrescribió la diapositiva 8?</sub></td>
</tr>
<tr>
<td><a href="https://mirabase.io/use-cases#08-right-context"><img alt="Vídeo: un contrato de 50 páginas y dos agentes. El Context Compiler da al agente legal la página 12 con la cláusula de responsabilidad y su cita, y al agente administrativo una línea: contrato firmado." src="https://mirabase.io/media/films/08-right-context.gif" width="420"></a><br><sub>Un contrato. Dos agentes. ¿El mismo contexto?</sub></td>
<td><a href="https://mirabase.io/use-cases#09-context-follows-you"><img alt="Vídeo: Claude, Cursor y ChatGPT te obligan a explicar el proyecto otra vez. Conectados por MCP a un mismo Space de archivos, conocimiento y memoria, ellos y un agente nuevo empiezan con el mismo contexto." src="https://mirabase.io/media/films/09-context-follows-you.gif" width="420"></a><br><sub>Tres asistentes de IA. Tú eres el portapapeles.</sub></td>
</tr>
</table>

**¿Por qué usar Mirabase para la memoria de agentes y RAG?** Mirabase sustituye un servicio de memoria, un almacenamiento de archivos y un pipeline de RAG conectados entre sí por un único motor Apache-2.0: versiona tus archivos fuente, indexa su contenido, vincula cada memoria extraída con la frase de la que procede y compila contexto con citas dentro de un presupuesto de tokens ([cómo se compara](https://mirabase.io/compare)).

<details><summary>Cinco motivos para elegir Mirabase</summary>

- **Archivos versionados con diffs, ramas y reversión.** Cada cambio crea una versión inmutable que puedes listar, comparar y revertir, junto con ramas, instantáneas y una papelera. Mirabase analiza texto, Markdown, PDF, documentos de Office y páginas web, además de imágenes y audio cuando configuras OCR y transcripción.
- **Memoria vinculada a sus fuentes, que puedes revisar, corregir y restaurar.** Las memorias extraídas de archivos y conversaciones citan la versión y la frase de las que provienen, y siguen al archivo cuando cambia; las memorias que escribes directamente pueden llevar fuentes. Las memorias extraídas de archivos, textos o páginas web que un agente escribe con una herramienta MCP empiezan como candidatas, fuera de la recuperación; alguien con `memory:confirm` las confirma para la recuperación o las rechaza. Cuando un hecho cambia ("se mudó a Lisboa" después de "vive en Berlín"), la memoria anterior queda en el historial con `replaced_by` y las lecturas devuelven primero el valor actual. Puedes corregir una memoria, olvidarla (por defecto puedes restaurarla durante 30 días) o borrarla definitivamente.
- **Ve exactamente qué contexto recibe un agente.** En la consola (Mirabase Cloud, o `mirabase web` en tu máquina), las personas exploran archivos y versiones, memorias con sus fuentes y lo que recibe un agente para una pregunta. Los agentes reciben un paquete de contexto dentro de un presupuesto de tokens; cada elemento cita una versión de archivo y se vuelve a comprobar según el acceso del llamante. Una File Card le dice a un agente qué contiene un archivo antes de leerlo. `POST /v2/retrieval/answer` cita versiones de archivo y devuelve `status: "abstained"` cuando ningún contenido almacenado respalda una respuesta.
- **Autoalojado, con copia de seguridad de todos los volúmenes y exportación de archivos.** El motor es Apache-2.0 y no envía telemetría de uso. Ejecútalo en una máquina o en tu propio clúster con la misma imagen. En el entorno inicial y el stack de una máquina, `./scripts/self-host.sh backup` y `restore` copian todos los volúmenes de datos (en el entorno inicial, añade `--starter`), así que se incluyen las memorias y el historial de versiones. Para moverte a otro despliegue, una exportación de Space empaqueta la última versión de cada archivo como tar, y el destino reconstruye sus memorias con sus propios modelos ([qué se traslada](../editions.md#moving-data-between-deployments)).
- **Extensiones abiertas y modulares para modelos, búsqueda y procesamiento de archivos.** Los modelos, los embeddings, el reranker, el OCR y la transcripción están detrás de puertos tipados: usa cualquier endpoint compatible con OpenAI u Ollama, o añade un plugin. La búsqueda densa se ejecuta en un índice vectorial, o dentro de la base de datos principal en despliegues pequeños; los archivos van a un almacén de objetos o a un disco local; y los SDK, la CLI y las integraciones con frameworks están en este repositorio. Consulta [Extender Mirabase](../architecture.md#extending-mirabase).

</details>

## Benchmarks

Mirabase da a un agente lo que necesita una tarea con menos tokens. En 1 540 preguntas de LoCoMo, sus paquetes de contexto usaron un 82 % menos de tokens de entrada que toda la conversación (5 510 en lugar de 31 299 por pregunta) y mantuvieron el 96 % de la exactitud del contexto completo. En un conjunto de reserva sobre un proyecto sintético, los paquetes de contexto respondieron 22 de 22 preguntas con 8 829 tokens en total, mientras que la búsqueda de los 20 mejores pasajes respondió 18 de 22 con 18 856. Por MCP, cargar los conjuntos de herramientas core y memory reduce en torno a un 40 % las definiciones de herramientas que un agente carga por conexión. Configuración y metodología de cada resultado: [docs/benchmarks.md](../benchmarks.md).

### ¿Cuántos tokens de entrada ahorra Mirabase en LoCoMo?

| Configuración (LoCoMo, 1 540 preguntas, Claude Haiku respondiendo) | Tokens de entrada por pregunta | Exactitud |
| --- | --- | --- |
| **Contexto de Mirabase** (nivel profundo, presupuesto de 4 000 tokens) | **5 510** | 82,92 % |
| Toda la conversación en el prompt | 31 299 | 86,10 % |

**Metodología.** Mirabase ejecutó ambos brazos con las mismas preguntas, el mismo prompt de respuesta, el mismo modelo de respuesta y el mismo juez (Claude Haiku 5.5, 3 ejecuciones del juez): el brazo de Mirabase sobre la API `/v2` de este repositorio el 2026-12-02, y el de la conversación completa el 2026-11-13. Los tokens de entrada incluyen el prompt de respuesta completo (instrucciones, pregunta y contexto), por eso un presupuesto de contexto de 4 000 tokens da 5 510 tokens de entrada. **Alcance.** Las 1 540 preguntas no adversarias, el conjunto que evalúa el marco EverOS (sin las 446 adversarias). El gráfico está en [Míralo en acción](#míralo-en-acción).

### ¿Cómo se comparan los paquetes de contexto con la búsqueda predeterminada?

En 22 preguntas de reserva sobre un corpus sintético de un proyecto, los paquetes de contexto de Mirabase respondieron 22 de 22 con 8 829 tokens en 22 llamadas; la búsqueda predeterminada respondió 18 de 22 con 18 856.

| Método (22 preguntas de reserva sobre un corpus sintético de un proyecto) | Correctas | Tokens totales |
| --- | --- | --- |
| Paquete de contexto de Mirabase, una llamada por pregunta | 22 / 22 | 8 829 |
| Búsqueda predeterminada (los 20 mejores pasajes) | 18 / 22 | 18 856 |

**Con la capa de conocimiento activada, los paquetes de contexto usaron un 18 % menos de tokens adicional y volvieron a responder las 22 de 22.** Los paquetes de contexto lograron 22 de 22 con sustitutos basados en palabras en lugar de modelos de embeddings y de reordenación. Configuración: Mirabase lo ejecutó el 2026-12-02 con una compilación de este repositorio; Claude Haiku 5.5 extrae, responde y juzga ([ajustes y metodología](../benchmarks.md#layered-evaluation-files-knowledge-memory-context-and-handoff)). Los paquetes de contexto hicieron una llamada por pregunta (22 llamadas) sin necesidad de saber dónde está cada respuesta; leer enteros los archivos relevantes alcanzó los mismos 22 de 22 (6 717 tokens) en 52 llamadas, y solo para un agente que sabe de antemano qué archivos abrir.

### ¿Cómo se compara Mirabase con MemOS y Mem0 en exactitud en LoCoMo?

En el marco de evaluación EverOS, sobre 1 540 preguntas de LoCoMo y con el mismo modelo de respuesta para todos los sistemas, Mirabase obtuvo un 82,21 %, por encima del 80,76 % de MemOS y del 64,20 % de Mem0 que recoge el artículo de EverMemOS (arXiv 2601.02163, tabla 1).

| Sistema (LoCoMo, 1 540 preguntas) | Exactitud | Ejecutado por |
| --- | --- | --- |
| **Mirabase** (API v1) | 82,21 % | Mirabase, 2026-09 |
| MemOS | 80,76 % | Artículo de EverMemOS (arXiv 2601.02163, tabla 1) |
| Mem0 | 64,20 % | Artículo de EverMemOS (arXiv 2601.02163, tabla 1) |

Los tres se ejecutaron en el marco de evaluación EverOS con el mismo modelo de respuesta, gpt-4.1-mini, y fueron evaluados por gpt-4o-mini (para MemOS y Mem0, promediado con otros dos modelos juez, como indica el artículo). Mirabase logró su resultado con la API v1, la generación anterior a la API `/v2` de este repositorio, y supera a ambos sistemas con el mismo modelo de respuesta ([notas metodológicas](../benchmarks.md#locomo-everos-framework)).

<a id="faq"></a>
## Preguntas frecuentes

### ¿En qué se diferencia Mirabase de Mem0, Zep, Letta, Hindsight y OpenViking?

Mirabase conserva la fuente además de la memoria: un solo motor Apache-2.0 reúne archivos versionados, una base de conocimiento, memoria a largo plazo y el Context Compiler, de modo que cada memoria extraída cita la versión del archivo y la frase de la que procede y sigue al archivo cuando cambia. La [comparativa de mirabase.io/compare](https://mirabase.io/compare) contrasta siete capacidades de archivos y memoria con la documentación pública de cada proveedor (2026-11-26): acceso a archivos por ruta, historial de versiones y reversión, procedencia de las memorias, procedencia a nivel de versión y de pasaje, propagación de cambios en la fuente, olvido con deshacer y permisos acotados. Mirabase admite las siete; ningún otro sistema de la comparativa tiene más de cuatro documentadas por completo (OpenViking se comprobó el 2026-12-22).

| Sistema | Capacidades documentadas por completo | Cara a cara |
| --- | --- | --- |
| **Mirabase** | **7 / 7** | [Comparativa completa](https://mirabase.io/compare) |
| OpenViking | 4 / 7 | [Mirabase frente a OpenViking](https://mirabase.io/compare/openviking) |
| Hindsight | 3 / 7 | [Mirabase frente a Hindsight](https://mirabase.io/compare/hindsight) |
| Zep | 2 / 7 | [Mirabase frente a Zep](https://mirabase.io/compare/zep) |
| Letta | 1 / 7 | [Mirabase frente a Letta](https://mirabase.io/compare/letta) |
| Mem0 | 0 / 7 | [Mirabase frente a Mem0](https://mirabase.io/compare/mem0) |

Licencias y qué guarda cada sistema de código abierto: [docs/comparison.md](../comparison.md) (en inglés).

### ¿Puedo traer mis datos de Mem0, Zep, Letta, Hindsight u otro sistema de memoria?

Sí: con un solo comando, para Mem0, Zep, Graphiti, Letta, Hindsight, MemOS, almacenes de LangGraph y LangMem, Supermemory, Cognee y exportaciones de ChatGPT o Claude, y para cualquier otro en un formato JSON Lines documentado. `npx @mirabase/migrate <origen> <exportación>` lee la exportación que tienes en disco, nunca contacta con el otro servicio, imprime lo que va a escribir y lo importa cuando añades `--apply`; al ejecutarlo de nuevo añade lo nuevo, corrige en su sitio las memorias editadas y no escribe nada dos veces ([cómo migrar](#migrate)).

### ¿Qué resultados obtiene Mirabase en los benchmarks?

En 1 540 preguntas no adversarias de [LoCoMo](#benchmarks) respondidas por Claude Haiku, los paquetes de contexto de Mirabase usaron un 82 % menos de tokens de entrada por pregunta (5 510 en lugar de 31 299) y mantuvieron el 96 % de la exactitud del contexto completo (82,92 % frente a 86,10 %). En un conjunto de reserva sobre un proyecto sintético, los paquetes de contexto de Mirabase respondieron las 22 preguntas de 22 con 8 829 tokens en total, mientras que la búsqueda de los 20 mejores pasajes respondió 18 de 22 con 18 856. En el marco de evaluación EverOS, sobre 1 540 preguntas de LoCoMo y con el mismo modelo de respuesta para todos los sistemas (gpt-4.1-mini), Mirabase obtuvo un 82,21 %, por encima del 80,76 % de MemOS y del 64,20 % de Mem0 que recoge el artículo de EverMemOS (arXiv 2601.02163, tabla 1). Configuración y metodología: [Benchmarks](#benchmarks).

### ¿Cuánto cuesta Mirabase?

El motor de Mirabase es gratuito: es de código abierto bajo Apache-2.0, y un despliegue autoalojado no tiene cuota de almacenamiento ni de escrituras mensuales salvo que la definas. Mirabase Cloud tiene un plan gratuito con 1 GiB de almacenamiento, 10 000 escrituras y 10 millones de tokens de modelo al mes, y el registro no pide tarjeta ([Precios](https://mirabase.io/pricing)).

### ¿Puedo autoalojar Mirabase?

Sí: el motor completo está en este repositorio bajo Apache-2.0 y no envía telemetría de uso. Ejecútalo en un solo contenedor, con Docker Compose en una máquina, en Kubernetes con el chart de Helm o en tu propia cuenta de nube a partir de una plantilla, siempre con el mismo motor ([Despliegue](#despliegue), [Autoalojamiento](../self-hosting.md)).

### ¿Qué diferencia hay entre Mirabase y Mirabase Cloud?

Mirabase es el motor de código abierto; Mirabase Cloud es el servicio alojado en [mirabase.io](https://mirabase.io/es) que ejecuta el mismo motor y la misma API, así que tu código pasa de uno a otro sin cambios ([Mirabase Cloud](#mirabase-cloud), [ediciones](../editions.md)).

### ¿Qué agentes y frameworks funcionan con Mirabase?

Cualquier cliente MCP y cualquier cliente HTTP. `npx @mirabase/mcp install` escribe la configuración para Claude Code, Codex, Cursor, Windsurf, VS Code, Claude Desktop y DeepSeek Harness; hay SDK para TypeScript, Python y Go, e integraciones para LangChain, LangGraph, LlamaIndex, CrewAI, Google ADK, Mastra, el OpenAI Agents SDK y el Vercel AI SDK ([Integraciones](#integraciones)). · [Úsalo con tus herramientas](#which-tools-does-mirabase-work-with)

### ¿Qué debo saber antes de elegir Mirabase?

Tu propio motor no tiene cuota de almacenamiento ni de escrituras mensuales salvo que la definas, pero las copias de seguridad, las actualizaciones y el modelo de lenguaje corren de tu cuenta; Mirabase Cloud se encarga de ello, y su plan gratuito tiene cuotas que detienen el trabajo que las supera en lugar de cobrarlo. Los archivos entran y salen con una exportación y una importación, o con la CLI si superan los 16 MiB; las memorias y el historial de versiones todavía no se trasladan. Antes de la 1.0, una versión menor puede incluir cambios incompatibles, e incluso una versión de parche puede exigir detener el motor para una migración; ambos casos se indican en el [registro de cambios](../../CHANGELOG.md). Los detalles sobre límites, costes y destino de tu contenido están en [Before you choose](../faq.md#before-you-choose) (en inglés).

Más respuestas: [docs/faq.md](../faq.md) · [mirabase.io/faq](https://mirabase.io/faq).

<a id="deploy"></a>
## Despliegue

**¿Tengo que instalar una base de datos o un índice vectorial?** No con Docker, la plantilla de nube ni Mirabase Cloud. Las dos configuraciones de Docker inician los servicios que necesitan; la plantilla de nube crea una base de datos gestionada en tu propia cuenta en la nube y guarda en ella los vectores salvo que añadas un índice vectorial; [Mirabase Cloud](../editions.md) gestiona el almacenamiento por ti. En Kubernetes conectas tu propia base de datos.

| Despliegue | Base de datos principal | Búsqueda vectorial | Archivos originales |
| --- | --- | --- | --- |
| [Un contenedor](#ejecútalo-en-un-solo-contenedor) o [entorno inicial de Compose](../../compose.quickstart.yml) | Incluida en local | Búsqueda densa exacta sobre los vectores de la base de datos principal, hasta 50 000 fragmentos por ámbito de forma predeterminada; añade un índice vectorial para despliegues más grandes | Volumen local |
| [Compose completo en una máquina](../../docker-compose.yml) | Contenedor local | Índice vectorial en el mismo host | Almacén de objetos local |
| [Autoalojado en tu cuenta en la nube](../self-hosting.md#aws) | Una base de datos gestionada que crea la plantilla | La base de datos principal por defecto, o un índice vectorial existente mediante `VectorIndexUrl` | Almacenamiento de objetos |
| [Kubernetes](../self-hosting.md#kubernetes) | La aportas tú | Un índice vectorial por defecto, o la base de datos principal con los valores mínimos | Almacén de objetos o volumen persistente |

Para producción, usa el stack de una máquina: el motor con su base de datos, su índice vectorial y su almacén de objetos, configurado por un script. Si el entorno inicial está en marcha, detenlo antes (`docker compose -f compose.quickstart.yml down` en su directorio conserva sus datos): ambos usan el puerto 4010. Desde un clon, o desde el directorio `mirabase` que ya tengas (entonces omite la primera línea):

```bash
git clone --branch v0.12.0 --depth 1 https://github.com/mirabase/mirabase.git && cd mirabase
./scripts/self-host.sh up
./scripts/self-host.sh models
eval "$(./scripts/self-host.sh client-env)"
mirabase web --open
```

1. `./scripts/self-host.sh up` genera los secretos, levanta el stack y guarda la clave raíz. El primer arranque descarga la imagen del motor y un modelo de embeddings de 610 MiB. Para un dominio con HTTPS automático, pon `MIRABASE_DOMAIN` en `.env` antes de este primer `up` (ver Producción más abajo).
2. `./scripts/self-host.sh models` configura un modelo para memorias y respuestas: antes, exporta una clave de proveedor (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, …) o inicia Ollama. Pregunta antes de cambiar nada; la búsqueda por significado funciona sin él.
3. `eval "$(./scripts/self-host.sh client-env)"` carga la dirección de la API y la clave raíz en esta shell, para la CLI y los SDK. La clave raíz lo puede todo: usa esta shell para administrar Mirabase y da a cada agente su propia clave (ver Producción más abajo).
4. `mirabase web --open` sirve la consola en `http://127.0.0.1:4011` en la máquina donde lo ejecutas y la abre en el navegador: archivos y sus versiones, memorias y sus fuentes, lo que recibe un agente para una pregunta, los agentes conectados con sus Spaces, claves, miembros y la cola de procesamiento. Instala antes la CLI: `brew tap mirabase/tap && brew trust --tap mirabase/tap && brew install mirabase/tap/mirabase` o `npm install -g @mirabase/cli`. Si el motor está en un servidor, ejecútalo en tu propio ordenador con la dirección de la API del servidor y una clave.

¿Quieres evaluarlo primero en local? El entorno inicial de [Inicio rápido](#inicio-rápido) se levanta con un comando. `./scripts/self-host.sh doctor` comprueba en cualquier momento los requisitos, los contenedores y los modelos ([Autoalojamiento](../self-hosting.md#docker-compose-one-machine)).

<details><summary>Producción: dominio con TLS, claves, copias de seguridad y actualizaciones</summary>

- **Un dominio con certificados automáticos:** apunta el nombre a esta máquina, abre los puertos 80 y 443 y pon `MIRABASE_DOMAIN` en `.env` antes del primer `up`; un proxy incluido obtiene los certificados ([cómo](../self-hosting.md#docker-compose-one-machine)).
- **Una clave por agente:** nunca des la clave raíz a un agente; emite para cada uno una clave limitada a sus Spaces ([docs/mcp.md](../mcp.md#give-the-agent-its-own-key), [Claves](../self-hosting.md#keys)).
- **Copias de seguridad y actualizaciones:** `./scripts/self-host.sh backup` y `restore` (en el entorno inicial y el stack de una máquina; en Kubernetes, `./scripts/self-host-k8s.sh`; en AWS, `./scripts/self-host-aws.sh`); para actualizar, haz una copia, actualiza la copia del repositorio y ejecuta `docker compose up -d --wait` ([Copias de seguridad](../self-hosting.md#backups), [Actualizaciones](../self-hosting.md#upgrading)).
- **Dimensionamiento y escalado:** [Dimensionamiento](../self-hosting.md#sizing), [Escalado](../self-hosting.md#scaling).

</details>

<details><summary>Compara las cuatro opciones de despliegue: entorno inicial, una máquina, Kubernetes, tu cuenta en la nube</summary>

Las cuatro opciones de despliegue usan la misma imagen y las mismas migraciones, y solo difieren en los controladores y el número de réplicas. En una sola máquina, `./scripts/self-host.sh up` configura e inicia el stack completo de Docker Compose con un comando. Los archivos de Compose, el chart de Helm y la plantilla de nube inician por defecto la imagen publicada del motor; también puedes ejecutar una imagen [compilada desde esta copia](../self-hosting.md#build-the-image).

| | Entorno inicial | Una máquina | Kubernetes | Tu cuenta en la nube |
|---|---|---|---|---|
| Para | Probar y desarrollar | Producción en una máquina para un equipo o una herramienta interna | Una empresa con un equipo de plataforma | Un equipo que quiere su propia cuenta en la nube |
| Ejecuta | Motor, base de datos y un pequeño modelo de embeddings; originales en un volumen local; búsqueda dentro de la base de datos | Motor, base de datos, índice vectorial, almacén de objetos, proxy TLS opcional | Réplicas de API y workers; tu base de datos y tu almacenamiento gestionados | Servicios de contenedores gestionados, una base de datos gestionada, almacenamiento de objetos, un balanceador de carga |
| Inicio | [Un comando, o tres desde un clon](#inicio-rápido) | [`./scripts/self-host.sh up`](../self-hosting.md#docker-compose-one-machine) (o paso a paso: `init`, `docker compose up -d --wait` y luego `docker compose run --rm -T bootstrap`) | [Dos Secrets y luego `helm install`](../self-hosting.md#kubernetes) | [Despliega el stack y ejecuta tres tareas que se realizan una sola vez](../self-hosting.md#aws) |
| Modelos | Un pequeño modelo de embeddings local; el modelo de respuesta que eliges con `./scripts/setup-models.sh` | Un pequeño modelo de embeddings local; un modelo de chat que añades con `./scripts/self-host.sh models` | Endpoints que indicas en `config` para la búsqueda semántica y las memorias, o el modelo de embeddings incluido en el chart (`embeddings.enabled=true`) para la búsqueda semántica; la búsqueda por palabras funciona antes | Endpoints que indicas como parámetros del stack para la búsqueda semántica y las memorias; la búsqueda por palabras funciona antes |
| Escala | Un proceso; búsqueda densa exacta hasta 50 000 fragmentos por ámbito de búsqueda de forma predeterminada, y el índice vectorial del stack de una máquina para ámbitos mayores | Una máquina; añade procesos worker a medida que crece la carga | La API y los workers escalan por separado | La API y los workers escalan por separado, como en Kubernetes; define `VectorIndexUrl` para ámbitos de búsqueda de más de 50 000 fragmentos |
| Guía | [Entorno inicial](../self-hosting.md#starter) | [Docker Compose](../self-hosting.md#docker-compose-one-machine) | [Kubernetes](../self-hosting.md#kubernetes) | [Tu cuenta en la nube](../self-hosting.md#aws) |

</details>

<details><summary>Soporte de plataformas</summary>

| Plataforma | Entorno inicial y Compose | Notas |
|---|---|---|
| macOS, Apple silicon e Intel | Sí | Docker Desktop, OrbStack o Colima. La CLI se instala con Homebrew o npm y está compilada para ambas arquitecturas. El entorno inicial y Compose están probados en Apple silicon |
| Linux x86-64 y arm64 | Sí | Imágenes multiarquitectura del motor firmadas (amd64 y arm64), con SBOM. La CI ejecuta el inicio rápido en x86-64 en cada cambio, y en x86-64 y arm64 en cada versión |
| Windows 11 | Mediante WSL 2 | Compatible mediante WSL 2 con la integración de Docker Desktop (o PowerShell para el entorno inicial: [docs/configuration.md](../configuration.md#windows-without-wsl)) |
| Kubernetes 1.28 o superior | Chart de Helm | Chart de Helm oficial, publicado como artefacto OCI con cada versión. En cada cambio del chart, la CI lo instala en un clúster de Kubernetes, abre un tenant, escribe, busca y lo actualiza, y valida los manifiestos con los esquemas de Kubernetes 1.28. El chart también está verificado en un clúster real |

</details>

## Mirabase Cloud

Mirabase Cloud ejecuta el mismo motor y la misma API como servicio alojado en [mirabase.io](https://mirabase.io). Inicia sesión en [console.mirabase.io](https://console.mirabase.io) con GitHub o con un código enviado a tu correo, y crea una clave de API; la API está en `https://api.mirabase.io`, y los clientes MCP se conectan a `https://api.mirabase.io/mcp`.

**¿Cuánto cuesta Mirabase Cloud?** El plan gratuito incluye 1 GiB de almacenamiento, 10 000 escrituras y 10 millones de tokens de modelo al mes, y el registro no pide tarjeta: [Precios](https://mirabase.io/pricing).

<details><summary>Dirección predeterminada, telemetría y migración de datos</summary>

- Los SDK, la CLI y el instalador de MCP se conectan a `https://api.mirabase.io` salvo que les indiques otra dirección.
- **Sin cuotas al autoalojar.** Un despliegue autoalojado no tiene cuota de almacenamiento ni de escrituras mensuales salvo que la definas, y el motor no envía telemetría de uso. [docs/editions.md](../editions.md) explica las diferencias entre autoalojar y el servicio alojado.
- El código se mueve entre ambos sin cambios. La última versión de cada archivo se mueve con una exportación e importación de Space, y el destino reconstruye a partir de ellas las memorias con sus propios modelos ([qué se mueve y qué se queda](../editions.md#moving-data-between-deployments)).

</details>

<a id="integrations"></a>
## Integraciones

**¿Qué herramientas y frameworks se conectan a Mirabase?** Los agentes de código se conectan por MCP, las aplicaciones usan el SDK de TypeScript, Python o Go, la CLI monta y sincroniza un Space, y los adaptadores cubren frameworks de agentes en TypeScript y Python.

<details><summary>Clientes, SDK, frameworks y ejemplos</summary>

| Categoría | Incluido |
|---|---|
| Clientes de agentes | Servidor MCP en `/mcp`; configuraciones y un instalador para Claude Code, Codex, Cursor, Windsurf, VS Code, Claude Desktop y DeepSeek Harness (desde la 0.11.5) ([integrations/mcp](../../integrations/mcp/)); un plugin de agente con skills y hooks ([mirabase/skills](https://github.com/mirabase/skills)) |
| SDK | TypeScript (`@mirabase/sdk`), Python (`mirabase`), Go y una CLI en Go que monta y sincroniza un Space ([docs/sdks.md](../sdks.md#cli)) |
| Frameworks de TypeScript | Vercel AI SDK, LangChain.js, LangGraph.js, OpenAI Agents SDK, Mastra |
| Frameworks de Python | LangChain, LangGraph, LlamaIndex, OpenAI Agents SDK, CrewAI, Google ADK |
| Ejemplos | Chat con tus archivos, revisión de ramas, memoria por usuario, asistente de investigación, memoria para un agente de programación ([ejemplos](../../examples/README.md)) |

Consulta [docs/sdks.md](../sdks.md) para compilar los SDK y la CLI desde esta copia local, e [integrations/README.md](../../integrations/README.md) para los adaptadores de frameworks.

</details>

<details><summary>Instalar la CLI</summary>

La CLI `mirabase` monta y sincroniza un Space, y `mirabase web` sirve la consola en tu máquina ([docs/sdks.md](../sdks.md#cli)). `mirabase sync` y un montaje escriben en una rama para revisión: fusiónala con `mirabase branch merge` para publicar los cambios en main y en su búsqueda. Instala la CLI con Homebrew o npm, en macOS y Linux:

```bash
brew tap mirabase/tap && brew trust --tap mirabase/tap && brew install mirabase/tap/mirabase
npm install -g @mirabase/cli
```

También puedes descargar el archivo comprimido para tu plataforma desde la [página de versiones de GitHub](https://github.com/mirabase/mirabase/releases).

</details>

## Extender Mirabase

Amplía Mirabase con la API, el servidor MCP, las skills, el flujo de cambios y los webhooks, o un plugin: un proveedor de modelos, un parser de archivos o un hook de procesamiento. Para trabajar en el propio código, o para añadir una skill, un proveedor de modelos, una herramienta MCP, un parser de archivos o un hook de procesamiento, empieza por [docs/develop.md](../develop.md).

<details><summary>Puntos de extensión y guías</summary>

Mirabase se puede extender mediante la API HTTP (`/v2`, descrita por `GET /v2/openapi.yaml` y, para agentes, `GET /llms.txt`), el servidor MCP (`/mcp`, con conjuntos de herramientas y una superficie más pequeña en `/mcp/lean`), skills guardadas en un Space, el plugin de Claude Code ([mirabase/skills](https://github.com/mirabase/skills), configurado en [docs/mcp.md](../mcp.md#claude-code)), el feed de cambios y los webhooks, plugins de proveedores de modelos ([docs/providers.md](../providers.md)) y plugins que añaden analizadores de archivos y hooks de procesamiento. [docs/architecture.md](../architecture.md#extending-mirabase) recoge las recetas, las interfaces admitidas y sus límites.

</details>

## Hoja de ruta y solicitudes de funciones

La [Visión general de ingeniería](https://mirabase.io/roadmap/overview) relaciona cada componente con su código, su guía y lo que está previsto para él. Dinos qué construir a continuación. La hoja de ruta pública en [mirabase.io/roadmap](https://mirabase.io/roadmap) muestra lo que está en curso y lo que está previsto. Vota una idea o propón una nueva en [Discussions > Ideas](https://github.com/mirabase/mirabase/discussions/categories/ideas). [docs/roadmap.md](../roadmap.md) enumera las direcciones ya decididas.

<details><summary>Solicitar una función o proponer un cambio</summary>

- **Solicitar una función:** abre una [solicitud de función](https://github.com/mirabase/mirabase/issues/new?template=feature_request.yml). Describe primero el problema que intentas resolver y después lo que te gustaría que hiciera Mirabase.
- **¿Todavía es una pregunta abierta?** Inicia una discusión en [Ideas](https://github.com/mirabase/mirabase/discussions/categories/ideas).
- Los cambios en la API pública o en el modelo de datos pasan por el proceso `rfc` de [GOVERNANCE.md](../../.github/GOVERNANCE.md).

</details>

## Contribuir

Cualquiera puede abrir un issue sin preguntar antes: [informar de un error](https://github.com/mirabase/mirabase/issues/new?template=bug_report.yml), [solicitar una función](https://github.com/mirabase/mirabase/issues/new?template=feature_request.yml), [pedir que conectemos una herramienta](https://github.com/mirabase/mirabase/issues/new?template=integration_request.yml), [compartir un caso de uso](https://github.com/mirabase/mirabase/issues/new?template=use_case.yml), [señalar documentación poco clara](https://github.com/mirabase/mirabase/issues/new?template=documentation.yml) o [abrir un issue en blanco](https://github.com/mirabase/mirabase/issues/new?template=BLANK_ISSUE).

Las pull requests son bienvenidas: elige una tarea en [Start here](https://github.com/mirabase/mirabase/issues/151) o trae tu propia corrección. Los pasos están en [CONTRIBUTING.md](../../CONTRIBUTING.md).

<details><summary>Cómo se revisan las contribuciones y por dónde empezar</summary>

Cada pull request aprobada llega a `main` en un commit que te acredita con una línea `Co-authored-by`, y las notas de la siguiente versión te mencionan; después la pull request recibe la etiqueta `landed` y se cierra con un enlace a ese commit ([cómo llega a main](../../CONTRIBUTING.md#how-approved-pull-requests-reach-main-for-now)). Lee [CONTRIBUTING.md](../../CONTRIBUTING.md) para saber [dónde se necesita más ayuda](../../CONTRIBUTING.md#where-help-is-most-wanted), qué no aceptamos, la configuración, las pruebas que hay que ejecutar y cómo se revisan los cambios; [triage.md](../community/triage.md) indica con qué rapidez reciben respuesta los issues y las pull requests. Si usas Claude Code o Codex, lee [AGENTS.md](../../AGENTS.md): dile qué quieres construir y empezará con la estructura, los comandos y las reglas de este repositorio.

</details>

## Comunidad

- Preguntas, ideas y proyectos para compartir: [Discussions](https://github.com/mirabase/mirabase/discussions)
- Errores y solicitudes de funciones: [Issues](https://github.com/mirabase/mirabase/issues)
- Reportes de seguridad: [SECURITY.md](../../SECURITY.md), nunca en un issue público; lo que el contenido almacenado puede hacerle a un agente: [docs/security-model.md](../security-model.md)
- Tokens de diseño, componentes y guía de estilo de mirabase.io y de la consola: [mirabase/design-system](https://github.com/mirabase/design-system)
- Contribución: [CONTRIBUTING.md](../../CONTRIBUTING.md) · [Código de conducta](../../.github/CODE_OF_CONDUCT.md) · [Gobernanza](../../.github/GOVERNANCE.md)
- Dale una estrella al repositorio para que más desarrolladores encuentren Mirabase

<a href="https://star-history.com/#mirabase/mirabase&Date">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=mirabase/mirabase&type=Date&theme=dark">
    <img alt="Historial de estrellas de mirabase/mirabase: estrellas de GitHub a lo largo del tiempo" src="https://api.star-history.com/svg?repos=mirabase/mirabase&type=Date" width="600">
  </picture>
</a>

## Licencia

[Apache License 2.0](../../LICENSE). Consulta también [NOTICE](../../NOTICE). La licencia no cubre el nombre ni el logotipo de Mirabase: consulta [TRADEMARKS.md](../../.github/TRADEMARKS.md).
