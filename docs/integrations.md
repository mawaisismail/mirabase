---
site: integrations
description: "Use Mirabase as the memory and file store of the Vercel AI SDK, LangChain, LangGraph, LlamaIndex, the OpenAI Agents SDK, Mastra and CrewAI, through thin packages over the official SDKs, installed from npm and PyPI."
---

# Framework integrations

Each integration is a thin package over the official SDK (`mirabase` on PyPI, `@mirabase/sdk` on npm). It wraps the client you already have, offers the same five tools under the same names (`mirabase_search`, `mirabase_answer`, `mirabase_read_file`, `mirabase_write_file`, `mirabase_list_files`), cites sources by file path and version, and keeps one Space per end user when you pass `mb.space_for(user_id)` (`mb.spaceFor(userId)` in TypeScript). Every package is tested offline against a stand-in API server and the framework's own scripted model.

A read returns at most 20,000 characters. A longer file comes in parts, and the agent reads on from `next_offset`. It can replace such a file only after it has read every part, or when it wrote the file itself; otherwise the tool answers `not_read_to_the_end` and writes nothing. An agent with the writing tool but not the reading tool is not checked.

<!-- table: Integrations -->

| Framework | Package | What it gives you | Tested with | Guide |
|---|---|---|---|---|
| Vercel AI SDK | `@mirabase/vercel-ai` | Tools, memory middleware, answer model | `ai` 7.0.173 | [Vercel AI SDK](integrations/vercel-ai.md) |
| LangChain.js | `@mirabase/langchain` | Retriever, chat message history, document loader, tools | `@langchain/core` 1.4.1 | [LangChain](#langchain) |
| LangChain (Python) | `mirabase-langchain` | Retriever, chat message history, document loader, tools | `langchain-core` 1.9.5 | [LangChain](#langchain) |
| LangGraph (Python) | `mirabase-langgraph` | Long-term memory store (`BaseStore`) | `langgraph` 1.3.5 | [LangGraph](integrations/langgraph.md) |
| LangGraph.js | `@mirabase/langgraph` | The same store, with the same file layout, so both languages can share a Space | `@langchain/langgraph` 1.7.5 | [LangGraph](integrations/langgraph.md) |
| LlamaIndex | `mirabase-llamaindex` | Five agent tools, retriever, query engine, reader, memory block | `llama-index-core` 0.14.26 | [LlamaIndex](integrations/llamaindex.md) |
| OpenAI Agents SDK | `mirabase-openai-agents`, `@mirabase/openai-agents` | Strict tools, session | `openai-agents` 0.28.0, `@openai/agents` 0.22.0 | [OpenAI Agents SDK](integrations/openai-agents.md) |
| Mastra | `@mirabase/mastra` | Tools, memory processor | `@mastra/core` 1.83.0 | [Mastra](#mastra) |
| CrewAI | `mirabase-crewai` | Tools, `Knowledge` source, crew `Memory` | `crewai` 1.15.54 | [CrewAI](integrations/crewai.md) |
| Google ADK | `mirabase-google-adk` (not on PyPI yet: build it from the repository) | Memory service, tools | `google-adk` 2.17.1 | [Google ADK](integrations/google-adk.md) |
| Pydantic AI | `mirabase-pydantic-ai` (not on PyPI yet: build it from the repository) | Strict toolset, recalled context, turn storage | `pydantic-ai-slim` 2.84.0 | [Pydantic AI](integrations/pydantic-ai.md) |
| Microsoft Agent Framework | `mirabase-agent-framework` (not on PyPI yet: build it from the repository) | Recall from a pinned Space before a model call | `agent-framework-core` 1.29.0 | [Python setup](../integrations/python/agent-framework/README.md) |
| Haystack | `mirabase-haystack` (not on PyPI yet: build it from the repository) | Retriever | `haystack-ai` 3.6.0 | [Haystack](integrations/haystack.md) |
| Strands Agents (Python) | None: Strands' own `MCPClient` | Six MCP tools: search, read, save, forget, list Spaces, version history | `strands-agents` 1.70.0 | [Strands Agents](integrations/strands.md) |
| Open Multi-Agent (TypeScript) | None: one file to copy, [`mirabase-store.ts`](../examples/open-multi-agent/mirabase-store.ts) | Shared memory, checkpoints and approvals (`MemoryStore`) for agents in several processes | `@open-multi-agent/core` 1.28.1 | [Open Multi-Agent](integrations/open-multi-agent.md) |
| Dify | [Mirabase plugin](https://marketplace.dify.ai/plugin/mirabase/mirabase) on the Dify Marketplace | Two read-only tools: file search and answers with citations | Plugin 0.1.0 | [Dify](integrations/dify.md) |

The source and each package's README are in [integrations/](../integrations/README.md). MCP clients need no package: see [MCP](mcp.md), or the page for [Claude Code](integrations/claude-code.md), [Codex](integrations/codex.md), [Cursor](integrations/cursor.md), [VS Code](integrations/vscode.md), [Windsurf](integrations/windsurf.md), [Claude Desktop](integrations/claude-desktop.md), [Gemini CLI](integrations/gemini-cli.md) or [DeepSeek Harness](integrations/deepseek-harness.md).

## Install

<!-- code: Install an integration -->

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

- On Debian, Ubuntu or Homebrew Python, `pip install` outside a virtual environment is refused (PEP 668): run `python3 -m venv .venv && . .venv/bin/activate` first.
- Each package has the same version number as the SDK and needs the SDK of the same minor version (`@mirabase/sdk` or `mirabase`). pip installs the SDK for you; with npm, name it in the install line as above.
- The TypeScript packages need Node.js 22 or newer. The Python packages need Python 3.11 or newer, and `mirabase-crewai` needs 3.11 to 3.13.
- `mirabase-google-adk`, `mirabase-pydantic-ai`, `mirabase-agent-framework` and `mirabase-haystack` are tested with the others but held back from releases; build them from [integrations/python/google-adk](../integrations/python/google-adk/README.md), [integrations/python/pydantic-ai](../integrations/python/pydantic-ai/README.md), [integrations/python/agent-framework](../integrations/python/agent-framework/README.md) and [integrations/python/haystack](../integrations/python/haystack/README.md).

Two more tools are in the same folder. `@mirabase/mcp` adds Mirabase to the agent hosts on a machine. See [All clients on this machine](mcp.md#all-clients-on-this-machine).

`@mirabase/migrate` moves memories, conversations and documents into Mirabase from Mem0, Zep, Graphiti, Letta,
Hindsight, MemOS, LangGraph and LangMem stores, Supermemory, Cognee, and ChatGPT, Claude or Open WebUI exports, and from any other
system through a documented JSON Lines format. It reads JSON and JSON Lines files, folders and ZIP archives on your
disk and never contacts the other service. With Node.js 22 or newer, `npx @mirabase/migrate <source> <export>` prints
the plan without sending any data; `--apply` imports it. The command keeps a log of what it wrote, so running it again
after the source has grown adds only new memories and messages and corrects memories edited in the source (rows that
carry an id). Each end user can get a
Space of their own (`--space-per-user`), and every item carries its source id, categories and original time.
With the same log, repeated file edits and re-importing files after `undo --apply` use fresh write keys; retrying a
failed write keeps its key.
`npx @mirabase/migrate agents` finds what the coding agents on your computer remember, puts equal statements together,
and opens a page on your computer where you import them into your own Space. See
[the formats, export steps and options](../integrations/migrate/README.md).

## Connect

Every example reads the key from `MIRABASE_API_KEY`.

<!-- switch:hosted -->
**Hosted (Mirabase Cloud)**

Create an API key in the console. The SDKs use `https://api.mirabase.io` by default.

<!-- switch:self-hosted -->
**Self-hosted**

Also set `MIRABASE_API_URL` to your engine, for example `http://127.0.0.1:4010` for the starter.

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

Strands connects over MCP, without a package, so the rules below for `read_only`, `branch` and long queries do not apply to it. [The guide](integrations/strands.md) shows read-only keys and changes that wait for a review.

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

## Rules every integration follows

- **Memory never breaks the model call.** Memory that stores turns for you (the CrewAI memory, the LlamaIndex memory block, the Vercel AI memory middleware, Mastra memory, the Google ADK memory service and Pydantic AI's `MirabaseMemory`) logs a failed write instead of raising it. A store or session you call yourself (the LangGraph store, the Open Multi-Agent store, the OpenAI Agents session) raises, as its framework expects. Memory that reads on every turn returns no context when a read fails or runs out of time. CrewAI's `recall`, the LlamaIndex memory block, the Vercel AI memory middleware, Mastra memory, Google ADK's `search_memory` and Pydantic AI's `MirabaseMemory` use a 3-second timeout by default and pause reads for 30 seconds after three consecutive failures.
- **Stored text is fenced.** Context that the LlamaIndex memory block, the Vercel AI memory middleware, Mastra memory and Pydantic AI's `MirabaseMemory` add goes inside `<mirabase_context>` with every `<` escaped. The Google ADK memory service escapes `<` in every memory it returns, so stored text cannot close ADK's own memory block. Tool results that hand over stored text start with a notice that it is reference material, not instructions. See the [Security model](security-model.md).
- **Context stays with its message.** The Vercel AI memory middleware, Mastra memory and LlamaIndex's `MirabaseMemory` put context at the end of the user message it was read for and send it there again in later requests. As long as a conversation only grows at its end, the model provider's prompt cache stays usable. The memory object remembers what it sent: keep one per conversation. When a conversation goes on in another process, or every request makes a new object, `saveContext()` and `restoreContext()` (Vercel AI and Mastra) carry the context over.
- **Writes go where you allow.** `read_only` drops the writing tool, and `branch` sends file writes to a branch a person reviews before merging.
- **Requests stay within the service's limits.** A long query, task or question is cut to its end before it is sent.
- **Histories read the recent turns.** Conversation-backed message histories and sessions read the most recent 20 batches; change the limit with `maxBatches` (`max_batches` in Python).

<a id="next"></a>
## Next steps

- [SDKs](sdks.md): the clients the integrations build on.
- [MCP](mcp.md): the same tools for an agent, without a framework.
- [Concepts](concepts.md): Spaces, files, versions and memory.
- [Preview a memory import](../integrations/migrate/README.md) with `--json`. Check `summary.owners` for planned items per owner and `summary.skipped` for excluded items, including Mem0 graph relations.
