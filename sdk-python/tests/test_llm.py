"""The LLM wrappers. No model is ever called here and no real Mirabase is contacted: the model clients are the
fake objects below, and Mirabase is the fake server on the loopback interface."""

from __future__ import annotations

import asyncio
import copy
import json
import threading
import time
import unittest
from types import SimpleNamespace
from typing import Any, Callable

from fake_server import FakeServer, api_error
from mirabase import AsyncMirabase, Mirabase, MirabaseConfigError, auto_memory, wrap_anthropic, wrap_openai

CONTEXT = "/v2/retrieval/context"
INGEST = "/v2/spaces/spc_default/ingest"
RENDERED = "Context retrieved from Mirabase.\n\n## Sources\n\n[c1] /notes/plan.md (knowledge)\nWe ship on Friday.\n"
BLOCK = f"<mirabase_context>\n{RENDERED.strip()}\n</mirabase_context>"
RECEIPT = {"entry_id": "ent_1", "version_id": "ver_1", "job_id": "job_1", "knowledge": {"state": "searchable"}}


def pack(**overrides: Any) -> dict[str, Any]:
    return {
        "pack_id": "pack_1",
        "items": [{"citation_id": "c1", "entry_id": "ent_9", "text": "We ship on Friday.", "source": "knowledge"}],
        "route": {"purpose": "general", "tier": "standard", "rules_fired": []},
        "tokens_used": 20,
        "budget_tokens": 4000,
        "tokenizer": "cl100k_base",
        "omitted": {},
        "scope_used": {},
        "partial": False,
        "rendered": {"text": RENDERED, "tokens": 12},
        **overrides,
    }


def ask(text: str = "When do we ship?") -> dict[str, Any]:
    return {"role": "user", "content": text}


def chat_reply(content: str | None, **extra: Any) -> dict[str, Any]:
    return {"id": "chatcmpl_1", "choices": [{"index": 0, "finish_reason": "stop", "message": {"role": "assistant", "content": content, **extra}}]}


def claude_reply(*content: Any) -> dict[str, Any]:
    blocks = [{"type": "text", "text": block} if isinstance(block, str) else block for block in content]
    return {"id": "msg_1", "role": "assistant", "stop_reason": "end_turn", "content": blocks}


def chunk(content: Any = ..., index: int = 0) -> dict[str, Any]:
    return {"object": "chat.completion.chunk", "choices": [{"index": index, "delta": {} if content is ... else {"content": content}, "finish_reason": None}]}


def text_delta(index: int, text: str) -> dict[str, Any]:
    return {"type": "content_block_delta", "index": index, "delta": {"type": "text_delta", "text": text}}


def as_objects(value: Any) -> Any:
    """The same data the way the provider SDKs hand it back: objects with attributes, not dicts."""
    if isinstance(value, dict):
        return SimpleNamespace(**{key: as_objects(item) for key, item in value.items()})
    if isinstance(value, list):
        return [as_objects(item) for item in value]
    return value


class FakeEndpoint:
    """`chat.completions` or `messages`: records what it was asked and answers from `respond`."""

    kind = "endpoint"

    def __init__(self, respond: Callable[[dict[str, Any]], Any]) -> None:
        self.calls: list[dict[str, Any]] = []
        self.positional: list[tuple[Any, ...]] = []
        self._respond = respond

    def create(self, *args: Any, **request: Any) -> Any:
        self.positional.append(args)
        self.calls.append(request)
        return self._respond(request)

    def count_tokens(self) -> int:
        return 7


class AsyncFakeEndpoint(FakeEndpoint):
    async def create(self, *args: Any, **request: Any) -> Any:  # type: ignore[override]
        self.positional.append(args)
        self.calls.append(request)
        return self._respond(request)


class FakeOpenAI:
    def __init__(self, respond: Callable[[dict[str, Any]], Any] | None = None, endpoint: type[FakeEndpoint] = FakeEndpoint) -> None:
        self.api_key = "sk-fake"
        self.completions = endpoint(respond or (lambda _request: chat_reply("Friday.")))
        self.chat = SimpleNamespace(completions=self.completions, label="chat")
        self.closed = False

    def models(self) -> list[str]:
        return ["model-a"]

    def __enter__(self) -> "FakeOpenAI":
        return self

    def __exit__(self, *exc: Any) -> None:
        self.closed = True


class FakeAnthropic:
    def __init__(self, respond: Callable[[dict[str, Any]], Any] | None = None, endpoint: type[FakeEndpoint] = FakeEndpoint) -> None:
        self.base_url = "https://fake.invalid"
        self.messages = endpoint(respond or (lambda _request: claude_reply("Friday.")))


class FakeStream:
    """What `create(stream=True)` returns: iterable, a context manager, with members of its own."""

    def __init__(self, events: list[Any], fail_at: int | None = None) -> None:
        self.events = events
        self.fail_at = fail_at
        self.response = "raw response"
        self.closed = False

    def __iter__(self) -> Any:
        for index, event in enumerate(self.events):
            if index == self.fail_at:
                raise RuntimeError("stream broke")
            yield event

    def __enter__(self) -> "FakeStream":
        return self

    def __exit__(self, *exc: Any) -> None:
        self.close()

    def close(self) -> None:
        self.closed = True


class AsyncFakeStream:
    def __init__(self, events: list[Any]) -> None:
        self.events = events
        self.response = "raw response"
        self.closed = False

    async def __aiter__(self) -> Any:
        for event in self.events:
            yield event

    async def __aenter__(self) -> "AsyncFakeStream":
        return self

    async def __aexit__(self, *exc: Any) -> None:
        await self.close()

    async def close(self) -> None:
        self.closed = True


class StubBackend:
    """A Mirabase stand-in for the cases the fake server cannot script: hanging, and blocking until released."""

    def __init__(self, context: Callable[..., Any] | None = None, ingest: Callable[..., Any] | None = None) -> None:
        self.saved: list[dict[str, Any]] = []
        self._context = context or (lambda *_args, **_kwargs: pack())
        self._ingest = ingest or (lambda *_args, **_kwargs: RECEIPT)
        self.entries = SimpleNamespace(ingest=self.ingest)

    def space_id(self, override: str | None) -> str:
        return override or "spc_default"

    def context(self, task: str, **kwargs: Any) -> Any:
        return self._context(task, **kwargs)

    def ingest(self, body: dict[str, Any], **kwargs: Any) -> Any:
        self.saved.append(body)
        return self._ingest(body, **kwargs)


class Base(unittest.TestCase):
    def setUp(self) -> None:
        self.server = FakeServer()
        self.addCleanup(self.server.stop)
        self.server.with_default_space().route("POST", CONTEXT, {"json": pack()}).route(
            "POST", INGEST, {"status": 202, "json": RECEIPT}
        )
        self.errors: list[tuple[str, BaseException]] = []
        self.wrapped: list[Any] = []

    def mirabase(self) -> Mirabase:
        client = Mirabase(api_key="mb_live_test", base_url=self.server.url, sleep=lambda _seconds: None)
        self.addCleanup(client.close)
        return client

    def options(self, **overrides: Any) -> dict[str, Any]:
        return {"session_id": "sess-1", "on_error": lambda error, stage: self.errors.append((stage, error)), **overrides}

    def openai(self, client: FakeOpenAI | None = None, **overrides: Any) -> Any:
        self.wrapped.append(wrap_openai(client or FakeOpenAI(), overrides.pop("mirabase", None) or self.mirabase(), **self.options(**overrides)))
        return self.wrapped[-1]

    def anthropic(self, client: FakeAnthropic | None = None, **overrides: Any) -> Any:
        self.wrapped.append(wrap_anthropic(client or FakeAnthropic(), overrides.pop("mirabase", None) or self.mirabase(), **self.options(**overrides)))
        return self.wrapped[-1]

    def settle(self) -> None:
        """Conversations are stored on worker threads: wait for them to finish before checking what Mirabase received
        and which errors were reported."""
        for client in self.wrapped:
            client.mirabase.flush(5)

    def sent(self, path: str) -> list[dict[str, Any]]:
        self.settle()
        return [json.loads(request.body) for request in self.server.to("POST", path)]

    def stored(self, path: str = INGEST) -> list[list[str]]:
        return [[f"{message['role']}: {message['content']}" for message in batch["messages"]] for batch in self.sent(path)]

    def error_codes(self) -> list[tuple[str, str]]:
        self.settle()
        return [(stage, getattr(error, "code", type(error).__name__)) for stage, error in self.errors]


class OpenAIContext(Base):
    def test_adds_one_system_message_after_the_callers_and_leaves_their_objects_alone(self) -> None:
        fake = FakeOpenAI()
        openai = self.openai(fake)
        messages = [
            {"role": "system", "content": "Be brief."},
            {"role": "user", "content": "Hello"},
            {"role": "assistant", "content": "Hi"},
            {"role": "user", "content": [{"type": "text", "text": "When do we ship?"}, {"type": "image_url", "image_url": {"url": "x"}}]},
        ]
        before = copy.deepcopy(messages)
        reply = openai.chat.completions.create(model="gpt-test", messages=messages, timeout=5)

        self.assertEqual(reply, chat_reply("Friday."))
        self.assertEqual(self.sent(CONTEXT), [{"task": "When do we ship?", "render": "compact", "budget_tokens": 2500, "space_ids": ["spc_default"]}])
        forwarded = fake.completions.calls[0]
        self.assertEqual(forwarded["messages"], [before[0], {"role": "system", "content": BLOCK}, *before[1:]])
        # Other parameters are forwarded unchanged, without the overrides or anything of the wrapper's.
        self.assertEqual({key: value for key, value in forwarded.items() if key != "messages"}, {"model": "gpt-test", "timeout": 5})
        # The caller's list and the dicts inside it are untouched.
        self.assertEqual(messages, before)
        self.assertIsNot(forwarded["messages"], messages)

    def test_goes_first_without_a_system_message_and_follows_developer(self) -> None:
        fake = FakeOpenAI()
        openai = self.openai(fake, retain=False)
        openai.chat.completions.create(model="m", messages=[ask()])
        openai.chat.completions.create(model="m", messages=({"role": "developer", "content": "Rules."}, ask()))
        self.assertEqual(fake.completions.calls[0]["messages"], [{"role": "system", "content": BLOCK}, ask()])
        self.assertEqual(
            fake.completions.calls[1]["messages"],
            [{"role": "developer", "content": "Rules."}, {"role": "developer", "content": BLOCK}, ask()],
        )

    def test_adds_nothing_without_user_text_or_when_the_pack_is_empty(self) -> None:
        fake = FakeOpenAI()
        openai = self.openai(fake, retain=False)
        no_user = [{"role": "system", "content": "Be brief."}]
        image_only = [{"role": "user", "content": [{"type": "image_url", "image_url": {"url": "x"}}]}]
        openai.chat.completions.create(model="m", messages=no_user)
        openai.chat.completions.create(model="m", messages=image_only)
        self.assertEqual(self.sent(CONTEXT), [])
        self.assertEqual([call["messages"] for call in fake.completions.calls], [no_user, image_only])

        # The text form of an empty pack still has a header and "nothing found"; that must not inject an empty block.
        nothing = "Context retrieved from Mirabase.\n\nNothing relevant was found.\n"
        self.server.queue("POST", CONTEXT, {"json": pack(items=[], rendered={"text": nothing, "tokens": 9})})
        openai.chat.completions.create(model="m", messages=[ask()])
        self.assertEqual(fake.completions.calls[2], {"model": "m", "messages": [ask()]})
        self.assertEqual(self.errors, [])

    def test_a_memory_view_alone_counts_and_a_long_message_is_cut_to_the_task_limit(self) -> None:
        fake = FakeOpenAI()
        openai = self.openai(fake, retain=False)
        view = {"sections": [{"kind": "preference", "text": "Prefers short answers."}]}
        self.server.queue("POST", CONTEXT, {"json": pack(items=[], memory_view=view)})
        long = "前" * 1500 + "😀" + "x" * 10
        openai.chat.completions.create(model="m", messages=[ask(long)])
        self.assertEqual(len(fake.completions.calls[0]["messages"]), 2)
        task = self.sent(CONTEXT)[0]["task"]
        self.assertEqual(len(task), 1000)
        self.assertTrue(task.endswith("😀" + "x" * 10))

    def test_memory_for_the_task_alone_counts(self) -> None:
        fake = FakeOpenAI()
        openai = self.openai(fake, retain=False)
        for_task = {"sections": [{"kind": "fact", "text": "Severely allergic to peanuts."}]}
        self.server.queue("POST", CONTEXT, {"json": pack(items=[], memory_for_task=for_task)})
        openai.chat.completions.create(model="m", messages=[ask()])
        self.assertEqual(len(fake.completions.calls[0]["messages"]), 2)

    def test_messages_given_as_a_one_shot_iterator_reach_the_provider_whole(self) -> None:
        fake = FakeOpenAI()
        openai = self.openai(fake, retain=False)
        openai.chat.completions.create(model="m", messages=iter([{"role": "system", "content": "Be brief."}, ask()]))
        self.assertEqual(
            fake.completions.calls[0]["messages"],
            [{"role": "system", "content": "Be brief."}, {"role": "system", "content": BLOCK}, ask()],
        )

    def test_messages_and_replies_may_be_sdk_objects(self) -> None:
        fake = FakeOpenAI(lambda _request: as_objects(chat_reply("Friday.")))
        openai = self.openai(fake)
        earlier = as_objects({"role": "assistant", "content": "Hi"})
        reply = openai.chat.completions.create(model="m", messages=[ask("Hello"), earlier, as_objects(ask())])
        self.assertEqual(reply.choices[0].message.content, "Friday.")
        self.assertEqual(self.sent(CONTEXT)[0]["task"], "When do we ship?")
        self.assertEqual(self.stored(), [["user: When do we ship?", "assistant: Friday."]])


class OpenAIRetain(Base):
    def test_with_background_off_the_turn_is_stored_before_create_returns(self) -> None:
        openai = self.openai(memory_instructions="Remember dates.", background=False)
        openai.chat.completions.create(model="m", messages=[{"role": "system", "content": "Be brief."}, ask()])
        # `background=False`: the save is done when `create` returns, so no flush is needed.
        (stored,) = [json.loads(request.body) for request in self.server.to("POST", INGEST)]
        self.assertEqual(stored["kind"], "conversation")
        self.assertEqual(stored["session_id"], "sess-1")
        self.assertIs(stored["redact_secrets"], True)
        self.assertEqual(stored["memory_instructions"], "Remember dates.")
        self.assertEqual(self.stored(), [["user: When do we ship?", "assistant: Friday."]])
        for message in stored["messages"]:
            self.assertRegex(message["timestamp"], r"^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}\+00:00$")
        self.assertIs(openai.mirabase.flush(), True)
        self.assertEqual(self.errors, [])

    def test_the_session_defaults_to_one_id_per_wrapper_and_redaction_can_be_turned_off(self) -> None:
        openai = self.openai(session_id=None, redact_secrets=False, recall=False)
        openai.chat.completions.create(model="m", messages=[ask("one")])
        openai.chat.completions.create(model="m", messages=[ask("two")])
        stored = self.sent(INGEST)
        self.assertEqual([batch["session_id"] for batch in stored], [openai.mirabase.session_id] * 2)
        self.assertRegex(openai.mirabase.session_id, r"^llm-[0-9a-f-]{36}$")
        self.assertIs(stored[0]["redact_secrets"], False)
        self.assertNotIn("memory_instructions", stored[0])
        self.assertEqual(self.sent(CONTEXT), [])
        self.assertNotEqual(self.openai(session_id=None).mirabase.session_id, openai.mirabase.session_id)

    def test_create_returns_before_the_save_and_flush_waits_for_it(self) -> None:
        release = threading.Event()
        self.addCleanup(release.set)
        backend = StubBackend(ingest=lambda *_args, **_kwargs: release.wait(5) and RECEIPT)
        openai = wrap_openai(FakeOpenAI(), backend, **self.options())  # type: ignore[arg-type]
        self.assertEqual(openai.chat.completions.create(model="m", messages=[ask()]), chat_reply("Friday."))
        self.assertIs(openai.mirabase.flush(timeout=0.05), False)
        release.set()
        self.assertIs(openai.mirabase.flush(), True)
        self.assertEqual(len(backend.saved), 1)
        self.assertEqual(self.errors, [])

    def test_background_saves_reach_mirabase(self) -> None:
        openai = self.openai()
        for index in range(5):
            openai.chat.completions.create(model="m", messages=[ask(f"question {index}")], mirabase={"recall": False})
        self.assertIs(openai.mirabase.flush(), True)
        self.assertEqual(len(self.sent(INGEST)), 5)

    def test_a_blocking_save_is_tried_once_and_a_background_one_is_retried(self) -> None:
        self.server.queue("POST", INGEST, api_error(503, "unavailable")).queue("POST", INGEST, api_error(503, "unavailable"))
        blocking = self.openai(recall=False, background=False)
        blocking.chat.completions.create(model="m", messages=[ask()])
        self.assertEqual(len(self.server.to("POST", INGEST)), 1)
        self.assertEqual(self.error_codes(), [("retain", "unavailable")])

        background = self.openai(recall=False)
        background.chat.completions.create(model="m", messages=[ask()])
        self.assertIs(background.mirabase.flush(), True)
        self.assertEqual(len(self.server.to("POST", INGEST)), 3)
        self.assertEqual(len(self.errors), 1)

    def test_a_tool_loop_reads_context_once_per_turn_and_stores_the_user_message_once(self) -> None:
        replies = [
            chat_reply(None, tool_calls=[{"id": "call_1", "type": "function", "function": {"name": "lookup", "arguments": "{}"}}]),
            chat_reply("Let me check the plan.", tool_calls=[{"id": "call_2", "type": "function", "function": {"name": "read", "arguments": "{}"}}]),
            chat_reply("Friday."),
            chat_reply("Still Friday."),
        ]
        fake = FakeOpenAI(lambda _request: replies.pop(0))
        openai = self.openai(fake)
        messages: list[dict[str, Any]] = [ask()]
        openai.chat.completions.create(model="m", messages=list(messages))
        messages += [{"role": "assistant", "content": None, "tool_calls": []}, {"role": "tool", "tool_call_id": "call_1", "content": "tool output"}]
        openai.chat.completions.create(model="m", messages=list(messages))
        messages += [{"role": "assistant", "content": "Let me check the plan."}, {"role": "tool", "tool_call_id": "call_2", "content": "tool output"}]
        openai.chat.completions.create(model="m", messages=list(messages))

        # Context is fetched once per turn and all three calls get the same block, keeping the provider's prompt cache
        # prefix stable.
        self.assertEqual(len(self.sent(CONTEXT)), 1)
        for call in fake.completions.calls:
            self.assertEqual(call["messages"][0], {"role": "system", "content": BLOCK})
        # The tool-only call stores nothing; the user's message is stored once with the first text reply, then only the
        # assistant's. Tool inputs and outputs are never stored.
        self.assertEqual(
            self.stored(), [["user: When do we ship?", "assistant: Let me check the plan."], ["assistant: Friday."]]
        )
        self.assertNotIn("tool output", json.dumps(self.sent(INGEST)))

        # The next turn has a new opening message: context is fetched again and the user's message is stored as usual.
        openai.chat.completions.create(model="m", messages=[*messages, {"role": "assistant", "content": "Friday."}, ask()])
        self.assertEqual(len(self.sent(CONTEXT)), 2)
        self.assertEqual(self.stored()[2], ["user: When do we ship?", "assistant: Still Friday."])


class PerCallOverrides(Base):
    def test_change_the_space_the_session_and_the_budget_and_never_reach_the_provider(self) -> None:
        self.server.route("POST", "/v2/spaces/spc_team/ingest", {"status": 202, "json": RECEIPT})
        fake = FakeOpenAI()
        openai = self.openai(fake, space="spc_home", budget_tokens=2000)
        call = {"space": "spc_team", "session_id": "sess-2", "budget_tokens": 900}
        openai.chat.completions.create(model="m", messages=[ask()], mirabase=call)

        self.assertEqual(
            self.sent(CONTEXT),
            [{"task": "When do we ship?", "render": "compact", "space_ids": ["spc_team"], "budget_tokens": 900}],
        )
        self.assertEqual(self.sent("/v2/spaces/spc_team/ingest")[0]["session_id"], "sess-2")
        forwarded = fake.completions.calls[0]
        self.assertEqual(sorted(forwarded), ["messages", "model"])
        self.assertNotRegex(json.dumps(forwarded), r"spc_team|sess-2|900")
        self.assertEqual(call, {"space": "spc_team", "session_id": "sess-2", "budget_tokens": 900})

    def test_an_empty_space_on_a_call_is_refused_and_nothing_is_read_or_stored(self) -> None:
        # Falling back to the wrapper's Space would store one end user's turn where another's are kept.
        for value in ("", "   "):
            with self.subTest(space=value):
                self.server.requests.clear()
                self.errors.clear()
                fake = FakeOpenAI()
                openai = self.openai(fake, space="spc_home")
                reply = openai.chat.completions.create(model="m", messages=[ask()], mirabase={"space": value})
                self.assertEqual(reply["choices"][0]["message"]["content"], "Friday.")
                self.assertEqual(fake.completions.calls, [{"model": "m", "messages": [ask()]}])

                memory = auto_memory(self.mirabase(), space="spc_home", **self.options())
                self.assertEqual(memory.run([ask()], lambda _messages, _context: "Friday.", mirabase={"space": value}), "Friday.")
                memory.flush(5)

                self.assertEqual([request.path for request in self.server.requests if request.method == "POST"], [])
                errors = self.error_codes()
                self.assertEqual(errors, [("recall", "invalid_space_id")] * 2)
                self.assertEqual(self.errors[0][1].action, "fix_request")  # type: ignore[attr-defined]

    def test_an_empty_space_given_to_the_wrapper_is_refused_when_it_is_made(self) -> None:
        for value in ("", "   "):
            for make, client in ((wrap_openai, FakeOpenAI()), (wrap_anthropic, FakeAnthropic())):
                with self.subTest(space=value, make=make.__name__), self.assertRaises(MirabaseConfigError) as caught:
                    make(client, self.mirabase(), space=value)  # type: ignore[operator]
                self.assertEqual((caught.exception.code, caught.exception.action), ("invalid_space_id", "fix_request"))

    def test_the_wrappers_space_and_budget_apply_when_a_call_names_none(self) -> None:
        self.server.route("POST", "/v2/spaces/spc_home/ingest", {"status": 202, "json": RECEIPT})
        openai = self.openai(space="spc_home", budget_tokens=2000)
        openai.chat.completions.create(model="m", messages=[ask()])
        self.assertEqual(self.sent(CONTEXT)[0]["space_ids"], ["spc_home"])
        self.assertEqual(self.sent(CONTEXT)[0]["budget_tokens"], 2000)
        self.assertEqual(len(self.sent("/v2/spaces/spc_home/ingest")), 1)

    def test_recall_and_retain_can_each_be_turned_off_for_one_call(self) -> None:
        fake = FakeOpenAI()
        openai = self.openai(fake)
        openai.chat.completions.create(model="m", messages=[ask()], mirabase={"recall": False})
        self.assertEqual(self.sent(CONTEXT), [])
        self.assertEqual(fake.completions.calls[0], {"model": "m", "messages": [ask()]})
        self.assertEqual(len(self.sent(INGEST)), 1)

        openai.chat.completions.create(model="m", messages=[ask()], mirabase={"retain": False})
        self.assertEqual(len(self.sent(CONTEXT)), 1)
        self.assertEqual(len(self.sent(INGEST)), 1)

        # Both off: a plain pass-through call.
        plain = openai.chat.completions.create(model="m", messages=[ask()], mirabase={"recall": False, "retain": False})
        self.assertEqual(plain, chat_reply("Friday."))
        self.assertEqual(fake.completions.calls[2], {"model": "m", "messages": [ask()]})
        self.assertEqual(len(self.sent(CONTEXT)), 1)

    def test_a_mistyped_override_is_reported_and_dropped_not_sent_on(self) -> None:
        fake = FakeOpenAI()
        openai = self.openai(fake)
        openai.chat.completions.create(model="m", messages=[ask()], mirabase={"sesion_id": "typo"})
        openai.chat.completions.create(model="m", messages=[ask()], mirabase="sess-3")
        for call in fake.completions.calls:
            self.assertEqual(sorted(call), ["messages", "model"])
        self.assertEqual(self.error_codes(), [("recall", "invalid_mirabase_argument")] * 2)
        self.assertIn("sesion_id", str(self.errors[0][1]))
        self.assertEqual([batch["session_id"] for batch in self.sent(INGEST)], ["sess-1", "sess-1"])

    def test_a_positional_call_goes_through_untouched_but_without_the_override(self) -> None:
        fake = FakeOpenAI()
        openai = self.openai(fake)
        openai.chat.completions.create("positional", model="m", mirabase={"session_id": "x"})
        self.assertEqual(fake.completions.positional, [("positional",)])
        self.assertEqual(fake.completions.calls, [{"model": "m"}])
        self.assertEqual(self.sent(CONTEXT) + self.sent(INGEST), [])


class NeverFailsTheModelCall(Base):
    def test_a_failed_context_read_sends_the_request_as_it_was(self) -> None:
        self.server.queue("POST", CONTEXT, api_error(422, "validation_error", retryable=False))
        fake = FakeOpenAI()
        openai = self.openai(fake)
        self.assertEqual(openai.chat.completions.create(model="m", messages=[ask()]), chat_reply("Friday."))
        self.assertEqual(fake.completions.calls[0], {"model": "m", "messages": [ask()]})
        self.assertEqual(self.error_codes(), [("recall", "validation_error")])
        # Storing the conversation is unaffected by a failed context fetch.
        self.assertEqual(len(self.sent(INGEST)), 1)

    def test_a_context_read_that_hangs_is_abandoned_after_the_timeout(self) -> None:
        release = threading.Event()
        self.addCleanup(release.set)
        backend = StubBackend(context=lambda *_args, **_kwargs: release.wait(10) and pack())
        fake = FakeOpenAI()
        openai = self.openai(fake, mirabase=backend, recall_timeout=0.05)
        started = time.monotonic()
        self.assertEqual(openai.chat.completions.create(model="m", messages=[ask()]), chat_reply("Friday."))
        self.assertLess(time.monotonic() - started, 2)
        self.assertEqual(fake.completions.calls[0], {"model": "m", "messages": [ask()]})
        self.assertEqual(self.error_codes(), [("recall", "recall_timeout")])

    def test_the_timeout_is_also_the_limit_on_the_request_itself(self) -> None:
        seen: list[Any] = []
        backend = StubBackend(context=lambda _task, **kwargs: seen.append(kwargs) or pack())
        self.openai(mirabase=backend, recall_timeout=1.5, retain_timeout=4.0).chat.completions.create(model="m", messages=[ask()])
        self.assertEqual(seen[0]["options"].timeout, 1.5)
        self.assertEqual(seen[0]["render"], "compact")
        self.assertEqual(seen[0]["budget_tokens"], 2500)

    def test_render_text_asks_for_the_longer_layout_and_leaves_the_budget_to_the_service(self) -> None:
        seen: list[Any] = []
        backend = StubBackend(context=lambda _task, **kwargs: seen.append(kwargs) or pack())
        self.openai(mirabase=backend, render="text").chat.completions.create(model="m", messages=[ask()])
        self.assertEqual(seen[0]["render"], "text")
        self.assertIsNone(seen[0].get("budget_tokens"))
        with self.assertRaises(ValueError):
            self.openai(mirabase=backend, render="json")

    def test_a_failed_save_is_swallowed_and_reported(self) -> None:
        self.server.queue("POST", INGEST, api_error(403, "forbidden", retryable=False))
        openai = self.openai()
        self.assertEqual(openai.chat.completions.create(model="m", messages=[ask()]), chat_reply("Friday."))
        self.assertEqual(self.error_codes(), [("retain", "forbidden")])

    def test_a_backend_that_raises_and_an_on_error_that_raises_change_nothing_for_the_caller(self) -> None:
        def explode(*_args: Any, **_kwargs: Any) -> Any:
            raise RuntimeError("blew up")

        seen: list[str] = []

        def on_error(_error: BaseException, stage: str) -> None:
            seen.append(stage)
            raise RuntimeError("callback blew up")

        openai = wrap_openai(FakeOpenAI(), StubBackend(context=explode, ingest=explode), on_error=on_error)  # type: ignore[arg-type]
        self.assertEqual(openai.chat.completions.create(model="m", messages=[ask()]), chat_reply("Friday."))
        self.assertIs(openai.mirabase.flush(5), True)
        self.assertEqual(seen, ["recall", "retain"])

    def test_the_providers_own_error_reaches_the_caller_unchanged_and_nothing_is_stored(self) -> None:
        failure = RuntimeError("429 from the provider")

        def respond(_request: dict[str, Any]) -> Any:
            raise failure

        openai = self.openai(FakeOpenAI(respond))
        with self.assertRaises(RuntimeError) as raised:
            openai.chat.completions.create(model="m", messages=[ask()])
        self.assertIs(raised.exception, failure)
        self.assertEqual(self.sent(INGEST), [])
        self.assertEqual(self.errors, [])

    def test_a_reply_in_an_unknown_shape_is_returned_as_it_is(self) -> None:
        odd = object()
        openai = self.openai(FakeOpenAI(lambda _request: odd))
        self.assertIs(openai.chat.completions.create(model="m", messages=[ask()]), odd)
        self.assertEqual(self.sent(INGEST), [])
        self.assertEqual(self.errors, [])


OPENAI_EVENTS = [
    {"object": "chat.completion.chunk", "choices": [{"index": 0, "delta": {"role": "assistant", "content": ""}, "finish_reason": None}]},
    chunk("Fri"),
    chunk(None),
    chunk("(second choice)", index=1),
    chunk("day."),
    {"object": "chat.completion.chunk", "choices": [{"index": 0, "delta": {}, "finish_reason": "stop"}]},
    {"object": "chat.completion.chunk", "choices": [], "usage": {"total_tokens": 9}},
]


class OpenAIStreaming(Base):
    def test_passes_every_event_through_in_order_and_stores_the_text_at_the_end(self) -> None:
        source = FakeStream(OPENAI_EVENTS)
        fake = FakeOpenAI(lambda _request: source)
        openai = self.openai(fake)
        stream = openai.chat.completions.create(model="m", stream=True, messages=[ask()])
        self.assertEqual(fake.completions.calls[0]["messages"][0], {"role": "system", "content": BLOCK})
        self.assertIs(fake.completions.calls[0]["stream"], True)
        # Everything else on the stream still works.
        self.assertEqual(stream.response, "raw response")

        seen = []
        for event in stream:
            seen.append(event)
            # Nothing is stored before the stream ends.
            self.assertEqual(self.sent(INGEST), [])
        self.assertEqual(len(seen), len(OPENAI_EVENTS))
        for got, expected in zip(seen, OPENAI_EVENTS):
            self.assertIs(got, expected)
        self.assertEqual(self.stored(), [["user: When do we ship?", "assistant: Friday."]])

    def test_events_may_be_sdk_objects_and_the_stream_works_as_a_context_manager(self) -> None:
        source = FakeStream(as_objects(OPENAI_EVENTS))
        openai = self.openai(FakeOpenAI(lambda _request: source))
        with openai.chat.completions.create(model="m", stream=True, messages=[ask()]) as stream:
            text = "".join(event.choices[0].delta.content or "" for event in stream if event.choices and event.choices[0].index == 0 and hasattr(event.choices[0].delta, "content"))
        self.assertEqual(text, "Friday.")
        self.assertIs(source.closed, True)
        self.assertEqual(self.stored(), [["user: When do we ship?", "assistant: Friday."]])

    def test_stopping_early_stores_nothing_and_raises_nothing(self) -> None:
        for stop in ("break", "close"):
            source = FakeStream(OPENAI_EVENTS)
            openai = self.openai(FakeOpenAI(lambda _request, source=source: source))
            stream = openai.chat.completions.create(model="m", stream=True, messages=[ask()])
            for event in stream:
                if event is OPENAI_EVENTS[1]:
                    break
            if stop == "close":
                stream.close()
                self.assertIs(source.closed, True)
                # After close, nothing is stored even if the stream is read to the end.
                list(stream)
        self.assertEqual(self.sent(INGEST), [])
        self.assertEqual(self.errors, [])

    def test_a_stream_that_breaks_raises_the_providers_error_and_stores_nothing(self) -> None:
        openai = self.openai(FakeOpenAI(lambda _request: FakeStream(OPENAI_EVENTS, fail_at=2)))
        stream = openai.chat.completions.create(model="m", stream=True, messages=[ask()])
        seen = []
        with self.assertRaisesRegex(RuntimeError, "stream broke"):
            for event in stream:
                seen.append(event)
        self.assertEqual(seen, OPENAI_EVENTS[:2])
        self.assertEqual(self.sent(INGEST), [])

    def test_with_retain_off_the_providers_stream_comes_back_untouched(self) -> None:
        source = FakeStream(OPENAI_EVENTS)
        openai = self.openai(FakeOpenAI(lambda _request: source), retain=False)
        self.assertIs(openai.chat.completions.create(model="m", stream=True, messages=[ask()]), source)


class BehavesLikeTheOriginal(Base):
    def test_other_members_pass_through_and_the_original_is_not_changed(self) -> None:
        fake = FakeOpenAI()
        original_create = fake.completions.create
        openai = self.openai(fake)
        self.assertEqual(openai.api_key, "sk-fake")
        self.assertEqual(openai.models(), ["model-a"])
        self.assertEqual(openai.chat.label, "chat")
        self.assertEqual(openai.chat.completions.kind, "endpoint")
        self.assertEqual(openai.chat.completions.count_tokens(), 7)
        self.assertIn("api_key", dir(openai))
        self.assertIn("mirabase", dir(openai))
        # Setting an attribute lands on the original client.
        openai.api_key = "sk-other"
        self.assertEqual(fake.api_key, "sk-other")
        with self.assertRaises(AttributeError):
            openai.no_such_member
        # The original client is untouched and still usable without memory.
        self.assertEqual(fake.completions.create, original_create)
        self.assertFalse(hasattr(fake, "mirabase"))
        fake.chat.completions.create(model="m", messages=[ask()])
        self.assertEqual(self.sent(CONTEXT), [])

    def test_the_wrapped_client_is_still_a_context_manager(self) -> None:
        fake = FakeOpenAI()
        with self.openai(fake) as openai:
            self.assertEqual(openai.chat.completions.create(model="m", messages=[ask()]), chat_reply("Friday."))
            self.assertEqual(len(self.sent(CONTEXT)), 1)
        self.assertIs(fake.closed, True)

    def test_says_what_is_wrong_when_the_client_or_mirabase_is_not_what_it_wraps(self) -> None:
        with self.assertRaisesRegex(MirabaseConfigError, r"chat\.completions\.create"):
            wrap_openai(SimpleNamespace(chat=SimpleNamespace()), self.mirabase())
        with self.assertRaisesRegex(MirabaseConfigError, r"messages\.create"):
            wrap_anthropic(SimpleNamespace(), self.mirabase())
        with self.assertRaisesRegex(MirabaseConfigError, "Mirabase"):
            wrap_openai(FakeOpenAI(), "mb_live_key")  # type: ignore[arg-type]


class Anthropic(Base):
    def test_appends_to_a_system_string_to_system_blocks_and_sets_it_when_absent(self) -> None:
        fake = FakeAnthropic()
        anthropic = self.anthropic(fake, retain=False)
        base = {"model": "claude-test", "max_tokens": 100, "messages": [ask()]}

        anthropic.messages.create(**base, system="Be brief.")
        self.assertEqual(fake.messages.calls[0], {**base, "system": f"Be brief.\n\n{BLOCK}"})

        blocks = [{"type": "text", "text": "Be brief."}, {"type": "text", "text": "Long reference.", "cache_control": {"type": "ephemeral"}}]
        before = copy.deepcopy(blocks)
        anthropic.messages.create(**base, system=blocks)
        # Appended last: the caller's blocks with cache breakpoints stay in front unchanged, and the caller's list does
        # not grow.
        self.assertEqual(fake.messages.calls[1]["system"], [*before, {"type": "text", "text": BLOCK}])
        self.assertEqual(blocks, before)

        anthropic.messages.create(**base)
        self.assertEqual(fake.messages.calls[2], {**base, "system": BLOCK})

        class NotGiven:
            """The SDK's marker for an argument that was not given: falsy, and not None."""

            def __bool__(self) -> bool:
                return False

        anthropic.messages.create(**base, system=NotGiven())
        self.assertEqual(fake.messages.calls[3]["system"], BLOCK)
        self.assertEqual(len(self.sent(CONTEXT)), 4)
        self.assertEqual(base["messages"], [ask()])

    def test_the_task_is_the_users_text_not_a_tool_result_and_only_reply_text_is_stored(self) -> None:
        replies = [
            claude_reply(
                {"type": "thinking", "thinking": "private reasoning", "signature": "sig"},
                "I'll look that up.",
                {"type": "tool_use", "id": "toolu_1", "name": "lookup", "input": {"q": "ship"}},
            ),
            as_objects(claude_reply("It ships ", {"type": "text", "text": "on Friday.", "citations": []})),
        ]
        fake = FakeAnthropic(lambda _request: replies.pop(0))
        anthropic = self.anthropic(fake)
        opening = {
            "role": "user",
            "content": [
                {"type": "image", "source": {"type": "base64", "media_type": "image/png", "data": "AAAA"}},
                {"type": "text", "text": "When do we ship?"},
            ],
        }
        anthropic.messages.create(model="c", max_tokens=100, messages=[opening])
        anthropic.messages.create(
            model="c",
            max_tokens=100,
            messages=[
                opening,
                {"role": "assistant", "content": [{"type": "tool_use", "id": "toolu_1", "name": "lookup", "input": {}}]},
                {"role": "user", "content": [{"type": "tool_result", "tool_use_id": "toolu_1", "content": "tool output"}]},
                {"role": "system", "content": "Terse mode."},
            ],
        )
        self.assertEqual(self.sent(CONTEXT), [{"task": "When do we ship?", "render": "compact", "budget_tokens": 2500, "space_ids": ["spc_default"]}])
        self.assertEqual(fake.messages.calls[1]["system"], BLOCK)
        self.assertEqual(
            self.stored(), [["user: When do we ship?", "assistant: I'll look that up."], ["assistant: It ships on Friday."]]
        )
        self.assertNotRegex(json.dumps(self.sent(INGEST)), r"private reasoning|tool output|AAAA|toolu_1")

    def test_text_blocks_either_side_of_a_tool_call_are_stored_on_separate_lines(self) -> None:
        fake = FakeAnthropic(lambda _request: claude_reply("Checking.", {"type": "tool_use", "id": "toolu_1", "name": "lookup", "input": {}}, "Done."))
        self.anthropic(fake, recall=False).messages.create(model="c", max_tokens=100, messages=[ask()])
        self.assertEqual(self.stored(), [["user: When do we ship?", "assistant: Checking.\nDone."]])

    def test_streaming_passes_every_event_through_and_stores_the_text_deltas(self) -> None:
        events = [
            {"type": "message_start", "message": {"id": "msg_1", "role": "assistant", "content": []}},
            {"type": "content_block_start", "index": 0, "content_block": {"type": "thinking", "thinking": ""}},
            {"type": "content_block_delta", "index": 0, "delta": {"type": "thinking_delta", "thinking": "private reasoning"}},
            {"type": "content_block_delta", "index": 0, "delta": {"type": "signature_delta", "signature": "sig"}},
            {"type": "content_block_stop", "index": 0},
            {"type": "content_block_start", "index": 1, "content_block": {"type": "text", "text": ""}},
            text_delta(1, "Checking"),
            text_delta(1, "."),
            {"type": "content_block_stop", "index": 1},
            {"type": "content_block_start", "index": 2, "content_block": {"type": "tool_use", "id": "toolu_1", "name": "lookup", "input": {}}},
            {"type": "content_block_delta", "index": 2, "delta": {"type": "input_json_delta", "partial_json": '{"q":"tool input"}'}},
            {"type": "content_block_stop", "index": 2},
            {"type": "content_block_start", "index": 3, "content_block": {"type": "text", "text": ""}},
            text_delta(3, "Friday."),
            {"type": "content_block_stop", "index": 3},
            {"type": "message_delta", "delta": {"stop_reason": "end_turn"}, "usage": {"output_tokens": 9}},
            {"type": "message_stop"},
        ]
        for shape in (events, as_objects(events)):
            self.server.requests.clear()
            fake = FakeAnthropic(lambda _request, shape=shape: FakeStream(shape))
            anthropic = self.anthropic(fake)
            stream = anthropic.messages.create(model="c", max_tokens=100, stream=True, system="Be brief.", messages=[ask()])
            self.assertEqual(fake.messages.calls[0]["system"], f"Be brief.\n\n{BLOCK}")
            seen = list(stream)
            self.assertEqual(len(seen), len(shape))
            for got, expected in zip(seen, shape):
                self.assertIs(got, expected)
            self.assertEqual(self.stored(), [["user: When do we ship?", "assistant: Checking.\nFriday."]])
            self.assertNotRegex(json.dumps(self.sent(INGEST)), r"private reasoning|tool input")

    def test_stopping_a_stream_early_stores_nothing_and_other_members_pass_through(self) -> None:
        fake = FakeAnthropic(lambda _request: FakeStream([text_delta(0, "Fri"), text_delta(0, "day.")]))
        anthropic = self.anthropic(fake)
        for _event in anthropic.messages.create(model="c", max_tokens=100, stream=True, messages=[ask()]):
            break
        self.assertEqual(self.sent(INGEST), [])
        self.assertEqual(self.errors, [])
        self.assertEqual(anthropic.messages.count_tokens(), 7)
        self.assertEqual(anthropic.base_url, "https://fake.invalid")


class AsyncClients(Base):
    def test_an_async_openai_client_gets_context_and_stores_the_turn(self) -> None:
        fake = FakeOpenAI(endpoint=AsyncFakeEndpoint)
        openai = self.openai(fake)

        async def run() -> Any:
            return await openai.chat.completions.create(model="m", messages=[ask()], mirabase={"session_id": "sess-9"})

        self.assertEqual(asyncio.run(run()), chat_reply("Friday."))
        self.assertEqual(fake.completions.calls[0], {"model": "m", "messages": [{"role": "system", "content": BLOCK}, ask()]})
        self.assertEqual(self.stored(), [["user: When do we ship?", "assistant: Friday."]])
        self.assertEqual(self.sent(INGEST)[0]["session_id"], "sess-9")

    def test_an_async_mirabase_client_is_accepted(self) -> None:
        fake = FakeAnthropic(endpoint=AsyncFakeEndpoint)
        amb = AsyncMirabase(api_key="mb_live_test", base_url=self.server.url)
        anthropic = wrap_anthropic(fake, amb, **self.options())
        self.wrapped.append(anthropic)  # so stored() waits for the background save, like every other test

        async def run() -> Any:
            return await anthropic.messages.create(model="c", max_tokens=100, system="Be brief.", messages=[ask()])

        self.assertEqual(asyncio.run(run()), claude_reply("Friday."))
        self.assertEqual(fake.messages.calls[0]["system"], f"Be brief.\n\n{BLOCK}")
        self.assertEqual(self.stored(), [["user: When do we ship?", "assistant: Friday."]])

    def test_async_streaming_passes_events_through_and_stores_at_the_end(self) -> None:
        source = AsyncFakeStream(OPENAI_EVENTS)
        openai = self.openai(FakeOpenAI(lambda _request: source, endpoint=AsyncFakeEndpoint))

        async def run() -> list[Any]:
            seen = []
            async with await openai.chat.completions.create(model="m", stream=True, messages=[ask()]) as stream:
                self.assertEqual(stream.response, "raw response")
                async for event in stream:
                    seen.append(event)
            return seen

        seen = asyncio.run(run())
        self.assertEqual(len(seen), len(OPENAI_EVENTS))
        for got, expected in zip(seen, OPENAI_EVENTS):
            self.assertIs(got, expected)
        self.assertIs(source.closed, True)
        self.assertEqual(self.stored(), [["user: When do we ship?", "assistant: Friday."]])

    def test_async_stopping_early_stores_nothing(self) -> None:
        openai = self.openai(FakeOpenAI(lambda _request: AsyncFakeStream(OPENAI_EVENTS), endpoint=AsyncFakeEndpoint))

        async def run() -> None:
            stream = await openai.chat.completions.create(model="m", stream=True, messages=[ask()])
            async for event in stream:
                if event is OPENAI_EVENTS[1]:
                    break
            await stream.close()

        asyncio.run(run())
        self.assertEqual(self.sent(INGEST), [])
        self.assertEqual(self.errors, [])

    def test_async_memory_failures_and_a_hanging_read_do_not_fail_or_block_the_call(self) -> None:
        release = threading.Event()
        self.addCleanup(release.set)

        def explode(*_args: Any, **_kwargs: Any) -> Any:
            raise RuntimeError("blew up")

        backend = StubBackend(context=lambda *_args, **_kwargs: release.wait(10) and pack(), ingest=explode)
        fake = FakeOpenAI(endpoint=AsyncFakeEndpoint)
        openai = self.openai(fake, mirabase=backend, recall_timeout=0.05)

        async def run() -> tuple[Any, int]:
            ticks = 0

            async def tick() -> None:
                nonlocal ticks
                while True:
                    await asyncio.sleep(0.005)
                    ticks += 1

            ticking = asyncio.create_task(tick())
            reply = await openai.chat.completions.create(model="m", messages=[ask()])
            ticking.cancel()
            return reply, ticks

        started = time.monotonic()
        reply, ticks = asyncio.run(run())
        release.set()
        self.assertEqual(reply, chat_reply("Friday."))
        self.assertEqual(fake.completions.calls[0], {"model": "m", "messages": [ask()]})
        # The event loop keeps turning while the context is awaited.
        self.assertGreater(ticks, 2)
        self.assertLess(time.monotonic() - started, 5)
        self.assertEqual(self.error_codes(), [("recall", "recall_timeout"), ("retain", "RuntimeError")])

    def test_the_providers_error_reaches_an_async_caller_unchanged(self) -> None:
        failure = RuntimeError("429 from the provider")

        def respond(_request: dict[str, Any]) -> Any:
            raise failure

        openai = self.openai(FakeOpenAI(respond, endpoint=AsyncFakeEndpoint))

        async def run() -> None:
            await openai.chat.completions.create(model="m", messages=[ask()])

        with self.assertRaises(RuntimeError) as raised:
            asyncio.run(run())
        self.assertIs(raised.exception, failure)
        self.assertEqual(self.sent(INGEST), [])


if __name__ == "__main__":
    unittest.main()
