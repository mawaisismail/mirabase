from __future__ import annotations

import os
import threading
from typing import Callable, Literal, Sequence

from . import _simple

from ._changes import Changes
from ._errors import MirabaseError
from ._files import Files
from ._generated import types
from ._generated.operations import DeveloperOperations
from ._http import DEFAULT_BASE_URL, HttpClient, RequestOptions, usable_api_key
from ._meta import ResponseMeta
from ._knowledge import Answer, Branches, Context, Memories, Search
from ._knowledge_map import Knowledge
from ._memory_graph import Profile
from ._processing import Processing
from ._resource import one_space, require_space_id
from ._simple import Recalled, Remembered
from ._resources import (
    Audit,
    Conversations,
    Entries,
    Jobs,
    Keys,
    Memory,
    Principals,
    Proposals,
    RequestLogs,
    Billing,
    Snapshots,
    Transfers,
    Spaces,
    Tree,
    Usage,
    Versions,
    Webhooks,
)


class _DefaultSpace:
    """Looked up once and remembered; a failed lookup is not remembered."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._space_id: str | None = None

    def resolve(self, spaces: Spaces) -> str:
        with self._lock:
            if self._space_id is None:
                self._space_id = self._find(spaces)
            return self._space_id

    @staticmethod
    def _find(spaces: Spaces) -> str:
        # One request: the server resolves `default`, and a key narrowed to one Space gets that Space.
        try:
            return spaces.get("default")["id"]
        except MirabaseError as error:
            if error.status != 404:
                raise
            raise MirabaseError(
                status=0,
                code="space_required",
                message="This key has no default Space. Name one with space= or mb.space(id).",
                action="pass_space",
                retryable=False,
            ) from error


def resolve_base_url(base_url: str | None) -> str:
    """The argument, else ``MIRABASE_API_URL`` (as the CLI and ``pnpm dev:stack`` use it; empty counts as unset),
    else ``https://api.mirabase.io``."""
    if base_url:
        return base_url
    from_environment = (os.environ.get("MIRABASE_API_URL") or "").strip()
    return from_environment or DEFAULT_BASE_URL


class Mirabase:
    """The Developer API.

    ``api_key`` defaults to ``MIRABASE_API_KEY`` and ``base_url`` to ``MIRABASE_API_URL``, then to
    ``https://api.mirabase.io``. Calls that need a Space use ``space``, or else the default Space, so most code
    never mentions one. With ``space``, the calls that filter by Space (``search``, ``context``, ``answer``,
    ``entries.list``, ``memories.list``, ``audit.events``) read only that Space unless a call names ``space``, or
    ``spaces="all"``.
    """

    def __init__(
        self,
        *,
        api_key: str | None = None,
        base_url: str | None = None,
        space: str | None = None,
        space_id: str | None = None,
        timeout: float | None = None,
        max_retries: int | None = None,
        max_retry_after: float | None = None,
        sleep: Callable[[float], None] | None = None,
        on_response: Callable[[ResponseMeta], None] | None = None,
        allow_insecure_http: bool = False,
        _shared: tuple[HttpClient, _DefaultSpace] | None = None,
    ) -> None:
        """``on_response`` is called with the headers of every HTTP response, retried attempts included: request id,
        ``RateLimit-*`` state and, on deployments that sell prepaid tokens, ``Mirabase-Tokens-*`` usage; keep it fast,
        an exception from it is logged once and ignored. ``mirabase.response_meta(result)`` gives the same for one
        result. ``http://`` is accepted on loopback, private addresses and one-label service names;
        ``allow_insecure_http=True`` lets it reach a public host name, which sends the key unencrypted."""
        space = one_space(space, space_id)
        if _shared is None:
            # Refused here, before anything is sent, when there is no key or it could not go into a header.
            http = HttpClient(
                api_key=usable_api_key(api_key or os.environ.get("MIRABASE_API_KEY")),
                base_url=resolve_base_url(base_url),
                implicit_default_base_url=not base_url and not (os.environ.get("MIRABASE_API_URL") or "").strip(),
                timeout=timeout,
                max_retries=max_retries,
                max_retry_after=max_retry_after,
                sleep=sleep,
                on_response=on_response,
                allow_insecure_http=allow_insecure_http,
            )
            default_space = _DefaultSpace()
        else:
            http, default_space = _shared
        self.http = http
        self._default_space = default_space
        self._pinned_space = space
        self.ops = DeveloperOperations(http.send)
        # Generated, one method per operation, for when a resource method does not fit.
        self.raw = self.ops
        self.files = Files(self)
        self.tree = Tree(self)
        self.entries = Entries(self)
        self.conversations = Conversations(self)
        self.versions = Versions(self)
        self.changes = Changes(self)
        self.search = Search(self)
        self.context = Context(self)
        self.answer = Answer(self)
        self.memories = Memories(self)
        self.memory = Memory(self)
        self.profile = Profile(self)
        self.knowledge = Knowledge(self)
        self.spaces = Spaces(self)
        self.keys = Keys(self)
        self.principals = Principals(self)
        self.usage = Usage(self)
        self.audit = Audit(self)
        self.request_logs = RequestLogs(self)
        self.billing = Billing(self)
        self.jobs = Jobs(self)
        # What became of a write: ``processing.wait(receipt)``, ``wait_all``, ``status``, ``batch_status``.
        self.processing = Processing(self)
        self.branches = Branches(self)
        self.proposals = Proposals(self)
        self.snapshots = Snapshots(self)
        self.webhooks = Webhooks(self)
        self.transfers = Transfers(self)

    def close(self) -> None:
        """Close the idle connections the client keeps open between calls. Optional: they are closed
        when the client is garbage collected, and a closed client opens new ones if it is used again."""
        self.http.close()

    def __enter__(self) -> "Mirabase":
        return self

    def __exit__(self, *_: object) -> None:
        self.close()

    def space_id(self, override: str | None = None) -> str:
        """The Space a call that names none is made in: ``override``, else the client's pin, else the
        account's default Space (looked up once). An ``override`` that is not ``None`` must be a non-empty string;
        anything else raises ``MirabaseConfigError`` (``invalid_space_id``) rather than falling back."""
        if override is not None:
            return require_space_id(override)
        return self._pinned_space or self._default_space.resolve(self.spaces)

    @property
    def pinned_space(self) -> str | None:
        """The Space this client is pinned to, by ``mb.space(id)`` or ``space=``. Never the default Space."""
        return self._pinned_space

    def space(self, space_id: str) -> "Mirabase":
        """A client pinned to one Space, sharing this client's connection settings. Its ``search``,
        ``context``, ``answer``, ``entries.list``, ``memories.list`` and ``audit.events`` read that Space only,
        unless a call names ``space``, or ``spaces="all"`` for every Space the key can read. ``space_id`` must be
        a non-empty string; anything else raises ``MirabaseConfigError`` (``invalid_space_id``)."""
        return Mirabase(space=require_space_id(space_id), _shared=(self.http, self._default_space))

    def space_for(
        self, external_id: str, *, name: str | None = None, description: str | None = None
    ) -> "Mirabase":
        """A client pinned to the Space that carries your own id for it, such as your user id. The Space is
        created when there is none (``mb.spaces.ensure``), so this is all a new end user needs."""
        return self.space(self.spaces.ensure(external_id, name=name, description=description)["id"])

    def remember(
        self,
        content: "str | Sequence[types.ConversationMessage]",
        *,
        session_id: str | None = None,
        space: str | None = None,
        space_id: str | None = None,
        kind: str | None = None,
        scope: Literal["project", "agent", "account"] = "project",
        pinned: bool | None = None,
        redact_secrets: bool = True,
        wait_for_memories: int | None = None,
        wait_seconds: float | None = None,
        idempotency_key: str | None = None,
        options: RequestOptions | None = None,
    ) -> Remembered:
        """Store something to recall later.

            mb.remember("Ada prefers short answers.")
            mb.remember([{"role": "user", "content": "We ship on Friday."}], session_id="chat-42")

        A sentence becomes one memory at once (``memories.create``; ``kind`` defaults to ``"decision"``, ``scope``
        to ``"project"``, and ``pinned=True`` lists it first). A list of chat messages is stored as a conversation
        batch and its memories are distilled afterwards (``conversations.add``; ``session_id`` is made for the call
        when you give none, ``redact_secrets`` is on, ``wait_for_memories`` holds the response until they are
        distilled). Both go to this client's Space unless you name ``space``.

        ``wait_seconds`` holds the call up to that many seconds until search finds what was stored, so a ``recall``
        right after it can use it: for a sentence the SDK polls the memory's processing (``entries.wait_until``), and
        a memory is found once it is indexed, usually a few seconds after the write; for messages it is the service's
        ``Prefer: wait`` (whole seconds, at most 10). The write is committed either way; a sentence's result then has
        ``searchable``, ``False`` when the time ran out."""
        space = one_space(space, space_id)
        return _simple.remember(
            self, content, session_id=session_id, space=space, kind=kind, scope=scope, pinned=pinned,
            redact_secrets=redact_secrets, wait_for_memories=wait_for_memories, wait_seconds=wait_seconds,
            idempotency_key=idempotency_key,
            options=options,
        )

    def recall(
        self,
        query: str,
        *,
        space: str | None = None,
        space_id: str | None = None,
        spaces: "Sequence[str] | Literal['all'] | None" = None,
        budget_tokens: int | None = None,
        options: RequestOptions | None = None,
    ) -> Recalled:
        """What Mirabase knows that bears on ``query``, as text ready for a system prompt, with its sources.

            found = mb.recall("when do we ship?")
            found["text"], found["citations"]

        Reads this client's Space when it is pinned, else every Space the key can read; name ``space`` or
        ``spaces`` to choose. ``budget_tokens`` (default 2500) is the size of the text. One ``context`` request
        with the compact layout."""
        space = one_space(space, space_id)
        return _simple.recall(self, query, space=space, spaces=spaces, budget_tokens=budget_tokens, options=options)

    def forget(self, memory_id: str, *, options: RequestOptions | None = None) -> types.MemoryForgetReceipt:
        """Forget one memory by id (``memories.forget``); ``mb.memories.restore(id)`` brings it back."""
        return _simple.forget(self, memory_id, options=options)

    def whoami(self, *, options: RequestOptions | None = None) -> types.Whoami:
        return self.ops.identity_whoami(options=options)
