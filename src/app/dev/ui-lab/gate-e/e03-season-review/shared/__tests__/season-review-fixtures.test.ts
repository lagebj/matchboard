import { describe, it, expect } from "vitest";
import { buildSeasonReviewViewModel } from "@/lib/season/season-review-view-model";
import { buildE03SparseFixture, buildE03RichFixture } from "../season-review-fixtures";

/**
 * Gate E W3 — E03 fixture integrity. Proves the fixtures actually exercise the real,
 * unmodified `buildSeasonReviewViewModel()` the way SOURCE_RECONCILIATION.md/CURRENT_STATE_AUDIT.md
 * claim, not just that the fixture object shapes compile.
 */
describe("E03 fixtures — real selector integration", () => {
  it("SPARSE: the real selector emits exactly two eligible stories, fewer than the 3-5 rich range", () => {
    const fixture = buildE03SparseFixture();
    const model = buildSeasonReviewViewModel(fixture.current);
    expect(model.stories.map((s) => s.family)).toEqual(["OPPORTUNITY_DISTRIBUTION", "UNRESOLVED_COACHING_THEMES"]);
    expect(model.stories.length).toBeLessThan(3);
    expect(fixture.previous).toBeNull();
  });

  it("SPARSE: every other family is genuinely empty, never padded", () => {
    const fixture = buildE03SparseFixture();
    expect(fixture.current.supportMovementConcentration.totalMovements).toBe(0);
    expect(fixture.current.positionalBreadthDevelopment.playersWithEstablishedTrend).toBe(0);
    expect(fixture.current.positionalBreadthDevelopment.playersWithEmergingSignal).toBe(0);
    expect(fixture.current.recurringTeamPatterns.recurringPatternCount).toBe(0);
  });

  it("RICH: the real selector emits all five families in fixed order", () => {
    const fixture = buildE03RichFixture();
    const model = buildSeasonReviewViewModel(fixture.current);
    expect(model.stories.map((s) => s.family)).toEqual([
      "OPPORTUNITY_DISTRIBUTION",
      "SUPPORT_MOVEMENT_CONCENTRATION",
      "POSITIONAL_BREADTH_DEVELOPMENT",
      "RECURRING_TEAM_PATTERNS",
      "UNRESOLVED_COACHING_THEMES",
    ]);
  });

  it("RICH: the previous season's own real selector output is a genuine, independently different comparator", () => {
    const fixture = buildE03RichFixture();
    expect(fixture.previous).not.toBeNull();
    const currentModel = buildSeasonReviewViewModel(fixture.current);
    const previousModel = buildSeasonReviewViewModel(fixture.previous!);
    const currentOpportunity = currentModel.stories.find((s) => s.family === "OPPORTUNITY_DISTRIBUTION");
    const previousOpportunity = previousModel.stories.find((s) => s.family === "OPPORTUNITY_DISTRIBUTION");
    expect(currentOpportunity).toBeDefined();
    expect(previousOpportunity).toBeDefined();
    expect(currentOpportunity!.evidenceStatement).not.toEqual(previousOpportunity!.evidenceStatement);
  });

  it("RICH: teams, movement paths and development data are internally consistent with the selector input", () => {
    const fixture = buildE03RichFixture();
    const totalMovements = fixture.movementPaths.reduce((sum, p) => sum + p.count, 0);
    expect(totalMovements).toBe(fixture.current.supportMovementConcentration.totalMovements);
    expect(fixture.development.trendRollup.playersWithEstablishedTrend).toBe(fixture.current.positionalBreadthDevelopment.playersWithEstablishedTrend);
    expect(fixture.development.activeDevelopmentFocusCount).toBe(fixture.current.unresolvedCoachingThemes.activeDevelopmentFocusCount);
  });

  it("RICH: the Overview's movement-path and recurring-pattern counts reconcile exactly with the Teams-tab drilldown arrays (XR-A02)", () => {
    const fixture = buildE03RichFixture();
    expect(fixture.movementPaths.length).toBe(fixture.current.supportMovementConcentration.distinctMovementPaths);
    const totalRecurringPatterns = fixture.teams.reduce((sum, t) => sum + t.recurringPatterns.length, 0);
    expect(totalRecurringPatterns).toBe(fixture.current.recurringTeamPatterns.recurringPatternCount);
  });
});
