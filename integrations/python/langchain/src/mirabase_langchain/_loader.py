from __future__ import annotations

from collections.abc import Callable, Iterator

from langchain_core.document_loaders import BaseLoader
from langchain_core.documents import Document
from mirabase import Mirabase, MirabaseError, MirabaseNotFoundError

from ._shared import unreadable_file


class MirabaseLoader(BaseLoader):
    """Loads Mirabase files as LangChain documents: one per file, with its extracted text (PDFs and other parsed
    formats included, once processed) and the path, entry and version it was read at.

    A file without text (an image, an archive) and a file still being processed do not stop the load: they are left
    out and listed in ``skipped`` as ``{"path", "reason"}``, the reason ``no_text_view`` or ``processing`` (review
    RT6-). Load again later to pick up the ones that were ``processing``.

        loader = MirabaseLoader(mb, path="/notes")
        docs = loader.load()
        pending = [file["path"] for file in loader.skipped if file["reason"] == "processing"]
    """

    def __init__(
        self,
        client: Mirabase,
        *,
        path: str = "/",
        recursive: bool = True,
        branch: str | None = None,
        snapshot: str | None = None,
        filter: Callable[[str], bool] | None = None,
    ) -> None:
        self.client = client
        self.path = path
        self.recursive = recursive
        self.branch = branch
        self.snapshot = snapshot
        self.filter = filter
        # The files the last (or current) load left out.
        self.skipped: list[dict[str, str]] = []

    def _files(self) -> Iterator[dict]:
        if self.path != "/":
            try:
                self.client.files.stat(self.path, branch=self.branch, snapshot=self.snapshot)
                yield {"path": self.path}
                return
            except MirabaseNotFoundError:
                pass
        for node in self.client.tree(self.path, recursive=self.recursive, branch=self.branch, snapshot=self.snapshot):
            if node.get("kind") == "file":
                yield node

    def lazy_load(self) -> Iterator[Document]:
        self.skipped = []
        for node in self._files():
            path = node["path"]
            if self.filter is not None and not self.filter(path):
                continue
            try:
                content = self.client.files.view(path, "text", branch=self.branch, snapshot=self.snapshot)
            except MirabaseError as error:
                unreadable = unreadable_file(error)
                if unreadable is None:
                    raise
                self.skipped.append({"path": path, "reason": unreadable["error"]})
                continue
            metadata = {
                "source": "mirabase",
                "path": path,
                "entry_id": content.get("entry_id"),
                "version_id": content.get("version_id"),
            }
            for key in ("media_type", "modified_at"):
                if node.get(key) is not None:
                    metadata[key] = node[key]
            if self.branch is not None:
                metadata["branch"] = self.branch
            if self.snapshot is not None:
                metadata["snapshot"] = self.snapshot
            yield Document(page_content=content.get("text") or "", id=content.get("version_id"), metadata=metadata)
