import logging
import time
from typing import Any

from crewai import Agent, Crew, Task
from crewai.llms.base_llm import BaseLLM
from crewai.memory.unified_memory import Memory
from fake_server import api_error
from fakes import body, client_for, hit, receipt

from mirabase_crewai import MirabaseMemory

INGEST = "/v2/spaces/spc_default/ingest"
SEARCH = "/v2/retrieval/search"


class ScriptedLLM(BaseLLM):
    """An LLM that answers from a script and remembers the prompts. No network, no paid call."""

    replies: list[str] = []
    prompts: list[str] = []

    def call(self, messages, tools=None, callbacks=None, available_functions=None, **kwargs: Any) -> str:
        text = messages if isinstance(messages, str) else "\n".join(str(m.get("content", "")) for m in messages)
        self.prompts.append(text)
        return self.replies.pop(0) if self.replies else "Final Answer: done"


def test_is_a_crewai_memory_with_no_local_store(server, tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    memory = MirabaseMemory(client_for(server))
    assert isinstance(memory, Memory)
    assert memory.list_records() == [] and memory.list_scopes() == []
    # Nothing local: no vector store directory, no embedder.
    assert list(tmp_path.iterdir()) == []


def test_remember_stores_one_item_and_returns_its_record(server):
    server.route("POST", INGEST, {"json": receipt})
    memory = MirabaseMemory(client_for(server), session_id="crew-1", memory_instructions="Keep decisions.")
    record = memory.remember("We ship on Friday.", agent_role="Planner", metadata={"project": "launch", "n": 3})
    assert record is not None and record.id == "ent_conv" and record.content == "We ship on Friday."
    assert body(server.to("POST", INGEST)[0]) == {
        "kind": "conversation",
        "session_id": "crew-1",
        "messages": [{"role": "assistant", "content": "We ship on Friday."}],
        "metadata": {"source": "crewai", "agent_role": "Planner", "project": "launch"},
        "redact_secrets": True,
        "memory_instructions": "Keep decisions.",
    }


def test_remember_many_stores_in_the_background_and_drain_waits(server):
    server.route("POST", INGEST, {"json": receipt})
    memory = MirabaseMemory(client_for(server))
    assert memory.extract_memories("Task: plan\nResult: Friday") == ["Task: plan\nResult: Friday"]
    assert memory.remember_many(["one", " ", "two"]) == []
    memory.drain_writes()
    messages = body(server.to("POST", INGEST)[0])["messages"]
    assert messages == [{"role": "assistant", "content": "one"}, {"role": "assistant", "content": "two"}]


def test_a_failed_background_store_is_logged_not_raised(server, caplog):
    server.route("POST", INGEST, api_error(500, "internal"))
    memory = MirabaseMemory(client_for(server))
    with caplog.at_level(logging.WARNING, logger="mirabase_crewai"):
        memory.remember_many(["one"])
        memory.drain_writes()
    assert "could not store crew memories" in caplog.text


def test_read_only_stores_nothing(server):
    memory = MirabaseMemory(client_for(server), read_only=True)
    assert memory.remember("x") is None and memory.remember_many(["x"]) == []
    memory.drain_writes()
    assert server.to("POST", INGEST) == []


def test_recall_searches_with_memories_and_cites(server):
    server.route("POST", SEARCH, {"json": {"data": [hit(1, "We ship on Friday.")]}})
    memory = MirabaseMemory(client_for(server), spaces="all")
    matches = memory.recall("When do we ship?" * 200, limit=80)
    assert matches[0].record.content == "We ship on Friday."
    assert matches[0].record.metadata["path"] == "/notes/1.md" and matches[0].score == 0.9
    sent = body(server.to("POST", SEARCH)[0])
    assert sent["include"] == ["memory"] and sent["limit"] == 50 and len(sent["query"]) <= 1000
    assert "space_ids" not in sent


def test_recall_refuses_controls_it_cannot_honour(server):
    memory = MirabaseMemory(client_for(server))
    for kwargs in ({"scope": "/crew/x"}, {"categories": ["diet"]}, {"source": "user-1"}, {"include_private": True}):
        try:
            memory.recall("anything", **kwargs)
        except ValueError as error:
            assert "does not support" in str(error) and "space_for" in str(error)
        else:
            raise AssertionError(f"expected ValueError for {kwargs}")
    # A scope view (memory.scope(...)) narrows recall too, so it is refused the same way.
    try:
        memory.scope("/team").recall("anything")
    except ValueError:
        pass
    else:
        raise AssertionError("expected ValueError for a scope view")
    assert server.to("POST", SEARCH) == []


def test_recall_accepts_the_root_scope_and_either_depth(server):
    server.route("POST", SEARCH, {"json": {"data": [hit(1, "x")]}})
    memory = MirabaseMemory(client_for(server))
    assert len(memory.recall("q", scope="/", depth="shallow")) == 1
    assert len(memory.recall("q", depth="deep")) == 1


def test_a_failed_recall_returns_nothing(server, caplog):
    server.route("POST", SEARCH, api_error(503, "unavailable"))
    with caplog.at_level(logging.WARNING, logger="mirabase_crewai"):
        assert MirabaseMemory(client_for(server)).recall("anything") == []
    assert "recalling nothing" in caplog.text


def test_slow_recall_times_out(server, caplog):
    def slow_search(_request):
        time.sleep(0.4)
        return {"json": {"data": [hit(1, "Too late.")]}}

    server.route("POST", SEARCH, slow_search)
    memory = MirabaseMemory(client_for(server), recall_timeout=0.1)
    with caplog.at_level(logging.WARNING, logger="mirabase_crewai"):
        assert memory.recall("anything") == []
    assert "timed out" in caplog.text
    assert len(server.to("POST", SEARCH)) == 1


def test_recalls_pause_after_three_failures_without_retrying(server, monkeypatch):
    now = 100.0
    monkeypatch.setattr("mirabase_crewai._memory.monotonic", lambda: now)
    server.route("POST", SEARCH, api_error(503, "unavailable"))
    client = client_for(server)
    client.http.max_retries = 1
    memory = MirabaseMemory(client)
    assert memory.recall_timeout == 3.0
    for _ in range(3):
        assert memory.recall("anything") == []
    assert len(server.to("POST", SEARCH)) == 3

    now += 29
    assert memory.recall("anything") == []
    assert len(server.to("POST", SEARCH)) == 3

    now += 1
    server.queue("POST", SEARCH, {"json": {"data": [hit(1, "Recovered.")]}})
    assert memory.recall("anything")[0].record.content == "Recovered."
    assert len(server.to("POST", SEARCH)) == 4


def test_successful_empty_recall_resets_the_failure_count(server):
    server.route("POST", SEARCH, api_error(503, "unavailable"))
    memory = MirabaseMemory(client_for(server))
    for _ in range(2):
        memory.recall("anything")
    server.queue("POST", SEARCH, {"json": {"data": []}})
    assert memory.recall("anything") == []
    for _ in range(2):
        memory.recall("anything")
    assert len(server.to("POST", SEARCH)) == 5


def test_governing_is_left_to_mirabase(server):
    memory = MirabaseMemory(client_for(server))
    for call in (memory.reset, lambda: memory.forget(record_ids=["x"]), lambda: memory.update("x", content="y")):
        try:
            call()
        except NotImplementedError as error:
            assert "mb.memories" in str(error)
        else:
            raise AssertionError("expected NotImplementedError")


def test_a_crew_recalls_from_and_remembers_into_mirabase(server):
    mb = client_for(server)
    server.route("POST", SEARCH, {"json": {"data": [hit(1, "Ada owns the launch.")]}})
    server.route("POST", INGEST, {"json": receipt})
    llm = ScriptedLLM(model="scripted", replies=["Final Answer: Ada"], prompts=[])
    agent = Agent(role="Planner", goal="Answer from memory", backstory="Knows the team.", llm=llm)
    task = Task(description="Who owns the launch?", expected_output="A name", agent=agent)
    memory = MirabaseMemory(mb, session_id="crew-launch")
    result = Crew(agents=[agent], tasks=[task], memory=memory).kickoff()
    memory.drain_writes()
    assert "Ada" in str(result)
    assert any("Ada owns the launch." in prompt for prompt in llm.prompts)
    stored = server.to("POST", INGEST)
    assert stored and body(stored[0])["session_id"] == "crew-launch"


def test_printing_the_memory_does_not_show_the_client(server):
    memory = MirabaseMemory(client_for(server))
    assert "mb_test_key" not in repr(memory) and "mb_test_key" not in memory.model_dump_json()


def test_example_compiles():
    import py_compile
    from pathlib import Path

    py_compile.compile(str(Path(__file__).resolve().parents[1] / "examples" / "crew_memory.py"), doraise=True)
