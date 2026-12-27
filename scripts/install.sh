#!/bin/sh
# Installs the Mirabase starter on this machine: downloads the latest release of github.com/mirabase/mirabase into
# ./mirabase, starts it with Docker Compose (compose.quickstart.yml) and prints the commands that load the API URL and
# key and run the demo. Read it before you run it:
#
#   curl -fsSL https://raw.githubusercontent.com/mirabase/mirabase/main/scripts/install.sh -o install.sh
#   less install.sh && sh install.sh
#
# or in one line: curl -fsSL https://raw.githubusercontent.com/mirabase/mirabase/main/scripts/install.sh | sh
#
# It needs Docker with Compose 2.24 or later, curl and tar. It does not use sudo, does not install Docker and changes
# nothing outside its directory and Docker's own images and volumes, except when you answer yes to the question about
# the skills (below). Run it again in the same place to start an
# install that is already there, or with MIRABASE_VERSION set to a newer release to upgrade it: it backs the data up
# first, keeps `.env` and moves the previous files aside (docs/self-hosting.md, "Upgrading"). When MIRABASE_IMAGE names
# the engine image of another version, it stops before it changes anything and prints the line to change.
#
# Settings, from the environment:
#   MIRABASE_DIR      where to put it (default: ./mirabase)
#   MIRABASE_VERSION  a release such as 0.11.0 (default: the latest release; on an existing install, the one to upgrade to)
#   MIRABASE_SOURCE   a .tar.gz of the repository to use instead of the release download: a path or a URL
#   MIRABASE_PORT     the port of the API on 127.0.0.1 (default 4010); kept in the install's `.env`
#   MIRABASE_ALLOW_DOWNGRADE=yes  replace the installed release with an older one (refused otherwise)
#   MIRABASE_SETUP_MODELS=no   do not ask which model to use at the end (scripts/setup-models.sh asks later)
#   MIRABASE_INSTALL_SKILLS=no   do not ask about the skills for your coding agent, and do not mention them
#   MIRABASE_INSTALL_SKILLS=yes  install them for Claude Code without asking (the same as answering yes)
#
# No model is chosen for you. With a terminal attached, the last step asks which model answers and extracts memories
# (a provider key found in your shell, Ollama on this machine, none for now, or a stand-in for a demo); without one it
# prints the command that asks. Until a model is chosen, files, versions, search and context packs work, and answers
# and memories do not.
#
# The official skills (github.com/mirabase/skills: a Claude Code plugin with the MCP tools, eleven skills and hooks that
# save each conversation to this Mirabase) are offered at the end. With a terminal attached and the `claude` command
# on PATH, the script asks; only after a yes does it run `claude plugin marketplace add` and `claude plugin install`,
# issue a key of the agent's own (never the root key) and keep it in ~/.config/mirabase/agent.env, readable only by
# you. Without a terminal, without `claude`, or after a no, it changes no client and prints the commands instead.
#
# Before it downloads anything it checks that the port is free and that the disk has room. The engine image (about
# 600 MB) and the embedding model (610 MiB) are downloaded at the same time; without a terminal a line every minute
# shows the progress of the image, and a pull that stops is tried again from where it stopped. When the start fails it
# runs `scripts/self-host.sh doctor --starter`, which names the cause and the fix. Run it again after a fix: what is
# downloaded is kept.
#
# The starter is for trying Mirabase on 127.0.0.1, not for real data; docs/self-hosting.md has the one-machine stack.
#
# Everything runs from main(), called on the last line: piped into `sh`, the script is read in full before any of it
# runs, and no command reads the rest of the script as its input.
set -eu

REPO=mirabase/mirabase
COMPOSE_FILE=compose.quickstart.yml
SKILLS_REPO=mirabase/skills
SKILLS_PLUGIN=mirabase@mirabase

say() { printf '%s\n' "$*"; }
die() {
  printf 'mirabase install: %s\n' "$*" >&2
  exit 1
}

usage() {
  cat <<'USAGE'
Usage: sh install.sh [--help]

Installs the Mirabase starter on this machine into ./mirabase, starts it with Docker Compose (compose.quickstart.yml)
and prints the commands that load the API URL and key and run the demo.

Run it in one line, or download it to read first:
  curl -fsSL https://raw.githubusercontent.com/mirabase/mirabase/main/scripts/install.sh | sh
  curl -fsSL https://raw.githubusercontent.com/mirabase/mirabase/main/scripts/install.sh -o install.sh
  less install.sh && sh install.sh

Settings, from the environment:
  MIRABASE_DIR      where to put it (default: ./mirabase)
  MIRABASE_VERSION  a release such as 0.11.0 (default: the latest release; on an existing install, the one to upgrade to)
  MIRABASE_SOURCE   a .tar.gz of the repository to use instead of the release download: a path or a URL
  MIRABASE_PORT     the port of the API on 127.0.0.1 (default 4010); kept in the install's `.env`
  MIRABASE_ALLOW_DOWNGRADE=yes  replace the installed release with an older one (refused otherwise)
  MIRABASE_SETUP_MODELS=no     do not ask which model to use at the end (scripts/setup-models.sh asks later)
  MIRABASE_INSTALL_SKILLS=no   do not ask about the skills for your coding agent, and do not mention them
  MIRABASE_INSTALL_SKILLS=yes  install them for Claude Code without asking (the same as answering yes)
USAGE
}

platform() {
  case "$(uname -s)" in
    Darwin) echo macos ;;
    *) if grep -qi microsoft /proc/version 2>/dev/null; then echo wsl; else echo linux; fi ;;
  esac
}

# The same four cases as scripts/lib/docker-check.sh (this script runs before the repository is downloaded, so it cannot
# read that file): Docker not installed, its daemon not running, no permission on its socket, no Compose plugin.
check_docker() {
  if ! command -v docker >/dev/null 2>&1; then
    case "$(platform)" in
      macos) die "Docker is not installed: install Docker Desktop, OrbStack or Colima ('brew install colima docker docker-compose', then 'colima start') and run this again" ;;
      wsl) die "Docker is not installed: install Docker Desktop for Windows and turn on its WSL integration for this distribution, or Docker Engine inside WSL (https://docs.docker.com/engine/install/), and run this again" ;;
      *) die "Docker is not installed: install Docker Engine and its Compose plugin for your distribution (https://docs.docker.com/engine/install/: the docker-ce and docker-compose-plugin packages) and run this again" ;;
    esac
  fi
  # Some Docker builds (Debian's docker.io 26) exit 0 when they cannot reach the daemon and print an empty version:
  # an empty version is a failure too, and the second call collects the error text.
  if ! server_version=$(docker info --format '{{.ServerVersion}}' 2>/dev/null </dev/null) || [ -z "$server_version" ]; then
    error=$(docker info --format '{{.ServerVersion}}' 2>&1 >/dev/null </dev/null || true)
    [ -n "$error" ] || error="it reported no server version"
    case "$(printf '%s' "$error" | tr '[:upper:]' '[:lower:]')" in
      *"permission denied"*)
        die "Docker is running, but this user may not use its socket (permission denied). Add the user to the docker group with 'sudo usermod -aG docker \$USER', then log out and back in (or run 'newgrp docker') and run this again. Membership of that group is equivalent to root; rootless Docker avoids that: https://docs.docker.com/engine/security/rootless/"
        ;;
      *"cannot connect to the docker daemon"* | *"is the docker daemon running"* | *"connection refused"* | *"no such file or directory"*)
        case "$(platform)" in
          macos) die "Docker is installed but its daemon is not running: start Docker Desktop, OrbStack or Colima ('colima start') and run this again" ;;
          wsl) die "Docker is installed but its daemon is not running: start Docker Desktop on Windows (with WSL integration on for this distribution), or 'sudo service docker start' for Docker Engine inside WSL, and run this again" ;;
          *) die "Docker is installed but its daemon is not running: start it with 'sudo systemctl start docker' ('sudo systemctl enable --now docker' also starts it at boot; rootless Docker: 'systemctl --user start docker') and run this again" ;;
        esac
        ;;
      *) die "Docker is installed but 'docker info' fails: $(printf '%s' "$error" | head -n 1). 'docker context ls' shows which daemon it talks to" ;;
    esac
  fi
  if ! compose=$(docker compose version --short 2>/dev/null </dev/null) || [ -z "$compose" ]; then
    case "$(platform)" in
      macos) die "Docker Compose v2 is not installed: Docker Desktop and OrbStack include it; with Colima, 'brew install docker-compose' and follow its note to add it to ~/.docker/config.json" ;;
      *) die "Docker Compose v2 is not installed: install the docker-compose-plugin package from Docker's repository (https://docs.docker.com/compose/install/linux/); 'docker-compose', the old command, is not used" ;;
    esac
  fi
}

check_prerequisites() {
  case "$(uname -s)" in
    MINGW* | MSYS* | CYGWIN*) die "run this inside WSL 2 (with Docker Desktop's WSL integration), not in a Windows shell" ;;
  esac
  for tool in curl tar; do
    command -v "$tool" >/dev/null 2>&1 || die "$tool is not installed (README.md, Quickstart, lists what the starter needs)"
  done
  check_docker
  compose=${compose#v}
  major=${compose%%.*}
  rest=${compose#*.}
  minor=${rest%%.*}
  case "$major.$minor" in
    *[!0-9.]* | .* | *.) die "cannot read the Docker Compose version from '$compose'" ;;
  esac
  if [ "$major" -lt 2 ] || { [ "$major" -eq 2 ] && [ "$minor" -lt 24 ]; }; then
    die "Docker Compose $compose is too old: the starter needs 2.24 or later"
  fi
  memory=$(docker info --format '{{.MemTotal}}' 2>/dev/null </dev/null || true)
  case "$memory" in
    '' | *[!0-9]*) ;;
    *)
      if [ "$memory" -lt 6000000000 ]; then
        say "warning: Docker has $((memory / 1073741824)) GiB of memory; the starter needs about 6 GiB (Docker Desktop: Settings, Resources)"
      fi
      ;;
  esac
}

dotenv_value() {
  # dotenv_value NAME: what the install's `.env` sets NAME to (the last line counts, as for Compose).
  [ -f "$dir/.env" ] || return 0
  sed -n "s/^[[:space:]]*\(export[[:space:]][[:space:]]*\)\{0,1\}$1[[:space:]]*=[[:space:]]*//p" "$dir/.env" | tail -n 1 | tr -d "\"'\r" | sed 's/[[:space:]].*$//'
}

check_port() {
  # Before anything is downloaded: the API's port is free, or the starter's own.
  port=${MIRABASE_PORT:-}
  if [ -z "$port" ] && [ -f "$dir/.env" ]; then
    port=$(sed -n 's/^[[:space:]]*MIRABASE_PORT[[:space:]]*=[[:space:]]*//p' "$dir/.env" | tail -n 1 | tr -d "\"'\r")
  fi
  port=${port:-4010}
  case "$port" in '' | *[!0-9]*) die "MIRABASE_PORT must be a port number, not '$port'" ;; esac
  project=${COMPOSE_PROJECT_NAME:-mirabase-quickstart}
  ours=$(docker ps -q --filter "label=com.docker.compose.project=$project" --filter label=com.docker.compose.service=engine </dev/null 2>/dev/null || true)
  if [ -z "$ours" ]; then
    status=0
    # --noproxy: a proxy from the shell (http_proxy, as a proxy client's terminal command sets it) would answer for
    # 127.0.0.1 itself. 7: nothing listens there.
    curl -s --noproxy '*' -o /dev/null --max-time 2 "http://127.0.0.1:$port/" </dev/null || status=$?
    if [ "$status" -ne 7 ]; then
      die "port $port on 127.0.0.1 is already in use, and the starter publishes its API there. Stop what uses it, or choose another port and run this again with it: MIRABASE_PORT=4020 sh install.sh (it is kept in $dir/.env)"
    fi
  fi
}

check_disk() {
  # Before a new install or an upgrade downloads anything: the disk has room for the images and the model (about 5 GB
  # with the data), where the install goes and where Docker keeps them (this machine's own disk, on Linux). A start of
  # an install already in place downloads nothing new and is not held back.
  parent=$(dirname "$dir")
  while [ ! -d "$parent" ]; do parent=$(dirname "$parent"); done
  for place in "$parent" "$(docker info --format '{{.DockerRootDir}}' 2>/dev/null </dev/null || true)"; do
    [ -n "$place" ] && [ -d "$place" ] || continue
    free_kb=$(df -Pk "$place" 2>/dev/null | awk 'NR==2 {print $4}')
    case "$free_kb" in '' | *[!0-9]*) continue ;; esac
    if [ "$free_kb" -lt 3145728 ]; then
      die "only $((free_kb / 1024)) MiB of disk free in $place; the starter needs about 5 GB (images, the embedding model and the database). Free some space ('docker system df' shows what Docker holds) and run this again"
    elif [ "$free_kb" -lt 5242880 ]; then
      say "warning: $((free_kb / 1048576)) GB of disk free in $place; the starter needs about 5 GB"
    fi
  done
}

keep_port() {
  # A port chosen in the shell for this run is written to `.env`, so that later starts, from any shell, use it too.
  [ -n "${MIRABASE_PORT:-}" ] || return 0
  kept=$(dotenv_value MIRABASE_PORT)
  [ "$kept" != "$MIRABASE_PORT" ] || return 0
  if [ -z "$kept" ]; then
    # A last line without a line end would run on into the new one.
    if [ -n "$(tail -c 1 "$dir/.env" 2>/dev/null)" ]; then echo >>"$dir/.env"; fi
    printf 'MIRABASE_PORT=%s\n' "$MIRABASE_PORT" >>"$dir/.env"
    say "Keeping MIRABASE_PORT=$MIRABASE_PORT in $dir/.env"
    return 0
  fi
  # The file can hold a provider key: the new one takes its mode (cp -p), and its place only when it is complete.
  cp -p "$dir/.env" "$dir/.env.new.$$"
  sed "s/^[[:space:]]*\(export[[:space:]][[:space:]]*\)\{0,1\}MIRABASE_PORT[[:space:]]*=.*/MIRABASE_PORT=$MIRABASE_PORT/" "$dir/.env" >"$dir/.env.new.$$"
  if [ -L "$dir/.env" ]; then
    # A link stays one: the file it names is written.
    cat "$dir/.env.new.$$" >"$dir/.env"
    rm -f "$dir/.env.new.$$"
  else
    mv "$dir/.env.new.$$" "$dir/.env"
  fi
  say "Keeping MIRABASE_PORT=$MIRABASE_PORT in $dir/.env (it was $kept)"
}

latest_version() {
  # GitHub redirects /releases/latest to /releases/tag/v<version>, or elsewhere when there is no release.
  url=$(curl -fsSLI -o /dev/null -w '%{url_effective}' "https://github.com/$REPO/releases/latest" 2>/dev/null) || return 1
  case "$url" in
    */releases/tag/v*) printf '%s\n' "${url##*/releases/tag/v}" ;;
    *) return 1 ;;
  esac
}

fetch_source() {
  # fetch_source DESTINATION: the repository's files at the chosen release, unpacked into DESTINATION.
  destination=$1
  archive="$destination.tar.gz"
  if [ -n "${MIRABASE_SOURCE:-}" ]; then
    if [ -f "$MIRABASE_SOURCE" ]; then
      cp "$MIRABASE_SOURCE" "$archive"
    else
      curl -fsSL --retry 3 -o "$archive" "$MIRABASE_SOURCE" || die "cannot download $MIRABASE_SOURCE"
    fi
  else
    say "Downloading Mirabase $version from github.com/$REPO"
    curl -fsSL --retry 3 -o "$archive" "https://github.com/$REPO/archive/refs/tags/v$version.tar.gz" \
      || die "cannot download release $version from github.com/$REPO"
  fi
  mkdir "$destination"
  tar -xzf "$archive" --strip-components=1 -C "$destination" || die "the download is not a readable .tar.gz"
  rm -f "$archive"
  [ -f "$destination/$COMPOSE_FILE" ] || die "the download has no $COMPOSE_FILE; is it the Mirabase repository?"
}

engine_image() {
  # engine_image FILE: the engine image FILE starts when MIRABASE_IMAGE is unset (the default of its image line).
  # shellcheck disable=SC2016 # the $ is the Compose file's, not the shell's
  sed -n 's/^ *image: \${MIRABASE_IMAGE:-\([^}]*\)}.*/\1/p' "$1" | head -n 1
}

other_engine() {
  # other_engine REFERENCE VERSION: REFERENCE names an engine image, and not by the tag VERSION. `latest`, `local` or a
  # bare digest do not say which engine they start, so they count as another one.
  [ -n "$1" ] || return 1
  tagged=${1%%@*}
  [ "${tagged##*:}" != "$2" ]
}

engine_line() {
  # engine_line REFERENCE VERSION: the `.env` line for VERSION, from the registry REFERENCE names when that has the
  # engine image under its own name.
  repository=${1%%@*}
  case "${repository##*/}" in *:*) repository=${repository%:*} ;; esac
  case "$repository" in */mirabase-engine) ;; *) repository="ghcr.io/$REPO-engine" ;; esac
  printf 'MIRABASE_IMAGE=%s:%s\n' "$repository" "$2"
}

check_pinned_engine() {
  # Compose starts the image MIRABASE_IMAGE names, not the release's own. Left on another version, an upgrade would put
  # the new files in place and keep the old engine, so it stops here. The line is the person's: it is not changed for
  # them.
  pinned=$(dotenv_value MIRABASE_IMAGE)
  where="$dir/.env"
  if ! other_engine "$pinned" "$version"; then
    pinned=${MIRABASE_IMAGE:-}
    where="this shell"
  fi
  other_engine "$pinned" "$version" || return 0
  say "MIRABASE_IMAGE in $where names the engine image to start: $pinned" >&2
  say "Upgraded to $version, Mirabase would still run that engine. To upgrade, change it to" >&2
  say "" >&2
  say "  $(engine_line "$pinned" "$version")" >&2
  say "" >&2
  say "or remove it to start the image the release names, and run this again." >&2
  die "the engine is set to another image than $version's. Nothing was changed"
}

older() {
  # older A B: release A comes before release B (0.12.0-rc.2, 0.12.0-rc.10, 0.12.0). False when one of them is unknown.
  printf '%s\n%s\n' "$1" "$2" | awk -F '[.-]' '
    !/^[0-9]+\.[0-9]+\.[0-9]+(-rc\.[0-9]+)?$/ { unknown = 1 }
    { for (i = 1; i <= 3; i++) part[NR, i] = $i + 0; part[NR, 4] = NF > 3 ? $5 + 0 : 1e9 }
    END {
      if (unknown || NR != 2) exit 1
      for (i = 1; i <= 4; i++) if (part[1, i] != part[2, i]) exit !(part[1, i] < part[2, i])
      exit 1
    }'
}

check_downgrade() {
  # The data may have been migrated by the installed release, and an older engine refuses a schema it does not know. The
  # way back is the backup made before the upgrade; the person can still ask for the older release by name.
  older "$version" "$current" || return 0
  [ "${MIRABASE_ALLOW_DOWNGRADE:-}" != yes ] || return 0
  say "Mirabase $current is in $dir, and $version is older. The engine of $version may refuse the data that $current has" >&2
  say "migrated." >&2
  if [ -d "$dir.previous-$version" ]; then
    say "To go back, restore the backup made before the upgrade, with the files of the release that made it (what was" >&2
    say "written since is not in it):" >&2
    say "" >&2
    say "  cd $dir.previous-$version && ./scripts/self-host.sh restore --starter backup/<name>" >&2
    say "" >&2
  else
    say "There is no backup made by $version here ($dir.previous-$version is not there)." >&2
  fi
  say "To run $version on the present data all the same, run this again with MIRABASE_ALLOW_DOWNGRADE=yes." >&2
  die "$version is older than the installed $current. Nothing was changed"
}

check_one_machine_stack() {
  # `.self-host/` holds the secrets of the one-machine stack (docker-compose.yml) when it was set up in this directory
  # too. An upgrade replaces the directory, and its backup is the starter's alone: the secrets would stay behind, and
  # the stack's next `up` would write new ones that do not open its data. Moving that stack is left to the person,
  # because its own upgrade has steps of its own (docs/self-hosting.md, "Upgrading").
  [ -e "$dir/.self-host" ] || return 0
  say "$dir also holds .self-host/, the secrets of the one-machine stack (docker-compose.yml). This installer backs up" >&2
  say "and upgrades only the starter; that stack cannot read its data without them. Give it a directory of its own," >&2
  say "with the release it runs, and run this again:" >&2
  say "" >&2
  say "  git clone --branch v${current:-<its release>} https://github.com/$REPO.git $dir-self-host" >&2
  say "  mv $dir/.self-host $dir-self-host/" >&2
  if [ -e "$dir/docker-compose.override.yml" ]; then say "  mv $dir/docker-compose.override.yml $dir-self-host/" >&2; fi
  if [ -f "$dir/.env" ]; then say "  cp -p $dir/.env $dir-self-host/" >&2; fi
  say "  (cd $dir-self-host && ./scripts/self-host.sh up)" >&2
  say "" >&2
  say "Both stacks use port 4010 unless told otherwise: stop the starter first, or set another MIRABASE_PORT in the .env" >&2
  say "of that directory. If you never used the one-machine stack, moving .self-host/ out of $dir is enough." >&2
  say "" >&2
  die "the one-machine stack was set up in $dir too. Nothing was changed"
}

check_engine_image() {
  # check_engine_image DIRECTORY: from the second release on, a release's Compose file names that release's published
  # engine image by tag (docs/releasing.md, step 1). One naming another release's image would start that engine and its
  # migrations under this release's scripts, so it is refused before anything is moved into place.
  reference=$(engine_image "$1/$COMPOSE_FILE")
  case "$reference" in
    '') die "$COMPOSE_FILE in the download names no engine image (no line 'image: \${MIRABASE_IMAGE:-...}')" ;;
    mirabase-engine:local) ;;
    *)
      named=${reference##*mirabase-engine:}
      named=${named%%@*}
      if [ -n "$version" ] && [ "$named" != "$version" ]; then
        die "this release's $COMPOSE_FILE names engine $named, not $version; nothing was changed (report it: https://github.com/$REPO/issues)"
      fi
      ;;
  esac
}

pull_image() {
  # pull_image REFERENCE: pulls the engine image, about 600 MB to download. On a terminal Docker's own progress is shown;
  # otherwise (an agent's shell, a log) a line every minute says how many layers are done, so a slow network does not
  # look like a hang. A pull that stops is tried twice more: the layers already downloaded are kept, so it goes on from
  # there. An image that is not published (not found, or no access) is not tried again. Fails when the image cannot be
  # pulled.
  say "Pulling the engine image $1 (about 600 MB; a minute on a fast connection, longer on a slow one)"
  attempt=1
  pull_error="$dir.pull.$$.err"
  while :; do
    if [ -t 1 ]; then
      # Docker writes its progress to standard output and the reason it stopped to standard error.
      if docker pull "$1" </dev/null 2>"$pull_error"; then rm -f "$pull_error"; return 0; fi
      cat "$pull_error" >&2
    else
      pull_quietly "$1" && return 0
    fi
    if grep -Eiq 'manifest unknown|not found|does not exist|denied|unauthorized' "$pull_error" 2>/dev/null; then
      rm -f "$pull_error"
      say "The engine image $1 is not published, or not readable from here."
      return 1
    fi
    rm -f "$pull_error"
    [ "$attempt" -lt 3 ] || return 1
    attempt=$((attempt + 1))
    say "The pull stopped; trying again ($attempt of 3). Layers already downloaded are kept."
    sleep "${MIRABASE_PULL_RETRY_DELAY:-5}"
  done
}

layers() {
  # layers LOG STATES: how many layers `docker pull` has reported in one of STATES (an extended regular expression).
  grep -E "^[0-9a-f]+: ($2)" "$1" 2>/dev/null | cut -d: -f1 | sort -u | wc -l | tr -d ' '
}

pull_quietly() {
  # pull_quietly REFERENCE: `docker pull` without a terminal, with a line of progress every minute.
  pull_log="$dir.pull.$$.log"
  docker pull "$1" </dev/null >"$pull_log" 2>&1 &
  pull_pid=$!
  started=$(date +%s)
  next=60
  hinted=no
  while kill -0 "$pull_pid" 2>/dev/null; do
    sleep 1
    elapsed=$(($(date +%s) - started))
    [ "$elapsed" -ge "$next" ] || continue
    next=$((next + 60))
    # Docker prints a line per layer when it starts it, and another when its download is done.
    total=$(layers "$pull_log" 'Pulling fs layer|Waiting|Already exists')
    done_layers=$(layers "$pull_log" 'Download complete|Pull complete|Already exists')
    if [ "${total:-0}" -gt 0 ]; then
      say "  still pulling: $((elapsed / 60)) min, ${done_layers:-0} of $total layers downloaded (the largest, about 470 MB, comes last)"
    else
      say "  still pulling: $((elapsed / 60)) min"
    fi
    if [ "$hinted" = no ] && [ "$elapsed" -ge 600 ]; then
      hinted=yes
      say "  The network to ghcr.io is slow. It is safe to stop with Ctrl-C and run the installer again later: the layers"
      say "  already downloaded are kept (docs/troubleshooting.md, \"The engine image downloads slowly\")."
    fi
  done
  pull_status=0
  wait "$pull_pid" || pull_status=$?
  if [ "$pull_status" -ne 0 ]; then
    grep -v '^ *$' "$pull_log" | tail -n 1 >"$pull_error"
    say "  docker pull: $(cat "$pull_error")"
  fi
  rm -f "$pull_log"
  return "$pull_status"
}

prefetch() {
  # The database, the embedding server and the one-shot that downloads the embedding model need nothing from the
  # engine image: their images are pulled, and the model download is started, in the background while the engine image
  # is pulled, so the two downloads overlap instead of following each other. `up` below waits for them as usual.
  (
    cd "$dir" || exit 0
    docker compose -f "$COMPOSE_FILE" pull --quiet --ignore-buildable postgres embed-model embeddings </dev/null >/dev/null 2>&1 || true
    docker compose -f "$COMPOSE_FILE" up -d --no-deps embed-model </dev/null >/dev/null 2>&1 || true
  ) &
  prefetch_pid=$!
}

use_published_image() {
  # The first release's Compose file builds the engine image (`mirabase-engine:local`). When the published image of
  # this version is out, pull it and give it that local name, so the first start builds nothing; without it, the start
  # builds the image from the download (Compose alone would reuse a `mirabase-engine:local` left by an earlier install
  # and run the old engine). Later releases name their published image; it is pulled here so the start does not wait
  # on it, and when it cannot be pulled Compose builds it from the download (the image line keeps its `build:`).
  prefetch
  # An image chosen with MIRABASE_IMAGE is the one that starts: it is pulled in place of the release's own.
  reference=${MIRABASE_IMAGE:-$(dotenv_value MIRABASE_IMAGE)}
  if [ -n "$reference" ]; then
    if docker image inspect "$reference" </dev/null >/dev/null 2>&1 || pull_image "$reference"; then
      say "Using the engine image $reference (MIRABASE_IMAGE)"
    else
      say "Cannot pull the engine image $reference (MIRABASE_IMAGE); the first start builds it from the download"
    fi
    return 0
  fi
  reference=$(engine_image "$dir/$COMPOSE_FILE")
  if [ "$reference" != mirabase-engine:local ]; then
    if pull_image "$reference"; then
      say "Using the published engine image $reference"
    else
      say "Cannot pull the engine image $reference; the first start builds it from the download"
    fi
    return 0
  fi
  image="ghcr.io/$REPO-engine:$version"
  if [ -n "$version" ] && pull_image "$image" && docker tag "$image" mirabase-engine:local </dev/null; then
    say "Using the published engine image $image"
  else
    say "No published engine image for ${version:-this download}; the first start builds it from the download"
    build=--build
  fi
}

unpack_release() {
  # The chosen release in "$dir.partial.<pid>", ready to be moved into place; removed if anything fails before that.
  staging="$dir.partial.$$"
  trap 'rm -rf "$staging" "$staging.tar.gz"' EXIT
  trap 'exit 1' HUP INT TERM
  fetch_source "$staging"
  check_engine_image "$staging"
  if [ -n "$version" ]; then printf '%s\n' "$version" >"$staging/.mirabase-version"; fi
}

new_backup() {
  # new_backup BEFORE: the complete backup in "$dir/backup" that is not in BEFORE, the names listed there earlier.
  # self-host.sh writes COMPLETE after the last volume is copied. Fails when there is none.
  for place in "$dir"/backup/*/; do
    [ -f "${place}COMPLETE" ] || continue
    place=${place%/}
    if ! printf '%s\n' "$1" | grep -Fqx -- "${place##*/}"; then
      printf '%s\n' "$place"
      return 0
    fi
  done
  return 1
}

upgrade() {
  # Same place, newer release: back the data up with the installed release's own script, keep `.env`, move the old files
  # aside and start the new release on the same volumes (the starter's Compose project name is fixed). Its engine
  # migrates on start; going back means restoring the backup (docs/self-hosting.md, "Upgrading").
  change=Upgrading
  if older "$version" "$current"; then change=Downgrading; fi
  say "$change Mirabase in $dir from ${current:-an earlier version} to $version"
  command -v bash >/dev/null 2>&1 || die "the backup before an upgrade needs bash"
  say "Backing up the starter first (scripts/self-host.sh backup --starter); this stops it for a moment"
  # The backup starts the installed release again. When MIRABASE_IMAGE already names the new engine, that start is given
  # the image that ran until now, so the new engine first meets the data after the backup and with its own files.
  running=${MIRABASE_IMAGE:-$(dotenv_value MIRABASE_IMAGE)}
  if [ -n "$running" ]; then
    container=$(cd "$dir" && docker compose -f "$COMPOSE_FILE" ps -aq engine </dev/null 2>/dev/null | head -n 1)
    [ -z "$container" ] || running=$(docker inspect --format '{{.Config.Image}}' "$container" </dev/null 2>/dev/null || true)
  fi
  before=$(ls "$dir/backup" 2>/dev/null || true)
  status=0
  (cd "$dir" && MIRABASE_IMAGE="$running" bash scripts/self-host.sh backup --starter </dev/null) || status=$?
  if [ "$status" -ne 0 ]; then
    # The backup also fails when the copies are whole and the installed release does not become healthy after them. That
    # must not hold back the release that repairs it. Above 128 a signal ended it (Ctrl-C): the person wants to stop.
    if [ "$status" -gt 128 ] || ! saved=$(new_backup "$before"); then die "the backup failed; nothing was upgraded"; fi
    say "The backup is complete ($saved), but Mirabase ${current:+$current }did not start again after it (above)."
    say "Going on with the upgrade, which replaces that release."
  fi
  unpack_release
  if [ -f "$dir/.env" ]; then cp "$dir/.env" "$staging/.env"; fi
  previous="$dir.previous-${current:-unknown}"
  if [ -e "$previous" ]; then previous="$previous.$$"; fi
  mv "$dir" "$previous"
  mv "$staging" "$dir"
  trap - EXIT HUP INT TERM
  use_published_image
  say "The previous files, with the backup in their backup/ directory, are in $previous; the data stays in Docker's volumes"
}

main() {
  for arg in "$@"; do
    case "$arg" in
      -h | --help)
        usage
        exit 0
        ;;
      *)
        printf 'unknown option: %s\n' "$arg" >&2
        usage >&2
        exit 2
        ;;
    esac
  done
  check_prerequisites
  dir=${MIRABASE_DIR:-mirabase}
  version=${MIRABASE_VERSION:-}
  build=
  if [ -n "$version" ]; then
    printf '%s\n' "$version" | grep -Eq '^[0-9]+\.[0-9]+\.[0-9]+(-rc\.[0-9]+)?$' \
      || die "MIRABASE_VERSION must look like 0.11.0, not '$version'"
  fi

  prefetch_pid=
  check_port
  if [ -f "$dir/$COMPOSE_FILE" ]; then
    current=$(cat "$dir/.mirabase-version" 2>/dev/null || true)
    if [ -z "$version" ] || [ "$version" = "$current" ]; then
      pinned=${MIRABASE_IMAGE:-$(dotenv_value MIRABASE_IMAGE)}
      if [ -n "$current" ] && other_engine "$pinned" "$current"; then
        say "The files of Mirabase $current are already in $dir; starting them with the engine image $pinned,"
        say "which MIRABASE_IMAGE names (in $dir/.env or this shell). To run the engine of $current instead, make a backup"
        say "(./scripts/self-host.sh backup --starter in $dir), change it to the line below, and run this again:"
        say ""
        say "  $(engine_line "$pinned" "$current")"
        say ""
      else
        say "Mirabase ${current:+$current }is already in $dir; starting it"
      fi
    else
      check_downgrade
      check_one_machine_stack
      check_pinned_engine
      check_disk
      upgrade
    fi
  else
    if [ -e "$dir" ] && [ -n "$(ls -A "$dir" 2>/dev/null)" ]; then
      die "$dir exists and is not a Mirabase install; set MIRABASE_DIR to another directory"
    fi
    check_disk
    if [ -z "$version" ] && [ -z "${MIRABASE_SOURCE:-}" ]; then
      version=$(latest_version) \
        || die "cannot find the latest release of github.com/$REPO. Set MIRABASE_VERSION to a release such as 0.11.0, or clone the repository and start the starter from the clone (README.md, Quickstart)"
    fi
    unpack_release
    rmdir "$dir" 2>/dev/null || true
    mv "$staging" "$dir"
    trap - EXIT HUP INT TERM
    use_published_image
  fi

  keep_port
  warn_blocked_port
  if [ -n "$prefetch_pid" ]; then wait "$prefetch_pid" 2>/dev/null || true; fi
  say "Starting the starter. The first start downloads the embedding model (610 MiB) once; to watch the download, run"
  say "'docker compose -f $COMPOSE_FILE logs -f embed-model' in $dir from another terminal. When it has to build the"
  say "engine image it takes about 6 to 15 minutes, depending on the machine and the network. Later starts take seconds."
  if ! (cd "$dir" && docker compose -f "$COMPOSE_FILE" up -d --wait ${build:+"$build"} </dev/null); then
    say "" >&2
    say "The starter did not become healthy. Checking what is wrong (./scripts/self-host.sh doctor --starter):" >&2
    say "" >&2
    if command -v bash >/dev/null 2>&1 && [ -f "$dir/scripts/self-host.sh" ]; then
      # Another starter may run on this machine: name this one, unless COMPOSE_PROJECT_NAME already does.
      named=mirabase-quickstart
      if [ -n "${COMPOSE_PROJECT_NAME:-}" ] || grep -Eq '^[[:space:]]*COMPOSE_PROJECT_NAME[[:space:]]*=' "$dir/.env" 2>/dev/null; then named=; fi
      (cd "$dir" && bash scripts/self-host.sh doctor --starter ${named:+-p "$named"} </dev/null) >&2 || true
    fi
    say "" >&2
    say "Fix what is marked FAIL, then run the installer again: it starts what is there and downloads nothing twice." >&2
    say "The logs: cd $dir && docker compose -f $COMPOSE_FILE logs engine embed-model" >&2
    say "docs/troubleshooting.md in that directory lists the usual causes." >&2
    say "Still stuck? Report it, without keys or personal data: https://github.com/$REPO/issues/new?template=bug_report.yml" >&2
    exit 1
  fi

  say ""
  say "Mirabase is running on 127.0.0.1 (the starter: keep it on this machine; not for real data)."
  choose_models
  offer_skills
  say ""
  say "Next, in this shell:"
  say ""
  say "  cd $dir"
  say "  eval \"\$(docker compose -f $COMPOSE_FILE exec -T engine node dist/starter/main.js env)\""
  say "  docker compose -f $COMPOSE_FILE exec engine node dist/starter/main.js demo"
  say "  ./scripts/setup-models.sh   # connect a real model: export a provider key or run Ollama first"
  say ""
  say "The eval line loads MIRABASE_API_URL and the root key into your shell; the last line writes, edits and searches"
  say "a file. README.md there shows how to use the SDKs."
  next_steps
  if [ "$models" != chosen ]; then
    say ""
    say "No model answers or extracts memories yet: files, versions, search and context packs work without one. Choose"
    say "one before you import your own files (a provider key in your shell, or Ollama on this machine):"
    say ""
    say "  ./scripts/setup-models.sh"
  fi
  skills_summary
}

next_steps() {
  # The console and an agent of its own: `scripts/self-host.sh console` and `agent`, in releases that have them.
  grep -q '^  agent) agent ;;' "$dir/scripts/self-host.sh" 2>/dev/null || return 0
  say ""
  say "Connect an agent with its own key, limited to one Space (the key is kept in ~/.config/mirabase/, never printed),"
  say "and add it to your MCP client with the lines this prints:"
  say ""
  say "  ./scripts/self-host.sh agent --starter              # --read-only, --space ext:<repository>, --name <agent>"
  say ""
  say "Open the console (files, memories, the context an agent receives, agents, Spaces and keys) in your browser:"
  say ""
  say "  ./scripts/self-host.sh console --starter"
  if ! command -v mirabase >/dev/null 2>&1; then
    say ""
    say "The console is served by the mirabase CLI: 'brew tap mirabase/tap && brew trust --tap mirabase/tap && brew install mirabase/tap/mirabase' or 'npm install -g @mirabase/cli'."
  fi
}

warn_blocked_port() {
  # The port the starter publishes: MIRABASE_PORT in this shell, else in the install's `.env`, else 4010. A port on
  # fetch's list of refused ports works with curl and fails in browsers and Node.js (scripts/lib/fetch-ports.sh).
  port=${MIRABASE_PORT:-}
  if [ -z "$port" ] && [ -f "$dir/.env" ]; then
    port=$(sed -n 's/^[[:space:]]*MIRABASE_PORT[[:space:]]*=[[:space:]]*//p' "$dir/.env" | tail -n 1 | tr -d "\"'\r")
  fi
  [ -n "$port" ] && [ -f "$dir/scripts/lib/fetch-ports.sh" ] || return 0
  # shellcheck source=lib/fetch-ports.sh
  . "$dir/scripts/lib/fetch-ports.sh"
  if fetch_blocked_port "$port"; then say "Warning: $(fetch_blocked_port_advice "$port" MIRABASE_PORT)"; fi
}

choose_models() {
  # Sets `models` to `chosen` when the settings name an answer model. Asks only with a terminal to ask on: piped into
  # `sh`, this script's own input is the pipe, so the question is read from the terminal itself.
  models=none
  if grep -Eq '^[[:space:]]*LLM_BASE_URL=.' "$dir/.env" 2>/dev/null; then
    models=chosen
    return 0
  fi
  [ "${MIRABASE_SETUP_MODELS:-}" != no ] || return 0
  [ -t 1 ] && [ -r /dev/tty ] && command -v bash >/dev/null 2>&1 || return 0
  say ""
  say "Which model should answer and extract memories? (scripts/setup-models.sh; run it again any time to change it)"
  say ""
  # A refusal or a failed check is not a failed install: the starter runs, and the command can be run again.
  (cd "$dir" && bash scripts/setup-models.sh --stack starter </dev/tty) || true
  if grep -Eq '^[[:space:]]*LLM_BASE_URL=.' "$dir/.env" 2>/dev/null; then models=chosen; fi
}

ask_yes() {
  # ask_yes QUESTION [yes]: read the answer from the terminal (piped into `sh`, this script's own input is the pipe).
  # An answer that starts with y or Y is a yes, one that starts with n or N a no. An empty answer is a no, or a yes
  # when the second argument is `yes`; anything else is a no.
  if [ "${2:-}" = yes ]; then printf '%s [Y/n] ' "$1"; else printf '%s [y/N] ' "$1"; fi
  answer=
  read -r answer </dev/tty || answer=
  case "$answer" in
    [yY]*) return 0 ;;
    '') [ "${2:-}" = yes ] ;;
    *) return 1 ;;
  esac
}

offer_skills() {
  # Sets `skills` to `installed` (the plugin is in Claude Code), `commands` (nothing was changed; the summary prints
  # the commands) or `silent` (MIRABASE_INSTALL_SKILLS=no). A client's configuration is changed only after a yes: an
  # answer typed at the terminal, or MIRABASE_INSTALL_SKILLS=yes in the command that started this script.
  skills=commands
  agent_env="$HOME/.config/mirabase/agent.env"
  agent_key=none
  agent_access=editor
  case "${MIRABASE_INSTALL_SKILLS:-}" in
    no)
      skills=silent
      return 0
      ;;
    yes) command -v claude >/dev/null 2>&1 || return 0 ;;
    *)
      command -v claude >/dev/null 2>&1 || return 0
      [ -t 1 ] && [ -r /dev/tty ] || return 0
      say ""
      say "Claude Code is installed. The Mirabase plugin (github.com/$SKILLS_REPO) gives it the MCP tools, eleven skills"
      say "that say what to store and when, and hooks that run at every session start and save each conversation to this"
      say "Mirabase, so that memories can be distilled from it. Installing it changes Claude Code's plugin configuration."
      ask_yes "Install the plugin for Claude Code?" yes || return 0
      # Text in saved web pages and other people's files can try to steer an agent; a key that only reads cannot
      # change, delete or save anything (docs/mcp.md). The hooks need a key that writes, so they are turned off with it.
      if ask_yes "Should the agent only read? (No conversations are saved then.)"; then agent_access=viewer; fi
      ;;
  esac
  # A failure here is not a failed install: the starter runs, and the summary prints the commands to run by hand.
  if claude plugin marketplace add "$SKILLS_REPO" </dev/null && claude plugin install "$SKILLS_PLUGIN" </dev/null; then
    skills=installed
  else
    say "The plugin could not be installed; the commands are printed below."
    return 0
  fi
  if [ -f "$agent_env" ]; then
    agent_key=kept
  elif issue_agent_key; then
    agent_key=issued
  fi
}

issue_agent_key() {
  # The agent's own key for the default Space, written to $agent_env (mode 600) and never printed. The same requests
  # as docs/mcp.md, "Give the agent its own key": an agent principal, a key limited to the Space, a membership. It
  # runs in a subshell, so the root key it loads does not stay in this script's variables. Needs jq to read the
  # answers; without it, or when a request fails, it returns 1 and the summary points at docs/mcp.md.
  command -v jq >/dev/null 2>&1 || return 1
  (
    eval "$(cd "$dir" && docker compose -f "$COMPOSE_FILE" exec -T engine node dist/starter/main.js env 2>/dev/null </dev/null)"
    [ -n "${MIRABASE_API_URL:-}" ] && [ -n "${MIRABASE_API_KEY:-}" ] || exit 1
    # The root key goes to curl on standard input, not on its command line, where other users of the machine could read
    # it (as in scripts/self-host.sh).
    api() { printf 'header = "Authorization: Bearer %s"\n' "$MIRABASE_API_KEY" | curl -fsS --noproxy '*' --config - "$@"; }
    json="Content-Type: application/json"
    if [ "$agent_access" = viewer ]; then
      caps='["knowledge:read"]'
      member='{"role": "viewer"}'
    else
      # memory:confirm: the memories distilled from saved conversations take effect without a separate review.
      caps='["knowledge:read", "knowledge:write", "memory:confirm"]'
      member='{"role": "editor", "write_mode": "direct"}'
    fi
    space_id=$(api "$MIRABASE_API_URL/v2/spaces/default" | jq -er .id) || exit 1
    agent_id=$(api -X POST "$MIRABASE_API_URL/v2/principals" -H "$json" \
      -d '{"kind": "agent", "grant_capabilities": '"$caps"'}' | jq -er .id) || exit 1
    token=$(api -X POST "$MIRABASE_API_URL/v2/api-keys" -H "$json" \
      -d '{"actor_id": "'"$agent_id"'", "name": "claude-code", "grant_capabilities": '"$caps"', "allowed_space_ids": ["'"$space_id"'"]}' \
      | jq -er .token) || exit 1
    api -X PUT "$MIRABASE_API_URL/v2/spaces/$space_id/members/$agent_id" -H "$json" -d "$member" >/dev/null || exit 1
    mkdir -p "$(dirname "$agent_env")" || exit 1
    umask 077
    {
      printf "export MIRABASE_API_URL='%s'\n" "$MIRABASE_API_URL"
      printf "export AGENT_KEY='%s'\n" "$token"
      if [ "$agent_access" = viewer ]; then printf 'export MIRABASE_CAPTURE=off\n'; fi
    } >"$agent_env" || exit 1
  )
}

skills_summary() {
  # What was done about the skills and what is left to the person. Nothing here prints a key.
  case "$skills" in
    silent) return 0 ;;
    commands)
      say ""
      say "The skills for your coding agent (github.com/$SKILLS_REPO) are not installed. For Claude Code:"
      say ""
      say "  claude plugin marketplace add $SKILLS_REPO"
      say "  claude plugin install $SKILLS_PLUGIN"
      say ""
      say "The plugin needs a key of the agent's own, never the root key: docs/mcp.md in $dir has the commands, and the"
      say "steps for Codex and other clients."
      return 0
      ;;
  esac
  say ""
  say "The Mirabase plugin is installed in Claude Code. It brings its own MCP entry: if you added Mirabase before with"
  say "'claude mcp add', remove that entry ('claude mcp remove mirabase'), or every tool is listed twice."
  case "$agent_key" in
    issued) say "The agent's own key for the default Space is in $agent_env (readable only by you)." ;;
    kept) say "$agent_env was already there and was kept. If its key is from another server, delete the file and run this again." ;;
    none)
      say "No key was issued for the agent (that needs jq and a running starter). Issue one as docs/mcp.md in $dir"
      say "describes (\"Give the agent its own key\", then \"Keep, revoke and replace the key\"), then start Claude Code:"
      ;;
  esac
  if [ "$agent_key" != none ]; then say "Start Claude Code with that key, from a new shell, every time:"; fi
  say ""
  say "  . $agent_env && MIRABASE_API_KEY=\"\$AGENT_KEY\" claude"
  say ""
  if [ "$agent_key" = issued ] && [ "$agent_access" = viewer ]; then
    say "The key only reads, so the file also sets MIRABASE_CAPTURE=off: conversations are not saved."
  elif [ "$agent_key" = issued ]; then
    say "The plugin saves the text of each conversation to this Mirabase; MIRABASE_CAPTURE=off in that line turns it off."
  fi
}

main "$@"
