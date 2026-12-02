import { describe, it, expect } from "vitest";
import { deriveMovementDirection, movementDirectionRoleLabel } from "../shared/e05-movement-direction";
import type { E05MovementEntry } from "../shared/e05-fixture-types";

function entry(overrides: Partial<E05MovementEntry> = {}): E05MovementEntry {
  return {
    id: "m1",
    playerName: "Test Player",
    playerId: "p1",
    role: "SUPPORT",
    fromTeamName: "Lions U12",
    toTeamName: "Wolves U13",
    roundLabel: "Round 1",
    matchRoundId: "round-1",
    reason: null,
    isDraft: false,
    ...overrides,
  };
}

describe("deriveMovementDirection", () => {
  it("is OUTGOING when the selected team is the source", () => {
    expect(deriveMovementDirection(entry(), "Lions U12")).toBe("OUTGOING");
  });

  it("is INCOMING when the selected team is the destination", () => {
    expect(deriveMovementDirection(entry({ fromTeamName: "Panthers U12", toTeamName: "Lions U12" }), "Lions U12")).toBe("INCOMING");
  });

  it("throws rather than silently guessing when the selected team is neither side", () => {
    expect(() => deriveMovementDirection(entry(), "Hawks U11")).toThrow(/does not reference the selected team/);
  });
});

describe("movementDirectionRoleLabel", () => {
  it("combines direction and role as an explicit text label for every role", () => {
    expect(movementDirectionRoleLabel(entry({ role: "SUPPORT" }), "Lions U12")).toBe("Outgoing support");
    expect(movementDirectionRoleLabel(entry({ role: "SUPPORT", fromTeamName: "Panthers U12", toTeamName: "Lions U12" }), "Lions U12")).toBe(
      "Incoming support",
    );
    expect(movementDirectionRoleLabel(entry({ role: "DEVELOPMENT", fromTeamName: "Hawks U11", toTeamName: "Lions U12" }), "Lions U12")).toBe(
      "Incoming development movement",
    );
    expect(movementDirectionRoleLabel(entry({ role: "BACKFILL", fromTeamName: "Tigers U12", toTeamName: "Lions U12" }), "Lions U12")).toBe(
      "Incoming squad repair",
    );
  });
});
