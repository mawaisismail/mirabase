---
site: quickstart
description: "用四步完成首次调用：写入一个文件，检索到它，获取引用该文件的回答，再用一条命令通过 MCP 连接 Agent。每一步提供 TypeScript、Python 和 curl 示例以及预期响应。"
---

# 5 分钟快速开始

<a id="choose"></a>
## 选择使用方式

只想用 API Key 调用、不运维服务器，选托管版；数据必须留在自己的机器上，选自部署。两种方式的 API、SDK 和 MCP 工具相同，只有安装方式和连接地址不同。

<!-- diagram: 托管版与自部署的步骤 -->
```mermaid
flowchart TB
  subgraph hosted["托管版 · Mirabase Cloud"]
    direction TB
    hosted_0["在 console.mirabase.io 登录"]
    hosted_1["创建 API Key"]
    hosted_2_0["npm i @mirabase/sdk"]:::code
    hosted_2_1["pip install mirabase"]:::code
    hosted_3["https://api.mirabase.io"]:::code
    hosted_0 --> hosted_1
    hosted_1 --> hosted_2_0
    hosted_1 --> hosted_2_1
    hosted_2_0 --> hosted_3
    hosted_2_1 --> hosted_3
  end
  subgraph self_hosted["自部署 · 开源引擎"]
    direction TB
    self_hosted_0_0["curl …/install.sh | sh"]:::code
    self_hosted_0_1["docker compose … up"]:::code
    self_hosted_1["在本机签发 Agent Key"]
    self_hosted_2_0["npm i @mirabase/sdk"]:::code
    self_hosted_2_1["pip install mirabase"]:::code
    self_hosted_3["MIRABASE_API_URL=http://127.0.0.1:4010"]:::code
    self_hosted_0_0 --> self_hosted_1
    self_hosted_0_1 --> self_hosted_1
    self_hosted_1 --> self_hosted_2_0
    self_hosted_1 --> self_hosted_2_1
    self_hosted_2_0 --> self_hosted_3
    self_hosted_2_1 --> self_hosted_3
  end
  classDef code font-family:monospace
```

<!-- table: 使用方式; nowrap=0,2; break=1 -->
| 方式 | 安装 | 连接地址 | 适合 |
| --- | --- | --- | --- |
| 托管版 · SDK | `npm install @mirabase/sdk` 或 `pip install mirabase` | `https://api.mirabase.io` | 在应用代码中调用，不运维服务器 |
| 托管版 · MCP | `npx @mirabase/mcp install` | `https://api.mirabase.io/mcp` | 在 Claude Code、Codex、Cursor 等 Agent 中使用 |
| 自部署 · 安装脚本 | `curl -fsSL https://raw.githubusercontent.com/mirabase/mirabase/main/scripts/install.sh \| sh` | `http://127.0.0.1:4010` | 数据留在本机；需要 Docker |
| 自部署 · 容器镜像 | 在克隆的仓库中运行 `docker compose -f compose.quickstart.yml up -d --wait` | `http://127.0.0.1:4010` | 在一台机器上从克隆的仓库试用，例如修改代码 |
| 自部署 · 服务器或集群 | 单台服务器上的 Docker Compose、Helm Chart 或 AWS 模板 | 你的服务器地址 | 存放真实数据的部署，见 [部署方式](self-hosting-overview.md#deploy) |
| 两者通用 · CLI | `brew tap mirabase/tap && brew trust --tap mirabase/tap && brew install mirabase/tap/mirabase` 或 `npm install -g @mirabase/cli` | `MIRABASE_API_URL` | 在终端中读取、同步文件；默认连接托管版 |

<!-- switch:hosted -->
**托管版（Mirabase Cloud）**

1. 在 [控制台](https://console.mirabase.io) 用 GitHub 或邮箱验证码登录，创建 API Key，存入 `MIRABASE_API_KEY`。
2. 安装 SDK 或连接 MCP。默认地址就是托管版，无需设置。

<!-- switch:self-hosted -->
**自部署**

1. 用安装脚本或容器镜像启动引擎，见 [用 Mirabase 自部署 Agent 记忆](self-hosting-overview.md#start)。
2. 设置 `MIRABASE_API_URL`，并为每个 Agent 签发专用 Key，不使用根 Key。见 [让客户端连接你的服务器](self-hosting-overview.md#clients)。
3. SDK、CLI 和 MCP 的用法不变。在本页的 curl 示例中，把 `https://api.mirabase.io` 换成你的地址；SDK 读取 `MIRABASE_API_URL`。

<!-- /switch -->

下面第 1 到第 4 步的示例使用托管版地址。某一步在自部署时不同的地方，会出现这个切换。

<!-- site:agent-prompts -->

<a id="before"></a>
## 准备工作

<!-- switch:hosted -->
**托管版（Mirabase Cloud）**

**创建账户和 API Key。** 打开 [控制台](https://console.mirabase.io)，登录并接受条款，然后在 Agent 页用「新建 API Key」创建一个 Key。控制台仅显示一次密钥明文，需要立即保存。首次登录会自动创建你的账户和默认 Space。控制台可以查看文件和记忆、管理 Key 和访问权限，但控制台会话不能写入文件：写入文件请用 API Key，通过 SDK、CLI、MCP 或 REST API。

> [!NOTE]
> 注册为自助开通：使用 GitHub 或发到邮箱的一次性验证码登录后，账户当场开通，使用 `free` 套餐（1 GiB 存储，每月 1 万次写入和 1,000 万模型 token，读请求每分钟 300 次、写请求每分钟 60 次，均为整个账户合计）。无需审批。注册受容量限制：每日新账户配额用尽或注册暂时关闭时，无法创建新账户，控制台会显示原因。

<!-- switch:self-hosted -->
**自部署**

**启动引擎并载入地址和 Key。** 在克隆的仓库中启动入门环境，然后把 `MIRABASE_API_URL` 和 `MIRABASE_API_KEY` 载入当前终端。首次启动会创建名为 `local` 的租户、一个默认 Space 和一个根 Key。

<!-- code: 启动入门环境并载入地址和 Key -->
```bash
git clone --branch v0.12.0 --depth 1 https://github.com/mirabase/mirabase.git && cd mirabase
docker compose -f compose.quickstart.yml up -d --wait
eval "$(docker compose -f compose.quickstart.yml exec -T engine node dist/starter/main.js env)"
```

> [!NOTE]
> 自部署的引擎没有注册流程，也没有套餐：除非自行设置，否则不限制存储和每月写入次数。`eval` 一行载入的是根 Key，它可以执行任何操作，包括签发 Key，只应留在你自己的终端里。见 [Limits](../configuration.md#limits)。

<!-- /switch -->

1. **安装 SDK**，或直接使用 curl。TypeScript SDK 需要 Node.js 20.3 或更新版本，只提供 ES 模块：把各步的示例依次存入 `quickstart.mjs`，用 `node quickstart.mjs` 运行。Python SDK 需要 Python 3.11 或更新版本。
2. **设置 Key 并确认身份。** 把 Key 存入环境变量 `MIRABASE_API_KEY`，然后调用 `GET /v2/whoami`。

<!-- code: 安装 SDK -->

```ts
npm install @mirabase/sdk
```

```python
# Debian、Ubuntu 和 Homebrew 的 Python 不允许在虚拟环境之外用 pip 安装（PEP 668），先建一个虚拟环境。
python3 -m venv .venv && . .venv/bin/activate
pip install mirabase
```

```bash title="curl"
# 无需安装。curl 示例需要 bash 或 zsh：$'…' 会把 \n 转换为换行符。
```

<!-- code: 设置 Key 并确认身份 -->

```bash title="curl"
export MIRABASE_API_KEY="mb_live_..."

curl https://api.mirabase.io/v2/whoami \
  -H "Authorization: Bearer $MIRABASE_API_KEY"
```

```ts
import { Mirabase } from "@mirabase/sdk";

// Reads the MIRABASE_API_KEY environment variable.
const mb = new Mirabase();

const me = await mb.whoami();
console.log(me.effective_capabilities);
```

```python
from mirabase import Mirabase

# Reads the MIRABASE_API_KEY environment variable.
mb = Mirabase()

me = mb.whoami()
print(me["effective_capabilities"])
```

`effective_capabilities` 列出这个 Key 实际可用的能力，即主体和 Key 共同具备的部分。在控制台创建的 Key 默认具备下面六项。第 3 步的回答需要 `knowledge:read` 和 `knowledge:answer`。收窄 Key 的方法见 [认证与 API Key](https://mirabase.io/zh/developers/authentication)。

<!-- code: 身份响应 -->

```json
{
  "tenant_id": "<tenant_id>",
  "principal": {
    "id": "prn_2f8a6c10e4b93d71",
    "kind": "human",
    "roles": [
      "tenant_admin"
    ],
    "capabilities": [
      "knowledge:read",
      "knowledge:answer",
      "knowledge:write",
      "knowledge:manage",
      "memory:candidate",
      "memory:confirm"
    ],
    "created_at": "2026-11-26T08:00:00.000Z"
  },
  "key": {
    "id": "key_6d1b8e32a5c94f07",
    "prefix": "mb_live_...",
    "capabilities": [
      "knowledge:read",
      "knowledge:answer",
      "knowledge:write",
      "knowledge:manage",
      "memory:candidate",
      "memory:confirm"
    ]
  },
  "effective_capabilities": [
    "knowledge:read",
    "knowledge:answer",
    "knowledge:write",
    "knowledge:manage",
    "memory:candidate",
    "memory:confirm"
  ]
}
```

> [!NOTE]
> 只需要记忆的写入和检索时，可以先看 [记忆快速开始](https://mirabase.io/zh/developers/memory-quickstart)：三次 HTTP 调用，无需安装 SDK。

<a id="write-file"></a>
## 第 1 步：写入文件

`PUT /v2/spaces/{space_id}/files` 的请求体就是文件内容，无需预先创建上级目录。`default` 表示你的默认 Space（Key 只限定一个 Space 时，`default` 就是那个 Space）。响应返回时写入已提交，立即可读。示例让响应最多等待 10 秒，直到文件完成索引，后两步即可使用它；等待超时不是错误，写入照常提交。

<!-- code: 写入 /notes/launch.md -->

```bash title="curl"
# Prefer: wait=10 holds the response for up to 10 seconds, until the file is indexed.
curl -s -X PUT "https://api.mirabase.io/v2/spaces/default/files?path=/notes/launch.md" \
  -H "Authorization: Bearer $MIRABASE_API_KEY" \
  -H "Content-Type: text/markdown" \
  -H "Prefer: wait=10" \
  --data-binary $'The launch is on March 14.\nTina owns the checklist.\n'
```

```ts
// waitSeconds holds the response for up to 10 seconds, until the file is indexed.
const written = await mb.files.write("/notes/launch.md", "The launch is on March 14.\nTina owns the checklist.\n", {
  contentType: "text/markdown",
  waitSeconds: 10,
});
console.log(written.version_id, written.entry.knowledge.state);
```

```python
# wait_seconds holds the response for up to 10 seconds, until the file is indexed.
written = mb.files.write(
    "/notes/launch.md",
    "The launch is on March 14.\nTina owns the checklist.\n",
    content_type="text/markdown",
    wait_seconds=10,
)
print(written["version_id"], written["entry"]["knowledge"]["state"])
```

<!-- code: 写入响应（节选） -->

```json
{
  "version_id": "ver_eba2c457e8456f97",
  "entry": {
    "id": "ent_cecf61d9d54a1dbb",
    "space_id": "col_91f8c425c93c2f99",
    "title": "launch.md",
    "latest_version_id": "ver_eba2c457e8456f97",
    "source_type": "file",
    "file": {
      "path": "/notes/launch.md",
      "size": 52,
      "media_type": "text/markdown",
      "etag": "\"ver_eba2c457e8456f97\"",
      "modified_at": "2026-11-26T08:30:00.000Z"
    },
    "knowledge": {
      "state": "indexed"
    }
  },
  "version_created": true
}
```

- `entry.id`：这个文件的稳定身份，改名和移动都不变。
- `version_id`：这次写入产生的不可变版本。引用、对比和回滚都指向版本。
- `entry.knowledge.state`：`indexed` 表示处理完成。若为 `searchable`，按词检索已经能找到这段文本，按语义检索稍后可用，进度见 [处理进度](https://mirabase.io/zh/developers/processing)。

<a id="search"></a>
## 第 2 步：检索文件

`POST /v2/retrieval/search` 用自然语言或关键词检索，返回按相关度排序的段落。每条命中都带有来源 Entry、版本和路径。未指定 Space 时，检索范围是这个 Key 可读的所有 Space。

<!-- code: 检索 -->

```bash title="curl"
curl -s -X POST https://api.mirabase.io/v2/retrieval/search \
  -H "Authorization: Bearer $MIRABASE_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"query": "launch date"}'
```

```ts
const hits = await mb.search("launch date");
for (const hit of hits) console.log(hit.path, hit.score, hit.text);
```

```python
hits = mb.search("launch date")
for hit in hits:
    print(hit.get("path"), hit["score"], hit["text"])
```

<!-- code: 检索响应 -->

```json
{
  "data": [
    {
      "entry_id": "ent_cecf61d9d54a1dbb",
      "version_id": "ver_eba2c457e8456f97",
      "space_id": "col_91f8c425c93c2f99",
      "title": "launch.md",
      "text": "The launch is on March 14.\nTina owns the checklist.\n",
      "score": 0.71,
      "citation_id": "c1",
      "source_type": "file",
      "path": "/notes/launch.md",
      "modified_at": "2026-11-26T08:30:00.000Z"
    }
  ],
  "trace_id": "trc_5d0c1e7a92b34f68",
  "partial": false
}
```

`score` 只能在同一次响应内比较。`partial` 为 `true` 表示结果可能不完整。更多参数见 [检索](https://mirabase.io/zh/developers/retrieval#search)。

<a id="answer"></a>
## 第 3 步：获取带引用的回答

`POST /v2/retrieval/answer` 从文件、知识和记忆中选取证据，由模型生成回答，并在正文里用 `[cN]` 标注引用。每条引用指向一个 Entry 的具体版本：这里的 `version_id` 就是第 1 步写入的版本。证据不足时返回 `status: "abstained"` 和 `reason`，而不生成回答。

<!-- code: 带引用回答 -->

```bash title="curl"
curl -s -X POST https://api.mirabase.io/v2/retrieval/answer \
  -H "Authorization: Bearer $MIRABASE_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"question": "When is the launch, and who owns the checklist?"}'
```

```ts
const reply = await mb.answer("When is the launch, and who owns the checklist?");
if (reply.status === "answered") console.log(reply.answer, reply.citations);
else console.log("abstained:", reply.reason);
```

```python
reply = mb.answer("When is the launch, and who owns the checklist?")
if reply["status"] == "answered":
    print(reply["answer"], reply["citations"])
else:
    print("abstained:", reply.get("reason"))
```

<!-- code: 回答响应（节选） -->

```json
{
  "status": "answered",
  "answer": "- **Launch date:** March 14 [c1]\n- **Checklist owner:** Tina [c1]",
  "citations": [
    {
      "citation_id": "c1",
      "entry_id": "ent_cecf61d9d54a1dbb",
      "version_id": "ver_eba2c457e8456f97",
      "space_id": "col_91f8c425c93c2f99",
      "path": "/notes/launch.md",
      "modified_at": "2026-11-26T08:30:00.000Z",
      "title": "launch.md",
      "source": "knowledge",
      "text": "The launch is on March 14.\nTina owns the checklist.\n"
    }
  ],
  "evidence_count": 1,
  "pack_id": "trc_b67b4d4494102309",
  "partial": false
}
```

`answer` 是 Markdown 文本，可能包含列表和粗体。展示给用户时按 Markdown 渲染；只需要纯文本时，请自行去除格式标记。措辞由模型生成，每次请求可能不同。

<!-- switch:hosted -->
**托管版（Mirabase Cloud）**

> [!NOTE]
> 这一步需要 `knowledge:answer` 能力，否则返回 403 `forbidden`。回答会调用模型，计入套餐的每月模型用量；额度用尽时返回 429 `quota_exceeded`。用 `GET /v2/usage` 查看剩余额度，见 [限流与限额](https://mirabase.io/zh/developers/conventions#rate-limits)。如果由你自己的模型生成回答，改用 [上下文](https://mirabase.io/zh/developers/retrieval#context) 获取证据。

<!-- switch:self-hosted -->
**自部署**

> [!NOTE]
> 这一步需要语言模型，入门环境不预设任何模型：连接模型之前，请求返回 503 `answer_not_configured`。导出一个模型服务商的 Key 或启动 Ollama，然后运行 `./scripts/setup-models.sh`，见 [连接模型](self-hosting-overview.md#models)。模型调用发往你自己的服务商，受它的限额约束，不计入 Mirabase 的套餐。如果由你自己的模型生成回答，改用 [上下文](https://mirabase.io/zh/developers/retrieval#context) 获取证据。

<!-- /switch -->

<a id="mcp"></a>
## 第 4 步：通过 MCP 连接 Agent

Agent 通过 MCP 读写同一批文件，读到的版本与 API 和 SDK 返回的一致。在 Claude Code 中执行下面的命令。Codex、JSON 配置和其他客户端见 [连接 Agent（MCP）](https://mirabase.io/zh/developers/agents#connect)。

<!-- switch:hosted -->
**托管版（Mirabase Cloud）**

> [!NOTE]
> 这条命令把你在控制台创建的 Key 存入 Claude Code 的配置。这个 Key 可以签发新的 Key，只适合试用 Mirabase。长期使用时，为 Agent 单独签发一个 Key，见 [为 Agent 配置权限](https://mirabase.io/zh/developers/permissions#agents)。

<!-- code: 通过 MCP 连接 -->

```text title="Claude Code"
claude mcp add --transport http --scope user mirabase "https://api.mirabase.io/mcp?toolsets=core" \
  --header "Authorization: Bearer $MIRABASE_API_KEY"
```

<!-- switch:self-hosted -->
**自部署**

先为 Agent 签发专用 Key：[Give the agent its own key](../mcp.md#give-the-agent-its-own-key) 给出了命令，并设置 `AGENT_KEY`。不要把根 Key 写入客户端配置。不带 `--scope user` 时，这个服务只在执行命令的目录中可用。

<!-- code: 通过 MCP 连接 -->

```text title="Claude Code"
claude mcp add --transport http --scope user mirabase "$MIRABASE_API_URL/mcp?toolsets=core" \
  --header "Authorization: Bearer $AGENT_KEY"
```

<!-- /switch -->

命令中的 `?toolsets=core` 只加载核心工具（16 个，工具定义约 5,500 token）。省略该参数时加载全部工具（约 40 个，约 12,000 token）。其他工具集见 [工具集](https://mirabase.io/zh/developers/agents#toolsets)。

连接后可以让 Agent 执行：“读取 Mirabase 中的 /notes/launch.md，告诉我发布日期。”MCP 工具覆盖文件读写、检索、上下文、回答、记忆，以及文件历史、对比、回滚和分支。工具清单见 [MCP 工具](https://mirabase.io/zh/developers/agents#tools)。试用结束后，执行 `claude mcp remove mirabase`，或用 Agent 自己的 Key 重新添加该服务。

<a id="recap"></a>
## 小结

- 写入的文件成为一个 **Entry**，每次写入产生一个不可变的**版本**。
- 服务在后台处理文件：先可按词检索，再可按语义检索，并从中提炼知识和记忆。
- 检索和回答都指回来源：Entry、版本和路径。
- Agent 通过 MCP 使用同一份数据和同一套权限。

<a id="troubleshooting"></a>
## 排查错误

失败的请求会返回 `error` 对象，包含 `code`、`status`、`message`、`request_id`、`retryable`，以及在存在固定后续步骤时的 `remediation.action`。处理错误时按 `code` 和 `remediation.action` 判断，不要依赖 `message`。错误响应结构和重试规则见 [API 约定](https://mirabase.io/zh/developers/conventions#errors)，完整错误码列表见 [错误码](https://mirabase.io/zh/developers/errors#codes)。如果仍有问题，欢迎[提交缺陷报告](https://github.com/mirabase/mirabase/issues/new?template=bug_report.yml)，附上 `request_id`，并先删去 API Key 和个人信息。

<!-- table: 快速开始常见错误 -->
| 状态码与错误码 | 原因 | 处理方式 |
| --- | --- | --- |
| 401 `unauthorized` | API Key 缺失、无效、已过期或已吊销。 | 确认已设置 `MIRABASE_API_KEY` 并以 `Authorization: Bearer ...` 发送，且没有多余空格，或在控制台创建新的 API Key。 |
| 403 `forbidden` | API Key 的能力或主体在 Space 中的角色不足以执行此操作，例如回答缺少 `knowledge:answer`。 | 调用 `GET /v2/whoami` 查看 `effective_capabilities`，然后改用具备所需权限的 API Key 或角色，见 [权限](https://mirabase.io/zh/developers/permissions)。 |
| 检索没有命中，或回答为 `abstained` | 文件仍在处理，或问题与文件内容无关。 | 查看写入响应的 `entry.knowledge.state`；响应中出现 `pending_processing` 时稍后重试，见 [处理进度](https://mirabase.io/zh/developers/processing)。 |
| 428 `precondition_required` | 该 Space 开启了 `require_if_match_for_agents`，Agent 覆盖已有文件时必须带 `If-Match`。 | 先读取文件，取其 `ETag` 作为 `If-Match` 重新发送；要覆盖当前内容可发送 `If-Match: *`。 |
| 422 `validation_error` | 查询参数、请求头或请求体中的字段无效或不被识别。 | 查看错误响应体中的 `field` 和 `errors`，修正请求后重新发送。 |
| 429 `rate_limited` | 达到每分钟请求速率上限（`limit` 为 `request_rate`）或并发操作上限（`limit` 为 `concurrency`）。 | 先等待 `Retry-After` 响应头指定的秒数（`limit` 为 `concurrency` 时为 1 秒），再随机多等片刻后重试，以免多个客户端同时重试；SDK 会自动这样处理。当 `limit` 为 `concurrency` 时，减少同时发出的请求数。 |
| 429 `quota_exceeded` | 套餐的某项额度已用尽，`quota` 字段指明是哪一项。 | 重试无效。用 `GET /v2/usage` 查看用量，按月重置的额度在下月初（UTC）恢复。 |

<a id="next"></a>
## 下一步

1. 了解 [Entry、版本、文件、知识和记忆](concepts.md) 的关系。
2. [编辑文件](https://mirabase.io/zh/developers/files#patch)，[对比和回滚版本](https://mirabase.io/zh/developers/files#versions)，或让 Agent 的修改先写在 [分支](https://mirabase.io/zh/developers/branches) 上。
3. 用 [上下文](https://mirabase.io/zh/developers/retrieval#context) 为自己的模型获取证据，或 [流式获取回答](https://mirabase.io/zh/developers/retrieval#answer)。
4. [写入一条记忆](https://mirabase.io/zh/developers/memory#create)，或 [导入一段对话](https://mirabase.io/zh/developers/memory#conversation)，让服务从中提炼记忆。
5. 为每个最终用户 [单独建一个 Space](concepts.md#space-per-user)，用你自己的用户 id 找到它。
6. 让 Agent 的写入 [经过提案和审核](https://mirabase.io/zh/developers/files#proposals)，或 [限制其可写入的目录](https://mirabase.io/zh/developers/permissions#roots)。
7. 按 [更完整的 curl 演练](../walkthrough.md) 继续：安全地编辑文件、查看历史、合并分支。
