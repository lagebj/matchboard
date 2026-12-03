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
# deploy.sh now exports MUTATION_PHASE (see its own comment for the full state machine) before
# invoking this script via its trap; this script reads that signal to choose the right recovery
# action. The OTHER caller (test-acceptance.yml's catch-all workflow step) never sets
# MUTATION_PHASE, so it defaults to the historically-correct "assume full mutation happened" path
# below — correct there, because by the time that step can run, deploy.sh has already reached
# OWNERSHIP_VERIFIED.
#
# Required env: everything restore-baseline-alias.sh and post-status-comment.sh each require,
#   plus (optional) MUTATION_PHASE and PREVIOUS_OWNERSHIP_JSON — see
#   reconcile-ownership-after-early-failure.sh for what it does with them.

set -uo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" &> /dev/null && pwd)"

MUTATION_PHASE="${MUTATION_PHASE:-DEPLOYMENT_ALIASED}"

case "$MUTATION_PHASE" in
  BEFORE_SHARED_MUTATION | TRANSITION_CLAIMED)
    echo "== Failure occurred before any shared Vercel/Neon resource was mutated (phase: ${MUTATION_PHASE}) — reconciling ownership only, preserving whatever the shared Test environment already correctly served =="
    exec "$SCRIPT_DIR/reconcile-ownership-after-early-failure.sh"
    ;;
  *)
    echo "== Acceptance failed or was cancelled (phase: ${MUTATION_PHASE}) — restoring the Test slot to the main baseline =="
    if "$SCRIPT_DIR/restore-baseline-alias.sh"; then
      "$SCRIPT_DIR/post-status-comment.sh" FAILED_RESTORED || true
    else
      RESTORE_EXIT_CODE=$?
      echo "Baseline restore failed (exit ${RESTORE_EXIT_CODE}) — manual intervention needed." >&2
      "$SCRIPT_DIR/post-status-comment.sh" RESTORE_FAILED \
        "Automatic restore of test.matchboard.football to the main baseline failed (exit code ${RESTORE_EXIT_CODE}). Check this workflow run's logs for the specific error." || true
      exit 1
    fi
    ;;
esac
