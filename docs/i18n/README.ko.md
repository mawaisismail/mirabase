<p align="center"><a href="https://github.com/mirabase/mirabase/blob/main/docs/assets/films/mirabase.mp4"><img src="../assets/films/mirabase.gif" alt="Mirabase: Better context, smarter AI. Many agents. One memory." width="820"></a></p>

**Mirabase는 AI 에이전트를 위한 오픈 소스 컨텍스트 시스템입니다. 에이전트에게 더 나은 컨텍스트를 제공하는 데 필요한 모든 것을 갖추고 있습니다.** Context Compiler는 버전 관리되는 파일, 검색 가능한 지식, 장기 메모리를 작업마다 출처가 달린 컨텍스트 팩 하나로 토큰 예산 안에서 만들고, 에이전트 네트워크 전체에서 일관되게 유지합니다. Claude Code, Codex, Cursor 등의 MCP 클라이언트는 하나의 Space를 공유하고, 애플리케이션은 REST API나 TypeScript, Python, Go SDK로 접근하며, 각자 자신의 권한을 가집니다. Mirabase는 Apache-2.0 라이선스입니다. 직접 호스팅하거나, 같은 엔진과 API로 운영되는 [Mirabase Cloud](https://mirabase.io)를 사용할 수 있습니다.

Claude Code가 `launch.md`에서 출시일을 금요일에서 월요일로 변경합니다. Mirabase가 변경 사항을 색인한 뒤 새 채팅에서 Codex에 출시일을 물어보세요. Codex는 이전 대화를 읽지 않고도 **월요일**이라고 답하고 근거가 된 파일 버전을 제시할 수 있습니다. [Docker Compose로 인수인계 체험하기](../mcp.md#pick-up-the-starter-demo).

**입력 토큰 82% 절감, 전체 컨텍스트 정확도의 96%.** Claude Haiku가 답변한 [LoCoMo](#벤치마크)의 비적대적 질문 1,540개에서 Mirabase 컨텍스트 팩은 질문당 입력 토큰을 82% 줄였고(31,299개 대신 5,510개), 전체 컨텍스트 정확도의 96%를 유지했습니다(86.10% 대비 82.92%). 합성 프로젝트 홀드아웃 질문 세트에서는 Mirabase 컨텍스트 팩이 총 8,829 토큰으로 22문항을 모두 맞혔고, 상위 20개 구절 검색은 18,856 토큰으로 22문항 중 18문항을 맞혔습니다. EverOS 평가 프레임워크의 LoCoMo 1,540문항에서 모든 시스템에 같은 답변 모델(gpt-4.1-mini)을 사용했을 때 Mirabase는 82.21%를 기록해, EverMemOS 논문(arXiv 2601.02163, 표 1)이 보고한 MemOS 80.76%와 Mem0 64.20%를 앞섰습니다.

[로컬에서 실행하기](#하나의-컨테이너에서-실행하기) · [에이전트 연결하기](#에이전트나-코드-연결하기) · [Mirabase 셀프 호스팅하기](#배포) · [벤치마크 보기](../benchmarks.md)

<p align="center"><img alt="Mirabase 콘솔의 메모리 그래프: 먼저 전체 맵이 보이고, 포인터가 메모리 'The Tern launch is on March 18.'로 이동하면 그 출처 파일 세 개가 강조됩니다. 화면이 그 주변으로 확대되고, 출처를 나열한 카드가 열린 뒤, 다시 전체 맵으로 축소됩니다." src="../assets/films/console-graph.gif" width="820"></p>
<p align="center"><sub><strong>에이전트의 메모리를 출처까지 추적하세요.</strong> 콘솔(<code>mirabase web</code>)의 인터랙티브 그래프에서 메모리를 선택하면 그 근거가 되는 파일이 표시됩니다. 추출된 각 메모리는 출처 버전과 문장을 인용합니다.</sub></p>

<!-- badges:start -->
<p align="center">
  <a href="https://github.com/mirabase/mirabase/releases/latest"><img src="https://img.shields.io/github/v/release/mirabase/mirabase" alt="최신 릴리스"></a>
  <a href="https://github.com/mirabase/mirabase/actions/workflows/ci.yml"><img src="https://github.com/mirabase/mirabase/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI · main"></a>
  <a href="https://github.com/mirabase/mirabase/actions/workflows/codeql.yml"><img src="https://github.com/mirabase/mirabase/actions/workflows/codeql.yml/badge.svg?branch=main" alt="CodeQL · main"></a>
  <a href="https://scorecard.dev/viewer/?uri=github.com/mirabase/mirabase"><img src="https://api.scorecard.dev/projects/github.com/mirabase/mirabase/badge" alt="OpenSSF Scorecard"></a>
  <a href="https://github.com/mirabase/mirabase/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-blue.svg" alt="Apache-2.0"></a>
  <a href="https://github.com/mirabase/mirabase"><img src="https://img.shields.io/github/stars/mirabase/mirabase" alt="GitHub stars"></a>
</p>

<details><summary>패키지, 연동, 릴리스 검증, 커뮤니티</summary>

<p align="center">
  <strong>CLI, SDK 및 API</strong><br>
  <a href="https://www.npmjs.com/package/@mirabase/cli"><img src="https://img.shields.io/npm/v/@mirabase/cli?label=npm%20CLI" alt="npm @mirabase/cli"></a>
  <a href="https://github.com/mirabase/homebrew-tap"><img src="https://img.shields.io/badge/Homebrew-CLI-FBB040.svg" alt="Homebrew mirabase/tap/mirabase"></a>
  <a href="https://www.npmjs.com/package/@mirabase/sdk"><img src="https://img.shields.io/npm/v/@mirabase/sdk?label=npm%20SDK" alt="npm @mirabase/sdk"></a>
  <a href="https://pypi.org/project/mirabase/"><img src="https://img.shields.io/pypi/v/mirabase?label=PyPI%20SDK" alt="PyPI mirabase"></a>
  <a href="https://pkg.go.dev/github.com/mirabase/mirabase/sdk-go"><img src="https://pkg.go.dev/badge/github.com/mirabase/mirabase/sdk-go.svg" alt="Mirabase Go SDK"></a>
  <a href="https://github.com/mirabase/mirabase/blob/main/schema/tsp-output/developer/openapi.public.yaml"><img src="https://img.shields.io/badge/OpenAPI-3.1-6BA539.svg" alt="OpenAPI 3.1"></a>
</p>

<p align="center">
  <strong>다운로드 및 이미지 풀 횟수</strong><br>
  <a href="https://www.npmjs.com/package/@mirabase/cli"><img src="https://img.shields.io/npm/dm/@mirabase/cli?label=npm%20CLI" alt="npm @mirabase/cli downloads per month"></a>
  <a href="https://www.npmjs.com/package/@mirabase/sdk"><img src="https://img.shields.io/npm/dm/@mirabase/sdk?label=npm%20SDK" alt="npm @mirabase/sdk downloads per month"></a>
  <a href="https://pypi.org/project/mirabase/"><img src="https://img.shields.io/pypi/dm/mirabase?label=PyPI%20SDK" alt="PyPI mirabase downloads per month"></a>
  <a href="https://github.com/mirabase/mirabase/releases"><img src="https://img.shields.io/github/downloads/mirabase/mirabase/total?label=GitHub%20releases" alt="GitHub release asset downloads"></a>
  <a href="https://hub.docker.com/r/mirabase/mirabase-engine"><img src="https://img.shields.io/docker/pulls/mirabase/mirabase-engine?label=Docker%20Hub" alt="Docker Hub pulls · mirabase/mirabase-engine"></a>
</p>

<p align="center">
  <strong>배포 및 릴리스 검증</strong><br>
  <a href="https://github.com/mirabase/mirabase/pkgs/container/mirabase-engine"><img src="https://img.shields.io/badge/GHCR-engine-2563EB.svg" alt="Mirabase 엔진 이미지"></a>
  <a href="https://github.com/mirabase/mirabase/pkgs/container/charts%2Fmirabase"><img src="https://img.shields.io/badge/Helm-OCI%20chart-0F1689.svg" alt="Mirabase Helm 차트"></a>
  <a href="https://github.com/mirabase/mirabase/blob/main/docs/self-hosting.md#verify-a-release"><img src="https://img.shields.io/badge/Sigstore-verify-246BCE.svg" alt="릴리스 서명 확인"></a>
  <a href="https://www.npmjs.com/package/@mirabase/migrate"><img src="https://img.shields.io/npm/v/@mirabase/migrate?label=npm%20migrate" alt="npm @mirabase/migrate"></a>
</p>

<p align="center">
  <strong>npm의 TypeScript 통합 패키지</strong><br>
  <a href="https://www.npmjs.com/package/@mirabase/langchain"><img src="https://img.shields.io/npm/v/@mirabase/langchain?label=LangChain" alt="npm @mirabase/langchain"></a>
  <a href="https://www.npmjs.com/package/@mirabase/langgraph"><img src="https://img.shields.io/npm/v/@mirabase/langgraph?label=LangGraph" alt="npm @mirabase/langgraph"></a>
  <a href="https://www.npmjs.com/package/@mirabase/mastra"><img src="https://img.shields.io/npm/v/@mirabase/mastra?label=Mastra" alt="npm @mirabase/mastra"></a>
  <a href="https://www.npmjs.com/package/@mirabase/openai-agents"><img src="https://img.shields.io/npm/v/@mirabase/openai-agents?label=OpenAI%20Agents" alt="npm @mirabase/openai-agents"></a>
  <a href="https://www.npmjs.com/package/@mirabase/vercel-ai"><img src="https://img.shields.io/npm/v/@mirabase/vercel-ai?label=Vercel%20AI%20SDK" alt="npm @mirabase/vercel-ai"></a>
</p>

<p align="center">
  <strong>PyPI의 Python 통합 패키지</strong><br>
  <a href="https://pypi.org/project/mirabase-langchain/"><img src="https://img.shields.io/pypi/v/mirabase-langchain?label=LangChain" alt="PyPI mirabase-langchain"></a>
  <a href="https://pypi.org/project/mirabase-langgraph/"><img src="https://img.shields.io/pypi/v/mirabase-langgraph?label=LangGraph" alt="PyPI mirabase-langgraph"></a>
  <a href="https://pypi.org/project/mirabase-crewai/"><img src="https://img.shields.io/pypi/v/mirabase-crewai?label=CrewAI" alt="PyPI mirabase-crewai"></a>
  <a href="https://pypi.org/project/mirabase-llamaindex/"><img src="https://img.shields.io/pypi/v/mirabase-llamaindex?label=LlamaIndex" alt="PyPI mirabase-llamaindex"></a>
  <a href="https://pypi.org/project/mirabase-openai-agents/"><img src="https://img.shields.io/pypi/v/mirabase-openai-agents?label=OpenAI%20Agents" alt="PyPI mirabase-openai-agents"></a>
</p>

<p align="center">
  <strong>MCP 서버 및 에이전트 도구</strong><br>
  <a href="https://www.npmjs.com/package/@mirabase/mcp"><img src="https://img.shields.io/npm/v/@mirabase/mcp?label=npm%20MCP" alt="npm @mirabase/mcp"></a>
  <a href="https://github.com/mirabase/mirabase/blob/main/server.json"><img src="https://img.shields.io/badge/MCP-server.json-30363D.svg" alt="Mirabase MCP 서버"></a>
  <a href="https://github.com/mirabase/skills"><img src="https://img.shields.io/badge/agent%20skills-mirabase%2Fskills-111111.svg" alt="Agent skills: mirabase/skills"></a>
  <a href="https://glama.ai/mcp/servers/mirabase/mirabase"><img src="https://glama.ai/mcp/servers/mirabase/mirabase/badges/score.svg" alt="Mirabase MCP server – quality and maintenance score on Glama"></a>
  <a href="https://mcptry.com/servers/io.github.mirabase/mirabase"><img src="https://mcptry.com/badge/io.github.mirabase/mirabase" alt="mcptry"></a>
  <a href="https://www.tensorblock.co/mcp/servers/github-mirabase-mirabase-9d96dd51"><img src="https://mcp-index.tensorblock.co/v1/servers/github-mirabase-mirabase-9d96dd51/badge.svg" alt="TensorBlock MCP Index"></a>
</p>

<p align="center">
  <strong>Mirabase Cloud에 연결</strong><br>
  <a href="https://cursor.com/en/install-mcp?name=mirabase&amp;config=eyJ1cmwiOiJodHRwczovL2FwaS5taXJhYmFzZS5pby9tY3AifQ=="><img src="https://cursor.com/deeplink/mcp-install-dark.svg" alt="Cursor에 Mirabase 추가"></a>
  <a href="https://insiders.vscode.dev/redirect/mcp/install?name=mirabase&amp;config=%7B%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A//api.mirabase.io/mcp%22%7D"><img src="https://img.shields.io/badge/VS_Code-Install_MCP_server-0098FF?logo=visualstudiocode&amp;logoColor=white" alt="VS Code에 Mirabase 설치"></a>
</p>

<p align="center">
  <strong>빌드 및 기여</strong><br>
  <a href="https://github.com/mirabase/mirabase/actions/workflows/image-cold-build.yml"><img src="https://github.com/mirabase/mirabase/actions/workflows/image-cold-build.yml/badge.svg?branch=main" alt="Image cold build · main"></a>
  <a href="https://github.com/mirabase/mirabase/actions/workflows/helm-kind.yml"><img src="https://github.com/mirabase/mirabase/actions/workflows/helm-kind.yml/badge.svg?branch=main" alt="Helm chart on kind · main"></a>
  <a href="https://github.com/mirabase/mirabase/actions/workflows/homebrew-verify.yml"><img src="https://github.com/mirabase/mirabase/actions/workflows/homebrew-verify.yml/badge.svg?branch=main" alt="Homebrew · main"></a>
  <a href="https://github.com/mirabase/mirabase/actions/workflows/dco.yml"><img src="https://github.com/mirabase/mirabase/actions/workflows/dco.yml/badge.svg?event=pull_request" alt="DCO · pull requests"></a>
  <a href="https://github.com/mirabase/mirabase/blob/main/CONTRIBUTING.md#commits"><img src="https://img.shields.io/badge/DCO-git%20commit%20--s-238636.svg" alt="Developer Certificate of Origin · git commit -s"></a>
</p>

<p align="center">
  <strong>커뮤니티</strong><br>
  <a href="https://github.com/mirabase/mirabase/graphs/contributors"><img src="https://img.shields.io/github/contributors/mirabase/mirabase" alt="기여자"></a>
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

<p align="center"><a href="https://mirabase.io">웹사이트</a> · <a href="https://mirabase.io/developers">문서</a> · <a href="https://mirabase.io/compare">비교</a> · <a href="https://mirabase.io/pricing">요금</a> · <a href="https://mirabase.io/roadmap">로드맵</a> · <a href="https://mirabase.io/roadmap/overview">엔지니어링 개요</a></p>

## Mirabase란 무엇인가요?

Mirabase는 Apache-2.0 라이선스로 공개된, AI 에이전트를 위한 오픈 소스 컨텍스트 시스템입니다. 하나의 엔진이 버전 관리되는 파일 시스템, 지식 베이스, 장기 메모리를 같은 데이터 위에서 유지하고, Context Compiler가 작업마다 출처가 달린 컨텍스트 팩 하나를 토큰 예산 안에서 돌려줍니다. 직접 셀프 호스팅하거나, 같은 엔진과 API를 [mirabase.io](https://mirabase.io)에서 호스팅 서비스로 제공하는 Mirabase Cloud를 사용할 수 있습니다. [문서](https://mirabase.io/developers) · [비교](https://mirabase.io/compare) · [요금](https://mirabase.io/pricing) · [자주 묻는 질문](#자주-묻는-질문)

**파일이 바뀌면 에이전트들은 어떻게 동기화를 유지할까요?** 팀이 `launch.md`의 출시일을 금요일에서 월요일로 바꿨다고 해 봅시다. 다음 에이전트는 현재 버전에서 월요일을 찾고, diff를 확인한 뒤 `POST /v2/retrieval/context`를 호출해 토큰 예산 안에서 출처가 달린 구절을 받습니다. 언어 모델을 연결하면 Mirabase는 백그라운드에서 메모리를 추출해 각각을 출처 버전과 문장에 연결하고, 파일이 바뀌면 갱신합니다.

**원본과 연결된 하나의 컨텍스트 계층.** Mirabase는 파일, 지식, 메모리를 같은 데이터 위에 구축하고, 언어 모델을 연결하면 파일이 바뀔 때마다 백그라운드에서 메모리를 갱신합니다. 그래서 Claude Code, Codex 및 기타 MCP 클라이언트가 같은 Space를 읽고 씁니다. 에이전트를 바꾸거나 작업을 넘겨도 다음 에이전트는 같은 파일, 지식, 메모리에서 시작합니다. 이 계층이 없으면 파일, 검색 인덱스, 메모리 스토어, 에이전트별 메모가 따로 보관됩니다. 원본 파일이 바뀌어도 거기서 만든 메모리는 갱신되지 않고, 같은 네트워크의 에이전트들이 서로 다른 사실을 바탕으로 움직이게 됩니다.

- **파일 시스템.** 변경할 때마다 불변 버전이 생기며, 에이전트는 main에서든 브랜치에서든 비교하고 되돌릴 수 있습니다. 파일과 대화는 REST 또는 MCP로 들어옵니다.
- **지식 베이스.** main에 쓴 텍스트는 다음 요청부터 단어로 검색할 수 있습니다. 이어서 워커가 표를 포함해 모든 파일 버전을 파싱하고 전문 검색과 시맨틱 검색을 위해 색인합니다.
- **장기 메모리.** 파일과 대화에서 추출한 각 메모리는 출처 버전과 문장을 인용하고 파일이 바뀌면 그에 맞춰 바뀝니다. 대체된 사실은 기록에 남습니다. 직접 쓰는 메모리에도 출처를 붙일 수 있습니다.
- **Context Compiler.** 한 번의 호출로 작업에 필요한 출처가 달린 구절과 메모리를 토큰 예산 안에서 돌려줍니다. LoCoMo 질문 1,540개에서 전체 컨텍스트보다 입력 토큰이 82% 적었고, 정확도는 그 96%였습니다([벤치마크](#벤치마크)).

**Mirabase는 다른 메모리 시스템과 비교해 어떤가요?** [mirabase.io/compare](https://mirabase.io/compare)가 각 벤더의 공개 문서와 대조해 확인하는 파일과 메모리 기능 일곱 가지 가운데 Mirabase는 일곱 가지를 모두 지원합니다. 공개 문서에 온전히 설명된 항목은 OpenViking이 네 가지, Hindsight가 세 가지, Zep이 두 가지, Letta가 한 가지이고 Mem0은 없습니다([자주 묻는 질문](#faq)).

<img alt="영상: 'Memory and'와 'for agents.' 사이의 파란색 단어가 files, versions, branches, permissions, Spaces, knowledge로 차례로 바뀌고 마지막에 more에서 멈춥니다. 이어서 네 개의 제목에 맞춰 아키텍처 다이어그램의 각 부분이 차례로 강조됩니다. Files first(파일 시스템), Indexed history(지식 베이스), Cited memory(장기 메모리), Compiled to fit(Context Compiler) 순입니다. 컴파일러에서 'Your agent or app'으로 돌아가는 화살표는 작업마다 토큰 예산 안에서 컨텍스트 팩 하나가 반환되고, 팩의 모든 항목에 출처가 표시된다는 뜻입니다. 마지막에 'Optimal context for your agents.'와 mirabase.io가 나옵니다." src="../assets/films/00-layers-compiler.gif" width="820">

<a id="which-tools-does-mirabase-work-with"></a>
## Mirabase는 어떤 도구와 함께 쓸 수 있나요?

Mirabase는 이미 쓰고 있는 에이전트, 채팅 앱, 워크스페이스, 프레임워크에 연결됩니다. 각 도구는 MCP, CLI 또는 SDK 패키지로 연결되며, 모두 파일, 지식, 메모리가 담긴 같은 Space에서 작업할 수 있습니다.

| 도구 | Mirabase가 하는 일 | 설정 |
| --- | --- | --- |
| Claude Code, Codex, Cursor, Windsurf, VS Code, Claude Desktop, DeepSeek Harness | 연결된 각 에이전트에 파일, 검색, 메모리, 컨텍스트 팩을 위한 MCP 도구를 제공합니다 | `npx @mirabase/mcp install` ([모든 클라이언트](../mcp.md#all-clients-on-this-machine)) |
| Gemini CLI, goose | 에이전트에 파일, 검색, 메모리, 컨텍스트 팩을 위한 MCP 도구를 제공합니다 | 설정 붙여넣기: [Gemini CLI](../../integrations/mcp/hosts/gemini-cli/README.md) · [goose](../../integrations/mcp/hosts/goose/README.md) |
| Claude, ChatGPT | 로그인해서 쓰는 커넥터로 Mirabase Cloud의 Space를 채팅에 가져옵니다 | `https://api.mirabase.io/mcp`를 커넥터로 추가 ([호스팅 채팅 앱](../mcp.md#hosted-chat-apps)) |
| Orca | Orca가 한 호스트에서 실행하는 에이전트들에게 공유 Mirabase 서버 하나를 제공합니다 | `/mcp` 주소와 `Authorization` 헤더로 사용자 지정 서버 추가 ([Orca](../mcp.md#orca)) |
| Multica | Multica 에이전트마다 자체 키로 연결해, 각 에이전트의 쓰기에 그 에이전트의 이름이 남습니다 | 에이전트의 MCP 탭 ([Multica](../mcp.md#multica)) |
| Obsidian | 볼트의 노트, 첨부 파일, 캔버스를 에이전트가 검색하는 버전 관리 파일로 가져옵니다 | `mirabase sync <vault> --space <id> --once` 실행 후 출력된 브랜치를 병합 ([Obsidian](../sdks.md#import-an-obsidian-vault)) |
| 여러 git worktree에서 실행하는 Claude Code와 Codex | 인계, 파일 편집 임대, 역할별 키로 병렬 세션을 조율합니다 | Claude Code에서 `/mirabase:team-init` 실행 후 다른 worktree마다 `/mirabase:team-assign` 실행, Codex는 `--codex` 추가 ([mirabase/skills](https://github.com/mirabase/skills#several-agents-on-one-project)) |
| LangChain, LangGraph, LlamaIndex, OpenAI Agents SDK, Mastra, CrewAI, Vercel AI SDK | 프레임워크에 따라 Mirabase 도구, 리트리버 또는 메모리 스토어를 추가합니다 | npm 및 PyPI 패키지 ([연동](../../integrations/README.md#integrations)) |

## 빠른 시작

**Mirabase는 어떻게 시작하나요?**

- **AI 도구에서, 설치 없이.** Claude, ChatGPT, Cursor, Claude Code 또는 Codex를 Mirabase Cloud에 연결하세요: [도구 고르기](../mcp.md#pick-your-ai-tool). Cursor나 VS Code는 클릭 한 번으로 추가됩니다: [Cursor](https://cursor.com/en/install-mcp?name=mirabase&config=eyJ1cmwiOiJodHRwczovL2FwaS5taXJhYmFzZS5pby9tY3AifQ==), [VS Code](https://insiders.vscode.dev/redirect/mcp/install?name=mirabase&config=%7B%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A%2F%2Fapi.mirabase.io%2Fmcp%22%7D).
- **코드에서, Cloud 키로.** [REST API 또는 SDK](../sdks.md)를 사용하세요.
- **내 컴퓨터에서.** 아래 안내대로 직접 실행하세요.

모델 키 없이 쓰기, 버전 기록, 검색을 시험해 보려면 [Docker 컨테이너 하나를 실행하세요](#하나의-컨테이너에서-실행하기). 코딩 어시스턴트를 설정하려면 [에이전트에게 스타터 설치를 맡기세요](#에이전트에게-설정-맡기기).

**다른 메모리 시스템을 쓰고 계신가요?** [명령 하나로 메모리, 대화, 문서를 옮길 수 있습니다](#migrate).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/quickstart-flow-ko-dark.svg">
  <img alt="Mirabase를 어디서 실행할까요? 내 머신(Docker) → 로컬 스타터: Claude Code 또는 Codex로 자동 설정하기 / 설치 스크립트 실행하기 → 메모리와 답변을 위한 모델 설정 (제공업체 키 또는 Ollama) → MCP로 에이전트 연결, 또는 SDK·CLI·REST API 사용. 서버 운영 없이 → Mirabase Cloud: console.mirabase.io에 로그인하고 API 키 만들기 → MCP로 에이전트 연결, 또는 SDK·CLI·REST API 사용." src="../assets/quickstart-flow-ko-light.svg" width="560">
</picture>

| | 셀프 호스팅 | Mirabase Cloud |
| --- | --- | --- |
| 시작 방법 | [에이전트에게 설정 맡기기](#에이전트에게-설정-맡기기) 또는 [설치 스크립트 실행하기](#설치-스크립트-실행하기) | [GitHub 또는 이메일로 로그인](https://console.mirabase.io)하고 API 키 만들기([자세히](#mirabase-cloud-사용하기)) |
| 필요한 것 | 메모리 6 GiB와 여유 디스크 12 GB를 갖춘 Docker | GitHub 계정 또는 이메일 주소 |
| 모델 | 로컬 시맨틱 검색 내장. 메모리와 출처가 달린 답변에 쓸 언어 모델을 고르세요: 공급자 키 또는 Ollama | 포함: 가입 직후부터 시맨틱 검색, 메모리 추출, 출처가 달린 답변을 쓸 수 있습니다 |
| API 주소 | `http://127.0.0.1:4010` | `https://api.mirabase.io` |
| 적합한 경우 | 데이터를 완전히 직접 관리: 로컬 Docker 빠른 시작부터 서버 한 대, Kubernetes, 자체 클라우드 계정의 프로덕션까지([배포](#배포)) | 같은 엔진과 API를 관리형 서비스로 사용: 모델 포함, MCP 클라이언트는 OAuth로 로그인, 운영할 서버 없음 |
| 비용 | Apache-2.0 오픈 소스로 무료. 스토리지와 월간 쓰기 할당량 없음, 사용 텔레메트리 없음 | 무료 플랜: 스토리지 1 GiB, 월 10,000회 쓰기, 월 1,000만 모델 토큰. 카드 불필요([요금](https://mirabase.io/pricing)) |

<a id="migrate"></a>
### Mem0, Zep, Letta, Hindsight 등에서 옮겨 오기

`@mirabase/migrate`는 디스크에 있는 내보내기 파일을 읽습니다. 다른 서비스에 접속하지 않으며 그 서비스의 자격 증명도 요구하지 않습니다. 무엇을 쓸지 정확히 보여 주고, `--apply`를 붙이면 가져옵니다. 최종 사용자 두 명을 한 Space에 섞지 않으며(`--space-per-user`는 사용자마다 전용 Space를 만듭니다), 모든 항목에 원본 ID, 카테고리, 원래 시각을 그대로 옮기고, 끝나면 Mirabase에서 샘플을 다시 읽어 확인합니다.

```bash
npx @mirabase/migrate mem0 memories.json            # 계획을 출력합니다. 아무것도 보내지 않습니다
npx @mirabase/migrate mem0 memories.json --apply    # MIRABASE_API_KEY의 계정으로 가져옵니다
```

| 원본 | 준비할 것 | 명령 | Mirabase가 보존하는 내용 |
| --- | --- | --- | --- |
| Mem0(Platform 또는 오픈 소스) | 메모리 목록, 벡터 스토어 덤프 | `npx @mirabase/migrate mem0 memories.json` | 모든 메모리를 사용자, 에이전트, 앱 또는 실행별로, 카테고리와 날짜와 함께 |
| Zep, Graphiti | 스레드, 사실, 에피소드 | `npx @mirabase/migrate zep thread.json edges.json` | 시각이 포함된 대화, 현재 유효한 사실은 메모리로, 문서는 텍스트로 |
| Letta | 메모리 디렉터리, 에이전트 백업 또는 에이전트 파일 | `npx @mirabase/migrate letta agent.af` | 메모리 파일은 폴더 구조 그대로 파일로, 대화, 아카이브 구절 |
| Hindsight | 뱅크 아카이브, 페이지 | `npx @mirabase/migrate hindsight bank.zip` | 원본 문서, 세션은 대화로, 페이지는 파일로 |
| MemOS, LangGraph 및 LangMem 스토어 | 메모리 덤프, 스토어 행 | `npx @mirabase/migrate memos textual_memory.json` | 메모리, 선호 설정, 구조화된 프로필은 파일로 |
| Supermemory, Cognee | 저장된 목록, 내보내기 폴더 | `npx @mirabase/migrate cognee ./export` | 현재 메모리, 문서, 에피소드는 대화로 |
| ChatGPT, Claude | 데이터 내보내기 파일 | `npx @mirabase/migrate chatgpt export.zip` | 날짜가 포함된 모든 대화, 사용자 지정 지침, 프로젝트 문서 |
| 그 밖의 시스템 | JSON Lines | `npx @mirabase/migrate generic export.jsonl` | 메모리, 대화, 문서 |

원본 데이터가 늘어나면 언제든 다시 실행하세요. 새 메모리와 메시지가 추가되고, 원본에서 수정된 메모리(ID가 있는 행)는 제자리에서 고쳐지며, 어떤 것도 두 번 쓰이지 않습니다. **Mirabase에서 얻는 것:** 가져온 문서와 대화는 버전 관리되는 파일이 되고, 그로부터 추출된 각 메모리는 근거가 된 파일 버전과 문장을 인용하며 파일이 바뀌면 그에 맞춰 바뀝니다. Node.js 22 이상이 필요합니다. [형식, 내보내기 절차, 옵션](../../integrations/migrate/) · [문서](https://mirabase.io/developers/integrations)

### 에이전트에게 설정 맡기기

빈 디렉터리에서 코딩 에이전트를 열고 아래 프롬프트를 붙여 넣으세요. 셸 명령을 실행할 수 있는 에이전트라면 Claude Code, Codex, Cursor, Gemini CLI 등 무엇이든 됩니다.

```text
git clone --branch v0.12.0 --depth 1 https://github.com/mirabase/mirabase.git
mirabase 디렉터리로 이동하고 AGENTS.md의 "If you were asked to set Mirabase up for someone"
섹션에서 1단계와 2단계를 따르세요. 사전 요구 사항을 확인하고 Docker Compose로 스타터 스택을 시작한 뒤
데모를 실행하세요. 수정 후의 버전 ID를 기록하세요. 루트 키를 내보내는 단계는 건너뛰세요.
어떤 MCP 클라이언트를 사용하는지, 데모를 이어서 할지 제 프로젝트를 시작할지 물어보세요.
데모라면 다음 명령을 실행하고 이후에도 agent.env 대신 이 키 파일을 사용하세요.
./scripts/self-host.sh agent --starter --read-only --space ext:starter-demo --name demo-reader
. ~/.config/mirabase/agent-demo-reader.env
제 프로젝트라면 쓰기를 허용할지 먼저 물어보세요. ./scripts/self-host.sh agent --starter 명령으로
default Space 전용 키를 별도로 만들고 읽기 전용일 때는 --read-only 옵션을 추가하세요.
. ~/.config/mirabase/agent.env 명령으로 프로젝트 키를 불러오세요.
docs/mcp.md에 따라 선택한 키로 클라이언트를 로컬 MCP 서버에 연결하세요.
제가 도구만 요청하지 않는 한 mirabase/skills의 공식 스킬도 설치하세요. 읽기 전용 키라면 대화 저장을 끄세요.
클라이언트에 서버가 표시되는지 확인하고 선택한 키 파일을 불러와 클라이언트를 다시 시작하는 방법을 알려주세요.
데모라면 새 채팅에서 mira.context를 호출할 수 있도록 다음 인수를 알려주세요.
{"task":"When do we ship the Quokka release?","space_ids":["ext:starter-demo"],"tier":"fast","render":"json","budget_tokens":2000}
출시일을 확인하고 /demo/launch.md를 출처로 인용하세요. version_id를 수정 후의 버전 ID와 비교하고
tokens_used를 표시하세요. 루트 키를 클라이언트에 설정하거나 키 전체를 출력하지 마세요.
각 단계를 설명하고 명령이 실패하면 중단한 뒤 원인을 설명하세요.
```

에이전트가 MCP 클라이언트용으로, 선택한 접근 권한 그대로의 전용 키를 만듭니다. Mirabase를 불러오려면 클라이언트를 다시 시작하거나 새 세션을 여세요.

### 설치 스크립트 실행하기

```bash
curl -fsSL https://raw.githubusercontent.com/mirabase/mirabase/main/scripts/install.sh | sh
```

설치 스크립트는 최신 릴리스를 `./mirabase`에 내려받고, 게시된 엔진 이미지를 가져와 스타터(엔진, 데이터베이스, 소형 임베딩 모델)를 시작합니다. `sudo`는 쓰지 않습니다. 마지막에 질문에 답하고 메모리를 추출할 모델을 묻습니다(셸에 있는 공급자 키, Ollama, 데모용 대체 모델, 또는 지금은 선택하지 않음). 모델은 나중에 연결할 수 있습니다. 파일, 버전, 의미 기반 검색, 컨텍스트 팩은 처음부터 작동합니다. 스크립트를 먼저 읽으려면 [`scripts/install.sh`](../../scripts/install.sh)를 여세요.

마지막으로 다음에 실행할 명령을 출력합니다. 이 명령은 API URL과 키를 셸에 불러온 뒤 데모(작성, 수정, 변경 내역 비교, 검색)를 실행합니다.

```bash
cd mirabase
eval "$(docker compose -f compose.quickstart.yml exec -T engine node dist/starter/main.js env)"
docker compose -f compose.quickstart.yml exec engine node dist/starter/main.js demo
```

첫 시작 때는 엔진 이미지(약 600 MB)를 가져오고, 동시에 소형 임베딩 모델(610 MiB)을 한 번 내려받으므로 키 없이도 의미에 따라 검색 결과를 정렬합니다. 이후 시작에서는 둘 다 재사용하며 몇 초면 됩니다. 설치 스크립트는 무엇이든 내려받기 전에 Docker, 포트, 남은 디스크 공간을 확인하고, 시작에 실패하면 `./scripts/self-host.sh doctor --starter`를 실행해 원인과 해결 방법을 알려 줍니다. 문제를 고친 뒤 설치 스크립트를 다시 실행하세요. 이미 내려받은 것은 유지됩니다.

엔진 이미지는 Docker Hub에도 [`mirabase/mirabase-engine`](https://hub.docker.com/r/mirabase/mirabase-engine)으로 게시됩니다. Docker Hub의 이미지로 스타터를 시작하려면 `mirabase` 디렉터리에서 다음을 실행하세요:

```bash
echo 'MIRABASE_IMAGE=docker.io/mirabase/mirabase-engine:0.11.8' >> .env
docker compose -f compose.quickstart.yml up -d --wait
```

`.env`의 이 줄이 있으면 엔진은 그 버전에 머무릅니다. [업그레이드](../self-hosting.md#upgrading)할 때는 이 줄을 새 버전으로 바꾸거나, 줄을 지워 릴리스의 기본 이미지를 사용하세요.

이어서 `mirabase` 디렉터리에서 에이전트를 연결하고 콘솔을 엽니다.

```bash
./scripts/self-host.sh agent --starter     # 하나의 Space 전용 에이전트 키와 클라이언트용 MCP 설정 줄
./scripts/self-host.sh console --starter   # 브라우저에서 콘솔 열기(CLI 필요, 아래 참고)
```

`agent`는 키를 본인만 읽을 수 있는 `~/.config/mirabase/agent.env`에 저장하며 화면에 출력하지 않습니다. `--read-only`는 읽기 전용 키를 발급하고, `--space ext:<저장소 이름>`은 에이전트 전용 Space를 만들며, `--name`으로 다른 에이전트를 연결합니다. 콘솔에는 각 에이전트와 그 Space, 키가 표시됩니다.

> [!IMPORTANT]
> **언어 모델 없이 무엇이 작동하나요?** 스타터(에이전트나 설치 스크립트가 설정)는 파일을 저장하고 버전을 관리하며, 소형 로컬 임베딩 모델로 의미 기반 검색을 하고, 컨텍스트 팩을 만듭니다. 메모리 추출과 출처가 달린 답변을 켜려면 공급자 키를 export하거나 Ollama를 실행한 다음 `./scripts/setup-models.sh`를 실행하세요(아래 **메모리와 답변용 모델 설정하기**).
>
> **로컬 평가에서 프로덕션으로.** 빠른 시작 스택은 로컬 평가용 구성입니다. `127.0.0.1`에서 수신하고 미리 설정된 데이터베이스 비밀번호를 사용합니다. 실제 데이터와 프로덕션에는 `./scripts/self-host.sh up`을 실행하세요. 시크릿을 생성하고 벡터 인덱스, 오브젝트 스토어, 도메인용 자동 TLS를 추가합니다([배포](#배포) 참고). `env` 줄로 불러오는 `MIRABASE_API_KEY`는 루트 키입니다. 에이전트에게 절대 넘기지 말고, 그 셸에서 코딩 에이전트를 시작하지 마세요.

### 하나의 컨테이너에서 실행하기

명령 하나로 Mirabase를 시험해 보려면 올인원 이미지 [`mirabase/mirabase`](https://hub.docker.com/r/mirabase/mirabase)를 사용하세요. 엔진, 데이터베이스, 소형 임베딩 모델이 하나의 컨테이너에서 실행됩니다:

```bash
docker run -d --name mirabase -p 127.0.0.1:4010:4010 -v mirabase-data:/var/lib/mirabase mirabase/mirabase:0.11.8
docker logs -f mirabase                                               # "Mirabase is ready"가 출력되면 Ctrl-C
docker exec mirabase node /app/dist/starter/main.js demo
```

올인원 이미지는 Docker Hub에 게시됩니다. 엔진의 모든 릴리스는 [릴리스 페이지](https://github.com/mirabase/mirabase/releases)에 있습니다.

첫 시작 때 임베딩 모델(610 MiB)이 볼륨에 내려받아집니다. 데모는 `/demo/launch.md`를 쓰고 수정하며, 4단계에서 수정된 버전과 "We ship the Quokka release on Monday."를 보여 줍니다. 언어 모델을 연결하면 메모리와 답변 단계도 실행됩니다.

`docker stop -t 90 mirabase`로 멈추세요. 데이터베이스가 정상 종료할 시간을 확보하며, 데이터 볼륨은 유지됩니다. `docker run`에 `--stop-timeout 90`을 주면 모든 `docker stop`에 같은 대기 시간이 적용됩니다.

이 이미지는 로컬 개발과 평가에 쓰고, 프로덕션에는 전체 스택을 쓰세요([배포](#배포)). 모델을 추가하려면 [docker run에 모델 설정을 넘기고](../self-hosting.md#the-all-in-one-image) 같은 볼륨을 다시 사용하세요. SDK나 CLI가 필요하면 별도의 관리용 셸에서 루트 키를 불러오세요. 에이전트 설정에는 넣지 마세요.

```bash
eval "$(docker exec mirabase /opt/mirabase/all-in-one/start.sh env)"
```

### Mirabase Cloud 사용하기

[Mirabase Cloud](https://mirabase.io/?utm_source=github&utm_medium=readme&utm_campaign=oss)는 같은 엔진과 API를 호스팅 서비스로 제공합니다. [console.mirabase.io](https://console.mirabase.io)에서 GitHub 계정 또는 이메일로 받은 코드로 로그인하고 API 키를 만드세요. MCP 클라이언트는 `https://api.mirabase.io/mcp`에 연결합니다. 자세한 내용은 [Mirabase Cloud](#mirabase-cloud)를 참고하세요.

### 에이전트나 코드 연결하기

클라이언트는 셀프 호스팅 엔진과 Mirabase Cloud 모두에서 동작합니다. 내 엔진 주소를 지정하지 않으면 Mirabase Cloud에 연결합니다:

| 클라이언트 | 명령 | 필요한 것 |
| --- | --- | --- |
| 셀프 호스팅 MCP | `npx @mirabase/mcp install --api-url "${MIRABASE_API_URL:?}" --key-env AGENT_KEY --dry-run` | Node.js 22 이상. [에이전트 전용 키를 발급](../mcp.md#give-the-agent-its-own-key)하고 미리 보기의 주소를 확인한 다음 `--dry-run`을 빼세요 |
| Mirabase Cloud MCP | `npx @mirabase/mcp install` | Node.js 22 이상. 어떤 에이전트를 연결할지, OAuth로 로그인할지 API 키를 사용할지 묻습니다([자세히](../mcp.md#all-clients-on-this-machine)) |
| SDK | `npm install @mirabase/sdk` · `pip install mirabase` | `MIRABASE_API_KEY`. 직접 운영하는 엔진에는 `MIRABASE_API_URL`도 설정([코드에서 사용하기](#코드에서-사용하기)) |
| CLI | `brew tap mirabase/tap && brew trust --tap mirabase/tap && brew install mirabase/tap/mirabase` · `npm install -g @mirabase/cli` | macOS 또는 Linux, `MIRABASE_API_KEY`. 직접 운영하는 엔진에는 `MIRABASE_API_URL`도 설정([CLI](../sdks.md#cli)) |

**에이전트별 안내 페이지**(영어)에 설정 단계, 확인 방법, 흔한 실수를 정리했습니다: [Claude Code](../integrations/claude-code.md) · [Codex](../integrations/codex.md) · [Cursor](../integrations/cursor.md) · [VS Code](../integrations/vscode.md) · [Windsurf](../integrations/windsurf.md) · [Claude Desktop](../integrations/claude-desktop.md) · [Gemini CLI](../integrations/gemini-cli.md) · [DeepSeek Harness](../integrations/deepseek-harness.md).

파일, 버전, 메모리를 브라우저에서 보려면 CLI를 설치하고, 단일 머신 스택의 체크아웃에서 `./scripts/self-host.sh console`(스타터는 `--starter`)을 실행하거나, API 주소와 키를 불러온 셸에서 `mirabase web --open`을 실행하세요([콘솔](../sdks.md#the-console)).

<details><summary>메모리와 답변을 위한 모델 설정</summary>

제공자 키 하나(`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, …)를 export하거나 Ollama를 실행한 뒤 `./scripts/setup-models.sh`를 실행합니다. 찾은 모델을 나열하고, 어느 것을 쓸지 묻고, `.env`를 쓰고, 엔진을 다시 시작한 다음 각 모델을 실제로 호출해 확인합니다([설정 가이드](../configuration.md#models)).

모델 없이 전체 흐름을 보려면 `./scripts/setup-models.sh --provider stand-in`으로 대체 모델을 연결하세요. 출처 문장을 그대로 인용해 돌려주므로 모든 단계를 살펴볼 수 있습니다. 언어 모델은 실행하지 않습니다. 자신의 파일을 처리하기 전에 사용할 언어 모델을 연결하세요.

**이전에 저장한 파일의 메모리.** `./scripts/setup-models.sh`가 실제 모델을 연결하면, 모델을 연결하기 전에 저장했거나 대체 모델이 처리한 파일을 세고 그 메모리를 추출하거나 새로 고칠지 제안합니다(`docker compose -f compose.quickstart.yml exec engine node dist/starter/main.js redistill`: 파일당 모델 호출 한 번, 백그라운드 실행).

DashScope 프리셋은 싱가포르(국제) 리전을 사용합니다. 중국 본토(베이징) 리전의 키라면 [설정](../configuration.md#dashscope-keys-from-mainland-china)의 안내를 따르세요.

Mirabase가 어떤 모델을 쓰는지, 어떤 모델이 선택 사항인지, 무엇이 어디에 설치되는지는 [모델과 설치되는 항목](../models.md)을 참고하세요.

</details>

<details><summary>설치 스크립트 실행 후 또는 직접 MCP 클라이언트 연결하기</summary>

[에이전트에게 설정 맡기기](#에이전트에게-설정-맡기기)는 이 과정을 대신 처리합니다. 설치 스크립트를 실행했다면 `mirabase` 디렉터리에서 코딩 에이전트를 열고 아래 프롬프트를 붙여 넣으세요.

```text
AGENTS.md의 "If you were asked to set Mirabase up for someone" 섹션 4단계와 docs/mcp.md를 읽으세요.
어떤 MCP 클라이언트를 사용하는지, 에이전트가 읽기만 할 수 있는지 쓰기도 할 수 있는지 물어본 뒤,
해당 권한의 전용 API 키를 만들고 그 키로 클라이언트를 로컬 MCP 서버에 연결하세요.
루트 키는 절대 클라이언트 설정에 넣지 말고, 키 전체를 출력하지도 마세요.
```

명령 하나로 설정하려면 `./scripts/self-host.sh agent --starter`(위 참고)를 실행하세요. 직접 설정하려면 다음과 같이 합니다. 엔진은 `$MIRABASE_API_URL/mcp`에서 MCP 엔드포인트를 제공합니다. 루트 키는 키 발급을 포함한 테넌트 전체 권한을 가지므로 장기 실행 클라이언트에 넣으면 안 됩니다. 각 에이전트에는 필요한 Space와 폴더로만 범위가 제한된 전용 키를 발급하세요. 루트 키로 에이전트 주체(principal)를 만들고, `actor_id`가 그 주체이며 `allowed_space_ids`에 해당 Space가 나열된 키를 발급한 다음, 에이전트를 각 Space의 멤버로 추가합니다. 접근 권한은 주체와 키 양쪽의 `grant_capabilities`로 정합니다. 읽기만 하려면 `viewer` 역할과 `knowledge:read`, 쓰려면 `editor` 역할과 `knowledge:write`, 답변에는 `knowledge:answer`, 플러그인과 프로젝트 메모리에는 `memory:confirm`이 필요합니다. 명령은 [docs/mcp.md](../mcp.md#give-the-agent-its-own-key)에 있습니다. Mirabase Cloud에서는 콘솔에서 에이전트 키를 만드세요. 에이전트 키를 `AGENT_KEY`에 설정한 뒤 클라이언트에 서버를 추가하세요.

**Claude Code**

```bash
claude mcp add --transport http --scope user mirabase "$MIRABASE_API_URL/mcp" \
  --header "Authorization: Bearer $AGENT_KEY"
```

`--scope user`를 주면 서버를 모든 디렉터리에서 쓸 수 있습니다. 주지 않으면 명령을 실행한 디렉터리에 적용됩니다.

**Codex**는 키 자체가 아니라 환경 변수 이름을 저장하므로, Codex를 실행할 셸에서 `AGENT_KEY`를 export하세요. 이후에 여는 셸에서도 키를 쓰려면 [docs/mcp.md](../mcp.md#keep-revoke-and-replace-the-key)에 설명된 대로 저장하고, Codex를 시작하기 전에 `. ~/.config/mirabase/agent.env`를 실행하세요.

```bash
codex mcp add mirabase --url "$MIRABASE_API_URL/mcp" --bearer-token-env-var AGENT_KEY
```

Claude Code에서 세션이 바뀌어도 기억하게 하려면 대화를 저장하는 [mirabase/skills](https://github.com/mirabase/skills) 플러그인을 사용하세요. 플러그인은 위의 `claude mcp add` 명령 대신 사용하며, 함께 사용하지 마세요([설정](../mcp.md#claude-code)). 같은 저장소에 Codex용 `AGENTS.md` 섹션도 있습니다.

- **도구를 적게 불러오기:** `/mcp?toolsets=core,memory`는 core와 memory 도구 세트를 불러오며, 에이전트가 연결마다 불러오는 도구 정의를 약 40% 줄입니다([벤치마크](../benchmarks.md#mcp-tool-definition-tokens)).
- **다른 클라이언트:** [docs/mcp.md](../mcp.md#connect-a-client)에는 Cursor, Claude Desktop 등 다른 클라이언트의 연결 절차와 각 클라이언트에 미리 설치되어 있어야 하는 것이 정리되어 있습니다.
- **OAuth 또는 API 키:** Mirabase Cloud는 MCP 클라이언트용 OAuth 로그인과 API 키를 지원하므로, Claude나 ChatGPT처럼 URL만 받는 클라이언트도 연결되고 콘솔에서 승인할 수 있습니다. 셀프 호스팅 엔진은 `Authorization` 헤더로 보낸 API 키로 인증합니다([호스팅형 채팅 앱](../mcp.md#hosted-chat-apps)).

</details>

<details><summary>스타터에 필요한 것</summary>

- 설치 스크립트를 쓰려면 `curl`과 `tar`, 클론에서 시작하려면 Git
- Docker Engine 20.10 이상과 Compose 2.24 이상(macOS는 Docker Desktop, OrbStack 또는 Colima, Linux는 `docker-ce`와 `docker-compose-plugin`), Docker 메모리 6 GiB와 여유 디스크 12 GB
- Bash 호환 셸(Windows에서는 Docker Desktop 연동 WSL 2를 사용하고, WSL 안에서 WSL의 `git`으로 클론하세요. [필요한 것](../self-hosting.md#what-you-need) 참고). 스타터는 PowerShell에서도 실행할 수 있습니다. 이 README의 `git clone`, `eval`, `curl` 줄에 해당하는 PowerShell 명령은 [WSL 없는 Windows](../configuration.md#windows-without-wsl)에 있습니다
- [docs/mcp.md](../mcp.md)의 키 관련 명령에 필요한 `jq`
- 실행하는 데 모델 API 키나 로컬 Node.js 설치는 필요 없습니다. 스타터는 Docker에서 실행되며 작은 로컬 임베딩 모델을 사용하므로 파일, 버전, 검색은 바로 동작합니다. 답변과 메모리 추출에는 직접 선택한 언어 모델이 필요합니다(위 안내 참고. [코드에서 사용하기](#코드에서-사용하기)의 예제에는 Node.js 20.3 이상, Python 3.11 이상 또는 Go가 필요합니다). 전체 목록은 [필요한 것](../self-hosting.md#what-you-need)에 있고 `./scripts/self-host.sh doctor --starter`가 확인해 줍니다

</details>

<details><summary>설치 스크립트 대신 클론에서 시작하기</summary>

설치 스크립트 대신 클론에서 시작할 수도 있습니다. 릴리스를 클론하고, 엔진과 데이터베이스를 시작하고, API URL과 키를 셸에 불러온 뒤 데모를 실행합니다.

```bash
git clone --branch v0.12.0 --depth 1 https://github.com/mirabase/mirabase.git && cd mirabase
docker compose -f compose.quickstart.yml up -d --wait
eval "$(docker compose -f compose.quickstart.yml exec -T engine node dist/starter/main.js env)"
docker compose -f compose.quickstart.yml exec engine node dist/starter/main.js demo
```

클론하는 것은 릴리스 태그이므로 스타터는 그 릴리스의 게시된 이미지를 받습니다. 코드를 수정하려면 대신 `main`을 클론하세요(`--branch`와 `--depth` 없이). `main`도 최신 릴리스의 게시된 이미지를 가리킵니다. 체크아웃에서 빌드한 엔진을 실행하려면 `MIRABASE_IMAGE=mirabase-engine:local`을 설정하고 `up` 명령에 `--build`를 붙이세요. 빌드는 머신과 네트워크에 따라 약 6~15분 걸리고 12 GB 디스크와 6 GiB 메모리가 필요합니다. 대신 Docker Hub에서 이미지를 받으려면 `MIRABASE_IMAGE=docker.io/mirabase/mirabase-engine:0.11.8`을 설정하세요(방법은 위와 같습니다). [Docker Hub에 더 새로운 버전이 있으면](https://hub.docker.com/r/mirabase/mirabase-engine/tags) 그 버전을 쓰세요.

</details>

<details><summary>데모에서 보여 주는 것: 수정 후 답변이 어느 버전을 인용하는지</summary>

데모는 파일 작성, 수정, 변경 내역 비교, 검색 과정을 보여 줍니다. 모델을 연결했다면 이어서 추출된 메모리와 인용 답변까지 보여 줍니다.

<img alt="터미널 녹화: 데모가 파일을 작성하고 If-Match로 수정하며, 두 버전을 모두 보여 주고 수정된 버전에서 추출된 메모리 목록을 출력한 다음 해당 버전을 인용해 질문에 답합니다." src="../assets/demo.gif" width="820">

<sub>이 데모는 파일의 "Friday"를 "Monday"로 수정하며, 추출된 메모리들과 답변 모두 수정된 버전을 인용합니다. 대체 모델을 모델로 선택한 스타터(<code>./scripts/setup-models.sh --provider stand-in</code>)에서 <code>docs/assets/record-demo.sh</code>로 녹화했으며 2배속으로 재생됩니다.</sub>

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

4단계는 수정된 문장을 찾아 새 버전(`ver_b1d0…`)을 인용합니다. 5단계와 6단계는 모델을 연결한 상태(`./scripts/setup-models.sh`)의 출력입니다. 5단계는 그 버전에서 추출된 메모리를 각각의 근거 문장과 함께 나열하고, 6단계의 답변도 같은 버전을 인용합니다.

</details>

<details><summary>로그, 포트 충돌, 스타터 중지</summary>

명령이 실패하면 `docker compose -f compose.quickstart.yml logs engine`으로 엔진 로그를 확인하세요. `up`이 `port is already allocated`로 멈추면 다른 프로그램이 4010 포트를 쓰고 있는 것입니다. `compose.quickstart.yml` 옆의 `.env` 파일에 `MIRABASE_PORT=4020`을 추가하고 `up`을 다시 실행하세요. `MIRABASE_PORT`를 바꾼 뒤에는 `eval` 줄을 다시 실행하세요. 새 포트가 반영된 주소를 출력합니다. [docs/troubleshooting.md](../troubleshooting.md)는 첫 시작 때 내려받기 진행 상황을 확인하는 방법을 포함해 더 많은 오류와 해결 방법을 다룹니다.

스타터를 중지하려면 `docker compose -f compose.quickstart.yml down`을 실행합니다(데이터와 키까지 삭제하려면 `-v` 추가).

</details>

## 살펴보기

<details name="graph-layout" open>
<summary>나선</summary>

<img alt="Mirabase 콘솔의 메모리 그래프: 먼저 전체 맵이 보이고, 포인터가 메모리 'The Tern launch is on March 18.'로 이동하면 그 출처 파일 세 개가 강조됩니다. 화면이 그 주변으로 확대되고, 출처를 나열한 카드가 열린 뒤, 다시 전체 맵으로 축소됩니다." src="../assets/films/console-graph.gif" width="820">

</details>
<details name="graph-layout">
<summary>리본</summary>

<img alt="Mirabase 콘솔의 메모리 그래프(리본 레이아웃): 먼저 전체 맵이 보이고, 포인터가 메모리 'The Tern launch is on March 18.'로 이동하면 그 출처 파일 세 개가 강조됩니다. 화면이 그 주변으로 확대되고, 출처를 나열한 카드가 열린 뒤, 다시 전체 맵으로 축소됩니다." src="../assets/films/console-graph-ribbon.gif" width="820">

</details>
<details name="graph-layout">
<summary>그리드</summary>

<img alt="Mirabase 콘솔의 메모리 그래프(그리드 레이아웃): 먼저 전체 맵이 보이고, 포인터가 메모리 'The Tern launch is on March 18.'로 이동하면 그 출처 파일 세 개가 강조됩니다. 화면이 그 주변으로 확대되고, 출처를 나열한 카드가 열린 뒤, 다시 전체 맵으로 축소됩니다." src="../assets/films/console-graph-grid.gif" width="820">

</details>

<sub>**에이전트의 메모리를 출처까지 추적하세요.** 콘솔(`mirabase web`)의 인터랙티브 그래프에서 메모리를 선택하면 그 근거가 되는 파일이 표시됩니다. 추출된 각 메모리는 출처 버전과 문장을 인용합니다.</sub>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/token-chart-dark.svg">
  <img alt="LoCoMo(Claude Haiku 답변)의 질문당 입력 토큰 막대 차트: Mirabase 컨텍스트(deep 티어, 4,000 토큰 예산)는 5,510 토큰에 정확도 82.92%로, 프롬프트에 전체 대화를 넣은 경우의 31,299 토큰(정확도 86.10%)보다 82% 적습니다." src="../assets/token-chart-light.svg" width="820">
</picture>

<sub>LoCoMo, Claude Haiku 답변: Mirabase 컨텍스트(deep 티어, 4,000 토큰 예산)는 입력 토큰을 82% 줄이고 전체 컨텍스트 정확도의 96%를 유지했습니다. 입력 토큰에는 컨텍스트 외에 지침과 질문을 포함한 전체 답변 프롬프트가 들어가므로 컨텍스트 예산보다 많습니다. 설정: [벤치마크](#벤치마크).</sub>

## 목차

- **시작하기**
  - [내 도구와 함께 쓰기](#which-tools-does-mirabase-work-with)
  - [빠른 시작](#빠른-시작)
    - [다른 메모리 시스템에서 옮겨 오기](#migrate)
    - [에이전트에게 설정 맡기기](#에이전트에게-설정-맡기기)
    - [설치 스크립트 실행하기](#설치-스크립트-실행하기)
    - [하나의 컨테이너에서 실행하기](#하나의-컨테이너에서-실행하기)
    - [Mirabase Cloud 사용하기](#mirabase-cloud-사용하기)
    - [에이전트나 코드 연결하기](#에이전트나-코드-연결하기)
  - [살펴보기](#살펴보기)
  - [코드에서 사용하기](#코드에서-사용하기)
  - [다른 시작점](#다른-시작점)
- **이해하기**
  - [동작 방식](#동작-방식)
    - [파일 시스템](#1-파일-시스템)
    - [지식 베이스](#2-지식-베이스)
    - [장기 메모리](#3-장기-메모리)
    - [Context Compiler](#context-compiler)
    - [왜 파일 중심인가](#왜-파일-중심인가)
  - [여러 에이전트가 Space 공유하기](#여러-에이전트가-space-공유하기)
  - [왜 Mirabase인가](#왜-mirabase인가)
  - [벤치마크](#벤치마크)
  - [자주 묻는 질문](#자주-묻는-질문)
- **배포와 확장**
  - [배포](#배포)
  - [Mirabase Cloud](#mirabase-cloud)
  - [연동](#연동)
  - [Mirabase 확장하기](#mirabase-확장하기)
- **참여하기**
  - [로드맵과 기능 요청](#로드맵과-기능-요청)
  - [기여하기](#기여하기)
  - [커뮤니티](#커뮤니티)
  - [라이선스](#라이선스)
- **기타**
  - [문서](../README.md)
  - [로드맵](../roadmap.md)
  - [엔지니어링 개요](https://mirabase.io/roadmap/overview)

> [!NOTE]
> **AI 에이전트용 안내:** Mirabase를 설정하려면 [AGENTS.md의 "If you were asked to set Mirabase up for someone"](../../AGENTS.md#if-you-were-asked-to-set-mirabase-up-for-someone)을 따르세요. API를 호출할 때는 실행 중인 엔진의 `GET /llms.txt`(작업, 권한, MCP 도구)부터 시작하고, 정확한 필드 스키마는 `GET /v2/openapi.yaml`을 사용하세요([전체 API](#코드에서-사용하기)).

## 코드에서 사용하기

| 언어 | 설치 | 가이드 |
| --- | --- | --- |
| TypeScript | `npm install @mirabase/sdk` | [TypeScript SDK](../sdks.md#typescript) |
| Python | `pip install mirabase` | [Python SDK](../sdks.md#python) |
| Go | `go get github.com/mirabase/mirabase/sdk-go@v0.12.0` | [Go SDK](../sdks.md#go) |
| CLI(macOS, Linux) | `brew tap mirabase/tap && brew trust --tap mirabase/tap && brew install mirabase/tap/mirabase` 또는 `npm install -g @mirabase/cli` | [CLI](../sdks.md#cli) |

Debian, Ubuntu 또는 Homebrew Python에서는 SDK를 가상 환경에 설치하세요(PEP 668): `python3 -m venv .venv && . .venv/bin/activate && pip install mirabase`.

`main`의 문서에는 아직 어떤 릴리스에도 없는 기능이 나올 수 있습니다. 그런 기능은 [변경 기록](../../CHANGELOG.md)의 "Unreleased"에 있습니다. 설치한 버전의 문서는 [`v0.12.0`](https://github.com/mirabase/mirabase/tree/v0.12.0)처럼 그 버전의 태그에서 확인하세요.

클라이언트는 `MIRABASE_API_URL`과 `MIRABASE_API_KEY`에서 주소와 키를 읽습니다. 스타터의 값은 [빠른 시작](#빠른-시작)의 `eval` 줄로 불러옵니다. `MIRABASE_API_URL`이 없으면 Mirabase Cloud에 연결하며, 이때 Mirabase Cloud 키가 필요합니다.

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

SDK는 ES 모듈이며 이 스니펫은 최상위 `await`를 사용합니다. Node.js 20.3 이상에서 이름이 `.mjs`(TypeScript는 `.mts`)로 끝나는 파일로 실행하거나, `package.json`에 `"type": "module"`이 있는 프로젝트에서 실행하세요.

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

<details><summary>curl로 REST API 호출하기</summary>

API URL과 키를 불러온 상태에서 파일을 작성한 뒤 검색해 보세요.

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

검색 응답에는 작성 시 발급된 `version_id`와 함께 `/notes/plan.md`가 반환됩니다. 마지막 호출은 Context Compiler입니다. `task`를 받고(검색은 `query`를 받습니다) `budget_tokens` 안에서 그 작업을 위한 팩 하나를 반환합니다. `rendered.text`는 프롬프트에 바로 넣을 수 있고, `items`는 파일과 버전을 인용합니다.

</details>

<details><summary>전체 API</summary>

그 밖의 모든 작업(메모리, 답변, 브랜치, 키)은 요청 본문과 오류까지 다음 자료에 설명되어 있습니다:

| 자료 | 내용 |
| --- | --- |
| 실행 중인 엔진의 `GET /llms.txt` | 에이전트용 안내서이며 가장 먼저 읽어야 합니다. 목적별로 정리한 각 작업, 키와 권한(capability) 규칙, 멱등성, 잊기와 복원, 브랜치, `?toolsets=` 문법을 포함한 MCP 도구 이름 |
| 실행 중인 엔진의 `GET /v2/openapi.yaml`, 또는 [`schema/tsp-output/developer/openapi.public.yaml`](../../schema/tsp-output/developer/openapi.public.yaml) | `/v2` 아래 개발자 API의 OpenAPI 3.1 문서(약 2 MB, 51,000줄)로, 정확한 필드 스키마를 확인할 수 있습니다. `grep -n '^  /v2/memories' schema/tsp-output/developer/openapi.public.yaml` 또는 같은 파일에 `grep -n 'operationId: Branches_merge'`로 작업을 찾아 그 블록을 읽으세요 |
| [docs/api.md](../api.md) | 각 리소스(파일, 브랜치, 검색, 메모리, 키)를 다루는 경로와 OpenAPI 태그, 그리고 인증, 오류, 조건부 쓰기, 재시도, 페이지네이션 |
| [docs/mcp.md](../mcp.md) | 에이전트 키, 클라이언트 설정, 도구 목록 |
| [AGENTS.md](../../AGENTS.md) | 코딩 에이전트를 위한 설정 절차와 이 저장소의 구조, 명령, 규칙 |

스타터에서는 API가 `http://127.0.0.1:4010`에 있으므로(`MIRABASE_PORT`로 바꿀 수 있습니다) 앞의 두 자료는 `$MIRABASE_API_URL/llms.txt`와 `$MIRABASE_API_URL/v2/openapi.yaml`입니다.

요청 본문은 작업마다 다릅니다. 검색은 `query`, Context Compiler는 `task`, 답변은 `question`을 받습니다. 답변에는 `knowledge:answer` 권한과 모델이 필요합니다. 브랜치를 병합하려면 `Idempotency-Key` 헤더와 본문의 `message`가 필요합니다([docs/api.md](../api.md#concurrency-and-retries)). `DELETE /v2/memories/{memory_id}`는 되돌릴 수 있는 방식으로 메모리를 잊기 처리하며, `POST /v2/memories/{memory_id}/restore`로 기본적으로 30일 이내에 되살릴 수 있습니다. `DELETE /v2/memories/{memory_id}?mode=erase`는 메모리를 영구적으로 지웁니다. 필드 이름은 다른 작업에서 추측하지 말고 OpenAPI 문서에서 확인하세요.

</details>

## 다른 시작점

| 하고 싶은 일 | 시작할 곳 |
| --- | --- |
| TypeScript, Python, curl로 첫 호출 해 보기 | [docs/quickstart.md](../quickstart.md): 파일 작성, 검색으로 해당 파일 찾기, 그 파일을 인용한 답변 받기, MCP로 에이전트 연결 |
| 더 긴 단계별 안내 따라 하기 | [docs/walkthrough.md](../walkthrough.md): 파일 작성, 안전한 수정, 이력 조회, 브랜치 작업, 검색, 질문 |
| 직접 운영하는 인프라에서 실행하기 | [셀프 호스팅](../self-hosting.md) |
| Mem0, Zep, Letta, Hindsight 등에서 옮겨 오기 | [@mirabase/migrate](../../integrations/migrate/)로 [명령 하나](#migrate). 디스크에 있는 내보내기 파일을 감지하고 메모리, 대화, 원본 문서를 보존합니다 |
| Mirabase Cloud와 내 서버 사이에서 옮기기 | 코드는 그대로 옮겨집니다. 각 파일의 최신 버전은 Space 내보내기와 가져오기로 옮기며, 대상 쪽이 자체 모델로 그로부터 메모리를 다시 구축합니다([옮겨지는 것과 남는 것](../editions.md#moving-data-between-deployments)) |

## 동작 방식

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/layers-dark.svg">
  <img alt="Space의 세 계층과 Context Compiler: 에이전트가 파일과 대화를 쓰면 버전 관리되는 파일로 저장되고, 파싱 및 색인되어 지식이 되며, 파일 버전과 문장을 인용하는 메모리로 추출됩니다. Context Compiler는 이 세 계층을 모두 활용해 작업당 인용이 포함된 하나의 컨텍스트 팩을 토큰 예산 안에 맞춰 반환합니다." src="../assets/layers-light.svg" width="680">
</picture>

**Mirabase는 파일을 어떻게 에이전트 컨텍스트로 바꿀까요?** Space는 같은 원본 데이터로 서로 연결된 세 층, 즉 버전 관리 파일, 색인된 지식, 장기 메모리를 만듭니다. Context Compiler는 세 층을 모두 읽어 작업마다 출처가 달린 컨텍스트 팩 하나를 돌려줍니다.

### 1. 파일 시스템

<img alt="영상: 에이전트 세 개가 하나의 Space를 공유하며, 각자 자기 키와 역할을 가집니다. 코더는 코드를 바로 쓰고, 리서처가 계획을 수정한 내용은 승인을 기다리며, 모든 변경은 변경 피드에 기록되고, 파일 하나가 이전 버전으로 되돌려집니다." src="../assets/films/01-file-system.gif" width="820">

에이전트는 경로로 파일을 씁니다. 변경할 때마다 불변 버전이 생깁니다. 에이전트는 버전을 비교하고, 되돌리고, 브랜치에서 작업하고, 승인을 위한 수정을 제안하고, 휴지통에서 파일을 복원합니다.

<details><summary>영상 내용</summary>

영상에서는 에이전트 세 개가 하나의 Space를 공유하며, 각자 자기 키와 역할을 가집니다. 코더는 코드를 바로 쓰고, 리서처가 계획을 수정한 내용은 승인을 기다리며, 모든 변경은 변경 피드에 기록되고, 파일 하나가 이전 버전으로 돌아갑니다.

</details>

### 2. 지식 베이스

<img alt="영상: 지식 맵이 Space의 사실을 주제별로 묶고, 같은 사람과 회사를 언급하는 파일을 연결하고, 중복과 대체된 계약에 표시하고, 모델 없이 표의 열을 합산하고, 버전 2의 launch.md를 인용한 사실을 돌려줍니다." src="../assets/films/02-knowledge-base.gif" width="820">

표를 포함한 각 버전을 파싱하고 청크로 나누어 전문 검색과 벡터 검색용으로 색인합니다.

<details><summary>영상 내용</summary>

영상에서 지식 맵(Mirabase Cloud, 하나의 컨테이너, 스타터, 단일 머신 스택, Helm 차트, 클라우드 템플릿 모두에서 기본으로 켜짐)은 채팅 모델로 Space의 사실을 주제별로 묶고(주제는 `./scripts/setup-models.sh`가 켭니다), 같은 사람과 회사를 언급하는 파일을 연결하고, 중복 파일과 대체된 계약에 표시하고, 모델 없이 표의 열을 합산합니다.

</details>

### 3. 장기 메모리

<img alt="영상: 채팅 문장이 출처를 인용하는 메모리가 됩니다. 베를린에서 리스본으로 이사한 뒤 베를린 메모리는 이력에 남고, 조회 시에는 리스본이 반환됩니다. 전화번호를 잊어 달라고 요청하면 되돌릴 수 있는 방식으로 그 번호가 숨겨지고, 새 세션은 저장된 선호 설정을 사용합니다." src="../assets/films/03-memory.gif" width="820">

파일과 대화의 사실은 메모리가 되며, 각각 파일 버전과 문장을 인용하고, 파일이 바뀌면 그에 맞춰 바뀝니다.

<details><summary>영상 내용</summary>

영상에서는 채팅 문장이 출처를 인용하는 메모리가 됩니다. 베를린에서 리스본으로 이사한 뒤 베를린 메모리는 이력에 남고, 조회 시에는 리스본이 반환됩니다. 전화번호를 잊기 처리하면 숨겨지며 되돌릴 수 있고, 새 세션은 저장된 선호 설정을 사용합니다.

</details>

### Context Compiler

<img alt="영상: 작업의 컨텍스트가 4,000 토큰 예산보다 많고, POST /v2/retrieval/context가 그 예산 안에서 인용이 포함된 컨텍스트 팩을 만듭니다. LoCoMo에서 Claude Haiku가 답변할 때 질문당 입력 토큰은 전체 대화의 31,299개 대신 5,510개이고, 정확도는 86.10% 대비 82.92%입니다." src="../assets/films/04-context-compiler.gif" width="820">

한 번 호출하면 작업에 맞는 인용 포함 컨텍스트 팩을 반환합니다. 이 팩은 세 계층 모두에서 가져와 호출자 접근 권한을 재확인하고 토큰 예산에 맞춘 것입니다.

<details><summary>영상 내용</summary>

영상에서 작업의 컨텍스트는 4,000 토큰 예산보다 많고, `POST /v2/retrieval/context`는 예산 안에 들어가는 출처가 달린 팩을 만듭니다. LoCoMo 질문 1,540개에서 Mirabase 컨텍스트는 질문당 입력 토큰을 31,299개 대신 5,510개만 사용했고 전체 컨텍스트 정확도의 96%를 유지했습니다([벤치마크](#벤치마크)).

</details>

### 왜 파일 중심인가

<img alt="영상: launch.md가 버전 1로 작성되고 바로 검색할 수 있게 됩니다. 사실과 메모리가 추출되며 각각 버전 1을 인용합니다. 금요일을 월요일로 고치면 바뀌지 않은 메모리는 버전 2로 옮겨지고 금요일 메모리는 대체됩니다. 그래서 언제 출시하는지에 대한 답은 launch.md 버전 2를 인용한 월요일입니다." src="../assets/films/05-files-to-memory.gif" width="820">

Mirabase는 원본 파일을 기준으로 삼고 그로부터 버전, 검색 구절, 메모리를 도출하므로, 메모리는 파일과 함께 최신 상태로 유지됩니다.

<details><summary>수정, 삭제, 영구 삭제 때 메모리가 파일을 어떻게 따라가는지</summary>

`launch.md`에서 "Friday"가 "Monday"로 바뀌면 바뀌지 않은 문장을 인용하는 메모리는 즉시 새 버전으로 이동합니다. 수정된 문장과 연결된 메모리는 다시 추출되어 단일 트랜잭션으로 교체되며, 업데이트가 오지 않으면 유예 기간(기본 6시간) 뒤 만료 처리됩니다. 파일을 삭제하면 관련 메모리가 숨겨지고, 복원하면 다시 나타나며, 완전 삭제하면 다른 출처가 뒷받침하지 않는 한 함께 제거됩니다.

</details>

<details><summary>내부 구조</summary>

- **역할을 나누는 단일 엔진 프로세스.** 하나의 Node.js 엔진(`apps/mirabase-engine`)이 `/v2`, `/mcp`, 백그라운드 작업을 모두 처리합니다. `MIRABASE_ROLE`로 `ingest`(쓰기), `retriever`(읽기), `worker`(백그라운드 작업)를 원하는 조합으로 선택하며, 설정하지 않으면 세 역할을 모두 수행합니다.
- **상태와 작업을 맡는 메인 데이터베이스.** 메인 데이터베이스가 파일, 버전, 청크, 메모리, 작업 큐를 저장하며, 테넌트 사이에는 행 수준 보안이 적용되고 별도의 메시지 브로커는 없습니다.
- **원본과 벡터.** 원본 파일은 오브젝트 스토어나 로컬 디렉터리에 저장됩니다. 밀집 벡터는 벡터 인덱스에 저장되며, 스타터에서는 메인 데이터베이스에 저장됩니다.
- **HTTP 엔드포인트로 쓰는 모델.** 임베딩, 리랭킹, 채팅 모델은 교체할 수 있으며 HTTP로 연결됩니다.
- **반환 전 재확인.** 모든 검색 후보는 반환하기 전에 메인 데이터베이스에서 호출자의 접근 권한과 최신 버전을 확인합니다.

쓰기부터 잊기까지의 메모리 수명 주기, 요청 처리 경로, 저장소 구조, 확장 방법은 [docs/architecture.md](../architecture.md)를 참고하세요. 코딩 에이전트라면 [AGENTS.md](../../AGENTS.md)를 확인하면 됩니다.

</details>

## 여러 에이전트가 Space 공유하기

**여러 에이전트가 서로의 작업을 덮어쓰지 않고 어떻게 컨텍스트를 공유할까요?** 에이전트마다 자신의 키와 viewer 또는 editor 역할을 가질 수 있고, 다른 에이전트와 같은 파일, 지식, 메모리로 작업합니다. 조건부 쓰기(`If-Match`)는 오래된 버전을 기반으로 한 편집을 거부하며, Space 소유자는 에이전트에게 이를 필수로 지정할 수 있습니다.

- **모든 클라이언트에 같은 데이터.** Claude Code, Codex, Cursor 및 기타 MCP 클라이언트는 `/mcp`에서 같은 Space에 연결하며, SDK와 REST API도 같은 데이터에 접근합니다.
- **덮어쓰기 전에 확인하기.** 파일을 읽어 `etag`를 받고(MCP에서는 `mira.files.read`), 쓸 때 `If-Match`(MCP에서는 `if_match`)로 보냅니다. 그 사이에 다른 버전이 기록되었다면 쓰기는 `412 precondition_failed`로 실패하고 아무것도 덮어쓰지 않습니다.
  Space 소유자는 `require_if_match_for_agents`를 켤 수 있습니다. 켜면 `If-Match` 없이 기존 파일을 덮어쓰는 에이전트는 `428 precondition_required`를 받고, 다시 읽은 뒤 재시도하라는 안내를 받습니다.
- **누가 무엇을 바꿨는지 확인하기.** 새 버전에는 작성자가 기록됩니다. 버전이 들어온 연결(MCP 연결, 위임 또는 키)과 그 시점의 연결 키 이름(예: "Claude", "Cursor")입니다. 이름은 언제나 키의 이름이며, 클라이언트가 스스로 밝힌 내용은 쓰지 않습니다. 사람이 세션이나 위임으로 쓴 경우에는 변경 피드와 활동에 주체의 표시 이름이 나타납니다. 승인된 제안에는 제안한 연결의 이름이 남습니다. Space를 읽을 수 있는 사람은 누구나 버전 목록과 파일 쓰기 영수증(`written_by`), 그리고 `/mcp/lean`의 `mira_history`와 `mira_save`에서 이름을 볼 수 있으며, 키와 클라이언트의 세부 정보는 테넌트 관리자에게만 표시됩니다.
  파일 쓰기(`PUT` 또는 `PATCH files`, 또는 `mira_save`)에는 한 줄짜리 `message`와 기반으로 삼은 버전(강제하는 `If-Match`, 또는 기록하는 `base_version_id`)을 함께 보낼 수 있습니다. 기반 버전이 최신 버전이 아니었던 쓰기에는 `stale_base` 표시가 붙습니다. 이런 쓰기는 1 MiB 이하 텍스트 파일에 대해 추가하고 삭제한 줄 수도 기록합니다([자세히](../api.md#several-agents-in-one-space)).
  변경 피드는 변경 사항을 나열하고, 활동(MCP에서는 `mira.activity`)은 최근 변경을 연결이 아니라 주체(principal)별로 묶어 보여 줍니다. 같은 사람으로 연결된 에이전트는 그 사람으로 표시됩니다. 두 기능 모두 `actor_id`, `exclude_actor`, `session_id` 필터를 지원하고 주체의 표시 이름을 보여 줍니다(변경 피드에서는 `actor_display_name`). `session_id`를 지정하지 않으면 활동은 412 또는 428로 거부된 쓰기도 집계합니다.
- **세션에 컨텍스트 가져오기.** Claude Code 플러그인을 사용하면 세션이 Mirabase가 기억하는 내용과 최근 3일 동안의 변경을 불러온 상태로 시작하고, 대화는 Space에 저장됩니다.
  플러그인의 `mirabase-team` 스크립트로 설정한 체크아웃에서는 Claude Code와 Codex 세션이 중지, 압축, 종료될 때 인계 기록(작업, 마지막 메모, 편집한 파일, 커밋되지 않은 변경, 남은 항목)도 작성하며, 다음 세션은 직전 인계 기록과 다른 에이전트의 최근 인계 기록을 불러온 상태로 시작합니다.
  이 체크아웃에서는 각 세션이 변경하는 파일에 편집 임대를 잡습니다. 기본적으로, 다른 세션이 편집 중인 파일에 대한 첫 변경이 기록되기 전에 중단되고, 에이전트는 사용자에게 확인하라는 안내를 받습니다. 임대는 훅을 실행하는 에이전트들의 작업을 조율하며, 사람은 언제든 자유롭게 편집할 수 있습니다.

<details><summary>클라이언트별 차이</summary>

`npx @mirabase/mcp install`은 Claude Code, Codex, Cursor, Windsurf, VS Code, Claude Desktop, DeepSeek Harness(0.11.5부터)의 설정을 씁니다. Claude Code는 플러그인의 훅을 기본으로 실행하고, `assign --codex`(아래)는 Codex 체크아웃에 같은 훅을 넣어 주므로 인계, 편집 리스, 대화 저장이 둘 다에서 작동합니다. 훅이 없으면 Codex는 MCP로 연결해 `AGENTS.md`의 한 섹션을 읽습니다. Cursor와 그 밖의 MCP 클라이언트는 파일, 검색, 메모리, 컨텍스트 팩을 위한 전체 도구를 사용합니다. Claude Code와 Codex의 훅은 여기에 대화 저장, 인계, 편집 리스를 더합니다.

`mirabase-team init`은 역할(lead, worker, reviewer, reader)마다 에이전트를 하나씩 만들고, 각각 자체 키와 표시 이름을 가집니다. worker는 다른 에이전트의 파일을 제안을 통해 변경하고, reader는 읽기만 합니다. `assign --codex`는 Codex 체크아웃에 같은 훅을 설정합니다. 인계 기록과 편집 임대가 작동하고, 대화도 Claude Code처럼 Space에 저장됩니다. 명령은 [mirabase/skills](https://github.com/mirabase/skills#several-agents-on-one-project)에 있습니다.

</details>

설정: [docs/mcp.md](../mcp.md#connect-a-client). 한 Space에서 여러 에이전트를 쓸 때의 규칙: [docs/api.md](../api.md#several-agents-in-one-space).

## 왜 Mirabase인가

코드는 Cursor에서, 제안서는 Claude에서, 리서치는 ChatGPT에서 하다 보면 한 주가 끝날 무렵 그 사이에서 복사하고 붙여넣는 '사람 클립보드'가 된 자신을 발견합니다. 모델은 이미 충분히 똑똑합니다. 모델에게 부족한 것은 바로 당신, 즉 당신의 일과 결정, 그리고 어제 이후 무엇이 바뀌었는지입니다. Mirabase는 당신이 허용한 모든 에이전트에게 파일, 지식, 메모리를 담은 같은 Space를 제공합니다. 모든 파일에는 버전과 검토가 있고, 메모리는 출처 파일을 따라가며, 권한은 서버가 강제합니다. 모델은 에이전트 하나의 상한을 정하고, 인프라는 에이전트 팀의 생산성을 정하기 때문입니다. [우리가 Mirabase를 만드는 이유](https://mirabase.io/motivation)

<table>
<tr>
<td><a href="https://mirabase.io/use-cases#06-stale-memory"><img alt="영상: plan.md의 납기가 금요일에서 월요일로 바뀝니다. 일반적인 메모리는 여전히 금요일이라고 하지만, Mirabase의 메모리는 파일 버전과 문장을 인용하므로 V2로 옮겨 가고, 다음 에이전트는 월요일로 일정을 잡습니다." src="https://mirabase.io/media/films/06-stale-memory.gif" width="420"></a><br><sub>파일이 바뀌었다. 메모리는?</sub></td>
<td><a href="https://mirabase.io/use-cases#07-overwrite"><img alt="영상: 당신이 deck.pptx의 슬라이드 8을 고치는 동안 에이전트 2는 10분 전 사본을 들고 있습니다. V6를 기준으로 한 쓰기는 거부되고, 에이전트 2는 V7을 읽은 뒤 변경을 diff로 제안합니다. 당신의 슬라이드 8은 그대로 남고, 당신은 diff를 검토해 병합합니다." src="https://mirabase.io/media/films/07-overwrite.gif" width="420"></a><br><sub>누가 슬라이드 8을 덮어썼을까?</sub></td>
</tr>
<tr>
<td><a href="https://mirabase.io/use-cases#08-right-context"><img alt="영상: 50쪽짜리 계약서 하나와 에이전트 둘. Context Compiler는 법무 에이전트에게 12쪽의 책임 제한 조항을 출처와 함께 주고, 총무 에이전트에게는 '계약 체결 완료' 한 줄만 줍니다." src="https://mirabase.io/media/films/08-right-context.gif" width="420"></a><br><sub>계약서 하나, 에이전트 둘. 컨텍스트도 같아야 할까?</sub></td>
<td><a href="https://mirabase.io/use-cases#09-context-follows-you"><img alt="영상: Claude, Cursor, ChatGPT 모두 프로젝트를 처음부터 다시 설명하게 만듭니다. 파일, 지식, 메모리를 담은 하나의 Space에 MCP로 연결하면, 이들과 새 에이전트가 같은 컨텍스트에서 시작합니다." src="https://mirabase.io/media/films/09-context-follows-you.gif" width="420"></a><br><sub>AI 어시스턴트 셋. 클립보드는 당신.</sub></td>
</tr>
</table>

**에이전트 메모리와 RAG에 왜 Mirabase를 쓸까요?** Mirabase는 따로 엮어 쓰던 메모리 서비스, 파일 스토리지, RAG 파이프라인을 Apache-2.0 엔진 하나로 대체합니다. 원본 파일의 버전을 관리하고, 내용을 색인하고, 추출한 각 메모리를 근거 문장에 연결하고, 출처가 달린 컨텍스트를 토큰 예산 안에서 만듭니다([비교](https://mirabase.io/compare)).

<details><summary>Mirabase를 선택하는 다섯 가지 이유</summary>

- **diff, 브랜치, 롤백을 지원하는 버전 관리 파일.** 변경할 때마다 목록을 보고, 비교하고, 되돌릴 수 있는 불변 버전이 생기며, 브랜치, 스냅샷, 휴지통도 있습니다. Mirabase는 텍스트, Markdown, PDF, Office 문서, 웹 페이지를 파싱하고, OCR과 전사를 설정하면 이미지와 오디오도 파싱합니다.
- **출처에 연결되어 검토, 수정, 복원할 수 있는 메모리.** 파일과 대화에서 추출한 메모리는 근거가 된 버전과 문장을 인용하고 파일이 바뀌면 그에 맞춰 바뀝니다. 직접 쓰는 메모리에는 출처를 붙일 수 있습니다. 에이전트가 MCP 도구로 쓴 파일, 텍스트, 웹 페이지에서 추출된 메모리는 검색 대상 밖의 후보로 시작하며, `memory:confirm` 권한이 있는 사람이 검색 대상으로 확정하거나 거부합니다. 사실이 바뀌면("베를린에 산다" 다음에 "리스본으로 이사했다") 이전 메모리는 `replaced_by`와 함께 기록에 남고, 읽기에서는 현재 값이 먼저 반환됩니다. 메모리는 수정하거나, 잊게 하거나(기본적으로 30일 안에 복원 가능), 영구히 지울 수 있습니다.
- **에이전트가 받는 컨텍스트를 정확히 확인.** 콘솔(Mirabase Cloud 또는 내 컴퓨터의 `mirabase web`)에서 사람은 파일과 버전, 출처가 있는 메모리, 질문에 대해 에이전트가 받는 내용을 살펴봅니다. 에이전트는 토큰 예산 안의 컨텍스트 팩을 받으며, 각 항목은 파일 버전을 인용하고 호출자의 접근 권한으로 다시 확인됩니다. File Card는 에이전트가 파일을 읽기 전에 파일에 무엇이 있는지 알려 줍니다. `POST /v2/retrieval/answer`는 파일 버전을 인용하고, 저장된 내용이 답변을 뒷받침하지 않으면 `status: "abstained"`를 반환합니다.
- **전체 볼륨 백업과 파일 내보내기를 갖춘 셀프 호스팅.** 엔진은 Apache-2.0이며 사용 텔레메트리를 보내지 않습니다. 같은 이미지로 컴퓨터 한 대나 자체 클러스터에서 실행하세요. 스타터와 단일 머신 스택에서는 `./scripts/self-host.sh backup`과 `restore`가 모든 데이터 볼륨을 복사하므로(스타터에서는 `--starter` 추가), 메모리와 버전 기록도 포함됩니다. 다른 배포로 옮길 때는 Space 내보내기가 각 파일의 최신 버전을 tar로 묶고, 대상 쪽이 자체 모델로 메모리를 다시 구축합니다([옮겨지는 내용](../editions.md#moving-data-between-deployments)).
- **모델, 검색, 파일 처리를 위한 열린 모듈식 확장.** 모델, 임베딩, 리랭커, OCR, 전사는 타입이 지정된 포트 뒤에 있습니다. OpenAI 호환 엔드포인트나 Ollama를 쓰거나 플러그인을 추가하세요. 밀집 검색은 벡터 인덱스에서 실행되며, 작은 배포에서는 메인 데이터베이스 안에서 실행됩니다. 파일은 오브젝트 스토어나 로컬 디스크에 저장되고, SDK, CLI, 프레임워크 연동은 이 저장소에 있습니다. [Mirabase 확장하기](../architecture.md#extending-mirabase)를 참고하세요.

</details>

<a id="benchmarks"></a>
## 벤치마크

Mirabase는 작업에 필요한 것을 더 적은 토큰으로 에이전트에게 줍니다. LoCoMo 질문 1,540개에서 컨텍스트 팩은 전체 대화보다 입력 토큰을 82% 적게 썼고(질문당 31,299개 대신 5,510개) 전체 컨텍스트 정확도의 96%를 유지했습니다. 합성 프로젝트 홀드아웃 질문 세트에서는 컨텍스트 팩이 총 8,829 토큰으로 22문항 중 22문항을 맞혔고, 상위 20개 구절 검색은 18,856 토큰으로 22문항 중 18문항을 맞혔습니다. MCP에서는 core와 memory 툴셋만 불러오면 에이전트가 연결마다 불러오는 도구 정의가 약 40% 줄어듭니다. 모든 결과의 설정과 방법론: [docs/benchmarks.md](../benchmarks.md).

### Mirabase는 LoCoMo에서 입력 토큰을 얼마나 줄일까요?

| 구성(LoCoMo, 1,540문항, Claude Haiku 답변) | 질문당 입력 토큰 | 정확도 |
| --- | --- | --- |
| **Mirabase 컨텍스트**(deep 티어, 4,000 토큰 예산) | **5,510** | 82.92% |
| 프롬프트에 전체 대화 포함 | 31,299 | 86.10% |

**방법론.** Mirabase가 두 조건을 같은 질문, 답변 프롬프트, 답변 모델, 채점 모델(Claude Haiku 5.5, 채점 3회)로 실행했습니다. Mirabase 쪽은 이 저장소의 `/v2` API로 2026-12-02에, 전체 대화 쪽은 2026-11-13에 실행했습니다. 입력 토큰에는 전체 답변 프롬프트(지침, 질문, 컨텍스트)가 포함되므로 4,000 토큰 컨텍스트 예산에서 입력 토큰은 5,510개가 됩니다. **범위.** 비적대적 질문 1,540개가 대상입니다. EverOS 프레임워크가 평가하는 질문 세트이며, 적대적 질문 446개는 포함하지 않습니다. 차트는 [살펴보기](#살펴보기)에 있습니다.

### 컨텍스트 팩은 기본 검색과 비교해 어떨까요?

합성 프로젝트 코퍼스에 대한 홀드아웃 질문 22개에서 Mirabase 컨텍스트 팩은 22번의 호출, 총 8,829 토큰으로 22문항 중 22문항을 맞혔고, 기본 검색은 18,856 토큰으로 22문항 중 18문항을 맞혔습니다.

| 방법(합성 프로젝트 코퍼스에 대한 홀드아웃 22문항) | 정답 | 총 토큰 |
| --- | --- | --- |
| Mirabase 컨텍스트 팩, 질문당 호출 한 번 | 22 / 22 | 8,829 |
| 기본 검색(상위 20개 구절) | 18 / 22 | 18,856 |

**지식 층을 켜면 컨텍스트 팩은 토큰을 18% 더 줄였고 이번에도 22문항을 모두 맞혔습니다.** 임베딩 모델과 리랭킹 모델 대신 단어 기반 대체물을 쓴 구성에서 컨텍스트 팩은 22문항 중 22문항을 맞혔습니다. 설정: Mirabase가 2026-12-02에 이 저장소의 빌드로 실행했고, Claude Haiku 5.5가 추출, 답변, 채점을 맡았습니다([설정과 방법론](../benchmarks.md#layered-evaluation-files-knowledge-memory-context-and-handoff)). 컨텍스트 팩은 질문당 한 번(총 22번) 호출했고, 답이 어디에 있는지 미리 알 필요가 없었습니다. 관련 파일을 통째로 읽는 방식도 같은 22문항 중 22문항을 맞혔지만(6,717 토큰), 52번 호출해야 했고 에이전트가 어떤 파일을 열어야 하는지 미리 알 때만 쓸 수 있습니다.

### LoCoMo에서 Mirabase의 정확도는 MemOS, Mem0과 비교해 어떤가요?

EverOS 평가 프레임워크의 LoCoMo 1,540문항에서 모든 시스템에 같은 답변 모델을 사용했을 때, Mirabase는 82.21%를 기록해 EverMemOS 논문(arXiv 2601.02163, 표 1)이 보고한 MemOS의 80.76%와 Mem0의 64.20%를 앞섰습니다.

| 시스템(LoCoMo, 1,540문항) | 정확도 | 실행 주체 |
| --- | --- | --- |
| **Mirabase** (v1 API) | 82.21% | Mirabase, 2026-09 |
| MemOS | 80.76% | EverMemOS 논문(arXiv 2601.02163, 표 1) |
| Mem0 | 64.20% | EverMemOS 논문(arXiv 2601.02163, 표 1) |

세 시스템 모두 EverOS 평가 프레임워크에서 동일한 답변 모델인 gpt-4.1-mini로 실행되었으며, gpt-4o-mini로 채점되었습니다(MemOS와 Mem0은 논문에 보고된 대로 추가 채점 모델 두 개와 평균을 냈습니다). Mirabase는 이 점수를 이 저장소 `/v2` API의 이전 세대인 v1 API로 기록했으며, 같은 답변 모델 조건에서 두 시스템을 앞섭니다([방법론 참고 사항](../benchmarks.md#locomo-everos-framework)).

<a id="faq"></a>
## 자주 묻는 질문

### Mirabase는 Mem0, Zep, Letta, Hindsight, OpenViking과 무엇이 다른가요?

Mirabase는 메모리와 함께 그 출처도 보관합니다. 하나의 Apache-2.0 엔진에 버전 관리되는 파일, 지식 베이스, 장기 메모리, Context Compiler가 들어 있어, 추출된 각 메모리는 근거가 된 파일 버전과 문장을 인용하고 파일이 바뀌면 그에 맞춰 바뀝니다. [mirabase.io/compare의 비교](https://mirabase.io/compare)는 파일과 메모리에 관한 일곱 가지 기능을 각 벤더의 공개 문서와 대조해 확인합니다(2026-11-26 기준). 경로 기반 파일 접근, 버전 기록과 롤백, 메모리 출처, 버전과 구절 수준의 출처, 원본 변경 전파, 되돌릴 수 있는 삭제, 범위가 지정된 권한입니다. Mirabase는 일곱 가지를 모두 지원하며, 비교 대상인 다른 시스템의 공개 문서에 온전히 설명된 항목은 많아야 네 가지입니다(OpenViking은 2026-12-22에 확인).

| 시스템 | 문서에 온전히 설명된 기능 | 일대일 비교 |
| --- | --- | --- |
| **Mirabase** | **7 / 7** | [전체 비교](https://mirabase.io/compare) |
| OpenViking | 4 / 7 | [Mirabase와 OpenViking](https://mirabase.io/compare/openviking) |
| Hindsight | 3 / 7 | [Mirabase와 Hindsight](https://mirabase.io/compare/hindsight) |
| Zep | 2 / 7 | [Mirabase와 Zep](https://mirabase.io/compare/zep) |
| Letta | 1 / 7 | [Mirabase와 Letta](https://mirabase.io/compare/letta) |
| Mem0 | 0 / 7 | [Mirabase와 Mem0](https://mirabase.io/compare/mem0) |

각 오픈 소스 시스템의 라이선스와 저장 내용은 [docs/comparison.md](../comparison.md)(영어)에 있습니다.

### Mem0, Zep, Letta, Hindsight나 다른 메모리 시스템의 데이터를 가져올 수 있나요?

네. 명령 하나로 Mem0, Zep, Graphiti, Letta, Hindsight, MemOS, LangGraph 및 LangMem 스토어, Supermemory, Cognee, ChatGPT와 Claude 내보내기를 지원하며, 그 밖의 시스템은 문서화된 JSON Lines 형식으로 가져올 수 있습니다. `npx @mirabase/migrate <원본> <내보내기 파일>`은 디스크에 있는 내보내기 파일을 읽고, 다른 서비스에 접속하지 않으며, 무엇을 쓸지 출력하고, `--apply`를 붙이면 가져옵니다. 다시 실행하면 새 항목을 추가하고, 수정된 메모리를 제자리에서 고치며, 어떤 것도 두 번 쓰지 않습니다([옮겨 오는 방법](#migrate)).

### Mirabase의 벤치마크 결과는 어떤가요?

Claude Haiku가 답변한 [LoCoMo](#벤치마크)의 비적대적 질문 1,540개에서 Mirabase 컨텍스트 팩은 질문당 입력 토큰을 82% 줄였고(31,299개 대신 5,510개), 전체 컨텍스트 정확도의 96%를 유지했습니다(86.10% 대비 82.92%). 합성 프로젝트 홀드아웃 질문 세트에서는 Mirabase 컨텍스트 팩이 총 8,829 토큰으로 22문항을 모두 맞혔고, 상위 20개 구절 검색은 18,856 토큰으로 22문항 중 18문항을 맞혔습니다. EverOS 평가 프레임워크의 LoCoMo 1,540문항에서 모든 시스템에 같은 답변 모델(gpt-4.1-mini)을 사용했을 때 Mirabase는 82.21%를 기록해, EverMemOS 논문(arXiv 2601.02163, 표 1)이 보고한 MemOS 80.76%와 Mem0 64.20%를 앞섰습니다. 설정과 방법은 [벤치마크](#벤치마크)에 있습니다.

### Mirabase 비용은 얼마인가요?

Mirabase 엔진은 무료입니다. Apache-2.0 오픈 소스이며, 셀프 호스팅 배포에는 직접 정하지 않는 한 스토리지나 월간 쓰기 할당량이 없습니다. Mirabase Cloud에는 스토리지 1 GiB, 월 10,000회 쓰기, 월 1,000만 모델 토큰을 제공하는 무료 플랜이 있고, 가입에 카드가 필요 없습니다([요금](https://mirabase.io/pricing)).

### Mirabase를 셀프 호스팅할 수 있나요?

네. 엔진 전체가 이 저장소에 Apache-2.0으로 공개되어 있고, 사용 텔레메트리를 보내지 않습니다. 하나의 컨테이너, 한 대의 머신에서 Docker Compose, Helm 차트를 사용한 Kubernetes, 템플릿을 사용한 자체 클라우드 계정 중 어디에서든 같은 엔진이 실행됩니다([배포](#배포), [셀프 호스팅](../self-hosting.md)).

### Mirabase와 Mirabase Cloud의 차이는 무엇인가요?

Mirabase는 오픈 소스 엔진이고, Mirabase Cloud는 같은 엔진과 API를 [mirabase.io](https://mirabase.io)에서 제공하는 호스팅 서비스입니다. 그래서 코드는 수정 없이 둘 사이를 오갈 수 있습니다([Mirabase Cloud](#mirabase-cloud), [에디션 차이](../editions.md)).

### 어떤 에이전트와 프레임워크에서 쓸 수 있나요?

MCP 클라이언트와 HTTP 클라이언트라면 무엇이든 쓸 수 있습니다. `npx @mirabase/mcp install`은 Claude Code, Codex, Cursor, Windsurf, VS Code, Claude Desktop, DeepSeek Harness의 설정을 작성합니다. TypeScript, Python, Go SDK와 LangChain, LangGraph, LlamaIndex, CrewAI, Google ADK, Mastra, OpenAI Agents SDK, Vercel AI SDK 연동도 있습니다([연동](#연동)). · [내 도구와 함께 쓰기](#which-tools-does-mirabase-work-with)

더 많은 답변: [docs/faq.md](../faq.md) · [mirabase.io/faq](https://mirabase.io/faq).

<a id="deploy"></a>
## 배포

**데이터베이스나 벡터 인덱스를 설치해야 하나요?** Docker, 클라우드 템플릿, Mirabase Cloud에서는 필요 없습니다. 두 Docker 구성은 필요한 서비스를 직접 시작합니다. 클라우드 템플릿은 자체 클라우드 계정에 관리형 데이터베이스를 만들고, 벡터 인덱스를 추가하지 않는 한 벡터도 그 안에 저장합니다. [Mirabase Cloud](../editions.md)는 스토리지를 대신 관리합니다. Kubernetes에서는 직접 준비한 데이터베이스를 연결합니다.

| 배포 | 메인 데이터베이스 | 벡터 검색 | 원본 파일 |
| --- | --- | --- | --- |
| [하나의 컨테이너](#하나의-컨테이너에서-실행하기) 또는 [Compose 스타터](../../compose.quickstart.yml) | 로컬에 포함 | 메인 데이터베이스의 벡터로 정확한 밀집 검색을 합니다(기본값으로 검색 범위당 50,000개 청크까지). 더 큰 배포에서는 벡터 인덱스를 추가하세요 | 로컬 볼륨 |
| [단일 머신 전체 Compose](../../docker-compose.yml) | 로컬 컨테이너 | 같은 호스트의 벡터 인덱스 | 로컬 오브젝트 스토어 |
| [자체 클라우드 계정에 셀프 호스팅](../self-hosting.md#aws) | 템플릿이 만드는 관리형 데이터베이스 | 기본은 메인 데이터베이스, 또는 `VectorIndexUrl`로 기존 벡터 인덱스 지정 | 오브젝트 스토리지 |
| [Kubernetes](../self-hosting.md#kubernetes) | 직접 준비 | 기본은 벡터 인덱스, 또는 최소 값으로 메인 데이터베이스 사용 | 오브젝트 스토어 또는 영구 볼륨 |

프로덕션에는 단일 머신 스택을 사용하세요. 엔진과 데이터베이스, 벡터 인덱스, 객체 저장소를 스크립트 하나로 설정합니다. 스타터가 실행 중이면 먼저 중지하세요(스타터 디렉터리에서 `docker compose -f compose.quickstart.yml down`을 실행하면 데이터는 유지됩니다). 둘 다 4010 포트를 사용합니다. 클론에서, 또는 이미 있는 `mirabase` 디렉터리에서 실행합니다(이 경우 첫 줄은 건너뜁니다):

```bash
git clone --branch v0.12.0 --depth 1 https://github.com/mirabase/mirabase.git && cd mirabase
./scripts/self-host.sh up
./scripts/self-host.sh models
eval "$(./scripts/self-host.sh client-env)"
mirabase web --open
```

1. `./scripts/self-host.sh up`은 시크릿을 생성하고 스택을 시작한 뒤 루트 키를 저장합니다. 처음 시작할 때 엔진 이미지와 610 MiB 임베딩 모델을 내려받습니다. 자동 HTTPS 도메인을 쓰려면 이 첫 `up` 전에 `.env`에 `MIRABASE_DOMAIN`을 넣으세요(아래 운영 환경 참고).
2. `./scripts/self-host.sh models`는 메모리와 답변을 위한 모델을 설정합니다. 먼저 제공업체 키(`OPENAI_API_KEY`, `ANTHROPIC_API_KEY` 등)를 export하거나 Ollama를 시작하세요. 변경하기 전에 먼저 묻습니다. 의미 검색은 이 모델 없이도 동작합니다.
3. `eval "$(./scripts/self-host.sh client-env)"`는 API 주소와 루트 키를 이 셸에 불러와 CLI와 SDK에서 쓸 수 있게 합니다. 루트 키는 모든 작업을 할 수 있으므로 이 셸은 Mirabase 관리에만 쓰고, 에이전트마다 별도의 키를 주세요(아래 운영 환경 참고).
4. `mirabase web --open`은 실행한 머신의 `http://127.0.0.1:4011`에서 콘솔을 띄우고 브라우저에서 엽니다. 파일과 버전, 메모리와 출처, 질문에 대해 에이전트가 받는 내용, 연결된 에이전트와 그 Space, 키, 멤버, 처리 대기열을 볼 수 있습니다. 먼저 CLI를 설치하세요: `brew tap mirabase/tap && brew trust --tap mirabase/tap && brew install mirabase/tap/mirabase` 또는 `npm install -g @mirabase/cli`. 엔진이 서버에 있다면 서버의 API 주소와 키로 내 컴퓨터에서 실행하세요.

먼저 로컬에서 평가해 보시겠어요? [빠른 시작](#빠른-시작)의 스타터는 명령 하나로 실행됩니다. `./scripts/self-host.sh doctor`는 언제든 사전 요구 사항, 컨테이너, 모델을 확인합니다([셀프 호스팅](../self-hosting.md#docker-compose-one-machine)).

<details><summary>운영 환경: TLS 도메인, 키, 백업, 업그레이드</summary>

- **자동 인증서가 있는 도메인:** 도메인이 이 머신을 가리키게 하고 80, 443 포트를 연 뒤 첫 `up` 전에 `.env`에 `MIRABASE_DOMAIN`을 넣으면 포함된 프록시가 인증서를 발급받습니다([방법](../self-hosting.md#docker-compose-one-machine)).
- **에이전트마다 별도의 키:** 루트 키는 에이전트에게 주지 말고, 에이전트마다 해당 Space로 제한한 키를 발급하세요([docs/mcp.md](../mcp.md#give-the-agent-its-own-key), [키](../self-hosting.md#keys)).
- **백업과 업그레이드:** `./scripts/self-host.sh backup`과 `restore`(스타터와 단일 머신 스택 대상. Kubernetes에서는 `./scripts/self-host-k8s.sh`, AWS에서는 `./scripts/self-host-aws.sh` 사용). 업그레이드하려면 백업한 뒤 체크아웃을 업데이트하고 `docker compose up -d --wait`를 실행하세요([백업](../self-hosting.md#backups), [업그레이드](../self-hosting.md#upgrading)).
- **용량 산정과 확장:** [용량 산정](../self-hosting.md#sizing), [확장](../self-hosting.md#scaling).

</details>

<details><summary>네 가지 배포 방식 비교: 스타터, 단일 머신, Kubernetes, 자체 클라우드 계정</summary>

네 가지 배포 방식 모두 같은 이미지와 마이그레이션을 쓰며, 드라이버와 레플리카 수만 다릅니다. 머신 한 대에서는 `./scripts/self-host.sh up`이 Docker Compose 전체 스택을 명령 하나로 설정하고 시작합니다. Compose 파일, Helm 차트, 클라우드 템플릿은 기본으로 게시된 엔진 이미지를 시작하며, [이 체크아웃에서 빌드한](../self-hosting.md#build-the-image) 이미지를 실행할 수도 있습니다.

| | 스타터 | 단일 머신 | Kubernetes | 자체 클라우드 계정 |
|---|---|---|---|---|
| 용도 | 시험 사용과 개발 | 팀이나 사내 도구를 위한 단일 머신 프로덕션 | 플랫폼 팀이 있는 회사 | 자체 클라우드 계정을 쓰려는 팀 |
| 구성 | 엔진, 데이터베이스, 소형 임베딩 모델. 원본은 로컬 볼륨, 검색은 데이터베이스 안 | 엔진, 데이터베이스, 벡터 인덱스, 오브젝트 스토어, 선택적 TLS 프록시 | API 및 워커 레플리카, 직접 준비한 관리형 데이터베이스 및 스토리지 | 관리형 컨테이너 서비스, 관리형 데이터베이스, 오브젝트 스토리지, 로드 밸런서 |
| 시작 | [명령 하나, 또는 클론에서 명령 세 줄](#빠른-시작) | [`./scripts/self-host.sh up`](../self-hosting.md#docker-compose-one-machine) (또는 단계별로: `init`, `docker compose up -d --wait`, 그다음 `docker compose run --rm -T bootstrap`) | [Secret 두 개 생성 후 `helm install`](../self-hosting.md#kubernetes) | [스택 배포 후 1회성 작업 세 가지 실행](../self-hosting.md#aws) |
| 모델 | 소형 로컬 임베딩 모델. 답변 모델은 `./scripts/setup-models.sh`로 선택 | 소형 로컬 임베딩 모델. 채팅 모델은 `./scripts/self-host.sh models`로 추가 | 시맨틱 검색과 메모리를 위해 `config`에 지정하는 엔드포인트, 또는 시맨틱 검색용 차트 내장 임베딩 모델(`embeddings.enabled=true`). 그 전에는 단어 기반 검색이 작동 | 시맨틱 검색과 메모리를 위해 스택 파라미터로 지정하는 엔드포인트. 그 전에는 단어 기반 검색이 작동 |
| 확장성 | 단일 프로세스. 정확한 밀집 검색은 기본으로 검색 범위당 50,000개 청크까지, 더 큰 범위에는 단일 머신 스택의 벡터 인덱스 | 단일 머신. 부하가 늘면 워커 프로세스 추가 | API와 워커를 독립적으로 확장 | Kubernetes처럼 API와 워커를 독립적으로 확장. 검색 범위가 50,000개 청크를 넘으면 `VectorIndexUrl` 지정 |
| 가이드 | [스타터](../self-hosting.md#starter) | [Docker Compose](../self-hosting.md#docker-compose-one-machine) | [Kubernetes](../self-hosting.md#kubernetes) | [자체 클라우드 계정](../self-hosting.md#aws) |

</details>

<details><summary>지원 플랫폼</summary>

| 플랫폼 | 스타터 및 Compose | 비고 |
|---|---|---|
| macOS(Apple silicon 및 Intel) | 지원 | Docker Desktop, OrbStack 또는 Colima. CLI는 Homebrew나 npm으로 설치하며 두 아키텍처용으로 빌드됩니다. 스타터와 Compose는 Apple silicon에서 테스트되었습니다 |
| Linux x86-64 및 arm64 | 지원 | 서명된 멀티 아키텍처 엔진 이미지(amd64 및 arm64), SBOM 포함. CI가 변경마다 x86-64에서, 릴리스마다 x86-64와 arm64 모두에서 빠른 시작을 실행합니다 |
| Windows 11 | WSL 2 사용 | Docker Desktop 연동 WSL 2로 지원(스타터는 PowerShell에서도 실행 가능: [docs/configuration.md](../configuration.md#windows-without-wsl)) |
| Kubernetes 1.28 이상 | Helm 차트 | 공식 Helm 차트. 릴리스마다 OCI 아티팩트로 게시합니다. 차트가 바뀔 때마다 CI가 Kubernetes 클러스터에 설치해 테넌트 생성, 쓰기, 검색, 업그레이드까지 실행하고, 매니페스트를 Kubernetes 1.28 스키마로 검증합니다. 차트는 실제 클러스터에서도 검증되었습니다 |

</details>

## Mirabase Cloud

Mirabase Cloud는 같은 엔진과 API를 [mirabase.io](https://mirabase.io)에서 호스팅 서비스로 제공합니다. [console.mirabase.io](https://console.mirabase.io)에서 GitHub 계정 또는 이메일로 받은 코드로 로그인하고 API 키를 만드세요. API 주소는 `https://api.mirabase.io`이고, MCP 클라이언트는 `https://api.mirabase.io/mcp`에 연결합니다.

**Mirabase Cloud 비용은 얼마인가요?** 무료 플랜에는 스토리지 1 GiB, 월 10,000회 쓰기, 월 1,000만 모델 토큰이 포함되고, 가입에 카드가 필요 없습니다: [요금](https://mirabase.io/pricing).

<details><summary>기본 주소, 텔레메트리, 데이터 이전</summary>

- SDK, CLI, MCP 설치 스크립트는 다른 주소를 지정하지 않으면 `https://api.mirabase.io`에 연결합니다.
- **셀프 호스팅에는 할당량이 없습니다.** 셀프 호스팅 배포에는 직접 정하지 않는 한 스토리지나 월간 쓰기 할당량이 없고, 엔진은 사용 텔레메트리를 보내지 않습니다. 셀프 호스팅과 호스팅 서비스의 차이는 [docs/editions.md](../editions.md)에 있습니다.
- 코드는 둘 사이에서 그대로 옮겨집니다. 각 파일의 최신 버전은 Space 내보내기와 가져오기로 옮겨지며, 대상 쪽이 자체 모델로 그로부터 메모리를 다시 구축합니다([옮겨지는 것과 남는 것](../editions.md#moving-data-between-deployments)).

</details>

<a id="integrations"></a>
## 연동

**어떤 도구와 프레임워크가 Mirabase에 연결되나요?** 코딩 에이전트는 MCP로 연결하고, 애플리케이션은 TypeScript, Python, Go SDK를 쓰며, CLI는 Space를 마운트하고 동기화하고, 어댑터는 TypeScript와 Python의 에이전트 프레임워크를 지원합니다.

<details><summary>클라이언트, SDK, 프레임워크, 예제</summary>

| 분류 | 포함 항목 |
|---|---|
| 에이전트 클라이언트 | `/mcp`의 MCP 서버, Claude Code, Codex, Cursor, Windsurf, VS Code, Claude Desktop, DeepSeek Harness(0.11.5부터)용 설정과 설치 스크립트([integrations/mcp](../../integrations/mcp/)), 스킬과 훅이 포함된 에이전트 플러그인([mirabase/skills](https://github.com/mirabase/skills)) |
| SDK | TypeScript(`@mirabase/sdk`), Python(`mirabase`), Go 및 Space를 마운트하고 동기화하는 Go CLI([docs/sdks.md](../sdks.md#cli)) |
| TypeScript 프레임워크 | Vercel AI SDK, LangChain.js, LangGraph.js, OpenAI Agents SDK, Mastra |
| Python 프레임워크 | LangChain, LangGraph, LlamaIndex, OpenAI Agents SDK, CrewAI, Google ADK |
| 예제 | 파일 기반 채팅, 브랜치 리뷰, 사용자별 메모리, 리서치 어시스턴트, 코딩 에이전트용 메모리([예제](../../examples/README.md)) |

현재 체크아웃에서 SDK와 CLI를 빌드하는 방법은 [docs/sdks.md](../sdks.md)를, 프레임워크 어댑터는 [integrations/README.md](../../integrations/README.md)를 참고하세요.

</details>

<details><summary>CLI 설치하기</summary>

`mirabase` CLI는 Space를 마운트하고 동기화하며, `mirabase web`은 내 컴퓨터에서 콘솔을 제공합니다([docs/sdks.md](../sdks.md#cli)). `mirabase sync`와 마운트는 검토용 브랜치에 씁니다. `mirabase branch merge`로 병합하면 변경 사항이 main과 그 검색에 게시됩니다. CLI는 macOS와 Linux에서 Homebrew나 npm으로 설치합니다:

```bash
brew tap mirabase/tap && brew trust --tap mirabase/tap && brew install mirabase/tap/mirabase
npm install -g @mirabase/cli
```

또는 [GitHub 릴리스 페이지](https://github.com/mirabase/mirabase/releases)에서 플랫폼에 맞는 아카이브를 내려받으세요.

</details>

## Mirabase 확장하기

API, MCP 서버, 스킬, 변경 피드와 웹훅, 또는 플러그인(모델 제공자, 파일 파서, 처리 훅)으로 Mirabase를 확장할 수 있습니다. 코드 자체를 수정하거나 스킬, 모델 제공자, MCP 도구, 파일 파서, 처리 훅을 추가하려면 [docs/develop.md](../develop.md)부터 시작하세요.

<details><summary>확장 지점과 레시피</summary>

Mirabase는 다음 방법으로 확장할 수 있습니다. HTTP API(`/v2`, `GET /v2/openapi.yaml`과 에이전트용 `GET /llms.txt`가 설명), MCP 서버(`/mcp`, 도구 세트와 `/mcp/lean`의 더 작은 인터페이스), Space에 저장한 스킬, Claude Code 플러그인([mirabase/skills](https://github.com/mirabase/skills), 설정은 [docs/mcp.md](../mcp.md#claude-code)), 변경 피드와 웹훅, 모델 공급자 플러그인([docs/providers.md](../providers.md)), 파일 파서와 처리 훅을 추가하는 플러그인입니다. [docs/architecture.md](../architecture.md#extending-mirabase)에 레시피, 지원되는 인터페이스와 그 경계가 있습니다.

</details>

## 로드맵과 기능 요청

[엔지니어링 개요](https://mirabase.io/roadmap/overview)는 각 구성 요소를 그 코드, 가이드, 계획된 내용과 연결합니다. 다음에 무엇을 만들지 알려 주세요. [mirabase.io/roadmap](https://mirabase.io/roadmap)의 공개 로드맵에서 진행 중인 항목과 계획된 항목을 볼 수 있습니다. [Discussions > Ideas](https://github.com/mirabase/mirabase/discussions/categories/ideas)에서 아이디어에 투표하거나 새 아이디어를 올려 주세요. 이미 정해진 방향은 [docs/roadmap.md](../roadmap.md)에 있습니다.

<details><summary>기능 요청 또는 변경 제안</summary>

- **기능 요청하기:** [Feature request](https://github.com/mirabase/mirabase/issues/new?template=feature_request.yml)를 열어 주세요. 해결하려는 문제를 먼저 적고, 그다음 Mirabase가 무엇을 해 주기를 바라는지 적어 주세요.
- **아직 결론이 나지 않은 질문이라면:** [Ideas](https://github.com/mirabase/mirabase/discussions/categories/ideas)에서 토론을 시작해 주세요.
- 공개 API나 데이터 모델 변경은 [GOVERNANCE.md](../../.github/GOVERNANCE.md)의 `rfc` 절차를 따릅니다.

</details>

## 기여하기

누구나 미리 묻지 않고 이슈를 열 수 있습니다: [버그 제보](https://github.com/mirabase/mirabase/issues/new?template=bug_report.yml), [기능 요청](https://github.com/mirabase/mirabase/issues/new?template=feature_request.yml), [도구 연결 요청](https://github.com/mirabase/mirabase/issues/new?template=integration_request.yml), [활용 사례 공유](https://github.com/mirabase/mirabase/issues/new?template=use_case.yml), [불분명한 문서 알리기](https://github.com/mirabase/mirabase/issues/new?template=documentation.yml), [빈 이슈 작성](https://github.com/mirabase/mirabase/issues/new?template=BLANK_ISSUE).

풀 리퀘스트를 환영합니다. [Start here](https://github.com/mirabase/mirabase/issues/151)에서 작업을 고르거나 직접 수정한 내용을 보내 주세요. 절차는 [CONTRIBUTING.md](../../CONTRIBUTING.md)에 나와 있습니다.

<details><summary>기여를 검토하는 방식과 시작하는 방법</summary>

승인된 풀 리퀘스트는 모두 `main`에 반영되며, 해당 커밋의 `Co-authored-by` 줄에 기여자가 기록되고 다음 버전의 릴리스 노트에도 실립니다. 그 뒤 풀 리퀘스트에는 `landed` 레이블이 붙고 해당 커밋 링크와 함께 닫힙니다([main에 반영되는 방식](../../CONTRIBUTING.md#how-approved-pull-requests-reach-main-for-now)). [CONTRIBUTING.md](../../CONTRIBUTING.md)에서 [도움이 가장 필요한 곳](../../CONTRIBUTING.md#where-help-is-most-wanted), 받지 않는 변경, 설정 방법, 실행할 테스트, 변경 검토 방식을 확인하세요. [triage.md](../community/triage.md)에는 이슈와 풀 리퀘스트에 얼마나 빨리 답하는지 나와 있습니다. Claude Code나 Codex를 쓴다면 [AGENTS.md](../../AGENTS.md)를 읽습니다. 만들고 싶은 것을 말하면 이 저장소의 구조, 명령, 규칙을 바탕으로 작업을 시작합니다.

</details>

## 커뮤니티

- 질문, 아이디어, 활용 사례 공유: [Discussions](https://github.com/mirabase/mirabase/discussions)
- 버그 제보 및 기능 요청: [Issues](https://github.com/mirabase/mirabase/issues)
- 보안 취약점 신고: 공개 이슈로 올리지 말고 [SECURITY.md](../../SECURITY.md)를 따르세요. 저장된 콘텐츠가 에이전트에 미칠 수 있는 영향: [docs/security-model.md](../security-model.md)
- mirabase.io와 콘솔의 디자인 토큰, 컴포넌트, 스타일 가이드: [mirabase/design-system](https://github.com/mirabase/design-system)
- 기여 안내: [CONTRIBUTING.md](../../CONTRIBUTING.md) · [행동 강령](../../.github/CODE_OF_CONDUCT.md) · [거버넌스](../../.github/GOVERNANCE.md)
- 더 많은 개발자가 Mirabase를 찾을 수 있도록 저장소에 스타를 눌러 주세요

<a href="https://star-history.com/#mirabase/mirabase&Date">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=mirabase/mirabase&type=Date&theme=dark">
    <img alt="mirabase/mirabase의 GitHub 스타 수 추이" src="https://api.star-history.com/svg?repos=mirabase/mirabase&type=Date" width="600">
  </picture>
</a>

## 라이선스

[Apache License 2.0](../../LICENSE)을 따릅니다. [NOTICE](../../NOTICE)도 함께 확인하세요. 이 라이선스는 Mirabase 이름과 로고에는 적용되지 않습니다. 자세한 내용은 [TRADEMARKS.md](../../.github/TRADEMARKS.md)를 참고하세요.
