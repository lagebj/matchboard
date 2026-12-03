#!/usr/bin/env bash
# Test Acceptance Recovery, Round 3/4 (2026-12-03, R868-5/R868-8) — verifies a manually-triggered
# recovery request still owns (or the Test slot is verifiably at the baseline) before anything is
# restored. Concurrency alone (the `test-slot` group) only proves no OTHER run is executing AT THE
# SAME INSTANT — it does not prove a recovery request, queued behind an interruption and acted on
# by a human at some later point, still targets the attempt that actually owns the slot BY THEN. A
# newer PR may have deployed, been accepted, and still legitimately own the slot by the time an
# old recovery request for a long-dead attempt finally runs.
#
# Pure I/O glue: gathers the two real inputs — a RICH ownership-read result that distinguishes WHY
# a trustworthy record could not be read (get-diagnostic, not plain get — R868-8), and Vercel's
# own recorded commit SHA + git ref for whatever test.matchboard.football currently aliases to
# (get_deployment_meta, not just get_deployment_commit_sha — the ref is what lets a VERIFIED
# baseline be told apart from "some PR's deployment" even with no ownership record at all) — and
# hands both to the pure decision function in recovery-decision.mjs (see that file's own comment,
# and __tests__/recovery-decision.test.ts for its direct unit coverage).
#
# Usage: verify-recovery-ownership.sh
# Required env: PR_NUMBER (the recovery request's target), GH_TOKEN, GITHUB_REPOSITORY,
#               VERCEL_TOKEN, VERCEL_ORG_ID, VERCEL_PROJECT_ID
# Exit codes (deliberately distinct, matching recovery-decision.mjs):
#   0 - safe to proceed (this request's PR still owns the slot, or the slot is verifiably at the
#       baseline)
#   1 - unknown/uncertain state — manual investigation required, do not proceed
#   2 - a DIFFERENT, newer PR currently owns the slot — this request is stale/superseded, do not
#       proceed, but this is not itself an error requiring investigation

set -uo pipefail

: "${PR_NUMBER:?PR_NUMBER is required}"
: "${GH_TOKEN:?GH_TOKEN is required}"
: "${GITHUB_REPOSITORY:?GITHUB_REPOSITORY is required}"

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" &> /dev/null && pwd)"
# shellcheck source=./vercel-api.sh
source "$SCRIPT_DIR/vercel-api.sh"

OWNERSHIP_RESULT_JSON="$(node "$SCRIPT_DIR/ownership-cli.mjs" get-diagnostic)" || {
  echo "verify-recovery-ownership.sh: could not even determine WHY the Test-slot ownership record is unreadable — treating as unknown/uncertain. Manual investigation required." >&2
  echo "unknown"
  exit 1
}
if [ -z "$OWNERSHIP_RESULT_JSON" ]; then
  OWNERSHIP_RESULT_JSON='{"outcome":"api_unavailable"}'
fi

# get_deployment_meta's REST endpoint also accepts a bare alias hostname as idOrUrl, not only a
# deployment URL/id — so this resolves "whatever test.matchboard.football currently points to"
# with the same underlying call deploy.sh already uses for its own R868-3 verification, no new
# Vercel API surface needed.
ALIAS_META_JSON="$(get_deployment_meta "test.matchboard.football" 2>/dev/null || true)"
if [ -n "$ALIAS_META_JSON" ]; then
  ALIAS_INFO_JSON="$(echo "$ALIAS_META_JSON" | jq -c '{commitSha: .commitSha, commitRef: .commitRef, resolved: true}')"
else
  ALIAS_INFO_JSON='{"commitSha":null,"commitRef":null,"resolved":false}'
fi

node "$SCRIPT_DIR/recovery-decision.mjs" "$PR_NUMBER" "$OWNERSHIP_RESULT_JSON" "$ALIAS_INFO_JSON"
