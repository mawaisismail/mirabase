# @mirabase/n8n-nodes-mirabase

An [n8n](https://n8n.io) community node for Mirabase: write and read files in a Space, store conversations and
memories, search them, build a context pack and answer with citations, from any workflow.

Status: in development (`0.12.0`). The package is `private` until #226 is complete, so a release does not publish it
([`scripts/publish/build-integrations.sh`](../../../scripts/publish/build-integrations.sh) skips private packages).
Tested with `n8n-workflow` 2.50.14. Apache-2.0.

It has the credential, the File, Conversation, Memory, Retrieval and Space resources, and the `Mirabase Trigger` node
in polling mode. Use as an AI Agent tool and the trigger's webhook mode come next
([#226](https://github.com/mirabase/mirabase/issues/226)).

## Credentials

`Mirabase API` takes an API key and the base URL of the API: Mirabase Cloud (`https://api.mirabase.io`) by default,
or a self-hosted engine, such as `http://127.0.0.1:4010` for the starter. n8n tests it with `GET /v2/whoami`.

Give each workflow a key of its own, so its writes are recorded under its name ([Give the agent its own
key](../../../docs/mcp.md#give-the-agent-its-own-key)), and limit the key to the Spaces the workflow needs.

## Operations

| Resource | Operation | What it does |
| --- | --- | --- |
| File | Write | Writes text, or a binary file from the input item, to a path. Every write is a new version. Options: content type, a version message, and a wait of up to 10 seconds for the version to become searchable. |
| File | Read | Reads a file as text (Mirabase's text view, in JSON, with an optional window: offset and max characters) or as binary data with its type and name. |
| File | List | Lists a folder, or everything under it, one item per file or folder. Return All follows the pages. |
| File | Delete | Moves a file to the Space's trash. |
| Retrieval | Search | Passages by meaning, best first, one item per hit with its citation, path and version. Options: limit, a folder or file, memories too. |
| Retrieval | Context Pack | Cited context for a task within a token budget, to put in a model's prompt. |
| Retrieval | Answer | An answer from the Space with the citations it rests on. Needs an answer model connected to the engine. |
| Conversation | Store | Stores a batch of 1 to 1000 chat turns (entered as fields, or as a JSON array of `{ role, content }`) under a session ID; Mirabase distills memories from it afterwards. Options: title, memory instructions and language, skip memories, mask credentials, and a wait while the stored batch is processed: up to 10 seconds, until it can be searched, or up to 30 seconds (30 by default) with Wait for Memories, until its memories are distilled. Returns the receipt with its `entry_id`. |
| Memory | Create | Writes a project, agent or account memory: its kind, text (up to 2000 characters), the situations it applies in, and a pin. Project and agent memories go to the Space. |
| Memory | List | Lists memories, one item per memory. Filters: scope, Space, status, kind, the Entry they come from (such as a stored conversation) and text. Return All follows the pages. |
| Memory | Forget | Hides a memory from every read, restorable for 30 days, or erases it for good. An account memory is always erased for good. |
| Space | List | Lists the Spaces the key can see. Return All follows the pages. |
| Space | Create | Creates a Space with a name, and optionally a description and your own external ID for it. |
| Space | Find by External ID | Returns the Space that carries your external ID, or no item when there is none (turn on **Always Output Data** to branch on that). |

Pick the Space from the list, which loads the Spaces the key can see, or give it by ID: a Space ID,
`ext:<external id>` for the Space that carries your own id, or `default` (the default). The Retrieval operations take
several Space IDs, separated by commas. A query, task or question longer than the API takes
is cut to its end, as in the other integrations ([`_shared/limits.ts`](../_shared/limits.ts)).

With **Continue On Fail**, an item that fails becomes an output item with `error`, and the next items still run.

## Mirabase Trigger

Starts a workflow when a file in a Space changes: one execution per check, one item per change. Each item is the change
as the feed gives it (`op`, `path`, `entry_id`, `version_id`, `seq`, `created_at`), with who made it
(`actor_principal_id`, `actor_display_name`, and `written_by` when the change came through a key or connection) and
`space_id`.

It checks `GET /v2/spaces/{space_id}/changes` at the times set under **Poll Times**, from a cursor it keeps in the
workflow, so it works with any n8n, including one on a laptop. The first check after activation only notes where the
feed stands; changes from then on start the workflow. One check reads up to 10 pages of 100 changes and leaves the rest
for the next.

- **Space**: from the list, or by ID. Changing it starts the feed again from now.
- **Events**: create, update, move, delete and restore, all on by default.
- **Ignore This Key's Own Changes** (on by default) sends `exclude_actor=me`, so a workflow that writes to the Space
  with the same key does not start itself again. Give each workflow a key of its own.
- **Path**: only changes to that file or under that folder. A file moved out of what the key can read has no path and
  is left out.

The feed keeps 90 days. When the saved cursor is older, the API answers 410 `cursor_expired`: the trigger emits one
item with `op: "cursor_expired"` and a message, and goes on from now. Branch on `op` to catch up from the file list
(File > List). Any other error fails that check, and the next check tries again from the same cursor.

**Fetch Test Event** reads the changes since the last check. With none, it says so: change a file in the Space and fetch
again. The key needs `knowledge:read` on the Space.

## How it is built

n8n loads a node as CommonJS from `dist/`, and this workspace is ESM. The package has no `"type": "module"`, so
`tsc` with the shared [`tsconfig.base.json`](../../tsconfig.base.json) (`module: NodeNext`) emits CommonJS. Its own
`tsconfig.json` only turns off `verbatimModuleSyntax`, which forbids `import` in a CommonJS file. The build copies the
icon next to the node, where n8n looks for `file:mirabase.svg`.

The node has no run-time dependencies, as verified community nodes must not: it calls the API with n8n's own
`httpRequestWithAuthentication`. `n8n-workflow` is a peer dependency. The tests run the node against the SDK's fake
server ([`sdk/test-support/fake-developer-server.ts`](../../../sdk/test-support/fake-developer-server.ts)) through a
small stand-in for n8n's execute functions ([`test/harness.ts`](test/harness.ts)).

```sh
cd integrations && pnpm install
pnpm --filter @mirabase/n8n-nodes-mirabase build
pnpm --filter @mirabase/n8n-nodes-mirabase test
```

To try it in a local n8n, link the built package into n8n's custom folder (`~/.n8n/custom`) and restart n8n.
