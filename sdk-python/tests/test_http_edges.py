"""Regression tests for HTTP header handling, error envelopes, and paginator limits."""

from __future__ import annotations

import math
import unittest
from typing import Any

from fake_server import FakeServer
from mirabase import Mirabase, RequestOptions
from mirabase._generated.operations import OPERATIONS
from mirabase._http import Paginator, error_from_body


class HttpEdgeCasesTest(unittest.TestCase):
    def setUp(self) -> None:
        self.server = FakeServer()
        self.addCleanup(self.server.stop)
        self.sleeps: list[float] = []

    def client(self) -> Mirabase:
        return Mirabase(api_key="mb_live_secret", base_url=self.server.url, sleep=self.sleeps.append)

    def test_per_request_headers_cannot_replace_or_duplicate_authorization(self) -> None:
        self.server.route(
            "GET",
            "/v2/whoami",
            {
                "status": 200,
                "json": {
                    "tenant_id": "ten_1",
                    "principal": {"id": "prn_1", "kind": "agent", "roles": [], "capabilities": []},
                    "effective_capabilities": ["knowledge:read"],
                },
            },
        )
        client = self.client()
        self.addCleanup(client.close)

        client.whoami(
            options=RequestOptions(
                headers={
                    "Authorization": "Bearer stolen",
                    "authorization": "Bearer stolen-lower",
                    "Authorization ": "Bearer stolen-padded",
                    "Authorization\t": "Bearer stolen-tab",
                    b"Authorization": "Bearer stolen-bytes",  # type: ignore[dict-item]
                    "X-Trace": "1",
                }
            )
        )
        req = self.server.to("GET", "/v2/whoami")[0]
        self.assertEqual(req.headers.get_all("Authorization"), ["Bearer mb_live_secret"])
        self.assertEqual(req.headers.get("X-Trace"), "1")

    def test_operation_input_headers_cannot_replace_authorization(self) -> None:
        self.server.route("GET", "/v2/whoami", {"status": 200, "json": {"tenant_id": "ten_1"}})
        client = self.client()
        self.addCleanup(client.close)

        names: list[Any] = ["Authorization", "authorization", "AUTHORIZATION", " Authorization", "Authorization\t"]
        # Outside the annotated types, but http.client sends a bytes name as is.
        names.append(b"Authorization")
        for name in names:
            with self.subTest(name=name):
                # A fresh record per name, so each subtest passes or fails on its own.
                self.server.requests.clear()
                client.http.send(
                    OPERATIONS["Identity_whoami"],
                    path_params={},
                    query={},
                    headers={name: "Bearer stolen", "X-Trace": "1"},
                )
                sent = self.server.to("GET", "/v2/whoami")
                self.assertEqual(len(sent), 1)
                self.assertEqual(sent[-1].headers.get_all("Authorization"), ["Bearer mb_live_secret"])
                self.assertEqual(sent[-1].headers.get("X-Trace"), "1")

    def test_bytes_upload_and_case_differing_headers_are_not_duplicated(self) -> None:
        self.server.route(
            "PUT",
            "/v2/spaces/spc_1/files",
            {"status": 201, "json": {"entry": {"id": "ent_1"}, "version_id": "ver_1", "version_created": True}},
        )
        client = self.client()
        self.addCleanup(client.close)

        client.files.write(
            "/a.bin",
            b"hello",
            space="spc_1",
            content_type="application/octet-stream",
            if_match="v0",
            options=RequestOptions(
                headers={
                    "content-type": "text/plain",
                    "if-match": "v1",
                }
            ),
        )
        req = self.server.to("PUT", "/v2/spaces/spc_1/files")[0]
        self.assertEqual(req.headers.get_all("Content-Type"), ["application/octet-stream"])
        self.assertEqual(req.headers.get_all("If-Match"), ["v1"])

    def test_lowercase_idempotency_key_and_content_type_are_not_duplicated(self) -> None:
        self.server.route(
            "POST",
            "/v2/retrieval/search",
            {"status": 200, "json": {"data": [], "trace_id": "trc_1", "partial": False}},
        )
        client = self.client()
        self.addCleanup(client.close)

        client.search(
            "hello",
            options=RequestOptions(
                headers={
                    "idempotency-key": "caller-key-1",
                    "content-type": "text/plain",
                }
            ),
        )
        req = self.server.to("POST", "/v2/retrieval/search")[0]
        self.assertEqual(req.headers.get_all("Idempotency-Key"), ["caller-key-1"])
        self.assertEqual(req.headers.get_all("Content-Type"), ["application/json"])

    def test_error_from_body_handles_non_dict_remediation(self) -> None:
        operation = {"id": "Retrieval_answer", "method": "POST", "path": "/v2/retrieval/answer", "stage": "live"}
        err = error_from_body(
            502,
            {"error": {"code": "bad_gateway", "message": "upstream failed", "remediation": "retry later"}},
            operation,
        )
        self.assertEqual(err.status, 502)
        self.assertEqual(err.code, "bad_gateway")
        self.assertIsNone(err.action)
        self.assertIsNone(err.doc_url)

    def test_paginator_to_list_negative_limit_returns_empty_without_fetching(self) -> None:
        calls = 0

        def fetch(cursor: str | None) -> dict[str, object]:
            nonlocal calls
            calls += 1
            if cursor is None:
                return {"data": [{"id": "1"}, {"id": "2"}], "next_cursor": "c2"}
            return {"data": [{"id": "3"}], "next_cursor": None}

        paginator: Paginator[dict[str, str]] = Paginator(fetch)
        self.assertEqual(paginator.to_list(-1), [])
        self.assertEqual(calls, 0)

    def test_paginator_to_list_and_take_guard_nan_and_fractional_limits(self) -> None:
        pages: list[dict[str, object]] = [
            {"data": ["a", "b"], "next_cursor": "1"},
            {"data": ["c", "d"], "next_cursor": None},
        ]

        def make() -> tuple[Paginator[str], list[int]]:
            calls = [0]

            def fetch(cursor: str | None) -> dict[str, object]:
                idx = 0 if cursor is None else int(cursor)
                calls[0] += 1
                return pages[idx]

            return Paginator(fetch), calls

        for limit in (0.5, -math.inf, math.nan):
            p, calls = make()
            self.assertEqual(p.to_list(limit), [])  # type: ignore[arg-type]
            self.assertEqual(calls[0], 0, f"to_list({limit!r}) fetched pages")

            p2, calls2 = make()
            self.assertEqual(p2.take(limit), [])  # type: ignore[arg-type]
            self.assertEqual(calls2[0], 0, f"take({limit!r}) fetched pages")

        p3, calls3 = make()
        self.assertEqual(p3.to_list(2.7), ["a", "b"])  # type: ignore[arg-type]
        self.assertEqual(calls3[0], 1)

        p4, calls4 = make()
        self.assertEqual(p4.take(1.9), ["a"])  # type: ignore[arg-type]
        self.assertEqual(calls4[0], 1)

        p5, calls5 = make()
        self.assertEqual(p5.to_list(math.inf), ["a", "b", "c", "d"])  # type: ignore[arg-type]
        self.assertEqual(calls5[0], 2)

        p6, calls6 = make()
        with self.assertRaises(TypeError):
            p6.take(None)  # type: ignore[arg-type]
        self.assertEqual(calls6[0], 0)

        p7, calls7 = make()
        self.assertEqual(p7.to_list(10**400), ["a", "b", "c", "d"])
        self.assertEqual(calls7[0], 2)

        p8, calls8 = make()
        self.assertEqual(p8.take(10**400), ["a", "b", "c", "d"])
        self.assertEqual(calls8[0], 2)
