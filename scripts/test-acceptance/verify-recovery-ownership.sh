#!/usr/bin/env bash
# Test Acceptance Recovery, Rounds 3-5 (2026-12-03, R868-5/8/10/11) — the shared verification
# entry point for EVERY operation that might restore the shared Test slot to the baseline:
# PR-close cleanup (cleanup.sh, R868-10) and manual recovery (the acceptance-manual-recovery
# workflow job, R868-11). Both callers run this exact script rather than each encoding their own
# ownership rule — see recovery-decision.mjs's own comment for the full architectural rationale.
#
# Concurrency alone (the `test-slot` group) only proves no OTHER run is executing AT THE SAME
# INSTANT — it does not prove the calling operation, acted on at some later point (a human
# triggering recovery, or GitHub's own `closed` event firing for a PR that's no longer the current
# owner), still targets the attempt that actually owns the slot BY THEN.
#
# Pure I/O glue: gathers the real inputs — a RICH ownership-read result that distinguishes WHY a
# trustworthy record could not be read (get-diagnostic, not plain get), Vercel's own recorded
# commit SHA + git ref for whatever test.matchboard.football currently aliases to
# (get_deployment_meta), and the caller's own requested identity — and hands all three to the pure
# decision function in recovery-decision.mjs.
#
# Usage: verify-recovery-ownership.sh
# Required env: PR_NUMBER, GH_TOKEN, GITHUB_REPOSITORY, VERCEL_TOKEN, VERCEL_ORG_ID,
#               VERCEL_PROJECT_ID
# Optional env: WORKFLOW_RUN_ID, WORKFLOW_RUN_ATTEMPT — when BOTH are left unset (PR-close
#   cleanup, R868-10: the `closed` event is PR-scoped, not attempt-scoped, so only the PR number
#   is ever known), the decision only requires the PR number to match. When WORKFLOW_RUN_ID is
#   set (manual recovery, R868-11), the decision ALSO requires the recorded owner's own run
#   identity to match the exact requested attempt — same PR, a different run is still refused.
# Exit codes (deliberately distinct, matching recovery-decision.mjs's DECISION enum):
#   0 - PROCEED  — safe to actually restore the baseline.
#   1 - UNKNOWN  — uncertain state, manual investigation required — never proceed, never delete a
#                  Neon branch that might still be referenced.
#   2 - STALE    — a different PR, or a different attempt of the same PR, owns the slot — never
#                  proceed, but this is not itself an error requiring investigation.
#   3 - NO_OP    — Test already verifiably serves the baseline — nothing needs to change; the
#                  caller should skip the restore call entirely, not treat this as authorization
#                  to mutate anything.
#
# Round 6 (2026-12-03, R868-13/15) — stdout now carries THREE lines, not one, since this script's
# single ownership+environment read is reused to answer two further, deliberately separate
# questions rather than making each caller re-fetch the same evidence:
#   line 1: the restore decision above (also encoded in the exit code, for existing callers that
#           only ever checked that).
#   line 2: the Neon-branch-deletion decision (SAFE_TO_DELETE | IN_USE | UNKNOWN,
#           recovery-decision.mjs's decideNeonBranchDeletion) — consulted by cleanup.sh in
#           addition to, never instead of, line 1; see that script's own comment for why STALE
#           alone never authorizes a branch deletion.
#   line 3: "true"/"false" — whether the recorded owner names the SAME PR as requested but a
#           DIFFERENT (or unconfirmable) attempt (recovery-decision.mjs's
#           isSamePrDifferentAttempt) — consulted by the manual-recovery workflow before it
#           touches that PR's single authoritative status comment; see test-acceptance.yml's own
#           comment for why this matters.
# A caller that only ever reads the exit code (or only line 1) continues to behave exactly as
# before — these two additions are purely additive.

set -uo pipefail

: "${PR_NUMBER:?PR_NUMBER is required}"
: "${GH_TOKEN:?GH_TOKEN is required}"
: "${GITHUB_REPOSITORY:?GITHUB_REPOSITORY is required}"

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" &> /dev/null && pwd)"
# shellcheck source=./vercel-api.sh
source "$SCRIPT_DIR/vercel-api.sh"

OWNERSHIP_RESULT_JSON="$(node "$SCRIPT_DIR/ownership-cli.mjs" get-diagnostic)" || {
  echo "verify-recovery-ownership.sh: could not even determine WHY the Test-slot ownership record is unreadable — treating as unknown/uncertain. Manual investigation required." >&2
  echo "UNKNOWN"
  exit 1
}
if [ -z "$OWNERSHIP_RESULT_JSON" ]; then
  OWNERSHIP_RESULT_JSON='{"outcome":"api_unavailable"}'
fi

# get_deployment_meta's REST endpoint also accepts a bare alias hostname as idOrUrl, not only a
# deployment URL/id — so this resolves "whatever test.matchboard.football currently points to"
# with the same underlying call deploy.sh already uses for its own R868-3 verification, no new
# Vercel API surface needed. Best-effort: a transient failure here must not itself block a
# legitimate restore (handled below by only using it when it successfully resolved).
ALIAS_META_JSON="$(get_deployment_meta "test.matchboard.football" 2>/dev/null || true)"
if [ -n "$ALIAS_META_JSON" ]; then
  ALIAS_INFO_JSON="$(echo "$ALIAS_META_JSON" | jq -c '{commitSha: .commitSha, commitRef: .commitRef, resolved: true}')"
else
  ALIAS_INFO_JSON='{"commitSha":null,"commitRef":null,"resolved":false}'
fi

REQUESTED_JSON="$(jq -nc \
  --arg pr "$PR_NUMBER" --arg run "${WORKFLOW_RUN_ID:-}" --arg attempt "${WORKFLOW_RUN_ATTEMPT:-}" \
  '{prNumber: $pr, workflowRunId: (if $run == "" then null else $run end), workflowRunAttempt: (if $attempt == "" then null else $attempt end)}')"

node "$SCRIPT_DIR/recovery-decision.mjs" "$REQUESTED_JSON" "$OWNERSHIP_RESULT_JSON" "$ALIAS_INFO_JSON"
