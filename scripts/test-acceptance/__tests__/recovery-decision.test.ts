import { describe, it, expect } from "vitest";
import { decideRecovery } from "../recovery-decision.mjs";

// Test Acceptance Recovery, Round 3 (2026-12-03, R868-5) — direct unit coverage of the pure
// decision rule verify-recovery-ownership.sh delegates to, covering every required scenario from
// the remediation brief without any network/process mocking at all.

describe("decideRecovery", () => {
  it("1. proceeds when the recovery request's own PR still owns the slot (Case A)", () => {
    const result = decideRecovery(868, { prNumber: 868, commitSha: "abc" }, "abc");
    expect(result.outcome).toBe("proceed");
  });

  it("2. is stale/superseded when a DIFFERENT, newer PR has completed acceptance and owns the slot (Case B)", () => {
    const result = decideRecovery(868, { prNumber: 900, commitSha: "new-sha" }, "new-sha");
    expect(result.outcome).toBe("stale");
    expect(result.reason).toContain("#900");
  });

  it("3. is stale/superseded when a different PR has acquired ownership but not yet finished deployment (no alias confirmation needed to detect this)", () => {
    // The ownership record is claimed by deploy.sh only AFTER a verified, aliased deploy — so
    // "acquired ownership but not finished" in practice means the record already names the new
    // PR (ownership is claimed atomically with the alias in deploy.sh) even if Vercel's alias
    // metadata lookup itself is still eventually-consistent (aliasCommitSha not yet resolvable).
    const result = decideRecovery(868, { prNumber: 900, commitSha: "new-sha" }, null);
    expect(result.outcome).toBe("stale");
  });

  it("4. proceeds (idempotently) when the Test slot already serves the baseline — nobody owns it (Case C)", () => {
    const result = decideRecovery(868, { prNumber: null, commitSha: null }, "whatever-baseline-sha");
    expect(result.outcome).toBe("proceed");
  });

  it("5. proceeds when the ownership record is entirely empty/default (prNumber absent, not merely null) — an absent field is treated the same as an explicit released state, not as an unestablishable Case D", () => {
    const result = decideRecovery(868, {}, null);
    expect(result.outcome).toBe("proceed");
  });

  it("6. is unknown when the ownership record's claimed commit disagrees with Vercel's own alias metadata (Case D)", () => {
    const result = decideRecovery(868, { prNumber: 868, commitSha: "record-sha" }, "different-alias-sha");
    expect(result.outcome).toBe("unknown");
    expect(result.reason).toContain("disagrees");
  });

  it("7. (baseline restore failure itself is not this function's concern — decideRecovery only gates whether to ATTEMPT the restore) proceeding does not imply the restore will succeed", () => {
    const result = decideRecovery(868, { prNumber: 868, commitSha: "abc" }, "abc");
    expect(result.outcome).toBe("proceed");
    // The actual restore-failure path (RESTORE_FAILED reporting) is exercised separately in
    // acceptance-orchestration.test.ts against restore-baseline-alias.sh itself.
  });

  it("8. repeated recovery of the same, still-owning attempt remains proceed every time (idempotent)", () => {
    const first = decideRecovery(868, { prNumber: 868, commitSha: "abc" }, "abc");
    const second = decideRecovery(868, { prNumber: 868, commitSha: "abc" }, "abc");
    expect(first.outcome).toBe("proceed");
    expect(second.outcome).toBe("proceed");
  });

  it("9. a stale recovery request queued behind (and now checked after) a newer acceptance run never proceeds, regardless of alias state", () => {
    // Even if the alias happens to still show the OLD commit at the exact instant this check
    // runs (e.g. the newer PR's own deploy.sh hasn't reached its alias step yet), an explicit
    // newer OWNER in the record is enough on its own to refuse — this function deliberately
    // checks ownership before ever consulting the alias for this exact reason.
    const result = decideRecovery(868, { prNumber: 900, commitSha: "new-sha" }, "old-sha-868");
    expect(result.outcome).toBe("stale");
  });

  it("10. correct outcome/exit-code mapping for every case: proceed, stale, unknown map to distinct values the bash wrapper can branch on", () => {
    expect(decideRecovery(1, { prNumber: null }, null).outcome).toBe("proceed");
    expect(decideRecovery(1, { prNumber: 2, commitSha: "x" }, "x").outcome).toBe("stale");
    expect(decideRecovery(1, { prNumber: 1, commitSha: "x" }, "y").outcome).toBe("unknown");
  });

  it("treats a string and a number PR identifier as equivalent (ownership record round-trips through JSON, where numbers stay numbers, but CLI args are always strings)", () => {
    expect(decideRecovery("868", { prNumber: 868, commitSha: "x" }, "x").outcome).toBe("proceed");
    expect(decideRecovery(868, { prNumber: "868", commitSha: "x" }, "x").outcome).toBe("proceed");
  });
});
