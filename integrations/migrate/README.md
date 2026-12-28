# @mirabase/migrate

[Website](https://mirabase.io) · [Documentation](https://mirabase.io/developers) · [Console](https://console.mirabase.io) · [GitHub](https://github.com/mirabase/mirabase) ·
[Comparisons and migration steps](https://mirabase.io/compare) · [Use cases](https://mirabase.io/use-cases)

Migrate from Mem0, Zep, Graphiti, Letta, Hindsight, MemOS, LangGraph, LangMem, Supermemory, Cognee, ChatGPT,
Claude, Open WebUI, or Markdown folders and Obsidian vaults to Mirabase with one command: your memories,
conversations and documents, with their owners, ids and times.

[Mirabase](https://mirabase.io) gives your agents precise context. It is the Agentic Dropbox: files in, context out.
Agents and people share one Space of versioned files, searchable knowledge and long-term memory. Search results, answers
and extracted memories name the source they came from.
What you import becomes versioned files, conversations and memories that every agent connected to the Space can use.

Released with the SDKs, under the same version number. Apache-2.0. Node.js 22 or later.

## Start in 30 seconds

```sh
npx @mirabase/migrate <your export>            # detects the format and prints the plan; nothing is sent
npx @mirabase/migrate <your export> --apply    # imports it into the account of MIRABASE_API_KEY
```

The export can be a JSON or JSON Lines file, a folder or a ZIP archive, as the source writes it. The plan says
what was detected, how many memories, conversations, texts and files will be written, into which Space, what is
left out and why, and about how long the import takes. Run in a terminal without `--apply`, the command asks
`Import N items now? [y/N]` after the plan.

Set `MIRABASE_API_KEY` before `--apply` ([create a key](https://console.mirabase.io) for Mirabase Cloud). For a
self-hosted engine, also set `MIRABASE_API_URL` (or pass `--api-url`). Name the source first
(`npx @mirabase/migrate mem0 memories.json`) when you want to skip detection.

## Export your data from Mem0, Zep, Letta, Hindsight and others

Import reads files you already have. It never contacts the other service and needs none of its credentials.
`pull mem0` is a separate, read-only command that uses your own Mem0 key from `MEM0_API_KEY` to save the full list
to a file first. `pull openwebui` does the same for
[the memories and knowledge files of an Open WebUI account](#save-memories-and-knowledge-files-from-open-webui).

| Source | How to get your data out | What Mirabase keeps |
| --- | --- | --- |
| Mem0 Platform | `MEM0_API_KEY=… npx @mirabase/migrate pull mem0 --out mem0.jsonl` (every user, agent, app and run, every page) | Every memory under its user, agent, app or run, with categories, metadata and dates |
| Mem0 open source | `m.get_all(filters={"user_id": "…"}, top_k=100000)` saved as JSON, or a dump of the vector store ([below](#migrate-from-mem0-to-mirabase)) | The same, read from the memory list or from raw Qdrant, pgvector or SQLite rows |
| Zep | Save the responses of its list endpoints ([loop below](#migrate-from-zep-to-mirabase)) | Conversations with their message times, facts that still hold as memories, text episodes as texts |
| Graphiti | Three Cypher queries saved as JSON Lines, or the REST server's responses saved as JSON ([below](#migrate-from-graphiti-to-mirabase)) | Chat episodes as one conversation per group, current facts as memories, text and JSON episodes as texts |
| Letta | `letta memory export --agent <id> --out <dir>` (memory folder), the agent's Cloud backup folder, or the agent file (`.af`) | Memory files as files with their folders and frontmatter, the conversation, archival passages as memories, attached files as files |
| Hindsight | `POST /v1/default/banks/<bank>/transfer/export` (bank archive) and `GET /v1/default/banks/<bank>/pages/export` (pages) | The original text of every document, sessions as conversations, pages as files |
| MemOS | The MemCube dump folder (`textual_memory.json`), or saved MemOS Cloud responses | Long-term and user memories, preferences and profile properties; events, skills and tool notes as texts |
| LangGraph, LangMem | Store rows as JSON Lines ([SQL or Python below](#migrate-from-langgraph-and-langmem-to-mirabase)) | Memories by content; structured values such as profiles as JSON files |
| Supermemory | Saved list responses ([loop below](#migrate-from-supermemory-to-mirabase)) | Current memories (static ones as preferences), documents as texts |
| Cognee | The folder its migration export writes (Open Memory Protocol or COGX) | Memories, episodes as conversations, current facts, documents |
| ChatGPT | Settings, Data controls, Export data: the `.zip`, its folder, or `conversations.json`; a pasted list of saved memories as a `.txt` file ([below](#migrate-from-chatgpt-to-mirabase)) | Every conversation on the branch you last saw, with its dates; custom instructions as preferences |
| Claude | Settings, Privacy, Export data: the `.zip`, its folder, or its JSON files ([below](#migrate-from-claude-to-mirabase)) | Every conversation on its newest branch, attachments' text, project documents and instructions, memory |
| Open WebUI | Settings, Data Controls, Export Chats: the `.json` file ([below](#migrate-from-open-webui-to-mirabase)) | Every chat on the branch being shown, under its user, with its dates and tags; attachments' text when the file holds it |
| Open WebUI memories and knowledge | `OPENWEBUI_API_KEY=… npx @mirabase/migrate pull openwebui --source-url <url> --out <folder>`, then pass the folder ([below](#save-memories-and-knowledge-files-from-open-webui)) | Memories with their dates; the files of your knowledge bases, with their directories, as files under `/imports/openwebui/` |
| Markdown folder or Obsidian vault | Pass the folder directly: `npx @mirabase/migrate markdown ~/Notes/MyVault` (`obsidian` also works, or omit the source for auto-detection). If a folder holds both `.obsidian/` and another product's export (such as a Letta memory folder opened in Obsidian), name that source explicitly (`letta`, `chatgpt`, `claude`). | Every `.md` and `.txt` note as a versioned file under `/imports/<folder>/`, with front matter preserved; hidden folders (`.obsidian/`, `.trash/`) are skipped |
| Claude Code | The project folder (`./my-project`, with its `CLAUDE.md`, `CLAUDE.local.md` and `.claude/rules/`) and its auto-memory folder, `~/.claude/projects/<project>/memory` ([below](#migrate-from-claude-code-to-mirabase)) | Each of those Markdown files as a file, unchanged, under `/imports/claude-code/<project>/`; settings, credentials and session transcripts are never read |
| All coding agents on this computer | Nothing to export: `npx @mirabase/migrate agents` ([below](#import-what-the-agents-on-your-computer-remember)) | One memory for each statement, equal ones once; longer texts as files |
| Anything else | JSON Lines in the [generic format](#any-other-system) | Memories, conversations and documents |

ChatGPT, Claude and Open WebUI exports are read by their structure: a record of a shape the reader does not know is
counted under Left out in the plan, never guessed. Account files (`user.json`, `users.json`, `login_history.json` and the like) are
never opened.

### Save memories and knowledge files from Open WebUI

Open WebUI has no export for memories or knowledge bases. `pull openwebui` saves them from your own instance to a new
folder. It only reads. Create an API key in Open WebUI (an administrator may have to turn API keys on
first) and give it in `OPENWEBUI_API_KEY`:

```sh
OPENWEBUI_API_KEY=… npx @mirabase/migrate pull openwebui --source-url http://localhost:3000 --out openwebui
```

| In the folder | What it holds |
| --- | --- |
| `openwebui.json` | The Open WebUI version, and each knowledge base and file with its id, dates and saved path |
| `memories.json` | Your memories with their ids and dates, except those kept in a chat folder |
| `files/<knowledge base>/` | Each file as it was uploaded |
| `text/<knowledge base>/` | The text Open WebUI holds for a file, when it differs from the file: the text of a PDF, or a note edited in Open WebUI |

Only the knowledge bases you made are saved; those of other people that your account can open are counted and left
out, and so are knowledge bases kept in another system. When memories are turned off, that is said and the files are
still saved. The folder appears only when everything was read. The key is sent to `--source-url` only, and never
printed or saved. Tested with Open WebUI 0.14.3 and 0.6.15.

Then import the folder, or a ZIP archive of it, alone or together with a chat export:

```sh
npx @mirabase/migrate ./openwebui
npx @mirabase/migrate ./nora ./omar --space-per-user     # the folders of two accounts
```

Each memory becomes a memory. Each file goes to `/imports/openwebui/<knowledge base>/<directory>/<name>`:

| The file | What is written |
| --- | --- |
| Text, such as Markdown | The file as it was uploaded, or the newer text when it was edited in Open WebUI |
| `.csv`, `.tsv`, `.html`, `.xml`, `.rst` | Always the file as it was uploaded: Open WebUI's own text of these has lost the table or the markup, so an edit made there is not carried |
| Anything else, such as a PDF or Word document | The text Open WebUI took out of it, as `<name>.txt`. The original stays in the folder |

Everything goes under the account that pulled it, also files that others added to its knowledge bases. A file without
any text, such as a picture, and a file over 16 MiB are counted under Left out.

## Where things go

- **One Space per end user.** Mem0 and Zep file data under a user id, Hindsight under a bank, Graphiti under a
  group, Letta under its agent (`agent:<name>`). When the export holds several, the command asks you to choose:
  `--space-per-user` finds or makes a Space for each (`--space-prefix mem0:` prefixes its external id; the Space is
  named `<Source> <user>`), and `--space <id>` puts everything in one Space on purpose. Every Space is resolved
  before the first write: a Space that cannot be used stops the command before anything is sent.
- **Items without a user** go to the default Space; the plan counts them. `--owner <id>` files them under one user.
- **Letta agents** are named after the agent, not after the renumbered `agent-0` in the file. Two agents with the
  same name in one command stop it; pass each file separately with `--name <id>`.
- **Claude Code files** go under `/imports/claude-code/<project>/`. The project is the project folder's name, or
  `--name <project>`; a memory folder named alone needs `--name`.
- `--include-history` (Zep, Graphiti, Cognee) imports facts the source marked as no longer true, each as a dated
  text titled `Earlier fact (ended <date>)`, so they never become current memories. `--facts` (Hindsight) imports
  Hindsight's extracted facts instead of the original documents. `--owner-from-tag user:` (Hindsight) files each
  document or fact under the value of its one tag with that prefix.

## What is carried

Every memory, text, conversation and file carries metadata that says where it came from. Mirabase stores it on the
item's Entry (memories get it in one extra request; `--no-provenance` skips it), and the original time becomes the
Entry's `occurred_at`.

| Key | Value |
| --- | --- |
| `imported_from` | The source: `mem0`, `zep`, `graphiti`, `letta`, `hindsight`, `chatgpt`, `claude`, `claude-code`, `openwebui`, `langgraph`, `memos`, `supermemory`, `cognee`, `markdown`, `agents`, `generic` |
| `source_id` | The item's id in the source |
| `source_owner` | The user, agent, bank or group it was filed under |
| `source_agent`, `source_app`, `source_session` | The agent, app and session or run it belonged to |
| `source_categories` | Its categories or tags (up to 16) |
| `source_kind` | What it was in the source: a fact's relation, `synthesized`, `inferred`, a memory type, `knowledge_file` |
| `source_created_at`, `source_updated_at` | Its times in the source |
| `mem0_<key>`, `source_subject`, `source_object`, `source_url`, `source_knowledge_base`, … | Further fields a reader knows |

A value over 256 bytes is left out, and an item carries at most 32 values. Identity fields such as `user_id` are
never sent. To list what one import brought in:

```sh
curl -sS -G "${MIRABASE_API_URL:-https://api.mirabase.io}/v2/entries" -H "Authorization: Bearer $MIRABASE_API_KEY" \
  --data-urlencode 'metadata={"imported_from":"mem0"}' --data-urlencode 'space_id=ext:mem0:nora' | jq '[.data[] | {id, title}]'
```

Leave out `space_id` for the default Space. After the import Mirabase extracts its own knowledge and memories from
the conversations and documents that arrived, and each memory it extracts cites the file version and sentence it
came from.

## Running it again

The command keeps a log of what it wrote in `<first input>.mirabase-import.state` (`--state <file>` names another; a
log an earlier build named `<first input>.mirabase-import.json` is still found). No export glob matches the log, and a
log among the inputs is passed over. Run the same command again whenever the source has grown:

- **New items** are written; items already written are skipped.
- **A memory edited in the source** (one with an id there, as Mem0, Zep, Letta, Hindsight and Supermemory give) is
  corrected in place (`POST /v2/memories/<id>/correct`), once. A memory that grew past 2,000 characters becomes a
  text, and the earlier memory is forgotten (restorable).
- **A conversation with new messages** gets only the new messages. If its earlier messages changed, it is left out
  and counted, never sent twice.
- **A text that changed** is left out and counted; **a file that changed** is written as a new version of the same
  path.
- **Rows without an id** are recognised by their content, so a reordered export writes nothing new.
- **Two copies of one item** with different content (an older and a newer export passed together) count once: the
  copy the source changed last is kept, whatever order the files are named in.
- **Rows of two users with one id** (each user's rows counted from 1, say) are different items, and each is written.
  Versions up to 0.11.8 kept only one of them. Running the import again with the same log writes the missing ones and
  passes over what is already there. The log of such a version does not name the user of a row. In one Space
  (`--space`), the `source_owner` of the earlier entry in Mirabase therefore says whether a row that changed since is
  the same user's, so another user's memory is not corrected with it. An entry without `source_owner`
  (`--no-provenance`) is taken to be the row's own, unless rows of several users could be meant: then they are written
  new and the earlier one stays.

The log is tied to the API and the placement it was written for. Importing the same export into another account,
engine or Space with the same log is refused: use `--state <another file>`. A log written by version 0.11.7 is
upgraded in place (a copy is kept as `<file>.v1.bak`) and its items still count as written. Each write also sends
an `Idempotency-Key`, which the service honours for 24 hours. The log is appended after every write and readable by
you alone (mode 0600). On Windows the file takes the access rights of the folder it is in instead, so keep it in a
private folder.

## Large imports: rate limits, resuming, Ctrl-C

Each item is one write request; each memory is one more for its provenance, and the plan prints the total. Against
Mirabase Cloud it also says how long that takes on the free plan (60 writes a minute), and when the import is larger
than the free plan's 10,000 writes a month, that it stops cleanly at the quota and continues when run again. A
self-hosted engine sets its own limits. While importing, the command:

- waits out a rate limit or a busy Space (`Rate limited. Waiting N s.`) and retries the same item, up to five times;
- retries a lost connection after 2, 8 and 30 seconds, then stops (`Cannot reach <api>.`);
- stops at once on a refused key, an unpaid plan or a used-up monthly quota, and after five items in a row fail the
  same way, instead of failing every item that is left;
- on Ctrl-C, finishes the item in flight, prints the summary and exits.

A stopped run loses nothing: run the same command again to continue.

## Credentials

Conversations and texts are sent with `redact_secrets` on, so Mirabase replaces what looks like a credential.
Memories and files are stored as written, so a memory or file that looks like one (a private key, an API key or
token, a password stated in the text) is not sent: the plan counts it and lists its source id (`--json` lists all).
`--no-redact-secrets` sends everything as it is.

## Verification and undo

The summary reconciles every record read with what happened to it:

```
Imported into Mirabase (https://api.mirabase.io)
  Read 4,731 · written 4,498 · updated 3 · already imported 0 · left out 219 · failed 11
  Spaces: ext:mem0:nora (2,240), ext:mem0:omar (2,258)
  Verified: 5 of 5 sampled memories and 5 of 5 sampled Entries read back from Mirabase.
  State: memories.json.mirabase-import.state. Run the same command again to continue, or after the source has grown.
  Undo: mirabase-migrate undo --state memories.json.mirabase-import.state
```

`Verified` reads up to five memories and five Entries written in the run back from Mirabase (`--no-verify` skips
it). `mirabase-migrate undo --state <file>` lists what the import wrote; with `--apply` it forgets the memories it
created (restorable) and moves the Entries it created to the trash. Memories that already existed before the
import, and the Spaces, are left in place.

## Exit codes

| Code | Meaning |
| --- | --- |
| 0 | Done |
| 1 | Some items failed, or the run stopped early; what was written is kept |
| 2 | A usage, input or destination error; nothing was sent |
| 130 | Interrupted |

With `--json` the plan or the report is printed as JSON, and an error as `{"error":{"message":"…"}}`.

## Options

```
mirabase-migrate [<source>] <path>... [--apply | --dry-run] [--yes]
    [--space <id> | --space-per-user] [--space-prefix <p>] [--owner <id>] [--name <id>]
    [--state <file>] [--api-url <url>] [--no-redact-secrets] [--no-provenance] [--no-verify]
    [--include-history] [--facts] [--bank <id>] [--owner-from-tag <prefix>] [--show <n>] [--json] [-v | --version]
mirabase-migrate pull mem0 --out <file.jsonl> [--source-url <url>]
mirabase-migrate pull openwebui --out <folder> --source-url <url>
mirabase-migrate undo --state <file> [--apply]
mirabase-migrate agents [--text] [--count] [--json] [--decisions <file.json>] [--space <id>] [--apply] [--api-url <url>]
mirabase-migrate agents undo [--space <id>] [--apply] [--json] [--api-url <url>]
```

`--flag=value` works as well as `--flag value`. `--name <id>` names the Letta agent or the Claude Code project.
`--show <n>` prints the first n items of the plan. `--dry-run`
never writes and never asks, whatever else is given; `--yes` imports without asking.

### PowerShell

Set the key with `$env:MIRABASE_API_KEY = "<key>"`. PowerShell does not expand `*`, so the command matches
`part-*.json` against the folder itself; quote paths with spaces (`".\My Export.zip"`).

## Migrate step by step

### Import what the agents on your computer remember

`agents` finds the memory files of the coding agents on this computer, puts together what they say twice, and imports
the result into your own Space:

```sh
npx @mirabase/migrate agents
```

It opens a page on your computer, in Chinese or English. The page shows what was found and what it comes to once the
repeats are merged. Untick what you do not want, press Import, and take it back with Undo if you change your mind.
Nothing is sent before you press Import, and no key is needed until then. Without `MIRABASE_API_KEY` you paste the key
into the terminal, where it is not shown and not saved. You can close the page while it imports, but not the terminal.

The page is served to your browser only: it listens on `127.0.0.1`, asks for a code that works once and stands only in
the opened address, loads nothing from elsewhere, and never gets the key. Other users of the computer cannot open it: on
Linux, where they can see that address, the page also checks which user asks. It ends when you close it, press Ctrl-C, or
leave it for 30 minutes.

In the terminal instead, for scripts, or on a computer you reach over SSH:

```sh
npx @mirabase/migrate agents --text         # looks, and prints what it found
npx @mirabase/migrate agents --apply        # imports it into your own Space
npx @mirabase/migrate agents undo --apply   # takes the last import back
```

It reads the memory and instruction files that Claude Code (every project), Codex, Cursor, Gemini CLI, Hermes, GitHub
Copilot, OpenClaw, Qwen Code, Antigravity, Goose, opencode, Cline, Kiro and Windsurf keep in your home folder. It opens
only the paths on a fixed list: never conversations, settings, databases or sign-in files, and no file named after a
login (`db-password.md`). It never changes an agent's file. Rules inside a project's repository are not read; for those,
name the project ([Claude Code](#migrate-from-claude-code-to-mirabase)).

- **One statement is one memory.** Lists are cut into their entries. Longer texts, steps and lines with a check box
  become files under `/imports/agents/`. A memory of a project starts with the project's name, and says in its metadata
  which agents it came from (`source_agent`), which project (`source_project`) and when the file last changed
  (`source_updated_at`).
- **The same words count once,** in capitals or not, with Markdown marks or without. Capitals count in options, paths, units
  and names in code: `-d` and `-D` stay two. The same thing said in other words, or in another language, stays two memories.
  Nothing is merged by guessing.
- **A rule keeps what it applies to.** "Indent with 4 spaces." under the heading Python becomes "Python: Indent with
  4 spaces.", and a rule for `*.ts` files starts with `*.ts:`. So the same rule under a heading in one file and under
  none in another stays two memories.
- **A question when two agents disagree.** "30 seconds" in one file and "60 seconds" in another, all else equal: both
  stay out until you pick one. Contradictions in other words are not noticed, and neither are two lines of
  one file.
- **What looks like a password or key is left out.** You see the file and line, never the text. No list of
  patterns finds every password: look through the list before you import.
- **Your own Space only.** The memories go to your default Space when nobody else reads it. Otherwise you
  choose one from a list that says how many people read each. In the terminal you name it with `--space <id>`.

Agents get the memories with `context`. A plain search ranks files, and finds memories too with `"include": ["memory"]`.

Run it again whenever you like: it sends only what is new. When the file of one memory changed, that memory is
corrected and keeps its history. What you changed in Mirabase is not written over: when the file changed too, you are
asked. What you forgot in Mirabase does not come back. A memory whose file is gone stays, and so does one whose line
in a list was replaced: forget it in Mirabase if it no longer holds. `agents undo` lists the last import, and with
`--apply` removes what it created (you can restore it) and puts earlier texts back. What you changed in Mirabase since
then stays. It needs a key that reaches the same Space. Only one import or undo runs at a time.

`--count` prints only numbers: files, memories found and duplicates for each agent. `--json` prints everything with ids,
and `--decisions <file.json>` takes your answers and what to leave out:

```json
{ "leaveOut": ["cursor", "m_…"], "answers": { "q_…": "a" }, "names": { "p_…": "Website" } }
```

`leaveOut` takes ids of agents, projects, memories and texts. An answer is `a`, `b` or `both`. A name replaces the
project's name in memories that are not imported yet. The log is kept in `~/.local/state/mirabase/import` (on Windows
`%LOCALAPPDATA%\mirabase\import`), one file for each Space, and holds no text of a memory.

Tried on invented files of all 14 agents. The Windows paths have not been tried on a real Windows computer.

### Migrate from Mem0 to Mirabase

Mem0 Platform: `pull mem0` saves every memory of every user, agent, app and run, every page, with your own key. For
the open-source library, the memory list or a dump of the vector store:

```sh
# Qdrant: repeat with "offset": <next_page_offset> while the response has one
curl -sS -X POST http://localhost:6333/collections/mem0/points/scroll -H 'Content-Type: application/json' \
  -d '{"limit": 10000, "with_payload": true, "with_vector": false}' > mem0-qdrant.json

# pgvector: one row per line
psql "$DATABASE_URL" -At -c "SELECT json_build_object('id', id, 'payload', payload) FROM mem0" > mem0-rows.jsonl
```

A Qdrant page that is not the last (`next_page_offset` is set) is reported, so a missing page is caught.

```sh
MEM0_API_KEY=… npx @mirabase/migrate pull mem0 --out mem0.jsonl && npx @mirabase/migrate mem0 mem0.jsonl --space-per-user
```

### Migrate from Zep to Mirabase

```sh
BASE=https://api.getzep.com/api/v2; AUTH="Authorization: Api-Key $ZEP_API_KEY"
curl -sS "$BASE/users-ordered?pageNumber=1&pageSize=100" -H "$AUTH" > users.json
curl -sS "$BASE/threads?page_number=1&page_size=100" -H "$AUTH" > threads.json
# For each thread: raise cursor by limit until total_count is reached. The response does not name its thread: add it.
curl -sS "$BASE/threads/<thread id>/messages?limit=1000&cursor=0" -H "$AUTH" \
  | jq --arg id "<thread id>" '. + {thread_id: $id}' > thread-<thread id>-0.json
# For each user: pass the last uuid as uuid_cursor until fewer than limit come back. Edges do not name their user: add it.
curl -sS -X POST "$BASE/graph/edge/user/<user id>" -H "$AUTH" -H 'Content-Type: application/json' -d '{"limit": 100}' \
  | jq --arg id "<user id>" '{user_id: $id, edges: .}' > edges-<user id>-0.json
npx @mirabase/migrate zep users.json threads.json thread-*.json edges-*.json --space-per-user
```

Pass every file in one command. Pages of one thread become one conversation, and a thread whose pages together hold
fewer messages than its `total_count` is reported. A message page names its user; a fact is filed under the user
the file names (`user_id` above, or the `edges-<user id>-<n>` file name when the page is saved as it came). With v4
pages, users, threads and graphs pages name the owner of rows that carry only a `user_uuid`, `thread_uuid` or
`graph_uuid`. Edge lists carry no page marker, so check that the last page came back shorter than `limit`.

### Migrate from Graphiti to Mirabase

Run each query against the graph (with `cypher-shell`, a driver, or `apoc.export.json.query`) and save the rows as
JSON Lines, one object per row:

```cypher
// Episodes
MATCH (e:Episodic) RETURN e.uuid AS uuid, e.name AS name, e.group_id AS group_id, e.source AS source,
  e.source_description AS source_description, e.content AS content,
  toString(e.valid_at) AS valid_at, toString(e.created_at) AS created_at;

// Facts
MATCH (s:Entity)-[e:RELATES_TO]->(t:Entity) RETURN e.uuid AS uuid, e.name AS name, e.group_id AS group_id,
  e.fact AS fact, s.uuid AS source_node_uuid, t.uuid AS target_node_uuid, e.episodes AS episodes,
  toString(e.created_at) AS created_at, toString(e.valid_at) AS valid_at,
  toString(e.invalid_at) AS invalid_at, toString(e.expired_at) AS expired_at;

// Entities (optional: names the two sides of each fact)
MATCH (n:Entity) RETURN n.uuid AS uuid, n.name AS name, n.group_id AS group_id, n.summary AS summary, labels(n) AS labels;
```

```sh
npx @mirabase/migrate graphiti episodes.jsonl facts.jsonl entities.jsonl --space-per-user
```

The queries name each property; they leave embeddings out.

Or save what the Graphiti REST server returns, one group at a time: `POST /search` or `POST /get-memory` for the
facts, `GET /episodes/<group_id>?last_n=<n>` for the episodes. Facts carry no `group_id`, so save a facts
response as `<group_id>.json` and the file name files them under that group (or save it as `facts.json` and pass
`--owner <group_id>`; with neither, the facts are refused rather than filed under no group). A row whose
`group_id` is empty names Graphiti's default group and goes to the default Space, whatever the file is called;
episodes name their own group. Message episodes become one conversation per group, text and JSON episodes become
texts, and facts the source marked as no longer true are left out (`--include-history` keeps them as dated texts).
Search returns the facts that match a query, so for everything in the graph the Cypher queries above are the
complete export.

```sh
npx @mirabase/migrate graphiti household.json household-episodes.json --space-per-user
```

### Migrate from Letta to Mirabase

```sh
letta memory export --agent <agent id> --out ./memory
npx @mirabase/migrate letta ./memory --name <agent name>
```

An agent file (`.af`) from the agent's Export menu carries its blocks, conversation and attached files; a Cloud
backup folder (with `manifest.json` and `agent.json`) carries its memory folder and messages.

### Migrate from Hindsight to Mirabase

```sh
curl -sS -X POST "$HINDSIGHT_URL/v1/default/banks/<bank>/transfer/export?include_data=true"   # returns an operation_id
curl -sS "$HINDSIGHT_URL/v1/default/banks/<bank>/operations/<operation id>"                 # download_url when done
curl -sS "$HINDSIGHT_URL/v1/default/banks/<bank>/pages/export" > pages.json
npx @mirabase/migrate hindsight bank.zip pages.json
```

The archive is checked against its manifest before anything is written, and read in place, never unpacked. Only
`manifest.json`, `documents/*.json` and the session tables are opened; configuration, directives, webhooks and
history are counted and never run. Pages passed with one archive are filed under its bank; passed alone, name the
bank with `--bank <bank>`. A session that dropped or expired its saved turns keeps its saved document, plus the turns
after it.

### Migrate from LangGraph and LangMem to Mirabase

```sh
# PostgresStore: one row per line
psql "$DATABASE_URL" -At -c "SELECT json_build_object('prefix', prefix, 'key', key, 'value', value,
  'created_at', created_at, 'updated_at', updated_at, 'expires_at', expires_at) FROM store" > store.jsonl
```

```python
import json
from langgraph.store.postgres import PostgresStore  # or the store your app uses

with PostgresStore.from_conn_string(DB_URI) as store, open("store.jsonl", "w") as out:
    offset = 0
    while items := store.search((), limit=100, offset=offset):
        for item in items:
            out.write(json.dumps({"namespace": list(item.namespace), "key": item.key, "value": item.value,
                                  "created_at": item.created_at.isoformat(), "updated_at": item.updated_at.isoformat()}) + "\n")
        offset += len(items)
```

A memory's owner is the namespace label after `memories` (else the last label). Expired rows are left out. `langmem` names the same reader, and a saved store search response (`{"items": [...]}`) works as well as JSON Lines.

```sh
npx @mirabase/migrate langgraph store.jsonl --space-per-user
npx @mirabase/migrate langmem store.jsonl --space-per-user   # the same reader
```

### Migrate from MemOS to Mirabase

Pass a MemCube dump folder (its `textual_memory.json`: tree, general, flat or preference memory), or saved MemOS Cloud `get/memory`
responses. That endpoint returns up to `size` (10 by default, at most 50) rows of each kind per `page`: save every
page, raising `page` until it reaches `pages`, and pass them together. A page that is not the last is reported.

```sh
npx @mirabase/migrate memos ./mem_cube           # or: memos memos-page-*.json
```

### Migrate from Supermemory to Mirabase

```sh
curl -sS -X POST "https://api.supermemory.ai/ns/<namespace>/list/memories?limit=100" \
  -H "Authorization: Bearer $SUPERMEMORY_API_KEY" -H 'Content-Type: application/json' -d '{}' > memories-1.json
# Repeat with &cursor=<pagination.nextCursor> until it is absent; list documents with -d '{"include":{"content":true}}'
npx @mirabase/migrate supermemory memories-*.json documents-*.json --owner <namespace>
```

Times are read from each item's `system` fields and flat `metadata` is carried as `supermemory_<key>`. A saved v3
document list (`POST /v3/documents/list`, which names its list `memories`) is read as documents.

### Migrate from Cognee to Mirabase

Pass the folder or ZIP its migration export writes: a COGX bundle or Open Memory Protocol. Only the current revision
of each memory is imported; Cognee's graph is counted, and Mirabase derives its own.

```sh
npx @mirabase/migrate cognee ./cognee-export
```

### Migrate from ChatGPT to Mirabase

Export your data in ChatGPT (Settings, Data controls, Export data) and pass the `.zip`, the unzipped folder, or its
`conversations.json` (or `conversations-000.json` shards). Each conversation keeps the branch you last saw, and
only what you and the assistant wrote: system and tool messages, hidden messages, reasoning, code and its output
are left out, and citation markers are removed. Custom instructions become preference memories, and account files
are never opened.

A `.txt` file is read as a list of saved memories: one memory per non-empty line, imported as a preference, with
list markers such as `-`, `*` and `1.` removed.

```sh
npx @mirabase/migrate ~/Downloads/<export>.zip
npx @mirabase/migrate chatgpt saved-memories.txt
```

### Migrate from Claude to Mirabase

Export your data in Claude (Settings, Privacy, Export data) and pass the `.zip`, its folder, or the JSON files in
it. Each conversation keeps its newest branch, and only the text you and Claude wrote: reasoning, tool calls and
their results, and prompts claude.ai injected are left out; the text extracted from an attachment becomes a text
Entry. Each project's documents become files under `/imports/claude/projects/<name>/`, its instructions
`instructions.md` (starter projects are left out). Memory files go under `/imports/claude/memory/`, and their
summaries become text Entries. `users.json` and `login_history.json` are never opened.

```sh
npx @mirabase/migrate ~/Downloads/<export>.zip
npx @mirabase/migrate claude ./claude-export     # the unzipped folder
```

### Migrate from Open WebUI to Mirabase

In Open WebUI, open Settings, Data Controls, choose Export Chats, and pass the `.json` file it saves. The JSON file of
one chat works too.

```sh
npx @mirabase/migrate chat-export.json
npx @mirabase/migrate openwebui nora.json omar.json --space-per-user     # the exports of two accounts
```

Each chat becomes one conversation, `openwebui-<chat id>`, filed under the user id the export names, with its title,
tags and message times. It holds the branch being shown and only what the user and the model wrote. The plan counts
what is left out: other branches (an answer that was generated again, an edited prompt), reasoning, tool calls, code
runs and system prompts.

| Attachments | Written as |
| --- | --- |
| The export holds the extracted text (seen with Open WebUI 0.6.15) | One text Entry for each attachment |
| The export holds only the file's name and id (seen with Open WebUI 0.14.3) | Nothing: counted under Left out |

Older exports, where each entry of the list is the chat itself, are read as well. They name no user, so pass
`--owner <id>` to file them under one. The reader was tested with the exports of Open WebUI 0.14.3 and 0.6.15. Memories
and knowledge bases are not part of a chat export: [save them with `pull openwebui`](#save-memories-and-knowledge-files-from-open-webui).
Open WebUI's database file is not read.

### Migrate from Claude Code to Mirabase

What you already wrote down for Claude Code, in `CLAUDE.md` files and in auto memory, becomes files in a Space that
every agent you use can read. Name the project folder and its auto-memory folder:

```sh
npx @mirabase/migrate claude-code ./my-project ~/.claude/projects/<project>/memory
```

Without `--apply` this prints how many instruction files, rules and memory files it found, and sends nothing.

| In the project folder | Written as |
| --- | --- |
| `CLAUDE.md` or `.claude/CLAUDE.md` | `/imports/claude-code/<project>/CLAUDE.md` |
| `AGENTS.md`, only when there is no `CLAUDE.md` (Claude Code reads it then) | `/imports/claude-code/<project>/AGENTS.md` |
| `CLAUDE.local.md` | `/imports/claude-code/<project>/CLAUDE.local.md` |
| `.claude/rules/**/*.md` | `/imports/claude-code/<project>/rules/<path>.md` |
| In the memory folder: `MEMORY.md` and one file per memory | `/imports/claude-code/<project>/memory/<name>.md` |

- **Files are written unchanged**, front matter such as a rule's `paths:` included.
- **Only these paths are opened.** The project folder is not walked, so a large repository costs nothing (name the
  source, as the example does: auto-detection lists the whole folder first). `settings.json`, credentials and session
  transcripts (`*.jsonl`) are counted under "Settings, not data (never opened)" and never read. The rest of `.claude`
  (commands, agents, skills) and files that are not Markdown are counted as left out.
- **Symbolic links are followed only inside the folder you name,** and only to a Markdown file: a shared rule that
  links to `docs/shared.md`, or a `CLAUDE.md` that links to `AGENTS.md`, is read. A link that leaves the folder, goes
  nowhere, loops or points at something else is listed under "Left out" and never read. So is a link to the project
  folder, or to a folder above the rules, because it would read everything below it.
- **`@path` imports are not followed.** Claude Code expands them when it loads a file; here each file's imports are
  listed in a note, so that you can add those files on purpose.
- **Two files for one path stop the run before anything is sent.** `CLAUDE.md` and `.claude/CLAUDE.md` both become
  `CLAUDE.md`; the message names both, and you move one.
- **The project** is the project folder's name, or `--name <project>`. The memory folder is named `memory`; its parent
  carries the project as an encoded path (`-home-me-my-project`) that cannot be decoded reliably, so a memory folder
  named alone needs `--name`.
- **A folder is the project when it has a `CLAUDE.md`, `CLAUDE.local.md`, `AGENTS.md` or `.claude` at its root,** even if
  it also has a `MEMORY.md`. It is the memory folder when it has a `MEMORY.md` (or is named `memory`) and none of those.
- **Naming the source matters for a memory folder.** A project folder is detected on its own when it has a `CLAUDE.md`,
  a `CLAUDE.local.md`, a `.claude/CLAUDE.md` or a rule in `.claude/rules/` at its root (a `.claude` that holds only
  settings, or an `AGENTS.md` alone, is not enough: name `claude-code`). A memory folder looks like a Letta memory
  folder, so write `claude-code`. A folder of notes with a `CLAUDE.md` at its root is detected as a project too, and
  only its `CLAUDE.md`, rules and memory are read: name `markdown` to import every Markdown file in it.
- User-level files (`~/.claude/CLAUDE.md`, `~/.claude/rules/`) are read by
  [`agents`](#import-what-the-agents-on-your-computer-remember), not by this source.

## Any other system

Write one JSON object per line, in any mix:

```json
{"role": "user", "content": "Move my lesson to Thursday.", "session_id": "lessons", "user_id": "amara", "timestamp": "2026-08-01T09:00:00Z"}
{"text": "Amara plays the cello", "user_id": "amara", "kind": "preference", "tags": ["music"], "created_at": "2026-07-01T00:00:00Z"}
{"type": "document", "title": "Practice plan", "text": "Scales for ten minutes, then the Bach prelude.", "user_id": "amara"}
```

```sh
npx @mirabase/migrate generic export.jsonl
```

Message rows become one conversation per user and `session_id`; memory rows (`text`, `memory` or `content`, with optional
`id`, `kind` of `preference`, `decision` or `progress`, `tags`, `created_at`, `metadata`) become memories, or texts
when longer than 2,000 characters; `document` rows become texts. A folder becomes files: every `.md` and `.txt`
under `/imports/<folder>/`, skipping hidden dot-folders such as `.obsidian/` and `.trash/`.

## Check the import

A plain search returns passages of files, texts and conversations; memories come back when asked for. With
`--space-per-user`, pass `space_id=ext:<prefix><user>`:

```sh
API="${MIRABASE_API_URL:-https://api.mirabase.io}"
curl -sS "$API/v2/memories?space_id=ext:mem0:nora&limit=5" -H "Authorization: Bearer $MIRABASE_API_KEY" | jq '[.data[].text]'
curl -sS "$API/v2/retrieval/search" -H "Authorization: Bearer $MIRABASE_API_KEY" -H 'Content-Type: application/json' \
  -d '{"query": "what does the user prefer?", "include": ["memory"], "space_ids": ["ext:mem0:nora"]}' | jq '.data[].text'
```

`POST /v2/retrieval/context`, which builds what an agent receives for a task, includes memories without being asked.

## In code

```ts
import { applyPlan, expandInputs, planInputs, StateLog, summarize } from "@mirabase/migrate";
import { Mirabase } from "@mirabase/sdk";

const plan = planInputs("zep", expandInputs(["thread.json"]));
console.log(summarize(plan));                                   // nothing is sent
const state = StateLog.open("thread.json.mirabase-import.state", {
  source: "zep",
  destination: { api: "https://api.mirabase.io", placement: "default" },
});
await applyPlan(new Mirabase({ maxRetries: 5 }), plan, { state, verify: true });
```

`detectSource`, `planInputs`, a planner per source (`planMem0`, `planZep`, …), `applyPlan`, `undoImport`,
`pullMem0` and `pullOpenwebui` are exported. `agents` holds the parts of the import from this computer: `scan`,
`review`, `settle`, `toPlan`, `runImport`, `undoLast` and `findSpace`.

## From this checkout

```sh
pnpm --dir integrations --filter @mirabase/migrate build
node integrations/migrate/dist/cli.js <export>
pnpm --dir integrations --filter @mirabase/migrate test
```

Every source has fixtures in its export's shape, filled with made-up data so no personal data is in the repository.
The tests run `--apply`, re-runs, rate limits, undo and `pull mem0` against a local API.
`pull openwebui` is tested against the answers of Open WebUI 0.14.3 and 0.6.15.
