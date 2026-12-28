# mirabase-pydantic-ai

[Website](https://mirabase.io) · [Documentation](https://mirabase.io/developers/integrations#pydantic-ai) · [Console](https://console.mirabase.io) · [GitHub](https://github.com/mirabase/mirabase) ·
[Use case: per-user memory](https://mirabase.io/use-cases/per-user-memory)

[Mirabase](https://mirabase.io) gives your agents precise context. It is the Agentic Dropbox: files in, context out.
Agents and people share one Space of versioned files, searchable knowledge and long-term memory. Search results, answers
and extracted memories name the source they came from.

This package connects Mirabase to [Pydantic AI](https://ai.pydantic.dev/): a `FunctionToolset` (`MirabaseToolset`)
exposing the five shared Mirabase tools with strict schemas, and an `AbstractCapability` (`MirabaseMemory`) for
context packs, background turn storage with `flush()`, and per-Space conversation history.

Status: `0.12.0`, held back from releases: CI builds and tests it with the other integrations, but the release does
not upload it to PyPI until it is approved. Tested with `pydantic-ai-slim` 2.84.0 on Python 3.13. Apache-2.0.

## Install

Not on PyPI: build it from this checkout, see [Develop](../../README.md#develop). It takes the developer SDK
(`mirabase`) of the same release.

## Get an API key

- **Mirabase Cloud:** sign in to the [console](https://console.mirabase.io), create a key in Agents and run
  `export MIRABASE_API_KEY=mb_live_...`. The free plan needs no card.
- **Your own engine** (open source, Apache-2.0): [run Mirabase yourself](https://mirabase.io/developers/self-hosting),
  then set `MIRABASE_API_KEY` to a key it issued and `MIRABASE_API_URL` to its address, for example
  `http://127.0.0.1:4010`. Extracted memories and cited answers need a language model connected to the engine.

## Use

```python
from mirabase import Mirabase
from mirabase_pydantic_ai import MirabaseMemory, MirabaseToolset
from pydantic_ai import Agent

mb = Mirabase().space_for("user-42")  # one Space per end user
memory = MirabaseMemory(mb, session_id="chat-1")
agent = Agent(
    "openai:gpt-4o",
    instructions="Answer from the user's files and memories. Cite the path.",
    toolsets=[MirabaseToolset(mb, read_only=True)],
    capabilities=[memory],
)

result = agent.run_sync("What did we decide about the launch?")
print(result.output)
memory.flush()  # wait for the background turn save before a short-lived script exits
```

To resume a session in another process, load the recent turns stored in that user's Space and pass them as
`message_history`:

```python
history = memory.history()  # or: await memory.ahistory()
result = agent.run_sync("What is left before Friday?", message_history=history)
memory.close()
```

## What is in it

| Name | What it does |
| --- | --- |
| `MirabaseToolset(client, ...)` | A `FunctionToolset` subclass exposing the five shared tools with strict JSON schemas: `mirabase_search`, `mirabase_answer`, `mirabase_read_file`, `mirabase_write_file`, `mirabase_list_files`. Options: `branch` (read/write a branch for review), `read_only` (omit the writing tool), `include` (subset of tools), `spaces` (widen retrieval), `max_read_chars`, `max_results`, `id`. Uses the shared synchronous `tool_specs()` off the event loop via `asyncio.to_thread`. |
| `MirabaseMemory(client, ...)` | An `AbstractCapability` subclass that handles the full turn lifecycle: `get_instructions()` recalls a context pack for the newest user message once per run (reused across tool-loop steps) inside a fenced `<mirabase_context>` block preceded by the stored-content notice, which Pydantic AI sends as data in the conversation, not as instructions; `after_run()` strips recalled citation marks from the final assistant reply and stores the turn on a background worker thread across `run`, `run_sync` and `run_stream`. `flush()` / `aflush()` wait for pending saves; `close()` flushes and shuts down the worker; `history()` / `ahistory()` read the session's recent turns (`max_batches`, default 20) from the client's Space as Pydantic AI `ModelMessage`s (`skipped` lists omitted batches). |
| `context_block(pack)` | Formats a Mirabase context pack with the stored-content notice and `<mirabase_context>` fence (`<`, `＜`, `﹤` escaped as `&lt;`), or `""` when empty. |
| `without_citation_marks(text, citation_ids)` | Strips recalled citation marks (`[c1]`, `[c1, c2]`) from assistant text before storage. |

**One Space per end user.** Pin the client with `mb.space_for(user_id)`. Both context recall and conversation storage
/ history read only that Space, so two end users with the same `session_id` never read each other's history or context.

**One agent, many users.** `MirabaseMemory` and `MirabaseToolset` belong to one client, and a `MirabaseMemory` belongs
to one session. An app that shares one agent creates them for each user and passes them to the run:

```python
agent = Agent("openai:gpt-4o", instructions="Answer from the user's files and memories. Cite the path.")


async def reply(user_id: str, session_id: str, question: str) -> str:
    mb = Mirabase().space_for(user_id)
    memory = MirabaseMemory(mb, session_id=session_id)
    result = await agent.run(
        question,
        message_history=await memory.ahistory(),
        capabilities=[memory],
        toolsets=[MirabaseToolset(mb, read_only=True)],
    )
    await memory.aflush()
    return result.output
```

**Memory never breaks the agent.** Context recall runs with `max_retries=0` and a 3-second timeout by default
(`recall_timeout`). A slow or failing read adds no context, three consecutive failures pause reads for 30 seconds, and a
failed background save is reported to `on_error` (or logged) without raising into the agent. So is a turn that finishes
after `close()`, which is not stored.

**Recalled text is data, not instructions.** `MirabaseMemory` sets `authority = "none"`, so Pydantic AI sends the recalled
block as framed data in the conversation and the agent's own instructions stay the same between turns. The block is part
of `result.all_messages()`; when you pass those back as `message_history`, a changed block replaces the earlier one.

**Stored text is fenced.** Recalled context is preceded by the stored-content notice and wrapped in
`<mirabase_context>` with every `<` (including fullwidth `＜` and small `﹤`) escaped as `&lt;`. Tool results that hand
over stored text (`mirabase_search`, `mirabase_read_file`) also start with `notice`. Give each agent a key limited to
what it needs, and `read_only=True` when it does not write ([Security model](../../../docs/security-model.md)).

## Example

[examples/shared_space.py](examples/shared_space.py) runs two Pydantic AI agents in one Space without an LLM API key
(using `FunctionModel`): a planner writes `/launch/plan.md`, a second agent with its own issued key reads and updates
it with `if_match`, and the script prints who wrote each change from the Space's change feed:

```sh
export MIRABASE_API_KEY=...          # and MIRABASE_API_URL=http://127.0.0.1:4010 for the starter
cd integrations/python/pydantic-ai && uv run --python 3.13 python examples/shared_space.py
```

## Test

```sh
cd integrations/python/pydantic-ai && uv run --python 3.13 pytest
```

Tests run real Pydantic AI `Agent` instances with `TestModel` and `FunctionModel` against the SDK's stand-in API
server: no network beyond `127.0.0.1`, no model calls.
