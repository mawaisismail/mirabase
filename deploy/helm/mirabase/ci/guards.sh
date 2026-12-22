#!/usr/bin/env bash
# Every value the chart refuses is refused with the message that names the setting to fix.
# `helm template` alone is enough: no cluster, no account.
set -euo pipefail

chart=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
values="$chart/ci/test-values.yaml"
minimal="$chart/values-minimal.yaml"

expect_failure() {
  local label=$1 message=$2
  shift 2
  local output
  if output=$(helm template mirabase "$chart" "$@" 2>&1); then
    echo "$label: rendered, but the chart should have refused it" >&2
    exit 1
  fi
  if ! grep -F -- "$message" <<<"$output" >/dev/null; then
    echo "$label: refused without the expected message: $message" >&2
    printf '%s\n' "$output" >&2
    exit 1
  fi
}

expect_render() {
  local label=$1 needle=$2
  shift 2
  local output
  if ! output=$(helm template mirabase "$chart" "$@" 2>&1); then
    echo "$label: did not render" >&2
    printf '%s\n' "$output" >&2
    exit 1
  fi
  if ! grep -F -- "$needle" <<<"$output" >/dev/null; then
    echo "$label: rendered without $needle" >&2
    exit 1
  fi
}

expect_failure "ingress without a host" "ingress.host is required" \
  -f "$values" --set ingress.host=
expect_failure "ingress without TLS" "ingress.tls is required" \
  -f "$values" --set ingress.tls=null
expect_failure "runtime Secret without values or an existing Secret" \
  "set secret.existingSecret to a Secret you manage, or secret.values" \
  -f "$values" --set secret.values=null --set secret.existingSecret=
expect_failure "migration Secret without values or an existing Secret" \
  "set migrationSecret.existingSecret to a Secret you manage, or migrationSecret.values" \
  -f "$values" --set migrationSecret.values=null
expect_failure "PodMonitor without a scrape peer" \
  "metrics.scrapeFrom" \
  -f "$values" --set metrics.podMonitor.enabled=true
expect_failure "local object store without publicBaseUrl" \
  "publicBaseUrl is required" \
  -f "$values" -f "$minimal" --set publicBaseUrl=
expect_failure "local object store without a persistent volume" \
  "storage.persistence.enabled is required" \
  -f "$values" -f "$minimal" --set storage.persistence.enabled=false
expect_failure "bundled embeddings with another embedding mode" \
  "embeddings.enabled runs the bundled embedding model" \
  -f "$values" --set embeddings.enabled=true --set config.MIRABASE_EMBEDDING=openai
expect_failure "unknown rolling-upgrade mode" \
  "migrations.upgradeMode must be rolling or stopped" \
  -f "$values" --is-upgrade --set migrations.upgradeMode=unexpected
expect_failure "plan-only migration during an upgrade" \
  "reserve MIRABASE_MIGRATION_PLAN_ONLY for a separate migration preview" \
  -f "$values" -s templates/migrate-job.yaml --is-upgrade \
  --set 'extraEnv[0].name=MIRABASE_MIGRATION_PLAN_ONLY,extraEnv[0].value=1'
for owner_key in MIRABASE_MIGRATION_DATABASE_URL MIRABASE_DEVELOPER_BOOTSTRAP_DATABASE_URL; do
  expect_failure "owner connection string $owner_key in the runtime Secret" \
    "$owner_key is an owner connection string" \
    -f "$values" --set "secret.values.$owner_key=postgres://x"
done

expect_render "TLS terminated in front of the ingress" "kind: Ingress" \
  -f "$values" --set ingress.tls=null --set ingress.allowHttp=true
expect_render "PodMonitor with one scrape peer" "kind: PodMonitor" \
  -f "$values" --set metrics.podMonitor.enabled=true \
  --set-json 'metrics.scrapeFrom=[{"namespaceSelector":{"matchLabels":{"kubernetes.io/metadata.name":"monitoring"}}}]'

echo "helm guard messages passed"
