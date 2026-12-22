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

### Breaking changes

- TypeScript and Go SDKs: an answer-stream event over the size limit (16 × 1024 × 1024 UTF-16 code units in
  TypeScript, bytes in Go) now fails with `stream_event_too_large` and is not retryable. In TypeScript it is a plain
  `MirabaseError` (before, a retryable `MirabaseConnectionError`), and the events completed before it in the same read
  are delivered first. In Go it was a retryable `stream_ended`; it still matches `ErrConnection`, but `IsRetryable`
  now returns false. In both SDKs the limit now counts the line breaks between `data:` lines, so an event of many
  empty `data:` lines no longer gets past it; it also holds for an event that arrives whole in one read, and a `data:`
  line split across reads counts only the data it adds.
- SDKs: an empty or whitespace-only Space id is refused in more places with `invalid_space_id` before a request is
  sent, instead of being replaced by another Space or sent as is. This extends the check on `space()` and the client
  options, listed under Fixed for TypeScript and Python.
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

### Added

- `@mirabase/n8n-nodes-mirabase` (`integrations/js/n8n/`, private until #226 is complete): an n8n community node with the
  `Mirabase API` credential (tested on `GET /v2/whoami`) and the File (write, read, list, delete) and Retrieval
  (search, context pack, answer) resources. It has no run-time dependencies and builds to CommonJS for n8n. The rest of
  #226 follows.
- `mirabase-llamaindex` now provides `mirabase_tools` for agents to search, answer with citations, read, write and list files.
- `@mirabase/migrate`: the `graphiti` source also reads the Graphiti REST server's responses (`{ facts }` from
  `POST /search` or `/get-memory`, the episode list from `GET /episodes/{group_id}`), not only a Cypher dump of the
  graph. A facts file saved as `<group_id>.json` files its facts under that group (they name none), or `--owner
  <group_id>` does; message episodes become one conversation per group.
- Dify plugin scaffold with credential validation, file search and cited answers. Search and Answer prompt for a Space ID when the key has no default Space ([guide](docs/integrations/dify.md)).
- TypeScript and Python SDKs: `files.write` takes `message` and `baseVersionId` (`base_version_id` in Python), and `files.edit` takes `message`. They are sent as the `message` and `base_version_id` query parameters of `PUT /v2/spaces/{space_id}/files` and `PATCH` (only when given). A file over 16 MiB with `message` or `baseVersionId` is refused with `MirabaseConfigError` before anything is sent, because the multipart completion cannot carry them.
- Go SDK: `FileWriteParams.Message` and `BaseVersionID` are sent as the `message` and `base_version_id` query parameters of `PUT /v2/spaces/{space_id}/files` (only when set), as in TypeScript and Python, and `FileWrite` has the reply's `BaseVersionID` and `StaleBase`. A file over `MaxPutBytes` with either one is refused with `upload_unsupported_option` before anything is sent, by `Files.Write` and `Files.Upload`, because the multipart completion cannot carry them.
- Go SDK: `Jobs.Cancel` stops a queued or running job (`POST /v2/jobs/{job_id}/cancel`), like `jobs.cancel` in TypeScript and Python.
- MCP: a Gemini CLI host guide and copy-paste `settings.json` under `integrations/mcp/hosts/gemini-cli/`.
- Docs: a page for each agent on your computer (Claude Code, Codex, Cursor, VS Code, Windsurf, Claude Desktop, Gemini CLI and DeepSeek Harness, under `docs/integrations/`), and a [comparison](docs/comparison.md) of open-source memory and context systems.
- MCP: a goose host guide and copy-paste `config.yaml` under `integrations/mcp/hosts/goose/`.
- `@mirabase/migrate`: `markdown` source (also accepted as `obsidian`) for Markdown folders and Obsidian vaults
  (`npx @mirabase/migrate markdown <folder>`), with automatic detection of `.obsidian/` vaults and Markdown folders with
  attachments. An `.obsidian/` folder inside another dot-folder, such as `.trash/`, does not mark a vault. An empty
  `.obsidian/` marks a vault in a folder on disk but not in a zip, which keeps no empty folders. A Markdown folder or
  file named together with a folder of `.txt` files is read with `markdown`, and a Markdown folder named together with
  a file detected as generic rows is read with `generic`; the `Detected:` line names each kind of input.
- `@mirabase/migrate`: the `mirabase-migrate` command accepts `langmem` as another name for `langgraph`.
- `@mirabase/migrate`: `mirabase-migrate -v` prints the version, like `--version`.
- MCP: `mirabase-mcp --version` prints the package version, `mirabase-mcp help` prints the usage, and the usage describes every flag.
- TypeScript and Python SDKs: `files.read(path, { view: "text", offset, maxChars })` and `entries.content(entry, { view: "text", offset, maxChars })` read a window of a long text, and Python's `files.view(path, "text", offset=..., max_chars=...)` and `entries.content(entry, view="text", offset=..., max_chars=...)` do the same. The reply's `content_window` gives `next_offset` for the next window; before, only `mb.raw` could ask for one.
- CLI: `mirabase completion bash|zsh|fish` completes the agent host after `mirabase connect` (`claude-code`, `codex`, `cursor`, ...), from the same list `connect` accepts.
- The starter's `node dist/starter/main.js help` (also `-h` and `--help`) lists its four commands, `serve`, `env`, `demo` and `redistill`, and exits 0; before, it was refused as an unknown command with exit code 2.
- Go SDK: `VerifyWebhookSignature` and `ParseWebhook` check the `Mirabase-Signature` header (HMAC-SHA256, a five-minute tolerance, key rotation, an empty secret fails closed), so a Go service no longer writes the check itself.
- Go SDK: `Spaces.Update` renames a Space or changes its description, external id, extraction settings or `RequireIfMatchForAgents` (`PATCH /v2/spaces/{space_id}`), as the TypeScript and Python SDKs already do.
- Go SDK: `SearchParams.Output` (`"memories"` returns the memory statements the hits stand for, in `SearchResult.Memories`) and `Weights` on `ContextParams` and `AnswerParams`, as the TypeScript and Python SDKs have them.
- Go SDK: `Files.Versions(path, params)` lists a file's versions by path (`GET /v2/spaces/{space_id}/files/versions`), newest first, as the TypeScript SDK's `files.versions` does.
- TypeScript and Python SDKs: `changes.list` and `changes.watch` take the change-feed filters `actorId`/`actor_id`,
  `excludeActor`/`exclude_actor`, `sessionId`/`session_id` and `connectionId`/`connection_id`, and `changes.activity`
  takes the first three, so an agent can skip its own writes with `excludeActor: "me"` / `exclude_actor="me"`.
- Examples: `examples/timneh-preview` previews one Timneh note sentence as a first `mira.files.write` offline: cancel builds no request, and a changed or inactive entry is skipped.
- Go SDK: the short path `Client.Remember`, `RememberMessages`, `Recall` and `Forget` stores and recalls memory in one line each, with the defaults of `remember`, `recall` and `forget` in the TypeScript and Python SDKs (their options to wait for search and for memories are not ported yet).
- `@mirabase/migrate`: a `claude-code` source. `npx @mirabase/migrate claude-code ./my-project ~/.claude/projects/<project>/memory`
  imports a project's `CLAUDE.md` (or `AGENTS.md`), `CLAUDE.local.md` and `.claude/rules/`, and its auto-memory folder,
  as files under `/imports/claude-code/<project>/`. Only those paths are opened: `settings.json`, credentials and
  session transcripts are never read, and `@` imports are listed, not followed. Symbolic links are followed only to
  a Markdown file inside the folder that was named; the others, and links to the project folder, are listed as left out. `--name` names the project. A
  project that has both `CLAUDE.md` and `.claude/CLAUDE.md` stops the run before anything is sent.
- `@mirabase/migrate` recognises a Claude Code project folder (one with a `CLAUDE.md`, `CLAUDE.local.md`,
  `.claude/CLAUDE.md` or a rule in `.claude/rules/` at its root) without being told the source.
- `@mirabase/vercel-ai`: `examples/answer-with-citations.ts` answers with `generateText` and `streamText` through `mirabaseAnswerModel`, with no model key, and prints each cited path; without an answer model it says `answer_not_configured` and how to connect one.
- Console: in an empty Space the Overview opens with one block to start from. Write a memory or upload files there, ask
  about them, and get an answer with its source; or copy one prompt that connects an agent and carries an API key made
  for that agent alone, limited to the Space. It shows how far processing is and says when the agent has connected.
- Console: the Overview lists what happened since your last visit: the agents that worked, with their requests and
  writes, and the files and memories that were added. The time of the last visit is kept in the browser.
- Console: an upload that meets the request rate limit (429 `rate_limited`) waits as long as the engine asks and goes on,
  up to five times per file, instead of failing.

### Changed

- Queue: a worker claims only jobs of the stages it knows. During a rolling upgrade, and after a rollback, the jobs of a
  stage that a newer release added wait for a newer worker. If a worker dies with such a job and no newer one takes it
  back within five minutes, it returns to the queue. Before, an older worker claimed such a job, could not read it, and
  failed on it again at every claim, which filled the log and slowed down the rest of its queue.
- The npm and PyPI pages of every package open with what Mirabase is, what the package adds, where to get an API key or
  run your own engine, and links to the website, the documentation, the console and use cases, and
  most of them to an example. The
  `homepage` of the npm packages (the integrations, `@mirabase/mcp`, `@mirabase/migrate` and the CLI) and of the Homebrew
  cask is the matching page on mirabase.io, and every PyPI package has the same set of project links.
- The LangChain, LlamaIndex, CrewAI, OpenAI Agents, Vercel AI and Mastra README examples store something first, so they
  return a result in an empty Space.
- Migrate: folder imports (`markdown` and `generic`) and automatic detection now skip hidden dot-folders such as
  `.obsidian/` and `.trash/` without reading them, so an unreadable one stops neither. Detection makes one exception: it
  looks in a `.claude/` at the root of the folder for `CLAUDE.md` and `rules/`, which mark a Claude Code project. The
  imports count each hidden folder once as left out, an empty one on disk included (`hidden_folder`, shown as "hidden
  folders"; a dot-folder inside another counts with it). A `.git/` folder on disk is passed over without being counted,
  as before.
- `CONTRIBUTING.md` lists what a review checks before merging a pull request, and `AGENTS.md` sums it up for coding
  agents. The rule that a person claims one `good first issue` at a time is gone. The pull request template asks for
  one change per pull request, a test that fails without the change, and the same behaviour in the TypeScript, Python
  and Go SDKs.
- Anyone can open a blank issue, and there are short forms for connecting a tool and for sharing a use case. The bug,
  feature and documentation forms have fewer required fields.
- Go SDK: `Search`, `Context`, `Answer` and `AnswerStream` send an empty, non-nil `Spaces` as `space_ids: []`, as the TypeScript and Python SDKs do, so the service answers 422. Before, an empty slice read the pinned Space or every Space; leave `Spaces` nil, or set `AllSpaces`, for those.
- `@mirabase/migrate`: `mirabase-migrate --version` prints `mirabase-migrate <version>` instead of the bare version.
- Python SDK: `Mirabase.space_id()` can be called without an argument, like `mb.spaceId()` in TypeScript, and
  `AsyncMirabase.space_id()` is now a coroutine: `await mb.space_id()`. Before, it returned the id without `await`.
- `mirabase-openai-agents` accepts `openai-agents` up to 0.28 (it was below 0.26).
- `@mirabase/migrate`: the error for two files that would be written to one path now names both source files.
- The starter demo without a chat model now prints a compact context pack for the edited launch plan, its citation and
  its token count. The setup guide shows how a new client can check that version with read-only access to the demo
  Space, from the Compose starter and from the all-in-one image.
- Console: the agent prompts run the installer of 0.11.8, `npx -y @mirabase/mcp@0.11.8 install` (it was 0.11.7).
- The Compose files and the all-in-one image's default engine name the published 0.11.8 engine image by digest, and
  the clone lines of the README files and `docs/` name `v0.11.8`. The Docker Hub lines name 0.11.6, the newest
  version on Docker Hub.
- Console: every page of an empty Space (Knowledge, Memory, Context, Tasks, Request logs) names the same next step, "Add
  content", which opens the block on the Overview. Files has its upload bar.
- Console: the connect flow with every client is no longer on the Overview of an empty Space, which offers the one-prompt
  setup instead. It stays on Connected agents and Quickstart, and `/?start=<client>` still opens it on the Overview.
- Console: Recent activity lists what agents and other API clients did, from the request log, named by the agent. It
  listed audit events, most of them the console's own page views. Requests that came through the CLI are left out: the
  console `mirabase web` serves sends its own that way.
- Console, on a phone: a page's button (Refresh, New key, New Space) is on the title's row when it fits there. It took a
  row of its own under the description.

### Fixed

- A file deleted right after it was written no longer leaves a failed `index` job. The job, claimed before the delete, found
  the text already cleared, was tried three times and ended as failed, which counted as a processing failure.
- The link to the API page in the README of `@mirabase/sdk` and of `mirabase` on PyPI was relative to this repository and
  led nowhere from the registry pages.
- The README of `@mirabase/cli` describes the console that `mirabase web` opens, and says that `sync` pushes to a branch.
- Console: Connected agents lists a person's own API key once an agent has used it (the request log holds a request made
  with it over MCP), whatever the key is called; before, such a key was hidden unless its name started with "Agent · ".
  The person's other working keys are behind "Show other API keys", each with its last client, because requests from an
  SDK, the CLI or another HTTP client do not show whether an agent sent them.
- Console: Connected agents names Codex, Cursor and the other clients it knows by product, not by the name they send over
  MCP (`codex-mcp-client`); shows an agent whose writes all wait for review as "Writes need review" when it can also
  propose memories, and on Mirabase Cloud too; lists your own key without a Space limit once, under "All Spaces"; no
  longer counts an agent whose key expired as active; and gives one count of agents per Space in the diagram and the
  table, also above the 20 agents the diagram draws.
- Console: Connected agents no longer shows a team member's key as "Writes need review": a person's key writes directly,
  whatever the write mode of that person's membership. If the team list cannot be read, no key is shown as reviewed; on
  Mirabase Cloud, neither is a key issued with another API key, whose details say that review could not be confirmed. An
  agent with a Space that could not be read is no longer called read-only or under review, and an agent in a Space you
  are not a member of is listed under "Spaces not read" instead of "No Spaces". "No agent is
  connected" is shown only when every read succeeded; otherwise the page names the part that failed and the reason. A
  Member without connections is told that agents with API keys are visible to Owners and Admins only. An agent under
  review says in its details that the files it creates are written directly. `claude-code-router` keeps its own name.
- Docs: verifying a release image on ghcr.io with cosign 3 needs `--new-bundle-format=false`; the self-hosting guide and the release notes now say so.
- TypeScript SDK: `tree.snapshot()` and `usage()` now stop with `pagination_cursor_repeated` if the server repeats a page cursor.
- Webhooks: added shared test vectors under `sdk/test-vectors/webhooks/` across the TypeScript, Python and Go SDKs and the engine. TypeScript now rejects `U+FEFF` padding, headers over 1024 characters, leading-zero timestamps, and unpadded or whitespace-containing Standard Webhooks secrets; Python and Go now reject bare `t` tokens, `U+0085` padding, headers over 1024 characters, and leading-zero timestamps; the engine now rejects `U+FEFF` padding and whitespace around `=`.
- CLI: `mirabase connect` TOML editing now recognizes `""""` and `''''` multiline string closers instead of
  mis-tracking bracket depth and appending a duplicate `[mcp_servers.mirabase]` table, and no longer appends the table
  inside a file that ends in an unclosed multiline string, array, or inline table, leaving such a file unchanged.
- CLI: `.mirabaseignore` bracket classes such as `[!x]`, `[a/b]`, `[.-0]`, and POSIX classes (`[[:punct:]]`,
  `[![:digit:]]`) no longer match `/` or split on inner `]`, unknown `[:name:]` classes drop the rule as in git, a
  leading `]` or escaped `\]` in a class is a literal `]` instead of dropping or breaking the rule, and trailing-slash
  directory paths are normalized consistently.
- Engine: `GET /v2/versions/{id}/status` for a version blocked on a missing recognition step now names the step ("Text recognition for images is not set up on this deployment." or "Speech recognition is not set up on this deployment."), as the job already did, instead of the generic `not_configured` message (#336).
- CrewAI: `MirabaseMemory.recall` now uses a 3-second timeout by default, skips retries and pauses searches for
  30 seconds after three consecutive failures (#192).
- CLI: `MIRABASE_API_URL` refuses query strings, fragments, link-local and unspecified addresses, and treats numeric
  IPv4 forms (`134744072`, `127.1`) as the addresses they are.
- CLI: `Retry-After` parsing trims whitespace, accepts fractional seconds (`1.5`) and HTTP-date values, ignores
  negative or malformed values, and saturates overflowing durations.
- CLI and Go SDK: a `Retry-After` above 60 s is no longer slept through by `pull` (the error is returned, as in the
  SDKs) or by the upload queue (it tries again after 60 s); JSON reads wait out `Retry-After`; numeric loopback
  shorthand such as `http://127.1` is sent to `127.0.0.1`, which the cgo-free release builds can reach.
- CLI: tree, directory and branch listings (sync, mount, `ls`, `pull`, `branch`, `git`) stop with
  `pagination_cursor_repeated` when the server repeats a `next_cursor`, instead of looping forever.
- CLI: `mirabase git save` on an unchanged detached `HEAD` whose commit is not on any ref no longer uploads the history again; only new commits are bundled (#322).
- Python SDK: `tree.snapshot()` and `usage()` stop with `pagination_cursor_repeated` when the server repeats a
  `next_cursor`, instead of following it forever.
- Python SDK: `Paginator.to_list()` and `take()` return `[]` without fetching for a `NaN` or below-1 limit and round
  a fractional limit down, instead of reading extra items or every page.
- CLI: `branch` and `git` check the whole command line before reading `MIRABASE_API_KEY`, so a command line that cannot run exits with 2 even without a key; `branch`, `git` and `drain` refuse extra operands, `branch merge` checks `--on-conflict` on the client (an empty value, which the server took as `abort`, is now refused), `unmount --help` and `-h` print its usage, and `ls` with two paths names the extra path.
- Go SDK: `Pager.From(cursor)` now seeds the starting cursor in its visited-cursor set so a server repeating or
  cycling back to the starting cursor stops with `pagination_cursor_repeated` instead of fetching that page twice.
- Go SDK: the list of date-time request fields now matches the specification and the TypeScript and Python SDKs (no
  change to requests sent today).
- `@mirabase/migrate`: MemOS general-backend `{ id, vector, payload }` rows without a `memory_type` now become `decision` memories unless `preference_type`/`preference` is set or the row came from a preference collection, deleted rows are counted separately from archived rows (`deleted`), and a plan note reports when `vector`, `embedding`, `history` or `sources` fields were left behind.
- Go SDK: a base URL whose host is a link-local IPv6 address with a zone ID, such as `http://[fe80::1%25en0]`, is
  refused like the same address without the zone, as the Python and TypeScript SDKs already do.
- Go SDK: `Space` reads `extraction` and `require_if_match_for_agents`, so a value set with `Spaces.Update` can be read back from `Update` and `Get`.
- SDKs (TypeScript, Python, Go): an `agent` memory created without `space_id` now goes to the client's pinned or
  default Space, as a `project` memory does, instead of being sent with no Space. An `account` memory still carries
  none.
- `@mirabase/migrate`: importing `.`, `./` or `..` now uses the folder's real name (not `unnamed`) and writes the default state file beside the folder, so `.` and the full path share one log; a log an earlier run wrote inside the folder is still found. The first run after upgrading imports such a folder once more under its real name, and for sources that name a session or owner after the folder (such as `letta`) that includes its conversations; run `mirabase-migrate undo` on the old log first to avoid a second copy.
- `@mirabase/migrate`: `undo` forgets each memory and moves each Entry to the trash once, and counts each once, even
  when several records of the state file name it. A memory this import made that a later run found already there is
  no longer also counted as kept. `undoPlan()` now returns each memory and Entry once and counts `preexisting` per
  memory, not per record; a caller that carries out the plan itself should mark as undone every record that names the
  same id, as `undoImport()` does.
- `@mirabase/migrate`: changed items include the previous recorded content digest in their Idempotency-Key, so an
  import, edit and revert within the server's 24-hour window no longer replays the original import response.
- TypeScript SDK: multipart uploads now validate `part_size` and `part_number` bounds before slicing or looping and
  send the refreshed `required_headers` when re-signing an expired part URL after HTTP 403.
- TypeScript SDK: `verifyWebhookSignature` now rejects more than one `t=`, trailing data after a timestamp or
  signature, and a `NaN` or infinite `toleranceSeconds` or a `NaN` `nowSeconds` (which skipped the freshness check),
  matching Go and the engine; `verifyStandardWebhook` applies the same trailing-token and freshness guards and rejects
  an empty `webhook-id`, matching the Standard Webhooks reference libraries.
- Python SDK: the generated low-level methods now type `format: date-time` parameters as `str | datetime | None`, so
  `mypy src/mirabase` no longer reports `expected "str | None"` at the hand-written wrappers (#291).
- Python SDK: `as_of`, `reference_time`, `since` and `until` accept an aware `datetime` in their type hints, as they
  already did at run time, so type checkers no longer reject the documented use.
- Python SDK: `verify_webhook_signature` now rejects duplicate `t=` timestamps, `verify_standard_webhook` rejects an
  empty `webhook-id`, and both reject boolean or non-finite `tolerance_seconds` and boolean or `NaN` values for
  `now_seconds`.
- Python SDK: `files.write()` and `files.edit()` with `wait_seconds` now preserve `RequestOptions.on_response`,
  `FileStat` treats non-numeric `Content-Length` headers as `None` instead of raising `ValueError`, `occurred_at`
  rejects datetimes whose `utcoffset()` is `None`, and multipart uploads validate `part_size` and part numbers and
  use refreshed `required_headers` after HTTP 403.
- Go SDK: `Files.Upload` now rejects negative sizes, nil readers, truncated sources, and out-of-range upload part
  numbers instead of panicking on slice allocation, and sends the refreshed `required_headers` when re-signing an
  expired part URL after HTTP 403.
- The battle.training MCP example reads current ratings in `--live` mode and skips the write when a rating is missing.
- TypeScript SDK: a per-request `headers` option can no longer replace `Authorization`; the base URL refuses
  `[::ffff:0.0.0.0]` and a bare trailing `?` or `#`.
- Go SDK: a base URL that ends in a bare `#` is refused, like other fragments; before, it was accepted.
- Python SDK: per-request `headers` can no longer replace or duplicate `Authorization` (header names are matched
  case-insensitively with whitespace trimmed); lowercase `Idempotency-Key` or `Content-Type` headers are no longer sent
  twice; `error_from_body` tolerates a non-mapping `remediation` field; `Paginator.to_list()` with a limit of 0 or less
  returns `[]` without fetching.
- `mirabase-migrate` refuses options the chosen command does not read (`--space-prefix` without `--space-per-user`, `--out` or `--source-url` on an import, and flags `undo` and `pull` ignore) with exit 2, instead of ignoring them.
- CLI: `ls`, `mount`, `unmount`, `branch` and `git` now exit with 2 when the command line cannot be run as
  written (a missing argument or `--space`, an unknown `git` subcommand), as `cat` already did, instead of 1;
  server and environment errors still exit with 1.
- Go SDK: `AnswerStream` delivers a final event whose stream ends in a lone `\r` line ending (`...\r\r`) instead of
  failing with `stream_ended`.
- Go SDK: `Retry-After` is read as seconds only when it is plain digits with an optional fraction (`5`, `1.5`), matching
  the TypeScript and Python SDKs; `.5`, `5.`, `Inf`, `0x1p10` and `1_000` are ignored, and values too large for
  `time.Duration` saturate to the largest duration instead of wrapping negative.
- CLI: `mirabase pull` interrupted with Ctrl-C no longer crashes with `concurrent map writes`; files it had not reached
  are counted as failed and keep their manifest entries.
- TypeScript and Python SDKs: the answer stream delivers a final event whose stream ends in a lone `\r` line ending
  (`...\r\r`), instead of failing with "The answer stream ended before its final event."
- TypeScript SDK: `Paginator.toArray(limit)` with a zero or negative limit returns `[]` without fetching a page, instead of treating a negative limit as an unlimited list.
- TypeScript SDK: `Paginator.toArray()` and `take()` return `[]` without fetching for a `NaN` or below-1 limit, round
  a fractional limit down, and reject non-number limits (`take(undefined)`, strings, bigints) with `TypeError` instead
  of reading every page.
- TypeScript and Python SDKs: malformed `Retry-After` values such as `.5`, `5.`, `+5`, `-1`, `1.5.2` or `1,5`, and non-ASCII digits in Python, are ignored instead of being treated as a retry delay.
- `models-check-cli.js` now prints usage for `--help` or `-h` and rejects unknown arguments before making any
  billable model calls.
- Python SDK: the answer stream stops reading a server-sent event over 16 MiB (counted in bytes, the line breaks
  between `data:` lines included) and raises `MirabaseError` `stream_event_too_large` ("server-sent event exceeds the
  size limit", not retryable) instead of buffering it without bound.
- Python SDK: `AsyncMirabase.remember`, `recall`, `forget` and `whoami` take the same typed parameters and return the
  same types as their `Mirabase` twins, so async callers get the same autocompletion and type checking.
- The TypeScript and Python SDKs refuse an empty, whitespace-only or non-string Space id in `space()` and the
  `space`/`spaceId` (`space`/`space_id` in Python) client options before sending a request, with
  `MirabaseConfigError` (`invalid_space_id`). An invalid id used to fall back to the default Space or be sent as is.
- CLI: an error from a response that carries no request id, such as a proxy's plain-text error page, no longer ends
  in an empty `(request )`. The CLI trims white space around `MIRABASE_API_KEY` and `MIRABASE_API_URL`, as the Go SDK
  does, so a key or address pasted with a trailing line break works, `drain` included.
- CLI: `mirabase branch` now reports an unknown subcommand before checking required Space configuration, instead of misleadingly reporting that `--space` is required.
- Context Compiler now separates Chinese sentences that follow one another without a space when it selects a pointer and
  marks an older value with `newer_source`. An unrelated number in the preceding sentence could hide a change. When the
  selected sentence states no value, the sentences after it up to the first value are included, or else those before it
  back to the nearest value, within the pointer's 160 characters. Dates such as `2026年11月21日` and `11月21日` no longer
  count as values.
- Helm chart CI: the guard script (`deploy/helm/mirabase/ci/guards.sh`) now checks that the chart refuses
  `MIRABASE_DEVELOPER_BOOTSTRAP_DATABASE_URL` in `secret.values`, not only `MIRABASE_MIGRATION_DATABASE_URL`, so
  dropping either refusal fails CI. The chart itself is unchanged.
- Console: a memory written as one is no longer counted as a file on the Overview and Files pages, once the file list is
  loaded in full.
- Console: a memory cited by an answer on the Overview opens on the Memory page; its link led to Files.
- Console: the Overview of an empty Space no longer explains "From files to context", a section that appears with the first
  content. The explanation appears with it.
- Console: the sentence under "Try saying" in an empty Space is about the agent ("The agent looks it up in Mirabase
  first"). It was the agent's own line, "I'll look it up first".
- Console, on a phone: a memory cited by its own text and a long suggested question wrap instead of making the page wider
  than the screen, and the next step of an empty page is under its text, which had half a line beside it.

### Security

- CLI: `mirabase git save` no longer puts a `.env` or `.env.*` file, or a file that `.gitignore` ignores, into the
  working tree changes it saves when the file is outside the index, such as one taken out with `git rm --cached`; such a
  file was stored in the checkpoint even when the save logged `not saved`, and the restore failed with `working tree
  hash mismatch`. The `.env` rule now ignores case (`.ENV`). `--include-ignored` still saves these files, and files in
  the index are saved as before. A file added with `git add -f` despite `.gitignore` and not yet committed now restores
  and verifies too.
- CLI: `mirabase git save` no longer follows a symlink that stands where the index has a folder. It read the files of the
  link's target, such as an ignored `.env` or files outside the repository, and stored them under the folder's old
  paths. Those paths are now saved as deleted, which is how Git sees them, and `mirabase git restore` puts the symlink
  in the folder's place instead of failing with `directory not empty`.
- CLI: `mirabase git save` no longer saves Git stashes, with or without `--include-ignored`, and logs that it left them
  out. `git stash -u` keeps an untracked `.env` in `refs/stash`, and the history bundle carried it to the server. A
  restore of a new checkpoint therefore has no stashes; stashes in earlier checkpoints stay there and still restore.
  The bundle also no longer takes commits that only the detached `HEAD` of another linked worktree holds.
- CLI: `mirabase git restore` now confines overlay writes, deletes, and symlinks inside the working tree via `os.Root`,
  refuses overlay paths whose parent is a symlink, and rejects empty, root (`.`), absolute, and `.git` overlay paths so
  a manifest cannot overwrite `.git` metadata or escape through a symlink parent; `mirabase git save` skips paths with
  a case-insensitive `.git` segment to match.
- Webhook verification in the TypeScript and Python SDKs and the engine's reference verifier rejects an empty secret,
  so a receiver whose secret is unset no longer accepts payloads signed with an empty key. In TypeScript the verifiers
  return `false` instead of throwing; Standard Webhooks secrets that decode to no bytes, such as a bare `whsec_`, are
  rejected too.
- The engine and all-in-one images run Node.js 24.24.0 (they ran 24.19.0). This brings in the Node.js security releases
  24.22.1, 24.22.3 and 24.24.0, mostly fixes in TLS, HTTP and HTTP/2. The images stay on Alpine 3.23. They no longer
  carry npm, corepack and yarn in a lower layer: only the node binary and its entry point are taken from the Node image.
  An image built `FROM` the engine image therefore no longer finds Node's C headers, the `NODE_VERSION` and
  `YARN_VERSION` variables, or the `nodejs` command that the amd64 image had.
  Pull the new image to get this: no setting changes and no data is migrated for it.
- CLI: when no `mirabase mount` or `mirabase sync` is running for a workspace, `mirabase drain` checks
  `MIRABASE_API_URL` (or the address saved with the workspace) as the other commands do, so it refuses a plain-http
  address on a public host, a link-local address, or a query or a fragment instead of sending the key and the queued
  files there. `mirabase connect` applies the same check; after a query or a fragment, the MCP path it appends would not
  have become part of the path.
- Example `battle-training-mcp`: `saveLessonToMirabase` sends `AGENT_KEY` only to an https address or to plain http on
  `localhost`, `127.0.0.0/8` or `[::1]`, follows no redirect with it, and reports a write that became a proposal as
  `saved: false` with `reason: "proposal"`.
- Examples `mcp-setup` and `quickstart.sh`: the smoke test and the script send the key only to an https address or to
  plain http on `localhost`, `127.0.0.0/8` or `[::1]`, and the smoke test follows no redirect with it.
- TypeScript and Python SDKs: an `Authorization` header passed in an operation's input headers (`mb.raw.*({ headers })`
  in TypeScript, `client.http.send(headers=...)` in Python) is now dropped, in any case and with surrounding spaces or
  tabs, and the client's own API key is sent instead. Before, it could replace the key. The header is ignored, not
  rejected: code that used it to act with another key must create a second client with that key. In Python a
  header name given as bytes, such as `b"Authorization"`, is matched too, in the input headers and in
  `RequestOptions.headers`; before, it was sent as a second Authorization field.
- The arm64 images install busybox, busybox-binsh and ssl_client 1.37.0-r34, sqlite-libs 3.54.1-r1 and cups-libs
  2.4.21-r0, now that Alpine v3.23 publishes them for aarch64, and the temporary arm64 scan exception for their older
  revisions is removed: both platforms are scanned with no exception.
- Engine: `hono` is 4.13.28. It fixes GHSA-mw99-gmf7-9h45: a `HEAD` request on a signed download from the local object
  store now closes the file it opened; before, each one on a file of 64 KiB or more left it open until the engine
  stopped. It also fixes GHSA-4g8q-x826-x59j, which did not affect the engine: no route has the shape it needs.
- Engine: `@hono/node-server` is 2.1.13. It fixes GHSA-9p9w-j23h-x3px: a request with a crafted `Host` header could be
  answered by another route than the one in its request line, which gets around a reverse proxy that allows or blocks
  by path. Such a request now gets a 400.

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
