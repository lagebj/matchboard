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
# Round 6 (2026-12-03, R868-13) correction: the paragraph above ("implied by any of PROCEED,
# STALE, or NO_OP") was itself wrong for STALE specifically. STALE only means "a different PR or
# attempt is RECORDED as the owner" — it does NOT prove the shared DATABASE_URL/DIRECT_URL env
# vars have actually been repointed away from THIS PR's branch yet: deploy.sh's own two-phase
# ordering writes "transitioning" BEFORE touching any shared Vercel/Neon resource, so a recorded
# owner that is still "transitioning" could still be running against an environment whose env vars
# this PR's own branch supplied a moment ago. Confirmed failure scenario: PR B records
# "transitioning", then fails before ever changing the shared env vars/alias; PR A (the PREVIOUS,
# genuinely still-referenced owner) closes; the OLD logic here saw "a different PR is recorded"
# (STALE) and deleted PR A's branch anyway — exactly backwards, since nothing had actually moved
# off of it. Fixed by treating "safe to restore the shared alias" (verify-recovery-ownership.sh's
# own decision, line 1 of its output) and "safe to delete THIS PR's isolated Neon branch" (line 2,
# recovery-decision.mjs's separate decideNeonBranchDeletion) as two independent questions — see
# that function's own comment for exactly what evidence it does and does not trust. For the
# PROCEED and NO_OP cases specifically, deletion safety is established directly from what THIS
# script itself just did/observed (a just-completed, self-verified restore; or an
# already-independently-confirmed baseline), not from the pre-restore snapshot in line 2, which
# would otherwise describe a transient "this PR still owns it" state that is about to change.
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
DECISION_OUTPUT="$(bash "$SCRIPT_DIR/verify-recovery-ownership.sh")"
DECISION_EXIT=$?
set -e

RESTORE_DECISION="$(echo "$DECISION_OUTPUT" | sed -n '1p')"
BRANCH_DECISION_PRE="$(echo "$DECISION_OUTPUT" | sed -n '2p')"

DELETE_BRANCH=false
case "$DECISION_EXIT" in
  0)
    echo "== PR #${PR_NUMBER} verifiably owns the Test slot — restoring the baseline =="
    "$SCRIPT_DIR/restore-baseline-alias.sh"
    # restore-baseline-alias.sh does not return successfully unless its OWN post-restore check
    # (ALIAS_COMMIT_SHA_AFTER) confirms the alias — and, by construction, the env vars it always
    # sets immediately beforehand — now serve the persistent baseline. That is direct, fresh
    # evidence (not the stale pre-restore snapshot in BRANCH_DECISION_PRE) that no PR's branch,
    # including this one's own, is referenced anymore.
    DELETE_BRANCH=true
    ;;
  3)
    echo "== Test slot already verifiably serves the baseline — no shared restoration needed =="
    # NO_OP itself required decideRestoreBaseline to have already confirmed the alias verifiably
    # serves the baseline right now — the same fresh evidence as above, just established by this
    # same verify-recovery-ownership.sh call instead of a restore this script just performed.
    DELETE_BRANCH=true
    ;;
  2)
    echo "== Test slot is owned by a different PR or a different, newer acceptance attempt — leaving the shared alias, environment configuration, and ownership record untouched =="
    # R868-13: STALE alone does not prove THIS PR's branch is unreferenced (see this script's own
    # header comment) — consult the independent branch-deletion decision instead of assuming.
    if [ "$BRANCH_DECISION_PRE" = "SAFE_TO_DELETE" ]; then
      echo "== PR #${PR_NUMBER}'s Neon branch is independently verified unreferenced by the shared Test environment =="
      DELETE_BRANCH=true
    else
      echo "PR #${PR_NUMBER}'s Neon branch cannot be confirmed unreferenced by the shared Test environment (branch-deletion decision: ${BRANCH_DECISION_PRE}) — leaving it in place rather than risk deleting a branch the current owner's transition may not have fully moved off of yet." >&2
      DELETE_BRANCH=false
    fi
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
