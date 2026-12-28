"""Two Pydantic AI agents sharing one Mirabase Space, each with its own key.

No LLM API key is needed: both agents use Pydantic AI's ``FunctionModel`` so this script runs end to end against a
local Mirabase starter (``compose.quickstart.yml``) or any Mirabase engine:

1. The planner agent writes ``/launch/plan.md`` and stores its turn in the Space.
2. A second agent (``Release reviewer``) gets its own principal and short-lived API key scoped to that Space, reads
   ``/launch/plan.md``, appends a sign-off using ``if_match``, and stores its turn.
3. The script reads the Space's change feed and prints who wrote each change (principal display name and key name).

    export MIRABASE_API_KEY=...          # and MIRABASE_API_URL=http://127.0.0.1:4010 for the starter
    uv run --python 3.13 python examples/shared_space.py
"""

from __future__ import annotations

import json
import os
import sys
from datetime import UTC, datetime, timedelta
from typing import Any

from mirabase import Mirabase
from pydantic_ai import Agent, ModelMessage, ModelResponse, TextPart, ToolCallPart
from pydantic_ai.messages import ModelRequest, ToolReturnPart
from pydantic_ai.models.function import AgentInfo, FunctionModel

from mirabase_pydantic_ai import MirabaseMemory, MirabaseToolset

PLAN_PATH = "/launch/plan.md"


def _last_tool_result(messages: list[ModelMessage]) -> dict[str, Any] | None:
    for message in reversed(messages):
        if isinstance(message, ModelRequest):
            for part in reversed(message.parts):
                if isinstance(part, ToolReturnPart):
                    content = part.content
                    if isinstance(content, dict):
                        return content
                    if isinstance(content, str):
                        try:
                            parsed = json.loads(content)
                        except ValueError:
                            return None
                        return parsed if isinstance(parsed, dict) else None
    return None


def _planner_model(messages: list[ModelMessage], _info: AgentInfo) -> ModelResponse:
    result = _last_tool_result(messages)
    if result is None:
        return ModelResponse(
            parts=[
                ToolCallPart(
                    "mirabase_write_file",
                    {
                        "path": PLAN_PATH,
                        "content": "# Launch Plan\n\nShip date: Friday.\nOwner: Ada.\n",
                        "if_match": None,
                    },
                )
            ]
        )
    return ModelResponse(parts=[TextPart(f"Wrote {result['path']} (version {result['version_id']}).")])


def _reviewer_model(messages: list[ModelMessage], _info: AgentInfo) -> ModelResponse:
    tool_returns = [
        part
        for message in messages
        if isinstance(message, ModelRequest)
        for part in message.parts
        if isinstance(part, ToolReturnPart)
    ]
    if not tool_returns:
        return ModelResponse(
            parts=[ToolCallPart("mirabase_read_file", {"path": PLAN_PATH, "offset": None, "version": None})]
        )
    if len(tool_returns) == 1:
        read = _last_tool_result(messages) or {}
        updated = (read.get("text") or "").rstrip() + "\nReviewer sign-off: approved.\n"
        return ModelResponse(
            parts=[
                ToolCallPart(
                    "mirabase_write_file",
                    {"path": PLAN_PATH, "content": updated, "if_match": read.get("etag")},
                )
            ]
        )
    written = _last_tool_result(messages) or {}
    return ModelResponse(parts=[TextPart(f"Approved {written.get('path')} (version {written.get('version_id')}).")])


def run_demo(owner: Mirabase, *, base_url: str | None = None) -> list[dict[str, Any]]:
    """Run both agents against one shared Space and return the recorded changes."""
    space_client = owner.space_for("pydantic-ai-shared-space", name="Pydantic AI shared launch")
    space_id = space_client.space_id(None)

    reviewer_principal = owner.principals.create(
        {
            "kind": "agent",
            "display_name": "Release reviewer",
            "grant_capabilities": ["knowledge:read", "knowledge:write"],
        }
    )
    # "direct": an agent otherwise needs a review to change a file someone else wrote.
    owner.spaces.members.set(reviewer_principal["id"], {"role": "editor", "write_mode": "direct"}, space_id=space_id)
    expires_at = (datetime.now(UTC) + timedelta(minutes=10)).isoformat().replace("+00:00", "Z")
    issued_key = owner.keys.create(
        {
            "actor_id": reviewer_principal["id"],
            "name": "pydantic-ai-reviewer",
            "grant_capabilities": ["knowledge:read", "knowledge:write"],
            "allowed_space_ids": [space_id],
            "expires_at": expires_at,
            "revealable": False,
        }
    )
    token = issued_key.get("token")
    if not token:
        raise RuntimeError("No new reviewer API token was issued.")

    try:
        # Without a cursor the feed starts at the newest change, so take one before the agents write.
        before = owner.changes.list(space=space_id)["cursor"]

        planner_memory = MirabaseMemory(space_client, session_id="launch-plan")
        planner = Agent(
            FunctionModel(_planner_model),
            toolsets=[MirabaseToolset(space_client)],
            capabilities=[planner_memory],
        )
        plan_result = planner.run_sync("Write the initial launch plan.")
        planner_memory.close()
        print(f"Planner: {plan_result.output}")

        reviewer_client = Mirabase(api_key=token, base_url=base_url, space_id=space_id)
        reviewer_memory = MirabaseMemory(reviewer_client, session_id="launch-review")
        reviewer = Agent(
            FunctionModel(_reviewer_model),
            toolsets=[MirabaseToolset(reviewer_client)],
            capabilities=[reviewer_memory],
        )
        review_result = reviewer.run_sync("Review and approve the launch plan.")
        reviewer_memory.close()
        print(f"Reviewer: {review_result.output}")

        feed = owner.changes.list(cursor=before, space=space_id)
        changes = list(feed.get("data") or [])
        print("\nChanges recorded in Space", space_id)
        for change in changes:
            writer = (change.get("written_by") or {}).get("writer_name") or "unknown key"
            actor = change.get("actor_display_name") or change.get("actor_principal_id") or "unknown actor"
            print(
                f"  seq={change['seq']} op={change['op']} path={change.get('path', '-')} "
                f"version={change.get('version_id', '-')} actor={actor!r} key={writer!r}"
            )
        return changes
    finally:
        owner.keys.revoke(issued_key["id"])


def main() -> None:
    if not os.environ.get("MIRABASE_API_KEY"):
        sys.exit("Set MIRABASE_API_KEY first (and MIRABASE_API_URL=http://127.0.0.1:4010 for the starter).")
    base_url = os.environ.get("MIRABASE_API_URL")
    owner = Mirabase(base_url=base_url)
    run_demo(owner, base_url=base_url)


if __name__ == "__main__":
    main()
