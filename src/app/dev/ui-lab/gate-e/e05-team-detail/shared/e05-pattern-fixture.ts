import { buildTacticalThemePatterns, type TeamThemeObservation } from "@/lib/team-season-profile/qualitative-patterns";
import type { TeamSeasonPattern } from "@/lib/team-season-profile/contracts";
import { presentPattern, type PatternViewModel } from "@/lib/team-season-profile/presentation";

/**
 * E05-R1 remediation. The previous version of this file hand-authored two `TeamSeasonPattern`
 * records with manually assigned `evidenceStrength`/`trajectory`/`sample`/`sourceRefs` — values
 * that did not actually agree with the canonical classifier (`classifyThemeConfidence()`: <2
 * distinct matches INSUFFICIENT, 2-3 EMERGING, >=4 ESTABLISHED, `qualitative-patterns.ts:20-28`)
 * and used round identifiers instead of the real `qualitative-evidence:{id}` convention.
 * Passing a hand-classified record through `presentPattern()` only verifies formatting, never
 * the classification itself.
 *
 * This version instead builds 6 real `TeamThemeObservation` rows (unlike `build-profile.ts`,
 * `qualitative-patterns.ts`/`trajectory.ts` have no `"server-only"` import in their chain, so
 * the real `buildTacticalThemePatterns()` can run directly here, not just in a node-only test)
 * and runs them through the real, unmodified builder — confidence and trajectory are both
 * genuinely derived, never assigned:
 *
 * - 8 distinct matches this season; the earlier window (4 matches) has 2 with a PRESSING/
 *   WORKING observation; the recent window (the last 4 matches) has all 4 with one.
 * - `classifyThemeConfidence(6)` → `ESTABLISHED` (6 >= 4) — genuinely stronger evidence than the
 *   previous hand-assigned `EMERGING`, not weaker; the classifier is never altered to preserve
 *   the original narrative (brief: "Do not alter the classifier to preserve the visual
 *   narrative").
 * - `classifyThemeTrajectory({ distinctMatchesWithTheme: 2, windowMatches: 4 }, {
 *   distinctMatchesWithTheme: 4, windowMatches: 4 })` → rate 0.5 vs. 1.0, both windows have
 *   `events >= 2`, absolute diff 0.5 and relative diff 1.0 both clear
 *   `isMaterialRateDifference()`'s gate → `STRENGTHENING` (`trajectory.ts`/`rate-comparison.ts`).
 *
 * The match-rhythm pattern the previous version also hand-authored is deliberately dropped
 * rather than reconstructed from `buildMatchRhythmPatterns()` — not because it is intractable
 * (it is tractable), but because correctly avoiding incidental cross-contamination with the
 * other match-rhythm candidate slots (opening/restart/closing windows, first-goal direction)
 * this wave did not otherwise need to touch is disproportionate to E05's actual composition
 * objective (brief §3 "If the rhythm fixture becomes disproportionate... omit that unsupported
 * pattern. One genuinely supported pattern is better than two manufactured evidence claims.").
 * E05 is a composition exercise, not a Team Season Profile engine exercise.
 */
const EARLIER_MATCH_IDS = ["match-w5-m01", "match-w5-m02", "match-w5-m03", "match-w5-m04"];
const RECENT_MATCH_IDS = ["match-w5-m05", "match-w5-m06", "match-w5-m07", "match-w5-m08"];
const SEASON_MATCH_DATES: Record<string, string> = {
  "match-w5-m01": "2026-08-25T00:00:00.000Z",
  "match-w5-m02": "2026-09-01T00:00:00.000Z",
  "match-w5-m03": "2026-09-08T00:00:00.000Z",
  "match-w5-m04": "2026-09-15T00:00:00.000Z",
  "match-w5-m05": "2026-09-22T00:00:00.000Z",
  "match-w5-m06": "2026-10-06T00:00:00.000Z",
  "match-w5-m07": "2026-10-20T00:00:00.000Z",
  "match-w5-m08": "2026-11-03T00:00:00.000Z",
};

/** Exported for independent re-verification by `__tests__/e05-fixture-integrity.test.ts` —
 * match-w5-m03/m04 are deliberately "silent" (no PRESSING observation) to prove
 * `totalSeasonMatches` counts every match, not just observed ones. */
export const e05ThemeObservations: TeamThemeObservation[] = [
  { id: "obs-w5-1", matchId: "match-w5-m01", phase: "PRESSING", polarity: "WORKING", createdAt: new Date(SEASON_MATCH_DATES["match-w5-m01"]) },
  { id: "obs-w5-2", matchId: "match-w5-m02", phase: "PRESSING", polarity: "WORKING", createdAt: new Date(SEASON_MATCH_DATES["match-w5-m02"]) },
  { id: "obs-w5-3", matchId: "match-w5-m05", phase: "PRESSING", polarity: "WORKING", createdAt: new Date(SEASON_MATCH_DATES["match-w5-m05"]) },
  { id: "obs-w5-4", matchId: "match-w5-m06", phase: "PRESSING", polarity: "WORKING", createdAt: new Date(SEASON_MATCH_DATES["match-w5-m06"]) },
  { id: "obs-w5-5", matchId: "match-w5-m07", phase: "PRESSING", polarity: "WORKING", createdAt: new Date(SEASON_MATCH_DATES["match-w5-m07"]) },
  { id: "obs-w5-6", matchId: "match-w5-m08", phase: "PRESSING", polarity: "WORKING", createdAt: new Date(SEASON_MATCH_DATES["match-w5-m08"]) },
];

export const e05TotalSeasonMatches = EARLIER_MATCH_IDS.length + RECENT_MATCH_IDS.length;
export const e05RecentMatchIds: Set<string> = new Set(RECENT_MATCH_IDS);

export const e05RawPatterns: TeamSeasonPattern[] = buildTacticalThemePatterns(
  e05ThemeObservations,
  e05TotalSeasonMatches,
  e05RecentMatchIds,
);

export const e05SummaryPatterns: PatternViewModel[] = e05RawPatterns.map((p) => presentPattern(p));
