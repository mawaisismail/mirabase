import json
from collections.abc import Generator

from dify_plugin import Tool
from dify_plugin.entities.tool import ToolInvokeMessage
from mirabase import MirabaseError

from _shared import tool_specs
from connection import ANSWER_TIMEOUT, REQUEST_TIMEOUT, client, explain


def _required_text(params: dict, name: str) -> None:
    value = params.get(name)
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"Supply a non-empty {name}.")


def _search_limit(value: object) -> int:
    if value is None or value == "":
        return 10
    if isinstance(value, str) and len(value) <= 2 and value.isdecimal():
        value = int(value)
    if isinstance(value, float) and value.is_integer():
        value = int(value)
    if type(value) is not int or not 1 <= value <= 10:
        raise ValueError("limit must be a whole number from 1 to 10.")
    return value


class MirabaseTool(Tool):
    operation: str

    def _invoke(self, tool_parameters: dict) -> Generator[ToolInvokeMessage, None, None]:
        params = dict(tool_parameters)
        space = params.get("space")
        if space is not None and (not isinstance(space, str) or space != space.strip()):
            raise ValueError("Supply a Space ID without surrounding whitespace.")
        if self.operation == "search":
            _required_text(params, "query")
            params["limit"] = _search_limit(params.get("limit"))
            if params.get("path") is not None and not isinstance(params["path"], str):
                raise ValueError("path must be text.")
        else:
            _required_text(params, "question")

        timeout = ANSWER_TIMEOUT if self.operation == "answer" else REQUEST_TIMEOUT
        try:
            with client(self.runtime.credentials, timeout=timeout) as mb:
                # Pin retrieval to one Space, even when Dify omits the Space input.
                space_id = space or mb.space_id(None)
                specs = tool_specs(mb.space(space_id), read_only=True)
                result = next(spec for spec in specs if spec.name == f"mirabase_{self.operation}").run(params)
        except MirabaseError as exc:
            raise ValueError(explain(exc)) from None

        yield self.create_text_message(json.dumps(result, ensure_ascii=False))
        yield self.create_json_message(result)
        yield self.create_variable_message("result", result)
        if self.operation == "answer":
            yield self.create_variable_message("citations", result["citations"])
            yield self.create_variable_message("status", result["status"])
        else:
            yield self.create_variable_message("citations", result["hits"])
