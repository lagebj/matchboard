#!/usr/bin/env bash
# Test Acceptance Recovery, Round 3 (2026-12-03, R868-5) — verifies a manually-triggered recovery
# request still owns (or nobody currently owns) the shared Test slot before anything is restored.
# Concurrency alone (the `test-slot` group) only proves no OTHER run is executing AT THE SAME
# INSTANT — it does not prove a recovery request, queued behind an interruption and acted on by a
# human at some later point, still targets the attempt that actually owns the slot BY THEN. A
# newer PR may have deployed, been accepted, and still legitimately own the slot by the time an
# old recovery request for a long-dead attempt finally runs.
#
# Pure I/O glue: gathers the two real inputs (the ownership record; Vercel's own recorded commit
# for whatever test.matchboard.football currently aliases to) and hands them to the pure decision
# function in recovery-decision.mjs (see that file's own comment, and
# __tests__/recovery-decision.test.ts for its direct unit coverage).
#
# Usage: verify-recovery-ownership.sh
# Required env: PR_NUMBER (the recovery request's target), GH_TOKEN, GITHUB_REPOSITORY,
#               VERCEL_TOKEN, VERCEL_ORG_ID, VERCEL_PROJECT_ID
# Exit codes (deliberately distinct, matching recovery-decision.mjs):
#   0 - safe to proceed (this request's PR still owns the slot, or nobody currently does)
#   1 - ownership could not be established, or disagrees with Vercel's own alias metadata —
#       manual investigation required, do not proceed
#   2 - a DIFFERENT, newer PR currently owns the slot — this request is stale/superseded, do not
#       proceed, but this is not itself an error requiring investigation

set -uo pipefail

: "${PR_NUMBER:?PR_NUMBER is required}"
: "${GH_TOKEN:?GH_TOKEN is required}"
: "${GITHUB_REPOSITORY:?GITHUB_REPOSITORY is required}"

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" &> /dev/null && pwd)"
# shellcheck source=./vercel-api.sh
source "$SCRIPT_DIR/vercel-api.sh"

OWNERSHIP_JSON="$(node "$SCRIPT_DIR/ownership-cli.mjs" get)" || {
  echo "verify-recovery-ownership.sh: could not read the Test-slot ownership record — refusing to guess. Manual investigation required." >&2
  exit 1
}
if [ -z "$OWNERSHIP_JSON" ]; then
  echo "verify-recovery-ownership.sh: the Test-slot ownership record read back empty — refusing to guess. Manual investigation required." >&2
  exit 1
fi

# get_deployment_commit_sha's REST endpoint also accepts a bare alias hostname as idOrUrl, not
# only a deployment URL/id — so this resolves "whatever test.matchboard.football currently points
# to" with the exact same helper deploy.sh already uses for its own R868-3 verification, no new
# Vercel API surface needed. Best-effort: a transient failure here must not itself block a
# legitimate recovery (handled below by only using it when it successfully resolved).
ALIAS_COMMIT_SHA="$(get_deployment_commit_sha "test.matchboard.football" 2>/dev/null || true)"

node "$SCRIPT_DIR/recovery-decision.mjs" "$PR_NUMBER" "$OWNERSHIP_JSON" "$ALIAS_COMMIT_SHA"
