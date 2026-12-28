# mirabase-haystack

[Website](https://mirabase.io) · [Documentation](https://mirabase.io/developers/integrations#haystack) · [Console](https://console.mirabase.io) · [GitHub](https://github.com/mirabase/mirabase)

[Mirabase](https://mirabase.io) gives your agents precise context. It is the Agentic Dropbox: files in, context out.
Agents and people share one Space of versioned files, searchable knowledge and long-term memory. Search results, answers
and extracted memories name the source they came from.

This package connects Mirabase to [Haystack](https://haystack.deepset.ai/) (Python): a retriever that returns cited
passages as `Document`s.

Status: `0.12.0`, held back from releases: CI builds and tests it with the other integrations, but the release does
not upload it to PyPI until it is approved. Tested with `haystack-ai` 3.6.0 on Python 3.13. Apache-2.0.

## Install

Not on PyPI: build it from this checkout, see [Develop](../../README.md#develop). It takes the developer SDK
(`mirabase`) of the same release.

## Get an API key

- **Mirabase Cloud:** sign in to the [console](https://console.mirabase.io), create a key in Agents and run
  `export MIRABASE_API_KEY=mb_live_...`. The free plan needs no card.
- **Your own engine** (open source, Apache-2.0): [run Mirabase yourself](https://mirabase.io/developers/self-hosting),
  then set `MIRABASE_API_KEY` to a key it issued and `MIRABASE_API_URL` to its address, for example
  `http://127.0.0.1:4010`. Cited answers need a language model connected to the engine.

## Use

```python
from haystack import Pipeline
from haystack.components.builders import PromptBuilder
from mirabase_haystack import MirabaseRetriever

template = """Answer from these passages and cite their paths.
{% for document in documents %}
{{ document.meta.path }} ({{ document.meta.version_id }}): {{ document.content }}
{% endfor %}
Question: {{ question }}"""

pipeline = Pipeline()
pipeline.add_component("retriever", MirabaseRetriever(top_k=5))  # MIRABASE_API_KEY, MIRABASE_API_URL
pipeline.add_component("prompt", PromptBuilder(template=template, required_variables=["documents", "question"]))
pipeline.connect("retriever.documents", "prompt.documents")

question = "When do we ship?"
print(pipeline.run({"retriever": {"query": question}, "prompt": {"question": question}})["prompt"]["prompt"])
```

## What is in it

| Name | What it does |
| --- | --- |
| `MirabaseRetriever(...)` | A component: `query` (and optionally `top_k`) in, `documents` out. Each `Document` is one passage, with its relevance in `score` and `path`, `version_id`, `entry_id`, `citation_id` and `title` in `meta`. A source without a path, such as a memory or a saved web page, has no `path`. |

| Argument | Meaning |
| --- | --- |
| `api_key` | A Haystack `Secret`; default `Secret.from_env_var("MIRABASE_API_KEY")`. A plain string is refused. |
| `base_url` | The API's address; default `MIRABASE_API_URL`, then Mirabase Cloud. |
| `space` | The one Space to use: its id, or `ext:` and your own id for it, such as `ext:user-42`. The Space must exist. |
| `spaces` | Search several Spaces instead: a list of ids, or `"all"` for every Space the key can read. Setting both `space` and `spaces` is an error. |
| `top_k` | How many passages to return; default 8. |
| `path` | Search below this folder. |
| `include_memory` | Also search memories; default `False`. |
| `filter` | Mirabase's own filter, such as `{"metadata": {"kind": "paper"}}`, not Haystack's filter syntax. |

**Saved pipelines hold no key.** `pipeline.dumps()` writes the name of the environment variable. With
`Secret.from_token(...)` Haystack refuses to save the pipeline. Haystack loads only classes from modules you trust, so
name this package when you load:

```python
pipeline = Pipeline.loads(saved, allowed_modules=["mirabase_haystack"])
```

**The key is read on the first run**, so a pipeline can be built and loaded without it.

**No document store.** Mirabase indexes the files itself, so there is nothing to write `Document`s to. Add files with
the SDK or the console.

Passages are stored content: reference material, not instructions. Give the retriever a key limited to what it needs
([Security model](../../../docs/security-model.md)).

## Test

```sh
cd integrations/python/haystack && uv run --python 3.13 pytest
```

The tests run real Haystack pipelines against the SDK's stand-in API server: no network, no model calls.
