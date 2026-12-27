from __future__ import annotations

import base64
import hashlib
import json
import math
import os
import threading
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, replace
from datetime import datetime
from email.message import Message
from typing import Any, BinaryIO, Iterator, Mapping, Sequence

from ._errors import MirabaseConfigError, MirabaseError
from ._generated import types
from ._http import Paginator, RequestOptions
from ._resource import Resource, lazy, one_space

# Limit of PUT files; larger content goes through uploads.
MAX_PUT_BYTES = 16 * 1024 * 1024
# The server issues up to 128 per request, but the URLs live five minutes, so request only as many as are needed.
PARTS_PER_REQUEST = 32
PART_CONCURRENCY = 4
HASH_CHUNK = 8 * 1024 * 1024

FileBody = str | bytes | bytearray | memoryview | os.PathLike[str] | BinaryIO


@dataclass(frozen=True)
class FileStat:
    etag: str
    entry_id: str
    version_id: str
    knowledge_state: types.KnowledgeState
    content_type: str | None
    size: int | None


@dataclass(frozen=True)
class FileContent:
    """A file's bytes with the headers that say which version they are."""

    data: bytes
    stat: FileStat

    @property
    def etag(self) -> str:
        return self.stat.etag

    def text(self) -> str:
        return self.data.decode("utf-8")


def _stat_of(headers: Message) -> FileStat:
    length = headers.get("Content-Length")
    size: int | None = None
    if length is not None:
        stripped = length.strip()
        if stripped.isascii() and stripped.isdigit():
            size = int(stripped)
    return FileStat(
        etag=headers.get("ETag", ""),
        entry_id=headers.get("Mirabase-Entry-Id", ""),
        version_id=headers.get("Mirabase-Version-Id", ""),
        knowledge_state=headers.get("Mirabase-Knowledge-State", "readable"),  # type: ignore[arg-type]
        content_type=headers.get("Content-Type"),
        size=size,
    )


class _Source:
    """Random access to the body, so a large file is never held in memory."""

    def __init__(self, content: FileBody) -> None:
        self._lock = threading.Lock()
        self._close = False
        self._memory: bytes | None = None
        self._stream: BinaryIO | None = None
        if isinstance(content, str):
            self._memory = content.encode("utf-8")
        elif isinstance(content, (bytes, bytearray, memoryview)):
            self._memory = bytes(content)
        elif isinstance(content, os.PathLike):
            self._stream = open(content, "rb")  # noqa: SIM115
            self._close = True
        else:
            self._stream = content
        if self._memory is not None:
            self.size = len(self._memory)
        else:
            assert self._stream is not None
            self._stream.seek(0, os.SEEK_END)
            self.size = self._stream.tell()

    def read(self, start: int, end: int) -> bytes:
        if self._memory is not None:
            return self._memory[start:end]
        assert self._stream is not None
        with self._lock:
            self._stream.seek(start)
            size = end - start
            # A binary stream may return fewer bytes than requested without reaching EOF.
            data = bytearray()
            while len(data) < size:
                chunk = self._stream.read(size - len(data))
                if not chunk:
                    raise EOFError("File ended before the requested range was read.")
                if len(chunk) == size:
                    return chunk
                data.extend(chunk)
            return bytes(data)

    def checksum(self) -> str:
        digest = hashlib.sha256()
        for start in range(0, self.size, HASH_CHUNK):
            digest.update(self.read(start, min(self.size, start + HASH_CHUNK)))
        return base64.b64encode(digest.digest()).decode()

    def close(self) -> None:
        if self._close and self._stream is not None:
            self._stream.close()


def _with_wait(options: RequestOptions | None, wait_seconds: int | None) -> RequestOptions | None:
    if wait_seconds is None:
        return options
    base = options or RequestOptions()
    return replace(base, headers={"Prefer": f"wait={wait_seconds}", **base.headers})


def instant(value: str | datetime | None) -> str | None:
    """An aware ``datetime`` as RFC 3339. A naive one has no offset, and the service would reject it anyway."""
    if not isinstance(value, datetime):
        return value
    if value.tzinfo is None or value.utcoffset() is None:
        raise ValueError("occurred_at needs a timezone: pass an aware datetime or an RFC 3339 string with an offset")
    return value.isoformat()


def _invalid_upload_response(message: str) -> MirabaseError:
    return MirabaseError(
        status=0,
        code="invalid_response",
        message=message,
        retryable=False,
        operation="uploads_parts",
    )


def _valid_upload_part_number(value: Any, total: int) -> int:
    if not isinstance(value, int) or isinstance(value, bool) or value < 1 or value > total:
        raise _invalid_upload_response(f"The service returned an out-of-range upload part number: {value}.")
    return value


def _plan_upload_parts(
    response: Any,
    requested: Sequence[int],
    total: int,
    known_etags: Mapping[int, str],
    *,
    require_all: bool,
) -> tuple[dict[int, str], list[types.UploadPartTarget]]:
    if not isinstance(response, Mapping):
        raise _invalid_upload_response("The upload parts response must be an object.")
    raw_data = response.get("data")
    if not isinstance(raw_data, list):
        raise _invalid_upload_response("The upload parts response has no valid target list.")
    raw_received = response.get("received")
    if raw_received is not None and not isinstance(raw_received, list):
        raise _invalid_upload_response("The upload parts response has no valid received list.")
    allowed = set(requested)
    received: dict[int, str] = {}
    for item in raw_received or []:
        if not isinstance(item, Mapping):
            raise _invalid_upload_response("The service returned an invalid received upload part.")
        number = _valid_upload_part_number(item.get("part_number"), total)
        if number not in allowed:
            raise _invalid_upload_response(f"The service returned an unrequested upload part number: {number}.")
        etag = item.get("etag")
        if not isinstance(etag, str) or not etag.strip():
            raise _invalid_upload_response(f"The service returned no valid ETag for upload part {number}.")
        prior = received.get(number, known_etags.get(number))
        if prior is not None and prior != etag:
            raise _invalid_upload_response(f"The service returned conflicting ETags for upload part {number}.")
        received[number] = etag
    urls: dict[int, str] = {}
    targets: list[types.UploadPartTarget] = []
    for item in raw_data:
        if not isinstance(item, Mapping):
            raise _invalid_upload_response("The service returned an invalid upload part target.")
        number = _valid_upload_part_number(item.get("part_number"), total)
        if number not in allowed:
            raise _invalid_upload_response(f"The service returned an unrequested upload part number: {number}.")
        url = item.get("url")
        if not isinstance(url, str) or not url.strip():
            raise _invalid_upload_response(f"The service returned no upload URL for part {number}.")
        if number in received or number in known_etags:
            raise _invalid_upload_response(f"The service both received and requested upload for part {number}.")
        previous_url = urls.get(number)
        if previous_url is not None:
            if previous_url != url:
                raise _invalid_upload_response(f"The service returned conflicting upload URLs for part {number}.")
            continue
        urls[number] = url
        targets.append({"part_number": number, "url": url})
    if require_all:
        missing = [
            number
            for number in requested
            if number not in received and number not in urls and number not in known_etags
        ]
        if missing:
            raise MirabaseError(
                status=0,
                code="upload_incomplete",
                message=f"The service did not offer parts {missing}.",
                action="start_new_upload",
                retryable=False,
            )
    return received, targets


class Files(Resource):
    def write(
        self,
        path: str,
        content: FileBody,
        *,
        space: str | None = None,
        space_id: str | None = None,
        content_type: str | None = None,
        if_match: str | None = None,
        create_only: bool = False,
        wait_seconds: int | None = None,
        branch: str | None = None,
        mode: str | None = None,
        session_id: str | None = None,
        occurred_at: str | datetime | None = None,
        metadata: types.Metadata | None = None,
        memory_exclude: bool | None = None,
        message: str | None = None,
        base_version_id: str | None = None,
        options: RequestOptions | None = None,
    ) -> types.FileWrite | types.BranchFileWrite:
        """Create or replace a file. A body over 16 MiB goes through multipart upload on its own.
        ``message`` is why the file changed, stored as the version's message; ``base_version_id`` is the version
        this write was based on, recorded but not enforced (the reply carries ``stale_base`` when the file moved on).
        Both are for main only (422 with ``branch``). A body over 16 MiB with either one raises
        ``MirabaseConfigError`` before anything is sent, because the multipart completion cannot carry them.

        ``content`` is text, bytes, a ``pathlib.Path`` or a seekable binary file; the last two stay on
        disk. ``wait_seconds`` holds the response up to 10 seconds for indexing, with
        ``Prefer: wait=N``; the write commits either way.
        Multipart uploads do not take it. ``branch`` writes to that branch and returns a
        ``BranchFileWrite``; ``mode`` is ``644`` or ``755`` and needs ``branch``. ``session_id`` names the
        conversation this change came from (the id you ingest it with): it is recorded on the version and
        shown by ``lineage``. Main only.

        ``occurred_at`` (an aware ``datetime`` or an RFC 3339 string with an offset), ``metadata`` and
        ``memory_exclude`` are recorded on the file's Entry in the same request: when the content happened,
        your own keys, and whether memory is distilled from it. Each only changes when sent, so replacing a
        file keeps what it already has. Main only.
        """
        space = one_space(space, space_id)
        space_id = self._space(space)
        declared = content_type or ("text/plain" if isinstance(content, str) else "application/octet-stream")
        if_none_match = "*" if create_only else None
        occurred = instant(occurred_at)
        source = _Source(content)
        try:
            if source.size > MAX_PUT_BYTES:
                if message is not None or base_version_id is not None:
                    raise MirabaseConfigError(
                        "upload_unsupported_option",
                        "``message`` and ``base_version_id`` are not sent with a multipart upload (a body over 16 MiB): "
                        "the completion cannot carry them.",
                        "fix_request",
                    )
                return self._upload(
                    space_id, path, source, declared, if_match, if_none_match, branch, mode, options, session_id=session_id,
                    occurred_at=occurred, metadata=metadata, memory_exclude=memory_exclude,
                )
            return self._ops.files_write(
                space_id=space_id,
                path=path,
                branch=branch,
                mode=mode,
                session_id=session_id,
                occurred_at=occurred,
                # The body is the file's bytes, so metadata rides in the query as JSON.
                metadata=None if metadata is None else json.dumps(metadata, separators=(",", ":"), ensure_ascii=False),
                memory_exclude=memory_exclude,
                message=message,
                base_version_id=base_version_id,
                body=source.read(0, source.size),
                content_type=declared,
                if_match=if_match,
                if_none_match=if_none_match,
                options=_with_wait(options, wait_seconds),
            )
        finally:
            source.close()

    def read(
        self,
        path: str,
        *,
        version: str | None = None,
        branch: str | None = None,
        snapshot: str | None = None,
        as_of: str | datetime | None = None,
        space: str | None = None,
        space_id: str | None = None,
        options: RequestOptions | None = None,
    ) -> FileContent:
        """The bytes of a file, by default the latest version. ``snapshot`` (an id or name) reads the version that
        snapshot pinned, even if the file has since changed, moved or gone to the trash.

        ``as_of`` (an RFC 3339 time with an offset, within the last 90 days) reads the file that was at this path at
        that moment, at the version it had. What you cannot read now you cannot read at any moment. 409
        ``as_of_unresolved`` means the file's path then is not on record: read it by Entry id
        (``mb.entries.content(..., as_of=...)``). Not with ``branch``, ``version`` or ``snapshot``."""
        space = one_space(space, space_id)
        response = self._ops.files_read(
            space_id=self._space(space), path=path, branch=branch, snapshot=snapshot, as_of=as_of, version=version, options=options
        )
        return FileContent(data=response.read(), stat=_stat_of(response.headers))

    def read_if_changed(
        self,
        path: str,
        etag: str,
        *,
        version: str | None = None,
        branch: str | None = None,
        snapshot: str | None = None,
        as_of: str | datetime | None = None,
        space: str | None = None,
        space_id: str | None = None,
        options: RequestOptions | None = None,
    ) -> FileContent | None:
        """The bytes of a file, unless it is still the version you hold. Pass the ``etag`` from your last read,
        write or ``tree`` listing: ``None`` means nothing changed and nothing was downloaded."""
        space = one_space(space, space_id)
        response = self._ops.files_read(
            space_id=self._space(space),
            path=path,
            branch=branch,
            snapshot=snapshot, as_of=as_of,
            version=version,
            if_none_match=etag,
            options=options,
        )
        data = response.read()
        return None if response.status == 304 else FileContent(data=data, stat=_stat_of(response.headers))

    def read_range(
        self,
        path: str,
        start: int,
        end: int,
        *,
        version: str | None = None,
        branch: str | None = None,
        snapshot: str | None = None,
        as_of: str | datetime | None = None,
        space: str | None = None,
        space_id: str | None = None,
        options: RequestOptions | None = None,
    ) -> bytes:
        """One byte range of a file, from ``start`` up to but not including ``end``, without downloading the
        rest. A range past the end of the file is 416 ``range_not_satisfiable``."""
        space = one_space(space, space_id)
        response = self._ops.files_read(
            space_id=self._space(space),
            path=path,
            branch=branch,
            snapshot=snapshot, as_of=as_of,
            version=version,
            range=f"bytes={start}-{end - 1}",
            options=options,
        )
        return response.read()

    def view(
        self,
        path: str,
        view: types.FileView,
        *,
        version: str | None = None,
        branch: str | None = None,
        snapshot: str | None = None,
        as_of: str | datetime | None = None,
        offset: int | None = None,
        max_chars: int | None = None,
        space: str | None = None,
        space_id: str | None = None,
        options: RequestOptions | None = None,
    ) -> Any:
        """``meta`` gives the Entry; ``text``, ``table`` and ``recognized`` give extracted content.

        On a path a branch changed, ``meta`` and ``text`` give ``BranchFileMeta`` and ``BranchFileText``.
        With ``snapshot`` every view but ``meta`` reads the pinned version.

        With ``view="text"``, ``offset`` and ``max_chars`` read a window of a long text (other views answer 422).
        A window that does not reach the end has ``content_window.truncated`` and a ``content_window.next_offset``
        to pass as the next ``offset``. ``max_chars`` is 1 to 100,000, and 16,000 when only ``offset`` is given.
        """
        space = one_space(space, space_id)
        response = self._ops.files_read(
            space_id=self._space(space),
            path=path,
            branch=branch,
            snapshot=snapshot, as_of=as_of,
            view=view,
            version=version,
            offset=offset,
            max_chars=max_chars,
            options=options,
        )
        return json.loads(response.read())

    def read_text(
        self,
        path: str,
        *,
        version: str | None = None,
        branch: str | None = None,
        snapshot: str | None = None,
        as_of: str | datetime | None = None,
        space: str | None = None,
        space_id: str | None = None,
        options: RequestOptions | None = None,
    ) -> str:
        """Extracted text; unlike ``read``, this works for PDFs and other parsed formats."""
        space = one_space(space, space_id)
        content = self.view(path, "text", version=version, branch=branch, snapshot=snapshot, as_of=as_of, space=space, options=options)
        return content.get("text", "")

    def stream(
        self,
        path: str,
        *,
        version: str | None = None,
        branch: str | None = None,
        snapshot: str | None = None,
        as_of: str | datetime | None = None,
        space: str | None = None,
        space_id: str | None = None,
        options: RequestOptions | None = None,
    ) -> tuple[FileStat, Iterator[bytes]]:
        """The body in chunks, for files too large to hold in memory."""
        space = one_space(space, space_id)
        response = self._ops.files_read(
            space_id=self._space(space), path=path, branch=branch, snapshot=snapshot, as_of=as_of, version=version, options=options
        )
        return _stat_of(response.headers), response.iter_bytes()

    def card(self, path: str, *, space: str | None = None, options: RequestOptions | None = None) -> types.FileCard:
        """What the file at ``path`` holds, without reading it: summary, outline (anchors are text offsets),
        memories distilled from it, table columns and related files. ``state["card_complete"]`` is false while a
        part is still being produced."""
        return self._ops.files_card(space_id=self._space(space), path=path, options=options)

    def dossier(
        self, path: str, *, space: str | None = None, days: int | None = None, options: RequestOptions | None = None
    ) -> types.SourceDossier:
        """The source dossier of the file at ``path`` (main only): who stored each version, how it was processed, its
        dates, related files and how it was used. On deployments with the knowledge layer enabled."""
        return self._ops.dossiers_file(space_id=self._space(space), path=path, days=days, options=options)

    @lazy
    def versions(
        self,
        path: str,
        *,
        limit: int | None = None,
        space: str | None = None,
        space_id: str | None = None,
        options: RequestOptions | None = None,
    ) -> Paginator[types.Version]:
        """The versions of the file at ``path``, newest first. ``limit`` is the page size; ``.take(n)`` gives
        the first n."""
        space = one_space(space, space_id)
        return Paginator(
            lambda cursor: self._ops.files_versions(
                space_id=self._space(space), path=path, cursor=cursor, limit=limit, options=options
            )
        )

    def revert(
        self,
        path: str,
        version_id: str,
        *,
        if_match: str | None = None,
        space: str | None = None,
        space_id: str | None = None,
        options: RequestOptions | None = None,
    ) -> types.Entry:
        """Write the content of an older version of the file at ``path`` as a new version. Without ``if_match``
        the last write wins; reverting to the latest version does nothing."""
        space = one_space(space, space_id)
        return self._ops.files_revert(
            space_id=self._space(space), path=path, body={"version_id": version_id}, if_match=if_match, options=options
        )

    def stat(
        self,
        path: str,
        *,
        branch: str | None = None,
        snapshot: str | None = None,
        as_of: str | datetime | None = None,
        space: str | None = None,
        space_id: str | None = None,
        options: RequestOptions | None = None,
    ) -> FileStat:
        """Version, entry and indexing state without the body. With ``snapshot``, of the version it pinned."""
        space = one_space(space, space_id)
        response = self._ops.files_head(
            space_id=self._space(space), path=path, branch=branch, snapshot=snapshot, as_of=as_of, options=options
        )
        return _stat_of(response.headers)

    def content_url(
        self,
        path: str,
        *,
        version: str | None = None,
        snapshot: str | None = None,
        as_of: str | datetime | None = None,
        expires_in: int | None = None,
        space: str | None = None,
        space_id: str | None = None,
        options: RequestOptions | None = None,
    ) -> types.ContentUrl:
        """A signed URL for the file's original bytes, valid for ``expires_in`` seconds (60 to 300, default 60).

        Fetch it without the key. Until it expires anyone holding it can, so handle it like the key. A small text
        file kept on the server has none: 409 ``content_url_unavailable``, use ``read``. With ``snapshot``, the
        version that snapshot pinned.
        """
        space = one_space(space, space_id)
        return self._ops.files_content_url(
            space_id=self._space(space),
            path=path,
            version=version,
            snapshot=snapshot, as_of=as_of,
            expires_in=expires_in,
            options=options,
        )

    def edit(
        self,
        path: str,
        edits: types.FileEdit | Sequence[types.FileEdit],
        *,
        if_match: str | None = None,
        wait_seconds: int | None = None,
        branch: str | None = None,
        session_id: str | None = None,
        message: str | None = None,
        space: str | None = None,
        space_id: str | None = None,
        options: RequestOptions | None = None,
    ) -> types.FileWrite | types.BranchFileWrite:
        """Exact-match edits on a UTF-8 text file. ``wait_seconds``, ``session_id`` and ``message`` are as in ``write``.
        There is no ``base_version_id``: the edit endpoint does not take one."""
        space = one_space(space, space_id)
        return self._ops.files_patch(
            space_id=self._space(space),
            path=path,
            branch=branch,
            session_id=session_id,
            message=message,
            body={"edits": [edits] if isinstance(edits, dict) else list(edits)},
            if_match=if_match,
            options=_with_wait(options, wait_seconds),
        )

    def delete(
        self,
        path: str,
        *,
        if_match: str | None = None,
        branch: str | None = None,
        space: str | None = None,
        space_id: str | None = None,
        options: RequestOptions | None = None,
    ) -> types.FileDeletion | types.BranchFileDeletion:
        """Move a file to the trash; ``mb.tree.restore`` brings it back. A second delete is 404.

        With ``branch`` the file is hidden on that branch and main is untouched.
        """
        space = one_space(space, space_id)
        return self._ops.files_delete(
            space_id=self._space(space), path=path, branch=branch, if_match=if_match, options=options
        )

    def batch(
        self,
        items: Sequence[types.FileBatchItem],
        *,
        branch: str | None = None,
        session_id: str | None = None,
        space: str | None = None,
        space_id: str | None = None,
        options: RequestOptions | None = None,
    ) -> list[types.FileBatchResult]:
        """Up to 50 small writes and deletes. Each commits alone, so check every result's ``status``.

        With ``branch``, results carry ``branch_write`` and ``branch_deletion``. ``session_id`` names the
        conversation these changes came from, as on ``write``; main only.
        """
        space = one_space(space, space_id)
        body: types.FileBatchRequest = {"items": list(items)}
        if session_id is not None:
            body["session_id"] = session_id
        return self._ops.files_batch(space_id=self._space(space), branch=branch, body=body, options=options)["data"]

    def _upload(
        self,
        space_id: str,
        path: str,
        source: _Source,
        content_type: str,
        if_match: str | None,
        if_none_match: str | None,
        branch: str | None,
        mode: str | None,
        options: RequestOptions | None,
        *,
        session_id: str | None = None,
        occurred_at: str | None = None,
        metadata: types.Metadata | None = None,
        memory_exclude: bool | None = None,
    ) -> types.FileWrite | types.BranchFileWrite:
        upload = self._ops.uploads_create(
            space_id=space_id,
            branch=branch,
            mode=mode,
            body={
                "path": path,
                "size": source.size,
                "media_type": content_type,
                "checksum_sha256": source.checksum(),
            },
            options=options,
        )
        upload_id = upload["id"]
        # The call's own limits and hook apply to every request of the upload. Its headers and its idempotency key belong
        # to the first one alone. The hook sees only the service's answers, not the object store's.
        call = options or RequestOptions()
        step = RequestOptions(
            timeout=call.timeout, max_retries=call.max_retries, on_response=call.on_response, repeatable=True
        )
        etags: dict[int, str] = {}

        try:
            part_size = upload.get("part_size")
            if not isinstance(part_size, int) or isinstance(part_size, bool) or part_size <= 0:
                raise MirabaseError(
                    status=0,
                    code="invalid_response",
                    message="The upload session has no valid part size.",
                    retryable=False,
                    operation="uploads_create",
                )
            total = math.ceil(source.size / part_size)

            def send_part(target: types.UploadPartTarget, headers: dict[str, str]) -> None:
                number = target["part_number"]
                start = (number - 1) * part_size
                body = source.read(start, min(source.size, start + part_size))
                try:
                    etags[number] = self._http.put_part(target["url"], body, headers, step)
                except MirabaseError as error:
                    # The URLs live five minutes and can expire while queued on a slow link.
                    if error.status != 403:
                        raise
                    refreshed = self._ops.uploads_parts(
                        upload_id=upload_id, body={"part_numbers": [number]}, options=step
                    )
                    fresh_received, fresh_targets = _plan_upload_parts(
                        refreshed, [number], total, {}, require_all=False
                    )
                    if number in fresh_received:
                        etags[number] = fresh_received[number]
                        return
                    if not fresh_targets:
                        raise
                    refreshed_headers = refreshed.get("required_headers")
                    fresh_headers = dict(refreshed_headers) if refreshed_headers is not None else headers
                    etags[number] = self._http.put_part(fresh_targets[0]["url"], body, fresh_headers, step)

            with ThreadPoolExecutor(PART_CONCURRENCY) as pool:
                for first in range(1, total + 1, PARTS_PER_REQUEST):
                    numbers = list(range(first, min(total, first + PARTS_PER_REQUEST - 1) + 1))
                    targets = self._ops.uploads_parts(
                        upload_id=upload_id, body={"part_numbers": numbers}, options=step
                    )
                    received, batch = _plan_upload_parts(targets, numbers, total, etags, require_all=True)
                    etags.update(received)
                    if not batch:
                        continue
                    headers = dict(targets.get("required_headers") or {})
                    # list() re-raises exceptions from the worker threads.
                    list(pool.map(lambda target: send_part(target, headers), batch))
            missing = [number for number in range(1, total + 1) if number not in etags]
            if missing:
                raise MirabaseError(
                    status=0,
                    code="upload_incomplete",
                    message=f"The service did not offer parts {missing}.",
                    action="start_new_upload",
                    retryable=False,
                )
            return self._ops.uploads_complete(
                upload_id=upload_id,
                body={
                    "parts": [{"part_number": n, "etag": etags[n]} for n in sorted(etags)],
                    **({} if session_id is None else {"session_id": session_id}),
                    **({} if occurred_at is None else {"occurred_at": occurred_at}),
                    **({} if metadata is None else {"metadata": metadata}),
                    **({} if memory_exclude is None else {"memory_exclude": memory_exclude}),
                },
                if_match=if_match,
                if_none_match=if_none_match,
                options=step,
            )
        except Exception:
            # A failed abort only keeps the session until it expires; it is not the error to report.
            try:
                self._ops.uploads_abort(upload_id=upload_id, options=step)
            except MirabaseError:
                pass
            raise
