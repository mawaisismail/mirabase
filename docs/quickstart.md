---
site: quickstart
description: "Make your first calls in four steps: write a file, find it with a search, get an answer that cites it, and connect an agent over MCP with one command. Each step shows TypeScript, Python, and curl, with the response to expect."
---

# 5-minute quickstart

<a id="choose"></a>
## Choose how to run it

Choose hosted for an API key and no servers to run; choose self-hosted when the data must stay on your own machine. Both have the same API, SDKs, and MCP tools; only the install and the address differ.

<!-- diagram: Steps for hosted and self-hosted -->
```mermaid
flowchart TB
  subgraph hosted["Hosted · Mirabase Cloud"]
    direction TB
    hosted_0["Sign in at console.mirabase.io"]
    hosted_1["Create an API key"]
    hosted_2_0["npm i @mirabase/sdk"]:::code
    hosted_2_1["pip install mirabase"]:::code
    hosted_3["https://api.mirabase.io"]:::code
    hosted_0 --> hosted_1
    hosted_1 --> hosted_2_0
    hosted_1 --> hosted_2_1
    hosted_2_0 --> hosted_3
    hosted_2_1 --> hosted_3
  end
  subgraph self_hosted["Self-hosted · Open-source engine"]
    direction TB
    self_hosted_0_0["curl …/install.sh | sh"]:::code
    self_hosted_0_1["docker compose … up"]:::code
    self_hosted_1["Issue an agent key locally"]
    self_hosted_2_0["npm i @mirabase/sdk"]:::code
    self_hosted_2_1["pip install mirabase"]:::code
    self_hosted_3["MIRABASE_API_URL=http://127.0.0.1:4010"]:::code
    self_hosted_0_0 --> self_hosted_1
    self_hosted_0_1 --> self_hosted_1
    self_hosted_1 --> self_hosted_2_0
    self_hosted_1 --> self_hosted_2_1
    self_hosted_2_0 --> self_hosted_3
    self_hosted_2_1 --> self_hosted_3
  end
  classDef code font-family:monospace
```

<!-- table: Ways to run Mirabase; nowrap=0,2; break=1 -->
| Way | Install | Address | Best for |
| --- | --- | --- | --- |
| Hosted · SDK | `npm install @mirabase/sdk` or `pip install mirabase` | `https://api.mirabase.io` | Calling from application code, with no servers to run |
| Hosted · MCP | `npx @mirabase/mcp install` | `https://api.mirabase.io/mcp` | Agents such as Claude Code, Codex, and Cursor |
| Self-hosted · Install script | `curl -fsSL https://raw.githubusercontent.com/mirabase/mirabase/main/scripts/install.sh \| sh` | `http://127.0.0.1:4010` | Data that stays on your machine; needs Docker |
| Self-hosted · Container image | In a clone of the repository, `docker compose -f compose.quickstart.yml up -d --wait` | `http://127.0.0.1:4010` | Trying it on one machine from a clone of the repository, for example to change the code |
| Self-hosted · Server or cluster | Docker Compose on one server, the Helm chart or the AWS template | Your server's address | A deployment that keeps real data: see [Deployments](self-hosting-overview.md#deploy) |
| Both · CLI | `brew tap mirabase/tap && brew trust --tap mirabase/tap && brew install mirabase/tap/mirabase` or `npm install -g @mirabase/cli` | `MIRABASE_API_URL` | Reading and syncing files from a terminal; hosted by default |

<!-- switch:hosted -->
**Hosted (Mirabase Cloud)**

1. Sign in to the [console](https://console.mirabase.io) with GitHub or with a code sent to your email, create an API key, and store it in `MIRABASE_API_KEY`.
2. Install an SDK or connect MCP. The default address is the hosted one, so there is nothing to set.

<!-- switch:self-hosted -->
**Self-hosted**

1. Start the engine with the install script or the container image. See [Self-host agent memory with Mirabase](self-hosting-overview.md#start).
2. Set `MIRABASE_API_URL`, and give each agent its own key, never the root key. See [Point clients at your server](self-hosting-overview.md#clients).
3. The SDKs, the CLI, and MCP work the same way. In the curl examples on this page, replace `https://api.mirabase.io` with your address; the SDKs read `MIRABASE_API_URL`.

<!-- /switch -->

Steps 1 to 4 below use the hosted address in their examples. Where a step differs on a self-hosted engine, it has this switch.

<!-- site:agent-prompts -->

<a id="before"></a>
## Before you begin

<!-- switch:hosted -->
**Hosted (Mirabase Cloud)**

**Create an account and an API key.** Open the [console](https://console.mirabase.io), sign in, accept the terms, and create a key in Agents (New API key). The console displays the secret only once, so store it immediately. Your first sign-in creates your account and a default Space. The console reads files and memories and manages keys and access, but a console session cannot write files: write them with the API key, through the SDKs, the CLI, MCP or the REST API.

> [!NOTE]
> Sign-up is self-serve: sign in with GitHub or with a one-time code sent to your email address, and your account is active immediately on the `free` plan (1 GiB of storage, 10,000 writes and 10,000,000 model tokens per month, and 300 read and 60 write requests per minute, account-wide). There is no approval step. Sign-ups are capacity-limited: if daily capacity is reached or sign-up is temporarily closed, new accounts cannot be created, and the console shows why.

<!-- switch:self-hosted -->
**Self-hosted**

**Start the engine and load its address and key.** In a clone of the repository, start the starter, then load `MIRABASE_API_URL` and `MIRABASE_API_KEY` into your shell. The first start creates a tenant called `local`, with a default Space and a root key.

<!-- code: Start the starter and load the address and key -->
```bash
git clone --branch v0.12.0 --depth 1 https://github.com/mirabase/mirabase.git && cd mirabase
docker compose -f compose.quickstart.yml up -d --wait
eval "$(docker compose -f compose.quickstart.yml exec -T engine node dist/starter/main.js env)"
```

> [!NOTE]
> A self-hosted engine has no sign-up and no plan: it has no storage or monthly-write quota unless you set one. The key that the `eval` line loads is the root key, which can do everything, including issuing keys: keep it in your own shell. See [Limits](configuration.md#limits).

<!-- /switch -->

1. **Install an SDK**, or use curl. The TypeScript SDK requires Node.js 20.3 or newer and ships as ES modules only: add each step's example to `quickstart.mjs` in order and run it with `node quickstart.mjs`. The Python SDK requires Python 3.11 or newer.
2. **Set the key and check your identity.** Store the key in the `MIRABASE_API_KEY` environment variable, then call `GET /v2/whoami`.

<!-- code: Install an SDK -->

```ts
npm install @mirabase/sdk
```

```python
# Debian, Ubuntu and Homebrew Python refuse pip outside a virtual environment (PEP 668): create one first.
python3 -m venv .venv && . .venv/bin/activate
pip install mirabase
```

```bash title="curl"
# Nothing to install. The curl examples require bash or zsh, where $'…' converts \n into a newline.
```

<!-- code: Set the key and check your identity -->

```bash title="curl"
export MIRABASE_API_KEY="mb_live_..."

curl https://api.mirabase.io/v2/whoami \
  -H "Authorization: Bearer $MIRABASE_API_KEY"
```

```ts
import { Mirabase } from "@mirabase/sdk";

// Reads the MIRABASE_API_KEY environment variable.
const mb = new Mirabase();

const me = await mb.whoami();
console.log(me.effective_capabilities);
```

```python
from mirabase import Mirabase

# Reads the MIRABASE_API_KEY environment variable.
mb = Mirabase()

me = mb.whoami()
print(me["effective_capabilities"])
```

`effective_capabilities` lists what this key can actually do: the capabilities that both the principal and the key hold. Keys created in the console have the six capabilities below by default. Step 3 requires `knowledge:read` and `knowledge:answer`. To restrict a key, see [Authentication and API keys](https://mirabase.io/developers/authentication).

<!-- code: Identity response -->

```json
{
  "tenant_id": "<tenant_id>",
  "principal": {
    "id": "prn_2f8a6c10e4b93d71",
    "kind": "human",
    "roles": [
      "tenant_admin"
    ],
    "capabilities": [
      "knowledge:read",
      "knowledge:answer",
      "knowledge:write",
      "knowledge:manage",
      "memory:candidate",
      "memory:confirm"
    ],
    "created_at": "2026-11-26T08:00:00.000Z"
  },
  "key": {
    "id": "key_6d1b8e32a5c94f07",
    "prefix": "mb_live_...",
    "capabilities": [
      "knowledge:read",
      "knowledge:answer",
      "knowledge:write",
      "knowledge:manage",
      "memory:candidate",
      "memory:confirm"
    ]
  },
  "effective_capabilities": [
    "knowledge:read",
    "knowledge:answer",
    "knowledge:write",
    "knowledge:manage",
    "memory:candidate",
    "memory:confirm"
  ]
}
```

> [!NOTE]
> If you only need to write and retrieve memory, start with the [Memory quickstart](https://mirabase.io/developers/memory-quickstart): three HTTP calls and no SDK to install.

<a id="write-file"></a>
## Step 1: Write a file

The body of `PUT /v2/spaces/{space_id}/files` is the file content. You do not need to create parent directories first, and `default` refers to your default Space (with a key limited to one Space, `default` is that Space). When the response returns, the write is committed and readable. The example waits up to 10 seconds for indexing to finish, so the next two steps can use the file. A timeout is not an error: the write is committed either way.

<!-- code: Write /notes/launch.md -->

```bash title="curl"
# Prefer: wait=10 holds the response for up to 10 seconds, until the file is indexed.
curl -s -X PUT "https://api.mirabase.io/v2/spaces/default/files?path=/notes/launch.md" \
  -H "Authorization: Bearer $MIRABASE_API_KEY" \
  -H "Content-Type: text/markdown" \
  -H "Prefer: wait=10" \
  --data-binary $'The launch is on March 14.\nTina owns the checklist.\n'
```

```ts
// waitSeconds holds the response for up to 10 seconds, until the file is indexed.
const written = await mb.files.write("/notes/launch.md", "The launch is on March 14.\nTina owns the checklist.\n", {
  contentType: "text/markdown",
  waitSeconds: 10,
});
console.log(written.version_id, written.entry.knowledge.state);
```

```python
# wait_seconds holds the response for up to 10 seconds, until the file is indexed.
written = mb.files.write(
    "/notes/launch.md",
    "The launch is on March 14.\nTina owns the checklist.\n",
    content_type="text/markdown",
    wait_seconds=10,
)
print(written["version_id"], written["entry"]["knowledge"]["state"])
```

<!-- code: Write response (excerpt) -->

```json
{
  "version_id": "ver_eba2c457e8456f97",
  "entry": {
    "id": "ent_cecf61d9d54a1dbb",
    "space_id": "col_91f8c425c93c2f99",
    "title": "launch.md",
    "latest_version_id": "ver_eba2c457e8456f97",
    "source_type": "file",
    "file": {
      "path": "/notes/launch.md",
      "size": 52,
      "media_type": "text/markdown",
      "etag": "\"ver_eba2c457e8456f97\"",
      "modified_at": "2026-11-26T08:30:00.000Z"
    },
    "knowledge": {
      "state": "indexed"
    }
  },
  "version_created": true
}
```

- `entry.id`: the file's stable identity, which does not change across renames and moves.
- `version_id`: the immutable version this write created. Citations, diffs, and reverts all refer to versions.
- `entry.knowledge.state`: `indexed` means processing is complete. At `searchable`, keyword search already finds the text and semantic search follows shortly; see [Processing](https://mirabase.io/developers/processing) for progress.

<a id="search"></a>
## Step 2: Search for the file

`POST /v2/retrieval/search` takes natural language or keywords and returns passages ranked by relevance. Each hit includes its source Entry, version, and path. If you omit the Space, the search covers every Space the key can read.

<!-- code: Search -->

```bash title="curl"
curl -s -X POST https://api.mirabase.io/v2/retrieval/search \
  -H "Authorization: Bearer $MIRABASE_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"query": "launch date"}'
```

```ts
const hits = await mb.search("launch date");
for (const hit of hits) console.log(hit.path, hit.score, hit.text);
```

```python
hits = mb.search("launch date")
for hit in hits:
    print(hit.get("path"), hit["score"], hit["text"])
```

<!-- code: Search response -->

```json
{
  "data": [
    {
      "entry_id": "ent_cecf61d9d54a1dbb",
      "version_id": "ver_eba2c457e8456f97",
      "space_id": "col_91f8c425c93c2f99",
      "title": "launch.md",
      "text": "The launch is on March 14.\nTina owns the checklist.\n",
      "score": 0.71,
      "citation_id": "c1",
      "source_type": "file",
      "path": "/notes/launch.md",
      "modified_at": "2026-11-26T08:30:00.000Z"
    }
  ],
  "trace_id": "trc_5d0c1e7a92b34f68",
  "partial": false
}
```

`score` is comparable within one response only. `partial` is `true` when the result may be incomplete. For more parameters, see [Search](https://mirabase.io/developers/retrieval#search).

<a id="answer"></a>
## Step 3: Get a cited answer

`POST /v2/retrieval/answer` selects evidence from files, knowledge, and memory, generates an answer with a model, and marks inline citations as `[cN]`. Each citation points to a specific version of an Entry: here `version_id` is the version written in step 1. If the evidence is insufficient, it returns `status: "abstained"` with a `reason` and no answer.

<!-- code: Answer with citations -->

```bash title="curl"
curl -s -X POST https://api.mirabase.io/v2/retrieval/answer \
  -H "Authorization: Bearer $MIRABASE_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"question": "When is the launch, and who owns the checklist?"}'
```

```ts
const reply = await mb.answer("When is the launch, and who owns the checklist?");
if (reply.status === "answered") console.log(reply.answer, reply.citations);
else console.log("abstained:", reply.reason);
```

```python
reply = mb.answer("When is the launch, and who owns the checklist?")
if reply["status"] == "answered":
    print(reply["answer"], reply["citations"])
else:
    print("abstained:", reply.get("reason"))
```

<!-- code: Answer response (excerpt) -->

```json
{
  "status": "answered",
  "answer": "- **Launch date:** March 14 [c1]\n- **Checklist owner:** Tina [c1]",
  "citations": [
    {
      "citation_id": "c1",
      "entry_id": "ent_cecf61d9d54a1dbb",
      "version_id": "ver_eba2c457e8456f97",
      "space_id": "col_91f8c425c93c2f99",
      "path": "/notes/launch.md",
      "modified_at": "2026-11-26T08:30:00.000Z",
      "title": "launch.md",
      "source": "knowledge",
      "text": "The launch is on March 14.\nTina owns the checklist.\n"
    }
  ],
  "evidence_count": 1,
  "pack_id": "trc_b67b4d4494102309",
  "partial": false
}
```

`answer` is Markdown text and may contain lists and bold text. Render it as Markdown when you show it to a user, or strip the formatting when you need plain text. The wording comes from a model and can differ between requests.

<!-- switch:hosted -->
**Hosted (Mirabase Cloud)**

> [!NOTE]
> This step requires the `knowledge:answer` capability; without it, the request returns 403 `forbidden`. Generating an answer calls a model and counts against your plan's monthly model usage; when the quota is exceeded, the request returns 429 `quota_exceeded`. `GET /v2/usage` shows your remaining usage: see [Rate limits and quotas](https://mirabase.io/developers/conventions#rate-limits). To generate the answer with your own model, fetch the evidence with [context](https://mirabase.io/developers/retrieval#context) instead.

<!-- switch:self-hosted -->
**Self-hosted**

> [!NOTE]
> This step needs a language model, and the starter chooses none: until you connect one, the request returns 503 `answer_not_configured`. Export one provider key or start Ollama, then run `./scripts/setup-models.sh`. See [Connect a model](self-hosting-overview.md#models). Model calls go to your own provider and count against its limits, not against a Mirabase plan. To generate the answer with your own model, fetch the evidence with [context](https://mirabase.io/developers/retrieval#context) instead.

<!-- /switch -->

<a id="mcp"></a>
## Step 4: Connect an agent

Over MCP, an agent reads and writes the same files and sees the same versions the API and the SDKs return. Run the command below in Claude Code. For Codex, the JSON configuration, and other clients, see [Connect an Agent (MCP)](https://mirabase.io/developers/agents#connect).

<!-- switch:hosted -->
**Hosted (Mirabase Cloud)**

> [!NOTE]
> This command stores your console key in Claude Code's configuration. That key can issue keys, so use it only to try Mirabase. For lasting use, give the agent its own key; see [Set up an Agent](https://mirabase.io/developers/permissions#agents).

<!-- code: Connect over MCP -->

```text title="Claude Code"
claude mcp add --transport http --scope user mirabase "https://api.mirabase.io/mcp?toolsets=core" \
  --header "Authorization: Bearer $MIRABASE_API_KEY"
```

<!-- switch:self-hosted -->
**Self-hosted**

First give the agent its own key: [Give the agent its own key](mcp.md#give-the-agent-its-own-key) has the commands and sets `AGENT_KEY`. Never put the root key into a client configuration. Without `--scope user`, the server is available only in the directory where you ran the command.

<!-- code: Connect over MCP -->

```text title="Claude Code"
claude mcp add --transport http --scope user mirabase "$MIRABASE_API_URL/mcp?toolsets=core" \
  --header "Authorization: Bearer $AGENT_KEY"
```

<!-- /switch -->

`?toolsets=core` in the command loads only the core tools (16 tools, about 5,500 tokens of definitions). Without it, every tool is loaded (about 40 tools, about 12,000 tokens). For the other toolsets, see [Toolsets](https://mirabase.io/developers/agents#toolsets).

After connecting, ask the agent: “Read /notes/launch.md in Mirabase and tell me the launch date.” The MCP tools cover reading and writing files, search, context, answers, and memory, as well as file history, diff, revert, and branches. For the tool list, see [MCP tools](https://mirabase.io/developers/agents#tools). When you are done trying, run `claude mcp remove mirabase`, or add the server again with the agent's key.

<a id="recap"></a>
## Summary

- The file you wrote became an **Entry**, and each write creates an immutable **version**.
- The file was processed in the background: first available to keyword search, then to semantic search, with knowledge and memory distilled from it.
- Search hits and answers point back to their source: the Entry, the version, and the path.
- An agent over MCP uses the same data under the same permissions.

## Troubleshooting

Failed requests return an `error` object containing `code`, `status`, `message`, `request_id`, `retryable`, and, where a fixed next step exists, `remediation.action`. Branch on `code` and `remediation.action` rather than `message`. See [API conventions](https://mirabase.io/developers/conventions#errors) for the error envelope and retry rules, and [Error codes](https://mirabase.io/developers/errors#codes) for the full list. If something still does not work, [open a bug report](https://github.com/mirabase/mirabase/issues/new?template=bug_report.yml) with the `request_id`, and remove API keys and personal data first.

<!-- table: Common quickstart errors -->
| Status and code | Cause | What to do |
| --- | --- | --- |
| 401 `unauthorized` | The API key is missing, invalid, expired, or revoked. | Check that `MIRABASE_API_KEY` is set and sent as `Authorization: Bearer ...` without extra whitespace, or create a new key in the console. |
| 403 `forbidden` | The key's capabilities or the principal's Space role do not permit this operation, for example an answer without `knowledge:answer`. | Call `GET /v2/whoami` to inspect `effective_capabilities`, then use a key or role with the required permission. See [Permissions](https://mirabase.io/developers/permissions). |
| No search hits, or the answer's status is `abstained` | The file is still being processed, or the file does not cover the question. | Check `entry.knowledge.state` in the write response. If a response includes `pending_processing`, retry shortly. See [Processing](https://mirabase.io/developers/processing). |
| 428 `precondition_required` | The Space has `require_if_match_for_agents` on, and an agent overwrote an existing file without `If-Match`. | Read the file, send its `ETag` as `If-Match`, and write again; to overwrite whatever is there, send `If-Match: *`. |
| 422 `validation_error` | A query parameter, header, or field in the request body is invalid or unknown. | Read `field` and `errors` in the error body, fix the request, and send it again. |
| 429 `rate_limited` | The per-minute request rate (`limit` is `request_rate`) or the concurrent operation limit (`limit` is `concurrency`) was reached. | Wait the number of seconds in the `Retry-After` header (1 second when `limit` is `concurrency`) plus a short random time, so that several clients do not come back together; the SDKs do this. When `limit` is `concurrency`, send fewer requests at the same time. |
| 429 `quota_exceeded` | A plan quota is exceeded; the `quota` field says which one. | Retrying does not help. Check `GET /v2/usage`; the monthly quotas reset at the start of the month, UTC. |

<a id="next"></a>
## Next steps

1. Learn how [Entries, versions, files, knowledge, and memory](concepts.md) fit together.
2. [Edit a file](https://mirabase.io/developers/files#patch), [compare and revert versions](https://mirabase.io/developers/files#versions), or keep an agent's changes on a [branch](https://mirabase.io/developers/branches) first.
3. Get evidence for your own model with [context](https://mirabase.io/developers/retrieval#context), or [stream an answer](https://mirabase.io/developers/retrieval#answer).
4. [Write a memory](https://mirabase.io/developers/memory#create), or [ingest a conversation](https://mirabase.io/developers/memory#conversation) to distill memories from it.
5. Give each end user [their own Space](concepts.md#space-per-user), looked up by your user ID.
6. Require an agent's writes to [go through proposals and review](https://mirabase.io/developers/files#proposals), or [restrict the directories it can write to](https://mirabase.io/developers/permissions#roots).
7. Follow the [longer walk-through with curl](walkthrough.md): edit a file safely, read its history, and merge a branch.
