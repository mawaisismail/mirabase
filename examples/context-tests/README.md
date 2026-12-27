# Does the agent get the right context?

Two robotics clubs have a file named `calendar.md`. Both workshops start on 8 March.
Lantern moves to 15 March and changes rooms. Can an agent still find the right date,
in the right file, at the right version?

This [promptfoo](https://www.promptfoo.dev/docs/providers/custom-api/) example checks the pack
from [`POST /v2/retrieval/context`](../../docs/api.md#retrieval-request-fields) before any
model answers. It needs a local Mirabase key and no model key.

## Run on the starter

Use Node 24.15 or later in the 24.x line, pnpm and Docker Compose. From the repository root, install the examples once
and start the [starter](../../docs/self-hosting.md#starter).

```sh
pnpm install --frozen-lockfile
node examples/scripts/setup.mjs
docker compose -f compose.quickstart.yml up -d --wait
eval "$(docker compose -f compose.quickstart.yml exec -T engine node dist/starter/main.js env)"
```

With the starter address and key in this shell, run

```sh
pnpm -C examples/context-tests start
```

Each run creates a fresh local Space and prints its ID. It leaves the files there for inspection.
[run.ts](run.ts) writes the six [files](files/) to five paths in order, waits for each version
to become searchable and keeps the latest `version_id` for each path. The first question
runs only once the Space has finished processing all five files successfully.

[promptfooconfig.ts](promptfooconfig.ts) runs the ten [questions](questions.json) one at a time
with the cache off. Only the task and retrieval options go to Mirabase. The
[provider](provider.ts) uses the `fast` tier (word matches), JSON rendering and a 2,000-token budget.

- For eight questions a single current item must contain the expected phrase and cite
  the expected path and version. Historical, stale, superseded or conflicting items
  cannot establish the answer. The check matches whole words, so `124 students`
  cannot pass for `24 students`.
  The old date and room are errors in the current Lantern calendar, but valid in Harbor's.
- The files give neither a registration fee nor a Wi-Fi name. These two questions allow
  unrelated passages and check all passages for specific invented answers. They cannot tell whether
  a model would abstain.
- Every pack must fit both the requested and returned token budgets. A failed request,
  partial pack or pending index fails the check, even for an unanswered question.

The command exits nonzero on failure. It prints each result, then the pass count, mean context
tokens and retrieval latency (nearest-rank p50 and p95) for each split. Timings cover the
SDK context request and exclude setup and grading. A dash means a measurement was unavailable.
Run `pnpm -C examples/context-tests start --dev` while making changes. It sends only the six
`dev-` questions, leaving the four `held-out-` questions for the full run. These ten questions check one setup. They cannot rank systems.
See [Measuring quality](../../docs/measuring.md).

## Remove a test Space

After inspecting the results, replace `TEST_SPACE_ID` with the ID printed after
`Test Space` for that run. This permanently deletes that Space and its files.

```sh
curl -fsS -X DELETE "$MIRABASE_API_URL/v2/spaces/TEST_SPACE_ID" \
  -H "Authorization: Bearer $MIRABASE_API_KEY"
```

## Try a failure offline

```sh
pnpm -C examples/context-tests test
```

CI runs this command with synthetic responses at the SDK's HTTP boundary. It checks that
promptfoo accepts 15 March for Lantern and fails the same expectation for Harbor.
To see the live command fail, change `expect.path` for `dev-01` to `/harbor/calendar.md`,
run `start` again, then restore the path.

## Use your own files

1. Put short Markdown files in [files/](files/). Update the local filenames and destination
   paths in [run.ts](run.ts). Repeat a path to write a new version.
2. Edit [questions.json](questions.json). Give each case a unique `dev-` or `held-out-` ID
   and a `task`. A full run needs at least one of each. In `expect`, give a path and a
   case-sensitive phrase. For an unanswered question use `"expect": null` and list at
   least one false claim in `invented_facts`. Retired and invented phrases ignore case.
   All phrase checks treat consecutive whitespace as one space.
3. Update the path-specific `retired` facts and the token budget in [provider.ts](provider.ts).
   Keep the held-out questions separate when tuning your setup.
