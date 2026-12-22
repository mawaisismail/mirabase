"""One stand-in for the API and the object store, on a real socket so the transport is exercised."""

from __future__ import annotations

import json
import threading
from dataclasses import dataclass
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any, Callable
from urllib.parse import parse_qs, urlsplit


@dataclass
class Recorded:
    method: str
    path: str
    query: dict[str, str]
    headers: Any
    body: bytes
    # The client's address: two requests from the same port came over one connection.
    peer: tuple[str, int] = ("", 0)


Reply = dict[str, Any] | Callable[[Recorded], dict[str, Any]]


def api_error(status: int, code: str, *, action: str | None = None, retryable: bool | None = None, **extra: Any):
    body = {
        "code": code,
        "status": status,
        "message": f"{code} happened",
        "request_id": "req_123",
        "retryable": status == 429 or status >= 500 if retryable is None else retryable,
        **extra,
    }
    if action is not None:
        body["remediation"] = {"action": action, "doc_url": "https://api.mirabase.io/llms.txt"}
    return {"status": status, "json": {"error": body}}


class FakeServer:
    def __init__(self) -> None:
        self.requests: list[Recorded] = []
        self._queued: list[tuple[str, str, Reply]] = []
        self._routes: list[tuple[str, str, Reply]] = []
        self._lock = threading.Lock()
        # Set when a client went away while a chunked reply was still being written.
        self.hung_up = threading.Event()
        fake = self

        class Handler(BaseHTTPRequestHandler):
            protocol_version = "HTTP/1.1"

            def log_message(self, *args: Any) -> None:
                pass

            def _handle(self) -> None:
                parts = urlsplit(self.path)
                length = int(self.headers.get("Content-Length") or 0)
                recorded = Recorded(
                    method=self.command,
                    path=parts.path,
                    query={name: values[0] for name, values in parse_qs(parts.query, keep_blank_values=True).items()},
                    headers=self.headers,
                    body=self.rfile.read(length),
                    peer=self.client_address[:2],
                )
                reply = fake._reply(recorded)
                if reply.get("drop"):
                    self.close_connection = True
                    self.connection.close()
                    return
                if "chunks" in reply:
                    self._stream(reply)
                    return
                text = reply.get("text")
                payload = json.dumps(reply["json"]).encode() if "json" in reply else (text or "").encode()
                self.send_response(reply.get("status", 200))
                for name, value in reply.get("headers", {}).items():
                    self.send_header(name, value)
                if "json" in reply:
                    self.send_header("Content-Type", "application/json")
                if "Content-Length" not in reply.get("headers", {}):
                    self.send_header("Content-Length", str(len(payload)))
                self.end_headers()
                if self.command != "HEAD":
                    self.wfile.write(payload)
                if reply.get("then_close"):
                    # Answers in full, then closes without saying so: what an idle timeout looks like to the client.
                    self.close_connection = True

            def _stream(self, reply: dict[str, Any]) -> None:
                """A chunked body sent piece by piece. A callable among the pieces is called in place (a test
                blocks there to hold the stream open); ``cut`` ends the connection without the closing chunk."""
                self.send_response(reply.get("status", 200))
                for name, value in {"Content-Type": "text/event-stream", **reply.get("headers", {})}.items():
                    self.send_header(name, value)
                self.send_header("Transfer-Encoding", "chunked")
                self.end_headers()
                self.close_connection = True
                try:
                    for piece in reply["chunks"]:
                        if callable(piece):
                            piece()
                            continue
                        data = piece.encode() if isinstance(piece, str) else piece
                        self.wfile.write(f"{len(data):x}\r\n".encode() + data + b"\r\n")
                        self.wfile.flush()
                    if not reply.get("cut"):
                        self.wfile.write(b"0\r\n\r\n")
                except OSError:
                    fake.hung_up.set()

            do_GET = do_PUT = do_POST = do_PATCH = do_DELETE = do_HEAD = _handle

        serving = self._serving = threading.Event()

        class Server(ThreadingHTTPServer):
            def handle_error(self, request: Any, client_address: Any) -> None:
                # A client that hangs up mid-response is part of what the tests do; it is not worth a traceback.
                pass

            def service_actions(self) -> None:
                # Runs on every turn of the serve_forever loop: from here on, shutdown() is seen by the loop.
                serving.set()

        self._server = Server(("127.0.0.1", 0), Handler)
        self._server.daemon_threads = True
        threading.Thread(target=self._server.serve_forever, kwargs={"poll_interval": 0.02}, daemon=True).start()

    @property
    def url(self) -> str:
        host, port = self._server.server_address[:2]
        return f"http://{host}:{port}"

    def stop(self) -> None:
        # shutdown() requested before the serving loop has started can wait forever on some Python versions, so a test
        # that stops its server straight away waits for the loop's first turn.
        self._serving.wait(timeout=5)
        self._server.shutdown()
        self._server.server_close()

    def route(self, method: str, path: str, reply: Reply) -> "FakeServer":
        self._routes.append((method, path, reply))
        return self

    def queue(self, method: str, path: str, reply: Reply) -> "FakeServer":
        self._queued.append((method, path, reply))
        return self

    def with_default_space(self, space_id: str = "spc_default") -> "FakeServer":
        return self.route(
            "GET",
            "/v2/spaces/default",
            {"json": {"id": space_id, "name": "Default", "is_default": True, "access_role": "owner"}},
        )

    def to(self, method: str, path: str) -> list[Recorded]:
        return [request for request in self.requests if request.method == method and request.path == path]

    def _reply(self, recorded: Recorded) -> dict[str, Any]:
        with self._lock:
            self.requests.append(recorded)
            found: Reply | None = None
            for index, (method, path, reply) in enumerate(self._queued):
                if method == recorded.method and path == recorded.path:
                    found = reply
                    del self._queued[index]
                    break
            if found is None:
                for method, path, reply in self._routes:
                    if method == recorded.method and path == recorded.path:
                        found = reply
                        break
        if found is None:
            return api_error(404, "not_found", retryable=False)
        return found(recorded) if callable(found) else found
