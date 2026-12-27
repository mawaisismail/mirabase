#!/usr/bin/env bash
# Runs a `docker pull` or `docker compose pull`, and again when a registry does not answer: Docker Hub returns 502 for a
# minute now and then. CI pulls its images with this before it starts them, so a failed start or test is never repeated.
# An image that does not exist or may not be read, or a wrong Compose file, fails at once.
#
#   scripts/lib/retry-pull.sh docker compose -f <file> pull --quiet
set -euo pipefail
permanent='manifest unknown|not found|does not exist|denied|unauthorized|invalid reference|no such (service|file)|yaml|validating'
log=$(mktemp)
trap 'rm -f "$log"' EXIT
for wait in 15 30 60 ''; do
  status=0
  "$@" >"$log" 2>&1 || status=$?
  cat "$log"
  [ "$status" -ne 0 ] || exit 0
  if [ -z "$wait" ] || grep -Eiq "$permanent" "$log"; then break; fi
  echo "The pull failed; trying again in $wait seconds." >&2
  sleep "$wait"
done
exit "$status"
