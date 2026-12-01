import type { TeamSeasonPattern } from "@/lib/team-season-profile/contracts";
import { presentPattern, type PatternViewModel } from "@/lib/team-season-profile/presentation";

/**
 * Two real `TeamSeasonPattern` records for the Lions U12 / Autumn 2026 fixture — built by hand
 * (there is no DB to run the real Slice 1 builders against in UI Lab). Presented through the
 * real, unmodified `presentPattern()` (ADR-0156 §7) — never a hand-authored `PatternViewModel`
 * literal.
 *
 * Deliberately NOT run through `rankPatterns()`/`selectTopPatternKeys()` from
 * `@/lib/team-season-profile/build-profile` here: that module transitively imports
 * `@/lib/ai/fingerprints` (`import "server-only"`), which throws in any jsdom environment —
 * i.e. it cannot be imported from a module this candidate's pages (client-reachable in
 * component tests) pull in. Already pre-ordered/sliced below exactly as `rankPatterns()` +
 * `selectTopPatternKeys(..., 3, true)` would order them (ESTABLISHED before EMERGING) — this is
 * independently verified, not just asserted, by a node-environment test in
 * `__tests__/e05-fixture-integrity.test.ts` that imports the real functions directly (safe
 * outside jsdom) and checks they produce the identical key order from this same raw array.
 */
export const e05RawPatterns: TeamSeasonPattern[] = [
  {
    key: "rhythm:first-half:opening-10:for",
    family: "MATCH_RHYTHM",
    subtype: "OPENING_FIRST_HALF_FOR",
    subjects: {},
    evidenceStrength: "ESTABLISHED",
    trajectory: "PERSISTENT",
    tone: "POSITIVE",
    firstObservedAt: "2026-08-25T00:00:00.000Z",
    lastObservedAt: "2026-11-03T00:00:00.000Z",
    approximateTiming: false,
    sample: { matches: 7 },
    metrics: { candidateGoals: 6, allGoalsInEligibleMatches: 9, candidateExposureMinutes: 420 },
    sourceRefs: ["round-w5-1", "round-w5-2", "round-w5-3", "round-w5-4", "round-w5-5"],
  },
  {
    key: "theme:pressing:working",
    family: "TACTICAL_THEME",
    subtype: "PRESSING_WORKING",
    subjects: {},
    evidenceStrength: "EMERGING",
    trajectory: "STRENGTHENING",
    tone: "POSITIVE",
    firstObservedAt: "2026-09-22T00:00:00.000Z",
    lastObservedAt: "2026-11-03T00:00:00.000Z",
    approximateTiming: false,
    sample: { matches: 4, observationCount: 6, recentMatches: 3 },
    metrics: {},
    sourceRefs: ["round-w5-2", "round-w5-4", "round-w5-5"],
  },
];

export const e05SummaryPatterns: PatternViewModel[] = e05RawPatterns.map((p) => presentPattern(p));
