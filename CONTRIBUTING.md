# Contributing to Mirabase

Thank you for helping. This guide covers how to report problems, how to propose changes, and how to build and test Mirabase from source.

## Ways to help

Anyone with a GitHub account can open an issue. You do not need to ask first, be a contributor or have a fix. If no form fits, [open a blank issue](https://github.com/mirabase/mirabase/issues/new?template=BLANK_ISSUE).

- **Report a bug.** [Open a bug report](https://github.com/mirabase/mirabase/issues/new?template=bug_report.yml): what happened, and how to see it again if you can.
- **Ask for a feature.** [Open a feature request](https://github.com/mirabase/mirabase/issues/new?template=feature_request.yml). The problem is enough to start with; add the API you would like if you have one in mind.
- **Ask us to connect a tool.** [Name the agent, app or framework](https://github.com/mirabase/mirabase/issues/new?template=integration_request.yml) and what it should do with Mirabase.
- **Share a use case.** [Tell us what you use Mirabase for](https://github.com/mirabase/mirabase/issues/new?template=use_case.yml), or show something you built, and what got in the way.
- **Pick up a first task.** [Start here (#151)](https://github.com/mirabase/mirabase/issues/151) lists open tasks, from a few hours of work to bigger projects. See [Your first contribution](#your-first-contribution).
- **Fix the docs.** Small fixes can go straight to a pull request. If something is unclear, [say so](https://github.com/mirabase/mirabase/issues/new?template=documentation.yml).
- **Ask a question.** Use [Discussions](https://github.com/mirabase/mirabase/discussions). [SUPPORT.md](.github/SUPPORT.md) lists where each kind of question goes.
- **Report a vulnerability.** Follow [SECURITY.md](SECURITY.md). Do not open a public issue.

## Your first contribution

1. Pick a task from [Start here (#151)](https://github.com/mirabase/mirabase/issues/151). Each one explains why it matters, where to look, and how to tell when it is done.
2. Claim it (next section), then set up your environment and run the tests for the area you change ([Which tests to run](#which-tests-to-run)).
3. Open a pull request that says `Closes #<issue>` when the task has an issue. A draft pull request is a good way to ask early questions.

Good places to start: the SDKs and the CLI (`sdk/`, `sdk-python/`, `sdk-go/`, `clients/mirabase-cli/`), the examples and integrations, document parsing (`packages/document-parsing/`) and the docs. Changes to authentication, permissions, tenancy or migrations are not first issues: they need a maintainer from the start.

Building on Mirabase does not always need a change to the engine: the API, the SDKs, the MCP server, skills, the Claude Code plugin ([mirabase/skills](https://github.com/mirabase/skills)), webhooks and model provider plugins are the extension points available today ([README](README.md#extending-mirabase)). There is no plugin SDK and no registry for parsers, chunkers or memory kinds yet; a new file type or memory kind is a change to the engine, so open an issue first. Before changing the engine, read [docs/architecture.md](docs/architecture.md): the code map, the layer rules, where new code goes, and recipes for adding a model provider, an MCP tool, a `/v2` route or a migration. The main engine directories each have a short README. If you work with a coding agent such as Claude Code or Codex, it reads [AGENTS.md](AGENTS.md): the layout, the commands and the rules that the checks enforce.

## Where help is most wanted

To find your way first, pick a component on the [Engineering Overview](https://mirabase.io/roadmap/overview): each one lists its code, its guide, its open issues and what is planned for it.

In the order it helps most right now:

1. **Run it and report what breaks.** Try the [Quickstart](docs/quickstart.md), the longer [walk-through with curl](docs/walkthrough.md) or a [self-hosted deployment](docs/self-hosting.md) on your platform, and report every place where it does not do what the docs say, with the exact steps. At this stage that is the most useful contribution there is.
2. **Self-hosting.** The near-term items of the [roadmap](docs/roadmap.md#near-term-the-first-weeks-after-the-release): backup and restore for Kubernetes and AWS, a `doctor` for them, and a dashboard and alert rules for the metrics on `/metrics`. Also running the Helm chart on a cluster with values other than `values-minimal.yaml`, which CI does not do yet ([With the first release](docs/roadmap.md#with-the-first-release)).
3. **Integrations and examples.** Adapters for agent frameworks (`integrations/`), guides for MCP hosts (`integrations/mcp/hosts/`), and examples of a real workflow (`examples/`). Open an issue before a new integration: say which framework and who uses it, because every integration is published and kept working with each release.
4. **Document parsing.** Files that parse badly, with a sample you may share, and fixes in `packages/document-parsing/`. A new file type is an engine change: issue first.
5. **SDKs and the CLI.** Clearer errors and examples, and features one SDK has and another lacks (TypeScript, Python, Go).
6. **Docs.** Corrections, and the translated README files in `docs/i18n/` (de, es, fr, ja, ko, zh-CN), where a native speaker's corrections are especially welcome.
7. **Measurements.** Running the [benchmarks](docs/benchmarks.md) on your own hardware and models, and new measurements made as [docs/measuring.md](docs/measuring.md) describes.

Changes to authentication, permissions, tenancy, migrations or retrieval ranking are welcome too. Start with an issue, and expect a slower and more careful review.

## What we do not accept

So that nobody spends a weekend on a pull request that will be closed:

- **A change larger than a small fix without an agreed approach.** Open an issue first and wait until it is labeled `accepted` or a maintainer agrees in a comment.
- **Code for the hosted service**: accounts, plans, billing, usage metering. It does not belong in this repository ([docs/editions.md](docs/editions.md)).
- **Moving a core feature into the hosted service only, or making the engine call home.** The engine sends no telemetry and reports to no Mirabase server, and it stays that way.
- **Replacing PostgreSQL, or adding a service every deployment must run.** An optional provider behind the existing interfaces is fine ([docs/architecture.md](docs/architecture.md)).
- **A new runtime dependency without a reason.** Every one is something each self-hoster runs and we patch; say in the issue why it is worth that.
- **Bulk changes**: reformatting, renaming or "cleaning up" many files at once, or spelling-only changes spread across the tree. Fixing a typo in the page you were reading is welcome.
- **Unreviewed generated code** (see [Using AI tools](#using-ai-tools)).
- **A change to public API behaviour that skips the `rfc` process** in [GOVERNANCE.md](.github/GOVERNANCE.md).

If you are not sure, ask in the issue or in [Ideas](https://github.com/mirabase/mirabase/discussions/categories/ideas) before you write code.

## Claiming an issue

- **To claim**, comment on the issue, for example "I'd like to work on this". A maintainer assigns it to you and adds the `claimed` label. If someone is already assigned, ask them in the issue before starting.
- **Show progress.** A comment, a pushed commit or a draft pull request counts. If there is no progress for **7 days**, a maintainer may unassign the issue and remove `claimed`, so someone else can take it. You can always claim it again later, and you are welcome to say "I can't finish this" at any time.
- **Without a claim** you can still send a pull request; if two arrive for the same issue, the claimed one is reviewed first.

## Pull requests

We welcome pull requests. To make sure your time is well spent:

1. For anything larger than a small fix, open an issue first and wait for a maintainer to agree on the approach (the issue gets the `accepted` label).
2. Keep one change per pull request, with tests ([What we check before merging](#what-we-check-before-merging)). Public behaviour changes need docs and a `CHANGELOG.md` entry.
3. Sign off every commit (see [Commits](#commits)).
4. CI must be green. The pull request template lists what to check before you ask for review.
5. Changes to the public API or the data model follow the `rfc` process in [GOVERNANCE.md](.github/GOVERNANCE.md).

By contributing, you agree that your contribution is licensed under the [Apache License 2.0](LICENSE).

### What we check before merging

We want your pull request merged. These are the points a review looks at, so you can check them before you ask:

- **One change per pull request.** The title says what it does. An unrelated fix goes in its own pull request; open as many as you like.
- **A test that fails without the change.** A bug fix or a behaviour change comes with a test that fails without the change and passes with it. Reviewers check this by reverting the change and running the test. If no test can show the change, say why in the pull request.
- **The same behaviour in every SDK.** Where the TypeScript, Python and Go SDKs have the same function, it behaves the same in all three. If you change it in one, check the other two and bring any that differ in line in the same pull request. If you cannot, say so, and a maintainer can help with the other languages.
- **Text that is literally true.** What the pull request adds to `CHANGELOG.md`, the docs, the README files and help text is true of the code as it is, and says no more than the change does. Breaking changes go under "Breaking changes".
- **What blocks a merge.** Confirmed bugs, regressions and security issues are fixed before merging. Nits and pre-existing issues that a review finds can be follow-ups; they do not hold up your pull request.

### Who reviews

Pull requests are reviewed by the **maintainers** listed in [MAINTAINERS.md](.github/MAINTAINERS.md). One approving review from a maintainer is needed to merge; changes to the engine's data model, permissions or migrations need a second one once the project has a second maintainer (it has one for now). The project has one maintainer, who triages once a week and aims to answer a new issue within 7 days and to review a pull request within 14; security reports and `priority/p0` issues are looked at every working day. These are targets, not guarantees. [docs/community/triage.md](docs/community/triage.md) describes what happens to an issue or a pull request and what each status label means. Other users can often help sooner in [Discussions](https://github.com/mirabase/mirabase/discussions). If a pull request has had no response after that, a polite ping in it is welcome.

Maintainers label pull requests when they merge them: one `type/*` label (it decides the section of the release notes, see `.github/release.yml`), and `breaking` or `migration` when they apply. The full set of labels is in [.github/labels.yml](.github/labels.yml).

<a id="how-approved-pull-requests-reach-main-for-now"></a>

### How approved pull requests reach main

A maintainer squash-merges the approved pull request on GitHub. It reaches `main` as one commit that keeps you as the author, and the release notes of the next version list you.

For older pull requests, closed with the `landed` label means accepted.

### Commits

- **Sign off every commit** with `git commit -s`. This adds a `Signed-off-by: Your Name <you@example.com>` line and certifies the [Developer Certificate of Origin](https://developercertificate.org/): you wrote the change, or have the right to submit it under the project's license. The name and email must match the commit author. Forgot? `git commit --amend -s` for the last commit, `git rebase --signoff main` for all of them. The `DCO` check on each pull request reports commits without a sign-off.
- **Message format**: a short summary line in the imperative, prefixed with the kind of change and, optionally, the area: `fix(sdk-python): refuse an empty path parameter`. Kinds: `feat`, `fix`, `docs`, `test`, `perf`, `refactor`, `build`, `ci`, `chore`. Add `!` after the kind for a breaking change (`feat(api)!: …`) and explain the break in the body.
- Write commit messages, comments and user-facing text in English.
- The pull request title should follow the same format: a maintainer squash-merges it into `main` as one commit (see [How approved pull requests reach main](#how-approved-pull-requests-reach-main)).

### Using AI tools

- You are welcome to use AI coding tools such as Claude Code or Codex. The repository has an `AGENTS.md` file written for them.
- You are responsible for everything you submit. Read every line, understand it, be ready to explain it in review, and run the tests yourself. Your Developer Certificate of Origin sign-off means the same thing whether or not a tool helped: you certify that you have the right to submit the change.
- If an AI tool wrote a substantial part of a pull request, note that in the description and name the tool.
- Pull requests that look like unreviewed generated output are closed without a detailed review. Examples include changes unrelated to the issue, calls to functions or endpoints that do not exist, and tests that were never run.
- If you draft an issue or security report with an AI tool, check it against the code before submitting. Reports about behaviour the code does not have are closed.
- Pull requests opened by an automated agent with no person behind them are not accepted unless a maintainer agrees in an issue first.

## Set up your environment

You need Node.js 24 (`.nvmrc`), pnpm, Docker with Compose v2, `openssl` and `curl` (the source stack uses both), and, for the SDK and CLI, Python 3.11+ and Go (version in `clients/mirabase-cli/go.mod`).

```bash
git clone https://github.com/mirabase/mirabase.git
cd mirabase
./scripts/dev/setup.sh
```

`setup.sh` is safe to run again. It checks the toolchains, enables pnpm through Corepack, creates `.env` from `.env.example`, configures the git hooks, installs dependencies, and builds the packages, the engine, the TypeScript SDK and the CLI. Run `./scripts/dev/setup.sh --help` for its flags (`--skip-build`, `--skip-python`, `--skip-go`, `--skip-hooks`, `--force`).

To set up by hand instead:

```bash
corepack enable pnpm
test -e .env || cp .env.example .env
pnpm install --frozen-lockfile
pnpm build
./scripts/setup-hooks.sh
```

The root `.env` is for Docker Compose and for running the engine by hand. Compose reads it for the variables in `compose.quickstart.yml` and `docker-compose.yml` (for example `LLM_BASE_URL` for the starter's model, `MIRABASE_PORT`, `MIRABASE_DOMAIN`), and `set -a; . ./.env; set +a` loads it into a shell. Every line of `.env.example` is commented out, so a fresh copy changes nothing: the starter still has no answer model and uses its bundled embedding model. A line you uncomment does take effect in the starter when Compose passes that variable on; [docs/configuration.md](docs/configuration.md#where-to-put-settings) says which file each stack reads.

## Run Mirabase locally

To try Mirabase or to test a client change (SDK, CLI, plugin, examples) against a real engine, the starter is enough. It needs no Node.js and no model key. The first start pulls the published engine image; to run your local changes to the engine, set `MIRABASE_IMAGE=mirabase-engine:local` and add `--build`, which builds the image from this checkout in Docker (about 6 to 15 minutes, depending on the machine). It chooses no answer model: for the examples and for a test that needs answers or memories, `./scripts/setup-models.sh --provider stand-in` connects the stand-in (not a language model; it quotes sentences back):

```bash
docker compose -f compose.quickstart.yml up -d --wait
eval "$(docker compose -f compose.quickstart.yml exec -T engine node dist/starter/main.js env)"   # http://127.0.0.1:4010
```

`docker compose -f compose.quickstart.yml down` stops the starter and keeps its data. To delete the data, the root key included:

```bash
docker compose -f compose.quickstart.yml down -v   # deletes the starter's database, files and root key
```

To change the engine or the console, run them from source with reload:

```bash
pnpm dev                             # the source stack, the engine restarting on change, the console on http://127.0.0.1:4380
eval "$(scripts/dev/stack.sh env)"   # in a second terminal: exports MIRABASE_API_URL and MIRABASE_API_KEY
```

`pnpm dev` stays in the foreground; Ctrl-C stops the engine and the console and keeps the data. [Develop and extend](docs/develop.md) walks through it and adds a Skill, a model provider, an MCP tool and a file parser as worked examples.

For the stack alone, with the engine in the background and no reload:

```bash
pnpm dev:stack                       # databases in Docker, migrations, a local tenant and an API key
```

After a code change under `pnpm dev:stack`, rebuild the engine and restart the API, keeping the data:

```bash
./scripts/dev/start-api.sh
```

To stop the source stack you also delete its data. `pnpm dev:stack:down` stops the engine, removes the stack's containers and volumes, and deletes `.dev-stack/`, so the data and the key are gone:

```bash
pnpm dev:stack:down   # deletes the source stack's data and key
```

Ports can be changed with `MIRABASE_DEV_ENGINE_PORT`, `MIRABASE_DEV_PG_PORT`, `MIRABASE_DEV_QDRANT_PORT` and `MIRABASE_DEV_S3_PORT`. The source stack does not read `.env`: model settings and other overrides go in `.env.dev`; see [docs/configuration.md](docs/configuration.md).

## Run the tests

```bash
pnpm test:unit          # engine tests that need no database or network
pnpm test:packages      # domain packages
pnpm test:sdk           # TypeScript SDK
pnpm test:python        # Python SDK
pnpm test:go            # CLI
(cd sdk-go && go test ./...)   # Go SDK

pnpm test:stack:up      # database and vector index for the integration tests
pnpm test:integration   # every engine test against real services; takes a while
pnpm test:stack:down
```

Some integration tests need `ffmpeg`, `ffprobe` or LibreOffice on `PATH`. Without them those cases are skipped with a reason, except in CI.

For a sense of time: on GitHub's runners the unit tier takes 5 to 10 minutes and the engine integration tests 35 to 65 minutes, so a pull request's whole CI run takes 40 to 75 minutes. Most changes only need the rows of the table below that match the files you touched.

To run one engine test file:

```bash
# a file that needs no database (the unit tier)
pnpm --filter @mirabase/engine exec vitest run --config vitest.unit.config.ts src/<dir>/<file>.test.ts
# a file that needs the database, with the test stack up
pnpm --filter @mirabase/engine test src/<dir>/<file>.test.ts
```

A file that needs the database is not in the unit tier, so the first command reports "No test files found" for it. Add `-t "<test name>"` to run one test.

### Which tests to run

Run `pnpm check` (the linter, the type check and the engine's unit tests; no Docker, about two minutes), plus the line for every area you changed. CI runs everything on each pull request, so you do not need the slow ones locally unless you changed that area.

| You changed | Run at least | Needs |
|---|---|---|
| `docs/`, README files | Nothing; check that links and commands still work | |
| `packages/*` | `pnpm test:packages` | |
| Engine code (`apps/mirabase-engine/`) | `pnpm test:unit`, then the related files with the test stack (`pnpm test:stack:up`, then `pnpm --filter @mirabase/engine test src/<dir>/<file>.test.ts`) | Docker |
| Engine routes, migrations, retrieval | `pnpm test:integration` | Docker, a while |
| The object store adapter (`apps/mirabase-engine/src/object-store/`) | With the test stack up (`pnpm test:stack:up`): `./scripts/dev-certs.sh`, `docker compose -f scripts/dev/docker-compose.object-store-test.yml up -d --wait objects` and `docker compose -f scripts/dev/docker-compose.object-store-test.yml run --rm bucket`, then `MIRABASE_TEST_S3_LENIENT_STORE=1 pnpm --filter @mirabase/engine test src/object-store/s3-live.test.ts` | Docker |
| TypeScript SDK (`sdk/`) | `pnpm test:sdk` | |
| Python SDK (`sdk-python/`) | `pnpm test:python` | Python 3.11+ |
| CLI (`clients/mirabase-cli/`) | `pnpm test:go`, and `gofmt -l .` prints nothing | Go |
| Go SDK (`sdk-go/`) | `(cd sdk-go && go test ./...)`, and `gofmt -l .` prints nothing there | Go |
| Integrations (`integrations/`) | `cd integrations && pnpm install && pnpm sdk && pnpm -r test` (and `pnpm test:python` for the Python ones) | |
| Examples (`examples/`) | Run the example against the starter, as its README says | Docker |
| Deployment files (`deploy/`, Compose files) | `docker compose -f <file> config`; for the chart `helm lint deploy/helm/mirabase` | Docker, Helm |

## Code style

- TypeScript and JavaScript are checked by Biome and compiled with strict options. Go is formatted with `gofmt` and checked with `go vet`.
- `pnpm check:boundaries` enforces the module boundaries and the engine's layers in `scripts/architecture/modules.json`: a new engine directory must be placed in a layer, and an inner layer may not start importing an outer one ([docs/architecture.md](docs/architecture.md#layers-and-the-dependency-rule)).
- The pre-commit hook runs `./scripts/hooks/lint.sh`. Run it and `pnpm check` before you push.
- A new endpoint or MCP tool needs its TypeSpec definition in `schema/developer/`, tests, and a `CHANGELOG.md` entry.
- A new environment variable needs a description in `docs/environment-variables.json`. Then run `pnpm env:reference` to regenerate the reference and `.env.example`.
- Write commit messages, comments and user-facing text in English.

## Release process

Maintainers release from `main`, or from a branch `release/X.Y.Z` when a fix cannot wait for the work on `main` ([docs/releasing.md](docs/releasing.md#a-fix-release-from-its-own-branch)). One version number covers the engine, the API document, the SDKs and the CLI. A release:

1. sets the version in every package manifest, `apps/mirabase-engine/src/version.ts`, `sdk/src/developer/version.ts`, `sdk-python/src/mirabase/_version.py` and `sdk-go/version.go`;
2. regenerates the OpenAPI document (`npm --prefix schema run compile`) and the SDK types (`pnpm --filter @mirabase/sdk codegen`);
3. moves "Unreleased" in `CHANGELOG.md` under the new version, with "Breaking changes" and "Migrations" filled in, and adds the version heading to `sdk-go/CHANGELOG.md`;
4. tags the commit `vX.Y.Z`.

The tag runs `.github/workflows/release.yml`: it checks the versions, drafts the release notes, publishes the TypeScript and Python SDKs to npm and PyPI with trusted publishing (after a maintainer approves), tags the Go SDK (sdk-go/vX.Y.Z, which Go needs for a module in a subdirectory), puts the CLI on the GitHub release and on npm (and in the Homebrew tap once `mirabase/homebrew-tap` exists), publishes the integration packages, and publishes the engine image and the Helm chart, all with the tag's version. [docs/releasing.md](docs/releasing.md) has the steps, the guards and the one-time setup. Nothing runs until a maintainer turns it on with a repository variable.
