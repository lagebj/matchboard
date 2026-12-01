import { computeMatchOutcome } from "@/lib/opponents/match-outcome";
import type { OpponentPreparationContext, PreviousEncounterSummary } from "@/lib/matches/match-insights/types";
import type { OpponentHistoryData, OpponentMatchRecord } from "@/lib/audit/opponent-history";
import type { E04RawEncounter } from "./e04-fixture-types";

/**
 * Pure derivation helpers over `E04RawEncounter[]` — the single raw-fact source every rendered
 * shape in both E04 candidates is built from. Mirrors the exact field derivation
 * `getOpponentHistory()` (`src/lib/audit/opponent-history.ts`) and `buildOpponentContext()`
 * (`src/lib/matches/match-insights/opponent-context.ts`) perform, reusing the one pure function
 * both of those modules would otherwise duplicate (`computeMatchOutcome`). This file does not
 * reimplement `OpponentPattern` consistency/recency classification — that stays a literal in
 * each fixture's own `fixtures.ts`, independently re-verified against the raw per-encounter
 * observation facts by `__tests__/fixture-integrity.test.ts` using the documented rule.
 *
 * `MAX_PREVIOUS_ENCOUNTERS = 5` reproduces `opponent-context.ts`'s own cap: only the 5 most
 * recent raw encounters (by `occurredAt` descending) are eligible to appear in
 * `OpponentPreparationContext.previousEncounters`. `getOpponentHistory()` has no such cap, so
 * `buildOpponentHistory()` below includes every raw encounter.
 */
const MAX_PREVIOUS_ENCOUNTERS = 5;

function sortedNewestFirst(encounters: E04RawEncounter[]): E04RawEncounter[] {
  return [...encounters].sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime());
}

export function buildOpponentHistory(params: {
  opponentTeamId: string;
  opponentDisplayName: string;
  teamName: string;
  encounters: E04RawEncounter[];
}): OpponentHistoryData {
  const ordered = sortedNewestFirst(params.encounters);

  let totalWon = 0;
  let totalDrawn = 0;
  let totalLost = 0;
  let goalsFor = 0;
  let goalsAgainst = 0;

  const matches: OpponentMatchRecord[] = ordered.map((e) => {
    const isHome = e.homeAway === "HOME";
    const hasReport = !e.isCancelled && e.reportGoalsFor !== null && e.reportGoalsAgainst !== null;
    // `reportGoalsFor/Against` are team-relative (our goals); `OpponentMatchRecord.homeGoals/
    // awayGoals` are home-team-literal, exactly what `PostMatchReport` stores and
    // `getOpponentHistory()` reads — converted here the same way that module converts back.
    const homeGoals = hasReport ? (isHome ? e.reportGoalsFor : e.reportGoalsAgainst) : null;
    const awayGoals = hasReport ? (isHome ? e.reportGoalsAgainst : e.reportGoalsFor) : null;
    const result = hasReport ? computeMatchOutcome(e.homeAway, homeGoals, awayGoals) : null;

    if (result) {
      if (result === "won") totalWon++;
      else if (result === "drawn") totalDrawn++;
      else if (result === "lost") totalLost++;
      if (isHome) {
        goalsFor += homeGoals!;
        goalsAgainst += awayGoals!;
      } else {
        goalsFor += awayGoals!;
        goalsAgainst += homeGoals!;
      }
    }

    return {
      matchId: e.matchId,
      matchDate: e.occurredAt,
      teamName: params.teamName,
      opponent: params.opponentDisplayName,
      homeAway: e.homeAway,
      isCancelled: e.isCancelled,
      reportStatus: hasReport ? "LOCKED" : null,
      homeGoals,
      awayGoals,
      result,
    };
  });

  return {
    opponentTeamId: params.opponentTeamId,
    opponentDisplayName: params.opponentDisplayName,
    matches,
    totalPlayed: totalWon + totalDrawn + totalLost,
    totalWon,
    totalDrawn,
    totalLost,
    goalsFor,
    goalsAgainst,
  };
}

/** The `PreviousEncounterSummary[]` slice `buildOpponentContext()` would produce for the
 * encounters within its own 5-most-recent cap. `goalsFor/goalsAgainst` come from
 * `sportingGoalsFor/Against` (the `OpponentSportingEvidence` source) — never from the report
 * goals — matching production exactly, including its `?? 0` fallback (BLK-E04-01): this fixture
 * only ever supplies a real `sportingGoalsFor/Against` pair for an encounter it wants to appear
 * with a real score, so the fallback path is never exercised here. */
export function buildCappedPreviousEncounters(
  encounters: E04RawEncounter[],
  observationByMatchId: Map<string, PreviousEncounterSummary["trustedObservation"]>,
  tagsByMatchId: Map<string, { overallEnvironment: string | null; sportingLevel: string | null; playingStyleTags: string[]; concernCategories: string[] }>,
): PreviousEncounterSummary[] {
  return sortedNewestFirst(encounters)
    .slice(0, MAX_PREVIOUS_ENCOUNTERS)
    .map((e) => {
      const tags = tagsByMatchId.get(e.matchId);
      return {
        matchId: e.matchId,
        occurredAt: e.occurredAt,
        goalsFor: e.sportingGoalsFor ?? 0,
        goalsAgainst: e.sportingGoalsAgainst ?? 0,
        formation: null,
        overallEnvironment: tags?.overallEnvironment ?? null,
        sportingLevel: tags?.sportingLevel ?? null,
        playingStyleTags: tags?.playingStyleTags ?? [],
        concernCategories: tags?.concernCategories ?? [],
        trustedObservation: observationByMatchId.get(e.matchId) ?? null,
      };
    });
}

export const EMPTY_OPPONENT_CONTEXT: OpponentPreparationContext = {
  opponentTeamId: null,
  exactOpponentHistoryAvailable: false,
  previousEncounterCount: 0,
  previousEncounters: [],
  establishedCombinationsAgainstOpponent: [],
  opponentPatterns: [],
};
