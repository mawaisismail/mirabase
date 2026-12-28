from __future__ import annotations

import asyncio
import logging
import re
import threading
import uuid
from collections.abc import Callable, Mapping, Sequence
from concurrent.futures import Future, ThreadPoolExecutor
from concurrent.futures import wait as wait_for_futures
from dataclasses import dataclass
from time import monotonic
from typing import Any, Literal

from mirabase import Mirabase, MirabaseError, RequestOptions
from pydantic_ai import AgentRunResult, RunContext
from pydantic_ai.capabilities import AbstractCapability, WrapRunHandler
from pydantic_ai.messages import (
    ModelMessage,
    ModelRequest,
    ModelResponse,
    SystemPromptPart,
    TextPart,
    UserPromptPart,
)

from ._shared import (
    CONTEXT_TASK_MAX_CHARS,
    DEFAULT_MAX_BATCHES,
    STORED_CONTENT_NOTICE,
    ConversationStore,
    SkippedBatch,
    fit,
    is_blank,
)

_log = logging.getLogger("mirabase_pydantic_ai")

#: Which half of the memory capability failed.
MemoryStage = Literal["recall", "retain"]
OnError = Callable[[BaseException, MemoryStage], None]

# `<` and the two lookalikes a model reads as one: fullwidth `＜` and small `﹤`.
_ANGLE = re.compile(r"[<\uff1c\ufe64]")
# Same citation-mark pattern as the Python SDK (`_llm_providers.py`): removes `[c1]` / `[c1, c2]` and leading spaces
# only when every mark belongs to the recalled pack, leaving identifier indexing (`row[c1]`) alone.
_MARKS = re.compile(r"(?<![ \t])[ \t]*(?<![\w\]])((?:\[\s*c\d+(?:\s*[,;]\s*c\d+)*\s*\])+)")
_MARK_ID = re.compile(r"c\d+")

_PAUSE_AFTER_FAILURES = 3
_PAUSE_SECONDS = 30.0
_MAX_PENDING_SAVES = 256
_MAX_RECALLED_RUNS = 256


@dataclass(frozen=True)
class _Recalled:
    block: str | None
    citation_ids: tuple[str, ...]


_NOTHING = _Recalled(None, ())


def context_block(pack: Mapping[str, Any]) -> str:
    """The context pack as a fenced ``<mirabase_context>`` block with the stored-content notice, or ``""`` when empty.

    Every ``<`` inside (plus fullwidth ``＜`` and small ``﹤``) is written as ``&lt;`` so stored text cannot close the
    block.
    """
    if not isinstance(pack, Mapping):
        return ""
    items = pack.get("items")
    has_items = isinstance(items, list | tuple) and len(items) > 0
    memory_view = pack.get("memory_view")
    memory_for_task = pack.get("memory_for_task")
    view_sections = memory_view.get("sections") if isinstance(memory_view, Mapping) else None
    task_sections = memory_for_task.get("sections") if isinstance(memory_for_task, Mapping) else None
    has_sections = (isinstance(view_sections, list | tuple) and len(view_sections) > 0) or (
        isinstance(task_sections, list | tuple) and len(task_sections) > 0
    )
    rendered = pack.get("rendered")
    raw_text = rendered.get("text") if isinstance(rendered, Mapping) else None
    text = raw_text.strip() if isinstance(raw_text, str) else ""
    if (not has_items and not has_sections) or not text:
        return ""
    return f"{STORED_CONTENT_NOTICE}\n<mirabase_context>\n{_ANGLE.sub('&lt;', text)}\n</mirabase_context>"


def without_citation_marks(text: str, citation_ids: Sequence[str]) -> str:
    """Remove the recalled pack's citation marks (``[c1]``, ``[c1, c2]``) before storing a reply."""
    if not citation_ids:
        return text
    known = set(citation_ids)
    return _MARKS.sub(
        lambda match: "" if all(mark in known for mark in _MARK_ID.findall(match.group(1))) else match.group(0),
        text,
    )


def _extract_recalled(pack: Any) -> _Recalled:
    block = context_block(pack)
    if not block:
        return _NOTHING
    items = pack.get("items") if isinstance(pack, Mapping) else None
    marks = (
        tuple(
            cid
            for item in items
            if isinstance(item, Mapping) and isinstance(cid := item.get("citation_id"), str) and cid
        )
        if isinstance(items, list | tuple)
        else ()
    )
    return _Recalled(block=block, citation_ids=marks)


def _prompt_text(content: Any) -> str:
    if isinstance(content, str):
        return content
    if isinstance(content, Sequence) and not isinstance(content, bytes | bytearray):
        return "\n".join(part for part in content if isinstance(part, str))
    return ""


def _latest_user_text(messages: Sequence[ModelMessage], prompt: Any) -> str:
    for message in reversed(messages):
        if isinstance(message, ModelRequest):
            for part in reversed(message.parts):
                if isinstance(part, UserPromptPart):
                    text = _prompt_text(part.content)
                    if not is_blank(text):
                        return text
    return _prompt_text(prompt)


def _final_reply_text(messages: Sequence[ModelMessage], output: Any) -> str:
    for message in reversed(messages):
        if isinstance(message, ModelResponse):
            text = "\n".join(part.content for part in message.parts if isinstance(part, TextPart))
            if not is_blank(text):
                return text
    if isinstance(output, str) and not is_blank(output):
        return output
    return ""


class MirabaseMemory(AbstractCapability[Any]):
    """Pydantic AI capability for Mirabase context recall and turn storage.

    - **Context in** (``get_instructions``): asks Mirabase for a context pack for the newest user message and returns
      it with the stored-content notice inside a fenced ``<mirabase_context>`` block. ``authority`` is ``"none"``, so
      Pydantic AI sends the block as framed data in the conversation and keeps it out of the agent's instructions.
      Steps of one tool loop share the context recalled at the start of the run. Reads time out after
      ``recall_timeout`` seconds (default 3.0) with retries disabled, and three consecutive failures pause reads for
      30 seconds: memory never breaks the model call.
    - **Turns out** (``after_run``): after each completed run (``run``, ``run_sync`` or ``run_stream``), removes the
      recalled citation marks from the final assistant reply and stores the user/assistant turn as a Mirabase
      conversation on a background worker thread so Mirabase distills memories from it. Call ``flush()`` (or
      ``await aflush()``) before a short-lived process exits.
    - **History** (``history`` / ``ahistory``): reads the session's recent stored turns from the client's Space as
      Pydantic AI ``ModelMessage`` objects for ``message_history``.

    Pin ``client`` to one Space per end user (``mb.space_for(user_id)``) so two users with the same ``session_id``
    never share context or conversation history. One instance belongs to one session: when several users share an
    agent, create one for each and pass it to ``run(..., capabilities=[memory])``.
    """

    # Recalled text can hold anything a user stored, so it must never reach the model as instructions.
    authority = "none"

    def __init__(
        self,
        client: Mirabase,
        *,
        session_id: str | None = None,
        recall_spaces: Sequence[str] | Literal["all"] | None = None,
        recall: bool = True,
        retain: bool = True,
        budget_tokens: int | None = None,
        recall_timeout: float = 3.0,
        redact_secrets: bool = True,
        memory_exclude: bool | None = None,
        memory_instructions: str | None = None,
        max_batches: int = DEFAULT_MAX_BATCHES,
        on_error: OnError | None = None,
    ) -> None:
        if isinstance(recall_timeout, bool) or not isinstance(recall_timeout, int | float) or recall_timeout <= 0:
            raise ValueError("recall_timeout must be a positive number of seconds")
        self._client = client
        self._store = ConversationStore(
            client,
            session_id if session_id is not None else f"pydantic-ai-{uuid.uuid4()}",
            redact_secrets=redact_secrets,
            memory_exclude=memory_exclude,
            memory_instructions=memory_instructions,
            max_batches=max_batches,
        )
        self._recall_spaces = recall_spaces
        self._recall = recall
        self._retain = retain
        self._budget_tokens = budget_tokens
        self._recall_timeout = float(recall_timeout)
        self._on_error = on_error

        self._lock = threading.Lock()
        self._failures = 0
        self._paused_until = 0.0
        self._recalled: dict[str, _Recalled] = {}
        self._executor: ThreadPoolExecutor | None = None
        self._pending: set[Future[None]] = set()
        self._closed = False

    @property
    def session_id(self) -> str:
        """The session id turns are stored under."""
        return self._store.session_id

    @property
    def skipped(self) -> list[SkippedBatch]:
        """Batches left out by the last ``history()`` / ``ahistory()`` call."""
        return list(self._store.skipped)

    def get_instructions(self) -> Callable[[RunContext[Any]], Any]:
        async def recall_instructions(ctx: RunContext[Any]) -> str | None:
            if not self._recall:
                return None
            run_id = ctx.run_id
            if run_id is not None:
                with self._lock:
                    cached = self._recalled.get(run_id)
                if cached is not None:
                    return cached.block

            task = fit(_latest_user_text(ctx.messages, ctx.prompt), CONTEXT_TASK_MAX_CHARS)
            if not task:
                self._cache_recalled(run_id, _NOTHING)
                return None

            with self._lock:
                paused = monotonic() < self._paused_until
            if paused:
                self._cache_recalled(run_id, _NOTHING)
                return None

            request: dict[str, Any] = {
                "render": "text",
                "options": RequestOptions(timeout=self._recall_timeout, max_retries=0),
            }
            if self._budget_tokens is not None:
                request["budget_tokens"] = self._budget_tokens
            if self._recall_spaces is not None:
                request["spaces"] = self._recall_spaces

            try:
                pack = await asyncio.wait_for(
                    asyncio.to_thread(self._client.context, task, **request),
                    timeout=self._recall_timeout,
                )
            except Exception as error:  # noqa: BLE001 - memory never fails the model call
                with self._lock:
                    self._failures += 1
                    if self._failures >= _PAUSE_AFTER_FAILURES:
                        self._failures = 0
                        self._paused_until = monotonic() + _PAUSE_SECONDS
                self._cache_recalled(run_id, _NOTHING)
                self._report(error, "recall")
                return None

            recalled = _extract_recalled(pack)
            with self._lock:
                self._failures = 0
            self._cache_recalled(run_id, recalled)
            return recalled.block

        return recall_instructions

    async def wrap_run(self, ctx: RunContext[Any], *, handler: WrapRunHandler) -> AgentRunResult[Any]:
        try:
            return await handler()
        finally:
            self._pop_recalled(ctx.run_id)

    async def after_run(self, ctx: RunContext[Any], *, result: AgentRunResult[Any]) -> AgentRunResult[Any]:
        recalled = self._pop_recalled(ctx.run_id)
        if not self._retain:
            return result
        user_text = _latest_user_text(result.new_messages(), ctx.prompt)
        reply_text = _final_reply_text(result.new_messages(), result.output)
        reply_text = without_citation_marks(reply_text, recalled.citation_ids)
        if is_blank(user_text) or is_blank(reply_text):
            return result
        self._submit_save(user_text, reply_text)
        return result

    def history(self) -> list[ModelMessage]:
        """Read this session's recent stored turns from the client's Space as Pydantic AI messages."""
        out: list[ModelMessage] = []
        for message in self._store.messages():
            if message.role == "user":
                out.append(ModelRequest(parts=[UserPromptPart(content=message.content)]))
            elif message.role == "assistant":
                out.append(ModelResponse(parts=[TextPart(content=message.content)]))
            else:
                out.append(ModelRequest(parts=[SystemPromptPart(content=message.content)]))
        return out

    async def ahistory(self) -> list[ModelMessage]:
        """Async wrapper around ``history()`` that runs off the event loop."""
        return await asyncio.to_thread(self.history)

    def flush(self, timeout: float | None = 30.0) -> bool:
        """Wait for every turn submitted so far to finish storing (or fail). Returns ``False`` on timeout."""
        with self._lock:
            pending = list(self._pending)
        if not pending:
            return True
        _, not_done = wait_for_futures(pending, timeout=timeout)
        return len(not_done) == 0

    async def aflush(self, timeout: float | None = 30.0) -> bool:
        """Async wrapper around ``flush()``."""
        return await asyncio.to_thread(self.flush, timeout)

    def close(self, timeout: float | None = 30.0) -> bool:
        """Flush pending background saves and shut down the background worker."""
        drained = self.flush(timeout=timeout)
        with self._lock:
            self._closed = True
            executor = self._executor
            self._executor = None
        if executor is not None:
            executor.shutdown(wait=drained)
        return drained

    def _cache_recalled(self, run_id: str | None, recalled: _Recalled) -> None:
        if run_id is None:
            return
        with self._lock:
            if len(self._recalled) >= _MAX_RECALLED_RUNS and run_id not in self._recalled:
                oldest = next(iter(self._recalled))
                del self._recalled[oldest]
            self._recalled[run_id] = recalled

    def _pop_recalled(self, run_id: str | None) -> _Recalled:
        if run_id is None:
            return _NOTHING
        with self._lock:
            return self._recalled.pop(run_id, _NOTHING)

    def _submit_save(self, user_text: str, reply_text: str) -> None:
        dropped: MirabaseError | None = None
        future: Future[None] | None = None
        with self._lock:
            if self._closed:
                dropped = MirabaseError(
                    status=0,
                    code="retain_closed",
                    message="The memory was closed before this turn finished; the turn was dropped.",
                    retryable=False,
                )
            elif len(self._pending) >= _MAX_PENDING_SAVES:
                dropped = MirabaseError(
                    status=0,
                    code="retain_backlog",
                    message=f"{_MAX_PENDING_SAVES} turns are still being stored; this one was dropped.",
                    retryable=True,
                )
            else:
                if self._executor is None:
                    # Single worker keeps turns of one session ordered while keeping the event loop free.
                    self._executor = ThreadPoolExecutor(max_workers=1, thread_name_prefix="mirabase-pydantic-ai")
                future = self._executor.submit(self._save_turn, user_text, reply_text)
                self._pending.add(future)
        if dropped is not None:
            self._report(dropped, "retain")
        if future is not None:
            future.add_done_callback(self._settled)

    def _save_turn(self, user_text: str, reply_text: str) -> None:
        try:
            self._store.add([("user", user_text), ("assistant", reply_text)])
        except Exception as error:  # noqa: BLE001 - a failed write is reported, never raised into the agent
            self._report(error, "retain")

    def _settled(self, future: Future[None]) -> None:
        with self._lock:
            self._pending.discard(future)

    def _report(self, error: BaseException, stage: MemoryStage) -> None:
        if self._on_error is not None:
            try:
                self._on_error(error, stage)
            except Exception:  # noqa: BLE001 - a throwing error handler must never break the agent
                pass
            return
        label = "context read" if stage == "recall" else "turn save"
        _log.warning("Mirabase %s failed; continuing without it: %s", label, error)
