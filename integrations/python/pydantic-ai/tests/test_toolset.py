from __future__ import annotations

import asyncio
import importlib.util
import json
import subprocess
import time
from pathlib import Path
from typing import Any

from fakes import SPACE, answer, body, client_for, context_pack, hit, receipt
from pydantic_ai import Agent, ModelMessage, ModelResponse, TextPart, ToolCallPart
from pydantic_ai.messages import ModelRequest, ToolReturnPart
from pydantic_ai.models.function import AgentInfo, FunctionModel
from pydantic_ai.models.test import TestModel

from mirabase_pydantic_ai import MirabaseToolset
from mirabase_pydantic_ai._shared import STORED_CONTENT_NOTICE


def _tool_returns(messages: list[ModelMessage]) -> list[ToolReturnPart]:
    return [
        part
        for message in messages
        if isinstance(message, ModelRequest)
        for part in message.parts
        if isinstance(part, ToolReturnPart)
    ]


def test_toolset_exposes_five_strict_shared_tools(server):
    mb = client_for(server)
    toolset = MirabaseToolset(mb)
    assert list(toolset.tools) == [
        "mirabase_search",
        "mirabase_answer",
        "mirabase_read_file",
        "mirabase_write_file",
        "mirabase_list_files",
    ]

    captured_defs: list[Any] = []

    def inspect_model(_messages: list[ModelMessage], info: AgentInfo) -> ModelResponse:
        captured_defs.extend(info.function_tools)
        return ModelResponse(parts=[TextPart("ok")])

    result = Agent(FunctionModel(inspect_model), toolsets=[toolset]).run_sync("List tools")
    assert result.output == "ok"
    assert [tool_def.name for tool_def in captured_defs] == [
        "mirabase_search",
        "mirabase_answer",
        "mirabase_read_file",
        "mirabase_write_file",
        "mirabase_list_files",
    ]
    for tool_def in captured_defs:
        assert tool_def.strict is True
        schema = tool_def.parameters_json_schema
        assert schema["type"] == "object"
        assert schema["additionalProperties"] is False
        assert set(schema["required"]) == set(schema["properties"])


def test_read_only_and_include_options(server):
    mb = client_for(server)
    ro = MirabaseToolset(mb, read_only=True)
    assert "mirabase_write_file" not in ro.tools
    assert list(ro.tools) == [
        "mirabase_search",
        "mirabase_answer",
        "mirabase_read_file",
        "mirabase_list_files",
    ]

    subset = MirabaseToolset(mb, include=["mirabase_search", "mirabase_read_file"])
    assert list(subset.tools) == ["mirabase_search", "mirabase_read_file"]


def test_agent_calls_mirabase_answer_with_citations(server):
    mb = client_for(server)
    server.route("POST", "/v2/retrieval/answer", {"json": answer("Friday [c1]", [hit(1, "We ship on Friday.")])})

    def scripted(messages: list[ModelMessage], _info: AgentInfo) -> ModelResponse:
        returns = _tool_returns(messages)
        if not returns:
            return ModelResponse(parts=[ToolCallPart("mirabase_answer", {"question": "When do we ship?"})])
        payload = returns[-1].content
        assert isinstance(payload, dict)
        assert payload["status"] == "answered"
        assert payload["citations"][0]["path"] == "/notes/1.md"
        return ModelResponse(parts=[TextPart("We ship on Friday.")])

    agent = Agent(FunctionModel(scripted), toolsets=[MirabaseToolset(mb, read_only=True)])
    result = agent.run_sync("When do we ship?")
    assert result.output == "We ship on Friday."
    assert body(server.to("POST", "/v2/retrieval/answer")[0]) == {"question": "When do we ship?"}


def test_search_read_write_list_with_branch_and_spaces(server):
    mb = client_for(server)
    server.route("POST", "/v2/retrieval/search", {"json": {"data": [hit(1, "Ship Friday.")], "partial": False}})
    server.route(
        "HEAD",
        f"/v2/spaces/{SPACE}/files",
        {"status": 200, "headers": {"ETag": '"ver_1"', "X-Mirabase-Version-Id": "ver_1", "Content-Length": "12"}},
    )
    server.route(
        "GET",
        f"/v2/spaces/{SPACE}/files",
        {"json": {"text": "Ship Friday.", "version_id": "ver_1"}},
    )
    server.route(
        "PUT",
        f"/v2/spaces/{SPACE}/files",
        {"json": {"entry_id": "ent_1", "version_id": "ver_2", "etag": '"ver_2"'}},
    )
    server.route(
        "GET",
        f"/v2/spaces/{SPACE}/tree",
        {"json": {"data": [{"path": "/notes/plan.md", "kind": "file", "size_bytes": 12}]}},
    )

    toolset = MirabaseToolset(mb, branch="review-1", spaces=["spc_extra"])
    calls = [
        ("mirabase_search", {"query": "launch", "limit": 3, "path": "/notes"}),
        ("mirabase_read_file", {"path": "/notes/plan.md", "offset": None, "version": None}),
        ("mirabase_write_file", {"path": "/notes/plan.md", "content": "Ship Monday.", "if_match": '"ver_1"'}),
        ("mirabase_list_files", {"path": "/", "recursive": False}),
    ]
    seen_returns: list[dict[str, Any]] = []

    def scripted(messages: list[ModelMessage], _info: AgentInfo) -> ModelResponse:
        returns = _tool_returns(messages)
        if returns:
            seen_returns.append(returns[-1].content)
        if len(returns) < len(calls):
            name, args = calls[len(returns)]
            return ModelResponse(parts=[ToolCallPart(name, args)])
        return ModelResponse(parts=[TextPart("done")])

    result = Agent(FunctionModel(scripted), toolsets=[toolset]).run_sync("Run all file tools")
    assert result.output == "done"

    assert seen_returns[0]["notice"] == STORED_CONTENT_NOTICE
    assert seen_returns[0]["hits"][0]["path"] == "/notes/1.md"
    assert body(server.to("POST", "/v2/retrieval/search")[0])["space_ids"] == ["spc_extra"]

    assert seen_returns[1]["notice"] == STORED_CONTENT_NOTICE
    assert seen_returns[1]["text"] == "Ship Friday."
    assert seen_returns[1]["etag"] == '"ver_1"'

    assert seen_returns[2] == {"path": "/notes/plan.md", "version_id": "ver_2", "branch": "review-1"}
    put_req = server.to("PUT", f"/v2/spaces/{SPACE}/files")[0]
    assert put_req.query.get("path") == "/notes/plan.md"
    assert put_req.query.get("branch") == "review-1"
    assert put_req.headers.get("if-match") == '"ver_1"'

    assert seen_returns[3]["nodes"][0]["path"] == "/notes/plan.md"
    assert server.to("GET", f"/v2/spaces/{SPACE}/tree")[0].query.get("branch") == "review-1"


def test_wrong_argument_name_is_refused_without_http_request(server):
    mb = client_for(server)
    toolset = MirabaseToolset(mb)

    def scripted(messages: list[ModelMessage], _info: AgentInfo) -> ModelResponse:
        returns = _tool_returns(messages)
        if not returns:
            return ModelResponse(parts=[ToolCallPart("mirabase_write_file", {"path": "/plan.md", "text": "# Plan"})])
        payload = returns[-1].content
        assert payload["error"] == "invalid_arguments"
        assert "unknown argument text" in payload["message"]
        assert "missing argument content" in payload["message"]
        return ModelResponse(parts=[TextPart("refused")])

    result = Agent(FunctionModel(scripted), toolsets=[toolset]).run_sync("Bad write")
    assert result.output == "refused"
    assert server.requests == []


def test_long_file_write_refused_until_read_to_the_end(server):
    mb = client_for(server)
    long_text = "A" * 25 + "B" * 25
    server.route(
        "GET",
        f"/v2/spaces/{SPACE}/files",
        {"json": {"text": long_text, "version_id": "ver_9"}},
    )
    server.route(
        "PUT",
        f"/v2/spaces/{SPACE}/files",
        {"json": {"entry_id": "ent_9", "version_id": "ver_10", "etag": '"ver_10"'}},
    )
    toolset = MirabaseToolset(mb, max_read_chars=25)
    outcomes: list[dict[str, Any]] = []

    def scripted(messages: list[ModelMessage], _info: AgentInfo) -> ModelResponse:
        returns = _tool_returns(messages)
        if returns:
            outcomes.append(returns[-1].content)
        step = len(returns)
        if step == 0:
            # Read part 1 (25 of 50 chars)
            return ModelResponse(
                parts=[ToolCallPart("mirabase_read_file", {"path": "/notes/long.md", "offset": None, "version": None})]
            )
        if step == 1:
            # Attempt write after only reading part 1 -> refused
            return ModelResponse(
                parts=[
                    ToolCallPart(
                        "mirabase_write_file",
                        {"path": "/notes/long.md", "content": "short", "if_match": outcomes[0]["etag"]},
                    )
                ]
            )
        if step == 2:
            # Read part 2 using next_offset and etag
            return ModelResponse(
                parts=[
                    ToolCallPart(
                        "mirabase_read_file",
                        {
                            "path": "/notes/long.md",
                            "offset": outcomes[0]["next_offset"],
                            "version": outcomes[0]["etag"],
                        },
                    )
                ]
            )
        if step == 3:
            # Now write with final etag -> allowed
            return ModelResponse(
                parts=[
                    ToolCallPart(
                        "mirabase_write_file",
                        {"path": "/notes/long.md", "content": "short", "if_match": outcomes[2]["etag"]},
                    )
                ]
            )
        return ModelResponse(parts=[TextPart("updated")])

    result = Agent(FunctionModel(scripted), toolsets=[toolset]).run_sync("Edit long file")
    assert result.output == "updated"
    assert outcomes[0]["truncated"] is True
    assert outcomes[1]["error"] == "not_read_to_the_end"
    assert outcomes[2]["truncated"] is False
    assert outcomes[3]["version_id"] == "ver_10"
    assert len(server.to("PUT", f"/v2/spaces/{SPACE}/files")) == 1


def test_agent_with_test_model_invokes_toolset(server):
    mb = client_for(server)
    server.route("POST", "/v2/retrieval/search", {"json": {"data": [hit(1, "Ada owns launch.")], "partial": False}})
    toolset = MirabaseToolset(mb, include=["mirabase_search"])
    result = Agent(TestModel(), toolsets=[toolset]).run_sync("Who owns launch?")
    parsed = json.loads(result.output)
    assert "mirabase_search" in parsed
    assert parsed["mirabase_search"]["hits"][0]["text"] == "Ada owns launch."
    assert len(server.to("POST", "/v2/retrieval/search")) == 1


def test_toolset_keeps_event_loop_responsive(server):
    mb = client_for(server)

    def slow_search(_req):
        time.sleep(0.15)
        return {"json": {"data": [hit(1, "Slow hit")], "partial": False}}

    server.route("POST", "/v2/retrieval/search", slow_search)
    toolset = MirabaseToolset(mb, include=["mirabase_search"])

    def scripted(messages: list[ModelMessage], _info: AgentInfo) -> ModelResponse:
        if not _tool_returns(messages):
            return ModelResponse(parts=[ToolCallPart("mirabase_search", {"query": "slow", "limit": 1, "path": None})])
        return ModelResponse(parts=[TextPart("ok")])

    async def run() -> int:
        ticks = 0

        async def ticker() -> None:
            nonlocal ticks
            for _ in range(5):
                await asyncio.sleep(0.02)
                ticks += 1

        agent = Agent(FunctionModel(scripted), toolsets=[toolset])
        await asyncio.gather(agent.run("check"), ticker())
        return ticks

    assert asyncio.run(run()) == 5


def test_shared_space_example_runs_two_agents_with_distinct_keys(server):
    example_path = Path(__file__).resolve().parents[1] / "examples" / "shared_space.py"
    spec = importlib.util.spec_from_file_location("shared_space_example", example_path)
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)

    shared_space_id = "spc_shared"
    server.route(
        "PUT",
        "/v2/spaces/ext%3Apydantic-ai-shared-space",
        {"json": {"id": shared_space_id, "name": "Pydantic AI shared launch"}},
    )
    server.route(
        "POST",
        "/v2/principals",
        {"json": {"id": "prn_reviewer", "kind": "agent", "display_name": "Release reviewer"}},
    )
    server.route(
        "PUT",
        f"/v2/spaces/{shared_space_id}/members/prn_reviewer",
        {"json": {"principal_id": "prn_reviewer", "role": "editor"}},
    )
    server.route(
        "POST",
        "/v2/api-keys",
        {"json": {"id": "key_reviewer", "name": "pydantic-ai-reviewer", "token": "mb_reviewer_token"}},
    )
    server.route("DELETE", "/v2/api-keys/key_reviewer", {"json": {"id": "key_reviewer", "revoked": True}})
    server.route("POST", "/v2/retrieval/context", {"json": context_pack([])})
    server.route("POST", f"/v2/spaces/{shared_space_id}/ingest", {"json": receipt})

    written_auths: list[str] = []

    def handle_put(req):
        written_auths.append(req.headers.get("authorization", ""))
        version = f"ver_{len(written_auths)}"
        return {"json": {"entry_id": "ent_plan", "version_id": version, "etag": f'"{version}"'}}

    server.route("PUT", f"/v2/spaces/{shared_space_id}/files", handle_put)
    server.route(
        "GET",
        f"/v2/spaces/{shared_space_id}/files",
        {"json": {"text": "# Launch Plan\n\nShip date: Friday.\nOwner: Ada.\n", "version_id": "ver_1"}},
    )
    recorded = [
        {
            "seq": 1,
            "op": "create",
            "entry_id": "ent_plan",
            "path": "/launch/plan.md",
            "version_id": "ver_1",
            "actor_principal_id": "prn_owner",
            "actor_display_name": "Owner",
            "written_by": {"writer_name": "root"},
            "created_at": "2026-12-26T10:00:00Z",
        },
        {
            "seq": 2,
            "op": "update",
            "entry_id": "ent_plan",
            "path": "/launch/plan.md",
            "version_id": "ver_2",
            "actor_principal_id": "prn_reviewer",
            "actor_display_name": "Release reviewer",
            "written_by": {"writer_name": "pydantic-ai-reviewer"},
            "created_at": "2026-12-26T10:00:05Z",
        },
    ]

    # Like the engine: a read without a cursor starts at the newest change and lists nothing.
    def handle_changes(req):
        return {"json": {"cursor": "cur_2", "data": recorded if req.query.get("cursor") else [], "has_more": False}}

    server.route("GET", f"/v2/spaces/{shared_space_id}/changes", handle_changes)

    owner = client_for(server)
    changes = module.run_demo(owner, base_url=server.url)
    assert len(changes) == 2
    assert written_auths == ["Bearer mb_test_key", "Bearer mb_reviewer_token"]
    assert changes[1]["actor_display_name"] == "Release reviewer"
    assert changes[1]["written_by"]["writer_name"] == "pydantic-ai-reviewer"
    assert len(server.to("DELETE", "/v2/api-keys/key_reviewer")) == 1
    # The reviewer changes a file the planner wrote, which the engine refuses unless its membership says "direct".
    member = body(server.to("PUT", f"/v2/spaces/{shared_space_id}/members/prn_reviewer")[0])
    assert member == {"role": "editor", "write_mode": "direct"}


def test_shared_module_is_in_sync():
    script = Path(__file__).resolve().parents[3] / "scripts" / "sync-shared.mjs"
    subprocess.run(["node", str(script), "--check"], check=True)
