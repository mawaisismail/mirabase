from __future__ import annotations

import json
import time
from dataclasses import replace
from datetime import datetime
from typing import Any, Callable, Literal, Mapping, Sequence, TypeVar, cast

from ._errors import MirabaseError
from ._files import instant
from ._generated import types
from ._http import Paginator, RequestOptions
from ._memory_graph import memory_graph
from ._resource import ClientContext, Resource, lazy, one_space

# An Entry by id, or by the path of its file: ``{"path": "/a.md"}``, with ``space`` (or ``space_id``) for a Space other
# than the client's.
EntryRef = str | Mapping[str, str]


def _repeatable(options: RequestOptions | None) -> RequestOptions:
    return replace(options or RequestOptions(), repeatable=True)


def _repeated_cursor() -> MirabaseError:
    # A cursor the list already gave would read the same pages again, forever. Same code and wording as
    # ``Paginator.pages()`` in ``_http.py``.
    return MirabaseError(
        status=0,
        code="pagination_cursor_repeated",
        message="The list returned a next_cursor it had already returned; "
        "stopped instead of reading the same pages again.",
        retryable=False,
    )


_Status = TypeVar("_Status")


def _poll_processing(
    sleep: Callable[[float], None],
    read: Callable[[], _Status],
    settled: Callable[[_Status], bool],
    *,
    subject: str,
    operation: str,
    timeout: float,
    poll_interval: float,
    on_progress: Callable[[_Status], None] | None,
) -> _Status:
    deadline = time.monotonic() + timeout
    delay = poll_interval
    while True:
        status = read()
        if on_progress is not None:
            on_progress(status)
        if settled(status):
            return status
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            raise MirabaseError(
                status=0,
                code="wait_timeout",
                message=f"{subject} is still processing after {timeout:g} s",
                action="wait_and_retry",
                retryable=True,
                operation=operation,
            )
        sleep(min(delay, remaining))
        delay = min(delay * 1.5, 5.0)


class _ByEntry(Resource):
    def _entry_id(self, entry: EntryRef, options: RequestOptions | None = None) -> str:
        if isinstance(entry, str):
            return entry
        space = self._space(one_space(entry.get("space"), entry.get("space_id")))
        response = self._ops.files_head(space_id=space, path=entry["path"], options=options)
        return response.headers.get("Mirabase-Entry-Id", "")


class Entries(_ByEntry):
    @lazy
    def list(
        self,
        *,
        space: str | None = None,
        space_id: str | None = None,
        spaces: Literal["all"] | None = None,
        trashed: bool | None = None,
        metadata: Mapping[str, str] | None = None,
        q: str | None = None,
        state: types.KnowledgeState | None = None,
        limit: int | None = None,
        options: RequestOptions | None = None,
    ) -> Paginator[types.Entry]:
        """Every Entry the key can read, or on a pinned client the Entries of its Space (``spaces="all"`` lifts
        the pin). Order is stable but not by time.

        ``trashed=True`` lists the trash instead: Entries that were deleted and can still be restored. Each
        has ``trash``, with ``deleted_at`` and, for a file, the ``path`` it had. ``metadata`` keeps the Entries
        whose metadata has every one of these values, such as ``{"status": "final"}``. ``q`` keeps the Entries
        whose title or file path contains it, ignoring case (a literal match, not search); ``state`` keeps the
        Entries in one processing state, such as ``"failed"``.
        """
        space = one_space(space, space_id)
        match = None if metadata is None else json.dumps(dict(metadata), ensure_ascii=False, separators=(",", ":"))
        space_id = self._space_filter(space, spaces)
        return Paginator(
            lambda cursor: self._ops.entries_list(
                cursor=cursor, limit=limit, space_id=space_id, trashed=trashed, metadata=match, q=q, state=state,
                options=options,
            )
        )

    def card(self, entry: EntryRef, *, options: RequestOptions | None = None) -> types.FileCard:
        """The File Card of an Entry: summary, outline, memories, table shape and related Entries, without reading it."""
        return self._ops.entries_card(entry_id=self._entry_id(entry, options), options=options)

    def dossier(self, entry: EntryRef, *, days: int | None = None, options: RequestOptions | None = None) -> types.SourceDossier:
        """The source dossier of an Entry: who stored each version, its metadata, how it was processed and what came out,
        its dates, related sources and why, and how it was used in the last ``days``. On deployments with the knowledge
        layer enabled; not for keys with a ``metadata_scope``."""
        return self._ops.dossiers_entry(entry_id=self._entry_id(entry, options), days=days, options=options)

    def get(self, entry: EntryRef, *, options: RequestOptions | None = None) -> types.Entry:
        return self._ops.entries_read(entry_id=self._entry_id(entry, options), options=options)

    def update(
        self,
        entry: EntryRef,
        *,
        title: str | None = None,
        metadata: types.Metadata | None = None,
        metadata_patch: Mapping[str, str | list[str] | None] | None = None,
        memory_exclude: bool | None = None,
        occurred_at: str | datetime | None = None,
        clear_occurred_at: bool = False,
        options: RequestOptions | None = None,
    ) -> types.Entry:
        """Send at least one field.

        A new ``title`` is a new version; a file's title is its name, so rename it with ``mb.tree.move``.
        ``metadata`` replaces the Entry's metadata as a whole (``{}`` clears it) and makes no version.
        ``metadata_patch`` changes it key by key instead: a value sets the key, ``None`` removes it, and the
        keys you do not mention stay, so two callers changing different keys do not overwrite each other.
        ``memory_exclude=True`` retires the facts distilled from the Entry and stops distilling it.
        ``occurred_at`` (an aware ``datetime`` or an RFC 3339 string with an offset) sets when the source
        happened; ``clear_occurred_at=True`` removes it, and retrieval's time filter goes back to when the
        Entry was written.
        """
        body: types.UpdateEntryRequest = {}
        if title is not None:
            body["title"] = title
        if metadata is not None:
            body["metadata"] = metadata
        if metadata_patch is not None:
            body["metadata_patch"] = dict(metadata_patch)
        if memory_exclude is not None:
            body["memory_exclude"] = memory_exclude
        if clear_occurred_at:
            body["occurred_at"] = None
        elif occurred_at is not None:
            body["occurred_at"] = cast(str, instant(occurred_at))
        return self._ops.entries_update(
            entry_id=self._entry_id(entry, options), body=body, options=_repeatable(options)
        )

    def delete(
        self, entry: EntryRef, *, if_match: str | None = None, options: RequestOptions | None = None
    ) -> types.FileDeletion:
        """Move the Entry to the trash; ``restore`` brings it back and ``purge`` erases it."""
        return self._ops.entries_delete(
            entry_id=self._entry_id(entry, options), if_match=if_match, options=options
        )

    def content(
        self,
        entry: EntryRef,
        *,
        view: types.ContentView,
        version: str | None = None,
        as_of: str | datetime | None = None,
        offset: int | None = None,
        max_chars: int | None = None,
        options: RequestOptions | None = None,
    ) -> types.EntryContent:
        """The same extracted views as ``mb.files.view``, by id. ``as_of`` (an RFC 3339 time, however old) reads
        the version the Entry had at that moment; not with ``version``.

        With ``view="text"``, ``offset`` and ``max_chars`` read a window of a long text (other views answer 422).
        A window that does not reach the end has ``content_window.truncated`` and a ``content_window.next_offset``.
        ``max_chars`` is 1 to 100,000, and 16,000 when only ``offset`` is given."""
        response = self._ops.entries_content(
            entry_id=self._entry_id(entry, options),
            view=view,
            version=version,
            as_of=as_of,
            offset=offset,
            max_chars=max_chars,
            options=options,
        )
        return json.loads(response.read())

    def content_url(
        self,
        entry: EntryRef,
        *,
        version: str | None = None,
        as_of: str | datetime | None = None,
        expires_in: int | None = None,
        options: RequestOptions | None = None,
    ) -> types.ContentUrl:
        """A signed URL for the original bytes, valid for ``expires_in`` seconds (60 to 300, default 60).

        Until it expires anyone holding it can fetch them, so handle it like the key. ``as_of`` signs the version the
        Entry had at that moment.
        """
        return self._ops.entries_content_url(
            entry_id=self._entry_id(entry, options),
            version=version,
            as_of=as_of,
            expires_in=expires_in,
            options=options,
        )

    def processing(self, entry: EntryRef, *, options: RequestOptions | None = None) -> types.EntryProcessing:
        return self._ops.entries_processing(entry_id=self._entry_id(entry, options), options=options)

    def memory_changes(
        self, entry: EntryRef, *, options: RequestOptions | None = None
    ) -> list[types.MemoryChange] | None:
        """What distilling a conversation batch changed in memory: each memory as ``added``, ``updated`` (with the
        value it ``replaces``) or ``unchanged``. ``None`` until distillation has finished, and for an Entry that is
        not a conversation."""
        processing = self._ops.entries_processing(
            entry_id=self._entry_id(entry, options), include="memory_changes", options=options
        )
        return processing.get("memory_changes")

    def wait_until(
        self,
        entry: EntryRef,
        *,
        until: Literal["searchable", "ready"] = "searchable",
        on_progress: Callable[[types.EntryProcessing], None] | None = None,
        timeout: float = 600.0,
        poll_interval: float = 1.0,
        options: RequestOptions | None = None,
    ) -> types.EntryProcessing:
        """Poll the Entry's processing until search finds it (``until="searchable"``: ``stage`` is ``enriching`` or
        ``ready``) or until every step has finished (``until="ready"``), and return the last status.

        A failed version is returned, not raised: read ``error``. ``on_progress`` gets every status read, with
        ``stage``, ``progress`` and ``queue``; on ``AsyncMirabase`` it runs on a worker thread. Raises
        ``MirabaseError`` with code ``wait_timeout`` when the time runs out; processing continues. Later polls back
        off to five seconds."""
        entry_id = self._entry_id(entry, options)

        def settled(status: types.EntryProcessing) -> bool:
            stage = status.get("stage")
            return stage in ("failed", "ready") or (until == "searchable" and stage == "enriching")

        return _poll_processing(
            self._http.sleep,
            lambda: self._ops.entries_processing(entry_id=entry_id, options=options),
            settled,
            subject=f"Entry {entry_id}",
            operation="Entries_processing",
            timeout=timeout,
            poll_interval=poll_interval,
            on_progress=on_progress,
        )

    def reprocess(self, entry: EntryRef, *, options: RequestOptions | None = None) -> types.JobReceipt:
        return self._ops.entries_reprocess(entry_id=self._entry_id(entry, options), options=options)

    def restore(self, entry_id: str, *, options: RequestOptions | None = None) -> types.Entry:
        return self._ops.entries_restore(entry_id=entry_id, options=options)

    def purge(self, entry: EntryRef, *, options: RequestOptions | None = None) -> types.JobReceipt:
        """Erase the Entry for good, live or trashed. Requires owner and ``knowledge:manage``."""
        return self._ops.entries_purge(entry_id=self._entry_id(entry, options), options=options)

    def purge_trash(
        self, *, delete_batch_id: str | None = None, space: str | None = None, options: RequestOptions | None = None
    ) -> types.PurgeTrashReceipt:
        """Erase what is in a Space's trash, at most 100 Entries a call: while ``has_more`` is true, call again.
        ``delete_batch_id`` erases only what one delete removed. Requires owner and ``knowledge:manage``."""
        body: types.PurgeTrashRequest = {} if delete_batch_id is None else {"delete_batch_id": delete_batch_id}
        return self._ops.trash_purge(space_id=self._space(space), body=body, options=options)

    def ingest(
        self, body: types.IngestRequest, *, space: str | None = None, options: RequestOptions | None = None
    ) -> types.IngestReceipt:
        """Bring in something without a path: a URL, or text. Follow the receipt's ``job_id``."""
        return self._ops.ingest_ingest(space_id=self._space(space), body=body, options=options)


class Conversations(Resource):
    def add(
        self,
        messages: Sequence[types.ConversationMessage],
        *,
        session_id: str,
        space: str | None = None,
        space_id: str | None = None,
        title: str | None = None,
        metadata: types.Metadata | None = None,
        redact_secrets: bool | None = None,
        memory_instructions: str | None = None,
        memory_exclude: bool | None = None,
        memory_output_language: str | None = None,
        wait: int | None = None,
        wait_for_memories: int | None = None,
        idempotency_key: str | None = None,
        options: RequestOptions | None = None,
    ) -> types.IngestReceipt:
        """Store a batch of chat messages as one Entry; memories are distilled from it afterwards.

        ``messages`` are ``{"role", "content"}`` the way chat APIs write them, and ``session_id`` is your id for
        the conversation. The same as ``mb.entries.ingest({"kind": "conversation", ...})``. ``wait`` holds the
        response up to that many seconds (at most 10) for processing; otherwise follow the receipt's
        ``job_id``. Sending a batch identical to one this key already stored in the Space returns the stored Entry's receipt
        with ``deduplicated: True`` instead of a second Entry; ``idempotency_key`` is still checked first.

        ``memory_output_language`` (``en``, ``zh-CN``, ``pt-BR``...) has the memories written in that language.
        ``wait_for_memories`` holds the response up to that many seconds (at most 30) until the batch is distilled:
        the receipt then carries ``memory_changes``, the memories it added, updated or left unchanged. When that
        takes longer the receipt has ``memory.state == "pending"``; read the changes later with
        ``mb.entries.memory_changes(receipt["entry_id"])``. It takes precedence over ``wait``.
        """
        space = one_space(space, space_id)
        body: dict[str, Any] = {"kind": "conversation", "session_id": session_id, "messages": list(messages)}
        optional = {
            "title": title,
            "metadata": metadata,
            "redact_secrets": redact_secrets,
            "memory_instructions": memory_instructions,
            "memory_exclude": memory_exclude,
            "memory_output_language": memory_output_language,
        }
        body.update({name: value for name, value in optional.items() if value is not None})
        return self._ops.ingest_ingest(
            space_id=self._space(space),
            body=cast(types.IngestConversation, body),
            idempotency_key=idempotency_key,
            prefer=(
                f"wait={wait_for_memories}; for=memories"
                if wait_for_memories is not None
                else None if wait is None else f"wait={wait}"
            ),
            options=options,
        )


class Versions(_ByEntry):
    @lazy
    def list(
        self, entry: EntryRef, *, limit: int | None = None, options: RequestOptions | None = None
    ) -> Paginator[types.Version]:
        resolved: list[str] = []

        def fetch(cursor: str | None) -> types.Page[types.Version]:
            if not resolved:
                resolved.append(self._entry_id(entry, options))
            return self._ops.entries_list_versions(
                entry_id=resolved[0], cursor=cursor, limit=limit, options=options
            )

        return Paginator(fetch)

    def get(self, entry: EntryRef, version_id: str, *, options: RequestOptions | None = None) -> types.Version:
        return self._ops.entries_read_version(
            entry_id=self._entry_id(entry, options), version_id=version_id, options=options
        )

    def diff(
        self, entry: EntryRef, from_version: str, *, to: str | None = None, options: RequestOptions | None = None
    ) -> types.VersionDiff:
        """Compare two versions; ``to`` defaults to the latest. Text files compare bytes, anything else its extracted text."""
        return self._ops.entries_diff(
            entry_id=self._entry_id(entry, options), from_=from_version, to=to, options=options
        )

    @lazy
    def copies(
        self, entry: EntryRef, *, limit: int | None = None, options: RequestOptions | None = None
    ) -> Paginator[types.EntryCopy]:
        """Not live yet (x-mirabase-stage: planned): calls fail, and the operation may change before it ships.

        The Entries copied from this one that you can see, newest first."""
        resolved: list[str] = []

        def fetch(cursor: str | None) -> types.Page[types.EntryCopy]:
            """Not live yet (x-mirabase-stage: planned): one page of copies."""
            if not resolved:
                resolved.append(self._entry_id(entry, options))
            return self._ops.entries_list_copies(entry_id=resolved[0], cursor=cursor, limit=limit, options=options)

        return Paginator(fetch)

    def lineage(
        self,
        entry: EntryRef,
        *,
        cursor: str | None = None,
        limit: int | None = None,
        options: RequestOptions | None = None,
    ) -> types.Lineage:
        """Where the Entry came from (created, copied, merged from a branch) and one page of how each version came about."""
        return self._ops.entries_lineage(
            entry_id=self._entry_id(entry, options), cursor=cursor, limit=limit, options=options
        )

    def set_message(
        self, entry: EntryRef, version_id: str, message: str, *, options: RequestOptions | None = None
    ) -> types.Version:
        """At most 120 characters."""
        return self._ops.entries_update_version_message(
            entry_id=self._entry_id(entry, options),
            version_id=version_id,
            body={"message": message},
            options=_repeatable(options),
        )

    def revert(
        self,
        entry: EntryRef,
        version_id: str,
        *,
        if_match: str | None = None,
        options: RequestOptions | None = None,
    ) -> types.Entry:
        """Make an old version the latest by writing a new one. ``if_match`` guards against overwriting a fix."""
        return self._ops.entries_revert(
            entry_id=self._entry_id(entry, options),
            body={"version_id": version_id},
            if_match=if_match,
            options=options,
        )


class Tree(Resource):
    @lazy
    def __call__(
        self,
        path: str | None = None,
        *,
        recursive: bool | None = None,
        limit: int | None = None,
        branch: str | None = None,
        snapshot: str | None = None,
        as_of: str | datetime | None = None,
        space: str | None = None,
        space_id: str | None = None,
        options: RequestOptions | None = None,
    ) -> Paginator[types.TreeNode]:
        """List a directory, by default the root. ``recursive`` walks everything under it. ``snapshot`` (an id or
        name) lists the tree as that snapshot recorded it. ``as_of`` (an RFC 3339 time within the last 90 days)
        lists the tree as it was at that moment, each file at the version it had."""
        space = one_space(space, space_id)
        return Paginator(
            lambda cursor: self._page(path, recursive, limit, cursor, branch, space, options, snapshot, as_of)
        )

    def _page(
        self,
        path: str | None,
        recursive: bool | None,
        limit: int | None,
        cursor: str | None,
        branch: str | None,
        space: str | None,
        options: RequestOptions | None,
        snapshot: str | None = None,
        as_of: str | datetime | None = None,
    ) -> types.TreePage:
        return self._ops.tree_list(
            space_id=self._space(space),
            path=path,
            recursive=recursive,
            branch=branch,
            snapshot=snapshot,
            as_of=as_of,
            cursor=cursor,
            limit=limit,
            options=options,
        )

    def snapshot(
        self,
        path: str | None = None,
        *,
        recursive: bool | None = None,
        branch: str | None = None,
        snapshot: str | None = None,
        space: str | None = None,
        space_id: str | None = None,
        options: RequestOptions | None = None,
    ) -> tuple[list[types.TreeNode], str]:
        """Every node plus the cursor to start ``mb.changes.watch`` from, with no gap between the two."""
        space = one_space(space, space_id)
        first = self._page(path, recursive, None, None, branch, space, options, snapshot)
        nodes = list(first["data"])
        cursor = first.get("next_cursor")
        seen: set[str] = set()
        while cursor is not None:
            if cursor in seen:
                raise _repeated_cursor()
            seen.add(cursor)
            page = self._page(path, recursive, None, cursor, branch, space, options, snapshot)
            nodes.extend(page["data"])
            cursor = page.get("next_cursor")
        return nodes, first["changes_cursor"]

    def apply(
        self,
        operations: Sequence[types.TreeOperation],
        *,
        branch: str | None = None,
        space: str | None = None,
        space_id: str | None = None,
        options: RequestOptions | None = None,
    ) -> types.TreeOperationsResponse:
        """Several operations, all or none, in order. ``symlink`` and ``chmod`` need ``branch``."""
        space = one_space(space, space_id)
        done = self._ops.tree_operations(
            space_id=self._space(space), branch=branch, body={"operations": list(operations)}, options=options
        )
        # Without ``Prefer: respond-async`` the answer is never a job.
        return cast(types.TreeOperationsResponse, done)

    def start(
        self,
        operation: types.TreeOperation,
        *,
        space: str | None = None,
        space_id: str | None = None,
        options: RequestOptions | None = None,
    ) -> types.TreeOperationsResponse | types.JobReceipt:
        """One ``move``, ``copy``, recursive ``delete`` or ``restore`` by ``delete_batch_id``, with
        ``Prefer: respond-async``: over the synchronous limit it runs as a job and the result is a
        ``JobReceipt`` (follow it with ``mb.jobs.get``); under the limit it runs right away. Main only."""
        space = one_space(space, space_id)
        return self._ops.tree_operations(
            space_id=self._space(space), body={"operations": [operation]}, prefer="respond-async", options=options
        )

    def mkdir(
        self,
        path: str,
        *,
        branch: str | None = None,
        space: str | None = None,
        space_id: str | None = None,
        options: RequestOptions | None = None,
    ) -> types.TreeOperationsResponse:
        space = one_space(space, space_id)
        return self.apply([{"op": "mkdir", "path": path}], branch=branch, space=space, options=options)

    def move(
        self,
        source: str,
        to: str,
        *,
        branch: str | None = None,
        space: str | None = None,
        space_id: str | None = None,
        options: RequestOptions | None = None,
    ) -> types.TreeOperationsResponse:
        """Move or rename. ``to`` is the complete new path; an occupied ``to`` is 409 ``path_conflict``."""
        space = one_space(space, space_id)
        return self.apply([{"op": "move", "from": source, "to": to}], branch=branch, space=space, options=options)

    def delete(
        self,
        path: str,
        *,
        recursive: bool = False,
        branch: str | None = None,
        space: str | None = None,
        space_id: str | None = None,
        options: RequestOptions | None = None,
    ) -> types.TreeOperationsResponse:
        space = one_space(space, space_id)
        operation: types.TreeDelete = {"op": "delete", "path": path}
        if recursive:
            operation["recursive"] = True
        return self.apply([operation], branch=branch, space=space, options=options)

    def restore(
        self,
        *,
        path: str | None = None,
        delete_batch_id: str | None = None,
        space: str | None = None,
        space_id: str | None = None,
        options: RequestOptions | None = None,
    ) -> types.TreeOperationsResponse:
        """Restore one file by ``path``, or everything a request deleted by ``delete_batch_id``."""
        space = one_space(space, space_id)
        operation: types.TreeRestore = {"op": "restore"}
        if path is not None:
            operation["path"] = path
        if delete_batch_id is not None:
            operation["delete_batch_id"] = delete_batch_id
        return self.apply([operation], space=space, options=options)


class Members(Resource):
    @lazy
    def list(
        self, *, space: str | None = None, limit: int | None = None, options: RequestOptions | None = None
    ) -> Paginator[types.SpaceMember]:
        return Paginator(
            lambda cursor: self._ops.spaces_list_members(
                space_id=self._space(space), cursor=cursor, limit=limit, options=options
            )
        )

    def set(
        self,
        principal_id: str,
        body: types.SetSpaceMemberRequest,
        *,
        space: str | None = None,
        space_id: str | None = None,
        options: RequestOptions | None = None,
    ) -> types.SpaceMember:
        space = one_space(space, space_id)
        return self._ops.spaces_set_member(
            space_id=self._space(space), principal_id=principal_id, body=body, options=options
        )

    def remove(self, principal_id: str, *, space: str | None = None, options: RequestOptions | None = None) -> None:
        self._ops.spaces_remove_member(space_id=self._space(space), principal_id=principal_id, options=options)


class Spaces(Resource):
    def __init__(self, context: ClientContext) -> None:
        super().__init__(context)
        self.members = Members(context)

    @lazy
    def list(self, *, limit: int | None = None, options: RequestOptions | None = None) -> Paginator[types.Space]:
        return Paginator(lambda cursor: self._ops.spaces_list(cursor=cursor, limit=limit, options=options))

    def find_by_external_id(self, external_id: str, *, options: RequestOptions | None = None) -> types.Space | None:
        """The Space you gave this ``external_id`` (your own id for it, such as your user id), or ``None`` when there
        is none or you cannot see it."""
        page = self._ops.spaces_list(external_id=external_id, options=options)
        return page["data"][0] if page["data"] else None

    def default(self, *, options: RequestOptions | None = None) -> types.Space:
        """The Space used when a call names none."""
        return self.get(self._space(None), options=options)

    def get(self, space_id: str, *, options: RequestOptions | None = None) -> types.Space:
        return self._ops.spaces_read(space_id=space_id, options=options)

    def processing(self, *, space: str | None = None, options: RequestOptions | None = None) -> types.SpaceProcessing:
        """Processing progress of a Space: counts by stage, the rate at which Entries become searchable, an estimate
        of the time left, and whether work waits for a free worker. Counts only Entries the key can see."""
        return self._ops.spaces_processing(space_id=self._space(space), options=options)

    def wait_until(
        self,
        *,
        space: str | None = None,
        space_id: str | None = None,
        until: Literal["searchable", "ready"] = "searchable",
        on_progress: Callable[[types.SpaceProcessing], None] | None = None,
        timeout: float = 600.0,
        poll_interval: float = 1.0,
        options: RequestOptions | None = None,
    ) -> types.SpaceProcessing:
        """Poll the Space's processing until every Entry in it is searchable (``until="searchable"``) or finished
        (``until="ready"``), and return the last summary.

        Failed Entries count as finished: read ``counts["failed"]``. ``on_progress`` gets every summary read, for a
        progress bar; on ``AsyncMirabase`` it runs on a worker thread. Raises ``MirabaseError`` with code
        ``wait_timeout`` when the time runs out; processing continues."""
        space = one_space(space, space_id)
        space_id = self._space(space)

        def settled(summary: types.SpaceProcessing) -> bool:
            counts = summary["counts"]
            pending = counts["queued"] + counts["processing"]
            return pending == 0 and (until == "searchable" or counts["searchable"] == 0)

        return _poll_processing(
            self._http.sleep,
            lambda: self._ops.spaces_processing(space_id=space_id, options=options),
            settled,
            subject=f"Space {space_id}",
            operation="Spaces_processing",
            timeout=timeout,
            poll_interval=poll_interval,
            on_progress=on_progress,
        )

    def ensure(
        self,
        external_id: str,
        *,
        name: str | None = None,
        description: str | None = None,
        options: RequestOptions | None = None,
    ) -> types.Space:
        """The Space that carries your own id for it (such as your user id), created when there is none.

        ``name`` and ``description`` are used only when the Space is created. Calling it again is safe, so one
        call before the first write for a new end user is enough. Creating needs ``knowledge:manage``.
        """
        body: types.EnsureSpaceRequest = {}
        if name is not None:
            body["name"] = name
        if description is not None:
            body["description"] = description
        return self._ops.spaces_ensure(
            space_id=f"ext:{external_id}", body=body or None, options=_repeatable(options)
        )

    def create(
        self, body: types.CreateSpaceRequest, *, options: RequestOptions | None = None
    ) -> types.Space:
        return self._ops.spaces_create(body=body, options=options)

    def update(
        self, space_id: str, body: types.UpdateSpaceRequest, *, options: RequestOptions | None = None
    ) -> types.Space:
        return self._ops.spaces_update(space_id=space_id, body=body, options=options)

    def delete(self, space_id: str, *, options: RequestOptions | None = None) -> types.SpaceDeletion:
        """Delete a Space and everything in it. It cannot be undone.

        The Space is gone at once and its content is erased in the background; ``entries`` says how many
        Entries it held. Owner only, never the default Space, and not while a job runs in the Space
        (409 ``job_in_flight``).
        """
        return self._ops.spaces_delete(space_id=space_id, options=options)


class Keys(Resource):
    @lazy
    def list(self, *, limit: int | None = None, options: RequestOptions | None = None) -> Paginator[types.ApiKey]:
        return Paginator(lambda cursor: self._ops.api_keys_list(cursor=cursor, limit=limit, options=options))

    def create(
        self, body: types.CreateApiKeyRequest, *, options: RequestOptions | None = None
    ) -> types.IssuedApiKey:
        """The ``token`` appears once. An idempotent replay leaves it out, because it is never stored."""
        return self._ops.api_keys_create(body=body, options=options)

    def get(self, key_id: str, *, options: RequestOptions | None = None) -> types.ApiKey:
        return self._ops.api_keys_read(key_id=key_id, options=options)

    def revoke(self, key_id: str, *, options: RequestOptions | None = None) -> types.ApiKey:
        """Repeating it returns the same revoked key."""
        return self._ops.api_keys_revoke(key_id=key_id, options=_repeatable(options))

    def rotate(self, key_id: str, *, options: RequestOptions | None = None) -> types.IssuedApiKey:
        """Revoke the key and issue a replacement at once. A key cannot rotate itself."""
        return self._ops.api_keys_rotate(key_id=key_id, options=options)

    def reveal(self, key_id: str, *, options: RequestOptions | None = None) -> types.RevealedApiKey:
        """Return a live key's token again, to add the same key to another client.

        Only for keys with ``revealable`` true; every call is audited and counts against an hourly limit.
        Keep the token out of logs.
        """
        return self._ops.api_keys_reveal(key_id=key_id, options=options)


class Principals(Resource):
    @lazy
    def list(self, *, limit: int | None = None, options: RequestOptions | None = None) -> Paginator[types.Principal]:
        return Paginator(lambda cursor: self._ops.principals_list(cursor=cursor, limit=limit, options=options))

    def create(
        self, body: types.CreatePrincipalRequest, *, options: RequestOptions | None = None
    ) -> types.Principal:
        return self._ops.principals_create(body=body, options=options)

    def get(self, principal_id: str, *, options: RequestOptions | None = None) -> types.Principal:
        return self._ops.principals_read(principal_id=principal_id, options=options)

    def update(
        self, principal_id: str, capabilities: list[types.Capability], *, options: RequestOptions | None = None
    ) -> types.Principal:
        """Replace the principal's capabilities."""
        return self._ops.principals_update(
            principal_id=principal_id, body={"grant_capabilities": capabilities}, options=options
        )


class Audit(Resource):
    @lazy
    def events(
        self,
        *,
        space: str | None = None,
        space_id: str | None = None,
        spaces: Literal["all"] | None = None,
        key_id: str | None = None,
        actor_id: str | None = None,
        limit: int | None = None,
        options: RequestOptions | None = None,
    ) -> Paginator[types.AuditEvent]:
        """Newest first. On a pinned client, the events of its Space (``spaces="all"`` lifts the pin)."""
        space = one_space(space, space_id)
        space_id = self._space_filter(space, spaces)
        return Paginator(
            lambda cursor: self._ops.audit_events(
                cursor=cursor, limit=limit, space_id=space_id, key_id=key_id, actor_id=actor_id, options=options
            )
        )


class Billing(Resource):
    """Prepaid tokens, on deployments that sell them (elsewhere these calls get 404).

    Needs a key of a ``tenant_admin`` with no Space or metadata restrictions. Tokens are bought in the console.
    """

    def balance(self, *, options: RequestOptions | None = None) -> types.BillingBalance:
        """The balance (unexpired tokens, of which purchased and granted, reserved by calls in flight), the rate tier
        and the price sheet."""
        return self._ops.billing_balance(options=options)

    @lazy
    def ledger(self, *, limit: int | None = None, options: RequestOptions | None = None) -> Paginator[types.LedgerEntry]:
        """Every change of the balance, newest first."""
        return Paginator(lambda cursor: self._ops.billing_ledger(cursor=cursor, limit=limit, options=options))

    def prices(self, *, options: RequestOptions | None = None) -> types.PublicPriceSheet:
        """The price sheet and the usage categories. Needs no credentials: estimate a request before sending it."""
        return self._ops.usage_control_prices(options=options)

    def controls(self, *, options: RequestOptions | None = None) -> types.BillingControls:
        """The monthly budget, alert thresholds, low-balance threshold, email switch and alert webhook."""
        return self._ops.usage_control_controls(options=options)

    @lazy
    def alerts(
        self, *, unacknowledged: bool | None = None, limit: int | None = None, options: RequestOptions | None = None
    ) -> Paginator[types.BillingAlert]:
        """Billing alerts, newest first."""
        return Paginator(
            lambda cursor: self._ops.usage_control_alerts(cursor=cursor, limit=limit, unacknowledged=unacknowledged, options=options)
        )

    def acknowledge_alerts(self, alert_id: str | None = None, *, options: RequestOptions | None = None) -> types.Acknowledged:
        """Mark one alert as read, or every alert when ``alert_id`` is left out."""
        if alert_id is None:
            return self._ops.usage_control_acknowledge_all(options=options)
        return self._ops.usage_control_acknowledge(alert_id=alert_id, options=options)

    @lazy
    def usage(
        self,
        *,
        group_by: Sequence[Literal["day", "api_key", "space", "category", "operation"]] | None = None,
        from_: str | None = None,
        to: str | None = None,
        api_key_id: str | None = None,
        space_id: str | None = None,
        category: Literal["writes", "retrieval", "context", "answers", "model_stages", "storage"] | None = None,
        limit: int | None = None,
        options: RequestOptions | None = None,
    ) -> Paginator[types.TokenUsageRow]:
        """Tokens charged, grouped by any of ``day``, ``api_key``, ``space``, ``category``, ``operation`` (default ``day``),
        over up to 366 days (default the last 30). The rows add up exactly to the ledger's usage entries."""
        grouping = None if group_by is None else ",".join(group_by)
        return Paginator(lambda cursor: self._ops.usage_control_usage(
            group_by=grouping, from_=from_, to=to, api_key_id=api_key_id, space_id=space_id, category=category,
            limit=limit, cursor=cursor, options=options,
        ))

    def export_usage(
        self,
        *,
        group_by: Sequence[Literal["day", "api_key", "space", "category", "operation"]] | None = None,
        from_: str | None = None,
        to: str | None = None,
        api_key_id: str | None = None,
        space_id: str | None = None,
        category: Literal["writes", "retrieval", "context", "answers", "model_stages", "storage"] | None = None,
        options: RequestOptions | None = None,
    ) -> str:
        """The same rows as CSV text (at most 50,000)."""
        return self._ops.usage_control_export_usage(
            group_by=None if group_by is None else ",".join(group_by), from_=from_, to=to, api_key_id=api_key_id,
            space_id=space_id, category=category, options=options,
        )


class RequestLogs(Resource):
    """Request logs and retrieval traces require a key without Space or metadata restrictions.

    ``list`` and ``get`` require ``tenant_admin`` and ``knowledge:manage``. Use ``trace`` to read your own retrievals.
    """

    @lazy
    def list(
        self,
        *,
        status_class: Literal["2xx", "3xx", "4xx", "5xx"] | None = None,
        route: str | None = None,
        key_id: str | None = None,
        error_code: str | None = None,
        client: types.RequestClient | None = None,
        auth: Literal["api_key", "console", "token"] | None = None,
        since: str | datetime | None = None,
        until: str | datetime | None = None,
        request_id: str | None = None,
        trace_id: str | None = None,
        limit: int | None = None,
        options: RequestOptions | None = None,
    ) -> Paginator[types.RequestLog]:
        """Requests, newest first, kept for ``retention_days`` (14 by default). ``route`` is written as in the log:
        ``"POST /v2/retrieval/search"``. ``since`` and ``until`` are RFC 3339 times; ``auth="api_key"`` leaves out
        the console's own requests."""
        return Paginator(
            lambda cursor: self._ops.request_logs_list(
                cursor=cursor, limit=limit, status_class=status_class, route=route, key_id=key_id,
                error_code=error_code, client=client, auth=auth, since=since, until=until, request_id=request_id,
                trace_id=trace_id, options=options,
            )
        )  # fmt: skip

    def get(self, log_id: str, *, options: RequestOptions | None = None) -> types.RequestLog:
        return self._ops.request_logs_get(log_id=log_id, options=options)

    def trace(self, trace_id: str, *, options: RequestOptions | None = None) -> types.RetrievalTrace:
        """Read a search by ``hits.trace_id`` or a context or answer by ``pack_id``. Requires ``knowledge:read``.

        Reading another principal's trace also requires ``tenant_admin`` and ``knowledge:manage``.
        """
        return self._ops.request_logs_trace(trace_id=trace_id, options=options)


class Proposals(Resource):
    """An Agent in ``proposal`` mode changing a file it does not own: ``submit`` sends
    ``Prefer: handling=proposal``; a reviewer approves or rejects, the author can withdraw."""

    def submit(
        self,
        path: str,
        content: str | bytes,
        *,
        space: str | None = None,
        space_id: str | None = None,
        content_type: str | None = None,
        if_match: str | None = None,
        options: RequestOptions | None = None,
    ) -> types.FileWrite | types.BranchFileWrite | types.ProposalReceipt:
        """Write the file like ``files.write``, at most 16 MiB. Where the write would be 403
        ``proposal_required`` the result is a ``ProposalReceipt`` (``applied`` is false) and the file does
        not change; on your own files and new files it is an ordinary ``FileWrite``."""
        space = one_space(space, space_id)
        body = content.encode("utf-8") if isinstance(content, str) else content
        declared = content_type or ("text/plain" if isinstance(content, str) else "application/octet-stream")
        return self._ops.files_write(
            space_id=self._space(space),
            path=path,
            body=body,
            content_type=declared,
            if_match=if_match,
            prefer="handling=proposal",
            options=options,
        )

    @lazy
    def list(
        self,
        *,
        space: str | None = None,
        space_id: str | None = None,
        status: types.ProposalStatus | None = None,
        entry_id: str | None = None,
        author_id: str | None = None,
        limit: int | None = None,
        options: RequestOptions | None = None,
    ) -> Paginator[types.Proposal]:
        """Proposals in the Space you can see, oldest first. ``status`` defaults to ``open``."""
        space = one_space(space, space_id)
        return Paginator(
            lambda cursor: self._ops.proposals_list(
                space_id=self._space(space),
                status=status,
                entry_id=entry_id,
                author_id=author_id,
                cursor=cursor,
                limit=limit,
                options=options,
            )
        )

    def get(self, proposal_id: str, *, options: RequestOptions | None = None) -> types.Proposal:
        """Poll this to wait for a review: ``status`` leaves ``open`` once someone acts on it."""
        return self._ops.proposals_read(proposal_id=proposal_id, options=options)

    def diff(
        self,
        proposal_id: str,
        *,
        against: Literal["base", "latest"] | None = None,
        options: RequestOptions | None = None,
    ) -> types.VersionDiff:
        """Against ``base`` (default), the version it was made from, or the file's ``latest``."""
        return self._ops.proposals_diff(proposal_id=proposal_id, against=against, options=options)

    def approve(
        self, proposal_id: str, *, message: str | None = None, options: RequestOptions | None = None
    ) -> types.Proposal:
        """Write the proposed content as a new version. 409 ``proposal_conflict`` when the file moved on since."""
        body: types.ApproveProposalRequest = {} if message is None else {"message": message}
        return self._ops.proposals_approve(proposal_id=proposal_id, body=body, options=options)

    def reject(self, proposal_id: str, *, options: RequestOptions | None = None) -> types.Proposal:
        return self._ops.proposals_reject(proposal_id=proposal_id, body={}, options=options)

    def withdraw(self, proposal_id: str, *, options: RequestOptions | None = None) -> types.Proposal:
        """The author only."""
        return self._ops.proposals_withdraw(proposal_id=proposal_id, body={}, options=options)


class Snapshots(Resource):
    """Read-only pictures of a whole Space: every file's path and the version it had at one moment. Read one back
    with ``snapshot=`` on ``mb.tree``, ``mb.files.read``, ``view``, ``stat``, ``stream`` and ``content_url``."""

    def create(self, name: str, *, space: str | None = None, options: RequestOptions | None = None) -> types.Snapshot:
        """Take a snapshot now. Its ``changes_cursor`` continues ``mb.changes`` from the same moment.

        409 ``snapshot_name_taken``, ``too_many_snapshots`` (100 per Space) and ``snapshot_too_large`` (10000 files)
        tell the refusals apart."""
        return self._ops.snapshots_create(space_id=self._space(space), body={"name": name}, options=options)

    @lazy
    def list(
        self, *, space: str | None = None, limit: int | None = None, options: RequestOptions | None = None
    ) -> Paginator[types.Snapshot]:
        """Newest first."""
        return Paginator(
            lambda cursor: self._ops.snapshots_list(
                space_id=self._space(space), cursor=cursor, limit=limit, options=options
            )
        )

    def get(self, snapshot_id: str, *, options: RequestOptions | None = None) -> types.Snapshot:
        return self._ops.snapshots_read(snapshot_id=snapshot_id, options=options)

    def delete(self, snapshot_id: str, *, options: RequestOptions | None = None) -> None:
        """Its creator or the Space owner. The versions it pinned stay."""
        self._ops.snapshots_delete(snapshot_id=snapshot_id, options=options)


class MemorySettings(Resource):
    """A Space's memory consolidation ("dreams") setting. Dreams only reorganize memories that already exist: they
    generate nothing, every action carries its evidence, and they can be undone. These calls exist only on deployments
    that enable memory dreaming; elsewhere they are 404."""

    def get(self, *, space: str | None = None, options: RequestOptions | None = None) -> types.MemorySettings:
        """``propose`` (the default) lets dreams run for the Space, ``off`` stops them. ``dormancy``: ``report`` (the
        default) only reports unused memories, ``apply`` marks them dormant until they are served again. ``d4`` is whether
        a dream compares memories with a model (``off`` by default; ``d4_available`` says whether this deployment can).
        Needs ``knowledge:read``."""
        return self._ops.memory_settings_read(space_id=self._space(space), options=options)

    def update(
        self,
        memory_dreaming: types.MemoryDreamingMode | None = None,
        *,
        dormancy: types.MemoryDormancyMode | None = None,
        d4: types.MemoryD4Mode | None = None,
        space: str | None = None,
        space_id: str | None = None,
        options: RequestOptions | None = None,
    ) -> types.MemorySettings:
        """The Space owner, with ``knowledge:manage``; ``auto`` is not available yet. ``off`` undoes nothing already
        done. Give at least one of ``memory_dreaming``, ``dormancy``, ``d4``; a field left out keeps its value."""
        space = one_space(space, space_id)
        body: types.UpdateMemorySettingsRequest = {}
        if memory_dreaming is not None:
            body["memory_dreaming"] = memory_dreaming
        if dormancy is not None:
            body["dormancy"] = dormancy
        if d4 is not None:
            body["d4"] = d4
        return self._ops.memory_settings_update(space_id=self._space(space), body=body, options=options)


class Dreams(Resource):
    """Offline memory consolidation runs ("dreams"), on deployments that enable memory dreaming; elsewhere 404. A dream
    checks each distilled memory's quotes against the current version of its source and marks the memories whose
    quotes are all gone as dormant (``quote_missing``). It never marks a memory a person confirmed that way (an approved
    candidate, or one distilled from a conversation ingested with ``memory:confirm``), never brings back forgotten ones,
    and can be undone. ``status: "confirmed"`` also covers distilled memories that took effect without review; only
    those get ``quote_missing``. It then finds memories unused for 90 days and three dreams (rules and preferences never
    count): with the Space setting ``dormancy="report"`` it only reports them, with ``apply`` it marks them dormant
    (``unused``) until they are served again."""

    def start(
        self, *, scope: types.DreamScope | None = None, space: str | None = None, options: RequestOptions | None = None
    ) -> types.JobReceipt:
        """Start a dream now (202): follow ``job_id`` with ``mb.jobs.get``, then read the report with ``get``.

        ``scope`` defaults to the Agent key's own private memory, otherwise the Space's project memory. The project
        scope needs ``knowledge:write``, ``memory:confirm`` and editor; 409 ``dream_run_in_flight`` while one runs, 409
        ``dreaming_disabled`` when the Space setting is ``off``."""
        body: types.StartDreamRequest = {} if scope is None else {"scope": scope}
        return self._ops.memory_dreams_start(space_id=self._space(space), body=body, options=options)

    @lazy
    def list(
        self,
        *,
        space: str | None = None,
        space_id: str | None = None,
        limit: int | None = None,
        scope: types.DreamScope | None = None,
        status: types.DreamStatus | None = None,
        options: RequestOptions | None = None,
    ) -> Paginator[types.Dream]:
        """Newest first. An ``agent`` dream is listed only for that Agent and the Space owner."""
        space = one_space(space, space_id)
        return Paginator(
            lambda cursor: self._ops.memory_dreams_list(
                space_id=self._space(space), cursor=cursor, limit=limit, scope=scope, status=status, options=options
            )
        )

    def get(self, dream_id: str, *, options: RequestOptions | None = None) -> types.Dream:
        """The report: counts, active memories before and after, and whether it is still ``undoable``."""
        return self._ops.memory_dreams_read(dream_id=dream_id, options=options)

    @lazy
    def actions(
        self, dream_id: str, *, limit: int | None = None, options: RequestOptions | None = None
    ) -> Paginator[types.DreamAction]:
        """Each change, in order, limited to memories whose source you can see."""
        return Paginator(
            lambda cursor: self._ops.memory_dreams_actions(dream_id=dream_id, cursor=cursor, limit=limit, options=options)
        )

    @lazy
    def judgments(
        self, dream_id: str, *, limit: int | None = None, options: RequestOptions | None = None
    ) -> Paginator[types.DreamJudgment]:
        """Every pair this dream asked a model to compare, oldest first: proposals, judgments only recorded (``shadow``),
        and ones ``discarded`` (they keep no text). Limited to judgments whose members' sources you can all see."""
        return Paginator(
            lambda cursor: self._ops.memory_dreams_judgments(dream_id=dream_id, cursor=cursor, limit=limit, options=options)
        )

    def undo(self, dream_id: str, *, options: RequestOptions | None = None) -> types.Dream:
        """Take a finished dream back and return its report; its open proposals become ``withdrawn``. Memories that
        changed since are left alone (``conflict_skipped``). Allowed for 30 days or until three later dreams of the scope
        succeed (409 ``conflict`` after)."""
        return self._ops.memory_dreams_undo(dream_id=dream_id, body={}, options=options)


class MemoryProposals(Resource):
    """Changes a dream suggests and leaves to a person (merge, supersede, conflict, promote), on deployments that enable
    memory dreaming; elsewhere 404. A dream writes them when the Space's ``d4`` setting is ``propose``. You see a proposal only when you can see the
    source of every member."""

    @lazy
    def list(
        self,
        *,
        space: str | None = None,
        space_id: str | None = None,
        limit: int | None = None,
        status: types.MemoryProposalStatus | None = None,
        dream_id: str | None = None,
        options: RequestOptions | None = None,
    ) -> Paginator[types.MemoryProposal]:
        """Oldest first; ``status`` defaults to ``open``."""
        space = one_space(space, space_id)
        return Paginator(
            lambda cursor: self._ops.memory_proposals_list(
                space_id=self._space(space), cursor=cursor, limit=limit, status=status, dream_id=dream_id, options=options
            )
        )

    def get(self, proposal_id: str, *, options: RequestOptions | None = None) -> types.MemoryProposal:
        """One proposal: ``kind``, ``member_ids``, ``proposed_text`` and verbatim ``evidence``."""
        return self._ops.memory_proposals_read(proposal_id=proposal_id, options=options)

    def reject(self, proposal_id: str, *, options: RequestOptions | None = None) -> types.MemoryProposal:
        """Close it without changing any memory; the same members are not proposed for the same change again. The same
        rights as undoing a dream of its scope; 409 ``proposal_closed`` when it is no longer open."""
        return self._ops.memory_proposals_reject(proposal_id=proposal_id, body={}, options=options)

    def approve(self, proposal_id: str, *, options: RequestOptions | None = None) -> types.MemoryProposal:
        """Carries out a ``merge`` or ``supersede`` after checking its members again: ``plan.close`` becomes
        ``superseded``, ``plan.keep`` stays with its text unchanged, and a merge adds the closed memory's quotes to the
        kept memory's provenance. If a member changed the proposal becomes ``stale`` and this is 409 ``proposal_closed``;
        a ``conflict`` or ``promote`` is 422. The same rights as ``reject``. Undo the dream to take it back."""
        return self._ops.memory_proposals_approve(proposal_id=proposal_id, body={}, options=options)


class Memory(Resource):
    """Offline memory consolidation, on deployments that enable it. Governed memories themselves are ``mb.memories``."""

    def __init__(self, context: ClientContext) -> None:
        super().__init__(context)
        self.settings = MemorySettings(context)
        self.dreams = Dreams(context)
        self.proposals = MemoryProposals(context)

    def graph(self, *, start: dict[str, Any], **kwargs: Any) -> types.MemoryGraph:
        """Walks the relations between memories; on deployments with memory linking enabled. See
        ``_memory_graph.memory_graph`` for the arguments (``space``, ``relations``, ``direction``, ``depth``,
        ``max_nodes``, ``scope``, ``evidence``)."""
        return memory_graph(self._context, start=start, **kwargs)


class Webhooks(Resource):
    """Subscriptions that push a Space's changes to your HTTPS endpoint (Space owner, ``knowledge:manage``). Check each
    request with ``mirabase.verify_webhook_signature`` or ``parse_webhook``, and dedupe on ``delivery_id``."""

    def create(
        self, body: types.CreateWebhookRequest, *, space: str | None = None, options: RequestOptions | None = None
    ) -> types.CreatedWebhook:
        """The ``secret`` is in this response only; a replay of the same ``Idempotency-Key`` omits it, so call
        ``rotate_secret`` if it is missing."""
        return self._ops.webhooks_create(space_id=self._space(space), body=body, options=options)

    @lazy
    def list(
        self, *, space: str | None = None, limit: int | None = None, options: RequestOptions | None = None
    ) -> Paginator[types.Webhook]:
        """Newest first."""
        return Paginator(
            lambda cursor: self._ops.webhooks_list(space_id=self._space(space), cursor=cursor, limit=limit, options=options)
        )

    def get(self, webhook_id: str, *, options: RequestOptions | None = None) -> types.Webhook:
        return self._ops.webhooks_read(webhook_id=webhook_id, options=options)

    def update(
        self, webhook_id: str, body: types.UpdateWebhookRequest, *, options: RequestOptions | None = None
    ) -> types.Webhook:
        """``{"status": "active"}`` reopens a disabled webhook; add ``"reset_cursor": True`` after ``cursor_expired``."""
        return self._ops.webhooks_update(webhook_id=webhook_id, body=body, options=options)

    def delete(self, webhook_id: str, *, options: RequestOptions | None = None) -> None:
        self._ops.webhooks_delete(webhook_id=webhook_id, options=options)

    def rotate_secret(self, webhook_id: str, *, options: RequestOptions | None = None) -> types.RotatedWebhookSecret:
        """A new secret, effective at once."""
        return self._ops.webhooks_rotate_secret(webhook_id=webhook_id, options=options)

    @lazy
    def deliveries(
        self, webhook_id: str, *, limit: int | None = None, options: RequestOptions | None = None
    ) -> Paginator[types.WebhookDelivery]:
        """Attempts, newest first, kept 30 days."""
        return Paginator(
            lambda cursor: self._ops.webhooks_deliveries(webhook_id=webhook_id, cursor=cursor, limit=limit, options=options)
        )


class Transfers(Resource):
    """Space export and import, both as jobs: follow the receipt with ``mb.jobs.get``. An exported archive imports back
    with the same paths and media types, so snapshot, export and import into a new Space is how to copy a Space today."""

    def start_export(
        self,
        body: types.CreateExportRequest | None = None,
        *,
        space: str | None = None,
        space_id: str | None = None,
        options: RequestOptions | None = None,
    ) -> types.JobReceipt:
        """Export the Space (or ``path``, or a ``snapshot``) as a tar archive. When the job succeeds,
        ``result["archive"]`` describes it and ``archive_url`` signs a download, for 7 days. 409 ``export_too_large``
        means export a ``path`` at a time."""
        space = one_space(space, space_id)
        return self._ops.transfers_create_export(space_id=self._space(space), body=body or {}, options=options)

    def start_import(
        self, body: types.CreateImportRequest, *, space: str | None = None, options: RequestOptions | None = None
    ) -> types.JobReceipt:
        """Import a tar or gzip-compressed tar that is already an Entry you can read (``source_entry_id``), under
        ``path``. Members that cannot be written are counted in ``result["failed"]`` and listed by index in
        ``result["failures"]``."""
        return self._ops.transfers_create_import(space_id=self._space(space), body=body, options=options)

    def archive_url(
        self, job_id: str, *, expires_in: int | None = None, options: RequestOptions | None = None
    ) -> types.ArchiveUrl:
        """A signed download of a finished export, valid ``expires_in`` seconds (60 to 300, default 300)."""
        return self._ops.transfers_archive_url(job_id=job_id, expires_in=expires_in, options=options)

    def fork(
        self, body: types.CreateForkRequest, *, space: str | None = None, options: RequestOptions | None = None
    ) -> types.JobReceipt:
        """Not live yet (x-mirabase-stage: planned): calls fail, and the operation may change before it ships.

        Copies this Space into a new Space you own."""
        return self._ops.transfers_create_fork(space_id=self._space(space), body=body, options=options)


class Jobs(Resource):
    def get(self, job_id: str, *, options: RequestOptions | None = None) -> types.Job:
        """A processing job, or a tree job (``tjb_``): tree operations, merges, exports and imports report
        ``progress`` and ``result``."""
        return self._ops.jobs_read(job_id=job_id, options=options)

    def wait(
        self,
        job_id: str,
        *,
        timeout: float = 300.0,
        poll_interval: float = 1.0,
        options: RequestOptions | None = None,
    ) -> types.Job:
        """Poll a job until it is ``succeeded``, ``failed`` or ``cancelled``, and return it.

        A failed job is returned, not raised: read ``job["error"]``. A processing job (from ``ingest`` or
        ``reprocess``) is ``succeeded`` only once its version is indexed, so the content is searchable when this
        returns. Raises ``MirabaseError`` with code ``wait_timeout`` when the time runs out; the job keeps running.
        Later polls back off to five seconds."""
        deadline = time.monotonic() + timeout
        delay = poll_interval
        while True:
            job = self.get(job_id, options=options)
            if job["status"] in ("succeeded", "failed", "cancelled"):
                return job
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                raise MirabaseError(
                    status=0,
                    code="wait_timeout",
                    message=f"Job {job_id} is still {job['status']} after {timeout:g} s",
                    action="wait_and_retry",
                    retryable=True,
                    job_id=job_id,
                    operation="Jobs_read",
                )
            self._http.sleep(min(delay, remaining))
            delay = min(delay * 1.5, 5.0)

    def cancel(self, job_id: str, *, options: RequestOptions | None = None) -> types.Job:
        """Stop a job and return it as read afterwards. Safe to repeat: a finished job comes back unchanged.

        A queued job ends at once; a running tree job stops before its next chunk, so poll it (``wait``). A
        cancelled job ends ``failed`` with ``error.code == "cancelled"`` (a side stage of processing reports
        ``cancelled``). Work already done stays done. Needs ``knowledge:write``."""
        return self._ops.jobs_cancel(job_id=job_id, options=options)


class Usage(Resource):
    def __call__(self, *, options: RequestOptions | None = None) -> dict[str, Any]:
        """Usage of every visible Space, all pages, with ``tenant_totals`` for an unrestricted admin key."""
        data: list[types.SpaceUsageFigure] = []
        result: dict[str, Any] = {"data": data}
        cursor: str | None = None
        seen: set[str] = set()
        while True:
            page = self._ops.usage_usage(cursor=cursor, options=options)
            data.extend(page["data"])
            if "tenant_totals" in page and "tenant_totals" not in result:
                result["tenant_totals"] = page["tenant_totals"]
            cursor = page.get("next_cursor")
            if cursor is None:
                return result
            if cursor in seen:
                raise _repeated_cursor()
            seen.add(cursor)

    def limits(self, *, options: RequestOptions | None = None) -> types.Limits:
        """The limits this deployment actually enforces."""
        return self._ops.usage_limits(options=options)

    def queue(self, *, options: RequestOptions | None = None) -> types.AccountQueue:
        """The account's processing queue: jobs waiting and running, whether it is paused, and an estimate of the wait.

        Needs an unrestricted ``tenant_admin`` key.
        """
        return self._ops.usage_queue(options=options)
