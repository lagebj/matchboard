import { describe, it, expect } from "vitest";
import { createHash } from "node:crypto";
import { computeMatchOutcome } from "@/lib/opponents/match-outcome";
import { buildOpponentMemoryViewModel } from "@/lib/matches/match-insights/opponent-memory-view-model";
import * as known from "../history-known/fixtures";
import * as unknown from "../history-unknown/fixtures";
import type { E04RawEncounter } from "../shared/e04-fixture-types";
import type { OpponentPatternConsistency, OpponentPatternRecency } from "@/lib/matches/match-insights/types";

const MAX_PREVIOUS_ENCOUNTERS = 5;

/**
 * The mandatory E04 evidence-integrity assertions (mission brief §12), run against the KNOWN
 * candidate's fixture graph, plus the UNKNOWN candidate's negative-state assertions. Expected
 * values are independently recomputed from `rawEncounters` here — never read back from
 * `opponentContext`/`opponentHistory`/`opponentMemory` under test, matching the Gate E W2/W3
 * fixture-integrity convention.
 */

function independentClassify(
  rawEncounters: E04RawEncounter[],
  phase: string,
  observedMatchIds: string[],
  polarityByMatchId: Map<string, string>,
): { consistency: OpponentPatternConsistency; recency: OpponentPatternRecency } {
  // Newest-first index of every raw encounter within the 5-most-recent cap, matching
  // `opponent-context.ts`'s own `encounterIndexById` (0 = most recent).
  const cappedNewestFirst = [...rawEncounters].sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime()).slice(0, MAX_PREVIOUS_ENCOUNTERS);
  const indexById = new Map(cappedNewestFirst.map((e, i) => [e.matchId, i]));
  const indexes = observedMatchIds.map((id) => indexById.get(id)!);

  const totalMatches = polarityByMatchId.size;
  let consistency: OpponentPatternConsistency;
  if (totalMatches === 1) {
    consistency = "SINGLE_OBSERVATION";
  } else {
    const countByPolarity = new Map<string, number>();
    for (const p of polarityByMatchId.values()) countByPolarity.set(p, (countByPolarity.get(p) ?? 0) + 1);
    const dominantCount = Math.max(...countByPolarity.values());
    consistency = dominantCount >= 2 && dominantCount / totalMatches >= 0.6 ? "CONSISTENT" : "MIXED";
  }

  const newest = Math.min(...indexes);
  const recency: OpponentPatternRecency = newest === 0 ? "RECENT" : indexes.length > 1 ? "MIXED_AGE" : "OLD";

  return { consistency, recency };
}

describe("E04-KNOWN fixture integrity", () => {
  const { opponentContext, opponentHistory, opponentMemory, rawEncounters, identity, rawRecordsForHash, upcomingMatch, now } = known;

  it("fixtureSha256 matches an independent recomputation from the raw records", () => {
    const recomputed = createHash("sha256").update(JSON.stringify(rawRecordsForHash)).digest("hex");
    expect(identity.fixtureSha256).toBe(recomputed);
    expect(identity.fixedDateTimeUtc).toBe(now.toISOString());
    expect(identity.viewerTimeZone).toBe("Europe/Oslo");
    expect(identity.sourceClass).toBe("SYNTHETIC_LABELED");
  });

  it("1. every previous encounter and history record belongs to the one exact opponent", () => {
    expect(opponentContext.opponentTeamId).toBe(opponentHistory!.opponentTeamId);
    for (const e of opponentContext.previousEncounters) expect(rawEncounters.some((r) => r.matchId === e.matchId)).toBe(true);
    for (const m of opponentHistory!.matches) expect(m.opponent).toBe(opponentHistory!.opponentDisplayName);
  });

  it("2. every historical encounter precedes the upcoming match and the reference instant", () => {
    for (const e of rawEncounters) {
      expect(e.occurredAt.getTime()).toBeLessThan(upcomingMatch.kickoffAt.getTime());
      expect(e.occurredAt.getTime()).toBeLessThan(now.getTime());
    }
    expect(now.getTime()).toBeLessThan(upcomingMatch.kickoffAt.getTime());
  });

  it("3. recorded results use the correct home/away orientation (independently recomputed)", () => {
    for (const m of opponentHistory!.matches) {
      const raw = rawEncounters.find((r) => r.matchId === m.matchId)!;
      if (raw.isCancelled || raw.reportGoalsFor === null) continue;
      const isHome = raw.homeAway === "HOME";
      const expectedHomeGoals = isHome ? raw.reportGoalsFor : raw.reportGoalsAgainst;
      const expectedAwayGoals = isHome ? raw.reportGoalsAgainst : raw.reportGoalsFor;
      expect(m.homeGoals).toBe(expectedHomeGoals);
      expect(m.awayGoals).toBe(expectedAwayGoals);
      expect(m.result).toBe(computeMatchOutcome(raw.homeAway, expectedHomeGoals, expectedAwayGoals));
    }
  });

  it("4. a missing (unrecorded) result is never converted to a drawn 0-0", () => {
    const unrecorded = opponentHistory!.matches.find((m) => m.matchId === "match-gate-e-w4-e04-2024-09")!;
    expect(unrecorded.isCancelled).toBe(false);
    expect(unrecorded.homeGoals).toBeNull();
    expect(unrecorded.awayGoals).toBeNull();
    expect(unrecorded.result).toBeNull();
    expect(unrecorded.reportStatus).toBeNull();
  });

  it("5. a cancelled encounter carries no final-result claim", () => {
    const cancelled = opponentHistory!.matches.find((m) => m.matchId === "match-gate-e-w4-e04-2025-04")!;
    expect(cancelled.isCancelled).toBe(true);
    expect(cancelled.homeGoals).toBeNull();
    expect(cancelled.awayGoals).toBeNull();
    expect(cancelled.result).toBeNull();
  });

  it("6. encounter ordering is deterministic (strictly newest-first) in both opponentHistory and previousEncounters", () => {
    for (let i = 1; i < opponentHistory!.matches.length; i++) {
      expect(opponentHistory!.matches[i - 1].matchDate!.getTime()).toBeGreaterThanOrEqual(opponentHistory!.matches[i].matchDate!.getTime());
    }
    for (let i = 1; i < opponentContext.previousEncounters.length; i++) {
      expect(opponentContext.previousEncounters[i - 1].occurredAt.getTime()).toBeGreaterThanOrEqual(opponentContext.previousEncounters[i].occurredAt.getTime());
    }
  });

  it("7. only the 5 most recent encounters are eligible for the compact context (the real MAX_PREVIOUS_ENCOUNTERS cap)", () => {
    expect(rawEncounters.length).toBe(7);
    expect(opponentContext.previousEncounterCount).toBe(5);
    expect(opponentContext.previousEncounters.length).toBe(5);
    expect(opponentHistory!.matches.length).toBe(7);
    const expectedCappedIds = [...rawEncounters]
      .sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime())
      .slice(0, MAX_PREVIOUS_ENCOUNTERS)
      .map((e) => e.matchId);
    expect(opponentContext.previousEncounters.map((e) => e.matchId)).toEqual(expectedCappedIds);
    expect(expectedCappedIds).not.toContain("match-gate-e-w4-e04-2025-04");
    expect(expectedCappedIds).not.toContain("match-gate-e-w4-e04-2024-09");
  });

  it("8. compact memory shows at most 3 recent encounters", () => {
    expect(opponentMemory.recentEncounters.length).toBeLessThanOrEqual(3);
    expect(opponentMemory.recentEncounters.length).toBe(3);
  });

  it("9. compact memory shows at most 2 recurring patterns", () => {
    expect(opponentMemory.patterns.length).toBeLessThanOrEqual(2);
    expect(opponentMemory.patterns.length).toBe(2);
  });

  it("10. a single observation is never classified (or shown) as a recurring pattern", () => {
    const single = opponentContext.opponentPatterns.find((p) => p.phase === "SET_PLAYS")!;
    expect(single.consistency).toBe("SINGLE_OBSERVATION");
    expect(opponentMemory.patterns.some((p) => p.summary === single.summary)).toBe(false);
  });

  it("11. recency/consistency labels agree with an independent re-derivation from raw observations", () => {
    const observationsByPhase = new Map<string, Map<string, string>>();
    for (const e of rawEncounters) {
      if (!e.observation) continue;
      const m = observationsByPhase.get(e.observation.phase) ?? new Map<string, string>();
      m.set(e.matchId, e.observation.polarity);
      observationsByPhase.set(e.observation.phase, m);
    }
    // The fixture's second CHANCE_CREATION data point lives in a side map (see fixtures.ts
    // comment) rather than in `rawEncounters` directly — imported from the fixture's own real
    // export, never hand-copied, so an edit to that map can't silently desync from this test.
    observationsByPhase.set(
      "CHANCE_CREATION",
      new Map([...known.chanceCreationByMatchId.entries()].map(([matchId, { polarity }]) => [matchId, polarity])),
    );

    for (const pattern of opponentContext.opponentPatterns) {
      const polarityByMatchId = observationsByPhase.get(pattern.phase)!;
      expect(polarityByMatchId).toBeDefined();
      expect(new Set(pattern.observedInMatchIds)).toEqual(new Set(polarityByMatchId.keys()));
      const { consistency, recency } = independentClassify(rawEncounters, pattern.phase, pattern.observedInMatchIds, polarityByMatchId);
      expect(pattern.consistency).toBe(consistency);
      expect(pattern.recency).toBe(recency);
      expect(pattern.encounterCount).toBe(polarityByMatchId.size);
    }
  });

  it("12. no pattern or encounter summary claims future certainty about this opponent", () => {
    const bannedPhrases = ["will press", "will attack", "always presses", "guaranteed", "will repeat"];
    const allText = [
      ...opponentContext.opponentPatterns.map((p) => p.summary),
      ...opponentContext.previousEncounters.map((e) => e.trustedObservation?.text ?? ""),
    ].join(" ");
    for (const phrase of bannedPhrases) expect(allText.toLowerCase()).not.toContain(phrase);
  });

  it("every W/D/L aggregate reconciles independently with raw, non-cancelled, reported encounters", () => {
    const reported = rawEncounters.filter((e) => !e.isCancelled && e.reportGoalsFor !== null);
    expect(opponentHistory!.totalPlayed).toBe(reported.length);
    const won = reported.filter((e) => e.reportGoalsFor! > e.reportGoalsAgainst!).length;
    const drawn = reported.filter((e) => e.reportGoalsFor === e.reportGoalsAgainst).length;
    const lost = reported.filter((e) => e.reportGoalsFor! < e.reportGoalsAgainst!).length;
    expect(opponentHistory!.totalWon).toBe(won);
    expect(opponentHistory!.totalDrawn).toBe(drawn);
    expect(opponentHistory!.totalLost).toBe(lost);
    expect(opponentHistory!.goalsFor).toBe(reported.reduce((n, e) => n + e.reportGoalsFor!, 0));
    expect(opponentHistory!.goalsAgainst).toBe(reported.reduce((n, e) => n + e.reportGoalsAgainst!, 0));
  });

  it("the compact memory's goalsFor/goalsAgainst always come from real sporting evidence, never the `?? 0` fallback", () => {
    for (const e of opponentContext.previousEncounters) {
      const raw = rawEncounters.find((r) => r.matchId === e.matchId)!;
      expect(raw.sportingGoalsFor).not.toBeNull();
      expect(raw.sportingGoalsAgainst).not.toBeNull();
      expect(e.goalsFor).toBe(raw.sportingGoalsFor);
      expect(e.goalsAgainst).toBe(raw.sportingGoalsAgainst);
    }
  });
});

describe("E04-UNKNOWN fixture integrity", () => {
  const { opponentContext, opponentHistory, opponentMemory, unlinkedOpponentContext, unlinkedOpponentHistory, identity, rawRecordsForHash, now } = unknown;

  it("fixtureSha256 matches an independent recomputation from the raw records", () => {
    const recomputed = createHash("sha256").update(JSON.stringify(rawRecordsForHash)).digest("hex");
    expect(identity.fixtureSha256).toBe(recomputed);
    expect(identity.fixedDateTimeUtc).toBe(now.toISOString());
  });

  it("no fictional encounter, pattern, or result exists for the linked opponent with no history", () => {
    expect(opponentContext.exactOpponentHistoryAvailable).toBe(false);
    expect(opponentContext.previousEncounterCount).toBe(0);
    expect(opponentContext.previousEncounters).toEqual([]);
    expect(opponentContext.opponentPatterns).toEqual([]);
    expect(opponentHistory.matches).toEqual([]);
    expect(opponentHistory.totalPlayed).toBe(0);
    expect(opponentMemory.hasHistory).toBe(false);
    expect(opponentMemory.recentEncounters).toEqual([]);
    expect(opponentMemory.patterns).toEqual([]);
  });

  it("a linked opponent with zero encounters keeps its own real identity", () => {
    expect(opponentContext.opponentTeamId).not.toBeNull();
    expect(opponentHistory.opponentTeamId).toBe(opponentContext.opponentTeamId);
    expect(opponentHistory.opponentDisplayName.length).toBeGreaterThan(0);
  });

  it("a linked-but-unknown opponent and an unlinked opponent are distinguishable domain states that render the same honest empty memory", () => {
    expect(opponentContext.opponentTeamId).not.toBeNull();
    expect(unlinkedOpponentContext.opponentTeamId).toBeNull();
    expect(opponentHistory).not.toBeNull();
    expect(unlinkedOpponentHistory).toBeNull();
    // Despite the different underlying domain state, `buildOpponentMemoryViewModel()` — the only
    // thing Match Preparation actually renders — agrees: both are an honest "no history" memory.
    expect(opponentMemory).toEqual({ hasHistory: false, recentEncounters: [], patterns: [] });
    expect(buildOpponentMemoryViewModel(unlinkedOpponentContext)).toEqual(opponentMemory);
  });
});
