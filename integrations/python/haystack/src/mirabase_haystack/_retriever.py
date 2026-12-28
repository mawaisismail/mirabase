from __future__ import annotations

import hashlib
from collections.abc import Sequence
from typing import Any, Literal

from haystack import Document, component, default_to_dict
from haystack.utils import Secret
from mirabase import Mirabase

from ._shared import SEARCH_QUERY_MAX_CHARS, citation_metadata, fit


def _document(hit: dict[str, Any]) -> Document:
    text = hit.get("text") or ""
    # ``Document`` has a score of its own, and a flattened document cannot hold two.
    meta = {key: value for key, value in citation_metadata(hit).items() if key != "score"}
    # Not Haystack's hash of ``meta``: ``citation_id`` counts hits within one response, so the same passage found by two
    # queries would get two ids and a ``DocumentJoiner`` would keep both.
    passage = hashlib.sha256(text.encode()).hexdigest()[:16]
    return Document(id=f"{hit['version_id']}#{passage}", content=text, meta=meta, score=hit.get("score"))


# A saved pipeline names the module of its components: moving this class breaks the pipelines people saved.
@component
class MirabaseRetriever:
    """A Haystack retriever over Mirabase: each ``Document`` is one passage found by meaning, with the file path, entry
    and version it came from in ``meta``.

    ``api_key`` defaults to ``MIRABASE_API_KEY`` and is read on the first run; a saved pipeline holds the variable's
    name, never the key. ``base_url`` defaults to ``MIRABASE_API_URL``. ``space`` (a Space id, or ``ext:`` and your own
    id for it) pins the search to one Space; ``spaces`` searches several instead, and setting both is an error.
    ``spaces`` and ``filter`` are those of ``mb.search``.
    """

    def __init__(
        self,
        *,
        api_key: Secret = Secret.from_env_var("MIRABASE_API_KEY"),  # noqa: B008
        base_url: str | None = None,
        space: str | None = None,
        top_k: int = 8,
        path: str | None = None,
        include_memory: bool = False,
        spaces: Sequence[str] | Literal["all"] | None = None,
        filter: dict[str, Any] | None = None,
    ) -> None:
        # Haystack would write a plain string into the saved pipeline as it is.
        if not isinstance(api_key, Secret):
            raise TypeError("api_key must be a haystack.utils.Secret, such as Secret.from_env_var('MIRABASE_API_KEY')")
        if space is not None and spaces is not None:
            raise ValueError("set space (one Space) or spaces (several), not both")
        self.api_key = api_key
        self.base_url = base_url
        self.space = space
        self.top_k = top_k
        self.path = path
        self.include_memory = include_memory
        self.spaces = spaces
        # Mirabase's retrieval filter, such as {"metadata": {"kind": "paper"}}; not Haystack's filter syntax.
        self.filter = filter
        self._client: Mirabase | None = None

    def warm_up(self) -> None:
        if self._client is None:
            self._client = Mirabase(api_key=self.api_key.resolve_value(), base_url=self.base_url, space=self.space)

    def to_dict(self) -> dict[str, Any]:
        return default_to_dict(
            self,
            api_key=self.api_key,
            base_url=self.base_url,
            space=self.space,
            top_k=self.top_k,
            path=self.path,
            include_memory=self.include_memory,
            spaces=self.spaces,
            filter=self.filter,
        )

    @component.output_types(documents=list[Document])
    def run(self, query: str, top_k: int | None = None) -> dict[str, list[Document]]:
        """The best ``top_k`` passages for ``query``; ``top_k`` defaults to the retriever's own."""
        self.warm_up()
        scope: dict[str, Any] = {} if self.spaces is None else {"spaces": self.spaces}
        if self.filter is not None:
            scope["filter"] = self.filter
        # A query longer than the service takes is cut to its end, where a long message usually asks, instead of
        # failing the pipeline with a 422.
        hits = self._client.search(
            fit(query, SEARCH_QUERY_MAX_CHARS),
            limit=self.top_k if top_k is None else top_k,
            path=self.path,
            include=["memory"] if self.include_memory else None,
            **scope,
        )
        return {"documents": [_document(hit) for hit in hits]}
