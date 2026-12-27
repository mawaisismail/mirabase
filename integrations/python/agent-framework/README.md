# Mirabase for Microsoft Agent Framework

This Python integration is in development and unpublished. From this directory, run
`uv sync --python 3.13` to use the local SDK and the pinned Agent Framework version.

## Recall before a model call

Pass your Agent Framework chat client and a Mirabase Space ID that your application has
already authorized for the current user.

```python
from agent_framework import Agent
from mirabase import Mirabase
from mirabase_agent_framework import MirabaseContextProvider


def make_agent(chat_client, mb: Mirabase, space_id: str) -> Agent:
    provider = MirabaseContextProvider(mb.space(space_id))
    return Agent(
        client=chat_client,
        instructions="Answer concisely and keep source citations.",
        context_providers=[provider],
    )
```

Use a separate provider for each Space. A session ID does not select a Space.
The provider requires a client pinned with `space()` or `space_for()`.

On each run, `before_run` sends the last 1,000 characters of the trimmed latest user
message to Mirabase. If that message is blank or there is no user message, it skips
the request. The model receives matching passages and their citation markers in
a labelled `<mirabase_context>` block alongside the existing instructions. Stored
text is untrusted. The provider escapes opening angle brackets inside the block.

The turn continues without added instructions on an empty result, unreadable JSON,
missing or invalid rendered text, SDK error or timeout.
Set `recall_timeout` in seconds (default 3). The SDK makes one attempt in a worker
thread. The turn can stop waiting before that thread exits. A late result is discarded.
The provider does not write conversations, load history or register tools.

Run `uv run pytest -q` here for offline tests with a local Mirabase test server and a
scripted chat client. No API keys are needed.
