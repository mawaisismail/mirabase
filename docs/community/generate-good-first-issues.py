"""Writes good-first-issues.md and good-first-issues.json (next to this file) from the list below, so the two never
drift. Edit the list, then run: python3 docs/community/generate-good-first-issues.py"""
import json
import sys
from pathlib import Path

OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parent

GFI = "good first issue"

ISSUES = [
    dict(
        title="CLI: list `MIRABASE_BRANCH` in the usage text",
        labels=["type/bug", "area/cli"],
        size="S",
        background=(
            "The environment line of the usage text (the `usage` constant in `clients/mirabase-cli/cmd/mirabase/main.go`) "
            "names `MIRABASE_API_KEY`, `MIRABASE_API_URL`, `MIRABASE_SPACE` and `MIRABASE_STATE_DIR`. `cmdGit` in "
            "`branch.go` also reads `MIRABASE_BRANCH`, as the default of `mirabase git --branch`, but neither the usage "
            "text nor `docs/sdks.md` mentions it."
        ),
        done=[
            "The usage text names `MIRABASE_BRANCH` and says what it sets.",
            "The CLI section of `docs/sdks.md` lists it with the other variables.",
            "`pnpm test:go` passes and `gofmt -l .` prints nothing.",
        ],
        files=["clients/mirabase-cli/cmd/mirabase/main.go", "clients/mirabase-cli/cmd/mirabase/branch.go", "docs/sdks.md"],
        hint="`envDefault(\"MIRABASE_BRANCH\")` in `cmdGit` is the only place that reads it.",
    ),
    dict(
        title="CLI: `mirabase branch bogus` says `--space is required` instead of naming the unknown subcommand",
        labels=["type/bug", "area/cli"],
        size="S",
        background=(
            "`cmdBranch` (`clients/mirabase-cli/cmd/mirabase/branch.go`) parses the flags, checks `--space` and loads the "
            "API key (`api.FromEnv()`) before it reaches the `switch` whose `default:` returns the branch usage. So "
            "`mirabase branch bogus` without a Space says \"--space is required\", and with a Space but no key it asks "
            "for the key. Neither message names the word that was wrong."
        ),
        done=[
            "An unknown subcommand fails before the `--space` and API-key checks, with a message that names it, followed by the branch usage.",
            "A test in `clients/mirabase-cli/cmd/mirabase` covers it with no Space and no key set.",
            "`pnpm test:go` passes and `gofmt -l .` prints nothing.",
        ],
        files=["clients/mirabase-cli/cmd/mirabase/branch.go"],
        hint="Check `sub` against the subcommands in `branchUsage` right after `sub := args[0]`.",
    ),
    dict(
        title="CLI: no empty `(request )` in error messages, and trim the API key",
        labels=["type/bug", "area/cli"],
        size="S",
        background=(
            "`(*Error).Error()` in `clients/mirabase-cli/internal/api/client.go` always formats `(request %s)`, so an "
            "error from a proxy that returns plain text (mapped to `http_error` by `parseError`) reads "
            "`502 http_error: Bad Gateway (request )`. `FromEnv` trims `MIRABASE_API_URL` only to check it, keeps the "
            "untrimmed value, and does not trim the key; `clientFor` in `cmd/mirabase/main.go` (used by `drain`) reads "
            "both without trimming either. The Go SDK trims both, so a key or address pasted with a trailing newline "
            "works there and fails here."
        ),
        done=[
            "`Error()` leaves the request part out when there is no request id.",
            "`FromEnv` and `clientFor` trim surrounding whitespace from `MIRABASE_API_KEY` and `MIRABASE_API_URL` and use the trimmed values.",
            "Tests in `internal/api` cover `parseError` with a non-JSON body and with `Retry-After`, and the trimming.",
            "`pnpm test:go` passes.",
        ],
        files=["clients/mirabase-cli/internal/api/client.go", "clients/mirabase-cli/cmd/mirabase/main.go", "sdk-go/client.go"],
        hint="`sdk-go` already trims the key (`usableAPIKey`) and the address; copy its behaviour rather than inventing a new one.",
    ),
    dict(
        title="CLI: unit tests for the local content cache",
        labels=["type/test", "area/cli"],
        size="S",
        background=(
            "`clients/mirabase-cli/internal/cache/cache.go` (deduplicated objects, ETag mapping, partial downloads "
            "with a bitmap, and eviction that skips pinned objects) has no test file. It decides what a mounted "
            "folder shows offline, so a regression there is hard to notice."
        ),
        done=[
            "A test file next to `cache.go` uses `t.TempDir()` and covers: the same bytes ingested twice are stored once; an ETag still maps to its object after the mapping is reloaded; a partial download reopened after `Fill` reports the filled ranges; `Evict` removes the oldest objects first and never a pinned one.",
            "`pnpm test:go` passes.",
        ],
        files=["clients/mirabase-cli/internal/cache/cache.go"],
        hint="Use `os.Chtimes` to control which object is the oldest.",
    ),
    dict(
        title="Docs: the Git checkpoint flow in the CLI README",
        labels=["type/docs", "area/cli", "area/docs"],
        size="S",
        background=(
            "`clients/mirabase-cli/README.md` lists every command, the exit codes of `drain` and the environment "
            "variables, but not how `git save|restore|worktree` saves and restores a repository, nor "
            "`MIRABASE_BRANCH`, which `git` reads when `--branch` is not given. Both are documented only in the source "
            "(`clients/mirabase-cli/cmd/mirabase/branch.go`, `internal/gitws/gitws.go`)."
        ),
        done=[
            "clients/mirabase-cli/README.md has a section on the Git checkpoint flow: what `git save` stores and on which branch, and what `git restore` and `git worktree` bring back.",
            "`MIRABASE_BRANCH` is in its environment table.",
            "Every command it shows matches the usage text (`mirabase` with no arguments).",
        ],
        files=["clients/mirabase-cli/README.md", "clients/mirabase-cli/cmd/mirabase/branch.go", "clients/mirabase-cli/internal/gitws/gitws.go"],
        hint="Run each command against the starter (`docker compose -f compose.quickstart.yml up -d --wait`) while you write.",
    ),
    dict(
        title="SDKs: an empty path parameter calls the wrong URL instead of failing",
        labels=["type/bug", "area/sdk-ts", "area/sdk-python"],
        size="S",
        background=(
            "The TypeScript SDK's `expandPath` (`sdk/src/developer/http.ts`) only rejects `undefined`, and the Python "
            "SDK's `_expand_path` (`sdk-python/src/mirabase/_http.py`) only rejects `None`. So `mb.memories.get(\"\")` "
            "requests `/v2/memories/`, and `mb.spaces.delete(\"\")` sends `DELETE /v2/spaces/`. The Go SDK already "
            "refuses an empty value (`sdk-go/transport.go`, `missing_path_parameter`)."
        ),
        done=[
            "Both SDKs raise `missing_path_parameter` for an empty string, before any request, with the message they already use (`Missing path parameter <name>.`).",
            "New tests in both SDKs; `pnpm test:sdk` and `pnpm test:python` pass.",
        ],
        files=["sdk/src/developer/http.ts", "sdk-python/src/mirabase/_http.py", "sdk-go/transport.go"],
        hint="One line in each `expandPath`; most of the work is the two tests.",
    ),
    dict(
        title="SDKs: `mb.space(\"\")` does not fail",
        labels=["type/bug", "area/sdk-ts", "area/sdk-python"],
        size="S",
        background=(
            "`Mirabase.space(spaceId)` pins a client to one Space. A missing or empty id does not fail. In TypeScript, "
            "`undefined` (for example `mb.space(space.space_id)` when the field is really called `id`) sends calls to "
            "the default Space, so writes land somewhere the caller did not intend, and `\"\"` is kept and sent as an "
            "empty Space id. In Python, an empty id also falls back to the default Space. We hit this ourselves while "
            "writing an example. See `space()` in `sdk/src/developer/client.ts` and in "
            "`sdk-python/src/mirabase/_client.py`."
        ),
        done=[
            "`space()` throws a configuration error (`invalid_space_id` or the existing code the SDK uses for bad arguments) when the id is empty, not a string, or only whitespace.",
            "Tests in both SDKs; `pnpm test:sdk` and `pnpm test:python` pass.",
            "`CHANGELOG.md` mentions the change under \"Unreleased\".",
        ],
        files=["sdk/src/developer/client.ts", "sdk-python/src/mirabase/_client.py"],
        hint="Check what the `space` constructor option does with an empty string too, and make both behave the same.",
    ),
    dict(
        title="Python SDK: limit the size of one streamed answer event, as the TypeScript and Go SDKs do",
        labels=["type/bug", "area/sdk-python"],
        size="S",
        background=(
            "`SSEParser` in `sdk-python/src/mirabase/_stream.py` appends every chunk to its buffer with no bound. The "
            "TypeScript SDK stops at 16 MiB per event (`SSE_MAX_EVENT_CHARS` in `sdk/src/developer/answer-stream.ts`) "
            "and so does Go (`sdk-go/stream.go`), both with the message \"server-sent event exceeds the size limit\"."
        ),
        done=[
            "The Python parser raises a clear error once a buffered event passes 16 MiB.",
            "A test in `sdk-python/tests/test_stream.py` mirrors the TypeScript one in `sdk/src/developer/regressions.test.ts` (\"an event that never ends stops at the size limit\").",
            "`pnpm test:python` passes.",
        ],
        files=["sdk-python/src/mirabase/_stream.py", "sdk/src/developer/answer-stream.ts", "sdk-go/stream.go"],
        hint="Raise a `MirabaseError` with code `stream_event_too_large` and `retryable=False`, the code the TypeScript and Go SDKs use: a retry would most likely get the same oversized event.",
    ),
    dict(
        title="Go SDK: `output: \"memories\"` for search and `weights` for context and answer",
        labels=["type/feature", "area/sdk-go"],
        size="M",
        background=(
            "The API's search request takes `output` (`passages` or `memories`), and context and answer requests take "
            "`weights`. The Python and TypeScript SDKs have both; the Go SDK's `SearchParams` and `ContextParams` "
            "(`sdk-go/retrieval.go`) have neither, and `SearchResult` (`sdk-go/types.go`) has no `Memories` field."
        ),
        done=[
            "`SearchParams.Output`, `SearchResult.Memories`, and `Weights` on the context and answer parameters, all sent with `omitempty`.",
            "Tests check the request body against the fake server.",
            "`(cd sdk-go && go test ./...)` passes and `sdk-go/README.md` shows one example.",
        ],
        files=["sdk-go/retrieval.go", "sdk-go/types.go", "schema/tsp-output/developer/openapi.public.yaml"],
        hint="Search the public OpenAPI document for `DevSearchRequest` and `DevContextWeights` for the exact shapes.",
    ),
    dict(
        title="Go SDK: add `Spaces.Update`",
        labels=["type/feature", "area/sdk-go"],
        size="S",
        background=(
            "The API has `PATCH /v2/spaces/{space_id}` (Spaces_update): rename a Space, set its `external_id` or its "
            "settings. The TypeScript and Python SDKs have it; `sdk-go/operations.go` does not define it."
        ),
        done=[
            "The operation is in `sdk-go/operations.go` (the spec test checks method, path and idempotency against the API document).",
            "`Spaces.Update` is in the table of `sdk-go/README.md`.",
            "A test runs it against the fake server; `(cd sdk-go && go test ./...)` passes.",
        ],
        files=["sdk-go/operations.go", "sdk-go/spaces.go", "sdk-go/README.md"],
        hint="Copy the shape of `Spaces.Create`, and of `Entries.Restore` for a method added recently.",
    ),
    dict(
        title="Go SDK: tests for `Memories.Create` and `Spaces.FindByExternalID` / `Delete`",
        labels=["type/test", "area/sdk-go"],
        size="S",
        background=(
            "No test calls `Memories.Create` or `Memories.Get` (`sdk-go/memories.go`). `Create` of a project memory "
            "without a Space resolves the pinned or default Space; that logic is untested. `Spaces.FindByExternalID` (returns `nil` on "
            "an empty page) and `Spaces.Delete` (`sdk-go/spaces.go`) are not called in any test either."
        ),
        done=[
            "Tests check that a pinned client sends `space_id` for a project memory, an explicit Space wins over the pinned one, and account-scope memories send no `space_id`.",
            "`FindByExternalID` returns `nil` for an empty page; `Delete` calls the right path.",
            "`(cd sdk-go && go test ./...)` passes.",
        ],
        files=["sdk-go/memories.go", "sdk-go/spaces.go"],
        hint="The existing tests in `sdk-go` show how to start the fake server and read the request it got.",
    ),
    dict(
        title="Examples: `quickstart.mjs` should do what `quickstart.sh` does",
        labels=["type/feature", "area/examples"],
        size="S",
        background=(
            "`examples/README.md` says `quickstart.sh` shows versions, diff, revert, a branch merged into main, search "
            "and answer, while `quickstart.mjs` only writes, edits, reverts and searches."
        ),
        done=[
            "`examples/quickstart.mjs` adds a diff, a write on a branch and its merge, and an answer step that prints `answer_not_configured` when the engine has no model.",
            "The row in `examples/README.md` is updated.",
            "It runs against the starter (`docker compose -f compose.quickstart.yml up -d --wait`).",
        ],
        files=["examples/quickstart.mjs", "examples/quickstart.sh", "examples/README.md"],
        hint="The shell script is the reference: follow its steps in the same order.",
    ),
    dict(
        title="Examples: the same for `quickstart.py`, and use the SDK's defaults for the address",
        labels=["type/feature", "area/examples"],
        size="S",
        background=(
            "`examples/quickstart.py` does the same subset as the `.mjs` one, and builds the client with "
            "`Mirabase(base_url=os.environ[\"MIRABASE_API_URL\"])`, which raises `KeyError` when the variable is not set, "
            "even though the SDK has a default."
        ),
        done=[
            "The script uses `Mirabase()` and adds diff, a branch write and merge, and the answer step with the `answer_not_configured` case.",
            "`examples/README.md` is updated.",
            "It runs against the starter.",
        ],
        files=["examples/quickstart.py", "examples/README.md"],
        hint="Do this after, or together with, the `quickstart.mjs` issue so the two print the same steps.",
    ),
    dict(
        title="Go SDK: list a file's versions with `Files.Versions`",
        labels=["type/feature", "area/sdk-go"],
        size="S",
        background=(
            "The Go SDK lists versions by Entry id (`Entries.ListVersions`), but not by path. The TypeScript SDK has "
            "`mb.files.versions(path)` and the HTTP API has `GET /v2/spaces/{space_id}/files/versions?path=…` "
            "(operation `Files_versions` in `schema/tsp-output/developer/openapi.public.yaml`): a file's versions, newest "
            "first, as a paginated list."
        ),
        done=[
            "`FilesService.Versions(path, params, opts...)` returns a `*Pager` of versions, like `EntriesService.List`.",
            "The operation is declared in `sdk-go/operations.go`, so `spec_test.go` checks it against the specification.",
            "A test with the fake server checks the path, the `path` query parameter and the cursor of the second page.",
            "`Files.Versions` is in the table of `sdk-go/README.md`. `(cd sdk-go && go test ./...)` passes.",
        ],
        files=["sdk-go/files.go", "sdk-go/operations.go", "sdk-go/pagination.go", "sdk-go/README.md"],
        hint="`EntriesService.ListVersions` in `sdk-go/entries.go` is the same list by Entry id; copy its shape.",
    ),
    dict(
        title="Integrations: a runnable example for the Python OpenAI Agents session",
        labels=["type/docs", "area/integrations"],
        size="S",
        background=(
            "The CrewAI, LangGraph and LlamaIndex integrations in `integrations/python` each have an `examples/` folder. "
            "`integrations/python/openai-agents` has none, although its session class can be shown without any model: "
            "store a few turns, then read them back from a new process."
        ),
        done=[
            "An example in a new integrations/python/openai-agents/examples folder stores turns and reads them back, with no model key.",
            "The integration's README links it with the command to run it.",
            "`cd integrations && pnpm test:python` still passes.",
        ],
        files=["integrations/python/openai-agents/README.md", "integrations/python/llamaindex/examples"],
        hint="Run it against the starter; the LlamaIndex example shows the expected layout.",
    ),
    dict(
        title="Starter: a `help` command, and a test for the quoting of `env`",
        labels=["type/feature", "area/deploy"],
        size="S",
        background=(
            "`node dist/starter/main.js --help` prints `unknown command \"--help\"; expected serve, env or demo` and exits 2. "
            "`shellQuote` in `apps/mirabase-engine/src/starter/main.ts` builds the `export` lines that users `eval`, and "
            "has no test because the file is a top-level script."
        ),
        done=[
            "`help`, `-h` and `--help` print the three commands with one line each and exit 0.",
            "`shellQuote` moves to an importable module (for example `apps/mirabase-engine/src/starter/starter-state.ts`) with a test for quotes, spaces and `$`.",
            "`pnpm test:unit` passes.",
        ],
        files=["apps/mirabase-engine/src/starter/main.ts", "apps/mirabase-engine/src/starter/starter-state.ts"],
        hint="The header comment of `main.ts` already describes the three commands.",
    ),
    dict(
        title="Docs: add common failures to the troubleshooting page",
        labels=["type/docs", "area/docs"],
        size="S",
        background=(
            "`docs/troubleshooting.md` has no entries for: a file that failed to process with `unsupported_input`; "
            "`not_configured` for images and audio (no recognition command configured); `429` with `Retry-After`; and "
            "CLI problems such as a missing FUSE library (macFUSE or libfuse) or `drain` exiting with 1–3."
        ),
        done=[
            "Each case has a row with the symptom, the cause and the fix, linking `docs/configuration.md` where a setting fixes it.",
            "Every error code named matches the code the engine returns (check the public OpenAPI document, `schema/tsp-output/developer/openapi.public.yaml`).",
        ],
        files=["docs/troubleshooting.md", "docs/configuration.md", "schema/tsp-output/developer/openapi.public.yaml"],
        hint="Reproduce each one against the starter where you can, and quote the real error body.",
    ),
]

assert 10 <= len(ISSUES) <= 20, len(ISSUES)


def slug(heading):
    """GitHub's heading anchor: lower case, punctuation dropped, spaces to hyphens."""
    import re
    text = re.sub(r"[`*]", "", heading.strip().lower())
    text = re.sub(r"[^\w\- ]", "", text)
    return text.replace(" ", "-")


def body(issue):
    lines = [
        "## Background", "", issue["background"], "",
        "## Done when", "", *[f"- [ ] {item}" for item in issue["done"]], "",
        "## Where to look", "", *[f"- `{path}`" for path in issue["files"]], "",
        "## Hint", "", issue["hint"], "",
        f"Size: {'a few hours' if issue['size'] == 'S' else 'one or two days'}. "
        "To work on it, comment here to claim it (see \"Claiming an issue\" in CONTRIBUTING.md). "
        "Questions are welcome in this issue.",
    ]
    return "\n".join(lines)


records = [
    {"title": issue["title"], "labels": [GFI, *issue["labels"]], "body": body(issue)}
    for issue in ISSUES
]
(OUT / "good-first-issues.json").write_text(json.dumps(records, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

md = [
    "# Good first issues",
    "",
    "This is the first batch of issues for new contributors. They are all on GitHub, and most are done. For tasks "
    "that are open now, see [Start here (#151)](https://github.com/mirabase/mirabase/issues/151).",
    "",
    "| # | Issue | Area | Size |",
    "|---|---|---|---|",
]
for number, issue in enumerate(ISSUES, 1):
    areas = ", ".join(label.split("/", 1)[1] for label in issue["labels"] if label.startswith("area/"))
    anchor = slug(f"{number}. {issue['title']}")
    md.append(f"| {number} | [{issue['title'].replace('|', '/')}](#{anchor}) | {areas} | {issue['size']} |")
md += ["", "S: a few hours. M: one or two days.", ""]
for number, issue in enumerate(ISSUES, 1):
    md += [
        f"## {number}. {issue['title']}",
        "",
        "Labels: " + ", ".join(f"`{label}`" for label in [GFI, *issue["labels"]]),
        "",
        "**Background.** " + issue["background"],
        "",
        "**Done when**",
        "",
        *[f"- {item}" for item in issue["done"]],
        "",
        "**Where to look:** " + ", ".join(f"`{path}`" for path in issue["files"]),
        "",
        "**Hint.** " + issue["hint"],
        "",
    ]
md += [
    "## For maintainers: opening these issues",
    "",
    "`good-first-issues.json` next to this page has the same issues as `title`, `labels` and `body`; the page and the "
    "JSON are generated from one list by `generate-good-first-issues.py` (edit the list there). Create the labels first (`.github/sync-labels.sh`), then open the issues with the "
    "GitHub CLI:",
    "",
    "```bash",
    "docs/community/open-issues.sh --repo mirabase/mirabase --dry-run   # prints what it would open",
    "docs/community/open-issues.sh --repo mirabase/mirabase",
    "```",
    "",
    "Remove an entry from this page and the JSON once its issue is fixed, and add new ones in the same format.",
    "",
]
(OUT / "good-first-issues.md").write_text("\n".join(md), encoding="utf-8")
print(len(records), "issues")
