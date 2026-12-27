<p align="center"><a href="https://github.com/mirabase/mirabase/blob/main/docs/assets/films/mirabase.mp4"><img src="../assets/films/mirabase.gif" alt="Mirabase: Better context, smarter AI. Many agents. One memory." width="820"></a></p>

**Mirabase は AI エージェントのためのオープンソースのコンテキストシステムです。エージェントにより良いコンテキストを与えるために必要なすべてを備えています。** Context Compiler は、バージョン管理されたファイル、検索可能なナレッジ、長期メモリから、タスクごとに出典付きのコンテキストパックを 1 つ、トークン予算内で生成し、エージェントのネットワーク全体で一貫させます。Claude Code、Codex、Cursor などの MCP クライアントは 1 つの Space を共有し、アプリケーションは REST API または TypeScript、Python、Go の SDK からアクセスします。それぞれが自分の権限を持ちます。Mirabase のライセンスは Apache-2.0 です。セルフホストすることも、同じエンジンと API で動く [Mirabase Cloud](https://mirabase.io) を使うこともできます。

Claude Code が `launch.md` のリリース日を金曜日から月曜日に変更します。Mirabase が変更をインデックスに反映したら、新しいチャットで Codex にリリース日を聞いてみてください。Codex は前の会話を読まなくても、「**月曜日**」と答え、根拠となるファイルのバージョンを示せます。[Docker Compose で引き継ぎを試す](../mcp.md#pick-up-the-starter-demo)。

**入力トークン 82% 削減、全文コンテキストの 96% の正解率。** Claude Haiku が回答する [LoCoMo](#ベンチマーク) の非敵対的な 1,540 問で、Mirabase のコンテキストパックは質問あたりの入力トークンを 82% 削減し（31,299 に対して 5,510）、全文コンテキストの正解率の 96% を維持しました（86.10% に対して 82.92%）。合成プロジェクトのホールドアウト質問セットでは、Mirabase のコンテキストパックが合計 8,829 トークンで 22 問すべてに正答し、上位 20 パッセージの検索は 18,856 トークンで 22 問中 18 問でした。EverOS 評価フレームワークの LoCoMo 1,540 問で、すべてのシステムに同じ回答モデル（gpt-4.1-mini）を使った結果、Mirabase は 82.21% を記録し、EverMemOS 論文（arXiv 2601.02163、表 1）が報告する MemOS の 80.76%、Mem0 の 64.20% を上回りました。

[ローカルで実行する](#1つのコンテナで実行する) · [エージェントを接続する](#エージェントまたはコードを接続する) · [Mirabase をセルフホストする](#デプロイ) · [ベンチマークを見る](../benchmarks.md)

<p align="center"><img alt="Mirabase コンソールのメモリグラフ。まずマップ全体を表示し、ポインタがメモリ「The Tern launch is on March 18.」に移ると、その 3 つのソースファイルがハイライトされます。ビューがその周辺にズームインし、ソースファイルの一覧を表示するカードが開き、最後にマップ全体までズームアウトします。" src="../assets/films/console-graph.gif" width="820"></p>
<p align="center"><sub><strong>エージェントのメモリをソースまでたどる。</strong>コンソール（<code>mirabase web</code>）のインタラクティブなグラフでメモリを選ぶと、その根拠となるファイルが表示されます。抽出された各メモリは、ソースのバージョンと文を引用します。</sub></p>

<!-- badges:start -->
<p align="center">
  <a href="https://github.com/mirabase/mirabase/releases/latest"><img src="https://img.shields.io/github/v/release/mirabase/mirabase" alt="最新リリース"></a>
  <a href="https://github.com/mirabase/mirabase/actions/workflows/ci.yml"><img src="https://github.com/mirabase/mirabase/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI · main"></a>
  <a href="https://github.com/mirabase/mirabase/actions/workflows/codeql.yml"><img src="https://github.com/mirabase/mirabase/actions/workflows/codeql.yml/badge.svg?branch=main" alt="CodeQL · main"></a>
  <a href="https://scorecard.dev/viewer/?uri=github.com/mirabase/mirabase"><img src="https://api.scorecard.dev/projects/github.com/mirabase/mirabase/badge" alt="OpenSSF Scorecard"></a>
  <a href="https://github.com/mirabase/mirabase/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-blue.svg" alt="Apache-2.0"></a>
  <a href="https://github.com/mirabase/mirabase"><img src="https://img.shields.io/github/stars/mirabase/mirabase" alt="GitHub stars"></a>
</p>

<details><summary>パッケージ、インテグレーション、リリース検証、コミュニティ</summary>

<p align="center">
  <strong>CLI、SDK、API</strong><br>
  <a href="https://www.npmjs.com/package/@mirabase/cli"><img src="https://img.shields.io/npm/v/@mirabase/cli?label=npm%20CLI" alt="npm @mirabase/cli"></a>
  <a href="https://github.com/mirabase/homebrew-tap"><img src="https://img.shields.io/badge/Homebrew-CLI-FBB040.svg" alt="Homebrew mirabase/tap/mirabase"></a>
  <a href="https://www.npmjs.com/package/@mirabase/sdk"><img src="https://img.shields.io/npm/v/@mirabase/sdk?label=npm%20SDK" alt="npm @mirabase/sdk"></a>
  <a href="https://pypi.org/project/mirabase/"><img src="https://img.shields.io/pypi/v/mirabase?label=PyPI%20SDK" alt="PyPI mirabase"></a>
  <a href="https://pkg.go.dev/github.com/mirabase/mirabase/sdk-go"><img src="https://pkg.go.dev/badge/github.com/mirabase/mirabase/sdk-go.svg" alt="Mirabase Go SDK"></a>
  <a href="https://github.com/mirabase/mirabase/blob/main/schema/tsp-output/developer/openapi.public.yaml"><img src="https://img.shields.io/badge/OpenAPI-3.1-6BA539.svg" alt="OpenAPI 3.1"></a>
</p>

<p align="center">
  <strong>ダウンロード数とイメージの取得回数</strong><br>
  <a href="https://www.npmjs.com/package/@mirabase/cli"><img src="https://img.shields.io/npm/dm/@mirabase/cli?label=npm%20CLI" alt="npm @mirabase/cli downloads per month"></a>
  <a href="https://www.npmjs.com/package/@mirabase/sdk"><img src="https://img.shields.io/npm/dm/@mirabase/sdk?label=npm%20SDK" alt="npm @mirabase/sdk downloads per month"></a>
  <a href="https://pypi.org/project/mirabase/"><img src="https://img.shields.io/pypi/dm/mirabase?label=PyPI%20SDK" alt="PyPI mirabase downloads per month"></a>
  <a href="https://github.com/mirabase/mirabase/releases"><img src="https://img.shields.io/github/downloads/mirabase/mirabase/total?label=GitHub%20releases" alt="GitHub release asset downloads"></a>
  <a href="https://hub.docker.com/r/mirabase/mirabase-engine"><img src="https://img.shields.io/docker/pulls/mirabase/mirabase-engine?label=Docker%20Hub" alt="Docker Hub pulls · mirabase/mirabase-engine"></a>
</p>

<p align="center">
  <strong>デプロイとリリースの検証</strong><br>
  <a href="https://github.com/mirabase/mirabase/pkgs/container/mirabase-engine"><img src="https://img.shields.io/badge/GHCR-engine-2563EB.svg" alt="Mirabase エンジンイメージ"></a>
  <a href="https://github.com/mirabase/mirabase/pkgs/container/charts%2Fmirabase"><img src="https://img.shields.io/badge/Helm-OCI%20chart-0F1689.svg" alt="Mirabase Helm チャート"></a>
  <a href="https://github.com/mirabase/mirabase/blob/main/docs/self-hosting.md#verify-a-release"><img src="https://img.shields.io/badge/Sigstore-verify-246BCE.svg" alt="リリースの署名を検証"></a>
  <a href="https://www.npmjs.com/package/@mirabase/migrate"><img src="https://img.shields.io/npm/v/@mirabase/migrate?label=npm%20migrate" alt="npm @mirabase/migrate"></a>
</p>

<p align="center">
  <strong>TypeScript 向けの連携パッケージ（npm）</strong><br>
  <a href="https://www.npmjs.com/package/@mirabase/langchain"><img src="https://img.shields.io/npm/v/@mirabase/langchain?label=LangChain" alt="npm @mirabase/langchain"></a>
  <a href="https://www.npmjs.com/package/@mirabase/langgraph"><img src="https://img.shields.io/npm/v/@mirabase/langgraph?label=LangGraph" alt="npm @mirabase/langgraph"></a>
  <a href="https://www.npmjs.com/package/@mirabase/mastra"><img src="https://img.shields.io/npm/v/@mirabase/mastra?label=Mastra" alt="npm @mirabase/mastra"></a>
  <a href="https://www.npmjs.com/package/@mirabase/openai-agents"><img src="https://img.shields.io/npm/v/@mirabase/openai-agents?label=OpenAI%20Agents" alt="npm @mirabase/openai-agents"></a>
  <a href="https://www.npmjs.com/package/@mirabase/vercel-ai"><img src="https://img.shields.io/npm/v/@mirabase/vercel-ai?label=Vercel%20AI%20SDK" alt="npm @mirabase/vercel-ai"></a>
</p>

<p align="center">
  <strong>Python 向けの連携パッケージ（PyPI）</strong><br>
  <a href="https://pypi.org/project/mirabase-langchain/"><img src="https://img.shields.io/pypi/v/mirabase-langchain?label=LangChain" alt="PyPI mirabase-langchain"></a>
  <a href="https://pypi.org/project/mirabase-langgraph/"><img src="https://img.shields.io/pypi/v/mirabase-langgraph?label=LangGraph" alt="PyPI mirabase-langgraph"></a>
  <a href="https://pypi.org/project/mirabase-crewai/"><img src="https://img.shields.io/pypi/v/mirabase-crewai?label=CrewAI" alt="PyPI mirabase-crewai"></a>
  <a href="https://pypi.org/project/mirabase-llamaindex/"><img src="https://img.shields.io/pypi/v/mirabase-llamaindex?label=LlamaIndex" alt="PyPI mirabase-llamaindex"></a>
  <a href="https://pypi.org/project/mirabase-openai-agents/"><img src="https://img.shields.io/pypi/v/mirabase-openai-agents?label=OpenAI%20Agents" alt="PyPI mirabase-openai-agents"></a>
</p>

<p align="center">
  <strong>MCP サーバーとエージェント用ツール</strong><br>
  <a href="https://www.npmjs.com/package/@mirabase/mcp"><img src="https://img.shields.io/npm/v/@mirabase/mcp?label=npm%20MCP" alt="npm @mirabase/mcp"></a>
  <a href="https://github.com/mirabase/mirabase/blob/main/server.json"><img src="https://img.shields.io/badge/MCP-server.json-30363D.svg" alt="Mirabase MCP サーバー"></a>
  <a href="https://github.com/mirabase/skills"><img src="https://img.shields.io/badge/agent%20skills-mirabase%2Fskills-111111.svg" alt="Agent skills: mirabase/skills"></a>
  <a href="https://glama.ai/mcp/servers/mirabase/mirabase"><img src="https://glama.ai/mcp/servers/mirabase/mirabase/badges/score.svg" alt="Mirabase MCP server – quality and maintenance score on Glama"></a>
  <a href="https://mcptry.com/servers/io.github.mirabase/mirabase"><img src="https://mcptry.com/badge/io.github.mirabase/mirabase" alt="mcptry"></a>
  <a href="https://www.tensorblock.co/mcp/servers/github-mirabase-mirabase-9d96dd51"><img src="https://mcp-index.tensorblock.co/v1/servers/github-mirabase-mirabase-9d96dd51/badge.svg" alt="TensorBlock MCP Index"></a>
</p>

<p align="center">
  <strong>Mirabase Cloud に接続</strong><br>
  <a href="https://cursor.com/en/install-mcp?name=mirabase&amp;config=eyJ1cmwiOiJodHRwczovL2FwaS5taXJhYmFzZS5pby9tY3AifQ=="><img src="https://cursor.com/deeplink/mcp-install-dark.svg" alt="Cursor に Mirabase を追加"></a>
  <a href="https://insiders.vscode.dev/redirect/mcp/install?name=mirabase&amp;config=%7B%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A//api.mirabase.io/mcp%22%7D"><img src="https://img.shields.io/badge/VS_Code-Install_MCP_server-0098FF?logo=visualstudiocode&amp;logoColor=white" alt="VS Code に Mirabase をインストール"></a>
</p>

<p align="center">
  <strong>ビルドとコントリビューション</strong><br>
  <a href="https://github.com/mirabase/mirabase/actions/workflows/image-cold-build.yml"><img src="https://github.com/mirabase/mirabase/actions/workflows/image-cold-build.yml/badge.svg?branch=main" alt="Image cold build · main"></a>
  <a href="https://github.com/mirabase/mirabase/actions/workflows/helm-kind.yml"><img src="https://github.com/mirabase/mirabase/actions/workflows/helm-kind.yml/badge.svg?branch=main" alt="Helm chart on kind · main"></a>
  <a href="https://github.com/mirabase/mirabase/actions/workflows/homebrew-verify.yml"><img src="https://github.com/mirabase/mirabase/actions/workflows/homebrew-verify.yml/badge.svg?branch=main" alt="Homebrew · main"></a>
  <a href="https://github.com/mirabase/mirabase/actions/workflows/dco.yml"><img src="https://github.com/mirabase/mirabase/actions/workflows/dco.yml/badge.svg?event=pull_request" alt="DCO · pull requests"></a>
  <a href="https://github.com/mirabase/mirabase/blob/main/CONTRIBUTING.md#commits"><img src="https://img.shields.io/badge/DCO-git%20commit%20--s-238636.svg" alt="Developer Certificate of Origin · git commit -s"></a>
</p>

<p align="center">
  <strong>コミュニティ</strong><br>
  <a href="https://github.com/mirabase/mirabase/graphs/contributors"><img src="https://img.shields.io/github/contributors/mirabase/mirabase" alt="貢献者"></a>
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

<p align="center"><a href="https://mirabase.io">ウェブサイト</a> · <a href="https://mirabase.io/developers">ドキュメント</a> · <a href="https://mirabase.io/compare">比較</a> · <a href="https://mirabase.io/pricing">料金</a> · <a href="https://mirabase.io/roadmap">ロードマップ</a> · <a href="https://mirabase.io/roadmap/overview">エンジニアリング概要</a></p>

## Mirabase とは？

Mirabase は、Apache-2.0 ライセンスで公開されている AI エージェントのためのオープンソースのコンテキストシステムです。1 つのエンジンが、バージョン管理されたファイルシステム、ナレッジベース、長期メモリを同じデータの上で保ち、Context Compiler がタスクごとに出典付きのコンテキストパックを 1 つ、トークン予算内で返します。セルフホストすることも、同じエンジンと API を [mirabase.io](https://mirabase.io) でホスト型サービスとして提供する Mirabase Cloud を使うこともできます。[ドキュメント](https://mirabase.io/developers) · [比較](https://mirabase.io/compare) · [料金](https://mirabase.io/pricing) · [よくある質問](#よくある質問)

**ファイルが変わったとき、エージェントはどうやって同期を保つのか？** チームが `launch.md` のリリース日を金曜から月曜に変えたとします。次のエージェントは現在のバージョンで月曜を見つけ、差分を確認し、`POST /v2/retrieval/context` を呼び出してトークン予算内の出典付きパッセージを受け取ります。言語モデルを接続すると、Mirabase はバックグラウンドでメモリを抽出し、それぞれをソースのバージョンと文に結び付け、ファイルが変わると更新します。

**ソースに結び付いた 1 つのコンテキスト層。** Mirabase はファイル、ナレッジ、メモリを同じデータ上に構築し、言語モデルを接続すると、ファイルが変わるたびにメモリをバックグラウンドで更新します。そのため Claude Code、Codex、その他の MCP クライアントが同じ Space を読み書きします。エージェントを切り替えたり作業を引き継いだりしても、次のエージェントは同じファイル、ナレッジ、メモリから作業を始めます。この層がなければ、ファイル、検索インデックス、メモリストア、各エージェントのメモは別々に保管されます。ソースファイルが変わっても、そこから作られたメモリは更新されず、同じネットワーク内のエージェントが異なる事実に基づいて動くことになります。

- **ファイルシステム。** 変更のたびに不変のバージョンが作られ、エージェントは main でもブランチでも差分比較や巻き戻しができます。ファイルと会話は REST または MCP で届きます。
- **ナレッジベース。** main に書き込んだテキストは次のリクエストから単語で検索できます。その後ワーカーがファイルの各バージョンを表も含めて解析し、全文検索とセマンティック検索のためにインデックス化します。
- **長期メモリ。** ファイルと会話から抽出された各メモリは、ソースのバージョンと文を引用し、ファイルが変わると追従します。置き換えられた事実は履歴に残ります。直接書き込むメモリにもソースを付けられます。
- **Context Compiler。** 1 回の呼び出しで、タスクに必要な出典付きのパッセージとメモリをトークン予算内で返します。LoCoMo の 1,540 問では、全文コンテキストと比べて入力トークンが 82% 少なく、正解率はその 96% でした（[ベンチマーク](#ベンチマーク)）。

**Mirabase はほかのメモリシステムと比べてどうですか？** [mirabase.io/compare](https://mirabase.io/compare) が各ベンダーの公開ドキュメントに照らして確認しているファイルとメモリの 7 つの機能のうち、Mirabase は 7 つすべてに対応しています。公開ドキュメントに完全な記載があるのは、OpenViking が 4 つ、Hindsight が 3 つ、Zep が 2 つ、Letta が 1 つで、Mem0 は 0 です（[よくある質問](#faq)）。

<img alt="動画：「Memory and」と「for agents.」の間の青い単語が files、versions、branches、permissions、Spaces、knowledge と順に切り替わり、最後に more で止まります。続いて、4 つの見出しに合わせてアーキテクチャ図の各部分が順に点灯します。Files first（ファイルシステム）、Indexed history（ナレッジベース）、Cited memory（長期メモリ）、Compiled to fit（Context Compiler）の順です。コンパイラから「Your agent or app」に戻る矢印は、タスクごとにトークン予算内のコンテキストパックが 1 つ返され、すべての項目に出典が付くことを示します。最後に「Optimal context for your agents.」と mirabase.io が表示されます。" src="../assets/films/00-layers-compiler.gif" width="820">

<a id="which-tools-does-mirabase-work-with"></a>
## Mirabase はどのツールと連携できますか？

Mirabase は、すでにお使いのエージェント、チャットアプリ、ワークスペース、フレームワークに組み込めます。それぞれ MCP、CLI、または SDK パッケージで接続し、どれもファイル、ナレッジ、メモリをまとめた同じ Space から作業できます。

| ツール | Mirabase がすること | セットアップ |
| --- | --- | --- |
| Claude Code、Codex、Cursor、Windsurf、VS Code、Claude Desktop、DeepSeek Harness | 接続した各エージェントに、ファイル、検索、メモリ、コンテキストパックの MCP ツールを提供します | `npx @mirabase/mcp install`（[すべてのクライアント](../mcp.md#all-clients-on-this-machine)） |
| Gemini CLI、goose | エージェントに、ファイル、検索、メモリ、コンテキストパックの MCP ツールを提供します | 設定を貼り付けます：[Gemini CLI](../../integrations/mcp/hosts/gemini-cli/README.md) · [goose](../../integrations/mcp/hosts/goose/README.md) |
| Claude、ChatGPT | サインインして使うコネクタを通じて、Mirabase Cloud の Space をチャットに持ち込みます | `https://api.mirabase.io/mcp` をコネクタとして追加（[ホスト型チャットアプリ](../mcp.md#hosted-chat-apps)） |
| Orca | Orca が 1 つのホストで動かすエージェントに、共有の Mirabase サーバーを 1 つ提供します | `/mcp` のアドレスと `Authorization` ヘッダーを指定したカスタムサーバー（[Orca](../mcp.md#orca)） |
| Multica | Multica の各エージェントをそれぞれ専用のキーで接続するので、書き込みにはそのエージェント自身の名前が記録されます | エージェントの MCP タブ（[Multica](../mcp.md#multica)） |
| Obsidian | Vault のノート、添付ファイル、キャンバスを、エージェントが検索できるバージョン管理されたファイルとして取り込みます | `mirabase sync <vault> --space <id> --once` を実行し、表示されたブランチをマージ（[Obsidian](../sdks.md#import-an-obsidian-vault)） |
| git worktree をまたぐ Claude Code と Codex | 引き継ぎメモ、ファイルの編集リース、ロールごとのキーで並行セッションを調整します | Claude Code で `/mirabase:team-init` を実行し、ほかの各 worktree には `/mirabase:team-assign` を実行（Codex は `--codex` を付ける）（[mirabase/skills](https://github.com/mirabase/skills#several-agents-on-one-project)） |
| LangChain、LangGraph、LlamaIndex、OpenAI Agents SDK、Mastra、CrewAI、Vercel AI SDK | フレームワークに応じて、Mirabase のツール、リトリーバー、またはメモリストアを追加します | npm と PyPI のパッケージ（[インテグレーション](../../integrations/README.md#integrations)） |

## クイックスタート

**Mirabase はどう使い始めればよいですか？**

- **AI ツールから、インストール不要で。** Claude、ChatGPT、Cursor、Claude Code、Codex を Mirabase Cloud に接続します：[ツールを選ぶ](../mcp.md#pick-your-ai-tool)。Cursor と VS Code はワンクリックで追加できます：[Cursor](https://cursor.com/en/install-mcp?name=mirabase&config=eyJ1cmwiOiJodHRwczovL2FwaS5taXJhYmFzZS5pby9tY3AifQ==)、[VS Code](https://insiders.vscode.dev/redirect/mcp/install?name=mirabase&config=%7B%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A%2F%2Fapi.mirabase.io%2Fmcp%22%7D)。
- **コードから、Cloud のキーで。** [REST API または SDK](../sdks.md) を使います。
- **自分のマシンで。** 以下の手順で自分で動かします。

モデルのキーなしで書き込み、バージョン履歴、検索を試すには、[Docker コンテナを 1 つ実行します](#1つのコンテナで実行する)。コーディングアシスタントを設定するには、[エージェントにスターターをインストールさせます](#エージェントにセットアップを任せる)。

**ほかのメモリシステムをお使いですか？** [コマンド 1 つでメモリ、会話、ドキュメントを移行できます](#migrate)。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/quickstart-flow-ja-dark.svg">
  <img alt="Mirabase をどこで動かす？ 自分のマシン（Docker） → ローカルのスターター: Claude Code または Codex に セットアップを任せる / インストーラーを実行する → メモリと回答のためにモデルを設定 （プロバイダーのキーまたは Ollama） → MCP でエージェントを接続、 または SDK・CLI・REST API を使う. サーバーを運用しない → Mirabase Cloud: console.mirabase.io にログインし API キーを作成する → MCP でエージェントを接続、 または SDK・CLI・REST API を使う." src="../assets/quickstart-flow-ja-light.svg" width="560">
</picture>

| | セルフホスト | Mirabase Cloud |
| --- | --- | --- |
| 始め方 | [エージェントにセットアップを任せる](#エージェントにセットアップを任せる)か、[インストーラーを実行する](#インストーラーを実行する) | [GitHub またはメールでログイン](https://console.mirabase.io)し、API キーを作成する（[詳細](#mirabase-cloud-を使う)） |
| 必要なもの | メモリ 6 GiB と空きディスク 12 GB を使える Docker | GitHub アカウントまたはメールアドレス |
| モデル | ローカルのセマンティック検索を内蔵。メモリと出典付き回答に使う言語モデルを選びます：プロバイダーのキーまたは Ollama | 込み：サインアップ直後からセマンティック検索、メモリの抽出、出典付き回答が使えます |
| API のアドレス | `http://127.0.0.1:4010` | `https://api.mirabase.io` |
| 向いている用途 | データを完全に自分で管理：ローカルの Docker クイックスタートから、1 台のサーバー、Kubernetes、自社のクラウドアカウントでの本番運用まで（[デプロイ](#デプロイ)） | 同じエンジンと API をマネージドサービスとして利用：モデル込み、MCP クライアントは OAuth でサインイン、サーバーの運用は不要 |
| 料金 | Apache-2.0 のオープンソースで無料。ストレージと月間書き込み数のクォータなし、利用状況のテレメトリなし | 無料プラン：1 GiB のストレージ、月 10,000 回の書き込み、月 1,000 万モデルトークン。カード不要（[料金](https://mirabase.io/pricing)） |

<a id="migrate"></a>
### Mem0、Zep、Letta、Hindsight などから移行する

`@mirabase/migrate` はディスク上のエクスポートを読み込みます。移行元のサービスには一切接続せず、その認証情報も求めません。書き込む内容を正確に表示し、`--apply` を付けるとインポートします。2 人のエンドユーザーを 1 つの Space に混在させることはなく（`--space-per-user` でユーザーごとに専用の Space を作成）、ソース ID、カテゴリ、元の日時をすべての項目に引き継ぎ、完了時に Mirabase からサンプルを読み戻して確認します。

```bash
npx @mirabase/migrate mem0 memories.json            # 計画を表示します。何も送信しません
npx @mirabase/migrate mem0 memories.json --apply    # MIRABASE_API_KEY のアカウントにインポートします
```

| 移行元 | 用意するもの | コマンド | Mirabase が保持する内容 |
| --- | --- | --- | --- |
| Mem0（Platform またはオープンソース版） | メモリの一覧、ベクトルストアのダンプ | `npx @mirabase/migrate mem0 memories.json` | すべてのメモリを、ユーザー、エージェント、アプリ、実行ごとに、カテゴリと日付付きで |
| Zep、Graphiti | スレッド、ファクト、エピソード | `npx @mirabase/migrate zep thread.json edges.json` | 日時付きの会話、現行のファクトをメモリとして、ドキュメントをテキストとして |
| Letta | メモリディレクトリ、エージェントのバックアップ、またはエージェントファイル | `npx @mirabase/migrate letta agent.af` | メモリファイルをフォルダー構成ごとファイルとして、会話、アーカイブのパッセージ |
| Hindsight | バンクのアーカイブ、ページ | `npx @mirabase/migrate hindsight bank.zip` | 元のドキュメント、セッションを会話として、ページをファイルとして |
| MemOS、LangGraph と LangMem のストア | メモリのダンプ、ストアの行 | `npx @mirabase/migrate memos textual_memory.json` | メモリ、設定、構造化プロファイルをファイルとして |
| Supermemory、Cognee | 保存済みリスト、エクスポートフォルダー | `npx @mirabase/migrate cognee ./export` | 現行のメモリ、ドキュメント、エピソードを会話として |
| ChatGPT、Claude | データエクスポート | `npx @mirabase/migrate chatgpt export.zip` | 日付付きのすべての会話、カスタム指示、プロジェクトのドキュメント |
| その他 | JSON Lines | `npx @mirabase/migrate generic export.jsonl` | メモリ、会話、ドキュメント |

移行元のデータが増えたら、いつでも再実行できます。新しいメモリとメッセージが追加され、移行元で編集されたメモリ（ID を持つ行）はその場で修正され、同じ内容が二重に書き込まれることはありません。**Mirabase で得られるもの：** インポートしたドキュメントと会話はバージョン管理されたファイルになり、そこから抽出された各メモリは根拠となるファイルのバージョンと文を引用し、ファイルが変わると追従します。Node.js 22 以降が必要です。[形式、エクスポート手順、オプション](../../integrations/migrate/) · [ドキュメント](https://mirabase.io/developers/integrations)

### エージェントにセットアップを任せる

空のディレクトリでコーディングエージェントを開き、次のプロンプトを貼り付けてください。シェルコマンドを実行できるエージェントならどれでも使えます（Claude Code、Codex、Cursor、Gemini CLI など）。

```text
git clone --branch v0.12.0 --depth 1 https://github.com/mirabase/mirabase.git
mirabase ディレクトリに移動し、AGENTS.md の「If you were asked to set Mirabase up for someone」
の手順 1 と 2 に従ってください。前提条件を確認し、Docker Compose でスターターを起動してデモを実行し、
編集後のバージョン ID を控えてください。ルートキーのエクスポートは省略してください。
使用する MCP クライアントと、デモを引き継ぐか自分のプロジェクトを始めるかを私に確認してください。
デモの場合は次のコマンドを実行し、以降も agent.env の代わりにこのキーファイルを使ってください。
./scripts/self-host.sh agent --starter --read-only --space ext:starter-demo --name demo-reader
. ~/.config/mirabase/agent-demo-reader.env
自分のプロジェクトの場合は、書き込みを許可するか私に確認してください。
./scripts/self-host.sh agent --starter で default Space 用のキーを別途作成してください。
読み取り専用の場合は --read-only を付けてください。キーの読み込みには . ~/.config/mirabase/agent.env を使います。
docs/mcp.md に従い、選んだキーでクライアントをローカルの MCP サーバーに接続してください。
ツールだけを希望しない限り、mirabase/skills の公式スキルもインストールしてください。
読み取り専用の場合は会話の保存をオフにしてください。クライアントにサーバーが表示されることを確認し、
選んだキーファイルで再起動する方法を教えてください。デモの場合は、新しいチャットで
mira.context を呼び出すために次の引数を私に渡してください。
{"task":"When do we ship the Quokka release?","space_ids":["ext:starter-demo"],"tier":"fast","render":"json","budget_tokens":2000}
リリース日を確認し、出典として /demo/launch.md を示し、version_id を編集後のバージョン ID と照合して
tokens_used を表示してください。クライアントにルートキーを設定したり、キーの全文を表示したりしないでください。
各手順を説明し、コマンドが失敗した場合は停止して理由を説明してください。
```

エージェントは MCP クライアント用に、選択したとおりのアクセス権を持つ専用のキーを作成します。Mirabase を読み込むには、クライアントを再起動するか新しいセッションを始めてください。

### インストーラーを実行する

```bash
curl -fsSL https://raw.githubusercontent.com/mirabase/mirabase/main/scripts/install.sh | sh
```

インストーラーは最新リリースを `./mirabase` にダウンロードし、公開済みのエンジンイメージを取得してスターター（エンジン、データベース、小型の埋め込みモデル）を起動します。`sudo` は使いません。最後に、質問に回答しメモリを抽出するモデルを尋ねます（シェルにあるプロバイダーのキー、Ollama、デモ用の代替モデル、または今は選ばない）。モデルは後から接続できます。ファイル、バージョン、意味による検索、コンテキストパックは最初から使えます。先にスクリプトを読む場合は [`scripts/install.sh`](../../scripts/install.sh) を開いてください。

最後に、次に実行するコマンドを表示します。これらのコマンドは API URL とキーをシェルに読み込み、続いてデモ（書き込み、編集、差分、検索）を実行します。

```bash
cd mirabase
eval "$(docker compose -f compose.quickstart.yml exec -T engine node dist/starter/main.js env)"
docker compose -f compose.quickstart.yml exec engine node dist/starter/main.js demo
```

初回起動時にはエンジンイメージ（約 600 MB）を取得し、並行して小型の埋め込みモデル（610 MiB）を一度だけダウンロードするため、キーなしで意味に基づいて検索結果を並べられます。2 回目以降の起動では両方を再利用し、数秒で終わります。インストーラーはダウンロードの前に Docker、ポート、空きディスク容量を確認し、起動に失敗すると `./scripts/self-host.sh doctor --starter` を実行して原因と対処法を示します。修正後にインストーラーを再実行してください。ダウンロード済みのものは保持されます。

エンジンイメージは Docker Hub でも [`mirabase/mirabase-engine`](https://hub.docker.com/r/mirabase/mirabase-engine) として公開されています。Docker Hub のイメージでスターターを起動するには、`mirabase` ディレクトリで次を実行します：

```bash
echo 'MIRABASE_IMAGE=docker.io/mirabase/mirabase-engine:0.11.8' >> .env
docker compose -f compose.quickstart.yml up -d --wait
```

`.env` のこの行があるかぎり、エンジンはそのバージョンのままです。[アップグレード](../self-hosting.md#upgrading)するときは、新しいバージョンに書き換えるか、行を削除してリリース既定のイメージを使ってください。

続いて、`mirabase` ディレクトリでエージェントを接続し、コンソールを開きます。

```bash
./scripts/self-host.sh agent --starter     # エージェント専用の 1 つの Space 用キーと、クライアント用の MCP 設定行
./scripts/self-host.sh console --starter   # ブラウザでコンソールを開く（CLI が必要、下記参照）
```

`agent` はキーを自分だけが読める `~/.config/mirabase/agent.env` に保存し、画面には表示しません。`--read-only` は読み取り専用のキーを発行し、`--space ext:<リポジトリ名>` はエージェント専用の Space を作り、`--name` で別のエージェントを接続します。コンソールには、各エージェントとその Space、キーが表示されます。

> [!IMPORTANT]
> **言語モデルなしで何が動きますか？** スターター（エージェントまたはインストーラーでセットアップ）は、ファイルを保存してバージョン管理し、小型のローカル埋め込みモデルで意味による検索を行い、コンテキストパックを生成します。メモリの抽出と出典付き回答を有効にするには、プロバイダーのキーをエクスポートするか Ollama を起動してから `./scripts/setup-models.sh` を実行します（下の **メモリと回答のためのモデルを設定する**）。
>
> **ローカル評価から本番運用へ。** クイックスタートのスタックはローカル評価用の構成です。`127.0.0.1` で待ち受け、あらかじめ設定されたデータベースパスワードを使います。実データと本番運用には `./scripts/self-host.sh up` を実行します。シークレットを生成し、ベクトルインデックス、オブジェクトストア、ドメイン向けの自動 TLS を追加します（[デプロイ](#デプロイ)を参照）。`env` 行で読み込まれる `MIRABASE_API_KEY` はルートキーです。エージェントには決して渡さず、そのシェルからコーディングエージェントを起動しないでください。

### 1つのコンテナで実行する

コマンド 1 つで Mirabase を試すには、オールインワンイメージ [`mirabase/mirabase`](https://hub.docker.com/r/mirabase/mirabase) を使います。エンジン、データベース、小型の埋め込みモデルが 1 つのコンテナで動きます：

```bash
docker run -d --name mirabase -p 127.0.0.1:4010:4010 -v mirabase-data:/var/lib/mirabase mirabase/mirabase:0.11.8
docker logs -f mirabase                                               # "Mirabase is ready" が表示されたら Ctrl-C
docker exec mirabase node /app/dist/starter/main.js demo
```

オールインワンイメージは Docker Hub で公開されています。エンジンのすべてのリリースは[リリースページ](https://github.com/mirabase/mirabase/releases)に一覧があります。

初回起動時に埋め込みモデル（610 MiB）がボリュームにダウンロードされます。デモは `/demo/launch.md` を書き込んで編集し、ステップ 4 で編集後のバージョンと「We ship the Quokka release on Monday.」を表示します。言語モデルを接続すると、メモリと回答のステップも実行されます。

`docker stop -t 90 mirabase` で停止します。データベースが正常にシャットダウンする時間を確保でき、データボリュームは残ります。`docker run` に `--stop-timeout 90` を付けると、すべての `docker stop` で同じ待ち時間になります。

このイメージはローカルでの開発と評価に使い、本番にはフルスタックを使います（[デプロイ](#デプロイ)）。モデルを追加するには、[docker run でモデルの設定を渡し](../self-hosting.md#the-all-in-one-image)、同じボリュームを再利用します。SDK や CLI が必要な場合は、別の管理用シェルでルートキーを読み込んでください。エージェントの設定には入れないでください。

```bash
eval "$(docker exec mirabase /opt/mirabase/all-in-one/start.sh env)"
```

### Mirabase Cloud を使う

[Mirabase Cloud](https://mirabase.io/?utm_source=github&utm_medium=readme&utm_campaign=oss) は、同じエンジンと API をホスト型サービスとして提供します。[console.mirabase.io](https://console.mirabase.io) に GitHub アカウント、またはメールで届くコードでサインインし、API キーを作成します。MCP クライアントは `https://api.mirabase.io/mcp` に接続します。詳しくは [Mirabase Cloud](#mirabase-cloud) を参照してください。

### エージェントまたはコードを接続する

クライアントはセルフホストのエンジンでも Mirabase Cloud でも使えます。自分のエンジンのアドレスを指定しない場合は Mirabase Cloud に接続します：

| クライアント | コマンド | 必要なもの |
| --- | --- | --- |
| セルフホストの MCP | `npx @mirabase/mcp install --api-url "${MIRABASE_API_URL:?}" --key-env AGENT_KEY --dry-run` | Node.js 22 以降。[エージェント専用のキーを発行](../mcp.md#give-the-agent-its-own-key)し、プレビューのアドレスを確認してから `--dry-run` を外します |
| Mirabase Cloud の MCP | `npx @mirabase/mcp install` | Node.js 22 以降。接続するエージェントと、OAuth でサインインするか API キーを使うかを尋ねます（[詳細](../mcp.md#all-clients-on-this-machine)） |
| SDK | `npm install @mirabase/sdk` · `pip install mirabase` | `MIRABASE_API_KEY`。自分のエンジンには `MIRABASE_API_URL` も設定（[コードから使う](#コードから使う)） |
| CLI | `brew tap mirabase/tap && brew trust --tap mirabase/tap && brew install mirabase/tap/mirabase` · `npm install -g @mirabase/cli` | macOS または Linux、`MIRABASE_API_KEY`。自分のエンジンには `MIRABASE_API_URL` も設定（[CLI](../sdks.md#cli)） |

**エージェントごとのページ**（英語）に、手順、確認方法、よくある間違いをまとめています：[Claude Code](../integrations/claude-code.md) · [Codex](../integrations/codex.md) · [Cursor](../integrations/cursor.md) · [VS Code](../integrations/vscode.md) · [Windsurf](../integrations/windsurf.md) · [Claude Desktop](../integrations/claude-desktop.md) · [Gemini CLI](../integrations/gemini-cli.md) · [DeepSeek Harness](../integrations/deepseek-harness.md)。

ファイル、バージョン、メモリをブラウザで見るには、CLI をインストールし、単一マシン構成のチェックアウトで `./scripts/self-host.sh console`（スターターでは `--starter` を付ける）を実行するか、API のアドレスとキーを読み込んだシェルで `mirabase web --open` を実行します（[コンソール](../sdks.md#the-console)）。

<details><summary>メモリと回答のためのモデル設定</summary>

プロバイダーのキーを 1 つ export するか（`OPENAI_API_KEY`、`ANTHROPIC_API_KEY`、`GEMINI_API_KEY` など）、Ollama を起動してから `./scripts/setup-models.sh` を実行します。見つかったモデルを一覧表示し、どれを使うかを尋ね、`.env` を書き込み、エンジンを再起動し、各モデルを実際に呼び出して確認します（[設定ガイド](../configuration.md#models)）。

モデルなしで一連の流れを確認するには、`./scripts/setup-models.sh --provider stand-in` で代替モデルを接続します。ソースの文をそのまま引用して返すので、各ステップを確認できます。言語モデルは実行しません。自分のファイルを処理する前に、使用する言語モデルを接続してください。

**以前に保存したファイルのメモリ。** `./scripts/setup-models.sh` が本物のモデルを接続すると、モデルの接続前に保存されたファイルや代替モデルで処理されたファイルを数え、それらのメモリの抽出または更新を提案します（`docker compose -f compose.quickstart.yml exec engine node dist/starter/main.js redistill`：ファイルごとにモデル呼び出し 1 回、バックグラウンドで実行）。

DashScope のプリセットはシンガポール（国際）リージョンを使います。中国本土（北京）リージョンのキーの場合は、[設定](../configuration.md#dashscope-keys-from-mainland-china)の手順に従ってください。

Mirabase が使うモデルとそのうち省略できるもの、何がどこにインストールされるかについては、[モデルとインストールされるもの](../models.md)を参照してください。

</details>

<details><summary>インストーラーの実行後に、または手動で MCP クライアントを接続する</summary>

[エージェントにセットアップを任せる](#エージェントにセットアップを任せる)場合は、この手順も自動で行われます。インストーラーの実行後は、`mirabase` ディレクトリでコーディングエージェントを開き、次のプロンプトを貼り付けてください。

```text
AGENTS.md の "If you were asked to set Mirabase up for someone" セクションのステップ 4 と、
docs/mcp.md を読んでください。どの MCP クライアントを使っているかと、エージェントに読み取りのみを
許可するか書き込みも許可するかを尋ね、そのアクセス権限を持つ専用 API キーを作成して、そのキーで
クライアントをローカルの MCP サーバーに接続してください。ルートキーは決してクライアント設定に
含めず、キーの全文は出力しないでください。
```

1 コマンドで設定する場合は、`./scripts/self-host.sh agent --starter`（上記）を実行します。手動で行う場合: エンジンは `$MIRABASE_API_URL/mcp` で MCP エンドポイントを提供しています。ルートキーにはキー発行を含むテナント全体の権限があるため、常駐クライアントには決して設定しないでください。エージェントごとに、必要な Space とフォルダにスコープを絞った専用のキーを発行してください。具体的には、ルートキーでエージェントのプリンシパルを作成し、`actor_id` がそのプリンシパルで、`allowed_space_ids` にその Space を列挙したキーを発行して、エージェントを各 Space のメンバーにします。アクセス権限は、プリンシパルとキーの両方に設定する `grant_capabilities` で決まります。読み取りのみの場合は `knowledge:read` と `viewer` ロール、書き込みには `knowledge:write` と `editor` ロール、回答には `knowledge:answer`、プラグインとプロジェクトメモリには `memory:confirm` を使います。コマンドは [docs/mcp.md](../mcp.md#give-the-agent-its-own-key) にあります。Mirabase Cloud では、エージェントのキーをコンソールで作成します。エージェントのキーを `AGENT_KEY` に設定したうえで、使用するクライアントにサーバーを追加します。

**Claude Code**

```bash
claude mcp add --transport http --scope user mirabase "$MIRABASE_API_URL/mcp" \
  --header "Authorization: Bearer $AGENT_KEY"
```

`--scope user` を付けると、サーバーはすべてのディレクトリで使えます。付けない場合は、コマンドを実行したディレクトリに適用されます。

**Codex** はキーそのものではなく環境変数名を保存するため、Codex を起動するシェルで `AGENT_KEY` を export してください。以降のシェルでもキーを使うには、[docs/mcp.md](../mcp.md#keep-revoke-and-replace-the-key) の説明どおりにキーを保存し、Codex を起動する前に `. ~/.config/mirabase/agent.env` を実行してください。

```bash
codex mcp add mirabase --url "$MIRABASE_API_URL/mcp" --bearer-token-env-var AGENT_KEY
```

Claude Code でセッションをまたぐメモリを使うには、会話を保存する [mirabase/skills](https://github.com/mirabase/skills) プラグインを使います。プラグインは上記の `claude mcp add` の行の代わりに使用し、併用はしないでください（[設定](../mcp.md#claude-code)）。同じリポジトリには Codex 向けの `AGENTS.md` セクションもあります。

- **読み込むツールを減らす:** `/mcp?toolsets=core,memory` は core と memory のツールセットを読み込み、エージェントが接続ごとに読み込むツール定義を約 40% 削減します（[ベンチマーク](../benchmarks.md#mcp-tool-definition-tokens)）。
- **その他のクライアント:** [docs/mcp.md](../mcp.md#connect-a-client) には、Cursor、Claude Desktop などその他のクライアントの接続手順と、各クライアントで事前にインストールが必要なものを記載しています。
- **OAuth または API キー:** Mirabase Cloud は MCP クライアント向けに OAuth サインインと API キーに対応しているため、Claude や ChatGPT のように URL だけを受け付けるクライアントも接続でき、コンソールで承認できます。セルフホストのエンジンは、`Authorization` ヘッダーで送られる API キーで認証します（[ホスト型チャットアプリ](../mcp.md#hosted-chat-apps)）。

</details>

<details><summary>スターターに必要なもの</summary>

- インストーラーを使う場合は `curl` と `tar`。クローンから始める場合は Git
- Docker Engine 20.10 以降と Compose 2.24 以降（macOS は Docker Desktop、OrbStack、Colima。Linux は `docker-ce` と `docker-compose-plugin`）。Docker にメモリ 6 GiB、空きディスク 12 GB
- Bash 互換シェル（Windows では WSL 2 と Docker Desktop の連携を利用し、WSL 内で WSL の `git` を使ってクローンする。[必要なもの](../self-hosting.md#what-you-need)を参照）。スターターは PowerShell からも動かせます。この README の `git clone`、`eval`、`curl` の行に対応する PowerShell のコマンドは [WSL なしの Windows](../configuration.md#windows-without-wsl) にあります
- [docs/mcp.md](../mcp.md) のキー発行コマンドには `jq` が必要
- 実行にモデルの API キーやローカルの Node.js 環境は不要です。スターターは Docker 内で動作し、小さなローカル埋め込みモデルを使うので、ファイル、バージョン、検索はすぐに使えます。回答とメモリの抽出には、自分で選んだ言語モデルが必要です（上の注記を参照。[コードから使う](#コードから使う)の例には Node.js 20.3 以降、Python 3.11 以降、または Go が必要です）。一覧は[必要なもの](../self-hosting.md#what-you-need)にあり、`./scripts/self-host.sh doctor --starter` で確認できます

</details>

<details><summary>インストーラーの代わりにクローンから始める</summary>

インストーラーの代わりにクローンから始めることもできます。リリースをクローンし、エンジンとデータベースを起動して、API URL とキーをシェルに読み込み、デモを実行します。

```bash
git clone --branch v0.12.0 --depth 1 https://github.com/mirabase/mirabase.git && cd mirabase
docker compose -f compose.quickstart.yml up -d --wait
eval "$(docker compose -f compose.quickstart.yml exec -T engine node dist/starter/main.js env)"
docker compose -f compose.quickstart.yml exec engine node dist/starter/main.js demo
```

クローンするのはリリースのタグなので、スターターはそのリリースの公開済みイメージを取得します。コードを変更するには、代わりに `main` をクローンしてください（`--branch` と `--depth` を付けません）。`main` も最新リリースの公開済みイメージを指定します。チェックアウトからビルドしたエンジンを動かすには、`MIRABASE_IMAGE=mirabase-engine:local` を設定し、`up` の行に `--build` を付けてください。ビルドにはマシンとネットワークにより約 6〜15 分かかり、12 GB のディスクと 6 GiB のメモリが必要です。代わりに Docker Hub からイメージを取得するには、`MIRABASE_IMAGE=docker.io/mirabase/mirabase-engine:0.11.8` を設定してください（手順は上記のとおりです）。[Docker Hub に新しいバージョンがあれば](https://hub.docker.com/r/mirabase/mirabase-engine/tags)、そちらを指定してください。

</details>

<details><summary>デモで確認できること：編集後に回答がどのバージョンを引用するか</summary>

デモでは、書き込み、編集、差分、検索を確認できます。モデルを接続している場合は、続けて抽出されたメモリと引用付きの回答も表示されます。

<img alt="ターミナルの録画: デモがファイルの書き込み、If-Match を使った編集、2 つのバージョンの表示、編集後のバージョンから抽出されたメモリの一覧表示、そのバージョンを引用した質問への回答を順に実行する様子。" src="../assets/demo.gif" width="820">

<sub>このデモではファイル内の "Friday" を "Monday" に編集しており、抽出されたメモリと回答はすべて編集後のバージョンを引用します。モデルとして代替モデルを選んだスターター（<code>./scripts/setup-models.sh --provider stand-in</code>）上で <code>docs/assets/record-demo.sh</code> を使って録画し、通常の 2 倍速で再生しています。</sub>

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

ステップ 4 では編集後の文が見つかり、新しいバージョン（`ver_b1d0…`）が引用されています。ステップ 5 と 6 は、モデルを接続した状態（`./scripts/setup-models.sh`）での出力です。ステップ 5 にはそのバージョンから抽出されたメモリが、それぞれ元になった文とともに一覧表示され、ステップ 6 の回答でも同じバージョンが引用されます。

</details>

<details><summary>ログ、ポートの競合、スターターの停止</summary>

コマンドが失敗した場合は、`docker compose -f compose.quickstart.yml logs engine` でエンジンのログを確認してください。`up` が `port is already allocated` で止まった場合は、別のプログラムがポート 4010 を使用しています。`compose.quickstart.yml` と同じ場所の `.env` ファイルに `MIRABASE_PORT=4020` を追加し、もう一度 `up` を実行してください。`MIRABASE_PORT` を変更したら `eval` 行を再実行してください。新しいポートのアドレスが出力されます。[docs/troubleshooting.md](../troubleshooting.md) では、初回起動時のダウンロードの進行を確認する方法も含め、その他のエラーと対処法を説明しています。

スターターを停止するには `docker compose -f compose.quickstart.yml down` を実行します（データとキーも削除する場合は `-v` を付けます）。

</details>

## 動作を見る

<details name="graph-layout" open>
<summary>スパイラル</summary>

<img alt="Mirabase コンソールのメモリグラフ。まずマップ全体を表示し、ポインタがメモリ「The Tern launch is on March 18.」に移ると、その 3 つのソースファイルがハイライトされます。ビューがその周辺にズームインし、ソースファイルの一覧を表示するカードが開き、最後にマップ全体までズームアウトします。" src="../assets/films/console-graph.gif" width="820">

</details>
<details name="graph-layout">
<summary>リボン</summary>

<img alt="Mirabase コンソールのメモリグラフ（リボン表示）。まずマップ全体を表示し、ポインタがメモリ「The Tern launch is on March 18.」に移ると、その 3 つのソースファイルがハイライトされます。ビューがその周辺にズームインし、ソースファイルの一覧を表示するカードが開き、最後にマップ全体までズームアウトします。" src="../assets/films/console-graph-ribbon.gif" width="820">

</details>
<details name="graph-layout">
<summary>グリッド</summary>

<img alt="Mirabase コンソールのメモリグラフ（グリッド表示）。まずマップ全体を表示し、ポインタがメモリ「The Tern launch is on March 18.」に移ると、その 3 つのソースファイルがハイライトされます。ビューがその周辺にズームインし、ソースファイルの一覧を表示するカードが開き、最後にマップ全体までズームアウトします。" src="../assets/films/console-graph-grid.gif" width="820">

</details>

<sub>**エージェントのメモリをソースまでたどる。** コンソール（`mirabase web`）のインタラクティブなグラフでメモリを選ぶと、その根拠となるファイルが表示されます。抽出された各メモリは、ソースのバージョンと文を引用します。</sub>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/token-chart-dark.svg">
  <img alt="LoCoMo（Claude Haiku が回答）における質問あたりの入力トークン数の棒グラフ：Mirabase コンテキスト（deep ティア、予算 4,000 トークン）は 5,510 トークンで正解率 82.92%、会話全体をプロンプトに含める場合の 31,299 トークン（正解率 86.10%）より 82% 少ない。" src="../assets/token-chart-light.svg" width="820">
</picture>

<sub>LoCoMo、Claude Haiku が回答：Mirabase コンテキスト（deep ティア、予算 4,000 トークン）は入力トークンを 82% 削減し、全文コンテキストの正解率の 96% を維持しました。入力トークンにはコンテキストに加えて回答用プロンプト全体（指示と質問）が含まれるため、コンテキスト予算を上回ります。設定：[ベンチマーク](#ベンチマーク)。</sub>

## 目次

- **はじめる**
  - [ツールと組み合わせて使う](#which-tools-does-mirabase-work-with)
  - [クイックスタート](#クイックスタート)
    - [ほかのメモリシステムから移行する](#migrate)
    - [エージェントにセットアップを任せる](#エージェントにセットアップを任せる)
    - [インストーラーを実行する](#インストーラーを実行する)
    - [1つのコンテナで実行する](#1つのコンテナで実行する)
    - [Mirabase Cloud を使う](#mirabase-cloud-を使う)
    - [エージェントまたはコードを接続する](#エージェントまたはコードを接続する)
  - [動作を見る](#動作を見る)
  - [コードから使う](#コードから使う)
  - [その他の始め方](#その他の始め方)
- **仕組み**
  - [仕組み](#仕組み)
    - [ファイルシステム](#1-ファイルシステム)
    - [ナレッジベース](#2-ナレッジベース)
    - [長期メモリ](#3-長期メモリ)
    - [Context Compiler](#context-compiler)
    - [なぜファイル中心なのか](#なぜファイル中心なのか)
  - [複数のエージェントで Space を共有する](#複数のエージェントで-space-を共有する)
  - [Mirabase を選ぶ理由](#mirabase-を選ぶ理由)
  - [ベンチマーク](#ベンチマーク)
  - [よくある質問](#よくある質問)
- **デプロイと拡張**
  - [デプロイ](#デプロイ)
  - [Mirabase Cloud](#mirabase-cloud)
  - [インテグレーション](#インテグレーション)
  - [Mirabase の拡張](#mirabase-の拡張)
- **参加する**
  - [ロードマップと機能リクエスト](#ロードマップと機能リクエスト)
  - [コントリビュート](#コントリビュート)
  - [コミュニティ](#コミュニティ)
  - [ライセンス](#ライセンス)
- **その他**
  - [ドキュメント](../README.md)
  - [ロードマップ](../roadmap.md)
  - [エンジニアリング概要](https://mirabase.io/roadmap/overview)

> [!NOTE]
> **AI エージェントの方へ:** Mirabase をセットアップするには [AGENTS.md の「If you were asked to set Mirabase up for someone」](../../AGENTS.md#if-you-were-asked-to-set-mirabase-up-for-someone)に従ってください。API を呼び出すときは、稼働中のエンジンの `GET /llms.txt`（操作、権限、MCP ツール）から始め、フィールドの正確なスキーマには `GET /v2/openapi.yaml` を使ってください（[API の全体](#コードから使う)）。

## コードから使う

| 言語 | インストール | ガイド |
| --- | --- | --- |
| TypeScript | `npm install @mirabase/sdk` | [TypeScript SDK](../sdks.md#typescript) |
| Python | `pip install mirabase` | [Python SDK](../sdks.md#python) |
| Go | `go get github.com/mirabase/mirabase/sdk-go@v0.12.0` | [Go SDK](../sdks.md#go) |
| CLI（macOS、Linux） | `brew tap mirabase/tap && brew trust --tap mirabase/tap && brew install mirabase/tap/mirabase` または `npm install -g @mirabase/cli` | [CLI](../sdks.md#cli) |

Debian、Ubuntu、Homebrew の Python では、SDK を仮想環境にインストールします（PEP 668）：`python3 -m venv .venv && . .venv/bin/activate && pip install mirabase`。

`main` のドキュメントには、まだどのリリースにも含まれていない機能が載っていることがあります。それらは[変更履歴](../../CHANGELOG.md)の「Unreleased」に一覧があります。インストールしたバージョンのドキュメントは、[`v0.12.0`](https://github.com/mirabase/mirabase/tree/v0.12.0) のようなそのバージョンのタグで確認してください。

クライアントは `MIRABASE_API_URL` と `MIRABASE_API_KEY` からアドレスとキーを読み取ります。スターターの値は[クイックスタート](#クイックスタート)の `eval` の行で読み込みます。`MIRABASE_API_URL` がない場合は Mirabase Cloud に接続し、Mirabase Cloud のキーが必要です。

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

SDK は ES モジュールで、このスニペットはトップレベルの `await` を使っています。Node.js 20.3 以降で、名前が `.mjs`（TypeScript では `.mts`）で終わるファイルから実行するか、`package.json` に `"type": "module"` があるプロジェクトで実行してください。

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

<details><summary>curl で REST API を呼び出す</summary>

API URL とキーを読み込んだ状態で、ファイルを書き込んで検索します。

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

検索レスポンスには、`/notes/plan.md` と書き込み時の `version_id` が返ります。最後の呼び出しは Context Compiler です。`task` を受け取り（検索は `query` を受け取ります）、`budget_tokens` 以内でそのタスク用のパックを 1 つ返します。`rendered.text` はそのままプロンプトに入れられ、`items` はファイルとバージョンを引用します。

</details>

<details><summary>API の全体</summary>

それ以外の操作（メモリ、回答、ブランチ、キー）は、リクエストボディとエラーも含めて次の資料で説明しています：

| 情報源 | 内容 |
| --- | --- |
| 稼働中のエンジンの `GET /llms.txt` | エージェント向けのガイドで、最初に読むものです。目的別の各操作、キーとケイパビリティのルール、冪等性、忘却と復元、ブランチ、MCP ツール名と `?toolsets=` の構文 |
| 稼働中のエンジンの `GET /v2/openapi.yaml`、または [`schema/tsp-output/developer/openapi.public.yaml`](../../schema/tsp-output/developer/openapi.public.yaml) | `/v2` 以下の開発者 API の OpenAPI 3.1 ドキュメント（約 2 MB、51,000 行）で、フィールドの正確なスキーマを確認できます。`grep -n '^  /v2/memories' schema/tsp-output/developer/openapi.public.yaml` や、同じファイルに対する `grep -n 'operationId: Branches_merge'` で操作を見つけ、そのブロックを読んでください |
| [docs/api.md](../api.md) | 各リソース（ファイル、ブランチ、検索、メモリ、キー）を扱うパスと OpenAPI タグ、続いて認証、エラー、条件付き書き込み、リトライ、ページネーション |
| [docs/mcp.md](../mcp.md) | エージェントのキー、クライアントの設定、ツール一覧 |
| [AGENTS.md](../../AGENTS.md) | コーディングエージェント向けのセットアップ手順と、このリポジトリの構成、コマンド、ルール |

スターターでは API は `http://127.0.0.1:4010` にあり（`MIRABASE_PORT` で変更できます）、最初の 2 つは `$MIRABASE_API_URL/llms.txt` と `$MIRABASE_API_URL/v2/openapi.yaml` です。

リクエストボディは操作ごとに異なります。検索は `query`、Context Compiler は `task`、回答は `question` を受け取ります。回答には `knowledge:answer` ケイパビリティとモデルが必要です。ブランチのマージには `Idempotency-Key` ヘッダーと、ボディの `message` が必要です（[docs/api.md](../api.md#concurrency-and-retries)）。`DELETE /v2/memories/{memory_id}` は取り消し可能な形でメモリを忘却し、`POST /v2/memories/{memory_id}/restore` でデフォルトでは 30 日以内に復元できます。`DELETE /v2/memories/{memory_id}?mode=erase` はメモリを完全に消去します。フィールド名は別の操作から推測せず、OpenAPI ドキュメントで確認してください。

</details>

## その他の始め方

| やりたいこと | 始める場所 |
| --- | --- |
| TypeScript、Python、curl で最初の呼び出しを試す | [docs/quickstart.md](../quickstart.md)：ファイルを書き込み、そのファイルを検索で見つけ、そのファイルを引用した回答を取得し、MCP 経由でエージェントを接続する |
| より詳しいウォークスルーをたどる | [docs/walkthrough.md](../walkthrough.md)：ファイルの書き込み、安全な編集、履歴の参照、ブランチでの作業、検索、質問 |
| 自分のインフラで動かす | [セルフホスティング](../self-hosting.md) |
| Mem0、Zep、Letta、Hindsight などから移行する | [@mirabase/migrate](../../integrations/migrate/) による[コマンド 1 つ](#migrate)。ディスク上のエクスポートを検出し、メモリ、会話、元のドキュメントを保持します |
| Mirabase Cloud と自分のサーバーの間で移行する | コードはそのまま移せます。各ファイルの最新バージョンを Space のエクスポートとインポートで移し、移行先が自分のモデルでそこからメモリを再構築します（[移行されるものと残るもの](../editions.md#moving-data-between-deployments)） |

## 仕組み

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/layers-dark.svg">
  <img alt="Space の 3 つの層と Context Compiler: エージェントがファイルや会話を書き込むと、バージョン管理されたファイルとして保存され、解析・インデックス化されてナレッジとなり、ファイルバージョンと文を引用するメモリへと変換されます。Context Compiler はこれら 3 つすべてを参照し、タスクごとにトークン予算内で引用付きのコンテキストパックを 1 つ返します。" src="../assets/layers-light.svg" width="680">
</picture>

**Mirabase はファイルをどのようにエージェントのコンテキストに変えるのか？** Space は同じソースデータから、互いにつながった 3 つの層（バージョン管理されたファイル、インデックス化されたナレッジ、長期メモリ）を構築します。Context Compiler は 3 つの層すべてを横断して読み、タスクごとに出典付きのコンテキストパックを 1 つ返します。

### 1. ファイルシステム

<img alt="動画：3 つのエージェントが 1 つの Space を共有し、それぞれが自分のキーと役割を持ちます。コーディングエージェントはコードを直接書き込み、リサーチエージェントによる計画の編集は承認待ちになり、すべての変更は変更フィードに記録され、ファイルが以前のバージョンに戻されます。" src="../assets/films/01-file-system.gif" width="820">

エージェントはパス指定でファイルを書き込みます。変更のたびに不変のバージョンが作られます。エージェントはバージョンの比較、巻き戻し、ブランチでの作業、承認を求める編集の提案、ゴミ箱からのファイルの復元ができます。

<details><summary>動画の内容</summary>

動画では、3 つのエージェントが 1 つの Space を共有し、それぞれが自分のキーと役割を持ちます。コーディングエージェントはコードを直接書き込み、リサーチエージェントによる計画の編集は承認待ちになり、すべての変更は変更フィードに記録され、ファイルが以前のバージョンに戻ります。

</details>

### 2. ナレッジベース

<img alt="動画：ナレッジマップが Space の事実をトピックごとにまとめ、同じ人物や企業に言及するファイルを結び付け、重複と置き換えられた契約に印を付け、モデルなしで表の列を合計し、バージョン 2 の launch.md を引用した事実を返します。" src="../assets/films/02-knowledge-base.gif" width="820">

各バージョンを解析・チャンク化し、表を含めて全文検索およびベクトル検索用にインデックス化します。

<details><summary>動画の内容</summary>

動画では、ナレッジマップ（Mirabase Cloud、1 つのコンテナ、スターター、単一マシン構成、Helm チャート、クラウドテンプレートのすべてでデフォルトで有効）が、チャットモデルを使って Space の事実をトピックごとにまとめ（トピックは `./scripts/setup-models.sh` が有効にします）、同じ人物や企業に言及するファイルを結び付け、重複ファイルと置き換えられた契約に印を付け、モデルなしで表の列を合計します。

</details>

### 3. 長期メモリ

<img alt="動画：チャットの発言が、出典を引用するメモリになります。ベルリンからリスボンへの引っ越し後、ベルリンのメモリは履歴に残り、読み取り時にはリスボンが返されます。電話番号を忘れるよう頼むと、元に戻せる形で非表示になります。新しいセッションでは保存された好みが使われます。" src="../assets/films/03-memory.gif" width="820">

ファイルや会話の事実はメモリになり、それぞれファイルのバージョンと文を引用し、ファイルが変わると追従します。

<details><summary>動画の内容</summary>

動画では、チャットの発言が、出典を引用するメモリになります。ベルリンからリスボンへの引っ越し後、ベルリンのメモリは履歴に残り、読み取り時にはリスボンが返されます。電話番号のメモリを忘却すると非表示になり、元に戻すこともできます。新しいセッションでは保存された好みが使われます。

</details>

### Context Compiler

<img alt="動画：タスクのコンテキストが 4,000 トークンの予算を超えており、POST /v2/retrieval/context がその予算内に収まる引用付きコンテキストパックを組み立てます。LoCoMo で Claude Haiku が回答した場合、質問あたりの入力は会話全体の 31,299 トークンに対して 5,510 トークン、正解率は 86.10% に対して 82.92% です。" src="../assets/films/04-context-compiler.gif" width="820">

1 回の呼び出しで、3 つの層すべてからタスク用の引用付きパックを返します。パックの内容は呼び出し元のアクセス権限で再確認され、トークン予算内に収められます。

<details><summary>動画の内容</summary>

動画では、タスクのコンテキストが 4,000 トークンの予算を超えており、`POST /v2/retrieval/context` が予算内に収まる出典付きのパックを生成します。LoCoMo の 1,540 問で、Mirabase コンテキストは質問あたりの入力トークンを 31,299 から 5,510 に減らし、全文コンテキストの正解率の 96% を維持しました（[ベンチマーク](#ベンチマーク)）。

</details>

### なぜファイル中心なのか

<img alt="動画：launch.md がバージョン 1 として書き込まれ、すぐに検索できるようになります。事実とメモリが抽出され、それぞれがバージョン 1 を引用します。金曜日を月曜日に書き換えると、変わらなかったメモリはバージョン 2 に移り、金曜日のメモリは置き換えられます。そのため、「いつリリースするか」への答えは、launch.md のバージョン 2 を引用した月曜日になります。" src="../assets/films/05-files-to-memory.gif" width="820">

Mirabase はソースファイルを正として扱い、そこからバージョン、検索パッセージ、メモリを導き出します。そのため、メモリはファイルに合わせて最新の状態に保たれます。

<details><summary>編集、削除、完全削除のときにメモリがファイルにどう追従するか</summary>

`launch.md` で "Friday" が "Monday" に変わると、変更されていない文を引用するメモリは即座に新しいバージョンへ移ります。編集された文に紐づくメモリは再抽出されて 1 つのトランザクションで置き換えられるか、更新が届かない場合は猶予期間（デフォルトで 6 時間）の後に失効します。ファイルを削除すると紐づくメモリも非表示になり、復元すれば元に戻ります。完全削除を行うと、別のソースで裏付けられていない限りメモリも削除されます。

</details>

<details><summary>内部構造</summary>

- **役割を切り替えられる単一エンジンプロセス。** 1 つの Node.js エンジン（`apps/mirabase-engine`）が `/v2`、`/mcp`、バックグラウンドジョブをすべて処理します。`MIRABASE_ROLE` で `ingest`（書き込み）、`retriever`（読み取り）、`worker`（バックグラウンドジョブ）を任意に組み合わせて選択でき、未設定の場合は 3 つすべてを担います。
- **状態とジョブを担うメインデータベース。** メインデータベースが、ファイル、バージョン、チャンク、メモリ、ジョブキューを保存します。テナント間は行レベルセキュリティで分離され、別のメッセージブローカーは不要です。
- **原本ファイルとベクトル。** 原本ファイルはオブジェクトストアまたはローカルディレクトリに保存されます。密ベクトルはベクトルインデックスに保存され、スターター構成ではメインデータベースに保存されます。
- **HTTP エンドポイントとしてのモデル。** 埋め込み、リランキング、チャットの各モデルは差し替え可能で、HTTP で接続します。
- **返却前に再確認。** 検索候補はすべて、返却前にメインデータベースと照合され、呼び出し元のアクセス権限と最新バージョンが確認されます。

書き込みから忘却までのメモリのライフサイクル、リクエストの経路、リポジトリ構成、拡張手順については [docs/architecture.md](../architecture.md) を参照してください（コーディングエージェント向けには [AGENTS.md](../../AGENTS.md) があります）。

</details>

## 複数のエージェントで Space を共有する

**複数のエージェントは、互いの作業を上書きせずにどうコンテキストを共有するのか？** エージェントごとに専用のキーと viewer または editor のロールを持たせることができ、各エージェントはほかのエージェントと同じファイル、ナレッジ、メモリで作業します。条件付き書き込み（`If-Match`）は古いバージョンに基づく編集を拒否し、Space のオーナーはエージェントにこれを必須にできます。

- **すべてのクライアントで同じデータ。** Claude Code、Codex、Cursor、その他の MCP クライアントは `/mcp` で同じ Space に接続します。SDK と REST API も同じデータにアクセスします。
- **上書き前に確認する。** ファイルを読み取って `etag` を取得し（MCP では `mira.files.read`）、書き込み時に `If-Match`（MCP では `if_match`）として送ります。その間に別のバージョンが書き込まれていた場合、書き込みは `412 precondition_failed` で失敗し、何も上書きされません。
  Space のオーナーは `require_if_match_for_agents` を有効にできます。有効にすると、`If-Match` なしで既存ファイルを上書きしたエージェントには `428 precondition_required` が返り、読み直して再試行するよう案内されます。
- **誰が何を変更したかを確認する。** 新しいバージョンには書き込んだ主体が記録されます。経由した接続（MCP 接続、委任、またはキー）と、その時点での接続のキーの名前（「Claude」や「Cursor」など）です。名前は常にキーの名前で、クライアントが自分について名乗る内容は使われません。人がセッションや委任で書き込んだ場合は、変更フィードとアクティビティに主体の表示名が示されます。承認された提案には、提案した接続の名前が残ります。Space を読める人はだれでも、バージョン一覧とファイル書き込みの受領情報（`written_by`）、そして `/mcp/lean` の `mira_history` と `mira_save` で名前を確認できます。キーとクライアントの詳細はテナント管理者にのみ表示されます。
  ファイル書き込み（`PUT` または `PATCH files`、あるいは `mira_save`）には、1 行の `message` と、もとにしたバージョン（強制する `If-Match`、または記録する `base_version_id`）を付けられます。もとにしたバージョンが最新でなかった書き込みには `stale_base` が付きます。これらの書き込みでは、1 MiB 以下のテキストファイルについて追加・削除した行数も記録されます（[詳細](../api.md#several-agents-in-one-space)）。
  変更フィードは変更を一覧表示し、アクティビティ（MCP では `mira.activity`）は最近の変更を接続ごとではなく主体ごとにまとめます。同じ人として接続したエージェントは、その人として表示されます。どちらも `actor_id`、`exclude_actor`、`session_id` で絞り込めて、主体の表示名を示します（変更フィードでは `actor_display_name`）。`session_id` を指定しない場合、アクティビティは 412 または 428 で拒否された書き込みも数えます。
- **セッションにコンテキストを持ち込む。** Claude Code プラグインを使うと、セッションは Mirabase が記憶している内容と直近 3 日間の変更を読み込んで始まり、会話は Space に保存されます。
  プラグインの `mirabase-team` スクリプトで設定したチェックアウトでは、Claude Code と Codex のセッションが停止、コンパクト化、終了の際に引き継ぎメモ（タスク、最後のメモ、編集したファイル、未コミットの変更、未解決の項目）も書き込み、次のセッションは直前の引き継ぎメモと他のエージェントの最近の引き継ぎメモを読み込んで始まります。
  そのチェックアウトでは、各セッションが変更するファイルに編集リースを取ります。デフォルトでは、別のセッションが編集中のファイルへの最初の変更は書き込み前に止められ、エージェントにはユーザーに確認するよう案内されます。リースはフックを実行するエージェント同士を調整し、人はいつでも自由に編集できます。

<details><summary>クライアントごとの違い</summary>

`npx @mirabase/mcp install` は Claude Code、Codex、Cursor、Windsurf、VS Code、Claude Desktop、DeepSeek Harness（0.11.5 以降）の設定を書き込みます。Claude Code はプラグインのフックをデフォルトで実行し、`assign --codex`（下記）で Codex のチェックアウトにも同じフックを入れられるため、引き継ぎ、編集リース、会話の保存が両方で使えます。フックがない場合、Codex は MCP で接続し `AGENTS.md` のセクションを読みます。Cursor などの MCP クライアントは、ファイル、検索、メモリ、コンテキストパックのすべてのツールを使えます。Claude Code と Codex のフックは、そこに会話の保存、引き継ぎ、編集リースを加えます。

`mirabase-team init` はロール（lead、worker、reviewer、reader）ごとにエージェントを 1 つ作成し、それぞれに専用のキーと表示名を持たせます。worker は他のエージェントのファイルを提案を通じて変更し、reader は読み取りのみ行います。`assign --codex` は Codex のチェックアウトに同じフックを設定します。引き継ぎメモと編集リースが有効になり、会話も Claude Code と同じように Space に保存されます。コマンドは [mirabase/skills](https://github.com/mirabase/skills#several-agents-on-one-project) にあります。

</details>

設定方法：[docs/mcp.md](../mcp.md#connect-a-client)。1 つの Space で複数のエージェントを使うときのルール：[docs/api.md](../api.md#several-agents-in-one-space)。

## Mirabase を選ぶ理由

コードは Cursor、企画書は Claude、調査は ChatGPT。1 週間もすると、それらの間でコピー＆ペーストを繰り返す「人間クリップボード」になっている自分に気づきます。モデルはすでに十分に賢くなっています。足りないのはあなたのこと、つまりあなたの仕事、あなたの判断、そして昨日から何が変わったかです。Mirabase は、あなたが許可したすべてのエージェントに、ファイル、ナレッジ、メモリをまとめた同じ Space を渡します。すべてのファイルにバージョンとレビューがあり、メモリは元のファイルに追従し、権限はサーバーが強制します。モデルは 1 つのエージェントの上限を決め、インフラはエージェントチームの生産性を決めるからです。[Mirabase をつくる理由](https://mirabase.io/motivation)

<table>
<tr>
<td><a href="https://mirabase.io/use-cases#06-stale-memory"><img alt="動画：plan.md の納期が金曜から月曜に変わります。通常のメモリは金曜のままですが、Mirabase のメモリはファイルのバージョンと文を引用しているので V2 に移り、次のエージェントは月曜で予定を組みます。" src="https://mirabase.io/media/films/06-stale-memory.gif" width="420"></a><br><sub>ファイルは変わった。メモリは？</sub></td>
<td><a href="https://mirabase.io/use-cases#07-overwrite"><img alt="動画：あなたが deck.pptx のスライド 8 を編集している間、エージェント 2 は 10 分前のコピーを持っています。V6 に基づくその書き込みは拒否され、エージェント 2 は V7 を読み直して変更を diff として提案します。あなたのスライド 8 はそのまま残り、あなたは diff を確認してマージします。" src="https://mirabase.io/media/films/07-overwrite.gif" width="420"></a><br><sub>スライド 8 を上書きしたのは誰？</sub></td>
</tr>
<tr>
<td><a href="https://mirabase.io/use-cases#08-right-context"><img alt="動画：50 ページの契約書と 2 つのエージェント。Context Compiler は法務エージェントに 12 ページの責任制限条項を出典付きで渡し、総務エージェントには「契約締結済み」の 1 行だけを渡します。" src="https://mirabase.io/media/films/08-right-context.gif" width="420"></a><br><sub>契約書は 1 つ、エージェントは 2 つ。コンテキストは同じでいい？</sub></td>
<td><a href="https://mirabase.io/use-cases#09-context-follows-you"><img alt="動画：Claude、Cursor、ChatGPT のどれを使っても、プロジェクトを一から説明し直すことになります。ファイル、ナレッジ、メモリをまとめた 1 つの Space に MCP で接続すると、それらと新しいエージェントが同じコンテキストから始められます。" src="https://mirabase.io/media/films/09-context-follows-you.gif" width="420"></a><br><sub>AI アシスタントは 3 つ。クリップボードはあなた。</sub></td>
</tr>
</table>

**エージェントのメモリと RAG に Mirabase を使う理由は？** Mirabase は、つなぎ合わせたメモリサービス、ファイルストレージ、RAG パイプラインを Apache-2.0 の 1 つのエンジンに置き換えます。ソースファイルをバージョン管理し、内容をインデックス化し、抽出した各メモリを元の文に結び付け、出典付きのコンテキストをトークン予算内で生成します（[比較](https://mirabase.io/compare)）。

<details><summary>Mirabase を選ぶ 5 つの理由</summary>

- **差分、ブランチ、ロールバックに対応したバージョン管理ファイル。** 変更のたびに不変のバージョンが作られ、一覧表示、差分比較、巻き戻しができます。ブランチ、スナップショット、ゴミ箱も備えています。Mirabase はテキスト、Markdown、PDF、Office ドキュメント、ウェブページを解析し、OCR と文字起こしを設定すれば画像と音声も解析します。
- **ソースに結び付き、確認、修正、復元ができるメモリ。** ファイルや会話から抽出されたメモリは、根拠となるバージョンと文を引用し、ファイルが変わると追従します。直接書き込むメモリにはソースを付けられます。エージェントが MCP ツールで書き込んだファイル、テキスト、ウェブページから抽出されたメモリは、検索対象外の候補として始まり、`memory:confirm` を持つ人が検索対象として確定するか却下します。事実が変わると（「ベルリンに住んでいる」の後に「リスボンに引っ越した」）、古いメモリは `replaced_by` 付きで履歴に残り、読み取りでは最新の値が先に返されます。メモリは修正、忘却（デフォルトでは 30 日以内なら復元可能）、完全な消去ができます。
- **エージェントが受け取るコンテキストを正確に確認。** コンソール（Mirabase Cloud、または自分のマシンの `mirabase web`）では、ファイルとバージョン、ソース付きのメモリ、質問に対してエージェントが受け取る内容を人が確認できます。エージェントはトークン予算内のコンテキストパックを受け取り、各要素はファイルのバージョンを引用し、呼び出し元のアクセス権限で再確認されます。File Card は、エージェントがファイルを読む前にその中身を伝えます。`POST /v2/retrieval/answer` はファイルのバージョンを引用し、保存された内容に回答の根拠がない場合は `status: "abstained"` を返します。
- **全ボリュームのバックアップとファイルのエクスポートを備えたセルフホスト。** エンジンは Apache-2.0 で、利用状況のテレメトリを送信しません。同じイメージで 1 台のマシンでも自分のクラスターでも動かせます。スターターと単一マシン構成では、`./scripts/self-host.sh backup` と `restore` がすべてのデータボリュームをコピーするため（スターターでは `--starter` を付けます）、メモリとバージョン履歴も含まれます。別のデプロイに移る場合は、Space のエクスポートで各ファイルの最新バージョンを tar にまとめ、移行先が自身のモデルでメモリを再構築します（[移行される内容](../editions.md#moving-data-between-deployments)）。
- **モデル、検索、ファイル処理のためのオープンでモジュール式の拡張。** モデル、埋め込み、リランカー、OCR、文字起こしは型付きポートの背後にあります。OpenAI 互換の任意のエンドポイントや Ollama を使うことも、プラグインを追加することもできます。密ベクトル検索はベクトルインデックスで動き、小規模なデプロイではメインデータベース内で動きます。ファイルはオブジェクトストアかローカルディスクに保存されます。SDK、CLI、フレームワーク連携はこのリポジトリにあります。[Mirabase の拡張](../architecture.md#extending-mirabase)を参照してください。

</details>

<a id="benchmarks"></a>
## ベンチマーク

Mirabase は、タスクに必要なものをより少ないトークンでエージェントに渡します。LoCoMo の 1,540 問で、コンテキストパックは会話全体と比べて入力トークンを 82% 削減し（質問あたり 31,299 に対して 5,510）、全文コンテキストの正解率の 96% を維持しました。合成プロジェクトのホールドアウト質問セットでは、コンテキストパックが 合計 8,829 トークンで 22 問中 22 問に正答し、上位 20 パッセージの検索は 18,856 トークンで 22 問中 18 問でした。MCP では、core と memory のツールセットだけを読み込むと、エージェントが接続ごとに読み込むツール定義が約 40% 減ります。各結果の設定と手法：[docs/benchmarks.md](../benchmarks.md)。

### Mirabase は LoCoMo で入力トークンをどれだけ節約するか

| 構成（LoCoMo、1,540 問、Claude Haiku が回答） | 質問あたりの入力トークン数 | 正解率 |
| --- | --- | --- |
| **Mirabase コンテキスト**（deep ティア、予算 4,000 トークン） | **5,510** | 82.92% |
| 会話全体をプロンプトに含める | 31,299 | 86.10% |

**手法。** Mirabase が両方の条件を、同じ質問、回答用プロンプト、回答モデル、判定モデル（Claude Haiku 5.5、判定 3 回）で実行しました。Mirabase 側はこのリポジトリの `/v2` API で 2026-12-02 に、会話全体側は 2026-11-13 に実行しています。入力トークン数には回答用プロンプト全体（指示、質問、コンテキスト）が含まれるため、4,000 トークンのコンテキスト予算で入力トークンは 5,510 になります。**範囲。** 非敵対的な 1,540 問が対象です。EverOS フレームワークが評価する質問セットで、敵対的な 446 問は含みません。グラフは[動作を見る](#動作を見る)にあります。

### コンテキストパックとデフォルトの検索を比べると

合成したプロジェクトコーパスに関するホールドアウトの 22 問で、Mirabase のコンテキストパックは 22 回の呼び出し、合計 8,829 トークンで 22 問中 22 問に正答しました。デフォルトの検索は 18,856 トークンで 22 問中 18 問でした。

| 手法（合成プロジェクトコーパスに対するホールドアウト 22 問） | 正解 | 合計トークン数 |
| --- | --- | --- |
| Mirabase コンテキストパック、質問ごとに 1 回の呼び出し | 22 / 22 | 8,829 |
| 既定の検索（上位 20 パッセージ） | 18 / 22 | 18,856 |

**ナレッジ層を有効にすると、コンテキストパックはトークン数をさらに 18% 減らし、ここでも 22 問すべてに正答しました。** 埋め込みモデルとリランキングモデルの代わりに単語ベースの代替を使った構成で、コンテキストパックは 22 問中 22 問に正答しました。条件：Mirabase が 2026-12-02 にこのリポジトリのビルドで実行し、Claude Haiku 5.5 が抽出、回答、判定を担当しました（[設定と手法](../benchmarks.md#layered-evaluation-files-knowledge-memory-context-and-handoff)）。コンテキストパックは質問ごとに 1 回（計 22 回）の呼び出しで済み、答えがどこにあるかを事前に知る必要がありません。関連ファイルを丸ごと読む方法も同じ 22 問中 22 問（6,717 トークン）でしたが、52 回の呼び出しが必要で、どのファイルを開くかをエージェントが事前に知っている場合に限られます。

### LoCoMo での Mirabase の正解率は MemOS、Mem0 と比べてどうですか？

EverOS 評価フレームワークの LoCoMo 1,540 問で、すべてのシステムに同じ回答モデルを使った結果、Mirabase は 82.21% を記録し、EverMemOS 論文（arXiv 2601.02163、表 1）が報告する MemOS の 80.76% と Mem0 の 64.20% を上回りました。

| システム（LoCoMo、1,540 問） | 正解率 | 実行者 |
| --- | --- | --- |
| **Mirabase**（v1 API） | 82.21% | Mirabase、2026-09 |
| MemOS | 80.76% | EverMemOS 論文（arXiv 2601.02163、表 1） |
| Mem0 | 64.20% | EverMemOS 論文（arXiv 2601.02163、表 1） |

3 つとも EverOS 評価フレームワーク上で同じ回答モデル（gpt-4.1-mini）を使って実行され、gpt-4o-mini によって判定されました（MemOS と Mem0 については、論文の報告どおり、さらに 2 つの判定モデルとの平均）。Mirabase はこのスコアを、このリポジトリの `/v2` API の前の世代である v1 API で記録し、同じ回答モデルの条件で両システムを上回っています（[手法に関する注記](../benchmarks.md#locomo-everos-framework)）。

<a id="faq"></a>
## よくある質問

### Mirabase は Mem0、Zep、Letta、Hindsight、OpenViking と何が違うのか？

Mirabase はメモリだけでなくその出典も保持します。1 つの Apache-2.0 エンジンに、バージョン管理されたファイル、ナレッジベース、長期メモリ、Context Compiler が入っているため、抽出された各メモリは根拠となるファイルのバージョンと文を引用し、ファイルが変わると追従します。[mirabase.io/compare の比較](https://mirabase.io/compare)では、ファイルとメモリに関する 7 つの機能を各ベンダーの公開ドキュメントに照らして確認しています（2026-11-26 時点）。パスによるファイルアクセス、バージョン履歴とロールバック、メモリの来歴、バージョンとパッセージ単位の来歴、ソース変更の伝播、取り消し可能な忘却、スコープ付き権限の 7 つです。Mirabase は 7 つすべてに対応しており、比較対象のほかのシステムで公開ドキュメントに完全な記載があるのは最大でも 4 つです（OpenViking は 2026-12-22 に確認）。

| システム | ドキュメントに完全な記載のある機能数 | 個別の比較 |
| --- | --- | --- |
| **Mirabase** | **7 / 7** | [比較表の全体](https://mirabase.io/compare) |
| OpenViking | 4 / 7 | [Mirabase と OpenViking](https://mirabase.io/compare/openviking) |
| Hindsight | 3 / 7 | [Mirabase と Hindsight](https://mirabase.io/compare/hindsight) |
| Zep | 2 / 7 | [Mirabase と Zep](https://mirabase.io/compare/zep) |
| Letta | 1 / 7 | [Mirabase と Letta](https://mirabase.io/compare/letta) |
| Mem0 | 0 / 7 | [Mirabase と Mem0](https://mirabase.io/compare/mem0) |

各オープンソースシステムのライセンスと保存内容は [docs/comparison.md](../comparison.md)（英語）にあります。

### Mem0、Zep、Letta、Hindsight、そのほかのメモリシステムのデータを持ち込めるか？

はい。コマンド 1 つで、Mem0、Zep、Graphiti、Letta、Hindsight、MemOS、LangGraph と LangMem のストア、Supermemory、Cognee、ChatGPT と Claude のエクスポートに対応し、それ以外は文書化された JSON Lines 形式で取り込めます。`npx @mirabase/migrate <移行元> <エクスポート>` はディスク上のエクスポートを読み込み、移行元のサービスには一切接続せず、書き込む内容を表示し、`--apply` を付けるとインポートします。再実行すると新しい内容を追加し、編集されたメモリをその場で修正し、同じ内容を二重に書き込みません（[移行方法](#migrate)）。

### Mirabase のベンチマーク結果は？

Claude Haiku が回答する [LoCoMo](#ベンチマーク) の非敵対的な 1,540 問で、Mirabase のコンテキストパックは質問あたりの入力トークンを 82% 削減し（31,299 に対して 5,510）、全文コンテキストの正解率の 96% を維持しました（86.10% に対して 82.92%）。合成プロジェクトのホールドアウト質問セットでは、Mirabase のコンテキストパックが合計 8,829 トークンで 22 問すべてに正答し、上位 20 パッセージの検索は 18,856 トークンで 22 問中 18 問でした。EverOS 評価フレームワークの LoCoMo 1,540 問で、すべてのシステムに同じ回答モデル（gpt-4.1-mini）を使った結果、Mirabase は 82.21% を記録し、EverMemOS 論文（arXiv 2601.02163、表 1）が報告する MemOS の 80.76%、Mem0 の 64.20% を上回りました。設定と方法は[ベンチマーク](#ベンチマーク)を参照してください。

### Mirabase の料金は？

Mirabase のエンジンは無料です。Apache-2.0 のオープンソースで、セルフホストのデプロイには、自分で設定しない限りストレージや月間書き込みの割り当て制限がありません。Mirabase Cloud には無料プランがあり、ストレージ 1 GiB、月 10,000 回の書き込み、月 1,000 万モデルトークンを利用でき、登録にカードは不要です（[料金](https://mirabase.io/pricing)）。

### Mirabase はセルフホストできるか？

はい。エンジン全体がこのリポジトリに Apache-2.0 で公開されており、利用状況のテレメトリは送信しません。1 つのコンテナ、1 台のマシン上の Docker Compose、Helm チャートによる Kubernetes、テンプレートによる自分のクラウドアカウントのいずれでも、同じエンジンが動きます（[デプロイ](#デプロイ)、[セルフホスト](../self-hosting.md)）。

### Mirabase と Mirabase Cloud の違いは？

Mirabase はオープンソースのエンジンで、Mirabase Cloud は同じエンジンと API を [mirabase.io](https://mirabase.io) で提供するホスト型サービスです。そのため、コードは変更なしで両者の間を移せます（[Mirabase Cloud](#mirabase-cloud)、[エディションの違い](../editions.md)）。

### どのエージェントやフレームワークで使えるか？

MCP クライアントと HTTP クライアントならどれでも使えます。`npx @mirabase/mcp install` は Claude Code、Codex、Cursor、Windsurf、VS Code、Claude Desktop、DeepSeek Harness の設定を書き込みます。TypeScript、Python、Go の SDK と、LangChain、LangGraph、LlamaIndex、CrewAI、Google ADK、Mastra、OpenAI Agents SDK、Vercel AI SDK のインテグレーションもあります（[インテグレーション](#インテグレーション)）。 · [ツールと組み合わせて使う](#which-tools-does-mirabase-work-with)

その他の回答：[docs/faq.md](../faq.md) · [mirabase.io/faq](https://mirabase.io/faq)。

<a id="deploy"></a>
## デプロイ

**データベースやベクトルインデックスをインストールする必要はありますか？** Docker、クラウドテンプレート、Mirabase Cloud では不要です。2 つの Docker 構成は必要なサービスを自動で起動します。クラウドテンプレートは自社のクラウドアカウントにマネージドデータベースを作成し、ベクトルインデックスを追加しない限りベクトルもそこに保存します。[Mirabase Cloud](../editions.md) ではストレージの管理も任せられます。Kubernetes では自前のデータベースを接続します。

| デプロイ | メインデータベース | ベクトル検索 | 原本ファイル |
| --- | --- | --- | --- |
| [1 つのコンテナ](#1つのコンテナで実行する)または [Compose のスターター](../../compose.quickstart.yml) | ローカルに含まれる | メインデータベースのベクトルを厳密な密ベクトル検索で照合（デフォルトで検索範囲あたり 50,000 チャンクまで）。大規模なデプロイではベクトルインデックスを追加 | ローカルボリューム |
| [単一マシンのフル Compose](../../docker-compose.yml) | ローカルのコンテナ | 同じホスト上のベクトルインデックス | ローカルのオブジェクトストア |
| [自社のクラウドアカウントでセルフホスト](../self-hosting.md#aws) | テンプレートが作成するマネージドデータベース | デフォルトはメインデータベース。`VectorIndexUrl` で既存のベクトルインデックスも指定可能 | オブジェクトストレージ |
| [Kubernetes](../self-hosting.md#kubernetes) | 各自で用意 | デフォルトはベクトルインデックス。最小構成の値ではメインデータベース | オブジェクトストアまたは永続ボリューム |

本番環境には単一マシン構成のスタックを使います。エンジンとそのデータベース、ベクトルインデックス、オブジェクトストアを 1 つのスクリプトでセットアップします。スターターが動いている場合は先に停止してください（そのディレクトリで `docker compose -f compose.quickstart.yml down` を実行すると、データは残ります）。どちらもポート 4010 を使います。クローンから、またはすでにある `mirabase` ディレクトリから実行します（その場合は 1 行目を飛ばします）：

```bash
git clone --branch v0.12.0 --depth 1 https://github.com/mirabase/mirabase.git && cd mirabase
./scripts/self-host.sh up
./scripts/self-host.sh models
eval "$(./scripts/self-host.sh client-env)"
mirabase web --open
```

1. `./scripts/self-host.sh up` はシークレットを生成し、スタックを起動して、ルートキーを保存します。初回はエンジンのイメージと 610 MiB の埋め込みモデルをダウンロードします。自動 HTTPS 付きのドメインを使う場合は、この最初の `up` の前に `MIRABASE_DOMAIN` を `.env` に書いてください（下の「本番運用」を参照）。
2. `./scripts/self-host.sh models` はメモリと回答のためのモデルを設定します。先にプロバイダーのキー（`OPENAI_API_KEY`、`ANTHROPIC_API_KEY` など）をエクスポートするか、Ollama を起動してください。変更する前に必ず確認を求めます。意味による検索はこのモデルなしでも使えます。
3. `eval "$(./scripts/self-host.sh client-env)"` は API のアドレスとルートキーをこのシェルに読み込み、CLI と SDK から使えるようにします。ルートキーはすべての操作ができるため、このシェルは Mirabase の管理に使い、エージェントにはそれぞれ専用のキーを渡してください（下の「本番運用」を参照）。
4. `mirabase web --open` は、実行したマシンの `http://127.0.0.1:4011` でコンソールを起動し、ブラウザで開きます。ファイルとそのバージョン、メモリとその出典、ある質問に対してエージェントが受け取る内容、接続済みのエージェントとその Space、キー、メンバー、処理キューを確認できます。先に CLI をインストールしてください：`brew tap mirabase/tap && brew trust --tap mirabase/tap && brew install mirabase/tap/mirabase` または `npm install -g @mirabase/cli`。エンジンがサーバー上にある場合は、サーバーの API アドレスとキーを使って自分のコンピューターで実行します。

まずローカルで評価しますか？ [クイックスタート](#クイックスタート)のスターターは 1 コマンドで起動します。`./scripts/self-host.sh doctor` は前提条件、コンテナ、モデルをいつでも確認できます（[セルフホスト](../self-hosting.md#docker-compose-one-machine)）。

<details><summary>本番運用：TLS 付きのドメイン、キー、バックアップ、アップグレード</summary>

- **自動証明書付きのドメイン：** 名前をこのマシンに向け、ポート 80 と 443 を開け、最初の `up` の前に `MIRABASE_DOMAIN` を `.env` に書くと、同梱のプロキシが証明書を取得します（[手順](../self-hosting.md#docker-compose-one-machine)）。
- **エージェントごとに専用のキー：** ルートキーをエージェントに渡さず、各エージェントにはその Space だけに限定したキーを発行します（[docs/mcp.md](../mcp.md#give-the-agent-its-own-key)、[キー](../self-hosting.md#keys)）。
- **バックアップとアップグレード：** `./scripts/self-host.sh backup` と `restore`（スターターと単一マシン構成が対象。Kubernetes では `./scripts/self-host-k8s.sh`、AWS では `./scripts/self-host-aws.sh` を使います）。アップグレードは、バックアップを取り、チェックアウトを更新して `docker compose up -d --wait` を実行します（[バックアップ](../self-hosting.md#backups)、[アップグレード](../self-hosting.md#upgrading)）。
- **サイジングとスケーリング：** [サイジング](../self-hosting.md#sizing)、[スケーリング](../self-hosting.md#scaling)。

</details>

<details><summary>4 つのデプロイ方法を比較：スターター、単一マシン、Kubernetes、自社のクラウドアカウント</summary>

4 つの構成はいずれも同じイメージと同じマイグレーションを使用し、違いはドライバーとレプリカ数だけです。1 台のマシンでは、`./scripts/self-host.sh up` で Docker Compose のフルスタックを 1 コマンドでセットアップして起動できます。Compose ファイル、Helm チャート、クラウドテンプレートは、デフォルトで公開済みのエンジンイメージを起動します。[このチェックアウトからビルドした](../self-hosting.md#build-the-image)イメージを実行することもできます。

| | スターター | 単一マシン | Kubernetes | 自社のクラウドアカウント |
|---|---|---|---|---|
| 想定用途 | 試用と開発 | チームや社内ツールのための単一マシンでの本番運用 | プラットフォームチームのある企業 | 自社のクラウドアカウントで運用したいチーム |
| 構成要素 | エンジン、データベース、小型の埋め込みモデル。原本はローカルボリューム、検索はデータベース内 | エンジン、データベース、ベクトルインデックス、オブジェクトストア、任意の TLS プロキシ | API とワーカーのレプリカ。マネージドデータベースとストレージは各自用意 | マネージドのコンテナサービス、マネージドデータベース、オブジェクトストレージ、ロードバランサー |
| 起動方法 | [1 つのコマンド、またはクローンから 3 つのコマンド](#クイックスタート) | [`./scripts/self-host.sh up`](../self-hosting.md#docker-compose-one-machine)（または手順ごとに `init`、`docker compose up -d --wait`、`docker compose run --rm -T bootstrap` の順に実行） | [2 つの Secret を作成後、`helm install`](../self-hosting.md#kubernetes) | [スタックをデプロイ後、初回タスクを 3 つ実行](../self-hosting.md#aws) |
| モデル | 小型のローカル埋め込みモデル。回答モデルは `./scripts/setup-models.sh` で選択 | 小型のローカル埋め込みモデル。チャットモデルは `./scripts/self-host.sh models` で追加 | セマンティック検索とメモリのために `config` で指定するエンドポイント、またはセマンティック検索用にチャート同梱の埋め込みモデル（`embeddings.enabled=true`）。それまでは単語ベースの検索が動作 | セマンティック検索とメモリのためにスタックのパラメーターで指定するエンドポイント。それまでは単語ベースの検索が動作 |
| スケール | 単一プロセス。厳密な密ベクトル検索は既定で検索スコープあたり 50,000 チャンクまで、それより大きいスコープには単一マシン構成のベクトルインデックス | 単一マシン。負荷に応じてワーカープロセスを追加 | API とワーカーを個別にスケール | Kubernetes と同じく API とワーカーを個別にスケール。検索スコープが 50,000 チャンクを超える場合は `VectorIndexUrl` を指定 |
| ガイド | [スターター](../self-hosting.md#starter) | [Docker Compose](../self-hosting.md#docker-compose-one-machine) | [Kubernetes](../self-hosting.md#kubernetes) | [自社のクラウドアカウント](../self-hosting.md#aws) |

</details>

<details><summary>対応プラットフォーム</summary>

| プラットフォーム | スターターと Compose | 備考 |
|---|---|---|
| macOS（Apple silicon と Intel） | 対応 | Docker Desktop、OrbStack、Colima。CLI は Homebrew または npm でインストールでき、両アーキテクチャ向けにビルドされています。スターターと Compose は Apple silicon でテスト済みです |
| Linux x86-64 と arm64 | 対応 | 署名付きのマルチアーキテクチャのエンジンイメージ（amd64 と arm64）、SBOM 付き。CI は変更ごとに x86-64 で、リリースごとに x86-64 と arm64 の両方でクイックスタートを実行します |
| Windows 11 | WSL 2 経由 | WSL 2 と Docker Desktop の連携で対応（スターターは PowerShell からも実行可能：[docs/configuration.md](../configuration.md#windows-without-wsl)） |
| Kubernetes 1.28 以降 | Helm チャート | 公式 Helm チャート。リリースごとに OCI アーティファクトとして公開します。チャートを変更するたびに CI が Kubernetes クラスタにインストールし、テナントの作成、書き込み、検索、アップグレードまで実行し、マニフェストを Kubernetes 1.28 のスキーマで検証します。チャートは実際のクラスタでも検証済みです |

</details>

## Mirabase Cloud

Mirabase Cloud は、同じエンジンと API をホスト型サービスとして [mirabase.io](https://mirabase.io) で提供しています。[console.mirabase.io](https://console.mirabase.io) に GitHub アカウント、またはメールで届くコードでサインインし、API キーを作成します。API は `https://api.mirabase.io` にあり、MCP クライアントは `https://api.mirabase.io/mcp` に接続します。

**Mirabase Cloud の料金は？** 無料プランにはストレージ 1 GiB、月 10,000 回の書き込み、月 1,000 万モデルトークンが含まれ、登録にカードは不要です：[料金](https://mirabase.io/pricing)。

<details><summary>既定のアドレス、テレメトリ、データの移行</summary>

- SDK、CLI、MCP インストーラーは、別のアドレスを指定しない限り `https://api.mirabase.io` に接続します。
- **セルフホストなら割り当て制限なし。** セルフホストのデプロイには、自分で設定しない限りストレージや月間書き込みの割り当て制限がなく、エンジンは利用状況のテレメトリを送信しません。セルフホストとホスト型サービスの違いは [docs/editions.md](../editions.md) で説明しています。
- コードは両者の間でそのまま移せます。各ファイルの最新バージョンが Space のエクスポートとインポートで移り、移行先が自分のモデルでそこからメモリを再構築します（[移行されるものと残るもの](../editions.md#moving-data-between-deployments)）。

</details>

<a id="integrations"></a>
## インテグレーション

**どのツールやフレームワークが Mirabase に接続できますか？** コーディングエージェントは MCP で接続し、アプリケーションは TypeScript、Python、Go の SDK を使い、CLI は Space をマウントして同期します。アダプターは TypeScript と Python のエージェントフレームワークに対応しています。

<details><summary>クライアント、SDK、フレームワーク、サンプル</summary>

| カテゴリ | 内容 |
|---|---|
| エージェントクライアント | `/mcp` の MCP サーバー。Claude Code、Codex、Cursor、Windsurf、VS Code、Claude Desktop、DeepSeek Harness（0.11.5 以降） 向けの設定とインストーラー（[integrations/mcp](../../integrations/mcp/)）。スキルとフックを備えたエージェントプラグイン（[mirabase/skills](https://github.com/mirabase/skills)） |
| SDK | TypeScript（`@mirabase/sdk`）、Python（`mirabase`）、Go、および Space をマウントして同期する Go 製 CLI（[docs/sdks.md](../sdks.md#cli)） |
| TypeScript フレームワーク | Vercel AI SDK、LangChain.js、LangGraph.js、OpenAI Agents SDK、Mastra |
| Python フレームワーク | LangChain、LangGraph、LlamaIndex、OpenAI Agents SDK、CrewAI、Google ADK |
| サンプル | ファイルとのチャット、ブランチレビュー、ユーザーごとのメモリ、リサーチアシスタント、コーディングエージェント用メモリ（[examples](../../examples/README.md)） |

このチェックアウトから SDK と CLI をビルドする手順は [docs/sdks.md](../sdks.md) を、フレームワークアダプタについては [integrations/README.md](../../integrations/README.md) を参照してください。

</details>

<details><summary>CLI をインストールする</summary>

`mirabase` CLI は Space のマウントと同期を行い、`mirabase web` はお使いのマシンでコンソールを提供します（[docs/sdks.md](../sdks.md#cli)）。`mirabase sync` とマウントはレビュー用のブランチに書き込みます。`mirabase branch merge` でマージすると、変更が main とその検索に公開されます。CLI は macOS と Linux で Homebrew または npm からインストールできます：

```bash
brew tap mirabase/tap && brew trust --tap mirabase/tap && brew install mirabase/tap/mirabase
npm install -g @mirabase/cli
```

または、[GitHub のリリースページ](https://github.com/mirabase/mirabase/releases)からお使いのプラットフォーム用のアーカイブをダウンロードしてください。

</details>

## Mirabase の拡張

API、MCP サーバー、スキル、変更フィードと Webhook、またはプラグイン（モデルプロバイダー、ファイルパーサー、処理フック）で Mirabase を拡張できます。コードそのものに手を入れる場合や、スキル、モデルプロバイダー、MCP ツール、ファイルパーサー、処理フックを追加する場合は、[docs/develop.md](../develop.md) から始めてください。

<details><summary>拡張ポイントとレシピ</summary>

Mirabase は次の方法で拡張できます。HTTP API（`/v2`。`GET /v2/openapi.yaml` と、エージェント向けには `GET /llms.txt` で説明）、MCP サーバー（`/mcp`。ツールセットがあり、`/mcp/lean` ではより小さいインターフェース）、Space に保存したスキル、Claude Code プラグイン（[mirabase/skills](https://github.com/mirabase/skills)。設定は [docs/mcp.md](../mcp.md#claude-code)）、変更フィードと Webhook、モデルプロバイダーのプラグイン（[docs/providers.md](../providers.md)）、ファイルパーサーと処理フックを追加するプラグインです。[docs/architecture.md](../architecture.md#extending-mirabase) に、レシピ、サポートされるインターフェースとその境界をまとめています。

</details>

## ロードマップと機能リクエスト

[エンジニアリング概要](https://mirabase.io/roadmap/overview)では、各コンポーネントをそのコード、ガイド、計画中の内容に対応付けています。次に何を作るべきか教えてください。[mirabase.io/roadmap](https://mirabase.io/roadmap) の公開ロードマップでは、進行中の項目と計画中の項目を確認できます。[Discussions > Ideas](https://github.com/mirabase/mirabase/discussions/categories/ideas) でアイデアに投票するか、新しいアイデアを投稿してください。決定済みの方向性は [docs/roadmap.md](../roadmap.md) にあります。

<details><summary>機能のリクエストと変更の提案</summary>

- **機能をリクエストする:** [Feature request](https://github.com/mirabase/mirabase/issues/new?template=feature_request.yml) を作成してください。まず解決したい課題を、次に Mirabase にしてほしいことを書いてください。
- **まだアイデアの段階なら:** [Ideas](https://github.com/mirabase/mirabase/discussions/categories/ideas) でディスカッションを始めてください。
- 公開 API やデータモデルの変更は [GOVERNANCE.md](../../.github/GOVERNANCE.md) の `rfc` プロセスに従います。

</details>

## コントリビュート

Issue は事前の確認なしに誰でも作成できます: [バグを報告する](https://github.com/mirabase/mirabase/issues/new?template=bug_report.yml)、[機能をリクエストする](https://github.com/mirabase/mirabase/issues/new?template=feature_request.yml)、[ツールとの接続をリクエストする](https://github.com/mirabase/mirabase/issues/new?template=integration_request.yml)、[使用例を共有する](https://github.com/mirabase/mirabase/issues/new?template=use_case.yml)、[わかりにくいドキュメントを知らせる](https://github.com/mirabase/mirabase/issues/new?template=documentation.yml)、[テンプレートなしで Issue を作成する](https://github.com/mirabase/mirabase/issues/new?template=BLANK_ISSUE)。

プルリクエストを歓迎します。[Start here](https://github.com/mirabase/mirabase/issues/151) からタスクを選ぶか、ご自身の修正をお送りください。手順は [CONTRIBUTING.md](../../CONTRIBUTING.md) にあります。

<details><summary>コントリビューションのレビュー方法と始め方</summary>

承認されたプルリクエストはすべて `main` に入り、そのコミットには `Co-authored-by` 行であなたの名前が記載され、次のバージョンのリリースノートにも掲載されます。その後、プルリクエストには `landed` ラベルが付き、そのコミットへのリンクとともにクローズされます（[main に入るまでの流れ](../../CONTRIBUTING.md#how-approved-pull-requests-reach-main-for-now)）。[CONTRIBUTING.md](../../CONTRIBUTING.md) では、[特に助けが必要な分野](../../CONTRIBUTING.md#where-help-is-most-wanted)、受け付けない変更、セットアップ、実行すべきテスト、変更のレビュー方法を説明しています。[triage.md](../community/triage.md) には、Issue とプルリクエストに返答するまでの目安があります。Claude Code や Codex を使う場合、これらは [AGENTS.md](../../AGENTS.md) を読みます。作りたいものを伝えれば、このリポジトリの構成、コマンド、ルールを踏まえて作業を始めます。

</details>

## コミュニティ

- 質問、アイデア、事例共有: [Discussions](https://github.com/mirabase/mirabase/discussions)
- バグ報告と機能リクエスト: [Issues](https://github.com/mirabase/mirabase/issues)
- セキュリティ報告: [SECURITY.md](../../SECURITY.md)（公開 Issue には投稿しないでください）。保存されたコンテンツがエージェントに及ぼしうる影響: [docs/security-model.md](../security-model.md)
- mirabase.io とコンソールのデザイントークン、コンポーネント、スタイルガイド: [mirabase/design-system](https://github.com/mirabase/design-system)
- コントリビュート関連: [CONTRIBUTING.md](../../CONTRIBUTING.md) · [行動規範](../../.github/CODE_OF_CONDUCT.md) · [ガバナンス](../../.github/GOVERNANCE.md)
- より多くの開発者が Mirabase を見つけられるよう、リポジトリにスターを付けてください

<a href="https://star-history.com/#mirabase/mirabase&Date">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=mirabase/mirabase&type=Date&theme=dark">
    <img alt="mirabase/mirabase の GitHub スター数の推移" src="https://api.star-history.com/svg?repos=mirabase/mirabase&type=Date" width="600">
  </picture>
</a>

## ライセンス

[Apache License 2.0](../../LICENSE)。[NOTICE](../../NOTICE) もあわせて参照してください。このライセンスには Mirabase の名称とロゴは含まれません。詳細は [TRADEMARKS.md](../../.github/TRADEMARKS.md) を確認してください。
