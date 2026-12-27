from __future__ import annotations

import http.client
import json
import logging
import math
import os
import random
import re
import select
import socket
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from dataclasses import dataclass, field
from datetime import datetime, timezone
from email.message import Message
from email.utils import parsedate_to_datetime
from typing import Any, Callable, Iterable, Iterator, Mapping, TypeVar

from ._errors import MirabaseConfigError, MirabaseConnectionError, MirabaseError, error_class
from ._instants import query_value, with_full_instants
from ._meta import ResponseMeta, meta_from_headers, usable_base_url, with_meta
from ._version import __version__

DEFAULT_BASE_URL = "https://api.mirabase.io"
# Added to a 401 when the client fell back to DEFAULT_BASE_URL because no base URL was given: a key for a self-hosted
# deployment is refused there, and without this the error reads like a wrong key. The default stays, since the hosted
# service relies on it; a key does not say which deployment issued it, so the client cannot refuse beforehand.
IMPLICIT_DEFAULT_URL_HINT = (
    f"This request went to {DEFAULT_BASE_URL} (Mirabase Cloud) because neither base_url nor MIRABASE_API_URL is set; "
    "for a self-hosted deployment, set MIRABASE_API_URL to its address."
)
DEFAULT_TIMEOUT = 60.0
# 0.5 Mbit/s: without a timeout of the caller's, a request that sends file bytes gets the time they take at this speed.
SLOW_LINK_BYTES_PER_SECOND = 62_500
DEFAULT_MAX_RETRIES = 3
# A longer Retry-After is handed back to the caller: ingest_backlog asks for 30, and hanging is worse than raising.
DEFAULT_MAX_RETRY_AFTER = 60.0
BACKOFF_BASE = 0.5
BACKOFF_CAP = 8.0
STREAM_CHUNK = 64 * 1024
# Connections idle longer than this are not reused: load balancers close after 60 idle seconds by default, which leaves
# half as margin.
KEEP_ALIVE_SECONDS = 30.0
MAX_IDLE_CONNECTIONS = 8
USER_AGENT = f"mirabase-python/{__version__}"

T = TypeVar("T")
_logger = logging.getLogger("mirabase")


def _origin(url: str) -> tuple[str, str, int]:
    parts = urllib.parse.urlsplit(url)
    scheme = parts.scheme.lower()
    return scheme, (parts.hostname or "").lower(), parts.port or (443 if scheme == "https" else 80)


class _SameOriginAuthRedirect(urllib.request.HTTPRedirectHandler):
    """Follows redirects as urllib does, carrying the API key only when the target is the same scheme, host and port.

    urllib's own handler copies every ordinary header to the new request, wherever it points; the SDK sends the key as
    an unredirected header so that handler drops it, and this puts it back for a same-origin hop only."""

    def redirect_request(
        self, req: urllib.request.Request, fp: Any, code: int, msg: str, headers: Any, newurl: str
    ) -> urllib.request.Request | None:
        new = super().redirect_request(req, fp, code, msg, headers, newurl)
        if new is None:
            return None
        auth = req.unredirected_hdrs.get("Authorization")
        if auth is not None and _origin(req.full_url) == _origin(new.full_url):
            new.add_unredirected_header("Authorization", auth)
        return new


@dataclass(frozen=True)
class RequestOptions:
    """Per-call overrides. Every resource method takes ``options=``."""

    timeout: float | None = None
    max_retries: int | None = None
    # Extra headers for this call, such as Prefer. Cannot replace Authorization.
    headers: Mapping[str, str] = field(default_factory=dict)
    # Overrides the generated key, for a retry that spans processes.
    idempotency_key: str | None = None
    # Marks an operation safe to repeat although it takes no Idempotency-Key.
    repeatable: bool = False
    # Called with every response of the service to this call, after the client's own ``on_response``. The object store's
    # answers to the parts of a large file are not among them.
    on_response: Callable[[ResponseMeta], None] | None = None


def _connection_handle(response: Any) -> socket.socket | None:
    """A socket of our own on the connection under a urllib response (a duplicate descriptor), so ``close()`` can shut
    the connection down while another thread is blocked reading it. ``None`` when there is no connection (the body was
    empty, or the response is not on a socket) or the platform cannot duplicate it."""
    if isinstance(response, _PooledResponse):
        return None  # A pooled response closes its own socket (_PooledResponse.close).
    try:
        if getattr(response, "isclosed", lambda: True)():
            return None
        return socket.socket(fileno=os.dup(response.fileno()))
    except (AttributeError, OSError, ValueError):
        return None


class RawResponse:
    """An unread response. Call ``read()`` or iterate ``iter_bytes()``; either closes it."""

    def __init__(self, response: Any) -> None:
        self._response = response
        self.status: int = response.status
        self.headers: Message = response.headers
        # Proxied requests go through urllib and lack the pool's shut-the-socket-first path: with another thread blocked
        # in read1, HTTPResponse.close waits for the buffered reader's lock and the event loop freezes until the server
        # sends the next byte. So the descriptor is duplicated before anyone reads: closing shuts down both directions
        # through it first, and the reader returns at once. The duplicate is our own, so closing it cannot hit a
        # descriptor number the OS has recycled for another connection.
        self._connection = _connection_handle(response)

    def read(self) -> bytes:
        try:
            return self._response.read()
        finally:
            self.close()

    def iter_bytes(self, chunk_size: int = STREAM_CHUNK) -> Iterator[bytes]:
        try:
            while chunk := self._response.read(chunk_size):
                yield chunk
        finally:
            self.close()

    def read1(self, chunk_size: int = STREAM_CHUNK) -> bytes:
        """The bytes that have arrived, up to ``chunk_size``, waiting only when there are none: how a
        server-sent stream is read. Empty at the end. Does not close the response."""
        return self._response.read1(chunk_size)

    def close(self) -> None:
        connection, self._connection = self._connection, None
        if connection is not None:
            try:
                finished = bool(getattr(self._response, "isclosed", lambda: False)())
                if not finished:
                    connection.shutdown(socket.SHUT_RDWR)
            except OSError:
                pass
            finally:
                connection.close()
        self._response.close()


def parse_retry_after(value: str | None) -> float | None:
    """Seconds, or an HTTP date. Absent and unparseable both mean the service said nothing."""
    if value is None:
        return None
    text = value.strip()
    if re.fullmatch(r"[0-9]+(\.[0-9]+)?", text):
        return float(text)
    try:
        moment = parsedate_to_datetime(text)
    except (TypeError, ValueError):
        return None
    if moment.tzinfo is None:
        # HTTP dates are always GMT (RFC 9110 5.6.7). A date without a zone (or with -0000) is taken as UTC; otherwise
        # the subtraction raises TypeError and the 429 is not reported as a rate limit error.
        moment = moment.replace(tzinfo=timezone.utc)
    return max(0.0, (moment - datetime.now(timezone.utc)).total_seconds())


# A part goes to the object store, whose answers carry none of the service's headers.
_UPLOAD_PART = {"id": "upload_part", "method": "PUT", "path": "<presigned>", "stage": "live", "body_kind": "bytes"}


def backoff(attempt: int) -> float:
    """Full jitter, so a burst of clients that failed together does not return together."""
    return random.random() * min(BACKOFF_CAP, BACKOFF_BASE * 2**attempt)


def retry_delay(attempt: int, retry_after: float | None) -> float:
    """How long to wait before a retry. The backoff comes on top of ``Retry-After``: a busy service names the same
    second to everyone it refuses, and without a random part they would all return at once and be refused again."""
    return (retry_after or 0.0) + backoff(attempt)


def _should_retry(error: MirabaseError, repeatable: bool) -> bool:
    # A 429 was refused before the server did anything and is always safe to resend. Anything else is resent only when
    # the operation cannot take effect twice: retrying a DELETE that actually succeeded reports a 404 to the caller.
    if error.retryable is False:
        return False
    # Prepaid tokens: resending changes nothing until the balance is topped up or the cap is raised.
    if error.status == 402:
        return False
    if error.status == 429:
        return True
    if not repeatable:
        return False
    return error.status == 0 or error.status >= 500 or error.retryable is True


def _encode_query(query: Mapping[str, Any]) -> str:
    pairs = []
    for name, value in query.items():
        if value is None:
            continue
        value = query_value(name, value)
        pairs.append((name, str(value).lower() if isinstance(value, bool) else str(value)))
    return "?" + urllib.parse.urlencode(pairs) if pairs else ""


def _expand_path(template: str, values: Mapping[str, Any]) -> str:
    def substitute(match: re.Match[str]) -> str:
        value = values.get(match.group(1))
        if value is None or value == "":
            raise MirabaseConfigError(
                "missing_path_parameter", f"Missing path parameter {match.group(1)}.", "fix_request"
            )
        return urllib.parse.quote(str(value), safe="")

    return re.sub(r"\{(\w+)\}", substitute, template)


def _connection_error(
    url: str, operation: Mapping[str, Any], error: BaseException, timeout: float, *, reading: bool = False
) -> MirabaseConnectionError:
    """Says what could not be reached and why, in terms the caller wrote: the origin, the method and the path."""
    parts = urllib.parse.urlsplit(url)
    # A presigned URL carries its signature in the path, so the path is kept out of error messages.
    path = operation["path"] if operation["path"].startswith("<") else parts.path or "/"
    call = f"{operation['method']} {path}"
    cause = error.reason if isinstance(error, urllib.error.URLError) and isinstance(error.reason, BaseException) else error
    origin = f"{parts.scheme}://{parts.hostname or ''}" + (f":{parts.port}" if parts.port else "")
    if isinstance(cause, TimeoutError):
        message = f"{call} timed out after {timeout:g}s."
    elif reading:
        message = f"Lost the connection to {origin} while reading the response ({call}): {str(cause) or type(cause).__name__}"
    else:
        message = f"Could not reach {origin} ({call}): {str(cause) or type(cause).__name__}"
    return MirabaseConnectionError(message, operation["id"])


_Key = tuple[str, str, int]


def _still_open(connection: http.client.HTTPConnection) -> bool:
    """An idle connection with something to read has been closed by the other end."""
    sock = connection.sock
    if sock is None:
        return False
    try:
        readable, _, _ = select.select([sock], [], [], 0)
    except (OSError, ValueError):
        return False
    return not readable


class _ConnectionPool:
    """Idle connections by origin. Opening one costs a TCP and a TLS handshake, which is most of a
    call's latency when the service is far away, so a client keeps a few and reuses them."""

    def __init__(self) -> None:
        self._idle: dict[_Key, list[tuple[http.client.HTTPConnection, float]]] = {}
        self._lock = threading.Lock()

    def take(self, key: _Key) -> http.client.HTTPConnection | None:
        while True:
            with self._lock:
                stack = self._idle.get(key)
                if not stack:
                    return None
                connection, since = stack.pop()
            if time.monotonic() - since <= KEEP_ALIVE_SECONDS and _still_open(connection):
                return connection
            connection.close()

    def give(self, key: _Key, connection: http.client.HTTPConnection) -> None:
        with self._lock:
            stack = self._idle.setdefault(key, [])
            if len(stack) < MAX_IDLE_CONNECTIONS:
                stack.append((connection, time.monotonic()))
                return
        connection.close()

    def close(self) -> None:
        with self._lock:
            idle, self._idle = self._idle, {}
        for stack in idle.values():
            for connection, _ in stack:
                connection.close()

    def __del__(self) -> None:
        # A client dropped without close() still closes its idle connections, rather than leaving unclosed sockets for
        # the garbage collector to report.
        try:
            self.close()
        except Exception:  # noqa: BLE001
            pass


class _PooledResponse:
    """A response on a kept-alive connection. Closing it hands the connection back when the body
    has been read to the end, and drops the connection otherwise."""

    def __init__(
        self, pool: _ConnectionPool, key: _Key, connection: http.client.HTTPConnection, response: http.client.HTTPResponse
    ) -> None:
        self._pool = pool
        self._key = key
        self._connection = connection
        self._response = response
        self._released = False
        self.status: int = response.status
        # `_read_error` reads urllib's HTTPError, which calls it code.
        self.code: int = response.status
        self.headers: Message = response.headers

    def read(self, amount: int | None = None) -> bytes:
        return self._response.read() if amount is None else self._response.read(amount)

    def read1(self, amount: int) -> bytes:
        return self._response.read1(amount)

    def close(self) -> None:
        if self._released:
            return
        self._released = True
        try:
            # A response without a body (HEAD, 204) must be read once to count as finished.
            if not self._response.isclosed() and self._response.length == 0:
                self._response.read()
            finished = self._response.isclosed()
        except (OSError, http.client.HTTPException):
            finished = False
        if not finished:
            # Another thread may be blocked in recv on this connection (aclose() of an async stream, a cancelled task).
            # Closing the file object does not wake it: the buffered reader's close waits for that read to return, and
            # the server may take seconds to send the next byte while it keeps generating and billing. Shut down both
            # directions of the socket first: recv returns at once and the server sees the connection is gone.
            sock = self._connection.sock
            if sock is not None:
                try:
                    sock.shutdown(socket.SHUT_RDWR)
                except OSError:
                    pass
        try:
            self._response.close()
        except (OSError, http.client.HTTPException):
            finished = False
        if finished and self._connection.sock is not None:
            self._pool.give(self._key, self._connection)
        else:
            self._connection.close()

    def __enter__(self) -> "_PooledResponse":
        return self

    def __exit__(self, *_: object) -> None:
        self.close()


def usable_api_key(given: object) -> str:
    """The API key as it goes into the ``Authorization`` header, or a ``MirabaseConfigError`` that does not contain it.

    White space at the ends is dropped: a key read from a file or a secret usually carries a line break
    (``open("key.txt").read()``, a secret made with ``echo``). Any character that is left and is not printable ASCII is
    refused here, when the client is made: sent on, ``http.client`` raises ``ValueError: Invalid header value`` with the
    whole header in it, and the traceback (with the key) went to the log. The message here says what
    kind of character it is and where, never the character or the key.
    """
    if given is not None and not isinstance(given, str):
        raise MirabaseConfigError("invalid_api_key", "The API key must be a string.", "check_api_key")
    key = (given or "").strip(" \t\r\n")
    if not key:
        raise MirabaseConfigError(
            "missing_api_key", "No API key. Pass api_key or set MIRABASE_API_KEY.", "check_api_key"
        )
    for index, char in enumerate(key):
        code = ord(char)
        if 0x21 <= code <= 0x7E:
            continue
        if char in "\r\n":
            what = "a line break"
        elif char in " \t":
            what = "a space"
        elif code < 0x20 or code == 0x7F:
            what = "a control character"
        else:
            what = "a character that is not ASCII"
        raise MirabaseConfigError(
            "invalid_api_key",
            f"The API key has {what} in it (at character {index + 1} of {len(key)}), so it cannot be sent. "
            "A key is one line of letters, digits and punctuation; this usually comes from reading it from a file "
            "or a secret that holds more than the key.",
            "check_api_key",
        )
    return key


class _ApiKey:
    """The API key, held so that nothing prints it: ``repr``, ``str``, ``vars`` of the client, a logger or an error
    report that serialises the client shows ``<api key>``. Only ``bearer()`` gives the value, for the header."""

    __slots__ = ("_value",)

    def __init__(self, value: str) -> None:
        self._value = value

    def bearer(self) -> str:
        return f"Bearer {self._value}"

    def __repr__(self) -> str:
        return "<api key>"

    __str__ = __repr__


class HttpClient:
    def __init__(
        self,
        *,
        api_key: str,
        base_url: str,
        timeout: float | None = None,
        max_retries: int | None = None,
        max_retry_after: float | None = None,
        sleep: Callable[[float], None] | None = None,
        on_response: Callable[[ResponseMeta], None] | None = None,
        allow_insecure_http: bool = False,
        implicit_default_base_url: bool = False,
    ) -> None:
        self._api_key = _ApiKey(usable_api_key(api_key))
        self._auth_hint = IMPLICIT_DEFAULT_URL_HINT if implicit_default_base_url else None
        self._base_url = usable_base_url(base_url, allow_insecure_http)
        self._on_response = on_response
        self._hook_failed = False
        self._timeout = timeout
        self.max_retries = DEFAULT_MAX_RETRIES if max_retries is None else max_retries
        self._max_retry_after = DEFAULT_MAX_RETRY_AFTER if max_retry_after is None else max_retry_after
        self.sleep = time.sleep if sleep is None else sleep
        self._opener = urllib.request.build_opener(_SameOriginAuthRedirect())
        self._pool = _ConnectionPool()
        # Proxied requests are handed to urllib, which handles proxy authentication and no_proxy, without connection
        # reuse.
        self._proxies = urllib.request.getproxies()
        self._direct: dict[tuple[str, str], bool] = {}

    def close(self) -> None:
        """Close the idle connections this client keeps. The client stays usable."""
        self._pool.close()

    def send(
        self,
        operation: Mapping[str, Any],
        *,
        path_params: Mapping[str, Any],
        query: Mapping[str, Any],
        headers: Mapping[str, Any],
        body: Any = None,
        content_type: str | None = None,
        options: RequestOptions | None = None,
    ) -> Any:
        """One logical call: the idempotency key is fixed before the first attempt."""
        url = self._base_url + _expand_path(operation["path"], path_params) + _encode_query(query)
        merged = self._headers(operation, headers, content_type, options)
        # An optional JSON body that was left out is sent as no body at all, not as the literal `null`.
        # UTF-8 as is, not \uXXXX escapes: non-ASCII text would otherwise be up to six times larger on the wire and hit the
        # request size limits sooner.
        data = (
            (None if body is None else json.dumps(with_full_instants(body), ensure_ascii=False).encode("utf-8"))
            if operation["body_kind"] == "json"
            else body
        )
        repeatable = (
            operation["method"] in ("GET", "HEAD")
            or operation["idempotency_key"]
            or (options is not None and options.repeatable)
        )

        def attempt() -> Any:
            response = self._open(url, operation, merged, data, options, repeatable=bool(repeatable))
            if operation["response_kind"] == "raw":
                raw = RawResponse(response)
                if operation["method"] == "HEAD":
                    # There is no body to read; the answer is in the headers and the connection must go back to the
                    # pool.
                    raw.read()
                return raw
            with response:
                try:
                    payload = response.read()
                except (OSError, http.client.HTTPException) as error:
                    raise _connection_error(url, operation, error, self._timeout_for(options, operation, data), reading=True) from error
            if operation["response_kind"] == "none":
                return None
            if operation["response_kind"] == "text":
                return payload.decode()
            return with_meta(json.loads(payload), self._observed(operation, response))

        return self._with_retries(repeatable, options, attempt)

    def put_part(
        self, url: str, body: bytes, headers: Mapping[str, str], options: RequestOptions | None = None
    ) -> str:
        """A presigned object-store URL: no API credential, only the headers it was signed with."""

        def attempt() -> str:
            try:
                with self._open(url, _UPLOAD_PART, dict(headers), body, options, repeatable=True) as response:
                    response.read()
                    etag = response.headers.get("ETag")
            except MirabaseError as error:
                if error.status == 0:
                    # No answer at all: this error already says whether it was a timeout or the connection.
                    raise
                raise MirabaseError(
                    status=error.status,
                    code=f"upload_part_{error.status}",
                    message=f"Uploading a part failed with {error.status}.",
                    retryable=True if error.status >= 500 else None,
                    operation="upload_part",
                ) from error
            if etag is None or not etag.strip():
                raise MirabaseError(
                    status=200,
                    code="upload_part_no_etag",
                    message="The object store returned no ETag for a part.",
                    retryable=False,
                    operation="upload_part",
                )
            return etag

        return self._with_retries(True, options, attempt)

    def _headers(
        self,
        operation: Mapping[str, Any],
        headers: Mapping[str, Any],
        content_type: str | None,
        options: RequestOptions | None,
    ) -> dict[str, str]:
        merged = {
            "Authorization": self._api_key.bearer(),
            "Accept": "application/json" if operation["response_kind"] == "json" else "*/*",
            "User-Agent": USER_AGENT,
        }
        # Neither source of caller headers can replace the key, whatever its case or surrounding whitespace.
        for name, value in headers.items():
            if value is not None and not _is_authorization(name):
                _set_header(merged, name, str(value))
        if options is not None:
            for name, value in options.headers.items():
                if not _is_authorization(name):
                    _set_header(merged, name, value)
        if operation["body_kind"] == "json":
            _set_header(merged, "Content-Type", "application/json")
        if operation["body_kind"] == "bytes":
            # Otherwise urllib adds application/x-www-form-urlencoded.
            _set_header(merged, "Content-Type", content_type or "application/octet-stream")
        if operation["idempotency_key"] and not any(key.strip().lower() == "idempotency-key" for key in merged):
            key = options.idempotency_key if options is not None else None
            merged["Idempotency-Key"] = key or str(uuid.uuid4())
        return merged

    def _open(
        self,
        url: str,
        operation: Mapping[str, Any],
        headers: Mapping[str, str],
        data: bytes | None,
        options: RequestOptions | None,
        *,
        repeatable: bool = False,
    ) -> Any:
        timeout = self._timeout_for(options, operation, data)
        parts = urllib.parse.urlsplit(url)
        scheme, host = parts.scheme, parts.hostname or ""
        if scheme not in ("http", "https") or not self._is_direct(scheme, host):
            return self._open_once(url, operation, headers, data, timeout, options)
        key: _Key = (scheme, host, parts.port or (443 if scheme == "https" else 80))
        target = (parts.path or "/") + (f"?{parts.query}" if parts.query else "")
        connection = self._pool.take(key)
        while True:
            reused = connection is not None
            if connection is None:
                connection = self._connect(key, timeout)
            else:
                connection.timeout = timeout
                if connection.sock is not None:
                    connection.sock.settimeout(timeout)
            try:
                connection.request(operation["method"], target, body=data, headers=dict(headers))
                response = connection.getresponse()
            except (OSError, http.client.HTTPException) as error:
                connection.close()
                # A reused connection may have just been closed by the peer, which only shows on send. A repeatable
                # request is resent once on a fresh connection; any other raises the connection error for the caller to
                # decide.
                if reused and repeatable and not isinstance(error, TimeoutError):
                    connection = None
                    continue
                raise _connection_error(url, operation, error, timeout) from error
            break
        pooled = _PooledResponse(self._pool, key, connection, response)
        self._observe(operation, response.status, response.headers, options)
        if 300 <= response.status < 400 and operation["method"] in ("GET", "HEAD") and response.headers.get("Location"):
            # The developer API does not redirect; if a gateway in front does, urllib follows it.
            pooled.close()
            return self._open_once(url, operation, headers, data, timeout, options)
        if response.status >= 400:
            with pooled:
                raise _read_error(pooled, operation, self._auth_hint) from None
        return pooled

    def _observe(self, operation: Mapping[str, Any], status: int, headers: Any, options: RequestOptions | None) -> None:
        """Hands the headers of each of the service's responses to the client's hook and the call's; a hook that raises
        does not fail the call."""
        if operation is _UPLOAD_PART:
            return
        hooks = [self._on_response, options.on_response if options is not None else None]
        if all(hook is None for hook in hooks):
            return
        meta = meta_from_headers(operation, status, headers)
        for hook in hooks:
            if hook is None:
                continue
            try:
                hook(meta)
            except Exception as error:  # noqa: BLE001 - a logging hook must not turn a done write into a failure
                if not self._hook_failed:
                    self._hook_failed = True
                    _logger.warning("on_response raised, and was ignored: %s", error)

    @staticmethod
    def _observed(operation: Mapping[str, Any], response: Any) -> ResponseMeta:
        return meta_from_headers(operation, getattr(response, "status", 0), getattr(response, "headers", None))

    def _timeout_for(
        self, options: RequestOptions | None, operation: Mapping[str, Any], data: bytes | None
    ) -> float:
        if options is not None and options.timeout is not None:
            return options.timeout
        if self._timeout is not None:
            return self._timeout
        if data is None or operation.get("body_kind") != "bytes":
            return DEFAULT_TIMEOUT
        return max(DEFAULT_TIMEOUT, len(data) / SLOW_LINK_BYTES_PER_SECOND)

    def _is_direct(self, scheme: str, host: str) -> bool:
        known = self._direct.get((scheme, host))
        if known is None:
            known = scheme not in self._proxies or bool(urllib.request.proxy_bypass(host))
            self._direct[(scheme, host)] = known
        return known

    @staticmethod
    def _connect(key: _Key, timeout: float) -> http.client.HTTPConnection:
        scheme, host, port = key
        if scheme == "https":
            return http.client.HTTPSConnection(host, port, timeout=timeout)
        return http.client.HTTPConnection(host, port, timeout=timeout)

    def _open_once(
        self,
        url: str,
        operation: Mapping[str, Any],
        headers: Mapping[str, str],
        data: bytes | None,
        timeout: float,
        options: RequestOptions | None = None,
    ) -> Any:
        """One request on a connection of its own, through urllib: proxies and redirects."""
        plain = {name: value for name, value in headers.items() if name.lower() != "authorization"}
        request = urllib.request.Request(url, data=data, headers=plain, method=operation["method"])
        # urllib copies ordinary headers onto a redirected request, to whatever host it points at; an unredirected
        # header stays on this one. `_SameOriginAuthRedirect` puts the key back when the redirect stays on this origin.
        for name, value in headers.items():
            if name.lower() == "authorization":
                request.add_unredirected_header("Authorization", value)
        try:
            response = self._opener.open(request, timeout=timeout)
            self._observe(operation, response.status, response.headers, options)
            return response
        except urllib.error.HTTPError as error:
            self._observe(operation, error.code, error.headers, options)
            # 304 answers a conditional read (If-None-Match) and is not a failure; urllib raises it as an error, so it
            # is handed back as is.
            if error.code == 304:
                return error
            with error:
                raise _read_error(error, operation, self._auth_hint) from None
        except (OSError, http.client.HTTPException) as error:
            raise _connection_error(url, operation, error, timeout) from error

    def _with_retries(self, repeatable: bool, options: RequestOptions | None, attempt: Callable[[], T]) -> T:
        limit = options.max_retries if options is not None and options.max_retries is not None else self.max_retries
        count = 0
        while True:
            try:
                return attempt()
            except MirabaseError as error:
                if count >= limit or not _should_retry(error, bool(repeatable)):
                    raise
                retry_after = error.retry_after_seconds
                if retry_after is not None and retry_after > self._max_retry_after:
                    raise
                self.sleep(retry_delay(count, retry_after))
                count += 1


def _is_authorization(name: str | bytes) -> bool:
    # http.client also accepts a header name as bytes, which would otherwise slip past as a second Authorization field.
    text = name.decode("latin-1") if isinstance(name, bytes) else name
    return text.strip().lower() == "authorization"


def _set_header(merged: dict[str, str], name: str, value: str) -> None:
    lower = name.strip().lower()
    for existing in [key for key in merged if key.strip().lower() == lower]:
        del merged[existing]
    merged[name] = value


def _read_error(response: Any, operation: Mapping[str, Any], auth_hint: str | None = None) -> MirabaseError:
    body: dict[str, Any] | None = None
    if operation["method"] != "HEAD":
        try:
            parsed = json.loads(response.read())
            if isinstance(parsed, dict):
                body = parsed
        except (ValueError, OSError, http.client.HTTPException):
            # A proxy's HTML error page or an error body cut off mid-read (IncompleteRead): only the status and headers
            # are usable, and the retry decision is made on the status as usual.
            pass
    return error_from_body(response.code, body, operation, response.headers, auth_hint)


def error_from_body(
    status: int,
    body: dict[str, Any] | None,
    operation: Mapping[str, Any],
    headers: Any = None,
    auth_hint: str | None = None,
) -> MirabaseError:
    """The error for a failed call, from its status and its ``{"error": {...}}`` body. The class follows the status."""
    envelope = body.get("error") if body is not None else None
    if not isinstance(envelope, dict):
        envelope = {}
    not_live = operation.get("stage") == "planned" and status in (404, 405)
    message = envelope.get("message") or f"{operation['method']} {operation['path']} failed with {status}"
    if status == 401 and auth_hint is not None and not not_live:
        message = f"{message} {auth_hint}"
    raw_remediation = envelope.get("remediation")
    remediation = raw_remediation if isinstance(raw_remediation, Mapping) else {}
    return error_class(status)(
        status=status,
        code=envelope.get("code") or f"http_{status}",
        message=f"{message} ({operation['id']} is not live yet)" if not_live else message,
        action=remediation.get("action"),
        doc_url=remediation.get("doc_url"),
        request_id=envelope.get("request_id") or (headers.get("X-Request-Id") if headers is not None else None),
        retryable=envelope.get("retryable"),
        field=envelope.get("field"),
        current_version_id=envelope.get("current_version_id"),
        job_id=envelope.get("job_id"),
        conflicts=envelope.get("conflicts"),
        retry_after_seconds=parse_retry_after(headers.get("Retry-After")) if headers is not None else None,
        operation=operation["id"],
        not_live=not_live,
        type=envelope.get("type"),
        limit=envelope.get("limit"),
        quota=envelope.get("quota"),
        errors=envelope.get("errors"),
        body=body,
    )


class Paginator(Iterable[T]):
    """Iterating walks every page on demand; a ``for`` loop is the usual way to read a list."""

    def __init__(self, fetch_page: Callable[[str | None], Mapping[str, Any]]) -> None:
        self._fetch_page = fetch_page

    def pages(self) -> Iterator[Mapping[str, Any]]:
        cursor: str | None = None
        seen: set[str] = set()
        while True:
            page = self._fetch_page(cursor)
            yield page
            cursor = page.get("next_cursor")
            if cursor is None:
                return
            # A cursor the list already gave would read the same pages again, forever.
            if cursor in seen:
                raise MirabaseError(
                    status=0,
                    code="pagination_cursor_repeated",
                    message="The list returned a next_cursor it had already returned; "
                    "stopped instead of reading the same pages again.",
                    retryable=False,
                )
            seen.add(cursor)

    def __iter__(self) -> Iterator[T]:
        for page in self.pages():
            yield from page["data"]

    def take(self, count: int) -> list[T]:
        """The first ``count`` items, fetching no more pages than that takes. A list method's own ``limit`` is
        the page size, not a total: this is how to ask for a total."""
        if count is None:
            raise TypeError("count must be a number, not None")
        return self.to_list(count)

    def to_list(self, limit: int | None = None) -> list[T]:
        """Everything, or the first ``limit`` items. ``NaN`` and limits below 1 return ``[]``; positive
        fractional limits round down."""
        items: list[T] = []
        if limit is not None and not (limit >= 1):
            return items
        cap = None if limit is None or limit == math.inf else math.floor(limit)
        for item in self:
            items.append(item)
            if cap is not None and len(items) >= cap:
                break
        return items
