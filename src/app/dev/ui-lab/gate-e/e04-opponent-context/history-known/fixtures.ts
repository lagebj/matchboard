import { createHash } from "node:crypto";
import type { FixtureIdentity } from "@/app/dev/ui-lab/gate-a/shared/fixture-identity";
import { buildOpponentMemoryViewModel } from "@/lib/matches/match-insights/opponent-memory-view-model";
import type { OpponentPreparationContext, PreviousEncounterSummary } from "@/lib/matches/match-insights/types";
import { buildOpponentHistory, buildCappedPreviousEncounters } from "../shared/e04-fixture-builders";
import type { E04Fixture, E04RawEncounter } from "../shared/e04-fixture-types";

/**
 * Gate E W4 register E04 — child candidate `GATE-E-W4-E04-KNOWN`. One canonical opponent
 * ("Lysaker FK"), 7 real historical encounters against them: 5 within
 * `buildOpponentContext()`'s own `MAX_PREVIOUS_ENCOUNTERS = 5` cap (all with a confirmed,
 * non-fabricated result), plus 2 older encounters outside that cap that `getOpponentHistory()`'s
 * uncapped query would still return — a cancelled fixture and a played-but-unreported one. These
 * two distinguish "cancelled" from "result not recorded" from every confirmed result, and never
 * reach the compact `OpponentPreparationContext`/Match Preparation memory at all (DATA_TRUTH_AND_
 * FIXTURES.md).
 */

const ORG_SLUG = "gate-e-w4-opp";
const TEAM_NAME = "Nordstrand IL";
const OPPONENT_DISPLAY_NAME = "Lysaker FK";
const OPPONENT_TEAM_ID = "opp-lysaker-fk";

export const now = new Date("2027-03-20T07:00:00.000Z"); // 08:00 Europe/Oslo (CET, pre-DST)

export const upcomingMatch = {
  id: "match-gate-e-w4-e04-upcoming",
  kickoffAt: new Date("2027-03-27T17:00:00.000Z"), // 18:00 Europe/Oslo (CET, pre-DST)
  isHome: true,
  lifecycleStatus: "planning_open" as const,
};

/** Newest-first is not required here — every derivation sorts independently. Kept in a readable
 * chronological (oldest-first) order instead. */
export const rawEncounters: E04RawEncounter[] = [
  {
    matchId: "match-gate-e-w4-e04-2024-09",
    occurredAt: new Date("2024-09-14T00:00:00.000Z"),
    homeAway: "HOME",
    reportGoalsFor: null,
    reportGoalsAgainst: null,
    isCancelled: false,
    sportingGoalsFor: null,
    sportingGoalsAgainst: null,
    observation: null,
  },
  {
    matchId: "match-gate-e-w4-e04-2025-04",
    occurredAt: new Date("2025-04-06T00:00:00.000Z"),
    homeAway: "AWAY",
    reportGoalsFor: null,
    reportGoalsAgainst: null,
    isCancelled: true,
    sportingGoalsFor: null,
    sportingGoalsAgainst: null,
    observation: null,
  },
  {
    matchId: "match-gate-e-w4-e04-2025-10",
    occurredAt: new Date("2025-10-19T00:00:00.000Z"),
    homeAway: "HOME",
    reportGoalsFor: 4,
    reportGoalsAgainst: 1,
    isCancelled: false,
    sportingGoalsFor: 4,
    sportingGoalsAgainst: 1,
    observation: { phase: "SET_PLAYS", polarity: "NEUTRAL", factualSummary: "One defended set play conceded from a short corner routine; not seen again since." },
  },
  {
    matchId: "match-gate-e-w4-e04-2026-03",
    occurredAt: new Date("2026-03-01T00:00:00.000Z"),
    homeAway: "AWAY",
    reportGoalsFor: 2,
    reportGoalsAgainst: 2,
    isCancelled: false,
    sportingGoalsFor: 2,
    sportingGoalsAgainst: 2,
    observation: { phase: "PRESSING", polarity: "NEUTRAL", factualSummary: "Press was even for most of the second half; no clear pattern either way." },
  },
  {
    matchId: "match-gate-e-w4-e04-2026-05",
    occurredAt: new Date("2026-05-24T00:00:00.000Z"),
    homeAway: "HOME",
    reportGoalsFor: 0,
    reportGoalsAgainst: 2,
    isCancelled: false,
    sportingGoalsFor: 0,
    sportingGoalsAgainst: 2,
    observation: null,
  },
  {
    matchId: "match-gate-e-w4-e04-2026-08",
    occurredAt: new Date("2026-08-16T00:00:00.000Z"),
    homeAway: "AWAY",
    reportGoalsFor: 1,
    reportGoalsAgainst: 1,
    isCancelled: false,
    sportingGoalsFor: 1,
    sportingGoalsAgainst: 1,
    observation: { phase: "PRESSING", polarity: "PROBLEM", factualSummary: "Opponent's early press forced two rushed clearances inside the first ten minutes." },
  },
  {
    matchId: "match-gate-e-w4-e04-2026-11",
    occurredAt: new Date("2026-11-08T00:00:00.000Z"),
    homeAway: "HOME",
    reportGoalsFor: 3,
    reportGoalsAgainst: 1,
    isCancelled: false,
    sportingGoalsFor: 3,
    sportingGoalsAgainst: 1,
    observation: { phase: "PRESSING", polarity: "PROBLEM", factualSummary: "Same early high press again from kickoff; we lost the ball in our own third twice before settling." },
  },
];

/** `rawEncounters` stores one observation per match (production allows this directly — the
 * `OpponentEncounterObservation` table is one row per match). `CHANCE_CREATION` needed a second,
 * independent phase signal on two of these same matches to demonstrate a MIXED pattern
 * (`buildOpponentPatterns()` groups by phase across potentially-multiple rows per match) — kept
 * as a second explicit map rather than widening `E04RawEncounter.observation` to an array, since
 * every other encounter in this fixture genuinely has exactly zero or one observation. */
const chanceCreationByMatchId = new Map<string, { polarity: "WORKING" | "PROBLEM"; factualSummary: string }>([
  ["match-gate-e-w4-e04-2026-08", { polarity: "WORKING", factualSummary: "Our overlap down the left created two clear chances in the first half." }],
  ["match-gate-e-w4-e04-2026-11", { polarity: "PROBLEM", factualSummary: "Struggled to create in the final third once they sat deeper after half time." }],
]);

const trustedObservationByMatchId = new Map<string, PreviousEncounterSummary["trustedObservation"]>(
  rawEncounters
    .filter((e) => e.observation !== null)
    .map((e) => [e.matchId, { text: e.observation!.factualSummary, encounterDate: e.occurredAt, source: "OPPONENT_ENCOUNTER_SUMMARY" as const }]),
);

const tagsByMatchId = new Map(
  rawEncounters.map((e) => [
    e.matchId,
    {
      overallEnvironment: e.observation ? "NEUTRAL" : null,
      sportingLevel: null,
      playingStyleTags: [] as string[],
      concernCategories: [] as string[],
    },
  ]),
);

const previousEncounters = buildCappedPreviousEncounters(rawEncounters, trustedObservationByMatchId, tagsByMatchId);

/**
 * `OpponentPattern[]` literal, independently re-verified against `rawEncounters` +
 * `chanceCreationByMatchId` by `__tests__/fixture-integrity.test.ts` using the exact documented
 * rule (`opponent-context.ts`: CONSISTENT when the dominant polarity reaches ≥2 encounters and
 * ≥60% of encounters with evidence for that phase; RECENT when the newest contributing
 * encounter is the single most recent overall encounter).
 *
 * - PRESSING: PROBLEM on the two most recent capped encounters (2026-11, 2026-08) + NEUTRAL on
 *   2026-03 → 3 encounters with evidence, dominant PROBLEM count 2 (2/3 ≈ 0.667 ≥ 0.6) →
 *   CONSISTENT; newest contributing encounter is the most recent overall → RECENT.
 * - CHANCE_CREATION: WORKING (2026-08) + PROBLEM (2026-11) → 2 encounters, dominant count 1 of 2
 *   (0.5 < 0.6) → MIXED; newest contributing encounter (2026-11) IS the most recent overall →
 *   RECENT. (Both of this pattern's two data points sit inside the three most recent capped
 *   encounters, unlike PRESSING's third, older contributor.)
 * - SET_PLAYS: one NEUTRAL observation (2025-10, the oldest capped encounter) → SINGLE_OBSERVATION
 *   → excluded from `buildOpponentMemoryViewModel()`'s compact memory (requirement #10), but still
 *   visible in the full Opponent Detail per-encounter chronology as an individual observation,
 *   not a pattern.
 */
const opponentPatterns: OpponentPreparationContext["opponentPatterns"] = [
  {
    phase: "PRESSING",
    summary: "Pressing described as a problem in 2 of 3 recorded meetings against this opponent.",
    encounterCount: 3,
    observedInMatchIds: ["match-gate-e-w4-e04-2026-11", "match-gate-e-w4-e04-2026-08", "match-gate-e-w4-e04-2026-03"],
    recency: "RECENT",
    consistency: "CONSISTENT",
  },
  {
    phase: "CHANCE_CREATION",
    summary: "Chance creation evidence is mixed across recorded meetings against this opponent.",
    encounterCount: 2,
    observedInMatchIds: ["match-gate-e-w4-e04-2026-11", "match-gate-e-w4-e04-2026-08"],
    recency: "RECENT",
    consistency: "MIXED",
  },
  {
    phase: "SET_PLAYS",
    summary: "Set plays has one recorded observation against this opponent.",
    encounterCount: 1,
    observedInMatchIds: ["match-gate-e-w4-e04-2025-10"],
    recency: "OLD",
    consistency: "SINGLE_OBSERVATION",
  },
];

export const opponentContext: OpponentPreparationContext = {
  opponentTeamId: OPPONENT_TEAM_ID,
  exactOpponentHistoryAvailable: true,
  previousEncounterCount: previousEncounters.length,
  previousEncounters,
  establishedCombinationsAgainstOpponent: [],
  opponentPatterns,
};

export const opponentHistory = buildOpponentHistory({
  opponentTeamId: OPPONENT_TEAM_ID,
  opponentDisplayName: OPPONENT_DISPLAY_NAME,
  teamName: TEAM_NAME,
  encounters: rawEncounters,
});

export const opponentMemory = buildOpponentMemoryViewModel(opponentContext);

export const rawRecordsForHash = {
  scenario: "GATE-E-W4-E04-KNOWN",
  now,
  upcomingMatch,
  rawEncounters,
  chanceCreationByMatchId: [...chanceCreationByMatchId.entries()],
  opponentPatterns,
};

export const identity: FixtureIdentity = {
  scenarioId: "GATE-E-W4-E04-KNOWN",
  fixtureId: "gate-e-w4-e04-known",
  fixtureVersion: 1,
  fixtureSha256: createHash("sha256").update(JSON.stringify(rawRecordsForHash)).digest("hex"),
  sourceClass: "SYNTHETIC_LABELED",
  fixedDateTimeUtc: now.toISOString(),
  viewerTimeZone: "Europe/Oslo",
  locale: "en-GB",
};

export const fixture: E04Fixture = {
  identity,
  now,
  orgSlug: ORG_SLUG,
  teamName: TEAM_NAME,
  opponentDisplayName: OPPONENT_DISPLAY_NAME,
  upcomingMatch,
  opponentTeamId: OPPONENT_TEAM_ID,
  opponentContext,
  opponentHistory,
  rawEncounters,
};

export { chanceCreationByMatchId };
