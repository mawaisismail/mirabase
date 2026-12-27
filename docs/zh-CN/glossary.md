# Mirabase 术语表

API、SDK、MCP 和这些文档中用到的术语。API 名称用 `code` 格式。英文版见 [docs/glossary.md](../glossary.md)。

| 术语 | 含义 |
|---|---|
| 拒答（Abstain） | 当这个 Key 能读取的内容不足以支持回答时，回答的处理方式：不去猜测，而是返回 `status: "abstained"`、空的 `answer` 和一个 `reason`。 |
| Activity | Space 中近期变更的汇总，按主体和 Entry 分组。由变更流生成。 |
| Agent Key | 属于 Agent 主体（`kind: "agent"`）的 API Key，只限于该 Agent 需要的能力和 Space。它不应该是 `tenant_admin` Key，也不应该拥有根权限。见 [MCP](../mcp.md#give-the-agent-its-own-key)。 |
| 回答（Answer） | `POST /v2/retrieval/answer`。由 LLM 根据检索到的片段写成的回答，带引用。需要配置 LLM。 |
| API Key | 属于一个主体的 Bearer 令牌。可以按能力、Space、标签和有效期限制；目录范围则设置在主体的 Space 成员身份上。令牌只显示一次。 |
| `as_of` | 一个更早的时间。读取时，会在你现在能读取的内容中，选出当时就存在的那些：这是在当前权限下做出的选择，不是时间旅行。按 id 读取文件可以取任意时间；读取 Space 的状态（按路径、目录树、记忆、检索）只能取最近 90 天。检索是在今天的索引上过滤，而不是重放过去；指定时间的上下文包也不含其记忆视图和当前的其他部分。 |
| 分支（Branch） | Space 内一棵独立的工作树。分支合并之后，它的变更才会进入 main。 |
| 能力（Capability） | Key 上的一项权限，例如 `knowledge:read` 或 `knowledge:write`。每个操作都在 `x-mirabase-capability` 中写明所需的能力。 |
| 变更流（Change feed） | Space 中变更的有序列表（`GET /v2/spaces/{space_id}/changes`）。Webhook 会把它投递出去。 |
| 检查点（Checkpoint） | 分支的一个命名快照。可以把分支回滚到它。 |
| 分块（Chunk） | 已解析文件中的一个片段，附带它在来源中的精确偏移。搜索返回分块；需要时也返回记忆（`include: ["memory"]`）。 |
| 引用（Citation） | 回答或上下文包中对某个片段的引用，写明 Entry、版本和位置。 |
| Context Compiler | `POST /v2/retrieval/context`。它从 Key 能读取的每个 Space（或给定的 `space_ids`）中的文件、知识和记忆里取材，对每一项按调用方的权限重新核对，并在 token 预算内把一项任务所需的证据打包成带引用的上下文包。见[架构](../architecture.md#the-context-compiler)。 |
| 上下文包（Context pack） | `POST /v2/retrieval/context`。为一项任务打包好的证据，大小控制在 token 预算内（默认 2,500 个 token），可直接放进提示词：最相关的几项给全文，其后的给摘录，其余的给指针。见[架构](../architecture.md#the-context-compiler)。 |
| 对话（Conversation） | 用 `ingest` 发送的一批聊天消息（`kind: conversation`）。记忆从中提炼而来。 |
| 默认 Space（Default Space） | 每个租户都有的那个 Space。它的 id 别名是 `default`；对于只能访问一个 Space 的调用方（例如只限定一个 Space 的 Key），`default` 就是那个 Space。 |
| 稠密检索（Dense search） | 比较嵌入向量的搜索，因此即使用词不同，也能找到含义相近的片段。 |
| 差异（Diff） | 一个文件两个版本之间的差别，或分支与 main 之间的差别。 |
| 提炼（Distillation） | 从文件和对话中提取记忆的后台步骤。需要 LLM。 |
| 梦境整合（Dreaming） | 对从文件和对话中提取的记忆做可选的整合：核对它们的引文，并报告未被使用的记忆。由 `MIRABASE_MEMORY_DREAMING` 控制，自部署和 Mirabase Cloud 上都默认开启。只有由模型评判的阶段（`MIRABASE_MEMORY_DREAM_D4`，默认关闭）才会调用模型，并提出合并与更正建议供审阅。 |
| 嵌入（Embedding） | 表示一个片段含义的一组数字，由嵌入模型计算。 |
| Entry | 你存入的每个文件、文本、网址或对话背后的记录，有版本和处理状态。文件就是带路径的 Entry。 |
| 抹除（Erase） | 永久删除一条记忆的文本（`DELETE /v2/memories/{memory_id}?mode=erase`）。无法恢复。 |
| ETag | 你所读取版本的 id，带引号。把它作为 `If-Match` 发回，就能让写入成为有条件的写入。 |
| 外部 id（`ext:`） | 调用方提供的 Space 标识，写成 `ext:<external_id>`，凡是接受 Space id 的地方都可以用；这样不需要映射表，一次调用就能为某个最终用户找到或创建同一个 Space。见[核心概念](concepts.md#space-per-user)。 |
| 文件卡片（File card） | `GET /v2/spaces/{space_id}/files/card`。不读取文件就能了解它的内容：摘要、带读取偏移的大纲、从中提炼的记忆、表格的列，以及它是从哪些文件复制或派生而来的。 |
| 遗忘（Forget） | 在所有读取中隐藏一条记忆（`DELETE /v2/memories/{memory_id}`）。默认 30 天内可以恢复，之后会被抹除。被遗忘的账户记忆会立即抹除。 |
| 幂等键（Idempotency key） | `Idempotency-Key` 请求头。在支持它的操作上，24 小时内用相同的键、凭据和输入重试，会重放第一次的结果，而不会写入两次。见 [REST API](../api.md#concurrency-and-retries)。 |
| 导入（Ingest） | `POST /v2/spaces/{space_id}/ingest`。把一段文本、一个网址或一段对话存为 Entry。 |
| 任务（Job） | 对 Entry 的后台工作，例如解析、索引或提炼。`GET /v2/jobs/{job_id}` 返回它的状态。 |
| 知识库（Knowledge base） | Mirabase 根据你的文件构建、用于检索的内容：带偏移的分块、嵌入（向量）、全文索引和摘要。它来自各个版本，并随版本变化而重建。 |
| 知识条目（Knowledge item） | 从文档中提取的一条事实，并保留支持它的那句原文。属于可选的知识层（`MIRABASE_KNOWLEDGE_MAP`，自部署和 Mirabase Cloud 上都默认开启）。 |
| 精简 MCP 端点（`/mcp/lean`） | 固定六个工具的 MCP 端点，供上下文余量很小的 Agent 使用，工具名很短，如 `mira_search`。在 Cloud 上登录后访问 `/mcp` 同样得到精简工具集；用 Key 访问 `/mcp` 则列出所有工具集，所以到达 `mira.*` 的方式不止 `/mcp/full` 一种。见 [MCP](../mcp.md#toolsets)。 |
| 词法检索（Lexical search） | 在文本中匹配查询词的搜索，也叫全文检索。 |
| LLM | 大语言模型。Mirabase 用它来生成回答、提炼记忆和写摘要。 |
| Main | 一个 Space 当前的文件树，不属于任何分支。 |
| MCP | Model Context Protocol，AI Agent 调用工具的标准方式。Mirabase 在 `/mcp` 提供它。 |
| 记忆（Memory） | Mirabase 保存的、关于某个人、项目或决定的一条简短陈述。它由提炼得到或直接写入，并保留来源。 |
| 记忆范围（Memory scope） | 记忆上的 `scope`：`agent`（只有该 Agent 和 Space 所有者能看到）、`project`（整个 Space 共享；写入需要 `memory:confirm`）或 `account`（只有那个人能看到）。`mira.memory.remember` 必须指定它。见 [MCP](../mcp.md#tools) 和[安全模型](../security-model.md)。 |
| `MEMORY.md` | `/.mirabase/memory/MEMORY.md`，每个 Space 自动生成的只读文件，为刚开始会话的 Agent 索引该 Space 中已确认的记忆。 |
| 合并（Merge） | 把分支应用到 main。最多 1,000 个路径的合并要么全部生效，要么全不生效；更大的分支只能由后台任务分块合并（见[核心概念](concepts.md)）。 |
| 指针（Pointer） | 上下文包中的一行条目：一句话加上路径或 Entry id 和版本，对应 Agent 可以按需读取的内容。 |
| 主体（Principal） | 执行操作的一方：一个人、一个 Agent 或一个最终用户。每个版本和记忆的变更都会记录它的主体。 |
| 提案（Proposal） | 等待审阅者批准后才会进入 main 的变更。 |
| 来源（Provenance） | 一条记忆或一个版本从哪里来：来源文本、主体和时间。 |
| 清除（Purge） | 把一个 Entry 从回收站中永久删除，无法撤销。只由这个 Entry 支持的记忆会一起删除，该文件以及它在 Space 各分支上的相同副本也一样。 |
| 重排（Rerank） | 由重排模型对检索到的片段做第二轮打分。可选。 |
| 回滚（Revert） | 把较早版本的内容写成一个新版本。历史会保留。 |
| 根 Key（Root key） | 一个主体的 Key：租户的第一个 `tenant_admin`（所有者）。它在租户创建时生成：由 `bootstrap` 生成，由入门环境为租户 `local` 生成，或保存在单机部署的 `.self-host/root-key.json` 中。它无所不能，包括签发 Key，所以绝不要交给 Agent。 |
| 搜索（Search） | `POST /v2/retrieval/search`。按相关度排序的片段，每个都带有文件、版本和偏移。 |
| 技能（Skill） | Space 中 `/.mirabase/skills/<name>/` 下的一个 `SKILL.md`。上下文包会按名称和描述把它提供给 Agent。 |
| 快照（Snapshot） | Space 文件树在某一时刻的只读副本。 |
| Space | 存放文件和记忆的容器，类似项目文件夹。一个租户有一个或多个 Space。Key 可以限定在部分 Space 内。 |
| 替身模型（Stand-in model） | `./scripts/setup-models.sh --provider stand-in`。这是入门环境中聊天模型的空闲替身（`examples/stub-model`），用于演示、示例和测试。它不是语言模型，所以不要用它处理你自己的文件。见 [Stub model](../../examples/stub-model/README.md)。 |
| 入门环境（Starter） | `compose.quickstart.yml` 部署：它运行引擎、PostgreSQL 和一个小型本地嵌入模型，用于试用 Mirabase 和开发；不适合存放真实数据。见[自部署](../self-hosting.md#starter)。 |
| 租户（Tenant） | 一次安装中，一个账户相互隔离的数据。隔离由数据库保证。 |
| 档位（Tier） | 上下文请求的搜索力度：`fast`（只做词法检索，不用嵌入或重排模型）、`standard`（默认：词法加稠密检索，再重排）或 `deep`（同 `standard`，候选数量加倍）。 |
| Token | 模型文本的计量单位。上下文包和记忆文件都按 token 计算大小。 |
| 工具集（Toolset） | 一组命名的 MCP 工具（`core`、`history`、`memory`、`ingest`、`answer`、`knowledge`）。`/mcp?toolsets=` 只列出指定的那些。见 [MCP](../mcp.md#toolsets)。 |
| 回收站（Trash） | 被删除的文件去的地方。清除之前都可以恢复：`GET /v2/entries?trashed=true` 列出回收站，`POST /v2/entries/{entry_id}/restore` 把条目放回原路径。 |
| 版本（Version） | Entry 内容的一个不可变状态。写入新内容会创建一个版本；写入完全相同的字节则返回已有的版本（`version_created: false`）。 |
| Webhook | 接收来自 Space 的已签名变更事件的 HTTPS 端点。 |
