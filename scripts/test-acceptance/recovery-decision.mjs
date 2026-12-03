#!/usr/bin/env node
// Test Acceptance Recovery, Round 3/4 (2026-12-03, R868-5/R868-8) — pure decision logic for
// whether a manually-triggered Test-slot recovery request is still safe to act on, deliberately
// separated from all I/O (reading the ownership record, querying Vercel's alias) so it is
// directly unit-testable with no network or process mocking at all — see
// __tests__/recovery-decision.test.ts. verify-recovery-ownership.sh is the thin bash wrapper that
// gathers the real inputs (the ownership diagnostic result, the alias's actual current commit +
// git ref) and pipes them through this.
//
// Round 4 (R868-8) rewrite: Round 3's version treated "no owner recorded" as unconditionally safe
// to restore, and treated an unreadable ownership record identically to a genuinely released one
// (both collapsed to the same EMPTY_OWNERSHIP shape). Neither is safe — a missing record could
// mean "a PR deployed successfully but its OWN ownership write failed" (exactly the R868-7
// permission gap, before it was fixed), not "nobody owns this." This version takes a richer
// ownership-read RESULT (distinguishing not_found/malformed/api_unavailable/api_denied from a
// genuinely found record) and the alias's git REF alongside its commit SHA (to tell "verified
// baseline" apart from "some PR's deployment" even with no ownership record to say whose), and
// implements the brief's decision table exactly:
//
//   | Ownership record      | Current Test state            | Decision |
//   |------------------------|-------------------------------|----------|
//   | Requested attempt      | Matching verified deployment  | proceed  |
//   | Different attempt      | Matching verified deployment  | stale    |
//   | Explicitly released    | Verified baseline              | proceed  |
//   | Missing                | Verified baseline              | proceed  |
//   | Missing                | PR deployment                  | unknown  |
//   | Malformed               | Any state                      | unknown  |
//   | Requested attempt      | Alias lookup fails             | unknown  |
//   | Requested attempt      | Different deployment           | unknown  |
//   | Different attempt      | Deployment identity unavailable| unknown  |
//   | API read fails          | Any state                      | unknown  |
//
// Usage: node recovery-decision.mjs <requested-pr-number> <ownership-result-json> <alias-info-json>
//   ownership-result-json: {"outcome":"found","ownership":{...}} | {"outcome":"not_found"|"malformed"|"api_unavailable"|"api_denied"}
//   alias-info-json: {"commitSha": string|null, "commitRef": string|null, "resolved": boolean}
// Prints one line: proceed | stale | unknown, followed by a human-readable reason on stderr.
// Exits: 0 (proceed), 2 (stale/superseded), 1 (unknown — never destructive).

/**
 * @param {string|number} requestedPrNumber
 * @param {{outcome: "found", ownership: {prNumber?: string|number|null, commitSha?: string|null}} | {outcome: "not_found"|"malformed"|"api_unavailable"|"api_denied"}} ownershipResult
 * @param {{commitSha: string|null, commitRef: string|null, resolved: boolean}} aliasInfo
 * @returns {{outcome: "proceed"|"stale"|"unknown", reason: string}}
 */
export function decideRecovery(requestedPrNumber, ownershipResult, aliasInfo) {
  // API read failures and malformed data are never proof of anything — always unknown, never
  // treated as "missing" (which would otherwise be conflated with a genuinely released slot).
  if (ownershipResult.outcome === "api_unavailable" || ownershipResult.outcome === "api_denied") {
    return {
      outcome: "unknown",
      reason: `The Test-slot ownership record could not be read (${ownershipResult.outcome}) — refusing to guess whether this is safe to restore.`,
    };
  }
  if (ownershipResult.outcome === "malformed") {
    return { outcome: "unknown", reason: "The Test-slot ownership record is malformed — refusing to guess whether this is safe to restore." };
  }

  const isVerifiedBaseline = aliasInfo.resolved && aliasInfo.commitRef === "HEAD";
  const aliasUnavailable = !aliasInfo.resolved;

  if (ownershipResult.outcome === "not_found") {
    // "Missing | Verified baseline | proceed" vs "Missing | PR deployment | unknown" — a missing
    // record is NOT by itself proof that nobody owns the slot (e.g. the PR's own ownership claim
    // may simply have failed) — only a VERIFIED baseline alias makes this safe.
    if (isVerifiedBaseline) {
      return { outcome: "proceed", reason: "No ownership record exists, and the Test alias is verified to already serve the baseline." };
    }
    return {
      outcome: "unknown",
      reason: "No ownership record exists, and the Test alias does not verifiably serve the baseline — refusing to guess whether this is safe to restore.",
    };
  }

  // ownershipResult.outcome === "found"
  const ownership = ownershipResult.ownership ?? {};
  const ownerPr = ownership.prNumber ?? null;
  const ownerSha = ownership.commitSha ?? null;
  const explicitlyReleased = ownerPr === null;

  if (explicitlyReleased) {
    // "Explicitly released | Verified baseline | proceed" — an explicit release is STILL not
    // proof Test serves the baseline on its own; independent alias verification is required.
    if (isVerifiedBaseline) {
      return { outcome: "proceed", reason: "The ownership record is explicitly released, and the Test alias is verified to already serve the baseline." };
    }
    return {
      outcome: "unknown",
      reason: aliasUnavailable
        ? "The ownership record is explicitly released, but the Test alias identity could not be resolved — refusing to guess."
        : "The ownership record is explicitly released, but the Test alias does not verifiably serve the baseline — refusing to guess.",
    };
  }

  // A specific PR is recorded as the current owner.
  if (String(ownerPr) !== String(requestedPrNumber)) {
    // "Different attempt | Deployment identity unavailable | unknown (report uncertainty)"
    if (aliasUnavailable) {
      return {
        outcome: "unknown",
        reason: `Test slot is recorded as owned by PR #${ownerPr}, but the current deployment's identity could not be verified — refusing to guess.`,
      };
    }
    // "Different attempt | Matching verified deployment | stale"
    return {
      outcome: "stale",
      reason: `Test slot is currently owned by PR #${ownerPr} (commit ${ownerSha ?? "unknown"}), not the requested PR #${requestedPrNumber}. Refusing to restore the baseline over a newer owner.`,
    };
  }

  // The record names THIS request's own PR.
  if (aliasUnavailable) {
    // "Requested attempt | Alias lookup fails | unknown"
    return {
      outcome: "unknown",
      reason: `Test slot is recorded as owned by the requested PR #${requestedPrNumber}, but the current deployment's identity could not be verified — refusing to guess.`,
    };
  }
  if (!ownerSha || ownerSha !== aliasInfo.commitSha) {
    // "Requested attempt | Different deployment | unknown" — also covers an incomplete
    // ("transitioning") record, where ownerSha is still null.
    return {
      outcome: "unknown",
      reason: `Ownership record (commit ${ownerSha ?? "unknown"}) disagrees with the deployment Vercel's alias currently serves (commit ${aliasInfo.commitSha ?? "unknown"}). Manual investigation required.`,
    };
  }

  // "Requested attempt | Matching verified deployment | proceed"
  return {
    outcome: "proceed",
    reason: `PR #${requestedPrNumber} still owns the Test slot, and the deployment identity is verified — safe to restore.`,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [, , requestedPrNumber, ownershipResultJson, aliasInfoJson] = process.argv;
  if (!requestedPrNumber || !ownershipResultJson || !aliasInfoJson) {
    console.error("Usage: recovery-decision.mjs <requested-pr-number> <ownership-result-json> <alias-info-json>");
    process.exit(1);
  }
  let ownershipResult;
  let aliasInfo;
  try {
    ownershipResult = JSON.parse(ownershipResultJson);
    aliasInfo = JSON.parse(aliasInfoJson);
  } catch {
    console.error("Could not parse the ownership result or alias info JSON — refusing to guess. Manual investigation required.");
    process.exit(1);
  }
  const { outcome, reason } = decideRecovery(requestedPrNumber, ownershipResult, aliasInfo);
  console.log(outcome);
  console.error(reason);
  process.exit(outcome === "proceed" ? 0 : outcome === "stale" ? 2 : 1);
}
