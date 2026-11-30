import { QualitativeEvidencePhase, QualitativeEvidencePolarity } from "@/generated/prisma/enums";
import { buildTacticalThemePatterns, type TeamThemeObservation } from "@/lib/team-season-profile/qualitative-patterns";
import { presentPattern } from "@/lib/team-season-profile/presentation";
import type { TeamSeasonPattern } from "@/lib/team-season-profile/contracts";
import type { TeamPatternsTabData } from "@/components/team/team-patterns-tab";

/**
 * Gate E W3 — E07 (Season review / "Assistant Coach seasonal themes"). Remediation (2026-11-30,
 * see `docs/ui-lab/gate-e-w3-candidates/REVIEW_RECORD.md` "Remediation review"): patterns are no
 * longer hand-assigned `TeamSeasonPattern` literals. Every trajectory/confidence value below is
 * produced by the real, unmodified `buildTacticalThemePatterns()` (ADR-0156) from a fixed
 * match-level `TeamThemeObservation[]` fixture, then passed through the real `presentPattern()`.
 * Passing fixed data through `presentPattern()` alone never validated that a trajectory or
 * confidence was calculated correctly — only running it through the actual classifier does.
 */

export type SeasonMatchFixture = { id: string; kickoff: Date };

/** UI-Lab-only window metadata — real fixture match dates and TOTAL eligible-match counts per
 * comparison window. Kept separate from the production `TeamSeasonPattern` contract (ADR-0156),
 * which stores only a per-pattern SUPPORTING-match count (`sample.matches`/`sample.recentMatches`)
 * and observation timestamps (`firstObservedAt`/`lastObservedAt`) — neither of which is a window
 * boundary date. No change to that contract; this is a plain UI-Lab wrapper around real fixture
 * facts the production contract does not carry today (`BLOCKERS.md` BLK-E07-01). */
export type SeasonWindowBounds = {
  earlierWindow: { startDate: string; endDate: string; eligibleMatches: number };
  recentWindow: { startDate: string; endDate: string; eligibleMatches: number };
};

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function observation(id: string, matchId: string, phase: QualitativeEvidencePhase, polarity: QualitativeEvidencePolarity, createdAt: Date): TeamThemeObservation {
  return { id, matchId, phase, polarity, createdAt };
}

const RECENT_MATCH_COUNT = 4;

/** 10 fixed completed matches, ascending kickoff date. "Recent" is the real canonical rule
 * (ADR-0156: "latest 4 completed matches within the selected season") applied to these exact
 * dates — matches 7-10; "earlier" is the remaining matches 1-6. Exact IDs/dates so tests can
 * assert window boundaries independently of the pattern builder's own output. */
export const TWO_WINDOWS_MATCHES: SeasonMatchFixture[] = [
  { id: "match-01", kickoff: new Date("2027-02-14T15:00:00.000Z") },
  { id: "match-02", kickoff: new Date("2027-02-21T15:00:00.000Z") },
  { id: "match-03", kickoff: new Date("2027-02-28T15:00:00.000Z") },
  { id: "match-04", kickoff: new Date("2027-03-07T15:00:00.000Z") },
  { id: "match-05", kickoff: new Date("2027-03-14T15:00:00.000Z") },
  { id: "match-06", kickoff: new Date("2027-03-21T15:00:00.000Z") },
  { id: "match-07", kickoff: new Date("2027-04-11T15:00:00.000Z") },
  { id: "match-08", kickoff: new Date("2027-04-18T15:00:00.000Z") },
  { id: "match-09", kickoff: new Date("2027-04-25T15:00:00.000Z") },
  { id: "match-10", kickoff: new Date("2027-05-02T15:00:00.000Z") },
];

const TWO_WINDOWS_EARLIER_MATCHES = TWO_WINDOWS_MATCHES.slice(0, TWO_WINDOWS_MATCHES.length - RECENT_MATCH_COUNT);
const TWO_WINDOWS_RECENT_MATCHES = TWO_WINDOWS_MATCHES.slice(TWO_WINDOWS_MATCHES.length - RECENT_MATCH_COUNT);
export const TWO_WINDOWS_RECENT_MATCH_IDS: Set<string> = new Set(TWO_WINDOWS_RECENT_MATCHES.map((m) => m.id));

export const TWO_WINDOWS_BOUNDS: SeasonWindowBounds = {
  earlierWindow: {
    startDate: isoDate(TWO_WINDOWS_EARLIER_MATCHES[0].kickoff),
    endDate: isoDate(TWO_WINDOWS_EARLIER_MATCHES[TWO_WINDOWS_EARLIER_MATCHES.length - 1].kickoff),
    eligibleMatches: TWO_WINDOWS_EARLIER_MATCHES.length,
  },
  recentWindow: {
    startDate: isoDate(TWO_WINDOWS_RECENT_MATCHES[0].kickoff),
    endDate: isoDate(TWO_WINDOWS_RECENT_MATCHES[TWO_WINDOWS_RECENT_MATCHES.length - 1].kickoff),
    eligibleMatches: TWO_WINDOWS_RECENT_MATCHES.length,
  },
};

/** Pressing · WORKING: observed in 2 of the 6 earlier matches, then all 4 recent matches.
 * Earlier rate 2/6 ≈ 0.33, recent rate 4/4 = 1.0 — `classifyThemeTrajectory()`'s own
 * `isMaterialRateDifference` gate (≥0.5 absolute, ≥50% relative) is cleared with margin, so the
 * canonical builder classifies this `STRENGTHENING`. 6 distinct supporting matches overall meets
 * `classifyThemeConfidence()`'s `>= 4` bar, so `ESTABLISHED` — not asserted here, computed. */
const PRESSING_WORKING_OBSERVATIONS: TeamThemeObservation[] = [
  observation("qe-1", "match-02", QualitativeEvidencePhase.PRESSING, QualitativeEvidencePolarity.WORKING, new Date("2027-02-22T09:00:00.000Z")),
  observation("qe-2", "match-05", QualitativeEvidencePhase.PRESSING, QualitativeEvidencePolarity.WORKING, new Date("2027-03-15T09:00:00.000Z")),
  observation("qe-3", "match-07", QualitativeEvidencePhase.PRESSING, QualitativeEvidencePolarity.WORKING, new Date("2027-04-12T09:00:00.000Z")),
  observation("qe-4", "match-08", QualitativeEvidencePhase.PRESSING, QualitativeEvidencePolarity.WORKING, new Date("2027-04-19T09:00:00.000Z")),
  observation("qe-5", "match-09", QualitativeEvidencePhase.PRESSING, QualitativeEvidencePolarity.WORKING, new Date("2027-04-26T09:00:00.000Z")),
  observation("qe-6", "match-10", QualitativeEvidencePhase.PRESSING, QualitativeEvidencePolarity.WORKING, new Date("2027-05-03T09:00:00.000Z")),
];

/** Defensive transition · PROBLEM: observed in all 6 earlier matches, then 2 of the 4 recent
 * matches. Earlier rate 6/6 = 1.0, recent rate 2/4 = 0.5 — absolute diff 0.5 (meets the ">= 0.5"
 * gate exactly) and relative diff 0.5 (meets the ">= 50%" gate exactly), so the canonical builder
 * classifies this `WEAKENING` (the recorded problem became LESS prevalent — a favourable change
 * in a problem-polarity theme, not team performance "weakening"). 8 distinct supporting matches
 * overall meets the `>= 4` bar, so `ESTABLISHED`. */
const DEFENSIVE_TRANSITION_PROBLEM_OBSERVATIONS: TeamThemeObservation[] = [
  observation("qe-7", "match-01", QualitativeEvidencePhase.DEFENSIVE_TRANSITION, QualitativeEvidencePolarity.PROBLEM, new Date("2027-02-15T09:00:00.000Z")),
  observation("qe-8", "match-02", QualitativeEvidencePhase.DEFENSIVE_TRANSITION, QualitativeEvidencePolarity.PROBLEM, new Date("2027-02-22T09:00:00.000Z")),
  observation("qe-9", "match-03", QualitativeEvidencePhase.DEFENSIVE_TRANSITION, QualitativeEvidencePolarity.PROBLEM, new Date("2027-03-01T09:00:00.000Z")),
  observation("qe-10", "match-04", QualitativeEvidencePhase.DEFENSIVE_TRANSITION, QualitativeEvidencePolarity.PROBLEM, new Date("2027-03-08T09:00:00.000Z")),
  observation("qe-11", "match-05", QualitativeEvidencePhase.DEFENSIVE_TRANSITION, QualitativeEvidencePolarity.PROBLEM, new Date("2027-03-15T09:00:00.000Z")),
  observation("qe-12", "match-06", QualitativeEvidencePhase.DEFENSIVE_TRANSITION, QualitativeEvidencePolarity.PROBLEM, new Date("2027-03-22T09:00:00.000Z")),
  observation("qe-13", "match-07", QualitativeEvidencePhase.DEFENSIVE_TRANSITION, QualitativeEvidencePolarity.PROBLEM, new Date("2027-04-12T09:00:00.000Z")),
  observation("qe-14", "match-08", QualitativeEvidencePhase.DEFENSIVE_TRANSITION, QualitativeEvidencePolarity.PROBLEM, new Date("2027-04-19T09:00:00.000Z")),
];

export const TWO_WINDOWS_OBSERVATIONS: TeamThemeObservation[] = [...PRESSING_WORKING_OBSERVATIONS, ...DEFENSIVE_TRANSITION_PROBLEM_OBSERVATIONS];

export type SeasonalThemesFixtureScenario = {
  data: TeamPatternsTabData;
  /** The canonical `TeamSeasonPattern` records the directional window breakdown reads its own
   * `sample`/`trajectory`/`evidenceStrength` fields from — kept alongside the presented `data`
   * rather than only inside it. Produced entirely by `buildTacticalThemePatterns()`. */
  patterns: TeamSeasonPattern[];
  /** `null` when the sample is insufficient for any pattern to exist at all (nothing to bound a
   * window around). */
  windowBounds: SeasonWindowBounds | null;
};

/**
 * TWO-WINDOWS: one team, one fixed 10-match season. `buildTacticalThemePatterns()` is run
 * directly against `TWO_WINDOWS_OBSERVATIONS`/`TWO_WINDOWS_MATCHES.length`/
 * `TWO_WINDOWS_RECENT_MATCH_IDS` — the resulting patterns' `trajectory`/`evidenceStrength`/
 * `sample` fields are the classifier's real output, never overridden.
 */
export function buildE07TwoWindowsFixture(): SeasonalThemesFixtureScenario {
  const patterns = buildTacticalThemePatterns(TWO_WINDOWS_OBSERVATIONS, TWO_WINDOWS_MATCHES.length, TWO_WINDOWS_RECENT_MATCH_IDS);
  const themes = patterns.map((p) => presentPattern(p));

  const data: TeamPatternsTabData = {
    seasonLabel: "Spring 2027",
    completedMatches: TWO_WINDOWS_MATCHES.length,
    hasApproximateTiming: false,
    strongest: themes.slice(0, 1),
    rhythm: [],
    themes,
    playerContributions: [],
    combinations: [],
    weeklyExcerpt: null,
  };

  return { data, patterns, windowBounds: TWO_WINDOWS_BOUNDS };
}

/**
 * INSUFFICIENT: the same team shape, early in a season, with only 2 completed matches and no
 * qualitative observations at all. Below the engine's own evidence-sufficiency bar
 * (`classifyThemeConfidence()`'s `< 2 distinct matches -> INSUFFICIENT`), so the real builder
 * would exclude every candidate theme before it ever reaches `patterns[]` — there is nothing to
 * present, and `TeamPatternsTab`'s own real honest-insufficiency empty state renders. No trend is
 * invented from too few matches.
 */
export function buildE07InsufficientFixture(): SeasonalThemesFixtureScenario {
  const patterns = buildTacticalThemePatterns([], 2, new Set());
  const data: TeamPatternsTabData = {
    seasonLabel: "Spring 2027",
    completedMatches: 2,
    hasApproximateTiming: false,
    strongest: [],
    rhythm: [],
    themes: patterns.map((p) => presentPattern(p)),
    playerContributions: [],
    combinations: [],
    weeklyExcerpt: null,
  };

  return { data, patterns, windowBounds: null };
}
