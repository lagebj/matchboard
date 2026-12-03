#!/usr/bin/env node
// Test Acceptance Recovery, Round 3 (2026-12-03, R868-5) — pure decision logic for whether a
// manually-triggered Test-slot recovery request is still safe to act on, deliberately separated
// from all I/O (reading the ownership record, querying Vercel's alias) so it is directly
// unit-testable with no network or process mocking at all — see
// __tests__/recovery-decision.test.ts. verify-recovery-ownership.sh is the thin bash wrapper that
// gathers the two real inputs (the ownership record, the alias's actual current commit) and pipes
// them through this.
//
// Usage: node recovery-decision.mjs <requested-pr-number> <ownership-json> [alias-commit-sha]
// Prints one line: proceed | stale | unknown, followed by a human-readable reason on stderr.
// Exits: 0 (proceed), 2 (stale/superseded — a different, newer PR owns the slot),
//        1 (unknown — ownership record missing/unparseable input, or it disagrees with Vercel's
//        own alias metadata enough that neither can be trusted blindly).

/**
 * @param {string|number} requestedPrNumber
 * @param {{prNumber?: string|number|null, commitSha?: string|null}} ownership
 * @param {string|null} aliasCommitSha Vercel's own recorded commit for whatever
 *   test.matchboard.football currently aliases to, or null if it could not be determined.
 * @returns {{outcome: "proceed"|"stale"|"unknown", reason: string}}
 */
export function decideRecovery(requestedPrNumber, ownership, aliasCommitSha) {
  const ownerPr = ownership?.prNumber ?? null;
  const ownerSha = ownership?.commitSha ?? null;

  // Case B: a different PR currently owns the slot — this request is stale/superseded. Checked
  // first: an explicit, different owner is the clearest signal, regardless of what the alias
  // itself currently shows (which this case deliberately never even needs to consult).
  if (ownerPr !== null && String(ownerPr) !== String(requestedPrNumber)) {
    return {
      outcome: "stale",
      reason: `Test slot is currently owned by PR #${ownerPr} (commit ${ownerSha ?? "unknown"}), not the requested PR #${requestedPrNumber}. Refusing to restore the baseline over a newer owner.`,
    };
  }

  // Case D: the ownership record claims a specific owner (this request's own PR, or it would
  // have matched Case B above) with a specific commit, but Vercel's own alias metadata disagrees
  // — the record itself may be stale or corrupted. Trust neither blindly.
  if (ownerPr !== null && ownerSha && aliasCommitSha && ownerSha !== aliasCommitSha) {
    return {
      outcome: "unknown",
      reason: `Ownership record (commit ${ownerSha}) disagrees with the deployment Vercel's alias currently serves (commit ${aliasCommitSha}). Manual investigation required.`,
    };
  }

  // Case A (this request's own PR still owns it) or Case C (nobody owns it — already baseline,
  // or never claimed at all): safe to proceed. Restoring over an unclaimed slot is never
  // destructive to a legitimate owner, by definition.
  return {
    outcome: "proceed",
    reason:
      ownerPr === null
        ? "No PR currently owns the Test slot — safe to restore the baseline."
        : `PR #${requestedPrNumber} still owns the Test slot — safe to restore.`,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [, , requestedPrNumber, ownershipJson, aliasCommitShaArg] = process.argv;
  if (!requestedPrNumber || !ownershipJson) {
    console.error("Usage: recovery-decision.mjs <requested-pr-number> <ownership-json> [alias-commit-sha]");
    process.exit(1);
  }
  let ownership;
  try {
    ownership = JSON.parse(ownershipJson);
  } catch {
    console.error("Could not parse the ownership record JSON — refusing to guess. Manual investigation required.");
    process.exit(1);
  }
  const aliasCommitSha = aliasCommitShaArg && aliasCommitShaArg.length > 0 ? aliasCommitShaArg : null;
  const { outcome, reason } = decideRecovery(requestedPrNumber, ownership, aliasCommitSha);
  console.log(outcome);
  console.error(reason);
  process.exit(outcome === "proceed" ? 0 : outcome === "stale" ? 2 : 1);
}
