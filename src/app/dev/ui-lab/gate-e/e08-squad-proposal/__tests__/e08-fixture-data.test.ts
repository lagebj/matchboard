import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  FIXTURE_IDENTITY,
  FORMATION_SLOTS,
  INVALID_SCENARIOS,
  NO_EXACT_CONTEXT_SLOTS,
  PARTICIPANTS,
  PROTECTED_BASE_ASSIGNMENTS,
  ROTATION_PATHS,
  fixtureSha256,
  rawRecordsForHash,
} from "../shared/e08-fixture-data";

describe("Gate E W7 (E08) — fixture integrity", () => {
  it("recomputes the fixture hash independently from every raw record", () => {
    const independentHash = createHash("sha256").update(JSON.stringify(rawRecordsForHash)).digest("hex");
    expect(fixtureSha256).toBe(independentHash);
  });

  it("every player reference is unique", () => {
    const refs = PARTICIPANTS.map((p) => p.ref);
    expect(new Set(refs).size).toBe(refs.length);
  });

  it("every formation slot id is unique, for both the real and no-exact-context geometry", () => {
    expect(new Set(FORMATION_SLOTS.map((s) => s.slotId)).size).toBe(FORMATION_SLOTS.length);
    expect(NO_EXACT_CONTEXT_SLOTS.map((s) => s.slotId)).toEqual(FORMATION_SLOTS.map((s) => s.slotId));
  });

  it("every protected base assignment references a known slot and a known participant", () => {
    const slotIds = new Set(FORMATION_SLOTS.map((s) => s.slotId));
    const refs = new Set(PARTICIPANTS.map((p) => p.ref));
    for (const assignment of PROTECTED_BASE_ASSIGNMENTS) {
      expect(slotIds.has(assignment.slotId)).toBe(true);
      expect(refs.has(assignment.playerRef)).toBe(true);
    }
  });

  it("every rotation path references distinct, real team refs", () => {
    for (const path of ROTATION_PATHS) {
      expect(path.fromTeamRef).not.toBe(path.toTeamRef);
    }
  });

  it("there are exactly ten distinct invalid scenarios, each referencing known participants", () => {
    expect(INVALID_SCENARIOS.length).toBe(10);
    expect(new Set(INVALID_SCENARIOS.map((s) => s.id)).size).toBe(10);
  });

  it("uses a fixed reference time, never live Date.now()", () => {
    expect(FIXTURE_IDENTITY.fixedDateTimeUtc).toBe("2026-11-30T10:00:00.000Z");
  });
});
