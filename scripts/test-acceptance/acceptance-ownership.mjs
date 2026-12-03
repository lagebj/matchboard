// Test Acceptance Recovery, Round 3 (2026-12-03, R868-5) — Test-slot acceptance ownership record.
//
// Mirrors scripts/visual-authority/test-slot-lease.mjs's storage pattern exactly (a well-known,
// found-or-created GitHub Issue holding one fenced JSON block as its body — GITHUB_TOKEN cannot
// write repository Variables at all, confirmed live by that file's own header comment; Issues are
// writable with a plain `issues: write` permission). Deliberately a SEPARATE issue/record, not a
// reuse of that same Visual Authority lease: that lease's lifecycle is about who may currently run
// a `/visual-review deploy` against the Test slot, scoped to one reviewer's in-progress review,
// whereas this record is about which PR's acceptance DEPLOYMENT the Test slot is currently
// actually serving — a different question with a different lifecycle (claimed on a successful
// deploy, released on any restore-to-baseline), even though both ultimately govern the same
// shared Vercel/Neon resources. Conflating them would mean a `/visual-review deploy` release could
// incorrectly look like an acceptance release, or vice versa.
//
// Used by:
// - deploy.sh: claims ownership immediately after a verified, aliased deployment succeeds.
// - restore-baseline-alias.sh: clears ownership (unconditionally) after a successful restore —
//   safe for its existing callers (cleanup.sh, deploy.sh's own failure trap) because the test-slot
//   concurrency group already guarantees no newer attempt can be running concurrently with them.
// - verify-recovery-ownership.sh / recovery-decision.mjs: READ ownership before a manually
//   triggered recovery mutates anything — the one caller for whom "a newer attempt may have
//   started since this request was made" is a real risk, since it acts on a human-supplied,
//   possibly-stale PR number rather than its own current run's context.

const OWNERSHIP_ISSUE_TITLE = "Test Acceptance: shared Test-slot ownership record (automated — do not close)";

// Test Acceptance Recovery, Round 5 (2026-12-03, R868-11) — workflowRunAttempt added alongside
// the pre-existing workflowRunId. A PR number and commit SHA alone cannot distinguish two separate
// acceptance attempts for the SAME PR and commit (an interrupted run, re-labeled and re-run) —
// workflowRunId distinguishes separate `pull_request` events (a re-label creates a new run), and
// workflowRunAttempt additionally distinguishes a manually re-run ATTEMPT of the same run_id
// (GitHub's "re-run failed jobs"). Together with prNumber and commitSha, this is the full
// attempt-identity tuple scripts/test-acceptance/recovery-decision.mjs's shared decision layer
// compares — see that file's own comment for the exact rule.
export const EMPTY_OWNERSHIP = {
  prNumber: null,
  commitSha: null,
  deploymentUrl: null,
  workflowRunId: null,
  workflowRunAttempt: null,
  status: "released",
  claimedAt: null,
};

export function parseOwnershipBody(body) {
  const match = typeof body === "string" ? body.match(/```json\n([\s\S]*?)\n```/) : null;
  if (!match) return { ...EMPTY_OWNERSHIP };
  try {
    return { ...EMPTY_OWNERSHIP, ...JSON.parse(match[1]) };
  } catch {
    return { ...EMPTY_OWNERSHIP };
  }
}

export function renderOwnershipBody(ownership) {
  return [
    "This issue is automated state for Test Acceptance's shared Test-slot ownership record",
    "(R868-5). Do not close or edit it manually — deploy.sh and restore-baseline-alias.sh manage",
    "it automatically; a manually-triggered recovery run reads it before restoring anything, to",
    "avoid overwriting a newer PR's active or accepted deployment.",
    "",
    "```json",
    JSON.stringify(ownership, null, 2),
    "```",
  ].join("\n");
}

// Test Acceptance Recovery, Round 4 (2026-12-03, R868-8) — a search-API failure used to be
// silently collapsed into "no issue found yet," which could make setOwnership create a DUPLICATE
// issue (a real latent bug: a transient search failure looked identical to "never created") and
// made getOwnership indistinguishable from a genuinely unclaimed/released slot. Thrown as a typed
// error instead, so each caller can decide how to handle "the API itself is unreliable" rather
// than having that decision made for it implicitly.
class OwnershipApiError extends Error {
  constructor(kind, message) {
    super(message);
    this.kind = kind; // "denied" | "unavailable"
  }
}

async function findOwnershipIssueNumber({ owner, repo, fetchImpl }) {
  const query = encodeURIComponent(`repo:${owner}/${repo} type:issue in:title "${OWNERSHIP_ISSUE_TITLE}"`);
  const response = await fetchImpl(`/search/issues?q=${query}`);
  if (response.status === 401 || response.status === 403) {
    throw new OwnershipApiError("denied", `GitHub search API denied access (${response.status})`);
  }
  if (!response.ok) {
    throw new OwnershipApiError("unavailable", `GitHub search API returned ${response.status}`);
  }
  const json = await response.json();
  const match = json.items?.find((i) => i.title === OWNERSHIP_ISSUE_TITLE);
  return match?.number ?? null;
}

async function createOwnershipIssue({ owner, repo, fetchImpl }, ownership) {
  const response = await fetchImpl(`/repos/${owner}/${repo}/issues`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: OWNERSHIP_ISSUE_TITLE, body: renderOwnershipBody(ownership) }),
  });
  if (!response.ok) throw new Error(`Failed to create the Test-slot ownership issue: ${response.status} ${await response.text()}`);
  const json = await response.json();
  return json.number;
}

/**
 * Simple, collapsing read — used by deploy.sh's own write-then-read-back verification, where a
 * collapsed "not found"-looking result can never spuriously MATCH a real expected record, so this
 * simpler shape remains safe for that specific comparison. For any caller that must distinguish
 * WHY a trustworthy record could not be read — the manual-recovery decision path, where that
 * distinction is safety-critical — use getOwnershipDiagnostic below instead.
 * @returns {Promise<typeof EMPTY_OWNERSHIP>}
 */
export async function getOwnership(ctx) {
  let number;
  try {
    number = await findOwnershipIssueNumber(ctx);
  } catch {
    return { ...EMPTY_OWNERSHIP };
  }
  if (number === null) return { ...EMPTY_OWNERSHIP };
  const response = await ctx.fetchImpl(`/repos/${ctx.owner}/${ctx.repo}/issues/${number}`);
  if (!response.ok) return { ...EMPTY_OWNERSHIP };
  const json = await response.json();
  return parseOwnershipBody(json.body);
}

// Test Acceptance Recovery, Round 4 (2026-12-03, R868-8) — distinguishes WHY a trustworthy
// ownership record could not be read, rather than collapsing every failure mode into the same
// released-looking EMPTY_OWNERSHIP shape getOwnership() above returns. Missing an ownership
// record is NOT by itself proof that nobody owns the Test slot — the record might never have been
// claimed (a pre-R868-5 deployment, or a deploy whose Phase 1 claim itself failed before R868-7's
// permission fix), and interpreting "missing" as "released" let decideRecovery() restore the
// baseline over a PR that was never tracked but still actively deployed. The manual-recovery
// decision path uses this; deploy.sh's own simpler read-back verification intentionally does not
// (see getOwnership's own comment for why that stays safe with the simpler shape).
/**
 * @returns {Promise<
 *   | {outcome: "found", ownership: typeof EMPTY_OWNERSHIP}
 *   | {outcome: "not_found" | "malformed" | "api_unavailable" | "api_denied"}
 * >}
 */
export async function getOwnershipDiagnostic(ctx) {
  let number;
  try {
    number = await findOwnershipIssueNumber(ctx);
  } catch (err) {
    return { outcome: err instanceof OwnershipApiError && err.kind === "denied" ? "api_denied" : "api_unavailable" };
  }
  if (number === null) return { outcome: "not_found" };

  let response;
  try {
    response = await ctx.fetchImpl(`/repos/${ctx.owner}/${ctx.repo}/issues/${number}`);
  } catch {
    return { outcome: "api_unavailable" };
  }
  if (response.status === 401 || response.status === 403) return { outcome: "api_denied" };
  if (!response.ok) return { outcome: "api_unavailable" };

  const json = await response.json();
  const match = typeof json.body === "string" ? json.body.match(/```json\n([\s\S]*?)\n```/) : null;
  if (!match) return { outcome: "malformed" };
  let parsed;
  try {
    parsed = JSON.parse(match[1]);
  } catch {
    return { outcome: "malformed" };
  }
  return { outcome: "found", ownership: { ...EMPTY_OWNERSHIP, ...parsed } };
}

/** Replaces the ownership record wholesale (full object, not a merge) — callers read-modify-write. */
export async function setOwnership(ctx, ownership) {
  let number = await findOwnershipIssueNumber(ctx);
  if (number === null) {
    number = await createOwnershipIssue(ctx, ownership);
    return;
  }
  const response = await ctx.fetchImpl(`/repos/${ctx.owner}/${ctx.repo}/issues/${number}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ body: renderOwnershipBody(ownership) }),
  });
  if (!response.ok) throw new Error(`Failed to update the Test-slot ownership issue: ${response.status} ${await response.text()}`);
}

export async function clearOwnership(ctx) {
  await setOwnership(ctx, { ...EMPTY_OWNERSHIP });
}
