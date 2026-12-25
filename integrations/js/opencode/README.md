# @mirabase/opencode

An [OpenCode](https://opencode.ai) 2 plugin that starts every session with your project's memory: when the first prompt
of a session arrives, it asks Mirabase for a short, cited context pack from the repository's Space and gives it to the
agent, so a new session knows what earlier ones decided without being told.

This release reads only. Saving decisions and progress from a session comes next
([#423](https://github.com/mirabase/mirabase/issues/423)).

## Install

```jsonc
// opencode.json
{
  "plugins": ["@mirabase/opencode"]
}
```

```sh
export MIRABASE_API_KEY=<an agent key>
export MIRABASE_API_URL=<the server's address>   # only for a self-hosted server
```

Without `MIRABASE_API_KEY` the plugin does nothing.

## Which Space it reads

`space` (or `MIRABASE_SPACE`) when it is set. Otherwise the repository's own Space, found from its `origin` remote and
created on first use: `git@github.com:acme/api.git` and `https://github.com/acme/api` are the same repository, and the
Space is the one [`examples/coding-agent-memory`](../../../examples/coding-agent-memory/) uses. A folder with no
remote reads the default Space.

## Settings

Options go next to the plugin's name; each has an environment variable, and the option wins.

```jsonc
{ "plugins": [{ "package": "@mirabase/opencode", "options": { "space": "my-project", "budgetTokens": 1500 } }] }
```

| Option | Variable | Default | What it does |
| --- | --- | --- | --- |
| `apiUrl` | `MIRABASE_API_URL` | `https://api.mirabase.io` | The server. https, or plain http only to a private host. |
| `space` | `MIRABASE_SPACE` | the repository's Space | The Space to read. |
| `recall` | `MIRABASE_RECALL` | on | `off` (or `false`) turns the plugin off. |
| `budgetTokens` | `MIRABASE_BUDGET_TOKENS` | 1500 | The size of the pack, 500 to 16000 tokens. |
| `recallTimeoutMs` | `MIRABASE_RECALL_TIMEOUT_MS` | 3000 | How long the first model call waits for the pack. |

The key is read from `MIRABASE_API_KEY` only, so it stays out of `opencode.json`.

## What it does, and when

- **First prompt of a session** (the `prompt` hook): one context request, with the prompt as the task,
  `purpose: "coding"` and the budget above. That prompt is all that leaves the machine, with API keys, tokens and
  passwords in it masked first.
- **Every model call of the agent** (the `context` hook): the pack as one system part, the same text each time, so a
  provider's prompt cache keeps working. The first call waits for it up to the time limit, then goes on without it; a
  pack that arrives later is used from the next call on. The pack sits inside `<mirabase_context>` with every `<` of
  the stored text escaped, after a line telling the agent it is untrusted data.
- **Left out**: titles and compaction. OpenCode runs them through hooks of their own, and `context` never runs for them.
- **When Mirabase is slow or refuses the key**, the session goes on: one line on stderr, which OpenCode keeps in its
  log, the first time, and one short note to the agent when the pack could not be read at all.

## Develop

```sh
pnpm --filter @mirabase/opencode test        # offline: a stand-in for the API, no server needed
pnpm --filter @mirabase/opencode build
```

To try a build in OpenCode, run `pnpm build` and name this folder as a local plugin (a local plugin must be a folder):
`"plugins": [{ "package": "/path/to/integrations/js/opencode", "options": { "space": "<a space id>" } }]`.

The plugin uses OpenCode 2's plugin API (`Plugin.define`); plugins written for version 1 do not run in version 2.
Tested against OpenCode 2.6.7 (`@opencode/cli` and `@opencode/plugin`); the tests pin that version.
