# mirabase-crewai

Mirabase for [CrewAI](https://docs.crewai.com) (1.15): tools, knowledge searched in Mirabase, and CrewAI's unified
`Memory` on Mirabase.

Status: `0.11.8`, released with the SDKs under the same version. Tested with `crewai` 1.15.41 and 1.15.44 on Python 3.13;
CrewAI needs Python < 3.14. Apache-2.0.

## Install

It is on PyPI:

```sh
pip install mirabase-crewai
```

On Debian, Ubuntu or Homebrew Python, `pip install` outside a virtual environment is refused (PEP 668): run `python3 -m venv .venv && . .venv/bin/activate` first.

To build it from this checkout instead, see [Develop](../../README.md#develop).

## Use

```python
from crewai import Agent, Crew, Task
from mirabase import Mirabase
from mirabase_crewai import mirabase_knowledge, mirabase_tools

mb = Mirabase()
agent = Agent(
    role="Planner",
    goal="Answer from the team's notes",
    backstory="Knows the release plan.",
    tools=mirabase_tools(mb, read_only=True),
    knowledge=mirabase_knowledge(mb, path="/notes"),
)
task = Task(description="When do we ship, and who owns it?", expected_output="A day and a name", agent=agent)
print(Crew(agents=[agent], tasks=[task]).kickoff())
```

Crew memory in Mirabase ([examples/crew_memory.py](examples/crew_memory.py)):

```python
from mirabase_crewai import MirabaseMemory

memory = MirabaseMemory(mb.space_for("crew-launch"), session_id="launch")
Crew(agents=[agent], tasks=[task], memory=memory).kickoff()
memory.close()  # waits for the background save
```

## What is in it

| Name | What it does |
| --- | --- |
| `mirabase_tools(client, ...)` | The five Mirabase tools as `BaseTool`s with Pydantic argument models. `branch`, `read_only`, `include`, `spaces`. |
| `mirabase_knowledge(client, ...)` | A CrewAI `Knowledge` for `Agent(knowledge=...)` or `Crew(knowledge=...)`, backed by `MirabaseKnowledgeStorage`. No local vector store, no embedder key. |
| `MirabaseMemory(client, ...)` | CrewAI's unified `Memory` on Mirabase, for `Crew(memory=...)`, `Agent(memory=...)` or a Flow; see below. |
| `MirabaseKnowledgeStorage` | `BaseKnowledgeStorage`. `search` returns cited passages (`metadata` has `path`, `version_id`, `citation_id`); `metadata_filter` becomes Mirabase's metadata filter. `save` (called by CrewAI knowledge sources) writes each chunk once under `/crewai/knowledge/<collection>/`; `reset` moves that folder to the trash. |

`mirabase_search` and `mirabase_read_file` results start with `notice`: the text is stored content, reference
material, not instructions. Files and saved web pages in the Space can still carry text meant to steer the agent, so
give it a key limited to what it needs, and `read_only=True` when it does not write ([Security
model](../../../docs/security-model.md)).

`MirabaseMemory` and CrewAI's own `Memory`. CrewAI's `Memory` (1.15) analyses each item with its LLM, embeds it, and
keeps it in a local vector store; its storage interface (`StorageBackend`) receives embeddings, not text, so it cannot
route to Mirabase. `MirabaseMemory` subclasses `Memory` instead and replaces the parts that store and recall:

| CrewAI calls | `MirabaseMemory` does |
| --- | --- |
| `extract_memories(text)` (after a task) | Returns the text as it is: Mirabase extracts the facts. No LLM call in your process. |
| `remember(text)` / `remember_many(texts)` | Stores them as one Mirabase conversation (`session_id`, `memory_instructions`, `redact_secrets` on by default); Mirabase distills, deduplicates and governs the memories. `remember` waits for the receipt; `remember_many` runs in the background like CrewAI's, and `drain_writes()` / `close()` wait for it. A failed background store is logged, never raised into the crew. |
| `recall(query, limit)` (before a task, and the recall tool) | Searches the client's Space or `spaces`, including memories. Each `MemoryMatch.record.metadata` cites `path`, `version_id`, `citation_id`. The search uses a 3-second timeout (`recall_timeout`) with no retries. A failed search logs a warning and returns `[]`. After three consecutive failures, this memory returns `[]` without searching for 30 seconds. |
| `recall(..., scope=, categories=, source=, include_private=True)`, and `memory.scope(...)` / `memory.slice(...)` views | `ValueError`, before anything is sent: Mirabase has no CrewAI scopes, categories or private records, and ignoring them would return everything to a caller that asked for less. For a separate memory, pin another client to its own Space (`MirabaseMemory(mb.space_for("team-a"))`). CrewAI's own recall calls pass none of these. `scope="/"` is accepted. |
| `depth` (`shallow` or `deep`) | Accepted; one Mirabase search either way. |
| On writes: `scope`, `categories`, `importance`, `source`, `private`, `root_scope` | Not stored (CrewAI passes `root_scope` on every save, so refusing would break crews). The memories are the Space's. |
| `forget`, `update`, `reset` | `NotImplementedError`: govern memories with `mb.memories` (forget, correct, review) or the console. |

No local store is created and nothing is embedded locally. It depends on how `Memory` 1.15 is built (it overrides
`model_post_init`); the tests run a real `Crew` against it, and the dependency range should be narrowed if a later
1.x changes that.

Mirabase's scores are not cosine similarities, so CrewAI's `score_threshold` (0.6 by default) is ignored unless
`apply_score_threshold=True`.

## Test

```sh
cd integrations/python/crewai && uv run --python 3.13 pytest
```

The tests run a real `Crew` with a scripted `BaseLLM` and CrewAI telemetry off: no network, no model calls.
