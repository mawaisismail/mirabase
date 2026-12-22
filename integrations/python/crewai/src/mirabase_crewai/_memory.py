from __future__ import annotations

import logging
import uuid
from collections.abc import Sequence
from datetime import datetime
from time import monotonic
from typing import Any, Literal

from crewai.memory.types import MemoryMatch, MemoryRecord, ScopeInfo
from crewai.memory.unified_memory import Memory
from mirabase import Mirabase, RequestOptions
from pydantic import Field, PrivateAttr

from ._shared import SEARCH_QUERY_MAX_CHARS, citation_metadata, fit

_log = logging.getLogger("mirabase_crewai")
_SEARCH_MAX_HITS = 50
_PAUSE_AFTER_FAILURES = 3
_PAUSE_SECONDS = 30.0


class _NoLocalStorage:
    """Stands in for CrewAI's local vector store, which ``MirabaseMemory`` does not use: nothing is written to disk
    and nothing is embedded. The listing methods find nothing; the writing ones are never reached."""

    def save(self, records: list[MemoryRecord]) -> None:
        raise NotImplementedError("MirabaseMemory stores in Mirabase, not in a local store")

    def search(self, *args: Any, **kwargs: Any) -> list[tuple[MemoryRecord, float]]:
        return []

    def delete(self, *args: Any, **kwargs: Any) -> int:
        return 0

    def update(self, record: MemoryRecord) -> None:
        raise NotImplementedError("Correct a memory with mb.memories.correct(memory_id, text)")

    def get_record(self, record_id: str) -> MemoryRecord | None:
        return None

    def list_records(self, *args: Any, **kwargs: Any) -> list[MemoryRecord]:
        return []

    def get_scope_info(self, scope: str) -> ScopeInfo:
        return ScopeInfo(path=scope)

    def list_scopes(self, parent: str = "/") -> list[str]:
        return []

    def list_categories(self, scope_prefix: str | None = None) -> dict[str, int]:
        return {}

    def count(self, scope_prefix: str | None = None) -> int:
        return 0

    def reset(self, scope_prefix: str | None = None) -> None:
        raise NotImplementedError("MirabaseMemory does not delete Mirabase data; forget memories with mb.memories")

    async def asave(self, records: list[MemoryRecord]) -> None:
        self.save(records)

    async def asearch(self, *args: Any, **kwargs: Any) -> list[tuple[MemoryRecord, float]]:
        return []

    async def adelete(self, *args: Any, **kwargs: Any) -> int:
        return 0


class MirabaseMemory(Memory):
    """CrewAI's unified ``Memory`` on Mirabase, for ``Crew(memory=...)``, ``Agent(memory=...)`` or a Flow.

    CrewAI's own ``Memory`` analyses each item with its LLM, embeds it, and keeps it in a local vector store. This
    one sends what the crew wants remembered to Mirabase as a conversation, and Mirabase distills, deduplicates and
    governs the memories on its side; recall is Mirabase search with memories included. So there is no local store,
    no embedder and no LLM call for memory in your process, and the memories are the same ones every other client of
    the Space sees (console, MCP, SDKs).

    - ``extract_memories`` returns the text unchanged (Mirabase extracts the facts).
    - ``remember`` stores one item and waits for the receipt; ``remember_many`` stores a batch in the background
      (``drain_writes`` and ``close`` wait for it), as CrewAI's do.
    - ``recall`` searches the client's Space (or ``spaces``), memories included, and returns ``MemoryMatch`` items
      whose ``record.metadata`` cites the source (``path``, ``version_id``, ``citation_id``). ``depth`` makes no
      difference (one search either way). ``scope`` (other than ``/``), ``categories``, ``source`` and
      ``include_private`` have no Mirabase equivalent and raise ``ValueError`` rather than being ignored: for a
      separate memory, pin another client to its own Space. A failed search returns no matches and is logged.
      Three consecutive failures pause searches for 30 seconds.
    - ``forget``, ``update`` and ``reset`` are not done here: governing memories (forget, correct, review) is
      ``mb.memories`` or the console.

    Pin the client to a Space (``mb.space(id)`` or ``mb.space_for(user_id)``) to keep crews or users apart.
    """

    session_id: str = Field(default_factory=lambda: f"crewai-{uuid.uuid4()}")
    spaces: Sequence[str] | Literal["all"] | None = None
    recall_timeout: float = 3.0
    redact_secrets: bool = True
    memory_instructions: str | None = None

    # Private, so that printing or serialising the memory never shows the client.
    _client: Mirabase = PrivateAttr()
    _failures: int = PrivateAttr(default=0)
    _paused_until: float = PrivateAttr(default=0.0)

    def __init__(self, client: Mirabase, **data: Any) -> None:
        super().__init__(**data)
        self._client = client

    def model_post_init(self, context: Any) -> None:
        # CrewAI builds its local vector store from ``storage`` here; hand it the stand-in instead, then put a plain
        # name back so the memory still serialises (CrewAI checkpoints the crew as JSON).
        self.storage = _NoLocalStorage()
        super().model_post_init(context)
        self.storage = "mirabase"

    def extract_memories(self, content: str) -> list[str]:
        return [content] if content.strip() else []

    def _store(self, contents: list[str], agent_role: str | None, metadata: dict[str, Any] | None) -> str:
        tags = {"source": "crewai"}
        if agent_role:
            tags["agent_role"] = agent_role[:200]
        for name, value in (metadata or {}).items():
            if isinstance(value, str):
                tags[str(name)] = value
        receipt = self._client.conversations.add(
            [{"role": "assistant", "content": text} for text in contents],
            session_id=self.session_id,
            metadata=tags,
            redact_secrets=self.redact_secrets,
            memory_instructions=self.memory_instructions,
        )
        return str(receipt.get("entry_id", ""))

    def _store_in_background(self, contents: list[str], agent_role: str | None, metadata: dict[str, Any] | None) -> str:
        try:
            return self._store(contents, agent_role, metadata)
        except Exception as error:
            # Logged here, before the future completes, so ``drain_writes`` returns after the warning; re-raised so
            # CrewAI still emits its ``MemorySaveFailedEvent``. Nothing reaches the crew.
            _log.warning("Mirabase could not store crew memories: %s", error)
            raise

    def remember(
        self,
        content: str,
        scope: str | None = None,
        categories: list[str] | None = None,
        metadata: dict[str, Any] | None = None,
        importance: float | None = None,
        source: str | None = None,
        private: bool = False,
        agent_role: str | None = None,
        root_scope: str | None = None,
    ) -> MemoryRecord | None:
        if self.read_only or not content.strip():
            return None
        entry_id = self._submit_save(self._store, [content], agent_role, metadata).result()
        return MemoryRecord(
            id=entry_id or str(uuid.uuid4()),
            content=content,
            scope=scope or "/",
            categories=categories or [],
            metadata=metadata or {},
            source=source,
            private=private,
        )

    def remember_many(
        self,
        contents: list[str],
        scope: str | None = None,
        categories: list[str] | None = None,
        metadata: dict[str, Any] | None = None,
        importance: float | None = None,
        source: str | None = None,
        private: bool = False,
        agent_role: str | None = None,
        root_scope: str | None = None,
    ) -> list[MemoryRecord]:
        kept = [text for text in contents if text.strip()]
        if not kept or self.read_only:
            return []
        self._submit_save(self._store_in_background, kept, agent_role, metadata)
        return []

    def recall(
        self,
        query: str,
        scope: str | None = None,
        categories: list[str] | None = None,
        limit: int = 10,
        depth: Literal["shallow", "deep"] = "deep",
        source: str | None = None,
        include_private: bool = False,
    ) -> list[MemoryMatch]:
        _refuse_recall_controls(scope, categories, source, include_private)
        asked = fit(query, SEARCH_QUERY_MAX_CHARS)
        if not asked or limit < 1 or monotonic() < self._paused_until:
            return []
        request: dict[str, Any] = {
            "include": ["memory"],
            "limit": min(limit, _SEARCH_MAX_HITS),
            "options": RequestOptions(timeout=self.recall_timeout, max_retries=0),
        }
        if self.spaces is not None:
            request["spaces"] = self.spaces
        try:
            hits = self._client.search(asked, **request)
        except Exception as error:  # noqa: BLE001 - a failed recall means no memories, never a failed crew
            self._failures += 1
            if self._failures >= _PAUSE_AFTER_FAILURES:
                self._failures = 0
                self._paused_until = monotonic() + _PAUSE_SECONDS
            _log.warning("Mirabase search failed; recalling nothing: %s", error)
            return []
        self._failures = 0
        return [_match(hit) for hit in hits]

    def forget(
        self,
        scope: str | None = None,
        categories: list[str] | None = None,
        older_than: datetime | None = None,
        metadata_filter: dict[str, Any] | None = None,
        record_ids: list[str] | None = None,
    ) -> int:
        raise NotImplementedError("Forget memories in Mirabase with mb.memories.forget(memory_id) or in the console")

    def update(self, record_id: str, *args: Any, **kwargs: Any) -> MemoryRecord:
        raise NotImplementedError("Correct a memory in Mirabase with mb.memories.correct(memory_id, text)")

    def reset(self, scope: str | None = None) -> None:
        raise NotImplementedError("MirabaseMemory does not delete Mirabase data; forget memories with mb.memories")

    def reset_all(self) -> None:
        self.reset()


def _refuse_recall_controls(
    scope: str | None, categories: list[str] | None, source: str | None, include_private: bool
) -> None:
    """CrewAI's recall controls that Mirabase cannot honour. Refused, not ignored: a caller that narrows recall to a
    scope or a category would otherwise get everything back and not know it. CrewAI's own recall calls pass none."""
    refused = []
    if scope not in (None, "", "/"):
        refused.append(f"scope={scope!r}")
    if categories:
        refused.append(f"categories={categories!r}")
    if source is not None:
        refused.append(f"source={source!r}")
    if include_private:
        refused.append("include_private=True")
    if refused:
        raise ValueError(
            f"MirabaseMemory.recall does not support {', '.join(refused)}: Mirabase has no CrewAI scopes, categories "
            "or private records. For a separate memory, pin another client to its own Space "
            "(MirabaseMemory(mb.space_for('...')))."
        )


def _match(hit: dict[str, Any]) -> MemoryMatch:
    metadata = citation_metadata(hit)
    record = MemoryRecord(
        id=f"{hit['version_id']}#{hit['citation_id']}",
        content=hit.get("text") or "",
        scope="/",
        metadata={key: value for key, value in metadata.items() if key != "score"},
    )
    score = hit.get("score")
    return MemoryMatch(
        record=record, score=float(score) if isinstance(score, int | float) else 0.0, match_reasons=["semantic"]
    )
