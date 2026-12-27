from __future__ import annotations

from collections.abc import Callable, Iterable
from typing import Any

from llama_index.core.readers.base import BaseReader
from llama_index.core.schema import Document
from mirabase import Mirabase, MirabaseError, MirabaseNotFoundError

from ._shared import unreadable_file


class MirabaseReader(BaseReader):
    """Loads Mirabase files as LlamaIndex documents: one per file, with its extracted text (PDFs and other parsed
    formats included, once processed) and the path, entry and version it was read at.

    A file without text (an image, an archive) and a file still being processed do not stop the load: they are left
    out and listed in ``skipped`` as ``{"path", "reason"}``, the reason ``no_text_view`` or ``processing`` (review
    RT6-). Load again later to pick up the ones that were ``processing``.

        reader = MirabaseReader(mb)
        documents = reader.load_data(path="/notes")
        pending = [file["path"] for file in reader.skipped if file["reason"] == "processing"]
    """

    def __init__(self, client: Mirabase) -> None:
        self.client = client
        # The files the last (or current) load left out.
        self.skipped: list[dict[str, str]] = []

    def lazy_load_data(
        self,
        path: str = "/",
        *,
        recursive: bool = True,
        branch: str | None = None,
        snapshot: str | None = None,
        filter: Callable[[str], bool] | None = None,
    ) -> Iterable[Document]:
        self.skipped = []
        for node in self._files(path, recursive, branch, snapshot):
            if filter is not None and not filter(node["path"]):
                continue
            try:
                content = self.client.files.view(node["path"], "text", branch=branch, snapshot=snapshot)
            except MirabaseError as error:
                unreadable = unreadable_file(error)
                if unreadable is None:
                    raise
                self.skipped.append({"path": node["path"], "reason": unreadable["error"]})
                continue
            metadata: dict[str, Any] = {
                "source": "mirabase",
                "path": node["path"],
                "entry_id": content.get("entry_id"),
                "version_id": content.get("version_id"),
            }
            for key in ("media_type", "modified_at"):
                if node.get(key) is not None:
                    metadata[key] = node[key]
            if branch is not None:
                metadata["branch"] = branch
            if snapshot is not None:
                metadata["snapshot"] = snapshot
            yield Document(
                id_=content.get("version_id") or node["path"],
                text=content.get("text") or "",
                metadata=metadata,
                excluded_embed_metadata_keys=["entry_id", "version_id", "snapshot", "source"],
                excluded_llm_metadata_keys=["entry_id", "version_id", "snapshot", "source"],
            )

    def _files(self, path: str, recursive: bool, branch: str | None, snapshot: str | None) -> Iterable[dict[str, Any]]:
        if path != "/":
            try:
                self.client.files.stat(path, branch=branch, snapshot=snapshot)
                yield {"path": path}
                return
            except MirabaseNotFoundError:
                pass
        for node in self.client.tree(path, recursive=recursive, branch=branch, snapshot=snapshot):
            if node.get("kind") == "file":
                yield node
