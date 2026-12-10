import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { setupTestDb, teardownTestDb, seedTestFixture, getTestDb, type TestFixtureIds } from "@/test/test-db";
import { persistMatchContextPack } from "../persist-match-context";
import { rebuildActualTimeline, rebuildEventActualTimeline } from "@/lib/evidence/actual-timeline";
import { buildLeagueMatchRef } from "@/lib/evidence/adapters/league-evidence-adapter";
import { buildEventMatchRef } from "@/lib/evidence/adapters/event-evidence-adapter";
import { buildAssistantCoachContext } from "@/lib/ai/context/assistant-coach";
import { computeSourceFingerprint } from "@/lib/ai/fingerprints";

vi.mock("@/lib/db", () => ({
  get db() {
    return getTestDb();
  },
}));
vi.mock("server-only", () => ({}));

let testDb: PrismaClient;

/**
 * post-match-learning-pipeline.test.ts already covers the real end-to-end wiring (a well-formed
 * League match producing real measurements, and a re-run replacing rather than duplicating
 * them). This file covers persistMatchContextPack's own no-op behaviour, which that pipeline
 * test never exercises.
 */
describe("persistMatchContextPack — unresolvable ref (ADR-0155 step B3)", () => {
  let fixtureIds: TestFixtureIds;

  beforeAll(async () => {
    testDb = await setupTestDb();
    fixtureIds = await seedTestFixture(testDb, { playersPerTeam: 2 });
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  it("is a true no-op for a match id that does not exist — never deletes or inserts", async () => {
    const outcome = await persistMatchContextPack({ kind: "LEAGUE_MATCH", matchId: "does-not-exist", leagueSeasonId: null });

    expect(outcome.measurementsWritten).toBe(0);
    const rows = await testDb.derivedMeasurement.findMany({ where: { matchId: "does-not-exist" } });
    expect(rows).toEqual([]);
  });

  it("never wipes existing measurements for an unresolvable ref", async () => {
    const matchId = fixtureIds.matches["Bla"];
    await testDb.derivedMeasurement.create({
      data: {
        organisationId: fixtureIds.organisationId,
        matchId,
        playerId: "p1",
        metricKey: "role_seconds",
        metricVersion: 1,
        scopeType: "MATCH",
        scopeKey: matchId,
        value: 100,
        unit: "seconds",
        coverage: "COMPLETE",
        eligible: true,
        missingInputs: [],
        warnings: [],
        dimensions: { position: "CM" },
        sourceRefs: [],
        inputRevision: "fixture-revision",
      },
    });

    // A different, non-existent match id -- resolving organisationId for it fails, so this
    // must never touch the real match's existing row above.
    await persistMatchContextPack({ kind: "LEAGUE_MATCH", matchId: "does-not-exist-2", leagueSeasonId: null });

    const rows = await testDb.derivedMeasurement.findMany({ where: { matchId } });
    expect(rows).toHaveLength(1);
    expect(rows[0]!.value).toBe(100);
  });
});

/**
 * Gate G AU-D6a second remediation round (2026-12-10): `persistMatchContextPack()` and
 * `recomputePlayerTrends()` previously deleted and recreated every row unconditionally on every
 * call, even when the freshly computed materialization was byte-identical to what was already
 * persisted -- generating a brand new `DerivedMeasurement.id`/`DerivedTrend.id` for genuinely
 * unchanged evidence. Since `buildAssistantCoachContext()` embeds each row's own `id` directly in
 * the context it fingerprints, this meant a real, idempotent recomputation (e.g. the "Rebuild
 * Evidence" replay path) could invalidate an otherwise-unchanged Assistant Coach review purely
 * from row-identity churn -- a second, deeper instability than the volatile `generatedAt` field
 * the first remediation round fixed. These tests exercise the real derivation pipeline
 * end to end (real lineup -> real `ActualPositionInterval` -> real `persistMatchContextPack`),
 * never a hand-crafted draft, so they prove the fix against production code's own output, not an
 * assumption about what it produces.
 */
describe("persistMatchContextPack / recomputePlayerTrends — evidence-recomputation identity stability (AU-D6a remediation)", () => {
  let fixtureIds: TestFixtureIds;

  beforeAll(async () => {
    testDb = await setupTestDb();
    fixtureIds = await seedTestFixture(testDb, { playersPerTeam: 3 });
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  async function buildLeagueLineup(matchId: string, teamId: string, playerIds: string[]) {
    const formation = await testDb.formation.create({
      data: { name: "AU-D6a Identity Formation", gameFormat: "ELEVEN_A_SIDE", organisationId: fixtureIds.organisationId },
    });
    const slots = [];
    for (let i = 0; i < playerIds.length; i++) {
      const slot = await testDb.formationSlot.create({
        data: {
          formationId: formation.id,
          gridX: i,
          gridY: 0,
          label: `Slot ${i}`,
          shortLabel: `S${i}`,
          roleType: i === 0 ? "GOALKEEPER" : "DEFENDER",
          organisationId: fixtureIds.organisationId,
        },
      });
      slots.push(slot);
    }
    const lineup = await testDb.matchLineup.create({
      data: { matchId, teamId, formationId: formation.id, status: "CONFIRMED", organisationId: fixtureIds.organisationId },
    });
    for (let i = 0; i < playerIds.length; i++) {
      await testDb.matchLineupAssignment.create({
        data: { matchLineupId: lineup.id, slotId: slots[i]!.id, playerId: playerIds[i]!, organisationId: fixtureIds.organisationId },
      });
    }
  }

  it("[Test A] a League match: identical recomputation preserves every DerivedMeasurement's own id, and the real Assistant Coach fingerprint is identical before and after replay", async () => {
    const teamId = fixtureIds.teams["Bla"];
    const players = fixtureIds.players.filter((p) => p.coreTeamId === teamId).slice(0, 3);
    const match = await testDb.match.create({
      data: {
        matchRoundId: fixtureIds.matchRoundId,
        teamId,
        opponent: "AU-D6a Identity Opponent A",
        startsAt: new Date("2026-03-01T10:00:00Z"),
        homeAway: "HOME",
        matchType: "LEAGUE",
        gameFormat: "ELEVEN_A_SIDE",
        matchDurationMinutes: 50,
        organisationId: fixtureIds.organisationId,
      },
    });
    await buildLeagueLineup(
      match.id,
      teamId,
      players.map((p) => p.id),
    );
    await rebuildActualTimeline(match.id);
    const ref = await buildLeagueMatchRef(match.id);

    const first = await persistMatchContextPack(ref);
    expect(first.measurementsWritten).toBeGreaterThan(0);
    const measurementsBefore = await testDb.derivedMeasurement.findMany({ where: { matchId: match.id }, orderBy: { id: "asc" } });
    expect(measurementsBefore.length).toBeGreaterThan(0);

    const subjectPlayerId = players[0]!.id;
    const contextBefore = await buildAssistantCoachContext({ organisationId: fixtureIds.organisationId, scopeId: subjectPlayerId });
    expect(contextBefore).not.toBeNull();
    const fingerprintBefore = computeSourceFingerprint(contextBefore!.normalizedContext);

    // Real idempotent replay -- the exact mechanism `replayPostMatchLearningHistory()` ("Rebuild
    // Evidence") uses, against completely unchanged underlying lineup/interval data.
    const second = await persistMatchContextPack(ref);
    expect(second.measurementsWritten).toBe(first.measurementsWritten);
    const measurementsAfter = await testDb.derivedMeasurement.findMany({ where: { matchId: match.id }, orderBy: { id: "asc" } });

    expect(measurementsAfter.map((m) => m.id)).toEqual(measurementsBefore.map((m) => m.id));
    expect(measurementsAfter.map((m) => m.computedAt.getTime())).toEqual(measurementsBefore.map((m) => m.computedAt.getTime()));
    expect(measurementsAfter.map((m) => m.value)).toEqual(measurementsBefore.map((m) => m.value));

    const contextAfter = await buildAssistantCoachContext({ organisationId: fixtureIds.organisationId, scopeId: subjectPlayerId });
    const fingerprintAfter = computeSourceFingerprint(contextAfter!.normalizedContext);
    expect(fingerprintAfter).toBe(fingerprintBefore);
  });

  it("[Test B] an Event match: identical recomputation preserves every DerivedMeasurement's own id (League/Event parity)", async () => {
    const event = await testDb.event.create({
      data: {
        name: "AU-D6a Identity Event",
        eventType: "FRIENDLY_DAY",
        startsAt: new Date("2026-03-02"),
        gameFormat: "SEVEN_A_SIDE",
        matchDurationMinutes: 60,
        footballGroupId: fixtureIds.footballGroupId,
        organisationId: fixtureIds.organisationId,
      },
    });
    const squad = await testDb.eventSquad.create({
      data: { eventId: event.id, name: "AU-D6a Squad", intent: "BALANCED", targetSize: 7, organisationId: fixtureIds.organisationId },
    });
    const eventMatch = await testDb.eventMatch.create({
      data: {
        eventId: event.id,
        eventSquadId: squad.id,
        opponentName: "AU-D6a Identity Opponent B",
        startsAt: new Date("2026-03-02T10:00:00Z"),
        organisationId: fixtureIds.organisationId,
      },
    });
    const lineup = await testDb.eventMatchLineup.create({
      data: { eventMatchId: eventMatch.id, status: "CONFIRMED", organisationId: fixtureIds.organisationId },
    });
    const players = fixtureIds.players.slice(0, 2);
    for (const p of players) {
      await testDb.eventMatchLineupAssignment.create({
        data: { lineupId: lineup.id, playerId: p.id, roleType: "DEFENDER", organisationId: fixtureIds.organisationId },
      });
    }
    await rebuildEventActualTimeline(eventMatch.id);
    const ref = await buildEventMatchRef(eventMatch.id);

    const first = await persistMatchContextPack(ref);
    expect(first.measurementsWritten).toBeGreaterThan(0);
    const measurementsBefore = await testDb.derivedMeasurement.findMany({ where: { eventMatchId: eventMatch.id }, orderBy: { id: "asc" } });

    await persistMatchContextPack(ref);
    const measurementsAfter = await testDb.derivedMeasurement.findMany({ where: { eventMatchId: eventMatch.id }, orderBy: { id: "asc" } });

    expect(measurementsAfter.map((m) => m.id)).toEqual(measurementsBefore.map((m) => m.id));
    expect(measurementsAfter.map((m) => m.computedAt.getTime())).toEqual(measurementsBefore.map((m) => m.computedAt.getTime()));
  });

  it("[Test E / §8] a player who loses every measurement for a match has their stale row removed and their trends recomputed, not merely the new drafts' own players", async () => {
    const teamId = fixtureIds.teams["Hvit"];
    const players = fixtureIds.players.filter((p) => p.coreTeamId === teamId).slice(0, 2);
    const match = await testDb.match.create({
      data: {
        matchRoundId: fixtureIds.matchRoundId,
        teamId,
        opponent: "AU-D6a Removed Player Opponent",
        startsAt: new Date("2026-03-03T10:00:00Z"),
        homeAway: "HOME",
        matchType: "LEAGUE",
        gameFormat: "ELEVEN_A_SIDE",
        matchDurationMinutes: 50,
        organisationId: fixtureIds.organisationId,
      },
    });
    await buildLeagueLineup(
      match.id,
      teamId,
      players.map((p) => p.id),
    );
    await rebuildActualTimeline(match.id);
    const ref = await buildLeagueMatchRef(match.id);
    await persistMatchContextPack(ref);

    const removedPlayerId = players[1]!.id;
    const removedPlayerMeasurementsBefore = await testDb.derivedMeasurement.findMany({
      where: { matchId: match.id, playerId: removedPlayerId },
    });
    expect(removedPlayerMeasurementsBefore.length).toBeGreaterThan(0);

    // A pre-existing (stale-by-construction) trend row for the removed player -- not reachable
    // from this player's real evidence (they do not have 6 eligible matches), so the ONLY way it
    // can be cleaned up is if `recomputePlayerTrends()` actually runs for this player. Under the
    // original defect, `affectedPlayerIds` was derived only from the *new* drafts' own players --
    // since this player's new draft set is about to become empty, they would never be included,
    // and this row would remain forever, dangling, never recomputed.
    const staleTrend = await testDb.derivedTrend.create({
      data: {
        organisationId: fixtureIds.organisationId,
        playerId: removedPlayerId,
        metricKey: "role_seconds",
        metricVersion: 1,
        dimensions: { position: "AU-D6a-stale-fixture-dimension" },
        previousWindowMatchIds: ["stale-1", "stale-2", "stale-3"],
        latestWindowMatchIds: ["stale-4", "stale-5", "stale-6"],
        previousValue: 100,
        latestValue: 200,
        delta: 100,
        direction: "UP",
        materialityThreshold: 10,
        coverage: "COMPLETE",
        eligible: true,
        missingInputs: [],
        warnings: [],
        sourceRefs: [{ kind: "DERIVED_MEASUREMENT", id: "stale-measurement-id-that-no-longer-exists" }],
        inputRevision: "au-d6a-stale-fixture-revision",
      },
    });

    // A real evidence change: remove this player's own actual-position interval for this match
    // entirely (e.g. a correction establishing they never actually took the field), then
    // recompute. Their own measurement row for this match should disappear even though they were
    // never in the *new* set of drafts at all.
    await testDb.actualPositionInterval.deleteMany({ where: { matchId: match.id, playerId: removedPlayerId } });
    await persistMatchContextPack(ref);

    // The stale trend above was never a real, computable trend for this player (no dimension
    // group of theirs ever had 6 eligible matches) -- it can only be gone now if
    // `recomputePlayerTrends()` genuinely ran for this player as part of this recompute, proving
    // the affected-player union (not just the new drafts' own players) actually took effect.
    expect(await testDb.derivedTrend.findUnique({ where: { id: staleTrend.id } })).toBeNull();

    const removedPlayerMeasurementsAfter = await testDb.derivedMeasurement.findMany({
      where: { matchId: match.id, playerId: removedPlayerId },
    });
    expect(removedPlayerMeasurementsAfter).toEqual([]);

    // The remaining player's own measurements are unaffected by the other player's removal.
    const remainingPlayerId = players[0]!.id;
    const remainingMeasurements = await testDb.derivedMeasurement.findMany({ where: { matchId: match.id, playerId: remainingPlayerId } });
    expect(remainingMeasurements.length).toBeGreaterThan(0);
  });
});
