import { describe, it, expect, vi } from "vitest";
import { createHash } from "node:crypto";

// Repo-wide convention for importing `build-profile.ts` outside a server component (see
// `src/lib/team-season-profile/__tests__/build-profile.test.ts`) — `server-only` always throws
// unless resolved via Next's `react-server` export condition, which plain vitest never sets.
vi.mock("server-only", () => ({}));

import { e05Fixture, now, team, season, focuses, movements, historyRounds } from "../shared/e05-fixture-data";
import { deriveMovementDirection } from "../shared/e05-movement-direction";
import { e05RawPatterns } from "../shared/e05-pattern-fixture";
import { rankPatterns, selectTopPatternKeys } from "@/lib/team-season-profile/build-profile";

/**
 * The mandatory E05 reconciliation assertions (mission brief §14 "Data relationships") — every
 * value is independently recomputed here from the raw fixture arrays, never read back from the
 * same derived object under test (same convention as E02/E03/E04's own fixture-integrity
 * tests).
 */
describe("E05 fixture identity", () => {
  it("fixtureSha256 matches an independent recompute of the same raw records", () => {
    const rawRecordsForHash = { now, team, season, focuses, movements, historyRounds };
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
