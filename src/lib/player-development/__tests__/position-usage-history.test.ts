import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { setupTestDb, teardownTestDb, getTestDb, seedTestFixture, type TestFixtureIds } from "@/test/test-db";
import type { OrgFilterMode } from "@/lib/tenancy/resolve-org-filter";
import { getPlayerActualPositionHistory, getPlayersActualPositionHistory } from "../position-usage-history";

let db: PrismaClient;
let fixture: TestFixtureIds;
let orgFilter: OrgFilterMode;
let freshFixtureCounter = 0;

/** `Team.name` is globally unique, not per-organisation — a second `seedTestFixture()` call in
 * the same test file needs team names distinct from the default fixture's ("Bla"/"Hvit"/"Rod").
 * `seedTestFixture()` creates exactly one `Match` per team, so requesting `count` teams is also
 * the simplest way to get `count` independently-updatable fresh League matches in one org. */
function freshFixtureTeams(count = 1) {
  return Array.from({ length: count }, () => {
    freshFixtureCounter += 1;
    return { name: `AU-D1a Usage Fixture Team ${freshFixtureCounter}` };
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
 * Matchboard Players Operating Surface bundle, `04_DATA_AND_BATCH_LOADING_CONTRACT.md §2`:
 * batched actual-position history, with position-code normalization applied before minutes are
 * aggregated, and one grouping implementation shared by the single-player entry point.
 */
describe("getPlayersActualPositionHistory", () => {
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
    const result = await getPlayersActualPositionHistory([], orgFilter);
    expect(result.size).toBe(0);
  });

  it("groups a legacy alias and its normalized exact code into one minutes bucket, not two", async () => {
    const player = fixture.players[4];
    const matchId = Object.values(fixture.matches)[0];

    await db.actualPositionInterval.create({
      data: {
        organisationId: fixture.organisationId,
        matchId,
        playerId: player.id,
        position: "DEFENSIVE_MIDFIELDER",
        startedAtMs: 0,
        endedAtMs: 20 * 60 * 1000,
        source: "STARTING_LINEUP",
      },
    });
    await db.actualPositionInterval.create({
      data: {
        organisationId: fixture.organisationId,
        matchId,
        playerId: player.id,
        position: "DM",
        startedAtMs: 20 * 60 * 1000,
        endedAtMs: 40 * 60 * 1000,
        source: "STARTING_LINEUP",
      },
    });

    const result = await getPlayersActualPositionHistory([player.id], orgFilter);
    const usage = result.get(player.id)!.find((u) => u.matchKey === matchId)!;

    // ADR-0154 §6: DEFENSIVE_MIDFIELDER and DM are both legacy aliases now, collapsing onto the
    // canonical CDM -- not two separate buckets, and not the old (also legacy) "DM" spelling.
    expect(Object.keys(usage.minutesByPosition)).toEqual(["CDM"]);
    expect(usage.minutesByPosition.CDM).toBe(40);
  });

  it("batches multiple players in one map, each keyed by their own playerId", async () => {
    const playerA = fixture.players[5];
    const playerB = fixture.players[6];
    const matchId = Object.values(fixture.matches)[1];

    await db.actualPositionInterval.create({
      data: {
        organisationId: fixture.organisationId,
        matchId,
        playerId: playerA.id,
        position: "ST",
        startedAtMs: 0,
        endedAtMs: 30 * 60 * 1000,
        source: "STARTING_LINEUP",
      },
    });
    await db.actualPositionInterval.create({
      data: {
        organisationId: fixture.organisationId,
        matchId,
        playerId: playerB.id,
        position: "CB",
        startedAtMs: 0,
        endedAtMs: 30 * 60 * 1000,
        source: "STARTING_LINEUP",
      },
    });

    const result = await getPlayersActualPositionHistory([playerA.id, playerB.id], orgFilter);

    // "ST" is a legacy alias (ADR-0154 §6) normalizing to canonical "CF".
    expect(result.get(playerA.id)!.some((u) => u.matchKey === matchId && u.minutesByPosition.CF === 30)).toBe(true);
    expect(result.get(playerB.id)!.some((u) => u.matchKey === matchId && u.minutesByPosition.CB === 30)).toBe(true);
  });

  it("the single-player loader delegates to the batch loader and returns identical results", async () => {
    const player = fixture.players[7];
    const matchId = Object.values(fixture.matches)[2];

    await db.actualPositionInterval.create({
      data: {
        organisationId: fixture.organisationId,
        matchId,
        playerId: player.id,
        position: "GOALKEEPER",
        startedAtMs: 0,
        endedAtMs: 45 * 60 * 1000,
        source: "STARTING_LINEUP",
      },
    });

    const single = await getPlayerActualPositionHistory(player.id, orgFilter);
    const batch = await getPlayersActualPositionHistory([player.id], orgFilter);

    expect(single).toEqual(batch.get(player.id));
    expect(single.find((u) => u.matchKey === matchId)!.minutesByPosition.GK).toBe(45);
  });

  /**
   * AU-D1a (Gate G) verification: a sided exact tactical position (ADR-0154) must stay its own
   * distinct evidence bucket, never aggregated into its unsided sibling — `LCB` minutes and `RCB`
   * minutes for the same player/match are two separate entries, not one combined `CB` total.
   */
  it("keeps LCB and RCB minutes as two distinct buckets within the same match, never merged into CB", async () => {
    const player = fixture.players[8];
    const matchId = Object.values(fixture.matches)[0];

    await db.actualPositionInterval.create({
      data: {
        organisationId: fixture.organisationId,
        matchId,
        playerId: player.id,
        position: "LCB",
        startedAtMs: 0,
        endedAtMs: 20 * 60 * 1000,
        source: "STARTING_LINEUP",
      },
    });
    await db.actualPositionInterval.create({
      data: {
        organisationId: fixture.organisationId,
        matchId,
        playerId: player.id,
        position: "RCB",
        startedAtMs: 20 * 60 * 1000,
        endedAtMs: 40 * 60 * 1000,
        source: "STARTING_LINEUP",
      },
    });

    const result = await getPlayersActualPositionHistory([player.id], orgFilter);
    const usage = result.get(player.id)!.find((u) => u.matchKey === matchId)!;

    expect(usage.minutesByPosition.LCB).toBe(20);
    expect(usage.minutesByPosition.RCB).toBe(20);
    expect(usage.minutesByPosition.CB).toBeUndefined();
  });

  it("discloses no actual-position history at all for a player queried under another organisation's filter", async () => {
    const own = await seedTestFixture(db, { createOrganisation: true, teams: freshFixtureTeams(), rotationPaths: [] });
    const other = await seedTestFixture(db, { createOrganisation: true, teams: freshFixtureTeams(), rotationPaths: [] });
    const player = own.players[0];
    const matchId = Object.values(own.matches)[0];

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

    const wrongOrgResult = await getPlayersActualPositionHistory([player.id], orgFilterFor(other.organisationId));
    expect(wrongOrgResult.get(player.id) ?? []).toEqual([]);

    const ownOrgResult = await getPlayersActualPositionHistory([player.id], orgFilterFor(own.organisationId));
    expect(ownOrgResult.get(player.id)!.some((u) => u.matchKey === matchId)).toBe(true);
  });

  /**
   * Gate G AU-D1a remediation: `getPlayersActualPositionHistory()` previously admitted an
   * interval attached to a cancelled or not-yet-kicked-off match, which could then feed the
   * effective position profile, its support/confidence, and
   * `determineAutomaticPositionUpdate()`'s automatic primary-position promotion. Reuses the exact
   * same canonical predicate (`hasMatchKickedOff()`/`status === "CANCELLED"`)
   * `get-player-match-history.ts`'s own F883-05 fix already applies to the Player Detail Matches
   * tab — one lifecycle interpretation, two consumers.
   */
  describe("lifecycle eligibility (Gate G AU-D1a)", () => {
    const NOW = new Date("2026-06-15T12:00:00Z");
    const PAST = new Date("2026-06-01T10:00:00Z");
    const FUTURE = new Date("2026-07-01T10:00:00Z");

    it("excludes a cancelled League match's intervals", async () => {
      const own = await seedTestFixture(db, { createOrganisation: true, teams: freshFixtureTeams(), rotationPaths: [] });
      const player = own.players[0];
      const matchId = Object.values(own.matches)[0];
      await db.match.update({ where: { id: matchId }, data: { startsAt: PAST, status: "CANCELLED" } });
      await db.actualPositionInterval.create({
        data: { organisationId: own.organisationId, matchId, playerId: player.id, position: "CM", startedAtMs: 0, endedAtMs: 20 * 60 * 1000, source: "STARTING_LINEUP" },
      });

      const result = await getPlayersActualPositionHistory([player.id], orgFilterFor(own.organisationId), 40, NOW);
      expect((result.get(player.id) ?? []).find((u) => u.matchKey === matchId)).toBeUndefined();
    });

    it("excludes a future League match's intervals, even though cancellation was never recorded", async () => {
      const own = await seedTestFixture(db, { createOrganisation: true, teams: freshFixtureTeams(), rotationPaths: [] });
      const player = own.players[0];
      const matchId = Object.values(own.matches)[0];
      await db.match.update({ where: { id: matchId }, data: { startsAt: FUTURE } });
      await db.actualPositionInterval.create({
        data: { organisationId: own.organisationId, matchId, playerId: player.id, position: "CM", startedAtMs: 0, endedAtMs: 20 * 60 * 1000, source: "STARTING_LINEUP" },
      });

      const result = await getPlayersActualPositionHistory([player.id], orgFilterFor(own.organisationId), 40, NOW);
      expect((result.get(player.id) ?? []).find((u) => u.matchKey === matchId)).toBeUndefined();
    });

    it("retains a past League match's intervals", async () => {
      const own = await seedTestFixture(db, { createOrganisation: true, teams: freshFixtureTeams(), rotationPaths: [] });
      const player = own.players[0];
      const matchId = Object.values(own.matches)[0];
      await db.match.update({ where: { id: matchId }, data: { startsAt: PAST } });
      await db.actualPositionInterval.create({
        data: { organisationId: own.organisationId, matchId, playerId: player.id, position: "CM", startedAtMs: 0, endedAtMs: 30 * 60 * 1000, source: "STARTING_LINEUP" },
      });

      const result = await getPlayersActualPositionHistory([player.id], orgFilterFor(own.organisationId), 40, NOW);
      expect(result.get(player.id)!.find((u) => u.matchKey === matchId)?.minutesByPosition.CM).toBe(30);
    });

    /**
     * An in-progress (kicked off, not yet finished/reported) match's intervals ARE eligible —
     * ADR-0164 makes canonical actual-position evidence independent of report completion, and a
     * live-reporting interval is a real recorded fact the instant it is created, not a projection
     * of a future event. This is the documented, deliberate boundary of this fix: "kicked off",
     * never "completed" or "reported", is the eligibility question.
     */
    it("retains an in-progress (kicked off, not yet reported) match's intervals", async () => {
      const own = await seedTestFixture(db, { createOrganisation: true, teams: freshFixtureTeams(), rotationPaths: [] });
      const player = own.players[0];
      const matchId = Object.values(own.matches)[0];
      // Kickoff was 10 minutes before NOW — the match is live, no report exists at all.
      await db.match.update({ where: { id: matchId }, data: { startsAt: new Date(NOW.getTime() - 10 * 60 * 1000) } });
      await db.actualPositionInterval.create({
        data: { organisationId: own.organisationId, matchId, playerId: player.id, position: "CM", startedAtMs: 0, endedAtMs: 5 * 60 * 1000, source: "STARTING_LINEUP" },
      });

      const result = await getPlayersActualPositionHistory([player.id], orgFilterFor(own.organisationId), 40, NOW);
      expect(result.get(player.id)!.find((u) => u.matchKey === matchId)?.minutesByPosition.CM).toBe(5);
    });

    it("a cancelled match stays excluded even though its kickoff time has long since passed", async () => {
      const own = await seedTestFixture(db, { createOrganisation: true, teams: freshFixtureTeams(), rotationPaths: [] });
      const player = own.players[0];
      const matchId = Object.values(own.matches)[0];
      // Kickoff passed hours ago -- cancellation must still take precedence over "has kicked off".
      await db.match.update({ where: { id: matchId }, data: { startsAt: new Date(NOW.getTime() - 3 * 60 * 60 * 1000), status: "CANCELLED" } });
      await db.actualPositionInterval.create({
        data: { organisationId: own.organisationId, matchId, playerId: player.id, position: "CM", startedAtMs: 0, endedAtMs: 20 * 60 * 1000, source: "STARTING_LINEUP" },
      });

      const result = await getPlayersActualPositionHistory([player.id], orgFilterFor(own.organisationId), 40, NOW);
      expect((result.get(player.id) ?? []).find((u) => u.matchKey === matchId)).toBeUndefined();
    });

    it("excludes a cancelled Event match's intervals", async () => {
      const own = await seedTestFixture(db, { createOrganisation: true, teams: freshFixtureTeams(), rotationPaths: [] });
      const player = own.players[0];
      const event = await db.event.create({
        data: {
          name: "AU-D1a Cancelled Event",
          eventType: "CUP",
          startsAt: PAST,
          endsAt: new Date(PAST.getTime() + 8 * 60 * 60 * 1000),
          gameFormat: "SEVEN_A_SIDE",
          organisationId: own.organisationId,
          footballGroupId: own.footballGroupId,
        },
      });
      const squad = await db.eventSquad.create({
        data: { eventId: event.id, name: "Squad", intent: "COMPETITIVE", targetSize: 7, organisationId: own.organisationId },
      });
      const eventMatch = await db.eventMatch.create({
        data: {
          eventId: event.id,
          eventSquadId: squad.id,
          category: "CUP",
          opponentName: "Cancelled FC",
          startsAt: PAST,
          status: "CANCELLED",
          organisationId: own.organisationId,
        },
      });
      await db.actualPositionInterval.create({
        data: { organisationId: own.organisationId, eventMatchId: eventMatch.id, playerId: player.id, position: "CM", startedAtMs: 0, endedAtMs: 20 * 60 * 1000, source: "STARTING_LINEUP" },
      });

      const result = await getPlayersActualPositionHistory([player.id], orgFilterFor(own.organisationId), 40, NOW);
      expect((result.get(player.id) ?? []).find((u) => u.matchKey === eventMatch.id)).toBeUndefined();
    });

    it("excludes a future Event match's intervals", async () => {
      const own = await seedTestFixture(db, { createOrganisation: true, teams: freshFixtureTeams(), rotationPaths: [] });
      const player = own.players[0];
      const event = await db.event.create({
        data: {
          name: "AU-D1a Future Event",
          eventType: "CUP",
          startsAt: FUTURE,
          endsAt: new Date(FUTURE.getTime() + 8 * 60 * 60 * 1000),
          gameFormat: "SEVEN_A_SIDE",
          organisationId: own.organisationId,
          footballGroupId: own.footballGroupId,
        },
      });
      const squad = await db.eventSquad.create({
        data: { eventId: event.id, name: "Squad", intent: "COMPETITIVE", targetSize: 7, organisationId: own.organisationId },
      });
      const eventMatch = await db.eventMatch.create({
        data: {
          eventId: event.id,
          eventSquadId: squad.id,
          category: "CUP",
          opponentName: "Future FC",
          startsAt: FUTURE,
          organisationId: own.organisationId,
        },
      });
      await db.actualPositionInterval.create({
        data: { organisationId: own.organisationId, eventMatchId: eventMatch.id, playerId: player.id, position: "CM", startedAtMs: 0, endedAtMs: 20 * 60 * 1000, source: "STARTING_LINEUP" },
      });

      const result = await getPlayersActualPositionHistory([player.id], orgFilterFor(own.organisationId), 40, NOW);
      expect((result.get(player.id) ?? []).find((u) => u.matchKey === eventMatch.id)).toBeUndefined();
    });

    it("retains a past Event match's intervals", async () => {
      const own = await seedTestFixture(db, { createOrganisation: true, teams: freshFixtureTeams(), rotationPaths: [] });
      const player = own.players[0];
      const event = await db.event.create({
        data: {
          name: "AU-D1a Past Event",
          eventType: "CUP",
          startsAt: PAST,
          endsAt: new Date(PAST.getTime() + 8 * 60 * 60 * 1000),
          gameFormat: "SEVEN_A_SIDE",
          organisationId: own.organisationId,
          footballGroupId: own.footballGroupId,
        },
      });
      const squad = await db.eventSquad.create({
        data: { eventId: event.id, name: "Squad", intent: "COMPETITIVE", targetSize: 7, organisationId: own.organisationId },
      });
      const eventMatch = await db.eventMatch.create({
        data: {
          eventId: event.id,
          eventSquadId: squad.id,
          category: "CUP",
          opponentName: "Past FC",
          startsAt: PAST,
          organisationId: own.organisationId,
        },
      });
      await db.actualPositionInterval.create({
        data: { organisationId: own.organisationId, eventMatchId: eventMatch.id, playerId: player.id, position: "CM", startedAtMs: 0, endedAtMs: 25 * 60 * 1000, source: "STARTING_LINEUP" },
      });

      const result = await getPlayersActualPositionHistory([player.id], orgFilterFor(own.organisationId), 40, NOW);
      expect(result.get(player.id)!.find((u) => u.matchKey === eventMatch.id)?.minutesByPosition.CM).toBe(25);
    });

    /**
     * The exact invariant PR #883's F883-07 remediation established for the sibling Matches-tab
     * loader: eligibility must be decided over the complete candidate set, with limiting applied
     * only afterward — never a bounded/oversampled candidate set that could let newer ineligible
     * matches crowd out an older eligible one. This loader never introduced an oversampling
     * buffer in the first place (the underlying interval query was always unconditional), so this
     * proves that invariant holds by construction, not by a buffer size that happens to be large
     * enough.
     */
    it("still returns the eligible match within a tight limit despite several newer ineligible matches", async () => {
      const own = await seedTestFixture(db, { createOrganisation: true, teams: freshFixtureTeams(4), rotationPaths: [] });
      const player = own.players[0];
      const matchIds = Object.values(own.matches);
      const eligibleMatchId = matchIds[0]!;
      const cancelledMatchId = matchIds[1]!;
      const futureMatchId = matchIds[2]!;
      const alsoCancelledMatchId = matchIds[3]!;

      await db.match.update({ where: { id: eligibleMatchId }, data: { startsAt: PAST } });
      await db.match.update({ where: { id: cancelledMatchId }, data: { startsAt: new Date(PAST.getTime() + 60 * 60 * 1000), status: "CANCELLED" } });
      await db.match.update({ where: { id: futureMatchId }, data: { startsAt: FUTURE } });
      await db.match.update({ where: { id: alsoCancelledMatchId }, data: { startsAt: new Date(PAST.getTime() + 2 * 60 * 60 * 1000), status: "CANCELLED" } });

      for (const matchId of [eligibleMatchId, cancelledMatchId, futureMatchId, alsoCancelledMatchId]) {
        await db.actualPositionInterval.create({
          data: { organisationId: own.organisationId, matchId, playerId: player.id, position: "CM", startedAtMs: 0, endedAtMs: 10 * 60 * 1000, source: "STARTING_LINEUP" },
        });
      }

      const result = await getPlayersActualPositionHistory([player.id], orgFilterFor(own.organisationId), 1, NOW);
      const matches = result.get(player.id)!;
      expect(matches).toHaveLength(1);
      expect(matches[0]!.matchKey).toBe(eligibleMatchId);
    });

    it("the single-player loader applies the same lifecycle eligibility as the batch loader", async () => {
      const own = await seedTestFixture(db, { createOrganisation: true, teams: freshFixtureTeams(), rotationPaths: [] });
      const player = own.players[0];
      const matchId = Object.values(own.matches)[0];
      await db.match.update({ where: { id: matchId }, data: { startsAt: FUTURE } });
      await db.actualPositionInterval.create({
        data: { organisationId: own.organisationId, matchId, playerId: player.id, position: "CM", startedAtMs: 0, endedAtMs: 20 * 60 * 1000, source: "STARTING_LINEUP" },
      });

      const result = await getPlayerActualPositionHistory(player.id, orgFilterFor(own.organisationId), 40, NOW);
      expect(result.find((u) => u.matchKey === matchId)).toBeUndefined();
    });
  });
});
