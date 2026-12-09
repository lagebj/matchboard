import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { setupTestDb, teardownTestDb, getTestDb, seedTestFixture } from "@/test/test-db";
import type { OrgFilterMode } from "@/lib/tenancy/resolve-org-filter";
import { evolvePlayerPositionProfile } from "../sync-effective-position";

let db: PrismaClient;
let freshFixtureCounter = 0;

/** `Team.name` is globally unique — each test needs its own set of fresh team names. */
function freshFixtureTeams(count: number) {
  return Array.from({ length: count }, () => {
    freshFixtureCounter += 1;
    return { name: `AU-D1a Sync Fixture Team ${freshFixtureCounter}` };
  });
}

function orgFilterFor(organisationId: string): OrgFilterMode {
  return {
    type: "org",
    filter: { organisationId },
    filterNullable: { organisationId },
    organisationId,
  };
}

vi.mock("@/lib/db", () => ({
  get db() {
    return getTestDb();
  },
}));

/**
 * Gate G AU-D1a remediation: `evolvePlayerPositionProfile()` (ADR-0139's automatic
 * primary-position promotion, retained unchanged by ADR-0160 — see that ADR's "What this ADR
 * does not do") draws its evidence from `getPlayerActualPositionHistory()`. Before this
 * remediation, that loader admitted intervals from cancelled or not-yet-kicked-off matches,
 * meaning a batch of ineligible matches with strong evidence for a different position could
 * trigger a real, persisted primary-position mutation and `DecisionRecord` the coach never
 * actually earned through genuine completed-or-live football. This suite proves the fix holds at
 * the orchestrator layer, not only at the lower loader layer.
 */
describe("evolvePlayerPositionProfile — ineligible evidence cannot drive automatic promotion (Gate G AU-D1a)", () => {
  beforeAll(async () => {
    db = await setupTestDb();
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  it("does not promote the primary position when sufficiently strong CB evidence comes entirely from cancelled matches", async () => {
    const own = await seedTestFixture(db, { createOrganisation: true, teams: freshFixtureTeams(6), rotationPaths: [] });
    const player = own.players[0];
    await db.player.update({ where: { id: player.id }, data: { primaryPosition: "CF", secondaryPosition: null, tertiaryPosition: null } });

    const matchIds = Object.values(own.matches);
    const now = new Date("2026-08-01T12:00:00Z");
    for (const [i, matchId] of matchIds.entries()) {
      // Each match 7 days apart, well in the past relative to `now` -- would normally be a
      // textbook promotion case (mirrors effective-position-profile.test.ts's own
      // "promotes once a clear margin persists" fixture), except every one is CANCELLED.
      await db.match.update({
        where: { id: matchId },
        data: { startsAt: new Date(now.getTime() - (i * 7 + 1) * 24 * 60 * 60 * 1000), status: "CANCELLED" },
      });
      await db.actualPositionInterval.create({
        data: {
          organisationId: own.organisationId,
          matchId,
          playerId: player.id,
          position: "CB",
          startedAtMs: 0,
          endedAtMs: 70 * 60 * 1000,
          source: "STARTING_LINEUP",
        },
      });
    }

    const result = await evolvePlayerPositionProfile(player.id, orgFilterFor(own.organisationId));
    expect(result.updated).toBe(false);

    const refreshed = await db.player.findFirst({ where: { id: player.id } });
    expect(refreshed?.primaryPosition).toBe("CF");

    const decisionRecords = await db.decisionRecord.findMany({
      where: { entityType: "Player", entityId: player.id, decisionType: "POSITION_PROFILE_EVOLUTION" },
    });
    expect(decisionRecords).toHaveLength(0);
  });

  /**
   * Positive control for the test above: the exact same evidence shape, eligible (not
   * cancelled), DOES promote -- proving the negative result above comes from the lifecycle
   * exclusion, not from some other reason the fixture happens to never promote.
   */
  it("promotes the primary position when the same evidence volume comes from eligible matches", async () => {
    const own = await seedTestFixture(db, { createOrganisation: true, teams: freshFixtureTeams(6), rotationPaths: [] });
    const player = own.players[0];
    await db.player.update({ where: { id: player.id }, data: { primaryPosition: "CF", secondaryPosition: null, tertiaryPosition: null } });

    const matchIds = Object.values(own.matches);
    const now = new Date("2026-08-01T12:00:00Z");
    for (const [i, matchId] of matchIds.entries()) {
      await db.match.update({
        where: { id: matchId },
        data: { startsAt: new Date(now.getTime() - (i * 7 + 1) * 24 * 60 * 60 * 1000) },
      });
      await db.actualPositionInterval.create({
        data: {
          organisationId: own.organisationId,
          matchId,
          playerId: player.id,
          position: "CB",
          startedAtMs: 0,
          endedAtMs: 70 * 60 * 1000,
          source: "STARTING_LINEUP",
        },
      });
    }

    const result = await evolvePlayerPositionProfile(player.id, orgFilterFor(own.organisationId));
    expect(result.updated).toBe(true);

    const refreshed = await db.player.findFirst({ where: { id: player.id } });
    expect(refreshed?.primaryPosition).toBe("CB");

    const decisionRecords = await db.decisionRecord.findMany({
      where: { entityType: "Player", entityId: player.id, decisionType: "POSITION_PROFILE_EVOLUTION" },
    });
    expect(decisionRecords).toHaveLength(1);
  });
});
