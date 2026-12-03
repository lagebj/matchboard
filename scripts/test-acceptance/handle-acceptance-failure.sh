#!/usr/bin/env bash
# Test Acceptance Recovery (2026-12-03, Remediation D) — shared failure/cancellation path for the
# acceptance pipeline. Used both by deploy.sh's own ERR trap (a failure inside that one process,
# before Functional acceptance even starts) and by test-acceptance.yml's own later catch-all
# workflow step (a failure or cancellation in a step AFTER deploy.sh already succeeded — the
# Playwright run, the Node/Playwright install steps, etc., which deploy.sh's own trap cannot see).
#
# Required cleanup always runs first and is never skipped or gated on status-reporting succeeding
# — restore-baseline-alias.sh's own exit status is what decides which status comment gets posted
# (FAILED_RESTORED vs. RESTORE_FAILED), not the other way around.
#
# Round 6 (2026-12-03, R868-14) — the full, unconditional restore-the-baseline path below is no
# longer always correct: deploy.sh can fail before it has mutated anything shared at all (its own
# Phase 1 ownership claim, before any Neon/Vercel resource is touched) — running this path anyway
# would needlessly evict whatever PREVIOUS owner's deployment was still correctly serving Test.
#
# Round 7 (2026-12-03, R868-16) — Round 6's own fix was still incomplete: deploy.sh exported
# MUTATION_PHASE, which only reaches THIS script when it is invoked as deploy.sh's own trap-spawned
# child (same process tree) — it is NOT visible when this SAME script is invoked later, by
# test-acceptance.yml's own separate workflow step. That later invocation always saw an UNSET
# MUTATION_PHASE and fell back to the full-restore default, even when deploy.sh's own trap had
# ALREADY correctly preserved a previous owner moments earlier in the SAME job — because
# `on_failure()` in deploy.sh unconditionally `exit 1`s regardless of how its own recovery went,
# the deploy STEP itself always reports `failure` to GitHub Actions, so this workflow's catch-all
# step ALWAYS runs too, every single time, for every kind of deploy.sh failure.
#
# Fixed with two small, EXPORTED-AND-$GITHUB_ENV-PERSISTED signals (deploy.sh's own comment has
# the full mechanism):
#   MUTATION_PHASE  — unchanged name/semantics from Round 6, now ALSO flushed to $GITHUB_ENV at
#     every transition, so a LATER workflow step reads the same value this process would have.
#     Absent entirely (never written at all) means deploy.sh's own step never even started
#     running (an earlier step — checkout, npm ci, the docs-only check — failed first): nothing
#     that could touch a shared Vercel/Neon resource ever executed.
#   RECOVERY_RESULT — new. Written by WHICHEVER invocation of this script (or the script it
#     delegates to) actually completes a recovery action, so a SECOND invocation (the workflow's
#     catch-all, running after deploy.sh's own trap already handled things) does not repeat a
#     now-unnecessary — and, worse, potentially CONFLICTING — recovery decision. "SUCCEEDED" means
#     a prior invocation already established the right end state (whether that meant restoring,
#     preserving, or determining nothing needed doing); its absence (or "FAILED") means no
#     invocation has yet landed on a trustworthy outcome, so this invocation should still try.
#
# Required env: GITHUB_ENV (a standard GitHub Actions built-in, always present — this script
#   writes RECOVERY_RESULT to it), plus everything restore-baseline-alias.sh and
#   post-status-comment.sh each require. Optional: MUTATION_PHASE, RECOVERY_RESULT, and
#   PREVIOUS_OWNERSHIP_JSON — see
#   reconcile-ownership-after-early-failure.sh for what it does with the last of these.

set -uo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" &> /dev/null && pwd)"

if [ "${RECOVERY_RESULT:-}" = "SUCCEEDED" ]; then
  echo "== Recovery already completed by an earlier invocation in this same job (RECOVERY_RESULT=SUCCEEDED) — skipping to avoid a duplicate, conflicting action =="
  exit 0
fi

MUTATION_PHASE="${MUTATION_PHASE:-}"

case "$MUTATION_PHASE" in
  "")
    # deploy.sh's own step never started at all (an earlier step in the job failed first) — by
    # construction, nothing shared could have been touched; deploy.sh's own FIRST executable line
    # writes BEFORE_SHARED_MUTATION before anything else, so its absence here is not ambiguous
    # with "deploy.sh ran but didn't get far."
    echo "== No deployment step ever started in this job run — no shared Vercel/Neon resource could have been touched; nothing to recover =="
    "$SCRIPT_DIR/post-status-comment.sh" FAILED_PREVIOUS_OWNER_PRESERVED \
      "A required step before deployment failed, or the run was cancelled, before deploy.sh ever started — no shared Vercel/Neon resource was touched by this attempt." || true
    echo "RECOVERY_RESULT=SUCCEEDED" >> "$GITHUB_ENV"
    exit 0
    ;;
  BEFORE_SHARED_MUTATION | TRANSITION_CLAIMED)
    echo "== Failure occurred before any shared Vercel/Neon resource was mutated (phase: ${MUTATION_PHASE}) — reconciling ownership only, preserving whatever the shared Test environment already correctly served =="
    exec "$SCRIPT_DIR/reconcile-ownership-after-early-failure.sh"
    ;;
  *)
    echo "== Acceptance failed or was cancelled (phase: ${MUTATION_PHASE}) — restoring the Test slot to the main baseline =="
    if "$SCRIPT_DIR/restore-baseline-alias.sh"; then
      "$SCRIPT_DIR/post-status-comment.sh" FAILED_RESTORED || true
      echo "RECOVERY_RESULT=SUCCEEDED" >> "$GITHUB_ENV"
    else
      RESTORE_EXIT_CODE=$?
      echo "Baseline restore failed (exit ${RESTORE_EXIT_CODE}) — manual intervention needed." >&2
      "$SCRIPT_DIR/post-status-comment.sh" RESTORE_FAILED \
        "Automatic restore of test.matchboard.football to the main baseline failed (exit code ${RESTORE_EXIT_CODE}). Check this workflow run's logs for the specific error." || true
      echo "RECOVERY_RESULT=FAILED" >> "$GITHUB_ENV"
      exit 1
    fi
    ;;
esac
