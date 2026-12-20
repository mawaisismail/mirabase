from __future__ import annotations

import uuid
from dataclasses import replace
from datetime import datetime
from typing import Any, Literal, Sequence, cast, overload

from ._errors import MirabaseConfigError
from ._generated import types
from ._generated.operations import OPERATIONS
from ._http import Paginator, RawResponse, RequestOptions
from ._memory_graph import related_memories
from ._resource import ClientContext, Resource, lazy, one_space
from ._stream import AnswerStream


def _repeatable(options: RequestOptions | None) -> RequestOptions:
    return replace(options or RequestOptions(), repeatable=True)


def _keyed(options: RequestOptions | None) -> RequestOptions:
    """One ``Idempotency-Key`` per call, sent on every retry: the service charges a billable read (search, context,
    answer) once for a key, API key, operation and body seen in the last 24 hours. A caller's own key, or header,
    wins."""
    base = options or RequestOptions()
    headers = dict(base.headers)
    if not any(name.lower() == "idempotency-key" for name in headers):
        headers["Idempotency-Key"] = base.idempotency_key or str(uuid.uuid4())
    return replace(base, repeatable=True, headers=headers)


RetrievalSpaces = Sequence[str] | Literal["all"]
"""Which Spaces a retrieval call reads: a list of ids, or ``"all"`` for every Space the key can read. By default
the Space the client is pinned to (``mb.space(id)`` or ``space=``), else every Space the key can read."""


def _space_ids(space: str | None, spaces: RetrievalSpaces | None, pinned: str | None) -> dict[str, list[str]]:
    # What the caller names wins (``spaces`` before ``space``), then the Space the client is pinned to; with neither,
    # the field is omitted and the server searches everything.
    if isinstance(spaces, str):
        if spaces == "all":
            return {}
        # A single id passed as a string: iterating its characters is never what the caller wants.
        return {"space_ids": [spaces]}
    if spaces is not None:
        return {"space_ids": list(spaces)}
    chosen = space or pinned
    return {} if chosen is None else {"space_ids": [chosen]}


def _one_spaces(spaces: RetrievalSpaces | None, space_ids: RetrievalSpaces | None) -> RetrievalSpaces | None:
    # ``space_ids`` is the REST name of ``spaces``; two different values are a mistake, not a choice.
    if spaces is not None and space_ids is not None:
        same = spaces == space_ids if isinstance(spaces, str) or isinstance(space_ids, str) else list(spaces) == list(space_ids)
        if not same:
            raise MirabaseConfigError(
                "conflicting_spaces",
                '"spaces" and "space_ids" name different Spaces. Pass one of them.',
                "fix_request",
            )
    return spaces if spaces is not None else space_ids


def _request(required: dict[str, Any], scope: dict[str, list[str]], fields: dict[str, Any]) -> dict[str, Any]:
    # Parameters not given stay out of the body so the server applies its defaults.
    return {**{name: value for name, value in fields.items() if value is not None}, **scope, **required}


class SearchHits(list[types.SearchHit]):
    """What ``mb.search`` returns: the list of hits, plus what the response said about the search as a whole."""

    # Identifies this search when you report a problem.
    trace_id: str | None = None
    # True when part of the search failed or timed out, so the hits may be incomplete.
    partial: bool = False
    # With ``explain=True``: how the search ran (terms, candidates per branch, reranking). Each hit has its own ``explain``.
    explain: types.ExplainSummary | None = None
    # Only when Entries in the searched Spaces are still being processed: their text may be missing from these hits.
    # ``GET /v2/spaces/{space_id}/processing`` reports when they become searchable.
    pending_processing: types.PendingProcessing | None = None
    # Only with ``output="memories"``, where ``search`` returns ``SearchMemories`` instead; kept for code that read
    # it from the hits.
    memories: list[types.SearchMemory] | None = None


class SearchMemories(list[types.SearchMemory]):
    """What ``mb.search(query, output="memories")`` returns: the memory statements, best first, plus what the response
    said about the search as a whole."""

    trace_id: str | None = None
    partial: bool = False
    explain: types.ExplainSummary | None = None
    pending_processing: types.PendingProcessing | None = None


class Search(Resource):
    @overload
    def __call__(
        self,
        query: str,
        *,
        space: str | None = None,
        space_id: str | None = None,
        spaces: RetrievalSpaces | None = None,
        space_ids: Sequence[str] | None = None,
        path: str | None = None,
        include: Sequence[Literal["memory"]] | None = None,
        limit: int | None = None,
        filter: types.RetrievalFilter | None = None,
        tier: types.ContextTier | None = None,
        fields: Sequence[types.SearchHitField] | None = None,
        output: Literal["memories"],
        profile: str | None = None,
        rerank: bool | None = None,
        min_score: float | None = None,
        max_per_entry: int | None = None,
        reference_time: str | datetime | None = None,
        as_of: str | datetime | None = None,
        timezone: str | None = None,
        explain: bool | None = None,
        options: RequestOptions | None = None,
    ) -> SearchMemories: ...

    @overload
    def __call__(
        self,
        query: str,
        *,
        space: str | None = None,
        space_id: str | None = None,
        spaces: RetrievalSpaces | None = None,
        space_ids: Sequence[str] | None = None,
        path: str | None = None,
        include: Sequence[Literal["memory"]] | None = None,
        limit: int | None = None,
        filter: types.RetrievalFilter | None = None,
        tier: types.ContextTier | None = None,
        fields: Sequence[types.SearchHitField] | None = None,
        output: Literal["passages"] | None = None,
        profile: str | None = None,
        rerank: bool | None = None,
        min_score: float | None = None,
        max_per_entry: int | None = None,
        reference_time: str | datetime | None = None,
        as_of: str | datetime | None = None,
        timezone: str | None = None,
        explain: bool | None = None,
        options: RequestOptions | None = None,
    ) -> SearchHits: ...

    def __call__(
        self,
        query: str,
        *,
        space: str | None = None,
        space_id: str | None = None,
        spaces: RetrievalSpaces | None = None,
        space_ids: Sequence[str] | None = None,
        path: str | None = None,
        include: Sequence[Literal["memory"]] | None = None,
        limit: int | None = None,
        filter: types.RetrievalFilter | None = None,
        tier: types.ContextTier | None = None,
        fields: Sequence[types.SearchHitField] | None = None,
        output: Literal["passages", "memories"] | None = None,
        profile: str | None = None,
        rerank: bool | None = None,
        min_score: float | None = None,
        max_per_entry: int | None = None,
        reference_time: str | datetime | None = None,
        as_of: str | datetime | None = None,
        timezone: str | None = None,
        explain: bool | None = None,
        options: RequestOptions | None = None,
    ) -> SearchHits | SearchMemories:
        """Find passages by meaning across everything the key can read.

        ``filter`` narrows by ``metadata``, ``source_types`` and the ``occurred_from``/``occurred_to`` range.
        ``reference_time`` and ``timezone`` (an IANA name) say when and where "yesterday" in the query is
        counted from. ``space_ids`` is another spelling of ``spaces``. A file written a moment ago is already
        found, lexically, marked ``freshness: "pending_index"``. The result is a list with ``trace_id`` and
        ``partial``: when ``partial`` is true the hits may be incomplete. ``filter["where"]`` takes ``in``, ``not``,
        ``exists``, ranges and ``and``/``or`` on metadata. ``tier`` (``fast``/``standard``/``deep``), ``rerank``,
        ``min_score``, ``max_per_entry`` and ``profile`` tune retrieval; ``fields`` keeps only those optional hit fields.
        ``explain=True`` adds ``explain`` to each hit (which branches found it, its rank before and after reranking,
        the terms it matched) and to the result; the hits and their order do not change.
        ``output="memories"`` answers with memory statements instead of passages: the call then returns
        ``SearchMemories``, a list of ``{id, kind, text, entry_id, ...}`` (far fewer tokens than passages) with the
        same ``trace_id``, ``partial``, ``explain`` and ``pending_processing``.
        """
        space = one_space(space, space_id)
        scope = _space_ids(space, _one_spaces(spaces, space_ids), self._context.pinned_space)
        fields = {
            "output": output,
            "path": path,
            "include": include,
            "limit": limit,
            "filter": filter,
            "tier": tier,
            "fields": fields,
            "profile": profile,
            "rerank": rerank,
            "min_score": min_score,
            "max_per_entry": max_per_entry,
            "reference_time": reference_time,
            "as_of": as_of,
            "timezone": timezone,
            "explain": explain,
        }
        request = cast(types.SearchRequest, _request({"query": query}, scope, fields))
        response = self._ops.retrieval_search(body=request, options=_keyed(options))
        if output == "memories":
            # The hit list is empty with ``output="memories"``: return the statements, not an empty list.
            found = SearchMemories(response.get("memories") or [])
            found.trace_id = response.get("trace_id")
            found.partial = bool(response.get("partial", False))
            found.explain = response.get("explain")
            found.pending_processing = response.get("pending_processing")
            return found
        hits = SearchHits(response["data"])
        hits.trace_id = response.get("trace_id")
        hits.partial = bool(response.get("partial", False))
        hits.explain = response.get("explain")
        hits.pending_processing = response.get("pending_processing")
        hits.memories = response.get("memories")
        return hits


class Context(Resource):
    def __call__(
        self,
        task: str,
        *,
        space: str | None = None,
        space_id: str | None = None,
        spaces: RetrievalSpaces | None = None,
        space_ids: Sequence[str] | None = None,
        purpose: types.ContextPurpose | None = None,
        weights: types.ContextWeights | None = None,
        tier: types.ContextTier | None = None,
        budget_tokens: int | None = None,
        have_memory_etag: str | None = None,
        filter: types.RetrievalFilter | None = None,
        render: Literal["text", "compact", "json"] | None = None,
        detail: Literal["graded", "full", "card"] | None = None,
        profile: str | None = None,
        rerank: bool | None = None,
        min_score: float | None = None,
        max_per_entry: int | None = None,
        reference_time: str | datetime | None = None,
        as_of: str | datetime | None = None,
        timezone: str | None = None,
        explain: bool | None = None,
        options: RequestOptions | None = None,
    ) -> types.ContextResponse:
        """Assemble the context for a task within a token budget.

        ``route`` in the response explains which sources were used and why. The response carries
        ``rendered["text"]``: the pack laid out for a prompt. ``render="compact"`` (the service's default) is the
        shortest layout, and ``budget_tokens`` (default 2500) counts that text. ``render="text"`` is a longer
        layout and ``render="json"`` leaves ``rendered`` out; with both, ``budget_tokens`` (default 4000) counts
        the JSON response. ``detail="full"`` gives every item its passage; the compact default is graded (the first
        items in full, the rest as one-line pointers); ``detail="card"`` grades the same way but hands items whose
        Entry has a summary over as short file cards instead of pointers. ``space_ids`` is another spelling of ``spaces``. ``explain=True`` adds ``explain`` to each item and to the response.
        """
        space = one_space(space, space_id)
        scope = _space_ids(space, _one_spaces(spaces, space_ids), self._context.pinned_space)
        fields = {
            "purpose": purpose,
            "weights": weights,
            "tier": tier,
            "budget_tokens": budget_tokens,
            "have_memory_etag": have_memory_etag,
            "filter": filter,
            "render": render,
            "detail": detail,
            "profile": profile,
            "rerank": rerank,
            "min_score": min_score,
            "max_per_entry": max_per_entry,
            "reference_time": reference_time,
            "as_of": as_of,
            "timezone": timezone,
            "explain": explain,
        }
        request = cast(types.ContextRequest, _request({"task": task}, scope, fields))
        return self._ops.retrieval_build_context(body=request, options=_keyed(options))

    def feedback(
        self, pack_id: str, used_citation_ids: Sequence[str], *, options: RequestOptions | None = None
    ) -> None:
        """Report which citations of a pack were actually used."""
        self._ops.retrieval_context_feedback(
            pack_id=pack_id, body={"used_citation_ids": list(used_citation_ids)}, options=_repeatable(options)
        )


class Answer(Resource):
    def __call__(
        self,
        question: str,
        *,
        space: str | None = None,
        space_id: str | None = None,
        spaces: RetrievalSpaces | None = None,
        space_ids: Sequence[str] | None = None,
        purpose: types.ContextPurpose | None = None,
        weights: types.ContextWeights | None = None,
        tier: types.ContextTier | None = None,
        budget_tokens: int | None = None,
        history: Sequence[types.AnswerTurn] | None = None,
        output_language: str | None = None,
        filter: types.RetrievalFilter | None = None,
        include: Sequence[Literal["evidence"]] | None = None,
        profile: str | None = None,
        rerank: bool | None = None,
        min_score: float | None = None,
        max_per_entry: int | None = None,
        reference_time: str | datetime | None = None,
        as_of: str | datetime | None = None,
        timezone: str | None = None,
        explain: bool | None = None,
        stream: bool | None = None,
        options: RequestOptions | None = None,
    ) -> types.Answer:
        """Answer a question from the evidence ``context`` would pick, citing it as ``[cN]``.

        ``citations`` lists only what the answer cites. Needs ``knowledge:answer``. Retried like a read: the call
        carries one ``Idempotency-Key`` on every attempt (``RequestOptions(idempotency_key=...)`` chooses it), and the
        service does not charge a repeat of it again. When you run your own model, ``context`` is usually what you want.
        ``explain=True`` adds ``explain`` to each citation and, on the answer, which citations each sentence uses.
        To read the answer as it is written, use ``answer.stream``; ``stream=True`` here is an error.
        """
        space = one_space(space, space_id)
        if stream:
            raise MirabaseConfigError(
                "stream_not_supported",
                "answer() returns the whole answer. Use answer.stream() to stream it.",
                "use_answer_stream",
            )
        request = self._body(
            question, space, spaces, space_ids, purpose, weights, tier, budget_tokens, history, output_language,
            filter, include, reference_time, timezone, profile, rerank, min_score, max_per_entry, explain, as_of,
        )  # fmt: skip
        return self._ops.retrieval_answer(body=request, options=_keyed(options))

    @lazy
    def stream(
        self,
        question: str,
        *,
        space: str | None = None,
        space_id: str | None = None,
        spaces: RetrievalSpaces | None = None,
        space_ids: Sequence[str] | None = None,
        purpose: types.ContextPurpose | None = None,
        weights: types.ContextWeights | None = None,
        tier: types.ContextTier | None = None,
        budget_tokens: int | None = None,
        history: Sequence[types.AnswerTurn] | None = None,
        output_language: str | None = None,
        filter: types.RetrievalFilter | None = None,
        include: Sequence[Literal["evidence"]] | None = None,
        profile: str | None = None,
        rerank: bool | None = None,
        min_score: float | None = None,
        max_per_entry: int | None = None,
        reference_time: str | datetime | None = None,
        as_of: str | datetime | None = None,
        timezone: str | None = None,
        explain: bool | None = None,
        options: RequestOptions | None = None,
    ) -> AnswerStream:
        """``answer``, read as it is written. Takes what ``answer`` takes.

        Iterate the result for events, each a dict with a ``type``: ``start`` (once, when retrieval is done),
        ``delta`` (``text`` to append), ``replace`` (the text so far is void; the final event has the answer)
        and ``final`` (``answer`` is what ``mb.answer`` returns). A failure is raised as ``MirabaseError``.
        Nothing is sent until the stream is entered with ``with`` or iterated. Opening it is retried with the same
        ``Idempotency-Key``; a stream that has started is not retried, and a streamed answer is charged when it
        completes.
        """
        space = one_space(space, space_id)
        keyed = _keyed(options)
        request = self._body(
            question, space, spaces, space_ids, purpose, weights, tier, budget_tokens, history, output_language,
            filter, include, reference_time, timezone, profile, rerank, min_score, max_per_entry, explain, as_of,
        )  # fmt: skip
        operation = {**OPERATIONS["Retrieval_answer"], "response_kind": "raw"}
        http = self._http

        def open_response() -> RawResponse:
            return http.send(
                operation,
                path_params={},
                query={},
                headers={"Accept": "text/event-stream"},
                body={**request, "stream": True},
                options=keyed,
            )

        return AnswerStream(open_response, operation)

    def _body(
        self,
        question: str,
        space: str | None,
        spaces: RetrievalSpaces | None,
        space_ids: Sequence[str] | None,
        purpose: types.ContextPurpose | None,
        weights: types.ContextWeights | None,
        tier: types.ContextTier | None,
        budget_tokens: int | None,
        history: Sequence[types.AnswerTurn] | None,
        output_language: str | None,
        filter: types.RetrievalFilter | None,
        include: Sequence[Literal["evidence"]] | None,
        reference_time: str | datetime | None,
        timezone: str | None,
        profile: str | None,
        rerank: bool | None,
        min_score: float | None,
        max_per_entry: int | None,
        explain: bool | None = None,
        as_of: str | datetime | None = None,
    ) -> types.AnswerRequest:
        scope = _space_ids(space, _one_spaces(spaces, space_ids), self._context.pinned_space)
        fields = {
            "purpose": purpose,
            "weights": weights,
            "tier": tier,
            "budget_tokens": budget_tokens,
            "history": history,
            "output_language": output_language,
            "filter": filter,
            "include": include,
            "profile": profile,
            "rerank": rerank,
            "min_score": min_score,
            "max_per_entry": max_per_entry,
            "reference_time": reference_time,
            "as_of": as_of,
            "timezone": timezone,
            "explain": explain,
        }
        return cast(types.AnswerRequest, _request({"question": question}, scope, fields))


class Memories(Resource):
    """Governed memory."""

    @lazy
    def list(
        self,
        *,
        scope: types.MemoryScope | None = None,
        status: types.MemoryStatus | None = None,
        space: str | None = None,
        space_id: str | None = None,
        spaces: Literal["all"] | None = None,
        kind: str | None = None,
        entry: str | None = None,
        q: str | None = None,
        as_of: str | datetime | None = None,
        limit: int | None = None,
        options: RequestOptions | None = None,
    ) -> Paginator[types.Memory]:
        """Newest first. ``kind`` keeps one kind (``preference``, ``decision``, ...); ``entry`` keeps what came
        from one Entry, such as the conversation you just ingested; ``q`` keeps the memories whose text contains
        it (a literal match, not retrieval). On a pinned client, the memories of its Space, without account
        memory (``spaces="all"`` lifts the pin).

        ``as_of`` (an RFC 3339 time within the last 90 days) lists the project and agent memories as they stood at
        that moment: recorded by then, with the status and the replacements known then. Forgotten memories never
        come back, and account memories have no history."""
        space = one_space(space, space_id)
        space_id = self._space_filter(space, spaces)
        return Paginator(
            lambda cursor: self._ops.memories_list(
                cursor=cursor,
                limit=limit,
                scope=scope,
                status=status,
                space_id=space_id,
                kind=kind,
                entry_id=entry,
                q=q,
                as_of=as_of,
                options=options,
            )
        )

    def create(
        self,
        body: types.CreateMemoryRequest | None = None,
        *,
        scope: types.MemoryScope | None = None,
        kind: str | None = None,
        text: str | None = None,
        space_id: str | None = None,
        pinned: bool | None = None,
        applies_when: Sequence[str] | None = None,
        options: RequestOptions | None = None,
    ) -> types.Memory:
        """Write one memory, as a request dict or as keywords::

            mb.memories.create({"scope": "project", "kind": "preference", "text": "Use pnpm, not npm."})
            mb.memories.create(scope="project", kind="preference", text="Use pnpm, not npm.")

        ``project`` and ``agent`` scopes use the default Space unless ``space_id`` is set."""
        if isinstance(applies_when, str):
            raise TypeError("memories.create() applies_when= takes a list of strings, not a string")
        fields: dict[str, Any] = {
            "scope": scope,
            "kind": kind,
            "text": text,
            "space_id": space_id,
            "pinned": pinned,
            "applies_when": None if applies_when is None else list(applies_when),
        }
        named = {key: value for key, value in fields.items() if value is not None}
        if body is None:
            missing = [key for key in ("scope", "kind", "text") if key not in named]
            if missing:
                raise TypeError(f"memories.create() needs a request dict or {', '.join(missing)}=")
            body = cast(types.CreateMemoryRequest, named)
        elif named:
            raise TypeError("memories.create() takes a request dict or keywords, not both")
        if body["scope"] in ("project", "agent") and "space_id" not in body:
            body = {**body, "space_id": self._space(None)}
        return self._ops.memories_create(body=body, options=options)

    def get(
        self, memory_id: str, *, as_of: str | datetime | None = None, options: RequestOptions | None = None
    ) -> types.Memory:
        """One memory. With ``as_of``, as it stood at that moment (404 when it was not held then)."""
        return self._ops.memories_read(memory_id=memory_id, as_of=as_of, options=options)

    def update(
        self, memory_id: str, body: types.UpdateMemoryRequest, *, options: RequestOptions | None = None
    ) -> types.Memory:
        return self._ops.memories_update(memory_id=memory_id, body=body, options=options)

    def forget(
        self,
        memory_id: str,
        *,
        mode: Literal["forget", "erase"] | None = None,
        options: RequestOptions | None = None,
    ) -> types.MemoryForgetReceipt:
        """Forget a memory: hidden from every read and kept, so ``restore`` can bring it back. ``mode="erase"``
        removes it for good instead. An account memory is always erased (``restorable`` is false)."""
        return self._ops.memories_forget(memory_id=memory_id, mode=mode, options=options)

    def erase(self, memory_id: str, *, options: RequestOptions | None = None) -> types.MemoryForgetReceipt:
        """Erase a memory for good, whether in effect or forgotten: ``forget(id, mode="erase")``."""
        return self._ops.memories_forget(memory_id=memory_id, mode="erase", options=options)

    def restore(self, memory_id: str, *, options: RequestOptions | None = None) -> types.MemoryRestoreReceipt:
        """Bring back a forgotten memory and what was forgotten with it. List them with ``list(status="forgotten")``."""
        return self._ops.memories_restore(memory_id=memory_id, options=options)

    def review(self, memory_id: str, decision: str, *, options: RequestOptions | None = None) -> types.Memory:
        """Confirm or reject a candidate memory."""
        return self._ops.memories_review(
            memory_id=memory_id,
            body={"decision": decision},  # type: ignore[typeddict-item]
            options=options,
        )

    def correct(self, memory_id: str, text: str, *, options: RequestOptions | None = None) -> types.Memory:
        """Write a replacement and close the old memory's validity."""
        return self._ops.memories_correct(memory_id=memory_id, body={"text": text}, options=options)

    def undo(self, memory_id: str, *, options: RequestOptions | None = None) -> types.MemoryUndoReceipt:
        return self._ops.memories_undo(memory_id=memory_id, options=options)

    def provenance(self, memory_id: str, *, options: RequestOptions | None = None) -> types.MemoryProvenance:
        """Where a memory came from."""
        return self._ops.memories_provenance(memory_id=memory_id, options=options)

    def related(
        self,
        memory_id: str,
        *,
        relations: Sequence[str] | None = None,
        direction: Literal["out", "in", "both"] | None = None,
        depth: int | None = None,
        limit: int | None = None,
        evidence: bool = False,
        options: RequestOptions | None = None,
    ) -> types.RelatedMemories:
        """The memories related to this one; on deployments with memory linking enabled (``_memory_graph.py``)."""
        return related_memories(
            self._context, memory_id, relations=relations, direction=direction, depth=depth, limit=limit,
            evidence=evidence, options=options,
        )

    @lazy
    def forget_requests(
        self,
        *,
        space: str | None = None,
        space_id: str | None = None,
        spaces: Literal["all"] | None = None,
        limit: int | None = None,
        options: RequestOptions | None = None,
    ) -> Paginator[types.ForgetRequest]:
        """Requests to forget said in ingested conversations ("forget what I told you about X"), newest first,
        each with the memories it retired. On a pinned client, the requests of its Space."""
        space = one_space(space, space_id)
        space_id = self._space_filter(space, spaces)
        return Paginator(
            lambda cursor: self._ops.forget_requests_list(cursor=cursor, limit=limit, space_id=space_id, options=options)
        )

    def undo_forget_request(
        self, request_id: str, *, options: RequestOptions | None = None
    ) -> types.ForgetRequestUndoReceipt:
        """Undo a request to forget: its memories come back and the request is withdrawn. Needs ``memory:confirm``."""
        return self._ops.forget_requests_undo(request_id=request_id, options=options)


class Checkpoints(Resource):
    @lazy
    def list(
        self,
        branch_id: str,
        *,
        space: str | None = None,
        space_id: str | None = None,
        limit: int | None = None,
        options: RequestOptions | None = None,
    ) -> Paginator[types.Checkpoint]:
        """Newest first."""
        space = one_space(space, space_id)
        return Paginator(
            lambda cursor: self._ops.branches_list_checkpoints(
                space_id=self._space(space), branch_id=branch_id, cursor=cursor, limit=limit, options=options
            )
        )

    def create(
        self,
        branch_id: str,
        name: str,
        *,
        git: dict[str, Any] | None = None,
        space: str | None = None,
        space_id: str | None = None,
        options: RequestOptions | None = None,
    ) -> types.Checkpoint:
        """Save the branch's own changes. ``git`` is stored and returned as sent."""
        space = one_space(space, space_id)
        body: dict[str, Any] = {"name": name}
        if git is not None:
            body["git"] = git
        return self._ops.branches_create_checkpoint(
            space_id=self._space(space), branch_id=branch_id, body=body, options=options
        )


class BranchObjects(Resource):
    """Opaque blobs on a branch, such as Git bundles: never in ``tree`` or ``changes``, never merged."""

    def put(
        self,
        branch_id: str,
        sha256: str,
        content: bytes,
        *,
        content_type: str = "application/octet-stream",
        space: str | None = None,
        space_id: str | None = None,
        options: RequestOptions | None = None,
    ) -> types.BranchObject:
        """Writing an object the branch already has is harmless."""
        space = one_space(space, space_id)
        return self._ops.branches_put_object(
            space_id=self._space(space),
            branch_id=branch_id,
            sha256=sha256,
            body=content,
            content_type=content_type,
            options=options,
        )

    def head(
        self, branch_id: str, sha256: str, *, space: str | None = None, options: RequestOptions | None = None
    ) -> int:
        """The size in bytes. A missing object is 404 ``object_not_found``."""
        response = self._ops.branches_head_object(
            space_id=self._space(space), branch_id=branch_id, sha256=sha256, options=options
        )
        return int(response.headers.get("Content-Length", 0))

    def get(
        self, branch_id: str, sha256: str, *, space: str | None = None, options: RequestOptions | None = None
    ) -> bytes:
        """Works on merged and abandoned branches until they are reclaimed."""
        return self._ops.branches_get_object(
            space_id=self._space(space), branch_id=branch_id, sha256=sha256, options=options
        ).read()


class Branches(Resource):
    """Copy-on-write branches over a Space. Reads check the branch first and fall through to main's latest.

    Write into a branch with ``branch=`` on ``mb.files`` and ``mb.tree``, follow it with
    ``mb.changes.watch(branch=...)``. Content on a branch is not parsed, indexed or turned into memories
    until it is merged.
    """

    def __init__(self, context: ClientContext) -> None:
        super().__init__(context)
        self.checkpoints = Checkpoints(context)
        self.objects = BranchObjects(context)

    @lazy
    def list(
        self, *, space: str | None = None, limit: int | None = None, options: RequestOptions | None = None
    ) -> Paginator[types.Branch]:
        return Paginator(
            lambda cursor: self._ops.branches_list(
                space_id=self._space(space), cursor=cursor, limit=limit, options=options
            )
        )

    def create(
        self, body: types.CreateBranchRequest, *, space: str | None = None, options: RequestOptions | None = None
    ) -> types.Branch:
        """409 ``branch_name_taken`` and ``branch_limit_reached`` tell the two refusals apart."""
        return self._ops.branches_create(space_id=self._space(space), body=body, options=options)

    def get(self, branch_id: str, *, space: str | None = None, options: RequestOptions | None = None) -> types.Branch:
        """``main_changed_paths`` shows how far the main line has moved on."""
        return self._ops.branches_read(space_id=self._space(space), branch_id=branch_id, options=options)

    def update(
        self,
        branch_id: str,
        body: types.UpdateBranchRequest,
        *,
        space: str | None = None,
        space_id: str | None = None,
        options: RequestOptions | None = None,
    ) -> types.Branch:
        """Rename or renew. Setting ``ttl_days`` moves ``expires_at`` to now plus that many days."""
        space = one_space(space, space_id)
        return self._ops.branches_update(space_id=self._space(space), branch_id=branch_id, body=body, options=options)

    def abandon(
        self, branch_id: str, *, space: str | None = None, options: RequestOptions | None = None
    ) -> types.Branch:
        """Stays readable for 7 days, then is reclaimed. Abandoning twice is fine; a merged branch is 409."""
        return self._ops.branches_abandon(space_id=self._space(space), branch_id=branch_id, options=options)

    def rollback(
        self, branch_id: str, checkpoint_id: str, *, space: str | None = None, options: RequestOptions | None = None
    ) -> types.Branch:
        """Return to a checkpoint. Later checkpoints stay. Older ``changes`` cursors become 410."""
        return self._ops.branches_rollback(
            space_id=self._space(space),
            branch_id=branch_id,
            body={"checkpoint_id": checkpoint_id},
            options=options,
        )

    @lazy
    def diff(
        self,
        branch_id: str,
        *,
        path: str | None = None,
        limit: int | None = None,
        space: str | None = None,
        space_id: str | None = None,
        options: RequestOptions | None = None,
    ) -> Paginator[types.BranchDiffItem]:
        """Paths this branch changed, text files with a unified diff. ``path`` narrows to a file or directory."""
        space = one_space(space, space_id)
        return Paginator(
            lambda cursor: self._ops.branches_diff(
                space_id=self._space(space), branch_id=branch_id, path=path, cursor=cursor, limit=limit, options=options
            )
        )

    def merge(
        self,
        branch_id: str,
        body: types.MergeRequest,
        *,
        space: str | None = None,
        space_id: str | None = None,
        options: RequestOptions | None = None,
    ) -> types.MergeResult:
        """Write the branch into main, all paths or none.

        A conflict is 409 ``merge_conflict`` with the paths in ``error.conflicts`` unless ``on_conflict``
        says otherwise. ``merged_items`` and ``skipped_items`` have the versions and the reasons.
        """
        space = one_space(space, space_id)
        merged = self._ops.branches_merge(space_id=self._space(space), branch_id=branch_id, body=body, options=options)
        # Without ``Prefer: respond-async`` the answer is never a job.
        return cast(types.MergeResult, merged)

    def start_merge(
        self,
        branch_id: str,
        body: types.MergeRequest,
        *,
        space: str | None = None,
        space_id: str | None = None,
        options: RequestOptions | None = None,
    ) -> types.MergeResult | types.JobReceipt:
        """``merge`` with ``Prefer: respond-async``: over 1000 paths it runs as a job and the result is a
        ``JobReceipt`` (follow it with ``mb.jobs.get``); otherwise it merges right away."""
        space = one_space(space, space_id)
        return self._ops.branches_merge(
            space_id=self._space(space), branch_id=branch_id, body=body, prefer="respond-async", options=options
        )
