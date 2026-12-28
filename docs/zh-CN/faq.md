# 常见问题

对最常被问到的问题的简短回答，每条都附有详细说明所在的页面。术语定义见[术语表](glossary.md)。英文版见 [docs/faq.md](../faq.md)。

<a id="what-mirabase-is"></a>
## Mirabase 是什么

<a id="what-is-mirabase"></a>
### Mirabase 是什么？

Mirabase 是一个面向 AI Agent 的开源上下文系统，提供为 Agent 准备更好上下文所需的一切：让它们共享版本化文件、知识库、长期记忆和 Context Compiler。Agent 通过 REST 或 MCP 写入文件和对话。Mirabase 为每次写入保留版本，解析并索引内容以供检索，提取出引用具体文件版本和原句的记忆，并在 token 预算内编译出任务所需的上下文。见[核心概念](concepts.md)。

<a id="is-mirabase-related-to-other-products-with-similar-names"></a>
### Mirabase 与其他同名或名称相近的产品有关吗？

Mirabase 是面向 AI Agent 的开源上下文系统，官方地址为 [mirabase.io](https://mirabase.io)、[github.com/mirabase/mirabase](https://github.com/mirabase/mirabase)、npm [@mirabase/sdk](https://www.npmjs.com/package/@mirabase/sdk) 和 PyPI [mirabase](https://pypi.org/project/mirabase/)。Mirabase 与来自其他公司或作者、同名或名称相近的产品或代码仓库无关。

<a id="how-is-mirabase-different-from-a-memory-layer-for-agents"></a>
### Mirabase 与面向 Agent 的记忆层有什么不同？

只存记忆的服务保存的是简短的事实。Mirabase 同时保留来源：它从版本化的文件和对话中提取记忆，每条记忆都引用所依据的文件版本和原句，并在文件变化时随之更新。[mirabase.io/zh/compare](https://mirabase.io/zh/compare) 逐项能力对比了 Mirabase 与其他记忆系统，并附各家文档的链接。

<a id="is-mirabase-a-vector-database-or-a-rag-framework"></a>
### Mirabase 是向量数据库还是 RAG 框架？

都不是。它在内部使用全文检索和向量检索，但存储和返回的是带版本的文件、段落、带来源的记忆，以及面向任务的上下文包。一个 Space 在同一份数据上有三层：版本化文件、提取出的知识和带溯源的记忆，Context Compiler 跨三层读取。见[架构](../architecture.md)。

<a id="what-happens-to-a-memory-when-its-source-file-changes"></a>
### 来源文件变化后，记忆会怎样？

依据未改动句子的记忆会立即迁移到新版本。后台任务重新提炼改动过的文本，并替换由它产生的记忆。删除文件会隐藏它的记忆，恢复文件后记忆随之恢复，彻底清除则会移除这些记忆，除非仍有其他来源支持。见[架构](../architecture.md)。

<a id="can-a-memory-be-forgotten-and-can-that-be-undone"></a>
### 可以让一条记忆被遗忘吗？可以撤销吗？

可以。遗忘一条记忆会立即将其隐藏，默认 30 天内可以恢复。账户记忆（属于个人、不属于任何 Space）一经遗忘就会抹除。抹除是永久的。

<a id="running-it"></a>
## 运行

<a id="is-mirabase-open-source"></a>
### Mirabase 是开源的吗？

是。引擎，TypeScript、Python 和 Go SDK，CLI 以及各框架集成均采用 [Apache License 2.0](../../LICENSE)。许可证不涵盖 Mirabase 的名称和标志，见 [TRADEMARKS.md](../../.github/TRADEMARKS.md)。

<a id="can-i-self-host-mirabase"></a>
### 可以自托管 Mirabase 吗？

可以，有四种方式，使用同一个镜像和同一套迁移：用于试用的入门环境、单机上的 Docker Compose、使用 Helm chart 的 Kubernetes，以及在你自有云账号中部署的云模板。自托管部署没有存储或每月写入配额，除非你自行设置。见[自托管](../self-hosting.md)。

<a id="what-do-i-need-to-try-it"></a>
### 试用需要准备什么？

Git 和带 Compose 的 Docker，6 GiB 内存和 12 GB 可用磁盘空间。不需要模型 API Key，也不需要本地安装 Node.js：入门环境运行一个小型本地嵌入模型，文件、版本和检索立即可用。回答和记忆需要一个由你通过 `./scripts/setup-models.sh` 选定的语言模型。见[快速开始](quickstart.md)。

<a id="does-mirabase-need-a-model-api-key"></a>
### Mirabase 需要模型 API Key 吗？

运行不需要。存储、版本管理和检索文件都不依赖它。在入门环境和单机部署上，检索使用小型本地嵌入模型按语义排序；Helm chart 和云部署模板在你填写嵌入端点之前按词匹配排序。提取记忆和生成回答需要对话模型，系统不会替你选定：接入之前，回答返回 `503 answer_not_configured`，也不会产生记忆。接入方法：导出一个服务商的 Key 或运行 Ollama，然后运行 `./scripts/setup-models.sh`。想在没有模型的情况下查看完整流程，可以用 `./scripts/setup-models.sh --provider stand-in` 接入一个原样引用句子的替身，它不是语言模型。见[配置](../configuration.md#models)。

<a id="what-does-mirabase-run-on"></a>
### Mirabase 由哪些组件构成？

一个引擎进程（Node.js），提供 API、MCP 服务器并执行后台任务；主数据库保存文件、版本、分块、记忆和任务队列。原始文件存放在对象存储或本地目录中，稠密向量存放在向量索引中，入门环境则存放在主数据库中。没有独立的消息中间件。见[架构](../architecture.md)。

<a id="does-the-engine-send-telemetry"></a>
### 引擎会发送遥测数据吗？

不会。引擎不向我们或任何第三方发送使用数据。见[开源版与 Mirabase Cloud](../editions.md)。

<a id="what-is-the-difference-between-this-repository-and-mirabase-cloud"></a>
### 本仓库与 Mirabase Cloud 有什么区别？

本仓库是完整的引擎。Mirabase Cloud 是 [mirabase.io](https://mirabase.io) 上的托管服务：运行相同的引擎和 API，增加了登录、团队和计费，并代你完成扩缩容、备份和升级。控制台两边都有：自托管的引擎通过 `mirabase web` 在本机提供。见[开源版与 Mirabase Cloud](../editions.md)。

<a id="can-i-move-between-mirabase-cloud-and-a-self-hosted-engine"></a>
### 可以在 Mirabase Cloud 和自托管引擎之间迁移吗？

代码可以：两者运行相同的 API，只需更换地址和密钥。文件可以：把每个 Space 导出为归档，再在另一侧导入，归档格式在各处相同。[操作步骤](../self-hosting.md#from-the-starter-to-the-one-machine-stack)是按从入门环境迁移到单机部署编写的；对于 Mirabase Cloud，使用它的地址和在那里签发的密钥即可。记忆、通过 `ingest` 添加的文本和对话，以及版本历史不会迁移，目标端会重新提炼导入的文件。[开源版与 Mirabase Cloud](../editions.md#moving-data-between-deployments) 列出了哪些内容会迁移、哪些不会。

<a id="connecting-agents-and-code"></a>
## 接入 Agent 与代码

<a id="does-mirabase-have-an-mcp-server"></a>
### Mirabase 有 MCP 服务器吗？

有。引擎在 `/mcp` 提供 MCP 服务器，可用工具集减少列出的工具，`/mcp/lean` 则提供只有六个工具的精简集合。已为 Claude Code、Codex、Cursor、Devin Desktop（原 Windsurf）、VS Code、Claude Desktop 和 DeepSeek Harness（自 0.11.5 起）提供配置和安装程序。见 [MCP](../mcp.md)。

<a id="how-do-i-give-claude-code-or-codex-memory-across-sessions"></a>
### 如何让 Claude Code 或 Codex 拥有跨会话的记忆？

通过 MCP 把它接到 Mirabase。使用 Mirabase Cloud 时，运行对应的一行并登录：

```bash
claude mcp add --transport http --scope user mirabase https://api.mirabase.io/mcp   # 再在 Claude Code 里输入 /mcp 登录
codex mcp add mirabase --url https://api.mirabase.io/mcp                            # 会打开浏览器登录
```

在授权页选择一个 Space 并勾选 Write。之后 Agent 就能搜索以前的文件和记忆，也能保存新的内容。自托管时，[为 Agent 签发单独的密钥](../mcp.md#give-the-agent-its-own-key)。想让 Claude Code 自动保存每次对话，改为安装 [mirabase/skills](https://github.com/mirabase/skills) 中的插件（两者只装一个）。插件需要 API 密钥，使用 Mirabase Cloud 时也需要。步骤见 [Claude Code](../integrations/claude-code.md) 和 [Codex](../integrations/codex.md)。

<a id="where-can-ai-agents-store-files-so-that-other-agents-can-use-them"></a>
### AI Agent 的文件存在哪里，才能让其他 Agent 也用得上？

存在同一个共享 Mirabase Space 里，按路径读写。Claude Code、Codex、Cursor 和其他 MCP 或 API 客户端连到这个 Space，各有自己的权限。Agent 写入的每个版本都记录来自哪个密钥或连接。见[核心概念](concepts.md)。

<a id="how-do-i-stop-several-ai-agents-from-overwriting-each-others-files"></a>
### 怎样防止多个 AI Agent 互相覆盖文件？

每次写入都带上所依据的版本：REST 用 `If-Match`，MCP 用 `if_match`。如果文件在这期间改过，Mirabase 会以 `412 precondition_failed` 拒绝写入，Agent 重新读取后再改。Space 所有者可以要求 Agent 必须带版本；处于提案模式的 Agent 对别人写的文件只能提交提案。见[多个 Agent 共用一个 Space](../api.md#several-agents-in-one-space)。

<a id="how-do-i-undo-a-change-an-ai-agent-made-to-a-file"></a>
### AI Agent 改错了文件，怎么恢复？

把文件恢复到之前的版本。Mirabase 把每次内容改动都存成一个版本：列出版本，比较其中两个，再恢复。恢复会把旧内容写成一个新版本，历史保持完整。一次恢复一个文件。见[操作演练](../walkthrough.md)。

<a id="which-sdks-are-there"></a>
### 有哪些 SDK？

TypeScript（`@mirabase/sdk`）、Python（`mirabase`）和 Go，另有一个可以挂载和同步 Space 的 Go CLI。它们都使用 `/v2` REST API。见 [SDK 与 CLI](../sdks.md)。

<a id="which-agent-frameworks-are-supported"></a>
### 支持哪些 Agent 框架？

TypeScript：Vercel AI SDK、LangChain.js、LangGraph.js、OpenAI Agents SDK 和 Mastra。Python：LangChain、LangGraph、LlamaIndex、OpenAI Agents SDK、CrewAI、Google ADK 和 Haystack（后两个尚未发布到 PyPI）。Strands Agents 通过 MCP 连接，不需要集成包。Open Multi-Agent（TypeScript）没有单独的包，复制一个存储文件即可。见[框架集成](integrations.md)。

<a id="can-i-move-from-mem0-zep-letta-hindsight-or-another-memory-system"></a>
### 可以从 Mem0、Zep、Letta、Hindsight 或其他记忆系统迁移过来吗？

可以：一条命令即可完成，支持 Mem0、Zep、Graphiti、Letta、Hindsight、MemOS、LangGraph 存储、Supermemory、Cognee 以及 ChatGPT 或 Claude 的账户导出，其他系统可使用文档规定的 JSON Lines 格式。[`@mirabase/migrate`](migrate.md) 只读取磁盘上的导出文件，从不连接原服务，自动识别格式并打印将要写入的内容，传入 `--apply` 后执行导入。再次运行只追加新增的内容，并就地更正来源中修改过的记忆（带 ID 的记录）。`npx @mirabase/migrate agents` 会在你的电脑上打开一个页面，导入 Claude Code、Codex、Cursor 等编码 Agent 记住的内容。

<a id="which-file-types-can-agents-store"></a>
### Agent 可以存储哪些类型的文件？

Agent 按路径写入文件，每次写入都保留一个版本。Mirabase 解析文本、Markdown、PDF、Office 文档和网页，用于检索和记忆；配置 OCR 和转写后，还可以解析图片和音频。

<a id="can-a-stored-document-or-web-page-take-over-my-agent"></a>
### 存入的文档或网页会劫持我的 Agent 吗？

它可能会尝试：文件、保存的网页或对话中的文字可能包含指令，而模型可能照着读到的文字去做。Mirabase 把返回的所有内容标注为参考资料而非指令，记录每条记忆的写入者，并在服务端强制执行每个密钥的权限，无论 Agent 被诱导去做什么。对于读取你无法控制的内容的 Agent，请给它只读密钥，或不带 `memory:confirm` 的密钥，让它写入的内容等待审核。[安全模型](../security-model.md)有详细说明和推荐配置。

<a id="before-you-choose"></a>
## 选用之前

<a id="how-much-work-is-it-to-run-mirabase-yourself"></a>
### 自托管 Mirabase 要花多少精力？

试用只需一条命令；存放正式数据后，需要持续维护。单机 Compose 部署运行一个引擎进程、PostgreSQL、向量索引和对象存储，备份、升级、监控和模型端点由你负责。`./scripts/self-host.sh` 提供 `doctor`、`backup` 和 `restore`，[Kubernetes 和 AWS 的脚本](../operations.md)提供同样的三个命令，但对象存储需要你自行复制；仓库中还有[告警规则和仪表盘](../monitoring.md)。单机没有故障切换；Helm chart 默认运行两个 API 副本（[在生产环境使用 Kubernetes](../guides/kubernetes-production.md)）。升级步骤见[升级](../self-hosting.md#upgrading)；如果不想自己运行，见[开源版与 Mirabase Cloud](../editions.md)。

<a id="what-does-mirabase-cost-to-run"></a>
### 运行 Mirabase 要花多少钱？

引擎没有许可费，你只需承担机器和所接入模型的费用。本地模型没有按次费用（[使用本地模型](../local-models.md)）。Mirabase Cloud 的免费版无需绑卡，配额用完时停止需要该配额的操作，不会转为收费；付费套餐尚未开放。当前配额和价格见 [mirabase.io/pricing](https://mirabase.io/zh/pricing)。

<a id="will-i-run-into-usage-limits"></a>
### 会遇到用量限制吗？

自托管引擎没有存储和每月写入配额，除非你自己设置。默认开启的限制用于保护引擎，例如每个 API Key 每分钟 1,200 次读取和 120 次写入，都可以修改（[限制](../configuration.md#limits)）。Mirabase Cloud 的免费版有存储配额、每月的写入和模型配额，以及整个账户的请求速率上限。达到配额时不会删除任何数据：API 返回 `429 quota_exceeded` 并指明是哪一项，读取和导出照常。每月配额在月初（UTC）重置；存储空间要彻底删除内容后才会释放。模型配额用完后写入的文件会照常保存，但未完成的处理不会自动继续，需在配额重置后调用 `POST /v2/entries/{entry_id}/reprocess`。两种部署都可以用 `GET /v2/limits` 查询账户的限制。

<a id="does-my-content-leave-my-servers"></a>
### 我的内容会离开我的服务器吗？

不会发送给我们：自托管引擎不向我们发送内容，也不发送使用数据。文本会发送到你接入的每个模型端点，因此使用托管模型时，它处理的片段会离开你的网络。使用自带的嵌入模型和本地语言模型时，内容留在你的机器上（示例见[在个人 Mac 上使用本地模型](../guides/mac-local-models.md)）。Mirabase Cloud 如何处理内容，见其[隐私政策](https://mirabase.io/zh/developers/privacy)。

<a id="can-i-get-my-data-out-again"></a>
### 之后还能把数据取出来吗？

可以，以文件形式取出：导出包含一个 Space 中每个文件的路径和最新版本。导入的归档默认最大 1 GiB，超过 16 MiB 的文件不会写入；这些文件可以[用 CLI 迁移](../self-hosting.md#from-the-starter-to-the-one-machine-stack)，命令为 `mirabase pull` 和 `mirabase sync`。记忆可以通过 API 列出，但没有接口能将其原样导入，目标部署会从导入的文件中重新提取。较早的版本、通过 `ingest` 添加的文本和对话、成员、Key 和审计事件也不在归档中。完整列表见[开源版与 Mirabase Cloud](../editions.md#moving-data-between-deployments)。自托管时，数据库、原始文件和密钥的[备份](../self-hosting.md#backups)会保留以上全部内容。

<a id="will-an-upgrade-break-my-integration"></a>
### 升级会破坏我的集成吗？

1.0 之前有可能：次版本可以包含不兼容的变更，每一项都列在[更新日志](../../CHANGELOG.md)的 "Breaking changes" 下。修订版本也曾需要停止引擎来迁移数据库（0.11.4 和 0.11.5）。弃用的接口或字段至少再保留一个次版本；从 1.0 起至少保留 6 个月。请固定版本，每次升级前阅读更新日志中的对应条目并先做备份，因为数据库迁移只能向前。见[版本与兼容性](../versioning.md)。

<a id="can-a-search-a-memory-or-an-answer-be-wrong"></a>
### 检索、记忆或回答会出错吗？

会。检索可能漏掉某个段落，记忆和回答由你接入的语言模型生成。每一项都可以核对：提取的记忆注明来源版本和原句，检索结果标明文件和版本，回答会引用来源，没有依据时返回 `abstained`。你可以更正或遗忘一条记忆。正式依赖之前，请用自己数据中的问题测试；我们自己的测试方法见[衡量质量](../measuring.md)。

<a id="status"></a>
## 现状

<a id="how-does-mirabase-score-on-benchmarks"></a>
### Mirabase 的基准评测成绩如何？

[基准评测](../benchmarks.md)列出了已发布的数字及其设置：在长对话记忆基准上的回答准确率，以及编译出的上下文与把整段对话放入提示词相比所用的输入 token。[质量评测方法](../measuring.md)说明了新评测遵循的规则。

<a id="is-mirabase-production-ready"></a>
### Mirabase 可以用于生产环境吗？

**可以。** Mirabase Cloud 在生产环境中运行这一引擎；Mirabase 之外的团队，包括日活数十万的消费级 AI 平台，也已在多 Agent 工作流中运行它。引擎在每张租户表上强制启用行级安全（Force RLS），为每个 Agent 提供限权密钥和目录边界，支持条件写入（`If-Match`）和 24 小时内重放写入的幂等键；新版本建立索引期间，检索继续读取文件的上一个版本；治理与访问审计日志保留 365 天。版本为 0.x 期间，弃用与兼容规则见[版本与兼容性](../versioning.md)。
