# Mirabase SDKs and CLI

Use Mirabase from TypeScript, Python, Go, the command line and Claude Code. The SDKs and the CLI use the `/v2` API; the Claude Code plugin connects over `/mcp`. All of them see the same files and versions. They read a tenant API key from `MIRABASE_API_KEY` and the address from `MIRABASE_API_URL`; the TypeScript and Python SDKs also take both as options (`apiKey` / `api_key`, `baseUrl` / `base_url`). The released SDKs install with `npm install @mirabase/sdk`, `pip install mirabase` and `go get github.com/mirabase/mirabase/sdk-go@v0.12.0`; the steps below build them from this checkout instead.

This page describes the checkout it is in. On `main` that can include functions that no release has yet: [CHANGELOG.md](../CHANGELOG.md) lists them under "Unreleased" (for Go, so does [sdk-go/CHANGELOG.md](../sdk-go/CHANGELOG.md)). If a function is missing from the SDK you installed, look there first, or read this page at the tag of your version, such as [`v0.12.0`](https://github.com/mirabase/mirabase/blob/v0.12.0/docs/sdks.md).

For the [starter](self-hosting.md#starter), run `eval "$(docker compose -f compose.quickstart.yml exec -T engine node dist/starter/main.js env)"` from the repository root in the shell that runs your client (`http://127.0.0.1:4010`); for the one-machine Compose stack, `eval "$(./scripts/self-host.sh client-env)"` (`http://127.0.0.1:4010`); for the source stack, `eval "$(scripts/dev/stack.sh env)"` (`http://127.0.0.1:4379`).

## TypeScript

Source in `sdk/`; Node.js 20.3 or newer, ESM only, no runtime dependencies.

In the repository (building needs Node.js 24 and pnpm, as in [CONTRIBUTING.md](../CONTRIBUTING.md#set-up-your-environment)):

```bash
corepack enable pnpm
pnpm install && pnpm --filter @mirabase/sdk build
export MIRABASE_SDK_DIR="$PWD/sdk"
```

Then, from your project directory in the same shell:

```bash
npm install "$MIRABASE_SDK_DIR"
```

```ts
import { Mirabase } from "@mirabase/sdk";

const mb = new Mirabase(); // reads MIRABASE_API_KEY and MIRABASE_API_URL
await mb.files.write("/notes/plan.md", "# Plan\n\nWe ship on Friday.\n");
const hits = await mb.search("when do we ship?");
```

If the server repeats a `next_cursor` during a list, `mb.tree.snapshot()` or `mb.usage()`, the SDK stops
with `pagination_cursor_repeated` instead of requesting the same page again.

`mb.changes.watch()` follows the changes in a Space (in Python too) and reconnects after a dropped connection, a `5xx`
or a retryable `429`. Without a `cursor` it first reads the feed once without waiting, to take the current position,
then long-polls from there, so a lost reply to a long poll skips no change. The stream starts when that first read
succeeds: earlier changes are not delivered. To miss nothing from a known point, pass the cursor of
`mb.tree.snapshot()`, or the `stream.cursor` you saved.

When [streaming an answer](../sdk/README.md#streaming-an-answer), call `stream.close()` to end the loop and discard
buffered events. Aborting the caller's `signal` rejects the pending or next read with `signal.reason`.
Both actions discard an undelivered answer even if the server returns a single JSON response.
The [TypeScript guide](../sdk/README.md) also covers conversations and memory.

## Python

Source in `sdk-python/`; Python 3.11 or newer, no dependencies. From the repository root (from another directory, give the path to `sdk-python`):

```bash
python3 -m venv .venv && . .venv/bin/activate
python -m pip install ./sdk-python
```

```python
from mirabase import Mirabase

mb = Mirabase()  # reads MIRABASE_API_KEY and MIRABASE_API_URL
mb.files.write("/notes/plan.md", "# Plan\n\nWe ship on Friday.\n")
hits = mb.search("when do we ship?")

# A memory: pass the request as a dict, or (since 0.11.5) the same fields as keywords
mb.memories.create({"scope": "project", "kind": "preference", "text": "Use pnpm, not npm."})
mb.memories.create(scope="project", kind="preference", text="Use pnpm, not npm.")
```

The full guide is [sdk-python/README.md](../sdk-python/README.md).

## Go

Source in `sdk-go/`; Go 1.23 or newer, standard library only. It covers files, Spaces, entries, retrieval, conversations and memories, but not yet branches or proposals. Installation and the list of what it covers are in [sdk-go/README.md](../sdk-go/README.md).

When you [stream an answer](../sdk-go/README.md#streaming-answers), each successful `Next()` updates `Text()` through that event. `Final()` stays nil until you read the final event. If a read also returns an error, `Next()` delivers the preceding events before `Err()` reports the error. Calling `Close()` stops iteration. Canceling the request context discards buffered events and reports the context error on the next read.

## CLI

`clients/mirabase-cli` is the `mirabase` command, a Go program for macOS and Linux. It reads main without creating a branch (`mirabase ls`, `cat` and `pull`; a key that can only read is enough), syncs a directory with a Space without FUSE (`mirabase sync`, then `mirabase drain` to wait until every local write is uploaded), mounts a Space as a directory (`mirabase mount` and `unmount`), manages branches (`mirabase branch create|list|get|rename|extend|diff|checkpoint|checkpoints|rollback|merge|abandon`), saves a Git repository into a Space and restores it (`mirabase git save|restore|worktree`), and adds the MCP endpoint to an agent host (`mirabase connect <host>`, which writes no key). `mirabase help` prints the usage, `mirabase <command> --help` a command's flags, and `mirabase completion bash|zsh|fish` a shell completion script. On Windows, install and run it inside WSL 2: the npm command below installs the Linux binary there, `sync` needs nothing more, and a mount needs `fuse3` in the WSL distribution (not tested). [clients/mirabase-cli/README.md](../clients/mirabase-cli/README.md) has the commands, the exit codes of `drain` and the FUSE requirements.

Install it one of these ways:

- npm, for macOS and Linux (arm64 and x64, Node.js 18 or newer): `npm install -g @mirabase/cli`.
- Homebrew, on macOS and Linux: `brew tap mirabase/tap && brew trust --tap mirabase/tap && brew install mirabase/tap/mirabase`. It installs the shell completions too. Homebrew 5.1 and later install a cask from a third-party tap only once the tap is trusted; an older Homebrew has no `brew trust`, so leave that step out there.
- An archive from a [GitHub release](https://github.com/mirabase/mirabase/releases): `mirabase_<version>_<darwin|linux>_<amd64|arm64>.tar.gz`, checked against `mirabase_<version>_SHA256SUMS` and its provenance attestation ([docs/self-hosting.md](https://github.com/mirabase/mirabase/blob/main/docs/self-hosting.md)). It holds the completion scripts in `completions/`. Homebrew and npm need no extra step on macOS; for a binary downloaded with a browser, run `xattr -d com.apple.quarantine mirabase` once so that Gatekeeper lets it start.
- Go 1.27.5 or newer: `go install github.com/mirabase/mirabase/clients/mirabase-cli/cmd/mirabase@latest`. It installs the newest version the release workflow has tagged (tags named clients/mirabase-cli/vX.Y.Z, so `@vX.Y.Z` pins one), or the newest commit of `main` before the first such tag.
- From a checkout of this repository: `cd clients/mirabase-cli && go build -o bin/mirabase ./cmd/mirabase`.

On Windows, the CLI runs in WSL 2 (the Linux build); `npx @mirabase/mcp install` connects agent hosts, and the SDKs work natively.

It reads `MIRABASE_API_KEY` (required, except for `connect` and `completion`), `MIRABASE_API_URL` (Mirabase Cloud unless set), `MIRABASE_SPACE` and `MIRABASE_STATE_DIR`. With the engine's address and key loaded as above, sync a directory with the `default` Space. `sync` needs nothing else: it pulls the Space, then watches the directory and pushes your changes (`--once` stops after the first pass). The directory is the root (`/`) of the Space: `~/mirabase/a/b.md` is `/a/b.md`, for `sync` and for a mount. It pushes to a branch, which it opens unless you pass `--branch`; the changes reach main when you merge that branch (below). Until then, reads and search on main, `context` and `answer` do not see them:

```bash
mirabase sync ~/mirabase --space default
```

A mount uses FUSE: fuse3 (`fusermount3`) on Linux, macFUSE on macOS (FUSE-T is not supported). Like `sync`, it works on a branch:

```bash
mirabase branch list --space default
mirabase mount ~/mirabase-branch --space default   # runs until you unmount; opens a branch unless --branch is given
```

The mount logs the branch it works on. Stop it with Ctrl-C, or with `mirabase unmount ~/mirabase-branch` from another shell. To bring the changes to main, run `mirabase branch merge <branch> --message "..." --space default`. A binary built from the checkout is `bin/mirabase` in `clients/mirabase-cli`.

### The console

`mirabase web` serves the Mirabase console at `http://127.0.0.1:4011` and prints a link that opens it (`--open` opens it for you): the application Mirabase Cloud serves as its console, built without accounts, teams and billing. It reads `MIRABASE_API_URL` and `MIRABASE_API_KEY` (or the saved configuration) as every other command does, so it works with a self-hosted engine and with Mirabase Cloud.

In the checkout of a one-machine stack no variable is needed. `./scripts/self-host.sh console` starts `mirabase web --open` with the deployment's address and root key. `mirabase web` itself does the same when `MIRABASE_API_KEY` is not set and the current directory, or one above it, holds `.self-host/root-key.json`: it uses that root key with the address in `.self-host/client.env`, and prints the path of the file it used, never the key. `MIRABASE_API_URL` is used for that key only when `client.env` has no address and it names this machine or a private network. The file must be private (mode `0600`, as `up` writes it) and belong to you; a file that other users of the machine can read is refused with the `chmod` that fixes it, and one another user owns is refused. A root key found this way is never sent to the default address or to another server named in the shell.

| Page | What it shows |
|---|---|
| Home | Ask a question of a Space and get the answer with its sources. Below it, what needs you (memories to review, failed files, keys about to expire, agents whose requests fail) and what changed since your last visit. In an empty Space, three steps: add content, ask a question, connect an agent |
| Files | The tree of a Space, each file's processing state, versions and differences, the memories made from it, trash. Task records written by agents are in the folder `/.mirabase/tasks/` (needs `MIRABASE_EXPERIENCE=on`) |
| Knowledge | Facts, tables and topics extracted from the files of a Space, each with its source. Needs the knowledge layer (`MIRABASE_KNOWLEDGE_MAP=on`, see [Configuration](configuration.md)); with the layer off, the page names the setting |
| Memory | Memories with the file each came from, their history, and what was forgotten on request |
| Context | What an agent receives for a question: the items in their order beside the exact text. Compare token budgets, see plain search hits, or open a stored run |
| Agents | Every agent that uses this engine and every API key, in one list, with what each may do, when it was last seen and when it expires. Open one for its Spaces and folders, its requests and its keys. Set it read-only, require review of its writes, add or remove a Space, show, rotate or replace a key, revoke access. **Connect agent** sets up a client with a new key, and **New API key** issues a key ([Agents and API keys](mcp.md#see-and-change-what-an-agent-reaches)) |
| Activity | Recent API requests, without their bodies; each opens with its stages, what the agent received and its error. **Changes** lists what was changed in the account, and **Queue** what is being processed, per Space how many files are queued, searchable, indexed or failed |
| Spaces | Create, rename and delete Spaces; **Manage access** sets each member's role, write mode and folders ([Members, Space access and reviews](access-and-reviews.md)) |
| Members | The people and agents of the engine: add a person, issue a key, change capabilities, remove access in the Spaces the console's key owns |
| Reviews | File changes proposed by agents, with their diff: approve or reject |
| Usage | Usage against the limits in effect, per Space and in total, and the last 30 days by day, by API key and by operation, with a CSV export. A quota the engine does not enforce reads "No limit" |

These are the pages of the Mirabase Cloud console, from the same code. Billing needs accounts and is not part of the local console; Members takes the place of Team, and Agents lists the agents that use API keys, without the sign-in connections of Mirabase Cloud.

The local console writes files with the key it holds: on the Files page, upload files, create a folder or edit a text file. The Mirabase Cloud console signs in with a session instead, and a console session cannot write files: write them with an API key, through the SDKs, the CLI, MCP or the REST API.

What the console offers follows the key `mirabase web` holds. With an administrator key that is not narrowed (the root key, or a key whose principal has `tenant_admin`, that has `knowledge:manage`, and that is not limited to Spaces or to a metadata scope), every page is listed. With any other key, such as an agent's key, a key limited to some Spaces or a key without `knowledge:manage`, the console does not list Agents, Activity and Members, and does not offer to issue keys or to connect an agent: the engine would refuse those requests with `403`. The engine decides what a key may do; the console only leaves out what would fail.

The page never holds the API key. `mirabase web` listens on this machine only (`--addr` takes a loopback address and port; the default is `127.0.0.1:4011`), checks the `Host` and `Origin` of every request, and adds the key to the requests it forwards to the engine; cookies are not forwarded. Its `/api/` paths answer 403 without a token that is made at each start and written into the pages. The pages are served only to the browser that opened the link `mirabase web` printed; another program or another user of the machine that asks for them gets 403. The link works once. It gives the browser a cookie (`HttpOnly`, `SameSite=Strict`), so reloading a page and opening more tabs at `http://127.0.0.1:4011` work until `mirabase web` stops or the browser is closed. To open the console in another browser, or when the page says the link was used already, stop `mirabase web` with Ctrl-C, start it again and open the new link.

The console is compiled into the CLI. From a checkout, build it first (Node.js 24 and npm):

```bash
cd clients/mirabase-cli
node scripts/build-console.mjs && go build -o bin/mirabase ./cmd/mirabase
```

A binary built without that step (a plain `go build` or `go install`) serves a smaller dashboard instead (queue and usage, agent hosts and keys, Spaces and files, retrieval), which `mirabase web --classic` also opens.

### Preview a pull

Run `mirabase pull ./notes --space default --dry-run` to list the files that would download and see the counts without fetching file contents, creating directories or writing a manifest. Locally edited files are kept. Add `--force` to see which edits a real pull would overwrite. Keep `--dry-run` in the command to preview only.

For scripts, `--json` returns one object with `dry_run: true` and a `files` array. With `--text`, only a real pull can tell which files have no text version.

### What sync leaves out

`sync` and a mount keep some paths on your machine only, so that an imported folder holds what somebody wrote and nothing else:

| Left out by default | Patterns |
|---|---|
| Version control, dependencies, caches | `.git`, `node_modules/`, `.venv/`, `__pycache__/` |
| App and operating-system state | `.obsidian/` and `.trash/` (an Obsidian vault's settings and trash), `.DS_Store`, `Thumbs.db`, `desktop.ini` |
| Temporary, swap, lock and backup files | `*.tmp`, `*.temp`, `*.swp`, `*.swo`, `*~`, `.#*`, `~$*`, `.~lock.*#` |
| Likely secrets | `.env` and `.env.*` (not `.env.example`), private keys (`*.pem`, `*.p12`, `id_rsa`, …), credential files (`.netrc`, `.npmrc`, `.aws/`, `credentials.json`, …) |

To change the list, put a `.mirabaseignore` file at the top of the directory, a regular file in UTF-8. It uses `.gitignore` syntax, is read after the defaults, and can bring one back with `!`. `?` and `[...]` also match letters outside ASCII:

```gitignore
# .mirabaseignore: comments go on their own lines
# leave these out too
attachments/raw/
*.psd
# upload the vault's settings after all
!.obsidian/
```

Upper and lower case do not count in a rule that leaves something out: `secret.txt` also leaves out `Secret.txt`. They do count in a rule with `!`: `!Keep.log` does not bring back `keep.log`. A conflict copy of a file that is left out is left out too. A new rule does not remove from the Space what was uploaded before; `sync --once` names the files and folders your rules left out, and what the Space still has of them.

No rule brings `.git` back. A folder, file or link of that name, in any spelling, is not uploaded, and one that is in the Space is not written to your machine; `mirabase pull` leaves it out as well. To store a repository, use `mirabase git save`.

Two files with the same bytes at two paths are two files; `sync` does not merge them.

### When the rules here and in the Space differ

The file itself is synced, so the rules you add reach every machine that syncs the Space. `sync` reads the rules of the Space before anything else, and what either file leaves out is not uploaded:

- **The file in the Space has all of your rules** and brings nothing else back with `!`: it replaces yours. If you had changed yours too, yours is kept next to it as a conflict copy.
- **The file in the Space lacks one of your rules, or brings something back**: both files stay as they are. `sync` names `/.mirabaseignore` as `not synced` with the rules that differ, and `sync --once` ends with 1. Everything that neither file leaves out is synced. This lasts until you change the file in the directory. If you have no such file and the one in the Space has a line such as `!.env`, it has no effect until you save a file of your own. `sync` prints the command that copies the file.
- **You change the file in the directory** after `sync` has read the one in the Space: yours replaces the one in the Space. **Any change counts, also a comment, and what only the rules in the Space left out is then uploaded.** To keep the rules of both, first add the ones that `sync` names.
- **The file is missing in the directory**: `sync` puts it back with its last text. **The file is missing in the Space**: `sync` uploads yours again. To end all of your rules, save the file empty; you can delete the empty file after the next sync.

Rules are compared as text. When somebody writes the same rules in other words, such as `/drafts/` for `drafts/`, `sync` also names the file until you change yours.

It does not matter who changes the file in the directory. A `git checkout` that puts an older `.mirabaseignore` back is a change like any other, so the older rules then replace those in the Space.

Rules that you save hold for every file that is not sent yet, also for uploads that wait since an earlier run. An upload that is already on its way is not called back. Rules that are changed on another machine hold here as soon as `sync` hears of the change.

**On a disk that several computers share**, such as a network drive or a cloud folder, wait until the directory is complete before you start `sync` on another computer. If your `.mirabaseignore` has not arrived yet, `sync` writes the one from the Space in its place.

**When you sync one directory with two Spaces**, sync both after you change `.mirabaseignore`, and do not delete the file before that. `sync` remembers the last rules for each Space. When it puts the file back for the Space that you have not synced since, it writes the older rules, and what only the newer ones leave out is then uploaded to both.

`sync` uploads nothing and says why when it cannot read the rules, because it would not know what to leave out:

- `.mirabaseignore` is a link. `sync` prints the command that puts a copy of the rules in its place. To share one rules file between directories, copy it.
- It is a folder, is not UTF-8 text, or is only in iCloud. Finder shows it with Cmd+Shift+. so that you can download it.
- The directory has it in two spellings, such as `.mirabaseignore` and `.MirabaseIgnore`, which the server treats as one file. Put the rules in one and delete the other.
- The file in the Space is not UTF-8 text. Correct it there, or change yours, which then replaces it.
- The server answers `503 original_unavailable` for the file in the Space, on every run. A server older than 0.12.0 that keeps originals in the object store does this when a file with the same text was uploaded to the branch as another type before. An upgrade of the server to 0.12.0 makes the file readable. Until then, delete the file in the Space through the API and save another text here, such as one more comment.

**A mount** takes the rules that the branch has when it starts, and then follows the changes you save in it. It does not follow changes from other machines until you mount again. A change does not affect a file that already waits for its upload. To end your rules in the mount, save the file empty; when you delete it or move it away, they hold until you mount again. When it cannot read what you saved, it says so in its log and goes on with the last rules it could read. When it cannot read the rules of the branch at the start, it does not start; `--read-only` does.

When you rename a folder in a mount, what the rules leave out in it moves along and stays on your machine. Under a name that the rules do not leave out, a file goes to the Space. With a rule for one folder only, such as `/docs/private/`, a folder can hold files that are left out under just one of the two names. A program that renames it then gets the error `EXDEV` (cross-device link); `mv` copies the files one by one instead, and those that the rules do not leave out under the new name are uploaded. When a folder that the rules leave out holds two names that are one name to the server, such as `A.md` and `a.md`, it cannot be renamed to a name that they do not leave out: the rename fails with `EEXIST`, nothing moves, and the log of the mount names both. Rename one of them first.

### What sync does when it cannot upload

`sync` does not overwrite or delete a local file whose content is not on the server:

- **The server refuses a file** (a quota, a size limit, a missing permission): the file stays as it is, and `sync` sends it again on the next run. While it watches, it also does so every 5 minutes, when you edit the file, and on `mirabase drain`; without a running `sync`, `drain` only names the file, unless other writes wait. A refused deletion brings the file back with the next run, which names it; delete it again if it should go.
- **The file differs on both sides**, also on the first sync into a folder that already holds files: the server's version keeps the name, and yours is kept next to it as `name (conflict host time).ext`.
- **Two names are one name to the server**, which ignores upper and lower case and the width of characters (`Plan.md` and `plan.md`): the first is synced, the other stays on your machine only until you rename it.
- **A file or folder cannot be read**: it is left alone on both sides, and the rest is synced.
- **A program keeps changing a file** just when `sync` is about to upload it: after a few tries `sync` leaves it alone, names it and syncs the rest. The same goes for a program that changes many files one after the other all the time. While it watches, `sync` tries again after a pause.
- **A file is only in iCloud.** Older versions of macOS replace a file that iCloud Drive moved off the disk with a placeholder, `.Note.md.icloud`. `sync` does not take the file for deleted and does not upload the placeholder. Download the file in Finder, then sync again.
- **The synced folder itself is gone**, as with a disk that is not mounted: nothing is deleted on the server. When you start `sync` for it again, it creates the folder and downloads the branch into it. A folder that is there but empty counts as deleted files.
- **`sync` stopped before everything was uploaded**: start it again, or run `mirabase drain`. Without a running `sync`, `drain` syncs the directory once when writes wait: it uploads what the directory holds and its rules allow now, and also downloads what changed in the Space. When the directory is not there, it sends nothing and ends with 1; `mirabase drain <dir> --ack` forgets the writes that wait, if the directory or its branch is gone for good. `mirabase mount` does not start for a directory while writes of `sync` wait, and the other way round.

`sync --once` and `drain` name each path that was refused, could not be synced or was kept twice, with the reason, and exit with 1, or with 3 for a conflict copy ([Troubleshooting](troubleshooting.md)). While it watches, `sync` writes them to its log.

### Links

`sync` stores a symbolic link as a link: where it points, not what is there. It reads, writes and deletes nothing below a link inside the directory, also when the link leads to another folder in it. If you replace a folder by a link and the Space gets something new in that folder, `sync` keeps your link, names the path as `not synced` and `sync --once` ends with 1. Move the link away, and the next run downloads the folder. The directory you give on the command line can itself be a link. `mirabase pull` does not write below a link either; it names the files and ends with 1.

### Import an Obsidian vault

The Mirabase CLI imports an Obsidian vault's notes, attachments and canvases into a Space with `mirabase sync`, keeping their folder paths. No Obsidian plugin is needed. Obsidian's settings (`.obsidian/`) and trash (`.trash/`) stay on your machine ([What sync leaves out](#what-sync-leaves-out)); if you renamed Obsidian's configuration folder, add its name to `.mirabaseignore` before the first sync.

Give the vault a Space of its own: the folder becomes the root of the Space, and `sync` also downloads what the Space already holds. Create one on the console's Spaces page and use the id from its **Copy Space ID** button in place of `ext:obsidian-vault` below, or create it with a key that has `knowledge:manage`:

```bash
curl -fsS -X PUT "${MIRABASE_API_URL:-https://api.mirabase.io}/v2/spaces/ext:obsidian-vault" \
  -H "Authorization: Bearer $MIRABASE_API_KEY" \
  -H "Content-Type: application/json" -d '{"name": "Obsidian vault"}' > /dev/null
```

Then upload the vault and publish it:

```bash
mirabase sync ~/path/to/Vault --space ext:obsidian-vault --once
mirabase branch merge <branch> --message "Import Obsidian vault" --space ext:obsidian-vault
```

`mirabase sync --once` uploads the files that pass the sync filters to a branch, then prints a summary and the merge command for that branch. The merge publishes the notes to main, where agents find them in search and context packs once they are indexed. One merge command takes up to 1,000 files and folders. For a larger vault, merge folder by folder with `--paths "/Folder"` (repeat `--paths` for more files or folders), or [run the merge as a job](https://mirabase.io/developers/branches#async-merge), which takes up to 10,000. The CLI also keeps a read-only `.mirabase/memory/MEMORY.md` in the vault folder and never uploads it.

A merged branch takes no more writes. To bring in later changes, open a new branch, with a new name each time, and sync to it. Merge the earlier branch completely first: a new branch starts from main, and `sync` removes from the folder the notes that are only on the earlier one. They come back when you sync to that branch again, as long as it exists.

```bash
mirabase branch create vault-update --space ext:obsidian-vault
mirabase sync ~/path/to/Vault --space ext:obsidian-vault --branch vault-update --once
mirabase branch merge vault-update --message "Update Obsidian vault" --space ext:obsidian-vault
```

## Agent plugin

The Claude Code plugin lives in its own repository, [mirabase/skills](https://github.com/mirabase/skills): the MCP server, skills that tell the agent what to store and when, and hooks that save the conversation so that memories can be distilled from it. Add it from Claude Code with `/plugin marketplace add mirabase/skills`, then `/plugin install mirabase@mirabase`. It needs Node.js 18 or newer on `PATH` for the hooks, and reads the address and the key from the environment Claude Code starts in: for a self-hosted engine set both `MIRABASE_API_URL` (without it the plugin talks to Mirabase Cloud) and `MIRABASE_API_KEY`, the agent's own key and not the root key. [MCP](mcp.md#claude-code) has the steps. For Codex, paste the section in its [codex/AGENTS.md](https://github.com/mirabase/skills/blob/main/codex/AGENTS.md) into your project's `AGENTS.md`.

## Framework integrations

Integrations for the Vercel AI SDK, LangChain and LangGraph (TypeScript and Python), LlamaIndex, the OpenAI Agents SDK (TypeScript and Python), Mastra and CrewAI, and MCP install assets, are in `integrations/`. They are released with the SDKs under the same version and take the SDK of their own minor version. They are on npm (`@mirabase/vercel-ai`, `@mirabase/langchain`, `@mirabase/langgraph`, `@mirabase/mastra`, `@mirabase/openai-agents`, `@mirabase/mcp`, `@mirabase/migrate`) and PyPI (`mirabase-langchain`, `mirabase-langgraph`, `mirabase-llamaindex`, `mirabase-crewai`, `mirabase-openai-agents`); [integrations/README.md](../integrations/README.md) says how to install each and how to build them from this repository. Runnable projects that use them are in [examples/](../examples/README.md), with a stand-in model so that answers and memory work without a model key. [Framework integrations](integrations.md) has a short example and a guide for each. A Google ADK integration (`mirabase-google-adk`: memory service and tools) is in `integrations/python/google-adk/`, and a Haystack integration (`mirabase-haystack`: retriever) in `integrations/python/haystack/`; both are tested with the others but held back from releases, so build them from this repository.
