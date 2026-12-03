#!/usr/bin/env bash
# Per-PR feature acceptance cleanup: runs on every PR close (merged or not) — see
# docs/adr/0075-per-pr-feature-acceptance-pipeline.md and
# docs/adr/0153-converge-to-single-vercel-project-with-deliberate-acceptance.md.
#
# Test Acceptance Recovery, Round 5 (2026-12-03, R868-10) — this script now separates two
# genuinely different operations, per the PR #868 Round 5 brief's own distinction:
#
# - SHARED Test-slot restoration (the alias, the shared DATABASE_URL/DIRECT_URL env vars, and the
#   ownership record) — only ever safe when the CLOSING PR still verifiably owns the slot. A
#   PREVIOUS version of this script restored unconditionally on every close, trusting the
#   `test-slot` concurrency group alone to make that safe — it doesn't: concurrency only proves no
#   OTHER run executes at the exact same instant, never that the closing PR is still the current
#   owner by the time its own `closed` event's job actually runs. Confirmed failure scenario: PR A
#   deploys and passes, PR B later deploys and passes (B now owns the slot), PR A closes — A's
#   cleanup job used to restore the baseline unconditionally, destroying B's still-valid, accepted
#   deployment.
# - ISOLATED PR-resource cleanup (deleting this PR's own Neon branch) — safe whenever the shared
#   environment is verified to no longer reference it, which is implied by any of PROCEED (we just
#   restored it ourselves), STALE (a different PR/attempt owns it — pointed at THEIR branch, never
#   ours, by construction: branches are named `pr-<number>`), or NO_OP (baseline needs no PR's
#   branch at all). Only UNKNOWN withholds deletion — "might still be referenced" is exactly what
#   an unresolved ownership/alias state means.
#
# Both questions are answered by the SAME shared decision verify-recovery-ownership.sh and
# recovery-decision.mjs already provide for manual recovery (R868-5/8/11) — this script is simply
# another caller of that one ownership contract, not a separate, competing rule.
#
# Required env: PR_NUMBER, NEON_API_KEY, NEON_PROJECT_ID, VERCEL_TOKEN, VERCEL_ORG_ID,
#               VERCEL_PROJECT_ID, GH_TOKEN, GITHUB_REPOSITORY

set -euo pipefail

: "${PR_NUMBER:?PR_NUMBER is required}"
: "${NEON_API_KEY:?NEON_API_KEY is required}"
: "${NEON_PROJECT_ID:?NEON_PROJECT_ID is required}"
: "${GH_TOKEN:?GH_TOKEN is required}"
: "${GITHUB_REPOSITORY:?GITHUB_REPOSITORY is required}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BRANCH_NAME="pr-${PR_NUMBER}"

neonctl_() { neonctl "$@" --api-key "$NEON_API_KEY" --project-id "$NEON_PROJECT_ID"; }

echo "== Verifying whether PR #${PR_NUMBER} still owns the shared Test slot before touching it =="
# PR-close is intentionally PR-scoped only (WORKFLOW_RUN_ID/WORKFLOW_RUN_ATTEMPT left unset) —
# GitHub's own `closed` event carries no acceptance-attempt identity, only a PR number; the
# decision layer treats that as "does the recorded owner's PR number match," which is exactly
# R868-10's own required behaviour (a different PR owning it is enough to refuse, regardless of
# which of that PR's own runs it was).
set +e
bash "$SCRIPT_DIR/verify-recovery-ownership.sh"
DECISION_EXIT=$?
set -e

DELETE_BRANCH=false
case "$DECISION_EXIT" in
  0)
    echo "== PR #${PR_NUMBER} verifiably owns the Test slot — restoring the baseline =="
    "$SCRIPT_DIR/restore-baseline-alias.sh"
    DELETE_BRANCH=true
    ;;
  3)
    echo "== Test slot already verifiably serves the baseline — no shared restoration needed =="
    DELETE_BRANCH=true
    ;;
  2)
    echo "== Test slot is owned by a different PR or a different, newer acceptance attempt — leaving the shared alias, environment configuration, and ownership record untouched =="
    DELETE_BRANCH=true
    ;;
  1)
    echo "PR #${PR_NUMBER}'s cleanup cannot safely determine Test-slot ownership — leaving the shared Test slot untouched. The isolated Neon branch will NOT be deleted either, since the shared environment might still reference it. Manual investigation required (see docs/development/browser-acceptance-testing.md)." >&2
    DELETE_BRANCH=false
    ;;
  *)
    echo "cleanup.sh: unexpected ownership-decision exit code ${DECISION_EXIT} — treating as unresolved, leaving all shared and isolated resources untouched." >&2
    DELETE_BRANCH=false
    ;;
esac

if [ "$DELETE_BRANCH" = "true" ]; then
  echo "== Deleting Neon branch ${BRANCH_NAME} (verified unreferenced by the shared Test slot) =="
  if neonctl_ branches get "$BRANCH_NAME" -o json >/dev/null 2>&1; then
    neonctl_ branches delete "$BRANCH_NAME"
  else
    echo "Branch ${BRANCH_NAME} already absent — nothing to delete."
  fi
else
  echo "== Skipping Neon branch deletion for ${BRANCH_NAME} — ownership state is unresolved =="
fi

if [ "$DECISION_EXIT" -eq 1 ]; then
  exit 1
fi

echo "== Cleanup complete =="
