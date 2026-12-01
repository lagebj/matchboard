import { describe, it, expect, vi } from "vitest";
import { createHash } from "node:crypto";

// Repo-wide convention for importing `build-profile.ts` outside a server component (see
// `src/lib/team-season-profile/__tests__/build-profile.test.ts`) — `server-only` always throws
// unless resolved via Next's `react-server` export condition, which plain vitest never sets.
vi.mock("server-only", () => ({}));

import { e05Fixture, now, team, season, focuses, movements, roundCoreSelections, historyRounds } from "../shared/e05-fixture-data";
import { deriveMovementDirection } from "../shared/e05-movement-direction";
import { e05RawPatterns, e05ThemeObservations, e05RecentMatchIds, e05TotalSeasonMatches } from "../shared/e05-pattern-fixture";
import { rankPatterns, selectTopPatternKeys } from "@/lib/team-season-profile/build-profile";

/**
 * The mandatory E05 reconciliation assertions (mission brief §14 "Data relationships") — every
 * value is independently recomputed here from the raw fixture arrays, never read back from the
 * same derived object under test (same convention as E02/E03/E04's own fixture-integrity
 * tests).
 */
describe("E05 fixture identity", () => {
  it("fixtureSha256 matches an independent recompute of the same raw records", () => {
    const rawRecordsForHash = { now, team, season, focuses, movements, roundCoreSelections, historyRounds };
    const recomputed = createHash("sha256").update(JSON.stringify(rawRecordsForHash)).digest("hex");
    expect(e05Fixture.identity.fixtureSha256).toBe(recomputed);
  });

  it("is SYNTHETIC_LABELED with a fixed reference time, not Date.now()", () => {
    expect(e05Fixture.identity.sourceClass).toBe("SYNTHETIC_LABELED");
    expect(e05Fixture.identity.fixedDateTimeUtc).toBe("2026-11-15T08:00:00.000Z");
  });
});

describe("E05 focus fixture", () => {
  it("has exactly 2 active, 1 completed, 1 closed, with distinct dates and a no-context case", () => {
    const active = focuses.filter((f) => f.status === "ACTIVE");
    const completed = focuses.filter((f) => f.status === "COMPLETED");
    const closed = focuses.filter((f) => f.status === "CLOSED");
    expect(active).toHaveLength(2);
    expect(completed).toHaveLength(1);
    expect(closed).toHaveLength(1);
    expect(focuses.some((f) => f.context === null)).toBe(true);
    const startDates = new Set(focuses.map((f) => f.startedAt));
    expect(startDates.size).toBe(focuses.length);
  });

  it("does not exceed the real MAX_ACTIVE_PER_TEAM=3 server-side constraint", () => {
    const active = focuses.filter((f) => f.status === "ACTIVE");
    expect(active.length).toBeLessThanOrEqual(3);
  });
});

describe("E05 movement fixture", () => {
  it("covers incoming support, outgoing support, incoming development, and incoming squad repair", () => {
    const labeled = movements.map((m) => ({ role: m.role, direction: deriveMovementDirection(m, team.teamName) }));
    expect(labeled).toEqual(
      expect.arrayContaining([
        { role: "SUPPORT", direction: "OUTGOING" },
        { role: "SUPPORT", direction: "INCOMING" },
        { role: "DEVELOPMENT", direction: "INCOMING" },
        { role: "BACKFILL", direction: "INCOMING" },
      ]),
    );
  });

  it("spans more than one round and more than two distinct counterparty teams", () => {
    const rounds = new Set(movements.map((m) => m.roundLabel));
    const counterparties = new Set(movements.flatMap((m) => [m.fromTeamName, m.toTeamName]).filter((n) => n !== team.teamName));
    expect(rounds.size).toBeGreaterThan(1);
    expect(counterparties.size).toBeGreaterThanOrEqual(3);
  });

  it("has exactly one draft entry, and only the draft entry has no matchRoundId", () => {
    const drafts = movements.filter((m) => m.isDraft);
    expect(drafts).toHaveLength(1);
    for (const m of movements) {
      expect(m.matchRoundId === null).toBe(m.isDraft);
    }
  });

  it("has at least one entry with a recorded rationale", () => {
    expect(movements.some((m) => m.reason !== null)).toBe(true);
  });
});

describe("E05 history fixture reconciles with the movement fixture", () => {
  it("every finalized round's movement counts match the shared movement fixture for that round", () => {
    for (const round of historyRounds) {
      const roundMovements = movements.filter((m) => m.matchRoundId === round.matchRoundId);
      const outgoingSupport = roundMovements.filter((m) => m.role === "SUPPORT" && deriveMovementDirection(m, team.teamName) === "OUTGOING").length;
      const incomingSupport = roundMovements.filter((m) => m.role === "SUPPORT" && deriveMovementDirection(m, team.teamName) === "INCOMING").length;
      const incomingDevelopment = roundMovements.filter((m) => m.role === "DEVELOPMENT").length;
      const incomingBackfill = roundMovements.filter((m) => m.role === "BACKFILL").length;
      expect(round.supportSentCount).toBe(outgoingSupport);
      expect(round.supportReceivedCount).toBe(incomingSupport);
      expect(round.developmentReceivedCount).toBe(incomingDevelopment);
      expect(round.squadRepairReceivedCount).toBe(incomingBackfill);
    }
  });

  it("has exactly one finalized round with zero recorded movement", () => {
    const zeroMovementRounds = historyRounds.filter(
      (r) => r.supportSentCount === 0 && r.supportReceivedCount === 0 && r.squadRepairReceivedCount === 0 && r.developmentReceivedCount === 0,
    );
    expect(zeroMovementRounds).toHaveLength(1);
  });

  it("the draft movement entry is not tied to any finalized round", () => {
    const draft = movements.find((m) => m.isDraft)!;
    expect(historyRounds.some((r) => r.matchRoundId === draft.matchRoundId)).toBe(false);
  });

  it("dates are in real chronological order", () => {
    const times = historyRounds.map((r) => new Date(r.playedAt).getTime());
    const sorted = [...times].sort((a, b) => a - b);
    expect(times).toEqual(sorted);
    expect(new Set(times).size).toBe(times.length);
  });
});

/**
 * E05-R3 remediation: `coreCount` previously had no supporting fixture record at all. This
 * independently recomputes it from `roundCoreSelections` using plain array/Set logic — never
 * calling `computeCoreCount()` itself — so the test cannot be circular (comparing a value
 * against the exact function that produced it).
 */
describe("E05 history coreCount is traceable to real selection records (E05-R3)", () => {
  it("every round's displayed coreCount matches an independent recompute from roundCoreSelections", () => {
    for (const round of historyRounds) {
      const distinctCorePlayers = new Set(
        roundCoreSelections
          .filter((s) => s.matchRoundId === round.matchRoundId && s.role === "CORE" && s.playerCoreTeamId === team.teamId)
          .map((s) => s.playerId),
      );
      expect(round.coreCount).toBe(distinctCorePlayers.size);
    }
  });

  it("every selection belongs to the selected team and role CORE — no support/development/backfill counted as core", () => {
    for (const selection of roundCoreSelections) {
      expect(selection.role).toBe("CORE");
      expect(selection.playerCoreTeamId).toBe(team.teamId);
    }
  });

  it("has no duplicate player recorded twice within the same round (distinct counting is real, not coincidental)", () => {
    const byRound = new Map<string, string[]>();
    for (const s of roundCoreSelections) byRound.set(s.matchRoundId, [...(byRound.get(s.matchRoundId) ?? []), s.playerId]);
    for (const [, playerIds] of byRound) {
      expect(new Set(playerIds).size).toBe(playerIds.length);
    }
  });

  it("core availability varies by round (not the same 14 every time), demonstrating the count is derived, not copied", () => {
    const coreCounts = historyRounds.map((r) => r.coreCount);
    expect(new Set(coreCounts).size).toBeGreaterThan(1);
  });
});

describe("E05 season pattern fixture", () => {
  it("has at most 3 patterns and at least one ESTABLISHED or EMERGING", () => {
    expect(e05Fixture.summaryPatterns.length).toBeLessThanOrEqual(3);
    expect(e05Fixture.summaryPatterns.length).toBeGreaterThan(0);
    expect(e05Fixture.summaryPatterns.every((p) => p.confidenceLabel.length > 0)).toBe(true);
  });

  it("the fixture's pre-ordered patterns match the real rankPatterns()/selectTopPatternKeys() output exactly (ADR-0156 §6) — not duplicated ranking logic, just not importable into jsdom pages (see e05-pattern-fixture.ts)", () => {
    const canonicalKeyOrder = selectTopPatternKeys(rankPatterns(e05RawPatterns), 3, true);
    expect(e05Fixture.summaryPatterns.map((p) => p.key)).toEqual(canonicalKeyOrder);
  });
});

/**
 * E05-R1 remediation. Independently re-verifies (plain arithmetic against the raw
 * `e05ThemeObservations`, never calling `classifyThemeConfidence()`/`classifyThemeTrajectory()`
 * themselves — that would be circular) that the one pattern this fixture presents is genuinely
 * produced by the real canonical builder, not hand-classified.
 */
describe("E05 season pattern evidence is genuinely derived, not hand-classified (E05-R1)", () => {
  it("is produced by the real buildTacticalThemePatterns(), with exactly one qualifying phase", () => {
    expect(e05RawPatterns).toHaveLength(1);
    expect(e05RawPatterns[0].family).toBe("TACTICAL_THEME");
    expect(e05RawPatterns[0].subtype).toBe("PRESSING_WORKING");
  });

  it("ESTABLISHED confidence is supported by >=4 distinct matches with a PRESSING/WORKING observation (independently recomputed)", () => {
    const distinctWorkingMatches = new Set(
      e05ThemeObservations.filter((o) => o.phase === "PRESSING" && o.polarity === "WORKING").map((o) => o.matchId),
    );
    expect(distinctWorkingMatches.size).toBeGreaterThanOrEqual(4);
    expect(e05RawPatterns[0].evidenceStrength).toBe("ESTABLISHED");
  });

  it("STRENGTHENING trajectory is supported by a real earlier-vs-recent rate increase (2/4 matches -> 4/4 matches)", () => {
    const earlierWithTheme = e05ThemeObservations.filter((o) => !e05RecentMatchIds.has(o.matchId));
    const recentWithTheme = e05ThemeObservations.filter((o) => e05RecentMatchIds.has(o.matchId));
    expect(new Set(earlierWithTheme.map((o) => o.matchId)).size).toBe(2);
    expect(new Set(recentWithTheme.map((o) => o.matchId)).size).toBe(4);
    expect(e05RawPatterns[0].trajectory).toBe("STRENGTHENING");
  });

  it("totalSeasonMatches accounts for matches with no observation at all ('silent' matches), not only observed ones", () => {
    const observedMatchIds = new Set(e05ThemeObservations.map((o) => o.matchId));
    expect(observedMatchIds.size).toBeLessThan(e05TotalSeasonMatches);
  });

  it("sourceRefs follow the real qualitative-evidence:{observationId} convention and every ref resolves to a real observation", () => {
    const observationIds = new Set(e05ThemeObservations.map((o) => o.id));
    for (const ref of e05RawPatterns[0].sourceRefs) {
      expect(ref).toMatch(/^qualitative-evidence:/);
      const id = ref.replace("qualitative-evidence:", "");
      expect(observationIds.has(id)).toBe(true);
    }
  });

  it("presentPattern()'s evidence sentence is not stronger than the underlying sample (6 matches, not fabricated)", () => {
    expect(e05Fixture.summaryPatterns[0].evidenceSentence).toContain("6 matches");
  });
});
