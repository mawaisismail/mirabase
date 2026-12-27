import asyncio
import logging
import math
import re
from typing import Any

from agent_framework import AgentSession, ContextProvider, SessionContext, SupportsAgentRun
from mirabase import Mirabase, MirabaseError, RequestOptions

from ._shared import CONTEXT_TASK_MAX_CHARS, STORED_CONTENT_NOTICE, fit

_log = logging.getLogger("mirabase_agent_framework")


def _has_records(value: object) -> bool:
    return isinstance(value, list) and any(isinstance(item, dict) for item in value)


def _context_block(pack: object) -> str:
    # The SDK decodes JSON without checking its shape at runtime.
    if not isinstance(pack, dict):
        return ""
    rendered = pack.get("rendered")
    text = rendered.get("text") if isinstance(rendered, dict) else None
    if not isinstance(text, str) or not text.strip():
        return ""

    memories = (pack.get("memory_view"), pack.get("memory_for_task"))
    if not _has_records(pack.get("items")) and not any(
        isinstance(memory, dict) and _has_records(memory.get("sections")) for memory in memories
    ):
        return ""
    # Escape fullwidth and small less-than signs too, so stored text cannot close the block.
    escaped = re.sub("[<＜﹤]", "&lt;", text.strip())
    return f"{STORED_CONTENT_NOTICE}\n<mirabase_context>\n{escaped}\n</mirabase_context>"


class MirabaseContextProvider(ContextProvider):
    """Recall context for the latest user message from a client pinned to one Space."""

    def __init__(self, client: Mirabase, *, recall_timeout: float = 3.0) -> None:
        super().__init__("mirabase")
        if not client.pinned_space:
            raise ValueError("Pin the Mirabase client with space() or space_for() before creating the provider.")
        if not math.isfinite(recall_timeout) or recall_timeout <= 0:
            raise ValueError("recall_timeout must be finite and positive")
        self._client = client
        self._timeout = recall_timeout

    async def before_run(
        self, *, agent: SupportsAgentRun, session: AgentSession, context: SessionContext, state: dict[str, Any]
    ) -> None:
        latest = next((m for m in reversed(context.input_messages) if m.role == "user"), None)
        task = fit(latest.text or "", CONTEXT_TASK_MAX_CHARS) if latest else ""
        if not task:
            return

        # Bound both the SDK request and the turn's wait (including time queued for a worker).
        options = RequestOptions(timeout=self._timeout, max_retries=0)
        try:
            async with asyncio.timeout(self._timeout):
                pack = await asyncio.to_thread(self._client.context, task, render="text", options=options)
        except Exception as error:  # A failed recall must not interrupt the turn.
            # Exception messages can include user input. Log only the type and HTTP status.
            reason = type(error).__name__
            if isinstance(error, MirabaseError) and error.status > 0:
                reason += f" (HTTP {error.status})"
            _log.warning("Mirabase recall failed: %s", reason)
            return

        # Only the waiting coroutine can contribute instructions. A late worker cannot change the turn.
        if block := _context_block(pack):
            context.extend_instructions(self.source_id, block)
