import { describe, it, expect } from "vitest";
import { compareOpportunityShares, type OpportunitySeasonFacts } from "../opportunity-share-comparison";

function facts(leagueSeasonId: string, totalPlayers: number, playersWithoutCoreOpportunity: number): OpportunitySeasonFacts {
  return { leagueSeasonId, totalPlayers, playersWithoutCoreOpportunity };
}

/**
 * Gate E W3 — E03 remediation (2026-11-30). `compareOpportunityShares()` replaces a raw-count
 * comparison across differently-sized populations with a denominator-normalised share
 * comparison, expressed in percentage points — and must treat a genuinely recorded zero as a
 * valid, usable baseline rather than conflating it with "no data".
 */
describe("compareOpportunityShares — denominator-aware, zero-baseline-aware comparator", () => {
  it("7/20 (previous) vs 3/22 (current) produces a -21.4 percentage point change, not a raw-count delta of -4", () => {
    const result = compareOpportunityShares(facts("current", 22, 3), facts("previous", 20, 7));
    expect(result.status).toBe("AVAILABLE");
    if (result.status !== "AVAILABLE") throw new Error("unreachable");
    expect(result.currentSharePct).toBeCloseTo(13.636363636, 5);
    expect(result.previousSharePct).toBeCloseTo(35.0, 5);
    expect(result.percentagePointChange).toBeCloseTo(-21.363636, 3);
    expect(Number(result.percentagePointChange.toFixed(1))).toBe(-21.4);
  });

  it("a genuine zero PREVIOUS baseline (0/20) remains a valid, usable comparator", () => {
    const result = compareOpportunityShares(facts("current", 22, 3), facts("previous", 20, 0));
    expect(result.status).toBe("AVAILABLE");
    if (result.status !== "AVAILABLE") throw new Error("unreachable");
    expect(result.previousSharePct).toBe(0);
    expect(result.percentagePointChange).toBeGreaterThan(0);
  });

  it("a genuine zero CURRENT value (0/22) remains a valid, usable comparator", () => {
    const result = compareOpportunityShares(facts("current", 22, 0), facts("previous", 20, 7));
    expect(result.status).toBe("AVAILABLE");
    if (result.status !== "AVAILABLE") throw new Error("unreachable");
    expect(result.currentSharePct).toBe(0);
    expect(result.percentagePointChange).toBeLessThan(0);
  });

  it("no previous season at all -> no comparison, never a fabricated zero baseline", () => {
    const result = compareOpportunityShares(facts("current", 22, 3), null);
    expect(result.status).toBe("UNAVAILABLE");
    if (result.status !== "UNAVAILABLE") throw new Error("unreachable");
    expect(result.reason).toContain("No earlier finalised league season");
  });

  it("previous season with an unknown/zero denominator (0/0) -> no comparison", () => {
    const result = compareOpportunityShares(facts("current", 22, 3), facts("previous", 0, 0));
    expect(result.status).toBe("UNAVAILABLE");
  });

  it("current season with an unknown/zero denominator (3/0) -> no comparison, no divide-by-zero", () => {
    const result = compareOpportunityShares(facts("current", 0, 3), facts("previous", 20, 7));
    expect(result.status).toBe("UNAVAILABLE");
  });

  it("comparing a season against itself (identical league season id) -> no misleading comparison", () => {
    const result = compareOpportunityShares(facts("same-season", 22, 3), facts("same-season", 22, 3));
    expect(result.status).toBe("UNAVAILABLE");
    if (result.status !== "UNAVAILABLE") throw new Error("unreachable");
    expect(result.reason).toContain("two distinct league seasons");
  });
});
