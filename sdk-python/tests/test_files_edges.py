from __future__ import annotations

import json
import unittest
from datetime import datetime, timedelta, tzinfo
from email.message import Message
from unittest.mock import patch

from fake_server import FakeServer
from mirabase import Mirabase, MirabaseError, RequestOptions
from mirabase._files import _stat_of, _with_wait, instant


class _NullOffsetTZ(tzinfo):
    def utcoffset(self, dt: datetime | None) -> timedelta | None:
        return None

    def dst(self, dt: datetime | None) -> timedelta | None:
        return None

    def tzname(self, dt: datetime | None) -> str | None:
        return "NULL"


class FileEdgeGuardsTests(unittest.TestCase):
    def setUp(self) -> None:
        self.server = FakeServer().with_default_space()
        self.client = Mirabase(api_key="mb_live_test", base_url=self.server.url, sleep=lambda _: None)

    def tearDown(self) -> None:
        self.client.close()
        self.server.stop()

    def test_with_wait_preserves_on_response_callback(self) -> None:
        seen: list[str] = []
        base = RequestOptions(timeout=5.0, headers={"X-Trace": "1"}, on_response=lambda meta: seen.append(meta.request_id))
        merged = _with_wait(base, 4)
        assert merged is not None
        self.assertIs(merged.on_response, base.on_response)
        self.assertEqual(merged.headers["Prefer"], "wait=4")
        self.assertEqual(merged.headers["X-Trace"], "1")

        self.server.route(
            "PUT",
            "/v2/spaces/spc_default/files",
            {
                "headers": {"X-Request-Id": "req_wait"},
                "json": {"entry": {"id": "ent_1"}, "version_id": "ver_1", "version_created": True},
            },
        )
        self.server.route(
            "PATCH",
            "/v2/spaces/spc_default/files",
            {
                "headers": {"X-Request-Id": "req_edit"},
                "json": {"entry": {"id": "ent_1"}, "version_id": "ver_2", "version_created": True},
            },
        )
        self.client.files.write("/a.md", "hi", wait_seconds=3, options=base)
        self.client.files.edit("/a.md", {"old_text": "hi", "new_text": "bye"}, wait_seconds=2, options=base)
        self.assertEqual(seen, ["req_wait", "req_edit"])

    def test_stat_of_handles_non_numeric_content_length(self) -> None:
        for raw in ("", "unknown", "-5", "12.5", "\u0661\u0662"):
            headers = Message()
            headers["ETag"] = '"v1"'
            headers["Content-Length"] = raw
            stat = _stat_of(headers)
            self.assertIsNone(stat.size, f"expected None for Content-Length={raw!r}")

        ok = Message()
        ok["Content-Length"] = " 42 "
        self.assertEqual(_stat_of(ok).size, 42)

    def test_instant_rejects_tzinfo_with_none_utcoffset(self) -> None:
        ambiguous = datetime(2026, 11, 22, 10, 0, tzinfo=_NullOffsetTZ())
        with self.assertRaises(ValueError):
            instant(ambiguous)

    def test_upload_rejects_non_positive_part_size_and_aborts(self) -> None:
        for bad_size in (0, -4):
            self.server.requests.clear()
            self.server.queue(
                "POST",
                "/v2/spaces/spc_default/uploads",
                {"status": 201, "json": {"id": "upl_bad", "path": "/big.bin", "part_size": bad_size}},
            )
            self.server.route("POST", "/v2/uploads/upl_bad/abort", {"status": 204})
            with patch("mirabase._files.MAX_PUT_BYTES", 2):
                with self.assertRaises(MirabaseError) as ctx:
                    self.client.files.write("/big.bin", b"abcdef")
            self.assertEqual(ctx.exception.code, "invalid_response")
            self.assertEqual(len(self.server.to("POST", "/v2/uploads/upl_bad/abort")), 1)

    def test_upload_rejects_out_of_range_part_number_and_aborts(self) -> None:
        for bad_part in (0, -1, 5):
            self.server.requests.clear()
            self.server.queue(
                "POST",
                "/v2/spaces/spc_default/uploads",
                {"status": 201, "json": {"id": "upl_range", "path": "/big.bin", "part_size": 4}},
            )
            self.server.queue(
                "POST",
                "/v2/uploads/upl_range/parts",
                {
                    "json": {
                        "data": [{"part_number": bad_part, "url": f"{self.server.url}/store/p"}],
                        "required_headers": {},
                    }
                },
            )
            self.server.route("POST", "/v2/uploads/upl_range/abort", {"status": 204})
            with patch("mirabase._files.MAX_PUT_BYTES", 2):
                with self.assertRaises(MirabaseError) as ctx:
                    self.client.files.write("/big.bin", b"abcdef")
            self.assertEqual(ctx.exception.code, "invalid_response")
            self.assertEqual(len(self.server.to("POST", "/v2/uploads/upl_range/abort")), 1)

    def test_a_part_that_had_arrived_when_its_url_expired_is_completed_with_the_stored_etag(self) -> None:
        self.server.route(
            "POST",
            "/v2/spaces/spc_default/uploads",
            {"status": 201, "json": {"id": "upl_6", "path": "/big.bin", "part_size": 4}},
        )
        offered = [{"part_number": 1, "url": f"{self.server.url}/store/1"}]
        stored = [{"part_number": 1, "etag": "stored-1"}]
        for data, received in ((offered, []), ([], stored)):
            answer = {"json": {"data": data, "received": received, "required_headers": {}}}
            self.server.queue("POST", "/v2/uploads/upl_6/parts", answer)
        self.server.route("PUT", "/store/1", {"status": 403, "text": "expired"})
        self.server.route("POST", "/v2/uploads/upl_6/complete", {"json": {"version_id": "ver_1"}})
        self.server.route("POST", "/v2/uploads/upl_6/abort", {"status": 204})

        with patch("mirabase._files.MAX_PUT_BYTES", 2):
            self.client.files.write("/big.bin", b"abcd")
        completed = json.loads(self.server.to("POST", "/v2/uploads/upl_6/complete")[0].body)
        self.assertEqual(completed["parts"], stored)

    def test_upload_refresh_after_403_uses_refreshed_required_headers(self) -> None:
        self.server.route(
            "POST",
            "/v2/spaces/spc_default/uploads",
            {"status": 201, "json": {"id": "upl_403", "path": "/big.bin", "part_size": 4}},
        )
        self.server.queue(
            "POST",
            "/v2/uploads/upl_403/parts",
            {
                "json": {
                    "data": [{"part_number": 1, "url": f"{self.server.url}/store/old"}],
                    "required_headers": {"x-upload-token": "stale"},
                }
            },
        )
        self.server.queue(
            "POST",
            "/v2/uploads/upl_403/parts",
            {
                "json": {
                    "data": [{"part_number": 1, "url": f"{self.server.url}/store/new"}],
                    "required_headers": {"x-upload-token": "fresh"},
                }
            },
        )
        self.server.route("PUT", "/store/old", {"status": 403, "text": "expired"})
        self.server.route(
            "PUT",
            "/store/new",
            lambda req: {"headers": {"ETag": '"e1"'}}
            if req.headers.get("X-Upload-Token") == "fresh"
            else {"status": 403, "text": "wrong token"},
        )
        self.server.route(
            "POST",
            "/v2/uploads/upl_403/complete",
            {"json": {"entry": {"id": "ent_1"}, "version_id": "ver_1", "version_created": True}},
        )
        self.server.route("POST", "/v2/uploads/upl_403/abort", {"status": 204})

        with patch("mirabase._files.MAX_PUT_BYTES", 2):
            result = self.client.files.write("/big.bin", b"abcd")
        self.assertEqual(result["version_id"], "ver_1")
        puts = self.server.to("PUT", "/store/new")
        self.assertEqual(len(puts), 1)
        self.assertEqual(puts[0].headers.get("X-Upload-Token"), "fresh")

    def test_upload_combines_received_receipts_and_missing_targets(self) -> None:
        self.server.queue(
            "POST",
            "/v2/spaces/spc_default/uploads",
            {"status": 201, "json": {"id": "upl_mixed", "path": "/big.bin", "part_size": 4}},
        )
        self.server.queue(
            "POST",
            "/v2/uploads/upl_mixed/parts",
            {
                "json": {
                    "data": [
                        {"part_number": 3, "url": f"{self.server.url}/store/p3"},
                        {"part_number": 1, "url": f"{self.server.url}/store/p1"},
                    ],
                    "received": [{"part_number": 2, "etag": '"e2"'}],
                    "required_headers": {"content-type": "application/octet-stream"},
                }
            },
        )
        self.server.route("PUT", "/store/p1", {"headers": {"ETag": '"e1"'}})
        self.server.route("PUT", "/store/p2", {"headers": {"ETag": '"e2-bad"'}})
        self.server.route("PUT", "/store/p3", {"headers": {"ETag": '"e3"'}})
        self.server.route(
            "POST",
            "/v2/uploads/upl_mixed/complete",
            {"json": {"entry": {"id": "ent_1"}, "version_id": "ver_1", "version_created": True}},
        )

        with patch("mirabase._files.MAX_PUT_BYTES", 2):
            result = self.client.files.write("/big.bin", b"abcdefghij")
        self.assertEqual(result["version_id"], "ver_1")
        self.assertEqual(self.server.to("PUT", "/store/p1")[0].body, b"abcd")
        self.assertEqual(self.server.to("PUT", "/store/p2"), [])
        self.assertEqual(self.server.to("PUT", "/store/p3")[0].body, b"ij")
        complete_body = json.loads(self.server.to("POST", "/v2/uploads/upl_mixed/complete")[0].body)
        self.assertEqual(
            complete_body["parts"],
            [
                {"part_number": 1, "etag": '"e1"'},
                {"part_number": 2, "etag": '"e2"'},
                {"part_number": 3, "etag": '"e3"'},
            ],
        )

    def test_upload_completes_fully_received_without_puts_or_required_headers(self) -> None:
        self.server.queue(
            "POST",
            "/v2/spaces/spc_default/uploads",
            {"status": 201, "json": {"id": "upl_done", "path": "/big.bin", "part_size": 4}},
        )
        self.server.queue(
            "POST",
            "/v2/uploads/upl_done/parts",
            {
                "json": {
                    "data": [],
                    "received": [
                        {"part_number": 3, "etag": '"e3"'},
                        {"part_number": 1, "etag": '"e1"'},
                        {"part_number": 2, "etag": '"e2"'},
                    ],
                }
            },
        )
        self.server.route(
            "POST",
            "/v2/uploads/upl_done/complete",
            {"json": {"entry": {"id": "ent_1"}, "version_id": "ver_1", "version_created": True}},
        )

        with patch("mirabase._files.MAX_PUT_BYTES", 2):
            result = self.client.files.write("/big.bin", b"abcdefghij")
        self.assertEqual(result["version_id"], "ver_1")
        self.assertEqual([r for r in self.server.requests if r.method == "PUT"], [])
        complete_body = json.loads(self.server.to("POST", "/v2/uploads/upl_done/complete")[0].body)
        self.assertEqual(
            complete_body["parts"],
            [
                {"part_number": 1, "etag": '"e1"'},
                {"part_number": 2, "etag": '"e2"'},
                {"part_number": 3, "etag": '"e3"'},
            ],
        )

    def test_upload_fails_incomplete_before_putting_other_parts(self) -> None:
        self.server.queue(
            "POST",
            "/v2/spaces/spc_default/uploads",
            {"status": 201, "json": {"id": "upl_missing", "path": "/big.bin", "part_size": 4}},
        )
        self.server.queue(
            "POST",
            "/v2/uploads/upl_missing/parts",
            {
                "json": {
                    "data": [{"part_number": 2, "url": f"{self.server.url}/store/p2"}],
                    "received": [{"part_number": 1, "etag": '"e1"'}],
                    "required_headers": {},
                }
            },
        )
        self.server.route("PUT", "/store/p2", {"headers": {"ETag": '"e2"'}})
        self.server.route("POST", "/v2/uploads/upl_missing/abort", {"status": 204})

        with patch("mirabase._files.MAX_PUT_BYTES", 2):
            with self.assertRaises(MirabaseError) as ctx:
                self.client.files.write("/big.bin", b"abcdefghij")
        self.assertEqual(ctx.exception.code, "upload_incomplete")
        self.assertEqual(self.server.to("PUT", "/store/p2"), [])
        self.assertEqual(len(self.server.to("POST", "/v2/uploads/upl_missing/abort")), 1)

    def test_upload_rejects_conflicting_unrequested_out_of_range_and_empty_entries(self) -> None:
        cases = [
            (
                "part in both received and data",
                [{"part_number": 1, "url": f"{self.server.url}/store/p1"}, {"part_number": 2, "url": f"{self.server.url}/store/p2"}],
                [{"part_number": 1, "etag": '"e1"'}],
                6,
            ),
            (
                "conflicting received etags",
                [{"part_number": 2, "url": f"{self.server.url}/store/p2"}],
                [{"part_number": 1, "etag": '"e1"'}, {"part_number": 1, "etag": '"e1-other"'}],
                6,
            ),
            (
                "conflicting target urls",
                [
                    {"part_number": 1, "url": f"{self.server.url}/store/p1-a"},
                    {"part_number": 1, "url": f"{self.server.url}/store/p1-b"},
                    {"part_number": 2, "url": f"{self.server.url}/store/p2"},
                ],
                [],
                6,
            ),
            (
                "out-of-range received part",
                [{"part_number": 1, "url": f"{self.server.url}/store/p1"}],
                [{"part_number": 3, "etag": '"e3"'}],
                6,
            ),
            (
                "unrequested part on batch boundary",
                [],
                [{"part_number": 33, "etag": '"e33"'}],
                132,
            ),
            (
                "empty received etag",
                [{"part_number": 2, "url": f"{self.server.url}/store/p2"}],
                [{"part_number": 1, "etag": "   "}],
                6,
            ),
            (
                "empty target url",
                [{"part_number": 1, "url": " "}],
                [{"part_number": 2, "etag": '"e2"'}],
                6,
            ),
        ]
        for name, data, received, size in cases:
            with self.subTest(name=name):
                self.server.requests.clear()
                self.server.queue(
                    "POST",
                    "/v2/spaces/spc_default/uploads",
                    {"status": 201, "json": {"id": "upl_bad_plan", "path": "/big.bin", "part_size": 4}},
                )
                self.server.queue(
                    "POST",
                    "/v2/uploads/upl_bad_plan/parts",
                    {"json": {"data": data, "received": received, "required_headers": {}}},
                )
                self.server.route("PUT", "/store/p1", {"headers": {"ETag": '"e1"'}})
                self.server.route("PUT", "/store/p2", {"headers": {"ETag": '"e2"'}})
                self.server.route("POST", "/v2/uploads/upl_bad_plan/abort", {"status": 204})

                with patch("mirabase._files.MAX_PUT_BYTES", 2):
                    with self.assertRaises(MirabaseError) as ctx:
                        self.client.files.write("/big.bin", b"x" * size)
                self.assertEqual(ctx.exception.code, "invalid_response")
                self.assertEqual([r for r in self.server.requests if r.method == "PUT"], [])
                self.assertEqual(len(self.server.to("POST", "/v2/uploads/upl_bad_plan/abort")), 1)

    def test_upload_deduplicates_identical_received_and_target_entries(self) -> None:
        self.server.queue(
            "POST",
            "/v2/spaces/spc_default/uploads",
            {"status": 201, "json": {"id": "upl_dup", "path": "/big.bin", "part_size": 4}},
        )
        self.server.queue(
            "POST",
            "/v2/uploads/upl_dup/parts",
            {
                "json": {
                    "data": [
                        {"part_number": 2, "url": f"{self.server.url}/store/p2"},
                        {"part_number": 2, "url": f"{self.server.url}/store/p2"},
                    ],
                    "received": [
                        {"part_number": 1, "etag": '"e1"'},
                        {"part_number": 1, "etag": '"e1"'},
                    ],
                    "required_headers": {},
                }
            },
        )
        self.server.route("PUT", "/store/p2", {"headers": {"ETag": '"e2"'}})
        self.server.route(
            "POST",
            "/v2/uploads/upl_dup/complete",
            {"json": {"entry": {"id": "ent_1"}, "version_id": "ver_1", "version_created": True}},
        )

        with patch("mirabase._files.MAX_PUT_BYTES", 2):
            self.client.files.write("/big.bin", b"abcdefgh")
        self.assertEqual(len(self.server.to("PUT", "/store/p2")), 1)
        complete_body = json.loads(self.server.to("POST", "/v2/uploads/upl_dup/complete")[0].body)
        self.assertEqual(
            complete_body["parts"],
            [{"part_number": 1, "etag": '"e1"'}, {"part_number": 2, "etag": '"e2"'}],
        )

    def test_upload_refresh_after_403_accepts_received_receipt_without_reputting(self) -> None:
        self.server.queue(
            "POST",
            "/v2/spaces/spc_default/uploads",
            {"status": 201, "json": {"id": "upl_403_rcpt", "path": "/big.bin", "part_size": 4}},
        )
        self.server.queue(
            "POST",
            "/v2/uploads/upl_403_rcpt/parts",
            {
                "json": {
                    "data": [{"part_number": 1, "url": f"{self.server.url}/store/old"}],
                    "received": [{"part_number": 2, "etag": '"e2"'}],
                    "required_headers": {},
                }
            },
        )
        self.server.queue(
            "POST",
            "/v2/uploads/upl_403_rcpt/parts",
            {"json": {"data": [], "received": [{"part_number": 1, "etag": '"e1-received"'}], "required_headers": {}}},
        )
        self.server.route("PUT", "/store/old", {"status": 403, "text": "expired"})
        self.server.route(
            "POST",
            "/v2/uploads/upl_403_rcpt/complete",
            {"json": {"entry": {"id": "ent_1"}, "version_id": "ver_1", "version_created": True}},
        )
        self.server.route("POST", "/v2/uploads/upl_403_rcpt/abort", {"status": 204})

        with patch("mirabase._files.MAX_PUT_BYTES", 2):
            result = self.client.files.write("/big.bin", b"abcdef")
        self.assertEqual(result["version_id"], "ver_1")
        self.assertEqual(len(self.server.to("PUT", "/store/old")), 1)
        complete_body = json.loads(self.server.to("POST", "/v2/uploads/upl_403_rcpt/complete")[0].body)
        self.assertEqual(
            complete_body["parts"],
            [{"part_number": 1, "etag": '"e1-received"'}, {"part_number": 2, "etag": '"e2"'}],
        )
        self.assertEqual(self.server.to("POST", "/v2/uploads/upl_403_rcpt/abort"), [])

    def test_upload_refresh_after_403_rejects_conflicting_plan_and_aborts(self) -> None:
        self.server.queue(
            "POST",
            "/v2/spaces/spc_default/uploads",
            {"status": 201, "json": {"id": "upl_403_bad", "path": "/big.bin", "part_size": 4}},
        )
        self.server.queue(
            "POST",
            "/v2/uploads/upl_403_bad/parts",
            {"json": {"data": [{"part_number": 1, "url": f"{self.server.url}/store/old"}], "required_headers": {}}},
        )
        self.server.queue(
            "POST",
            "/v2/uploads/upl_403_bad/parts",
            {
                "json": {
                    "data": [{"part_number": 1, "url": f"{self.server.url}/store/new"}],
                    "received": [{"part_number": 1, "etag": '"e1"'}],
                    "required_headers": {},
                }
            },
        )
        self.server.route("PUT", "/store/old", {"status": 403, "text": "expired"})
        self.server.route("POST", "/v2/uploads/upl_403_bad/abort", {"status": 204})

        with patch("mirabase._files.MAX_PUT_BYTES", 2):
            with self.assertRaises(MirabaseError) as ctx:
                self.client.files.write("/big.bin", b"abcd")
        self.assertEqual(ctx.exception.code, "invalid_response")
        self.assertIs(ctx.exception.retryable, False)
        self.assertEqual(len(self.server.to("POST", "/v2/uploads/upl_403_bad/abort")), 1)

    def test_upload_rejects_empty_or_whitespace_etag_from_part_put_and_aborts(self) -> None:
        for etag in ("", "   "):
            with self.subTest(etag=etag):
                self.server.requests.clear()
                self.server.queue(
                    "POST",
                    "/v2/spaces/spc_default/uploads",
                    {"status": 201, "json": {"id": "upl_no_etag", "path": "/big.bin", "part_size": 4}},
                )
                self.server.queue(
                    "POST",
                    "/v2/uploads/upl_no_etag/parts",
                    {"json": {"data": [{"part_number": 1, "url": f"{self.server.url}/store/p1"}], "required_headers": {}}},
                )
                self.server.route("PUT", "/store/p1", {"headers": {"ETag": etag}})
                self.server.route("POST", "/v2/uploads/upl_no_etag/complete", {"json": {"entry": {"id": "ent_1"}}})
                self.server.route("POST", "/v2/uploads/upl_no_etag/abort", {"status": 204})

                with patch("mirabase._files.MAX_PUT_BYTES", 2):
                    with self.assertRaises(MirabaseError) as ctx:
                        self.client.files.write("/big.bin", b"abcd")
                self.assertEqual(ctx.exception.code, "upload_part_no_etag")
                self.assertIs(ctx.exception.retryable, False)
                self.assertEqual(self.server.to("POST", "/v2/uploads/upl_no_etag/complete"), [])
                self.assertEqual(len(self.server.to("POST", "/v2/uploads/upl_no_etag/abort")), 1)


if __name__ == "__main__":
    unittest.main()
