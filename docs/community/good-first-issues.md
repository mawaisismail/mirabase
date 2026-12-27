# Good first issues

This is the first batch of issues for new contributors. They are all on GitHub, and most are done. For tasks that are open now, see [Start here (#151)](https://github.com/mirabase/mirabase/issues/151).

| # | Issue | Area | Size |
|---|---|---|---|
| 1 | [CLI: list `MIRABASE_BRANCH` in the usage text](#1-cli-list-mirabase_branch-in-the-usage-text) | cli | S |
| 2 | [CLI: `mirabase branch bogus` says `--space is required` instead of naming the unknown subcommand](#2-cli-mirabase-branch-bogus-says---space-is-required-instead-of-naming-the-unknown-subcommand) | cli | S |
| 3 | [CLI: no empty `(request )` in error messages, and trim the API key](#3-cli-no-empty-request--in-error-messages-and-trim-the-api-key) | cli | S |
| 4 | [CLI: unit tests for the local content cache](#4-cli-unit-tests-for-the-local-content-cache) | cli | S |
| 5 | [Docs: the Git checkpoint flow in the CLI README](#5-docs-the-git-checkpoint-flow-in-the-cli-readme) | cli, docs | S |
| 6 | [SDKs: an empty path parameter calls the wrong URL instead of failing](#6-sdks-an-empty-path-parameter-calls-the-wrong-url-instead-of-failing) | sdk-ts, sdk-python | S |
| 7 | [SDKs: `mb.space("")` does not fail](#7-sdks-mbspace-does-not-fail) | sdk-ts, sdk-python | S |
| 8 | [Python SDK: limit the size of one streamed answer event, as the TypeScript and Go SDKs do](#8-python-sdk-limit-the-size-of-one-streamed-answer-event-as-the-typescript-and-go-sdks-do) | sdk-python | S |
| 9 | [Go SDK: `output: "memories"` for search and `weights` for context and answer](#9-go-sdk-output-memories-for-search-and-weights-for-context-and-answer) | sdk-go | M |
| 10 | [Go SDK: add `Spaces.Update`](#10-go-sdk-add-spacesupdate) | sdk-go | S |
| 11 | [Go SDK: tests for `Memories.Create` and `Spaces.FindByExternalID` / `Delete`](#11-go-sdk-tests-for-memoriescreate-and-spacesfindbyexternalid--delete) | sdk-go | S |
| 12 | [Examples: `quickstart.mjs` should do what `quickstart.sh` does](#12-examples-quickstartmjs-should-do-what-quickstartsh-does) | examples | S |
| 13 | [Examples: the same for `quickstart.py`, and use the SDK's defaults for the address](#13-examples-the-same-for-quickstartpy-and-use-the-sdks-defaults-for-the-address) | examples | S |
| 14 | [Go SDK: list a file's versions with `Files.Versions`](#14-go-sdk-list-a-files-versions-with-filesversions) | sdk-go | S |
| 15 | [Integrations: a runnable example for the Python OpenAI Agents session](#15-integrations-a-runnable-example-for-the-python-openai-agents-session) | integrations | S |
| 16 | [Starter: a `help` command, and a test for the quoting of `env`](#16-starter-a-help-command-and-a-test-for-the-quoting-of-env) | deploy | S |
| 17 | [Docs: add common failures to the troubleshooting page](#17-docs-add-common-failures-to-the-troubleshooting-page) | docs | S |

S: a few hours. M: one or two days.

## 1. CLI: list `MIRABASE_BRANCH` in the usage text

Labels: `good first issue`, `type/bug`, `area/cli`

**Background.** The environment line of the usage text (the `usage` constant in `clients/mirabase-cli/cmd/mirabase/main.go`) names `MIRABASE_API_KEY`, `MIRABASE_API_URL`, `MIRABASE_SPACE` and `MIRABASE_STATE_DIR`. `cmdGit` in `branch.go` also reads `MIRABASE_BRANCH`, as the default of `mirabase git --branch`, but neither the usage text nor `docs/sdks.md` mentions it.

**Done when**

- The usage text names `MIRABASE_BRANCH` and says what it sets.
- The CLI section of `docs/sdks.md` lists it with the other variables.
- `pnpm test:go` passes and `gofmt -l .` prints nothing.

**Where to look:** `clients/mirabase-cli/cmd/mirabase/main.go`, `clients/mirabase-cli/cmd/mirabase/branch.go`, `docs/sdks.md`

**Hint.** `envDefault("MIRABASE_BRANCH")` in `cmdGit` is the only place that reads it.

## 2. CLI: `mirabase branch bogus` says `--space is required` instead of naming the unknown subcommand

Labels: `good first issue`, `type/bug`, `area/cli`

**Background.** `cmdBranch` (`clients/mirabase-cli/cmd/mirabase/branch.go`) parses the flags, checks `--space` and loads the API key (`api.FromEnv()`) before it reaches the `switch` whose `default:` returns the branch usage. So `mirabase branch bogus` without a Space says "--space is required", and with a Space but no key it asks for the key. Neither message names the word that was wrong.

**Done when**

- An unknown subcommand fails before the `--space` and API-key checks, with a message that names it, followed by the branch usage.
- A test in `clients/mirabase-cli/cmd/mirabase` covers it with no Space and no key set.
- `pnpm test:go` passes and `gofmt -l .` prints nothing.

**Where to look:** `clients/mirabase-cli/cmd/mirabase/branch.go`

**Hint.** Check `sub` against the subcommands in `branchUsage` right after `sub := args[0]`.

## 3. CLI: no empty `(request )` in error messages, and trim the API key

Labels: `good first issue`, `type/bug`, `area/cli`

**Background.** `(*Error).Error()` in `clients/mirabase-cli/internal/api/client.go` always formats `(request %s)`, so an error from a proxy that returns plain text (mapped to `http_error` by `parseError`) reads `502 http_error: Bad Gateway (request )`. `FromEnv` trims `MIRABASE_API_URL` only to check it, keeps the untrimmed value, and does not trim the key; `clientFor` in `cmd/mirabase/main.go` (used by `drain`) reads both without trimming either. The Go SDK trims both, so a key or address pasted with a trailing newline works there and fails here.

**Done when**

- `Error()` leaves the request part out when there is no request id.
- `FromEnv` and `clientFor` trim surrounding whitespace from `MIRABASE_API_KEY` and `MIRABASE_API_URL` and use the trimmed values.
- Tests in `internal/api` cover `parseError` with a non-JSON body and with `Retry-After`, and the trimming.
- `pnpm test:go` passes.

**Where to look:** `clients/mirabase-cli/internal/api/client.go`, `clients/mirabase-cli/cmd/mirabase/main.go`, `sdk-go/client.go`

**Hint.** `sdk-go` already trims the key (`usableAPIKey`) and the address; copy its behaviour rather than inventing a new one.

## 4. CLI: unit tests for the local content cache

Labels: `good first issue`, `type/test`, `area/cli`

**Background.** `clients/mirabase-cli/internal/cache/cache.go` (deduplicated objects, ETag mapping, partial downloads with a bitmap, and eviction that skips pinned objects) has no test file. It decides what a mounted folder shows offline, so a regression there is hard to notice.

**Done when**

- A test file next to `cache.go` uses `t.TempDir()` and covers: the same bytes ingested twice are stored once; an ETag still maps to its object after the mapping is reloaded; a partial download reopened after `Fill` reports the filled ranges; `Evict` removes the oldest objects first and never a pinned one.
- `pnpm test:go` passes.

**Where to look:** `clients/mirabase-cli/internal/cache/cache.go`

**Hint.** Use `os.Chtimes` to control which object is the oldest.

## 5. Docs: the Git checkpoint flow in the CLI README

Labels: `good first issue`, `type/docs`, `area/cli`, `area/docs`

**Background.** `clients/mirabase-cli/README.md` lists every command, the exit codes of `drain` and the environment variables, but not how `git save|restore|worktree` saves and restores a repository, nor `MIRABASE_BRANCH`, which `git` reads when `--branch` is not given. Both are documented only in the source (`clients/mirabase-cli/cmd/mirabase/branch.go`, `internal/gitws/gitws.go`).

**Done when**

- clients/mirabase-cli/README.md has a section on the Git checkpoint flow: what `git save` stores and on which branch, and what `git restore` and `git worktree` bring back.
- `MIRABASE_BRANCH` is in its environment table.
- Every command it shows matches the usage text (`mirabase` with no arguments).

**Where to look:** `clients/mirabase-cli/README.md`, `clients/mirabase-cli/cmd/mirabase/branch.go`, `clients/mirabase-cli/internal/gitws/gitws.go`

**Hint.** Run each command against the starter (`docker compose -f compose.quickstart.yml up -d --wait`) while you write.

## 6. SDKs: an empty path parameter calls the wrong URL instead of failing

Labels: `good first issue`, `type/bug`, `area/sdk-ts`, `area/sdk-python`

**Background.** The TypeScript SDK's `expandPath` (`sdk/src/developer/http.ts`) only rejects `undefined`, and the Python SDK's `_expand_path` (`sdk-python/src/mirabase/_http.py`) only rejects `None`. So `mb.memories.get("")` requests `/v2/memories/`, and `mb.spaces.delete("")` sends `DELETE /v2/spaces/`. The Go SDK already refuses an empty value (`sdk-go/transport.go`, `missing_path_parameter`).

**Done when**

- Both SDKs raise `missing_path_parameter` for an empty string, before any request, with the message they already use (`Missing path parameter <name>.`).
- New tests in both SDKs; `pnpm test:sdk` and `pnpm test:python` pass.

**Where to look:** `sdk/src/developer/http.ts`, `sdk-python/src/mirabase/_http.py`, `sdk-go/transport.go`

**Hint.** One line in each `expandPath`; most of the work is the two tests.

## 7. SDKs: `mb.space("")` does not fail

Labels: `good first issue`, `type/bug`, `area/sdk-ts`, `area/sdk-python`

**Background.** `Mirabase.space(spaceId)` pins a client to one Space. A missing or empty id does not fail. In TypeScript, `undefined` (for example `mb.space(space.space_id)` when the field is really called `id`) sends calls to the default Space, so writes land somewhere the caller did not intend, and `""` is kept and sent as an empty Space id. In Python, an empty id also falls back to the default Space. We hit this ourselves while writing an example. See `space()` in `sdk/src/developer/client.ts` and in `sdk-python/src/mirabase/_client.py`.

**Done when**

- `space()` throws a configuration error (`invalid_space_id` or the existing code the SDK uses for bad arguments) when the id is empty, not a string, or only whitespace.
- Tests in both SDKs; `pnpm test:sdk` and `pnpm test:python` pass.
- `CHANGELOG.md` mentions the change under "Unreleased".

**Where to look:** `sdk/src/developer/client.ts`, `sdk-python/src/mirabase/_client.py`

**Hint.** Check what the `space` constructor option does with an empty string too, and make both behave the same.

## 8. Python SDK: limit the size of one streamed answer event, as the TypeScript and Go SDKs do

Labels: `good first issue`, `type/bug`, `area/sdk-python`

**Background.** `SSEParser` in `sdk-python/src/mirabase/_stream.py` appends every chunk to its buffer with no bound. The TypeScript SDK stops at 16 MiB per event (`SSE_MAX_EVENT_CHARS` in `sdk/src/developer/answer-stream.ts`) and so does Go (`sdk-go/stream.go`), both with the message "server-sent event exceeds the size limit".

**Done when**

- The Python parser raises a clear error once a buffered event passes 16 MiB.
- A test in `sdk-python/tests/test_stream.py` mirrors the TypeScript one in `sdk/src/developer/regressions.test.ts` ("an event that never ends stops at the size limit").
- `pnpm test:python` passes.

**Where to look:** `sdk-python/src/mirabase/_stream.py`, `sdk/src/developer/answer-stream.ts`, `sdk-go/stream.go`

**Hint.** Raise a `MirabaseError` with code `stream_event_too_large` and `retryable=False`, the code the TypeScript and Go SDKs use: a retry would most likely get the same oversized event.

## 9. Go SDK: `output: "memories"` for search and `weights` for context and answer

Labels: `good first issue`, `type/feature`, `area/sdk-go`

**Background.** The API's search request takes `output` (`passages` or `memories`), and context and answer requests take `weights`. The Python and TypeScript SDKs have both; the Go SDK's `SearchParams` and `ContextParams` (`sdk-go/retrieval.go`) have neither, and `SearchResult` (`sdk-go/types.go`) has no `Memories` field.

**Done when**

- `SearchParams.Output`, `SearchResult.Memories`, and `Weights` on the context and answer parameters, all sent with `omitempty`.
- Tests check the request body against the fake server.
- `(cd sdk-go && go test ./...)` passes and `sdk-go/README.md` shows one example.

**Where to look:** `sdk-go/retrieval.go`, `sdk-go/types.go`, `schema/tsp-output/developer/openapi.public.yaml`

**Hint.** Search the public OpenAPI document for `DevSearchRequest` and `DevContextWeights` for the exact shapes.

## 10. Go SDK: add `Spaces.Update`

Labels: `good first issue`, `type/feature`, `area/sdk-go`

**Background.** The API has `PATCH /v2/spaces/{space_id}` (Spaces_update): rename a Space, set its `external_id` or its settings. The TypeScript and Python SDKs have it; `sdk-go/operations.go` does not define it.

**Done when**

- The operation is in `sdk-go/operations.go` (the spec test checks method, path and idempotency against the API document).
- `Spaces.Update` is in the table of `sdk-go/README.md`.
- A test runs it against the fake server; `(cd sdk-go && go test ./...)` passes.

**Where to look:** `sdk-go/operations.go`, `sdk-go/spaces.go`, `sdk-go/README.md`

**Hint.** Copy the shape of `Spaces.Create`, and of `Entries.Restore` for a method added recently.

## 11. Go SDK: tests for `Memories.Create` and `Spaces.FindByExternalID` / `Delete`

Labels: `good first issue`, `type/test`, `area/sdk-go`

**Background.** No test calls `Memories.Create` or `Memories.Get` (`sdk-go/memories.go`). `Create` of a project memory without a Space resolves the pinned or default Space; that logic is untested. `Spaces.FindByExternalID` (returns `nil` on an empty page) and `Spaces.Delete` (`sdk-go/spaces.go`) are not called in any test either.

**Done when**

- Tests check that a pinned client sends `space_id` for a project memory, an explicit Space wins over the pinned one, and account-scope memories send no `space_id`.
- `FindByExternalID` returns `nil` for an empty page; `Delete` calls the right path.
- `(cd sdk-go && go test ./...)` passes.

**Where to look:** `sdk-go/memories.go`, `sdk-go/spaces.go`

**Hint.** The existing tests in `sdk-go` show how to start the fake server and read the request it got.

## 12. Examples: `quickstart.mjs` should do what `quickstart.sh` does

Labels: `good first issue`, `type/feature`, `area/examples`

**Background.** `examples/README.md` says `quickstart.sh` shows versions, diff, revert, a branch merged into main, search and answer, while `quickstart.mjs` only writes, edits, reverts and searches.

**Done when**

- `examples/quickstart.mjs` adds a diff, a write on a branch and its merge, and an answer step that prints `answer_not_configured` when the engine has no model.
- The row in `examples/README.md` is updated.
- It runs against the starter (`docker compose -f compose.quickstart.yml up -d --wait`).

**Where to look:** `examples/quickstart.mjs`, `examples/quickstart.sh`, `examples/README.md`

**Hint.** The shell script is the reference: follow its steps in the same order.

## 13. Examples: the same for `quickstart.py`, and use the SDK's defaults for the address

Labels: `good first issue`, `type/feature`, `area/examples`

**Background.** `examples/quickstart.py` does the same subset as the `.mjs` one, and builds the client with `Mirabase(base_url=os.environ["MIRABASE_API_URL"])`, which raises `KeyError` when the variable is not set, even though the SDK has a default.

**Done when**

- The script uses `Mirabase()` and adds diff, a branch write and merge, and the answer step with the `answer_not_configured` case.
- `examples/README.md` is updated.
- It runs against the starter.

**Where to look:** `examples/quickstart.py`, `examples/README.md`

**Hint.** Do this after, or together with, the `quickstart.mjs` issue so the two print the same steps.

## 14. Go SDK: list a file's versions with `Files.Versions`

Labels: `good first issue`, `type/feature`, `area/sdk-go`

**Background.** The Go SDK lists versions by Entry id (`Entries.ListVersions`), but not by path. The TypeScript SDK has `mb.files.versions(path)` and the HTTP API has `GET /v2/spaces/{space_id}/files/versions?path=…` (operation `Files_versions` in `schema/tsp-output/developer/openapi.public.yaml`): a file's versions, newest first, as a paginated list.

**Done when**

- `FilesService.Versions(path, params, opts...)` returns a `*Pager` of versions, like `EntriesService.List`.
- The operation is declared in `sdk-go/operations.go`, so `spec_test.go` checks it against the specification.
- A test with the fake server checks the path, the `path` query parameter and the cursor of the second page.
- `Files.Versions` is in the table of `sdk-go/README.md`. `(cd sdk-go && go test ./...)` passes.

**Where to look:** `sdk-go/files.go`, `sdk-go/operations.go`, `sdk-go/pagination.go`, `sdk-go/README.md`

**Hint.** `EntriesService.ListVersions` in `sdk-go/entries.go` is the same list by Entry id; copy its shape.

## 15. Integrations: a runnable example for the Python OpenAI Agents session

Labels: `good first issue`, `type/docs`, `area/integrations`

**Background.** The CrewAI, LangGraph and LlamaIndex integrations in `integrations/python` each have an `examples/` folder. `integrations/python/openai-agents` has none, although its session class can be shown without any model: store a few turns, then read them back from a new process.

**Done when**

- An example in a new integrations/python/openai-agents/examples folder stores turns and reads them back, with no model key.
- The integration's README links it with the command to run it.
- `cd integrations && pnpm test:python` still passes.

**Where to look:** `integrations/python/openai-agents/README.md`, `integrations/python/llamaindex/examples`

**Hint.** Run it against the starter; the LlamaIndex example shows the expected layout.

## 16. Starter: a `help` command, and a test for the quoting of `env`

Labels: `good first issue`, `type/feature`, `area/deploy`

**Background.** `node dist/starter/main.js --help` prints `unknown command "--help"; expected serve, env or demo` and exits 2. `shellQuote` in `apps/mirabase-engine/src/starter/main.ts` builds the `export` lines that users `eval`, and has no test because the file is a top-level script.

**Done when**

- `help`, `-h` and `--help` print the three commands with one line each and exit 0.
- `shellQuote` moves to an importable module (for example `apps/mirabase-engine/src/starter/starter-state.ts`) with a test for quotes, spaces and `$`.
- `pnpm test:unit` passes.

**Where to look:** `apps/mirabase-engine/src/starter/main.ts`, `apps/mirabase-engine/src/starter/starter-state.ts`

**Hint.** The header comment of `main.ts` already describes the three commands.

## 17. Docs: add common failures to the troubleshooting page

Labels: `good first issue`, `type/docs`, `area/docs`

**Background.** `docs/troubleshooting.md` has no entries for: a file that failed to process with `unsupported_input`; `not_configured` for images and audio (no recognition command configured); `429` with `Retry-After`; and CLI problems such as a missing FUSE library (macFUSE or libfuse) or `drain` exiting with 1–3.

**Done when**

- Each case has a row with the symptom, the cause and the fix, linking `docs/configuration.md` where a setting fixes it.
- Every error code named matches the code the engine returns (check the public OpenAPI document, `schema/tsp-output/developer/openapi.public.yaml`).

**Where to look:** `docs/troubleshooting.md`, `docs/configuration.md`, `schema/tsp-output/developer/openapi.public.yaml`

**Hint.** Reproduce each one against the starter where you can, and quote the real error body.

## For maintainers: opening these issues

`good-first-issues.json` next to this page has the same issues as `title`, `labels` and `body`; the page and the JSON are generated from one list by `generate-good-first-issues.py` (edit the list there). Create the labels first (`.github/sync-labels.sh`), then open the issues with the GitHub CLI:

```bash
docs/community/open-issues.sh --repo mirabase/mirabase --dry-run   # prints what it would open
docs/community/open-issues.sh --repo mirabase/mirabase
```

Remove an entry from this page and the JSON once its issue is fixed, and add new ones in the same format.
