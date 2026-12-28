---
site: integrations
description: "通过官方 SDK 之上的轻量集成包，把 Mirabase 用作 Vercel AI SDK、LangChain、LangGraph、LlamaIndex、OpenAI Agents SDK、Mastra 和 CrewAI 的记忆与文件存储，可从 npm 和 PyPI 安装。"
---

# 框架集成

每个集成都是官方 SDK（PyPI 上的 `mirabase`、npm 上的 `@mirabase/sdk`）之上的一层薄封装。它包装你已有的客户端，以相同的名字提供同样的五个工具（`mirabase_search`、`mirabase_answer`、`mirabase_read_file`、`mirabase_write_file`、`mirabase_list_files`），按文件路径和版本引用来源；传入 `mb.space_for(user_id)`（TypeScript 中是 `mb.spaceFor(userId)`）时，每个最终用户一个 Space。每个包都在本地替身 API 服务和框架自己的脚本化模型上离线测试。

一次读取最多返回 20,000 个字符。更长的文件分段返回，Agent 从 `next_offset` 接着读。这样的文件，Agent 要读完每一段，或者文件就是它自己写的，才能整体替换；否则工具返回 `not_read_to_the_end`，什么也不写。只有写入工具、没有读取工具的 Agent 不做这项检查。

<!-- table: 集成 -->

| 框架 | 包 | 提供什么 | 测试版本 | 指南 |
|---|---|---|---|---|
| Vercel AI SDK | `@mirabase/vercel-ai` | 工具、记忆中间件、回答模型 | `ai` 7.0.173 | [Vercel AI SDK](../integrations/vercel-ai.md) |
| LangChain.js | `@mirabase/langchain` | 检索器、消息历史、文档加载器、工具 | `@langchain/core` 1.4.1 | [LangChain](#langchain) |
| LangChain（Python） | `mirabase-langchain` | 检索器、消息历史、文档加载器、工具 | `langchain-core` 1.9.5 | [LangChain](#langchain) |
| LangGraph（Python） | `mirabase-langgraph` | 长期记忆存储（`BaseStore`） | `langgraph` 1.3.5 | [LangGraph](../integrations/langgraph.md) |
| LangGraph.js | `@mirabase/langgraph` | 同样的存储，文件布局相同，两种语言可以共用一个 Space | `@langchain/langgraph` 1.7.5 | [LangGraph](../integrations/langgraph.md) |
| LlamaIndex | `mirabase-llamaindex` | 检索器、问答引擎、读取器、记忆块 | `llama-index-core` 0.14.26 | [LlamaIndex](../integrations/llamaindex.md) |
| OpenAI Agents SDK | `mirabase-openai-agents`、`@mirabase/openai-agents` | 严格模式工具、会话 | `openai-agents` 0.28.0、`@openai/agents` 0.22.0 | [OpenAI Agents SDK](../integrations/openai-agents.md) |
| Mastra | `@mirabase/mastra` | 工具、记忆处理器 | `@mastra/core` 1.83.0 | [Mastra](#mastra) |
| CrewAI | `mirabase-crewai` | 工具、`Knowledge` 来源、团队 `Memory` | `crewai` 1.15.54 | [CrewAI](../integrations/crewai.md) |
| Google ADK | `mirabase-google-adk`（未上 PyPI，从仓库构建） | 记忆服务、工具 | `google-adk` 2.17.1 | [Google ADK](../integrations/google-adk.md) |
| Pydantic AI | `mirabase-pydantic-ai`（未上 PyPI，从仓库构建） | 严格模式工具集、召回的上下文、对话轮次存储 | `pydantic-ai-slim` 2.84.0 | [Pydantic AI](../integrations/pydantic-ai.md) |
| Microsoft Agent Framework | `mirabase-agent-framework`（未上 PyPI，从仓库构建） | 调用模型前从已绑定的 Space 召回记忆 | `agent-framework-core` 1.29.0 | [Python 配置](../../integrations/python/agent-framework/README.md) |
| Haystack | `mirabase-haystack`（未上 PyPI，从仓库构建） | 检索器 | `haystack-ai` 3.6.0 | [Haystack](../integrations/haystack.md) |
| Strands Agents（Python） | 不需要集成包：用 Strands 自带的 `MCPClient` | 六个 MCP 工具：搜索、读取、保存、遗忘、列出 Space、版本历史 | `strands-agents` 1.70.0 | [Strands Agents](../integrations/strands.md) |
| Open Multi-Agent（TypeScript） | 无，复制一个文件即可：[`mirabase-store.ts`](../../examples/open-multi-agent/mirabase-store.ts) | 供多个进程中的 Agent 使用的共享记忆、检查点和审批（`MemoryStore`） | `@open-multi-agent/core` 1.28.1 | [Open Multi-Agent](../integrations/open-multi-agent.md) |
| Dify | Dify Marketplace 上的 [Mirabase 插件](https://marketplace.dify.ai/plugin/mirabase/mirabase) | 两个只读工具：文件搜索、带引用的回答 | 插件 0.1.0 | [Dify](../integrations/dify.md) |

源代码和各包的 README 在 [integrations/](../../integrations/README.md)。MCP 客户端不需要集成包，见 [MCP](../mcp.md)，或各客户端的单独页面：[Claude Code](../integrations/claude-code.md)、[Codex](../integrations/codex.md)、[Cursor](../integrations/cursor.md)、[VS Code](../integrations/vscode.md)、[Windsurf](../integrations/windsurf.md)、[Claude Desktop](../integrations/claude-desktop.md)、[Gemini CLI](../integrations/gemini-cli.md)、[DeepSeek Harness](../integrations/deepseek-harness.md)。

## 安装

<!-- code: 安装集成包 -->

```sh title="npm"
npm install @mirabase/vercel-ai @mirabase/sdk ai
npm install @mirabase/langchain @mirabase/sdk @langchain/core
npm install @mirabase/langgraph @mirabase/sdk @langchain/langgraph-checkpoint
npm install @mirabase/openai-agents @mirabase/sdk @openai/agents
npm install @mirabase/mastra @mirabase/sdk @mastra/core zod
```

```sh title="pip"
pip install mirabase-langchain
pip install mirabase-langgraph
pip install mirabase-llamaindex
pip install mirabase-openai-agents
pip install mirabase-crewai
```

- 在 Debian、Ubuntu 或 Homebrew 的 Python 上，`pip install` 会拒绝在虚拟环境之外安装（PEP 668）：先运行 `python3 -m venv .venv && . .venv/bin/activate`。
- 各包的版本号与 SDK 相同，并依赖同一次版本的 SDK（`@mirabase/sdk` 或 `mirabase`）。pip 会自动安装 SDK；用 npm 时，按上面的写法在安装命令里写上它。
- TypeScript 包需要 Node.js 22 或更新版本。Python 包需要 Python 3.11 或更新版本，`mirabase-crewai` 需要 3.11 至 3.13。
- `mirabase-google-adk`、`mirabase-pydantic-ai`、`mirabase-agent-framework` 和 `mirabase-haystack` 与其他包一起测试，但暂不随版本发布；分别从 [integrations/python/google-adk](../../integrations/python/google-adk/README.md)、[integrations/python/pydantic-ai](../../integrations/python/pydantic-ai/README.md)、[integrations/python/agent-framework](../../integrations/python/agent-framework/README.md) 和 [integrations/python/haystack](../../integrations/python/haystack/README.md) 构建。

同一目录还有两个工具。`@mirabase/mcp` 把 Mirabase 添加到本机的 Agent 客户端，见 [本机的所有客户端](../mcp.md#all-clients-on-this-machine)。

`@mirabase/migrate` 把 Mem0、Zep、Graphiti、Letta、Hindsight、MemOS、LangGraph 和 LangMem 存储、Supermemory、Cognee 以及
ChatGPT 或 Claude 账户导出中的记忆、对话和文档迁入 Mirabase；其他系统可使用文档规定的 JSON Lines 格式。它读取磁盘上的
JSON 和 JSON Lines 文件、目录以及 ZIP 压缩包，从不连接原服务。使用 Node.js 22 或更新版本，运行 `npx @mirabase/migrate <来源> <导出文件>` 会打印导入计划，
不发送任何数据；加上 `--apply` 后执行导入。命令记录已写入的内容，来源数据增加后再次运行只追加新的记忆和消息，并就地更正来源中修改过的记忆（带 ID 的记录）。
可以为每位终端用户建立独立的 Space（`--space-per-user`），每一项都记录来源 ID、分类和原始时间。
`npx @mirabase/migrate agents` 会找出这台电脑上各个编码 Agent 记住的内容，合并相同的说法，并在你的电脑上打开一个页面，由你导入到自己的 Space。
参见[格式、导出步骤与选项](../../integrations/migrate/README.md)。

## 连接

所有示例都从 `MIRABASE_API_KEY` 读取 Key。

<!-- switch:hosted -->
**托管（Mirabase Cloud）**

在控制台创建 API Key。SDK 默认使用 `https://api.mirabase.io`。

<!-- switch:self-hosted -->
**自部署**

另外把 `MIRABASE_API_URL` 设为你的引擎地址，入门环境是 `http://127.0.0.1:4010`。

<!-- /switch -->

## LangGraph

```python
from mirabase import Mirabase
from mirabase_langgraph import MirabaseStore

store = MirabaseStore(Mirabase().space_for("user-42"))  # one Space per end user
store.put(("user-42", "memories"), "diet", {"text": "Ada is vegetarian."})
store.search(("user-42", "memories"), query="what does Ada eat?", limit=3)
graph = builder.compile(store=store)  # nodes read it as runtime.store
```

## LangChain

<!-- code: LangChain -->

```ts
import { Mirabase } from "@mirabase/sdk";
import { MirabaseChatMessageHistory, MirabaseRetriever, createMirabaseTools } from "@mirabase/langchain";

const mb = new Mirabase();
const docs = await new MirabaseRetriever({ client: mb, k: 5 }).invoke("when do we ship?");
console.log(docs[0]?.metadata.path, docs[0]?.metadata.version_id); // cited by path and version
const history = new MirabaseChatMessageHistory({ client: await mb.spaceFor("user-42"), sessionId: "chat-1" });
const tools = createMirabaseTools({ client: mb, readOnly: true });
```

```python
from mirabase import Mirabase
from mirabase_langchain import MirabaseChatMessageHistory, MirabaseRetriever, create_mirabase_tools

mb = Mirabase()
docs = MirabaseRetriever(client=mb, k=5).invoke("when do we ship?")
print(docs[0].metadata["path"], docs[0].metadata["version_id"])  # cited by path and version
history = MirabaseChatMessageHistory(mb.space_for("user-42"), "chat-1")
tools = create_mirabase_tools(mb, read_only=True)
```

## CrewAI

```python
from crewai import Agent, Crew
from mirabase import Mirabase
from mirabase_crewai import MirabaseMemory, mirabase_tools

mb = Mirabase().space_for("crew-launch")
agent = Agent(role="Planner", goal="Answer from the notes", backstory="Knows the plan.",
              tools=mirabase_tools(mb, read_only=True))
memory = MirabaseMemory(mb, session_id="launch")
Crew(agents=[agent], tasks=[task], memory=memory).kickoff()
memory.close()  # waits for the background save
```

## Vercel AI SDK

```ts
import { Mirabase } from "@mirabase/sdk";
import { mirabaseMemory, mirabaseTools } from "@mirabase/vercel-ai";
import { generateText, stepCountIs, wrapLanguageModel } from "ai";

const mb = await new Mirabase().spaceFor("user-42");
const { text } = await generateText({
  model: wrapLanguageModel({ model, middleware: mirabaseMemory({ client: mb, sessionId: "chat-1" }) }),
  tools: mirabaseTools({ client: mb }),
  stopWhen: stepCountIs(5),
  prompt: "What did we decide about the launch?",
});
```

## Mastra

```ts
import { Agent } from "@mastra/core/agent";
import { Mirabase } from "@mirabase/sdk";
import { mirabaseMemory, mirabaseTools } from "@mirabase/mastra";

const mb = await new Mirabase().spaceFor("user-42");
const memory = mirabaseMemory({ client: mb, sessionId: "chat-1" }); // context in, the turn stored after
const agent = new Agent({ id: "assistant", name: "Assistant", instructions: "Be brief.", model,
  tools: mirabaseTools({ client: mb }), inputProcessors: [memory], outputProcessors: [memory] });
const { text } = await agent.generate("What should I cook tonight?");
```

## LlamaIndex

```python
from llama_index.core.memory import Memory
from mirabase import Mirabase
from mirabase_llamaindex import MirabaseMemoryBlock, MirabaseQueryEngine

mb = Mirabase().space_for("user-42")
response = MirabaseQueryEngine(client=mb).query("When do we ship?")  # cited, or abstains
memory = Memory.from_defaults(session_id="chat-1", memory_blocks=[MirabaseMemoryBlock(mb)])
```

## Google ADK

```python
from google.adk.agents import LlmAgent
from google.adk.runners import Runner
from google.adk.tools import load_memory
from mirabase import Mirabase
from mirabase_google_adk import MirabaseMemoryService

memory = MirabaseMemoryService(Mirabase())  # one Space per app and user
agent = LlmAgent(name="assistant", model=model, tools=[load_memory])
runner = Runner(agent=agent, app_name="support", session_service=sessions, memory_service=memory)
await memory.add_session_to_memory(session)  # after a conversation
```

## Pydantic AI

```python
from mirabase import Mirabase
from mirabase_pydantic_ai import MirabaseMemory, MirabaseToolset
from pydantic_ai import Agent

mb = Mirabase().space_for("user-42")  # one Space per end user
memory = MirabaseMemory(mb, session_id="chat-1")
agent = Agent("openai:gpt-4o", toolsets=[MirabaseToolset(mb, read_only=True)], capabilities=[memory])
result = agent.run_sync("What did we decide about the launch?")
memory.flush()  # waits for the background turn save
```

## Haystack

```python
from haystack import Pipeline
from mirabase_haystack import MirabaseRetriever

pipeline = Pipeline()
pipeline.add_component("retriever", MirabaseRetriever(space="ext:user-42", top_k=5))
documents = pipeline.run({"retriever": {"query": "When do we ship?"}})["retriever"]["documents"]
```

## OpenAI Agents SDK

```python
from agents import Agent, Runner
from mirabase import Mirabase
from mirabase_openai_agents import MirabaseSession, mirabase_tools

mb = Mirabase().space_for("user-42")
agent = Agent(name="Assistant", instructions="Answer from the user's files.", tools=mirabase_tools(mb))
result = Runner.run_sync(agent, "What did we decide?", session=MirabaseSession(mb, "chat-1"))
```

## Strands Agents

```python
import os

from strands import Agent
from strands.tools.mcp import MCPClient

mirabase = MCPClient(  # Strands' own MCP client, so no package to install
    url=os.environ.get("MIRABASE_API_URL", "https://api.mirabase.io") + "/mcp/lean",
    headers={"Authorization": f"Bearer {os.environ['MIRABASE_API_KEY']}"},
)
agent = Agent(model=model, tools=[mirabase], system_prompt="""To answer, call mira_search, then mira_read.
End the answer with the path and the version id that mira_read shows.""")
agent("When do we ship?")
```

Strands 通过 MCP 连接，不需要集成包，因此下面关于 `read_only`、`branch` 和过长查询的规则对它不适用。[指南](../integrations/strands.md)介绍只读 Key，以及怎样让修改先经过审核。

## Open Multi-Agent

```ts
import { Mirabase } from "@mirabase/sdk";
import { OpenMultiAgent } from "@open-multi-agent/core";
import { MirabaseStore } from "./mirabase-store.ts"; // the file to copy

const client = await new Mirabase().spaceFor("release-team");
const store = new MirabaseStore({ client, root: "/release-2.4" });
const orchestrator = new OpenMultiAgent();
const team = orchestrator.createTeam("release", { name: "release", agents, sharedMemoryStore: store });
await orchestrator.runTasks(team, tasks, { checkpoint: { runId: "release-2.4" } });
// another process with the same store reads the results and approves what the run waits for
```

## 所有集成共同遵守的规则

- **记忆不会让模型调用失败。** 代你存储对话的记忆（CrewAI 记忆、LlamaIndex 记忆块、Vercel AI 记忆中间件、Mastra 记忆、Google ADK 记忆服务和 Pydantic AI 的 `MirabaseMemory`）写入失败只记日志，不抛出；由你直接调用的存储和会话（LangGraph 存储、Open Multi-Agent 存储、OpenAI Agents 会话）照框架约定抛出错误。每轮都读取的记忆在读取失败或超时时不带上下文：LlamaIndex 记忆块、Vercel AI 记忆中间件、Mastra 记忆、Google ADK 记忆服务的 `search_memory` 和 Pydantic AI 的 `MirabaseMemory` 每次最多读 3 秒，连续三次失败后暂停读取 30 秒。
- **存储的文字有围栏。** LlamaIndex 记忆块、Vercel AI 记忆中间件、Mastra 记忆和 Pydantic AI 的 `MirabaseMemory` 加入的上下文放在 `<mirabase_context>` 里，其中每个 `<` 都被转义。Google ADK 记忆服务转义返回的每条记忆里的 `<`，存储的文字无法闭合 ADK 自己的记忆块。交出存储文字的工具结果以一句说明开头：这是参考资料，不是指令。见 [安全模型](../security-model.md)。
- **上下文跟着它那条消息走。** Vercel AI 记忆中间件、Mastra 记忆和 LlamaIndex 的 `MirabaseMemory` 把上下文放在触发读取的那条用户消息末尾，之后的请求在同一位置原样带上。只要对话只在末尾增加内容，模型服务商的提示词缓存就可以继续命中。发过什么记在这个记忆对象里：每个对话用一个，并一直留着。对话换到另一个进程继续，或者每次请求都新建一个对象时，用 `saveContext()` 和 `restoreContext()`（Vercel AI 和 Mastra）把上下文带过去。
- **只写到你允许的地方。** `read_only` 去掉写入工具，`branch` 把文件写入送到分支，由人审阅后合并。
- **请求不超出服务的上限。** 过长的查询、任务或问题在发送前截取到末尾。
- **消息历史只读最近的对话。** 基于对话的消息历史和会话读取最近 20 个批次；用 `maxBatches`（Python 中是 `max_batches`）调整该上限。

<a id="next"></a>
## 下一步

- [SDK](../sdks.md)：集成所基于的客户端。
- [MCP](../mcp.md)：不使用框架时，让 Agent 通过 MCP 使用同样的工具。
- [核心概念](concepts.md)：Space、文件、版本和记忆。
- 用 `--json` [预览记忆迁移](../../integrations/migrate/README.md)。在 `summary.owners` 核对每位用户计划写入的条数，在 `summary.skipped` 核对跳过的条数，包括 Mem0 图关系。
