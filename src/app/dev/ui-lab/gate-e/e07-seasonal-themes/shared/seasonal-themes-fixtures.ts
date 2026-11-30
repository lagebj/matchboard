import type { TeamSeasonPattern } from "@/lib/team-season-profile/contracts";
import { presentPattern } from "@/lib/team-season-profile/presentation";
import type { TeamPatternsTabData } from "@/components/team/team-patterns-tab";

/**
 * Gate E W3 — E07 (Season review / "Assistant Coach seasonal themes"). Fixed, non-`Date.now()`
 * `TeamSeasonPattern` fixtures (ADR-0156's real contract) run through the real, unmodified
 * `presentPattern()` -- the exact function production's `TeamPatternsTab`/
 * `TeamSeasonPatternSummary` already call. No second recurring-theme/trajectory algorithm.
 */

function pattern(partial: Partial<TeamSeasonPattern> & Pick<TeamSeasonPattern, "key" | "family" | "subtype">): TeamSeasonPattern {
  return {
    subjects: {},
    evidenceStrength: "ESTABLISHED",
    trajectory: "PERSISTENT",
    tone: "NEUTRAL",
    firstObservedAt: null,
    lastObservedAt: null,
    approximateTiming: false,
    sample: { matches: 0 },
    metrics: {},
    sourceRefs: [],
    ...partial,
  };
}

export type SeasonalThemesFixtureScenario = {
  data: TeamPatternsTabData;
  /** The canonical `TeamSeasonPattern` records the directional window breakdown reads its own
   * fields from -- kept alongside the presented `data` rather than only inside it. */
  patterns: TeamSeasonPattern[];
};

/**
 * TWO-WINDOWS: one team, two tactical-theme patterns with real, independently classified
 * trajectories -- `STRENGTHENING` (pressing, clearing evidence in both an earlier and a recent
 * window) and `WEAKENING` (defensive transition). Both compare an explicit "earlier" window
 * against the same real "recent" window definition (`sample.recentMatches`, ADR-0156's own last-4
 * window) `classifyRateTrajectory()`/`classifyThemeTrajectory()` already produced.
 */
export function buildE07TwoWindowsFixture(): SeasonalThemesFixtureScenario {
  const pressingWorking = pattern({
    key: "theme:pressing:working",
    family: "TACTICAL_THEME",
    subtype: "PRESSING_WORKING",
    evidenceStrength: "ESTABLISHED",
    trajectory: "STRENGTHENING",
    tone: "POSITIVE",
    firstObservedAt: "2027-02-14T00:00:00.000Z",
    lastObservedAt: "2027-05-23T00:00:00.000Z",
    sample: { matches: 8, recentMatches: 4, observationCount: 11 },
    metrics: { workingMatches: 8, problemMatches: 0 },
    sourceRefs: ["qe-fjellsiden-1", "qe-fjellsiden-2", "qe-fjellsiden-3"],
  });

  const defensiveTransitionProblem = pattern({
    key: "theme:defensive_transition:problem",
    family: "TACTICAL_THEME",
    subtype: "DEFENSIVE_TRANSITION_PROBLEM",
    evidenceStrength: "EMERGING",
    trajectory: "WEAKENING",
    tone: "ATTENTION",
    firstObservedAt: "2027-03-01T00:00:00.000Z",
    lastObservedAt: "2027-05-30T00:00:00.000Z",
    sample: { matches: 5, recentMatches: 4, observationCount: 6 },
    metrics: { workingMatches: 0, problemMatches: 5 },
    sourceRefs: ["qe-fjellsiden-4", "qe-fjellsiden-5"],
  });

  const patterns = [pressingWorking, defensiveTransitionProblem];
  const themes = patterns.map((p) => presentPattern(p));

  const data: TeamPatternsTabData = {
    seasonLabel: "Spring 2027",
    completedMatches: 10,
    hasApproximateTiming: false,
    strongest: themes.slice(0, 1),
    rhythm: [],
    themes,
    playerContributions: [],
    combinations: [],
    weeklyExcerpt: null,
  };

  return { data, patterns };
}

/**
 * INSUFFICIENT: the same team shape, early in a season, with only 2 completed matches. Below the
 * engine's own evidence-sufficiency bar (ADR-0156 `ConfidenceLevel.INSUFFICIENT`), so the real
 * builder would exclude every candidate theme before it ever reaches `patterns[]` -- there is
 * nothing to present, and `TeamPatternsTab`'s own real honest-insufficiency empty state renders.
 * No trend is invented from too few matches.
 */
export function buildE07InsufficientFixture(): SeasonalThemesFixtureScenario {
  const data: TeamPatternsTabData = {
    seasonLabel: "Spring 2027",
    completedMatches: 2,
    hasApproximateTiming: false,
    strongest: [],
    rhythm: [],
    themes: [],
    playerContributions: [],
    combinations: [],
    weeklyExcerpt: null,
  };

  return { data, patterns: [] };
}
