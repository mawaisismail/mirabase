from __future__ import annotations

import asyncio
import base64
import hashlib
import json
import os
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from email.utils import format_datetime
from io import BytesIO
from pathlib import Path
from unittest import mock

import mirabase
from fake_server import FakeServer, api_error
from mirabase._http import HttpClient
from mirabase import (
    DEFAULT_BASE_URL,
    MAX_PUT_BYTES,
    AsyncMirabase,
    Mirabase,
    MirabaseConfigError,
    MirabaseConnectionError,
    MirabaseError,
    MirabaseNotFoundError,
    MirabasePermissionError,
    RequestOptions,
    parse_webhook,
    verify_webhook_signature,
)

FILES = "/v2/spaces/spc_default/files"
UPLOADS = "/v2/spaces/spc_default/uploads"
CHANGES = "/v2/spaces/spc_default/changes"
TREE = "/v2/spaces/spc_default/tree"
WROTE = {"entry": {"id": "ent_1"}, "version_id": "ver_1", "version_created": True}
FILE_HEADERS = {
    "ETag": '"ver_1"',
    "Mirabase-Entry-Id": "ent_1",
    "Mirabase-Version-Id": "ver_1",
    "Mirabase-Knowledge-State": "searchable",
}


class Base(unittest.TestCase):
    def setUp(self) -> None:
        self.server = FakeServer()
        self.addCleanup(self.server.stop)
        self.sleeps: list[float] = []

    def client(self, **options) -> Mirabase:
        return Mirabase(api_key="mb_live_test", base_url=self.server.url, sleep=self.sleeps.append, **options)

    def space_lookups(self) -> list:
        """Requests that looked for the default Space, by the one read or by listing."""
        return self.server.to("GET", "/v2/spaces/default") + self.server.to("GET", "/v2/spaces")


class Setup(Base):
    def test_reads_the_environment_and_sends_a_bearer_token(self) -> None:
        self.server.route("GET", "/v2/whoami", {"json": {"tenant_id": "t"}})
        with mock.patch.dict(os.environ, {"MIRABASE_API_KEY": "mb_live_env"}):
            Mirabase(base_url=self.server.url).whoami()
        self.assertEqual(self.server.requests[0].headers["Authorization"], "Bearer mb_live_env")

    def test_names_the_fix_without_a_key(self) -> None:
        with mock.patch.dict(os.environ, {"MIRABASE_API_KEY": ""}):
            with self.assertRaisesRegex(MirabaseConfigError, "MIRABASE_API_KEY"):
                Mirabase()
        self.assertEqual(DEFAULT_BASE_URL, "https://api.mirabase.io")


class ImplicitHostedUrl(Base):
    def test_a_401_after_the_fallback_says_where_the_request_went(self) -> None:
        self.server.route("GET", "/v2/whoami", api_error(401, "unauthorized"))
        with mock.patch.dict(os.environ, {"MIRABASE_API_URL": ""}):
            implicit = Mirabase(api_key="mb_live_selfhosted")
        self.assertEqual(implicit.http._base_url, DEFAULT_BASE_URL)
        self.assertIsNotNone(implicit.http._auth_hint)
        # The same transport setting, pointed at the fake server to see the 401 it produces.
        http = HttpClient(api_key="mb_live_selfhosted", base_url=self.server.url, implicit_default_base_url=True)
        with self.assertRaises(MirabaseError) as raised:
            Mirabase(_shared=(http, implicit._default_space)).whoami()
        self.assertEqual(raised.exception.status, 401)
        self.assertIn("Mirabase Cloud", str(raised.exception))
        self.assertIn("set MIRABASE_API_URL", raised.exception.message)

    def test_an_explicit_url_or_the_variable_keeps_the_message(self) -> None:
        self.server.route("GET", "/v2/whoami", api_error(401, "unauthorized"))
        with self.assertRaises(MirabaseError) as raised:
            self.client().whoami()
        self.assertNotIn("Mirabase Cloud", str(raised.exception))
        with mock.patch.dict(os.environ, {"MIRABASE_API_URL": DEFAULT_BASE_URL}):
            self.assertIsNone(Mirabase(api_key="k").http._auth_hint)
        self.assertIsNone(Mirabase(api_key="k", base_url=DEFAULT_BASE_URL).http._auth_hint)


class DefaultSpace(Base):
    def test_found_once(self) -> None:
        self.server.with_default_space().route("PUT", FILES, {"status": 201, "json": WROTE})
        mb = self.client()
        mb.files.write("/a.md", "a")
        mb.files.write("/b.md", "b")
        # One read of the Space `default`, however many Spaces the account has; the list is never walked.
        self.assertEqual(len(self.server.to("GET", "/v2/spaces/default")), 1)
        self.assertEqual(self.server.to("GET", "/v2/spaces"), [])
        self.assertEqual(len(self.server.to("PUT", FILES)), 2)

    def test_space_id_without_an_argument_uses_the_pin_or_the_default(self) -> None:
        self.server.with_default_space()
        mb = self.client()
        self.assertEqual(mb.space_id(), "spc_default")
        self.assertEqual(mb.space_id(), "spc_default")
        self.assertEqual(mb.space_id("spc_x"), "spc_x")
        self.assertEqual(len(self.server.to("GET", "/v2/spaces/default")), 1)

        pinned = self.client(space="spc_pinned")
        self.assertEqual(pinned.space_id(), "spc_pinned")
        self.assertEqual(len(self.server.to("GET", "/v2/spaces/default")), 1)

    def test_write_and_edit_carry_the_session_id(self) -> None:
        self.server.with_default_space().route("PUT", FILES, {"status": 201, "json": WROTE}).route("PATCH", FILES, {"json": WROTE})
        mb = self.client()
        mb.files.write("/a.md", "a", session_id="sess-1")
        mb.files.edit("/a.md", {"old_text": "a", "new_text": "b"}, session_id="sess-2")
        mb.files.write("/b.md", "b")
        self.assertEqual([request.query.get("session_id") for request in self.server.to("PUT", FILES)], ["sess-1", None])
        self.assertEqual(self.server.to("PATCH", FILES)[0].query["session_id"], "sess-2")

    def test_write_and_edit_carry_the_message_and_base_version(self) -> None:
        self.server.with_default_space().route("PUT", FILES, {"status": 201, "json": WROTE}).route("PATCH", FILES, {"json": WROTE})
        mb = self.client()
        mb.files.write("/a.md", "a", message="why", base_version_id="ver_0")
        mb.files.write("/a.md", "a", message="")
        mb.files.write("/a.md", "a")
        mb.files.edit("/a.md", {"old_text": "a", "new_text": "b"}, message="fix")
        mb.files.edit("/a.md", {"old_text": "b", "new_text": "c"})
        puts = self.server.to("PUT", FILES)
        self.assertEqual(
            [(request.query.get("message"), request.query.get("base_version_id")) for request in puts],
            [("why", "ver_0"), ("", None), (None, None)],
        )
        patches = self.server.to("PATCH", FILES)
        self.assertEqual([request.query.get("message") for request in patches], ["fix", None])
        self.assertNotIn("base_version_id", patches[0].query)

    def test_write_carries_occurred_at_metadata_and_memory_exclude(self) -> None:
        self.server.with_default_space().route("PUT", FILES, {"status": 201, "json": WROTE})
        mb = self.client()
        mb.files.write(
            "/clip.md",
            "a",
            occurred_at=datetime(2024, 3, 5, 2, 0, tzinfo=timezone.utc),
            metadata={"device": "cam-01", "tags": ["door", "night"]},
            memory_exclude=True,
        )
        mb.files.write("/clip.md", "a", occurred_at="2024-03-05T10:00:00+08:00", memory_exclude=False)
        mb.files.write("/plain.md", "b")
        queries = [request.query for request in self.server.to("PUT", FILES)]
        self.assertEqual(
            [query.get("occurred_at") for query in queries],
            ["2024-03-05T02:00:00+00:00", "2024-03-05T10:00:00+08:00", None],
        )
        self.assertEqual(json.loads(queries[0]["metadata"]), {"device": "cam-01", "tags": ["door", "night"]})
        self.assertEqual([query.get("memory_exclude") for query in queries], ["true", "false", None])
        self.assertNotIn("metadata", queries[2])
        # A naive datetime names no instant; the client says so before sending anything.
        with self.assertRaisesRegex(ValueError, "timezone"):
            mb.files.write("/clip.md", "a", occurred_at=datetime(2024, 3, 5, 2, 0))

    def test_narrowed_key_uses_its_only_space(self) -> None:
        # The service answers `default` with the only Space such a key sees.
        self.server.route("GET", "/v2/spaces/default", {"json": {"id": "spc_only", "is_default": False}})
        self.server.route("PUT", "/v2/spaces/spc_only/files", {"json": WROTE})
        self.client().files.write("/a.md", "a")
        self.assertEqual(len(self.server.to("PUT", "/v2/spaces/spc_only/files")), 1)
        self.assertEqual(len(self.space_lookups()), 1)

    def test_ambiguous_key_asks_and_the_failure_is_not_remembered(self) -> None:
        self.server.queue("GET", "/v2/spaces/default", api_error(404, "not_found", retryable=False))
        self.server.with_default_space().route("PUT", FILES, {"json": WROTE})
        mb = self.client()
        with self.assertRaises(MirabaseError) as caught:
            mb.files.write("/a.md", "a")
        self.assertEqual((caught.exception.code, caught.exception.action), ("space_required", "pass_space"))
        self.assertEqual(caught.exception.status, 0)
        self.assertIsInstance(caught.exception.__cause__, MirabaseNotFoundError)
        mb.files.write("/a.md", "a")

    def test_a_failed_lookup_that_is_not_a_404_is_reported_as_it_is(self) -> None:
        self.server.route("GET", "/v2/spaces/default", api_error(403, "account_pending_approval", retryable=False))
        with self.assertRaises(MirabasePermissionError) as caught:
            self.client().files.write("/a.md", "a")
        self.assertEqual(caught.exception.code, "account_pending_approval")

    def test_explicit_space_needs_no_lookup(self) -> None:
        self.server.route("PUT", "/v2/spaces/spc_x/files", {"json": WROTE})
        mb = self.client()
        mb.files.write("/a.md", "a", space="spc_x")
        mb.space("spc_x").files.write("/a.md", "a")
        self.client(space="spc_x").files.write("/a.md", "a")
        self.assertEqual(self.space_lookups(), [])


class PinnedSpace(Base):
    ROUTES = {"search": "query", "context": "task", "answer": "question"}

    def setUp(self) -> None:
        super().setUp()
        self.server.route("POST", "/v2/retrieval/search", {"json": {"data": []}})
        self.server.route("POST", "/v2/retrieval/context", {"json": {"pack_id": "pack_1", "items": []}})
        self.server.route("POST", "/v2/retrieval/answer", {"json": {"status": "answered", "answer": "a", "citations": []}})

    def bodies(self, route: str) -> list[dict]:
        return [json.loads(request.body) for request in self.server.to("POST", f"/v2/retrieval/{route}")]

    def test_a_pinned_client_reads_its_space_in_search_context_and_answer(self) -> None:
        for mb in (self.client().space("spc_x"), self.client(space="spc_x")):
            mb.search("q")
            mb.context("t")
            mb.answer("w")
        for route, field in self.ROUTES.items():
            text = {"search": "q", "context": "t", "answer": "w"}[route]
            self.assertEqual(self.bodies(route), [{field: text, "space_ids": ["spc_x"]}] * 2)
        # The pin has nothing to do with the default Space: it is not looked up.
        self.assertEqual(self.space_lookups(), [])

    def test_json_bodies_are_utf8_not_unicode_escapes(self) -> None:
        self.client().space("spc_x").search("周五发布 ✓ 😀")
        raw = self.server.to("POST", "/v2/retrieval/search")[0].body
        self.assertIn("周五发布 ✓ 😀".encode("utf-8"), raw)
        self.assertNotIn(b"\\u", raw)
        self.assertEqual(json.loads(raw)["query"], "周五发布 ✓ 😀")

    def test_a_call_that_names_spaces_overrides_the_pin(self) -> None:
        mb = self.client().space("spc_x")
        mb.search("q", space="spc_y")
        mb.search("q", spaces=["spc_y", "spc_z"])
        mb.search("q", space="spc_y", spaces=["spc_z"])
        mb.search("q", spaces="all")
        mb.search("q", spaces="spc_y")
        mb.context("t", spaces=["spc_y"])
        mb.context("t", spaces="all")
        mb.answer("w", space="spc_y")
        mb.answer("w", spaces="all")
        self.assertEqual(
            self.bodies("search"),
            [
                {"query": "q", "space_ids": ["spc_y"]},
                {"query": "q", "space_ids": ["spc_y", "spc_z"]},
                {"query": "q", "space_ids": ["spc_z"]},
                {"query": "q"},
                {"query": "q", "space_ids": ["spc_y"]},
            ],
        )
        self.assertEqual(self.bodies("context"), [{"task": "t", "space_ids": ["spc_y"]}, {"task": "t"}])
        self.assertEqual(self.bodies("answer"), [{"question": "w", "space_ids": ["spc_y"]}, {"question": "w"}])

    def test_a_client_that_is_not_pinned_still_reads_every_space(self) -> None:
        self.client().context("t")
        self.client().context("t", spaces="all")
        self.client().space("spc_x").space("spc_y").context("t")
        self.assertEqual(self.bodies("context"), [{"task": "t"}, {"task": "t"}, {"task": "t", "space_ids": ["spc_y"]}])

    def test_the_async_client_keeps_the_pin(self) -> None:
        async def run() -> None:
            mb = AsyncMirabase(api_key="mb_live_test", base_url=self.server.url)
            await mb.space("spc_x").search("q")

        asyncio.run(run())
        self.assertEqual(self.bodies("search"), [{"query": "q", "space_ids": ["spc_x"]}])


class Retries(Base):
    def setUp(self) -> None:
        super().setUp()
        self.server.with_default_space()

    def test_one_key_across_attempts_and_retry_after_honoured(self) -> None:
        self.server.queue("PUT", FILES, {**api_error(503, "unavailable"), "headers": {"Retry-After": "2"}})
        self.server.queue("PUT", FILES, {**api_error(429, "rate_limited"), "headers": {"Retry-After": "1"}})
        self.server.route("PUT", FILES, {"json": WROTE})
        self.client().files.write("/a.md", "a")
        keys = {request.headers["Idempotency-Key"] for request in self.server.to("PUT", FILES)}
        self.assertEqual(len(self.server.to("PUT", FILES)), 3)
        self.assertEqual(len(keys), 1)
        self.assertEqual(self.sleeps, [2.0, 1.0])

    def test_two_writes_two_keys_and_a_callers_key_is_used(self) -> None:
        self.server.route("PUT", FILES, {"json": WROTE})
        mb = self.client()
        mb.files.write("/a.md", "a")
        mb.files.write("/a.md", "a")
        mb.files.write("/a.md", "a", options=RequestOptions(idempotency_key="mine"))
        keys = [request.headers["Idempotency-Key"] for request in self.server.to("PUT", FILES)]
        self.assertNotEqual(keys[0], keys[1])
        self.assertEqual(keys[2], "mine")

    def test_account_waiting_for_approval_is_not_retried(self) -> None:
        self.server.route(
            "GET", "/v2/whoami", api_error(403, "account_pending_approval", action="wait_for_approval", retryable=False)
        )
        with self.assertRaises(MirabaseError) as caught:
            self.client().whoami()
        self.assertEqual(caught.exception.status, 403)
        self.assertEqual(caught.exception.code, "account_pending_approval")
        self.assertEqual(caught.exception.action, "wait_for_approval")
        self.assertEqual(len(self.server.to("GET", "/v2/whoami")), 1)
        self.assertEqual(self.sleeps, [])

    def test_gives_up_with_the_last_error(self) -> None:
        self.server.route("GET", "/v2/whoami", api_error(500, "internal_error"))
        with self.assertRaises(MirabaseError) as caught:
            self.client(max_retries=2).whoami()
        self.assertEqual(caught.exception.code, "internal_error")
        self.assertEqual(len(self.server.to("GET", "/v2/whoami")), 3)
        self.assertEqual(len(self.sleeps), 2)

    def test_dropped_connection_retried_on_a_read(self) -> None:
        self.server.queue("GET", "/v2/whoami", {"drop": True}).route("GET", "/v2/whoami", {"json": {"tenant_id": "t"}})
        self.assertEqual(self.client().whoami(), {"tenant_id": "t"})

    def test_a_connection_that_keeps_dropping_is_a_connection_error(self) -> None:
        self.server.route("GET", "/v2/whoami", {"drop": True})
        with self.assertRaises(MirabaseConnectionError):
            self.client(max_retries=1).whoami()

    def test_429_retried_without_a_key(self) -> None:
        self.server.queue("DELETE", FILES, {**api_error(429, "rate_limited"), "headers": {"Retry-After": "1"}})
        self.server.route("DELETE", FILES, {"json": {"entry_id": "ent_1", "deleted": True}})
        self.client().files.delete("/a.md")
        self.assertEqual(len(self.server.to("DELETE", FILES)), 2)

    def test_5xx_on_a_delete_is_not_retried(self) -> None:
        self.server.route("DELETE", FILES, api_error(502, "bad_gateway"))
        with self.assertRaises(MirabaseError):
            self.client().files.delete("/a.md")
        self.assertEqual(len(self.server.to("DELETE", FILES)), 1)

    def test_quota_is_not_retried(self) -> None:
        self.server.route("PUT", FILES, api_error(429, "quota_exceeded", retryable=False))
        with self.assertRaises(MirabaseError) as caught:
            self.client().files.write("/a.md", "a")
        self.assertIs(caught.exception.retryable, False)
        self.assertEqual(self.sleeps, [])

    def test_long_retry_after_surfaces(self) -> None:
        self.server.route("PUT", FILES, {**api_error(429, "ingest_backlog"), "headers": {"Retry-After": "120"}})
        with self.assertRaises(MirabaseError) as caught:
            self.client().files.write("/a.md", "a")
        self.assertEqual(caught.exception.retry_after_seconds, 120.0)
        self.assertEqual(self.sleeps, [])

    def test_retry_after_as_an_http_date(self) -> None:
        soon = format_datetime(datetime.now(timezone.utc) + timedelta(seconds=5), usegmt=True)
        self.server.queue("GET", "/v2/whoami", {**api_error(503, "unavailable"), "headers": {"Retry-After": soon}})
        self.server.route("GET", "/v2/whoami", {"json": {}})
        self.client().whoami()
        self.assertGreater(self.sleeps[0], 0)
        self.assertLessEqual(self.sleeps[0], 5)


class KeepAlive(Base):
    """Calls share connections: a handshake per call is most of the latency against a distant service."""

    def peers(self) -> list[tuple[str, int]]:
        return [request.peer for request in self.server.requests]

    def test_calls_reuse_one_connection(self) -> None:
        self.server.route("GET", "/v2/whoami", {"json": {"tenant_id": "t"}})
        self.server.with_default_space().route("PUT", FILES, {"status": 201, "json": WROTE})
        mb = self.client()
        mb.whoami()
        mb.files.write("/a.md", "a")
        mb.whoami()
        self.assertEqual(len(set(self.peers())), 1)
        self.assertEqual(self.server.requests[0].headers["User-Agent"], f"mirabase-python/{mirabase.__version__}")

    def test_an_error_response_keeps_the_connection(self) -> None:
        self.server.queue("GET", "/v2/whoami", api_error(404, "not_found", retryable=False))
        self.server.route("GET", "/v2/whoami", {"json": {"tenant_id": "t"}})
        mb = self.client()
        with self.assertRaises(MirabaseError):
            mb.whoami()
        mb.whoami()
        self.assertEqual(len(set(self.peers())), 1)

    def test_a_connection_the_server_closed_is_not_reused(self) -> None:
        self.server.queue("GET", "/v2/whoami", {"json": {"tenant_id": "t"}, "then_close": True})
        self.server.route("GET", "/v2/whoami", {"json": {"tenant_id": "t"}})
        mb = self.client()
        mb.whoami()
        self.wait_until_closed(mb)
        self.assertEqual(mb.whoami(), {"tenant_id": "t"})
        self.assertEqual(len(set(self.peers())), 2)
        self.assertEqual(self.sleeps, [])

    def wait_until_closed(self, mb: Mirabase) -> None:
        import time as clock

        from mirabase._http import _still_open

        (stack,) = mb.http._pool._idle.values()
        connection = stack[0][0]
        deadline = clock.monotonic() + 5
        while _still_open(connection) and clock.monotonic() < deadline:
            clock.sleep(0.01)
        self.assertFalse(_still_open(connection))

    def test_a_close_noticed_only_on_send_is_resent_at_once_when_repeatable(self) -> None:
        self.server.queue("GET", "/v2/whoami", {"json": {"tenant_id": "t"}, "then_close": True})
        self.server.route("GET", "/v2/whoami", {"json": {"tenant_id": "t"}})
        mb = self.client(max_retries=0)
        mb.whoami()
        self.wait_until_closed(mb)
        with mock.patch("mirabase._http._still_open", return_value=True):
            self.assertEqual(mb.whoami(), {"tenant_id": "t"})
        self.assertEqual(self.sleeps, [])

    def test_a_call_that_is_not_repeatable_is_not_resent(self) -> None:
        self.server.queue("GET", "/v2/whoami", {"json": {"tenant_id": "t"}, "then_close": True})
        self.server.route("DELETE", "/v2/memories/mem_1", {"json": {"id": "mem_1", "status": "forgotten"}})
        mb = self.client()
        mb.whoami()
        self.wait_until_closed(mb)
        # A DELETE carries no Idempotency-Key: resent after a first attempt that worked, it would report 404.
        with mock.patch("mirabase._http._still_open", return_value=True):
            with self.assertRaises(MirabaseConnectionError):
                mb.memories.forget("mem_1")
        self.assertEqual(self.server.to("DELETE", "/v2/memories/mem_1"), [])
        # The broken connection is gone, so the caller's own retry goes through.
        self.assertEqual(mb.memories.forget("mem_1")["status"], "forgotten")

    def test_an_idle_connection_past_its_time_is_not_reused(self) -> None:
        self.server.route("GET", "/v2/whoami", {"json": {"tenant_id": "t"}})
        mb = self.client()
        mb.whoami()
        with mock.patch("mirabase._http.KEEP_ALIVE_SECONDS", -1.0):
            mb.whoami()
        self.assertEqual(len(set(self.peers())), 2)

    def test_a_stream_left_unread_does_not_hand_its_connection_back(self) -> None:
        self.server.with_default_space().route("GET", FILES, {"text": "x" * 200_000, "headers": FILE_HEADERS})
        self.server.route("GET", "/v2/whoami", {"json": {"tenant_id": "t"}})
        mb = self.client()
        _, chunks = mb.files.stream("/a.md")
        next(chunks)
        chunks.close()
        self.assertEqual(mb.whoami(), {"tenant_id": "t"})
        self.assertNotEqual(self.server.to("GET", FILES)[0].peer, self.server.to("GET", "/v2/whoami")[0].peer)

    def test_close_drops_idle_connections_and_the_client_still_works(self) -> None:
        self.server.route("GET", "/v2/whoami", {"json": {"tenant_id": "t"}})
        with self.client() as mb:
            mb.whoami()
        self.assertEqual(mb.http._pool._idle, {})
        mb.whoami()
        self.assertEqual(len(set(self.peers())), 2)

    def test_a_proxied_origin_goes_through_urllib(self) -> None:
        with mock.patch("urllib.request.getproxies", return_value={"https": "http://proxy.internal:3128"}):
            http = HttpClient(api_key="k", base_url="https://api.example.com")
            with mock.patch("urllib.request.proxy_bypass", return_value=False):
                self.assertFalse(http._is_direct("https", "api.example.com"))
            with mock.patch("urllib.request.proxy_bypass", return_value=True):
                self.assertTrue(http._is_direct("https", "internal.example.com"))
            self.assertTrue(http._is_direct("http", "plain.example.com"))


class Errors(Base):
    def test_carry_code_action_and_request_id(self) -> None:
        self.server.with_default_space().route(
            "PUT",
            FILES,
            api_error(412, "precondition_failed", action="reread_and_retry", field="If-Match", current_version_id="v9"),
        )
        with self.assertRaises(MirabaseError) as caught:
            self.client().files.write("/a.md", "a", if_match='"ver_1"')
        error = caught.exception
        self.assertEqual(error.status, 412)
        self.assertEqual(error.code, "precondition_failed")
        self.assertEqual(error.action, "reread_and_retry")
        self.assertEqual(error.request_id, "req_123")
        self.assertEqual(error.field, "If-Match")
        self.assertEqual(error.current_version_id, "v9")
        self.assertEqual(error.operation, "Files_write")
        self.assertIn("llms.txt", error.doc_url or "")

    def test_an_empty_path_parameter_fails_before_any_request(self) -> None:
        with self.assertRaises(MirabaseConfigError) as caught:
            self.client().jobs.get("")
        self.assertEqual(caught.exception.code, "missing_path_parameter")
        self.assertEqual(str(caught.exception), "Missing path parameter job_id.")
        self.assertEqual(self.server.requests, [])

    def test_non_json_failure(self) -> None:
        self.server.route(
            "GET", "/v2/whoami", {"status": 403, "text": "<html>", "headers": {"X-Request-Id": "req_edge"}}
        )
        with self.assertRaises(MirabaseError) as caught:
            self.client().whoami()
        self.assertEqual((caught.exception.code, caught.exception.request_id), ("http_403", "req_edge"))


class ErrorText(Base):
    def test_carries_the_code_status_field_and_request_id(self) -> None:
        self.server.route(
            "POST", "/v2/spaces/spc_x/ingest", api_error(422, "validation_error", retryable=False, field="session_id")
        )
        with self.assertRaises(MirabaseError) as caught:
            self.client().entries.ingest({"kind": "conversation", "messages": []}, space="spc_x")
        self.assertEqual(
            str(caught.exception),
            "validation_error happened [validation_error, HTTP 422, field session_id, request req_123]",
        )
        # The parts stay separate for code that branches.
        self.assertEqual(caught.exception.message, "validation_error happened")
        self.assertEqual(caught.exception.field, "session_id")

    def test_a_local_error_is_just_its_message(self) -> None:
        with mock.patch.dict(os.environ, {"MIRABASE_API_KEY": ""}):
            with self.assertRaises(MirabaseConfigError) as caught:
                Mirabase()
        self.assertEqual(str(caught.exception), "No API key. Pass api_key or set MIRABASE_API_KEY.")


class Pagination(Base):
    def test_walks_every_page(self) -> None:
        self.server.queue("GET", "/v2/entries", {"json": {"data": [{"id": "1"}], "next_cursor": "c2"}})
        self.server.queue("GET", "/v2/entries", {"json": {"data": [{"id": "2"}]}})
        self.assertEqual([entry["id"] for entry in self.client().entries.list()], ["1", "2"])
        self.assertEqual(self.server.to("GET", "/v2/entries")[1].query["cursor"], "c2")

    def test_purge_trash_and_the_metadata_filter(self) -> None:
        self.server.with_default_space()
        self.server.route("POST", "/v2/spaces/spc_default/trash/purge", {"json": {"purged": [{"entry_id": "e1", "job_id": "j1"}], "has_more": False}})
        self.server.route("GET", "/v2/entries", {"json": {"data": [{"id": "e2"}]}})
        mb = self.client()
        self.assertEqual(mb.entries.purge_trash(delete_batch_id="dlb_1")["purged"][0]["entry_id"], "e1")
        self.assertEqual(json.loads(self.server.to("POST", "/v2/spaces/spc_default/trash/purge")[0].body), {"delete_batch_id": "dlb_1"})
        self.assertEqual(mb.entries.purge_trash()["has_more"], False)
        self.assertEqual([entry["id"] for entry in mb.entries.list(metadata={"status": "final"})], ["e2"])
        self.assertEqual(json.loads(self.server.to("GET", "/v2/entries")[0].query["metadata"]), {"status": "final"})

    def test_reads_the_recent_activity_of_the_default_space(self) -> None:
        self.server.with_default_space()
        self.server.route("GET", "/v2/spaces/spc_default/activity", {"json": {"since": "2026-11-05T00:00:00.000Z", "truncated": False, "data": [{"principal_id": "prn_1", "last_changed_at": "2026-11-12T00:00:00.000Z", "change_count": 2, "files": []}]}})
        activity = self.client().changes.activity(days=3)
        self.assertEqual(activity["data"][0]["principal_id"], "prn_1")
        self.assertEqual(self.server.to("GET", "/v2/spaces/spc_default/activity")[0].query["days"], "3")

    def test_deletes_a_space_by_id(self) -> None:
        self.server.route("DELETE", "/v2/spaces/spc_old", {"json": {"space_id": "spc_old", "deleted": True, "entries": 3}})
        self.assertEqual(self.client().spaces.delete("spc_old"), {"space_id": "spc_old", "deleted": True, "entries": 3})
        self.assertEqual(len(self.server.to("DELETE", "/v2/spaces/spc_old")), 1)

    def test_lists_the_trash_with_trashed_and_says_nothing_about_it_otherwise(self) -> None:
        trash = {"deleted_at": "2026-11-12T00:00:00.000Z", "path": "/a.md"}
        self.server.route("GET", "/v2/entries", {"json": {"data": [{"id": "1", "file": None, "trash": trash}]}})
        mb = self.client()
        trashed = mb.entries.list(trashed=True, space="spc_x").to_list()
        self.assertEqual(trashed[0]["trash"]["path"], "/a.md")
        mb.entries.list().to_list()
        first, second = self.server.to("GET", "/v2/entries")
        self.assertEqual(first.query["trashed"], "true")
        self.assertEqual(first.query["space_id"], "spc_x")
        self.assertNotIn("trashed", second.query)

    def test_memories_list_sends_its_filters(self) -> None:
        self.server.route("GET", "/v2/memories", {"json": {"data": [{"id": "m1"}]}})
        mb = self.client()
        self.assertEqual([m["id"] for m in mb.memories.list(kind="preference", entry="ent_1", space="spc_x", q="tea")], ["m1"])
        mb.memories.list().to_list()
        first, second = self.server.to("GET", "/v2/memories")
        self.assertEqual((first.query["kind"], first.query["entry_id"], first.query["space_id"]), ("preference", "ent_1", "spc_x"))
        self.assertEqual(first.query["q"], "tea")
        self.assertEqual(second.query, {})

    def test_take_asks_for_a_total_and_stops_paging_there(self) -> None:
        self.server.queue("GET", "/v2/entries", {"json": {"data": [{"id": "1"}, {"id": "2"}], "next_cursor": "c2"}})
        self.server.queue("GET", "/v2/entries", {"json": {"data": [{"id": "3"}, {"id": "4"}], "next_cursor": "c3"}})
        mb = self.client()
        self.assertEqual([entry["id"] for entry in mb.entries.list(limit=2).take(3)], ["1", "2", "3"])
        # limit is the page size: two pages cover three entries, and the third page is never fetched.
        self.assertEqual(len(self.server.to("GET", "/v2/entries")), 2)
        self.assertEqual(mb.entries.list().take(0), [])

    def test_stops_when_it_has_enough(self) -> None:
        self.server.route("GET", "/v2/principals", {"json": {"data": [{"id": "1"}, {"id": "2"}], "next_cursor": "m"}})
        self.assertEqual(len(self.client().principals.list().to_list(2)), 2)
        self.assertEqual(len(self.server.to("GET", "/v2/principals")), 1)

    def test_usage_gathers_pages_and_keeps_totals(self) -> None:
        self.server.queue("GET", "/v2/usage", {"json": {"data": [{"space_id": "a"}], "next_cursor": "c", "tenant_totals": [{"metric": "writes"}]}})
        self.server.queue("GET", "/v2/usage", {"json": {"data": [{"space_id": "b"}]}})
        usage = self.client().usage()
        self.assertEqual(len(usage["data"]), 2)
        self.assertEqual(usage["tenant_totals"], [{"metric": "writes"}])


class ShortReader(BytesIO):
    limit = 2

    def read(self, size: int = -1) -> bytes:
        return super().read(min(self.limit, size))


class Files(Base):
    def setUp(self) -> None:
        super().setUp()
        self.server.with_default_space()

    def test_write_sends_path_bytes_type_and_preconditions(self) -> None:
        self.server.route("PUT", FILES, {"status": 201, "json": WROTE})
        self.assertEqual(self.client().files.write("/docs/a b.md", "héllo", create_only=True), WROTE)
        request = self.server.to("PUT", FILES)[0]
        self.assertEqual(request.query["path"], "/docs/a b.md")
        self.assertEqual(request.body.decode(), "héllo")
        self.assertEqual(request.headers["Content-Type"], "text/plain")
        self.assertEqual(request.headers["If-None-Match"], "*")

    def test_short_reads_fill_the_body_and_early_eof_stops_the_write(self) -> None:
        self.server.route("PUT", FILES, {"json": WROTE})
        mb = self.client()
        for limit in (1, 2):
            stream = ShortReader(b"abcde")
            stream.limit = limit
            mb.files.write("/a.bin", stream)
        with tempfile.TemporaryFile() as empty:
            mb.files.write("/empty.bin", empty)
        with mock.patch.object(ShortReader, "read", side_effect=[b"ab", b""]), self.assertRaises(EOFError):
            mb.files.write("/truncated.bin", ShortReader(b"abcde"))
        self.assertEqual([request.body for request in self.server.to("PUT", FILES)], [b"abcde", b"abcde", b""])

    def test_bytes_stay_exact_and_a_path_is_read_from_disk(self) -> None:
        self.server.route("PUT", FILES, {"json": WROTE})
        raw = b"\xef\xbb\xbf\r\n\x00"
        with tempfile.TemporaryDirectory() as folder:
            local = Path(folder) / "a.bin"
            local.write_bytes(raw)
            self.client().files.write("/a.bin", raw)
            self.client().files.write("/b.bin", local)
        first, second = self.server.to("PUT", FILES)
        self.assertEqual(first.body, raw)
        self.assertEqual(second.body, raw)
        self.assertEqual(first.headers["Content-Type"], "application/octet-stream")

    def test_wait_seconds_sends_prefer(self) -> None:
        self.server.route("PUT", FILES, {"json": WROTE})
        self.client().files.write("/a.md", "a", wait_seconds=5)
        self.assertEqual(self.server.to("PUT", FILES)[0].headers["Prefer"], "wait=5")

    def test_read_if_changed_downloads_only_a_new_version(self) -> None:
        self.server.with_default_space()
        self.server.route(
            "GET",
            FILES,
            lambda request: {"status": 304, "headers": {"ETag": '"ver_1"'}}
            if request.headers.get("If-None-Match") == '"ver_1"'
            else {"text": "new body", "headers": {**FILE_HEADERS, "ETag": '"ver_2"'}},
        )
        mb = self.client()
        self.assertIsNone(mb.files.read_if_changed("/a.md", '"ver_1"'))
        changed = mb.files.read_if_changed("/a.md", '"ver_0"')
        self.assertIsNotNone(changed)
        assert changed is not None
        self.assertEqual((changed.text(), changed.etag), ("new body", '"ver_2"'))
        # The connection survives a 304: the next call reuses it.
        self.assertEqual(len({request.peer for request in self.server.to("GET", FILES)}), 1)

    def test_read_range_asks_for_the_bytes_it_names(self) -> None:
        self.server.with_default_space()
        self.server.route("GET", FILES, {"status": 206, "text": "0123456789", "headers": FILE_HEADERS})
        self.assertEqual(self.client().files.read_range("/big.bin", 100, 110), b"0123456789")
        self.assertEqual(self.server.to("GET", FILES)[0].headers["Range"], "bytes=100-109")

    def test_view_and_content_ask_for_a_text_window_only_when_given(self) -> None:
        self.server.with_default_space()
        window = {"offset": 16000, "returned_chars": 4, "total_chars": 40000, "truncated": True, "next_offset": 16004}
        body = {"entry_id": "ent_1", "version_id": "ver_1", "view": "text", "text": "Once", "content_window": window}
        self.server.route("GET", FILES, {"json": body})
        self.server.route("GET", "/v2/entries/ent_1/content", {"json": body})
        mb = self.client()
        self.assertEqual(mb.files.view("/talk.md", "text", offset=16000, max_chars=4)["content_window"], window)
        mb.files.view("/talk.md", "text", branch="draft", offset=5)
        mb.files.view("/talk.md", "text")
        self.assertEqual(mb.entries.content("ent_1", view="text", offset=16000, max_chars=4)["content_window"], window)
        mb.entries.content("ent_1", view="text", max_chars=100000)
        mb.entries.content("ent_1", view="text")
        windowed, on_branch, plain = self.server.to("GET", FILES)
        self.assertEqual((windowed.query["offset"], windowed.query["max_chars"]), ("16000", "4"))
        self.assertEqual((on_branch.query["branch"], on_branch.query["offset"]), ("draft", "5"))
        self.assertNotIn("max_chars", on_branch.query)
        self.assertNotIn("offset", plain.query)
        self.assertNotIn("max_chars", plain.query)
        windowed_by_id, max_only, by_id = self.server.to("GET", "/v2/entries/ent_1/content")
        self.assertEqual((windowed_by_id.query["offset"], windowed_by_id.query["max_chars"]), ("16000", "4"))
        self.assertEqual(max_only.query["max_chars"], "100000")
        self.assertNotIn("offset", max_only.query)
        self.assertNotIn("offset", by_id.query)
        self.assertNotIn("max_chars", by_id.query)

    def test_versions_and_revert_by_path(self) -> None:
        self.server.with_default_space()
        self.server.queue("GET", FILES + "/versions", {"json": {"data": [{"id": "ver_2"}], "next_cursor": "c2"}})
        self.server.queue("GET", FILES + "/versions", {"json": {"data": [{"id": "ver_1"}]}})
        self.server.route("POST", FILES + "/revert", {"json": {"id": "ent_1", "latest_version_id": "ver_3"}})
        mb = self.client()
        self.assertEqual([version["id"] for version in mb.files.versions("/a.md")], ["ver_2", "ver_1"])
        self.assertEqual(self.server.to("GET", FILES + "/versions")[0].query["path"], "/a.md")
        self.assertEqual(mb.files.revert("/a.md", "ver_1", if_match='"ver_2"')["latest_version_id"], "ver_3")
        request = self.server.to("POST", FILES + "/revert")[0]
        self.assertEqual((request.query["path"], json.loads(request.body), request.headers["If-Match"]), ("/a.md", {"version_id": "ver_1"}, '"ver_2"'))

    def test_read_stat_stream_and_views(self) -> None:
        self.server.route("HEAD", FILES, {"headers": {**FILE_HEADERS, "Content-Length": "42"}})
        self.server.route(
            "GET",
            FILES,
            lambda request: {"json": {"text": "parsed"}}
            if request.query.get("view") == "text"
            else {"text": "body", "headers": {**FILE_HEADERS, "Content-Type": "text/markdown"}},
        )
        mb = self.client()
        file = mb.files.read("/a.md", version="ver_1")
        self.assertEqual(file.text(), "body")
        self.assertEqual(file.etag, '"ver_1"')
        self.assertEqual(file.stat.knowledge_state, "searchable")
        self.assertEqual(mb.files.read_text("/a.pdf"), "parsed")
        self.assertEqual(mb.files.stat("/a.md").size, 42)
        stat, chunks = mb.files.stream("/a.md")
        self.assertEqual((stat.entry_id, b"".join(chunks)), ("ent_1", b"body"))

    def test_edit_delete_and_batch(self) -> None:
        self.server.route("PATCH", FILES, {"json": WROTE})
        self.server.route("DELETE", FILES, {"json": {"entry_id": "e", "deleted": True}})
        self.server.route("POST", f"{FILES}/batch", {"json": {"data": [{"path": "/a", "status": 200}]}})
        mb = self.client()
        mb.files.edit("/a.md", {"old_text": "a", "new_text": "b"})
        mb.files.edit("/a.md", [{"old_text": "c", "new_text": "d"}], if_match='"v"')
        first, second = self.server.to("PATCH", FILES)
        self.assertEqual(len(json.loads(first.body)["edits"]), 1)
        self.assertEqual(second.headers["If-Match"], '"v"')
        self.assertTrue(mb.files.delete("/a.md")["deleted"])
        self.assertEqual(mb.files.batch([{"op": "put", "path": "/a", "content": "x"}])[0]["status"], 200)
        # The session a batch comes from goes in the body, once for the whole batch; without it the key is absent.
        mb.files.batch([{"op": "put", "path": "/a", "content": "y"}], session_id="sess-9")
        bodies = [json.loads(request.body) for request in self.server.to("POST", f"{FILES}/batch")]
        self.assertEqual([body.get("session_id") for body in bodies], [None, "sess-9"])
        self.assertNotIn("session_id", bodies[0])


class LargeFiles(Base):
    PART_SIZE = 8 * 1024 * 1024
    SIZE = MAX_PUT_BYTES + 1
    PARTS = 3

    def setUp(self) -> None:
        super().setUp()
        self.server.with_default_space()
        self.content = bytes(index % 251 for index in range(1000)) * (self.SIZE // 1000) + bytes(self.SIZE % 1000)

    def stub_upload(self) -> None:
        self.server.route(
            "POST",
            UPLOADS,
            {"status": 201, "json": {"id": "upl_1", "path": "/big", "part_size": self.PART_SIZE, "expires_at": "x"}},
        )
        self.server.route(
            "POST",
            "/v2/uploads/upl_1/parts",
            lambda request: {
                "json": {
                    "data": [
                        {"part_number": number, "url": f"{self.server.url}/store/{number}?sig=abc"}
                        for number in json.loads(request.body)["part_numbers"]
                    ],
                    "expires_at": "x",
                    "required_headers": {"content-type": "application/zip"},
                }
            },
        )
        self.server.route("POST", "/v2/uploads/upl_1/complete", {"json": WROTE})
        self.server.route("POST", "/v2/uploads/upl_1/abort", {"status": 204})
        for number in range(1, self.PARTS + 1):
            self.server.route("PUT", f"/store/{number}", {"headers": {"ETag": f'"etag-{number}"'}})

    def test_exactly_16_mib_uses_put(self) -> None:
        self.server.route("PUT", FILES, {"json": WROTE})
        self.client().files.write("/edge.bin", bytes(MAX_PUT_BYTES))
        self.assertEqual(self.server.to("POST", UPLOADS), [])

    @mock.patch("mirabase._files.MAX_PUT_BYTES", 4)
    def test_short_reads_fill_the_checksum_and_each_part(self) -> None:
        self.PART_SIZE = 4
        self.stub_upload()
        raw = b"abcdefg"
        self.client().files.write("/big", ShortReader(raw))
        created = json.loads(self.server.to("POST", UPLOADS)[0].body)
        self.assertEqual(created["checksum_sha256"], base64.b64encode(hashlib.sha256(raw).digest()).decode())
        self.assertEqual(self.server.to("PUT", "/store/1")[0].body, b"abcd")
        self.assertEqual(self.server.to("PUT", "/store/2")[0].body, b"efg")

    @mock.patch("mirabase._files.MAX_PUT_BYTES", 2)
    def test_early_eof_after_checksum_aborts_before_sending_a_short_part(self) -> None:
        self.stub_upload()
        with mock.patch.object(ShortReader, "read", side_effect=[b"abc", b"a", b""]), self.assertRaises(EOFError):
            self.client().files.write("/big", ShortReader(b"abc"))
        self.assertEqual(self.server.to("PUT", "/store/1"), [])
        self.assertEqual(self.server.to("POST", "/v2/uploads/upl_1/complete"), [])
        self.assertEqual(len(self.server.to("POST", "/v2/uploads/upl_1/abort")), 1)

    def test_a_large_write_refuses_message_or_base_version_before_anything_is_sent(self) -> None:
        self.stub_upload()
        mb = self.client()
        with self.assertRaises(MirabaseConfigError):
            mb.files.write("/big", self.content, content_type="application/zip", message="why")
        with self.assertRaises(MirabaseConfigError):
            mb.files.write("/big", self.content, content_type="application/zip", base_version_id="ver_0")
        self.assertEqual(self.server.to("POST", UPLOADS), [])
        self.assertEqual(self.server.to("PUT", FILES), [])

    def test_a_large_write_carries_its_session_id_on_the_completion(self) -> None:
        self.stub_upload()
        mb = self.client()
        mb.files.write("/big", self.content, content_type="application/zip", session_id="sess-big")
        mb.files.write("/big", self.content, content_type="application/zip")
        bodies = [json.loads(request.body) for request in self.server.to("POST", "/v2/uploads/upl_1/complete")]
        self.assertEqual([body.get("session_id") for body in bodies], ["sess-big", None])
        self.assertNotIn("session_id", bodies[1])

    def test_a_large_write_carries_its_attributes_on_the_completion(self) -> None:
        self.stub_upload()
        self.client().files.write(
            "/big", self.content, content_type="application/zip",
            occurred_at="2024-03-05T02:00:00Z", metadata={"device": "cam-01"}, memory_exclude=True,
        )
        body = json.loads(self.server.to("POST", "/v2/uploads/upl_1/complete")[0].body)
        self.assertEqual(body["occurred_at"], "2024-03-05T02:00:00Z")
        self.assertEqual(body["metadata"], {"device": "cam-01"})
        self.assertIs(body["memory_exclude"], True)

    def test_one_byte_more_goes_through_uploads(self) -> None:
        self.stub_upload()
        result = self.client().files.write("/big", self.content, content_type="application/zip", create_only=True)
        self.assertEqual(result, WROTE)
        self.assertEqual(self.server.to("PUT", FILES), [])

        created = self.server.to("POST", UPLOADS)[0]
        self.assertEqual(
            json.loads(created.body),
            {
                "path": "/big",
                "size": self.SIZE,
                "media_type": "application/zip",
                "checksum_sha256": base64.b64encode(hashlib.sha256(self.content).digest()).decode(),
            },
        )
        stored = b"".join(self.server.to("PUT", f"/store/{n}")[0].body for n in range(1, self.PARTS + 1))
        self.assertEqual(stored, self.content)

        part = self.server.to("PUT", "/store/1")[0]
        self.assertIsNone(part.headers["Authorization"])
        self.assertEqual(part.headers["Content-Type"], "application/zip")

        complete = self.server.to("POST", "/v2/uploads/upl_1/complete")[0]
        self.assertEqual(complete.headers["If-None-Match"], "*")
        self.assertEqual(
            json.loads(complete.body)["parts"],
            [{"part_number": n, "etag": f'"etag-{n}"'} for n in range(1, self.PARTS + 1)],
        )

    def test_a_local_file_stays_on_disk(self) -> None:
        self.stub_upload()
        with tempfile.TemporaryDirectory() as folder:
            local = Path(folder) / "big.bin"
            local.write_bytes(self.content)
            self.client().files.write("/big", local)
        self.assertEqual(len(self.server.to("POST", "/v2/uploads/upl_1/complete")), 1)

    def test_failing_part_is_retried_and_an_expired_url_signed_again(self) -> None:
        self.server.queue("PUT", "/store/2", {"status": 503, "text": "slow"})
        self.server.queue("PUT", "/store/1", {"status": 403, "text": "expired"})
        self.stub_upload()
        self.client().files.write("/big", self.content)
        self.assertEqual(len(self.server.to("PUT", "/store/2")), 2)
        self.assertEqual(len(self.server.to("PUT", "/store/1")), 2)
        self.assertEqual(len(self.server.to("POST", "/v2/uploads/upl_1/parts")), 2)

    def test_failure_abandons_the_session(self) -> None:
        self.stub_upload()
        self.server.queue("POST", "/v2/uploads/upl_1/complete", api_error(413, "too_large"))
        with self.assertRaises(MirabaseError) as caught:
            self.client().files.write("/big", self.content)
        self.assertEqual(caught.exception.code, "too_large")
        self.assertEqual(len(self.server.to("POST", "/v2/uploads/upl_1/abort")), 1)


def page(cursor: str, *seqs: int) -> dict:
    data = [{"seq": seq, "op": "update", "entry_id": f"e{seq}", "created_at": "t"} for seq in seqs]
    return {"json": {"data": data, "cursor": cursor, "has_more": False}}


class Watch(Base):
    def setUp(self) -> None:
        super().setUp()
        self.server.with_default_space()

    def take(self, stream, count: int) -> list[int]:
        return [next(stream)["seq"] for _ in range(count)]

    def test_flows_across_long_polls(self) -> None:
        self.server.queue("GET", CHANGES, page("c1", 1, 2))
        self.server.queue("GET", CHANGES, page("c2"))
        self.server.queue("GET", CHANGES, page("c3", 3))
        self.assertEqual(self.take(self.client().changes.watch(), 3), [1, 2, 3])
        requests = self.server.to("GET", CHANGES)
        self.assertNotIn("cursor", requests[0].query)
        self.assertEqual(requests[0].query["wait"], "30")
        self.assertEqual([request.query.get("cursor") for request in requests[1:]], ["c1", "c2"])

    def test_resumes_after_a_drop_a_5xx_and_a_429(self) -> None:
        self.server.queue("GET", CHANGES, page("c1", 1))
        self.server.queue("GET", CHANGES, {"drop": True})
        self.server.queue("GET", CHANGES, api_error(503, "unavailable"))
        self.server.queue("GET", CHANGES, {**api_error(429, "too_many_waiters"), "headers": {"Retry-After": "1"}})
        self.server.queue("GET", CHANGES, page("c2", 2))
        self.assertEqual(self.take(self.client().changes.watch(), 2), [1, 2])
        cursors = [request.query.get("cursor") for request in self.server.to("GET", CHANGES)]
        self.assertEqual(cursors, [None, "c1", "c1", "c1", "c1"])

    def test_saved_cursor_and_position(self) -> None:
        self.server.queue("GET", CHANGES, page("c8", 7)).route("GET", CHANGES, page("c9", 8))
        stream = self.client().changes.watch(cursor="c7")
        self.assertEqual(stream.cursor, "c7")
        self.take(stream, 2)
        self.assertEqual(self.server.to("GET", CHANGES)[0].query["cursor"], "c7")
        self.assertEqual(stream.cursor, "c8")

    def test_never_yields_a_sequence_twice(self) -> None:
        self.server.queue("GET", CHANGES, page("c1", 1, 2)).queue("GET", CHANGES, page("c2", 2, 3))
        self.assertEqual(self.take(self.client().changes.watch(), 3), [1, 2, 3])

    def test_expired_cursor_ends_the_stream(self) -> None:
        self.server.route(
            "GET", CHANGES, api_error(410, "cursor_expired", action="resync_from_tree", retryable=False)
        )
        with self.assertRaises(MirabaseError) as caught:
            next(self.client().changes.watch(cursor="old"))
        self.assertEqual(caught.exception.action, "resync_from_tree")

    def test_lost_access_is_not_retried(self) -> None:
        self.server.route("GET", CHANGES, api_error(401, "unauthorized", action="check_api_key"))
        with self.assertRaises(MirabaseError):
            next(self.client().changes.watch())
        self.assertEqual(len(self.server.to("GET", CHANGES)), 1)

    def test_close_ends_the_stream(self) -> None:
        stream_holder: list = []

        def reply(_request):
            stream_holder[0].close()
            return page("c2")

        self.server.queue("GET", CHANGES, page("c1", 1)).route("GET", CHANGES, reply)
        stream = self.client().changes.watch()
        stream_holder.append(stream)
        self.assertEqual([item["seq"] for item in stream], [1])


class TreeAndEntries(Base):
    def setUp(self) -> None:
        super().setUp()
        self.server.with_default_space()

    def test_lists_and_snapshots(self) -> None:
        for _ in range(2):
            self.server.queue("GET", TREE, {"json": {"data": [{"path": "/a"}], "next_cursor": "n", "changes_cursor": "ch1"}})
            self.server.queue("GET", TREE, {"json": {"data": [{"path": "/b"}], "changes_cursor": "ch2"}})
        mb = self.client()
        self.assertEqual([node["path"] for node in mb.tree("/", recursive=True)], ["/a", "/b"])
        self.assertEqual(self.server.to("GET", TREE)[0].query["recursive"], "true")
        nodes, cursor = mb.tree.snapshot()
        self.assertEqual((len(nodes), cursor), (2, "ch1"))

    def test_shortcuts_send_the_matching_operation(self) -> None:
        self.server.route("POST", f"{TREE}/operations", {"json": {}})
        mb = self.client()
        mb.tree.mkdir("/a")
        mb.tree.move("/a", "/b")
        mb.tree.delete("/b", recursive=True)
        mb.tree.restore(delete_batch_id="del_1")
        sent = [json.loads(r.body)["operations"][0] for r in self.server.to("POST", f"{TREE}/operations")]
        self.assertEqual(
            sent,
            [
                {"op": "mkdir", "path": "/a"},
                {"op": "move", "from": "/a", "to": "/b"},
                {"op": "delete", "path": "/b", "recursive": True},
                {"op": "restore", "delete_batch_id": "del_1"},
            ],
        )

    def test_versions_by_id_or_path(self) -> None:
        self.server.route("HEAD", FILES, {"headers": FILE_HEADERS})
        self.server.route("GET", "/v2/entries/ent_1/versions", {"json": {"data": [{"id": "ver_1"}]}})
        mb = self.client()
        self.assertEqual(mb.versions.list({"path": "/a.md"}).to_list(), [{"id": "ver_1"}])
        self.assertEqual(len(mb.versions.list("ent_1").to_list()), 1)
        self.assertEqual(len(self.server.to("HEAD", FILES)), 1)

    def test_revert_ingest_and_escaping(self) -> None:
        self.server.route("POST", "/v2/entries/ent_1/revert", {"json": {"id": "ent_1"}})
        self.server.route("POST", "/v2/spaces/spc_default/ingest", {"status": 202, "json": {"job_id": "j"}})
        self.server.route("GET", "/v2/entries/a%2Fb", {"json": {"id": "a/b"}})
        mb = self.client()
        mb.versions.revert("ent_1", "ver_0", if_match='"ver_1"')
        revert = self.server.to("POST", "/v2/entries/ent_1/revert")[0]
        self.assertEqual(json.loads(revert.body), {"version_id": "ver_0"})
        self.assertEqual(revert.headers["If-Match"], '"ver_1"')
        self.assertEqual(mb.entries.ingest({"kind": "url", "url": "https://example.com"})["job_id"], "j")
        self.assertEqual(mb.entries.get("a/b"), {"id": "a/b"})


    def test_update_sends_only_the_fields_given(self) -> None:
        self.server.route("PATCH", "/v2/entries/ent_1", {"json": {"id": "ent_1"}})
        mb = self.client()
        mb.entries.update("ent_1", title="New")
        mb.entries.update("ent_1", metadata={"status": "final", "tags": ["q3", "finance"]})
        mb.entries.update("ent_1", metadata={}, memory_exclude=True)
        bodies = [json.loads(request.body) for request in self.server.to("PATCH", "/v2/entries/ent_1")]
        self.assertEqual(bodies, [
            {"title": "New"},
            {"metadata": {"status": "final", "tags": ["q3", "finance"]}},
            {"metadata": {}, "memory_exclude": True},
        ])

    def test_update_sets_and_clears_the_occurrence_time(self) -> None:
        self.server.route("PATCH", "/v2/entries/ent_1", {"json": {"id": "ent_1"}})
        mb = self.client()
        mb.entries.update("ent_1", occurred_at=datetime(2024, 3, 5, 2, 0, tzinfo=timezone.utc))
        mb.entries.update("ent_1", occurred_at="2024-03-05T10:00:00+08:00")
        mb.entries.update("ent_1", clear_occurred_at=True)
        bodies = [json.loads(request.body) for request in self.server.to("PATCH", "/v2/entries/ent_1")]
        self.assertEqual(bodies, [
            {"occurred_at": "2024-03-05T02:00:00+00:00"},
            {"occurred_at": "2024-03-05T10:00:00+08:00"},
            {"occurred_at": None},
        ])

    def test_search_filter_is_passed_through(self) -> None:
        self.server.route("POST", "/v2/retrieval/search", {"json": {"data": []}})
        narrowing = {"metadata": {"status": "final", "tags": {"any": ["q3"]}}, "occurred_from": "2026-01-01T00:00:00Z"}
        self.client().search("q", filter=narrowing)
        self.assertEqual(
            json.loads(self.server.to("POST", "/v2/retrieval/search")[0].body), {"query": "q", "filter": narrowing}
        )


class NotLive(Base):
    def test_planned_operation_fails_recognisably(self) -> None:
        # The specification has no planned operation at present, so a hand-written descriptor pins this behaviour.
        http = HttpClient(api_key="mb_live_test", base_url=self.server.url, max_retries=0, sleep=self.sleeps.append)
        planned = {
            "id": "Future_op", "method": "POST", "path": "/v2/future", "stage": "planned",
            "idempotency_key": False, "body_kind": "json", "response_kind": "json",
        }
        with self.assertRaises(MirabaseError) as caught:
            http.send(planned, path_params={}, query={}, headers={}, body={})
        self.assertTrue(caught.exception.not_live)
        self.assertEqual(caught.exception.operation, "Future_op")
        self.assertIn("not live yet", str(caught.exception))

    def test_live_404_is_not_mistaken_for_it(self) -> None:
        with self.assertRaises(MirabaseError) as caught:
            self.client().jobs.get("job_missing")
        self.assertFalse(caught.exception.not_live)

    def test_search_needs_no_space(self) -> None:
        self.server.route("POST", "/v2/retrieval/search", {"json": {"data": [{"entry_id": "e"}]}})
        mb = self.client()
        self.assertEqual(mb.search("q", limit=5), [{"entry_id": "e"}])
        mb.search("q", space="spc_x")
        first, second = self.server.to("POST", "/v2/retrieval/search")
        self.assertEqual(json.loads(first.body), {"query": "q", "limit": 5})
        self.assertEqual(json.loads(second.body), {"query": "q", "space_ids": ["spc_x"]})
        self.assertEqual(self.space_lookups(), [])

    def test_context_is_safe_to_repeat(self) -> None:
        self.server.queue("POST", "/v2/retrieval/context", api_error(503, "unavailable"))
        self.server.route("POST", "/v2/retrieval/context", {"json": {"pack_id": "pack_1"}})
        self.server.route("POST", "/v2/retrieval/context/pack_1/feedback", {"status": 204})
        mb = self.client()
        pack = mb.context("plan the release", tier="fast")
        mb.context.feedback(pack["pack_id"], ["c1"])
        self.assertEqual(len(self.server.to("POST", "/v2/retrieval/context")), 2)

    def test_answer_retries_with_the_same_idempotency_key(self) -> None:
        self.server.queue("POST", "/v2/retrieval/answer", api_error(502, "model_failed"))
        self.server.route("POST", "/v2/retrieval/answer", {"json": {"status": "answered", "answer": "a [c1]"}})
        self.assertEqual(self.client().answer("what changed?", tier="fast", spaces=["spc_x"])["status"], "answered")
        self.assertEqual(self.client().answer("what changed?")["status"], "answered")
        first, retry, second = self.server.to("POST", "/v2/retrieval/answer")
        self.assertEqual(json.loads(first.body), {"question": "what changed?", "tier": "fast", "space_ids": ["spc_x"]})
        self.assertEqual(retry.headers.get("Idempotency-Key"), first.headers.get("Idempotency-Key"))
        self.assertEqual(json.loads(second.body), {"question": "what changed?"})
        self.assertNotEqual(second.headers.get("Idempotency-Key"), first.headers.get("Idempotency-Key"))

    def test_content_urls(self) -> None:
        self.server.with_default_space()
        self.server.route("GET", "/v2/spaces/spc_default/files/content-url", {"json": {"url": "https://objects.invalid/x"}})
        self.server.route("GET", "/v2/entries/ent_1/content-url", {"json": {"url": "https://objects.invalid/y"}})
        mb = self.client()
        self.assertEqual(mb.files.content_url("/a.pdf", expires_in=60)["url"], "https://objects.invalid/x")
        self.assertEqual(mb.entries.content_url("ent_1", version="ver_1")["url"], "https://objects.invalid/y")
        by_path = self.server.to("GET", "/v2/spaces/spc_default/files/content-url")[0].query
        self.assertEqual((by_path["path"], by_path["expires_in"]), ("/a.pdf", "60"))
        self.assertEqual(self.server.to("GET", "/v2/entries/ent_1/content-url")[0].query["version"], "ver_1")

    def test_project_memory_goes_to_the_default_space(self) -> None:
        self.server.with_default_space().route("POST", "/v2/memories", {"status": 201, "json": {"id": "m"}})
        self.client().memories.create({"scope": "project", "kind": "fact", "text": "x"})
        self.assertEqual(json.loads(self.server.to("POST", "/v2/memories")[0].body)["space_id"], "spc_default")

    def test_memory_create_takes_keywords(self) -> None:
        self.server.with_default_space().route("POST", "/v2/memories", {"status": 201, "json": {"id": "m"}})
        mb = self.client()
        mb.memories.create(scope="project", kind="preference", text="Use pnpm.", pinned=True)
        mb.memories.create(scope="account", kind="preference", text="Answer in English.", applies_when=["writing"])
        first, second = (json.loads(call.body) for call in self.server.to("POST", "/v2/memories"))
        self.assertEqual(
            first,
            {"scope": "project", "kind": "preference", "text": "Use pnpm.", "pinned": True, "space_id": "spc_default"},
        )
        self.assertEqual(
            second, {"scope": "account", "kind": "preference", "text": "Answer in English.", "applies_when": ["writing"]}
        )
        with self.assertRaisesRegex(TypeError, "text="):
            mb.memories.create(scope="project", kind="preference")
        with self.assertRaisesRegex(TypeError, "not both"):
            mb.memories.create({"scope": "project", "kind": "fact", "text": "x"}, text="y")
        with self.assertRaisesRegex(TypeError, "list of strings"):
            mb.memories.create(scope="account", kind="preference", text="x", applies_when="writing")
        self.assertEqual(len(self.server.to("POST", "/v2/memories")), 2)

    def test_branches_use_the_default_space(self) -> None:
        merge = "/v2/spaces/spc_default/branches/brn_1/merge"
        self.server.with_default_space()
        self.server.route("POST", "/v2/spaces/spc_default/branches", {"status": 201, "json": {"id": "brn_1"}})
        self.server.route(
            "POST",
            merge,
            {
                "json": {
                    "branch_id": "brn_1",
                    "state": "merged",
                    "merged": ["/a.md"],
                    "skipped": [],
                    "merged_items": [],
                    "skipped_items": [],
                }
            },
        )
        mb = self.client()
        branch = mb.branches.create({"name": "try"})
        mb.branches.merge(branch["id"], {"message": "done", "on_conflict": "abort"})
        self.assertTrue(self.server.to("POST", merge)[0].headers["Idempotency-Key"])

    def test_start_merge_and_tree_start_ask_for_a_job(self) -> None:
        merge = "/v2/spaces/spc_default/branches/brn_1/merge"
        tree = "/v2/spaces/spc_default/tree/operations"
        self.server.with_default_space()
        self.server.route("POST", merge, {"status": 202, "json": {"job_id": "tjb_1"}})
        self.server.route("POST", tree, {"status": 202, "json": {"job_id": "tjb_2"}})
        self.server.route("POST", "/v2/jobs/tjb_2/cancel", {"status": 404, "json": {"error": {"code": "not_found", "message": "x"}}})
        mb = self.client()
        self.assertEqual(mb.branches.start_merge("brn_1", {"message": "all"}), {"job_id": "tjb_1"})
        self.assertEqual(mb.tree.start({"op": "delete", "path": "/big", "recursive": True}), {"job_id": "tjb_2"})
        self.assertEqual(self.server.to("POST", merge)[0].headers["Prefer"], "respond-async")
        self.assertEqual(self.server.to("POST", tree)[0].headers["Prefer"], "respond-async")
        self.assertEqual(json.loads(self.server.to("POST", tree)[0].body), {"operations": [{"op": "delete", "path": "/big", "recursive": True}]})
        with self.assertRaises(MirabaseError) as missing:
            mb.jobs.cancel("tjb_2")
        self.assertFalse(missing.exception.not_live)

    def test_jobs_cancel_posts_and_returns_the_job(self) -> None:
        self.server.route(
            "POST", "/v2/jobs/tjb_3/cancel",
            {"json": {"id": "tjb_3", "kind": "tree", "status": "running", "stage": "tree.copy"}},
        )
        job = self.client().jobs.cancel("tjb_3")
        self.assertEqual(job["status"], "running")
        sent = self.server.to("POST", "/v2/jobs/tjb_3/cancel")[0]
        self.assertNotIn("Idempotency-Key", sent.headers)

    def test_jobs_wait_polls_until_the_job_settles(self) -> None:
        self.server.queue("GET", "/v2/jobs/job_1", {"json": {"id": "job_1", "status": "queued", "stage": "parse"}})
        self.server.queue("GET", "/v2/jobs/job_1", {"json": {"id": "job_1", "status": "running", "stage": "index"}})
        self.server.route("GET", "/v2/jobs/job_1", {"json": {"id": "job_1", "status": "succeeded", "stage": "publish"}})
        job = self.client().jobs.wait("job_1")
        self.assertEqual(job["status"], "succeeded")
        self.assertEqual(len(self.server.to("GET", "/v2/jobs/job_1")), 3)
        self.assertEqual(self.sleeps, [1.0, 1.5])

    def test_jobs_wait_gives_up_with_wait_timeout(self) -> None:
        self.server.route("GET", "/v2/jobs/job_slow", {"json": {"id": "job_slow", "status": "running", "stage": "index"}})
        with self.assertRaises(MirabaseError) as raised:
            self.client().jobs.wait("job_slow", timeout=0)
        self.assertEqual(raised.exception.code, "wait_timeout")
        self.assertEqual(raised.exception.job_id, "job_slow")

    def test_a_merge_conflict_exposes_the_conflicting_paths(self) -> None:
        conflict = {"path": "/a.md", "base_version_id": "v1", "main_version_id": "v2", "branch_version_id": "abc"}
        self.server.with_default_space().route(
            "POST",
            "/v2/spaces/spc_default/branches/brn_1/merge",
            {"status": 409, "json": {"error": {"code": "merge_conflict", "message": "x", "conflicts": [conflict]}}},
        )
        with self.assertRaises(MirabaseError) as caught:
            self.client().branches.merge("brn_1", {"message": "done"})
        self.assertEqual(caught.exception.conflicts, [conflict])

    def test_files_and_tree_pass_the_branch_through(self) -> None:
        tree = "/v2/spaces/spc_default/tree/operations"
        self.server.with_default_space()
        self.server.route("PUT", FILES, {"json": {"branch_id": "brn_1", "etag": '"abc"', "version_id": "abc"}})
        self.server.route("POST", tree, {"json": {"results": []}})
        mb = self.client()
        written = mb.files.write("/a.md", "x", branch="brn_1", mode="755")
        self.assertEqual(written["branch_id"], "brn_1")
        mb.tree.apply([{"op": "symlink", "path": "/l", "target": "a.md"}], branch="brn_1")
        self.assertEqual(self.server.to("PUT", FILES)[0].query["branch"], "brn_1")
        self.assertEqual(self.server.to("PUT", FILES)[0].query["mode"], "755")
        self.assertEqual(self.server.to("POST", tree)[0].query["branch"], "brn_1")

    def test_a_branch_feed_keeps_a_high_water_mark_per_source(self) -> None:
        changes = "/v2/spaces/spc_default/changes"
        events = [
            {"source": "branch", "seq": 9, "op": "update", "created_at": "2026-11-06T00:00:00Z"},
            {"source": "main", "seq": 3, "op": "update", "created_at": "2026-11-06T00:00:00Z"},
        ]
        self.server.with_default_space().route(
            "GET", changes, {"json": {"data": events, "cursor": "c1", "has_more": False}}
        )
        stream = self.client().changes.watch(branch="brn_1", wait_seconds=0)
        seen = [next(stream), next(stream)]
        stream.close()
        self.assertEqual([(event["source"], event["seq"]) for event in seen], [("branch", 9), ("main", 3)])


class Async(Base):
    def client_async(self) -> AsyncMirabase:
        return AsyncMirabase(api_key="k", base_url=self.server.url, sleep=self.sleeps.append)

    def test_methods_are_awaited_and_lists_are_iterated(self) -> None:
        self.server.with_default_space().route("PUT", FILES, {"json": WROTE})
        self.server.queue("GET", "/v2/entries", {"json": {"data": [{"id": "1"}], "next_cursor": "c"}})
        self.server.queue("GET", "/v2/entries", {"json": {"data": [{"id": "2"}]}})
        self.server.route("GET", "/v2/whoami", {"json": {"tenant_id": "t"}})
        self.server.route("GET", "/v2/spaces/spc_default/members", {"json": {"data": [{"principal_id": "p"}]}})

        async def run() -> None:
            mb = self.client_async()
            self.assertEqual(await mb.files.write("/a.md", "a"), WROTE)
            self.assertEqual([entry["id"] async for entry in mb.entries.list()], ["1", "2"])
            self.assertEqual((await mb.whoami())["tenant_id"], "t")
            self.assertEqual(len([m async for m in mb.space("spc_default").spaces.members.list()]), 1)

        asyncio.run(run())

    def test_space_id_without_an_argument_can_be_awaited(self) -> None:
        self.server.with_default_space()

        async def run() -> None:
            mb = self.client_async()
            self.assertEqual(await mb.space_id(), "spc_default")
            self.assertEqual(await mb.space_id("spc_x"), "spc_x")

        asyncio.run(run())
        self.assertEqual(len(self.server.to("GET", "/v2/spaces/default")), 1)

    def test_callable_resources_and_watch(self) -> None:
        self.server.with_default_space()
        self.server.route("POST", "/v2/retrieval/search", {"json": {"data": [{"entry_id": "e"}]}})
        self.server.queue("GET", TREE, {"json": {"data": [{"path": "/a"}], "changes_cursor": "ch"}})
        self.server.route("GET", CHANGES, page("c1", 1))

        async def run() -> None:
            mb = self.client_async()
            self.assertEqual(await mb.search("q"), [{"entry_id": "e"}])
            self.assertEqual([node["path"] async for node in mb.tree("/")], ["/a"])
            stream = mb.changes.watch()
            self.assertEqual((await anext(stream))["seq"], 1)
            await stream.close()

        asyncio.run(run())


if __name__ == "__main__":
    unittest.main()


class Proposals(Base):
    def test_submit_sends_the_preference_and_review_calls_reach_their_routes(self) -> None:
        receipt = {
            "applied": False, "proposal_id": "prop_1", "entry_id": "ent_1",
            "base_version_id": "ver_1", "proposed_version_id": "ver_2",
        }
        reviewed = {"id": "prop_1", "status": "approved"}
        (
            self.server.with_default_space()
            .route("PUT", FILES, {"status": 202, "json": receipt})
            .route("GET", "/v2/spaces/spc_default/proposals", {"json": {"data": [reviewed]}})
            .route("POST", "/v2/proposals/prop_1/approve", {"json": reviewed})
            .route("POST", "/v2/proposals/prop_1/withdraw", {"json": reviewed})
        )
        mb = self.client()
        self.assertEqual(mb.proposals.submit("/theirs.md", "agent text"), receipt)
        self.assertEqual(self.server.to("PUT", FILES)[0].headers["Prefer"], "handling=proposal")
        self.assertEqual(list(mb.proposals.list(status="approved")), [reviewed])
        self.assertEqual(self.server.to("GET", "/v2/spaces/spc_default/proposals")[0].query["status"], "approved")
        self.assertEqual(mb.proposals.approve("prop_1", message="ok"), reviewed)
        self.assertEqual(json.loads(self.server.to("POST", "/v2/proposals/prop_1/approve")[0].body), {"message": "ok"})
        mb.proposals.withdraw("prop_1")
        self.assertEqual(json.loads(self.server.to("POST", "/v2/proposals/prop_1/withdraw")[0].body), {})


class Snapshots(Base):
    def test_snapshot_calls_reach_their_routes_and_reads_pass_the_ref(self) -> None:
        snapshot = {"id": "snp_1", "name": "v1"}
        (
            self.server.with_default_space()
            .route("POST", "/v2/spaces/spc_default/snapshots", {"status": 201, "json": snapshot})
            .route("GET", "/v2/spaces/spc_default/snapshots", {"json": {"data": [snapshot]}})
            .route("GET", "/v2/snapshots/snp_1", {"json": snapshot})
            .route("DELETE", "/v2/snapshots/snp_1", {"status": 204})
            .route("GET", "/v2/spaces/spc_default/tree", {"json": {"data": [], "changes_cursor": "ch1.x.1"}})
            .route("GET", "/v2/spaces/spc_default/files/content-url", {"json": {"url": "https://objects.invalid/x"}})
        )
        mb = self.client()
        self.assertEqual(mb.snapshots.create("v1"), snapshot)
        self.assertEqual(json.loads(self.server.to("POST", "/v2/spaces/spc_default/snapshots")[0].body), {"name": "v1"})
        self.assertEqual(list(mb.snapshots.list()), [snapshot])
        self.assertEqual(mb.snapshots.get("snp_1"), snapshot)
        mb.snapshots.delete("snp_1")
        self.assertEqual(len(self.server.to("DELETE", "/v2/snapshots/snp_1")), 1)
        mb.tree.snapshot("/", snapshot="v1")
        self.assertEqual(self.server.to("GET", "/v2/spaces/spc_default/tree")[0].query["snapshot"], "v1")
        mb.files.content_url("/a.pdf", snapshot="v1")
        self.assertEqual(self.server.to("GET", "/v2/spaces/spc_default/files/content-url")[0].query["snapshot"], "v1")


class MemorySettings(Base):
    def test_settings_read_and_change_the_dreaming_mode(self) -> None:
        (
            self.server.with_default_space()
            .route("GET", "/v2/spaces/spc_default/memory/settings", {"json": {"space_id": "spc_default", "memory_dreaming": "propose", "dormancy": "report"}})
            .route("PATCH", "/v2/spaces/spc_other/memory/settings", {"json": {"space_id": "spc_other", "memory_dreaming": "off", "dormancy": "report"}})
        )
        mb = self.client()
        self.assertEqual(mb.memory.settings.get()["memory_dreaming"], "propose")
        self.assertEqual(mb.memory.settings.update("off", space="spc_other")["memory_dreaming"], "off")
        patch = self.server.to("PATCH", "/v2/spaces/spc_other/memory/settings")[0]
        self.assertEqual(json.loads(patch.body), {"memory_dreaming": "off"})
        self.assertIn("idempotency-key", {name.lower() for name in patch.headers})
        # Only the dormancy setting changes: fields not given stay out of the body.
        mb.memory.settings.update(dormancy="apply", space="spc_other")
        self.assertEqual(json.loads(self.server.to("PATCH", "/v2/spaces/spc_other/memory/settings")[1].body), {"dormancy": "apply"})
        mb.memory.settings.update("propose", dormancy="report", space="spc_other")
        self.assertEqual(
            json.loads(self.server.to("PATCH", "/v2/spaces/spc_other/memory/settings")[2].body),
            {"memory_dreaming": "propose", "dormancy": "report"},
        )

    def test_dreams_start_list_read_actions_and_undo(self) -> None:
        dream = {"id": "drm_1", "space_id": "spc_default", "scope": "project", "status": "succeeded", "counts": {"dormant_marked": 1}}
        (
            self.server.with_default_space()
            .route("POST", "/v2/spaces/spc_default/memory/dreams", {"status": 202, "json": {"job_id": "drm_1"}})
            .route("GET", "/v2/spaces/spc_default/memory/dreams", {"json": {"data": [dream]}})
            .route("GET", "/v2/memory/dreams/drm_1", {"json": dream})
            .route("GET", "/v2/memory/dreams/drm_1/actions", {"json": {"data": [{"seq": 1, "memory_id": "distill:e:f"}]}})
            .route("GET", "/v2/memory/dreams/drm_1/judgments", {"json": {"data": [{"id": "mpr_1", "outcome": "shadow"}]}})
            .route("POST", "/v2/memory/dreams/drm_1/undo", {"json": {**dream, "undone_at": "2026-11-08T00:00:00.000000Z"}})
        )
        mb = self.client()
        self.assertEqual(mb.memory.dreams.start(scope="project")["job_id"], "drm_1")
        start = self.server.to("POST", "/v2/spaces/spc_default/memory/dreams")[0]
        self.assertEqual(json.loads(start.body), {"scope": "project"})
        self.assertIn("idempotency-key", {name.lower() for name in start.headers})
        self.assertEqual([item["id"] for item in mb.memory.dreams.list(status="succeeded")], ["drm_1"])
        self.assertEqual(self.server.to("GET", "/v2/spaces/spc_default/memory/dreams")[0].query["status"], "succeeded")
        self.assertEqual(mb.memory.dreams.get("drm_1")["id"], "drm_1")
        self.assertEqual([item["seq"] for item in mb.memory.dreams.actions("drm_1")], [1])
        self.assertEqual([item["outcome"] for item in mb.memory.dreams.judgments("drm_1", limit=5)], ["shadow"])
        self.assertEqual(self.server.to("GET", "/v2/memory/dreams/drm_1/judgments")[0].query["limit"], "5")
        self.assertIn("undone_at", mb.memory.dreams.undo("drm_1"))
        self.assertEqual(json.loads(self.server.to("POST", "/v2/memory/dreams/drm_1/undo")[0].body), {})

    def test_forget_requests_list_and_undo(self) -> None:
        request = {"id": "req_1", "space_id": "spc_x", "entry_id": "ent_1", "text": "User asked to forget their salary.", "keywords": ["salary"], "requested_at": "2026-11-25T00:00:00.000000Z", "memories": []}
        (
            self.server.route("GET", "/v2/forget-requests", {"json": {"data": [request]}})
            .route("POST", "/v2/forget-requests/req_1/undo", {"json": {"id": "req_1", "status": "undone", "restored": []}})
        )
        mb = self.client()
        self.assertEqual([item["id"] for item in mb.memories.forget_requests(space="spc_x")], ["req_1"])
        self.assertEqual(self.server.to("GET", "/v2/forget-requests")[0].query["space_id"], "spc_x")
        self.assertEqual(mb.memories.undo_forget_request("req_1")["status"], "undone")

    def test_memory_forget_erase_and_restore(self) -> None:
        (
            self.server.route("DELETE", "/v2/memories/mem_1", {"json": {"memory_id": "mem_1", "status": "forgotten", "restorable": True}})
            .route("POST", "/v2/memories/mem_1/restore", {"json": {"memory_id": "mem_1", "status": "restored", "restored": []}})
        )
        mb = self.client()
        self.assertTrue(mb.memories.forget("mem_1")["restorable"])
        self.assertNotIn("mode", self.server.to("DELETE", "/v2/memories/mem_1")[0].query)
        mb.memories.erase("mem_1")
        self.assertEqual(self.server.to("DELETE", "/v2/memories/mem_1")[1].query["mode"], "erase")
        mb.memories.forget("mem_1", mode="erase")
        self.assertEqual(self.server.to("DELETE", "/v2/memories/mem_1")[2].query["mode"], "erase")
        self.assertEqual(mb.memories.restore("mem_1")["status"], "restored")
        self.assertEqual(len(self.server.to("POST", "/v2/memories/mem_1/restore")), 1)

    def test_memory_proposals_list_read_approve_and_reject(self) -> None:
        proposal = {"id": "mpr_1", "space_id": "spc_default", "scope": "project", "dream_id": "drm_1", "kind": "merge", "status": "open"}
        (
            self.server.with_default_space()
            .route("GET", "/v2/spaces/spc_default/memory/proposals", {"json": {"data": [proposal]}})
            .route("GET", "/v2/memory/proposals/mpr_1", {"json": proposal})
            .route("POST", "/v2/memory/proposals/mpr_1/reject", {"json": {**proposal, "status": "rejected"}})
            .route("POST", "/v2/memory/proposals/mpr_1/approve", {"json": {**proposal, "status": "approved"}})
        )
        mb = self.client()
        self.assertEqual([item["id"] for item in mb.memory.proposals.list(status="open", dream_id="drm_1")], ["mpr_1"])
        listed = self.server.to("GET", "/v2/spaces/spc_default/memory/proposals")[0]
        self.assertEqual(listed.query["status"], "open")
        self.assertEqual(listed.query["dream_id"], "drm_1")
        self.assertEqual(mb.memory.proposals.get("mpr_1")["kind"], "merge")
        self.assertEqual(mb.memory.proposals.reject("mpr_1")["status"], "rejected")
        reject = self.server.to("POST", "/v2/memory/proposals/mpr_1/reject")[0]
        self.assertEqual(json.loads(reject.body), {})
        self.assertIn("idempotency-key", {name.lower() for name in reject.headers})
        self.assertEqual(mb.memory.proposals.approve("mpr_1")["status"], "approved")
        approve = self.server.to("POST", "/v2/memory/proposals/mpr_1/approve")[0]
        self.assertEqual(json.loads(approve.body), {})
        self.assertIn("idempotency-key", {name.lower() for name in approve.headers})

    def test_async_client_reaches_the_nested_resource(self) -> None:
        self.server.with_default_space().route(
            "GET", "/v2/spaces/spc_default/memory/settings", {"json": {"space_id": "spc_default", "memory_dreaming": "off"}}
        )
        mb = AsyncMirabase(api_key="mb_live_test", base_url=self.server.url, sleep=self.sleeps.append)
        self.assertEqual(asyncio.run(mb.memory.settings.get())["memory_dreaming"], "off")


class Transfers(Base):
    def test_transfer_calls_reach_their_routes(self) -> None:
        url = {
            "url": "https://objects.invalid/x", "method": "GET", "expires_at": "2026-11-08T00:00:00Z", "job_id": "tjb_e",
            "size_bytes": 3, "media_type": "application/x-tar", "sha256": "a",
        }
        (
            self.server.with_default_space()
            .route("POST", "/v2/spaces/spc_default/exports", {"status": 202, "json": {"job_id": "tjb_e"}})
            .route("POST", "/v2/spaces/spc_default/imports", {"status": 202, "json": {"job_id": "tjb_i"}})
            .route("GET", "/v2/jobs/tjb_e/content-url", {"json": url})
        )
        mb = self.client()
        self.assertEqual(mb.transfers.start_export({"snapshot": "before"})["job_id"], "tjb_e")
        self.assertEqual(json.loads(self.server.to("POST", "/v2/spaces/spc_default/exports")[0].body), {"snapshot": "before"})
        mb.transfers.start_export()
        self.assertEqual(json.loads(self.server.to("POST", "/v2/spaces/spc_default/exports")[1].body), {})
        self.assertEqual(mb.transfers.start_import({"source_entry_id": "ent_1", "path": "/in"})["job_id"], "tjb_i")
        self.assertEqual(
            json.loads(self.server.to("POST", "/v2/spaces/spc_default/imports")[0].body),
            {"source_entry_id": "ent_1", "path": "/in"},
        )
        self.assertEqual(mb.transfers.archive_url("tjb_e", expires_in=60)["size_bytes"], 3)
        self.assertEqual(self.server.to("GET", "/v2/jobs/tjb_e/content-url")[0].query["expires_in"], "60")


class Webhooks(Base):
    def test_webhook_calls_reach_their_routes(self) -> None:
        hook = {"id": "whk_1", "url": "https://hooks.example.com/in"}
        (
            self.server.with_default_space()
            .route("POST", "/v2/spaces/spc_default/webhooks", {"status": 201, "json": {**hook, "secret": "whsec_x"}})
            .route("GET", "/v2/spaces/spc_default/webhooks", {"json": {"data": [hook]}})
            .route("GET", "/v2/webhooks/whk_1", {"json": hook})
            .route("PATCH", "/v2/webhooks/whk_1", {"json": hook})
            .route("POST", "/v2/webhooks/whk_1/rotate-secret", {"json": {"webhook_id": "whk_1", "secret": "whsec_y"}})
            .route("GET", "/v2/webhooks/whk_1/deliveries", {"json": {"data": [{"id": "wha_1"}]}})
            .route("DELETE", "/v2/webhooks/whk_1", {"status": 204})
        )
        mb = self.client()
        self.assertEqual(mb.webhooks.create({"url": hook["url"], "ops": ["create"]})["secret"], "whsec_x")
        self.assertEqual(
            json.loads(self.server.to("POST", "/v2/spaces/spc_default/webhooks")[0].body),
            {"url": hook["url"], "ops": ["create"]},
        )
        self.assertEqual(list(mb.webhooks.list()), [hook])
        self.assertEqual(mb.webhooks.get("whk_1"), hook)
        mb.webhooks.update("whk_1", {"status": "active", "reset_cursor": True})
        self.assertEqual(json.loads(self.server.to("PATCH", "/v2/webhooks/whk_1")[0].body), {"status": "active", "reset_cursor": True})
        self.assertEqual(mb.webhooks.rotate_secret("whk_1")["secret"], "whsec_y")
        self.assertEqual([item["id"] for item in mb.webhooks.deliveries("whk_1")], ["wha_1"])
        mb.webhooks.delete("whk_1")
        self.assertEqual(len(self.server.to("DELETE", "/v2/webhooks/whk_1")), 1)

    def test_signatures_verify_against_the_raw_body_within_five_minutes(self) -> None:
        # HMAC-SHA256("whsec_test", "1700000000." + body), the same vector as the TypeScript SDK test.
        body = '{"type":"space.changes"}'
        header = "t=1700000000,v1=c61dd2e85730e87bcc01da4f3def4257fa40c61c6e792a34051971ee140f7579"
        base = {"secret": "whsec_test", "header": header, "now_seconds": 1_700_000_100}
        self.assertTrue(verify_webhook_signature(body=body, **base))
        self.assertTrue(verify_webhook_signature(body=body.encode(), **base))
        self.assertFalse(verify_webhook_signature(body=body + " ", **base))
        self.assertFalse(verify_webhook_signature(body=body, **{**base, "secret": "whsec_other"}))
        self.assertFalse(verify_webhook_signature(body=body, **{**base, "now_seconds": 1_700_000_301}))
        self.assertFalse(verify_webhook_signature(body=body, **{**base, "header": None}))
        self.assertEqual(parse_webhook(body=body, **base)["type"], "space.changes")
        with self.assertRaises(ValueError):
            parse_webhook(body=body, **{**base, "secret": "whsec_other"})

    def test_hostile_signature_headers_are_false_not_exceptions(self) -> None:
        body = '{"type":"space.changes"}'
        good = "c61dd2e85730e87bcc01da4f3def4257fa40c61c6e792a34051971ee140f7579"
        base = {"secret": "whsec_test", "body": body, "now_seconds": 1_700_000_100}
        # Arabic-Indic digits for 1700000000: ``\d`` and ``int()`` accept them, ``.encode("ascii")`` does not.
        arabic = "".join(chr(0x0660 + int(digit)) for digit in "1700000000")
        for header in (
            f"t=1700000000,v1=é{good[1:]}",
            "t=1700000000,v1=é",
            f"t={arabic},v1={good}",
            f"t=1700000000{chr(0x0661)},v1={good}",
            f"t=1700000000,v1={good.upper()}",
            "t=1700000000,v1=",
        ):
            self.assertFalse(verify_webhook_signature(header=header, **base), header)
            with self.assertRaises(ValueError):
                parse_webhook(header=header, **base)
        # A malformed value next to a good one does not hide the good one.
        self.assertTrue(verify_webhook_signature(header=f"t=1700000000,v1=é,v1={good}", **base))

    def test_an_empty_secret_never_verifies(self) -> None:
        # HMAC-SHA256("", "1700000000." + body): what anyone can sign when the receiver's secret is unset.
        body = '{"type":"space.changes"}'
        header = "t=1700000000,v1=994fdaa5b27d996bae6cdf8283469e732cc52c0815fa10a9556b132223fe5b82"
        base = {"secret": "", "header": header, "body": body, "now_seconds": 1_700_000_100}
        self.assertFalse(verify_webhook_signature(**base))
        with self.assertRaises(ValueError):
            parse_webhook(**base)
        good = "t=1700000000,v1=c61dd2e85730e87bcc01da4f3def4257fa40c61c6e792a34051971ee140f7579"
        self.assertTrue(verify_webhook_signature(**{**base, "secret": "whsec_test", "header": good}))
