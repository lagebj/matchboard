import { describe, it, expect } from "vitest";
import { decideRecovery } from "../recovery-decision.mjs";

// Test Acceptance Recovery, Round 4 (2026-12-03, R868-8) — direct unit coverage of the pure
// decision rule verify-recovery-ownership.sh delegates to, covering every row of the remediation
// brief's own decision table without any network/process mocking at all.
//
// Helper constructors keep each test's intent readable against the richer, discriminated-union
// shapes decideRecovery now takes (ownershipResult, aliasInfo) instead of Round 3's flat values.

function found(ownership: { prNumber?: number | string | null; commitSha?: string | null }) {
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

describe("decideRecovery — decision table rows", () => {
  it("Requested attempt | Matching verified deployment -> proceed", () => {
    const result = decideRecovery(868, found({ prNumber: 868, commitSha: "abc" }), alias("abc", "fix/some-branch"));
    expect(result.outcome).toBe("proceed");
  });

  it("Different attempt | Matching verified deployment -> stale", () => {
    const result = decideRecovery(868, found({ prNumber: 900, commitSha: "new-sha" }), alias("new-sha", "fix/other-branch"));
    expect(result.outcome).toBe("stale");
    expect(result.reason).toContain("#900");
  });

  it("Explicitly released | Verified baseline -> proceed", () => {
    const result = decideRecovery(868, found({ prNumber: null }), alias("baseline-sha", BASELINE_REF));
    expect(result.outcome).toBe("proceed");
  });

  it("Missing | Verified baseline -> proceed", () => {
    const result = decideRecovery(868, notFound, alias("baseline-sha", BASELINE_REF));
    expect(result.outcome).toBe("proceed");
  });

  it("Missing | PR deployment -> unknown (R868-8's central fix: a missing record is NOT proof of safety)", () => {
    const result = decideRecovery(868, notFound, alias("some-pr-sha", "fix/some-branch"));
    expect(result.outcome).toBe("unknown");
  });

  it("Malformed | Any state -> unknown", () => {
    const result = decideRecovery(868, malformed, alias("baseline-sha", BASELINE_REF));
    expect(result.outcome).toBe("unknown");
  });

  it("Requested attempt | Alias lookup fails -> unknown", () => {
    const result = decideRecovery(868, found({ prNumber: 868, commitSha: "abc" }), aliasUnresolved);
    expect(result.outcome).toBe("unknown");
  });

  it("Requested attempt | Different deployment -> unknown", () => {
    const result = decideRecovery(868, found({ prNumber: 868, commitSha: "record-sha" }), alias("different-alias-sha", "fix/some-branch"));
    expect(result.outcome).toBe("unknown");
    expect(result.reason).toContain("disagrees");
  });

  it("Different attempt | Deployment identity unavailable -> unknown (report uncertainty, never stale)", () => {
    const result = decideRecovery(868, found({ prNumber: 900, commitSha: "new-sha" }), aliasUnresolved);
    expect(result.outcome).toBe("unknown");
  });

  it("API read fails (unavailable) | Any state -> unknown", () => {
    const result = decideRecovery(868, apiUnavailable, alias("baseline-sha", BASELINE_REF));
    expect(result.outcome).toBe("unknown");
  });

  it("API read fails (access denied) | Any state -> unknown", () => {
    const result = decideRecovery(868, apiDenied, alias("baseline-sha", BASELINE_REF));
    expect(result.outcome).toBe("unknown");
  });
});

describe("decideRecovery — the R868-8 failure scenario: a successful deploy whose OWN ownership write failed", () => {
  it("PR A is interrupted, PR B deploys successfully but its ownership write fails (record stays not_found), PR A's recovery must not proceed", () => {
    // PR B's deployment is real and aliased — the alias genuinely serves PR B's branch/commit —
    // but since its ownership claim never landed, the record is still not_found. A recovery
    // request for the OLD, dead PR A must see this as unknown, never as "nobody owns it."
    const result = decideRecovery(/* PR A */ 123, notFound, alias("pr-b-commit-sha", "feature/pr-b-branch"));
    expect(result.outcome).toBe("unknown");
  });
});

describe("decideRecovery — additional required scenarios", () => {
  it("explicitly released record is still not proof of baseline on its own — unavailable alias -> unknown, never proceed", () => {
    const result = decideRecovery(868, found({ prNumber: null }), aliasUnresolved);
    expect(result.outcome).toBe("unknown");
  });

  it("explicitly released record with alias resolved but NOT the baseline ref -> unknown, never proceed", () => {
    const result = decideRecovery(868, found({ prNumber: null }), alias("some-pr-sha", "fix/some-branch"));
    expect(result.outcome).toBe("unknown");
  });

  it("repeated recovery of the same, still-owning, verified attempt remains proceed every time (idempotent)", () => {
    const ownership = found({ prNumber: 868, commitSha: "abc" });
    const aliasInfo = alias("abc", "fix/some-branch");
    expect(decideRecovery(868, ownership, aliasInfo).outcome).toBe("proceed");
    expect(decideRecovery(868, ownership, aliasInfo).outcome).toBe("proceed");
  });

  it("a stale recovery request is refused even if the alias happens to still show the old commit at the exact instant checked", () => {
    // Ownership already names a newer owner; the function deliberately never needs to consult
    // the alias to refuse in this case (checked first, per its own comment).
    const result = decideRecovery(868, found({ prNumber: 900, commitSha: "new-sha" }), alias("old-sha-868", "fix/pr-868-branch"));
    expect(result.outcome).toBe("stale");
  });

  it("treats a string and a number PR identifier as equivalent (ownership record round-trips through JSON; CLI args are always strings)", () => {
    expect(decideRecovery("868", found({ prNumber: 868, commitSha: "x" }), alias("x", "fix/b")).outcome).toBe("proceed");
    expect(decideRecovery(868, found({ prNumber: "868", commitSha: "x" }), alias("x", "fix/b")).outcome).toBe("proceed");
  });

  it("an incomplete ('transitioning') record for the requested PR (no commitSha yet) is treated as unknown, never proceed", () => {
    const result = decideRecovery(868, found({ prNumber: 868, commitSha: null }), alias("some-sha", "fix/some-branch"));
    expect(result.outcome).toBe("unknown");
  });
});
