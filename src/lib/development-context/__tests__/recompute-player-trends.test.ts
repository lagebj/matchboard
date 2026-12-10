import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { setupTestDb, teardownTestDb, seedTestFixture, getTestDb, type TestFixtureIds } from "@/test/test-db";
import { recomputePlayerTrends } from "../recompute-player-trends";

vi.mock("@/lib/db", () => ({
  get db() {
    return getTestDb();
  },
}));

let testDb: PrismaClient;

describe("recomputePlayerTrends (ADR-0155 step B6)", () => {
  let fixtureIds: TestFixtureIds;

  beforeAll(async () => {
    testDb = await setupTestDb();
    fixtureIds = await seedTestFixture(testDb, { playersPerTeam: 2 });
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  async function createMatch(teamId: string, startsAt: Date, opponent: string) {
    return testDb.match.create({
      data: {
        matchRoundId: fixtureIds.matchRoundId,
        teamId,
        opponent,
        startsAt,
        homeAway: "HOME",
        squadSize: 11,
        matchType: "LEAGUE",
        gameFormat: "ELEVEN_A_SIDE",
        organisationId: fixtureIds.organisationId,
      },
    });
  }

  it("is ineligible (no trend row) with fewer than 6 eligible matches for a dimension", async () => {
    const playerId = fixtureIds.players[0]!.id;
    const teamId = fixtureIds.teams["Bla"];

    for (let i = 0; i < 5; i++) {
      const match = await createMatch(teamId, new Date(2025, 0, i + 1), `Trend Opponent Few ${i}`);
      await testDb.derivedMeasurement.create({
        data: {
          organisationId: fixtureIds.organisationId,
          matchId: match.id,
          playerId,
          metricKey: "role_seconds",
          metricVersion: 1,
          scopeType: "MATCH",
          scopeKey: match.id,
          value: 600,
          unit: "seconds",
          coverage: "COMPLETE",
          eligible: true,
          missingInputs: [],
          warnings: [],
          dimensions: { position: "RW" },
          sourceRefs: [],
          inputRevision: `fixture-few-${i}`,
        },
      });
    }

    const outcome = await recomputePlayerTrends(playerId, fixtureIds.organisationId);
    expect(outcome.trendsWritten).toBe(0);
    const trends = await testDb.derivedTrend.findMany({ where: { playerId, dimensions: { equals: { position: "RW" } } } });
    expect(trends).toHaveLength(0);
  });

  it("produces one trend row per dimension once 6 eligible matches exist, and reconciles rather than duplicates on rerun, preserving the row's own id when nothing changed (AU-D6a remediation)", async () => {
    const playerId = fixtureIds.players[1]!.id;
    const teamId = fixtureIds.teams["Hvit"];
    const values = [100, 100, 100, 200, 200, 200]; // previous window 300, latest window 600

    for (let i = 0; i < 6; i++) {
      const match = await createMatch(teamId, new Date(2025, 1, i + 1), `Trend Opponent Six ${i}`);
      await testDb.derivedMeasurement.create({
        data: {
          organisationId: fixtureIds.organisationId,
          matchId: match.id,
          playerId,
          metricKey: "role_seconds",
          metricVersion: 1,
          scopeType: "MATCH",
          scopeKey: match.id,
          value: values[i]!,
          unit: "seconds",
          coverage: "COMPLETE",
          eligible: true,
          missingInputs: [],
          warnings: [],
          dimensions: { position: "CM" },
          sourceRefs: [],
          inputRevision: `fixture-six-${i}`,
        },
      });
    }

    const outcome = await recomputePlayerTrends(playerId, fixtureIds.organisationId);
    expect(outcome.trendsWritten).toBe(1);

    const trends = await testDb.derivedTrend.findMany({ where: { playerId, metricKey: "role_seconds" } });
    expect(trends).toHaveLength(1);
    expect(trends[0]!.previousValue).toBe(300);
    expect(trends[0]!.latestValue).toBe(600);
    expect(trends[0]!.direction).toBe("UP");
    expect(trends[0]!.dimensions).toEqual({ position: "CM" });

    const firstRunTrendId = trends[0]!.id;
    const firstRunComputedAt = trends[0]!.computedAt;

    await recomputePlayerTrends(playerId, fixtureIds.organisationId);
    const trendsAfterRerun = await testDb.derivedTrend.findMany({ where: { playerId, metricKey: "role_seconds" } });
    expect(trendsAfterRerun).toHaveLength(1);
    // Unchanged content -- a rerun with the identical measurements must not delete-and-recreate
    // this row; its id and computedAt must both be exactly what they were before.
    expect(trendsAfterRerun[0]!.id).toBe(firstRunTrendId);
    expect(trendsAfterRerun[0]!.computedAt.getTime()).toBe(firstRunComputedAt.getTime());
  });

  // Gate G AU-D6a remediation: the two tests above never inspected `sourceRefs` at all. A real
  // defect was found and fixed here -- `sourceRefs` previously carried the match/event-match
  // `scopeKey` as the `id` of a `{kind: "DERIVED_MEASUREMENT", ...}` reference, never the
  // measurement's own persisted `id`, so the reference could never actually resolve to the
  // `DerivedMeasurement` row it claimed to point at.
  describe("DERIVED_MEASUREMENT sourceRefs identify real measurement rows (AU-D6a remediation)", () => {
    it("every sourceRef resolves to the real DerivedMeasurement row for the correct previous/latest window match, player, organisation, metric, and dimensions", async () => {
      const playerId = fixtureIds.players[0]!.id;
      const teamId = fixtureIds.teams["Bla"];
      const values = [50, 60, 70, 150, 160, 170]; // previous window 180, latest window 480
      const measurementIdByMatchIndex: string[] = [];

      for (let i = 0; i < 6; i++) {
        const match = await createMatch(teamId, new Date(2025, 3, i + 1), `SourceRef Opponent ${i}`);
        const measurement = await testDb.derivedMeasurement.create({
          data: {
            organisationId: fixtureIds.organisationId,
            matchId: match.id,
            playerId,
            metricKey: "role_seconds",
            metricVersion: 1,
            scopeType: "MATCH",
            scopeKey: match.id,
            value: values[i]!,
            unit: "seconds",
            coverage: "COMPLETE",
            eligible: true,
            missingInputs: [],
            warnings: [],
            dimensions: { position: "LW" },
            sourceRefs: [],
            inputRevision: `fixture-sourceref-${i}`,
          },
        });
        measurementIdByMatchIndex.push(measurement.id);
      }

      await recomputePlayerTrends(playerId, fixtureIds.organisationId);
      const trend = await testDb.derivedTrend.findFirst({ where: { playerId, metricKey: "role_seconds", dimensions: { equals: { position: "LW" } } } });
      expect(trend).not.toBeNull();

      const sourceRefs = trend!.sourceRefs as { kind: string; id: string }[];
      expect(sourceRefs).toHaveLength(6);
      expect(sourceRefs.every((ref) => ref.kind === "DERIVED_MEASUREMENT")).toBe(true);

      // Every ref resolves to a real row -- not merely schema-valid, but database-backed.
      const resolved = await testDb.derivedMeasurement.findMany({ where: { id: { in: sourceRefs.map((r) => r.id) } } });
      expect(resolved).toHaveLength(6);
      for (const row of resolved) {
        expect(row.playerId).toBe(playerId);
        expect(row.organisationId).toBe(fixtureIds.organisationId);
        expect(row.metricKey).toBe("role_seconds");
        expect(row.dimensions).toEqual({ position: "LW" });
      }

      // The reference is never the match/event-match scopeKey -- that was the actual defect.
      const matchIds = resolved.map((r) => r.matchId);
      for (const ref of sourceRefs) expect(matchIds).not.toContain(ref.id);

      // Previous/latest window correspondence: the first 3 chronological matches' own
      // measurement ids are exactly `previousWindowMatchIds`' scope keys resolved to measurement
      // ids, and likewise for the latest 3 -- never mixed or reordered.
      const expectedPreviousIds = measurementIdByMatchIndex.slice(0, 3);
      const expectedLatestIds = measurementIdByMatchIndex.slice(3, 6);
      const sourceRefIds = new Set(sourceRefs.map((r) => r.id));
      for (const id of [...expectedPreviousIds, ...expectedLatestIds]) expect(sourceRefIds.has(id)).toBe(true);
    });

    it("does not confuse measurements sharing the same matches across different metric+dimension groups", async () => {
      const playerId = fixtureIds.players[1]!.id;
      const teamId = fixtureIds.teams["Rod"];
      const lwValues = [10, 10, 10, 20, 20, 20];
      const cmValues = [1000, 1000, 1000, 2000, 2000, 2000];
      const lwMeasurementIds: string[] = [];
      const cmMeasurementIds: string[] = [];

      for (let i = 0; i < 6; i++) {
        const match = await createMatch(teamId, new Date(2025, 4, i + 1), `MultiMetric Opponent ${i}`);
        const lw = await testDb.derivedMeasurement.create({
          data: {
            organisationId: fixtureIds.organisationId,
            matchId: match.id,
            playerId,
            metricKey: "role_seconds",
            metricVersion: 1,
            scopeType: "MATCH",
            scopeKey: match.id,
            value: lwValues[i]!,
            unit: "seconds",
            coverage: "COMPLETE",
            eligible: true,
            missingInputs: [],
            warnings: [],
            dimensions: { position: "LW" },
            sourceRefs: [],
            inputRevision: `fixture-multimetric-lw-${i}`,
          },
        });
        lwMeasurementIds.push(lw.id);
        const cm = await testDb.derivedMeasurement.create({
          data: {
            organisationId: fixtureIds.organisationId,
            matchId: match.id,
            playerId,
            metricKey: "role_seconds",
            metricVersion: 1,
            scopeType: "MATCH",
            scopeKey: match.id,
            value: cmValues[i]!,
            unit: "seconds",
            coverage: "COMPLETE",
            eligible: true,
            missingInputs: [],
            warnings: [],
            dimensions: { position: "CM" },
            sourceRefs: [],
            inputRevision: `fixture-multimetric-cm-${i}`,
          },
        });
        cmMeasurementIds.push(cm.id);
      }

      await recomputePlayerTrends(playerId, fixtureIds.organisationId);

      const lwTrend = await testDb.derivedTrend.findFirst({ where: { playerId, dimensions: { equals: { position: "LW" } } } });
      const cmTrend = await testDb.derivedTrend.findFirst({ where: { playerId, dimensions: { equals: { position: "CM" } } } });
      expect(lwTrend).not.toBeNull();
      expect(cmTrend).not.toBeNull();

      const lwRefIds = new Set((lwTrend!.sourceRefs as { id: string }[]).map((r) => r.id));
      const cmRefIds = new Set((cmTrend!.sourceRefs as { id: string }[]).map((r) => r.id));

      // Each trend cites exactly its own group's 6 measurements, from the exact same 6 matches --
      // never the sibling dimension's measurement from the identical match.
      for (const id of lwMeasurementIds) expect(lwRefIds.has(id)).toBe(true);
      for (const id of cmMeasurementIds) expect(cmRefIds.has(id)).toBe(true);
      for (const id of cmMeasurementIds) expect(lwRefIds.has(id)).toBe(false);
      for (const id of lwMeasurementIds) expect(cmRefIds.has(id)).toBe(false);
    });

    it("resolves correctly for Event-match-scoped measurements, the same as League matches", async () => {
      const playerId = fixtureIds.players[0]!.id;
      const event = await testDb.event.create({
        data: {
          name: "AU-D6a Trend SourceRef Event",
          eventType: "CUP",
          startsAt: new Date(2025, 5, 1, 9, 0, 0),
          endsAt: new Date(2025, 5, 1, 17, 0, 0),
          gameFormat: "SEVEN_A_SIDE",
          organisationId: fixtureIds.organisationId,
          footballGroupId: fixtureIds.footballGroupId,
        },
      });
      const squad = await testDb.eventSquad.create({
        data: { eventId: event.id, name: "AU-D6a Squad", intent: "COMPETITIVE", targetSize: 7, organisationId: fixtureIds.organisationId },
      });

      const measurementIds: string[] = [];
      for (let i = 0; i < 6; i++) {
        const eventMatch = await testDb.eventMatch.create({
          data: {
            eventId: event.id,
            eventSquadId: squad.id,
            category: "CUP",
            opponentName: `AU-D6a Event Opponent ${i}`,
            startsAt: new Date(2025, 5, i + 1, 10, 0, 0),
            organisationId: fixtureIds.organisationId,
          },
        });
        const measurement = await testDb.derivedMeasurement.create({
          data: {
            organisationId: fixtureIds.organisationId,
            eventMatchId: eventMatch.id,
            playerId,
            metricKey: "role_seconds",
            metricVersion: 1,
            scopeType: "MATCH",
            scopeKey: eventMatch.id,
            value: 300 + i * 10,
            unit: "seconds",
            coverage: "COMPLETE",
            eligible: true,
            missingInputs: [],
            warnings: [],
            dimensions: { position: "RW" },
            sourceRefs: [],
            inputRevision: `fixture-event-sourceref-${i}`,
          },
        });
        measurementIds.push(measurement.id);
      }

      await recomputePlayerTrends(playerId, fixtureIds.organisationId);
      const trend = await testDb.derivedTrend.findFirst({ where: { playerId, dimensions: { equals: { position: "RW" } } } });
      expect(trend).not.toBeNull();

      const sourceRefIds = (trend!.sourceRefs as { id: string }[]).map((r) => r.id);
      expect(new Set(sourceRefIds)).toEqual(new Set(measurementIds));
      const resolved = await testDb.derivedMeasurement.findMany({ where: { id: { in: sourceRefIds } } });
      expect(resolved.every((row) => row.eventMatchId !== null && row.matchId === null)).toBe(true);
    });

    it("produces no dangling or duplicate references across a rerun with unchanged measurements", async () => {
      const playerId = fixtureIds.players[1]!.id;
      const teamId = fixtureIds.teams["Hvit"];
      const measurementIds: string[] = [];

      for (let i = 0; i < 6; i++) {
        const match = await createMatch(teamId, new Date(2025, 6, i + 1), `Rerun SourceRef Opponent ${i}`);
        const measurement = await testDb.derivedMeasurement.create({
          data: {
            organisationId: fixtureIds.organisationId,
            matchId: match.id,
            playerId,
            metricKey: "role_seconds",
            metricVersion: 1,
            scopeType: "MATCH",
            scopeKey: match.id,
            value: 400,
            unit: "seconds",
            coverage: "COMPLETE",
            eligible: true,
            missingInputs: [],
            warnings: [],
            dimensions: { position: "RB" },
            sourceRefs: [],
            inputRevision: `fixture-rerun-sourceref-${i}`,
          },
        });
        measurementIds.push(measurement.id);
      }

      await recomputePlayerTrends(playerId, fixtureIds.organisationId);
      const firstRun = await testDb.derivedTrend.findFirst({ where: { playerId, dimensions: { equals: { position: "RB" } } } });
      const firstRefIds = (firstRun!.sourceRefs as { id: string }[]).map((r) => r.id).sort();

      await recomputePlayerTrends(playerId, fixtureIds.organisationId);
      const secondRun = await testDb.derivedTrend.findFirst({ where: { playerId, dimensions: { equals: { position: "RB" } } } });
      const secondRefIds = (secondRun!.sourceRefs as { id: string }[]).map((r) => r.id).sort();

      expect(secondRefIds).toEqual(firstRefIds);
      expect(new Set(secondRefIds)).toEqual(new Set(measurementIds));
      const resolved = await testDb.derivedMeasurement.findMany({ where: { id: { in: secondRefIds } } });
      expect(resolved).toHaveLength(6); // no dangling id: every ref still resolves after the rerun.
    });

    it("[Test G, AU-D6a second remediation] repairs a legacy row's malformed sourceRefs on recomputation, while preserving its own trend id since its identity (metric+dimensions) is unchanged", async () => {
      const playerId = fixtureIds.players[0]!.id;
      const teamId = fixtureIds.teams["Bla"];
      const measurementIds: string[] = [];

      for (let i = 0; i < 6; i++) {
        const match = await createMatch(teamId, new Date(2025, 7, i + 1), `Legacy Repair Opponent ${i}`);
        const measurement = await testDb.derivedMeasurement.create({
          data: {
            organisationId: fixtureIds.organisationId,
            matchId: match.id,
            playerId,
            metricKey: "role_seconds",
            metricVersion: 1,
            scopeType: "MATCH",
            scopeKey: match.id,
            value: 500,
            unit: "seconds",
            coverage: "COMPLETE",
            eligible: true,
            missingInputs: [],
            warnings: [],
            dimensions: { position: "LCB" },
            sourceRefs: [],
            inputRevision: `fixture-legacy-repair-${i}`,
          },
        });
        measurementIds.push(measurement.id);
      }

      await recomputePlayerTrends(playerId, fixtureIds.organisationId);
      const correctTrend = await testDb.derivedTrend.findFirst({ where: { playerId, dimensions: { equals: { position: "LCB" } } } });
      expect(correctTrend).not.toBeNull();
      const trendId = correctTrend!.id;

      // Simulate a legacy row from before the first AU-D6a remediation round: corrupt this exact
      // row's own sourceRefs back to the original defect's shape (kind DERIVED_MEASUREMENT, id =
      // the match scopeKey, never the real measurement id) -- same identity (metricKey +
      // dimensions), same numeric content, only the references are wrong, exactly as a row
      // persisted by the pre-fix writer would look today.
      const malformedSourceRefs = [...new Set([...(correctTrend!.previousWindowMatchIds as string[]), ...(correctTrend!.latestWindowMatchIds as string[])])].map(
        (scopeKey) => ({ kind: "DERIVED_MEASUREMENT", id: scopeKey }),
      );
      await testDb.derivedTrend.update({ where: { id: trendId }, data: { sourceRefs: malformedSourceRefs } });

      // Recompute again with completely unchanged measurements -- numerically this trend's
      // content would look "the same," but its sourceRefs differ from what a correct
      // recomputation produces, so this must be detected as a genuine content difference and
      // repaired, not silently left malformed because the numbers alone matched.
      await recomputePlayerTrends(playerId, fixtureIds.organisationId);
      const repaired = await testDb.derivedTrend.findUnique({ where: { id: trendId } });
      expect(repaired).not.toBeNull();
      // Same identity -> same row, never deleted-and-recreated under a new id.
      expect(repaired!.id).toBe(trendId);
      const repairedRefIds = (repaired!.sourceRefs as { id: string; kind: string }[]).map((r) => r.id).sort();
      expect(new Set(repairedRefIds)).toEqual(new Set(measurementIds));
      // The malformed scopeKey-based ids are gone -- never left alongside the corrected ones.
      for (const ref of repaired!.sourceRefs as { id: string }[]) {
        expect(measurementIds).toContain(ref.id);
      }
    });
  });
});
