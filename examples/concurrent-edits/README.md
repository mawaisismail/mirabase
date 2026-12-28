# Two agents editing one file

Can both agents add a task without losing the other's work? These are scenarios 1 and 4 from
[the discussion in #425](https://github.com/mirabase/mirabase/issues/425#issuecomment-8006267538).
They use the [file API](../../docs/api.md#several-agents-in-one-space) directly, with two scripted writers
sharing one starter key.

Start the [local starter and load its address and key](../README.md#before-you-start). From the repository
root, with Node.js 24.2 or later and Git, run:

```sh
node examples/concurrent-edits/run.mjs
```

Use the starter's own key, set by the commands linked above. In a Space created with 0.12.0 or later, an agent key
that overwrites a file without `If-Match` gets `428 precondition_required`, so scenario 1 reports an error.

The script uses only a loopback address. It creates or reuses the Space `ext:example-concurrent-edits` and
leaves two synthetic Markdown lists there for inspection. Each run has a fresh directory. The initial
writes use `If-None-Match: *` so a rerun cannot replace a previous list.

## What to look for

Both writers read the same version of a one-task list before either writes. A adds a review task and
B adds a link check. The order is fixed so no race depends on machine speed. Use `--seed 1` to let B
write first instead (even seeds start with A, odd seeds with B).

| Scenario | Steps after the reads | Check |
| --- | --- | --- |
| 1. Blind overwrite | Each writer replaces the file with its own edited copy. | Each accepted task must appear exactly once. A refusal can explain the absence of the refused task only. |
| 4. Retry | Each writer sends the ETag it read as `If-Match`. After a `412 precondition_failed`, the second writer reads the new version and appends its task once to that copy. | The refusal, fresh read and successful conditional retry must all occur. The initial task and both additions must each appear once. |

With the default seed, both plain PUTs can succeed while B's stale copy drops A's review task.
The version history retains A's copy, but the checker reports a **lost edit** in the final list.
With `If-Match`, B sees the conflict and can keep A's task when it retries.

| Scenario | Mode | Expected result | Lost tasks | Conflicts | Retries | Requests |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| 1 | plain PUT | lost edit | 1 | 0 | 0 | 6 |
| 4 | If-Match | recovered | 0 | 1 | 1 | 8 |

After a successful recovery, the script removes the first writer's task from an in-memory copy of
the final read. The self-test prints `PASS` only if the checker identifies that exact missing task.
It makes no requests and leaves the file and recorded steps intact. The JSON log includes the
removed task and verdict under `selfCheck`.

The expected loss in the plain run does not fail the command. A request error, duplicate task,
failed recovery or failed self-test sets a nonzero exit code. Both rows stay in the table.

## Inspect a run

The table reports missing accepted tasks, conflicts (`412 precondition_failed`), retry attempts, HTTP
requests and elapsed wall time in milliseconds. Each row includes creation and the final verification
read. The shared Space setup is recorded separately. `llmTokens` is zero because the writers and checker
make no language model calls. It excludes background indexing by the engine.

The printed path under `.cache/concurrent-edits/` contains the run as JSON. It records the checkout's
HEAD, seed, Node version, starter origin, Space, file paths, actor, request bodies, preconditions, read
contents, versions, response codes and step timings. Inspect the last read alongside the accepted task
lines. File names, versions and timings vary between runs.

These are synthetic development cases with no held-out set. They do not measure how often real agents
lose edits. Follow [Measuring quality](../../docs/measuring.md) before publishing a comparison.

Run the offline checks, including a deliberately removed accepted task, without the starter:

```sh
node --test examples/concurrent-edits/run.test.mjs
```
