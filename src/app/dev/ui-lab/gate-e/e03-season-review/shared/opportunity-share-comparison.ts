import type { OpportunityDistributionInput } from "@/lib/season/season-review-view-model";

/**
 * Gate E W3 — E03 directional comparator math (UI-Lab-only, not a production change).
 * Remediation (2026-11-30, see `docs/ui-lab/gate-e-w3-candidates/REVIEW_RECORD.md` "Remediation
 * review"): the comparator previously passed raw `playersWithoutCoreOpportunity` counts from two
 * seasons with different `totalPlayers` denominators straight into `DeltaMetric`. Comparing raw
 * counts across differently-sized populations is misleading — this computes the actual
 * comparable measure (the SHARE of players without core opportunity, as a percentage) and the
 * resulting change expressed in percentage points, which stays valid across differing squad
 * sizes. Pure arithmetic on two already-canonical `OpportunityDistributionInput` facts the real
 * selector's own input already carries; no new domain calculation, no second story-selection
 * engine.
 */
export type OpportunitySeasonFacts = { leagueSeasonId: string } & OpportunityDistributionInput;

export type OpportunityShareComparison =
  | {
      status: "AVAILABLE";
      /** Share of players without core opportunity, as a percentage (0-100) of that season's own total. */
      currentSharePct: number;
      previousSharePct: number;
      /** `currentSharePct - previousSharePct`, in percentage points — never a relative ("X% more/fewer") change. */
      percentagePointChange: number;
    }
  | { status: "UNAVAILABLE"; reason: string };

/**
 * A valid comparator requires: two distinct league seasons, the same metric definition (both
 * inputs are typed `OpportunityDistributionInput` from the one selector contract, so this is
 * guaranteed by construction here), and a known, positive denominator in both seasons. A
 * genuinely recorded zero (`playersWithoutCoreOpportunity === 0`) is a valid comparator value —
 * it is never treated as "unavailable" merely because the canonical story selector would omit a
 * story for that season (`buildSeasonReviewViewModel()`'s own eligibility rule is a story-display
 * decision, not a fact-availability decision — the two must not be conflated).
 */
export function compareOpportunityShares(current: OpportunitySeasonFacts, previous: OpportunitySeasonFacts | null): OpportunityShareComparison {
  if (current.totalPlayers <= 0) {
    return { status: "UNAVAILABLE", reason: "This season has no eligible players recorded yet." };
  }
  if (!previous) {
    return { status: "UNAVAILABLE", reason: "No earlier finalised league season exists for this organisation yet." };
  }
  if (previous.totalPlayers <= 0) {
    return { status: "UNAVAILABLE", reason: "The previous season has no eligible players recorded." };
  }
  if (previous.leagueSeasonId === current.leagueSeasonId) {
    return { status: "UNAVAILABLE", reason: "A comparator requires two distinct league seasons." };
  }

  const currentSharePct = (current.playersWithoutCoreOpportunity / current.totalPlayers) * 100;
  const previousSharePct = (previous.playersWithoutCoreOpportunity / previous.totalPlayers) * 100;

  return {
    status: "AVAILABLE",
    currentSharePct,
    previousSharePct,
    percentagePointChange: currentSharePct - previousSharePct,
  };
}
