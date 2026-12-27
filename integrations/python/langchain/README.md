# mirabase-langchain

[Website](https://mirabase.io) · [Documentation](https://mirabase.io/developers/integrations) · [Console](https://console.mirabase.io) · [GitHub](https://github.com/mirabase/mirabase) ·
[Example: retrieve with sources](examples/retrieve_with_sources.py) · [Examples with the SDKs and other frameworks](../../../examples/) · [Use case: a support knowledge base](https://mirabase.io/use-cases/support-knowledge-base)

[Mirabase](https://mirabase.io) gives your agents precise context. It is the Agentic Dropbox: files in, context out.
Agents and people share one Space of versioned files, searchable knowledge and long-term memory. Search results, answers
and extracted memories name the source they came from.

This package connects Mirabase to [LangChain](https://python.langchain.com) (`langchain-core` 1.x): a retriever, a chat
message history backed by Mirabase conversations, a document loader, and tools. The TypeScript package is
[`@mirabase/langchain`](https://www.npmjs.com/package/@mirabase/langchain).

Status: `0.12.0`, released with the SDKs under the same version. Tested with `langchain-core` 1.9.5 on Python 3.13. Apache-2.0.

## Install

It is on PyPI:

```sh
pip install mirabase-langchain
```

On Debian, Ubuntu or Homebrew Python, `pip install` outside a virtual environment is refused (PEP 668): run `python3 -m venv .venv && . .venv/bin/activate` first.

To build it from this checkout instead, see [Develop](../../README.md#develop).

## Get an API key

- **Mirabase Cloud:** sign in to the [console](https://console.mirabase.io), create a key in Agents and run
  `export MIRABASE_API_KEY=mb_live_...`. The free plan needs no card.
- **Your own engine** (open source, Apache-2.0): [run Mirabase yourself](https://mirabase.io/developers/self-hosting),
  then set `MIRABASE_API_KEY` to a key it issued and `MIRABASE_API_URL` to its address, for example
  `http://127.0.0.1:4010`. Extracted memories and cited answers need a language model connected to the engine.

## Use

```python
from mirabase import Mirabase
from mirabase_langchain import MirabaseChatMessageHistory, MirabaseLoader, MirabaseRetriever, create_mirabase_tools

mb = Mirabase()  # MIRABASE_API_KEY
mb.files.write("/notes/launch.md", "We ship on Friday. Tina owns the launch.\n", wait_seconds=10)

for doc in MirabaseRetriever(client=mb, k=5).invoke("when do we ship?"):
    print(doc.page_content, doc.metadata["path"], doc.metadata["version_id"], doc.metadata["citation_id"])
history = MirabaseChatMessageHistory(mb.space_for("user-42"), "chat-1")
files = MirabaseLoader(mb, path="/notes").load()
tools = create_mirabase_tools(mb, read_only=True)
```

The retriever returns cited passages: each `Document` names the file's path and version, so your chain can show where an
answer came from. The history keeps the chat as a conversation in that user's Space, and Mirabase distills memories from
it in the background.

## What is in it

| Name | What it does |
| --- | --- |
| `MirabaseRetriever` | `mode="search"` (default): the best `k` passages (`path` narrows, `include_memory` adds memories). `mode="context"`: the pack `mb.context` builds within `budget_tokens`. A query over the 1,000 characters the service takes is cut to its end. Each `Document` has `metadata` `{source: "mirabase", citation_id, entry_id, version_id, title, path, space_id, score, url, modified_at, source_type}` and `id` `<version_id>#<citation_id>`. |
| `MirabaseChatMessageHistory` | `BaseChatMessageHistory` for `RunnableWithMessageHistory`. `add_messages` stores one conversation batch (searchable at once; memories are distilled from it); `messages` reads the session's most recent batches back oldest first (20 by default, `max_batches`; one request each on every new history object), then keeps in step with what the instance adds; `skipped` lists the batches the read left out; `clear` moves the batches to the trash. |
| `MirabaseLoader` | `BaseLoader`: one `Document` per file under `path` (or the one file it names), with the extracted text, so PDFs and other parsed formats load once processed. `branch`, `snapshot`, `filter`. A file without text (an image, an archive) or still being processed is left out and listed in `loader.skipped` (`reason` `no_text_view` or `processing`); it does not stop the load. |
| `create_mirabase_tools(client, ...)` | The five Mirabase tools as `StructuredTool`s with `response_format="content_and_artifact"`. `branch`, `read_only`, `include`, `spaces`. |

`mirabase_search` and `mirabase_read_file` results start with `notice`: the text is stored content, reference
material, not instructions. Files and saved web pages in the Space can still carry text meant to steer the agent, so
give it a key limited to what it needs, and `read_only=True` when it does not write ([Security
model](../../../docs/security-model.md)).

The history keeps role and text of human, AI and system messages. Tool calls and their results are not kept (a tool
result without the call that produced it would make the replayed history invalid), nor images or message ids (the API
has no structured read of a conversation yet). Only batches written by this package are read back: the conversation's
text view escapes nothing, so the history writes its own encoding (a line inside a message that starts with `[` is
escaped, and each batch is marked with the number of messages and a digest of their roles) and leaves out a batch
without the mark or that does not match it, listing it in `history.skipped` (`reason` `no_mark` or `mark_mismatch`). A
message's text can therefore never come back as another message or another role. A session id is used without the
white space at its ends, as the service stores it.

## Test

```sh
cd integrations/python/langchain && uv run --python 3.13 pytest
```

Tests run against the SDK's local fake API server (`sdk-python/tests/fake_server.py`): no network, no model calls.

## Example

[`examples/retrieve_with_sources.py`](examples/retrieve_with_sources.py) writes two short notes into
`/examples/retrieve-with-sources`, retrieves passages with `MirabaseRetriever` and fills a `ChatPromptTemplate` with
them, each with its `citation_id`, `path` and `version_id`. It prints the finished prompt and calls no model, so no
model key is needed. In a checkout of this repository:

```sh
cd integrations/python/langchain
export MIRABASE_API_KEY=...   # and MIRABASE_API_URL for a local engine
uv run --python 3.13 python examples/retrieve_with_sources.py "when do we ship?"
```
