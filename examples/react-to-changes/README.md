# React when another agent changes a file

A writer publishes `/drafts/plan.md`. A reviewer waits on the change feed and answers each new
version in `/reviews/plan.md`. No polling, no model key.

Three details carry the example:

- **Separate keys.** Each agent has its own identity, so `excludeActor: "me"` leaves the reviewer's
  own writes out of its feed and it never answers itself. With a shared key it would also hide the
  writer.
- **A saved cursor.** The reviewer stores its place in the feed in `.reviewer-cursor`. Stop it, run
  the writer, start it again: the change made while it was down is reviewed once, and older changes
  are not replayed.
- **Expired cursor.** If the saved cursor is too old (`410 cursor_expired`), the reviewer resyncs
  from `tree.snapshot()` — whose cursor continues from exactly the files just read — and reviews the
  current draft instead of stopping.

## Run on a local starter

Use Node 24, pnpm and a disposable [starter](../../docs/self-hosting.md#starter).
From the repository root, install the examples once and start the engine.

```sh
pnpm install --frozen-lockfile
node examples/scripts/setup.mjs
docker compose -f compose.quickstart.yml up -d --wait
```

Then create the Space and the two agent keys. The subshell keeps the owner's key out of your
parent shell.

```sh
(
  eval "$(docker compose -f compose.quickstart.yml exec -T engine node dist/starter/main.js env)"
  pnpm -C examples/react-to-changes run setup
)
```

Setup prints two commands with one-hour keys. Run the reviewer command in one terminal and the
writer command in another. Each writer run publishes a new draft version; the reviewer answers it
within a long poll. Stop the reviewer with Ctrl-C, run the writer again, restart the reviewer, and
it reviews the version it missed. Delete `.reviewer-cursor` to start from now instead of resuming.

Each setup run creates a new Space and two agent identities; they remain available to inspect.
Never give either agent the owner's key.

## Check offline

After installation, the test uses the real SDK with an in-memory transport. No starter or keys are
needed. It covers the restart, the reviewer's own write and the expired cursor.

```sh
pnpm -C examples/react-to-changes typecheck
pnpm -C examples/react-to-changes test
```
