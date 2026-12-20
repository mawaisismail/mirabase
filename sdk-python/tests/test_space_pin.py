"""A client pinned to a Space reads that Space only, in every call that takes a Space filter.

At one point ``search``, ``context`` and ``answer`` honoured the pin, but ``entries.list`` and
``memories.list`` on a pinned client still listed every Space the key can read, so per-user code leaked across
users. The list of calls with a Space filter is read from the generated client, not written down by hand: a new
operation with a Space filter fails ``test_every_space_filter_is_pinned_or_exempt`` until it is pinned here.
"""

from __future__ import annotations

import inspect
import json
import os
import re
import typing
import unittest
from collections.abc import Iterable
from typing import Any, Callable
from unittest import mock

from fake_server import FakeServer
from mirabase import DEFAULT_BASE_URL, AsyncMirabase, Mirabase, MirabaseConfigError
from mirabase._generated.operations import OPERATIONS, DeveloperOperations
from mirabase._resource import Resource

SPACE_NAME = re.compile(r"space")


def _typed_dict_keys(annotation: Any) -> set[str]:
    """Keys of a request body type, through ``X | None`` and unions of bodies."""
    keys: set[str] = set()
    for candidate in typing.get_args(annotation) or (annotation,):
        if typing.is_typeddict(candidate):
            keys |= set(candidate.__required_keys__) | set(candidate.__optional_keys__)
    return keys


def space_filters_in_generated_client() -> dict[str, set[str]]:
    """Operation id -> the Space-filter fields it takes in its query or body. A ``{space_id}`` in the path is not a
    filter: the resources always fill it from the pinned Space, else the default Space."""
    found: dict[str, set[str]] = {}
    for name, method in inspect.getmembers(DeveloperOperations, inspect.isfunction):
        if name.startswith("_"):
            continue
        ids = re.findall(r'OPERATIONS\["([A-Za-z]+_[A-Za-z]+)"\]', inspect.getsource(method))
        assert len(set(ids)) == 1, name
        operation = OPERATIONS[ids[0]]
        fields: set[str] = set()
        for parameter in inspect.signature(method).parameters:
            if parameter == "body":
                # Only the body's annotation is evaluated: the module's other forward references need not resolve.
                annotation = method.__annotations__["body"]
                body = eval(annotation, method.__globals__) if isinstance(annotation, str) else annotation
                fields |= {f"body.{key}" for key in _typed_dict_keys(body) if SPACE_NAME.search(key)}
            elif SPACE_NAME.search(parameter) and "{" + parameter + "}" not in operation["path"]:
                fields.add(f"query.{parameter}")
        if fields:
            found[ids[0]] = fields
    return found


ENTRY_PAGE = {"json": {"data": []}}


def _first(paginator: Any) -> None:
    for _ in paginator:
        break


# Operation id -> (field, call on a client, call naming spc_y, call with spaces="all" or None when the call has no
# such spelling). Each call returns nothing; the fake server records the request.
Call = Callable[[Mirabase], None]
PINNED: dict[str, tuple[str, Call, Call, Call | None]] = {
    "Entries_list": (
        "query.space_id",
        lambda mb: _first(mb.entries.list()),
        lambda mb: _first(mb.entries.list(space="spc_y")),
        lambda mb: _first(mb.entries.list(spaces="all")),
    ),
    "Memories_list": (
        "query.space_id",
        lambda mb: _first(mb.memories.list()),
        lambda mb: _first(mb.memories.list(space="spc_y")),
        lambda mb: _first(mb.memories.list(spaces="all")),
    ),
    "ForgetRequests_list": (
        "query.space_id",
        lambda mb: _first(mb.memories.forget_requests()),
        lambda mb: _first(mb.memories.forget_requests(space="spc_y")),
        lambda mb: _first(mb.memories.forget_requests(spaces="all")),
    ),
    "Audit_events": (
        "query.space_id",
        lambda mb: _first(mb.audit.events()),
        lambda mb: _first(mb.audit.events(space="spc_y")),
        lambda mb: _first(mb.audit.events(spaces="all")),
    ),
    "Retrieval_search": (
        "body.space_ids",
        lambda mb: mb.search("q"),
        lambda mb: mb.search("q", space="spc_y"),
        lambda mb: mb.search("q", spaces="all"),
    ),
    "Retrieval_buildContext": (
        "body.space_ids",
        lambda mb: mb.context("t"),
        lambda mb: mb.context("t", space="spc_y"),
        lambda mb: mb.context("t", spaces="all"),
    ),
    "Retrieval_answer": (
        "body.space_ids",
        lambda mb: mb.answer("w"),
        lambda mb: mb.answer("w", space="spc_y"),
        lambda mb: mb.answer("w", spaces="all"),
    ),
    # One entity's facts, pinned like the TypeScript SDK's `mb.knowledge.entity(id)`.
    "Knowledge_entity": (
        "query.space_id",
        lambda mb: mb.knowledge.entity("ent_1"),
        lambda mb: mb.knowledge.entity("ent_1", space="spc_y"),
        lambda mb: mb.knowledge.entity("ent_1", spaces="all"),
    ),
    # A project or agent memory with no `space_id` goes to the client's Space; an account memory has none.
    "Memories_create": (
        "body.space_id",
        lambda mb: mb.memories.create({"scope": "project", "kind": "note", "text": "t"}),
        lambda mb: mb.memories.create({"scope": "project", "kind": "note", "text": "t", "space_id": "spc_y"}),
        None,
    ),
}

EXEMPT: dict[str, str] = {
    "ApiKeys_create": "allowed_space_ids grants Spaces to the new key; it is not a filter on what this call reads",
    # Same exemptions as the TypeScript SDK (`sdk/src/developer/space-pin.test.ts`), added at the merge: the Python
    # list had not been updated when usage control added the two operations.
    "UsageControl_usage": "space_id narrows the account's token report (billing, account-wide); a pinned Space must not hide the rest of the bill",
    "UsageControl_exportUsage": "space_id narrows the account's token report (billing, account-wide); a pinned Space must not hide the rest of the bill",
}

ROUTES = {
    "Entries_list": ("GET", "/v2/entries", ENTRY_PAGE),
    "Memories_list": ("GET", "/v2/memories", ENTRY_PAGE),
    "ForgetRequests_list": ("GET", "/v2/forget-requests", ENTRY_PAGE),
    "Audit_events": ("GET", "/v2/audit/events", ENTRY_PAGE),
    "Retrieval_search": ("POST", "/v2/retrieval/search", {"json": {"data": []}}),
    "Retrieval_buildContext": ("POST", "/v2/retrieval/context", {"json": {"pack_id": "pack_1", "items": []}}),
    "Retrieval_answer": ("POST", "/v2/retrieval/answer", {"json": {"status": "answered", "answer": "a", "citations": []}}),
    "Memories_create": ("POST", "/v2/memories", {"status": 201, "json": {"id": "mem_1", "scope": "project"}}),
    "Knowledge_entity": ("GET", "/v2/knowledge/entities/ent_1", {"json": {"id": "ent_1", "facts": []}}),
}


class SpacePin(unittest.TestCase):
    def setUp(self) -> None:
        self.server = FakeServer().with_default_space()
        self.addCleanup(self.server.stop)
        for method, path, reply in ROUTES.values():
            self.server.route(method, path, reply)

    def client(self, **options: Any) -> Mirabase:
        return Mirabase(api_key="mb_live_test", base_url=self.server.url, **options)

    def sent(self, operation: str) -> list[Any]:
        """The Space filter of each request sent for ``operation``: a query value, a body list, or None."""
        method, path, _ = ROUTES[operation]
        field = PINNED[operation][0]
        place, name = field.split(".")
        values = []
        for request in self.server.to(method, path):
            values.append(request.query.get(name) if place == "query" else json.loads(request.body).get(name))
        return values

    def test_every_space_filter_is_pinned_or_exempt(self) -> None:
        found = space_filters_in_generated_client()
        self.assertEqual(set(found), set(PINNED) | set(EXEMPT), "pin the new operation's SDK method, or exempt it with a reason")
        for operation, (field, *_rest) in PINNED.items():
            self.assertIn(field, found[operation], operation)
        self.assertEqual(set(OPERATIONS) >= set(ROUTES), True)

    def test_a_pinned_client_sends_its_space(self) -> None:
        for operation, (field, call, _named, _all) in PINNED.items():
            with self.subTest(operation=operation):
                call(self.client().space("spc_x"))
                call(self.client(space="spc_x"))
                expected = ["spc_x"] if field.endswith("space_ids") else "spc_x"
                self.assertEqual(self.sent(operation), [expected, expected])

    def test_a_call_that_names_a_space_or_all_overrides_the_pin(self) -> None:
        for operation, (field, _call, named, everything) in PINNED.items():
            with self.subTest(operation=operation):
                pinned = self.client().space("spc_x")
                named(pinned)
                if everything is not None:
                    everything(pinned)
                expected: list[Any] = [["spc_y"] if field.endswith("space_ids") else "spc_y"]
                if everything is not None:
                    expected.append(None)
                self.assertEqual(self.sent(operation), expected)

    def test_a_client_that_is_not_pinned_lists_every_space(self) -> None:
        mb = self.client()
        for operation in ("Entries_list", "Memories_list", "Audit_events"):
            PINNED[operation][1](mb)
            self.assertEqual(self.sent(operation), [None], operation)

    def test_spaces_on_a_list_takes_only_all(self) -> None:
        with self.assertRaises(MirabaseConfigError) as caught:
            _first(self.client().space("spc_x").entries.list(spaces=["spc_y"]))  # type: ignore[arg-type]
        self.assertEqual(caught.exception.code, "invalid_spaces")
        self.assertEqual(self.server.to("GET", "/v2/entries"), [])

    def test_space_and_the_space_options_refuse_an_invalid_id_before_any_request(self) -> None:
        mb = self.client()
        for value in (None, "", "   ", "\t\n", 42, True, object()):
            with self.subTest(call="space", value=value):
                with self.assertRaises(MirabaseConfigError) as caught:
                    mb.space(value)  # type: ignore[arg-type]
                self.assertEqual(
                    (caught.exception.code, caught.exception.action), ("invalid_space_id", "fix_request")
                )
        for value in ("", "   ", "\t\n", 42, True, object()):
            for option in ("space", "space_id"):
                with self.subTest(option=option, value=value):
                    with self.assertRaises(MirabaseConfigError) as caught:
                        self.client(**{option: value})
                    self.assertEqual(
                        (caught.exception.code, caught.exception.action), ("invalid_space_id", "fix_request")
                    )
        async_mb = AsyncMirabase(api_key="mb_live_test", base_url=self.server.url)
        for construct in (
            lambda: AsyncMirabase(api_key="mb_live_test", base_url=self.server.url, space=""),
            lambda: async_mb.space(""),
        ):
            with self.assertRaises(MirabaseConfigError) as caught:
                construct()
            self.assertEqual(
                (caught.exception.code, caught.exception.action), ("invalid_space_id", "fix_request")
            )
        self.assertEqual(self.server.requests, [])

    def test_the_async_client_keeps_the_pin_on_lists(self) -> None:
        import asyncio

        async def run() -> None:
            mb = AsyncMirabase(api_key="mb_live_test", base_url=self.server.url).space("spc_x")
            async for _ in mb.entries.list():
                break
            async for _ in mb.memories.list():
                break

        asyncio.run(run())
        self.assertEqual(self.sent("Entries_list"), ["spc_x"])
        self.assertEqual(self.sent("Memories_list"), ["spc_x"])

    def test_an_agent_memory_goes_to_the_pinned_space(self) -> None:
        self.client().space("spc_x").memories.create({"scope": "agent", "kind": "note", "text": "t"})
        self.client(space="spc_x").memories.create({"scope": "agent", "kind": "note", "text": "t"})
        self.assertEqual(self.sent("Memories_create"), ["spc_x", "spc_x"])

    def test_an_agent_memory_from_a_client_that_is_not_pinned_goes_to_the_default_space(self) -> None:
        self.client().memories.create({"scope": "agent", "kind": "note", "text": "t"})
        self.assertEqual(self.sent("Memories_create"), ["spc_default"])

    def test_an_agent_memory_that_names_a_space_keeps_it(self) -> None:
        self.client().space("spc_x").memories.create({"scope": "agent", "kind": "note", "text": "t", "space_id": "spc_y"})
        self.assertEqual(self.sent("Memories_create"), ["spc_y"])

    def test_an_account_memory_carries_no_space(self) -> None:
        self.client().space("spc_x").memories.create({"scope": "account", "kind": "note", "text": "t"})
        self.client().memories.create({"scope": "account", "kind": "note", "text": "t"})
        self.assertEqual(self.sent("Memories_create"), [None, None])


def _resources(owner: Any, prefix: str, seen: set[int]) -> Any:
    """Every resource reachable from a client, nested ones (``entries.dreams``) included."""
    for name, value in vars(owner).items():
        if isinstance(value, Resource) and id(value) not in seen:
            seen.add(id(value))
            yield prefix + name, value
            yield from _resources(value, prefix + name + ".", seen)


class EmptySpaceOnACall(unittest.TestCase):
    """``space=""`` on one call is refused, like ``mb.space("")``. It used to fall back to the pinned Space, then the
    default Space, so ``purge_trash(space="")`` emptied the trash of a Space the caller did not name."""

    def setUp(self) -> None:
        self.server = FakeServer().with_default_space()
        self.addCleanup(self.server.stop)

    def assert_refused(self, run: Callable[..., Any], *args: Any, **kwargs: Any) -> None:
        with self.assertRaises(MirabaseConfigError) as caught:
            result = run(*args, **kwargs)
            # A list is lazy: the Space is resolved when its first page is fetched.
            if isinstance(result, Iterable) and not isinstance(result, (str, bytes, dict, list)):
                _first(result)
        self.assertEqual((caught.exception.code, caught.exception.action), ("invalid_space_id", "fix_request"))

    def test_every_method_that_takes_space_refuses_an_empty_one_before_any_request(self) -> None:
        checked = []
        for pinned in (None, "spc_x"):
            mb = Mirabase(api_key="mb_live_test", base_url=self.server.url, space=pinned)
            # The client's own methods (remember, recall) and resources called directly (search, context, answer)
            # count too.
            for resource, value in [("mb", mb), *_resources(mb, "", set())]:
                for name, method in inspect.getmembers(value, inspect.ismethod):
                    parameters = inspect.signature(method).parameters
                    if (name.startswith("_") and name != "__call__") or "space" not in parameters:
                        continue
                    required = {
                        key: "x"
                        for key, parameter in parameters.items()
                        if parameter.default is inspect.Parameter.empty
                        and parameter.kind not in (parameter.VAR_POSITIONAL, parameter.VAR_KEYWORD)
                    }
                    for space in ("", "   "):
                        with self.subTest(method=f"{resource}.{name}", pinned=pinned, space=space):
                            self.assert_refused(method, space=space, **required)
                    checked.append(f"{resource}.{name}")
        # A rename of `space` or of the resources would make this test check nothing.
        self.assertGreater(len(set(checked)), 60)
        self.assertLessEqual({"entries.purge_trash", "search.__call__", "mb.remember"}, set(checked))
        self.assertEqual(self.server.requests, [])

    def test_purge_trash_and_delete_with_an_empty_space_send_nothing(self) -> None:
        for space in ("spc_x", "spc_default"):
            self.server.route("POST", f"/v2/spaces/{space}/trash/purge", {"json": {"purged": 1, "has_more": False}})
        unpinned = Mirabase(api_key="mb_live_test", base_url=self.server.url)
        for mb in (unpinned, unpinned.space("spc_x")):
            self.assert_refused(mb.entries.purge_trash, space="")
            self.assert_refused(mb.entries.delete, {"path": "/a.md", "space": ""})
            self.assert_refused(mb.entries.delete, {"path": "/a.md", "space_id": ""})
            self.assert_refused(mb.space_id, "")
        self.assertEqual(self.server.requests, [])

    def test_an_entry_by_path_takes_space_or_its_alias_space_id(self) -> None:
        # ``space_id`` used to be ignored here, so the Entry was looked up in the pinned Space.
        self.server.route("HEAD", "/v2/spaces/spc_y/files", {"headers": {"Mirabase-Entry-Id": "ent_y"}})
        self.server.route("DELETE", "/v2/entries/ent_y", {"json": {"entry_id": "ent_y", "deleted": True}})
        mb = Mirabase(api_key="mb_live_test", base_url=self.server.url).space("spc_x")
        with self.assertRaises(MirabaseConfigError) as caught:
            mb.entries.delete({"path": "/a.md", "space": "spc_y", "space_id": "spc_z"})
        self.assertEqual(caught.exception.code, "conflicting_space")
        self.assertEqual(self.server.requests, [])
        mb.entries.delete({"path": "/a.md", "space_id": "spc_y"})
        self.assertEqual([(r.method, r.path) for r in self.server.requests], [
            ("HEAD", "/v2/spaces/spc_y/files"),
            ("DELETE", "/v2/entries/ent_y"),
        ])

    def test_the_async_client_refuses_an_empty_space_on_a_call(self) -> None:
        import asyncio

        async def run() -> None:
            for mb in (
                AsyncMirabase(api_key="mb_live_test", base_url=self.server.url),
                AsyncMirabase(api_key="mb_live_test", base_url=self.server.url).space("spc_x"),
            ):
                hook = {"url": "https://example.com/hook", "events": ["entry.created"]}
                for call, args, kwargs in (
                    (mb.entries.purge_trash, (), {"space": ""}),
                    (mb.webhooks.create, (hook,), {"space": ""}),
                    (mb.space_id, ("",), {}),
                ):
                    with self.assertRaises(MirabaseConfigError) as caught:
                        await call(*args, **kwargs)
                    self.assertEqual(caught.exception.code, "invalid_space_id")
                with self.assertRaises(MirabaseConfigError) as caught:
                    async for _ in mb.snapshots.list(space=""):
                        break
                self.assertEqual(caught.exception.code, "invalid_space_id")

        asyncio.run(run())
        self.assertEqual(self.server.requests, [])


class BaseUrlFromEnvironment(unittest.TestCase):
    def setUp(self) -> None:
        self.server = FakeServer()
        self.addCleanup(self.server.stop)
        self.server.route("GET", "/v2/whoami", {"json": {"tenant_id": "t"}})

    def test_mirabase_api_url_is_used_when_no_base_url_is_given(self) -> None:
        with mock.patch.dict(os.environ, {"MIRABASE_API_KEY": "mb_live_env", "MIRABASE_API_URL": self.server.url}):
            Mirabase().whoami()
        self.assertEqual(len(self.server.to("GET", "/v2/whoami")), 1)

    def test_an_explicit_base_url_wins(self) -> None:
        with mock.patch.dict(os.environ, {"MIRABASE_API_URL": "http://127.0.0.1:9/never"}):
            Mirabase(api_key="mb_live_test", base_url=self.server.url).whoami()
        self.assertEqual(len(self.server.to("GET", "/v2/whoami")), 1)

    def test_unset_or_empty_falls_back_to_the_default(self) -> None:
        for value in (None, "", "   "):
            environment = {key: item for key, item in os.environ.items() if key != "MIRABASE_API_URL"}
            if value is not None:
                environment["MIRABASE_API_URL"] = value
            with self.subTest(value=value), mock.patch.dict(os.environ, environment, clear=True):
                client = Mirabase(api_key="mb_live_test")
                self.assertEqual(client.http._base_url, DEFAULT_BASE_URL)


if __name__ == "__main__":
    unittest.main()
