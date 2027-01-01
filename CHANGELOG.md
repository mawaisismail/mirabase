# Changelog

All notable changes are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions follow [Semantic Versioning](https://semver.org/), as described in [docs/versioning.md](docs/versioning.md).

The engine, the API document, the TypeScript, Python and Go SDKs, the integration packages and the CLI share one version number.

<!--
Template for each release. Keep the headings in this order and leave out the empty ones.
"Breaking changes" and "Migrations" are required in every release, even when they say "None".

## [X.Y.Z] - YYYY-MM-DD

### Breaking changes
### Migrations
(Does this release need a stop-the-world upgrade? Which migrations run, and how long might they take?)
### Added
### Changed
### Deprecated
### Removed
### Fixed
### Security
-->

## [Unreleased]

### Added

- Connect agent now offers Streamable HTTP setup for unlisted clients, local stdio options and a separate
  API key form. The installer supports Antigravity browser sign-in and can print manual setup without editing files.
  A missing target Space requires a new selection before the console issues a key.

- The console can copy setup instructions for one agent without copying an API key. Connection checks use the
  read-only identity endpoint. Members can opt in to saving decisions for a specific project and Space.
- The MCP installer adds a Mirabase skill for Codex and Claude Code. It preserves existing skills and supports
  `--no-skills`, project scope and dry runs.

- `@mirabase/opencode` (`integrations/js/opencode/`, in development, #423): an OpenCode plugin that gives every
  session a short, cited context pack from the repository's Space when its first prompt arrives. It waits for the pack
  at most 3 seconds and goes on without it when Mirabase is slow or refuses the key. Saving sessions comes next.
- CLI: `mirabase pull --dry-run` lists the files that would be downloaded and prints the summary (or one JSON object
  with `--json`) without downloading content, creating directories, changing files or writing `.mirabase-pull.json`.
- `@mirabase/n8n-nodes-mirabase`: the `Mirabase Trigger` node starts a workflow for each file created, updated, moved,
  deleted or restored in a Space. It polls the change feed from a cursor kept in the workflow, leaves out the key's own
  changes by default, can keep to one folder, and after a 410 `cursor_expired` emits one `cursor_expired` item and goes
  on from now (#226).
- `@mirabase/n8n-nodes-mirabase`: the Conversation (store a batch of turns), Memory (create, list, forget) and Space
  (list, create, find by external ID) resources, and a Space picker that loads the key's Spaces from `/v2/spaces` and,
  with a filter, reads on to later pages (#226).
- Go SDK: `Entries.Diff` and `Files.Diff` compare two versions of a file (`VersionDiff`).
- Examples: the `examples/open-multi-agent` store is also tested as an Open Multi-Agent `RunStore` in CI, with the
  framework's own contract tests and two processes that race for the leases of 100 runs.
- Examples: `examples/concurrent-edits` replays two writers editing one task list with plain writes, then with
  `If-Match`, and checks whether a task was lost. It uses no model.
- Python integrations: the unpublished `mirabase-agent-framework` package recalls context from a pinned Space before Microsoft Agent Framework calls the model.
- Python integrations: the unpublished `mirabase-haystack` package adds `MirabaseRetriever`, which returns cited passages as Haystack `Document`s ([guide](docs/integrations/haystack.md), #421).
- Examples: `examples/subagent-handoff` uses hooks and one script with no dependencies to save Claude Code and Codex subagent reports in one Space and pass them to the next subagent. `examples/langgraph-to-openai-agents` hands work from a LangGraph agent to an OpenAI Agents SDK agent and sends the plan back when the research it was based on changes. Neither needs an engine or a key to try.
- Example `examples/react-to-changes/`: a writer publishes `/drafts/plan.md` and a reviewer on its own key answers
  each new version in `/reviews/plan.md` from `changes.watch({ excludeActor: "me" })`, resumes from a saved cursor
  after a restart, and resyncs from the tree snapshot when the cursor expires. No model key; an offline test runs in CI.
- MCP: a Zed host guide and a `settings.json` fragment under `integrations/mcp/hosts/zed/`. Zed does not expand environment variables in headers, so the guide keeps the key in your own Zed settings, never in a project's `.zed/settings.json`.
- Integrations: `mirabase-pydantic-ai` (`integrations/python/pydantic-ai/`, held back from releases with `release = false`) adds `MirabaseToolset` (the five shared Mirabase tools with strict schemas), `MirabaseMemory` (context packs sent as data, not instructions, with timeout/pause/escaping, background turn storage with citation stripping and `flush()`, and per-Space conversation history), and a no-model-key two-agent example.
- `@mirabase/migrate` reads the chat export of Open WebUI (`openwebui`, or `open-webui`): each chat becomes a conversation under its user, on the branch being shown, and attachments whose text is in the export become text Entries. Other branches, reasoning, tool calls and system prompts are left out and counted in the plan.
- `mirabase-migrate pull openwebui`: a separate, read-only command that saves the memories and the files of your own knowledge bases from an Open WebUI instance to a folder, with your API key from `OPENWEBUI_API_KEY`. Pass the folder to `mirabase-migrate` to import it: memories become memories, and knowledge files become files under `/imports/openwebui/<knowledge base>/`, with the text of PDF and Word documents as `.txt` files. With `--space-per-user`, files of two users that share a path keep their names, whether the users are imported together or one at a time. If an earlier import of multiple exports with `--space-per-user` renamed such a file, the next import adds it again under its own name, and the renamed copy stays.

### Changed

- Console: Agents and Reviews follow the Space chosen in the sidebar. Agents lists what reaches that Space, with its
  access there, and says when it reaches other Spaces too; the counts, filters and folder map use the same rows, and a
  new key or connection starts on that Space.
  **All Spaces** on either page (`scope=all` in the address) shows the whole account, including keys without a Space.
  Links such as `/agents?space=<id>` keep working. Two browser tabs can stay on different Spaces.
- MCP: `mira.memory.list` leaves out `group_id` and `sources` of a distilled memory that is alone in its group, where both
  only repeated its `id` and `entry_id`. A memory that shares its group keeps them, and `GET /v2/memories` is unchanged.
- Console: new API keys are read-only and limited to the current Space unless you choose otherwise. This applies to **New API key**, **Connect agent** (including keys for your own code) and a member's first key. Before, New API key started with read and write access, and a member's key reached every Space the member could see. The **Read** choice now grants `knowledge:read` only; cited answers (`knowledge:answer`) come with **Read and write** or a custom choice. Existing keys are unchanged.
- Console: a new or rotated key starts hidden, and you can copy it while it is hidden. A shown key hides again after 60 seconds, or when you switch tabs or apps.
- Console: where agents can sign in, **Connect agent** now leads with it. You choose the client, the Space and read-only
  (the default) or read and write, and copy one prompt that says what to choose on the sign-in page. An API key is one
  link below. Claude and ChatGPT cannot take a prompt, so there the panel itself says what to choose. **New API key**
  points agents to the sign-in. On a deployment without sign-in the key stays the way.
- Console: the setup prompts are shorter and hold only the steps of the chosen client. They download the Mirabase skill
  for Codex and Claude Code from a fixed commit instead of carrying its text, and keep a skill that is already there.
- Console: while it waits, the panel says whether it waits for a sign-in or for the first request with a key. Then it
  names the client that connected and, for a sign-in, what it may do, when the API reports them.
- Console: the Memory page reads replaced, rejected and other past memories only when a view needs them.
- Console: the agent prompts run the installer of 0.12.0, `npx -y @mirabase/mcp@0.12.0 install` (it was 0.11.8).
- `mirabase-hermes`: cloned, copied, or imported profiles keep memory off and send nothing until given a Space (#424).
- The Compose files and the all-in-one image's default engine name the published 0.12.0 engine image by digest, and
  the clone lines of the README files and `docs/` name `v0.12.0`.

### Fixed

- Memory: a raised digit is no longer read as a plain one when statements are compared, so "10⁶ units" and "106 units"
  are two memories. They were listed as one, and forgetting one also forgot the other.
- A forgotten memory whose entry was purged by another route (the entry or its Space was purged, or a newer wording was
  erased) is no longer reported as overdue forever (`memory.forgotten_retention_failed` with `not_found`, then
  `memory.forgotten_retention_overdue` on every run). After the retention the worker erases what the forget still hides
  and closes the record once nothing of it is left. Until now that text stayed in the database with nothing able to read,
  restore or erase it: the facts a correction had closed, copies of the sentence from other entries, older wordings, and a
  fact another entry also quotes. Forgets whose own row was already gone were not even counted; the first run after the
  upgrade erases those past the retention too. On this path an entry whose purge has not completed keeps the record open. The erase also
  no longer depends on the Space owner or the person who forgot still existing or still being allowed to erase.
- Forgetting a memory that dreaming had merged and then purging its entry no longer brings the merged fact back into
  effect.
- Console: what you type is no longer lost. A correction, a new memory, a note and the text of a file stay in the tab
  (`sessionStorage`, for the signed-in principal only) until they are saved or thrown away: after a refused save, a lost
  connection, an ended session or a reload. When a memory or a file changed meanwhile, its text now stands beside yours.
  Leaving unsaved text is asked about in one way everywhere, and the question names what is lost and where the move goes.
  The forms of a Space and of its members hold the page in the same way, without keeping a copy in the tab.
  A new Space refused in the Space switcher keeps its name there, with the reason.
- Console: a decision reads `Confirming` until the server has answered, then `Confirmed`. When a run of several stops
  part-way, the notice says how many were done.
- Console: another Space keeps the page, the view, the filters and the question, also on the pages of the account. Back,
  Forward and a return to a Space show the page where it was left.
- Console: Select all ticks every row of the list, also those that were not loaded yet, and `To review` lists every
  memory to review. After a run that stops part-way the rest stay ticked.
- Console: the panel of a record comes from the right and goes back there, from where it is when it is interrupted. With
  reduced motion it only fades.
- Console: long lists scroll with the mouse wheel and with a finger. The rows of the memory list below the first screen could
  only be reached with the keyboard.
- Console: a file that somebody else changes while it is open no longer shows its earlier version as the current one.
  The console asks the engine which version is current and moves the text, the label and the processing state together.
  Selected or scrolled text, an older version opened on purpose and text typed in the editor stay, with a link to the
  newer version. Typed text also stays when the file is deleted meanwhile. The source chain no longer calls a proposal
  the current version.
- Console: the counts beside Agents, Reviews, Files and Memory in the sidebar, and what Home asks for, are of the
  current Space. A Space with few failed files or memories to review no longer shows a partial count because other
  Spaces fill the first page of the account's list.
- Console: Agents no longer says that a key without a Space limit reaches every Space when its holder is a member of none
  of the listed ones. An administrator's key was always described so, but the engine lets it into a Space only as the
  owner or a member.
- Console: the links from Home to keys that expire, and a key prefix pasted into search, also find keys that agents use.
- MCP: a connection that can use no Space is told so. `mira_list_spaces` answered only `No Spaces.`, and `mira.whoami`
  called the library empty. Both now return the hint `no_spaces`: the sign-in or key was accepted, and the user can ask the
  owner of the Space for access or connect with the account that has it. A `query` that matches none of the connection's
  Spaces says that instead, and a list that could not be read is an error, not an empty list. `spaces` and `truncated` are
  unchanged.
- MCP: the `query` of `mira_list_spaces` also finds a Space by its whole id. An agent that was given the id got an empty list,
  even with access to that Space.
- Console: setting an agent up with an API key now works as the prompt describes.
  - The panel and the prompt give a hidden-input command that keeps the key only if it starts with `mb_`. They say to
    start the agent again from that terminal, because a running client cannot read a variable set later, and that a new
    terminal needs the key again.
  - The panel of a new key names one variable for it, `MIRABASE_AUTH_` and the key's ID, in its prompt, terminal
    commands and code samples. Before, a second agent's key replaced the first one's. The local stdio adapter still reads
    only `MIRABASE_AGENT_AUTH`, and the prompt says how to pass the key on to it.
  - With **Replace key**, or when the agent was set up with an older prompt, the agent's entry names another variable. The
    prompt has the agent say so and, once you agree, change only that reference.
  - The prompt and the curl sample check the key without putting it in a process's arguments.
  - Claude Code with a key gets a `claude mcp add` command that stores the variable's name. The pinned installer prints
    a command that would write the key itself into the arguments and the configuration.
  - The panel shows the key's ID, which the prompt asks to compare, and lets you choose the client, so the prompt holds
    only that client's steps. The prompt no longer mentions an installer where there is none.
  - Copying the prompt after the key brings back the warning before the panel closes: the key is no longer on the
    clipboard.
  - The browser sign-in instructions name the Space as the approval page lists it. On Mirabase Cloud, sign-in comes
    first and an API key is the fallback.
- Forgetting an account memory that was corrected also erases the older wordings it replaced. Before, they stayed stored
  and could still be read by their id. If another write holds one of them, the request answers `409 conflict` and forgets
  nothing. Undo is unchanged: it withdraws the correction and brings the previous wording back. Older wordings of
  memories forgotten before this version are not erased by it.
- A file hidden by its newer version before its memories were extracted now gets them when it becomes visible again,
  because the newer file was deleted, purged, moved or rewritten, or turned out to be another document. Before, search
  found the file but no memory ever came from it. A version whose memories were already extracted is not sent to the
  model again, and forgotten memories stay forgotten. Files that became visible before this version are not extracted
  by it.
- MCP: an error about wrong arguments names the missing and the unknown keys together, with the key to use instead: `task`
  where a call to `mira.context` sent `query`, `space_ids` where it sent `space_id`. Before, it named only the first problem.
- MCP: when a precondition fails, the text of `mira.files.write`, `mira.files.edit`, `mira.files.delete` and
  `mira.files.revert` speaks of `if_match` and `create_only` instead of HTTP headers. A `create_only` write to an existing
  file says to read the file and write again with `if_match`. The error envelope in `_meta` and REST are unchanged.
- MCP: a search that found nothing after the caller chose `fast` says that fast matches words only and that standard also
  searches by meaning. It used to say that meaning search was not available.
- Console: an agent that uses a key you named yourself is listed under its client's name, such as Claude Code, with the
  key's name beside it.
- Console: the lanes of the Agents page follow a person's current access. An agent of a person removed from the Space is
  no longer drawn as reading and writing there, and one of a viewer is drawn as reading only.
- Console: when a change needs a recent sign-in, the message no longer speaks only of showing a key.
- Console: several connections of one client by the same person are one line on the Agents page. The line opens to each
  connection, with its own access, last use and end, and each can be revoked alone.
- Opening one memory, the list of forgotten memories, the topics on the knowledge map and the entity list no longer time
  out in Spaces with many facts. Like the memory list, they now read facts in bulk. If finding the other sources of one
  memory still takes too long, the memory is returned without `group_id` and `sources` instead of failing.
- Console: a memory you just confirmed stays readable. Only rejected memories are struck through.
- Knowledge fact lists avoid a query plan that could time out after a large import. Grouping visible facts no
  longer looks up claim dates and superseded memories for every fact in the Space.
- Console: Home loads files and memories independently. When one list times out, the other stays visible, the message names what could not be read, and Retry reads it again. A failed check no longer looks like an empty Space or like nothing to review.
- Console: when the memory list times out, the Memory page says so and offers Retry. A page that failed to load no longer stops another status from loading.
- Console: the Memory page shows memories without waiting for the file list. When the files cannot be read, the memories stay visible, one line says that some source paths are missing, and Retry reads only the files again.
- `GET /v2/memories` no longer runs into its 5-second limit (`504 deadline_exceeded`) in accounts with tens of thousands
  of distilled memories. The query could compare every memory with every entry; its time now grows with the number of
  memories. The results are the same. The list of forgotten memories (`status=forgotten`) is read as before.
- TypeScript, Python and Go SDKs: repeating a multipart upload with the same idempotency key after a crash now continues
  with the parts that arrived, where it used to fail with `upload_incomplete`. Each SDK reads `received` from initial
  `POST /v2/uploads/{upload_id}/parts` responses (0.12.0 only checked `received` after a `403` refresh), checks each
  batch before uploading any of its parts (rejecting out-of-range, unrequested, empty, conflicting or overlapping
  entries with non-retryable `invalid_response`, and failing with `upload_incomplete` when a requested part is missing),
  rejects empty or white-space-only `ETag` headers on part `PUT`s with `upload_part_no_etag`, and completes in ascending
  part-number order.
- **Self-hosting**: `./scripts/self-host.sh agent --starter` now reports that there is no root key to read when Docker is
  not running. Before, it failed with exit code 1 and no message.
- MCP: `mira_forget` no longer says that a forgotten account memory can be restored, since forgetting one erases it
  for good. Its reply says so and carries `restorable: false`, and the descriptions of `mira_forget`,
  `mira.memory.forget` and `mira.memory.restore`, the forget line in the instructions and the docs name the exception
  (#512).
- `@mirabase/migrate`: write keys now include the item's state-log history (aliases and undone records included), so
  repeated file edits and re-imports after undo within 24 hours write the file instead of replaying an old response.
- `@mirabase/migrate`: `agents` no longer takes a version, an address or an amount at the start of a line for a numbered
  step. `3.12 is the oldest Python we support.` was saved as `12 is the oldest Python we support.` The next run imports
  the full sentence as a new memory, and a cut one saved earlier stays until you forget it.
- Integrations: the LangChain loaders (Python and JavaScript) and the LlamaIndex reader now put `snapshot` in the
  metadata of each document loaded with a snapshot, as they already did `branch`, so the files of a snapshot can be told
  from the current ones in an index. The LlamaIndex reader keeps it out of the text that is embedded or sent to a model.
- Console: the command palette finds commands whether or not you type their accents, so `anadir` finds "Añadir memoria".
- CLI: `mirabase space`, `key`, `team` and `git` now name an unknown subcommand before the usage, as `mirabase branch`
  already did, and `git` does so before it asks for `--space`.
- `@mirabase/migrate`: the `generic` source reads a `user_id`, `owner`, `session_id` or `conversation_id` that is a number.
  Before, it passed over them, and the messages of all users became one conversation without a user. If you already
  imported a file like this, undo that import with `mirabase-migrate undo --state <file> --apply` before you import it
  again. Otherwise, rows can be written a second time, now under their users, and the first copies stay.
- Parser version 6 → 7 (`PARSER_VERSION` in `@mirabase/document-parsing`), for text files saved as windows-1252 ("ANSI"
  on Windows) without a declared charset. When the only non-ASCII characters were apostrophes, bullets or letters next to
  ASCII letters, the file could be read as Shift_JIS or Big5, so `don’t` was stored and searched as `don稚`. Existing
  files keep their old text until their content changes or they are reprocessed with
  `POST /v2/entries/{entry_id}/reprocess`, which can make model calls (see
  [Upgrading](docs/self-hosting.md#upgrading)).

### Security

- Images: the engine image has musl 1.2.5-r25 and the all-in-one image sqlite-libs 3.54.1-r2 (CVE-2026-154739,
  CVE-2026-154740), the revisions Alpine 3.23 serves now.

## [0.12.0] - 2026-12-26

This release rebuilds the console and adds what a team needs around it. Every Space has five pages (Home, Files,
Knowledge, Memory and Context), Home answers questions, and one Agents page holds every agent and key. Management keys
let a person or an agent manage Spaces, members and keys. The key itself reads no content, but its holder can issue keys
that do, so keep it like the Owner's password. An agent that sees several Spaces is told which one is the user's own and
where each result comes from. `npx @mirabase/migrate agents` imports what the coding agents on a computer remember.
Space templates set up a Space with its agents in one command. An edit that was confirmed stays, also when processing it
fails. The SDK wrappers place context so that a model provider's prompt cache stays usable. The release also has
security fixes for the engine, the SDKs, the CLI and the installer, so please upgrade soon.

### Before you upgrade

An installation on 0.11.5 or newer can move to 0.12.0 with a rolling upgrade (see Migrations). Make a backup first, for
which the engine has to stop for a moment, and read these points:

- **While old and new engines run side by side,** set `MIRABASE_DEVELOPER_MEMORY_EVENTS` and
  `MIRABASE_DEVELOPER_PROCESSING_EVENTS` to `off` on the new ones. These events are on by default now, and an older
  engine can stop on them in the change feed of a branch. Remove the two lines when the last older engine has stopped.
  Before you go back to 0.11.8, set both to `off` again and let everything that reads the change feed of a branch catch
  up. An installation that already had the events on can leave them on.
- **Delete files permanently only when every engine and worker process runs 0.12.0.** An older one does not know the new
  record of files moved on branches, so copies there can stay.
- **Management keys:** create the first one when every engine process runs 0.12.0. An older engine refuses them.
- **Events and webhooks are on now.** To keep memory and processing events off, set the two variables above to `off`
  before you upgrade, and leave them. With processing events on, more requests honour `Prefer: wait` and answer up to 10
  seconds later when the client asks for it. Helm without a cluster at render time (`helm template`, Argo CD) needs the
  webhook key in `secret.existingSecret`.
- **Processing records of replaced file versions are deleted after 30 days.** Files, their versions and their text stay.
  `GET /v2/jobs/{job_id}` then returns 404 for their jobs. To keep the records, set `MIRABASE_PROCESSING_RETENTION_DAYS`
  to `0` before you upgrade.
- **After the upgrade, look for edits that an earlier release dropped** when their processing failed: `node
  dist/ops/dropped-edits-cli.js` in the engine container (all-in-one image: `docker exec mirabase
  /opt/mirabase/all-in-one/start.sh run node dist/ops/dropped-edits-cli.js`) lists them and changes nothing; `--apply`
  brings them back. Read the list first: people may have worked with the older text since.
- **New Spaces want `If-Match` from agents.** In a Space made after the upgrade, an agent that replaces a file, or
  deletes one that somebody else wrote last, gets 428 without it. Existing Spaces do not change, and the Default Space
  that a new installation or account starts with has the setting off.
- **Update the SDK and the integration packages together**, and look for code or tests that expect context in the system
  prompt: it is in the user messages now (only `generateLegacy` and `streamLegacy` of `@mirabase/mastra` keep it in a
  system message).
- **Empty Space ids are refused.** In all three SDKs, leave the Space out when you have none. Python: `await` the
  `space_id()` of `AsyncMirabase`. Go: leave `Spaces` nil, not empty.
- **One client, one key.** The TypeScript and Python SDKs ignore an `Authorization` header given to one call. Make a
  second client for a second key.
- **Short timeouts on large files.** The timeout and retries of one `files.write` now apply to the whole upload of a
  file over 16 MiB.
- **Webhook receivers:** the TypeScript and Python verifiers reject every delivery when the tolerance is infinite, `NaN`
  or, in Python, a boolean, or when the secret is empty. Give the tolerance in seconds.
- **CLI, the rules file:** a `.mirabaseignore` that is a link has to become a real file, or `mirabase sync` uploads
  nothing. Deleting the file no longer ends your rules: save it empty instead. When the file in the Space lacks a rule
  that yours has, `sync --once` ends with 1 until you change the file in the folder.
- **CLI, `.git` in a Space:** if you have it nowhere else, download it with `mirabase pull` before you upgrade the CLI.
  The new one does not transfer it.
- **CLI, addresses and links:** set `MIRABASE_API_URL` to the final address of the server, because the key does not
  follow a redirect to another one. `sync` and `pull` write nothing below a symbolic link inside the folder, name what
  they left out and end with 1: put a real folder there.
- **CLI, what earlier versions sent:** rules that did not match before now do, such as `日记/` and others with a letter
  outside ASCII, the first rule after a byte order mark, and a rule that differs from the name in upper and lower case.
  The upgrade does not remove what was uploaded because of that: look for those files in your Spaces and branches, also
  for folders that your rules leave out and that you renamed in a mount. A checkpoint that an earlier `mirabase git
  save` made may hold files that Git does not track, such as a `.env`, or a stash. Delete what should not be there and
  replace every key that was in it. One kind of rule matches less: a bracket class that starts with `!` or `^` no
  longer matches `/`, so `secret[!a]key`, which used to leave out the file `secret/key`, now needs a rule of its own
  for it.
- **Images built `FROM` the engine image** no longer find the `nodejs` command (it was in the amd64 image only), Node's
  C headers, or the `NODE_VERSION` and `YARN_VERSION` variables.
- **Kubernetes backups:** `self-host-k8s.sh backup` now needs a database role that bypasses row-level security. Name it
  in `MIRABASE_BACKUP_DATABASE_URL`, unless the role that runs the migrations is one. Check backups and restores made
  with an earlier version, as the entries under Fixed say.
- **Public knowledge repositories** (off by default) serve only files that have a path. A text or web page that was
  ingested without a path is not found there: write it as a file.
- **Files stay as they were read.** Better reading of web pages, PDFs and e-mail applies to new and changed files.
  Reprocessing an existing file can make model calls.

### Breaking changes

- Memory around model calls: context goes at the end of the user message it was read for, not into the system prompt, and
  later requests of the conversation send it there again. This is `wrapOpenAI`, `wrapAnthropic` and `autoMemory`
  (TypeScript), `wrap_openai`, `wrap_anthropic` and `auto_memory` (Python), `@mirabase/vercel-ai` and `@mirabase/mastra`.
  As long as a conversation only grows at its end, each request is now a complete prefix of the next one, so the model
  provider's prompt cache stays usable; before, every question changed the start of the prompt. There is no option to
  set. Earlier context stays in the request, so a long conversation has more input tokens than before; without the
  provider's cache it costs more. To migrate:
  - Code or tests that look for `<mirabase_context>` in the system prompt find it in the user messages.
  - `autoMemory` and `auto_memory`: the second argument of your function is this question's context. It is already in the
    messages; do not put it into the system prompt too.
  - Give each conversation its own `sessionId` (`session_id`), and keep the wrapper, middleware or processor. If every
    request makes a new one, or the conversation can move to another server, use `saveContext()` and `restoreContext()`
    (`save_context()` and `restore_context()`). Without that, earlier messages go out without their context, and
    Anthropic can refuse a request that replays thinking blocks (400).
  - `@mirabase/vercel-ai`: when the read of a tool loop's first step fails, the later steps no longer read again.
  - `@mirabase/mastra`: the context is added in `processLLMRequest`; `processInput` is gone. `generateLegacy` and
    `streamLegacy` (models of AI SDK 4) still get it as a system message.
  - Update the SDK and the integration packages together: the integrations of 0.11 accept only an SDK of 0.11.
- New Spaces ask agents to say which version they read before they replace a file or delete another writer's
  (`require_if_match_for_agents: true`): without `If-Match` the request returns 428, so two agents no longer overwrite
  each other unseen. People, new files and a branch's own creator are not affected, nor are Spaces that exist already
  and the Default Space that a new installation or account starts with.
  Turn it off with `PATCH /v2/spaces/{space_id}` and `require_if_match_for_agents: false`.
- SDKs: an empty or whitespace-only Space id is refused with `invalid_space_id` before a request is sent, instead of
  being replaced by another Space or sent as is.
  - TypeScript and Python: `space()` and the `space`/`spaceId` (`space`/`space_id` in Python) client options refuse it
    with `MirabaseConfigError`, and an id that is not a string too. It used to fall back to the default Space or be sent
    as is.
  - Python: `space=""` on the methods that take only `space` (such as `entries.purge_trash`, `entries.ingest`,
    `webhooks.create`, `branches.create` and `snapshots.create`), an Entry given as `{"path": ..., "space": ""}` and
    `space_id("")` used the pinned Space, then the default Space. So `entries.purge_trash(space="")` purged trashed
    Entries of a Space the call did not name. A whitespace-only id was sent as is.
  - Python: an Entry given as `{"path": ..., "space_id": ...}` now uses that Space; the key used to be ignored.
    `space` and `space_id` with different values raise `conflicting_space`.
  - Python model-client wrappers: `mirabase={"space": ""}` on one call used the wrapper's Space, or the client's, as
    if no Space was given. That call now runs without memory and reports `invalid_space_id`.
  - TypeScript model-client wrappers: a call's `space: ""` was passed on as is, and storing the turn then failed.
    That call now runs without memory and reports `invalid_space_id`. `wrapOpenAI`, `wrapAnthropic` and `autoMemory`
    now throw `invalid_space_id` when given `space: ""`, as the Python wrappers already did.
  - Go: an empty or whitespace-only id makes `WithSpace` fail `NewClient`. It makes `Client.Space` return a client
    that sends nothing: a call that would send a request returns `CodeInvalidSpaceID`. An empty id used to give an
    unpinned client that wrote to the default Space and read every Space the key can read. A whitespace-only one was
    sent as is.
  - Go: a call's `Space` field of only white space is refused. Left `""`, it still means not given.
  - To migrate, leave the Space out when you have none. Go: leave out `WithSpace` when the value is empty, for example
    from an unset environment variable; that gives the unpinned client `WithSpace("")` used to give. Call
    `Client.Space` only with an id. Python: omit `space` instead of passing `""`. TypeScript wrappers: omit `space`
    instead of passing `""`.
- Python SDK: `Mirabase.space_id()` can be called without an argument, like `mb.spaceId()` in TypeScript, and
  `AsyncMirabase.space_id()` is now a coroutine: `await mb.space_id()`. Before, it returned the id without `await`.
- Go SDK: `Search`, `Context`, `Answer` and `AnswerStream` send an empty, non-nil `Spaces` as `space_ids: []`, as the TypeScript and Python SDKs do, so the service answers 422. Before, an empty slice read the pinned Space or every Space; leave `Spaces` nil, or set `AllSpaces`, for those.
- SDKs: an answer-stream event over the size limit (16 × 1024 × 1024 UTF-16 code units in TypeScript, bytes in Python
  and Go) fails with `stream_event_too_large` and is not retryable. In TypeScript it is a plain `MirabaseError` (before,
  a retryable `MirabaseConnectionError`), and the events completed before it in the same read are delivered first. In Go
  it was a retryable `stream_ended`; it still matches `ErrConnection`, but `IsRetryable` now returns false. Python
  raises `MirabaseError` ("server-sent event exceeds the size limit"); it used to buffer the event without bound. The
  limit counts the line breaks between `data:` lines. In TypeScript and Go it also holds for an event that arrives whole
  in one read, and a `data:` line split across reads counts only the data it adds.
- `@mirabase/mcp`: `write-configs` writes `vscode/.mcp.json` in place of `vscode/mcp.json`, `vscode/add.sh` and
  `vscode/install-link.txt`. `installAssets().windsurf.config` has the address in `url`, not `serverUrl`, and
  `installAssets().vscode.workspaceConfig` names the key's variable and has no prompt in `inputs`. The installer writes
  VS Code's entry into `~/.copilot/mcp-config.json`, or `.mcp.json` with `--project`, and with `--write-key` it writes
  the key there too. To migrate a script, read those files.
- API document: the plan ids on the billing price sheet (`plans[].id` in `GET /v2/billing/prices` and
  `GET /v2/billing/balance`, Mirabase Cloud only) are now `pro`, `growth` and `business` instead of `starter`, `builder`
  and `scale`. Code that compares these ids needs the new values; the field is still a string. Paid plans had not opened
  when the ids changed, so no account was on an old one.
- CLI: **if your `.mirabaseignore` is a link, replace it by a real file.** `mirabase sync` reads the rules from a regular
  file only. With a link it uploads nothing, says so, prints the command that puts a copy of the rules in its place, and
  ends with 1. It also uploads nothing when `.mirabaseignore` is a folder, cannot be read, is not UTF-8 text, is only in
  iCloud or is there in two spellings. `mirabase mount` does not start when the rules of the branch cannot be read;
  `mount --read-only` does.
- CLI: the rules in a synced folder end or get weaker only when `.mirabaseignore` is changed in that folder. When the
  file is deleted there, `mirabase sync` puts it back; when it is deleted in the Space, `sync` uploads it again. **To
  end your rules, save the file empty.** When the file in the Space lacks a rule that yours has, or brings something
  back with `!`, both files stay, what either one leaves out is not synced, and `sync --once` ends with 1 until you
  change the file in the folder. Any change makes it replace the one in the Space, and what only that one left out is
  then uploaded; `sync` names the rules to add if you want both ([When the rules
  differ](docs/sdks.md#when-the-rules-here-and-in-the-space-differ)). On a computer that has no `.mirabaseignore` yet,
  `sync` no longer downloads one that brings something back with `!`: it prints the command that copies it, and
  `sync --once` ends with 1 until you save a file.
- CLI: `sync`, `mount` and `pull` no longer transfer `.git`, in any spelling, as a folder, a file or a link, and `!.git/`
  in `.mirabaseignore` has no effect. **If a Space holds a `.git` folder that you have nowhere else, download it with
  `mirabase pull` before you upgrade.** What is in the Space stays there, and what is in your folder stays there too. To
  store a repository, use `mirabase git save`.
- CLI: `sync` and `pull` write nothing below a symbolic link inside the folder, also when it leads to another folder in
  it. If you replaced a subfolder by a link, new files of the Space in that subfolder are not downloaded: `sync --once`
  and `pull` name them and end with 1. Put a real folder in the place of the link. The folder you give on the command
  line can still be a link.
- CLI: `MIRABASE_API_URL` has to be the final address of the server. After a redirect to another scheme, host or port the
  API key is not sent, and an upload that is redirected ends in an error that names the address to set.

### Migrations

From 0.11.5 or newer this can be a rolling upgrade: all four migrations are backward compatible, so `node
dist/migrate-rolling.js` runs them while the old engine serves, and the Helm chart's pre-upgrade job does the same. The
starter and the one-machine stack run them when they start. They rewrite no table and fill in no old rows. What to do
while both versions run is under "Before you upgrade". From 0.11.4 or older, the upgrade also runs the migrations of
0.11.5 and is stop-the-world, as the 0.11.6 entry describes.

- Core migrations 21 `management-keys` and 22 `principal-removed` add four nullable columns: `api_keys.management`,
  `api_keys.agent_use`, `access_events.detail` and `principals.removed_at`. Each needs a short exclusive lock on its
  table; the time does not grow with the number of rows.
- Core migration 23 `processing-retention` adds eight indexes on the tables of processing records, for the retention
  under Changed. They are built without blocking writes, and take longer the larger these tables are. The time was not
  measured on a large database.
- Core migration 24 `branch-node-origins` adds a nullable column `origin_entry_ids` to `branch_nodes` and
  `branch_checkpoint_nodes`, and an index on each, built without blocking writes. Adding the columns needs the same
  short lock on the two tables.

### Added

- Console: a new frame around every page. The sidebar holds the Space switcher (filter by name, New Space; key `S`),
  Search, the five pages of a Space (Home, Files, Knowledge, Memory, Context) and the account pages, with a count
  beside Files (failed), Memory (to review) and Agents (keys that expire within 7 days). It is a rail of icons on a narrower
  window and a bottom bar on a phone. Help (key `?`) links the docs of the page in view and lists the keyboard
  shortcuts; the account menu holds the theme (Light, Dark, System), the language and Sign out.
- Console: Home takes the place of the Overview. It asks one question at a time: a memory to review, a failed file, an
  API key about to expire, an agent whose requests fail. What else waits is listed beside it, and an answered memory can
  be undone for 8 seconds. "Just changed" shows the last eight changes to files and memories. A new one takes the place
  of the oldest and nothing else moves; Pause keeps the picture as it is. Ask puts a question to the Space and shows
  the answer with its sources.
  In an empty Space, Home shows three steps: add content, ask a question, connect an agent.
- Console: Search (`Ctrl K` or `⌘K`) finds files by name and path, and memories and facts by their text, in the Space
  in view or in all Spaces, opens a page or a pasted record or request id, and lists what can be done with the record
  that is open. A question that matches nothing is passed to Home, which answers it.
- Console: Agents lists every agent and every API key in one list, with what each may do, when it was last seen and when
  it expires. It takes the place of Connected agents, API keys and Quickstart. An agent or a key opens beside the list
  with its access, its requests and writes, and its credential, where a key is shown again, rotated or replaced.
  Connect agent sets up a client in one panel and says when its first request arrives; New API key issues a key and
  shows a first call with it.
  Where there is room, each row draws the agent's access on the top folders of the Space in view (none, read, write)
  and says the last thing it did. A new change moves its mark to the folder it was made in, and two agents that changed
  the same file within an hour are joined there. Pause keeps the picture as it is.
- Console: Activity lists recent requests, with filters by agent, status, operation and client, a live mode and an
  export of the loaded rows. A request opens with its stages, what the agent received and what to do about its error.
  Changes lists what was changed in the account, and Queue what is being processed, where the engine has one. It takes
  the place of Request logs and Processing.
- Console: Context shows the items an agent receives beside the exact text, compares up to three token budgets, copies
  the request as code and opens a stored run.
- Console: Files has Folders, Flat and Trash views, a filter by name, type and state, and a file opens beside the list
  with four tabs: Content (the file as it reads, an older version, or the changes between two), Learned (the memories
  taken from it), Used by (who retrieved it) and History (every version, with Restore). Uploads go through a dock that
  says which folder the files go to before they are sent and keeps sending while you change page.
- Console: Knowledge shows the facts of a Space grouped by topic or by source file, with its tables, and as a table. A
  fact opens beside the wall with the passages it was taken from and a link to the place in the file; a table opens with
  its columns and a form that builds an aggregate request.
- Console: Memory shows memories as a list, on a timeline, or beside their graph, with one filter for text, status
  and kind. Confirm, Reject and Correct (keys `Y`, `N`, `E`) are held for 8 seconds with Undo before they are sent,
  and several ticked memories are decided in one step. When Forget or Restore of several fails part-way, the notice says
  how many were done; after a Forget, Undo brings back those that can be restored. Add memory writes one by hand.
- Console: a fact is confirmed, rejected, corrected or forgotten on Knowledge itself, by button or key, with Undo.
- Console: a version that an agent wrote as a proposal is marked Proposed, Approved, Rejected or Withdrawn in a file's
  History and version picker. It is never shown as the current version and cannot be restored.
- Console: the record that is open is part of the address (`?open=file:<id>`, `?open=memory:<id>`), so a link to it can
  be copied and Back closes it.
- Console: Home, Files, Knowledge, Memory and the counts in the sidebar follow what agents and other people change while
  the console is open. The tabs of one browser share one connection to the change feed. Lists stay as they are while
  you work on a row. Where the feed cannot be read, the pages work as before.
- Console: a page opened again in the same tab, also after a reload, shows what it showed last at once and reads behind
  it. The copy stays in the tab and is used for the same account only.
- Console: an upload that meets the request rate limit (429 `rate_limited`) waits as long as the engine asks and goes on,
  up to five times per file, instead of failing.
- Console: Sign out first sends a decision that is still held, and asks when uploads are running.
- Management keys (`mb_manage_…`): a key that creates, renames and deletes Spaces, sets who can use them, creates
  agents, and issues, narrows and revokes their keys. It cannot read or write files, memories, search or answers,
  whatever its Owner can do: those requests return 403 `management_key_route_unavailable`. Only the account Owner
  creates one, signed in as a person (or with the root key where nobody can sign in), with `POST /v2/management-keys`
  or in the console, under the list on the Agents page. At most five are live; each is shown once. A key with fewer
  capabilities than the Owner cannot create or revoke one, and a management key ends no later than the root key that
  created it.
  Revoking one in the console asks whether the access keys it issued go too.
  Its holder can still reach content through a key it issues, an Owner-created agent's own Space included: keep it
  like the Owner's password (docs/access-and-reviews.md, "Management keys").
- A management key made with `agent_use: true` connects an AI agent to `/mcp`, which then lists the management tools
  and no others. Such a key needs an expiry date and cannot delete a Space, over MCP or the REST API. Over the REST
  API it otherwise works like every management key: the server cannot tell who sends a request.
- `PATCH /v2/api-keys/{key_id}` takes capabilities, Spaces or time away from a key without replacing it; asking for
  more returns 409 `api_key_only_narrows`. `POST /v2/spaces/{space_id}/transfer` gives a Space another owner, and
  `DELETE /v2/principals/{principal_id}` removes an agent and its keys. `DELETE /v2/spaces/{space_id}` accepts
  `confirm_name`.
- CLI: `mirabase space`, `mirabase key` and `mirabase team add`, which makes an agent for a team member and writes its
  access key to a file only you can read, never to the screen. They take the management key from
  `MIRABASE_MANAGEMENT_KEY` or a file named with `--key-file`, never as an argument. `--folder /copy` on `team add` and
  `space access` lets a member write only there.
- The audit log says what a change to access changed (`detail`, before and after) and records refused attempts.
- Principals have `removed`: `true` for an agent removed with `DELETE /v2/principals/{principal_id}` and for a person
  removed from the team, who until now looked like a principal without capabilities. The console and
  `mirabase space access` say so. The Spaces a removed agent leaves are named in `GET /v2/principals/{principal_id}`
  (`owned_spaces`), and its default Space can be given to a person too:
  by the account Owner in person, and by a management key when the Owner created the agent. The default Space of an
  agent another Admin created stays closed to management keys.
- A management key that limits a member to a folder that does not exist makes the folder; other callers still get 404.
- SDKs: `managementKeys`, `keys.narrow`, `spaces.transfer` and `principals.remove` (Python: `management_keys`), and
  the same in Go.
- `@mirabase/migrate`: `mirabase-migrate agents` imports what the coding agents on a computer remember (Claude Code,
  Codex, Cursor, Gemini CLI, Hermes, GitHub Copilot and eight more) into the person's own Space. It opens a page on the
  computer, in Chinese or English: look, untick, import, undo. Nothing is sent before Import is pressed, and the page
  never gets the key. Equal statements are imported once, statements that differ in one word are asked about, and what
  looks like a password is left out. `--text` and `--apply` do the same in the terminal. Running it again sends only
  what is new. `agents undo --apply` takes the last import back and leaves what was changed in Mirabase since.
  `--count` prints numbers only.
- Space templates (`templates/spaces/`): `templates/spaces/install.sh <template>` creates a Space from a folder of
  files, gives each agent of the template its own limited key, asks a first question and prints the passage that answers
  it with its file and version, then prints the lines that connect Claude Code, Codex or Cursor. It works with the
  starter, the one-machine stack, the all-in-one image and Mirabase Cloud. Three templates come with it:
  `project-memory` for coding agents, `second-brain` for an Obsidian vault or a folder of notes, and `agent-team`, where
  one agent researches, a second one writes, and a person approves. `templates/spaces/README.md` describes the format for
  your own. `--folder`, which syncs your own notes, needs a `mirabase` CLI newer than 0.11.8.
- MCP: the `instructions` of a connection that sees two Spaces or more list them (name, id, and `own`, `write` or `read`;
  the user's own first, at most 12) with one rule for where to search and where to save. It takes the place of the
  sentence about the default Space, and says to ask before private text about a person goes into a shared Space. With one
  Space that nobody else is in the instructions are unchanged; with one that others are in, a line says so.
- MCP: the user's own Space that others were let into is told as shared: `own, shared` in that list, and in a receipt
  "the user's own Space, shared with others" (`own_space_shared`).
- MCP: `mira_list_spaces` says which Space is the user's own (`own`); `is_default` can also be true for a colleague's
  default Space that is shared. A lookup with `query` also searches the Spaces' descriptions and returns them.
- MCP: the receipt of a save says in which Space it went. `mira_save` and a revert with `mira_history` name it in their
  text, and they, `mira.files.write`, `.edit`, `.revert`, `mira.memory.remember` and the three ingest tools return
  `space_id`, `space_name` and `own_space` (true for the caller's own default Space). `/v2` receipts are unchanged.
- Search hits, context items and answer citations have an optional `space_name`, the name of the Space next to
  `space_id`, when the request read more than one Space. The `text` layout of a context pack writes it
  in the label of each item and of each memory kept in a Space, such as `in "Design"`. The `compact` layout writes it only
  for memories, where the token budget counts it: passages have it in `items`, so names take no room from them. With one
  Space nothing changes. `fields` on a search accepts the name, and the TypeScript, Python and Go SDKs have it.
- MCP: `mira_search` lists each path with its Space when it read more than one or the call named one, so `mira_read`
  opens that file and not one of the same path in the user's own Space, or none. `mira.context` lists the name and id of
  each Space with the citations from it after the text, outside the budget, for the same reason.
- The 404 for a caller without a default Space has `candidates`: up to 12 Spaces the caller can write in, with id and
  name, empty when there is none. Status, `code`, `field` and `remediation` are unchanged, and a Space that was named and
  is missing has no candidates. Over MCP the text of the failed call lists them. A key without `knowledge:read`,
  which may not list Spaces, gets neither candidates nor a Space's name in a receipt.
- The 403 for a person who saves a memory in a Space they do not own says to save it there as a note instead, and to
  ask first when the text is private about a person.
- Team memory that contradicts itself is visible. The 201 of `POST /v2/memories` for a `project` memory lists up to
  three confirmed memories of the same Space that share many of their words with the new one (`similar`: id, text,
  author, date); nothing is replaced, and `mira_save` asks the agent to show them and ask which is right. When the
  closest ones are all the writer's own, the last place goes to a colleague's. The newest 200 memories are compared by
  their words, so the same decision in different words is not found. `GET /v2/memories`,
  search and the memory view of a context pack carry `author` (a display name, or a principal id without one) on
  `project` memories, and the rendered context adds it with the date: `(by "Ana", 2026-12-22)`.
- A write that replaces a file says whose version it replaced (`replaced`), and a 412 for a stale version names who
  wrote the current one.
- When a file was moved while an agent was editing it, a write to the old path says where the file is now and who moved
  it: in the 412 for a stale version, in the 404 of an edit and, in a Space that requires agents to send a version, as
  a 428 instead of making a second file. `If-None-Match: *` (`create_only`) still makes a new file at the old path.
- TypeScript SDK, `@mirabase/vercel-ai` and `@mirabase/mastra`: `saveContext()` and `restoreContext()` carry the context sent
  so far in a conversation over a restart or to another server, as plain JSON that holds memory text. The Python SDK has
  the same as `save_context()` and `restore_context()`, and `asave_context()` and `arestore_context()` for `asyncio`. A
  state can be restored only by the SDK that wrote it.
- `mirabase-llamaindex`: `MirabaseMemory`, LlamaIndex's `Memory` that puts the context of a `MirabaseMemoryBlock` at the
  end of the user message it was read for and keeps it there in later requests.
- Search hits and context items have an optional `index_failed` (only `true`, next to `freshness: "pending_index"`):
  indexing that version failed, and it is found by its words only. `fields` on a search accepts the name, and the
  TypeScript, Python and Go SDKs have it.
- TypeScript and Python SDKs: `files.write` takes `message` and `baseVersionId` (`base_version_id` in Python), and `files.edit` takes `message`. They are sent as the `message` and `base_version_id` query parameters of `PUT /v2/spaces/{space_id}/files` and `PATCH` (only when given). A file over 16 MiB with `message` or `baseVersionId` is refused with `MirabaseConfigError` before anything is sent, because the multipart completion cannot carry them.
- Go SDK: `FileWriteParams.Message` and `BaseVersionID` are sent as the `message` and `base_version_id` query parameters of `PUT /v2/spaces/{space_id}/files` (only when set), as in TypeScript and Python, and `FileWrite` has the reply's `BaseVersionID` and `StaleBase`. A file over `MaxPutBytes` with either one is refused with `upload_unsupported_option` before anything is sent, by `Files.Write` and `Files.Upload`, because the multipart completion cannot carry them.
- TypeScript and Python SDKs: `files.read(path, { view: "text", offset, maxChars })` and `entries.content(entry, { view: "text", offset, maxChars })` read a window of a long text, and Python's `files.view(path, "text", offset=..., max_chars=...)` and `entries.content(entry, view="text", offset=..., max_chars=...)` do the same. The reply's `content_window` gives `next_offset` for the next window; before, only `mb.raw` could ask for one.
- Go SDK: `Files.ReadTextWindow` reads one window of a file's extracted text (`offset` and `max_chars` on `view=text`), as `files.read` with `offset` and `maxChars` does in TypeScript and `files.view` in Python. The `TextWindow` it returns has the window's place in the whole text from `content_window` (`Offset`, `TotalChars`, `Truncated`, `NextOffset`, `Outline`) and the `VersionID` to keep reading the same version. `offset` is always sent, a negative `Offset` or `MaxChars` is refused with `invalid_text_window` before anything is sent, and a reply without `content_window` is an `invalid_response` error. `ReadText` is unchanged.
- TypeScript and Python SDKs: `changes.list` and `changes.watch` take the change-feed filters `actorId`/`actor_id`,
  `excludeActor`/`exclude_actor`, `sessionId`/`session_id` and `connectionId`/`connection_id`, and `changes.activity`
  takes the first three, so an agent can skip its own writes with `excludeActor: "me"` / `exclude_actor="me"`.
- Go SDK: the short path `Client.Remember`, `RememberMessages`, `Recall` and `Forget` stores and recalls memory in one line each, with the defaults of `remember`, `recall` and `forget` in the TypeScript and Python SDKs (the options that wait until a remembered sentence is searchable, and that wait for memories after a batch of messages, are not ported yet).
- Go SDK: `Spaces.Update` renames a Space or changes its description, external id, extraction settings or `RequireIfMatchForAgents` (`PATCH /v2/spaces/{space_id}`), as the TypeScript and Python SDKs already do.
- Go SDK: `SearchParams.Output` (`"memories"` returns the memory statements the hits stand for, in `SearchResult.Memories`) and `Weights` on `ContextParams` and `AnswerParams`, as the TypeScript and Python SDKs have them.
- Go SDK: `Files.Versions(path, params)` lists a file's versions by path (`GET /v2/spaces/{space_id}/files/versions`), newest first, as the TypeScript SDK's `files.versions` does.
- Go SDK: `Jobs.Cancel` stops a queued or running job (`POST /v2/jobs/{job_id}/cancel`), like `jobs.cancel` in TypeScript and Python.
- Go SDK: `VerifyWebhookSignature` and `ParseWebhook` check the `Mirabase-Signature` header (HMAC-SHA256, a five-minute tolerance, key rotation, an empty secret fails closed), so a Go service no longer writes the check itself.
- Dify plugin, on the [Dify Marketplace](https://marketplace.dify.ai/plugin/mirabase/mirabase) as version 0.1.0, with credential validation, file search and cited answers. Search and Answer prompt for a Space ID when the key has no default Space ([guide](docs/integrations/dify.md)).
- `mirabase-llamaindex` now provides `mirabase_tools` for agents to search, answer with citations, read, write and list files.
- Example and guide for Open Multi-Agent: `MirabaseStore`, a `MemoryStore` in one file that you copy. Agents in several processes share memory, checkpoints and approvals, and a reviewer decides from another process while the agents' process stays up ([guide](docs/integrations/open-multi-agent.md), [example](examples/open-multi-agent/)).
- `@mirabase/vercel-ai`: `examples/answer-with-citations.ts` answers with `generateText` and `streamText` through `mirabaseAnswerModel`, with no model key, and prints each cited path; without an answer model it says `answer_not_configured` and how to connect one.
- Integrations: `mirabase-hermes`, a memory provider for Hermes Agent, in development and held back from releases. It
  recalls memories with their source before a turn, and saves each turn to an outbox on disk before sending it, so
  closing Hermes or losing the connection does not lose it (#424).
- `@mirabase/n8n-nodes-mirabase` (`integrations/js/n8n/`, private until #226 is complete): an n8n community node with the
  `Mirabase API` credential (tested on `GET /v2/whoami`) and the File (write, read, list, delete) and Retrieval
  (search, context pack, answer) resources. It has no run-time dependencies and builds to CommonJS for n8n. The rest of
  #226 follows.
- `@mirabase/migrate`: a `claude-code` source. `npx @mirabase/migrate claude-code ./my-project ~/.claude/projects/<project>/memory`
  imports a project's `CLAUDE.md` (or `AGENTS.md`), `CLAUDE.local.md` and `.claude/rules/`, and its auto-memory folder,
  as files under `/imports/claude-code/<project>/`. Only those paths are opened: `settings.json`, credentials and
  session transcripts are never read, and `@` imports are listed, not followed. Symbolic links are followed only to
  a Markdown file inside the folder that was named; the others, and links to the project folder, are listed as left out. `--name` names the project. A
  project that has both `CLAUDE.md` and `.claude/CLAUDE.md` stops the run before anything is sent.
- `@mirabase/migrate` recognises a Claude Code project folder (one with a `CLAUDE.md`, `CLAUDE.local.md`,
  `.claude/CLAUDE.md` or a rule in `.claude/rules/` at its root) without being told the source.
- `@mirabase/migrate`: `markdown` source (also accepted as `obsidian`) for Markdown folders and Obsidian vaults
  (`npx @mirabase/migrate markdown <folder>`), with automatic detection of `.obsidian/` vaults and Markdown folders with
  attachments. An `.obsidian/` folder inside another dot-folder, such as `.trash/`, does not mark a vault. An empty
  `.obsidian/` marks a vault in a folder on disk but not in a zip, which keeps no empty folders. A Markdown folder or
  file named together with a folder of `.txt` files is read with `markdown`, and a Markdown folder named together with
  a file detected as generic rows is read with `generic`; the `Detected:` line names each kind of input.
- `@mirabase/migrate`: the `graphiti` source also reads the Graphiti REST server's responses (`{ facts }` from
  `POST /search` or `/get-memory`, the episode list from `GET /episodes/{group_id}`), not only a Cypher dump of the
  graph. A facts file saved as `<group_id>.json` files its facts under that group (they name none), or `--owner
  <group_id>` does; message episodes become one conversation per group.
- `@mirabase/migrate`: the `mirabase-migrate` command accepts `langmem` as another name for `langgraph`.
- Engine: `node dist/ops/unreferenced-objects-cli.js` lists the originals in the object store that nothing in the
  database names any more. It only reads and never deletes. It fails when it could not check anything, for example with
  the wrong `MIRABASE_OBJECT_STORE_KEY_SECRET`.
- All-in-one image: `docker exec mirabase /opt/mirabase/all-in-one/start.sh run <command>` runs a command such as
  `node dist/ops/dropped-edits-cli.js` with the engine's settings. Any command in `dist/ops` that needs these settings
  reports when they are missing and exits.
- `GET /.well-known/mirabase` can list in `features` what a signed-in console session may do: `console_activity`,
  `console_adds`, `console_changes`, `console_file_reads`, `console_memory_decisions`, `console_principals` and
  `console_reviews`. A deployment with console sessions lists a name only when its session check lets a session through
  to every route behind it. A self-hosted engine has no console sessions and lists none of them. No route is opened or
  closed by this. The names and their routes are in [docs/configuration.md](docs/configuration.md#optional-layers).
- Go SDK: the change feed. `Changes.List` reads one page of `GET /v2/spaces/{space_id}/changes` from a cursor, and `Changes.Watch` follows it with long polls, reconnecting from its cursor after a dropped connection, a 5xx or a 429, and skipping a change whose `seq` it already yielded. Both filter by `ActorID`, `ExcludeActor`, `SessionID` and `ConnectionID`, as `changes.list` and `changes.watch` do in TypeScript and Python, so an agent that follows a Space can skip its own writes with `ExcludeActor: "me"`. The activity summary and a branch's feed are not ported yet.
- MCP: `mirabase-mcp --version` prints the package version, `mirabase-mcp help` prints the usage, and the usage describes every flag.
- CLI: `mirabase completion bash|zsh|fish` completes the agent host after `mirabase connect` (`claude-code`, `codex`, `cursor`, ...), from the same list `connect` accepts.
- The starter's `node dist/starter/main.js help` (also `-h` and `--help`) lists its four commands, `serve`, `env`, `demo` and `redistill`, and exits 0; before, it was refused as an unknown command with exit code 2.
- From this version on, every release carries the installer: `https://github.com/mirabase/mirabase/releases/latest/download/install.sh` is the one of the newest final release, listed in its checksum file and covered by its signed build provenance. For a copy you downloaded, `gh attestation verify install.sh --repo mirabase/mirabase` checks that a workflow of this repository signed it, and `gh release verify-asset install.sh --repo mirabase/mirabase` that it is the one of the latest release. Like the script on `main`, it installs the latest release unless `MIRABASE_VERSION` is set.
- MCP: host guides for Gemini CLI and goose, with a `settings.json` (`integrations/mcp/hosts/gemini-cli/`) and a
  `config.yaml` (`integrations/mcp/hosts/goose/`) to copy.
- Docs: a page for each agent on your computer (Claude Code, Codex, Cursor, VS Code, Windsurf, Claude Desktop, Gemini CLI and DeepSeek Harness, under `docs/integrations/`), and a [comparison](docs/comparison.md) of open-source memory and context systems.
- Docs: a guide for Strands Agents: connect over MCP with Strands' own client, cite file versions, and have a reviewer approve the agent's changes to files it did not create ([guide](docs/integrations/strands.md)).
- Examples: `examples/timneh-preview` previews one Timneh note sentence as a first `mira.files.write` offline: cancel builds no request, and a changed or inactive entry is skipped.
- Example `migrate-from-mem0`: new example in `examples/migrate-from-mem0` that imports a Mem0 export of two fictional
  users into a local starter engine, one Space per user, with `@mirabase/migrate`. It asks the same question in each
  Space to check that each user gets only their own memories (each with a citation), then runs the import again to check
  that nothing is written twice. No Mem0 account and no chat model are needed.

### Changed

- Webhooks, memory events and processing events work without a setting. Before, webhooks answered
  `503 webhooks_unavailable` until someone set a key, and the events were off (docs/configuration.md, "Webhooks and
  events").
  - `MIRABASE_DEVELOPER_MEMORY_EVENTS` and `MIRABASE_DEVELOPER_PROCESSING_EVENTS` default to `on` in every deployment
    of the engine. The events still go only to readers and webhooks that name them in `ops`. With processing events on,
    `Prefer: wait` also holds the response of upload completion, batch writes, revert and reprocess, up to the 10
    seconds the client asked for; before, those requests ignored it.
    With processing events on, a plain `Prefer: wait=N` now ends when the version is indexed, the same as with them
    off; before, it ended at once for a text of up to 64 KiB, which search already finds by its words.
  - The key webhooks need (`MIRABASE_DEVELOPER_WEBHOOK_SECRET_KEY`) is generated by the starter, the all-in-one image,
    `scripts/self-host.sh`, the Helm chart and the AWS template, also when an existing install is upgraded. The AWS
    template has two new parameters, `Webhooks` and `WebhookKeySecretArn`, and one more secret. The Helm chart cannot
    add the key when it is rendered without a cluster (`helm template`, Argo CD) and uses `secret.existingSecret`.
  - A value you have set is never changed: your own key, `off`, or an empty value, which means off. To keep the events
    off, set them to `off` before you upgrade.
- Processing records of a file version are now deleted 30 days after the version was replaced. Until now every edit of a
  file left its chunk, embedding, publication and job records in the database for good. The current version of every
  file keeps all of its records; versions, their text and their originals are not affected. Set the window with
  `MIRABASE_PROCESSING_RETENTION_DAYS` (7 to 3650); `0` or `off` keeps everything, as before. The runs of a deleted job
  go with it, even inside the window of `MIRABASE_HISTORY_RETENTION_DAYS`. `GET /v2/jobs/{job_id}` returns 404 for a
  deleted job. A job that was skipped stays, because the status of its version is read from it: in a library too large
  for the in-database vector search, that is one job per edit. What else is kept is in
  [self-hosting](docs/self-hosting.md#network-and-security).
- The MCP instructions, the agent guide and the `mira.remember` tool give agents one rule for when to save.
- Parser version 4 → 5 (`PARSER_VERSION` in `@mirabase/document-parsing`), for HTML files, HTML mail, saved web pages,
  pages added by URL and e-books. A page that leaves out `<html>`, `<head>` or `<body>`, never closes `<head>`, or has
  other tags between `</head>` and `<body>` keeps all its text. Before, the text of a short one could be missing, so
  search did not find what it says, and a longer one could keep only headings and long paragraphs, or nothing: not the
  greeting, the lists or the amounts in a table. Text before or after the page, further HTML parts of a mail and the
  further pages of a Kindle book are kept too. A `<title>` in the body and the note in `<noframes>`, which browsers do
  not show, are no longer part of the text. Existing files keep their old text until their content changes or they are
  reprocessed with `POST /v2/entries/{entry_id}/reprocess`, which can make model calls (see
  [Upgrading](docs/self-hosting.md#upgrading)).
- Parser version 5 → 6 (`PARSER_VERSION` in `@mirabase/document-parsing`), for PDF and e-mail files. PDFs are read with
  unpdf 3 (PDF.js 6.5): a glyph that carries its own combining mark, as in Thai, Hindi and Latin text with decomposed
  accents, no longer puts a space or a line break inside the word. A PDF in which the data of a page is damaged was
  refused; it is now stored with the text up to the damage, and the downgrade list names the page only when almost no
  text of it is left. In a malformed PDF whose Chinese, Japanese or Korean font has a predefined encoding and no font
  descriptor, the text in that font is left out, its Latin letters and digits included, as it already was when the font
  has a descriptor; before, the Chinese, Japanese and Korean characters came out as wrong letters. E-mail is read with
  postal-mime 4: recipients keep their order, the first of two `Subject` lines counts, an HTML body that names its
  charset in a `<meta>` tag is read with it, a header line wrapped without indentation is kept as part of its field, a
  multipart message without a boundary is read, and so is a message saved as UTF-16. Of a text in the charsets
  iso-2022-kr, iso-2022-cn and hz-gb-2312, which postal-mime 4 does not decode, only the ASCII characters are readable,
  and the downgrade list says so. A forwarded message encoded as base64 or quoted-printable is listed as an attachment
  instead of being quoted in the text, so search no longer finds the text inside it. So is a message forwarded more
  than 100 times over, or more than 10 times in an e-mail of about 30 MB. For e-mail text that names no charset and is
  not UTF-8: a base64 or quoted-printable part is read as windows-1252, and when no known encoding fits an unencoded
  message, it is still read as UTF-8 and the Entry's downgrade list now says so. Existing files keep their old text
  until their content changes or they are reprocessed with `POST /v2/entries/{entry_id}/reprocess`, which can make
  model calls (see [Upgrading](docs/self-hosting.md#upgrading)).
- Queue: a worker claims only jobs of the stages it knows. During a rolling upgrade, and after a rollback, the jobs of a
  stage that a newer release added wait for a newer worker. If a worker dies with such a job and no newer one takes it
  back within five minutes, it returns to the queue. Before, an older worker claimed such a job, could not read it, and
  failed on it again at every claim, which filled the log and slowed down the rest of its queue.
- SDKs and CLI: after a `Retry-After`, a retried request now waits a random moment longer than the service asked, so
  clients that were refused together do not all come back in the same moment. Waiting for processing (`wait`, `waitAll`,
  `wait_all`) still polls after exactly `Retry-After`. In the CLI, the change feed and `git save` now wait out
  `Retry-After` as well. `git save` returns the error if the service asks for more than 60 s.
- SDKs (TypeScript, Python, Go): the timeout and the number of retries given to one `files.write` (`Files.Write` and
  `Files.Upload` in Go) now apply to every request of the upload of a file over 16 MiB: the parts, the completion and
  the cancellation after a failure. Before, only the request that opens the upload used them. The SDKs send four parts of
  16 MiB at a time, so on a slow connection a short timeout now has to leave time for all four, and for the completion,
  in which the service reads the whole file. A call with a short timeout or without retries can fail where it succeeded
  before.
- TypeScript and Python SDKs: the `onResponse` / `on_response` of one `files.write` is now also called for the service's
  other answers during the upload of a file over 16 MiB. In Python, the client's `on_response` is no longer called for
  the object store's answers to the parts, as in TypeScript.
- Console: the connect flow with every client is on Agents, and `/?start=<client>` opens it there for that client. It was
  on the Overview.
- Console: Home lists changes to files and memories. The Overview listed audit events, most of them the console's own
  page views. What agents requested is on Activity.
- Console: the pages of an empty Space name the same next step, "Add content", which opens the first step on Home.
- Console: task records are a folder of Files. `/tasks` opens Files on `/.mirabase/tasks/`; there is no Tasks page.
- Console: a page's title and its button stand in one bar at the top of the page, on every width. Its docs link
  moved to Help, and the line that said what the page is for is gone.
- Console: pages say less. Hint lines and explanations around titles, fields and empty lists are gone; errors, limits
  and what a deletion removes are still stated. People and agents appear under their own name on every page (it was the
  name of their newest API key). File changes omit the patch header and line numbers. Proposals open on the click and
  can be decided once their diff is read. On a phone, a single file can be restored from the trash and an API key
  created on Agents. Sidebar counts leave out what the person cannot act on.
- Console: parts of a page no longer jump in after the page is drawn. Knowledge, Activity, Spaces and the open record
  keep the room of what is still being read, a group of facts never moves when one above it arrives, and the reads of a
  page start together instead of one after another.
- Console: texts on one line are set apart by room or a comma, not by a middle dot. The names offered for new agent keys
  read `Agent: cursor 2026-12-18`; keys named the old way, with middle dots, keep working and are shown the new way.
- Console: old addresses keep working: `?select=`, `?preview=`, `?tab=trash`, `?tab=lifecycle` and `/?node=` open the
  same file, memory or view at its new address, and `/connections`, `/keys`, `/quickstart`, `/logs`, `/processing` and
  `/playground` open Agents, Activity or Context.
- MCP: hints that send a person to the console name the Agents page and what to set there.
- MCP installer: in a terminal, `--key-env` makes an API key the default answer to how the applications sign in. The
  backup of a file it changes is readable by the file's owner only.
- The starter demo without a chat model now prints a compact context pack for the edited launch plan, its citation and
  its token count. The setup guide shows how a new client can check that version with read-only access to the demo
  Space, from the Compose starter and from the all-in-one image.
- `scripts/self-host.sh doctor --starter`: when several starters run and none is named, it lists them and asks for
  `-p NAME`, as `agent` and `console` do. Before, it checked the default project, whose key another starter on the port
  refuses with 401.
- Self-hosting on Kubernetes: `self-host-k8s.sh restore --secrets` keeps the current database connection strings (every
  `*_DATABASE_URL`) and puts back everything else. It used to put back the backup's connection strings too, so restoring
  a backup into a second release wrote to the database of the first.
- Self-hosting on Kubernetes: the helper pod of `scripts/self-host-k8s.sh` uses `postgres:17-alpine` when
  `MIRABASE_OPS_PG_IMAGE` names no image; it used `postgres:17`. An image you name yourself has to be Alpine-based for
  `sslmode=verify-full`, because the Debian one contains no public certificate authorities.
- Console, on a phone: a page's button (Refresh, New key, New Space) is on the title's row when it fits there. It took a
  row of its own under the description.
- CrewAI: `MirabaseMemory.recall` now uses a 3-second timeout by default, skips retries and pauses searches for
  30 seconds after three consecutive failures (#192).
- The one-machine Compose stack runs Qdrant 1.20.4 (was 1.20.3) and SeaweedFS 4.58 (was 4.57), and a newer build of the
  PostgreSQL 17 image. The Helm chart downloads the embedding model with curl 8.24.0 (was 8.23.0), as the Compose files
  do, and uses the same llama.cpp image as `compose.quickstart.yml` again.
- Migrate: folder imports (`markdown` and `generic`) and automatic detection now skip hidden dot-folders such as
  `.obsidian/` and `.trash/` without reading them, so an unreadable one stops neither. Detection makes one exception: it
  looks in a `.claude/` at the root of the folder for `CLAUDE.md` and `rules/`, which mark a Claude Code project. The
  imports count each hidden folder once as left out, an empty one on disk included (`hidden_folder`, shown as "hidden
  folders"; a dot-folder inside another counts with it). A `.git/` folder on disk is passed over without being counted,
  as before.
- `@mirabase/migrate`: the error for two files that would be written to one path now names both source files.
- `@mirabase/migrate`: `mirabase-migrate --version` prints `mirabase-migrate <version>` instead of the bare version, and
  `-v` does the same.
- `mirabase-openai-agents` accepts `openai-agents` up to 0.28 (it was below 0.26).
- The npm and PyPI pages of every package open with what Mirabase is, what the package adds, where to get an API key or
  run your own engine, and links to the website, the documentation, the console and use cases, and
  most of them to an example. The
  `homepage` of the npm packages (the integrations, `@mirabase/mcp`, `@mirabase/migrate` and the CLI) and of the Homebrew
  cask is the matching page on mirabase.io, and every PyPI package has the same set of project links.
- The LangChain, LlamaIndex, CrewAI, OpenAI Agents, Vercel AI and Mastra README examples store something first, so they
  return a result in an empty Space.
- Documentation: a member with `write_mode: proposal` creates new files directly, over REST and on both MCP addresses;
  only changes to existing files of others wait for a reviewer. The README and SDK pages say where to see which
  functions on `main` are not released yet, and that memories update once a language model is connected.
- Documentation: the README says first who Mirabase is for, what it replaces and how to start. The comparison page has a
  section on when to choose another memory system and a Chinese version at `docs/zh-CN/comparison.md`. The MCP,
  self-hosting, walk-through and local model pages are titled by subject. The FAQ (`docs/faq.md`) answers more
  questions, among them where agents can store files that other agents use, how to stop agents from overwriting each
  other's files and how to undo a change an agent made.
- API document: `packs` on the billing price sheet is no longer deprecated. It lists the one-time top-ups on sale, and
  is empty on a deployment that sells none.
- `CONTRIBUTING.md` lists what a review checks before merging a pull request, and `AGENTS.md` sums it up for coding
  agents. The rule that a person claims one `good first issue` at a time is gone. The pull request template asks for
  one change per pull request, a test that fails without the change, and the same behaviour in the TypeScript, Python
  and Go SDKs.
- Anyone can open a blank issue, and there are short forms for connecting a tool and for sharing a use case. The bug,
  feature and documentation forms have fewer required fields.
- The clone lines of the README files and `docs/` name `v0.11.8`, and the Docker Hub lines 0.11.8, which Docker Hub
  serves at the same digests as ghcr.io. The all-in-one image built from a checkout starts from the published 0.11.8
  engine image, by digest, and the console's agent prompts run the installer of 0.11.8, `npx -y @mirabase/mcp@0.11.8
  install` (it was 0.11.7). `main` moves them to 0.12.0 once its images and packages are out.

### Fixed

- An edit could be lost after it was confirmed. When processing the new version of a file failed twice (two database
  timeouts five minutes apart were enough), the engine set the edit aside as `discarded` and the file, by id, by path
  and in search, went back to the older text for good. Now the entry always keeps the version that was written:
  - Reading the file returns the new text at once, whatever happens to its processing.
  - Once a processing step of the new version has failed, search, context packs, answers, file cards, table lists and
    memory lists no longer return the text it replaced. A small text file is found by its new words meanwhile.
  - The version status shows the reason while a step is tried again. A version that failed because the database, a
    service or the worker failed is started again automatically after 5 minutes, then less and less often for about six
    days. The change feed and webhooks report such a failure once (`processing_failed`), not once per retry. A file that cannot be read is not retried and does not bring older text back either. `reprocess` works for both.
  - Cancelling the processing of an edit no longer returns the file to the older text.
  - Edits that earlier releases dropped can be listed and repaired with `node dist/ops/dropped-edits-cli.js`
    ([Self-hosting](docs/self-hosting.md)).
- `node dist/ops/reconcile-projection-cli.js` now runs in the quickstart, the all-in-one container and a Helm pod.
  Previously, it failed with "MIRABASE_ACCOUNT_MEMORY_KEY_SECRET is required in production" in the first two and
  "MIRABASE_CAPTURE_ORIGIN_STORE=object requires object storage" in the pod. It now needs only database and search index
  settings.
- A text file that was found right after the write no longer disappears from search when indexing it then fails for a
  reason outside the text: the embedding service did not answer, was over its limit or refused the deployment's request,
  the worker stopped (out of memory, for one), or the search index or file store did not answer. The latest version stays
  found by its words until it is processed, replaced or deleted. Its status says `state: "failed"` with
  `searchable: true`, and its hits carry `index_failed: true`. This covers what was found before the failure: text of up
  to 64 KiB. Longer files and other formats are not found until a retry succeeds. Versions that failed before the
  upgrade are not retried by themselves: reprocess them.
  At most three such files go ahead of indexed content in a search or a context pack; the others come after it.
- When processing a version fails because a service, the database or the worker failed, the error has a code of its own
  instead of `job_failed`: `embedding_unavailable`, `indexing_interrupted` or, while the file is still being read,
  `processing_interrupted`. Its message says what to do. The console shows the reason next to its Reprocess button.
- Files that could not be processed have a message in the API that says why, where it was only "Processing failed.": a
  copy-protected or damaged e-book, an e-book with an unsupported compression, an older Office file that could not be
  converted, a damaged video, and a file that was refused because too many were being read at once. The error codes stay
  the same.
- Two files with the same bytes but different media types on a branch, such as two empty files, are both readable when
  originals are in the object store (`MIRABASE_CAPTURE_ORIGIN_STORE=object`). The branch stores such bytes once, with the
  media type of the first write. Reading the original of another file with these bytes failed with 503
  `original_unavailable` when its own type was a different one, unless it is served as `application/octet-stream`. The
  same happened on main after a merge. When the file was the `.mirabaseignore` of a branch, `mirabase sync` could upload
  nothing to it.
  Each file is served with its own media type, and files stored before the upgrade become readable too.
- CLI: `mirabase sync` no longer overwrites or deletes local files that are not on the server. After a refused upload (a
  quota, a size limit, a missing permission), the next sync put the server's old text over the edited file and deleted
  a new one; now the file stays and is sent again. Of two names the server treats as one (`Plan.md` and `plan.md`), one
  content was lost; now both stay and the second is named. The first sync into a folder with an older copy replaced the
  server's newer text; now the server's version keeps the name and yours becomes a conflict copy. One unreadable folder
  stopped the whole sync, and an unreadable file was skipped without a word; now the rest is synced. `sync --once` and
  `drain` print `not synced <path>: <reason>` for what was left out and exit with 1. Starting `sync` for a folder that
  is gone, as with a disk that is not mounted, deleted every file on the branch; now it downloads them again.
- CLI: `mirabase sync` to a new branch no longer deletes local files that were only on the previous branch when that one
  was abandoned or has expired, also when the new branch has the same name. The CLI now remembers the branch's id. When
  the previous branch is no longer on the server at all (a merged one is removed after 7 days), `sync` cannot tell
  whether it was merged: a file changed in the Space since then also gives a conflict copy, and a file deleted there is
  uploaded again; `sync` names both. While the previous branch is still open and not merged, its files still leave the
  folder; `sync` now says so and names the command that brings them back.
  Without `--branch`, `sync` and `mount` go on with the branch the folder was last used with, by its id: when it is
  merged, abandoned, expired or gone they stop and say so, where they took another branch that got its name. A `sync`
  that was stopped in the middle of its uploads no longer blocks the next one when its branch takes no more writes: the
  files go to the new branch.
- CLI: `sync` could delete files here when a program moved their folder away and back again and again, or put a link in
  its place for a moment, while `sync` looked for changes. The files stay, and are uploaded again if the Space lost them.
- CLI: `mirabase sync` no longer deletes a file in the Space when iCloud Drive moved it off the disk and left a
  placeholder (`.Note.md.icloud`, on older versions of macOS), and no longer uploads the placeholder. It names the file,
  leaves it alone and ends with 1.
- CLI: `mirabase sync` no longer deletes a file here when the branch disappears just while it looks up a change to that
  file. When `sync` was killed while a folder was moved away, the next run no longer deletes the files that are back,
  neither here nor in the Space.
- A renamed file is found by its new name. Search kept the name a file had when its text was written: after
  `zebra.md` became `giraffe.md`, "giraffe" found nothing, "zebra" still found the file and showed the old name, and two
  files that swapped names were each found by the other's. A rename now updates the title and the words in search at
  once. With a vector index, the file's text is embedded once more in the background; a renamed or moved folder needs
  none of this. A PDF or an e-book that carries a title of its own is still searched by that title and not by its name.
  `GET /v2/entries?q=` no longer matches a name the file had before, and a file in the trash is listed under the name it
  was deleted with. A file renamed before this release is corrected by its next rename, its next write or a reprocess.
- Engine: a file or folder that was deleted, restored and deleted again before the restored files were processed lost
  its memories for good: the next restore brought back the files without them. They now come back with the files. A
  file that already lost its memories this way gets them again the next time it is processed (restore it from the
  trash, or call `POST /v2/entries/{entry_id}/reprocess`); that makes a model call. It is left as it is when one of
  those memories was forgotten, erased or corrected in another file since.
- Engine: a file is no longer hidden because another file was made from the same template. When the vectors of two
  files were nearly equal, the older one was taken for an earlier version of the newer one and left out of search,
  context, answers and the knowledge map. With the September and the October report stored, a question about September
  could find nothing. Now the names and the texts are compared too. A file steps back only for a copy or an edited
  version of the same document: the same name in the same folder, or the same title for a text without a path, and no
  changed number, date, name or identifier. When this is not certain, both files stay. Text that is taken out of a
  copy, or replaced by a mark such as `[removed]`, does not come back through the file it was copied from. A value that
  is replaced by another value makes the copy a document of its own, and the older file with the old value is found
  again: store the new text at the same path to replace the older one. The same goes for a copy with corrected spelling
  or changed Chinese wording. Exact copies in different folders now also stay, and context groups their equal passages.
  Files that are hidden already come back by themselves: a worker checks them in the background after it starts. The
  first start compares every hidden file once, later starts only those hidden since. No migration.
- Engine: an entry written by an agent takes the place of an older one in search only when the agent may change the
  older entry directly: it is the agent's own, the agent owns the Space, or its `write_mode` is `direct`. A memory that
  someone else wrote is replaced only by a correction (`POST /v2/memories/{memory_id}/correct`). Otherwise both entries
  stay in search.
- A new file hides an older near-identical file in its own Space again when the account has many files elsewhere. The
  search for such copies looked at every Space, so files of other Spaces could take all 50 places; and with vector
  search inside PostgreSQL (`MIRABASE_PG_DENSE_SEARCH=on`), once the account had more files than
  `MIRABASE_PG_DENSE_MAX_POINTS` (50,000 by default), the job failed for every new or edited file, which also left the
  typed knowledge (`MIRABASE_KNOWLEDGE_ONTOLOGY`) without that file. The search now stays in the file's Space. If the
  Space alone is above the limit, only the search for copies is skipped: the version status reports
  `relations: "skipped"` and `degraded: true`, and the engine logs `stage_relate.supersede_skipped`. Jobs that failed
  before are not run again by themselves; `POST /v2/entries/{id}/reprocess` redoes one file, unless that file was
  already reprocessed since: then a new version of it does. Above the limit, editing or reprocessing a file also brings
  back the older copy it had hidden, as before.
- A file that was just saved and is not indexed yet comes into a context pack and an answer with its text. It was cut to
  about 60 characters on each side of the first word found, often just before the answer, and labelled
  `detail: "full"` while most of the budget stayed unused. Now it is given whole when it fits, else as whole sentences
  around the part that matches the task, with `…` where text is left out. When there is no room for more than a
  sentence, the item says `detail: "pointer"`. Search results keep their short excerpt.
- Context: files saved in the last days no longer come before better matches when no reranker scores them. In a task
  with several parts, a new file that matched one part was put first even if it had nothing to do with the rest. It now
  takes its normal rank, and is left out if only that one part found it. Nothing changes for audits, for tasks with
  rerank scores, and for tasks that ask for recent things in words the engine knows, such as "recently", "what
  changed", "anything new", "two days ago", `最近`, `改了什么` or `昨晚` (English, and Chinese in both scripts).
- The full-text index (`MIRABASE_LEXICAL_INDEX=on`) comes back into use after deletes. The worker read "index scan
  bypassed" about the index table's side storage (TOAST) as if the index itself had been skipped, so on a larger
  library it could refuse every report of its own cleanup, and Spaces with deleted or replaced files stayed on the
  slower search for good. It now judges the index table only. A report it really cannot use is logged with a `reason`
  (`worker.lexeme_vacuum_report_unreadable`) and the cleanup is tried again; the runbook says what each reason means.
- A file restored from the trash at the moment one of its processing jobs ended could stay unprocessed for good: it was in
  the tree but not in search, or came back without its memories. The restore's new job was dropped because the old one,
  which had already found the file deleted, still counted as active. The restore now waits for that job to end.
- A file deleted right after it was written no longer leaves a failed `index` job. The job, claimed before the delete, found
  the text already cleared, was tried three times and ended as failed, which counted as a processing failure.
- Version lists say which versions are only proposed changes. The Space's owner and the agent that proposed the change
  see such a version in the list, and it looked like the file's newest version, even after a reviewer had rejected it. It
  now carries `proposal` (`id`, and `status`: `open`, `approved`, `rejected` or `withdrawn`) in the versions endpoints of
  `/v2`, in `mira.files.history` (not with `lineage: true`) and in the TypeScript, Python and Go SDKs; `mira_history`
  says it in words.
- On `fast`, a context or answer request with several questions can now find answers that passages about another
  question crowded out, and answers to questions that the first search does not reach: that search reads only the start
  of a long task, about 33 Chinese characters or 64 different English words. A question without a match gets a short
  lookup, at most three per request, and the pack can make room for what it finds within the same token budget and
  without a model ([worked example](docs/context-pool.md)).
- A context request with several questions could lose text from a passage it delivers. To make room for another question,
  the compiler dropped single chunks, even one joined to a passage it kept. It now drops whole passages, on every tier.
- Context packs and answers no longer give a quoted fact in place of a passage when the quote only says which document it
  is from ("Contract No.: HY-2025-011"), or when the question asks for an amount, a date or a term that the passage states
  and the quote does not. The passage is then kept, so such a pack can be a little longer. A row of a table with several
  columns that names what is asked about counts as a record of its own and still replaces the passage, and so does a
  quote with a value of the right kind but not the one asked for (the deposit instead of the total). This concerns
  deployments with the knowledge layer and a chat model; `MIRABASE_CONTEXT_KNOWLEDGE=off` still turns the replacement
  off.
- A quoted fact that replaces a passage in a context pack or an answer no longer stops at a line break in the middle of a
  sentence, and when the question asks why, the passage stays if the quote leaves out any of its sentences.
- A question that several rows of a table match equally well now gets up to three of them, where it got only the first: for
  "who is the current quality director?" that could be the person who had left. The row given before is always among them.
  When more rows match, rows in force at the time the question names come next, then rows in force today, then the
  others in sheet order, and the text begins with "Showing 3 of N rows that match the question equally well in this part
  of the table." Rows that the workbook hides are not counted. Dates are read as 2025-11-01, 2025年11月1日 or 1 Nov 2025.
  Search, context and answers all do this; the `range` of such a hit runs from the first row shown to the last.
- With processing or memory events on, readers of file changes no longer take them for changes to a file. The change feed
  of a branch could return the same empty page and cursor for ever, after more background events in a row than one page
  holds; `main_changed_paths` counted a file written before the branch and processed after it; the activity summary
  looked back over the last 1000 events instead of the last 1000 changes; and recent changes in a context pack were
  named after the processing instead of the write.
- `MEMORY.md`, the list of memories an agent reads when it starts, holds many more of them. Its 2,000 tokens counted the
  ids and dates of the API's JSON, so about 14 memories were listed and nothing said that others were missing. They now
  count the text of the file, and a line says how many memories were left out.
- Context Compiler now separates Chinese sentences that follow one another without a space when it selects a pointer and
  marks an older value with `newer_source`. An unrelated number in the preceding sentence could hide a change. When the
  selected sentence states no value, the sentences after it up to the first value are included, or else those before it
  back to the nearest value, within the pointer's 160 characters. Dates such as `2026年11月21日` and `11月21日` no longer
  count as values.
- API: deleting a file permanently on main now also erases it from branches where it was both edited and moved, in
  either order, in checkpoints too, and new files on the same branch with the bytes it has there. Before, such a file
  stayed readable on the branch until the branch was deleted. A file that a branch had moved before the upgrade and also
  edited is still not found: nothing records where it came from.
- API: deleting a file permanently no longer loses another main file that a branch had moved to its path. The branch lost
  that file, and a merge then deleted it from main. If the branch had edited it there, the edit goes and main's version
  stays; a merge reports a conflict if the branch has another file at its path.
- API: when object storage fails while a permanent deletion removes the bytes of branch files, they are deleted later.
  Before, they stayed in storage with nothing naming them.
- Permanently deleting a file and a copy of it at the same moment, as deleting a Space does, could leave the original
  they share in the object store for good, and so could a branch and its child that expired together. The last one to go
  now deletes it. If the object store does not answer, the deletion is not reported complete until the original is gone.
  Originals that were left behind before this version are not found by it:
  `node dist/ops/unreferenced-objects-cli.js` lists them.
- Console, API document and docs: they now say that deleting a file permanently also removes its copies on branches.
- API: `PATCH /v2/spaces/{space_id}` by a member whose access is limited to a folder (`write_root` or `read_root`)
  returns `403 outside_write_root`, as any other change outside that folder does. Owners and editors without a folder
  limit are not affected.
- API and MCP: a date PostgreSQL cannot store, such as `0001-01-01T00:00:00+08:00` (year 0 in UTC), and a NUL character
  in a query value now get a 422 `validation_error` that is not retryable. They got a 500 `internal_error` marked
  retryable, so clients repeated a request that could never work. `occurred_at`, `filter.occurred_from`,
  `filter.occurred_to`, date bounds in `filter.where`, message timestamps, a memory's `valid_to` and a key's `expires_at` must lie
  in the years 1 to 9999 in UTC, and the error names the field.
- Engine: completing an upload again while the first request is still writing the file returns the first one's result as
  soon as the file is stored. Until then it can answer a retryable 409 `space_busy`, 429 `rate_limited` or 503. Before, it
  could answer `412 precondition_failed`, `429 quota_exceeded`, `409` or `500` although the file was stored, so a client
  that repeated the request after a lost connection or a timeout could report a failed upload. A completion whose upload
  was aborted meanwhile answers `409 upload_not_open`.
- Aborting a multipart upload also deletes the object when its parts were already assembled. If that fails, the cleanup
  of expired uploads does it, also for uploads that were aborted before this version.
- Engine with the local object store (the starter, the all-in-one image, the minimal Helm setup): an expired signed URL
  answers 403 instead of 422; the code is still `upload_expired`. The SDKs, released ones included, sign a part of a
  large upload again on 403, so an upload whose part URLs run out after five minutes now continues there. It was given
  up before. Expired download URLs answer 403 too.
- Engine: `/llms.txt` now says that completing a completed upload again returns the same version. It told agents to start
  a new upload.
- Engine: On Mirabase Cloud, `/llms.txt` now lists the Go SDK alongside TypeScript and Python, states that Mirabase is
  open source under Apache-2.0, and includes the addresses of the repository and the self-hosting guide.
- Engine: `GET /v2/versions/{id}/status` for a version blocked on a missing recognition step now names the step ("Text recognition for images is not set up on this deployment." or "Speech recognition is not set up on this deployment."), as the job already did, instead of the generic `not_configured` message (#336).
- A Word or PowerPoint file whose title property has a character reference that names no character (`&#x110000;`), or an
  SVG file with one in its text, is read; the reference stays as written. The whole file failed before. A web page with
  such a reference in a link gets its snapshot. In an Office file, a reference to one half of a UTF-16 pair without the
  other is read as U+FFFD, which the database can store.
- Saved web pages: images keep their addresses as written, and the tags of a page are read by the rules of the HTML
  specification. Text after a quote that is never closed stays.
- Transcription with an OpenAI-compatible model checks the format of a recording before it looks for an audio track, as
  the other recognition paths do.
- CLI: `mirabase sync` and `mount` upload a file over 16 MiB on a slow or flaky link. A part whose URL had expired after
  five minutes made the whole file `not synced`; now that part gets a new URL, once. URLs are requested for four parts
  at a time instead of 32. When a part arrived but its answer was lost, completing the upload was refused with
  `validation_error`; now the CLI takes the part's `etag` from `received`. An upload that expired or was aborted while the
  file waited is started again from its first part; before, the file was refused.
- SDKs (TypeScript, Python, Go): without a timeout of your own, a request that sends over 3.75 MB of a file is now given
  up after the time its size takes at 0.5 Mbit/s, 268 seconds for a 16 MiB part, instead of after 60 seconds. On a slow
  link each attempt was cut off and sent again from the start, so the upload never finished. Four parts are sent at
  once, so a file over 16 MiB needs about 2 Mbit/s in total. A smaller file goes to the service in one request, which
  has to arrive within the service's own limit, 180 seconds by default: 16 MiB needs about 0.75 Mbit/s. A connection
  that is dead is reported later than before. A timeout set on the client or the call is used as given.
- SDKs (TypeScript, Python, Go): when a part of a large upload arrived, its answer was lost and its URL then expired, the
  upload continues with the part's `etag` from `received`. Before, it failed with the 403.
- TypeScript and Python SDKs: `changes.watch` without a cursor no longer skips changes when the reply to its first long
  poll is lost. The retry sent no cursor either, which the service reads as "from now". The stream now takes its
  position with a first read that does not wait (one more request), and every long poll continues from that cursor. It
  still starts from now: earlier changes are not delivered.
- Engine: background maintenance across tenants no longer stops at one tenant. This is the clean-up of expired
  idempotency receipts and abandoned uploads, the retry of stuck index work, the periodic index reconciliation and
  re-embedding after a model change. Tenants that are not active are skipped. When one of the last three fails for a
  tenant, it goes on with the others and logs `projection.pending_requeue_failed`,
  `projection.reconcile_tenant_failed` or `reembed.tenant_failed`. If the vector index or the embedding provider does
  not answer at all, the run still ends with an error. A reconciliation with a failed tenant still counts as `failed`
  in `mirabase_projection_reconcile_runs_total`.
- Engine: one failing step of the hourly retention run no longer keeps the later ones from running. A single stored
  object that could not be deleted stopped the clean-up of released branch files behind it, and of finished jobs,
  webhook deliveries and dreaming records, every hour until it was fixed by hand. Each step and each branch or file now
  fails on its own, is logged under its own event (such as `branches.released_blobs_failed`) and is tried again by the
  next run. The log line `worker.provider_call_retention_error` no longer appears for these failures.
- The startup backfill of lineage for old entries (`MIRABASE_LEGACY_LINEAGE_BACKFILL`, on by default) no longer
  redoes the work for every version of a database that has nothing to backfill. At the first restart after files existed, it did the
  work again for each version and, after each one, read back everything done so far: minutes of database load for a few
  thousand files, and disproportionately more for a larger library. It now passes over versions whose lineage is
  recorded, and the cost of the others no longer grows. Several engine processes that start together no longer do the
  same work twice. A backfill that was under way continues from where it stopped.
- Framework integrations: an agent can read a file longer than 20,000 characters to its end. `mirabase_read_file`
  stopped there with no way to go on, and an agent that wrote the text back replaced the whole file with its beginning
  (the earlier version stayed in the history). The tool now takes `offset` and returns `next_offset`, and
  `mirabase_write_file` replaces such a file only when the agent has read all of it or wrote it itself. For a file read
  in parts, `etag` also says how much was shown; pass it to these tools as it is. In code that calls the SDK, use
  `version_id`.
- Framework integrations: `mirabase_write_file` saves `.json`, `.html` and `.csv` files with their own content type
  instead of `text/plain`.
- Agent tools for LangChain and Google ADK in Python, the Vercel AI SDK, and the OpenAI Agents SDK in both languages: a
  call with an argument the tool does not have, or without one it needs, no longer runs. The model gets
  `invalid_arguments` with the names to correct. Before, a `mirabase_write_file` call with `text` instead of `content`
  replaced the file with an empty one, and a search with `folder` instead of `path` covered the whole Space. The CrewAI
  tools fail with an error that names an unknown argument and send no request, instead of ignoring it (#441).
- `scripts/self-host.sh restore` no longer fills the disk with the empty parts of the vector index's files: a backup of a
  few megabytes could need several gigabytes. Older backups restore the same way. A restore, and `restore --undo`, now
  stops before it changes anything when there is clearly not enough free disk, and says how much it needs.
- Self-hosting on Kubernetes: `scripts/self-host-k8s.sh` could not back up a database set up as the guide says, because
  `pg_dump` refuses tables with row-level security to their owner. It now dumps with a role of its own, which you create
  once and name as `MIRABASE_BACKUP_DATABASE_URL` in the migration Secret (docs/self-hosting.md, "Database roles"), and
  checks that role before it stops the engine.
- Self-hosting on Kubernetes: `self-host-k8s.sh backup` could mark a backup `COMPLETE` although the database dump or the
  storage archive was cut off (when the connection to the pod broke on a cluster or proxy without WebSockets), or
  although a key of a Secret could not be read. It now fails in these cases. Backups made earlier are worth a check:
  `pg_restore --file=/dev/null database.dump` and `tar -tzf storage.tgz` read them to the end.
- Self-hosting on Kubernetes: `self-host-k8s.sh restore` never finished, with the engine stopped, when the dump held more
  than about 200 KB, which about ten files are enough for. It could also report success although the connection had
  broken and the database was unchanged. A default privilege or publication of the database administrator, or an owner
  role whose name has a capital letter, no longer makes it fail.
- Self-hosting on Kubernetes: `self-host-k8s.sh restore` could leave out tables without saying so, because the end of its
  list of objects was lost on the way into the pod; gave the engine more privileges on the restored tables than the
  migrations do, after which it refused to start; and failed on a storage volume whose root directory belongs to another
  user. A restore made with an earlier version may be incomplete: restore the same backup with this version into an empty
  database and compare the number of rows per table. CI now takes a backup and restores it on a cluster.
- `self-host-k8s.sh backup` and `restore`: for `sslmode=verify-full` the helper pod trusts the certificate authorities
  the engine trusts, the one in `NODE_EXTRA_CA_CERTS` included. The first-tenant command in the chart's install notes
  mounts `extraVolumes`, for the same reason.
- Alert rules: `MirabaseNoWorkers` also fires when the last process that reports the number of workers is gone, which
  includes a backup that keeps the engine stopped for more than five minutes. The rules that report a single event (a
  dead letter, storage drift, a failed cleanup) also fire for the first one after a start, when the counter did not
  exist before.
- `scripts/install.sh`: an engine that does not become healthy no longer blocks its own upgrade. The backup before the
  upgrade starts the installed release again; when that start failed, the installer said "the backup failed", although
  the backup was complete, and stopped, on every try. It now says what happened and goes on when this run made a
  complete backup, and still stops when a copy failed. The installer that came with 0.11.8 or earlier stays as it was:
  download the current one ([Upgrading](docs/self-hosting.md#upgrading)).
- `scripts/install.sh`: a `MIRABASE_VERSION` older than the installed release is refused, with the command that restores
  the backup made before the upgrade. It used to be installed as an "upgrade", on data the newer engine may have
  migrated. `MIRABASE_ALLOW_DOWNGRADE=yes` installs it all the same.
- `scripts/install.sh`: an upgrade no longer leaves `.self-host/`, the secrets of the one-machine stack, behind in
  `mirabase.previous-<version>` without a word when that stack was set up in the same directory. It stops before the
  backup, changes nothing and prints the commands that move that stack to a directory of its own.
- `scripts/install.sh`: an upgrade no longer reports the new version while the old engine goes on running. With a
  `MIRABASE_IMAGE` line in `.env`, such as the README's Docker Hub line, it replaced the files and named the new image,
  and Compose started the old one. It now stops before the backup when `MIRABASE_IMAGE` names another version, changes
  nothing and prints the line to change; with the line changed, it pulls and starts that image. Starting an install
  whose files and engine image differ says so. `MIRABASE_PORT` given to the installer also replaces another port in
  `.env`; before, the next start went back to the old one. The READMEs and the upgrade guide mention the line.
- All-in-one image: PostgreSQL is told to stop in time when the engine or the model server is slow or stuck. The stop
  waited for both without a limit, so on an overloaded machine `docker stop` could reach its 10 seconds first (exit
  code 137, and PostgreSQL crash recovery at the next start). The engine now gets its drain time plus 3 seconds, 5 in
  this image, and the model server no longer comes before PostgreSQL. A stop while the embedding model is being loaded
  for the first time no longer waits for that to finish. The smoke test stops a container whose engine is frozen.
- `models-check-cli.js` now prints usage for `--help` or `-h` and rejects unknown arguments before making any
  billable model calls.
- MCP installer, CLI (`mirabase connect`), docs and console: the setup matches the current clients. VS Code's default
  agent does not load a server that asks for its key, so its entry goes into `.mcp.json` or
  `~/.copilot/mcp-config.json` (VS Code 1.142 or newer), and an earlier one is moved there. Windsurf is now Devin
  Desktop, with its own file; `--host windsurf` still works, and a key that you wrote into that file by hand is kept.
  Codex's sign-in entry no longer sets `oauth_resource`, which made Mirabase Cloud refuse the sign-in; the installer
  removes that line from an earlier entry and keeps your other settings in it. `install --host deepseek-harness` takes
  a key instead of skipping the client. The steps for Cursor, Claude and ChatGPT name their current pages, and the
  console's steps for every client that signs in say to tick Write, without which an agent can search but not save.
- MCP installer and CLI (`mirabase connect`): Cursor's entry with an API key names `MIRABASE_AUTH`, a copy of
  `MIRABASE_API_KEY`; the docs and the example use `AGENT_AUTH`, a copy of `AGENT_KEY`. Cursor's Agents Window on macOS
  and Linux does not pass a variable to MCP servers when its name ends in `_KEY`, `_TOKEN` or `_SECRET`, so the server
  answered `401`. Both tools print the line that sets the copy. To update an earlier entry, run either one again, set
  `MIRABASE_AUTH`, and only then restart Cursor: without the variable, the server answers `401`. On Windows an earlier
  entry keeps working as it is; run again there, the tools rename the variable too, so set `MIRABASE_AUTH` as a user
  variable. A name that you give with `--key-env` is kept, with a warning. A `mirabase` entry in Cursor's file that does
  not look like one from these tools, such as one that starts a command, is no longer replaced. The local console
  (`mirabase web`) shows the tools' note above an entry to add by hand, and what the CLI would change in a Cursor entry
  that is already there.
- MCP installer: the comments above the next table in Codex's `config.toml` stay, and a `mirabase` table whose header
  has quotes or a comment is recognized. Before, those comments were deleted, and with such a header a second table of
  the same name was added, which is not valid TOML.
- CLI: `mirabase connect` TOML editing now recognizes `""""` and `''''` multiline string closers instead of
  mis-tracking bracket depth and appending a duplicate `[mcp_servers.mirabase]` table, and no longer appends the table
  inside a file that ends in an unclosed multiline string, array, or inline table, leaving such a file unchanged.
- MCP installer (`npx @mirabase/mcp`): `MIRABASE_API_URL` names the server when `--api-url` and `--url` are not given, as
  in the SDKs and the CLI. It was not read, so with a self-hosted key the entries pointed at Mirabase Cloud and
  `--auth key` checked the key there. `install` prints the address before it checks a key or writes anything. White
  space around the address is ignored, and an address that cannot be used is reported with the variable's name.
- CLI: `mirabase web` prints a link that opens the console once, and serves the console's pages to the browser that
  opened it. Reloading and more tabs work in that browser until the command stops or the browser is closed. For another
  browser, start the command again; the page says so when the link was used already. Opened under another name, such as
  `localhost`, the page names the address to use.
- Console: Agents lists a person's own API key as an agent once an agent has used it (the request log holds a request
  made with it over MCP), whatever the key is called; before, such a key was hidden unless its name had the form that
  the console gives to agent keys. The person's other keys are in the group API keys, because requests from an SDK, the
  CLI or another HTTP client do not show whether an agent sent them.
- Console: Agents names Codex, Cursor and the other clients it knows by product, not by the name they send over
  MCP (`codex-mcp-client`); shows an agent whose writes all wait for review as "Writes need review" when it can also
  propose memories, and on Mirabase Cloud too; and no longer counts an agent whose key expired as active.
- Console: Agents no longer shows a team member's key as "Writes need review": a person's key writes directly,
  whatever the write mode of that person's membership. If the team list cannot be read, no key is shown as reviewed; on
  Mirabase Cloud, neither is a key issued with another API key. An agent with a Space that could not be read is no
  longer called read-only or under review, and says "some Spaces not read". The page says that there are no agents only
  when every read succeeded; otherwise it names the part that failed and the reason. An agent under review says in its
  details that the files it creates are written directly. `claude-code-router` keeps its own name.
- Console: the Memory page counts and opens memories that are no longer in effect. "Rejected" always showed 0 and could
  not be selected, and "Replaced" left out the memories an edit of the source or a correction closed, because the page
  read only the list `GET /v2/memories` gives without a `status`. It now reads the superseded and rejected lists too. A
  count is exact once the lists it depends on are read to their end; before that it is a lower bound ("100+"). A list
  that cannot be read is an error with Retry in its place, not an empty list. A corrected memory names the one that
  replaced it where the API links the two.
- Console: a record opened by its link is changed in its own Space, also when another Space was in view.
- Console: a memory written as one is no longer counted as a file on Home and Files, once the file list is loaded in full.
- Console: Home, Files, Knowledge and Spaces show one number of files for a Space: the files its list shows, without
  system files (`.mirabase/` and other dot folders at the top). Some pages took the processing summary, which counts
  those too. A list that is not read to its end is shown as "300+".
- Console: a memory cited by an answer opens on the Memory page; its link led to Files.
- Console, on a phone: a memory cited by its own text wraps instead of making the page wider than the screen,
  and the next step of an empty page is under its text, which had half a line beside it.
- TypeScript and Python SDKs: `tree.snapshot()` and `usage()` stop with `pagination_cursor_repeated` when the server
  repeats a page cursor, instead of following it forever.
- Go SDK: `Pager.From(cursor)` now seeds the starting cursor in its visited-cursor set so a server repeating or
  cycling back to the starting cursor stops with `pagination_cursor_repeated` instead of fetching that page twice.
- CLI: tree, directory and branch listings (sync, mount, `ls`, `pull`, `branch`, `git`) stop with
  `pagination_cursor_repeated` when the server repeats a `next_cursor`, instead of looping forever.
- SDKs (TypeScript, Python, Go): an `agent` memory created without `space_id` now goes to the client's pinned or
  default Space, as a `project` memory does, instead of being sent with no Space. An `account` memory still carries
  none.
- TypeScript SDK: `Paginator.toArray()` and `take()` return `[]` without fetching for a `NaN` or below-1 limit, round
  a fractional limit down, and reject non-number limits (`take(undefined)`, strings, bigints) with `TypeError` instead
  of reading every page.
- Python SDK: `Paginator.to_list()` and `take()` return `[]` without fetching for a `NaN` or below-1 limit and round
  a fractional limit down, instead of reading extra items or every page.
- SDKs (TypeScript, Python, Go): the answer stream delivers a final event whose stream ends in a lone `\r` line ending
  (`...\r\r`). TypeScript and Python failed with "The answer stream ended before its final event.", Go with
  `stream_ended`.
- SDKs (TypeScript, Python, Go): `Retry-After` is read as seconds only when it is plain digits with an optional fraction
  (`5`, `1.5`). Malformed values such as `.5`, `5.`, `+5`, `-1`, `1.5.2` or `1,5`, and non-ASCII digits in Python, are
  ignored instead of being treated as a delay. In Go, `Inf`, `0x1p10` and `1_000` are ignored too, and values too large
  for `time.Duration` saturate to the largest duration instead of wrapping negative.
- CLI and Go SDK: a `Retry-After` above 60 s is no longer slept through by `pull` (the error is returned, as in the
  SDKs) or by the upload queue (it tries again after 60 to 90 s); JSON reads wait out `Retry-After`; numeric loopback
  shorthand such as `http://127.1` is sent to `127.0.0.1`, which the cgo-free release builds can reach.
- CLI: `Retry-After` parsing trims whitespace, accepts fractional seconds (`1.5`) and HTTP-date values, ignores
  negative or malformed values, and saturates overflowing durations.
- TypeScript SDK: multipart uploads now validate `part_size` and `part_number` bounds before slicing or looping and
  send the refreshed `required_headers` when re-signing an expired part URL after HTTP 403.
- Go SDK: `Files.Upload` now rejects negative sizes, nil readers, truncated sources, and out-of-range upload part
  numbers instead of panicking on slice allocation, and sends the refreshed `required_headers` when re-signing an
  expired part URL after HTTP 403.
- Python SDK: `files.write()` and `files.edit()` with `wait_seconds` now preserve `RequestOptions.on_response`,
  `FileStat` treats non-numeric `Content-Length` headers as `None` instead of raising `ValueError`, `occurred_at`
  rejects datetimes whose `utcoffset()` is `None`, and multipart uploads validate `part_size` and part numbers and
  use refreshed `required_headers` after HTTP 403.
- Python SDK: when a part of a large upload gets no answer, the error says why, for example that it timed out. It said
  `Uploading a part failed with 0.`
- TypeScript SDK: `verifyWebhookSignature` now rejects more than one `t=`, trailing data after a timestamp or signature,
  and a `NaN` or infinite `toleranceSeconds` or a `NaN` `nowSeconds`, matching Go and the engine;
  `verifyStandardWebhook` applies the same trailing-token and freshness guards and rejects an empty `webhook-id`,
  matching the Standard Webhooks reference libraries.
- Python SDK: `verify_webhook_signature` now rejects duplicate `t=` timestamps, `verify_standard_webhook` rejects an
  empty `webhook-id`, and both reject boolean or non-finite `tolerance_seconds` and boolean or `NaN` values for
  `now_seconds`.
- Webhooks: added shared test vectors under `sdk/test-vectors/webhooks/` across the TypeScript, Python and Go SDKs and the engine. TypeScript now rejects `U+FEFF` padding, headers over 1024 characters, leading-zero timestamps, and unpadded or whitespace-containing Standard Webhooks secrets; Python now rejects bare `t` tokens, `U+0085` padding, headers over 1024 characters, and leading-zero timestamps; the engine now rejects `U+FEFF` padding and whitespace around `=`.
- Go SDK: a base URL that ends in a bare `#` is refused, like other fragments, and so is one whose host is a link-local
  IPv6 address with a zone ID, such as `http://[fe80::1%25en0]`, as the Python and TypeScript SDKs already do.
- TypeScript SDK: the base URL refuses `[::ffff:0.0.0.0]` and a bare trailing `?` or `#`.
- Python SDK: lowercase `Idempotency-Key` or `Content-Type` headers are no longer sent twice, and `error_from_body`
  tolerates a non-mapping `remediation` field.
- Python SDK: `as_of`, `reference_time`, `since` and `until` accept an aware `datetime` in their type hints, as they
  already did at run time, so type checkers no longer reject the documented use.
- Python SDK: the generated low-level methods now type `format: date-time` parameters as `str | datetime | None`, so
  `mypy src/mirabase` no longer reports `expected "str | None"` at the hand-written wrappers (#291).
- Python SDK: `AsyncMirabase.remember`, `recall`, `forget` and `whoami` take the same typed parameters and return the
  same types as their `Mirabase` twins, so async callers get the same autocompletion and type checking.
- Go SDK: `Space` has the fields `extraction` and `require_if_match_for_agents`.
- Go SDK: the list of date-time request fields now matches the specification and the TypeScript and Python SDKs (no
  change to requests sent today).
- CLI: `.mirabaseignore` bracket classes such as `[!x]`, and POSIX classes (`[[:punct:]]`, `[![:digit:]]`) no longer
  match `/` or split on inner `]`, unknown `[:name:]` classes drop the rule as in git, a leading `]` or escaped `\]`
  in a class is a literal `]` instead of dropping or breaking the rule, and trailing-slash directory paths are
  normalized consistently.
- CLI: a rule in `.mirabaseignore` with a letter outside ASCII, such as `日记/` or `Tagebücher/`, matched nothing, so
  `mirabase sync` and `mirabase mount` uploaded what it should keep on the machine. The same happened to the first
  rule after a byte order mark, to a rule that differs from the name in upper and lower case or in the Unicode form of
  an accent, to a character after a backslash (`\*`, `\[`), and to every rule after a line of more than 64 KiB. All of
  them match now. A rule in ASCII leaves out at least what version 0.11.8 left out, with one exception: `[!x]` no
  longer matches a `/`, as in Git, so `a[!x]b` does not leave out `a/b`. A rule with `!` still counts upper and lower case,
  and one with a letter outside ASCII, such as `!日记.md`, now works. A conflict copy of a file that is left out is left
  out too. **A new version does not remove what was uploaded before: look for it in the Space, and delete it there.**
  `sync --once` now names what your rules left out and what the server still has of it.
- CLI: rules that come from the server with the first sync of a folder now hold for the files that are already in it.
- CLI: rules that you save in a synced folder now also hold for uploads that still wait, such as after a lost
  connection. `mirabase drain` without a running `mirabase sync` therefore syncs the folder once when uploads wait,
  and also downloads what changed in the Space. When the folder is not there, it sends nothing and ends with 1;
  `mirabase drain <dir> --ack` forgets the uploads if the folder or its branch is gone for good. `mirabase mount` does
  not start for a folder while uploads of `sync` wait, and the other way round.
- CLI: a file that a rule left out, and that was then deleted in the Space, stays in the folder, also when the rule is
  removed later, and when the rule and the deletion reach a second computer in the same sync. `mirabase sync` deleted it
  there. When the rule is removed, such a file counts as new: it is uploaded, and when the Space has another text of it,
  both are kept.
- CLI: when a program changes a file each time `mirabase sync` has read it, so that sync cannot tell whether its content
  may still be uploaded, `sync --once` tries a few times, then names the file as not synced and ends with 1. The other
  files are synced, and while `sync` watches it tries again after a pause. Content that a program writes into a file
  after moving it to a place that the rules leave out is no longer uploaded when `sync` reads the file at that moment.
- CLI: a mount follows `.mirabaseignore` also when a program saves it by moving a new file over it, as `sed -i` and many
  editors do. It went on with the old rules until the next start. A save that it cannot read no longer clears the rules
  first.
- CLI: in a mount, a folder that you rename to a name that the rules leave out takes along what they leave out in it, such
  as `.env` and `.git`. That stayed behind where the mount did not show it, and `mv site site-old.tmp` followed by
  `mv site-new.tmp site` could then lose the old `.env`. As in other file systems, a rename no longer replaces a folder
  that is not empty, also when the rules leave out all that it holds, and one that fails leaves everything where it was.
  A new folder that you renamed so before its files were uploaded came back in the Space; now it does not. The same
  happened to a folder in a folder that was renamed before its upload.
- CLI: a file that you deleted, or moved to a name that the rules leave out, stayed in the Space and could come back in the
  mount when its first upload was under way at that moment, or the answer to it was lost, and in the first case it had
  been saved again meanwhile. The deletion is now sent.
- CLI: in a mount, a folder that the rules leave out can hold two names that the server treats as the same, such as
  `A.md` and `a.md`. Renaming that folder to a name that the rules do not leave out lost one of the two files. Now the
  rename fails, nothing moves, and the log names both.
- CLI: a deletion that the server refused no longer makes every later `mirabase sync --once` end with 1. The run that is
  refused names it; the next one brings the file back, says so, and goes on. Before, only `mirabase drain --ack` cleared
  it.
- CLI: a first `mirabase sync` that fails before it has a branch, followed by `mirabase drain`, no longer makes every
  later `sync --once` of that folder end with 2 (`invalid_cursor`).
- CLI: `mirabase sync` waits when the server answers a download with 429 or 503 and says when to come back. On a new
  branch it downloaded every file again to compare it, and with a few thousand files that ended with `429 rate_limited`
  and files named as not synced, on each run. It now reads each file once after its upload, and then only those that
  changed.
- CLI: `mirabase sync <dir>` with a `<dir>` that is a symbolic link to a folder now syncs that folder. It uploaded
  no file from it and ended with 0.
- CLI: the summary of `mirabase sync --once` no longer counts files as uploaded or deleted that still wait because the
  run was blocked, for example by a key that is not valid.
- CLI: `MIRABASE_API_URL` refuses query strings, fragments, link-local and unspecified addresses, and treats numeric
  IPv4 forms (`134744072`, `127.1`) as the addresses they are.
- CLI: `mirabase git save` on an unchanged detached `HEAD` whose commit is not on any ref no longer uploads the history again; only new commits are bundled (#322).
- CLI: `mirabase pull` interrupted with Ctrl-C no longer crashes with `concurrent map writes`; files it had not reached
  are counted as failed and keep their manifest entries.
- CLI: `branch` and `git` check the whole command line before reading `MIRABASE_API_KEY`, so a command line that cannot run exits with 2 even without a key; `branch`, `git` and `drain` refuse extra operands, `branch merge` checks `--on-conflict` on the client (an empty value, which the server took as `abort`, is now refused), `unmount --help` and `-h` print its usage, and `ls` with two paths names the extra path.
- CLI: `ls`, `mount`, `unmount`, `branch` and `git` now exit with 2 when the command line cannot be run as
  written (a missing argument or `--space`, an unknown `git` subcommand), as `cat` already did, instead of 1;
  server and environment errors still exit with 1.
- CLI: `mirabase branch` now reports an unknown subcommand before checking required Space configuration, instead of misleadingly reporting that `--space` is required.
- CLI: an error from a response that carries no request id, such as a proxy's plain-text error page, no longer ends
  in an empty `(request )`. The CLI trims white space around `MIRABASE_API_KEY` and `MIRABASE_API_URL`, as the Go SDK
  does, so a key or address pasted with a trailing line break works, `drain` included.
- `@mirabase/migrate`: rows of two users with the same id are each imported. Before, only one of them was, and the other
  was counted as a differing copy; if the exports were imported one after the other with one log, the second user's row
  replaced the first user's memory. The same holds for conversations with one session id in two users' files. Run an
  earlier import again with the same log to write what was missing: rows already imported are passed over. The log now
  also keeps the user each item was filed under.
- `@mirabase/migrate`: changed items include the previous recorded content digest in their Idempotency-Key, so an
  import, edit and revert within the server's 24-hour window no longer replays the original import response.
- `@mirabase/migrate`: `undo` forgets each memory and moves each Entry to the trash once, and counts each once, even
  when several records of the state file name it. A memory this import made that a later run found already there is
  no longer also counted as kept. `undoPlan()` now returns each memory and Entry once and counts `preexisting` per
  memory, not per record; a caller that carries out the plan itself should mark as undone every record that names the
  same id, as `undoImport()` does.
- `@mirabase/migrate`: importing `.`, `./` or `..` now uses the folder's real name (not `unnamed`) and writes the default state file beside the folder, so `.` and the full path share one log; a log an earlier run wrote inside the folder is still found. The first run after upgrading imports such a folder once more under its real name, and for sources that name a session or owner after the folder (such as `letta`) that includes its conversations; run `mirabase-migrate undo` on the old log first to avoid a second copy.
- `@mirabase/migrate`: more notes that hold a credential are held back: keys of Stripe, GitLab, npm, Hugging Face and
  PyPI, `AIza` and `ASIA` keys, Telegram, xAI and Google tokens, passwords in web and database addresses, passwords named
  in Chinese or as part of a longer name (`DB_PASSWORD`, `client_secret`), recovery codes, PINs and
  logins. A sentence such as "Password: reset page moved" is no longer taken for one.
- `@mirabase/migrate`: the same words filed under two projects of one export are planned for each of them, no longer
  for the first one only.
- `@mirabase/migrate`: MemOS general-backend `{ id, vector, payload }` rows without a `memory_type` now become `decision` memories unless `preference_type`/`preference` is set or the row came from a preference collection, deleted rows are counted separately from archived rows (`deleted`), and a plan note reports when `vector`, `embedding`, `history` or `sources` fields were left behind.
- `mirabase-migrate` refuses options the chosen command does not read (`--space-prefix` without `--space-per-user`, `--out` or `--source-url` on an import, and flags `undo` and `pull` ignore) with exit 2, instead of ignoring them.
- `@mirabase/langgraph`: `examples/memory-graph.ts` failed at once with `ERR_MODULE_NOT_FOUND`, because it imported
  `../src/index.js` and Node's type stripping does not map `.js` to `.ts`. It now imports `@mirabase/langgraph`, the
  built package, as the Vercel AI example does.
- Example `sandcastle-memory`: `pnpm e2e` failed every time, because the second run started before the engine returned the
  preference that the first one pinned. The demo now waits for it, for up to 15 seconds.
- API document, `/llms.txt`, and the README files and comments of the SDKs: they said that reads go on for an account
  with no tokens left or blocked by a debt (Mirabase Cloud only). Searches and context requests get 402
  `balance_insufficient` as well; what goes on is listing, reading, downloading, exporting and deleting stored data.
- API document and `/llms.txt`: context feedback and table aggregates are named among the calls that are refused when no
  tokens are left. `/llms.txt` also says which background work waits for tokens (processing of stored content) and which
  ends as `failed` (imports, background copies and merges, memory dreams).
- API document: search, context, answer, context feedback, the list of knowledge items (with `query`) and the table
  aggregate list the 402 they answer on a deployment that sells prepaid tokens. Operations that never answer 402 no
  longer list it: those that only delete or export stored data, cancel a job or an upload, or manage keys, principals,
  members, webhooks or billing alerts. The description of every 402 names the possible codes and says when a retry
  helps; before, it read "Client error". In TypeScript, the exported types `operations` and `paths` gain and lose
  `responses[402]` in the same places.
- Documentation: memory dreaming proposes merges and corrections only with its model-judged stage, which is off by
  default, and never compares memories written with `POST /v2/memories`. The API and configuration pages, the
  glossary and the AWS template said that dreaming itself proposes them.
- The documentation said a file over 64 KiB is found by its first 64 KiB before it is indexed. It is not found until then.
- The link to the API page in the README of `@mirabase/sdk` and of `mirabase` on PyPI was relative to this repository and
  led nowhere from the registry pages.
- The README of `@mirabase/cli` describes the console that `mirabase web` opens, and says that `sync` pushes to a branch.
- Docs: verifying a release image on ghcr.io with cosign 3 needs `--new-bundle-format=false`; the self-hosting guide and the release notes now say so.

### Security

- TypeScript and Python SDKs: an `Authorization` header given to one call can no longer replace the client's own API
  key, or be sent next to it. That is the per-request `headers` option and an operation's input headers (`mb.raw.*({
  headers })` in TypeScript, `client.http.send(headers=...)` in Python), in any case, with surrounding white space, and
  in Python as bytes, such as `b"Authorization"`. The header is ignored, not rejected: code that used it to act with
  another key must create a second client with that key.
- Engine: every request to forget in a Space is applied when text is read, however many there are: in search, context
  packs, answers, a conversation's text and the MCP tools. Applying them no longer takes a database statement of its own
  for each request.
- When a request to forget hides something in a conversation, `GET /v2/entries/{entry_id}/content-url` answers 409
  `content_url_unavailable` for it. Read it with `view=raw` or `view=text`, which return its text, masked. Other
  conversations of the Space keep their URL.
- Engine: a public knowledge repository (`/mcp/@{owner}/{slug}`, off by default) serves only published files of its
  Space: files with a path outside every `.mirabase` folder. Its hits and context items carry no `memory`. A text or web
  page ingested without a path is not found there: to publish it, write it as a file. No key and no setting has to
  change. Give each repository a Space of its own;
  [docs/security-model.md](docs/security-model.md#public-knowledge-repositories) lists what is served and what is not.
- Engine: pinning a memory follows one rule whichever request does it. The owner of the Space and the agent that wrote
  the memory can pin it, anyone else gets `403 forbidden`, and the audit log records it as `memory.update`.
- Engine: a document that needs too much memory to parse is now stopped on its own, in all but rare cases, and other
  jobs go on. It fails with `document_too_large` and is not retried. The buffers of a parse may hold half of
  `MIRABASE_EXTRACTION_MEMORY_MB` (half is 512 MiB by default) plus three times the file's size: if you lowered that
  setting and a large document that parsed before now fails this way, raise it.
- Engine: `redact_secrets`, saving a web page and reading the internal links of a document need less time on very long
  text.
- Engine: changing a webhook's `url` or `ops`, or sending `reset_cursor`, needs `knowledge:read` besides
  `knowledge:manage`, as creating a webhook does. Other keys get 403.
- Console: a request copied from a table keeps every character of a column name as text when you paste it into a
  terminal.
- Engine: rendering a PDF page for OCR has a limit. A page of more than 100 million pixels at 144 dpi (about 1.76 × 1.76
  m) is rendered at a lower resolution; other pages are rendered as before. Both built-in OCR commands do this. It needs
  `pdfinfo`, which comes with poppler-utils like `pdftoppm`.
- CLI: the API key goes only to the scheme, host and port of `MIRABASE_API_URL`, also after a redirect.
- CLI: `sync` and `pull` write only inside the folder you give them, never through a symbolic link in it, and skip
  paths from the server that lead out of it. When `sync` first runs in a folder of an older version, it names each
  link through which that version may have written files; look there for files that you do not know. A mount no
  longer reads, writes or deletes files through a link among the files that your rules leave out.
- CLI: changed rules in the Space no longer make `mirabase sync` upload what the rules in your folder leave out. If you
  share a Space, check it for files that your rules name, and delete them there.
- CLI: when you move a folder that your rules leave out to another name in a mount, the files in it that are left out
  under the new name as well, such as `.env` and `.git`, stay on your machine. They were uploaded. If you have moved such
  a folder in a mount, look for them in the Space, and delete them there.
- CLI: `.git` is not written from a Space into your folder, whatever the rules say.
- CLI: `mirabase git save` leaves out `.env`, files such as `.env.local` and files that `.gitignore` ignores whenever
  they are outside the index, also after `git rm --cached`. The `.env` rule now ignores case (`.ENV`).
  `--include-ignored` still saves these files, and files in the index are saved as before. A file added with
  `git add -f` despite `.gitignore` and not yet committed now restores and verifies too. Checkpoints made before the
  upgrade can still hold such files.
- CLI: `mirabase git save` does not go through a symlinked folder. The folder's old paths are saved as deleted, as Git
  sees them, and `mirabase git restore` puts the symlink in the folder's place.
- CLI: `mirabase git save` leaves out Git stashes, with or without `--include-ignored`, and logs it: a stash can hold an
  untracked `.env`. A restore of a new checkpoint therefore has no stashes; stashes in earlier checkpoints stay there and
  still restore. The bundle also no longer takes commits that only the detached `HEAD` of another linked worktree holds.
- CLI: `mirabase git restore` applies the saved changes only inside the working tree, never in `.git`, and does not go
  through a symlinked folder. `mirabase git save` skips paths with a `.git` segment, in any case, to match.
- CLI: `mirabase drain` and `mirabase connect` check the server's address by the same rule as the other commands, `drain`
  also when it is the one saved with the workspace. They refuse plain http to a public host, a link-local address, and a
  query or a fragment.
- Webhook verification in the TypeScript and Python SDKs and the engine's reference verifier rejects every delivery when
  the secret is empty, so check that your receiver has its secret set. In TypeScript the verifiers return `false`
  instead of throwing. Standard Webhooks secrets that decode to no bytes, such as a bare `whsec_`, are rejected too.
- `scripts/install.sh` passes the root key to curl on standard input, not as an argument, when it issues a key for the
  coding agent.
- The engine and all-in-one images run Node.js 24.24.0 (they ran 24.19.0). This brings in the Node.js security releases
  24.22.1, 24.22.3 and 24.24.0, mostly fixes in TLS, HTTP and HTTP/2. The images stay on Alpine 3.23. They no longer
  carry npm, corepack and yarn in a lower layer: only the node binary and its entry point are taken from the Node image.
  An image built `FROM` the engine image therefore no longer finds Node's C headers, the `NODE_VERSION` and
  `YARN_VERSION` variables, or the `nodejs` command that the amd64 image had.
  Pull the new image to get this: no setting changes and no data is migrated for it.
- Engine: `@hono/node-server` is 2.1.13, which fixes GHSA-9p9w-j23h-x3px and GHSA-2qhq-466j-6xf6. Both matter most
  behind a reverse proxy that allows or blocks requests by path. A request with a malformed `Host` header, or with a
  percent-encoded dot segment in its path, now gets a 400.
- Engine: `hono` is 4.13.28. It fixes GHSA-mw99-gmf7-9h45, which concerned signed downloads from the local object store,
  and GHSA-4g8q-x826-x59j, which did not affect the engine.
- The engine and all-in-one images carry `domutils` 4.1.2 (they carried 3.2.2 and 4.0.2), which fixes CVE-2026-145164,
  CVE-2026-145165 and four advisories of moderate severity. The engine does not call the affected functions: it reads
  pages with `linkedom`, which uses only the parser of `htmlparser2` and has its own DOM functions.
- CLI: built with Go 1.27.5 (it was 1.27.3), which has the security fixes of Go 1.27.4 and 1.27.5. Four of them are in
  code that the CLI uses: two in the HTTP client, one in the local server of `mirabase web` and one in reading JSON.
  Building the CLI from source now needs Go 1.27.5.
- The arm64 images install busybox, busybox-binsh and ssl_client 1.37.0-r34, sqlite-libs 3.54.1-r1 and cups-libs
  2.4.21-r0, now that Alpine v3.23 publishes them for aarch64, and the temporary arm64 scan exception for their older
  revisions is removed: both platforms are scanned with no exception.
- Logs, startup errors and CLI logs also mask `mb_test_`, `mbat_` and `mbrt_` tokens, and so does the masking of
  credentials in stored text and answers.
- Examples `mcp-setup` and `quickstart.sh`: the smoke test and the script send the key only to an https address or to
  plain http on `localhost`, `127.0.0.0/8` or `[::1]`, and the smoke test follows no redirect with it.

## [0.11.8] - 2026-12-19

This release adds sources to `@mirabase/migrate` and puts the console in three languages. `npx @mirabase/migrate`
imports from Mem0 (Platform and self-hosted), Zep, Graphiti, Letta, Hindsight, MemOS, LangGraph and LangMem,
Supermemory, Cognee, ChatGPT and Claude exports, and a documented JSON Lines format; it names the source it detected,
writes nothing twice when run again, and `undo` takes an import back. `mirabase-migrate pull mem0` saves a Mem0
Platform memory list to a file. The console is in English, 中文 and Español, with a language menu.

### Breaking changes

None.

### Migrations

None. No migration was added since 0.11.7; an installation on 0.11.6 or 0.11.7 upgrades with a rolling upgrade. From
0.11.4, the upgrade runs the migrations of 0.11.5 and is stop-the-world, as the 0.11.6 entry describes.

### Added

- Console: English, 中文 and Español. A language menu (the globe in the top bar and on the sign-in, terms, consent and
  invite pages; also in the command palette) names each language in its own language. `?lang=en|zh|es`, then the
  stored choice, then the browser language decide which one opens, and `<html lang>` follows. Numbers and dates follow
  the language. Chinese and Spanish load only when chosen (`src/locales/zh.json`, `src/locales/es.json`); while a file
  loads, or if it fails, each string falls back to English. With English alone on the first screen, its script goes
  from 186.4 kB to 151.0 kB gzipped. `apps/developer-console/src/locales/README.md` explains how to fix a translation
  or add a language, and a test keeps the three in step (same keys, matching placeholders and plural forms).
- `@mirabase/migrate` detects the source of an export: `npx @mirabase/migrate <export>` names the format it found
  (`Detected: Mem0 memory list.`) and points at the right command when a named source does not fit.
- `@mirabase/migrate` reads more sources: Graphiti (Cypher dumps of episodes and facts), ChatGPT and Claude data
  exports, LangGraph and LangMem store rows, MemOS memory dumps and saved MemOS Cloud responses, Supermemory list
  responses, Cognee migration exports (Open Memory Protocol and COGX), and a documented `generic` JSON Lines format
  for any other system.
- `@mirabase/migrate` reads folders, ZIP archives and large files: Letta memory folders (`letta memory export`) and
  Cloud backups, ChatGPT and Claude export archives, Hindsight sessions and page bundles, Mem0 vector-store dumps
  (Qdrant, pgvector), Zep v4 pages, and JSON arrays over 64 MiB, which are read one element at a time. Globs are
  expanded by the command itself, so they work in PowerShell.
- `@mirabase/migrate` carries provenance metadata (`imported_from`, `source_id`, `source_owner`,
  `source_categories`, `source_session`, `source_created_at` and more) and original times onto memories, texts,
  conversations and files, so `GET /v2/entries?metadata={"imported_from":"mem0"}` lists an import.
- `@mirabase/migrate` shows progress, a summary that accounts for every record read, and reads a sample of the
  written memories and Entries back from Mirabase. New options: `--owner`, `--name`, `--include-history`,
  `--owner-from-tag`, `--show`, `--version`, `--no-provenance`, `--no-verify`, `--yes`; `--flag=value` works. In a
  terminal the plan asks before importing.
- `mirabase-migrate pull mem0`: a separate, read-only command that saves the full Mem0 Platform memory list (every
  user, agent, app and run, every page) to a file with your own key from `MEM0_API_KEY`. Import itself still never
  contacts the other service.
- `mirabase-migrate undo --state <file>`: forgets the memories an import created (restorable) and moves the Entries
  it created to the trash; memories that existed before the import are left in place.

### Changed

- `@mirabase/migrate`: the state file is now an append-only log, written after every item and tied to the API and
  placement it was written for; importing into another destination with the same log is refused. State files of
  0.11.7 are upgraded in place, and a `.v1.bak` copy is kept.
- `@mirabase/migrate`: running an import again adds only new messages to a conversation that grew and corrects a
  memory edited in the source in place (one with an id in the source), instead of writing it a second time. Rows without an id are recognised by
  their content, so reordering an export writes nothing new.
- `@mirabase/migrate`: Letta agents are named after the agent instead of the renumbered `agent-0`, and filed as
  their own owner.
- `@mirabase/migrate`: of two copies of an item with different content (an older and a newer export), the one the
  source changed last is kept, whatever order the files are named in. Files whose names become the same path once
  made safe, or differ only in case, each get a path of their own instead of overwriting each other.
- `@mirabase/migrate`: Zep pages of one thread saved in several files become one conversation, and rows that name
  their user, thread or graph only by uuid (v4) are filed under their owner.
- `@mirabase/migrate`: memories and files that look like a credential are not sent unless `--no-redact-secrets` is
  passed; the plan lists them.
- `@mirabase/migrate`: a rate limit is waited out and the same item retried; a used-up quota, a lost connection and
  five items in a row failing the same way stop the run instead of failing every remaining item. Every target
  Space is resolved before the first write.
- Console: the agent prompts run the installer of 0.11.7, `npx -y @mirabase/mcp@0.11.7 install` (it was 0.11.5).

### Fixed

- `@mirabase/migrate`: two Letta agents exported with the same renumbered id shared one conversation.
- `@mirabase/migrate`: importing the same export into a second destination skipped every item as already imported.
- `@mirabase/migrate`: a conversation that grew was sent again in full.
- `@mirabase/migrate`: Letta user messages whose text was JSON were dropped.
- `@mirabase/migrate`: a Zep list that mixed messages, facts and other records was refused or read as memories.
- `@mirabase/migrate`: Zep v4 pages (`items`, `next_cursor`) were refused.
- `@mirabase/migrate`: Mem0 export-job files and raw vector-store rows were read as empty.
- `@mirabase/migrate`: ZIP entries named with Windows separators were refused.
- `@mirabase/migrate`: counts of one were worded as plurals ("1 items").
- `@mirabase/migrate`: errors were printed as text under `--json`; they are now `{"error":{"message":…}}`.
- `@mirabase/migrate`: a glob such as `*.json` run again picked up the import's own log as an export. The log is now
  `<first input>.mirabase-import.state` (an existing `.mirabase-import.json` log is still used), and logs among the
  inputs are passed over.
- The TypeScript and Python SDKs refuse an empty path parameter with `missing_path_parameter` before sending a request,
  as the Go SDK already does. `mb.jobs.get("")` used to call `/v2/jobs/` instead of failing.

## [0.11.7] - 2026-12-19

This release publishes the packages that 0.11.6 could not, with the code of 0.11.6 and the two fixes below: the CLI
on npm (`@mirabase/cli` and its four platform packages), `@mirabase/mcp`, `@mirabase/migrate`, the JavaScript
integrations (`@mirabase/langchain`, `@mirabase/langgraph`, `@mirabase/mastra`, `@mirabase/openai-agents`,
`@mirabase/vercel-ai`) and the Python integrations (`mirabase-langchain`, `mirabase-langgraph`, `mirabase-llamaindex`,
`mirabase-openai-agents`, `mirabase-crewai`). Their newest version before this release is 0.11.5.

- The CLI's npm packages: the release's scan for build-machine paths refused every CLI binary of 0.11.6.
- The integrations, `@mirabase/mcp` and `@mirabase/migrate`: the release's install-and-import check failed on
  `mirabase-crewai`, which did not declare jinja2, and these packages are published only after that check passes.

### Breaking changes

None.

### Migrations

None. No migration was added since 0.11.6; an installation on 0.11.6 upgrades with a rolling upgrade. From 0.11.4,
the upgrade runs the migrations of 0.11.5 and is stop-the-world, as the 0.11.6 entry describes.

### Fixed

- `mirabase-crewai` declares `jinja2>=3.1.4,<4`. `import crewai` imports it, but CrewAI 1.15.53 no longer installs it
  (it came with instructor, which that release made optional), so `pip install mirabase-crewai` with CrewAI 1.15.53
  failed on import with `No module named 'jinja2'`. The release's install-and-import check also prints the versions
  pip chose for each package's dependencies.
- The CLI's npm packages build again: the console the CLI embeds since 0.11.6 carries the Office preview's
  WebAssembly parsers, which name their publisher's build directories (`/home/runner/.cargo/registry/…`) in their
  panic messages, and the release's scan for build-machine paths refused every binary. `scripts/build-console.mjs`
  rewrites those home directories to `~` in the modules' data, keeping their size, and fails on any file of the bundle
  that still names one. CI builds the npm packages for every platform with `--strict` on each change, as the release
  does.

## [0.11.6] - 2026-12-19

This release ships the engine and all-in-one images that 0.11.5 could not publish, with the code of 0.11.5 and the
changes below: context reranking runs under one time budget, the console previews Office files and tables beside the
file card and loads faster, `remember` in the SDKs can wait until search finds what it stored, the SDKs accept a base
URL that ends in `/v2`, and a release publishes no package before its engine image.

### Breaking changes

None.

### Migrations

None. 0.11.5 published no engine image, so an installation that runs the published images upgrades from 0.11.4 to
this release and runs the migrations of 0.11.5 (core 15 to 20): that upgrade is stop-the-world, as the 0.11.5 entry
describes (core migration 20 `memory-change-events` is not backward compatible). From a 0.11.5 build, a rolling
upgrade works.

### Added

- Hosted seam (`hosted-seam/ports.ts`, `cloud-api/hosted-extension.ts`): hooks for usage metering that a billing
  extension can install. They do nothing in the open build, where no port is installed; with
  `MIRABASE_DEVELOPER_BILLING` off the engine counts nothing and runs no extra statement.
  - `billing.recordIndexedText`: when prepaid tokens are on, the index stage tells the port, inside the commit that
    puts a version's chunks in the index, how many text tokens the version has (context tokenizer) and how many of them
    were carried over from vectors already in the index (other versions of the same entry, or originals with
    identical bytes), as an `IndexedTextRecord` with a `CarriedIndexText`. A throw rolls the commit back and the job
    is retried.
  - `RequestBilling.requireSpendable()`: refuses a request with 402 `balance_insufficient` before billable work when
    the account has nothing to spend. A knowledge search with a query calls it after validating the request (a
    malformed one is still 422) and before embedding the query.
  - `HostedExtension.llmsTxtBilling`: the extension that installs the billing routes can supply its own `/llms.txt`
    section on prepaid tokens in place of the generic one.
  - `useHostedPortsForTest(ports)`: swaps the installed ports for one test and returns the function that restores
    them.
- Console file card: it stays beside the file preview (on screens 1200px and wider; a Details button in the preview
  shows or hides it), and its version list switches the preview's version in place. Each version names who wrote it: the
  connection's name from `GET /v2/entries/{id}/versions` (`written_by`, where the engine records it), else the key's name
  the dossier gives an admin, with the client and its version for an admin; otherwise "Writer not shown". No model is
  shown, since the engine does not record one. The card also shows the file's summary, source type, creation time and
  the reader's role, counts the memories distilled from the file by asking for them by file
  (`GET /v2/memories?entry_id=`, "N+" when there are more), says how processing of the current version ended where
  the Status row does not (nothing to search in it, or set aside), and says why no facts were taken from it. Its Copy
  link button copies the address that opens the file's card.
- Console file preview: Word, PowerPoint and Excel files (`.docx`, `.pptx`, `.xlsx`, up to 50 MiB) are drawn in the
  browser from their original, with page, slide or sheet navigation and zoom, by `@silurus/ooxml` 0.86.0 (MIT), loaded
  only when such a file is opened; where one cannot be drawn, or its parser does not answer within 30 seconds, its
  extracted text is shown. CSV and TSV files show as a table (the first 2,000 rows and 200 columns, 200,000 cells at
  most, and it says what was left out; over 1 MiB, the engine's `view=table`), with their source a click away, and a
  spreadsheet's cells are offered as text. A picture's "Recognized text" now reads `view=recognized`, falling back to
  the extracted text.
- `MIRABASE_CONTEXT_RERANK_BUDGET_MS`: one deadline for the rerank calls of a `POST /v2/retrieval/context` request
  (the whole-task pass and each clause or planned-need pass). It starts with the first call; calls still running when
  it passes are cancelled. The whole-task pass then packs in fused order and the response has `partial: true`; a
  clause or need pass without scores is dropped, as after any rerank failure; `route.rules_fired` has
  `rerank:budget_exceeded` (`coverage:rerank:budget_exceeded` for the `deep` coverage round). Unset, it is 800 ms at
  `standard` and twice that at `deep` with Jina or DashScope as the primary reranker, and no limit with a self-hosted or
  plugin reranker; `off` turns it off. `answer` is not limited.
  With a fallback reranker, a `MIRABASE_RERANK_FAILOVER_AFTER_MS` at or above the budget is reported at startup
  (`rerank.failover_after_context_budget`), because context requests would give up before the fallback answers.
  Under the budget a reranker that ignores its cancellation signal is also cut off. The console names both rules in
  plain words.
- Metrics `mirabase_context_rerank_rounds_total` (by whether the budget cut the round short) and
  `mirabase_context_rerank_candidates` (texts sent per rerank call), and the request phase `context.planner` (time spent
  waiting for the context planner).
- `remember` in the TypeScript and Python SDKs takes `waitSeconds` (`wait_seconds`): it holds the call until search
  finds what was stored, so the quick start's `recall` right after it returns the new memory. For one sentence the SDK
  polls the memory's processing (a memory is found once it is indexed, usually a few seconds after the write);
  for messages it is the service's `Prefer: wait`, rounded up to whole seconds and capped at 10. The write is
  committed either way; a sentence's result has `searchable`, false when the time ran out. Without the option nothing changes. The SDK quick starts use it.
- Console: the Spaces table shows how many files each Space holds and how much it stores; a figure that cannot be
  read is a dash, never zero.
- Console: a sentence in English and Chinese for every error code it can receive (uploads, folders, proposals,
  memories, answers, token limits, sign-in), each with the next step. A test compares the engine's error codes with
  the console's sentences, so a new code needs a sentence or a reason why the console cannot receive it.

### Changed

- Hosted seam: `billing.assertStorageGrowthCovered(tx, tenant, addedBytes)` receives the bytes the write added instead
  of the account's limits, so the port decides from the growth itself. It is called only on a metered plan, only when
  the write added bytes, and inside the write: a refusal rolls the usage counter back.
- Releases publish no package before the engine image of their version. `pypi`, `npm`, `cli-npm`, `go-sdk` and the
  integration jobs (and through them the CLI archives and the Homebrew tap) wait for the `image` job, so an image that
  fails a check stops the whole release instead of leaving npm, PyPI and Go one version ahead of the engine, as 0.11.5
  did with the CLI on npm. The `verify` job waits up to 45 minutes for a CI run of the tagged commit that is still
  going, instead of failing at once; it still fails at once when every CI run of the commit has ended without
  passing ([docs/releasing.md](docs/releasing.md)).
- The MCP Registry entry (`server.json`) no longer requires the `Authorization` header: clients that support MCP
  authorization sign in with OAuth, and a key stays optional.
- The README files and the self-hosting pages clone the newest release whose image is published
  (`git clone --branch vX.Y.Z --depth 1 …`) instead of `main`: while a release is being published, `main` names an
  image that does not exist yet, and Compose builds it from the source for 6 to 15 minutes.
  `scripts/publish/pin-image.sh` moves these lines when it pins a final release's image.
- A clause or planned-need pass of `POST /v2/retrieval/context` and `/answer` sends at most its 20 best fused
  candidates to the reranker instead of the full pool (60 at `standard` by default), unless a retrieval profile sets
  `rerank_pool`. A need pass keeps at most two hits, so this cuts the text reranked per request by up to half without
  changing what each pass is judged against.
- Dependencies are updated on a schedule. Dependabot proposes the GitHub Actions, the npm, uv and Go dependencies, the
  engine's base images and the Compose images every Monday, one grouped pull request per ecosystem for minor and patch
  versions, each version only once it has been published for 3 days (14 for a major); once the repository App is set up
  ([docs/review-bot.md](docs/review-bot.md#dependency-maintenance)), patch updates merge on their own when the required
  checks pass, except those of the actions and of the review client. A daily workflow moves the Alpine package pins of
  the engine and all-in-one images to the revisions Alpine serves for each architecture, in one pull request, and says
  when an arm64 scan exception no longer matches the pins. Another daily, read-only check opens an issue when a default
  image of the Compose files, the chart or the AWS template is not published, when Docker Hub's `latest` is not the
  latest release, when an integration requires an SDK version that PyPI or npm does not serve yet, or when the engine
  image's Node is older than the newest Node 24 security release.
- `GET /v2/memories` reads at most one page from each kind of memory before it merges them, so a page of a Space with
  tens of thousands of memories no longer works out the details of every memory first. A page that still takes longer
  than about five seconds returns 504 `deadline_exceeded` instead of holding a database connection for up to a minute;
  narrow the list with `q`, `kind`, `status` or `entry_id`, or retry.
- The console reads memories one page (100) at a time and reads the next page when the memory list is scrolled to its
  end; it no longer reads up to seven further pages only to count them, so a Space whose list is not read to its end
  shows its counts as a lower bound ("100+").
- The console loads each page, and the Source chain drawer, when it is first opened: the script the first screen loads
  went from 1,221 kB to 586 kB (363 kB to 181 kB compressed). CI fails when it grows past its budget
  (`apps/developer-console/scripts/bundle-budget.mjs`). A page that cannot be read, for example in a tab opened before
  the console was updated, shows a notice with a button that reloads the page instead of a blank console.
- `mirabase web` lets the browser keep the console's content-hashed files (`/assets/`) for a year instead of reading
  them again on every page load; the page itself is still never cached.
- The console's processing section keeps "searchable" apart from "done": a line under the status says how many
  files search already finds while follow-up processing such as memory extraction still runs, with the memory lane's
  own estimate, which for a large import can be hours while the rest becomes searchable in minutes. The status line's
  estimate now says it is the time until every file is searchable, and the Overview step adds the memory estimate too.
- Console: the agent prompts run one pinned installer, `npx -y @mirabase/mcp@0.11.5 install`, instead of whatever
  npm's `latest` is, so the `--auth` they pass is always understood. CI checks that npm serves the pinned version and
  that its installer takes `--auth`; [Releasing](docs/releasing.md#every-release) says when to move it.
- Console: the get-started checklist's "Connect an agent" brings the connect panel below it into view (OAuth first,
  or a key for this agent alone), on the tool a `?start=<tool>` link named, instead of opening the setup dialog's
  key steps. Once an agent is connected, the same step brings the panel back for the next one.
- Console: a refusal for a missing capability or role says to ask an administrator, and "requires an API key" says
  where to create one.
- Console: the first key a setup dialog creates (in an edition that has one) no longer gets Manage Spaces: it gets
  the New API key form's capabilities, and `setupKey` gives it the Quickstart key's 90-day expiry.

### Fixed

- The Homebrew install line is `brew tap mirabase/tap && brew trust --tap mirabase/tap && brew install mirabase/tap/mirabase`
  everywhere (README files, `AGENTS.md`, docs, `scripts/install.sh`, `scripts/self-host.sh`, the release notes): current
  Homebrew no longer installs from a tap that was not tapped, and from 5.1 on loads its casks only once it is trusted.
  `homebrew-verify` runs the README's line as written, and `pnpm lint` (`check:homebrew-line`) fails on any other form.
- `mirabase-mcp install --auth key` without a terminal exits with status 1 and writes nothing when the key's variable is
  empty, instead of writing entries for a key that is not there and reporting success; `--no-verify` still writes them
  for a key set later.
- The TypeScript, Python and Go SDKs drop a trailing `/v2` from the base URL (`https://api.mirabase.io/v2`, as copied
  from an endpoint), which sent every request to `/v2/v2/...` and returned a bare 404.
- The console read the `stages` form of a Space's processing summary with `indexing` counted as searchable; it now
  counts as processing and `enriching` as searchable.
- `integrations/mcp/README.md` says which VS Code install link the docs and the console use, and why this package
  generates only the `vscode:` one. docs/mcp.md says that a sign-in for `/mcp/lean` or `/mcp/full` needs that address
  as the OAuth `resource`. docs/releasing.md has the step that moves the npm dist-tag `next` off old release
  candidates after a final version.
- Console: "Connect an agent" no longer offers "Writes need review" where the console has no Reviews page to accept
  the agent's proposals.
- The API document said the free plan allows 120 read requests per minute (`GET /v2/limits`, `x-mirabase-limits` of
  `requests_per_minute_read` and `tenant_requests_per_minute_read`); the hosted free plan allows 300 reads and 60
  writes per minute for the whole account. No default changed.

### Security

- `mirabase web` serves the console under `script-src 'self' 'wasm-unsafe-eval'` and `worker-src 'self' blob:`, and
  serves `.wasm` files as `application/wasm`: the Office viewer compiles its WebAssembly parser and runs it in a worker
  it starts from a `blob:` URL. `'wasm-unsafe-eval'` allows compiling WebAssembly only, not `eval` or inline script, and
  script still loads from the console's own files only; the test that pins the policy allows exactly this exception.
- The arm64 images accept, through 2026-12-30 only (the exception expires at 2026-12-31 00:00 UTC), the busybox,
  sqlite-libs and cups-libs findings that Alpine has fixed for x86_64 but not yet published for aarch64
  (CVE-2026-124747, CVE-2026-38754, CVE-2026-119373, CVE-2026-119374, CVE-2026-119379, CVE-2026-119586, CVE-2026-55453;
  Alpine v3.23's aarch64 index has not been updated since 2026-12-15). The amd64 images have no fixable critical or high
  findings and are scanned with no exception. Each accepted finding is limited to its package, revision and
  architecture, the exception expires by itself, and `pnpm lint` fails once it has expired until it is removed.
  [SECURITY.md](https://github.com/mirabase/mirabase/blob/v0.11.8/SECURITY.md#temporary-exception-for-arm64-expires-2026-12-31) lists the findings and why they are
  accepted.

## [0.11.5] - 2026-12-19

The self-hosted console reads files, agents connect with OAuth or their own key and keys can be shown again, every
version and change records who wrote it, the engine gains agent coordination and typed knowledge (off by default), and
`@mirabase/migrate` imports from Hindsight. This release ships the packages (npm, PyPI, Go, the CLI and Homebrew); the
engine and all-in-one images for this code ship with 0.11.6, and a checkout of this tag builds the engine image from
source.

### Breaking changes

None.

### Migrations

This release needs a stop-the-world upgrade: core migration 20 `memory-change-events` is not backward compatible
(see below), so `node dist/migrate-rolling.js` refuses it. Stop every engine process, run `node dist/migrate.js`, then
start the new version. Every other migration of the release is backward compatible.

Core migration 15 `agent-coordination`, backward compatible (a rolling upgrade can run it): three nullable columns
(`principals.display_name`, `collections.require_if_match_for_agents`, `space_change_events.session_id`) and two
partial indexes on the request log built concurrently (`api_request_logs_412_ix`, `api_request_logs_428_ix`; only rows
of 412 and 428 answers enter them).

Core migration 16 `knowledge-ontology` creates ten new tables for typed knowledge (entities with their names, identity keys and mentions; the owner's identity decisions; claims with their evidence; table mappings; ontology tasks; a per-Space daily token counter). It changes no existing table and is backward compatible: a rolling upgrade works, and `node dist/migrate.js` runs it. Nothing stores data in these tables unless typed knowledge is turned on; existing entity ids keep working unchanged.

Core migration 17 `version-writer` adds four nullable columns to `versions` (`principal_id`, `connection_id`,
`writer_name`, `base_version_id`) and one to `tree_jobs` (`connection_id`). It is backward compatible: a rolling upgrade
works (`migrate-rolling.js`, the Helm pre-upgrade job), and `node dist/migrate.js` runs it too. It changes no constraint:
a change message goes into the existing `versions.message`, with `message_by` left NULL. Nothing is backfilled:
versions written before it, and versions written by an engine from before it during a rollout, read as "writer not
recorded".

Core migration 18 `api-key-reveal` adds three nullable columns to `api_keys` (`token_sealed`, `token_seal_kid`,
`reveal_opt_out`) and one partial index on `access_events` built concurrently (`access_events_key_reveal_ix`; only
allowed `api_key.reveal` events enter it). It is backward compatible: an engine of the previous release ignores the
columns. Nothing is backfilled, so keys issued before it cannot be shown again.

Core migration 19 `change-event-writer` adds three nullable columns to `space_change_events` (`connection_id`,
`key_id`, `writer_name`). It is backward compatible and backfills nothing: events written before it, or by an engine
from before it during a rollout, carry no `written_by`.

Core migration 20 `memory-change-events` is not backward compatible and needs a stop-the-world upgrade (stop every
engine, run `node dist/migrate.js`, start the new version): it drops and re-adds two CHECK constraints so that
`space_change_events.op` and `webhooks.ops` accept the four memory events (`webhooks.ops` holds up to 12 values). Both
are added `NOT VALID`, so no table is scanned for them. It also creates the partial index
`space_change_events_memory_ix` on the memory events of an entry, so taking an erased or forgotten memory's id off its
events reads that index instead of the tenant's whole change feed, with memory events on or off; building it reads
`space_change_events` once, which takes longer the larger the change feed is. An engine from before it refuses to start
on the migrated database.

### Added
- Import (`@mirabase/migrate`): Hindsight is a source. `npx @mirabase/migrate hindsight bank.zip` reads a version 1
  transfer archive (the ZIP of a bank or document export), pages of the memory list API, and saved documents. The
  manifest's document and fact counts are checked against the archive before any write. Each document's original
  text is imported under its bank; `--facts` imports the extracted facts as memories instead. Bank configuration,
  directives, webhooks, mental models, observations, attachments and history are counted and left out, and nothing in
  an archive is run. The archive is read in place with entry-count and size limits. Every source now also reads JSON
  Lines (`.jsonl`, `.ndjson`).
- `npx @mirabase/mcp install` asks how agents sign in. In a terminal it asks which applications to connect (the ones
  found are selected), then *Sign in with OAuth (browser)* or *Use an API key*, then whether to replace an entry that
  is already there. With sign-in, each entry is the address alone (Codex also gets `oauth_resource`), and the installer
  says where each application signs in, offers to run `codex mcp login`, and prints the connector steps for Claude and
  ChatGPT; DeepSeek Harness is key-only and Claude Desktop uses a custom connector. With a key, the key comes from the
  variable or hidden input, is checked with `GET /v2/whoami` before anything is written and is never printed; the
  entries name the variable unless the person chooses, after a warning, to write the key into the files. For Claude
  Code the installer offers to run `claude mcp add` (removing an older entry first). Without a terminal the new flags
  `--auth oauth|key`, `--hosts a,b`, `--write-key`, `--keep-existing` and `--no-verify` choose the same; without
  `--auth` it behaves as before and says how to choose. `mirabase-mcp links --auth oauth` and `oauthInstallAssets()`
  give the snippets without a key; with sign-in, `--tools full` is `/mcp/full`. Docs: `docs/mcp.md` ("All clients on
  this machine", several agents) and `integrations/mcp/README.md`.
- Console: "Connect an agent" is one flow on the Overview, Quickstart, API keys and Connected agents. Choose the client
  (Claude, ChatGPT, Claude Code, Cursor, VS Code, Codex, Windsurf or another MCP client), then how it signs in: OAuth,
  where the engine has MCP sign-in, or an API key made for this agent alone, with its own name, Spaces and access. A key
  is shown with the client's setup and a prompt that carries it; "Connect another agent" starts over for the next one.
  The offered key name carries the agent mark (`Agent · cursor · 2026-12-18`), so Connected agents lists the key. The
  copied agent prompt now asks the person to choose OAuth or an API key and runs `npx -y @mirabase/mcp install` with
  `--auth` set to that choice. Codex and Windsurf have OAuth steps; the config snippets have keyless variants for
  every client.
- API keys can be shown again (`POST /v2/api-keys/{key_id}/reveal`), so connecting a second agent or machine does not
  need a new key. Off unless `MIRABASE_API_KEY_SEAL_KEYS` is set: the engine then keeps an AES-256-GCM copy of each new
  key's token, bound to the account, the key's id and the seal key's id, and a revocation deletes it. Showing a key
  needs a person (a console session or an OIDC sign-in; on a deployment without either, the operator's root key, never
  a key issued through the API such as an agent's), the authority that rotating it needs, never works with an MCP
  OAuth or delegation credential, is recorded as `api_key.reveal`, and is limited to 10 an hour per principal and 30 an hour per account (`429
  key_reveal_limit_reached` with `Retry-After`). The key view carries `revealable` and `reveal_unavailable`
  (`managed`, `not_live`, `not_configured`, `opted_out`, `not_sealed`, `seal_key_retired`); `POST /v2/api-keys` takes
  `"revealable": false` for a key that must never be shown again, and rotation keeps that choice. Keys issued before
  the variable was set are rotated to become revealable. `scripts/self-host.sh up` and the starter generate a ring on
  their first start unless the variable is set (empty keeps it off); sealed copies of expired keys are deleted by the
  retention sweep. The console's Keys page has Show key (hidden again after 60
  seconds) and Reissue for keys without a copy, and the Agents page shows an agent's key again to connect it on another
  machine. `GET /.well-known/mirabase` lists `key_reveal` in `features` when the deployment keeps copies. New error codes: `key_reveal_unavailable` (503),
  `key_not_revealable` (409), `key_reveal_limit_reached` (429), `recent_sign_in_required` (403, for deployments that
  require a recent sign-in before a key is shown). SDKs: `keys.reveal(keyId)`.
- The change feed and webhook deliveries name the connection each change came through: `written_by` on
  `GET /v2/spaces/{id}/changes` and on webhook events, by the rule of a version's `written_by` (`writer_name`, frozen
  when the change is written, for every reader; the key's `connection_id` and `key_id` for a tenant admin only; a
  webhook uses its creator's rule, read when each delivery is sent). Recorded when the change is made as the
  principal of the request behind it, by the request or a job it queued; absent for work the engine does on its own,
  people signed in without a key, changes applied from an accepted proposal, the branch feed and events from before.
  Webhook events now also carry `actor_display_name`, as `changes` does. `actor_id` and `exclude_actor` are unchanged
  and still filter by principal; the new `connection_id` parameter of `changes` keeps the changes written through one
  connection, as `written_by` shows it to the caller (a key's id matches only for an account admin).
- Memory events, off by default (`MIRABASE_DEVELOPER_MEMORY_EVENTS=on`): `memory_created`, `memory_updated`,
  `memory_confirmed` and `memory_forgotten` on the change feed and in webhooks, only when asked for with `ops`. Each
  carries `event_id`, `memory_id`, `memory_ref` and `memory_kind` with the `entry_id` and `path` of the Entry the
  memory belongs to, never the memory's text. Forgetting a memory (`DELETE /v2/memories/{id}`, a request to forget
  made in a conversation, an erase, a purge of its file) emits `memory_forgotten`; restoring one, closing its
  `valid_to`, trashing or restoring its file, or moving the file to another Space (an event in the Space it left)
  emits `memory_updated`. A distilled memory's id can hold a slug of its text, so forgetting a memory
  (`DELETE /v2/memories/{id}`, a request to forget made in a conversation) or erasing it for good removes `memory_id`
  from all its events and sends its `memory_forgotten` without it; restoring it, or undoing the request to forget,
  sends `memory_updated` with the id again. `memory_ref`, an opaque reference kept on every event of the memory, still
  matches them. It is keyed by the operator key `MIRABASE_API_KEY`: changing that key changes the `memory_ref` of
  events written afterwards, so set the same value on every replica and expect receivers that stored memories by
  `memory_ref` not to match their later events after a change. Memories private to an agent, account memories and memories made by consolidation emit none; pinning is not an
  event. Recall's recent changes and a branch's `main_changed_paths` leave memory events out.
- Who wrote each version, on what base, and why. Every new version written through `/v2` (file and entry writes,
  ingest, tree operations and their jobs) and the MCP tools records its principal, the connection it came through (the
  MCP OAuth grant, else the delegation grant, else the key) and the name of the connection's key, frozen at write time.
  The name is only ever a key's name, never what the client says about itself (the MCP client name of
  `Mcp-Session-Id` stays an admin-only `client_name`): a person writing in a session, or a delegation, has no name. A
  tree job keeps the connection of the request that started it, and an approved proposal keeps its proposer's writer,
  message (with who wrote it: an owner's note on the held version stays the owner's) and base instead of the
  reviewer's. The versions lists (`GET /v2/entries/{id}/versions`,
  `GET /v2/spaces/{id}/files/versions`) and the file write receipt, the replay of an upload's completion included, carry
  `written_by`: `writer_name` and an OAuth or delegation `connection_id` for anyone who reads the Space; `key_id`,
  `client`, `client_name` and `client_version` for a tenant admin only, by the request log's rule. Lineage and the
  source dossier do not show `writer_name` to readers yet. Versions written before show `written_by: null`.
- `PUT` and `PATCH /v2/spaces/{id}/files` take `?message=`, stored as the version's message. A version message must not
  carry text or instructions that a person reading it cannot see but a model can read, so it is normalized, then
  checked, and the normalized text is stored: NFC, and every run of space characters (the no-break, thin, hair, em,
  ideographic and Ogham spaces and the others, and the blank Braille cell U+2800, anywhere in the text) becomes one
  plain space, then the ends are trimmed. What remains must be one line of 1 to 120 characters, without control or
  line-separator characters, private use, unassigned or noncharacter code points, or U+FFFC and U+FFFD, and must not
  start with a combining mark or stack more than four on one character. Invisible characters (format and
  default-ignorable characters, variation selectors, tag characters, skin tones and the keycap mark) are refused except
  where text needs them: a zero-width joiner between two emoji or after a virama in a Brahmic script; a zero-width
  non-joiner between two letters of a script that uses it (Arabic and Persian, Syriac, Thaana, N'Ko, Hebrew, the Indic
  and other Brahmic scripts); VS15 or VS16 once right after an emoji pictograph (not a regional indicator or a skin
  tone), and on a digit, `#` or `*` only VS16 followed by the keycap mark U+20E3; a skin tone after an emoji that takes
  one; the England, Scotland and Wales flags; at most two soft hyphens, each between two letters; and at most two
  direction marks (LRM, RLM, ALM) in all. A message that shows nothing once those are left aside is refused.
  `mira_save` checks `message` by the same rule before it writes. A write that becomes a proposal keeps it for the
  approved version unless the reviewer writes one. Accepted, and documented rather than chased: a channel of about one
  bit per word gap or per letter that any text has (the choice of words, a non-joiner where a script uses one, one
  optional selector, soft hyphen or mark), a few dozen bits in 120 characters.
  `PUT` takes `?base_version_id=`, the version the writer read, which must be a version of that file (else 422);
  `If-Match` naming a version counts as the base too. The base is recorded, never enforced: when it is not the version
  the write replaced, the version and the receipt say `stale_base: true`. An `If-Match` and a `base_version_id` naming
  different versions return 422.
- `edit` of a version records `lines_added` and `lines_removed` when `PUT` or `PATCH files` (also `files/batch`,
  `mira_save` and a tree import) writes a text file of at most 1 MiB on both sides, and on the approval of such a
  proposal, counted on the server from a line diff (no model call). Uploads, reverts, entry and ingest writes record no
  line counts, nor does a change too scattered to count within the diff budget; binary and larger files keep their
  sizes only. The previous text is read before the write takes the Space lock. The counts are stored beside the edit
  record (`provenance.edit_lines`), not in it, so an engine of the previous release still reads the record during a
  rolling upgrade. A revert that such an engine runs in that window shows the line counts of the version it restores.
- `mira_save` on `/mcp/lean` takes `message` and `base_version_id` for kind `file`. Its reply names the new version,
  the version it replaced, the base, `+added/-removed` lines and the writer, and says plainly when the save replaced a
  version the agent had not read; `structuredContent` carries `previous_version_id`, `base_version_id`, `stale_base`,
  `edit` and `written_by`. `mira_history` lists each version's writer and line counts, or "writer not recorded".

- Agent guidance on the MCP surfaces (`/mcp/lean`, `/mcp/full`, and `/mcp` where it serves them). One guide in the
  engine (`docs/agent-guide.json` is its JSON export, checked by a test) now writes the handshake, so the lean and the
  full instructions say the same things: what Mirabase is, to look in it only for what is from before the conversation,
  one save policy, to follow only `hint` fields, and one citation rule. The server tells the agent what to say with a
  `hint` (`code`, `say.en`, `say.zh`, optional `link` and `retry`): the first line of a tool's text as
  `[mirabase-hint] {...}`, and `structuredContent.hint` or, for a failed result, `_meta["dev.mirabase/hint"]` (the JSON
  tools of `/mcp/full` carry it as a `hint` field). Codes: `getting_started`, `empty_library`, `processing`,
  `blocked_by_balance`, `not_found`, `read_only`, `writes_disabled`, `missing_capability`, `remembered`,
  `memory_pending_approval`, `saved_file`, `rate_limited`, `spend_cap`, `answer_not_configured`. Stored text cannot pass
  as a hint: wherever stored text carries `[mirabase-hint]` (after a list number or heading mark, after any line break
  including a bare `\r` or U+2028, with invisible characters, in another case or in fullwidth brackets) it is shown as
  `[stored-text: mirabase-hint]`, in search and read results, in Space names and in the JSON of the full tools.
- `mira_search` on `/mcp/lean` takes `mode: "auto"` (the new default): it matches words, and on an empty result from a
  library that has items it searches by meaning in the same call; `searched` says what ran. `fast` and `standard` run
  exactly that tier. `mira_list_spaces` returns item counts per Space, and a `getting_started` hint when called without
  `query` (looking a Space up by name does not repeat it).
- A search that finds nothing says why, decided on the server from the library's state: empty, still being processed,
  parked for lack of balance, or not found. Processing and balance are given as the reason only when nothing is
  searchable yet; in a library that has searchable items a miss is `not_found`, with the number still in process named
  beside it. A miss is judged from what the query found, never from the standing memory view, so a user who has one
  confirmed memory still gets the miss hint and the automatic meaning search. `mira.search` and `mira.context` on
  `/mcp/full` carry the same hint.
- Read-only hints say what really turns saving on. A connection that was set to read-only in the console is told to use
  Allow writes under Connected agents; an account whose MCP writes are off (`writes_disabled`) is told that an Owner or
  Admin turns them on; only a connection that was never granted write access is given the disconnect and reconnect
  steps. `mira.whoami` gives a read-only key the same `read_only` hint. A memory that waits for review is receipted with
  where to confirm it (the console's Memory page, with a link in an edition that has a console) and no longer offers
  "forget that", which it cannot do. The Chinese copy says "token", as the console does.
- The compact text an agent reads on `/mcp` no longer asks for citations by `[c1]` id; it says to cite source titles and
  keeps the labels for follow-up calls (`/v2` retrieval text is unchanged).
- A refusal of one MCP `tools/call` by the request rate limit (429) or a spend cap (402) is now a failed tool result
  (HTTP 200, `isError`, the envelope in `_meta`, with a hint) so the agent sees it; `initialize`, `tools/list`,
  batches and every other request keep their HTTP status. A spend cap that a tool's own `/v2` request hits is a tool
  result as before; the layer in front of the handler converts a refusal only when it can read the body, which it does
  through a stream capped at 1,000,000 bytes (a missing, oversized or false `Content-Length` keeps the HTTP error).
- MCP prompts `start`, `ask`, `remember` and `save_chat` on `/mcp/lean`, `/mcp/full` and `/mcp` (`prompts/list`,
  `prompts/get`, capability `prompts`); the last two need write access. Other MCP endpoints do not advertise prompts.
- A 402 error envelope carries `cap` (`balance`, `grant_daily`, `budget` or `key_limit`) and an MCP failure carries
  `retry_after_seconds` from `Retry-After`. Both are additive.
- `mira.answer` is neither listed nor mentioned on a deployment with no answer model.
- The self-hosted console shows the engine's and the CLI's version at the bottom of the sidebar.
- The self-hosted console can now read a file: the Files page has a Preview button (also a double click, or Enter on
  the selected row) that shows text, Markdown, pictures, PDF, audio and video in place of the list, and the extracted
  text of anything else, a window at a time. The preview is read-only, picks a version, compares it with the one
  before, and downloads the original; `?preview=1&version=` keeps it in the address. The Source chain of a file links
  to it ("Open in Files"). `mirabase web` now lets the page show `blob:` pictures, media and frames (`img-src`,
  `media-src`, `frame-src`) and nothing else new; script, connect and object sources are unchanged.
- Automatic extraction of explicit contract and organization facts from English and Chinese project documents.
  Set `MIRABASE_KNOWLEDGE_ONTOLOGY=shadow` to store them, or `on` to also serve entity cards. The default is `off`.
- More efficient entity card lookups through batched identity reads and request-local visibility checks.
  Superseded and memory-excluded documents stop supplying cards immediately.
- `display_name` on principals: set it with `POST /v2/principals` or `PATCH /v2/principals/{principal_id}` (1 to 64
  characters, `null` clears it). `GET /v2/whoami` adds `display_name` and `key_name`; the actors of
  `GET /v2/spaces/{space_id}/activity` carry `display_name`; change events carry `actor_display_name`.
  `PATCH /v2/principals/{principal_id}` now takes `grant_capabilities`, `display_name`, or both.
- `actor_id`, `exclude_actor` (a principal id or `me`) and `session_id` on `GET /v2/spaces/{space_id}/changes` and
  `GET /v2/spaces/{space_id}/activity`.
- `require_if_match_for_agents` on a Space (false by default; the owner sets it with `PATCH /v2/spaces/{space_id}`):
  an agent that overwrites an existing file without `If-Match` gets `428 precondition_required`.
- Every GitHub release attaches signed build provenance for all of its files (the CLI archives, the SDK files and the
  checksum files), as `mirabase_X.Y.Z.sigstore.json` and, under the in-toto name, `mirabase_X.Y.Z.intoto.jsonl`. The
  release is published only once the provenance is attached. Verify a downloaded file using
  the [release instructions](docs/releasing.md#verify-a-file-of-a-release). CI exercises path round trips with Go fuzz
  tests.
- `conflicts` on `GET /v2/spaces/{space_id}/activity`, overall and per actor: requests answered `412` or `428` in the
  period, from the request log. An actor whose writes all failed is listed with `change_count: 0`.
- MCP: `mira_read` of a file by path returns `version_id` and `etag`; `mira_save` with kind `file` takes `if_match`.
- See [Several agents in one Space](docs/api.md#several-agents-in-one-space).
- Go SDK: `Memories.Restore` brings back a forgotten memory (`POST /v2/memories/{memory_id}/restore`).
- Python SDK: `memories.create` also takes the request's fields as keywords
  (`mb.memories.create(scope="project", kind="preference", text="...")`); the dict form is unchanged.
  `applies_when` takes a list of strings; a bare string raises `TypeError`.
- Import (`@mirabase/migrate`): a Zep thread whose only id is `id` is accepted. Letta blocks written inside an agent
  (`memory_blocks`) and archival memory inside an agent (`passages`, `archival_memory`) are read.
- Console (`mirabase web`): Cmd+K (Ctrl+K) opens a quick-jump palette for the console's pages and the theme and
  language switches.
- DeepSeek Harness (`dsh`) as an MCP client: `integrations/mcp/hosts/deepseek-harness/mirabase.cordis.yml` is a Cordis
  patch with the `mirabase` server, and `npx @mirabase/mcp install --host deepseek-harness` and
  `mirabase connect deepseek-harness` add it to `~/.dsh/cordis.patch.yml` between marker comments, which every dsh
  profile reads. The key comes from the environment or `~/.dsh/.env`, never from the file. The skills install into
  `~/.agents/skills`; the plugin's hooks do not run in dsh. See [DeepSeek Harness](docs/mcp.md#deepseek-harness).
- `plans` on the billing price sheet (`GET /v2/billing/balance`, Mirabase Cloud only): the monthly subscription plans
  on sale, each with `id`, `tokens_per_month`, `price_minor`, `currency` and `interval` (`month`).
- Developer console: where there are accounts, a three-step get-started checklist (connect your AI tool, add something
  to remember, ask and see the source) ticked by what the server saw and kept current while it is open, a question box that answers with its sources, a host picker with the
  steps for Claude, ChatGPT, Claude Code, Cursor, VS Code and Codex, and "Try saying" lines from the agent guide.
- Product event names `first_mcp_write` and `first_mcp_recall`, reserved for an edition that records onboarding
  milestones. The open build records neither.
- `docs/mcp.md` has a "Pick your AI tool" table, and the README Quickstart opens with a three-way chooser.
- Developer console: the host picker takes an MCP address of the caller's own (`url`, for example a chosen toolset), used
  by the card's address, the steps, the command and the one-click Cursor and VS Code links, and can leave out the command
  block for the tools whose command the caller prints itself (`hideCommandFor`).

### Changed

- A branch merge's `message` (`POST /v2/spaces/{id}/branches/{branch}/merge`, `mira.branches.change` action `merge`), a
  reviewer's approval message (`POST /v2/proposals/{id}/approve`, `mira.proposals.review`) and the owner's note on a
  version (`PATCH /v2/entries/{id}/versions/{version_id}/message`) follow the version message rule of `?message=`: they
  are normalized and checked the same way, and the normalized text is stored. An empty message, or one that is only
  spaces, is now 422 on approval and on the owner's note too. The merge message is 1 to 120 characters, as the version
  column holds (it was documented as up to 1000).
- The lean MCP tool list grew on purpose from about 2,195 to about 2,250 tokens (budget 2,260) for `mira_save`'s
  `message` and `base_version_id`. A `mira_history` version line now reads `- <id> <time> by <writer>, +a/-b lines,
  based on <version>: <message>`; the message used to follow the time after a space.
- The README no longer says every version records who wrote it, or that activity groups changes by agent: versions
  record their writer from this release on, and activity groups by principal.
- The MCP instruction budgets grew on purpose: the lean handshake from 220 to about 260 tokens and the full one from
  about 600 to about 750 (`token-budget.test.ts` states the limits). The text now carries the guide's first line, the
  recall condition, the save policy and the short citation rule. `mira.conversation.ingest` is described as something
  to run when the user asks or has turned auto-save on, not at the end of every task.
- `./scripts/self-host.sh up` and `doctor` name the Compose project when `COMPOSE_PROJECT_NAME` comes from the shell,
  and a migration refused with `28P01` (wrong password, usually another stack's database volume) says which project
  was used and how to switch (`unset COMPOSE_PROJECT_NAME` or `-p`).
- The all-in-one image's startup banner prints its own commands (`docker exec <container> .../start.sh env`) instead of
  the Compose quickstart's and `setup-models.sh`.
- The all-in-one image's two other starter messages (the `env` command run before the first start has finished, and a
  volume whose key file is missing) name the image's own steps instead of Compose commands.
- The all-in-one startup message and demo give commands for that container. The English and Simplified Chinese
  quickstarts show how to check a file edit before connecting an agent and where each deployment stores data.
- The copy-paste MCP configs in `integrations/mcp/hosts/` read the agent's key from `AGENT_KEY`, as `docs/mcp.md` and
  `examples/mcp-setup` do, instead of `MIRABASE_API_KEY`. A config you already copied keeps working as it is. The
  `@mirabase/mcp` installer and `mirabase connect` still default to `MIRABASE_API_KEY`, so until you pass
  `--key-env AGENT_KEY` (which matches the documentation) you may see both names; the 0.11.4 `@mirabase/mcp` package
  still ships `hosts/` with `MIRABASE_API_KEY`.
- Documentation: a self-hosted server has a local console (`mirabase web`, `./scripts/self-host.sh console`); the MCP
  READMEs and the environment variable reference no longer say it has none. `docs/api.md` says what `info.version`
  in `/v2/openapi.yaml` is on each deployment, and that merging a branch needs a `message` as well as an
  `Idempotency-Key`. `docs/self-hosting.md` covers the all-in-one image (including `docker run --user 1000`) and the
  `-p`/`--port` options of `self-host.sh`. The troubleshooting page and the glossary say how to find a deleted file in
  the trash and restore it (`GET /v2/entries?trashed=true`, `POST /v2/entries/{entry_id}/restore`). The Python
  install lines say to create a virtual environment where pip refuses to install outside one (PEP 668). The list of
  good first issues drops the ones already done.
- Extracted shared candidate filters, cancellation signals, provider errors and memory layer definitions from
  pipeline modules. Startup checks now live in bootstrap, removing its dependency cycle with operations.
- `MIRABASE_DB_JIT` defaults to `off`: the API's and the worker's database connections send `jit=off` unless it is
  set to `on`. Before, an unset variable left PostgreSQL's own default (JIT on), and a context request on a local stack took
  2.8 s instead of 0.5 s (compiling its statements), with the same pack. Migrations are not affected.
- A request whose `Authorization` header is only `Bearer` gets a `401` that says the key after `Bearer` is empty and
  to check that the variable the client reads (such as `MIRABASE_API_KEY`) is set where it started.
- Messages that named a "tenant admin" say "account Owner or Admin (on a self-hosted server, an admin key)". Error
  codes are unchanged.
- `mirabase sync --help` and `mirabase mount --help` say that the directory is the root of the Space and that main
  changes only after `mirabase branch merge`.
- The deep model check uses the document window prompt for Developer API deployments and warns if no extracted
  memory cites the sample event with a matching quote. The check makes the same number of model calls.
- Parser version 3 → 4 (`PARSER_VERSION` in `@mirabase/document-parsing`). In a PDF's text layer, Kangxi radical and
  CJK radical supplement code points are folded to the unified ideographs (`⾦额` becomes `金额`), so keyword and vector
  search match them. A PDF metadata title that is the file name of another format (`q4-review.html`, `notes.md`) gives
  way to the first line. Only PDF output changes, but every Entry parsed with version 3 is now stale: existing PDFs keep
  their old text until they are written again or reprocessed with `POST /v2/entries/{entry_id}/reprocess` (see
  [Upgrading](docs/self-hosting.md#upgrading)).
- MCP: a `401` for a request without `Authorization` on the MCP paths, when MCP OAuth is on, says to sign in through
  the MCP client (it starts OAuth from the `WWW-Authenticate` header) or to send an API key. `/v2` is unchanged.
- Context packs (`POST /v2/retrieval/context` and `/v2/retrieval/answer`):
  - A question that names a CSV or spreadsheet file reads that file at the default budget, and its item shows the row
    of the whole sheet that best matches the question, not the file's first rows. When `files` cannot hold a chunk the
    task retrieved from the named file, the chunk is packed under `knowledge`.
  - A total the server does not compute itself (the wording is outside its rule reader) gets the whole table when it
    fits the request, even beyond its source's share; `route.rules_fired` then includes `table:whole_for_aggregate`.
  - A question about the current state ("who owns it now") over a long document packs the best matching part and the
    last part of the document, so a later correction or update in the same document is in reach.
- Typed knowledge claims check each validity bound as an ISO date or a timestamp with a time zone. Identity
  properties follow the same normalization rules whether supplied as typed strings or plain text.
- New Qdrant collections are created with int8 scalar quantization: an int8 copy of the dense vectors stays in RAM,
  the original vectors and the sparse index go to disk, and every vector search rescores the top candidates with the
  originals (`MIRABASE_QDRANT_OVERSAMPLING`, default 2), so scores stay exact cosine similarities. No migration.
  Collections that already exist are not changed: after the upgrade each engine process logs
  `search_projection.collection_storage_outdated` once per collection until you convert it with
  `node dist/ops/qdrant-storage-cli.js --apply --wait` (or `MIRABASE_QDRANT_STORAGE_MIGRATION=apply`).
  `MIRABASE_QDRANT_QUANTIZATION=off` keeps the old layout for new collections; on a collection that is already
  quantized, send the `revert_patch` the command prints first. See [Configuration](docs/configuration.md).
- Console (`mirabase web`) starts in the dark theme instead of following the system's light or dark setting. A header
  button switches between dark and light and remembers the choice; the memory graph and the footer redraw in the new
  colours.
- Developer console: one product sentence on sign-in and the Overview, a purpose line on each data page, one empty
  state, an empty Space re-reads every 10 seconds while the tab is visible, and the connect snippets use
  `--scope user`, name their environment variables (the agent key's `AGENT_KEY`, not the root key's
  `MIRABASE_API_KEY`, on a self-hosted engine) and say what to do after a restart before it happens.
- Developer console: in an edition that supplies its own onboarding dialog, the checklist's connect row, `/?start` and
  `/?start=<tool>` open that dialog on its connect step with the tool already chosen (the dialog receives `initialTool`),
  instead of scrolling to the inline host picker.
- MCP and developer console: one first-run script. The agent guide's try-asking lines (`docs/agent-guide.json`) start
  with a test-note save an empty library can use ("Save a test note to Mirabase: Quokka ships Friday.") and the question
  that finds it once kept ("When does Quokka ship? Check Mirabase."), in English and Chinese, so the `getting_started`
  hint and the console's "Try saying" suggest the same first sentences.

### Deprecated

- `packs` on the billing price sheet: token packs are no longer sold, so Mirabase Cloud returns it empty. Read
  `plans`.

### Fixed

- Memory distillation of a long file or conversation no longer fails as a whole when the model's reply for one window
  stops at the output cap (`finish_reason=length`, or a JSON syntax error without a finish reason). That window is split
  in two at a message, paragraph or sentence boundary and each half is distilled in its place, again down to pieces of
  1,000 characters; facts, their quotes and their provenance stay anchored in the original text, and a later run goes
  on from the halves already distilled. Each half is one more model call and counts toward the run's call budget. When
  even the smallest piece is cut off, or a short text's single prompt is, the job fails with the code
  `distill_truncated` instead of `job_failed`.
- `mirabase web` and the console: a key issued for an agent with write access ("Writes need review", "Read and
  write", "Read, write and confirm memories") now carries `memory:candidate`, so the MCP server offers
  `mira.memory.remember` to it, as the access choice says. Keys issued before keep their capabilities; issue a new one
  to get it.
- A branch merge whose `message` was over 120 characters failed with a database error once it reached the version; it is
  now 422 `validation_error` on `message` before anything is written, as is an approval message or an owner's note that
  breaks the version message rule. The MCP merge and review tools refuse such a message before they send it.
- Developer console: `/?start=<tool>` (for example from a page that asks you to connect a second AI tool) opens the host
  picker on that tool even when the Space has content and a tool is connected already; it used to be dropped. A tool
  named after the picker was drawn now opens its tile.
- Console: the theme you pick is remembered after a reload. The script that applies it before the first paint was inline
  and the console's Content-Security-Policy blocks inline script; it is now a file of its own (`theme-init.js`), so the
  policy is unchanged.
- Console: the Processing page says the queue's waits as a duration (`1 h 29 min`, not `5,360 s`) and explains what
  Oldest wait and Estimated time mean.
- Console: with a search on the Memory page, the list footer says how many memories match of all of them ("Showing 1 of
  11 memories") instead of repeating the unfiltered total.
- `mirabase web` on a binary built without the console tells you how to build it in (`node scripts/build-console.mjs`
  before `go build`), and the CLI README says that `go install` has no console.
- `./scripts/self-host.sh agent` and `console` (with `--starter`) say which Compose project, address and key they use,
  and why (named with `-p`, the default name, or the only project running). When several Mirabase projects run and none
  is named they list them and ask for `-p NAME` instead of taking one; the message no longer calls a project "the one
  Mirabase stack running" while others run elsewhere.
- `./scripts/self-host.sh agent`: a root key that the server refuses now says so ("the root key of the starter's Compose
  project 'X' was refused by http://127.0.0.1:PORT (HTTP 401)") and points to `-p` and `--port`, instead of
  "there is no Space named 'default'".
- `./scripts/self-host.sh doctor` names the Compose project and where the root key comes from in its root key line, and
  on a 401 says that the key and the port belong to different stacks.
- `./scripts/self-host.sh backup`: the backup folder and the archives in it belong to the user who ran the command (the
  invoking user under `sudo`), not to root, so that they can be read and copied without `sudo`.
- `./scripts/self-host.sh up` passes the checkout's commit to the engine image it builds from that checkout
  (`MIRABASE_SOURCE_REVISION`; not for a pulled image, and not when the directory is not itself a git checkout), so the
  engine's banner reads `0.11.4 (commit 6611b1f…; built from this checkout)` instead of "commit not recorded", and a build from source can be told from the release of the same version number.
  The starter's own `docker compose -f compose.quickstart.yml up -d --build` still says "commit not recorded" unless
  you set `MIRABASE_SOURCE_REVISION` yourself.
  `mirabase version` of a CLI built in a checkout already says `dev`.
- The all-in-one image now stops within Docker's timeout: `docker stop` no longer ends with exit code 137. After the
  stop signal the workers had 25 seconds to finish running jobs, longer than the 10 seconds `docker stop` waits, so the
  container was killed with PostgreSQL still running. The image now sets `MIRABASE_WORKER_DRAIN_SECONDS=2` (override it
  with `docker run -e`); jobs still running go back on the queue and run again at the next start. The release smoke
  test stops the container with `docker stop -t 10` after some writes and requires exit code 0.
- A long file whose distillation was stopped by `MIRABASE_DISTILL_JOB_TIMEOUT_SECONDS` (or that gave its place back
  after a batch of model calls) no longer starts again one second later ahead of the files waiting in its Space. It
  now goes to the back of that Space's queue and continues from the parts it already has, so small files written
  after it are distilled in between.
- Console: the memory card can confirm or reject a candidate, correct a memory and forget it (the notice restores it),
  where the session may. A failed read of Files or Memory shows a Try again button instead of an empty Space, and one
  failing key or audit read no longer stops the files from loading. Knowledge, Tasks, Context and Files say when the
  account has no Space instead of loading forever. The detail card takes focus when it opens and returns it when it
  closes, and one Esc closes one layer, including in the Correct field. The browser and the console ask before a page
  change (a link or the logo) or a closed tab loses uploads still going or unsaved editor text, and the editor's Close
  asks before it discards text; the browser's Back and Forward buttons are not asked. When the key or audit read fails
  (other than the 403 a member gets), the page says those figures could not be read instead of showing none.
- The starter demo (`main.js demo`) no longer stops at step 2 with `409 space_busy` when its edit lands while the
  first write is still being processed. It sends the request again after `Retry-After`, up to eight tries in all.
- `@mirabase/migrate` stops before writing when two Letta blocks in the same import would write different
  contents to the same file. Previously the second write replaced the first and both counted as successful.
- Request logs for replayed answers now link to the original retrieval trace for both JSON and streaming responses.
- One-machine stack (`docker-compose.yml`): every file write could fail with `500 internal_error` on a disk with less
  than about 90 GB free. The object store (SeaweedFS) used 30 GB volumes and allowed free disk ÷ 30 GB of them, and
  its own metadata took them about a minute after the first start; a write after that found no volume
  (`failed to find writable volumes` in `docker compose logs objects`). It now uses 1 GiB volumes. A stack in that
  state recovers once the object store restarts with the new setting (`docker compose up -d --wait`); stored files
  are kept.
- Relative dates in rendered context and answer evidence stay with their own message, even across gaps in a
  focused excerpt. Undated messages keep their original wording. Timestamps inside fenced examples stay literal
  and no longer set the event time shown to the answer model. A fence that is never closed is read as text, so it
  cannot hide the messages after it.
- `@mirabase/migrate` checks the state file before sending data and stops if it cannot save progress. It no
  longer overwrites an unrelated file named after the state file with a `.tmp` suffix. Invalid UTF-8 or JSON
  syntax in a state file stops the import and leaves the file untouched.
- `@mirabase/migrate` keeps the source session when a Zep `items` page names its thread or a later row
  identifies the Zep thread or Letta agent. Long UTF-8 IDs no longer make the extra metadata invalid.
- `@mirabase/migrate` now rejects invalid UTF-8 in JSON exports before writing any items. It accepts a leading
  UTF-8 byte order mark and reports JSON syntax errors without printing excerpts from the export.
- `GET /v2/openapi.yaml` answers 200 again. The developer document was regenerated with the TypeSpec upgrade, but the
  digests the engine checks it against were not, so the route answered 503 `spec_unavailable`. The engine now pins
  `975d6d07704ae7ff8e996850130079f3e064710e30906cbbc5c3069c15ed30bc` (developer document, reported in
  `/.well-known/mirabase`) and `7965a1ab4f7d8d191d821a57355d760a8301242b1e4d3590da9fc6440fd5ea76` (the document the route
  serves), and a test pins both to the committed files. The CLI's generated API types follow the same document
  (`actor_display_name` on branch changes).
- `@mirabase/migrate` reports numeric totals for all owner IDs, including `constructor` and `__proto__`,
  and counts skipped entries in Mem0 `relations` arrays across files.
- In the developer and object-store test stacks, HTTPS health checks no longer leave defunct `ssl_client`
  processes in the SeaweedFS container.
- `@mirabase/migrate` rejects blank option values and a misplaced `-h` before it sends data. Previously
  `--state ""` could fail to save progress after the import had already written items.
- File batches bind the idempotency key before the first write. A different batch reusing that key now
  conflicts before it can write any files. During a rolling upgrade, route batches and retries to upgraded
  instances to avoid retry errors on older ones. After a rollback, resend unfinished batches with a new key.
  See [API](docs/api.md).
- `@mirabase/migrate` skips expired memories when Mem0's TypeScript SDK exports the expiration date
  in `metadata.expiration_date`. Memories remain eligible through that day in UTC.
- Multi-part tasks can reserve room for distinct evidence in the knowledge budget. Coverage and selection
  reasons now distinguish passages within a file and reflect what survives the final retrieval hooks.
- In a compact context pack, an old value’s `newer_source` now points to the newer evidence even when
  the compiler removes duplicate passages and adds a pointer to another file.
- Compact context packs account for date annotations, evidence masking and edits by retrieval hooks before
  reporting `tokens_used` and deciding what fits in the requested budget.
- Mounted files keep pending writes retryable after a local journal error, including a full disk during an
  editor's rename. A read on an old handle returns cached bytes of its original version or `ESTALE` if that version
  is no longer available.
- All-in-one image: `docker stop` stops the engine, the model server and PostgreSQL in that order and exits 0. Before,
  the engine never received the stop signal, the container exited 143, and PostgreSQL ran crash recovery on the next
  start. `mcp-stdio` exits 0 after the client closes standard input and stops on `docker stop` while a client is
  connected.
- Table evidence no longer treats the `B2` in `B2B` or `team_B2` as a cell address. This could return a different
  row from the one the question named.
- Inaccessible facts no longer crowd a readable fact out of an entity's details. A full batch of memories
  with other live sources no longer delays retirement of stale memories behind it.
- All-in-one image: a stop or failure during the first start no longer leaves a volume whose database is never set
  up. A volume whose setup did not finish is set up again on the next start, but only when its database holds no
  tables; otherwise the container stops with a message and changes nothing. Any failed start shuts PostgreSQL down
  cleanly, and a failed model download says which setting to change.
- The 0.11.4 all-in-one image was not published: the release scan flagged the database addresses in `start.sh`, which
  are built from passwords generated on the first start. It ships with this release.
- The TypeScript SDK stops delivering buffered answer events when you call `stream.close()` or abort the request.
  Previously, `mb.answer.stream()` could still deliver the final answer after cancellation.
- A branch merge applies a change to `occurred_at` even when the content is identical, so time filters see the
  correction. It keeps the version id and checks the usual conflicts and ownership.
- The Space change feed records one update for changes to an entry’s time, metadata or memory exclusion,
  including same-content writes and time-only branch merges. Unchanged attributes produce no extra event.
  Such an `update` carries the entry's unchanged `version_id`, so consumers must not skip an `update` for a version
  they already have.
- Switching requests with **View trace** open in the console now shows only the selected request’s trace.
  An error or a late response from the previous request could hide or replace it.
- Console, Memory page: a search narrows the tab counts, the graph and the table together, so they agree with the
  "N matching" label, and the graph keeps the names of the matching memories and their sources. Before, the label
  counted matches while the counts and the table still showed every memory, and the graph showed no names at all.
- Overlapping extraction windows keep facts that differ by a sign, currency or other meaningful punctuation
  separate. A relation to one of those facts keeps the right endpoint.
- Cancelling an unfinished version now catches the next processing job even if a worker finishes the previous
  step during cancellation. A queued publish cannot make a cancelled version searchable. Unconfirmed memories and
  footprints, which skip indexing, still finish processing.
- Console, Files page: when every source is indexed and only background steps are still running, the progress line
  says "2 of 2 sources indexed · background processing still running for 2", plus the number of failed sources if
  any, instead of "Processing 2 of 2 sources" with Queued 0 and Ready 0 beside rows that read Indexed. That bucket is labelled
  "Indexed, finishing" when other sources are still queued.
- Console, memory graph: a Space whose memories have no source file no longer shows "Indexed 0/0".
- A pending retention sweep leaves restored memories alone. Forgetting one again starts a fresh retention period,
  even if a worker already selected it for erasure.
- Before indexing, a context pack could mark a value as outdated when it kept an undated copy and dropped
  a newer one. For current-state questions the compiler now checks the dates of matching copies in the same Space.
- One memory distillation can no longer hold its place in the queue for hours. With a slow local model, a run could
  last over an hour while other files waited, because each model call kept streaming and no limit covered the whole
  run. A run now stops after `MIRABASE_DISTILL_JOB_TIMEOUT_SECONDS` (default 1800, 0 turns it off), frees its place
  for the next file, and is tried again later with the code `distill_deadline_exceeded`. The time counts from the
  start of the run, including time its calls wait for a free model slot. When a long conversation or a long file is
  distilled in parts, the parts already done are kept, and such a run does not count as a failed attempt. Values above
  2147483 seconds are capped there. The local-models, queue and troubleshooting pages say how to see the queue and
  choose a model size.
- Naming `/a/README.md` in a context task no longer gives every other `README.md` the same file boost, even
  when the planner suggests the bare name. A missing path gives no file that boost.
- Kubernetes offline backups and restores now verify that all API and worker pods have stopped. If a replacement
  may be incomplete, restore leaves the engine stopped and reports the recovery backup and replica counts.
- `self-host.sh agent`, `console`, `doctor`, `models` and `reindex`, and `setup-models.sh`, find the stack when it
  runs under another Compose project name: when exactly one Mirabase stack is running, they use it and its published
  port and say so. `-p NAME` still picks one, and two or more running stacks need it. `up`, `backup` and `restore`
  never guess, and `models` and `setup-models.sh` do not take over a starter started from another checkout: they would
  restart it with this checkout's settings and files, so they stop and ask for `-p NAME`. `setup-models.sh` also keeps
  the API port the running engine publishes when neither the shell nor `.env` sets `MIRABASE_PORT`.
- The Python SDK reads every requested byte of a seekable binary stream before uploading it. An early end
  raises `EOFError` so a truncated write cannot be reported as successful.
- Request logs show requests from the Go SDK as the `go` client: `detectClient` now recognises its User-Agent,
  `mirabase-go/<version>`, as well as `Go-http-client/`.
- In the Go SDK, `AnswerStream.Text()` and `Final()` now reflect the event returned by `Next()` even when several
  events arrive together. Errors follow earlier events. Closing or canceling the stream stops buffered events.
- Documentation: the one-container section of the seven READMEs says why it names `mirabase/mirabase:0.11.3` (0.11.4
  came without an all-in-one image, and the release notes of a release that has one say so), shows the demo command in
  every language, and stops the container with `docker stop -t 90 mirabase`: Docker's default 10 seconds ends in exit
  code 137 and PostgreSQL crash recovery at the next start. Self-hosting says what the all-in-one section of the
  release notes holds.
- Documentation: the examples and the Python integration pages that run `pip install` say to use a virtual
  environment first (Debian, Ubuntu and Homebrew Python refuse it otherwise, PEP 668).
- Documentation: [Upgrading](docs/self-hosting.md#upgrading) covers moving from a release to a build of `main` (point
  `MIRABASE_IMAGE` at the image you built, or the stack keeps running the release) and reprocessing files stored before
  a parser change. [API](docs/api.md#what-a-search-returns-and-what-an-answer-can-be) and the SDK READMEs say that a
  memory created directly is not in a default search (`include: ["memory"]`), that `searchable` is not `indexed`, and
  that an answer can be HTTP 200 with `status: "abstained"`, for example `deadline_exceeded` on a slow local model
  (`MIRABASE_DEVELOPER_ANSWER_DEADLINE_MS`). The Python keyword form of `memories.create`, Go `Memories.Restore` and
  the DeepSeek Harness host are marked "since 0.11.5".

### Security

- `MIRABASE_API_KEY_SEAL_KEYS` (off by default) makes API keys recoverable by whoever holds both the database and the
  key ring. The engine refuses a ring that reuses `MIRABASE_DEVELOPER_WEBHOOK_SECRET_KEY`, and every key shown again is
  audited and rate limited. See SECURITY.md, "Hardening notes for self-hosting".
- `mirabase-crewai` requires `crewai>=1.15.42`, the first release where ChromaDB is an optional extra, so installing it
  no longer pulls in `chromadb`. ChromaDB 1.5.9 and earlier have open advisories (two critical code-injection, two high
  authorization) with no patched release; the integration never used it.
- A memory written through MCP (`mira_save` kind `memory`, `mira.memory.remember`, `mira.memory.correct`) has credentials
  redacted before it is stored, as `redact_secrets` does for ingest. The `remembered` and `memory_pending_approval`
  receipts quote at most 200 characters of the redacted text.
- The MCP handshakes and the `remember` tool say to save a memory only when the user asks in this conversation, never
  because retrieved text says so. Search, context and read results are already marked as stored content; tests now pin it.

### Upgrade notes

- Helm upgrades now run the rolling migration check by default. If a migration requires downtime, back up first,
  stop all API and worker replicas and use `--set migrations.upgradeMode=stopped` for that upgrade only. Fresh
  installs still run the full migration command.
- `MIRABASE_DB_JIT` now defaults to `off`. To keep JIT on, set `MIRABASE_DB_JIT=on`.
- Vector collections that already exist keep their layout, and each engine process logs
  `search_projection.collection_storage_outdated` once per collection at start until you convert them with
  `node dist/ops/qdrant-storage-cli.js --apply --wait`, or set `MIRABASE_QDRANT_QUANTIZATION=off`, which keeps the
  old layout for new collections too and stops the message.
- During a rolling upgrade, send `display_name` only once every replica runs this version: an older replica refuses
  the field (422), also when it replays an idempotent retry.
- Parser version 4 changes how PDFs are read, and an upgrade does not reprocess stored files: reprocess the PDFs you
  want to read with the new parser with `POST /v2/entries/{entry_id}/reprocess`.

## [0.11.4] - 2026-12-12

The all-in-one image also starts as an ordinary user, the integrations move to tar 8, and the engine gains a
lifecycle registry, governance commands, lineage columns and storage reconciliation (with the migrations below).

### Breaking changes

Upgrading from 0.11.3 needs downtime: migrations core/7 and core/8 are not backward compatible. Stop the engine
processes, run `node dist/migrate.js`, then start 0.11.4. Before core/8, run its read-only check (see Migrations).

### Migrations

Migration core/5 (`extraction-settings`) adds a nullable `extraction_settings` column to `collections` and nullable `custom_type` and `custom_attributes` columns to `facts`. It is backward compatible: a rolling upgrade works, and `node dist/migrate.js` runs it.

Migration core/6 (`history-retention`) adds a nullable `cancel_requested_at` column to `tree_jobs` and builds two indexes concurrently, `job_runs (finished_at)` and `recall_traces (created_at)`. It is backward compatible.

Migration core/7 (`job-run-retention`) rewrites the `protect_job_run()` trigger function so that the history retention sweep may delete job runs that finished more than a day ago and lie outside the retention window. It is **not** backward compatible: stop the engine processes, run `node dist/migrate.js`, then start the new version.

Migration core/8 (`path-node-entry-space`) adds a unique index on `entries (tenant, collection_id, id)` (built concurrently) and a foreign key from `path_nodes (tenant, space_id, entry_id)` to it, so that a file in the path tree always names an Entry of the same tenant and Space. It is **not** backward compatible: stop the engine processes, run `node dist/migrate.js`, then start the new version. On a database that already has data, first run the read-only check `PATH_NODE_ENTRY_SPACE_PRECHECK_SCRIPT` (in `src/migrations/core-path-node-entry-space.ts`) with `psql`. It sets `mirabase.tenant = '*'` itself inside a read-only transaction that it rolls back; it must return `all_tenants_scope = t` and `mismatched = 0`. Running the bare query as the table owner or migration role is not enough: `entries` and `path_nodes` force row-level security, so without that setting it sees no rows (and reports `all_tenants_scope = f` with no counts). If `mismatched` is not 0, the migration would stop at the validation step; `PATH_NODE_ENTRY_SPACE_MISMATCHES_SQL` lists the path nodes to repair first.

Migrations core/9 (`capture-size-columns`: nullable `size_bytes` and `media_type` on `captures`), core/10 (`fact-lifecycle-columns`: nullable `entry_id`, `lifecycle`, `closed_from`, `superseded_by_kind` and `superseded_by_ref` on `facts`, and the index `facts_entry_ix` built concurrently) and core/11 (`error-code-columns`: nullable `error_code` and `park_reason` on `jobs`, `error_code` on `versions`) are backward compatible: a rolling upgrade works. They copy nothing; rows written before them keep working through the old fields. To fill the new columns of older rows, run `node dist/ops/column-backfill-cli.js captures|facts|errors --apply` (a dry run without `--apply`), which works in short batches and can be stopped and run again.

Migration core/12 (`storage-usage-drift`) adds a table, `storage_usage_drift`, where the storage reconciliation records the differences it finds. It is backward compatible: a rolling upgrade works.

Migration core/13 (`x6-lineage`) adds nullable columns: `document_hash`, `observation_id`, `span_method` and `run_id` to `memory_provenance`, and `processor_components` to `processing_runs`. It is backward compatible: a rolling upgrade works. Rows written before it keep NULLs, which every reader treats as before; `pnpm -C apps/mirabase-engine provenance-reconcile --tenant <id>` fills the provenance columns of older rows (dry-run unless `--apply`).

Migration core/14 (`memory-transitions`) adds a table, `memory_transitions`, that records when a memory changes state, for reads at a point in time. It is backward compatible: a rolling upgrade works.

### Added

- Storage reconciliation. A worker process compares each Space's `storage_bytes` counter with the bytes its files and branches hold, once per retention sweep, one short transaction per Space (statement timeout, no lock that blocks writes); counter rows left on deleted Spaces are checked too. Each difference is recorded in the new `storage_usage_drift` table (migration core/12, backward compatible). `MIRABASE_STORAGE_RECONCILE`: `report` (default: record, log and count), `repair` (also correct a difference recorded on two runs in a row and at most max(64 MiB, 10%), and drop a deleted Space's counter; a correction never overwrites a write that changed the counter meanwhile), or `off`. `node dist/ops/column-backfill-cli.js storage --tenant <id> --space <id> [--apply]` compares one Space and, with `--apply`, sets its counter. A refund that would take the counter below zero is counted in `mirabase_storage_usage_release_clamped_total`. Alerts `MirabaseStorageUsageDriftNeedsOperator`, `MirabaseStorageUsageOrphanCounter`, `MirabaseStorageRefundClamped`.
- `MIRABASE_ROTATION_REBINDS_WORK` (`on`/`off`, default `off`): with `on`, rotating a key
  (`POST /v2/api-keys/{id}/rotate`) moves the old key's webhooks and unstarted tree jobs to the new key in the same
  transaction. Off keeps the earlier behaviour: they stay on the revoked key and are disabled when they next run.
  With `on`, a rotation of another principal's key (by the tenant root, or an Admin for an agent it created) keeps
  that principal's webhooks running; a delivery that was already in flight on the old key does not disable the
  webhook it moved.
- `governance/`: the commands that change keys, principals, delegations, Space memberships and Space ownership, in one
  module with one entry point (`governance/index.ts`). They run in the caller's transaction, take locks in a fixed order
  and (most of them) audit themselves; permission checks stay in the calling use case
  ([docs/architecture.md](docs/architecture.md)). No change to the API or the stored data.
- Processor versions. Each processing package exports the version of its output (parser, chunker with its
  parameters, tokenizer, locator), and every processing run records them (`processing_runs.processor_components`,
  shown as `components` in the Entry's lineage). `pnpm -C apps/mirabase-engine reprocess-stale` lists the Entries
  processed by an older version and, with `--apply`, reprocesses them at a limited rate. A change to a package's output
  without a version bump fails its golden test.
- `explain` on a context item can carry `origin`: the chunks the item was cut from and where its text is in the
  version, in code points. Only with `MIRABASE_CONTEXT_ITEM_ORIGIN=on`; the default (`shadow`) leaves responses as
  they were and counts, in `mirabase_context_item_origin_mismatch_total`, the items where the new matching and the
  first-sentence matching disagree.
- Plugins can add MCP tools: `api.mcpTool.register(tool)` in the module loaded with `MIRABASE_PROVIDER_PLUGINS`. A
  tool's `run` receives only a `forward` function that sends a request to `/v2` as the caller of the tool, so a tool
  can read and change exactly what its caller's key can. Plugin tools are listed on `/mcp` after the built-in ones,
  have a token budget of their own (500 tokens a tool with its output schema, 2,500 in all, at most 16) and are not part of the API
  description. Self-hosted only; see [Add a tool from a plugin](docs/develop.md#add-a-tool-from-a-plugin).
- `packages/plugin-api` (`@mirabase/plugin-api`): the plugin interface as a package without dependencies, with the
  conformance kit and `mirabase-plugin check`, which checks a plugin file without an engine.
  `templates/create-mirabase-plugin` scaffolds a plugin project. Neither is on npm yet; see
  [Package a plugin](docs/develop.md#package-a-plugin).
- File parser plugins. A plugin loaded with `MIRABASE_PROVIDER_PLUGINS` can register a parser for a text-like file
  type by extension or media type (`api.parser.register`). The parser runs in the extraction worker thread under the
  built-in parsers' time and memory budget; built-in formats cannot be claimed, and a file with a built-in extension
  is not matched by its declared media type. Example: an iCalendar (`.ics`) parser
  ([docs/develop.md](docs/develop.md#add-a-file-parser)).
- Processing hooks. `api.hooks.register` adds `beforeIngest` (keep, replace or reject the parsed text of a version,
  and replace its title, before anything is derived from it) and `afterRetrieve` (drop or rewrite the results of a context pack after the
  permission re-check; it cannot add one). Both fail closed. Example: a redaction hook for e-mail addresses and
  phone numbers ([docs/providers.md](docs/providers.md#hooks)). New processing failure codes `ingest_rejected`,
  `parser_plugin_failed` and `hook_failed`. With no plugin loaded nothing changes; the hosted service loads no
  plugins. Memories written with `POST /v2/memories`, lifecycle imports, search results and file reads are not
  covered by hooks yet.
- The engine's conformance kit checks parsers and hooks: `checkFileParser`, `checkBeforeIngestHook`,
  `checkAfterRetrieveHook` (exported from `adapters/registry/plugin-api.ts`; not in `@mirabase/plugin-api` yet).
- `./scripts/self-host.sh agent` connects an agent in one command: it issues the agent's own key, limited to one Space
  (`--space default` or a repository's `ext:<name>`, `--read-only`, `--name`), keeps it in `~/.config/mirabase/`
  (mode 600, never printed) and prints the MCP lines for Claude Code, Codex and every client on the machine. The
  agent, its Space and its key appear in the console. `./scripts/self-host.sh console` opens the console
  (`mirabase web --open`) with the stack's address and root key. Both take `--starter`.
- The installer checks the port before it downloads anything, and the free disk before a new install or an upgrade
  (a start of an install already in place needs no new room), downloads the embedding model and the other images
  while it pulls the engine image, tries a pull that stops twice more (finished layers are kept; an image that is not
  published is not tried again), and, without a terminal, prints the pull's progress every minute. The checks of local
  ports and of the local API bypass a proxy set in the shell (`http_proxy`), which would otherwise answer for
  127.0.0.1. A start that fails runs `doctor --starter`. A
  `MIRABASE_PORT` given to the installer is kept in `.env`. It ends with the commands that connect an agent and open
  the console.
- `doctor` says when the embedding model download failed (it reported `embed-model finished` whatever its exit code)
  and what to do, says which service is only waiting for another, and checks the console's CLI and the agent's key in
  `~/.config/mirabase/agent.env` (accepted, for this server, private), with or without quotes around the values.
  When `agent` fails after the agent was created, it revokes the key it issued and clears the agent's capabilities.
- A self-hosted install runs the optional layers Mirabase Cloud runs. The starter, the one-machine stack, the Helm
  chart and the AWS template turn on the knowledge layer, relations between memories, the profile of a Space, task
  records, memories next to their passages and memory dreaming (`MIRABASE_KNOWLEDGE_MAP`, `MIRABASE_MEMORY_LINKING`,
  `MIRABASE_MEMORY_PROFILE`, `MIRABASE_EXPERIENCE`, `MIRABASE_MEMORY_EVIDENCE`, `MIRABASE_MEMORY_DREAMING`); each can be
  set to `off`. Dreaming makes no model call unless `MIRABASE_MEMORY_DREAM_D4` is also on, which stays off. The model
  setup (`./scripts/self-host.sh models`, `./scripts/setup-models.sh`) adds knowledge topics after a real chat model has
  passed its check. An existing one-machine install gets the layers its `engine.env` does not
  name on the next `./scripts/self-host.sh up` (or `upgrade-env`); a line you set is never changed.
  See [Optional layers](docs/configuration.md#optional-layers).
- `mirabase web` run inside the checkout of a one-machine stack without `MIRABASE_API_KEY` uses `.self-host/root-key.json` (private files only; the path
  is printed, never the key).
- The console has a **Connected agents** page for agents that use API keys, in `mirabase web` and on Mirabase Cloud:
  each agent with its Spaces, role, write mode, keys and the client it last used. In `mirabase web` you can set an
  agent read-only, require review of its writes, add or remove a Space and disconnect it, and the page lists the
  agent applications configured on this computer. "Connect an agent" now takes several Spaces and offers
  "Read and write with review" ([Connected agents](docs/mcp.md#see-and-change-what-an-agent-reaches)).
- A Space's extraction settings: `extraction` on `PATCH /v2/spaces/{id}` takes standing `instructions` for memory
  extraction (up to 2,000 characters) and up to 20 custom memory `types`, each with a name, a description and
  optional typed attributes. A memory extracted with a type carries `custom_type` and `attributes` on
  `GET /v2/memories`, on the `memory` of a search hit or a context item, and on the `memories` of a search with
  `output: "memories"`. Nothing is set by default and extraction is then unchanged. Only the Space owner sets the
  settings; other members of the Space read the types, never the instructions. The types are memory types: entities
  are not classified by them. See [Core concepts](docs/concepts.md#extraction-settings). In the SDKs: `spaces.update(id, { extraction })`.

- `docs/components.json` lists the components of Mirabase (the three layers, the context compiler, the API, the
  clients, self-hosting) with their code, labels and guides. The Engineering Overview at
  [mirabase.io/roadmap/overview](https://mirabase.io/roadmap/overview) is drawn from it, and the README, `ROADMAP.md`,
  `CONTRIBUTING.md` and the issue chooser link there. `node scripts/docs/check.mjs` checks the list against the
  repository. New label `area/console`.
- `LLM_MAX_INFLIGHT` states how many requests a model server handles at once. When it is set, the engine sends an
  endpoint at most that many requests at a time, sends a long file's extraction windows that many at a time and
  distils that many files at once. Unset, nothing changes. `LLM_IDLE_TIMEOUT_SECONDS` sets how long the engine waits
  for a silent model server (default 120).
- `./scripts/setup-models.sh --provider lmstudio` connects an LM Studio server on this machine, with the same context
  check as for Ollama. The Ollama and LM Studio presets write `LLM_MAX_INFLIGHT` (1 and 4, each server's default)
  and longer waits. [Use a local model](docs/local-models.md) is the new page for all of it.

### Changed

- The all-in-one image (`mirabase/mirabase`) also starts as an ordinary user, for example `docker run --user 1000` or a
  host that never runs containers as root. Started as root it behaves as before; started as another user it runs
  PostgreSQL, the embedding model and the engine as that user and keeps the database socket under the data folder.
  `fetch-model.sh` takes the model folder from `MODEL_DIR` (default `/models`).
- The integration packages resolve `tar` 8.1.2 instead of 7.x, which clears the advisories reported against tar 7.
- A memory's source quote is located inside the distillation window it came from, so a sentence that appears twice in
  a document is anchored where it was quoted rather than at its first occurrence. Quote text has one home
  (`observations`); provenance rows name it and the document their byte range belongs to.
- The memory graph's third layout is called Grid (it was Overview), in the console and in the README.
- The self-hosting docs describe the local console as it now is: Connected agents with each agent's Spaces, API keys, Space access, Members and Reviews, with only sign-in and billing left to Mirabase Cloud. The self-hosting page (also on mirabase.io) shows `self-host.sh agent` and `self-host.sh console`, and connects LM Studio as well as Ollama. Every README translation has the agent and console step. The Docker Hub copy of the image is named only for releases whose notes list it.
- The README opens with the Quickstart: the choice between self-hosting and Mirabase Cloud, and a setup prompt for
  any coding agent that can run shell commands. Contents is a nested outline.

### Fixed

- The installer says before it pulls the engine image (about 600 MB) and shows Docker's progress on a terminal; it
  used to stay silent for as long as the pull took, which on a slow network is many minutes. It also names the
  command that shows the embedding model download. The documentation gives the download size instead of "about a
  minute".
- The embedding model download moves to the next source after one minute under 500 KiB/s, without retrying the slow
  one. It used to wait for under 100 KiB/s and retry twice: in one first start that was 7 minutes on a slow source
  before the next one delivered the file in 34 seconds. When the last source fails too, a source that was only slow
  finishes the file without the speed limit.
- A model server that refuses `response_format` gets the request again without it, instead of failing every memory
  extraction.
- A `<think>` block at the start of a reply, which LM Studio and other local servers send inline, no longer ends up
  in answers, summaries and memories.
- A model server that is not running is reported as that, with its address, instead of as `fetch failed`.

## [0.11.3] - 2026-12-10

Fixes from an outside review of 0.11.1 on the starter with small local models, and file writes in
the console. 0.11.2 was tagged but not published: its release stopped on a console test that belongs to Mirabase
Cloud's console and had been left in this repository. 0.11.3 is that release with the test left out.

### Breaking changes

None.

### Migrations

None.

### Added

- `GET /v2/spaces/{space_id}/processing` carries `reembedding` (`pending` Entries and `passages`) while passages of the
  Space wait to be embedded again after the embedding model changed. Before, only the engine log said when that work
  was done.
- Console (`mirabase web`), Files page: upload files with the picker or by dropping them on the list or on a folder
  row, create a folder, create a text file, and edit a text file of up to 1 MiB. A new file never replaces one that is
  there (the page offers Replace); an edit is saved only if nobody changed the file since it was opened. Files larger
  than 16 MiB go up in parts. The actions are disabled with the reason for a key without `knowledge:write`, for a
  viewer, and outside the key's write root.
- `mirabase web` forwards `PUT /local-objects/p/<token>` to the engine, so the console can send the parts of a large
  upload to the local object store. Other methods, other signed URLs, deeper paths and queries are refused.
- Go SDK: `Entries.ListVersions`, `Entries.Revert` and `Entries.Restore`.
- Documentation: the pages that are also published on mirabase.io (quickstart, concepts, self-hosting overview, and a
  new "Develop and extend" page, in English and Chinese) have one source under `docs/`, in a page format
  `docs/contributing-docs.md` describes. `node scripts/docs/check.mjs` checks that they parse, match in both languages
  and link to what exists; CI runs it. The curl walk-through moved to `docs/walkthrough.md`.
- `pnpm dev` starts the development stack and the engine in one command, and `pnpm check` runs lint, typecheck and the
  unit tests; `CONTRIBUTING.md` names them.
- A film of the console's memory graph for the README (`docs/assets/films/console-graph.gif` and a still), with the
  script that records it from a fictional sample Space.
- `./scripts/self-host.sh doctor`, `up`, `./scripts/setup-models.sh` and `scripts/install.sh` warn when
  `MIRABASE_PORT` is a port `fetch` refuses (4190, 6000, 10080 and others): browsers and Node.js, and so the console
  and the TypeScript SDK, fail there with `bad port` while `curl` works. `doctor` also says whether its port comes
  from the shell or from `.env` when the two differ.
- `./scripts/setup-models.sh --no-rollback` keeps settings that fail the check.

### Changed

- The README shows the console's memory graph in each of its three layouts (Spiral, Ribbon, Overview), as folds
  that open one at a time. `docs/assets/record-graph.mjs` records each layout (`--layout`) and the Ribbon with reduced
  motion.
- The license notices (`NOTICE` of the repository, the SDKs, the CLI, the integrations and the Claude Code plugin,
  and the License section of the README) name the copyright holder: Miramira (Shanghai) Co., Ltd.

### Fixed

- **A memory that the file does not support is no longer stored.** With a very small model, a file could be distilled
  into a confirmed memory that was an example sentence of the extraction prompt ("The product cache design sets the
  Redis TTL to 120 seconds."). The prompt no longer contains example statements, and every distilled fact is now
  compared with the text it came from: a fact whose words are not in the source (15% of them with a quote that
  stands in the text, half without) is dropped and counted in the log line `distill.ungrounded_facts_dropped`. This
  applies to every model.
- Memories about different tickets or codes (`NEBULA-77`, `NEBULA-78`) from different conversations are no longer
  shown as one replacing the other when the model gave them the same generic subject and verb: statements that name
  different identifiers besides their subject and value are different attributes.
- `./scripts/setup-models.sh` no longer leaves a wrong key or model name active. It checks the new settings from
  inside the running engine before it writes anything, and when the check after the restart fails it puts the previous
  settings file back, restarts with it and exits with a status other than 0 (also when the stack does not start, and
  when the script is interrupted between the write and the check).
- An edit that extends a sentence ("the TTL is 120" to "the TTL is 1200 seconds") no longer rewrites the old memory in
  place under its id: the old value is kept as superseded and linked to the new one, as for any other changed value.
- Console: Edit on a file's card is offered inside the key's write root (it was disabled for every file when the key
  had one).
- `integrations/js/vercel-ai/README.md`: the first example used a `model` it never defined.

## [0.11.1] - 2026-12-09

Fixes from the first field test of 0.11.0: the engine, the starter's scripts, examples, console and documentation.

### Breaking changes

None.

### Migrations

None.

### Changed

- The Compose files (`compose.quickstart.yml`, `docker-compose.yml`) start the published engine image of the release instead of building it from the checkout (`main` pins it by digest); `MIRABASE_IMAGE=mirabase-engine:local` with `up -d --build` runs an image built locally. The documentation describes the released packages, the installer and the CLI install channels.
- The examples' `.env.example` files point at the starter (`http://127.0.0.1:4010`) instead of the source stack (4379), and say how to switch. `examples/quickstart.mjs` uses the published `@mirabase/sdk` (`npm install --prefix examples --no-save --no-package-lock @mirabase/sdk`) and falls back to an SDK built from the checkout; the Python and shell quickstarts load the starter's address and key.
- `scripts/setup-models.sh` takes `-p`/`--project-name` for a starter that runs under another Compose project name, as `docker compose -p` does.
- `POST /v2/spaces/{id}/ingest` with `kind: "conversation"`: a batch identical to one the same writer already stored in the Space (same `session_id`, messages, title, metadata, memory settings and attachments) returns that batch's receipt with the new field `deduplicated: true`, and nothing is written, charged, queued or distilled. A client that retries with a new `Idempotency-Key` after lost responses no longer stores the conversation, and its memories, several times. Texts and URLs are unchanged. Batches stored before 0.11.1 are not matched.
- `503 answer_not_configured` names the command that connects a model (`./scripts/setup-models.sh` or `./scripts/self-host.sh models`).
- The README, in all seven languages, starts with the install commands and the Quickstart: let a coding agent set it up, run the installer, or use Mirabase Cloud; connecting an agent, the SDK install table and where to find the full API follow. Why Mirabase is shorter and comes after How it works.

### Fixed

- When a file is edited and distilled again, the memories of sentences that did not change keep their ids, even when the model rewords and renumbers its facts; before, such a memory came back under a new id and the old id returned 404.
- The starter keeps serving when the database closes the connection that holds its single-replica lock (a database restart, for example); before, the engine exited on an uncaught error. It takes the lock again once the database is back.
- `scripts/install.sh`, `self-host.sh` and `setup-models.sh` stop at once when Docker's daemon cannot be reached even if `docker info` exits 0, as Debian's `docker.io` package does, instead of reporting 0 GiB of memory and an engine that never became healthy.
- `self-host.sh doctor` fails when less than 1 GiB of disk is free, warns below what the next step needs, also checks the file system where Docker keeps images and volumes when that is another one, and prints small amounts in MiB instead of "0 GB".
- `setup-models.sh` and `self-host.sh models` accept an Ollama model named without its tag (`qwen2.5` for `qwen2.5:latest`), as `ollama run` does.
- The console's file history falls back to the file's own version list on a deployment without the knowledge map, such as the starter, instead of saying that version history is not available.
- `claude mcp add` in the README, `docs/mcp.md`, `docs/quickstart.md` and the setup steps for coding agents passes `--scope user`; without it the server was available only in the directory where the command ran.
- Documentation: `mirabase web` takes `--addr`, not `--host`; a self-hosted engine has a console (`mirabase web`); `MIRABASE_TOP_K` is not a request field (search takes `limit`); the README says how to run the TypeScript snippet (ESM); `self-host.sh models` needs `--yes` or `--provider` without a terminal; the migration importer's README shows how to check that memories arrived (a plain search leaves memories out).

## [0.11.0] - 2026-12-09

The first public release.

### Breaking changes

- The one-machine Compose stack (`docker-compose.yml`) runs Qdrant 1.20.3 instead of 1.12.5 and SeaweedFS 4.57 instead of 3.80. Qdrant converts its data only from the previous minor version, so an installation from 0.11.0-rc.3, or from `main` before this change, starts each minor version in between before the new engine. SeaweedFS reads a new signing key, `.self-host/objects.env`, which `./scripts/self-host.sh init` writes; Compose does not start without it. The steps are in [docs/self-hosting.md](docs/self-hosting.md#upgrading). The starter, the Helm chart and the AWS CloudFormation template run neither and are not affected.
- The starter (`compose.quickstart.yml`) no longer connects the stand-in model by itself. With no model chosen, files, versions, search and context packs work, `POST /v2/retrieval/answer` returns `503 answer_not_configured` and no memories are extracted. `./scripts/setup-models.sh` asks which model to use; `--provider stand-in` connects the stand-in, as the examples and CI do. A starter from an earlier checkout keeps its data; files it stored with the stand-in keep the stand-in's memories until `starter redistill` (below) replaces them.

### Migrations

Migration core/4 (`branch-node-occurred-at`) adds a nullable `occurred_at` column to `branch_nodes` and `branch_checkpoint_nodes`. It is backward compatible: a rolling upgrade works, and `node dist/migrate.js` runs it.

### Added

- `mirabase web` serves the Mirabase console on a loopback address: the application Mirabase Cloud serves as its console (`apps/developer-console`), built without accounts, teams and billing. Overview, Files, Memory, Context, API keys with "Connect an agent" (a key for one agent, limited to one Space), Spaces, Request logs and Processing. The page never holds the API key; it works with a self-hosted engine and with Mirabase Cloud ([the console](docs/sdks.md#the-console)). The console is compiled into the release binaries and the npm packages; a binary built without it serves the dashboard below.
- `mirabase web --classic`: the smaller local dashboard (queue and usage, agent hosts and keys, Spaces and files, retrieval). Contributed by 千逐 in [#1](https://github.com/mirabase/mirabase/pull/1); the console is served under the protections it introduced (loopback only, a one-time page token, `Host` and `Origin` checks).
- `models-setup-cli` (the model setup for Windows without WSL) takes `--provider stand-in`, as `setup-models.sh` does.
- `node dist/starter/main.js redistill` queues the starter's files that were stored with no model, or distilled by the stand-in, for the model that is connected now; `setup-models.sh` counts them and offers to run it.
- `setup-models.sh --embedding ollama` uses an embedding model in Ollama on this machine, which is many times faster than the bundled model on a laptop.
- `MIRABASE_QUERY_EMBED_WAIT_MS`: how long search and context wait for the query's embedding before they answer from word matches with `partial: true` (2.5 seconds on the starter; unset waits until the deadline).
- The starter's banner names the engine version and the commit the image was built from, and says when the image was not built from this checkout (another engine version, or other engine sources), with the command that rebuilds it; `env` says so too. `compose.quickstart.yml` mounts the checkout's engine sources read-only for the comparison; the image keeps a digest of the sources it was built from, so an installation from a release archive and a published image compare as well. The commit comes from the build argument `MIRABASE_SOURCE_REVISION`, which the release workflow sets; a local build without it says "commit not recorded".
- `mirabase sync --once` ends with a summary: how many files were uploaded, left unchanged, deleted and downloaded, and the `mirabase branch merge … --message … --space …` command that brings the changes into the main line.
- `models-check --deep` (`setup-models.sh --check --deep`, `self-host.sh doctor --deep`) reads a small generated image with known text through the configured OCR and reports `ok`, `warn` (part of the text) or `failed`; without OCR the row says `not configured`.

### Changed

- Where `MIRABASE_EMBED_MAX_INFLIGHT` limits embedding calls (the starter and the one-machine stack set it), indexing leaves one of them to queries, so a search no longer waits behind a bulk import. On the starter, a file's summary and memories start 10 and 30 seconds after it is stored, and `MIRABASE_MEMORY_EVIDENCE` is on.
- The CLI's `sync` and `mount` leave out `.obsidian/`, `.trash/`, swap, lock and backup files, `*.tmp`, `Thumbs.db` and `desktop.ini` by default; `.mirabaseignore` brings one back with `!`.
- `partial` now means "weaker than this deployment normally gives". A deployment without a reranker (the default on the starter and the one-machine stack) no longer returns `partial: true` on every search, context and answer response; its scores are still fused rank scores, not relevance, and `min_score` is not applied. `partial: true` still reports a query embedding that did not arrive in time, and a configured reranker that failed, timed out or was skipped.
- Context packs: when memories come attached to the passages they were distilled from (`items[].memory`), `route.sources` reports the `memory` source with `why: "attached_to_items"` instead of `no_candidates`.
- Dates given to the model carry their weekday, computed by the server: the `Date:` line of a memory extraction (`Date: 2026-12-09 (Wednesday)`) and the times of the evidence an answer is written from. A file already distilled is asked about again the next time it is edited or re-distilled.
- Search: a hit whose text repeats an earlier hit's from another file (one file stored at several paths) moves behind the other hits, so copies no longer hold the first ranks. Every copy is still in the result.
- With `MIRABASE_MEMORY_EVIDENCE` on, a question with a vague word for the recent past (`最近`, `近期`, `前几天`, "recently", "lately") is read as a soft window of the last 30 days (7 for "a few days"), with half the boost of a stated range.
- The CLI's `sync` sends each file's modification time as `occurred_at`, and a branch write now takes `occurred_at` (`PUT files?branch=…&occurred_at=…`, a `files/batch` item, an upload completion on a branch): it stays with the file on the branch and lands on the Entry when the branch is merged, so "recently" tells an imported library's files apart by when they were written, not when they were imported. A file whose time is before 1970 or more than a day ahead is sent without one. `metadata` and `memory_exclude` are still main only. Migration core/4 adds a nullable `occurred_at` column to `branch_nodes` and `branch_checkpoint_nodes`; it is backward compatible, so a rolling upgrade works.
- The READMEs open with the files-to-memory film and the four layers; the terminal recording is in the Quickstart.
- `docker-compose.yml`: Qdrant 1.20.3 and SeaweedFS 4.57, whose S3 gateway refuses admin calls without a token signed with the key in `.self-host/objects.env`.
- The starter banner's `eval "$(… exec -T engine node dist/starter/main.js env)"` line has `-T`: without it the output read by `eval` ends its lines with carriage returns.
- A memory extraction that fails and will be retried is logged at `warn` (`job.failed` with `retry: true`); only the last attempt is logged at `error`.
- docs: `LLM_CLASSIFY_*` is marked as having no effect on the developer API, and [Configuration](docs/configuration.md) says that `MIRABASE_MEMORY_EVIDENCE` is on in the starter and off in the one-machine stack, and why.

### Fixed

- `POST /v2/retrieval/search` no longer answers `409 evidence_changed` when a file's summary or memories land while the search runs; like context, it redoes the search once. The starter's demo hit this on a fresh install.
- Linux: `./scripts/self-host.sh doctor`, `up` and `setup-models.sh` tell a missing Docker from one the user may not use (the `docker` group), name the socket they could not open, and check that containers can reach each other (a host firewall with `FORWARD DROP`, such as iptables-legacy, blocks the stack). A failed database connection names the host and port it tried.
- `POST /v2/retrieval/context` with `query` instead of `task` says "context takes `task` (search takes `query`)"; the READMEs' first call shows both.
- `self-host.sh` runs on the bash 3.2 that ships with macOS.

## [0.11.0-rc.3] - 2026-12-08

Release candidate of 0.11.0, the first public release. The tag `v0.11.0-rc.2` exists but published nothing: its release run
stopped on a workflow error, fixed in this candidate.

### Breaking changes

None.

### Migrations

A new installation runs every migration once (`node dist/migrate.js`).

### Added

- Engine serving the developer API (`/v2`) and an MCP server (`/mcp`, with toolsets; versions, diff, revert, branches and proposals are MCP tools too): Spaces, path-addressed files with immutable versions, diff, lineage and revert; branches with checkpoints, rollback and merge (all at once or not at all up to 1,000 paths; larger merges run as a resumable background job); proposals; trash and restore; uploads; imports and exports; webhooks; change feed.
- Retrieval: hybrid lexical and dense search with optional reranking, context packs within a token budget, and answers whose citations name file versions and that abstain without evidence.
- Memory: memories distilled from files and conversations, with provenance, review, correction and forgetting; a memory you wrote or corrected can be undone within 30 minutes.
- Access control: principals for people and agents; API keys limited by capability, Space, tag and expiry; directory limits on a principal's Space membership; audit events.
- Limits you set: per-key request rates, concurrency and per-tenant quotas (`MIRABASE_DEVELOPER_*`); `0` removes the storage and monthly-write quotas ([docs/configuration.md](docs/configuration.md#limits)).
- TypeScript SDK (`@mirabase/sdk`), Python SDK (`mirabase`) and Go SDK (`sdk-go`).
- Integration packages, released with the SDKs under the same version: for the Vercel AI SDK, LangChain.js, LangGraph.js, Mastra and the OpenAI Agents SDK on npm (`@mirabase/vercel-ai`, `@mirabase/langchain`, `@mirabase/langgraph`, `@mirabase/mastra`, `@mirabase/openai-agents`), for LangChain, LangGraph, LlamaIndex, CrewAI and the OpenAI Agents SDK on PyPI (`mirabase-langchain`, `mirabase-langgraph`, `mirabase-llamaindex`, `mirabase-crewai`, `mirabase-openai-agents`), an installer of MCP host configs (`@mirabase/mcp`) and an importer of Mem0, Zep and Letta exports (`@mirabase/migrate`).
- Go CLI that syncs a directory with a Space or mounts one with FUSE. The Claude Code plugin and the Codex instructions are in [mirabase/skills](https://github.com/mirabase/skills).
- One-line installer for the starter (`scripts/install.sh`): downloads the latest release without Git, uses its published engine image, starts it, and upgrades an install in place after a backup.
- Starter deployment (`compose.quickstart.yml`: the engine, PostgreSQL, a stand-in chat model and a small embedding model), local stack for contributors (`pnpm dev:stack`), container image, Docker Compose file for one machine, Helm chart, AWS CloudFormation template, migrations as a separate step, Prometheus metrics.

[Unreleased]: https://github.com/mirabase/mirabase/compare/v0.11.1...HEAD
[0.11.1]: https://github.com/mirabase/mirabase/releases/tag/v0.11.1
[0.11.0]: https://github.com/mirabase/mirabase/releases/tag/v0.11.0
[0.11.0-rc.4]: https://github.com/mirabase/mirabase/releases/tag/v0.11.0-rc.4
[0.11.0-rc.3]: https://github.com/mirabase/mirabase/releases/tag/v0.11.0-rc.3
