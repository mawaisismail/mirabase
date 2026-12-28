# Pydantic AI

`mirabase-pydantic-ai` gives a Pydantic AI agent the five shared Mirabase tools as a `FunctionToolset` (`MirabaseToolset`) and a capability (`MirabaseMemory`) that recalls cited context before each run and stores finished turns in Mirabase so memories are distilled for later runs.

## Install

Not on PyPI yet: it is held back from releases until it is approved. Build it from this repository, see [integrations/README.md](../../integrations/README.md#develop).

Set `MIRABASE_API_KEY`; for your own engine also set `MIRABASE_API_URL` (the starter is `http://127.0.0.1:4010`).

## Example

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
memory.flush()  # waits for the background turn save
```

## What you get

| Name | What it does |
|---|---|
| `MirabaseToolset(client, ...)` | A `FunctionToolset` exposing the five shared tools with strict JSON schemas (`mirabase_search`, `mirabase_answer`, `mirabase_read_file`, `mirabase_write_file`, `mirabase_list_files`). Supports `branch`, `read_only`, `include`, `spaces`, `max_read_chars`, `max_results`, `id`. |
| `MirabaseMemory(client, ...)` | An `AbstractCapability` that recalls a context pack for the newest user message via `get_instructions()` (reused across steps of one tool loop), strips recalled citation marks and stores finished turns in `after_run()` on a background worker thread, and exposes `flush()` / `aflush()`, `close()`, and `history()` / `ahistory()`. |

## Notes

- **One Space per end user.** Pin the client with `mb.space_for(user_id)`. Both context recall and conversation storage / `history()` read only that Space, so two users with the same `session_id` never read each other's history.
- **One agent, many users.** `MirabaseMemory` and `MirabaseToolset` belong to one client, and a `MirabaseMemory` belongs to one session. With one shared agent, create them for each user and pass them to `run()` through `capabilities=` and `toolsets=`; the [package README](../../integrations/python/pydantic-ai/README.md) has an example.
- **Recalled text is data, not instructions.** `MirabaseMemory` sets `authority = "none"`, so Pydantic AI sends the recalled block as framed data in the conversation and the agent's own instructions stay the same between turns.
- **Memory never breaks the model call.** Recall uses a 3-second timeout by default (`recall_timeout`) with retries disabled, pauses reads for 30 seconds after three consecutive failures, and adds no context on timeout or failure. Background save failures, and turns that finish after `close()`, go to `on_error` (or the logger) without raising into the agent.
- **Stored text is fenced.** Recalled context starts with the stored-content notice and is wrapped in `<mirabase_context>` with every `<` (including fullwidth `＜` and small `﹤`) escaped as `&lt;`. Tool results that hand over stored text also carry `notice`.
- **Two agents in one Space.** [examples/shared_space.py](../../integrations/python/pydantic-ai/examples/shared_space.py) runs two Pydantic AI agents against one Space without a model key—one with its own issued key—and prints who wrote each change.

Give each agent a key limited to what it needs; see the [Security model](../security-model.md).

The package README has every option: [integrations/python/pydantic-ai](../../integrations/python/pydantic-ai/README.md).
