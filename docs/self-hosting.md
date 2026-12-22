# Self-hosting

Run Mirabase on your own machine or servers. One container image serves every deployment; what differs is where originals and vectors are stored and how many replicas run.

| Deployment | Runs | For |
|---|---|---|
| [Starter](#starter) | The engine, PostgreSQL and a small local embedding model; the answer model is the one you choose. Originals on a local volume, search inside PostgreSQL. | Trying Mirabase and development. Not for real data |
| [Docker Compose](#docker-compose-one-machine) | The engine, PostgreSQL, Qdrant (vector index), SeaweedFS (S3-compatible object store), a small local embedding model, an optional TLS proxy | A small team on one machine |
| [Kubernetes](#kubernetes) | API and worker replicas; the database, vector index and object store you already run; the model endpoints you name | A company with a platform team |
| [AWS](#aws) | ECS Fargate, RDS PostgreSQL, S3, a load balancer; the model endpoints you name | A team that wants its own AWS account |

Three stacks run on one machine. They use different settings files, and the first two publish the same API port, so run one of them at a time. To use other ports, put `MIRABASE_PORT` (and, for the one-machine stack, `MIRABASE_OBJECTS_PORT`, the object store's published port, before the first `init`, which writes it into `.self-host/engine.env`) in `.env` at the repository root: Compose reads that file on every command and `scripts/self-host.sh` reads it too. A port set only in your shell is lost the next time you run `docker compose up` without it, and the API moves back to 4010 while `client-env` still names the old port; `./scripts/self-host.sh doctor` says which of the two its port comes from when they differ. Do not choose one of the [ports that `fetch` refuses](https://fetch.spec.whatwg.org/#port-blocking) (4190, 6000, 6665 to 6669 and 10080 among them): `curl`, Python and Go reach the API there, but browsers and Node.js, and so the console and the TypeScript SDK, fail with `bad port` before they connect. The scripts warn when `MIRABASE_PORT` is one of them. The starter and the one-machine stack read the same `.env`, so to run both at once, start one of them with the port set in the shell instead:

| Stack | Start | API | Settings | Other published ports |
|---|---|---|---|---|
| The starter | `docker compose -f compose.quickstart.yml up -d --wait` | `127.0.0.1:4010` | `.env` next to `compose.quickstart.yml` | None |
| The one-machine Compose stack | `./scripts/self-host.sh up` | `127.0.0.1:4010` | `.self-host/engine.env` | `127.0.0.1:8333` (object store, for signed URLs); 80 and 443 with the `tls` profile |
| The source stack (for working on Mirabase) | `pnpm dev:stack` | `127.0.0.1:4379` | `.env.dev` | `127.0.0.1:54379` (PostgreSQL), `63379` (vector index), `9379` (object store) |

[Configuration](configuration.md#where-to-put-settings) says how each one reads its settings.

**Entity cards in context packs** are off by default. With the knowledge map enabled, set `MIRABASE_KNOWLEDGE_ONTOLOGY=shadow` to extract and store explicit facts from project files, or `on` to also serve cards. Use the starter's `.env` or the one-machine stack's `.self-host/engine.env`. Helm's `config.MIRABASE_KNOWLEDGE_ONTOLOGY` (quote the value in YAML) and the AWS `KnowledgeOntology` parameter each set the mode for both the API and workers.

## What you need

For the starter and the one-machine Compose stack. `./scripts/self-host.sh doctor` (add `--starter` for the starter) checks this list on your machine, then the running stack and its models.

| | Needed | Why |
|---|---|---|
| Machine | macOS on Apple Silicon or Intel, or Linux on amd64 or arm64. On Windows, use WSL2 with Docker Desktop's WSL integration and run every command inside WSL. Clone inside the WSL file system (for example `~/mirabase`) with WSL's own `git`. A clone that Git for Windows made before the repository fixed its line endings (`.gitattributes`) gives the scripts Windows line endings, and PostgreSQL's first start and the model download then fail; after `git pull`, `git rm --cached -r -q . && git reset --hard` rewrites them, and also discards uncommitted changes. Without WSL, the starter's Compose commands work in PowerShell, and [Windows without WSL](configuration.md#windows-without-wsl) gives the PowerShell form of the `eval` line and sets up the models with one container command; the other scripts and the documentation's `curl` examples are Bash. | Every image in the stack is published for amd64 and arm64. We test on macOS arm64 and Linux amd64. Windows is supported through WSL 2 with Docker Desktop's WSL integration. |
| Docker | Docker Engine 20.10 or newer with Docker Compose 2.24 or newer. Docker Desktop, OrbStack and Colima include both; on Linux install `docker-ce` and `docker-compose-plugin` ([Docker's instructions](https://docs.docker.com/engine/install/)), start the service (`sudo systemctl enable --now docker`) and let your user use it (`sudo usermod -aG docker $USER`, then log out and back in; that group is equivalent to root, and [rootless Docker](https://docs.docker.com/engine/security/rootless/) avoids it). Containers must be able to reach each other and the internet: a host firewall that drops forwarded traffic breaks the stack ([Troubleshooting](troubleshooting.md)). | `host.docker.internal` on Linux needs Engine 20.10; `up --wait` and optional `env_file` entries need Compose 2.24. |
| Memory | 6 GiB for Docker with the bundled embedding model; 4 GiB with `MIRABASE_EMBEDDING=hash` or a hosted embedder; 8 GiB when you upload Office files and PDFs in bulk. The Docker Desktop default is often half of the machine's memory. | The embedding model takes about 1.5 GiB; parsing takes up to 1 GiB per document, two at a time. [Sizing](#sizing) has the measurements. |
| Disk | 12 GB free before the first start. | The engine image is 2.05 GB and building it keeps a few GB of cache; the other images are 1.2 GB and the embedding model 0.6 GB. |
| Tools | `git`, `curl` and `bash` (all three are on macOS and on most Linux systems). The one-machine stack also needs `openssl` (LibreSSL, which macOS ships, works). | `self-host.sh` generates secrets and certificates with `openssl` and talks to the API with `curl`. |
| Optional | `jq`: the documentation's `curl` examples use it to pick fields; the scripts do not need it. Node.js 24 and pnpm, Python 3.11+, or Go: only to use the [SDKs](sdks.md) from your own code or to work on Mirabase itself. | |
| Network | The first start downloads the images, the parsing tools the build installs, and the embedding model (610 MiB from Hugging Face, or ModelScope when Hugging Face fails or is slow; `MIRABASE_EMBED_MODEL_URL` names a mirror, see [Configuration](configuration.md#by-hand)). Nothing is downloaded after that. | |

No Node.js, Python or database on the host: everything runs in containers. [Models and what gets installed](models.md) lists every container, model and pinned version.

## Starter

The starter (`compose.quickstart.yml`) runs the engine, PostgreSQL and a small embedding model, so that search ranks by meaning with no key. It chooses no answer model: until you choose one ([A model for answers and memories](#a-model-for-answers-and-memories)), answers return `503 answer_not_configured` and no memories are extracted. A fourth container, a stand-in for a model, stays idle unless you ask for it by name. [What you need](#what-you-need) lists the prerequisites: Git and Docker, nothing else.

> **The starter is for trying Mirabase, not for real data.** Its database passwords are fixed and written in `compose.quickstart.yml`, and the API and its signed upload URLs are plain HTTP. It publishes only on `127.0.0.1`; keep it that way, and do not put it behind a public address. Only its files move to the one-machine stack, by export and import; memories, conversations and version history stay behind ([below](#from-the-starter-to-the-one-machine-stack)).

```bash
git clone --branch v0.11.8 --depth 1 https://github.com/mirabase/mirabase.git && cd mirabase
docker compose -f compose.quickstart.yml up -d --wait
eval "$(docker compose -f compose.quickstart.yml exec -T engine node dist/starter/main.js env)"   # MIRABASE_API_URL, MIRABASE_API_KEY
docker compose -f compose.quickstart.yml exec -T engine node dist/starter/main.js demo             # the core loop, end to end
```

`scripts/install.sh` does the clone and the `up` without Git: `curl -fsSL https://raw.githubusercontent.com/mirabase/mirabase/main/scripts/install.sh | sh` downloads the latest release into `./mirabase` (`MIRABASE_DIR`, `MIRABASE_VERSION` choose another place or release), pulls the release's published engine image, starts the starter and prints the `eval` and demo lines. It checks Docker and Compose first, does not use `sudo`, and refuses a directory that holds something else. Run it again in the same place to start the install, or with a newer `MIRABASE_VERSION` to [upgrade](#upgrading) it.

The first `up` pulls the published engine image (about 600 MB to download: a minute on a fast connection, longer on a slow one) and downloads the embedding model once (610 MiB; `docker compose -f compose.quickstart.yml logs -f embed-model` shows the progress). A coding agent should run `up` in the background and poll: a command that times out has not failed. To run the engine built from your checkout instead, set `MIRABASE_IMAGE=mirabase-engine:local` and add `--build`: the build downloads the parsing tools (ffmpeg, LibreOffice, fonts) and takes about 6 to 15 minutes, depending on the machine and the network ([Sizing](#sizing)). Later starts take about 15 seconds. The demo writes a file, edits it, shows its history, its memories and a cited answer, and ends with this line:

```text
Done. The file, its versions and its memories stay in the Space "Starter demo" (…).
```

The start banner (`docker compose -f compose.quickstart.yml logs engine`) says which models are on, and `./scripts/self-host.sh doctor --starter` checks the prerequisites, the containers and each model with a live call. If `up` fails, read its last lines first: `port is already allocated` means another program, often the one-machine stack, holds port 4010; stop it, or put `MIRABASE_PORT=4020` in `.env` and run `up` again. If the engine started but a later command fails, `docker compose -f compose.quickstart.yml logs engine` shows why. The [quickstart](quickstart.md) walks through the same loop with `curl`.

On its first start the engine (`dist/starter/main.js`) does what the [manual steps](#manual-docker-deployment) below do one by one: it generates the deployment secrets into its data volume (`/var/lib/mirabase/starter/secrets.json`), runs the migrations, opens a tenant named `local` (`MIRABASE_STARTER_TENANT`) with the `default` Space, and creates a root API key, kept in `/var/lib/mirabase/starter/credentials.json` (the `env` command prints it; the log shows only a prefix). It holds a lock in the database for as long as it runs, so a second starter engine on the same database refuses to start.

| Setting | Starter value | Why |
|---|---|---|
| `MIRABASE_OBJECT_STORE_DRIVER` | `local` | Originals in `MIRABASE_OBJECT_STORE_LOCAL_DIR` on the engine's volume. Signed upload and download URLs point back at the engine (`MIRABASE_PUBLIC_BASE_URL`). |
| `MIRABASE_SEARCH_PROJECTION_STORE` | `pg` | Search projections in PostgreSQL. |
| `MIRABASE_PG_DENSE_SEARCH` | `on` | Exact dense search over those projections, in the engine process. |
| `MIRABASE_EMBEDDING` | `local`, the `embeddings` service | Qwen3-Embedding-0.6B (Apache-2.0, 1024 dimensions) served by llama.cpp on the CPU. `MIRABASE_EMBEDDING=hash` in `.env` turns it off: no download, about 1.5 GiB less memory, and search ranks by shared words instead of by meaning. |
| `LLM_*` | not set | No answer model is chosen for you: `./scripts/setup-models.sh` asks which one to use ([below](#a-model-for-answers-and-memories)). `--provider stand-in` connects `examples/stub-model`, which is **not a language model**: it quotes the best matching sentence as the answer and copies the first few sentences of prose in a file as its memories. Enough for the demo and the examples; not for your own files. |

**Limits.** One engine process on one machine, and one disk with no replication. Exact dense search scores every chunk in the query's scope: in our test on an Apple M-series laptop with 1,024-dimension vectors, a warm query took tens of milliseconds at 50,000 chunks; the first query after a start reads and parses the vectors once and takes seconds, and the cache holds about 4 KB per chunk. A scope larger than `MIRABASE_PG_DENSE_MAX_POINTS` (50,000 by default) fails the dense branch and search reports a degraded, text-only result. Past that, move to [Docker Compose](#docker-compose-one-machine) with the vector index.

### The all-in-one image

The `mirabase/mirabase` image runs the same starter in one container: the engine, PostgreSQL and the embedding model, with its data in one volume. Like the starter, it is for trying Mirabase, not for real data.

```bash
docker run -d --name mirabase -p 127.0.0.1:4010:4010 -v mirabase-data:/var/lib/mirabase mirabase/mirabase:<version>
docker logs -f mirabase                                               # wait for "Mirabase is ready", then Ctrl-C
docker exec mirabase node /app/dist/starter/main.js demo              # optional, writes and edits /demo/launch.md
eval "$(docker exec mirabase /opt/mirabase/all-in-one/start.sh env)"  # MIRABASE_API_URL and the root key
```

Use the version the [README](../README.md#run-it-in-one-container) names. A model is chosen with the container's environment, not with `setup-models.sh`: pass `LLM_BASE_URL`, `LLM_MODEL` and `LLM_API_KEY` with `-e` on `docker run` ([Configuration](configuration.md#models)). From 0.11.6, the first all-in-one image published with this change (it came with 0.11.5, whose images were not published), the image also starts as an ordinary user: add `--user 1000` to `docker run`, and it runs PostgreSQL, the embedding model and the engine as that user. A new named volume belongs to user 1000 (the image's `node` user); for another user id, or a folder on the host, make the folder writable by that user first. 0.11.3 and earlier start as root only (no all-in-one image was published for 0.11.4 or 0.11.5).

Stop it with `docker stop -t 90 mirabase`. A clean shutdown (the engine, then PostgreSQL) can take about 30 seconds. Docker's default of 10 seconds kills the container with exit code 137, and PostgreSQL then recovers the database from its log at the next start. `--stop-timeout 90` on `docker run` gives every `docker stop` the same wait; 90 is safe whatever shutdown time an image has. The volume keeps the data either way.

### Importing a folder

Choose the models first (below), then import. What to expect on a laptop:

- **The embedding model sets the pace.** The bundled model runs on the CPU, so a folder of notes takes minutes to tens of minutes to become searchable by meaning. Each file is searchable by its words as soon as it is written. `GET /v2/spaces/{id}/processing` shows what is queued, running and done.
- **Search keeps working during the import.** Query vectors go ahead of indexing. When one still takes longer than `MIRABASE_QUERY_EMBED_WAIT_MS` (2500 on the starter), the request is answered from word matches alone and its response has `partial: true`; ask again later for results by meaning. `"tier": "fast"` on a search or context request skips the model steps altogether.
- **To import faster**, point the engine at a faster embedder before you import. Docker on macOS cannot give the bundled model the GPU, but Ollama on the Mac itself uses it: `ollama pull` an embedding model, then `./scripts/setup-models.sh --embedding ollama` (it asks which model when there are several, and measures the vector size with a live call). A hosted embedder works too (`--embedding openai` or `dashscope`), and so does any OpenAI-compatible embedding server through `MIRABASE_EMBED_URL` ([Configuration](configuration.md#models)). Changing the embedder later re-embeds everything.
- **What is left out.** `mirabase sync` and a mount leave out version-control directories, app state such as `.obsidian/`, temporary files and likely secrets by default, and follow a `.mirabaseignore` file ([SDKs and CLI](sdks.md#what-sync-leaves-out)).
- **Identical files stay separate.** A path is an identity: two paths with the same bytes are two files, each with its history. A context pack keeps one copy of identical text and flags it as `duplicate`.

### A model for answers and memories

Export one provider key, or run Ollama, and let the setup command do the rest:

```bash
export OPENAI_API_KEY=...        # or ANTHROPIC_API_KEY, GEMINI_API_KEY, DASHSCOPE_API_KEY, OPENROUTER_API_KEY, …
./scripts/setup-models.sh
```

It lists what it found and asks which one to use (no model, and the stand-in, are on the list, each labelled as what it is), writes the settings to `.env` next to `compose.quickstart.yml` (every variable in that file reaches the engine), restarts the engine and checks each model with a live call. Files you stored before a model was connected have no memories yet, and files processed by the stand-in keep the sentences it copied; the command says how many there are and offers to extract their memories with the new model, which you can also do later:

```bash
docker compose -f compose.quickstart.yml exec engine node dist/starter/main.js redistill   # one model call per file, in the background
```
 [Configuration](configuration.md#models) lists what it finds, what each provider turns on, and the lines to write by hand instead. Pick the embedder before you write data: changing it re-embeds existing content in the background.

### From the starter to the one-machine stack

Starter data does not carry over as it is. The two stacks keep originals in different places (a directory, an object store) under names derived from different secrets, and index vectors in different stores. What moves is each Space's files, at their paths, in their latest version, through an export and an import ([API reference](https://mirabase.io/developers/sync#export)). For each Space (the commands use `default`; put the Space's id there for the others):

1. **With the starter running** and its `env` line evaluated ([above](#starter)), export the Space and download the archive at once: the download URL lasts at most 5 minutes and points at the starter.
   ```bash
   auth="Authorization: Bearer $MIRABASE_API_KEY"
   job=$(curl -fsS -X POST "$MIRABASE_API_URL/v2/spaces/default/exports" -H "$auth" | jq -r .job_id)
   while :; do status=$(curl -fsS "$MIRABASE_API_URL/v2/jobs/$job" -H "$auth" | jq -r .status)
     case $status in queued|running) sleep 2 ;; *) break ;; esac; done
   echo "$status"   # succeeded
   curl -fsS -o export.tar "$(curl -fsS "$MIRABASE_API_URL/v2/jobs/$job/content-url" -H "$auth" | jq -r .url)"
   ```
2. Stop the starter (both stacks publish port 4010), start the one-machine stack and load its key (`eval "$(./scripts/self-host.sh client-env)"`).
3. Put the archive in the new Space as a file. `PUT` takes up to 16 MiB; a larger archive goes through `uploads`.
   ```bash
   auth="Authorization: Bearer $MIRABASE_API_KEY"
   archive=$(curl -fsS -X PUT "$MIRABASE_API_URL/v2/spaces/default/files?path=/transfer/export.tar" -H "$auth" \
     -H "Content-Type: application/x-tar" --data-binary @export.tar | jq -r .entry.id)
   ```
4. Import it to the same paths and wait for the job. Check its `result` (`created`, `failed`, and `failures` by member index), then move `/transfer/export.tar` to the trash. The archive holds each file under `files/` at its full path in the Space, also when you exported only a folder (`path` on the export), and the import's `path` is put in front of each of those paths: import at `/` to restore the files at their paths. Importing an export of `/notes` at `/archive` writes `/archive/notes/…`.
   ```bash
   job=$(curl -fsS -X POST "$MIRABASE_API_URL/v2/spaces/default/imports" -H "$auth" -H "Content-Type: application/json" \
     -d "{\"source_entry_id\": \"$archive\", \"path\": \"/\"}" | jq -r .job_id)
   while :; do status=$(curl -fsS "$MIRABASE_API_URL/v2/jobs/$job" -H "$auth" | jq -r .status)
     case $status in queued|running) sleep 2 ;; *) break ;; esac; done
   curl -fsS "$MIRABASE_API_URL/v2/jobs/$job" -H "$auth" | jq '{status, result}'
   curl -fsS -X DELETE "$MIRABASE_API_URL/v2/spaces/default/files?path=/transfer/export.tar" -H "$auth"
   ```

**What does not move.** Texts, web pages and conversations added through `ingest` (they have no path), memories of every scope, earlier versions of each file, the trash, and each file's `metadata`, `occurred_at` and `memory_exclude`. The new stack distills the imported files again, so memories come back under new ids and without their review history: one you had rejected or forgotten can return, and a file you had kept out of memory is distilled. A file over 16 MiB in the archive is not imported (`payload_too_large` in `result.failures`).

**Or with the CLI** ([SDKs and CLI](sdks.md)), which also moves files over 16 MiB and needs no archive: `mirabase pull ./space --space default` against the starter, then, against the new stack, `mirabase sync ./space --space default --once` and `mirabase branch merge <the branch it reports> --message "from the starter" --space default`. Sync leaves out what its ignore rules match, credential-like files such as `.env` and `*.pem` included; to move one, add a `!` rule for it to `.mirabaseignore` in `./space`. Either way only files move, as above. You can also write your files to the new stack again.

`./scripts/self-host.sh backup --starter` copies both volumes together (`pgdata` and `storage`, which holds the originals, the secrets and the root key); see [Backups](#backups). `down` keeps the volumes; `down -v` deletes them, the API key included.

## Docker Compose (one machine)

`docker-compose.yml` at the repository root runs PostgreSQL, Qdrant, SeaweedFS (S3-compatible), a small embedding model and the engine. [What you need](#what-you-need) lists the prerequisites. The starter and this stack both publish `127.0.0.1:4010`: stop the starter first (`docker compose -f compose.quickstart.yml down`) or put `MIRABASE_PORT` in `.env` at the repository root. `up` checks both of its ports before it starts anything and says which one is taken.

One command sets everything up, starts the stack and saves the first tenant's root key:

```bash
git clone --branch v0.11.8 --depth 1 https://github.com/mirabase/mirabase.git && cd mirabase
./scripts/self-host.sh up
eval "$(./scripts/self-host.sh client-env)"   # MIRABASE_API_URL and the root key, from .self-host/client.env
curl -fsS "$MIRABASE_API_URL/v2/whoami" -H "Authorization: Bearer $MIRABASE_API_KEY" | jq .
```

Run the `eval` line in every shell that runs a client. **Without `MIRABASE_API_URL` the SDKs and the CLI send requests, with your key, to Mirabase Cloud (`https://api.mirabase.io`)**, which refuses the key with `401`; the error then says that the address was the default. The last command answers with the tenant (`my-org`, or `MIRABASE_TENANT` when you set it) and the key's capabilities. `MIRABASE_API_KEY` in your shell is the tenant's root key from `.self-host/root-key.json`. The variable of the same name in `.self-host/engine.env` is a different secret: the operator key that protects `/metrics`, which `/v2` and `/mcp` do not accept.

The first `up` pulls the published engine image (about 600 MB to download: a minute on a fast connection, longer on a slow one) and downloads the embedding model once (610 MiB). Run it in the background from a coding agent and poll; a timeout is not a failure. With the image on the machine, `up` takes about half a minute.

`up` ends by saying what is configured, from a live check inside the engine:

```text
Mirabase is running at http://127.0.0.1:4010. Models:

  embeddings    ok       local:qwen3-embedding-0.6b, 1024 dimensions, 58 ms
  answers       off      no LLM: answers return 503 answer_not_configured and no memories or summaries are made. Set LLM_BASE_URL, LLM_MODEL and LLM_API_KEY
  ...
```

Search by meaning works at once. Answers and memories need an LLM: export one provider key (or run Ollama) and run `./scripts/self-host.sh models`, which finds it, writes `.self-host/engine.env`, restarts the engine and checks each model ([Configuration](configuration.md#models)). It asks before it changes anything; without a terminal (a script, CI, an agent's tool) add `--yes` or name a `--provider`, or it changes nothing. `./scripts/self-host.sh doctor` checks the prerequisites, file permissions, certificates, containers and models at any time. Then continue with the [quickstart](quickstart.md) from step 2.

**Another project name or port.** Every `./scripts/self-host.sh` command takes `-p NAME` (`--project-name`) when the stack runs under another Compose project than `mirabase` (the starter's is `mirabase-quickstart`), and `--port PORT` when the API is published on another port than 4010. They work like `docker compose -p NAME` and `MIRABASE_PORT`; `COMPOSE_PROJECT_NAME` and `MIRABASE_PORT` in the shell or in `.env` work too. For example `./scripts/self-host.sh agent --starter -p my-starter --port 4020` connects an agent to a starter started as `docker compose -p my-starter -f compose.quickstart.yml up` with `MIRABASE_PORT=4020`. `setup-models.sh` takes the same `-p NAME`.

The steps `up` runs, if you prefer to run them yourself:

```bash
./scripts/self-host.sh init          # writes .self-host/: generated secrets, a private certificate authority, database roles
docker compose up -d --wait          # pulls the image, creates the bucket, migrates, starts the engine
(set -C; umask 077; docker compose run --rm -T bootstrap --tenant my-org --key-name admin > .self-host/root-key.json)   # set -C: never overwrite a saved key
export MIRABASE_API_URL=http://127.0.0.1:4010
export MIRABASE_API_KEY="$(jq -er .key.token .self-host/root-key.json)"
curl -fsS "$MIRABASE_API_URL/ready"
curl -fsS "$MIRABASE_API_URL/v2/whoami" -H "Authorization: Bearer $MIRABASE_API_KEY" | jq .
```

`bootstrap` prints the root key once, as JSON (the key is `.key.token`); running it again for the same tenant fails with `tenant_not_empty`, so keep `.self-host/root-key.json`. `/ready` returns `"ready":true` when the database is reachable and migrated, object storage and the embedder are configured, and the worker pool is running.

- **Configuration** is `.self-host/engine.env`, written once and then yours to edit; run `docker compose up -d --wait` after a change (`./scripts/self-host.sh up` after a change to the embedding settings: it copies the two that the model download step reads into `.self-host/embed.env`). `./scripts/self-host.sh models` writes the model settings at its end. Without an LLM, files, versions, branches and search by meaning work; answers and memory distillation do not.
- **Embedding model.** `init` configures the bundled model (Qwen3-Embedding-0.6B, 1024 dimensions, on the CPU). To use a hosted one instead, decide **before you load data**: `./scripts/self-host.sh models --embedding openai` (or `dashscope`), or the lines in [Configuration](configuration.md#by-hand). **A model with another vector size fails at startup** until you also set `MIRABASE_EMBED_DIM` and new names in `MIRABASE_QDRANT_COLLECTION` and `MIRABASE_QDRANT_CENTROID_COLLECTION`: the existing collections were created for 1024 dimensions. `MIRABASE_EMBEDDING=hash` in `.env` before the first `init` chooses the offline embedder and skips the download.
- **Defaults you can change in `.env`**: container logs are capped at 5 files of 20 MB per service, and each service has a memory limit: `MIRABASE_ENGINE_MEMORY` (4g), `MIRABASE_PG_MEMORY` (2g), `MIRABASE_QDRANT_MEMORY` (2g), `MIRABASE_EMBED_MEMORY` (2g), `MIRABASE_OBJECTS_MEMORY` (1g). A container that reaches its limit is restarted instead of taking the machine down; raise the limit when `docker compose ps` shows restarts.
- **The engine image** is `MIRABASE_IMAGE` in `.env`. Unset, the Compose files start their own default: the published image of the release, pinned by digest. To run an image built from your checkout instead, set `MIRABASE_IMAGE=mirabase-engine:local` and start with `docker compose up -d --build --wait`. To run another published version, set `MIRABASE_IMAGE=ghcr.io/mirabase/mirabase-engine:X.Y.Z@sha256:…` (the digest from its release notes). When a release's notes say "Also on Docker Hub", the same tag and digest can be pulled as `docker.io/mirabase/mirabase-engine`; otherwise pull from ghcr.io.
- **TLS proxy ports**: `MIRABASE_HTTP_PORT` and `MIRABASE_HTTPS_PORT` in `.env` (80 and 443) are the host ports of the proxy below. Let's Encrypt must still reach ports 80 and 443 from the internet, so change them only when a router or firewall forwards those two ports to the new ones.
- **Model servers on this machine** (Ollama, LM Studio, a local embedding server) are `http://host.docker.internal:<port>` from the engine. On Docker Desktop that reaches a server listening on `127.0.0.1`. **On Linux it does not**: the name is the address of Docker's bridge (usually `172.17.0.1`; `docker network inspect bridge -f '{{(index .IPAM.Config 0).Gateway}}'` prints it), and a server that listens on `127.0.0.1` only, as Ollama does by default, refuses the connection. Make the server listen on that address: for Ollama set `OLLAMA_HOST=172.17.0.1` in its service (`systemctl edit ollama`, `Environment="OLLAMA_HOST=172.17.0.1"`, then `systemctl restart ollama`) and run `OLLAMA_HOST=172.17.0.1 ./scripts/self-host.sh models`. Do not use `0.0.0.0` unless a firewall closes the port to your network: Ollama has no authentication. `setup-models.sh` checks from inside the engine's container that it can reach Ollama before it writes anything. Ollama also needs a context of 16384 tokens or more, which is not its default on most machines: [Ollama](configuration.md#ollama) has the settings, and `setup-models.sh` checks it with one prompt of about 6,000 tokens.
- **Root key file.** `.self-host/root-key.json` is the key as `bootstrap` printed it; `up` copies the address and the token into `.self-host/client.env` (rewritten on every `up`) for `client-env`. Both are readable only by you.
- **Secrets** in `.self-host/` are generated once and never overwritten. Back the directory up with your data: `MIRABASE_OBJECT_STORE_KEY_SECRET` derives object names and must not change.
- **Keys**: rotate the root key, or get a new one if it is lost, as [Keys](#keys) says.
- **Network**: two ports are published, both on loopback only: the API on `127.0.0.1:4010`, and the object store's S3 port on `127.0.0.1:8333` for signed upload and download URLs. Inside Compose, the databases and the model server are on networks with no route out, and the object store's unauthenticated internal listeners are bound to its own loopback. Its S3 gateway also has a gRPC port, reachable from the containers on its networks, whose admin services refuse every call without a token signed with the key in `.self-host/objects.env`.
- **A domain with automatic certificates.** Put two names in `.env` at the repository root **before the first `init`**, both resolving to this machine, with ports 80 and 443 reaching it:

  ```dotenv
  MIRABASE_DOMAIN=kb.example.com
  MIRABASE_OBJECTS_DOMAIN=objects.kb.example.com    # default: objects.<MIRABASE_DOMAIN>
  ```

  `init` then writes `MIRABASE_PUBLIC_BASE_URL=https://kb.example.com` and `MIRABASE_OBJECT_STORE_PUBLIC_ENDPOINT=https://objects.kb.example.com` into `.self-host/engine.env`, and `up` starts the `tls` profile: a Caddy proxy that obtains both certificates and forwards the first name to the API and the second to the object store (`deploy/caddy/Caddyfile`). The second name is what uploads over 16 MiB and signed downloads use. If you add the domain to an existing deployment, set those two lines in `.self-host/engine.env` yourself and run `up`.
- **A reverse proxy you already run** (nginx, Traefik, Caddy) instead of the bundled one: leave `MIRABASE_DOMAIN` unset, so `up` does not start the `tls` profile. Proxy the API's name to `http://127.0.0.1:4010`, and the objects name to `https://127.0.0.1:8333` with the server name `objects`, trusting `.self-host/certs/ca.crt` and passing the `Host` header unchanged (signed URLs sign the public name; `deploy/caddy/Caddyfile` does the same). Then set `MIRABASE_PUBLIC_BASE_URL` and `MIRABASE_OBJECT_STORE_PUBLIC_ENDPOINT` in `.self-host/engine.env` to the two public `https://` addresses and run `./scripts/self-host.sh up`.
- **Certificates inside the stack.** `init` creates a private certificate authority, restricted by name constraints to this stack's names (`objects`, `qdrant`, `localhost`, `127.0.0.1`), and signs one server certificate for the object store and the vector index. The authority's key stays in `.self-host/ca/` (readable only by you) and is mounted into no container. Clients on this machine that upload large files trust `.self-host/certs/ca.crt` (`curl --cacert`, `NODE_EXTRA_CA_CERTS`); trust it for those programs only, not system-wide. `up` renews the server certificate in its last 30 days; `./scripts/self-host.sh rotate-certs` does it on demand, and `rotate-certs --authority` replaces the authority as well (it is valid for five years; `up` and `doctor` warn in its last 30 days). Both print the command that restarts the services holding the old files: the object store and the vector index for a server certificate, also the engine and the TLS proxy for a new authority.
- **Large files and signed URLs.** Uploads over 16 MiB hand the client part URLs signed for the object store. Without a domain, `init` sets `MIRABASE_OBJECT_STORE_PUBLIC_ENDPOINT=https://localhost:8333`, so clients on this machine can upload. For clients elsewhere, use the domain setup above. Signed download URLs (`content-url`, export downloads) use the same public address; files can also be read through the API (`GET .../files?path=…`, which supports `Range`). Files up to 16 MiB are written and read through the API and need none of this. `./scripts/self-host-smoke.sh` exercises the whole path: an agent key, a write, a search and a 20 MiB upload.
- **Upgrading**: see [Upgrading](#upgrading); in short, `./scripts/self-host.sh backup`, update, `docker compose up -d --wait`.
- **Data** lives in named volumes; `docker compose down` keeps them and `docker compose down --volumes` deletes them. After `down --volumes`, `.self-host/root-key.json` still holds the deleted tenant's key: the next `up` stops and says so. Move the file aside and run `up` again for a new tenant and key; the secrets in `.self-host/` are reused.

## How the deployments fit together

```mermaid
%%{init: {"theme": "base", "themeVariables": {"fontSize": "15px", "primaryColor": "#fafaf8", "primaryTextColor": "#141414", "primaryBorderColor": "#b9b9b5", "lineColor": "#5b7fa8", "clusterBkg": "#f4f4f1", "clusterBorder": "#8a8a8f", "edgeLabelBackground": "#f4f4f1", "tertiaryColor": "#f4f4f1", "actorBkg": "#fafaf8", "actorBorder": "#8a8a8f", "actorTextColor": "#141414", "signalColor": "#5b7fa8", "signalTextColor": "#5b7fa8", "labelBoxBkgColor": "#e3e7ee", "labelBoxBorderColor": "#27486f", "labelTextColor": "#141414", "loopTextColor": "#5b7fa8", "noteBkgColor": "#e3e7ee", "noteTextColor": "#141414", "noteBorderColor": "#27486f", "activationBkgColor": "#e3e7ee", "actorLineColor": "#8a8a8f"}}}%%
flowchart TB
  subgraph STARTER["STARTER"]
    direction LR
    U1["`**Client**`"] --> E1["`**Engine**
    API and workers, local files`"]:::accent --> D1[("`**Main database**
    also dense search`")]
  end
  subgraph ONE["ONE MACHINE"]
    direction LR
    U2["`**Client**`"] -.-> P2["`**TLS proxy**
    optional`"] -.-> E2["`**Engine**
    API and workers`"]
    U2 --> E2
    E2 --> D2[("`**Main database**`")]
    E2 --> V2[("`**Vector index**`")]
    E2 --> O2[("`**Object store**`")]
  end
  subgraph CLUSTER["CLUSTER: HELM OR AWS"]
    direction LR
    U3["`**Client**`"] --> L3["`**Load balancer**`"] --> A3["`**API replicas**
    scale on CPU`"]
    W3["`**Worker replicas**
    claim jobs with leases`"]
    subgraph STORE3["STORAGE"]
      direction TB
      D3[("`**Main database**`")]
      V3[("`**Vector index**
      optional on AWS`")]
      O3[("`**Object store**`")]
    end
    A3 --> STORE3
    W3 -.-> STORE3
  end
  STARTER ~~~ ONE ~~~ CLUSTER
  classDef accent fill:#e3e7ee,stroke:#27486f,stroke-width:2px,color:#141414
```

Each release publishes the image as `ghcr.io/mirabase/mirabase-engine` (amd64 and arm64, signed; tags `X.Y.Z`, `X.Y`, `latest`). For clusters and networks that pull from Docker Hub, releases whose notes say "Also on Docker Hub" are there too, as [`docker.io/mirabase/mirabase-engine`](https://hub.docker.com/r/mirabase/mirabase-engine) under the same tags and digest; other releases are only on ghcr.io. Deploy by digest (on Compose, with `MIRABASE_IMAGE`: see "The engine image" above). The Helm chart and the AWS template name that image by default; to run an image you built, push it to a registry of your own and name it in the image settings below.
The image is published by `.github/workflows/release-image.yml` as part of a release.

A self-hosted engine has no sign-up, accounts or billing; you manage access with API keys. For a console in the browser (files and their versions, memories and their sources, agents, Spaces and keys, the queue), run `./scripts/self-host.sh console` in the checkout of the one-machine stack (`--starter` for the starter): it starts `mirabase web --open` with the deployment's address and root key, and needs the `mirabase` CLI (`brew tap mirabase/tap && brew trust --tap mirabase/tap && brew install mirabase/tap/mirabase` or `npm install -g @mirabase/cli`). Anywhere else, run `mirabase web` in a shell that has `MIRABASE_API_URL` and `MIRABASE_API_KEY` ([docs/sdks.md, "The console"](sdks.md#the-console)). `./scripts/self-host.sh agent` connects an agent: its own key, limited to one Space, kept in `~/.config/mirabase/` ([MCP](mcp.md#give-the-agent-its-own-key)). A self-hosted install runs the optional layers Mirabase Cloud runs, so the console shows the same pages and panels ([Optional layers](configuration.md#optional-layers)). See [Open source and Mirabase Cloud](editions.md).

If you started a stack under another Compose project name (`docker compose -p NAME`, or `COMPOSE_PROJECT_NAME`), `scripts/self-host.sh` and `scripts/setup-models.sh` take the same name as `-p NAME` (or `--project-name NAME`), and `--port PORT` for an API port other than the one in `.env`. Without `-p`, when nothing runs under the default name (`mirabase`, or `mirabase-quickstart` for the starter), `doctor`, `models`, `reindex` and the starter's `agent` and `console` use the one Mirabase stack Docker reports as running from this checkout, and the port it publishes. `agent` and `console` print which project, address and key they use, and stop and ask for `-p` whenever more than one Mirabase project runs, the default one included. A starter started from another directory is used only by `doctor`, `agent` and `console`, which only read from it: `models` and `scripts/setup-models.sh` write this checkout's settings and restart the stack with this checkout's files, so they stop and ask for `-p` instead. For `doctor`, `models` and `reindex`, when more than one runs and none has the default name, pass `-p`. `up`, `backup` and `restore` never guess: they act on the name you give, or the default. When neither the shell nor `.env` sets `MIRABASE_PORT`, `scripts/setup-models.sh` restarts the engine on the port it already publishes.

## Requirements

For deployments where you run the database, the vector index and the object store yourself:

| Component | Version | Notes |
|---|---|---|
| PostgreSQL (main database) | 17 | The `vector` extension is not required. Use a dedicated database. |
| Qdrant (vector index) | 1.12 or newer | For indexed dense retrieval (`MIRABASE_SEARCH_PROJECTION_STORE=qdrant`). Without it: `pg` with `MIRABASE_PG_DENSE_SEARCH=on` searches exactly inside the engine, up to `MIRABASE_PG_DENSE_MAX_POINTS` chunks per scope (the starter); `off` is lexical only. Plain HTTP is accepted on loopback only; elsewhere use HTTPS. |
| Object store | S3-compatible (`s3`), or a local directory on one machine (`local`, the starter) | An S3 endpoint must use HTTPS, also on loopback (the one-machine Compose stack and the source stack use a certificate they generate). MinIO, SeaweedFS, AWS S3 and others work. |
| Engine | The image built from `apps/mirabase-engine/Dockerfile`, or Node.js 24 | The image includes `ffmpeg`, `poppler-utils`, LibreOffice and CJK fonts used for parsing. |

## Kubernetes

The chart in `deploy/helm/mirabase` installs API and worker Deployments from one image, and runs the migrations as a Job before every install and upgrade. The database, the vector index and the object store are yours: managed services, or their own charts. Each release also publishes the chart as `oci://ghcr.io/mirabase/charts/mirabase`, with the release's version.

Two shapes:

- **Default (`values.yaml`)**: an S3-compatible object store and a vector index (Qdrant), for more than one node. Both addresses must be `https`: the engine refuses a vector index over plain `http` unless it is on loopback, and the S3 driver refuses any endpoint that is not `https`. An in-cluster Qdrant or MinIO on `http://name:port` is therefore refused at startup; give them a certificate, or use managed services. For a certificate from a private authority, mount the authority's certificate and set `NODE_EXTRA_CA_CERTS` in every pod of the chart (below).
- **Minimal (`values-minimal.yaml`)**: PostgreSQL only. Originals are files on one PersistentVolumeClaim shared by the API and worker pods, and dense search is exact, inside PostgreSQL (up to 50,000 chunks per search scope), as in the [starter](#starter). Unlike the starter, the chart ships no embedding model unless you turn it on: with the default `MIRABASE_EMBEDDING: hash` search ranks by shared words until you set `embeddings.enabled=true` or name an embeddings endpoint (Models, below). With a `ReadWriteOnce` volume every pod runs on one node. Add `-f deploy/helm/mirabase/values-minimal.yaml` before your own values file in step 4; then step 2 needs only the database roles, the first Secret of step 3 needs no object-store and no vector-index keys, and your values file needs no `config` block. `publicBaseUrl` is required: signed upload and download URLs point back at the engine.

**A private certificate authority.** When the object store, the vector index or PostgreSQL has a certificate signed by your own authority (an in-cluster MinIO, Qdrant or PostgreSQL operator often does; `sslmode=verify-full` checks the database's), put the authority's certificate in a ConfigMap and add it to your values file. The chart mounts it into the API, worker and migration pods and sets `NODE_EXTRA_CA_CERTS`, which Node reads when the process starts. Use `extraEnv`, not `config`: the migration Job does not read the configuration map. Create the ConfigMap before `helm install`, since the migration Job runs first:

```bash
kubectl create configmap my-ca --from-file=ca.crt=/path/to/ca.crt
```

```yaml
extraVolumes:
  - { name: ca, configMap: { name: my-ca } }
extraVolumeMounts:
  - { name: ca, mountPath: /etc/mirabase/ca, readOnly: true }
extraEnv:
  - { name: NODE_EXTRA_CA_CERTS, value: /etc/mirabase/ca/ca.crt }
```

The steps below are for the default shape.

1. Choose the image. The chart installs the published image of its version, `ghcr.io/mirabase/mirabase-engine`, which your cluster must be able to pull:

   ```bash
   REGISTRY=ghcr.io/mirabase
   TAG=0.11.8
   ```

   To run an image you built instead, push it to a registry your cluster can pull from. Build for the architecture of your nodes (`linux/amd64` or `linux/arm64`). For a private registry, create an image pull Secret and add `--set imagePullSecrets[0].name=<secret>` to the install command in step 4.

   ```bash
   REGISTRY=registry.example.com/your-team
   TAG=$(git rev-parse --short HEAD)
   docker buildx build --platform linux/amd64 -f apps/mirabase-engine/Dockerfile \
     -t "$REGISTRY/mirabase-engine:$TAG" --push .
   ```

2. Create the database roles ([Database roles](#database-roles)), the bucket, and the vector index with an API key. The object store and the vector index must be reachable over `https` (see above).
3. Create two Secrets. The API and worker pods read the first. Only the migration Job reads the second, and you use it once more to open the first tenant (step 5), so the long-running pods never hold the owner role.

   ```bash
   kubectl create secret generic mirabase-env \
     --from-literal=MIRABASE_DATABASE_URL='postgres://mirabase_runtime:…@db:5432/mirabase?sslmode=verify-full' \
     --from-literal=MIRABASE_JOB_NOTIFY_DATABASE_URL='postgres://mirabase_runtime:…@db:5432/mirabase?sslmode=verify-full' \
     --from-literal=MIRABASE_API_KEY="$(openssl rand -hex 24)" \
     --from-literal=MIRABASE_OBJECT_STORE_KEY_SECRET="$(openssl rand -hex 32)" \
     --from-literal=MIRABASE_ACCOUNT_MEMORY_KEY_SECRET="$(openssl rand -hex 32)" \
     --from-literal=MIRABASE_OBJECT_STORE_ACCESS_KEY_ID=… --from-literal=MIRABASE_OBJECT_STORE_SECRET_ACCESS_KEY=… \
     --from-literal=MIRABASE_QDRANT_API_KEY=…
   kubectl create secret generic mirabase-migration \
     --from-literal=MIRABASE_MIGRATION_DATABASE_URL='postgres://mirabase_owner:…@db:5432/mirabase?sslmode=verify-full' \
     --from-literal=MIRABASE_DATABASE_URL='postgres://mirabase_runtime:…@db:5432/mirabase?sslmode=verify-full' \
     --from-literal=MIRABASE_DEVELOPER_BOOTSTRAP_DATABASE_URL='postgres://mirabase_owner:…@db:5432/mirabase?sslmode=verify-full'
   ```

   `MIRABASE_API_KEY` here is the operator secret for `/metrics`, not a tenant API key. The bootstrap URL is the owner connection again; the migration Job ignores it.

4. Install the chart. Clients reach the API at `https://kb.example.com` through your ingress controller, which terminates TLS with the certificate in the Secret named under `ingress.tls`. Create that Secret yourself (`kubectl create secret tls mirabase-tls --cert=… --key=…`), or let a certificate controller fill it through `ingress.annotations`. `className` is the IngressClass of your controller.

   ```bash
   cat > mirabase-values.yaml <<'YAML'
   secret: { existingSecret: mirabase-env }
   migrationSecret: { existingSecret: mirabase-migration }
   publicBaseUrl: https://kb.example.com
   ingress:
     enabled: true
     className: ""                 # the IngressClass of your ingress controller
     host: kb.example.com
     tls:
       - hosts: [kb.example.com]
         secretName: mirabase-tls
   config:
     MIRABASE_OBJECT_STORE_ENDPOINT: https://objects.example.com
     MIRABASE_OBJECT_STORE_REGION: us-east-1
     MIRABASE_OBJECT_STORE_BUCKET: mirabase
     MIRABASE_QDRANT_URL: https://qdrant.example.com:6333
   YAML
   helm install mirabase deploy/helm/mirabase -f mirabase-values.yaml \
     --set image.repository="$REGISTRY/mirabase-engine" --set image.tag="$TAG"   # the image of step 1
   ```

5. Open the first tenant. This runs the bootstrap command once in a pod that reads the migration Secret, and saves the root key, which it prints once:

   ```bash
   IMAGE="$REGISTRY/mirabase-engine:$TAG"
   PULL_SECRETS='[]'   # for a private registry: '[{"name": "<secret>"}]', the Secret of step 1
   kubectl run mirabase-bootstrap --restart=Never --image="$IMAGE" --overrides='{"apiVersion": "v1", "spec": {
     "imagePullSecrets": '"$PULL_SECRETS"', "containers": [{
     "name": "mirabase-bootstrap", "image": "'"$IMAGE"'",
     "command": ["node", "dist/ops/developer-bootstrap-cli.js", "--tenant", "my-org", "--key-name", "admin"],
     "env": [{"name": "MIRABASE_DEVELOPER_API", "value": "on"}],
     "envFrom": [{"secretRef": {"name": "mirabase-migration"}}]}]}}'
   kubectl wait --for=jsonpath='{.status.phase}'=Succeeded pod/mirabase-bootstrap --timeout=5m
   (set -C; umask 077; kubectl logs mirabase-bootstrap | jq -cR 'fromjson? | select(.key.token? != null)' > root-key.json) \
     && jq -er .key.token root-key.json > /dev/null && kubectl delete pod mirabase-bootstrap
   ```

   The pod is deleted only once `root-key.json` holds a key: its log is the only other copy. If the wait times out, `kubectl logs mirabase-bootstrap` says why. Move `root-key.json` into your secret manager. The install notes (`helm get notes mirabase`) print the same command with your release's Secret and image filled in, as a one-off pod (`--rm -i`) that prints the key in your terminal and leaves nothing behind. Either way the pod reads the owner connection string from the migration Secret, never from the command line, so that Secret must hold `MIRABASE_DEVELOPER_BOOTSTRAP_DATABASE_URL`.

6. Check the API through the public hostname, with the tenant's root key:

   ```bash
   curl -fsS https://kb.example.com/ready
   curl -fsS https://kb.example.com/v2/whoami -H "Authorization: Bearer $(jq -er .key.token root-key.json)" | jq .
   ```

`values.yaml` documents every setting and sets the collection names.

- **Probes and shutdown.** API readiness is `/ready`, liveness `/health`; workers take no traffic and have only liveness. On SIGTERM the API turns `/ready` to 503 and gives in-flight requests `MIRABASE_HTTP_DRAIN_SECONDS`; workers hand back their leases and stop claiming within `worker.drainSeconds`.
- **Models.** The chart's default `MIRABASE_EMBEDDING: hash` ranks search by shared words instead of by meaning, and without a chat model answers return `503 answer_not_configured` and no memories or summaries are made; files, versions and search work either way. Name the endpoints in `config` and put their keys in the first Secret of step 3 (`MIRABASE_EMBED_API_KEY`, `LLM_API_KEY`). Choose the embedding model before you load data: after a change the workers embed everything again. [Configuration](configuration.md#models) covers OCR, transcription, reranking and a model per role.

  ```yaml
  config:
    MIRABASE_EMBEDDING: openai        # any OpenAI-compatible /embeddings endpoint; the engine asks for 1024 dimensions
    MIRABASE_EMBED_URL: https://api.openai.com/v1
    MIRABASE_EMBED_MODEL: text-embedding-3-small
    LLM_BASE_URL: https://api.openai.com/v1
    LLM_MODEL: your-model
    LLM_PROTOCOL: openai              # or anthropic, gemini
  ```

  To embed inside the cluster instead, set `embeddings.enabled=true`: the chart runs the starter's model (Qwen3-Embedding-0.6B, 1024 dimensions, on the CPU with llama.cpp) in one pod with a 1 GiB volume claim, and points the engine at it. Its first start downloads the model (610 MiB, checked against its SHA-256) from Hugging Face or ModelScope, or from `embeddings.modelUrl`, a mirror of the same file. A CPU embeds a few chunks a second, which suits a trial or a small team, not bulk loads. An embeddings server you already run in the cluster works too, over plain `http` (the engine requires `https` for the object store and the vector index, not for model endpoints); for example a [text-embeddings-inference](https://github.com/huggingface/text-embeddings-inference) server with a 1024-dimension model:

  ```yaml
  config:
    MIRABASE_EMBEDDING: tei
    MIRABASE_EMBED_URL: http://text-embeddings.models.svc:80
  ```
- **Scaling.** API replicas scale on CPU (`api.autoscaling`). Workers claim jobs from PostgreSQL with leases, so you can change `worker.replicas` at any time. `MIRABASE_DEVELOPER_SHARED_LIMITS=on` (the chart's default) keeps rate limits correct across replicas.
- **Secrets.** A Secret the chart creates from `secret.values` rolls the pods when it changes. After changing a Secret you manage, run `kubectl rollout restart deployment -l app.kubernetes.io/instance=mirabase`.
- **Upgrades.** The pre-upgrade Job runs `dist/migrate-rolling.js` by default. It exits with code 3 and leaves the database untouched if it cannot confirm backward compatibility. Check the Job log and the release's changelog. For a stopped upgrade, back up, suspend any autoscalers, scale the API and workers to zero and wait for all old pods to exit. Add `--set migrations.upgradeMode=stopped` to that upgrade only. Check readiness and restore the desired replica counts and autoscaling. Set the mode back to `rolling` on the next upgrade if you reuse values. A first install uses `dist/migrate.js` to initialize the database. When rendering an upgrade with `helm template`, pass `--is-upgrade`.
- **Network.** The chart refuses an Ingress without `ingress.tls` (set `ingress.allowHttp=true` only when TLS ends in front of your ingress controller). `networkPolicy.enabled=true` lets only the peers under `networkPolicy.from` (your ingress controller's namespace, for example) connect to the API pods, and nothing to the workers; your network plugin must enforce NetworkPolicy.
- **Removal.** `helm uninstall mirabase` removes the Deployments, the Service, the Ingress, the runtime Secret if the chart created it, and, with `values-minimal.yaml`, the volume claim with the originals (back it up first). The database, the vector index, the object store and the Secrets you created stay; delete them yourself when you no longer need the data. A migration Secret the chart created from `migrationSecret.values` also stays, because the first-tenant command reads it after the install: remove it with `kubectl delete secret mirabase-migration`.

The chart is rendered and validated in CI (`helm lint`, and `kubeconform` against Kubernetes 1.28, the oldest version `Chart.yaml` accepts, and against the latest schemas), and a second CI job installs it on a kind cluster with `values-minimal.yaml` only, opens a tenant, writes a file, finds it by search and runs an upgrade, then turns on the in-chart embedding model and checks it with a live call (`.github/workflows/helm-kind.yml`). Other values, such as the default with an object store and a vector index, have not been run on a cluster.

### Try it on kind

To see the chart work before you plan a deployment, run the CI job's steps on your machine with [kind](https://kind.sigs.k8s.io/), Docker, `kubectl` and `helm`. **Not for production**: PostgreSQL has fixed passwords, no TLS and no volume, so its data is gone when the pod restarts. The two files under `deploy/helm/mirabase/ci/` are the ones CI uses; `helm package` leaves them out of the published chart.

```bash
kind create cluster
docker build -f apps/mirabase-engine/Dockerfile -t mirabase-engine:ci .        # about 6 to 15 minutes the first time
kind load docker-image mirabase-engine:ci
kubectl create configmap mirabase-initdb --from-file=deploy/quickstart/initdb/01-roles.sh
kubectl apply -f deploy/helm/mirabase/ci/kind-postgres.yaml
kubectl rollout status deployment/postgres --timeout=180s
helm install mirabase deploy/helm/mirabase -f deploy/helm/mirabase/values-minimal.yaml \
  -f deploy/helm/mirabase/ci/kind-values.yaml --set embeddings.enabled=true --wait --timeout 15m
```

`--set embeddings.enabled=true` runs the small embedding model in the cluster, so that search ranks by meaning (it downloads 610 MiB once); leave it out to rank by shared words. Then open the first tenant with the command of step 5, using the image `mirabase-engine:ci` and an empty `PULL_SECRETS='[]'` (`helm get notes mirabase` prints it filled in), and reach the API through a port forward:

```bash
kubectl port-forward service/mirabase 4010:80 &
export MIRABASE_API_URL=http://127.0.0.1:4010
export MIRABASE_API_KEY="$(jq -er .key.token root-key.json)"
curl -fsS "$MIRABASE_API_URL/v2/whoami" -H "Authorization: Bearer $MIRABASE_API_KEY" | jq .
```

`kind delete cluster` removes all of it.

## AWS

`deploy/aws/mirabase.yaml` is a CloudFormation template: the engine on ECS Fargate (an API service and a worker service from one image), RDS PostgreSQL, an S3 bucket, a load balancer, and generated secrets in Secrets Manager. It uses an existing VPC (two public subnets for the load balancer, two private subnets with outbound access for the tasks and the database).

The load balancer serves HTTPS with the ACM certificate you pass as `CertificateArn`. Without a certificate it serves plain HTTP, which is for evaluation only: API keys and file contents cross the network unencrypted. The stack then refuses the default `AllowedCidr=0.0.0.0/0`; pass your own address range (`AllowedCidr=203.0.113.7/32`).

The template's default `EngineImage` is the published image, `ghcr.io/mirabase/mirabase-engine:0.11.8` (amd64 and arm64); the tasks run on `ARM64` by default (`CpuArchitecture`). To use it, leave `EngineImage` out of the parameters below. To run an image you built instead, push it to an ECR repository in the same account and pass it as `EngineImage`: build for `linux/arm64`, or build for `linux/amd64` and add `CpuArchitecture=X86_64` to the parameters.

```bash
REGION=${AWS_REGION:-$(aws configure get region)}
REGISTRY="$(aws sts get-caller-identity --query Account --output text).dkr.ecr.$REGION.amazonaws.com"
TAG=$(git rev-parse --short HEAD)
aws ecr create-repository --repository-name mirabase-engine
aws ecr get-login-password | docker login --username AWS --password-stdin "$REGISTRY"
docker buildx build --platform linux/arm64 -f apps/mirabase-engine/Dockerfile -t "$REGISTRY/mirabase-engine:$TAG" --push .
```

Create the stack:

```bash
aws cloudformation deploy --template-file deploy/aws/mirabase.yaml --stack-name mirabase --capabilities CAPABILITY_IAM \
  --parameter-overrides VpcId=vpc-… PublicSubnetIds=subnet-…,subnet-… PrivateSubnetIds=subnet-…,subnet-… \
    CertificateArn=arn:aws:acm:… EngineImage="$REGISTRY/mirabase-engine:$TAG"   # EngineImage: only for an image you built
```

The services start with zero tasks. The stack's outputs hold three `aws ecs run-task` commands, to run once and in order: create the database roles, migrate, open the first tenant (named `default`). The block below runs them and stops at the first task in which a container does not end with exit code 0 (the function returns 1). The last task stores the tenant's root key in a Secrets Manager secret of the stack; no log holds it:

```bash
out() { aws cloudformation describe-stacks --stack-name mirabase --output text \
  --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue"; }
CLUSTER=$(out Cluster)
run_step() {   # run_step <output key> [run-task arguments]: runs the task and waits; fails unless every container exits with 0
  local key=$1 task codes; shift
  task=$(eval "$(out "$key") $* --query 'tasks[0].taskArn' --output text") || return 1
  aws ecs wait tasks-stopped --cluster "$CLUSTER" --tasks "$task" || return 1
  codes=$(aws ecs describe-tasks --cluster "$CLUSTER" --tasks "$task" \
    --query 'tasks[0].containers[].exitCode' --output text) || return 1
  echo "$key: exit codes ${codes:-none}" >&2
  [ -n "$codes" ] && [ -z "$(printf '%s' "$codes" | tr -d '0 \t\n')" ]
}
run_step Step1CreateDatabaseRoles && run_step Step2Migrate && run_step Step3OpenTenant \
  && echo "the root key is in the secret $(out RootKeySecret)"
```

If a step fails, read its log (`aws logs tail "$(out LogGroup)" --since 1h`), fix the cause and run the steps from the failed one again. A container that never started shows as `None`: in the last step that is the container that stores the key, which runs only after a key was issued. Running that step again once the tenant is open issues no key and leaves the stored one unchanged.

Read the root key from its secret. It can stay there (the secret is encrypted and only your IAM policies decide who reads it), so `root-key.json` is a working copy to delete when you are done:

```bash
(umask 077; aws secretsmanager get-secret-value --secret-id "$(out RootKeySecret)" --query SecretString --output text \
  | jq -cR 'fromjson? | select(.key.token? != null)' > root-key.json)
jq -er .key.token root-key.json > /dev/null && echo "root key saved"
```

If the root key is lost, `run_step Step3OpenTenant "--overrides '{\"containerOverrides\":[{\"name\":\"engine\",\"environment\":[{\"name\":\"BOOTSTRAP_ARGS\",\"value\":\"--recover\"}]}]}'"` stores a new key for the tenant's administrator in the same secret; revoke the lost one with it.

Raise the desired counts. `deploy` keeps every parameter you do not repeat, `EngineImage` included, and waits until the services are stable:

```bash
aws cloudformation deploy --template-file deploy/aws/mirabase.yaml --stack-name mirabase --capabilities CAPABILITY_IAM \
  --parameter-overrides ApiDesiredCount=2 WorkerDesiredCount=1
```

Check the API with the root key, and issue narrower keys with it (`POST /v2/api-keys`).

```bash
curl -fsS "$(out ApiUrl)/v2/whoami" -H "Authorization: Bearer $(jq -er .key.token root-key.json)" | jq .
```

Every task verifies the database certificate against the RDS certificate bundle of the region. The stack fetches that bundle once, when it is created, and keeps it in a secret that the tasks read at start, so starting a task needs no download. When AWS announces a new certificate authority for RDS, change `DatabaseCaVersion` to fetch the bundle again, then restart the services (`aws ecs update-service --cluster "$CLUSTER" --service … --force-new-deployment`).

- **Upgrading.** Do not change `EngineImage` first: the services would start the new version against a database that has not been migrated, the engine refuses to start, and ECS rolls the deployment back. Read the release's changelog, then migrate with the new image before the services get it. `MigrateImage` changes only the migration task:

  ```bash
  NEW=ghcr.io/mirabase/mirabase-engine:X.Y.Z@sha256:…
  deploy() { aws cloudformation deploy --template-file deploy/aws/mirabase.yaml --stack-name mirabase \
    --capabilities CAPABILITY_IAM --parameter-overrides "$@"; }
  deploy MigrateImage="$NEW" ApiDesiredCount=0 WorkerDesiredCount=0   # stops the engine; the migration task gets the new image
  aws rds create-db-snapshot --db-instance-identifier "$(out Database)" --db-snapshot-identifier "mirabase-before-$(date +%Y%m%d%H%M)"
  run_step Step2Migrate
  deploy EngineImage="$NEW" MigrateImage="" ApiDesiredCount=2 WorkerDesiredCount=1
  ```

  When the changelog says that all migrations of the release are compatible, the engine can keep running: leave the desired counts out of the first `deploy`, and run `run_step Step2Migrate "--overrides '{\"containerOverrides\":[{\"name\":\"engine\",\"environment\":[{\"name\":\"MIGRATE_ENTRY\",\"value\":\"dist/migrate-rolling.js\"}]}]}'"`, which refuses and changes nothing if a migration is not compatible. Take the template of the new release (`git checkout vX.Y.Z`) for both `deploy` calls.
- **Keys.** The operator key (`/metrics`), the object-store key secret and the account-memory key secret are three separate generated secrets. Never change the last two: they derive object names and protect stored memory.
- **Bucket.** The bucket is versioned, refuses requests without TLS, and removes what a delete leaves behind (noncurrent versions) after `DeletedObjectRetentionDays` (30 by default). Within that time a deleted original can still be restored, together with a database backup of the same age; after it, a purge is final. Uploads that were never completed are removed after 7 days. `UploadAllowedOrigins` limits which web pages may use signed upload and download URLs from a browser (any by default).
- **Logs.** `AccessLogBucket` turns on the load balancer's access logs into a bucket you own, whose policy lets Elastic Load Balancing write to it. Task logs go to the stack's log group.
- **Workers.** The worker service has a container health check on `/health`; ECS replaces a worker whose process stops answering.
- **Vector index.** Without `VectorIndexUrl` the vectors are stored in PostgreSQL and scored by the engine, with the [starter's limits](#starter) (about 50,000 chunks per search scope). With it, also set `VectorIndexApiKeySecretArn` to a Secrets Manager secret that holds the index's API key; the stack refuses the URL without the key.
- **Models.** Without `EmbeddingUrl` search ranks by shared words instead of by meaning; without `LlmBaseUrl` answers return `503 answer_not_configured` and no memories or summaries are made. Files, versions and search work either way. `EmbeddingUrl` and `EmbeddingModel` name an OpenAI-compatible embeddings endpoint (the engine asks for 1024 dimensions; choose it before you load data, because after a change the workers embed everything again). `LlmBaseUrl`, `LlmModel` and `LlmProtocol` (`openai`, `anthropic` or `gemini`) name the chat model. Store each API key as a plain-text Secrets Manager secret and pass its ARN as `EmbeddingApiKeySecretArn` or `LlmApiKeySecretArn`; the tasks read it at start. OCR, transcription, reranking and a model per role are not parameters of the template ([Configuration](configuration.md#models)).
- **Removal.** The database has deletion protection, and the bucket is kept when the stack is deleted. To remove everything: `aws rds modify-db-instance --db-instance-identifier "$(out Database)" --no-deletion-protection --apply-immediately`, then `aws cloudformation delete-stack --stack-name mirabase`. The database leaves a final snapshot and the bucket stays; both keep costing until you delete them.

The template passes `cfn-lint`; it has not been deployed by us in this form.

## Verify a release

Every release's notes on GitHub give the digest of the engine image. The image and the Helm chart are signed by the release workflow with a short-lived certificate (no key exists to steal), and the image carries a build provenance attestation. To check that an image was built by that workflow from this repository, with [cosign](https://docs.sigstore.dev/cosign/system_config/installation/) or the GitHub CLI:

```bash
IMAGE=ghcr.io/mirabase/mirabase-engine@sha256:…   # the digest from the release notes
cosign verify "$IMAGE" \
  --certificate-identity-regexp '^https://github\.com/mirabase/mirabase/\.github/workflows/release-image\.yml@refs/tags/v' \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com
gh attestation verify "oci://$IMAGE" --repo mirabase/mirabase
cosign verify ghcr.io/mirabase/charts/mirabase:X.Y.Z \
  --certificate-identity-regexp '^https://github\.com/mirabase/mirabase/\.github/workflows/release\.yml@refs/tags/v' \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com
```

With cosign 3, add `--new-bundle-format=false` to the `cosign verify` commands for the images. The release workflow signs in the format cosign 2 uses. Cosign 3 falls back to it only when it finds no newer bundle; on ghcr.io it finds the images' provenance attestation and reports `no matching signatures exist`. The chart verifies with or without the option. The check is the same: certificate, workflow and transparency log.

The all-in-one image (`ghcr.io/mirabase/mirabase`, also `docker.io/mirabase/mirabase`) is signed by its own workflow, `release-image-all-in-one.yml`. Its digest is not in the release notes from the start: the `all-in-one-notes` job adds an "All-in-one image" section (the digest, a `docker run` line and these commands) only after the image has been built, tested and published, and "Also on Docker Hub" under it only when the copy to Docker Hub passed its checks. A release whose notes have no such section has no all-in-one image from the release workflow (0.11.4 is one); use the version the [README](../README.md#run-it-in-one-container) names. For a release that has one, take the digest from that section:

```bash
IMAGE=ghcr.io/mirabase/mirabase@sha256:…   # the all-in-one digest from the release notes
cosign verify "$IMAGE" \
  --certificate-identity-regexp '^https://github\.com/mirabase/mirabase/\.github/workflows/release-image-all-in-one\.yml@refs/tags/v' \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com
gh attestation verify "oci://$IMAGE" --repo mirabase/mirabase
```

Deploy the image by that digest (`image.tag: "X.Y.Z@sha256:…"` in the chart, `EngineImage=…@sha256:…` on AWS), so that what runs is what you verified. The CLI archives on the release come with `mirabase_X.Y.Z_SHA256SUMS` and a build provenance attestation each. To check a download:

```bash
sha256sum -c mirabase_X.Y.Z_SHA256SUMS --ignore-missing   # shasum -a 256 -c … on macOS
gh attestation verify mirabase_X.Y.Z_darwin_arm64.tar.gz --repo mirabase/mirabase
```

## Manual Docker deployment

These steps run the engine image with `docker run` against a database, a vector index and an object store that you run yourself. The starter and the one-machine Compose stack do the same steps for you.

### Build the image

```bash
docker build -f apps/mirabase-engine/Dockerfile -t mirabase-engine:local .
```

The image runs `node dist/developer-server.js` as a non-root user and listens on `MIRABASE_PORT` (default `4010`).

### Configuration file

The commands below read `mirabase.env`. Create it first from [Configuration](configuration.md#required-for-the-developer-api); `.dev-stack/engine.env`, written by the source stack (`pnpm dev:stack`), is a complete local example. Hosts in it must be reachable from inside the container: `127.0.0.1` there is the container itself, so use the Docker network's service names or the host's address. Keep secrets in your secret manager rather than in the file.

Provision PostgreSQL, the vector index and the object-store bucket before the first start. A minimal `mirabase.env` for the API and workers:

```ini
MIRABASE_DEVELOPER_API=on
MIRABASE_API_KEY=<operator secret for /metrics>
MIRABASE_DATABASE_URL=postgres://mirabase_runtime:<password>@db:5432/mirabase?sslmode=verify-full
MIRABASE_ACCOUNT_MEMORY_KEY_SECRET=<64 hex characters; never change it>
MIRABASE_EMBEDDING=hash
MIRABASE_OBJECT_STORE_DRIVER=s3
MIRABASE_OBJECT_STORE_ENDPOINT=https://objects:9000
MIRABASE_OBJECT_STORE_REGION=us-east-1
MIRABASE_OBJECT_STORE_BUCKET=mirabase
MIRABASE_OBJECT_STORE_ACCESS_KEY_ID=<access key>
MIRABASE_OBJECT_STORE_SECRET_ACCESS_KEY=<secret key>
MIRABASE_OBJECT_STORE_FORCE_PATH_STYLE=true
MIRABASE_OBJECT_STORE_KEY_SECRET=<64 hex characters; never change it>
MIRABASE_CAPTURE_ORIGIN_STORE=object
MIRABASE_SEARCH_PROJECTION_STORE=qdrant
MIRABASE_QDRANT_URL=https://qdrant:6333
MIRABASE_QDRANT_API_KEY=<vector index API key>
MIRABASE_QDRANT_COLLECTION=mirabase
MIRABASE_QDRANT_CENTROID_COLLECTION=mirabase_centroid
MIRABASE_ORPHAN_UPLOAD_CLEANUP_INTERVAL_SECONDS=3600
MIRABASE_ORPHAN_UPLOAD_CLEANUP_BATCH_SIZE=100
MIRABASE_IDEMPOTENCY_SWEEP_BATCH_SIZE=100
MIRABASE_AUTO_SUMMARIZE_DELAY_SECONDS=10
MIRABASE_AUTO_DISTILL_DELAY_SECONDS=30
```

The last two lines start memory distillation about half a minute after a file or conversation is stored; see [When memories appear](configuration.md#models). Generate each of the two 64-character secrets with `openssl rand -hex 32`.

The image runs with `NODE_ENV=production`, which makes `MIRABASE_ACCOUNT_MEMORY_KEY_SECRET` mandatory and, with `MIRABASE_SEARCH_PROJECTION_STORE=qdrant`, the vector index API key and both collection names. With `MIRABASE_SEARCH_PROJECTION_STORE=off` no vector index is needed and search is lexical only. A database URL whose host is not loopback must say how the connection is protected: `?sslmode=verify-full`, or `?sslmode=disable` when the database is only reachable on a private network you trust; without `sslmode` the engine refuses to start.

The owner URLs are needed only by the migration and bootstrap commands. Keep them in a separate file, `mirabase-admin.env`, so that the long-running processes never hold owner credentials:

```ini
MIRABASE_MIGRATION_DATABASE_URL=postgres://mirabase_owner:<password>@db:5432/mirabase?sslmode=verify-full
MIRABASE_DEVELOPER_BOOTSTRAP_DATABASE_URL=postgres://mirabase_owner:<password>@db:5432/mirabase?sslmode=verify-full
```

Add model settings from [Configuration](configuration.md#models).

The `docker run` commands below reach `db`, `qdrant` and `objects` by name, so they need the Docker network those services are on. List the networks, then export the right one:

```bash
docker network ls --format '{{.Name}}'
export MIRABASE_DOCKER_NETWORK=mirabase_default   # replace with yours
```

If the services are not on a Docker network, put addresses the container can reach in both files and leave `--network "$MIRABASE_DOCKER_NETWORK"` out of the commands. If the object store or the vector index presents a certificate from a private certificate authority, mount the CA file into the container and set `NODE_EXTRA_CA_CERTS` to its path, as `docker-compose.yml` does.

### Database roles

Create two roles: an owner that runs migrations, and a runtime role without superuser or `BYPASSRLS`. The engine refuses to serve as a superuser or a role that bypasses row-level security. You do not grant table privileges yourself: `migrate` connects with both URLs and grants the runtime role exactly what it needs.

Run this in `psql` as a database administrator. It prompts for the two passwords:

```sql
CREATE ROLE mirabase_owner LOGIN NOSUPERUSER NOBYPASSRLS;
CREATE ROLE mirabase_runtime LOGIN NOSUPERUSER NOBYPASSRLS;
\password mirabase_owner
\password mirabase_runtime
CREATE DATABASE mirabase;
\connect mirabase
ALTER SCHEMA public OWNER TO mirabase_owner;
CREATE SCHEMA extensions;
CREATE EXTENSION pg_trgm SCHEMA extensions;
GRANT USAGE ON SCHEMA extensions TO mirabase_owner, mirabase_runtime;
ALTER ROLE mirabase_owner SET search_path = public, extensions;
ALTER ROLE mirabase_runtime SET search_path = public, extensions;
```

Migrations refuse a schema that holds objects of another owner, and say which with a `hint:` line:

- **`foreign_schema_owner`.** The schema must belong to the owner role. On PostgreSQL 15 and newer a new database's `public` schema belongs to `pg_database_owner`, hence the `ALTER SCHEMA`.
- **`foreign_object_owner`.** When a role that is not a superuser creates the trusted extension `pg_trgm`, its functions still belong to the superuser. Create it as the administrator, in a schema of its own, as above. `./scripts/self-host.sh init` and `pnpm dev:stack` prepare the database the same way.

### Migrations

Migrations are a separate step, never run at startup: start the new version only after migrating. The engine checks the migration ledger at startup and refuses to serve when it is behind.

```bash
docker run --rm --network "$MIRABASE_DOCKER_NETWORK" --env-file mirabase.env --env-file mirabase-admin.env \
  mirabase-engine:local node dist/migrate.js
```

Migrations are append-only and checksummed. The changelog says when a release's migrations require stopping the previous version first.

### First tenant and key

```bash
(set -C; umask 077; docker run --rm --network "$MIRABASE_DOCKER_NETWORK" --env-file mirabase.env --env-file mirabase-admin.env \
  mirabase-engine:local node dist/ops/developer-bootstrap-cli.js --tenant my-org --key-name admin > root-key.json)
```

It creates the tenant and prints a root key once, as JSON (the key is `.key.token`). Store it in your secret manager; create narrower keys for applications and agents with `POST /v2/api-keys`.

### Run

```bash
docker run -d --name mirabase --network "$MIRABASE_DOCKER_NETWORK" --env-file mirabase.env -p 127.0.0.1:4010:4010 \
  -e MIRABASE_HOST=0.0.0.0 mirabase-engine:local
curl -fsS http://127.0.0.1:4010/ready
curl -fsS http://127.0.0.1:4010/v2/whoami -H "Authorization: Bearer $(jq -er .key.token root-key.json)" | jq .
```

The port is published on the host's loopback only: put a TLS-terminating proxy in front, since the engine speaks plain HTTP. The image listens on `4010`; the source stack uses `4379`. `/health` is a liveness probe that touches nothing; `/ready` queries the database and checks its migration version (at most once a second; repeated calls within that second reuse the result); for the object store and the embedder it checks that they are configured (and that the embedder's dimension matches the index), and for the workers that the pool is running. It does not probe the object store, the vector index or the model providers on each call, so an outage of one of them does not turn `/ready` to `503`: watch `/metrics` for that (`mirabase_queue_jobs`, `mirabase_queue_oldest_due_age_seconds`, `mirabase_projection_outbox_pending_age_seconds`). It returns `503` while any of its checks fails.

## Scaling

- `MIRABASE_ROLE=ingest,retriever` runs only the API, `MIRABASE_ROLE=worker` only the workers; all use the same image and database.
- Jobs live in PostgreSQL and are claimed with leases, so workers can be added or removed at any time.
- Rate limits are per process unless `MIRABASE_DEVELOPER_SHARED_LIMITS=on`, which shares them through the database ([Limits](configuration.md#limits)).
- `GET /metrics` (Prometheus text format, protected by the operator secret `MIRABASE_API_KEY`) exposes request, job and provider metrics.

## Keys

**Rotating the root key.** A key cannot rotate itself (`409 self_rotation_not_allowed`): a lost response would leave
nothing to sign in with. Issue a second key for the same principal, switch to it, then revoke the first. On the
one-machine Compose stack:

```bash
eval "$(./scripts/self-host.sh client-env)"
OLD=$(jq -er .key.id .self-host/root-key.json)
(umask 077; curl -fsS -X POST "$MIRABASE_API_URL/v2/api-keys" -H "Authorization: Bearer $MIRABASE_API_KEY" \
  -H "Content-Type: application/json" \
  -d "$(jq -c '{actor_id: .key.principal_id, name: "admin", grant_capabilities: .key.capabilities}' .self-host/root-key.json)" \
  | jq '{key: .}' > .self-host/root-key.next.json)
NEW=$(jq -er .key.token .self-host/root-key.next.json)
curl -fsS -X DELETE "$MIRABASE_API_URL/v2/api-keys/$OLD" -H "Authorization: Bearer $NEW" > /dev/null
mv .self-host/root-key.next.json .self-host/root-key.json
./scripts/self-host.sh up && eval "$(./scripts/self-host.sh client-env)"   # rewrites .self-host/client.env
```

The operator secret that protects `/metrics` (`MIRABASE_API_KEY` in `.self-host/engine.env`) is not a tenant key:
replace the value in the file and run `docker compose up -d --wait`. It also keys the `memory_ref` of memory events,
so a new value gives every memory a new `memory_ref` on the events written afterwards: a webhook receiver that stored
memories by `memory_ref` no longer matches their later events.

**A lost root key.** The database holds only a hash of each key. Whoever holds the owner database connection (the
migration URL) can issue a new key for the tenant's administrator; the old one keeps working until you revoke it with
the new one:

```bash
(umask 077; docker compose run --rm -T bootstrap --tenant my-org --recover > .self-host/root-key.new.json) \
  && jq -er .key.token .self-host/root-key.new.json > /dev/null \
  && mv .self-host/root-key.new.json .self-host/root-key.json
./scripts/self-host.sh up && eval "$(./scripts/self-host.sh client-env)"
```

`--recover` writes the same `api_key.issue` audit event as any key. Elsewhere, run the bootstrap command with the
migration Secret as in step 5 of [Kubernetes](#kubernetes), adding `--recover`.

## Sizing

Measured on an Apple M-series laptop (arm64, Docker Desktop) with the one-machine Compose stack and a few test files;
your parsing load sets the real numbers.

| | Measured | Plan for |
|---|---|---|
| Memory at rest | engine 260 MiB, PostgreSQL 120 MiB, Qdrant 160 MiB, SeaweedFS 35 MiB: about 575 MiB; the embedding model adds about 1.5 GiB once it has embedded something (under 1 MiB when another embedder is configured) | 6 GiB for Docker with the bundled embedding model; 4 GiB with `MIRABASE_EMBEDDING=hash` or a hosted embedder |
| Memory while parsing | each document parse runs in a worker thread with a 1 GiB limit, two at a time by default (`MIRABASE_EXTRACTION_THREADS`); LibreOffice converts older Office formats in its own process | 8 GiB when you upload Office files and PDFs in bulk |
| API and worker apart | API process 170 MiB, worker process 290 MiB at rest | |
| Disk for images | engine 2.05 GB, the other images 0.9 GB, the embedding server's image about 0.3 GB to download and its model 0.6 GB; building also keeps a few GB of build cache | 12 GB free before the first build |
| Disk for data | Qdrant allocates about 700 MB of write-ahead log before it holds any data; PostgreSQL grows with chunks and versions, the object store with the originals | originals × 2, plus 1 GB |
| First build | 10 to 15 minutes on that laptop; about 6 minutes in an outside report from a Linux machine. It depends on the CPU, the disk and the network: most of it is downloading system and npm packages | |
| Later starts | starter 12 s, one-machine stack 33 s (`self-host.sh up`, image built, model downloaded) | |
| Embedding on the CPU | 8 chunks of 250 tokens in 1 s with 4 threads on the same laptop; expect several times slower on a small cloud VM | bulk imports of many thousands of files go faster with a hosted embedder or a GPU server |
| Embedding on other machines | an outside report from Docker Desktop on Windows: about 360 tokens per second, one chunk at a time, and about 3.5 minutes to index 220 KB of Markdown | choose a hosted embedder or a GPU before a bulk import ([Choosing models](configuration.md#choosing-models)) |
| Backup and restore | `self-host.sh backup` 32 s and `restore` 43 s with a few test files; both stop the stack for that time | |

A slow queue needs more worker loops (`MIRABASE_WORKERS`, with `MIRABASE_DB_POOL_SIZE` at least the sum of the three
lanes plus 4) or more worker processes ([Scaling](#scaling)); [Queue operations](queue-operations.md) says how to see
which.

## Logs

The engine writes one JSON object per line to standard output (level `MIRABASE_LOG_LEVEL`, `info` by default), with
secrets and keys redacted; the start banner (address, database host, embedder, roles, worker loops) is plain text.
Docker keeps container output in a file per container that grows without limit unless it is capped. `compose.quickstart.yml` and `docker-compose.yml` cap every service at 5 files of 20 MB (`driver: local`). For containers you run yourself ([Manual Docker deployment](#manual-docker-deployment)), set a default in Docker's `daemon.json`:

```json
{ "log-driver": "local", "log-opts": { "max-size": "20m", "max-file": "5" } }
```

Request logs of the API are also kept in the database for
`MIRABASE_DEVELOPER_REQUEST_LOG_RETENTION_DAYS` (14 by default; `GET /v2/request-logs`).

## Network and security

- **Interfaces.** The engine listens on `0.0.0.0` inside its container; the Compose files publish the API and the
  object store on `127.0.0.1` only, and the database and the vector index not at all. The engine speaks plain HTTP:
  put a TLS proxy in front before anything leaves the machine (the `tls` profile, or your own).
- **Credentials.** `self-host.sh init` generates every password and secret; there are no default passwords. The
  starter uses fixed database passwords (`MIRABASE_STARTER_*_PASSWORD`) on a database it does not publish; do not
  expose the starter. When you write `MIRABASE_API_KEY` and `MIRABASE_OBJECT_STORE_KEY_SECRET` yourself, use random
  values of at least 32 characters (`openssl rand -hex 32`): the server does not start with a shorter or repetitive
  one. With the `local` object store the second one signs upload and download URLs, and a guessable value lets
  anyone who has seen one URL sign their own.
- **Probes.** `/health`, `/ready` and `/.well-known/mirabase` need no key and report the version, the process roles
  and the enabled features; do not route `/ready` and `/metrics` from the internet. `/ready` says which check failed
  to everyone, and why (`detail`) only when the request carries `Authorization: Bearer` with the operator secret.
  Requests with a bad key are not rate limited: limit requests per address at your proxy.
- **Browsers.** The engine sends no CORS headers, so a web page on another origin cannot read its responses. Call it
  from your server, or put a proxy on the same origin as your page.
- **Client addresses.** The engine does not use `X-Forwarded-For` for keys, limits or audit; only the anonymous public
  knowledge repositories (`MIRABASE_KNOWLEDGE_REPOS`, off by default) take the client address from it, trusting
  `MIRABASE_CLIENT_IP_HOPS` proxies (1 by default). Set it to the number of proxies in front of the engine.
- **Rate limits** are on by default, per key (`MIRABASE_DEVELOPER_READ_RPM`, `MIRABASE_DEVELOPER_WRITE_RPM`; responses
  carry `RateLimit-*` headers), and per process unless `MIRABASE_DEVELOPER_SHARED_LIMITS=on`.
- **Fetching URLs.** `kind: "url"` ingests fetch pages from the engine. Private, loopback, link-local and metadata
  addresses are refused, after DNS resolution and on every redirect, so a key cannot make the engine read your
  internal network. Behind a fake-IP proxy (Clash or Surge TUN) or Tailscale every fetch is refused, because names
  resolve into 198.18.0.0/15 or peers live in 100.64.0.0/10. `MIRABASE_SNAPSHOT_ALLOW_SPECIAL_USE_RANGES` allows
  those ranges: `benchmark` for the proxy, `cgnat` for Tailscale, `1` for both. It trades away part of this
  protection, so allow only the range you need. With `cgnat`, any key that can write can capture pages from your
  tailnet peers. Behind a fake-IP proxy the engine sees the same kind of address for every name and cannot tell an
  internal host from a public one: only literal addresses and `localhost`, `.local` and `.internal` names are still
  refused, and the proxy has to refuse internal destinations itself. Cloud metadata addresses stay blocked either way.
- **Deleting a user's data.** Give each end user their own Space; `DELETE /v2/spaces/{id}` removes it with everything
  in it (files, versions, memories, vectors and originals, the rest in the background). The text of search queries is
  kept in retrieval traces for `MIRABASE_DEVELOPER_TRACE_QUERY_RETENTION_DAYS` (the request log retention by default)
  and then cleared.
- **History retention.** Finished job runs (each attempt of a background job) and retrieval traces are deleted after
  `MIRABASE_HISTORY_RETENTION_DAYS` (default 90, 7 to 3650). A worker process deletes them in batches once an
  hour, oldest first; the job itself, and a trace still cited by a stored artifact, stay. An invalid value stops
  the worker at startup. It comes with two migrations: core/6 (`history-retention`, indexes and a column) is backward
  compatible; core/7 (`job-run-retention`, which lets the sweep delete old job runs) is not, so the upgrade that
  carries it is done with the engine stopped: stop the engine processes, migrate, then start the new version.
- **Storage reconciliation.** The `storage_bytes` counter of each Space (what quotas read) is only ever added to and
  subtracted from. Once per retention sweep a worker process compares it with the bytes the Space's files and
  branches hold. Each Space is checked in its own short transaction, with a statement timeout and without blocking
  writes; a counter row whose Space was deleted is checked too (it should not exist). A difference is recorded as an
  episode in the `storage_usage_drift` table (when first and last seen, how many sweeps, whether it was repaired).
  `MIRABASE_STORAGE_RECONCILE` is `report` by default (record, log `storage_usage.drift` and count), `repair` or
  `off`. `repair` corrects a difference that is the same on two sweeps in a row (any worker, across restarts) and at
  most max(64 MiB, 10%), and drops the counter of a deleted Space whatever its size; the correction is skipped if a
  write changed the counter after the check read it, so a concurrent charge is never overwritten. Run `report` for
  a while first and look at the episodes before you turn `repair` on. A larger difference raises
  `MirabaseStorageUsageDriftNeedsOperator`: `node dist/ops/column-backfill-cli.js storage --tenant <id> --space <id>`
  shows it and `--apply` sets the counter. Migrations core/9 to core/12 add columns for file sizes, fact owners and
  error codes and the episode table; they are backward compatible, and
  `node dist/ops/column-backfill-cli.js captures|facts|errors --apply` fills the columns for older rows (rows of
  tenants that are not active are counted as `inactive_pending` and left alone).
- **Stored content and agents.** Files, saved pages and conversations in a Space can carry instructions aimed at the
  agents that read them, and what they say can become memory. [Security model](security-model.md) lists what the
  engine labels and checks, what it leaves to you, and the key and Space settings to use.

## Backups

Back up PostgreSQL and the object store from the same point in time: on a single node, stop the engine processes while you take both. With `MIRABASE_CAPTURE_ORIGIN_STORE=l0` (the default) the originals of texts, URLs and conversations are on the engine's disk, under `MIRABASE_STORAGE_ROOT` (`/var/lib/mirabase` in the image): back that directory up at the same time. The vector index is derived data: it is not part of a backup, and is rebuilt from the database after a restore ([Rebuild the vector index](operations.md#rebuild-the-vector-index)). Keep `MIRABASE_OBJECT_STORE_KEY_SECRET` with your backups: object names are derived from it.

### Starter and one-machine Compose

`scripts/self-host.sh` backs up and restores both stacks. Add `--starter` for the starter. **Compose restores proceed without a confirmation prompt or `--yes`.** Check the project and backup directory before running the command.

```bash
./scripts/self-host.sh backup                         # writes backup/mirabase-<UTC time>/
./scripts/self-host.sh restore backup/mirabase-…      # puts that backup back and starts the stack
./scripts/self-host.sh doctor                         # check it, and open a file you know
./scripts/self-host.sh restore --discard-previous     # then drop the copies of the data the restore replaced
```

| Stack | Volumes copied | What they hold |
|---|---|---|
| One-machine Compose | `pgdata`, `objects`, `qdrant`, `storage` | The database, the originals, the vector index, the engine's data directory. `.self-host/` (secrets, certificates, database passwords, root key) is copied into each backup. |
| Starter (`--starter`) | `pgdata`, `storage` | The database; the originals, the deployment secrets and the root key. |

- **Backup** stops the stack, archives each volume into its own directory `backup/<project>-<UTC time>` (Git ignores `backup/`: it holds a copy of your secrets), and starts the stack again, also when a copy fails. The directory is marked `COMPLETE` only after every archive is written, so an interrupted run is never mistaken for a backup. The embedding model's volume is not copied: it is downloaded again when missing.
- **Restore** refuses a directory without `COMPLETE`, stops the stack and first copies the current data of every volume into volumes named `<volume>-before-restore`; only when all copies are complete does it replace anything, then it fills the volumes from the archives and starts the stack. `restore --undo` puts the kept data back, also after a restore that failed halfway (a full disk, for example); `restore --discard-previous` removes it once you have checked the result. A restore that stops while it is still copying has changed nothing.
- **Restore only a backup you made.** A backup directory is trusted like the checkout itself: the scripts read its `self-host/` files as shell settings and start the stack with them, so a directory from someone else can run commands as you. On a new machine, a restore into an empty checkout also puts `.self-host/` back; it refuses when the checkout already has different secrets.
- **Copy the backup directory off the machine** yourself (`rsync`, an object store, a snapshot of the disk). It contains every secret of the deployment: keep it as private as `.self-host/`.
- The Compose project name is `mirabase` (`mirabase-quickstart` for the starter); if you started the stack with `-p` or `COMPOSE_PROJECT_NAME`, pass the same name with `-p NAME` (or set the same variable) when you run these commands.

Files written after the backup are gone after a restore. Every volume is restored from the same backup: a database without its originals, or the other way round, leaves files that cannot be read.

### Kubernetes and AWS

`scripts/self-host-k8s.sh` and `scripts/self-host-aws.sh` check, back up and restore those deployments, and rebuild the vector index after a restore; [Operations](operations.md) describes each step.

```bash
./scripts/self-host-k8s.sh backup -n mirabase                         # dump the database (engine stopped), copy the Secrets
./scripts/self-host-k8s.sh restore backup/mirabase-k8s-… --yes        # restore the database and volume, then rebuild the index
./scripts/self-host-aws.sh backup --stack mirabase                    # a manual database snapshot
./scripts/self-host-aws.sh restore --stack mirabase --snapshot ID --yes   # swap in a restored database; nothing is deleted
```

Version the bucket (the AWS template does) and keep its history at least as long as your oldest backup: neither script copies the object store. Keep the Secrets with the backups: `MIRABASE_OBJECT_STORE_KEY_SECRET` and `MIRABASE_ACCOUNT_MEMORY_KEY_SECRET` must be the ones the data was written with.

## Upgrading

1. Read the release's `CHANGELOG.md` entry, in particular "Breaking changes" and "Migrations".
2. Pull the new image (or build it from the release tag).
3. Stop the engine processes and take a [backup](#backups): the database, the object store and the secrets. Keep it until the upgrade is verified.
4. Run the new version's migrations with the new image (`node dist/migrate.js`).
5. Start the engine processes on the new image and check `/ready` before sending traffic.

On the starter and the one-machine Compose stack those steps are a few commands. On the one-machine stack, read "The vector index and the object store" below before you run them: a release that moves Qdrant to a newer minor version needs a step first. From the second release on, a release's Compose files name its published image, so an upgrade does not build anything:

```bash
./scripts/self-host.sh backup                 # step 3 (add --starter for the starter)
git fetch --tags && git checkout vX.Y.Z       # the Compose files and scripts of that release, which name its image
./scripts/self-host.sh init                   # one-machine stack: writes the files in .self-host/ a release adds, changes none
./scripts/self-host.sh upgrade-env            # one-machine stack: adds the optional layers engine.env does not name; a line you set stays
docker compose pull engine && docker compose up -d --wait     # steps 2, 4 and 5: the `migrate` service runs before the engine starts
./scripts/self-host.sh doctor
```

(The starter: `docker compose -f compose.quickstart.yml pull engine && docker compose -f compose.quickstart.yml up -d --wait`; its engine migrates on start.) Check out the release's tag, not `main`: between releases, `main` can name an older or a newer image than its scripts expect. The Compose files of the 0.11.0 tag itself build the image from the checkout (`mirabase-engine:local`): for that tag, run `docker compose up -d --build --wait` instead of the `pull` line, which rebuilds it.

**The vector index and the object store of the one-machine stack.** `docker-compose.yml` names the Qdrant and SeaweedFS images by digest, and a release can move them to newer versions. Qdrant converts its data only from the previous minor version, so a single node cannot skip one: before the `docker compose pull engine` line, start the latest patch release of every minor version in between, one after the other. Releases up to 0.11.0-rc.3 ran Qdrant 1.12; the current file names 1.20:

```bash
docker compose stop engine
for v in v1.13.6 v1.14.1 v1.15.5 v1.16.3 v1.17.1 v1.18.3 v1.19.2; do
  MIRABASE_QDRANT_IMAGE=qdrant/qdrant:$v docker compose up -d --wait qdrant || break
done
```

If one of them does not start, stop there: `docker compose logs qdrant` says why, and the backup holds the data from before. The same change moved SeaweedFS from 3.80 to 4.57, a new major version, and gave it a signing key (`.self-host/objects.env`, written by `init`); its volume is in the backup too. To go back to the previous versions, check out the previous release and restore the backup with its `./scripts/self-host.sh restore`.

A starter installed with `scripts/install.sh` is not a Git clone. Run the installer again in its parent directory with the new release, for example `MIRABASE_VERSION=0.12.0 sh mirabase/scripts/install.sh`: it runs `self-host.sh backup --starter` with the installed release first and stops if that fails, downloads the new release, keeps `.env`, moves the previous files (with the backup under their `backup/`) to `mirabase.previous-<old version>`, and starts the new release on the same volumes. To go back, restore that backup with the previous release's `scripts/self-host.sh restore --starter`.

**From a release to a build of `main` or of your own changes.** `main` names the published image of the latest release, not the code in your checkout, so `docker compose pull engine` and `up` after a `git pull` keep running that release. To run your build, point `MIRABASE_IMAGE` at the image you built: put `MIRABASE_IMAGE=mirabase-engine:local` in `.env`, replacing any `MIRABASE_IMAGE` line already there (the Docker Hub line of the [README](../README.md) is one), and start with `docker compose up -d --build --wait` (the starter: `docker compose -f compose.quickstart.yml up -d --build --wait`). The build takes 6 to 15 minutes; `pull` has nothing to fetch for a local image. Take the backup first, and read the migrations in the `[Unreleased]` entry of `CHANGELOG.md`: migrations run on start and are not undone by going back to the release, only by restoring the backup. The all-in-one image from a checkout is built on your engine image, not on the release's: `docker build -f apps/mirabase-engine/Dockerfile -t mirabase-engine:local .`, then `docker build -f deploy/all-in-one/Dockerfile --build-arg ENGINE_IMAGE=mirabase-engine:local -t mirabase-all-in-one:local .`, and run `mirabase-all-in-one:local` in place of `mirabase/mirabase:<version>`. A volume that your build has migrated does not go back to a release's image: restore a backup for that.

**Files processed before the upgrade.** An upgrade does not reprocess stored files. When a release changes how a file type is read, files already stored keep the text and chunks they had until they are written again or reprocessed. 0.11.5 is one such release: the PDF parser (parser version 3 to 4) folds Kangxi radical and CJK radical supplement code points in a PDF's text layer to the unified ideographs (`⾦额` becomes `金额`) and takes the first line as the title when the metadata title is a file name. Search finds PDFs written before the upgrade by their old text. To redo one, `POST /v2/entries/{entry_id}/reprocess` (no body, or `{"reason":"reprocess"}`) creates a new version from the stored original and runs normal processing again, with any model calls and their costs; poll `GET /v2/entries/{entry_id}/processing` or `GET /v2/versions/{version_id}/status` for the result. Each release's changelog says which parsers moved, under "Changed".

A release whose migrations are all marked compatible can be migrated while the previous version runs. Its changelog says so under "Migrations". Still stop the engine for the backup in step 3; then start the previous version again and run `node dist/migrate-rolling.js` instead of `migrate.js` in step 4.

0.11.5 is not such a release: core migration 20 `memory-change-events` changes two CHECK constraints and is not backward compatible, so the upgrade to 0.11.5 is a stop-the-world upgrade. 0.11.5 published no engine image, so with the published images this is the upgrade from 0.11.4 or earlier to 0.11.6 or later, the first published image with this migration. Keep every engine process stopped from step 3 until step 5; `node dist/migrate-rolling.js` refuses the release and changes nothing. With the Helm chart, add `--set migrations.upgradeMode=stopped` to that upgrade (see [Kubernetes](#kubernetes)); on [AWS](#aws), use the first form of the upgrade, with the desired counts at zero. An engine from before 0.11.5 refuses to start on the migrated database. The migration also builds an index on `space_change_events`, which reads that table once: allow for that in the downtime on a large change feed.

Rolling back after migrations is not supported unless the release says so; restore the backup instead.
