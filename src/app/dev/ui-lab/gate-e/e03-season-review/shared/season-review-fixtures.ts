import { QualitativeEvidencePhase } from "@/generated/prisma/enums";
import type { SeasonReviewViewModelInput } from "@/lib/season/season-review-view-model";
import type { SeasonReviewTeamSummary, SeasonReviewDevelopmentData } from "@/lib/season/get-season-review-data";
import type { MovementPathRow } from "@/lib/selection/get-season-overview";
import type { RecurringThemePhaseSummary } from "@/lib/evidence/recurring-theme-facts";
import type { SeasonTrendRollup } from "@/lib/season/get-season-trend-rollup";

/**
 * Gate E W3 — E03 (Season Review / "Story-first season evidence"). Fixed, non-`Date.now()`
 * fixture data for `buildSeasonReviewViewModel()` (real, unmodified) and the real
 * `SeasonReviewTeams`/`SeasonReviewDevelopment` presentation. Every number here is a plain
 * invented-but-internally-consistent fixture fact -- it is fed through the real selector and
 * real presentation, never used to fabricate a pre-built story string.
 */

const CURRENT_SEASON_END = new Date("2027-06-07T00:00:00.000Z");

export type SeasonReviewFixtureScenario = {
  leagueSeasonId: string;
  leagueSeasonName: string;
  /** Input to the real `buildSeasonReviewViewModel()` for the selected league season. */
  current: SeasonReviewViewModelInput;
  /** A second, independently-finalised league season's own input -- when present, this candidate's
   * directional comparator panel runs the SAME real selector against it rather than inventing a
   * second calculation (XR-A01: "two compatible periods" is a valid comparator type). `null` when
   * no earlier finalised season exists for this organisation (first season -- no comparator). */
  previous: SeasonReviewViewModelInput | null;
  previousLeagueSeasonName: string | null;
  teams: SeasonReviewTeamSummary[];
  movementPaths: MovementPathRow[];
  development: SeasonReviewDevelopmentData;
};

function recurringPattern(partial: Partial<RecurringThemePhaseSummary> & Pick<RecurringThemePhaseSummary, "phase">): RecurringThemePhaseSummary {
  return {
    matchesWithWorking: 0,
    matchesWithProblem: 0,
    newestObservationDate: CURRENT_SEASON_END,
    consecutiveStreak: null,
    ...partial,
  };
}

function emptyTrendRollup(totalPlayersConsidered: number): SeasonTrendRollup {
  return { established: [], playersWithEstablishedTrend: 0, playersWithEmergingSignal: 0, totalPlayersConsidered };
}

/**
 * SPARSE: a league season with deliberately limited recorded evidence -- most families are
 * genuinely empty (never padded). Two families clear their eligibility bar (Opportunity
 * distribution: 1 of 9 players without core opportunity; Unresolved coaching themes: 1 active
 * focus), so the real selector emits exactly two stories -- fewer than the 3-5 rich range, never
 * padded to a fixed count (`season-review-fixtures.test.ts` asserts this exact pair). The
 * zero-story case (every family empty) is covered by a focused unit test on
 * `buildSeasonReviewViewModel()` itself rather than a second visual route (`09_SEASON_REVIEW.md`/
 * mission brief: "may be covered within focused component tests if a separate visual candidate
 * is not needed").
 */
export function buildE03SparseFixture(): SeasonReviewFixtureScenario {
  const leagueSeasonId = "gate-e-w3-e03-sparse-ls";

  const current: SeasonReviewViewModelInput = {
    leagueSeasonId,
    // Genuinely eligible (1 of 9 is a real, non-zero fact) -- not padded, but enough to keep this
    // one family's story and exercise the directional comparator panel's honest "no earlier
    // season" state below it.
    opportunityDistribution: { totalPlayers: 9, playersWithoutCoreOpportunity: 1 },
    supportMovementConcentration: { playersWithDisproportionateMovement: 0, totalMovements: 0, distinctMovementPaths: 0 },
    positionalBreadthDevelopment: { totalPlayers: 9, playersWithEstablishedTrend: 0, playersWithEmergingSignal: 0 },
    recurringTeamPatterns: { teamsConsidered: 1, recurringPatternCount: 0, newestObservationDate: null },
    unresolvedCoachingThemes: { activeDevelopmentFocusCount: 1, mostCommonCategoryLabel: null, mostCommonCategoryCount: 0 },
  };

  return {
    leagueSeasonId,
    leagueSeasonName: "Summer 2027 (first season)",
    current,
    // First recorded league season for this organisation -- genuinely no earlier season exists.
    previous: null,
    previousLeagueSeasonName: null,
    teams: [{ teamId: "team-fjellsiden", teamName: "Fjellsiden IF", supportSent: 0, supportReceived: 0, recurringPatterns: [] }],
    movementPaths: [],
    development: {
      trendRollup: emptyTrendRollup(9),
      activeDevelopmentFocusCount: 1,
      developmentFocusByCategory: [{ category: "BALL_CONTROL", label: "Ball control", count: 1 }],
      unresolvedNextFocus: [],
      developmentCycleReviews: [],
    },
  };
}

/**
 * RICH: enough real fixture facts for the real selector to emit all five families (3-5 stories),
 * plus a previous (already-finalised) league season with materially different numbers so the
 * directional comparator panel has a genuine XR-A01 baseline to compare against.
 */
export function buildE03RichFixture(): SeasonReviewFixtureScenario {
  const leagueSeasonId = "gate-e-w3-e03-rich-ls";
  const previousLeagueSeasonId = "gate-e-w3-e03-rich-ls-previous";

  const current: SeasonReviewViewModelInput = {
    leagueSeasonId,
    opportunityDistribution: { totalPlayers: 22, playersWithoutCoreOpportunity: 3 },
    // distinctMovementPaths/recurringPatternCount must reconcile exactly with `movementPaths`
    // and `fjellsidenPatterns`/`kvistenPatterns` below (XR-A02: "aggregates must reconcile to
    // the shown filter") -- asserted by season-review-fixtures.test.ts.
    supportMovementConcentration: { playersWithDisproportionateMovement: 2, totalMovements: 16, distinctMovementPaths: 2 },
    positionalBreadthDevelopment: { totalPlayers: 22, playersWithEstablishedTrend: 6, playersWithEmergingSignal: 3 },
    recurringTeamPatterns: { teamsConsidered: 2, recurringPatternCount: 2, newestObservationDate: new Date("2027-05-30T00:00:00.000Z") },
    unresolvedCoachingThemes: { activeDevelopmentFocusCount: 5, mostCommonCategoryLabel: "Ball control", mostCommonCategoryCount: 2 },
  };

  // Previous season: more players went without core opportunity -- a real, materially different
  // prior-period fact, not a manufactured "improvement" narrative.
  const previous: SeasonReviewViewModelInput = {
    leagueSeasonId: previousLeagueSeasonId,
    opportunityDistribution: { totalPlayers: 20, playersWithoutCoreOpportunity: 7 },
    supportMovementConcentration: { playersWithDisproportionateMovement: 3, totalMovements: 11, distinctMovementPaths: 4 },
    positionalBreadthDevelopment: { totalPlayers: 20, playersWithEstablishedTrend: 4, playersWithEmergingSignal: 2 },
    recurringTeamPatterns: { teamsConsidered: 2, recurringPatternCount: 2, newestObservationDate: new Date("2026-10-28T00:00:00.000Z") },
    unresolvedCoachingThemes: { activeDevelopmentFocusCount: 6, mostCommonCategoryLabel: "Decision making", mostCommonCategoryCount: 3 },
  };

  const fjellsidenPatterns: RecurringThemePhaseSummary[] = [
    recurringPattern({
      phase: QualitativeEvidencePhase.PRESSING,
      matchesWithWorking: 5,
      matchesWithProblem: 0,
      newestObservationDate: new Date("2027-05-23T00:00:00.000Z"),
      consecutiveStreak: { direction: "WORKING", count: 4 },
    }),
  ];
  const kvistenPatterns: RecurringThemePhaseSummary[] = [
    recurringPattern({
      phase: QualitativeEvidencePhase.DEFENSIVE_TRANSITION,
      matchesWithWorking: 0,
      matchesWithProblem: 3,
      newestObservationDate: new Date("2027-05-30T00:00:00.000Z"),
      consecutiveStreak: { direction: "PROBLEM", count: 3 },
    }),
  ];

  const movementPaths: MovementPathRow[] = [
    { fromTeamId: "team-kvisten", fromTeamName: "Kvisten IL", toTeamId: "team-fjellsiden", toTeamName: "Fjellsiden IF", role: "SUPPORT", count: 9, uniquePlayers: 4, lastUsed: new Date("2027-05-28T00:00:00.000Z") },
    { fromTeamId: "team-fjellsiden", fromTeamName: "Fjellsiden IF", toTeamId: "team-kvisten", toTeamName: "Kvisten IL", role: "SUPPORT", count: 7, uniquePlayers: 3, lastUsed: new Date("2027-05-20T00:00:00.000Z") },
  ];

  return {
    leagueSeasonId,
    leagueSeasonName: "Spring 2027",
    current,
    previous,
    previousLeagueSeasonName: "Autumn 2026 · Finalised",
    teams: [
      { teamId: "team-fjellsiden", teamName: "Fjellsiden IF", supportSent: 7, supportReceived: 9, recurringPatterns: fjellsidenPatterns },
      { teamId: "team-kvisten", teamName: "Kvisten IL", supportSent: 9, supportReceived: 7, recurringPatterns: kvistenPatterns },
    ],
    movementPaths,
    development: {
      trendRollup: {
        established: [
          { metricKey: "event_rate", direction: "UP", playerCount: 4 },
          { metricKey: "role_seconds", direction: "DOWN", playerCount: 2 },
        ],
        playersWithEstablishedTrend: 6,
        playersWithEmergingSignal: 3,
        totalPlayersConsidered: 22,
      },
      activeDevelopmentFocusCount: 5,
      developmentFocusByCategory: [
        { category: "BALL_CONTROL", label: "Ball control", count: 2 },
        { category: "DECISION_MAKING", label: "Decision making", count: 2 },
        { category: "RESET_AFTER_ERROR", label: "Reset after error", count: 1 },
      ],
      unresolvedNextFocus: [
        { title: "Build-up patience under press", body: "Three of the last four weekly reviews flagged rushed first touches under pressure in the build-up phase." },
      ],
      developmentCycleReviews: [
        { teamId: "team-fjellsiden", teamName: "Fjellsiden IF", windowLabel: "Apr – May 2027", summary: "Established pressing pattern persisted across the review window; no material regression." },
      ],
    },
  };
}
