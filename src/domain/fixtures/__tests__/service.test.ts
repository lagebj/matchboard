import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import type { OrgFilterMode } from "@/lib/tenancy/resolve-org-filter";
import { setupTestDb, teardownTestDb, getTestDb, seedTestFixture, type TestFixtureIds } from "@/test/test-db";
import { logger } from "@/lib/logger";
import { getFixturesOverview } from "../service";

const testOrgFilter = (organisationId: string): OrgFilterMode => ({
  type: "org",
  filter: { organisationId },
  filterNullable: { organisationId },
  organisationId,
});

vi.mock("@/lib/db", () => ({
  get db() { return getTestDb(); },
}));

// Gate G AU-E1 regression (remediation round, filed as a known limitation, see the linked
// GitHub issue in GATE_G_STATUS.md "AU-E1"): forces `computeRoundPlanIntegrity()` to reject for
// exactly one round id while delegating to the real, unmocked implementation for every other
// round -- this only swaps the narrow integrity dependency, never the fixtures service itself,
// so every other test in this file still exercises the real DB-backed computation end to end.
const { failingRoundIdRef } = vi.hoisted(() => ({ failingRoundIdRef: { current: null as string | null } }));

vi.mock("@/lib/selection/compute-plan-integrity", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/selection/compute-plan-integrity")>();
  return {
    ...actual,
    computeRoundPlanIntegrity: vi.fn(async (roundId: string) => {
      if (roundId === failingRoundIdRef.current) {
        throw new Error("Simulated computeRoundPlanIntegrity failure (Gate G AU-E1 regression)");
      }
      return actual.computeRoundPlanIntegrity(roundId);
    }),
  };
});

let testDb: PrismaClient;
let fixture: TestFixtureIds;

describe("Fixtures Service", () => {
  beforeAll(async () => {
    testDb = await setupTestDb();
    fixture = await seedTestFixture(testDb);
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  describe("getFixturesOverview", () => {
    it("returns periods with rounds and matches from seeded data", async () => {
      const overview = await getFixturesOverview(testOrgFilter(fixture.organisationId));
      expect(overview.periods.length).toBeGreaterThanOrEqual(1);

      const period = overview.periods[0];
      expect(period.rounds.length).toBeGreaterThanOrEqual(1);

      const round = period.rounds[0];
      expect(round.matches.length).toBeGreaterThanOrEqual(1);
      expect(round.selectionState).toBeDefined();
      expect(round.hasDraftSelections).toBeDefined();
      expect(round.hasMatches).toBe(true);
    });

    it("includes match details", async () => {
      const overview = await getFixturesOverview(testOrgFilter(fixture.organisationId));
      const match = overview.periods[0].rounds[0].matches[0];
      expect(match.teamId).toBeDefined();
      expect(match.teamName).toBeDefined();
      expect(typeof match.blockerCount).toBe("number");
      expect(typeof match.decisionRequiredCount).toBe("number");
      expect(typeof match.selectedPlayerCount).toBe("number");
    });

    it("reports blockerCount and decisionRequiredCount from live plan integrity", async () => {
      const overview = await getFixturesOverview(testOrgFilter(fixture.organisationId));
      const round = overview.periods[0].rounds[0];

      expect(typeof round.blockerCount).toBe("number");
      expect(typeof round.decisionRequiredCount).toBe("number");
      expect(round.readinessState).toBeDefined();

      for (const match of round.matches) {
        expect(typeof match.blockerCount).toBe("number");
        expect(typeof match.decisionRequiredCount).toBe("number");
      }
    });

    it("computes readiness from live plan integrity signals", async () => {
      const overview = await getFixturesOverview(testOrgFilter(fixture.organisationId));

      for (const period of overview.periods) {
        for (const round of period.rounds) {
          if (round.blockerCount > 0) {
            expect(round.readinessState).toBe("NOT_PLAYABLE");
          } else if (round.decisionRequiredCount > 0) {
            expect(round.readinessState).toBe("AT_RISK");
          } else {
            expect(round.readinessState).toBe("READY");
          }

          for (const match of round.matches) {
            if (match.blockerCount > 0) {
              expect(match.readinessState).toBe("NOT_PLAYABLE");
            } else if (match.decisionRequiredCount > 0) {
              expect(match.readinessState).toBe("AT_RISK");
            } else {
              expect(match.readinessState).toBe("READY");
            }
          }
        }
      }
    });

    it("counts draft selections per match", async () => {
      const matchId = Object.values(fixture.matches)[0];
      const player = fixture.players[0];

      await testDb.selection.create({
        data: {
          matchId,
          matchRoundId: fixture.matchRoundId,
          playerId: player.id,
          role: "CORE",
          status: "DRAFT",
          organisationId: fixture.organisationId,
        },
      });

      const overview = await getFixturesOverview(testOrgFilter(fixture.organisationId));
      const match = overview.periods[0].rounds[0].matches.find((m) => m.id === matchId);
      expect(match?.selectedPlayerCount).toBeGreaterThanOrEqual(1);
    });

    it("reports post-match status for matches with reports", async () => {
      const matchId = Object.values(fixture.matches)[0];

      await testDb.postMatchReport.create({
        data: {
          matchId,
          status: "LOCKED",
          organisationId: fixture.organisationId,
        },
      });

      const overview = await getFixturesOverview(testOrgFilter(fixture.organisationId));
      const match = overview.periods[0].rounds[0].matches.find((m) => m.id === matchId);
      expect(match?.postMatchStatus).toBe("LOCKED");
    });

    it("marks isCurrent true only for the league season whose date range contains today (2026-08-24 League-default regression)", async () => {
      const season = await testDb.season.findFirstOrThrow({ where: { organisationId: fixture.organisationId } });

      const now = new Date();
      const currentPeriod = await testDb.leagueSeason.create({
        data: {
          name: "Current Period",
          part: "FALL",
          seasonId: season.id,
          startDate: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000),
          endDate: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
          organisationId: fixture.organisationId,
          footballGroupId: fixture.footballGroupId,
        },
      });

      const overview = await getFixturesOverview(testOrgFilter(fixture.organisationId));
      const currentInResult = overview.periods.find((p) => p.id === currentPeriod.id);
      const otherPeriods = overview.periods.filter((p) => p.id !== currentPeriod.id);

      expect(currentInResult?.isCurrent).toBe(true);
      expect(overview.periods.filter((p) => p.isCurrent).length).toBe(1);
      // The originally-seeded period (2025-01-06 to 2025-06-30) does not contain today — must stay false.
      for (const other of otherPeriods) expect(other.isCurrent).toBe(false);

      await testDb.leagueSeason.delete({ where: { id: currentPeriod.id } });
    });

    it("logs a planning-integrity failure while retaining the known zero-blocker fallback -- not proof the fallback is correct, only that it is observable and does not break other rounds (Gate G AU-E1 remediation)", async () => {
      const teamName = Object.keys(fixture.teams)[0]!;
      const failingRound = await testDb.matchRound.create({
        data: {
          name: "W20 Test (integrity failure)",
          leagueSeasonId: fixture.leagueSeasonId,
          status: "DRAFT",
          organisationId: fixture.organisationId,
        },
      });
      const opponentTeam = await testDb.opponentTeam.upsert({
        where: {
          organisationId_normalizedName: {
            organisationId: fixture.organisationId,
            normalizedName: "integrity-failure-opponent",
          },
        },
        update: { displayName: "Integrity Failure Opponent" },
        create: {
          displayName: "Integrity Failure Opponent",
          normalizedName: "integrity-failure-opponent",
          organisationId: fixture.organisationId,
        },
      });
      const failingMatch = await testDb.match.create({
        data: {
          matchRoundId: failingRound.id,
          teamId: fixture.teams[teamName]!,
          opponent: "Integrity Failure Opponent",
          opponentTeamId: opponentTeam.id,
          startsAt: new Date("2025-05-05T10:00:00Z"),
          homeAway: "HOME",
          squadSize: 11,
          matchType: "FRIENDLY",
          gameFormat: "ELEVEN_A_SIDE",
          organisationId: fixture.organisationId,
        },
      });

      const loggerErrorSpy = vi.spyOn(logger, "error").mockImplementation(() => undefined);
      failingRoundIdRef.current = failingRound.id;

      try {
        const overview = await getFixturesOverview(testOrgFilter(fixture.organisationId));

        // The failure was attempted and logged with the expected round/organisation/error/marker.
        expect(loggerErrorSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            roundId: failingRound.id,
            organisationId: fixture.organisationId,
            fallback: "ZERO_BLOCKERS_AND_DECISIONS",
            err: expect.objectContaining({ message: expect.stringContaining("Simulated computeRoundPlanIntegrity failure") }),
          }),
          expect.stringContaining("computeRoundPlanIntegrity failed for round"),
        );

        const period = overview.periods.find((p) => p.id === fixture.leagueSeasonId);
        const failedRoundResult = period?.rounds.find((r) => r.id === failingRound.id);
        expect(failedRoundResult).toBeDefined();
        // The service continues with the known zero fallback: this is the documented limitation
        // itself, not a correctness guarantee -- a round whose integrity computation genuinely
        // failed can still present as READY, because a real failure is indistinguishable here
        // from a verified-clear round (see GATE_G_STATUS.md "AU-E1" and the linked GitHub issue).
        expect(failedRoundResult!.blockerCount).toBe(0);
        expect(failedRoundResult!.decisionRequiredCount).toBe(0);
        expect(failedRoundResult!.readinessState).toBe("READY");

        // Other, unaffected rounds (including the originally seeded round) still process
        // correctly via the real, unmocked computation -- one round's failure must never corrupt
        // or block another round's result.
        const unaffectedRound = period?.rounds.find((r) => r.id === fixture.matchRoundId);
        expect(unaffectedRound).toBeDefined();
        expect(typeof unaffectedRound!.blockerCount).toBe("number");
        expect(typeof unaffectedRound!.decisionRequiredCount).toBe("number");
        expect(unaffectedRound!.readinessState).toBeDefined();
        expect(
          loggerErrorSpy.mock.calls.some((call) => (call[0] as { roundId?: string })?.roundId === fixture.matchRoundId),
        ).toBe(false);
      } finally {
        failingRoundIdRef.current = null;
        loggerErrorSpy.mockRestore();
        await testDb.match.delete({ where: { id: failingMatch.id } });
        await testDb.matchRound.delete({ where: { id: failingRound.id } });
      }
    });
  });
});