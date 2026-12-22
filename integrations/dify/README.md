# Mirabase for Dify

Search Mirabase files and ask questions about them from Dify. Both tools expose source paths and version IDs through
the workflow's `citations` output.

See the [setup and remote-debug guide](../../docs/integrations/dify.md). Use a dedicated Mirabase key with access to
the Space you want to query. Answer uses the answer model configured in Mirabase.

## Development

From this directory, use Python 3.12 and run:

```sh
uv run --python 3.12 --locked pytest -q
uv run --python 3.12 --locked ruff check .
uv run --python 3.12 --locked ruff format --check .
```

The tests exercise Dify's provider and tool registration against the Python SDK's local HTTP test server.
The shared tool implementation comes from `../python/_shared/_shared.py`. Run
`node ../scripts/sync-shared.mjs` to refresh it after edits. See the [privacy note](PRIVACY.md).
