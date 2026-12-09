import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { setupTestDb, teardownTestDb, getTestDb, seedTestFixture, type TestFixtureIds } from "@/test/test-db";
import type { OrgFilterMode } from "@/lib/tenancy/resolve-org-filter";
import {
  getEffectivePlayerPositionProfileForPlayer,
  getEffectivePlayerPositionProfilesForPlayers,
} from "../get-effective-position-profile";

let db: PrismaClient;
let fixture: TestFixtureIds;
let orgFilter: OrgFilterMode;
let freshFixtureCounter = 0;

/** `Team.name` is globally unique, not per-organisation — a second `seedTestFixture()` call in
 * the same test file needs team names distinct from the default fixture's ("Bla"/"Hvit"/"Rod"). */
function freshFixtureTeams() {
  freshFixtureCounter += 1;
  return [{ name: `AU-D1a Fixture Team ${freshFixtureCounter}` }];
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
 * Matchboard Players Operating Surface bundle, `04_DATA_AND_BATCH_LOADING_CONTRACT.md §4` /
 * `08_TEST_AND_ACCEPTANCE_MATRIX.md` items 15 and 22: the batched effective-profile loader
 * normalizes declared codes before evidence aggregation, and the single-player loader must equal
 * the corresponding batch profile for identical data.
 */
describe("getEffectivePlayerPositionProfilesForPlayers", () => {
  beforeAll(async () => {
    db = await setupTestDb();
    fixture = await seedTestFixture(db);
    orgFilter = {
      type: "org",
      filter: { organisationId: fixture.organisationId },
      filterNullable: { organisationId: fixture.organisationId },
      organisationId: fixture.organisationId,
    };
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  it("returns an empty map for an empty player list", async () => {
    const result = await getEffectivePlayerPositionProfilesForPlayers([], orgFilter);
    expect(result.size).toBe(0);
  });

  it("a legacy-declared DEFENSIVE_MIDFIELDER plus actual DM usage produces one CDM entry, not two", async () => {
    const player = fixture.players[8];
    const matchId = Object.values(fixture.matches)[0];

    await db.player.update({ where: { id: player.id }, data: { primaryPosition: "DEFENSIVE_MIDFIELDER" } });
    await db.actualPositionInterval.create({
      data: {
        organisationId: fixture.organisationId,
        matchId,
        playerId: player.id,
        position: "DM",
        startedAtMs: 0,
        endedAtMs: 40 * 60 * 1000,
        source: "STARTING_LINEUP",
      },
    });

    const result = await getEffectivePlayerPositionProfilesForPlayers([player.id], orgFilter);
    const profile = result.get(player.id)!;
    // ADR-0154 §6: DEFENSIVE_MIDFIELDER and DM are both legacy aliases now, collapsing onto the
    // canonical CDM.
    const dmEntries = profile.positions.filter((p) => p.positionId === "CDM");

    expect(dmEntries).toHaveLength(1);
    expect(profile.primary).toBe("CDM");
  });

  it("a broad declared FORWARD produces a legitimate profile entry (broad, not upgraded)", async () => {
    const player = fixture.players[9];
    await db.player.update({ where: { id: player.id }, data: { primaryPosition: "FORWARD" } });

    const result = await getEffectivePlayerPositionProfilesForPlayers([player.id], orgFilter);
    const profile = result.get(player.id)!;

    expect(profile.primary).toBe("FORWARD");
  });

  it("the single-player loader delegates to the batch loader and returns an identical profile", async () => {
    const player = fixture.players[10];
    const matchId = Object.values(fixture.matches)[1];

    await db.player.update({ where: { id: player.id }, data: { primaryPosition: "ST" } });
    await db.actualPositionInterval.create({
      data: {
        organisationId: fixture.organisationId,
        matchId,
        playerId: player.id,
        position: "ST",
        startedAtMs: 0,
        endedAtMs: 30 * 60 * 1000,
        source: "STARTING_LINEUP",
      },
    });

    const single = await getEffectivePlayerPositionProfileForPlayer(player.id, orgFilter);
    const batch = await getEffectivePlayerPositionProfilesForPlayers([player.id], orgFilter);

    expect(single.primary).toBe(batch.get(player.id)!.primary);
    expect(single.positions).toEqual(batch.get(player.id)!.positions);
  });

  /**
   * AU-D1a (Gate G) verification: sided exact tactical positions (ADR-0154) must remain distinct
   * identities through the full effective-profile pipeline, never collapsed onto their unsided
   * sibling — e.g. `LCB` and `RCB` evidence for the same player must produce two separate profile
   * entries, not one merged `CB` entry.
   */
  it("preserves LCB and RCB as two distinct profile entries, never merged into CB", async () => {
    const player = fixture.players[11];
    const [matchIdA, matchIdB] = Object.values(fixture.matches);

    await db.player.update({ where: { id: player.id }, data: { primaryPosition: "CB" } });
    await db.actualPositionInterval.create({
      data: {
        organisationId: fixture.organisationId,
        matchId: matchIdA,
        playerId: player.id,
        position: "LCB",
        startedAtMs: 0,
        endedAtMs: 40 * 60 * 1000,
        source: "STARTING_LINEUP",
      },
    });
    await db.actualPositionInterval.create({
      data: {
        organisationId: fixture.organisationId,
        matchId: matchIdB,
        playerId: player.id,
        position: "RCB",
        startedAtMs: 0,
        endedAtMs: 40 * 60 * 1000,
        source: "STARTING_LINEUP",
      },
    });

    const profile = (await getEffectivePlayerPositionProfilesForPlayers([player.id], orgFilter)).get(player.id)!;
    const positionIds = profile.positions.map((p) => p.positionId);

    expect(positionIds).toContain("LCB");
    expect(positionIds).toContain("RCB");
    expect(new Set(positionIds).size).toBe(positionIds.length); // no duplicate identity for the same position
  });

  it("discloses no evidence at all for a player queried under another organisation's filter", async () => {
    const own = await seedTestFixture(db, { createOrganisation: true, teams: freshFixtureTeams(), rotationPaths: [] });
    const other = await seedTestFixture(db, { createOrganisation: true, teams: freshFixtureTeams(), rotationPaths: [] });
    const player = own.players[0];
    const matchId = Object.values(own.matches)[0];

    await db.player.update({ where: { id: player.id }, data: { primaryPosition: "CB" } });
    await db.actualPositionInterval.create({
      data: {
        organisationId: own.organisationId,
        matchId,
        playerId: player.id,
        position: "CB",
        startedAtMs: 0,
        endedAtMs: 40 * 60 * 1000,
        source: "STARTING_LINEUP",
      },
    });

    const wrongOrgProfile = (
      await getEffectivePlayerPositionProfilesForPlayers([player.id], orgFilterFor(other.organisationId))
    ).get(player.id)!;
    expect(wrongOrgProfile.positions).toEqual([]);
    expect(wrongOrgProfile.primary).toBeNull();

    const ownOrgProfile = (
      await getEffectivePlayerPositionProfilesForPlayers([player.id], orgFilterFor(own.organisationId))
    ).get(player.id)!;
    expect(ownOrgProfile.primary).toBe("CB");
  });
});
