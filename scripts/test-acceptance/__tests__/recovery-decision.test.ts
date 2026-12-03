import { describe, it, expect } from "vitest";
import { decideRestoreBaseline, DECISION } from "../recovery-decision.mjs";

// Test Acceptance Recovery, Round 5 (2026-12-03, R868-10/11) — direct unit coverage of the shared
// pure decision rule used by BOTH PR-close cleanup (R868-10, PR-level requests) and manual
// recovery (R868-11, attempt-level requests), covering every row of the remediation brief's own
// decision table and the consolidated lifecycle-validation scenarios (section 5).

function found(ownership: {
  prNumber?: number | string | null;
  commitSha?: string | null;
  workflowRunId?: number | string | null;
  workflowRunAttempt?: number | string | null;
  status?: string;
}) {
  return { outcome: "found" as const, ownership };
}
const notFound = { outcome: "not_found" as const };
const malformed = { outcome: "malformed" as const };
const apiUnavailable = { outcome: "api_unavailable" as const };
const apiDenied = { outcome: "api_denied" as const };

function alias(commitSha: string | null, commitRef: string | null) {
  return { commitSha, commitRef, resolved: true };
}
const aliasUnresolved = { commitSha: null, commitRef: null, resolved: false };
const BASELINE_REF = "HEAD"; // resolve_test_baseline_deployment_url's own established marker

// PR-level-only request (what PR-close cleanup always sends — the `closed` event carries no
// attempt identity, only a PR number).
function prOnly(prNumber: number | string) {
  return { prNumber };
}
// Attempt-qualified request (what manual recovery must now always send, R868-11).
function attempt(prNumber: number | string, workflowRunId: number | string, workflowRunAttempt?: number | string) {
  return { prNumber, workflowRunId, workflowRunAttempt: workflowRunAttempt ?? null };
}

describe("decideRestoreBaseline — decision table rows (PR-level requests)", () => {
  it("Requested | Matching verified deployment -> PROCEED", () => {
    const result = decideRestoreBaseline({ requested: prOnly(868), ownershipResult: found({ prNumber: 868, commitSha: "abc", status: "owned" }), environment: alias("abc", "fix/some-branch") });
    expect(result.decision).toBe(DECISION.PROCEED);
  });

  it("Different PR | Matching verified deployment -> STALE", () => {
    const result = decideRestoreBaseline({ requested: prOnly(868), ownershipResult: found({ prNumber: 900, commitSha: "new-sha", status: "owned" }), environment: alias("new-sha", "fix/other-branch") });
    expect(result.decision).toBe(DECISION.STALE);
    expect(result.reason).toContain("#900");
  });

  it("Explicitly released | Verified baseline -> NO_OP (never PROCEED — NO_OP must not be read as mutation authorization)", () => {
    const result = decideRestoreBaseline({ requested: prOnly(868), ownershipResult: found({ prNumber: null }), environment: alias("baseline-sha", BASELINE_REF) });
    expect(result.decision).toBe(DECISION.NO_OP);
  });

  it("Missing | Verified baseline -> NO_OP", () => {
    const result = decideRestoreBaseline({ requested: prOnly(868), ownershipResult: notFound, environment: alias("baseline-sha", BASELINE_REF) });
    expect(result.decision).toBe(DECISION.NO_OP);
  });

  it("(R868-8's central fix, retained) Missing | PR deployment -> UNKNOWN — a missing record is NOT proof of safety", () => {
    const result = decideRestoreBaseline({ requested: prOnly(868), ownershipResult: notFound, environment: alias("some-pr-sha", "fix/some-branch") });
    expect(result.decision).toBe(DECISION.UNKNOWN);
  });

  it("Malformed | Any state -> UNKNOWN", () => {
    const result = decideRestoreBaseline({ requested: prOnly(868), ownershipResult: malformed, environment: alias("baseline-sha", BASELINE_REF) });
    expect(result.decision).toBe(DECISION.UNKNOWN);
  });

  it("Requested | Alias lookup fails -> UNKNOWN", () => {
    const result = decideRestoreBaseline({ requested: prOnly(868), ownershipResult: found({ prNumber: 868, commitSha: "abc", status: "owned" }), environment: aliasUnresolved });
    expect(result.decision).toBe(DECISION.UNKNOWN);
  });

  it("Requested | Different deployment -> UNKNOWN", () => {
    const result = decideRestoreBaseline({ requested: prOnly(868), ownershipResult: found({ prNumber: 868, commitSha: "record-sha", status: "owned" }), environment: alias("different-alias-sha", "fix/some-branch") });
    expect(result.decision).toBe(DECISION.UNKNOWN);
    expect(result.reason).toContain("disagrees");
  });

  it("Different PR | Deployment identity unavailable -> UNKNOWN (report uncertainty, never STALE)", () => {
    const result = decideRestoreBaseline({ requested: prOnly(868), ownershipResult: found({ prNumber: 900, commitSha: "new-sha", status: "owned" }), environment: aliasUnresolved });
    expect(result.decision).toBe(DECISION.UNKNOWN);
  });

  it("API read fails (unavailable) | Any state -> UNKNOWN", () => {
    const result = decideRestoreBaseline({ requested: prOnly(868), ownershipResult: apiUnavailable, environment: alias("baseline-sha", BASELINE_REF) });
    expect(result.decision).toBe(DECISION.UNKNOWN);
  });

  it("API read fails (access denied) | Any state -> UNKNOWN", () => {
    const result = decideRestoreBaseline({ requested: prOnly(868), ownershipResult: apiDenied, environment: alias("baseline-sha", BASELINE_REF) });
    expect(result.decision).toBe(DECISION.UNKNOWN);
  });

  it("an incomplete ('transitioning') record for the requested PR is UNKNOWN, never PROCEED", () => {
    const result = decideRestoreBaseline({ requested: prOnly(868), ownershipResult: found({ prNumber: 868, commitSha: null, status: "transitioning" }), environment: alias("some-sha", "fix/some-branch") });
    expect(result.decision).toBe(DECISION.UNKNOWN);
  });

  it("treats a string and a number PR identifier as equivalent (ownership record round-trips through JSON; CLI args are always strings)", () => {
    expect(decideRestoreBaseline({ requested: prOnly("868"), ownershipResult: found({ prNumber: 868, commitSha: "x", status: "owned" }), environment: alias("x", "fix/b") }).decision).toBe(DECISION.PROCEED);
    expect(decideRestoreBaseline({ requested: prOnly(868), ownershipResult: found({ prNumber: "868", commitSha: "x", status: "owned" }), environment: alias("x", "fix/b") }).decision).toBe(DECISION.PROCEED);
  });
});

// R868-10: PR-close cleanup's own failure scenario and required test matrix.
describe("decideRestoreBaseline — R868-10 (PR-close cleanup, PR-level requests)", () => {
  it("1. Closing the current owner -> PROCEED (restore the baseline)", () => {
    const result = decideRestoreBaseline({ requested: prOnly(868), ownershipResult: found({ prNumber: 868, commitSha: "abc", status: "owned" }), environment: alias("abc", "fix/pr-868") });
    expect(result.decision).toBe(DECISION.PROCEED);
  });

  it("2. Closing a superseded PR (a different PR now owns Test) -> STALE, never touches the current deployment", () => {
    // The exact R868-10 failure scenario: PR A deploys and passes, PR B later deploys and passes,
    // PR A closes — A's cleanup must never restore over B's still-valid deployment.
    const result = decideRestoreBaseline({ requested: prOnly("A"), ownershipResult: found({ prNumber: "B", commitSha: "b-sha", status: "owned" }), environment: alias("b-sha", "fix/pr-b") });
    expect(result.decision).toBe(DECISION.STALE);
  });

  it("3. Closing a PR that never owned Test (nobody ever claimed it, and Test is NOT verifiably baseline) -> UNKNOWN, does not restore", () => {
    const result = decideRestoreBaseline({ requested: prOnly("never-deployed"), ownershipResult: notFound, environment: alias("someones-commit", "fix/other") });
    expect(result.decision).toBe(DECISION.UNKNOWN);
  });

  it("3b. Closing a PR that never owned Test, where Test IS verifiably at baseline -> NO_OP, safe", () => {
    const result = decideRestoreBaseline({ requested: prOnly("never-deployed"), ownershipResult: notFound, environment: alias("baseline-sha", BASELINE_REF) });
    expect(result.decision).toBe(DECISION.NO_OP);
  });

  it("4. Closing a PR when Test already serves the verified baseline -> NO_OP, safe", () => {
    const result = decideRestoreBaseline({ requested: prOnly(868), ownershipResult: found({ prNumber: null }), environment: alias("baseline-sha", BASELINE_REF) });
    expect(result.decision).toBe(DECISION.NO_OP);
  });

  it("5. Closing a PR while ownership is unknown -> UNKNOWN, fails closed", () => {
    const result = decideRestoreBaseline({ requested: prOnly(868), ownershipResult: apiUnavailable, environment: alias("whatever", "fix/x") });
    expect(result.decision).toBe(DECISION.UNKNOWN);
  });

  it("9. Vercel alias lookup failure prevents unsafe restoration (even though the ownership record itself matches)", () => {
    const result = decideRestoreBaseline({ requested: prOnly(868), ownershipResult: found({ prNumber: 868, commitSha: "abc", status: "owned" }), environment: aliasUnresolved });
    expect(result.decision).toBe(DECISION.UNKNOWN);
  });

  it("10. GitHub ownership-record failure prevents unsafe restoration", () => {
    const result = decideRestoreBaseline({ requested: prOnly(868), ownershipResult: apiDenied, environment: alias("whatever", "fix/x") });
    expect(result.decision).toBe(DECISION.UNKNOWN);
  });
});

// R868-11: manual recovery's own failure scenario and required test matrix — attempt-qualified
// requests, which must disambiguate two runs of the SAME PR that a bare PR-number-only request
// (cleanup's own shape) cannot.
describe("decideRestoreBaseline — R868-11 (manual recovery, attempt-qualified requests)", () => {
  it("1. Exact attempt matches current owner -> PROCEED", () => {
    const result = decideRestoreBaseline({
      requested: attempt("A", 100),
      ownershipResult: found({ prNumber: "A", commitSha: "sha-100", workflowRunId: 100, status: "owned" }),
      environment: alias("sha-100", "fix/pr-a"),
    });
    expect(result.decision).toBe(DECISION.PROCEED);
  });

  it("2. Same PR and commit, a NEWER run owns Test -> STALE, never destructive (the exact R868-11 failure scenario)", () => {
    // PR A's run 100 is interrupted; PR A's run 101 (same commit, re-labeled) later succeeds and
    // owns Test; a maintainer requests recovery for the OLD, dead run 100.
    const result = decideRestoreBaseline({
      requested: attempt("A", 100),
      ownershipResult: found({ prNumber: "A", commitSha: "same-sha", workflowRunId: 101, status: "owned" }),
      environment: alias("same-sha", "fix/pr-a"),
    });
    expect(result.decision).toBe(DECISION.STALE);
    expect(result.reason).toContain("101");
  });

  it("3. Same PR and run ID, a different run ATTEMPT owns Test (a manual re-run) -> STALE", () => {
    const result = decideRestoreBaseline({
      requested: attempt("A", 100, 1),
      ownershipResult: found({ prNumber: "A", commitSha: "sha", workflowRunId: 100, workflowRunAttempt: 2, status: "owned" }),
      environment: alias("sha", "fix/pr-a"),
    });
    expect(result.decision).toBe(DECISION.STALE);
  });

  it("4. Same PR, a newer COMMIT owns Test -> STALE (different run id implied by a genuinely newer deploy)", () => {
    const result = decideRestoreBaseline({
      requested: attempt("A", 100),
      ownershipResult: found({ prNumber: "A", commitSha: "newer-sha", workflowRunId: 102, status: "owned" }),
      environment: alias("newer-sha", "fix/pr-a"),
    });
    expect(result.decision).toBe(DECISION.STALE);
  });

  it("5. A different PR owns Test -> STALE", () => {
    const result = decideRestoreBaseline({
      requested: attempt("A", 100),
      ownershipResult: found({ prNumber: "B", commitSha: "b-sha", workflowRunId: 200, status: "owned" }),
      environment: alias("b-sha", "fix/pr-b"),
    });
    expect(result.decision).toBe(DECISION.STALE);
  });

  it("6. Ownership record has no workflow run ID at all -> UNKNOWN, never guess it matches", () => {
    const result = decideRestoreBaseline({
      requested: attempt("A", 100),
      ownershipResult: found({ prNumber: "A", commitSha: "sha", workflowRunId: null, status: "owned" }),
      environment: alias("sha", "fix/pr-a"),
    });
    expect(result.decision).toBe(DECISION.UNKNOWN);
  });

  it("7. Ownership record has no deployment identity (commitSha null — still transitioning) -> UNKNOWN", () => {
    const result = decideRestoreBaseline({
      requested: attempt("A", 100),
      ownershipResult: found({ prNumber: "A", commitSha: null, workflowRunId: 100, status: "transitioning" }),
      environment: alias("sha", "fix/pr-a"),
    });
    expect(result.decision).toBe(DECISION.UNKNOWN);
  });

  it("8. Requested attempt is still transitioning -> UNKNOWN, never treated as sufficient authorization", () => {
    const result = decideRestoreBaseline({
      requested: attempt("A", 100),
      ownershipResult: found({ prNumber: "A", commitSha: null, workflowRunId: 100, status: "transitioning" }),
      environment: aliasUnresolved,
    });
    expect(result.decision).toBe(DECISION.UNKNOWN);
  });

  it("9. Current deployment differs from the requested attempt's own recorded commit -> UNKNOWN", () => {
    const result = decideRestoreBaseline({
      requested: attempt("A", 100),
      ownershipResult: found({ prNumber: "A", commitSha: "recorded-sha", workflowRunId: 100, status: "owned" }),
      environment: alias("different-sha", "fix/pr-a"),
    });
    expect(result.decision).toBe(DECISION.UNKNOWN);
  });

  it("10. Repeated recovery for an already-restored attempt is idempotent (NO_OP both times)", () => {
    const req = { requested: attempt("A", 100), ownershipResult: found({ prNumber: null }), environment: alias("baseline-sha", BASELINE_REF) };
    expect(decideRestoreBaseline(req).decision).toBe(DECISION.NO_OP);
    expect(decideRestoreBaseline(req).decision).toBe(DECISION.NO_OP);
  });

  it("11. Recovery after a failed deployment that never acquired the alias (ownership never claimed, Test is baseline) -> NO_OP", () => {
    const result = decideRestoreBaseline({ requested: attempt("A", 100), ownershipResult: notFound, environment: alias("baseline-sha", BASELINE_REF) });
    expect(result.decision).toBe(DECISION.NO_OP);
  });

  it("12. Recovery after a newer acceptance attempt superseded an interrupted one -> STALE", () => {
    const result = decideRestoreBaseline({
      requested: attempt("A", 100),
      ownershipResult: found({ prNumber: "A", commitSha: "sha", workflowRunId: 101, status: "owned" }),
      environment: alias("sha", "fix/pr-a"),
    });
    expect(result.decision).toBe(DECISION.STALE);
  });
});

describe("decideRestoreBaseline — never uses PR number or commit SHA alone as proof of attempt identity", () => {
  it("same PR, same commit SHA, but the recorded run id differs from the requested one -> STALE, not PROCEED", () => {
    // The precise case bare PR+commit matching (Round 3/4's own design) could not catch.
    const result = decideRestoreBaseline({
      requested: attempt("A", 100),
      ownershipResult: found({ prNumber: "A", commitSha: "identical-commit", workflowRunId: 101, status: "owned" }),
      environment: alias("identical-commit", "fix/pr-a"),
    });
    expect(result.decision).toBe(DECISION.STALE);
  });
});
