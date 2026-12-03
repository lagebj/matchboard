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
# Required env: everything restore-baseline-alias.sh and post-status-comment.sh each require.

set -uo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" &> /dev/null && pwd)"

echo "== Acceptance failed or was cancelled — restoring the Test slot to the main baseline =="
if "$SCRIPT_DIR/restore-baseline-alias.sh"; then
  "$SCRIPT_DIR/post-status-comment.sh" FAILED_RESTORED || true
else
  RESTORE_EXIT_CODE=$?
  echo "Baseline restore failed (exit ${RESTORE_EXIT_CODE}) — manual intervention needed." >&2
  "$SCRIPT_DIR/post-status-comment.sh" RESTORE_FAILED \
    "Automatic restore of test.matchboard.football to the main baseline failed (exit code ${RESTORE_EXIT_CODE}). Check this workflow run's logs for the specific error." || true
  exit 1
fi
