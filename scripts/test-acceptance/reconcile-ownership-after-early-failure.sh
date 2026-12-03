#!/usr/bin/env bash
# Test Acceptance Recovery, Round 6 (2026-12-03, R868-14) — the lightweight recovery action for a
# deploy.sh failure that happened BEFORE any shared Vercel/Neon resource (the test.matchboard.football
# alias, or the shared DATABASE_URL/DIRECT_URL env vars) was ever mutated. Called only by
# handle-acceptance-failure.sh, only when MUTATION_PHASE is BEFORE_SHARED_MUTATION or
# TRANSITION_CLAIMED — see that script's and deploy.sh's own comments for the full state machine
# and why those two phases specifically never require touching the shared alias/env vars at all.
#
# The ONLY thing this failed attempt could have left behind is a stray Test-slot OWNERSHIP RECORD
# (deploy.sh's own Phase 1 "transitioning" claim) — never a shared Vercel/Neon mutation, by
# construction of deploy.sh's own phase ordering. This script's job is therefore narrow: restore
# the ownership record to accurately describe reality, without touching the alias or env vars at
# all (there is nothing to restore there — they were never changed).
#
# "Accurately describe reality" deliberately does NOT mean "trust PREVIOUS_OWNERSHIP_JSON blindly
# and write it back" — deploy.sh's own Phase 1 write may have landed despite being reported as a
# failure (a command can perform a remote mutation and still return a non-zero exit, e.g. on a
# response timeout), so this script independently verifies, via Vercel's own non-sensitive
# deployment metadata for the alias (never a database connection string — no credentials are read
# or exposed here), that the PREVIOUS owner's claimed deployment is what Test still actually
# serves before writing anything back. If that cannot be confirmed, this reports an explicit
# recovery-required condition rather than guessing — "never silently replace uncertainty with a
# released ownership record."
#
# Required env: PR_NUMBER, GH_TOKEN, GITHUB_REPOSITORY, VERCEL_TOKEN, VERCEL_ORG_ID,
#               VERCEL_PROJECT_ID
# Optional env: PREVIOUS_OWNERSHIP_JSON — the ownership record deploy.sh captured BEFORE its own
#   Phase 1 claim (the genuinely previous owner, if any). Absent only if this script is invoked
#   outside deploy.sh's own trap (which should not happen in practice) — treated as "cannot verify
#   anything," never as "nobody owned it."

set -uo pipefail

: "${PR_NUMBER:?PR_NUMBER is required}"
: "${GH_TOKEN:?GH_TOKEN is required}"
: "${GITHUB_REPOSITORY:?GITHUB_REPOSITORY is required}"

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" &> /dev/null && pwd)"
# shellcheck source=./vercel-api.sh
source "$SCRIPT_DIR/vercel-api.sh"

if [ -z "${PREVIOUS_OWNERSHIP_JSON:-}" ]; then
  echo "reconcile-ownership-after-early-failure.sh: no previous-ownership snapshot was provided — cannot verify what, if anything, this attempt displaced. Manual investigation required." >&2
  "$SCRIPT_DIR/post-status-comment.sh" RESTORE_FAILED \
    "This deployment failed before touching any shared Vercel/Neon resource, but the previous Test-slot owner's state was not captured — manual investigation required to confirm nothing was affected." || true
  exit 1
fi

PREV_OWNER_PR="$(echo "$PREVIOUS_OWNERSHIP_JSON" | jq -r '.prNumber // empty')"

if [ -z "$PREV_OWNER_PR" ]; then
  # Nobody owned the slot before this failed attempt either — this attempt's own Phase 1 claim
  # (if it landed at all) is the only thing that could be stale; reconcile it to released, which
  # matches what the shared environment already is (never touched by this attempt).
  echo "== No previous owner was recorded before this failed attempt — reconciling the ownership record to released (the shared environment was never touched) =="
  if node "$SCRIPT_DIR/ownership-cli.mjs" clear; then
    "$SCRIPT_DIR/post-status-comment.sh" FAILED_RESTORED \
      "This deployment failed before touching any shared Vercel/Neon resource — the Test slot was never modified; no restoration was necessary." || true
    exit 0
  fi
  echo "reconcile-ownership-after-early-failure.sh: failed to reconcile the ownership record to released." >&2
  "$SCRIPT_DIR/post-status-comment.sh" RESTORE_FAILED \
    "This deployment failed before touching any shared Vercel/Neon resource, but reconciling the (previously unowned) ownership record afterward also failed — manual investigation required." || true
  exit 1
fi

PREV_OWNER_STATUS="$(echo "$PREVIOUS_OWNERSHIP_JSON" | jq -r '.status // empty')"
PREV_OWNER_SHA="$(echo "$PREVIOUS_OWNERSHIP_JSON" | jq -r '.commitSha // empty')"

if [ "$PREV_OWNER_STATUS" != "owned" ] || [ -z "$PREV_OWNER_SHA" ]; then
  echo "reconcile-ownership-after-early-failure.sh: the previously recorded owner (PR #${PREV_OWNER_PR}) was not itself in a verified 'owned' state — cannot safely confirm what Test currently serves." >&2
  "$SCRIPT_DIR/post-status-comment.sh" RESTORE_FAILED \
    "This deployment failed before touching any shared Vercel/Neon resource, but the previously recorded Test-slot owner (PR #${PREV_OWNER_PR}) was not itself in a verified state — manual investigation required." || true
  exit 1
fi

# Independent verification, via Vercel's own non-sensitive deployment metadata for the alias —
# never a database connection string. If the alias still verifiably serves exactly what the
# previous owner's record claims, the shared environment (by construction, since every code path
# that changes the alias always changes the env vars in the same operation — see
# vercel-api.sh's own comment) is unambiguously still that owner's, regardless of whatever this
# failed attempt's own Phase 1 write did or did not do.
CURRENT_ALIAS_SHA="$(get_deployment_commit_sha "test.matchboard.football" 2>/dev/null || true)"

if [ -z "$CURRENT_ALIAS_SHA" ] || [ "$CURRENT_ALIAS_SHA" != "$PREV_OWNER_SHA" ]; then
  echo "reconcile-ownership-after-early-failure.sh: Test's current alias (commit ${CURRENT_ALIAS_SHA:-unknown}) does not verifiably match the previously recorded owner (PR #${PREV_OWNER_PR}, commit ${PREV_OWNER_SHA}) — refusing to guess." >&2
  "$SCRIPT_DIR/post-status-comment.sh" RESTORE_FAILED \
    "This deployment failed before touching any shared Vercel/Neon resource, but Test's current state no longer verifiably matches the previously recorded owner (PR #${PREV_OWNER_PR}) — manual investigation required." || true
  exit 1
fi

echo "== Test's alias still verifiably serves the previous owner (PR #${PREV_OWNER_PR}) — reconciling the ownership record only; no shared Vercel/Neon mutation is needed =="
if node "$SCRIPT_DIR/ownership-cli.mjs" set "$PREVIOUS_OWNERSHIP_JSON"; then
  "$SCRIPT_DIR/post-status-comment.sh" FAILED_RESTORED \
    "This deployment failed before touching any shared Vercel/Neon resource — the Test slot still correctly serves PR #${PREV_OWNER_PR}'s deployment; this attempt's own ownership claim was reconciled without any shared mutation." || true
  exit 0
fi

echo "reconcile-ownership-after-early-failure.sh: failed to reconcile the ownership record back to the previous owner (PR #${PREV_OWNER_PR})." >&2
"$SCRIPT_DIR/post-status-comment.sh" RESTORE_FAILED \
  "This deployment failed before touching any shared Vercel/Neon resource, and reconciling the ownership record back to the previous owner (PR #${PREV_OWNER_PR}) also failed — manual investigation required." || true
exit 1
