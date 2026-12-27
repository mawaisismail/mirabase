# Roadmap

What we plan to work on after the first public release, and what we do not plan to do. Everything on this page is a
decided direction; there are no dates, and the order inside a section is not a promise. What has shipped is in
[CHANGELOG.md](../CHANGELOG.md).

The [Engineering Overview](https://mirabase.io/roadmap/overview) maps each component to its code, its guide and what is
planned for it. The public board at [mirabase.io/roadmap](https://mirabase.io/roadmap) shows what is in progress and what is planned;
voting opens there soon, and until then ideas are upvoted in
[Discussions > Ideas](https://github.com/mirabase/mirabase/discussions/categories/ideas). To request a feature, open a
[feature request](https://github.com/mirabase/mirabase/issues/new?template=feature_request.yml) that starts with the
problem you want solved; for an open question, start a discussion in
[Ideas](https://github.com/mirabase/mirabase/discussions/categories/ideas).
Changes to the public API or the data model go through the `rfc` process in [GOVERNANCE.md](../.github/GOVERNANCE.md). If you
want to help with an item, say so in its issue or discussion; most of them have smaller pieces that make good first
contributions ([Your first contribution](../CONTRIBUTING.md#your-first-contribution)). What can be extended today is in
the [README](../README.md#extending-mirabase).

## With the first release

The release workflow publishes these from each release tag ([releasing.md](releasing.md)), 0.11.0 being the first.

- **The engine image**, for amd64 and arm64, signed, with an SBOM, on a public registry, built and started with the
  quickstart on both platforms before it gets a tag. The Compose files start it by default.
- **The packages.** The same tag publishes the TypeScript SDK to npm, the Python SDK to PyPI, the CLI to the GitHub
  release, to npm as `@mirabase/cli` and, once `mirabase/homebrew-tap` exists, to the Homebrew tap, and tags the Go
  SDK, with trusted publishing and no long-lived tokens.
- **The Helm chart** as an OCI artifact next to the image. CI already installs it on a kind cluster with
  `values-minimal.yaml` and runs the same checks as the starter; other values have not been run on a cluster yet.

## Near term (the first weeks after the release)

**Operating it**

These are done:

- **Backup, restore and `doctor` for Kubernetes and AWS**, and a command that rebuilds the vector index from the
  database: `scripts/self-host-k8s.sh` and `scripts/self-host-aws.sh` ([Operations](operations.md)). The object store is
  not copied by either script; version the bucket.
- **A dashboard and alert rules** for the metrics on `/metrics` ([Monitoring](monitoring.md)).

**Using it**

- **Scenario guides**, done: [memory for a chat application](https://mirabase.io/use-cases/per-user-memory),
  [several agents sharing knowledge](https://mirabase.io/use-cases/multi-agent-shared-knowledge), and
  [a support knowledge base from existing documents](https://mirabase.io/use-cases/support-knowledge-base).
- **A clearer configuration reference**, done: every environment variable is marked as required, common or advanced
  ([Environment variables](environment-variables.md)).

## Mid term

- **A plugin SDK on npm.** The plugin interfaces (`MIRABASE_PROVIDER_PLUGINS`) are a package of their own in this
  repository, `@mirabase/plugin-api` (`packages/plugin-api`), with a check command and a project template
  ([Package a plugin](develop.md#package-a-plugin)). Publishing it as a versioned package, so a plugin installs the
  types and knows when they change, is the remaining step.
- **A cleaner engine layering.** Port interfaces moved out of `adapters/` next to the code that uses them, and the
  engine's dependency container split by layer, so that the upward dependencies listed in
  `scripts/architecture/engine-upward-edges.json` go to zero and the modules stop forming one cycle
  ([Architecture](architecture.md#layers-and-the-dependency-rule)).
- **More named extension points.** File parsers are a plugin registry today
  ([develop.md](develop.md#add-a-file-parser)). Next: registries for chunkers and memory kinds, and for retrieval
  sources, vector indexes and object stores, as documented interfaces, each with a loading convention and start and
  stop hooks, so they can live in their own packages.
- **More hook points.** `beforeIngest` and `afterRetrieve` exist today ([providers.md](providers.md#hooks)). Next: the
  same hooks on search results and file reads, and tagging content on the way in.
- **The API and the engine as separate containers, with one configuration.** The HTTP API in its own container in front
  of the engine, both read from one configuration file, so each part can be deployed and scaled on its own.
- **The console in the engine image**, so that the starter and the Compose stack serve it without the CLI. Today
  `mirabase web` serves it ([the console](sdks.md#the-console)).
- **More measurements** on [measuring.md](measuring.md): further benchmarks, always with accuracy, tokens and latency
  for the same run, on a held-out set.

## Not planned

- Replacing PostgreSQL as the main database.
- Training our own extraction, reranking or embedding models.
- Keeping core features (versions, branches, provenance, forgetting) only in the hosted service.
