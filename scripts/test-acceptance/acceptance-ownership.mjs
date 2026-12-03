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

export const EMPTY_OWNERSHIP = {
  prNumber: null,
  commitSha: null,
  deploymentUrl: null,
  workflowRunId: null,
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

async function findOwnershipIssueNumber({ owner, repo, fetchImpl }) {
  const query = encodeURIComponent(`repo:${owner}/${repo} type:issue in:title "${OWNERSHIP_ISSUE_TITLE}"`);
  const response = await fetchImpl(`/search/issues?q=${query}`);
  if (!response.ok) return null;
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

/** @returns {Promise<typeof EMPTY_OWNERSHIP>} */
export async function getOwnership(ctx) {
  const number = await findOwnershipIssueNumber(ctx);
  if (number === null) return { ...EMPTY_OWNERSHIP };
  const response = await ctx.fetchImpl(`/repos/${ctx.owner}/${ctx.repo}/issues/${number}`);
  if (!response.ok) return { ...EMPTY_OWNERSHIP };
  const json = await response.json();
  return parseOwnershipBody(json.body);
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
