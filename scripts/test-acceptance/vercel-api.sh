#!/usr/bin/env bash
# Shared Vercel REST API helpers for the single-project `test` Custom Environment
# (ADR-0153). Sourced by deploy.sh, cleanup.sh, and restore-baseline-alias.sh — never
# run directly.
#
# Uses the REST API directly rather than `vercel env add`/`vercel list`'s positional
# `[environment]` argument: that argument is documented (and, on the CLI version installed in
# this repo's devcontainer, 58.4.4, enforced) as one of `production|preview|development` only —
# there is no version-independent guarantee an arbitrary Custom Environment slug works there
# across whatever CLI version CI happens to install (`npm install -g vercel` always grabs
# latest, unpinned, so the exact behavior at runtime is not something this script can pin down
# ahead of time). The REST endpoints below are the same stable contracts the Vercel MCP tooling
# itself calls, documented at vercel.com/docs/rest-api.
#
# Required env (set by the caller before sourcing): VERCEL_TOKEN, VERCEL_ORG_ID,
# VERCEL_PROJECT_ID.

set -euo pipefail

: "${VERCEL_TOKEN:?VERCEL_TOKEN is required}"
: "${VERCEL_ORG_ID:?VERCEL_ORG_ID is required}"
: "${VERCEL_PROJECT_ID:?VERCEL_PROJECT_ID is required}"

VERCEL_API_BASE="https://api.vercel.com"

# vercel_api <method> <path-with-leading-slash-and-query> [json-body]
# teamId is appended to every call — VERCEL_ORG_ID is this team's ID, same value already passed
# as `--scope` to every `vercel` CLI call elsewhere in these scripts.
vercel_api() {
  local method="$1" path="$2" body="${3:-}"
  local sep="?"
  if [[ "$path" == *"?"* ]]; then
    sep="&"
  fi
  local url="${VERCEL_API_BASE}${path}${sep}teamId=${VERCEL_ORG_ID}"

  if [ -n "$body" ]; then
    curl -sS --fail-with-body -X "$method" "$url" \
      -H "Authorization: Bearer ${VERCEL_TOKEN}" \
      -H "Content-Type: application/json" \
      -d "$body"
  else
    curl -sS --fail-with-body -X "$method" "$url" \
      -H "Authorization: Bearer ${VERCEL_TOKEN}"
  fi
}

# Resolves the `test` Custom Environment's env_* id on the single matchboard project. Required
# because environment-variable scoping to a Custom Environment is done by id, not slug (see
# create_project_env's `customEnvironmentIds`, vercel.com/docs/rest-api/environment).
resolve_test_custom_environment_id() {
  vercel_api GET "/v9/projects/${VERCEL_PROJECT_ID}/custom-environments" \
    | jq -r '.environments[]? | select(.slug == "test") | .id' | head -n1
}

# Resolves the most recent READY deployment of `main` targeting the `test` Custom Environment —
# i.e. the current Test baseline. Used both by restore-baseline-alias.sh (restoring the shared
# slot after a PR's acceptance run or on failure) and by the post-merge baseline-deploy job in
# test-db-migrate.yml (which creates the very deployment this function then finds). Replaces the
# old hardcoded `matchboard-test-git-main-matchboard-app.vercel.app` alias, which only existed
# because `matchboard-test` was a separate, always-auto-deploying project — the single-project
# `test` Custom Environment never auto-deploys from a push (no branch matcher, by design), so
# there is no equivalent static alias to point at; the baseline deployment must be looked up.
#
# CORRECTION (found live, 2026-10-20, during PR #790's own post-merge cleanup): this filter was
# broken in two independent ways and had likely never actually resolved a baseline deployment
# since ADR-0153.
#
# 1. `target=test` silently matched zero deployments, always — confirmed against Vercel's own
#    List Deployments schema, the `target` query param (and response field) is an enum of exactly
#    `production | staging | null`, never a named Custom Environment's slug (which only ever
#    appears in the separate `customEnvironment.slug` field — the same target-vs-customEnvironment
#    distinction ADR-0159's vercel-ignore-build-step.sh fix hit).
# 2. `branch=main` was also always false for this script's own deployments: deploy-test-baseline.sh
#    runs from an `actions/checkout` at a bare commit SHA (detached HEAD, not a checked-out branch
#    named "main"), so Vercel CLI's git auto-detection records `meta.githubCommitRef` as the
#    literal string "HEAD" — confirmed empirically against every real baseline deployment. The
#    `branch=main` comment in deploy.sh (this file's sibling) describes a *different* deployment
#    path (the full-acceptance pipeline's own PR-branch checkout), not this one.
#
# Fixed by dropping both filters (keeping only the real, documented `state=READY` param) and
# filtering client-side for `customEnvironment.slug == "test" AND meta.githubCommitRef == "HEAD"`
# — the latter is exactly what distinguishes a main-baseline CLI deploy from a PR's own
# acceptance-pipeline deploy (real branch name) or an ADR-0159 gitSource PR-revision deploy
# (the PR's raw commit SHA), over enough recent deployments (limit=20) that the right one is
# virtually always present even with other deployments interleaved.
resolve_test_baseline_deployment_url() {
  vercel_api GET "/v6/deployments?projectId=${VERCEL_PROJECT_ID}&state=READY&limit=20" \
    | jq -r '[.deployments[]? | select(.customEnvironment.slug == "test" and .meta.githubCommitRef == "HEAD")][0].url // empty'
}

# Test Acceptance Recovery, Round 2 (2026-12-03, R868-3) — resolves the commit SHA Vercel's own
# Git-integration auto-detection recorded against a specific deployment (by its URL/hostname),
# i.e. what was ACTUALLY built and deployed, independent of any value an earlier workflow step
# merely asserted. `deploy.sh` uses this to verify the deployment it just created truly serves the
# event's PR_HEAD_SHA before aliasing the shared Test slot to it or reporting any acceptance
# state — `ref: github.head_ref` checks out a branch NAME, not an immutable revision, so new
# commits landing on that branch between the triggering event and the checkout step could
# otherwise silently deploy (and alias/report) a different commit than the one the status comment
# claims. `meta.githubCommitSha` is the standard companion field to `meta.githubCommitRef` above
# (both populated the same way, by the same Vercel Git-integration auto-detection this project's
# `vercel deploy` invocations already rely on).
get_deployment_commit_sha() {
  # The Vercel REST API's idOrUrl path param wants the bare hostname, never a scheme — but
  # `vercel deploy`'s own stdout (what callers here pass straight through) prints the full
  # https:// URL, so strip it defensively rather than relying on every caller to remember to.
  local deployment_url="${1#https://}"
  deployment_url="${deployment_url#http://}"
  vercel_api GET "/v13/deployments/${deployment_url}" \
    | jq -r '.meta.githubCommitSha // empty'
}

# Test Acceptance Recovery, Round 4 (2026-12-03, R868-8) — like get_deployment_commit_sha above,
# but also returns the recorded git ref: "HEAD" marks a baseline deploy
# (deploy-test-baseline.sh's detached-SHA checkout), a real branch name marks a PR's own
# acceptance deploy (the exact distinction resolve_test_baseline_deployment_url's own comment
# documents at length). Lets recovery-decision.mjs tell "the alias already serves the verified
# baseline" apart from "the alias serves some PR's deployment" even when the ownership record is
# missing or malformed — a bare commit SHA alone can't make that distinction, since nothing about
# a commit SHA says whether it was built as a baseline deploy or a PR deploy.
get_deployment_meta() {
  local deployment_url="${1#https://}"
  deployment_url="${deployment_url#http://}"
  vercel_api GET "/v13/deployments/${deployment_url}" \
    | jq -c '{commitSha: (.meta.githubCommitSha // null), commitRef: (.meta.githubCommitRef // null)}'
}

# Upserts a `test`-Custom-Environment-scoped env var (sensitive type — these are always DB
# connection strings carrying credentials). Environment-wide, not per-branch: Custom
# Environments don't support the `gitBranch` env var scoping Preview deployments do (the REST
# schema's `gitBranch` field is explicitly only valid with `target=preview`), so a PR's temporary
# override and the persistent-branch default necessarily share one slot — safe only because the
# shared Test slot is itself serialized one-PR-at-a-time (test-slot concurrency group) and every
# caller that sets a temporary PR override (deploy.sh) is paired with one that restores the
# persistent-branch default before releasing that lock (restore-baseline-alias.sh, called by
# cleanup.sh and by both scripts' own failure paths).
upsert_test_env_var() {
  local key="$1" value="$2" env_id body
  env_id="$(resolve_test_custom_environment_id)"
  if [ -z "$env_id" ]; then
    echo "No 'test' Custom Environment found on project ${VERCEL_PROJECT_ID} (ADR-0153 Phase B not yet completed?)." >&2
    return 1
  fi
  body="$(jq -n --arg key "$key" --arg value "$value" --arg envId "$env_id" \
    '{key: $key, value: $value, type: "sensitive", customEnvironmentIds: [$envId]}')"
  vercel_api POST "/v10/projects/${VERCEL_PROJECT_ID}/env?upsert=true" "$body" > /dev/null
}
