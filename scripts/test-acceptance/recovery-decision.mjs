#!/usr/bin/env node
// Test Acceptance Recovery, Rounds 3-5 (2026-12-03, R868-5/8/10/11) — the shared, pure decision
// layer for EVERY operation that might restore the shared Test slot to the baseline: PR-close
// cleanup (cleanup.sh, R868-10) and manual recovery (verify-recovery-ownership.sh, R868-11). Both
// callers funnel through `decideRestoreBaseline` below rather than each encoding their own,
// subtly different ownership rule — see this repo's PR #868 Round 5 brief, section 1
// ("Architecture: one authoritative ownership contract"). Deliberately separated from all I/O
// (reading the ownership record, querying Vercel's alias) so it is directly unit-testable with no
// network or process mocking at all — see __tests__/recovery-decision.test.ts.
//
// Despite the filename (kept from Round 3 to avoid an unnecessary rename across every caller,
// test, and doc reference — see the Round 5 brief's own "avoid unnecessary rewrites" guidance),
// this module is no longer specific to the manually-triggered recovery workflow: normal PR-close
// cleanup uses the exact same function and exit-code contract via verify-recovery-ownership.sh.
//
// Round 5 (R868-10/11) rewrite: Round 4's `decideRecovery` only ever compared a bare PR number —
// correct for telling "a different PR owns this" (R868-10's own failure scenario: PR A closes
// while PR B legitimately owns the slot) but NOT sufficient for telling "an OLDER, already-
// superseded run of the SAME PR" apart from "the CURRENT, legitimate run of that same PR"
// (R868-11's failure scenario: PR A's run 100 is interrupted, PR A's run 101 later succeeds, and a
// stale recovery request for run 100 must not be allowed to destroy run 101's valid deployment —
// matching PR number and even commit SHA alone cannot catch this, since both runs share both).
//
// `decideRestoreBaseline` takes a REQUESTED identity that is either PR-level only (`{prNumber}`
// — all PR-close cleanup ever has, since the `closed` event is PR-scoped, not attempt-scoped) or
// fully attempt-qualified (`{prNumber, workflowRunId, workflowRunAttempt}` — what manual recovery
// must now supply, R868-11), and returns one of four explicit outcomes:
//
//   PROCEED  — the requested operation (restore to baseline) is authorized for the verified
//              current state; the caller should actually perform the restore.
//   NO_OP    — Test already verifiably serves the baseline; nothing needs to change. NOT the same
//              as PROCEED — the Round 5 brief is explicit that NO_OP must never be read as
//              authorization to mutate anything; the caller should skip the restore call entirely
//              (Case C: "do not perform unnecessary shared restoration").
//   STALE    — a different PR, or a different (newer) attempt of the SAME PR, currently owns the
//              slot; the caller must never modify Test.
//   UNKNOWN  — required evidence (the ownership record, the alias's real state, the requested
//              attempt's own identity) is missing, contradictory, or unavailable; fails closed —
//              the caller must never modify Test, and for Neon-branch deletion specifically, must
//              not delete anything that might still be referenced (see cleanup.sh).
//
// Usage: node recovery-decision.mjs <requested-identity-json> <ownership-result-json> <alias-info-json>
//   requested-identity-json: {"prNumber": string|number, "workflowRunId"?: string|number|null,
//                             "workflowRunAttempt"?: string|number|null}
//   ownership-result-json:   {"outcome":"found","ownership":{...}} |
//                            {"outcome":"not_found"|"malformed"|"api_unavailable"|"api_denied"}
//   alias-info-json:         {"commitSha": string|null, "commitRef": string|null, "resolved": boolean}
// Prints one line: PROCEED | NO_OP | STALE | UNKNOWN, followed by a human-readable reason on stderr.
// Exits: 0 (PROCEED), 3 (NO_OP), 2 (STALE), 1 (UNKNOWN — never destructive).

export const DECISION = Object.freeze({
  PROCEED: "PROCEED",
  NO_OP: "NO_OP",
  STALE: "STALE",
  UNKNOWN: "UNKNOWN",
});

const EXIT_CODE = Object.freeze({
  [DECISION.PROCEED]: 0,
  [DECISION.NO_OP]: 3,
  [DECISION.STALE]: 2,
  [DECISION.UNKNOWN]: 1,
});

/**
 * @typedef {Object} RequestedIdentity
 * @property {string|number} prNumber
 * @property {string|number|null} [workflowRunId] Omit/null for a PR-level-only request
 *   (PR-close cleanup, R868-10) — only PR-number matching is then required. Provide to also
 *   require an exact attempt match (manual recovery, R868-11).
 * @property {string|number|null} [workflowRunAttempt] Only consulted if `workflowRunId` is also
 *   provided.
 *
 * @typedef {Object} OwnershipResult
 * @property {"found"|"not_found"|"malformed"|"api_unavailable"|"api_denied"} outcome
 * @property {{prNumber?: string|number|null, commitSha?: string|null, workflowRunId?: string|number|null, workflowRunAttempt?: string|number|null, status?: string}} [ownership]
 *
 * @typedef {Object} EnvironmentState
 * @property {string|null} commitSha Vercel's own recorded commit SHA for whatever the Test
 *   alias currently resolves to.
 * @property {string|null} commitRef Vercel's own recorded git ref for the same deployment —
 *   `"HEAD"` marks a verified baseline deploy (see vercel-api.sh's own comment); any other value
 *   marks some PR's own acceptance deploy.
 * @property {boolean} resolved `false` if the alias lookup itself failed.
 *
 * @param {{requested: RequestedIdentity, ownershipResult: OwnershipResult, environment: EnvironmentState}} params
 * @returns {{decision: "PROCEED"|"NO_OP"|"STALE"|"UNKNOWN", reason: string}}
 */
export function decideRestoreBaseline({ requested, ownershipResult, environment }) {
  // API read failures and malformed data are never proof of anything — always UNKNOWN, never
  // treated as "missing" (which would otherwise be conflated with a genuinely released slot).
  if (ownershipResult.outcome === "api_unavailable" || ownershipResult.outcome === "api_denied") {
    return {
      decision: DECISION.UNKNOWN,
      reason: `The Test-slot ownership record could not be read (${ownershipResult.outcome}) — refusing to guess whether this is safe to restore.`,
    };
  }
  if (ownershipResult.outcome === "malformed") {
    return { decision: DECISION.UNKNOWN, reason: "The Test-slot ownership record is malformed — refusing to guess whether this is safe to restore." };
  }

  const isVerifiedBaseline = environment.resolved && environment.commitRef === "HEAD";
  const environmentUnavailable = !environment.resolved;

  if (ownershipResult.outcome === "not_found") {
    // "Missing | Verified baseline | NO_OP" vs "Missing | PR deployment | UNKNOWN" — a missing
    // record is NOT by itself proof that nobody owns the slot (e.g. the owner's own ownership
    // claim may simply have failed, R868-7) — only a VERIFIED baseline alias makes this safe.
    if (isVerifiedBaseline) {
      return { decision: DECISION.NO_OP, reason: "No ownership record exists, and Test already verifiably serves the baseline." };
    }
    return {
      decision: DECISION.UNKNOWN,
      reason: "No ownership record exists, and Test does not verifiably serve the baseline — refusing to guess whether this is safe to restore.",
    };
  }

  // ownershipResult.outcome === "found"
  const ownership = ownershipResult.ownership ?? {};
  const ownerPr = ownership.prNumber ?? null;
  const ownerSha = ownership.commitSha ?? null;
  const ownerRunId = ownership.workflowRunId ?? null;
  const ownerRunAttempt = ownership.workflowRunAttempt ?? null;
  const explicitlyReleased = ownerPr === null;

  if (explicitlyReleased) {
    // An explicit release is STILL not proof Test serves the baseline on its own — independent
    // alias verification is required either way.
    if (isVerifiedBaseline) {
      return { decision: DECISION.NO_OP, reason: "The ownership record is explicitly released, and Test already verifiably serves the baseline." };
    }
    return {
      decision: DECISION.UNKNOWN,
      reason: environmentUnavailable
        ? "The ownership record is explicitly released, but Test's alias identity could not be resolved — refusing to guess."
        : "The ownership record is explicitly released, but Test does not verifiably serve the baseline — refusing to guess.",
    };
  }

  // A specific PR is recorded as the current owner.
  const samePr = String(ownerPr) === String(requested.prNumber);

  if (!samePr) {
    if (environmentUnavailable) {
      return {
        decision: DECISION.UNKNOWN,
        reason: `Test is recorded as owned by PR #${ownerPr}, but the current deployment's identity could not be verified — refusing to guess.`,
      };
    }
    return {
      decision: DECISION.STALE,
      reason: `Test is currently owned by PR #${ownerPr} (commit ${ownerSha ?? "unknown"}), not the requested PR #${requested.prNumber}. Refusing to restore the baseline over a different owner.`,
    };
  }

  // Same PR number. If the requester specified an exact attempt (R868-11: manual recovery always
  // should), it must ALSO match the recorded owner's own attempt identity — same PR, a DIFFERENT
  // run (or run attempt) is still stale, which bare PR-number/commit-SHA matching alone cannot
  // catch (the exact R868-11 failure scenario: an interrupted run and its own later, successful
  // retry can share both).
  const requestSpecifiesAttempt = requested.workflowRunId !== undefined && requested.workflowRunId !== null;
  if (requestSpecifiesAttempt) {
    if (ownerRunId === null) {
      // The current owner's own record has no run identity recorded at all (e.g. a pre-R868-11
      // claim, or a transitioning claim written before this field existed) — cannot confirm this
      // IS or ISN'T the requested attempt. Never use PR number or commit SHA alone as proof.
      return {
        decision: DECISION.UNKNOWN,
        reason: `Test is recorded as owned by PR #${ownerPr}, but its ownership record has no workflow run identity to confirm this is (or isn't) the requested attempt — refusing to guess.`,
      };
    }
    const sameRun = String(ownerRunId) === String(requested.workflowRunId);
    const requestedAttemptGiven = requested.workflowRunAttempt !== undefined && requested.workflowRunAttempt !== null;
    const sameAttempt = !requestedAttemptGiven || String(ownerRunAttempt) === String(requested.workflowRunAttempt);
    if (!sameRun || !sameAttempt) {
      if (environmentUnavailable) {
        return {
          decision: DECISION.UNKNOWN,
          reason: `Test is recorded as owned by a different run of PR #${ownerPr} than the requested attempt, and the current deployment's identity could not be verified — refusing to guess.`,
        };
      }
      return {
        decision: DECISION.STALE,
        reason: `Test is currently owned by a different run (#${ownerRunId}${ownerRunAttempt ? `, attempt ${ownerRunAttempt}` : ""}) of PR #${ownerPr}, not the requested attempt (run #${requested.workflowRunId}${requestedAttemptGiven ? `, attempt ${requested.workflowRunAttempt}` : ""}). Refusing to restore the baseline over a newer attempt of the same PR.`,
      };
    }
  }

  // Either no specific attempt was requested (PR-close cleanup — PR-level identity is enough,
  // R868-10) or the exact requested attempt matches the recorded owner. Either way, now verify
  // the DEPLOYMENT identity actually agrees before treating this as safe to restore.
  if (environmentUnavailable) {
    return {
      decision: DECISION.UNKNOWN,
      reason: `Test is recorded as owned by the requested PR #${requested.prNumber}, but the current deployment's identity could not be verified — refusing to guess.`,
    };
  }
  if (ownership.status === "transitioning") {
    // An incomplete claim — written before the alias was (or wasn't yet) reassigned. Never
    // sufficient authorization for a destructive recovery on its own (R868-11's "requested attempt
    // is still transitioning" case) — the deployment-identity check below would fail anyway
    // (commitSha is null during "transitioning"), but this makes the reason explicit.
    return {
      decision: DECISION.UNKNOWN,
      reason: `PR #${requested.prNumber}'s own ownership record is still "transitioning" (an incomplete claim) — cannot confirm what Test currently serves. Refusing to guess.`,
    };
  }
  if (!ownerSha || ownerSha !== environment.commitSha) {
    return {
      decision: DECISION.UNKNOWN,
      reason: `Ownership record (commit ${ownerSha ?? "unknown"}) disagrees with the deployment Test's alias currently serves (commit ${environment.commitSha ?? "unknown"}). Manual investigation required.`,
    };
  }

  return {
    decision: DECISION.PROCEED,
    reason: `PR #${requested.prNumber} (the requested attempt) still owns Test, and the deployment identity is verified — safe to restore.`,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [, , requestedJson, ownershipResultJson, aliasInfoJson] = process.argv;
  if (!requestedJson || !ownershipResultJson || !aliasInfoJson) {
    console.error("Usage: recovery-decision.mjs <requested-identity-json> <ownership-result-json> <alias-info-json>");
    process.exit(1);
  }
  let requested;
  let ownershipResult;
  let environment;
  try {
    requested = JSON.parse(requestedJson);
    ownershipResult = JSON.parse(ownershipResultJson);
    environment = JSON.parse(aliasInfoJson);
  } catch {
    console.error("Could not parse the requested identity, ownership result, or alias info JSON — refusing to guess. Manual investigation required.");
    process.exit(1);
  }
  const { decision, reason } = decideRestoreBaseline({ requested, ownershipResult, environment });
  console.log(decision);
  console.error(reason);
  process.exit(EXIT_CODE[decision]);
}
