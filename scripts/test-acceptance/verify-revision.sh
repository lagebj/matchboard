#!/usr/bin/env bash
# Test Acceptance Recovery, Round 2 (2026-12-03, R868-3) — verifies a candidate revision SHA
# against the PR HEAD recorded at event time, failing closed (non-zero exit, no silent
# continuation) on any mismatch. Used twice in the pipeline, against two independently-obtained
# candidate values:
#
# 1. test-acceptance.yml, right after checkout: ACTUAL_SHA is `git rev-parse HEAD` — catches a
#    branch that moved between the triggering `labeled` event and this step's checkout (`ref:
#    github.head_ref` checks out a branch NAME, not an immutable revision).
# 2. deploy.sh, right after `vercel deploy`: ACTUAL_SHA is `get_deployment_commit_sha()` — Vercel's
#    OWN recorded metadata for the deployment that was actually just built — catches any
#    divergence between what was checked out and what Vercel's Git-integration auto-detection
#    recorded (e.g. a build triggered against a different ref than the local checkout for any
#    reason), which the first check alone cannot see.
#
# Usage: verify-revision.sh <actual-sha> <expected-sha> <label>
#   <label> appears only in the error message, to say which of the two checks above failed.

set -uo pipefail

ACTUAL_SHA="${1:-}"
EXPECTED_SHA="${2:-}"
LABEL="${3:-revision}"

if [ -z "$EXPECTED_SHA" ]; then
  echo "verify-revision.sh: no expected SHA provided — refusing to verify against nothing." >&2
  exit 1
fi

if [ -z "$ACTUAL_SHA" ]; then
  echo "verify-revision.sh: could not resolve the actual ${LABEL} — refusing to proceed with an unverified revision." >&2
  exit 1
fi

if [ "$ACTUAL_SHA" != "$EXPECTED_SHA" ]; then
  echo "${LABEL} mismatch: actual (${ACTUAL_SHA}) does not match the intended PR HEAD (${EXPECTED_SHA}). Refusing to proceed with an unverified revision." >&2
  exit 1
fi

echo "Verified: ${LABEL} (${ACTUAL_SHA}) matches the intended PR HEAD."
exit 0
