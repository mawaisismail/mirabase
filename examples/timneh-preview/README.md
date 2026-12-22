# Timneh note preview

What would leave a Timneh node if one note became a Mirabase file write? This example previews one sentence from a
synthetic note, then shows the same preview cancelled and approved. Everything is in memory: no Timneh account,
Mirabase server, model key or network call.

Run it from the repository root (Node.js 24):

```sh
node examples/timneh-preview/preview.mjs
node --test examples/timneh-preview/preview.test.mjs
```

`preview.mjs` exports:

- `previewEntry({ node, entryId, sentence })` reads the entry (the SDK's `getEntry(id)` shape, `{ entry, versions }`)
  and returns only the entry's `status` and `version`, the selected sentence and the destination Space and path. An
  entry that is not active is skipped (`skipped: "inactive"`).
- `decide({ node, entryId, preview, decision })` is the consent step. `cancel` returns `write: null`; `approve`
  re-reads the entry and returns `write: null` again if it is no longer active or its version changed since the
  preview. Otherwise `write` has exactly the `mira.files.write` arguments: `space_id`, `path`, `content` and
  `create_only: true`.
- `memoryNode(notes)` stands in for the Timneh SDK's owner connection, with `replace(id, note)` for the changed-version
  test.

`fixtures.mjs` holds two synthetic `getEntry(id)` results: the selected note (current entry, one previous version,
private metadata) and a control note. The tests check that the source ID, node address, profiles, metadata, the
previous date and the control note never reach the preview or the write arguments. No real files or users are
involved.

The `mira.files.write` tool is listed in [the MCP documentation](../../docs/mcp.md); the Timneh SDK types are in
[knotport-ai/timneh](https://github.com/knotport-ai/timneh/blob/main/packages/sdk-js/index.d.ts).
