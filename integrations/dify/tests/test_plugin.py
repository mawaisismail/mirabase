"""Load the plugin exactly as Dify does, with the SDK talking to a loopback HTTP server."""

import json
from http.client import HTTPConnection

import pytest
from dify_plugin import DifyPluginEnv
from dify_plugin.core.plugin_registration import PluginRegistration
from dify_plugin.errors.tool import ToolProviderCredentialValidationError
from fake_server import FakeServer, api_error

from _shared import STORED_CONTENT_NOTICE

SEARCH = "/v2/retrieval/search"
ANSWER = "/v2/retrieval/answer"
SOURCE = {"citation_id": "c1", "path": "/plan.md", "entry_id": "ent_a", "version_id": "ver_1"}
PROVIDER, Provider, TOOLS = PluginRegistration(DifyPluginEnv()).tools_mapping["mirabase"]


@pytest.fixture
def server():
    server = FakeServer().with_default_space()
    try:
        yield server
    finally:
        server.stop()


def credentials(server):
    return {"api_key": "mb_live_fixture", "base_url": server.url}


def invoke(server, name, **args):
    definition, cls = TOOLS[name]
    tool = cls.from_credentials(credentials(server))
    text, data, *outputs = list(tool.invoke(args))
    result = data.message.json_object
    assert json.loads(text.message.text) == result
    variables = {item.message.variable_name: item.message.variable_value for item in outputs}
    assert set(variables) == set(definition.output_schema["properties"])
    assert variables["result"] == result
    if "citations" in variables:
        assert variables["citations"] == result.get("citations", result.get("hits"))
    if "status" in variables:
        assert variables["status"] == result["status"]
    return result


def test_registration():
    assert set(TOOLS) == {"search", "answer"}
    for definition, _ in TOOLS.values():
        params = {p.name: p for p in definition.parameters}
        assert params["space"].form.value == "form"
        for label in (definition.identity.label, definition.description.human, *(p.label for p in params.values())):
            assert label.en_us and label.zh_hans


def test_credentials_and_safe_errors(server):
    who = "/v2/whoami"
    server.queue("GET", who, {"json": {"tenant_id": "test", "principal": {"id": "agent"}}})
    server.queue("GET", who, api_error(401, "invalid_key", message="private response"))
    server.queue("GET", who, {"json": {"unrelated": True}})
    provider = Provider()
    provider.validate_credentials(credentials(server))
    assert server.requests[0].headers["Authorization"] == "Bearer mb_live_fixture"
    with pytest.raises(ToolProviderCredentialValidationError, match="API key") as err:
        provider.validate_credentials(credentials(server))
    assert "private response" not in str(err.value)
    with pytest.raises(ToolProviderCredentialValidationError, match="URL"):
        provider.validate_credentials(credentials(server))
    with pytest.raises(ToolProviderCredentialValidationError, match="URL"):
        provider.validate_credentials({**credentials(server), "base_url": "file:///example"})
    assert len(server.requests) == 3


@pytest.mark.parametrize("field", ["api_key", "base_url"])
def test_blank_credentials_do_not_use_daemon_environment(server, monkeypatch, field):
    monkeypatch.setenv("MIRABASE_API_KEY", "mb_daemon_fixture")
    monkeypatch.setenv("MIRABASE_API_URL", server.url)
    server.route("GET", "/v2/whoami", {"json": {"tenant_id": "test", "principal": {"id": "agent"}}})

    with pytest.raises(ToolProviderCredentialValidationError, match="Check the Mirabase API key and base URL"):
        Provider().validate_credentials({**credentials(server), field: ""})

    assert not server.requests


def test_public_http_base_url_prompts_for_https(server):
    with pytest.raises(ToolProviderCredentialValidationError, match="Use HTTPS for public addresses"):
        Provider().validate_credentials({**credentials(server), "base_url": "http://example.com"})
    assert not server.requests


@pytest.mark.parametrize(
    ("tool", "args", "expected_timeout"),
    [("search", {"query": "launch"}, 20), ("answer", {"question": "When?"}, 60)],
)
def test_transport_timeout_uses_operation_budget_and_safe_message(server, monkeypatch, tool, args, expected_timeout):
    def time_out(connection):
        assert connection.timeout == expected_timeout
        raise TimeoutError("private transport detail")

    monkeypatch.setattr(HTTPConnection, "getresponse", time_out)
    with pytest.raises(ValueError) as error:
        invoke(server, tool, space="spc_default", **args)

    assert str(error.value) == "The request to Mirabase timed out. Try again."


def test_answer_surfaces_engine_deadline_abstention(server):
    server.route(
        "POST",
        ANSWER,
        {"json": {"status": "abstained", "reason": "deadline_exceeded", "answer": "", "citations": []}},
    )

    result = invoke(server, "answer", question="When?", space="spc_default")

    assert result["status"] == "abstained"
    assert result["reason"] == "deadline_exceeded"
    assert result["citations"] == []


def test_answer_reports_payment_required(server):
    server.route("POST", ANSWER, api_error(402, "balance_insufficient", message="private fixture value"))

    with pytest.raises(ValueError) as error:
        invoke(server, "answer", question="When?", space="spc_default")

    message = "Mirabase requires payment for this request. Check the balance, budget, or API key limits."
    assert str(error.value) == message


def test_search_and_abstention(server):
    server.route("POST", SEARCH, {"json": {"data": [{**SOURCE, "text": "Friday"}], "partial": True}})
    result = invoke(server, "search", query="x" * 1200 + "end", limit=2)
    assert result["notice"] == STORED_CONTENT_NOTICE
    assert result["hits"] == [{**SOURCE, "text": "Friday"}]
    assert result["partial"]
    request = json.loads(server.to("POST", SEARCH)[0].body)
    assert request == {"query": "x" * 997 + "end", "space_ids": ["spc_default"], "limit": 2}
    server.queue("POST", ANSWER, {"json": {"answer": None, "status": "abstained", "reason": "insufficient_evidence"}})
    server.queue("POST", ANSWER, {"json": {"answer": "Friday [c1]", "status": "answered", "citations": [SOURCE]}})
    abstained = invoke(server, "answer", question="x" * 5000, space="spc_team")
    assert abstained["status"] == "abstained" and abstained["citations"] == []
    request = json.loads(server.to("POST", ANSWER)[0].body)
    assert len(request["question"]) == 4000 and request["space_ids"] == ["spc_team"]
    assert invoke(server, "answer", question="When?")["citations"] == [SOURCE]


@pytest.mark.parametrize(
    ("tool", "args"),
    [
        ("search", {"query": " ", "limit": 1}),
        ("search", {"query": "launch", "limit": 11}),
        ("search", {"query": "launch", "limit": 2.5}),
        ("search", {"query": "launch", "path": ["wrong type"]}),
        ("answer", {"question": ""}),
        ("answer", {"question": "When?", "space": " spc_team "}),
    ],
)
def test_invalid_input_does_not_send_requests(server, tool, args):
    with pytest.raises(ValueError):
        invoke(server, tool, **args)
    assert not server.requests


@pytest.mark.parametrize(("tool", "args"), [("search", {"query": "launch"}), ("answer", {"question": "When?"})])
def test_missing_default_space_prompts_for_a_space(server, tool, args):
    server.queue("GET", "/v2/spaces/default", api_error(404, "not_found", message="private fixture value"))

    with pytest.raises(ValueError) as error:
        invoke(server, tool, **args)

    assert str(error.value) == "Select a Space in this Dify tool node. This Mirabase key has no default Space."
    assert [(request.method, request.path) for request in server.requests] == [("GET", "/v2/spaces/default")]


def test_denied_space_fails_with_no_default_fallback(server):
    server.route("POST", SEARCH, api_error(403, "forbidden", message="private fixture value"))
    with pytest.raises(ValueError, match="lacks permission") as error:
        invoke(server, "search", query="launch", space="spc_private")
    assert "private fixture value" not in str(error.value)
    assert [request.path for request in server.requests] == [SEARCH]
    assert json.loads(server.requests[0].body)["space_ids"] == ["spc_private"]
