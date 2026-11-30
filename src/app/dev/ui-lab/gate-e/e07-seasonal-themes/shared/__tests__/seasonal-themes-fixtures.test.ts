import { describe, it, expect } from "vitest";
import { presentPattern } from "@/lib/team-season-profile/presentation";
import { classifyThemeConfidence } from "@/lib/team-season-profile/qualitative-patterns";
import { classifyThemeTrajectory } from "@/lib/team-season-profile/trajectory";
import {
  buildE07TwoWindowsFixture,
  buildE07InsufficientFixture,
  TWO_WINDOWS_MATCHES,
  TWO_WINDOWS_RECENT_MATCH_IDS,
  TWO_WINDOWS_OBSERVATIONS,
  TWO_WINDOWS_BOUNDS,
} from "../seasonal-themes-fixtures";

/**
 * Gate E W3 — E07 fixture integrity. Remediation (2026-11-30): these assertions compute their
 * own expectations independently from the raw observation/match fixture and the canonical
 * classifier functions directly (`classifyThemeConfidence`/`classifyThemeTrajectory`), rather
 * than comparing a manually-assigned label against the same label echoed back by
 * `presentPattern()` -- a circular test would pass even if the fixture's trajectory/confidence
 * were simply wrong.
 */
describe("E07 fixtures — canonical derivation, not assignment", () => {
  it("has a fixed 10-match completed sequence with the latest 4 as the recent window", () => {
    expect(TWO_WINDOWS_MATCHES).toHaveLength(10);
    const sorted = [...TWO_WINDOWS_MATCHES].sort((a, b) => a.kickoff.getTime() - b.kickoff.getTime());
    expect(TWO_WINDOWS_MATCHES.map((m) => m.id)).toEqual(sorted.map((m) => m.id));
    expect(TWO_WINDOWS_RECENT_MATCH_IDS).toEqual(new Set(["match-07", "match-08", "match-09", "match-10"]));
  });

  it("every observation references a real match ID from the fixed sequence", () => {
    const matchIds = new Set(TWO_WINDOWS_MATCHES.map((m) => m.id));
    for (const o of TWO_WINDOWS_OBSERVATIONS) {
      expect(matchIds.has(o.matchId)).toBe(true);
    }
  });

  it("window bounds come from the real match kickoff dates, not observation timestamps", () => {
    expect(TWO_WINDOWS_BOUNDS.earlierWindow).toEqual({ startDate: "2027-02-14", endDate: "2027-03-21", eligibleMatches: 6 });
    expect(TWO_WINDOWS_BOUNDS.recentWindow).toEqual({ startDate: "2027-04-11", endDate: "2027-05-02", eligibleMatches: 4 });
  });

  it("TWO-WINDOWS: pressing-working's distinct-match support reconciles with the raw observations, with no duplicate inflation", () => {
    const { patterns } = buildE07TwoWindowsFixture();
    const pressing = patterns.find((p) => p.subtype === "PRESSING_WORKING");
    expect(pressing).toBeDefined();

    const matchIds = new Set(TWO_WINDOWS_OBSERVATIONS.filter((o) => o.phase === "PRESSING" && o.polarity === "WORKING").map((o) => o.matchId));
    const recentMatchIds = new Set([...matchIds].filter((id) => TWO_WINDOWS_RECENT_MATCH_IDS.has(id)));
    const earlierMatchIds = new Set([...matchIds].filter((id) => !TWO_WINDOWS_RECENT_MATCH_IDS.has(id)));

    expect(pressing!.sample.matches).toBe(matchIds.size);
    expect(pressing!.sample.recentMatches).toBe(recentMatchIds.size);
    expect(pressing!.sample.matches - (pressing!.sample.recentMatches ?? 0)).toBe(earlierMatchIds.size);
  });

  it("TWO-WINDOWS: defensive-transition-problem's distinct-match support reconciles with the raw observations", () => {
    const { patterns } = buildE07TwoWindowsFixture();
    const problem = patterns.find((p) => p.subtype === "DEFENSIVE_TRANSITION_PROBLEM");
    expect(problem).toBeDefined();

    const matchIds = new Set(
      TWO_WINDOWS_OBSERVATIONS.filter((o) => o.phase === "DEFENSIVE_TRANSITION" && o.polarity === "PROBLEM").map((o) => o.matchId),
    );
    expect(problem!.sample.matches).toBe(matchIds.size);
  });

  it("TWO-WINDOWS: the displayed trajectory for each pattern matches classifyThemeTrajectory() applied to the raw earlier/recent split independently", () => {
    const { patterns } = buildE07TwoWindowsFixture();
    for (const p of patterns) {
      const isWorking = p.subtype.endsWith("_WORKING");
      const polarity = isWorking ? "WORKING" : "PROBLEM";
      const phase = p.subtype.replace(/_WORKING$|_PROBLEM$/, "");
      const matchIds = new Set(TWO_WINDOWS_OBSERVATIONS.filter((o) => o.phase === phase && o.polarity === polarity).map((o) => o.matchId));
      const recentCount = [...matchIds].filter((id) => TWO_WINDOWS_RECENT_MATCH_IDS.has(id)).length;
      const earlierCount = matchIds.size - recentCount;
      const earlierWindowMatches = TWO_WINDOWS_MATCHES.length - TWO_WINDOWS_RECENT_MATCH_IDS.size;
      const recentWindowMatches = TWO_WINDOWS_RECENT_MATCH_IDS.size;

      const expectedTrajectory = classifyThemeTrajectory(
        { distinctMatchesWithTheme: earlierCount, windowMatches: earlierWindowMatches },
        { distinctMatchesWithTheme: recentCount, windowMatches: recentWindowMatches },
      );
      expect(p.trajectory).toBe(expectedTrajectory);
    }
  });

  it("TWO-WINDOWS: the displayed confidence for each pattern matches classifyThemeConfidence() applied to its total distinct-match count independently", () => {
    const { patterns } = buildE07TwoWindowsFixture();
    for (const p of patterns) {
      expect(p.evidenceStrength).toBe(classifyThemeConfidence(p.sample.matches));
    }
  });

  it("TWO-WINDOWS: produces one STRENGTHENING and one WEAKENING trajectory, both ESTABLISHED, from a real material difference (not forced)", () => {
    const { patterns } = buildE07TwoWindowsFixture();
    expect(patterns.map((p) => p.trajectory).sort()).toEqual(["STRENGTHENING", "WEAKENING"]);
    expect(patterns.every((p) => p.evidenceStrength === "ESTABLISHED")).toBe(true);
    expect(patterns.every((p) => p.family === "TACTICAL_THEME")).toBe(true);
  });

  it("TWO-WINDOWS: both patterns clear the real presentPattern() path with a non-empty evidence sentence and a non-null trajectory label", () => {
    const { patterns } = buildE07TwoWindowsFixture();
    for (const p of patterns) {
      const vm = presentPattern(p);
      expect(vm.evidenceSentence.length).toBeGreaterThan(0);
      expect(vm.trajectoryLabel).not.toBeNull();
    }
  });

  it("TWO-WINDOWS: window samples stay within the fixed 10-match season and never overlap", () => {
    const earlierIds = new Set(TWO_WINDOWS_MATCHES.slice(0, 6).map((m) => m.id));
    const recentIds = TWO_WINDOWS_RECENT_MATCH_IDS;
    for (const id of earlierIds) expect(recentIds.has(id)).toBe(false);
    expect(earlierIds.size + recentIds.size).toBe(TWO_WINDOWS_MATCHES.length);
  });

  it("INSUFFICIENT: no observations and only 2 completed matches produce zero patterns — no fabricated trend, no AI call needed", () => {
    const { patterns, data } = buildE07InsufficientFixture();
    expect(patterns).toEqual([]);
    expect(data.themes).toEqual([]);
    expect(data.completedMatches).toBe(2);
  });
});
