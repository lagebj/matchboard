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
# Round 7 (2026-12-03, R868-17) — the "no previous owner recorded" branch below USED to clear the
# ownership record unconditionally, trusting PREVIOUS_OWNERSHIP_JSON's "released" shape as proof
# nothing needed protecting. That trust was misplaced: as of this round, deploy.sh's own
# precondition check (see its own comment) only ever hands this script a "released" snapshot after
# INDEPENDENTLY verifying, at capture time, that Test's alias verifiably served the baseline — but
# this script is a SEPARATE, later-running process, and defends against that upstream guarantee
# ever being bypassed or going stale by re-verifying the SAME thing itself, right here, before
# clearing anything. "The previous state was a verified baseline" must be reconfirmed, not merely
# assumed from an older snapshot, before releasing a stray transition claim.
#
# Round 7 (2026-12-03, R868-18) — the success paths below USED to post FAILED_RESTORED, which
# means "Test was actually restored to the baseline." Neither success path here ever performs
# that restoration — one preserves a verified previous owner's deployment untouched, the other
# confirms Test already was the baseline and needed nothing — so both now post distinct, accurate
# statuses (FAILED_PREVIOUS_OWNER_PRESERVED / FAILED_ALREADY_BASELINE) that never claim an action
# that did not happen.
#
# Round 7 (2026-12-03, R868-16) — every exit point now also writes RECOVERY_RESULT to $GITHUB_ENV
# (SUCCEEDED on either success path, FAILED on every failure path) — see
# handle-acceptance-failure.sh's own comment for why a LATER invocation (the workflow's catch-all
# step, run after deploy.sh's own trap already called this script once) needs this signal to avoid
# repeating a now-unnecessary, or potentially conflicting, recovery decision.
#
# Required env: PR_NUMBER, GH_TOKEN, GITHUB_REPOSITORY, VERCEL_TOKEN, VERCEL_ORG_ID,
#               VERCEL_PROJECT_ID, GITHUB_ENV (a standard GitHub Actions built-in, always present)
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

# get_deployment_meta's own commitRef field — "HEAD" marks a verified baseline deploy (see
# vercel-api.sh's own comment on resolve_test_baseline_deployment_url). Shared by both the
# "no previous owner" verification below and nothing else in this file — kept as a tiny local
# helper rather than a new vercel-api.sh export, since it is only ever one field of a call that
# function already makes.
current_alias_is_verified_baseline() {
  local meta_json
  meta_json="$(get_deployment_meta "test.matchboard.football" 2>/dev/null || true)"
  [ -n "$meta_json" ] && [ "$(echo "$meta_json" | jq -r '.commitRef // empty' 2>/dev/null || true)" = "HEAD" ]
}

if [ -z "${PREVIOUS_OWNERSHIP_JSON:-}" ]; then
  echo "reconcile-ownership-after-early-failure.sh: no previous-ownership snapshot was provided — cannot verify what, if anything, this attempt displaced. Manual investigation required." >&2
  "$SCRIPT_DIR/post-status-comment.sh" RESTORE_FAILED \
    "This deployment failed before touching any shared Vercel/Neon resource, but the previous Test-slot owner's state was not captured — manual investigation required to confirm nothing was affected." || true
  echo "RECOVERY_RESULT=FAILED" >> "$GITHUB_ENV"
  exit 1
fi

PREV_OWNER_PR="$(echo "$PREVIOUS_OWNERSHIP_JSON" | jq -r '.prNumber // empty')"

if [ -z "$PREV_OWNER_PR" ]; then
  # Nobody owned the slot before this failed attempt either — this attempt's own Phase 1 claim
  # (if it landed at all) is the only thing that could be stale. R868-17: re-verify, right now,
  # that Test's alias ACTUALLY serves the baseline before trusting that — the "released" snapshot
  # alone is not re-confirmed proof, only deploy.sh's own capture-time verification was.
  if ! current_alias_is_verified_baseline; then
    echo "reconcile-ownership-after-early-failure.sh: no previous owner was recorded, but Test's current alias does not (or no longer) verifiably serve the baseline — refusing to clear the ownership record; the 'no previous owner' snapshot may itself be stale. Manual investigation required." >&2
    "$SCRIPT_DIR/post-status-comment.sh" RESTORE_FAILED \
      "This deployment failed before touching any shared Vercel/Neon resource, but the 'no previous owner' signal could not be re-confirmed against Test's current state — manual investigation required." || true
    echo "RECOVERY_RESULT=FAILED" >> "$GITHUB_ENV"
    exit 1
  fi
  echo "== No previous owner was recorded before this failed attempt, and Test's current alias re-confirms it already serves the baseline — reconciling the ownership record to released (the shared environment was never touched) =="
  if node "$SCRIPT_DIR/ownership-cli.mjs" clear; then
    "$SCRIPT_DIR/post-status-comment.sh" FAILED_ALREADY_BASELINE \
      "This deployment failed before touching any shared Vercel/Neon resource — Test already verifiably served the main baseline; no restoration was necessary." || true
    echo "RECOVERY_RESULT=SUCCEEDED" >> "$GITHUB_ENV"
    exit 0
  fi
  echo "reconcile-ownership-after-early-failure.sh: failed to reconcile the ownership record to released." >&2
  "$SCRIPT_DIR/post-status-comment.sh" RESTORE_FAILED \
    "This deployment failed before touching any shared Vercel/Neon resource, but reconciling the (previously unowned) ownership record afterward also failed — manual investigation required." || true
  echo "RECOVERY_RESULT=FAILED" >> "$GITHUB_ENV"
  exit 1
fi

PREV_OWNER_STATUS="$(echo "$PREVIOUS_OWNERSHIP_JSON" | jq -r '.status // empty')"
PREV_OWNER_SHA="$(echo "$PREVIOUS_OWNERSHIP_JSON" | jq -r '.commitSha // empty')"

if [ "$PREV_OWNER_STATUS" != "owned" ] || [ -z "$PREV_OWNER_SHA" ]; then
  echo "reconcile-ownership-after-early-failure.sh: the previously recorded owner (PR #${PREV_OWNER_PR}) was not itself in a verified 'owned' state — cannot safely confirm what Test currently serves." >&2
  "$SCRIPT_DIR/post-status-comment.sh" RESTORE_FAILED \
    "This deployment failed before touching any shared Vercel/Neon resource, but the previously recorded Test-slot owner (PR #${PREV_OWNER_PR}) was not itself in a verified state — manual investigation required." || true
  echo "RECOVERY_RESULT=FAILED" >> "$GITHUB_ENV"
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
  echo "RECOVERY_RESULT=FAILED" >> "$GITHUB_ENV"
  exit 1
fi

echo "== Test's alias still verifiably serves the previous owner (PR #${PREV_OWNER_PR}) — reconciling the ownership record only; no shared Vercel/Neon mutation is needed =="
if node "$SCRIPT_DIR/ownership-cli.mjs" set "$PREVIOUS_OWNERSHIP_JSON"; then
  "$SCRIPT_DIR/post-status-comment.sh" FAILED_PREVIOUS_OWNER_PRESERVED \
    "This deployment failed before touching any shared Vercel/Neon resource — the Test slot still correctly serves PR #${PREV_OWNER_PR}'s deployment, independently re-verified; this attempt's own ownership claim was reconciled without any shared mutation." || true
  echo "RECOVERY_RESULT=SUCCEEDED" >> "$GITHUB_ENV"
  exit 0
fi

echo "reconcile-ownership-after-early-failure.sh: failed to reconcile the ownership record back to the previous owner (PR #${PREV_OWNER_PR})." >&2
"$SCRIPT_DIR/post-status-comment.sh" RESTORE_FAILED \
  "This deployment failed before touching any shared Vercel/Neon resource, and reconciling the ownership record back to the previous owner (PR #${PREV_OWNER_PR}) also failed — manual investigation required." || true
echo "RECOVERY_RESULT=FAILED" >> "$GITHUB_ENV"
exit 1
