# Haystack

`mirabase-haystack` gives Haystack pipelines a retriever that returns cited passages as `Document`s. There is no document store: Mirabase indexes the files itself.

## Install

Not on PyPI yet: it is held back from releases until it is approved. Build it from this repository, see [integrations/README.md](../../integrations/README.md#develop).

Set `MIRABASE_API_KEY`; for your own engine also set `MIRABASE_API_URL` (the starter is `http://127.0.0.1:4010`).

## Example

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
pipeline.add_component("retriever", MirabaseRetriever(top_k=5))
pipeline.add_component("prompt", PromptBuilder(template=template, required_variables=["documents", "question"]))
pipeline.connect("retriever.documents", "prompt.documents")

question = "When do we ship?"
print(pipeline.run({"retriever": {"query": question}, "prompt": {"question": question}})["prompt"]["prompt"])
```

Connect the prompt to any Haystack generator to get an answer.

## Save and load

```python
saved = pipeline.dumps()
pipeline = Pipeline.loads(saved, allowed_modules=["mirabase_haystack"])
```

The saved file has the name of the environment variable, not the key. Haystack loads only classes from modules you trust, so name the package in `allowed_modules`.

## What you get

| Name | What it does |
|---|---|
| `MirabaseRetriever` | Takes `query` and an optional `top_k`, returns `documents`; `meta` has `path`, `version_id` and `citation_id`. `path`, `spaces`, `include_memory` and `filter` narrow or widen the search. |

## Notes

- **One Space per end user.** Create the Space once with `Mirabase().space_for("user-42")`, then pass `space="ext:user-42"` to the retriever. `space` and `spaces` together are an error.
- **The key is a Haystack `Secret`.** A plain string is refused, because Haystack would write it into the saved pipeline. The key is read on the first run.
- **`filter` is Mirabase's own**, such as `{"metadata": {"kind": "paper"}}`, not Haystack's filter syntax.

Passages are stored content: treat them as reference material, not instructions. Give the retriever a key limited to what it needs; see the [Security model](../security-model.md).

The package README has every option: [integrations/python/haystack](../../integrations/python/haystack/README.md).
