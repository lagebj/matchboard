#!/usr/bin/env bash
# Per-PR feature acceptance deploy: create/reuse an isolated Neon child branch, migrate it,
# temporarily point the `test` Custom Environment's DATABASE_URL/DIRECT_URL at it, deploy the
# exact PR commit into that environment, and alias test.matchboard.football to it. See
# docs/adr/0075-per-pr-feature-acceptance-pipeline.md and
# docs/adr/0153-converge-to-single-vercel-project-with-deliberate-acceptance.md.
#
# Required env: PR_NUMBER, NEON_API_KEY, NEON_PROJECT_ID, VERCEL_TOKEN,
#               VERCEL_ORG_ID, VERCEL_PROJECT_ID, GH_TOKEN
# Optional env: NEON_PARENT_BRANCH (default "test"), NEON_DATABASE_NAME (default "neondb")
#
# GIT_BRANCH is intentionally not required here (ADR-0075 needed it to scope a Preview env var
# to this PR's branch; ADR-0153's Custom-Environment deploy has no such per-branch scoping — see
# vercel-api.sh's upsert_test_env_var comment). The checkout step that runs before this script
# still needs `ref: github.head_ref` so `vercel deploy`'s own git-metadata auto-detection records
# the correct branch/commit on the resulting deployment.

set -euo pipefail

: "${PR_NUMBER:?PR_NUMBER is required}"
: "${NEON_API_KEY:?NEON_API_KEY is required}"
: "${NEON_PROJECT_ID:?NEON_PROJECT_ID is required}"
: "${GH_TOKEN:?GH_TOKEN is required}"
: "${PR_HEAD_SHA:?PR_HEAD_SHA is required (R868-3: must verify the deployed revision against it)}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=./vercel-api.sh
source "$SCRIPT_DIR/vercel-api.sh"

# Rollout safety (ADR-0075/ADR-0153): if anything below fails after the env-var/deploy steps
# could plausibly have left the shared Test environment mid-transition, restore it (both the
# DATABASE_URL/DIRECT_URL override and the alias) to the persistent-branch baseline rather than
# leaving the shared slot pointed at a broken/partial deployment or a soon-to-be-deleted Neon
# branch. A failure before any of that happened is a no-op here either way.
#
# Test Acceptance Recovery (2026-12-03, Remediation D): delegates to the shared
# handle-acceptance-failure.sh (restore, then an accurate FAILED_RESTORED/RESTORE_FAILED status
# comment) instead of silently restoring with no PR-visible record — see that script's own doc
# comment, and post-status-comment.sh's, for the full account of the incident this corrects.
#
# Round 2 (R868-2): a bare `trap ... ERR` only fires for a command inside THIS script returning
# non-zero — it does not reliably fire if the whole process (and its process group, including any
# in-flight `vercel`/`neonctl`/`curl` child) is killed by a signal, which is exactly what happens
# when a GitHub Actions run is cancelled mid-step. `trap on_failure TERM INT` gives this script its
# own best-effort chance to run the same restore-then-report path during the grace period GitHub
# Actions allows before forcibly killing a cancelled job — not a guarantee (a sufficiently abrupt
# termination, e.g. a runner/host failure, can still prevent ANY further code here from running at
# all), which is exactly why test-acceptance.yml's own later catch-all step no longer gates on
# this step's outcome being 'success' (see that workflow's comment), and why a separate,
# concurrency-serialized `workflow_dispatch` recovery job exists for interruptions neither of those
# in-job mechanisms can reach.
#
# Round 6 (2026-12-03, R868-14) — on_failure previously ALWAYS ran the full restore-the-baseline
# path (handle-acceptance-failure.sh -> restore-baseline-alias.sh), even for a failure that
# happened before this script had mutated anything shared at all. Confirmed failure scenario: PR A
# owns Test with a passed, accepted deployment; PR B starts a deploy; PR B's very first step (the
# Phase 1 "transitioning" ownership claim below, before ANY Neon/Vercel resource is touched) fails;
# on_failure still called the unconditional restore path, which reassigned the alias away from
# PR A's still-entirely-valid deployment for no reason — "the failure belongs to PR B; it does not
# justify modifying PR A's deployment."
#
# Fixed with MUTATION_PHASE: a small, deterministic, EXPORTED variable (handle-acceptance-failure.sh
# runs as a separate process and only sees exported env) tracking how far this run actually got
# before failing. Transitions are set PESSIMISTICALLY (before attempting a risky operation, not
# after it reports success) wherever an uncertain outcome could otherwise under-report what
# happened — see the PARTIAL_SHARED_MUTATION assignment below, set before either
# upsert_test_env_var call, not after both — because "the command returned an error" does not
# prove "the command performed no remote mutation" (R868-14's own explicit warning). The other
# transitions are safe to set only after their own write is independently verified (Phase 1/2's
# own write-then-read-back checks) OR describe an operation that itself does not touch ANY shared
# resource (Neon branch create/migrate are isolated to this PR's own branch), so an uncertain
# outcome there still cannot have mutated anything shared regardless of exactly when the flag
# flips.
#
#   BEFORE_SHARED_MUTATION — initial value. Nothing shared (alias, env vars, ownership record) has
#     been touched by this run yet.
#   TRANSITION_CLAIMED     — the ownership record changed (Phase 1), but no shared Vercel/Neon
#     infrastructure has. Failure here still cannot have evicted a previous owner's deployment —
#     only the (separate, per-PR) ownership record is at risk of being left in a stray state.
#   PARTIAL_SHARED_MUTATION — set BEFORE the first upsert_test_env_var call. From this point on,
#     the shared environment may be mid-mutation (env vars repointed but the alias not yet
#     reassigned, or vice versa) — a genuinely broken hybrid state that only a full, verified
#     restore can safely resolve; preserving "the previous deployment" is no longer sufficient,
#     since the previous alias target may now be serving a different PR's database.
#   DEPLOYMENT_ALIASED     — set after `vercel alias set` succeeds. Shares the same recovery
#     action as PARTIAL_SHARED_MUTATION (full restore) — tracked separately only for accurate
#     diagnostics/reporting, not because the recovery decision differs.
#   OWNERSHIP_VERIFIED     — set after Phase 2's write-then-read-back succeeds. This run completed
#     normally; on_failure is not expected to fire again after this point in the same run.
#
# handle-acceptance-failure.sh's OTHER caller (test-acceptance.yml's own later catch-all workflow
# step, for a failure AFTER this script has already exited 0) never sets MUTATION_PHASE at all —
# it defaults there to the historically-correct "assume full mutation happened" behaviour, which
# is always true by the time Playwright can even run (this script has, by then, already reached
# OWNERSHIP_VERIFIED).
#
# Round 7 (2026-12-03, R868-16) — `export MUTATION_PHASE` alone only makes the variable visible to
# THIS process's own children (handle-acceptance-failure.sh, invoked from on_failure() below) —
# it is NOT visible to a LATER, SEPARATE GitHub Actions workflow step (each `run:` block is a new
# shell; a step-local `export` never crosses that boundary). Confirmed failure scenario: PR A owns
# Test; PR B's deploy fails at Phase 1, before any shared mutation; this script's own trap
# correctly preserves PR A's deployment; but the DEPLOY STEP ITSELF still reports `failure` to
# GitHub Actions (on_failure()'s own unconditional `exit 1`, below) — so the WORKFLOW's own later
# catch-all step (test-acceptance.yml's "On any failure or cancellation...") ALSO runs, and without
# cross-step visibility into MUTATION_PHASE, it fell back to its own default (historically
# DEPLOYMENT_ALIASED) and ran a full, unnecessary, destructive restore — reversing the correct
# preservation this script's own trap had just performed moments earlier.
#
# Fixed by writing MUTATION_PHASE to $GITHUB_ENV (not just `export`) at every transition point
# below, in addition to the existing export (same-process trap calls still need that). $GITHUB_ENV
# is a plain env var naming a file on disk — any process that inherits it, including this script's
# own trap-invoked children, can append to it; GitHub Actions applies every accumulated entry to
# every LATER step's own environment, with the LAST write for a given key winning. This makes the
# phase survive both a graceful trap AND (short of a kill abrupt enough to skip even that) an
# abrupt termination, since each transition is flushed to disk immediately, not buffered until
# some final summary write.
write_mutation_phase_to_github_env() {
  echo "MUTATION_PHASE=${MUTATION_PHASE}" >> "$GITHUB_ENV"
}
MUTATION_PHASE="BEFORE_SHARED_MUTATION"
export MUTATION_PHASE
write_mutation_phase_to_github_env

on_failure() {
  # Explicit `exit` at the end matters for the TERM/INT path specifically: a signal trap that
  # merely returns lets bash resume the script from wherever it was interrupted (set -e's ERR trap
  # does not have this problem — the script is already on its way out), which here would mean
  # attempting to continue the deploy immediately after this handler just restored the baseline.
  echo "Deploy failed, was cancelled, or was interrupted (mutation phase: ${MUTATION_PHASE}) — handling recovery accordingly." >&2
  "$SCRIPT_DIR/handle-acceptance-failure.sh"
  exit 1
}
trap on_failure ERR
trap on_failure TERM INT

# Test Acceptance Recovery, Round 4 (2026-12-03, R868-7) — a successful deployment must not
# silently proceed as if Test-slot ownership were established when the ownership write itself
# failed (or wrote something other than what was intended). Compares the record this script
# JUST wrote against a fresh read-back of it, field by field — not merely that `ownership-cli.mjs
# set` exited 0, which proves the HTTP call succeeded but not that GitHub's own state now
# reflects it. A mismatch (or a read-back that fails outright) is treated as a genuine failure of
# THIS script, triggering the same on_failure restore-then-report path as any other failure here —
# see the two call sites below for why this is no longer best-effort.
verify_ownership_matches() {
  local expected="$1" actual="$2"
  jq -e --argjson expected "$expected" --argjson actual "$actual" -n \
    '($expected.prNumber == $actual.prNumber) and ($expected.commitSha == $actual.commitSha) and ($expected.deploymentUrl == $actual.deploymentUrl) and ($expected.workflowRunId == $actual.workflowRunId) and ($expected.workflowRunAttempt == $actual.workflowRunAttempt) and ($expected.status == $actual.status)' \
    >/dev/null
}

# Test Acceptance Recovery, Round 5 (2026-12-03, R868-12) — captured BEFORE the Phase 1 claim
# below overwrites it, so the superseded-PR notice later in this script (if any) can show THAT
# PR's own real commit/deployment facts. Capturing it any later (even between Phase 1 and Phase
# 2) would read back THIS deploy's own "transitioning" claim instead — a real bug caught in this
# round's own test suite. Safe to read now and trust for the rest of this run: nothing else can
# be mutating this record concurrently (the test-slot concurrency lock serializes whole job
# runs), so whoever owned it a moment ago is still exactly who owned it when this deploy started.
# Round 6 (2026-12-03, R868-14): exported so handle-acceptance-failure.sh's new early-failure
# path (reconcile-ownership-after-early-failure.sh) can tell what this run itself displaced
# without re-reading it (that same record may already have been overwritten by this run's own
# Phase 1 claim below by the time a failure handler runs). Round 7 (2026-12-03, R868-16): ALSO
# written to $GITHUB_ENV (see write_mutation_phase_to_github_env's own comment above) so a LATER
# workflow step's recovery attempt can use the SAME verified snapshot, not re-derive its own.
#
# Round 7 (2026-12-03, R868-17) — this USED to be a plain `node ownership-cli.mjs get`, which
# calls acceptance-ownership.mjs's collapsing getOwnership(): ANY read failure (a transient
# GitHub API error, a search-API denial, a malformed record) silently returns the SAME
# EMPTY_OWNERSHIP shape a genuinely released slot would. Confirmed failure scenario: PR A owns
# Test; GitHub fails to return A's record; getOwnership() returns EMPTY_OWNERSHIP; this script
# captured that as "no previous owner" and proceeded; if THIS deploy then failed early, the
# early-failure reconciliation trusted that snapshot and cleared ownership outright — losing the
# ownership record for a PR (A) that was never actually unowned, Test still serving it the whole
# time. A failed read must never be mistaken for a verified empty record.
#
# Fixed by establishing a TRUSTWORTHY precondition before claiming anything: reuses
# verify-recovery-ownership.sh (the SAME ownership-diagnostic read plus independent alias-metadata
# check cleanup.sh and manual recovery already rely on) with a PR-level-only request for this
# PR's own number — not to ask "should I restore," but to classify the CURRENT state into exactly
# the three outcomes that matter here, each one already a side effect of decideRestoreBaseline's
# own existing logic (no new decision function needed):
#   PROCEED (exit 0) — this exact PR's own record is already verified "owned" (a same-PR retry
#     after an incomplete prior cleanup) — safe to capture and proceed; R868-12's own supersession
#     check already no-ops for a same-PR previous record.
#   STALE (exit 2) — a DIFFERENT PR verifiably owns the slot (the normal case when this PR starts
#     a fresh deploy while another PR's accepted deployment is still current) — a trustworthy,
#     "found" record naming a real owner; safe to capture.
#   NO_OP (exit 3) — nobody owns the slot, independently verified against Test's own alias
#     metadata (never merely "the ownership record happened to be empty") — safe to capture as a
#     genuinely released/empty previous state.
#   UNKNOWN (exit 1, or anything unexpected) — the read failed, is malformed, or disagrees with
#     the observed environment. This deployment must not claim ownership or mutate ANY shared
#     resource on top of an untrustworthy picture of what it would be displacing — refuses via
#     on_failure before PREVIOUS_OWNERSHIP_JSON is ever set, which (see
#     reconcile-ownership-after-early-failure.sh's own "no snapshot provided" branch) is already
#     the correct, safe, non-destructive outcome for an unset snapshot.
echo "== Verifying the existing Test-slot ownership record is trustworthy before claiming it =="
# All of this script's own required env (PR_NUMBER, GH_TOKEN) plus GITHUB_REPOSITORY (a standard
# GitHub Actions built-in) and the VERCEL_* vars already required above are already present in
# this shell's own environment — verify-recovery-ownership.sh (a child process) inherits them
# without needing to be told again.
#
# Deliberately an `if`, not `set +e ... set -e`: `trap on_failure ERR` fires on ANY failing
# command subject to bash's own documented ERR-trap exemption list — being "part of the test
# following the if" is on that list, but toggling `set +e`/`set -e` around the SAME command is
# NOT (a real bug caught while writing this round's own tests: the trap fired here even with
# `set +e` active, since the ERR trap's exemptions are evaluated independently of errexit's own
# on/off state, not merely whenever errexit itself would not exit).
if PRECONDITION_OUTPUT="$(bash "$SCRIPT_DIR/verify-recovery-ownership.sh")"; then
  PRECONDITION_EXIT=0
else
  PRECONDITION_EXIT=$?
fi
PRECONDITION_DECISION="$(echo "$PRECONDITION_OUTPUT" | sed -n '1p')"

case "$PRECONDITION_EXIT" in
  0 | 2) # PROCEED or STALE: a trustworthy "found" record exists (this PR's own, or a different PR's).
    PREVIOUS_OWNERSHIP_JSON="$(node "$SCRIPT_DIR/ownership-cli.mjs" get-diagnostic | jq -c '.ownership // empty')"
    if [ -z "$PREVIOUS_OWNERSHIP_JSON" ] || [ "$PREVIOUS_OWNERSHIP_JSON" = "null" ]; then
      echo "deploy.sh: the ownership precondition reported ${PRECONDITION_DECISION} (a found record), but re-reading it for capture came back empty — treating as untrustworthy rather than guessing." >&2
      on_failure
    fi
    ;;
  3) # NO_OP: independently verified nobody owns the slot.
    PREVIOUS_OWNERSHIP_JSON='{"prNumber":null,"commitSha":null,"deploymentUrl":null,"workflowRunId":null,"workflowRunAttempt":null,"status":"released","claimedAt":null}'
    ;;
  *) # UNKNOWN (1) or anything unrecognized — refuse before claiming or mutating anything.
    echo "deploy.sh: the existing Test-slot ownership record could not be verified as trustworthy (precondition decision: ${PRECONDITION_DECISION:-UNKNOWN}, exit ${PRECONDITION_EXIT}) — refusing to claim ownership or mutate any shared resource." >&2
    on_failure
    ;;
esac
export PREVIOUS_OWNERSHIP_JSON
echo "PREVIOUS_OWNERSHIP_JSON=${PREVIOUS_OWNERSHIP_JSON}" >> "$GITHUB_ENV"

# Phase 1 of 2 (R868-7): claim a "transitioning" ownership record BEFORE mutating any shared
# resource (Neon branch, env vars, alias) — the previous design only claimed ownership AFTER the
# alias had already changed, leaving a window where Test genuinely serves a PR deployment with no
# ownership record reflecting that at all. commitSha/deploymentUrl are still unknown at this point
# (the deploy hasn't happened yet) — recovery-decision.mjs treats an incomplete record for the
# requested PR as "unknown, refuse" (see its own comment), which is the correct, safe behaviour
# for exactly this half-claimed state; only the later "owned" claim below is treated as actually
# safe to restore over.
TRANSITIONING_BODY="$(jq -nc \
  --arg pr "$PR_NUMBER" --arg run "${GITHUB_RUN_ID:-}" --arg attempt "${GITHUB_RUN_ATTEMPT:-}" --arg now "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
  '{prNumber: ($pr | tonumber), commitSha: null, deploymentUrl: null, workflowRunId: (if $run == "" then null else $run end), workflowRunAttempt: (if $attempt == "" then null else $attempt end), status: "transitioning", claimedAt: $now}')"
echo "== Establishing Test-slot ownership (transitioning) before mutating the shared environment =="
node "$SCRIPT_DIR/ownership-cli.mjs" set "$TRANSITIONING_BODY"
TRANSITIONING_READBACK="$(node "$SCRIPT_DIR/ownership-cli.mjs" get)"
if ! verify_ownership_matches "$TRANSITIONING_BODY" "$TRANSITIONING_READBACK"; then
  echo "deploy.sh: could not reliably establish Test-slot ownership (write/read-back mismatch) before mutating the shared environment — refusing to proceed." >&2
  on_failure
fi
MUTATION_PHASE="TRANSITION_CLAIMED"
export MUTATION_PHASE
write_mutation_phase_to_github_env

NEON_PARENT_BRANCH="${NEON_PARENT_BRANCH:-test}"
NEON_DATABASE_NAME="${NEON_DATABASE_NAME:-neondb}"
BRANCH_NAME="pr-${PR_NUMBER}"

neonctl_() { neonctl "$@" --api-key "$NEON_API_KEY" --project-id "$NEON_PROJECT_ID"; }
vercel_() { vercel "$@" --token "$VERCEL_TOKEN" --scope "$VERCEL_ORG_ID"; }

echo "== Neon branch: create-or-reuse ${BRANCH_NAME} =="
if neonctl_ branches get "$BRANCH_NAME" -o json >/dev/null 2>&1; then
  echo "Branch ${BRANCH_NAME} already exists — reusing (idempotent across pushes to this PR)."
else
  neonctl_ branches create --name "$BRANCH_NAME" --parent "$NEON_PARENT_BRANCH"
fi

echo "== Resolving connection strings =="
DIRECT_URL="$(neonctl_ connection-string "$BRANCH_NAME" \
  --role-name matchboard_admin_migration --database-name "$NEON_DATABASE_NAME")"
DATABASE_URL="$(neonctl_ connection-string "$BRANCH_NAME" --pooled \
  --role-name matchboard_app_runtime --database-name "$NEON_DATABASE_NAME")"

echo "== Applying migrations to ${BRANCH_NAME} =="
DIRECT_URL="$DIRECT_URL" npx prisma migrate deploy

# Confirmed failure (2026-12-04/05, PR #867/#868 investigation) — a long-lived, REUSED PR branch
# (deploy.sh never recreates one that already exists) does not retroactively pick up canonical
# test-persona fixture data added to scripts/seed-test-dataset.ts AFTER that branch was first
# created; a brand-new branch forked from a `test` parent that itself predates such an addition
# has the identical gap. `coach-multi-ab`'s two documented organisation memberships were missing
# this way, which authenticated successfully (the test-agent auth provider only ever upserts the
# `User` row) but made every real authorization check correctly find zero eligible memberships
# and redirect to `/organisations` — see ensure-canonical-personas.ts's own header comment for
# the full root-cause trace. Isolated to this PR's own Neon branch, exactly like the migration
# just above — never touches the shared Vercel/Neon resources MUTATION_PHASE is tracking, so no
# phase transition is needed here. Deliberately additive/idempotent (see that script's own
# comment) — this never deletes or weakens anything, and fails loudly if a persona or
# organisation the canonical seed is supposed to have already created is missing outright.
echo "== Ensuring canonical test-persona organisation memberships on ${BRANCH_NAME} =="
MATCHBOARD_ENV=test DIRECT_URL="$DIRECT_URL" npx tsx "$SCRIPT_DIR/ensure-canonical-personas.ts"

echo "== Pointing the test Custom Environment at ${BRANCH_NAME} =="
# Round 6 (2026-12-03, R868-14): set BEFORE attempting either call below, pessimistically — an
# uncertain outcome from either upsert_test_env_var call (a command that returns an error after
# having already performed the remote mutation, e.g. a timeout on the response alone) must not be
# under-reported as "nothing shared was touched yet." From this point on, a failure requires the
# full, verified restore path, never the lightweight early-failure reconciliation.
MUTATION_PHASE="PARTIAL_SHARED_MUTATION"
export MUTATION_PHASE
write_mutation_phase_to_github_env
# Environment-wide, not per-branch (Custom Environments don't support git-branch-scoped env
# vars — see vercel-api.sh's upsert_test_env_var comment) — safe only because the shared Test
# slot is itself serialized one-PR-at-a-time, and restore-baseline-alias.sh always restores the
# persistent-branch default before the test-slot concurrency lock is released (cleanup.sh, and
# this script's own failure trap above).
upsert_test_env_var DATABASE_URL "$DATABASE_URL"
upsert_test_env_var DIRECT_URL "$DIRECT_URL"

echo "== Deploying exact PR commit =="
# vercel deploy auto-detects Git metadata (branch, commit) from the local checkout. The
# deployment's recorded branch is this PR's own branch, never "main" — which is what lets
# resolve_test_baseline_deployment_url's branch=main filter correctly ignore PR deployments when
# looking for the real Test baseline.
DEPLOY_URL="$(vercel_ deploy --target=test --project "$VERCEL_PROJECT_ID" --yes | tail -1)"
echo "Deployment: ${DEPLOY_URL}"

# Round 2 (R868-3): `ref: github.head_ref` (the workflow's checkout step) checks out a branch
# NAME, not an immutable revision — if new commits land on this PR's branch between the
# triggering event and that checkout, the deployment could silently serve a different commit than
# the one PR_HEAD_SHA (and every status comment) claims. Verified here against Vercel's OWN
# recorded metadata for the deployment that was actually just built — not merely re-asserting
# whatever the checkout step happened to produce — and fails closed (the ERR trap above restores
# the baseline and reports FAILED_RESTORED/RESTORE_FAILED) rather than aliasing or reporting
# acceptance for an unverified revision. Shares verify-revision.sh with the workflow's own
# post-checkout verification step (a different candidate value, the same fail-closed contract).
echo "== Verifying the deployed revision matches the intended PR HEAD =="
DEPLOYED_COMMIT_SHA="$(get_deployment_commit_sha "$DEPLOY_URL")"
"$SCRIPT_DIR/verify-revision.sh" "$DEPLOYED_COMMIT_SHA" "$PR_HEAD_SHA" "deployed commit"

echo "== Aliasing test.matchboard.football -> this deployment =="
vercel_ alias set "$DEPLOY_URL" test.matchboard.football
MUTATION_PHASE="DEPLOYMENT_ALIASED"
export MUTATION_PHASE
write_mutation_phase_to_github_env

# Phase 2 of 2 (R868-5, tightened by R868-7) — claim "owned" now that the Test slot genuinely,
# verifiably serves this PR's commit, WITH the same write-then-read-back verification as Phase 1
# above. This is what lets a LATER, manually-triggered recovery for some OLDER, dead attempt tell
# "am I still the one who should restore the baseline?" apart from "has someone newer already
# taken over?". See acceptance-ownership.mjs's own comment for why this is a separate record from
# the Visual Authority Gate's Test-slot lease, not a reuse of it.
#
# Round 4 (R868-7) correction: this claim is NO LONGER best-effort. An unreadable or disagreeing
# ownership record after this point would mean a deployment Test actually serves has no (or a
# wrong) reliable ownership record — exactly the gap R868-8's fail-closed recovery logic depends
# on never existing. A failure here now triggers on_failure (restore the baseline, report
# FAILED_RESTORED/RESTORE_FAILED) rather than being silently swallowed; this PR's deploy does not
# get to claim acceptance without verified ownership, even though the underlying Vercel deployment
# and alias were themselves perfectly correct.
#
OWNED_BODY="$(jq -nc \
  --arg pr "$PR_NUMBER" --arg sha "$DEPLOYED_COMMIT_SHA" --arg url "$DEPLOY_URL" \
  --arg run "${GITHUB_RUN_ID:-}" --arg attempt "${GITHUB_RUN_ATTEMPT:-}" --arg now "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
  '{prNumber: ($pr | tonumber), commitSha: $sha, deploymentUrl: $url, workflowRunId: (if $run == "" then null else $run end), workflowRunAttempt: (if $attempt == "" then null else $attempt end), status: "owned", claimedAt: $now}')"
node "$SCRIPT_DIR/ownership-cli.mjs" set "$OWNED_BODY"
OWNED_READBACK="$(node "$SCRIPT_DIR/ownership-cli.mjs" get)"
if ! verify_ownership_matches "$OWNED_BODY" "$OWNED_READBACK"; then
  echo "deploy.sh: Test-slot ownership could not be verified after establishing it (write/read-back mismatch) — the deployment and alias succeeded, but acceptance cannot be considered safe without verified ownership. Restoring the baseline." >&2
  on_failure
fi
MUTATION_PHASE="OWNERSHIP_VERIFIED"
export MUTATION_PHASE
write_mutation_phase_to_github_env

# Test Acceptance Recovery, Round 5 (2026-12-03, R868-12) — this PR's ownership transfer is now
# VERIFIED (the read-back above matched), so if a DIFFERENT PR genuinely owned the slot a moment
# ago, mark that PR's own status comment as superseded rather than leaving its old
# ACCEPTED_ON_TEST claim to silently contradict this one. "status": "owned" in
# PREVIOUS_OWNERSHIP_JSON is the load-bearing condition here, not merely a different prNumber
# being present: by construction of the test-slot concurrency lock (one whole job run at a time),
# the ONLY way a PREVIOUS owner's record can still say "owned" at this exact point is if that PR's
# own functional acceptance had already passed before its job released the lock — any failure
# path (deploy.sh's own trap, or the workflow's later catch-all) always clears ownership first.
# A merely "transitioning" or already-"released" previous record means no PR genuinely held a
# confirmed, accepted deployment to supersede — nothing to report in either case.
PREVIOUS_OWNER_PR="$(echo "$PREVIOUS_OWNERSHIP_JSON" | jq -r '.prNumber // empty')"
PREVIOUS_OWNER_STATUS="$(echo "$PREVIOUS_OWNERSHIP_JSON" | jq -r '.status // empty')"
if [ -n "$PREVIOUS_OWNER_PR" ] && [ "$PREVIOUS_OWNER_PR" != "$PR_NUMBER" ] && [ "$PREVIOUS_OWNER_STATUS" = "owned" ]; then
  echo "== PR #${PREVIOUS_OWNER_PR}'s accepted deployment is being superseded by this one — updating its status =="
  PREVIOUS_OWNER_SHA="$(echo "$PREVIOUS_OWNERSHIP_JSON" | jq -r '.commitSha // empty')"
  PREVIOUS_OWNER_URL="$(echo "$PREVIOUS_OWNERSHIP_JSON" | jq -r '.deploymentUrl // empty')"
  PREVIOUS_OWNER_RUN="$(echo "$PREVIOUS_OWNERSHIP_JSON" | jq -r '.workflowRunId // empty')"
  # Best-effort, like every other status-comment call (post-status-comment.sh's own contract never
  # fails its caller) — a reporting failure here must not fail THIS PR's own otherwise-successful
  # deploy, and must not be retried in a loop against a possibly-unavailable GitHub API.
  PR_NUMBER="$PREVIOUS_OWNER_PR" \
    PR_HEAD_SHA="$PREVIOUS_OWNER_SHA" \
    DEPLOY_VERIFIED_COMMIT_SHA="$PREVIOUS_OWNER_SHA" \
    DEPLOY_URL="$PREVIOUS_OWNER_URL" \
    GITHUB_RUN_ID="$PREVIOUS_OWNER_RUN" \
    NEON_BRANCH_NAME="pr-${PREVIOUS_OWNER_PR}" \
    "$SCRIPT_DIR/post-status-comment.sh" ACCEPTED_SUPERSEDED \
    "Superseded by PR #${PR_NUMBER} (commit ${DEPLOYED_COMMIT_SHA}), which now occupies the shared Test slot."
fi

# Test Acceptance Recovery (2026-12-03, Remediation D): exported via GITHUB_ENV so the later
# "functional acceptance passed" and failure/cancellation workflow steps (which run as separate
# GitHub Actions steps, not this same bash process) can still report the real deployment/branch
# in their own status comments.
{
  echo "DEPLOY_URL=${DEPLOY_URL}"
  echo "NEON_BRANCH_NAME=${BRANCH_NAME}"
  echo "DEPLOY_VERIFIED_COMMIT_SHA=${DEPLOYED_COMMIT_SHA}"
} >> "$GITHUB_ENV"

# Test Acceptance Recovery (2026-12-03, Remediation D): a successful deploy is NOT a successful
# acceptance — functional acceptance hasn't run yet at this point in the pipeline. The old
# "Test slot now serves this PR" comment here falsely implied a final, accepted result; it also
# used ${GITHUB_SHA}, which collides with GitHub Actions' own *built-in* GITHUB_SHA (the synthetic
# refs/pull/<PR>/merge commit for a pull_request event) rather than this workflow's job-level
# PR_HEAD_SHA override — confirmed live: the incident's deployment comment reported the merge
# commit, not the real PR HEAD. post-status-comment.sh reads PR_HEAD_SHA (a name with no built-in
# collision) instead.
"$SCRIPT_DIR/post-status-comment.sh" DEPLOYED_PENDING_ACCEPTANCE

echo "== Deploy complete — functional acceptance still pending =="
