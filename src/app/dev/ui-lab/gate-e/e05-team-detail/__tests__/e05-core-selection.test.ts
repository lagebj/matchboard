import { describe, it, expect } from "vitest";
import { computeCoreCount } from "../shared/e05-core-selection";
import type { E05RoundCoreSelection } from "../shared/e05-fixture-types";

function sel(overrides: Partial<E05RoundCoreSelection> = {}): E05RoundCoreSelection {
  return { playerId: "p1", matchRoundId: "round-1", role: "CORE", playerCoreTeamId: "team-a", ...overrides };
}

describe("computeCoreCount", () => {
  it("counts distinct players for the given round and team", () => {
    const selections = [
      sel({ playerId: "p1" }),
      sel({ playerId: "p2" }),
      sel({ playerId: "p3" }),
    ];
    expect(computeCoreCount(selections, "round-1", "team-a")).toBe(3);
  });

  it("deduplicates a player recorded twice in the same round", () => {
    const selections = [sel({ playerId: "p1" }), sel({ playerId: "p1" })];
    expect(computeCoreCount(selections, "round-1", "team-a")).toBe(1);
  });

  it("excludes selections from a different round", () => {
    const selections = [sel({ playerId: "p1", matchRoundId: "round-2" })];
    expect(computeCoreCount(selections, "round-1", "team-a")).toBe(0);
  });

  it("excludes selections whose player belongs to a different core team", () => {
    const selections = [sel({ playerId: "p1", playerCoreTeamId: "team-b" })];
    expect(computeCoreCount(selections, "round-1", "team-a")).toBe(0);
  });

  it("returns 0 for an empty selection set", () => {
    expect(computeCoreCount([], "round-1", "team-a")).toBe(0);
  });
});
