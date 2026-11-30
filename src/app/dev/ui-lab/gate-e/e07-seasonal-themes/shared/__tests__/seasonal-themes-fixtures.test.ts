import { describe, it, expect } from "vitest";
import { presentPattern } from "@/lib/team-season-profile/presentation";
import { buildE07TwoWindowsFixture, buildE07InsufficientFixture } from "../seasonal-themes-fixtures";

describe("E07 fixtures — real Team Season Profile presentation integration", () => {
  it("TWO-WINDOWS: one pattern strengthens and one weakens, both independently classified", () => {
    const { patterns } = buildE07TwoWindowsFixture();
    expect(patterns.map((p) => p.trajectory)).toEqual(["STRENGTHENING", "WEAKENING"]);
    expect(patterns.every((p) => p.family === "TACTICAL_THEME")).toBe(true);
  });

  it("TWO-WINDOWS: both patterns independently clear the real presentPattern() path with a non-empty evidence sentence", () => {
    const { patterns } = buildE07TwoWindowsFixture();
    for (const p of patterns) {
      const vm = presentPattern(p);
      expect(vm.evidenceSentence.length).toBeGreaterThan(0);
      expect(vm.trajectoryLabel).not.toBeNull();
    }
  });

  it("TWO-WINDOWS: each pattern's own earlier/recent split is derivable without a second calculation", () => {
    const { patterns } = buildE07TwoWindowsFixture();
    for (const p of patterns) {
      const recent = p.sample.recentMatches ?? 0;
      const earlier = p.sample.matches - recent;
      expect(recent).toBeGreaterThan(0);
      expect(earlier).toBeGreaterThan(0);
    }
  });

  it("INSUFFICIENT: no pattern clears the evidence bar — the fixture carries zero patterns, never a fabricated trend", () => {
    const { patterns, data } = buildE07InsufficientFixture();
    expect(patterns).toEqual([]);
    expect(data.themes).toEqual([]);
    expect(data.completedMatches).toBeGreaterThan(0);
  });
});
