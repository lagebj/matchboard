#!/usr/bin/env bash
# Test Acceptance Recovery (2026-12-03, Remediation D) — the single authoritative status comment
# for a PR's acceptance lifecycle. Found-and-edited by a unique marker via the GitHub API, never
# by `gh pr comment --edit-last` (which blindly edits whatever comment this bot identity posted
# most recently on the PR — including an unrelated one, such as acceptance-invalidate's "new
# commits were pushed" notice in test-acceptance.yml, which posts as the same actor). This keeps
# exactly one authoritative comment per PR, updated in place through DEPLOYED_PENDING_ACCEPTANCE
# -> ACCEPTED_ON_TEST or -> FAILED_RESTORED/RESTORE_FAILED, so a later attempt's state always
# supersedes an earlier one's rather than leaving two contradictory comments.
#
# Root incident this corrects: deploy.sh previously posted "Test slot now serves this PR"
# immediately after aliasing — before functional acceptance had even run — and nothing ever
# updated that comment if acceptance later failed and the slot was restored to the main baseline.
# A successful deployment is not a successful acceptance; this script's states keep that
# distinction explicit and never let a stale "serves this PR" claim survive a restore.
#
# Usage: post-status-comment.sh <STATE> [DETAIL]
#   STATE  DEPLOYED_PENDING_ACCEPTANCE | ACCEPTED_ON_TEST | ACCEPTED_SUPERSEDED | FAILED_RESTORED |
#          FAILED_PREVIOUS_OWNER_PRESERVED | FAILED_ALREADY_BASELINE | RESTORE_FAILED |
#          RECOVERY_REQUIRED | RECOVERY_STALE_SUPERSEDED | RECOVERY_UNKNOWN_STATE
#   DETAIL optional extra line of context (e.g. the specific restore failure)
#
# Round 7 (2026-12-03, R868-18) — FAILED_RESTORED means Test was ACTUALLY restored to the main
# baseline (a real alias/env-var mutation occurred). FAILED_PREVIOUS_OWNER_PRESERVED and
# FAILED_ALREADY_BASELINE both mean the opposite: no shared mutation occurred at all, because
# either a previous owner's deployment was independently verified still intact, or Test already
# verifiably served the baseline before this attempt started. Conflating these with
# FAILED_RESTORED previously made an accurate "nothing was touched" outcome falsely claim an
# action that never happened — see reconcile-ownership-after-early-failure.sh's own comment for
# the full incident.
#
# Required env: PR_NUMBER, GH_TOKEN, GITHUB_REPOSITORY (all three are either job-level env already
# set by test-acceptance.yml, or — GITHUB_REPOSITORY — a standard GitHub Actions built-in).
# Optional env: PR_HEAD_SHA, DEPLOY_URL, NEON_BRANCH_NAME, GITHUB_RUN_ID — rendered as "unknown"
# when absent rather than silently omitted, so a reader never mistakes a missing value for a real
# one. DEPLOY_VERIFIED_COMMIT_SHA (Round 2, R868-3) — set by deploy.sh only after it has confirmed,
# against Vercel's own deployment metadata, that the deployment actually built and aliased serves
# this exact commit — shown distinctly from PR_HEAD_SHA (the value an earlier event merely
# asserted) so a reader sees *verified* identity, not just a claimed one.
#
# Never fails the caller's job: every external call below is explicitly guarded, and the script
# always exits 0 except for a genuine programmer error (an unrecognised STATE argument). Required
# cleanup (restore-baseline-alias.sh) always runs before this script is ever called — see
# handle-acceptance-failure.sh — and this script's own failures must never be mistaken for that
# cleanup having failed.

set -uo pipefail

: "${PR_NUMBER:?PR_NUMBER is required}"
: "${GH_TOKEN:?GH_TOKEN is required}"
: "${GITHUB_REPOSITORY:?GITHUB_REPOSITORY is required}"

STATE="${1:-}"
DETAIL="${2:-}"

if [ -z "$STATE" ]; then
  echo "post-status-comment.sh: usage: post-status-comment.sh <STATE> [DETAIL]" >&2
  exit 1
fi

MARKER="<!-- test-acceptance-status:do-not-remove -->"
WORKFLOW_RUN_URL="https://github.com/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID:-unknown}"
PR_HEAD_SHA_DISPLAY="${PR_HEAD_SHA:-unknown}"
DEPLOY_URL_DISPLAY="${DEPLOY_URL:-unknown}"
NEON_BRANCH_DISPLAY="${NEON_BRANCH_NAME:-unknown}"
VERIFIED_COMMIT_DISPLAY="${DEPLOY_VERIFIED_COMMIT_SHA:-not yet verified}"

case "$STATE" in
  DEPLOYED_PENDING_ACCEPTANCE)
    TITLE="🟡 Deployed to Test — functional acceptance pending"
    BODY="The exact PR commit is deployed and \`test.matchboard.football\` is aliased to it, but functional acceptance has not completed yet. **This is not an accepted result** — do not treat the Test slot as serving this PR until the status below changes to Accepted."
    ;;
  ACCEPTED_ON_TEST)
    TITLE="✅ Accepted on Test"
    BODY="All required functional acceptance checks passed, and \`test.matchboard.football\` still points at this commit's deployment, verified against Vercel's own deployment metadata (not merely the commit an earlier event asserted)."
    ;;
  ACCEPTED_SUPERSEDED)
    TITLE="↪️ Accepted, now superseded — no longer the current Test-slot occupant"
    BODY="This PR's deployment previously passed all required functional acceptance checks — that historical result remains true and is not erased here. A newer PR's accepted deployment has since taken ownership of the shared Test slot, so \`test.matchboard.football\` no longer serves this PR's commit. Re-apply the \`acceptance\` label to request acceptance again for a current commit."
    ;;
  FAILED_RESTORED)
    TITLE="🔴 Acceptance failed — Test slot restored to the main baseline"
    BODY="Functional acceptance did not pass (or the run was cancelled). \`test.matchboard.football\` has been restored to the \`main\` baseline — it no longer serves this PR."
    ;;
  FAILED_PREVIOUS_OWNER_PRESERVED)
    TITLE="🟢 Acceptance failed — no shared resource was touched, so nothing needed restoring"
    BODY="This PR's own acceptance attempt failed. No shared Vercel/Neon resource (\`test.matchboard.football\`'s alias, or its \`DATABASE_URL\`/\`DIRECT_URL\` env vars) was ever mutated by this attempt — either because the failure happened before any such mutation was attempted, or because whatever this attempt may have displaced was independently re-verified and reconciled. \`test.matchboard.football\` still serves exactly what it served before this attempt started. **This is not a restoration — nothing needed restoring.**"
    ;;
  FAILED_ALREADY_BASELINE)
    TITLE="🟢 Acceptance failed — Test already served the main baseline; no restoration was necessary"
    BODY="This PR's own acceptance attempt failed. \`test.matchboard.football\` already verifiably served the \`main\` baseline before this attempt started, and no shared Vercel/Neon resource was mutated by it — so no restoration was necessary, and none was performed."
    ;;
  RESTORE_FAILED)
    TITLE="🚨 Acceptance failed AND restoring the Test slot also failed — manual intervention required"
    BODY="Functional acceptance did not pass, and the automatic restore of \`test.matchboard.football\` to the \`main\` baseline **also failed**. The Test slot's current state is unverified until a maintainer intervenes manually (see docs/development/browser-acceptance-testing.md)."
    ;;
  RECOVERY_REQUIRED)
    TITLE="⚠️ Test-slot state uncertain — manual recovery in progress"
    BODY="This acceptance attempt was interrupted severely enough (e.g. a cancelled or killed workflow run) that its own in-job cleanup may never have run at all. **The Test slot's actual state cannot be assumed from this PR's prior status comment** — a maintainer has triggered the independent recovery workflow to establish and restore it. This comment will be updated once that recovery concludes."
    ;;
  RECOVERY_STALE_SUPERSEDED)
    TITLE="ℹ️ Manual recovery request superseded — no action taken"
    BODY="A maintainer triggered manual recovery for this PR, but the Test slot is now legitimately owned by a different, newer acceptance attempt. **Nothing was restored or changed** — restoring the baseline over an active or accepted newer deployment would have been destructive to that attempt, not a recovery of this one. This PR's own Test-slot status (if any) is whatever it last reported before this recovery request; it was not touched."
    ;;
  RECOVERY_UNKNOWN_STATE)
    TITLE="🚨 Test-slot ownership could not be established — manual investigation required"
    BODY="A maintainer triggered manual recovery for this PR, but the Test slot's actual ownership could not be reliably determined (the ownership record could not be read, or disagrees with Vercel's own deployment metadata enough that neither can be trusted). **Nothing was restored or changed** — guessing wrong here could either leave a broken Test slot or destroy a legitimate newer deployment. A maintainer must inspect the Test-slot ownership record and Vercel's actual alias target directly before taking any action (see docs/development/browser-acceptance-testing.md)."
    ;;
  *)
    echo "post-status-comment.sh: unknown STATE '$STATE'" >&2
    exit 1
    ;;
esac

DETAIL_ROW=""
if [ -n "$DETAIL" ]; then
  DETAIL_ROW="$(printf '| Detail | %s |\n' "$DETAIL")"
fi

COMMENT_BODY="$(cat <<EOF
${MARKER}
### ${TITLE}

${BODY}

| | |
|---|---|
| PR | #${PR_NUMBER} |
| Tested commit (PR HEAD, from the triggering event) | \`${PR_HEAD_SHA_DISPLAY}\` |
| Verified deployed commit (from Vercel's own metadata) | \`${VERIFIED_COMMIT_DISPLAY}\` |
| Deployment | ${DEPLOY_URL_DISPLAY} |
| Neon branch | \`${NEON_BRANCH_DISPLAY}\` |
| Workflow run | ${WORKFLOW_RUN_URL} |
${DETAIL_ROW}
_Status as of $(date -u +%Y-%m-%dT%H:%M:%SZ). This comment is updated in place through this PR's acceptance lifecycle — it is always the authoritative, current Test-slot status for this PR, never a stale snapshot of an earlier attempt._
EOF
)"

echo "== Posting/updating test-acceptance status comment: ${STATE} =="

EXISTING_COMMENT_ID=""
if COMMENTS_JSON="$(gh api "repos/${GITHUB_REPOSITORY}/issues/${PR_NUMBER}/comments" --paginate 2>&1)"; then
  EXISTING_COMMENT_ID="$(echo "$COMMENTS_JSON" | jq -r "[.[] | select(.body | startswith(\"${MARKER}\"))][-1].id // empty" 2>/dev/null || true)"
else
  echo "post-status-comment.sh: could not list existing PR comments (${COMMENTS_JSON}) — will post a new status comment instead of updating one in place." >&2
fi

if [ -n "$EXISTING_COMMENT_ID" ]; then
  if gh api "repos/${GITHUB_REPOSITORY}/issues/comments/${EXISTING_COMMENT_ID}" -X PATCH -f body="$COMMENT_BODY" >/dev/null 2>&1; then
    echo "Updated existing status comment (id ${EXISTING_COMMENT_ID})."
    exit 0
  fi
  echo "post-status-comment.sh: failed to update existing status comment ${EXISTING_COMMENT_ID} — posting a new one instead." >&2
fi

if gh pr comment "$PR_NUMBER" --repo "$GITHUB_REPOSITORY" --body "$COMMENT_BODY" >/dev/null 2>&1; then
  echo "Posted a new status comment."
else
  echo "post-status-comment.sh: posting the status comment failed — status reporting is degraded for this attempt, but required cleanup already ran before this script was called." >&2
fi

exit 0
