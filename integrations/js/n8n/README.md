# @mirabase/n8n-nodes-mirabase

An [n8n](https://n8n.io) community node for Mirabase: write and read files in a Space, store conversations and
memories, search them, build a context pack and answer with citations, from any workflow.

Status: in development (`0.12.0`). The package is `private` until #226 is complete, so a release does not publish it
([`scripts/publish/build-integrations.sh`](../../../scripts/publish/build-integrations.sh) skips private packages).
Tested with `n8n-workflow` 2.50.14. Apache-2.0.

It has the credential, the File, Conversation, Memory, Retrieval and Space resources, and works as a tool for n8n's AI
Agent node. The `Mirabase Trigger` node comes next ([#226](https://github.com/mirabase/mirabase/issues/226)).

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

**Read Only** refuses every operation that writes (File Write and Delete, Conversation Store, Memory Create and
Forget, Space Create) before anything is sent. A key without write access enforces the same in Mirabase itself.

## Use it as an AI Agent tool

The node is usable as a tool (`usableAsTool`), so n8n also offers **Mirabase Tool** under the AI Agent node's tools.
n8n 2.x needs no setting for a community node to be a tool. Each Mirabase Tool runs one operation, so add one for each
thing the agent may do, for example Retrieval > Search and Retrieval > Answer.

- **Let the model fill the fields.** Click the AI button beside a field such as Query, Question, Task or Path, or
  write `{{ $fromAI('query', 'What to look for, in plain words', 'string') }}`. Give each a description: the model
  reads it, and n8n sends nothing else about the field.
- **Tool Description.** Set Automatically names the operation, such as "Search files and knowledge in Mirabase". Set
  Manually starts from a description written for a model; say there which Space the tool reads and what is in it.
- **An agent that only reads.** Turn on **Read Only** and give the workflow a key that can only read
  (`knowledge:read`). Set the tool's **On Error** to **Continue**, so a refused or failed call reaches the model as an
  `error` it can read and explain, not as an empty result.
- Search, Context Pack and Answer return citations. Ask the agent, in its system message, to cite what the tool
  returns.

Checked against a local n8n 2.50.21 (`n8n execute`), with the package installed as a community node, an AI Agent
(version 2.2) and stand-ins for the model and the API: the agent called Retrieval > Search with the query it wrote and
got the hit back, and a Read Only Memory > Create sent nothing and returned the refusal to the model.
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

To try it in a local n8n, install the packed package as a community node and restart n8n:

```sh
pnpm --filter @mirabase/n8n-nodes-mirabase build
(cd js/n8n && pnpm pack --pack-destination /tmp)
mkdir -p ~/.n8n/nodes && cd ~/.n8n/nodes && npm install /tmp/mirabase-n8n-nodes-mirabase-*.tgz
```
