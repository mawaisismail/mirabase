from __future__ import annotations

import asyncio
from collections.abc import Sequence
from typing import Any, Literal

from mirabase import Mirabase
from pydantic_ai import FunctionToolset, Tool

from ._shared import ToolName, ToolSpec, tool_specs


def _tool(spec: ToolSpec) -> Tool[Any]:
    async def invoke(**kwargs: Any) -> dict[str, Any]:
        # The shared tool specs use the synchronous SDK; run each request off the event loop.
        return await asyncio.to_thread(spec.run, kwargs)

    tool = Tool.from_schema(
        invoke,
        name=spec.name,
        description=spec.description,
        json_schema=spec.input_schema,
        takes_ctx=False,
    )
    tool.strict = True
    return tool


class MirabaseToolset(FunctionToolset[Any]):
    """Pydantic AI ``FunctionToolset`` exposing the five shared Mirabase tools with strict JSON schemas.

    Pass ``branch`` to send file reads and writes to a branch for review before merging, ``read_only=True`` to omit
    the writing tool, ``include`` to select a subset of tools, and ``spaces`` to widen retrieval across Spaces. Pin
    ``client`` with ``mb.space_for(user_id)`` to keep each end user in their own Space.
    """

    def __init__(
        self,
        client: Mirabase,
        *,
        spaces: Sequence[str] | Literal["all"] | None = None,
        branch: str | None = None,
        read_only: bool = False,
        include: Sequence[ToolName] | None = None,
        max_read_chars: int = 20_000,
        max_results: int = 10,
        id: str | None = None,
    ) -> None:
        specs = tool_specs(
            client,
            spaces=spaces,
            branch=branch,
            read_only=read_only,
            include=include,
            max_read_chars=max_read_chars,
            max_results=max_results,
        )
        super().__init__(tools=[_tool(spec) for spec in specs], strict=True, id=id)
