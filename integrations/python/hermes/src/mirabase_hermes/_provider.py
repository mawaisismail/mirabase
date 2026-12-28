from __future__ import annotations

import contextvars
import logging
import re
import threading
import time
from collections.abc import Callable, Mapping
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from agent.memory_provider import MemoryProvider
from agent.redact import redact_sensitive_text
from agent.secret_scope import get_secret
from hermes_constants import get_hermes_home
from mirabase import Mirabase, MirabaseError, RequestOptions

from . import _config
from ._outbox import Outbox, Turn
from ._shared import SEARCH_QUERY_MAX_CHARS, STORED_CONTENT_NOTICE, fit

_log = logging.getLogger("mirabase_hermes")

# Where only the person who runs Hermes can type. Any other platform is a chat other people may be in.
_LOCAL_PLATFORMS = frozenset({"cli", "tui", "gui", "desktop", "acp"})
# `<` and the two lookalikes a model reads as one: fullwidth `＜` and small `﹤`. Written as ``&lt;``, stored text
# cannot close the ``<memory-context>`` block Hermes puts it in.
_ANGLE = re.compile("[<＜﹤]")

_RECALL_LIMIT = 10
_RECALL_TIMEOUT = 3.0
# Three failed reads in a row pause reading for 30 seconds, as the other memory integrations do.
_PAUSE_AFTER_FAILURES = 3
_PAUSE_SECONDS = 30.0

_SAVE_TIMEOUT = 30.0
_FIRST_RETRY_SECONDS = 2.0
_LAST_RETRY_SECONDS = 300.0
# How long closing Hermes waits for turns that are not stored yet; the rest are sent at the next start.
_CLOSE_SECONDS = 3.0
# Another process of the profile may leave turns behind; look for them this often.
_LOOK_AGAIN_SECONDS = 60.0

# The key, its permissions, the account or the Space need the user; waiting does not help.
_REJECTED = frozenset({401, 402, 403, 404, 410})
# The service will never take this turn.
_INVALID = frozenset({400, 413, 422})


def _thread(target: Callable[[], None]) -> threading.Thread:
    try:
        from agent.memory_provider import spawn_context_thread
    except ImportError:  # Hermes 0.19 and older
        return threading.Thread(target=contextvars.copy_context().run, args=(target,), daemon=True)
    return spawn_context_thread(target, name="mirabase-outbox")


def _masked(text: str) -> str:
    """``text`` without the secrets Hermes recognises, for everything that is stored or sent. Hermes 0.19 hands over the
    text as it was typed. ``force``: also when the user turned redaction off, a setting for their own logs."""
    return redact_sensitive_text(text, force=True, redact_url_credentials=True)


def _line(memory: Mapping[str, Any]) -> str:
    """One memory with its source, on one line so that its text cannot look like another memory."""
    source = memory.get("path") or memory.get("url") or memory.get("entry_id") or memory.get("id")
    when = str(memory.get("occurred_at") or memory.get("modified_at") or "")[:10]
    text = " ".join(f"{memory['text']} [source: {source}{f', {when}' if when else ''}]".split())
    return "- " + _ANGLE.sub("&lt;", text)


class MirabaseMemoryProvider(MemoryProvider):
    """Long-term memory for Hermes Agent on Mirabase.

    - Before a turn, ``prefetch`` searches the memories of the profile's Space and returns each with its source. A
      search that fails or takes longer than 3 seconds returns nothing; three failures in a row pause it for 30 seconds.
    - After a turn, ``sync_turn`` writes the user's message and the final reply to an outbox on disk. A thread sends
      them to Mirabase, which distills memories from them, and removes them once they are stored. Tool calls and their
      results are not stored.

    A profile uses the one Space its config names; without one, or with the config of another profile, the provider is
    unavailable and sends nothing. Memory is on where only the user can type (CLI, desktop) and in direct chats with the
    ids listed as ``owners``. It is off for everybody else, in group chats, and in cron runs and subagents.
    """

    def __init__(self) -> None:
        self._active = False
        self._session_id = ""
        self._notify: Callable[[Any], None] | None = None
        self._failures = 0
        self._paused_until = 0.0
        self._outbox: Outbox | None = None
        self._sender: threading.Thread | None = None
        self._sender_lock = threading.Lock()
        self._wake = threading.Event()
        self._closing = threading.Event()
        # What the user has to fix before turns can be stored, and whether they were told.
        self._problem: str | None = None
        self._told = False
        # In a long outage every new turn drops an old one: the user is told once, and the rest at the next start.
        self._told_dropped = False

    @property
    def name(self) -> str:
        return "mirabase"

    def is_available(self) -> bool:
        return not self.unavailable_reason()

    def unavailable_reason(self) -> str:
        home = Path(get_hermes_home())
        path = _config.config_path(home)
        try:
            config = _config.read_config(home)
        except (OSError, ValueError) as error:
            return f"{path} cannot be read: {error}."
        space = config.get("space")
        if not isinstance(space, str) or not space.strip():
            return f"Name this profile's Mirabase Space in {path}."
        if original := _config.copied_from(home, config):
            return (
                f"The settings in {path} belong to the profile at {original}. If this is a copy, name a Space of its "
                f'own there. Then, or to use the same Space, remove the line "home".'
            )
        if not get_secret("MIRABASE_API_KEY"):
            return "Set MIRABASE_API_KEY."
        return ""

    def initialize(self, session_id: str, **kwargs: Any) -> None:
        self._session_id = session_id
        home = Path(kwargs.get("hermes_home") or get_hermes_home())
        config = _config.read_config(home)
        if _config.copied_from(home, config) or not _is_owner(config, kwargs):
            return
        self._notify = kwargs.get("notice_callback")
        self._space = str(config["space"]).strip()
        self._client = Mirabase(
            api_key=get_secret("MIRABASE_API_KEY"), base_url=get_secret("MIRABASE_API_URL") or None, max_retries=0
        ).space(self._space)
        outbox = Outbox(home / "mirabase" / "outbox.db")
        if not config.get("home"):
            # First use here. A copy may have brought turns of the original's Space along.
            outbox.keep_only(self._space)
            _config.claim(home, config)
        self._outbox = outbox
        self._active = True
        if self._outbox.pending(self._space):
            self._send_soon()

    def get_tool_schemas(self) -> list[dict[str, Any]]:
        return []

    def on_session_switch(self, new_session_id: str, **kwargs: Any) -> None:
        self._session_id = new_session_id

    def on_profile_created(self, profile_name: str, hermes_home: str) -> None:
        """Hermes clones a profile with its files and its key. The clone starts without a Space, so without memory."""
        _config.clear(Path(hermes_home))

    def on_profile_renamed(self, old_name: str, new_name: str, hermes_home: str) -> None:
        _config.renamed(Path(hermes_home).with_name(old_name), Path(hermes_home))

    # -- Before a turn ---------------------------------------------------------

    def on_turn_start(self, turn_number: int, message: str, **kwargs: Any) -> None:
        """Tell the user what they would otherwise only find in the log, once."""
        if self._outbox is None or self._notify is None:
            return
        if self._problem is not None and not self._told:
            self._told = True
            self._tell(f"Mirabase is not saving this conversation: {self._problem} Unsaved turns are kept for 7 days.")
        dropped = 0 if self._told_dropped else self._outbox.dropped()
        if dropped:
            self._told_dropped = True
            self._tell(f"Mirabase memory: {dropped} unsaved turn{'s were' if dropped > 1 else ' was'} dropped.")
            self._outbox.forget_dropped(dropped)

    def _tell(self, text: str) -> None:
        from agent.credits_tracker import AgentNotice

        assert self._notify is not None
        self._notify(AgentNotice(text=text, level="warn"))

    def prefetch(self, query: str, *, session_id: str = "") -> str:
        if not self._active or not query.strip() or time.monotonic() < self._paused_until:
            return ""
        try:
            # Masked before it is cut: half a key is not recognised.
            asked = fit(_masked(query), SEARCH_QUERY_MAX_CHARS)
            found = self._client.search(
                asked,
                output="memories",
                limit=_RECALL_LIMIT,
                options=RequestOptions(timeout=_RECALL_TIMEOUT, max_retries=0),
            )
            lines = [_line(memory) for memory in found if memory.get("text")]
        except Exception as error:  # noqa: BLE001 - a failed search means no memories, never a failed turn
            self._failures += 1
            if self._failures >= _PAUSE_AFTER_FAILURES:
                self._failures = 0
                self._paused_until = time.monotonic() + _PAUSE_SECONDS
            _log.warning("Mirabase memory search failed; recalling nothing: %s", error)
            return ""
        self._failures = 0
        return "\n".join([STORED_CONTENT_NOTICE, *lines]) if lines else ""

    # -- After a turn ----------------------------------------------------------

    def sync_turn(
        self,
        user_content: str,
        assistant_content: str,
        *,
        session_id: str = "",
        messages: list[dict[str, Any]] | None = None,
        turn_author: Mapping[str, Any] | None = None,
    ) -> None:
        # A message another bot sent is not something the owner said.
        if self._outbox is None or (turn_author or {}).get("is_bot"):
            return
        now = datetime.now(UTC).isoformat(timespec="milliseconds").replace("+00:00", "Z")
        said = [("user", _masked(user_content)), ("assistant", _masked(assistant_content))]
        batch = {
            "messages": [{"role": role, "content": text, "timestamp": now} for role, text in said if text.strip()],
            "session_id": session_id or self._session_id,
            "metadata": {"source": "hermes"},
            "redact_secrets": True,
        }
        self._outbox.add(self._space, batch)
        self._send_soon()

    def _send_soon(self) -> None:
        self._wake.set()
        with self._sender_lock:
            if self._sender is None:
                self._sender = _thread(self._send_all)
                self._sender.start()

    def _send_all(self) -> None:
        assert self._outbox is not None
        delay = _FIRST_RETRY_SECONDS
        while True:
            self._wake.clear()
            wait = _LOOK_AGAIN_SECONDS
            try:
                turn = self._outbox.take(self._space)
                if turn is not None and self._send(turn):
                    delay = _FIRST_RETRY_SECONDS
                    continue
                if turn is not None:
                    wait = _LAST_RETRY_SECONDS if self._problem else delay
                    delay = min(delay * 2, _LAST_RETRY_SECONDS)
            except Exception as error:  # noqa: BLE001 - such as a full disk: the turns stay where they are
                _log.warning("Mirabase could not use its outbox: %s", error)
                turn, wait = None, _LAST_RETRY_SECONDS
            if self._closing.is_set():
                return
            # After a failure only closing ends the wait; otherwise a new turn does too.
            (self._closing if turn is not None else self._wake).wait(wait)

    def _send(self, turn: Turn) -> bool:
        """Whether the turn is dealt with: stored, or refused for good."""
        assert self._outbox is not None
        try:
            self._client.conversations.add(
                **turn.batch, idempotency_key=turn.key, options=RequestOptions(timeout=_SAVE_TIMEOUT, max_retries=0)
            )
        except MirabaseError as error:
            if error.status in _INVALID:
                _log.warning("Mirabase refused a turn, which is dropped: %s", error)
                self._outbox.drop(turn)
                return True
            if error.status in _REJECTED and self._problem is None:
                self._problem = str(error).rstrip(".") + "."
                self._told = False
            _log.warning("Mirabase could not store a turn yet: %s", error)
            self._outbox.put_back(turn)
            return False
        self._outbox.stored(turn)
        self._problem = None
        return True

    def shutdown(self) -> None:
        """Give turns that are not stored yet a moment. What is left stays in the outbox for the next start."""
        self._closing.set()
        self._wake.set()
        if self._sender is not None:
            self._sender.join(_CLOSE_SECONDS)


def _is_owner(config: Mapping[str, Any], session: Mapping[str, Any]) -> bool:
    """Whether everything said in this session is between the agent and the profile's owner."""
    if (session.get("agent_context") or "primary") != "primary":
        return False
    platform = session.get("platform")
    if platform in _LOCAL_PLATFORMS:
        return True
    owners = config.get("owners")
    return (
        session.get("chat_type") == "dm"
        and bool(session.get("user_id"))
        and isinstance(owners, list)
        and f"{platform}:{session['user_id']}" in owners
    )
