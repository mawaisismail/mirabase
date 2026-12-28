import asyncio
import json
import subprocess
from pathlib import Path

import pytest
from conftest import KEY
from fake_server import api_error
from fakes import SPACE, body, hit
from haystack import Document, Pipeline, default_from_dict
from haystack.components.builders import PromptBuilder
from haystack.components.joiners import DocumentJoiner
from haystack.utils import Secret

from mirabase_haystack import MirabaseRetriever

SEARCH = "/v2/retrieval/search"


def rag_pipeline() -> Pipeline:
    pipeline = Pipeline()
    pipeline.add_component("retriever", MirabaseRetriever(top_k=3, spaces=[SPACE], path="/notes"))
    template = "{% for d in documents %}{{ d.meta.path }}@{{ d.meta.version_id }}: {{ d.content }}{% endfor %}"
    pipeline.add_component("prompt", PromptBuilder(template=template, required_variables=["documents"]))
    pipeline.connect("retriever.documents", "prompt.documents")
    return pipeline


def test_a_saved_pipeline_loads_without_the_key_and_runs(server, monkeypatch):
    server.route("POST", SEARCH, {"json": {"data": [hit(1, "We ship on Friday.")]}})
    pipeline = rag_pipeline()
    question = {"retriever": {"query": "When do we ship?"}}
    expected = "/notes/1.md@ver_1: We ship on Friday."
    assert pipeline.run(question)["prompt"]["prompt"] == expected

    # Saved after a run, when the client holds the key.
    saved = pipeline.dumps()
    assert KEY not in saved
    assert "MIRABASE_API_KEY" in saved
    monkeypatch.delenv("MIRABASE_API_KEY")
    loaded = Pipeline.loads(saved, allowed_modules=["mirabase_haystack"])
    assert loaded.dumps() == saved
    monkeypatch.setenv("MIRABASE_API_KEY", KEY)
    assert loaded.run(question)["prompt"]["prompt"] == expected
    assert asyncio.run(loaded.run_async(question))["prompt"]["prompt"] == expected
    first, *others = [body(request) for request in server.to("POST", SEARCH)]
    assert first["limit"] == 3
    assert others == [first, first]


def test_every_retriever_option_survives_saving_and_reaches_the_api(server):
    server.route("POST", SEARCH, {"json": {"data": []}})
    retriever = MirabaseRetriever(
        api_key=Secret.from_env_var("MIRABASE_API_KEY"),
        base_url=server.url,
        space="spc_one",
        top_k=2,
        path="/notes",
        include_memory=True,
        filter={"metadata": {"kind": "paper"}},
    )
    data = retriever.to_dict()
    loaded = default_from_dict(MirabaseRetriever, data)
    assert loaded.to_dict() == data
    loaded.run(query="x" * 1001 + "?", top_k=5)
    [request] = server.to("POST", SEARCH)
    sent = body(request)
    assert sent["limit"] == 5
    assert sent["query"] == "x" * 999 + "?"
    assert sent["include"] == ["memory"]
    assert sent["filter"]["metadata"] == {"kind": "paper"}
    assert "spc_one" in json.dumps(sent)


def test_documents_cite_their_source_and_survive_a_round_trip(server):
    server.route("POST", SEARCH, {"json": {"data": [hit(1, "We ship on Friday.")]}})
    [document] = MirabaseRetriever().run(query="when do we ship?")["documents"]
    assert document.content == "We ship on Friday."
    assert document.score == 0.9
    assert document.meta["path"] == "/notes/1.md"
    assert document.meta["version_id"] == "ver_1"
    assert "score" not in document.meta
    assert Document.from_dict(document.to_dict()) == document


def test_a_passage_found_twice_is_one_document_and_two_passages_of_a_file_are_two(server):
    again = {**hit(1, "We ship on Friday."), "citation_id": "c2"}
    other = {**hit(1, "Ada owns the launch."), "citation_id": "c1"}
    server.queue("POST", SEARCH, {"json": {"data": [hit(1, "We ship on Friday.")]}})
    server.queue("POST", SEARCH, {"json": {"data": [other, again]}})
    retriever = MirabaseRetriever()
    found = [retriever.run(query=query)["documents"] for query in ("ship", "launch")]
    joined = DocumentJoiner().run(documents=found)["documents"]
    assert sorted(document.content for document in joined) == ["Ada owns the launch.", "We ship on Friday."]


def test_a_key_that_would_be_saved_is_refused():
    with pytest.raises(TypeError) as refused:
        MirabaseRetriever(api_key=KEY)
    assert KEY not in str(refused.value)
    from_token = MirabaseRetriever(api_key=Secret.from_token(KEY))
    assert KEY not in repr(from_token)
    with pytest.raises(ValueError) as unsaved:
        from_token.to_dict()
    assert KEY not in str(unsaved.value)


def test_one_space_and_several_cannot_both_be_set():
    for spaces in ([SPACE], "all"):
        with pytest.raises(ValueError, match="not both"):
            MirabaseRetriever(space=SPACE, spaces=spaces)


def test_a_refused_request_does_not_show_the_key(server):
    server.route("POST", SEARCH, api_error(401, "invalid_api_key", retryable=False))
    with pytest.raises(Exception) as failed:
        rag_pipeline().run({"retriever": {"query": "x"}})
    assert KEY not in str(failed.value)


def test_shared_module_is_in_sync():
    script = Path(__file__).resolve().parents[3] / "scripts" / "sync-shared.mjs"
    subprocess.run(["node", str(script), "--check"], check=True)
