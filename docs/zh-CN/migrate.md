# @mirabase/migrate

用一条命令把 Mem0、Zep、Graphiti、Letta、Hindsight、MemOS、LangGraph、LangMem、Supermemory、Cognee、ChatGPT、Claude，或 Markdown 目录和 Obsidian 库迁入 Mirabase：你的记忆、对话和文档，连同它们所属的用户、ID 和时间。

与 SDK 一同发布，版本号相同。Apache-2.0 许可。需要 Node.js 22 或更高版本。

英文版是权威参考，见 [integrations/migrate/README.md](../../integrations/migrate/README.md)。

## 30 秒上手

```sh
npx @mirabase/migrate <your export>            # 自动识别格式并打印导入计划，不发送任何数据
npx @mirabase/migrate <your export> --apply    # 导入到 MIRABASE_API_KEY 所属的账户
```

导出文件可以是 JSON 或 JSON Lines 文件、目录或 ZIP 压缩包，保持来源系统写出的原样即可。导入计划会说明识别到了什么格式、将写入多少条记忆、对话、文本和文件、写入哪个 Space、哪些内容被排除及原因，以及导入大约需要多长时间。在终端中不带 `--apply` 运行时，命令会在打印计划后询问 `Import N items now? [y/N]`。

执行 `--apply` 之前先设置 `MIRABASE_API_KEY`（使用 Mirabase Cloud 时，到[控制台创建密钥](https://console.mirabase.io)）。自部署的引擎还要设置 `MIRABASE_API_URL`（或传入 `--api-url`）。想跳过自动识别时，先写出来源名称（`npx @mirabase/migrate mem0 memories.json`）。

## 从 Mem0、Zep、Letta、Hindsight 等系统导出数据

导入读取的是你手上已有的文件，从不连接原服务，也不需要原服务的任何凭据。`pull mem0` 是一个独立的只读命令，它使用你自己放在 `MEM0_API_KEY` 里的 Mem0 密钥，先把完整列表保存到文件。`pull openwebui` 同样只读：它使用 `OPENWEBUI_API_KEY` 里的密钥，把你的 Open WebUI 账户的记忆和你自己创建的知识库文件保存到一个新文件夹；再把这个文件夹传给 `mirabase-migrate`，记忆会存为记忆，知识库文件会存到 `/imports/openwebui/<知识库>/` 下（PDF、Word 文档存为提取出的文本，文件名后加 `.txt`）。

| 来源 | 如何导出数据 | Mirabase 保留的内容 |
| --- | --- | --- |
| Mem0 Platform | `MEM0_API_KEY=… npx @mirabase/migrate pull mem0 --out mem0.jsonl`（每个用户、Agent、应用和运行，每一页） | 全部记忆，按用户、Agent、应用或运行归属，保留分类、元数据和日期 |
| Mem0 开源版 | 把 `m.get_all(filters={"user_id": "…"}, top_k=100000)` 的结果保存为 JSON，或导出向量库（[见下文](#migrate-from-mem0-to-mirabase)） | 同上，从记忆列表或原始的 Qdrant、pgvector、SQLite 行中读取 |
| Zep | 保存它的列表接口的响应（[见下文的循环](#migrate-from-zep-to-mirabase)） | 对话及其消息时间，仍然成立的事实存为记忆，文本片段存为文本 |
| Graphiti | 把三条 Cypher 查询的结果保存为 JSON Lines（[见下文](#migrate-from-graphiti-to-mirabase)） | 聊天片段按 group 各存为一段对话，当前事实存为记忆，文本片段存为文本 |
| Letta | `letta memory export --agent <id> --out <dir>`（记忆目录）、Agent 的 Cloud 备份目录，或 Agent 文件（`.af`） | 记忆文件连同目录和 frontmatter 存为文件，另有对话、作为记忆的归档段落，以及作为文件的附件 |
| Hindsight | `POST /v1/default/banks/<bank>/transfer/export`（bank 归档）和 `GET /v1/default/banks/<bank>/pages/export`（页面） | 每个文档的原文，会话存为对话，页面存为文件 |
| MemOS | MemCube 导出目录（`textual_memory.json`），或保存下来的 MemOS Cloud 响应 | 长期记忆和用户记忆、偏好和档案属性；事件、技能和工具笔记存为文本 |
| LangGraph、LangMem | 存储行，保存为 JSON Lines（[下文有 SQL 和 Python 两种方式](#migrate-from-langgraph-and-langmem-to-mirabase)） | 按内容存为记忆；档案等结构化的值存为 JSON 文件 |
| Supermemory | 保存下来的列表响应（[见下文的循环](#migrate-from-supermemory-to-mirabase)） | 当前记忆（静态记忆存为偏好），文档存为文本 |
| Cognee | 它的迁移导出写出的目录（Open Memory Protocol 或 COGX） | 记忆、存为对话的片段、当前事实、文档 |
| ChatGPT | Settings、Data controls、Export data：`.zip`、解压后的目录，或 `conversations.json`；把已保存记忆的列表粘贴成 `.txt` 文件 | 你最后看到的那条分支上的每段对话及其日期；自定义指令存为偏好 |
| Claude | Settings、Privacy、Export data：`.zip`、解压后的目录，或其中的 JSON 文件 | 每段对话的最新分支、附件中的文本、项目文档和指令、记忆 |
| Markdown 目录或 Obsidian 库 | 直接传入目录：`npx @mirabase/migrate markdown ~/Notes/MyVault`（写 `obsidian` 也可以，或省略来源名让命令自动识别）。如果一个目录里既有 `.obsidian/`，又有其他产品的导出（例如在 Obsidian 中打开的 Letta 记忆目录），请明确写出该来源（`letta`、`chatgpt`、`claude`）。 | 每个 `.md` 和 `.txt` 笔记都存为 `/imports/<folder>/` 下带版本的文件，保留 front matter；隐藏目录（`.obsidian/`、`.trash/`）会被跳过 |
| Claude Code | 项目目录（如 `./my-project`，其中的 `CLAUDE.md`、`CLAUDE.local.md` 和 `.claude/rules/`）以及它的自动记忆目录 `~/.claude/projects/<project>/memory`（[见下文](#migrate-from-claude-code-to-mirabase)） | 上述每个 Markdown 文件原样存为 `/imports/claude-code/<project>/` 下的文件；设置、凭据和会话记录从不读取 |
| 这台电脑上的所有编码 Agent | 不用导出：`npx @mirabase/migrate agents`（[见下文](#import-what-the-agents-on-your-computer-remember)） | 每句话存为一条记忆，相同的只存一次；较长的内容存为文件 |
| 其他任何系统 | [通用格式](#any-other-system)的 JSON Lines | 记忆、对话和文档 |

ChatGPT 和 Claude 的导出按其结构读取：读取器不认识的记录形状会在计划的 Left out（排除）中计数，绝不会靠猜测处理。账户文件（`user.json`、`users.json`、`login_history.json` 等）从不打开。

## 数据去向

- **每位终端用户一个 Space。** Mem0 和 Zep 按用户 id 归档数据，Hindsight 按 bank，Graphiti 按 group，Letta 按它的 Agent（`agent:<name>`）。导出中包含多个归属时，命令会请你选择：`--space-per-user` 为每个归属查找或创建一个 Space（`--space-prefix mem0:` 为它的外部 id 加上前缀；Space 的名称为 `<Source> <user>`），`--space <id>` 则有意把所有内容放进同一个 Space。每个 Space 都在第一次写入之前解析好：只要有一个 Space 无法使用，命令就会在发送任何数据之前停止。
- **没有用户归属的项**进入默认 Space；导入计划会统计它们的数量。`--owner <id>` 把它们归到某一位用户名下。
- **Letta Agent** 以 Agent 自己的名字命名，而不是文件里重新编号的 `agent-0`。同一条命令里出现两个同名 Agent 会使命令停止；请分别传入各个文件，并用 `--name <id>` 指定名称。
- **Claude Code 文件**存到 `/imports/claude-code/<project>/` 下。project 是项目目录的名称，或用 `--name <project>` 指定；单独指定记忆目录时必须带 `--name`。
- `--include-history`（Zep、Graphiti、Cognee）会导入来源标记为"已不再成立"的事实，每条存为一个带日期的文本，标题为 `Earlier fact (ended <date>)`，因此它们永远不会变成当前记忆。`--facts`（Hindsight）导入 Hindsight 提取出的事实，而不是原始文档。`--owner-from-tag user:`（Hindsight）把每个文档或事实归到它唯一一个带该前缀的标签的值之下。

## 随数据一起带过来的信息

每条记忆、文本、对话和文件都带有说明其来源的元数据。Mirabase 把它存在这一项的 Entry 上（记忆需要多发一次请求来写入；`--no-provenance` 会跳过），原始时间成为 Entry 的 `occurred_at`。

| 键 | 值 |
| --- | --- |
| `imported_from` | 来源：`mem0`、`zep`、`graphiti`、`letta`、`hindsight`、`chatgpt`、`claude`、`claude-code`、`openwebui`、`langgraph`、`memos`、`supermemory`、`cognee`、`markdown`、`agents`、`generic` |
| `source_id` | 这一项在来源中的 id |
| `source_owner` | 它在来源中归属的用户、Agent、bank 或 group |
| `source_agent`、`source_app`、`source_session` | 它所属的 Agent、应用，以及会话或运行 |
| `source_categories` | 它的分类或标签（最多 16 个） |
| `source_kind` | 它在来源中的类型：事实的关系、`synthesized`、`inferred`、记忆类型、`knowledge_file` |
| `source_created_at`、`source_updated_at` | 它在来源中的创建和更新时间 |
| `mem0_<key>`、`source_subject`、`source_object`、`source_url`、`source_knowledge_base`，… | 读取器认识的其他字段 |

超过 256 字节的值会被排除，每一项最多带 32 个值。`user_id` 之类的身份字段从不发送。列出某一次导入带进来的内容：

```sh
curl -sS -G "${MIRABASE_API_URL:-https://api.mirabase.io}/v2/entries" -H "Authorization: Bearer $MIRABASE_API_KEY" \
  --data-urlencode 'metadata={"imported_from":"mem0"}' --data-urlencode 'space_id=ext:mem0:nora' | jq '[.data[] | {id, title}]'
```

查询默认 Space 时省略 `space_id`。导入完成后，Mirabase 会从到达的对话和文档中提炼出自己的知识和记忆，提炼出的每条记忆都会引用它所依据的文件版本和原句。

## 再次运行

命令会在 `<first input>.mirabase-import.state` 中记录它写入过的内容（用 `--state <file>` 可指定其他文件；早期版本命名为 `<first input>.mirabase-import.json` 的记录仍然能被找到）。导出文件的通配符不会匹配到这份记录，输入里混入的记录文件也会被跳过。来源数据增加后，随时可以重新运行同一条命令：

- **新增的项**会被写入；已经写入的项会被跳过。
- **在来源中被编辑过的记忆**（在来源中有 id 的，例如 Mem0、Zep、Letta、Hindsight 和 Supermemory 提供的）会就地更正一次（`POST /v2/memories/<id>/correct`）。超过 2,000 个字符的记忆会改存为文本，原来的记忆被遗忘（可恢复）。
- **有新消息的对话**只写入新消息。如果它较早的消息发生了变化，这段对话会被排除并计数，绝不会重复发送。
- **内容发生变化的文本**会被排除并计数；**内容发生变化的文件**会写成同一路径的新版本。
- **没有 id 的行**按内容识别，因此调换顺序后重新导出的文件不会写入任何新内容。
- **同一项的两份副本**内容不同时（例如同时传入了较旧和较新的导出），只算一次：保留来源中最后修改的那份副本，与各个文件在命令中的先后顺序无关。

这份记录与它写入时所对应的 API 和放置位置绑定。把同一份导出连同同一份记录导入另一个账户、引擎或 Space 会被拒绝：请改用 `--state <another file>`。由 0.11.7 版本写出的记录会就地升级（保留一份副本，名为 `<file>.v1.bak`），其中的项仍算作已写入。每次写入还会发送一个 `Idempotency-Key`，服务会在 24 小时内遵守它。记录在每次写入之后追加，且只有你自己可读（权限 0600）。在 Windows 上，该文件改为继承所在文件夹的访问权限，因此请把它放在私有文件夹中。

## 大批量导入：限流、续传与 Ctrl-C

每一项是一次写入请求；每条记忆还要多一次请求来写入来源信息，导入计划会打印总数。对于 Mirabase Cloud，计划还会说明在免费套餐（每分钟 60 次写入）下需要多长时间；当导入量超过免费套餐每月 10,000 次写入的额度时，会说明命令将在额度用尽时干净地停下，并在你再次运行时继续。自部署的引擎有各自的限制。导入过程中，命令会：

- 等待限流或繁忙的 Space 恢复（`Rate limited. Waiting N s.`），并重试同一项，最多五次；
- 连接中断后，在 2 秒、8 秒和 30 秒后各重试一次，然后停止（`Cannot reach <api>.`）；
- 遇到密钥被拒绝、套餐未付费或每月额度用尽时立即停止；连续五项以相同方式失败时也会停止，而不是让剩下的每一项都失败一遍；
- 收到 Ctrl-C 时，先完成正在发送的那一项，打印汇总后退出。

中断的运行不会丢失任何内容：再次运行同一条命令即可继续。

## 凭据

对话和文本发送时会开启 `redact_secrets`，因此 Mirabase 会替换看起来像凭据的内容。记忆和文件按原样存储，所以看起来像凭据的记忆或文件（私钥、API 密钥或令牌、正文中写出的密码）不会被发送：计划会统计它们的数量并列出它们在来源中的 id（`--json` 会列出全部）。`--no-redact-secrets` 会原样发送全部内容。

## 核对与撤销

汇总会把读取的每条记录与它的处理结果逐一对账（下面是命令的原始输出，保持英文）：

```
Imported into Mirabase (https://api.mirabase.io)
  Read 4,731 · written 4,498 · updated 3 · already imported 0 · left out 219 · failed 11
  Spaces: ext:mem0:nora (2,240), ext:mem0:omar (2,258)
  Verified: 5 of 5 sampled memories and 5 of 5 sampled Entries read back from Mirabase.
  State: memories.json.mirabase-import.state. Run the same command again to continue, or after the source has grown.
  Undo: mirabase-migrate undo --state memories.json.mirabase-import.state
```

`Verified` 会从 Mirabase 读回本次运行中写入的最多五条记忆和五个 Entry 进行核对（`--no-verify` 跳过）。`mirabase-migrate undo --state <file>` 会列出这次导入写入的内容；加上 `--apply` 后，它会遗忘这次导入创建的记忆（可恢复），并把创建的 Entry 移入回收站。导入之前就已存在的记忆以及各个 Space 都保持原样。

## 退出码

| 代码 | 含义 |
| --- | --- |
| 0 | 完成 |
| 1 | 部分项失败，或运行提前停止；已写入的内容保留 |
| 2 | 用法、输入或目标端错误；没有发送任何数据 |
| 130 | 被中断 |

使用 `--json` 时，计划或报告以 JSON 打印，错误则打印为 `{"error":{"message":"…"}}`。

## 选项

```
mirabase-migrate [<source>] <path>... [--apply | --dry-run] [--yes]
    [--space <id> | --space-per-user] [--space-prefix <p>] [--owner <id>] [--name <id>]
    [--state <file>] [--api-url <url>] [--no-redact-secrets] [--no-provenance] [--no-verify]
    [--include-history] [--facts] [--bank <id>] [--owner-from-tag <prefix>] [--show <n>] [--json] [--version]
mirabase-migrate pull mem0 --out <file.jsonl> [--source-url <url>]
mirabase-migrate pull openwebui --out <folder> --source-url <url>
mirabase-migrate undo --state <file> [--apply]
mirabase-migrate agents [--text] [--count] [--json] [--decisions <file.json>] [--space <id>] [--apply] [--api-url <url>]
mirabase-migrate agents undo [--space <id>] [--apply] [--json] [--api-url <url>]
```

`--flag=value` 与 `--flag value` 写法等效。`--name <id>` 用来指定 Letta Agent 或 Claude Code 项目的名称。`--show <n>` 打印计划中的前 n 项。`--dry-run` 无论还给了什么选项，都不会写入，也不会询问；`--yes` 不经询问直接导入。

### PowerShell

用 `$env:MIRABASE_API_KEY = "<key>"` 设置密钥。PowerShell 不会展开 `*`，因此由命令自己在目录中匹配 `part-*.json`；带空格的路径要加引号（`".\My Export.zip"`）。

## 分步迁移

<a id="import-what-the-agents-on-your-computer-remember"></a>
### 导入这台电脑上的 Agent 记住的内容

`agents` 会找出这台电脑上各个编码 Agent 的记忆文件，把重复的内容合并，再导入你自己的 Space：

```sh
npx @mirabase/migrate agents
```

它在你的电脑上打开一个中文或英文页面，列出找到的内容和合并后的条数。去掉不想要的，按"导入"；改变主意时按"撤销"。按下"导入"之前不发送任何内容，也不需要密钥。没有设置 `MIRABASE_API_KEY` 时，要在终端里粘贴密钥，密钥不会显示，也不会保存。导入过程中可以关掉页面，但不要关掉终端。

页面只给你的浏览器用：它监听 `127.0.0.1`，要求一个只能用一次、只出现在打开地址里的代码，不从别处加载任何内容，也从不接触密钥。关掉页面、按 Ctrl-C，或 30 分钟不用，它就结束。

用于脚本，或者通过 SSH 连接的电脑，可以全部在终端里完成：

```sh
npx @mirabase/migrate agents --text         # 只查看，打印找到的内容
npx @mirabase/migrate agents --apply        # 导入到你自己的 Space
npx @mirabase/migrate agents undo --apply   # 撤销上一次导入
```

它读取 Claude Code（所有项目）、Codex、Cursor、Gemini CLI、Hermes、GitHub Copilot、OpenClaw、Qwen Code、Antigravity、Goose、opencode、Cline、Kiro 和 Windsurf 存在用户主目录里的记忆文件和指令文件。它只打开固定清单上的路径，从不打开对话、设置、数据库或登录文件，也从不修改 Agent 的文件。项目仓库里的规则不在此列，要导入它们，请[指定那个项目](#migrate-from-claude-code-to-mirabase)。

- **相同的话只存一条。** 大小写和 Markdown 标记不同也算相同，但选项、路径、单位和代码里的名称区分大小写。换一种说法或换一种语言的同一件事，仍是两条记忆。
- **两个 Agent 说法不同时会问你。** 一处写"30 seconds"，另一处写"60 seconds"，其余相同：选定之前两条都不导入。用别的话表达的矛盾不会被发现。
- **看起来像密码或密钥的内容不会导入。** 你会看到文件和行号，看不到内容。没有哪种规则能找出所有密码，导入前请自己看一遍。
- **只进你自己的 Space。** 默认 Space 没有其他人能读时，就导入到那里；否则由你选择，在终端里用 `--space <id>` 指定。

可以随时再次运行，它只发送新增的内容。你在 Mirabase 里改过的内容不会被覆盖，在 Mirabase 里遗忘的内容不会回来。`agents undo` 列出上一次导入，加上 `--apply` 后移走那次创建的内容（可恢复），你之后改过的保持不变。`--count`、`--json` 和 `--decisions` 的说明见[英文版](../../integrations/migrate/README.md#import-what-the-agents-on-your-computer-remember)。

目前只用虚构的文件试过这 14 个 Agent；Windows 上的路径还没有在真实的 Windows 电脑上试过。

<a id="migrate-from-mem0-to-mirabase"></a>
### 从 Mem0 迁移到 Mirabase

Mem0 Platform：`pull mem0` 用你自己的密钥保存每个用户、Agent、应用和运行的全部记忆，每一页都不漏。开源库则使用记忆列表，或导出向量库：

```sh
# Qdrant：只要响应里有 next_page_offset，就带上 "offset": <next_page_offset> 重复请求
curl -sS -X POST http://localhost:6333/collections/mem0/points/scroll -H 'Content-Type: application/json' \
  -d '{"limit": 10000, "with_payload": true, "with_vector": false}' > mem0-qdrant.json

# pgvector：每行一条记录
psql "$DATABASE_URL" -At -c "SELECT json_build_object('id', id, 'payload', payload) FROM mem0" > mem0-rows.jsonl
```

不是最后一页的 Qdrant 页（设置了 `next_page_offset`）会被报告，因此缺页能被发现。

```sh
MEM0_API_KEY=… npx @mirabase/migrate pull mem0 --out mem0.jsonl && npx @mirabase/migrate mem0 mem0.jsonl --space-per-user
```

<a id="migrate-from-zep-to-mirabase"></a>
### 从 Zep 迁移到 Mirabase

```sh
BASE=https://api.getzep.com/api/v2; AUTH="Authorization: Api-Key $ZEP_API_KEY"
curl -sS "$BASE/users-ordered?pageNumber=1&pageSize=100" -H "$AUTH" > users.json
curl -sS "$BASE/threads?page_number=1&page_size=100" -H "$AUTH" > threads.json
# 对每个线程：每次把 cursor 增加 limit，直到达到 total_count。响应里不含它所属线程的 id，需要自己补上。
curl -sS "$BASE/threads/<thread id>/messages?limit=1000&cursor=0" -H "$AUTH" \
  | jq --arg id "<thread id>" '. + {thread_id: $id}' > thread-<thread id>-0.json
# 对每个用户：把最后一个 uuid 作为 uuid_cursor 传入，直到返回的条数少于 limit。边（edge）里不含它所属用户的 id，需要自己补上。
curl -sS -X POST "$BASE/graph/edge/user/<user id>" -H "$AUTH" -H 'Content-Type: application/json' -d '{"limit": 100}' \
  | jq --arg id "<user id>" '{user_id: $id, edges: .}' > edges-<user id>-0.json
npx @mirabase/migrate zep users.json threads.json thread-*.json edges-*.json --space-per-user
```

把所有文件放在同一条命令中传入。同一个线程的多页会合并为一段对话；如果某个线程各页的消息总数少于它的 `total_count`，会被报告。消息页会指明它的用户；事实归到文件所指明的用户名下（上面的 `user_id`，或者当页面按原样保存时，使用 `edges-<user id>-<n>` 这样的文件名）。对于 v4 的各页，users、threads 和 graphs 页会为只带有 `user_uuid`、`thread_uuid` 或 `graph_uuid` 的行指明所有者。边列表不带页码标记，所以请确认最后一页返回的条数少于 `limit`。

<a id="migrate-from-graphiti-to-mirabase"></a>
### 从 Graphiti 迁移到 Mirabase

对图数据库逐条运行下面的查询（用 `cypher-shell`、驱动程序或 `apoc.export.json.query`），把结果行保存为 JSON Lines，每行一个对象：

```cypher
// 片段（Episodes）
MATCH (e:Episodic) RETURN e.uuid AS uuid, e.name AS name, e.group_id AS group_id, e.source AS source,
  e.source_description AS source_description, e.content AS content,
  toString(e.valid_at) AS valid_at, toString(e.created_at) AS created_at;

// 事实（Facts）
MATCH (s:Entity)-[e:RELATES_TO]->(t:Entity) RETURN e.uuid AS uuid, e.name AS name, e.group_id AS group_id,
  e.fact AS fact, s.uuid AS source_node_uuid, t.uuid AS target_node_uuid, e.episodes AS episodes,
  toString(e.created_at) AS created_at, toString(e.valid_at) AS valid_at,
  toString(e.invalid_at) AS invalid_at, toString(e.expired_at) AS expired_at;

// 实体（Entities，可选：用来说明每条事实两端的名称）
MATCH (n:Entity) RETURN n.uuid AS uuid, n.name AS name, n.group_id AS group_id, n.summary AS summary, labels(n) AS labels;
```

```sh
npx @mirabase/migrate graphiti episodes.jsonl facts.jsonl entities.jsonl --space-per-user
```

查询逐个写出属性名；嵌入向量不包含在内。

<a id="migrate-from-letta-to-mirabase"></a>
### 从 Letta 迁移到 Mirabase

```sh
letta memory export --agent <agent id> --out ./memory
npx @mirabase/migrate letta ./memory --name <agent name>
```

从 Agent 的 Export 菜单导出的 Agent 文件（`.af`）包含它的记忆块、对话和附件；Cloud 备份目录（含 `manifest.json` 和 `agent.json`）包含它的记忆目录和消息。

<a id="migrate-from-hindsight-to-mirabase"></a>
### 从 Hindsight 迁移到 Mirabase

```sh
curl -sS -X POST "$HINDSIGHT_URL/v1/default/banks/<bank>/transfer/export?include_data=true"   # 返回 operation_id
curl -sS "$HINDSIGHT_URL/v1/default/banks/<bank>/operations/<operation id>"                 # 完成后返回 download_url
curl -sS "$HINDSIGHT_URL/v1/default/banks/<bank>/pages/export" > pages.json
npx @mirabase/migrate hindsight bank.zip pages.json
```

写入任何内容之前，会先对照清单（manifest）检查归档，并且就地读取，从不解压。只会打开 `manifest.json`、`documents/*.json` 和会话表；配置、指令（directives）、webhook 和历史只计数，从不执行。与归档一起传入的页面归到该归档的 bank 名下；单独传入页面时，用 `--bank <bank>` 指定 bank。如果某个会话丢弃或过期了它保存的对话轮次，则保留它已保存的文档，以及此后的轮次。

<a id="migrate-from-langgraph-and-langmem-to-mirabase"></a>
### 从 LangGraph 和 LangMem 迁移到 Mirabase

```sh
# PostgresStore：每行一条记录
psql "$DATABASE_URL" -At -c "SELECT json_build_object('prefix', prefix, 'key', key, 'value', value,
  'created_at', created_at, 'updated_at', updated_at, 'expires_at', expires_at) FROM store" > store.jsonl
```

```python
import json
from langgraph.store.postgres import PostgresStore  # 或你的应用所用的存储

with PostgresStore.from_conn_string(DB_URI) as store, open("store.jsonl", "w") as out:
    offset = 0
    while items := store.search((), limit=100, offset=offset):
        for item in items:
            out.write(json.dumps({"namespace": list(item.namespace), "key": item.key, "value": item.value,
                                  "created_at": item.created_at.isoformat(), "updated_at": item.updated_at.isoformat()}) + "\n")
        offset += len(items)
```

一条记忆的所有者是命名空间中 `memories` 之后的那个标签（否则取最后一个标签）。已过期的行会被排除。`langmem` 指的是同一个读取器；保存下来的存储搜索响应（`{"items": [...]}`）与 JSON Lines 一样可用。

```sh
npx @mirabase/migrate langgraph store.jsonl --space-per-user
npx @mirabase/migrate langmem store.jsonl --space-per-user   # 同一个读取器
```

<a id="migrate-from-memos-to-mirabase"></a>
### 从 MemOS 迁移到 Mirabase

传入 MemCube 导出目录（其中的 `textual_memory.json`，树形记忆或偏好记忆），或保存下来的 MemOS Cloud `get/memory` 响应。该接口每个 `page` 返回每种类型最多 `size` 行（默认 10，最多 50）：请保存每一页，逐页增加 `page` 直到达到 `pages`，然后一起传入。不是最后一页的页面会被报告。

```sh
npx @mirabase/migrate memos ./mem_cube           # 或：memos memos-page-*.json
```

<a id="migrate-from-supermemory-to-mirabase"></a>
### 从 Supermemory 迁移到 Mirabase

```sh
curl -sS -X POST "https://api.supermemory.ai/ns/<namespace>/list/memories?limit=100" \
  -H "Authorization: Bearer $SUPERMEMORY_API_KEY" -H 'Content-Type: application/json' -d '{}' > memories-1.json
# 带上 &cursor=<pagination.nextCursor> 重复请求，直到响应里不再有它；列出文档时用 -d '{"include":{"content":true}}'
npx @mirabase/migrate supermemory memories-*.json documents-*.json --owner <namespace>
```

时间取自每一项的 `system` 字段，扁平的 `metadata` 会以 `supermemory_<key>` 的形式带过来。保存下来的 v3 文档列表（`POST /v3/documents/list`，它把列表命名为 `memories`）按文档读取。

<a id="migrate-from-cognee-to-mirabase"></a>
### 从 Cognee 迁移到 Mirabase

传入它的迁移导出写出的目录或 ZIP：COGX 包或 Open Memory Protocol。每条记忆只导入当前的修订版本；Cognee 的图只计数，由 Mirabase 自己推导。

```sh
npx @mirabase/migrate cognee ./cognee-export
```

<a id="migrate-from-claude-code-to-mirabase"></a>
### 从 Claude Code 迁移到 Mirabase

你已经为 Claude Code 写下的内容（`CLAUDE.md` 文件和自动记忆）会变成 Space 里的文件，你使用的每个 Agent 都能读取。指定项目目录和它的自动记忆目录：

```sh
npx @mirabase/migrate claude-code ./my-project ~/.claude/projects/<project>/memory
```

不带 `--apply` 时，它会打印找到了多少个指令文件、规则和记忆文件，不发送任何数据。

| 项目目录中 | 写入为 |
| --- | --- |
| `CLAUDE.md` 或 `.claude/CLAUDE.md` | `/imports/claude-code/<project>/CLAUDE.md` |
| `AGENTS.md`，仅当没有 `CLAUDE.md` 时（此时 Claude Code 会读取它） | `/imports/claude-code/<project>/AGENTS.md` |
| `CLAUDE.local.md` | `/imports/claude-code/<project>/CLAUDE.local.md` |
| `.claude/rules/**/*.md` | `/imports/claude-code/<project>/rules/<path>.md` |
| 记忆目录中：`MEMORY.md` 和每条记忆各一个文件 | `/imports/claude-code/<project>/memory/<name>.md` |

- **文件原样写入**，包括规则里的 `paths:` 等 front matter。
- **只打开这些路径。** 不会遍历项目目录，因此再大的仓库也没有开销（要像示例那样写出来源名：自动识别会先列出整个目录）。`settings.json`、凭据和会话记录（`*.jsonl`）会计入 "Settings, not data (never opened)"（设置而非数据，从不打开）并且从不读取。`.claude` 里的其余内容（commands、agents、skills）以及不是 Markdown 的文件，会计入"排除"。
- **符号链接只在你指定的目录内部才会被跟随，** 并且只跟随指向 Markdown 文件的链接：指向 `docs/shared.md` 的共享规则，或指向 `AGENTS.md` 的 `CLAUDE.md`，都会被读取。离开该目录、指向不存在的位置、形成循环或指向其他东西的链接，会列在 "Left out" 下，从不读取。指向项目目录本身，或指向规则目录上层目录的链接也一样，因为那会读取其下的所有内容。
- **不会跟随 `@path` 导入。** Claude Code 在加载文件时会展开它们；这里会在一条备注里列出每个文件的导入项，方便你有意识地把那些文件加进来。
- **同一路径对应两个文件时，命令会在发送任何数据之前停止。** `CLAUDE.md` 和 `.claude/CLAUDE.md` 都会变成 `CLAUDE.md`；提示信息会指出这两个文件，由你移走其中一个。
- **项目（project）** 是项目目录的名称，或 `--name <project>`。记忆目录名为 `memory`；它的上级目录以编码后的路径（`-home-me-my-project`）表示项目，无法可靠地解码，因此单独指定记忆目录时需要 `--name`。
- **根部有 `CLAUDE.md`、`CLAUDE.local.md`、`AGENTS.md` 或 `.claude` 的目录就是项目目录，** 即使它同时还有 `MEMORY.md`。有 `MEMORY.md`（或名为 `memory`）且没有上述任何一项的目录是记忆目录。
- **记忆目录需要写明来源名。** 项目目录在根部有 `CLAUDE.md`、`CLAUDE.local.md`、`.claude/CLAUDE.md` 或 `.claude/rules/` 中的某条规则时，可以被自动识别（只含设置的 `.claude`，或单独一个 `AGENTS.md`，都不够：请写明 `claude-code`）。记忆目录看起来像 Letta 的记忆目录，所以要写 `claude-code`。根部有 `CLAUDE.md` 的笔记目录也会被识别为项目，只读取它的 `CLAUDE.md`、规则和记忆：要导入其中所有 Markdown 文件，请写明 `markdown`。
- 用户级文件（`~/.claude/CLAUDE.md`、`~/.claude/rules/`）由 [`agents`](#import-what-the-agents-on-your-computer-remember) 读取，这个来源不读取。

<a id="any-other-system"></a>
## 其他系统

每行写一个 JSON 对象，类型可以任意混用：

```json
{"role": "user", "content": "Move my lesson to Thursday.", "session_id": "lessons", "user_id": "amara", "timestamp": "2026-08-01T09:00:00Z"}
{"text": "Amara plays the cello", "user_id": "amara", "kind": "preference", "tags": ["music"], "created_at": "2026-07-01T00:00:00Z"}
{"type": "document", "title": "Practice plan", "text": "Scales for ten minutes, then the Bach prelude.", "user_id": "amara"}
```

```sh
npx @mirabase/migrate generic export.jsonl
```

消息行按每位用户和 `session_id` 各合并为一段对话；记忆行（`text`、`memory` 或 `content`，可选的 `id`、取值为 `preference`、`decision` 或 `progress` 的 `kind`、`tags`、`created_at`、`metadata`）成为记忆，长度超过 2,000 个字符时成为文本；`document` 行成为文本。目录会变成文件：每个 `.md` 和 `.txt` 都存到 `/imports/<folder>/` 下，跳过 `.obsidian/` 和 `.trash/` 等以点开头的隐藏目录。

## 检查导入结果

普通搜索返回的是文件、文本和对话的段落；记忆需要明确要求才会返回。使用 `--space-per-user` 时，传入 `space_id=ext:<prefix><user>`：

```sh
API="${MIRABASE_API_URL:-https://api.mirabase.io}"
curl -sS "$API/v2/memories?space_id=ext:mem0:nora&limit=5" -H "Authorization: Bearer $MIRABASE_API_KEY" | jq '[.data[].text]'
curl -sS "$API/v2/retrieval/search" -H "Authorization: Bearer $MIRABASE_API_KEY" -H 'Content-Type: application/json' \
  -d '{"query": "what does the user prefer?", "include": ["memory"], "space_ids": ["ext:mem0:nora"]}' | jq '.data[].text'
```

`POST /v2/retrieval/context` 会构建 Agent 执行任务时收到的上下文，它不用明确要求就会包含记忆。

## 在代码中使用

```ts
import { applyPlan, expandInputs, planInputs, StateLog, summarize } from "@mirabase/migrate";
import { Mirabase } from "@mirabase/sdk";

const plan = planInputs("zep", expandInputs(["thread.json"]));
console.log(summarize(plan));                                   // 不发送任何数据
const state = StateLog.open("thread.json.mirabase-import.state", {
  source: "zep",
  destination: { api: "https://api.mirabase.io", placement: "default" },
});
await applyPlan(new Mirabase({ maxRetries: 5 }), plan, { state, verify: true });
```

导出的接口有 `detectSource`、`planInputs`、每个来源各自的规划函数（`planMem0`、`planZep` 等）、`applyPlan`、`undoImport`、`pullMem0` 和 `pullOpenwebui`。`agents` 包含从这台电脑导入所用的各个部分：`scan`、`review`、`settle`、`toPlan`、`runImport`、`undoLast` 和 `findSpace`。

## 从源码仓库运行

```sh
pnpm --dir integrations --filter @mirabase/migrate build
node integrations/migrate/dist/cli.js <export>
pnpm --dir integrations --filter @mirabase/migrate test
```

每个来源都有与其导出格式一致的测试数据（fixtures），内容全部是虚构的，因此仓库里没有任何个人数据。测试会针对本地 API 运行 `--apply`、重复运行、限流、撤销和 `pull mem0`。
