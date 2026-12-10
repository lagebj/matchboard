import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { setupTestDb, teardownTestDb, seedTestFixture, getTestDb, type TestFixtureIds } from "@/test/test-db";
import { buildAssistantCoachContext, evidenceRefKey } from "../assistant-coach";
import { computeSourceFingerprint } from "@/lib/ai/fingerprints";

vi.mock("@/lib/db", () => ({
  get db() {
    return getTestDb();
  },
}));

let testDb: PrismaClient;

describe("buildAssistantCoachContext (ADR-0155 step B7)", () => {
  let fixtureIds: TestFixtureIds;

  beforeAll(async () => {
    testDb = await setupTestDb();
    fixtureIds = await seedTestFixture(testDb, { playersPerTeam: 2 });
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  it("returns null for a player with no development-context evidence at all", async () => {
    const context = await buildAssistantCoachContext({ organisationId: fixtureIds.organisationId, scopeId: "no-such-player" });
    expect(context).toBeNull();
  });

  it("sends the player under an ephemeral ref, never the raw database id", async () => {
    const playerId = fixtureIds.players[0]!.id;
    await testDb.derivedMeasurement.create({
      data: {
        organisationId: fixtureIds.organisationId,
        matchId: fixtureIds.matches["Bla"],
        playerId,
        metricKey: "role_seconds",
        metricVersion: 1,
        scopeType: "MATCH",
        scopeKey: fixtureIds.matches["Bla"],
        value: 600,
        unit: "seconds",
        coverage: "COMPLETE",
        eligible: true,
        missingInputs: [],
        warnings: [],
        dimensions: { position: "CM" },
        sourceRefs: [],
        inputRevision: "fixture-rev-1",
      },
    });

    const context = await buildAssistantCoachContext({ organisationId: fixtureIds.organisationId, scopeId: playerId });
    expect(context).not.toBeNull();

    const normalized = context!.normalizedContext as { player: { id: string; displayName: string } };
    expect(normalized.player.id).toBe("P01");
    expect(normalized.player.id).not.toBe(playerId);
    expect(context!.refMap.get("P01")).toEqual({ subjectType: "PLAYER", entityId: playerId });
  });

  it("includes every eligible measurement, each carrying its own evidenceRef, and registers it in evidenceRefs", async () => {
    const playerId = fixtureIds.players[0]!.id;
    const measurement = await testDb.derivedMeasurement.create({
      data: {
        organisationId: fixtureIds.organisationId,
        matchId: fixtureIds.matches["Bla"],
        playerId,
        metricKey: "role_seconds",
        metricVersion: 1,
        scopeType: "MATCH",
        scopeKey: fixtureIds.matches["Bla"],
        value: 600,
        unit: "seconds",
        coverage: "COMPLETE",
        eligible: true,
        missingInputs: [],
        warnings: [],
        dimensions: { position: "CM" },
        sourceRefs: [],
        inputRevision: "fixture-rev-2",
      },
    });

    const context = await buildAssistantCoachContext({ organisationId: fixtureIds.organisationId, scopeId: playerId });
    const normalized = context!.normalizedContext as { measurements: { evidenceRef: { kind: string; id: string }; value: number }[] };

    const found = normalized.measurements.find((m) => m.evidenceRef.id === measurement.id);
    expect(found).toBeDefined();
    expect(found!.value).toBe(600);
    expect(context!.evidenceRefs.has(evidenceRefKey("DERIVED_MEASUREMENT", measurement.id))).toBe(true);
  });

  it("excludes an ineligible measurement from the pack entirely", async () => {
    const playerId = fixtureIds.players[1]!.id;
    await testDb.derivedMeasurement.create({
      data: {
        organisationId: fixtureIds.organisationId,
        matchId: fixtureIds.matches["Hvit"],
        playerId,
        metricKey: "role_seconds",
        metricVersion: 1,
        scopeType: "MATCH",
        scopeKey: fixtureIds.matches["Hvit"],
        value: 0,
        unit: "seconds",
        coverage: "UNKNOWN",
        eligible: false,
        missingInputs: ["exposureSeconds"],
        warnings: [],
        dimensions: { position: "CM" },
        sourceRefs: [],
        inputRevision: "fixture-rev-3",
      },
    });

    const context = await buildAssistantCoachContext({ organisationId: fixtureIds.organisationId, scopeId: playerId });
    expect(context).toBeNull();
  });

  // Gate G AU-D6a verification round: the original coverage above never proved tenant/player
  // isolation, trend-without-measurement inclusion, superseded-observation exclusion, or the
  // actual-position-interval citation boundary -- all required by AU-D6a's own evidence-
  // correctness scope (PRODUCTION_CONTRACTS.md's AU-D6a entry, §6/§8 of the verification brief).
  describe("AU-D6a evidence correctness", () => {
    it("returns null (no provider request) when the scope player belongs to a different organisation", async () => {
      const other = await seedTestFixture(testDb, {
        createOrganisation: true,
        teams: [{ name: "AU-D6a Other Org A" }],
        playersPerTeam: 1,
        rotationPaths: [],
      });
      const playerId = fixtureIds.players[0]!.id;

      // Real player, real organisation -- just not the organisation named in the call.
      const context = await buildAssistantCoachContext({ organisationId: other.organisationId, scopeId: playerId });
      expect(context).toBeNull();
    });

    it("does not admit a measurement whose own organisationId does not match the requested scope, even though its playerId matches", async () => {
      const other = await seedTestFixture(testDb, {
        createOrganisation: true,
        teams: [{ name: "AU-D6a Other Org B" }],
        playersPerTeam: 1,
        rotationPaths: [],
      });
      const playerId = fixtureIds.players[0]!.id;

      // A data-integrity edge case, not a normal write path: a measurement row whose
      // organisationId disagrees with the player it's attached to. The query's own
      // `organisationId: params.organisationId` clause must exclude it regardless. (This player
      // may already carry other, legitimately-admitted measurements from earlier tests in this
      // file's shared database -- the assertion below checks this specific row's absence, not
      // overall context nullity, which would be a false failure against that accumulated state.)
      const wrongOrgMeasurement = await testDb.derivedMeasurement.create({
        data: {
          organisationId: other.organisationId,
          matchId: fixtureIds.matches["Bla"],
          playerId,
          metricKey: "role_seconds",
          metricVersion: 1,
          scopeType: "MATCH",
          scopeKey: fixtureIds.matches["Bla"],
          value: 12345,
          unit: "seconds",
          coverage: "COMPLETE",
          eligible: true,
          missingInputs: [],
          warnings: [],
          dimensions: { position: "CM" },
          sourceRefs: [],
          inputRevision: "fixture-rev-cross-org",
        },
      });

      const context = await buildAssistantCoachContext({ organisationId: fixtureIds.organisationId, scopeId: playerId });
      // This player already carries other, legitimately-admitted measurements from earlier tests
      // in this file's shared database, so the context is never null here.
      expect(context).not.toBeNull();
      expect(context!.evidenceRefs.has(evidenceRefKey("DERIVED_MEASUREMENT", wrongOrgMeasurement.id))).toBe(false);
      const normalized = context!.normalizedContext as { measurements: { value: number }[] };
      expect(normalized.measurements.every((m) => m.value !== 12345)).toBe(true);
    });

    it("does not leak another player's measurement into this player's context", async () => {
      const playerA = fixtureIds.players[0]!.id;
      const playerB = fixtureIds.players[1]!.id;

      await testDb.derivedMeasurement.create({
        data: {
          organisationId: fixtureIds.organisationId,
          matchId: fixtureIds.matches["Bla"],
          playerId: playerB,
          metricKey: "role_seconds",
          metricVersion: 1,
          scopeType: "MATCH",
          scopeKey: fixtureIds.matches["Bla"],
          value: 900,
          unit: "seconds",
          coverage: "COMPLETE",
          eligible: true,
          missingInputs: [],
          warnings: [],
          dimensions: { position: "CM" },
          sourceRefs: [],
          inputRevision: "fixture-rev-cross-player",
        },
      });

      const context = await buildAssistantCoachContext({ organisationId: fixtureIds.organisationId, scopeId: playerA });
      // playerA already carries its own measurements from earlier tests -- it must never see
      // playerB's.
      expect(context).not.toBeNull();
      const normalized = context!.normalizedContext as { measurements: { value: number }[] };
      expect(normalized.measurements.every((m) => m.value !== 900)).toBe(true);
    });

    // Gate G AU-D6a remediation: this test previously used `fixtureIds.players[0]`, a player
    // other tests earlier in this same file already gave real measurements to (this file's
    // shared database is never truncated between tests, only in `afterAll` -- see the shared
    // "AU-D6a evidence correctness" lesson recorded for this file). The test's own name claimed
    // "zero measurements," which was never actually true for that player by the time this test
    // ran -- it happened to still pass only because it asserted trend inclusion, not measurement
    // absence. Fixed by using a dedicated, fresh, isolated player fixture and asserting the
    // zero-measurement precondition explicitly, rather than asserting it only by name.
    it("includes a derived trend even when the player has zero measurements, and registers its evidenceRef", async () => {
      const fixture = await seedTestFixture(testDb, {
        createOrganisation: true,
        teams: [{ name: "AU-D6a Trend Only, No Measurements" }],
        playersPerTeam: 1,
        rotationPaths: [],
      });
      const playerId = fixture.players[0]!.id;

      expect(await testDb.derivedMeasurement.count({ where: { organisationId: fixture.organisationId, playerId } })).toBe(0);

      const trend = await testDb.derivedTrend.create({
        data: {
          organisationId: fixture.organisationId,
          playerId,
          metricKey: "role_seconds",
          metricVersion: 1,
          dimensions: { position: "CM" },
          previousWindowMatchIds: ["m1", "m2", "m3"],
          latestWindowMatchIds: ["m4", "m5", "m6"],
          previousValue: 100,
          latestValue: 400,
          delta: 300,
          direction: "UP",
          materialityThreshold: 60,
          coverage: "COMPLETE",
          eligible: true,
          missingInputs: [],
          warnings: [],
          sourceRefs: [],
          inputRevision: "fixture-trend-only",
        },
      });

      const context = await buildAssistantCoachContext({ organisationId: fixture.organisationId, scopeId: playerId });
      expect(context).not.toBeNull();
      expect(context!.evidenceRefs.has(evidenceRefKey("DERIVED_TREND", trend.id))).toBe(true);
      const normalized = context!.normalizedContext as { measurements: unknown[]; trends: { evidenceRef: { id: string }; direction: string }[] };
      expect(normalized.measurements).toEqual([]); // genuinely zero measurements in the actual AI context, not merely in the test's name.
      expect(normalized.trends.find((t) => t.evidenceRef.id === trend.id)?.direction).toBe("UP");
    });

    it("excludes a qualitative observation whose extraction run was superseded by a later run", async () => {
      const playerId = fixtureIds.players[0]!.id;
      const teamId = Object.values(fixtureIds.teams)[0]!;

      const supersededRun = await testDb.qualitativeEvidenceExtractionRun.create({
        data: {
          organisationId: fixtureIds.organisationId,
          sourceType: "TEAM_REFLECTION_NOTE",
          sourceId: "au-d6a-source-1",
          sourceFingerprint: "au-d6a-fp-1",
          derivationMethod: "DETERMINISTIC",
          status: "SUCCEEDED",
          supersededAt: new Date(),
        },
      });
      await testDb.qualitativeEvidenceObservation.create({
        data: {
          organisationId: fixtureIds.organisationId,
          extractionRunId: supersededRun.id,
          teamId,
          playerId,
          scope: "PLAYER",
          phase: "GENERAL",
          polarity: "WORKING",
          statement: "AU-D6a superseded statement -- must never reach the AI context.",
        },
      });

      const context = await buildAssistantCoachContext({ organisationId: fixtureIds.organisationId, scopeId: playerId });
      // This player already carries other, legitimately-admitted evidence from earlier tests in
      // this file's shared database -- check the specific superseded observation's absence, not
      // overall context nullity.
      expect(context).not.toBeNull();
      const normalized = context!.normalizedContext as { facts: { statement?: string }[] };
      expect(normalized.facts.some((f) => f.statement === "AU-D6a superseded statement -- must never reach the AI context.")).toBe(false);
    });

    it("excludes a qualitative observation whose extraction run failed", async () => {
      const playerId = fixtureIds.players[0]!.id;
      const teamId = Object.values(fixtureIds.teams)[0]!;

      const failedRun = await testDb.qualitativeEvidenceExtractionRun.create({
        data: {
          organisationId: fixtureIds.organisationId,
          sourceType: "TEAM_REFLECTION_NOTE",
          sourceId: "au-d6a-source-2",
          sourceFingerprint: "au-d6a-fp-2",
          derivationMethod: "DETERMINISTIC",
          status: "FAILED",
        },
      });
      // A FAILED run never produces a real observation in production (only a SUCCEEDED run's
      // extraction writes one) -- this directly exercises the context builder's own `status:
      // "SUCCEEDED"` filter rather than relying on that production invariant alone.
      await testDb.qualitativeEvidenceObservation.create({
        data: {
          organisationId: fixtureIds.organisationId,
          extractionRunId: failedRun.id,
          teamId,
          playerId,
          scope: "PLAYER",
          phase: "GENERAL",
          polarity: "WORKING",
          statement: "AU-D6a statement attached to a failed run -- must never reach the AI context.",
        },
      });

      const context = await buildAssistantCoachContext({ organisationId: fixtureIds.organisationId, scopeId: playerId });
      expect(context).not.toBeNull();
      const normalized = context!.normalizedContext as { facts: { statement?: string }[] };
      expect(normalized.facts.some((f) => f.statement === "AU-D6a statement attached to a failed run -- must never reach the AI context.")).toBe(
        false,
      );
    });

    it("excludes an active development thread belonging to a different player", async () => {
      const playerA = fixtureIds.players[0]!.id;
      const playerB = fixtureIds.players[1]!.id;

      const otherThread = await testDb.developmentThread.create({
        data: { organisationId: fixtureIds.organisationId, playerId: playerB, focus: "AU-D6a other player's focus", status: "ACTIVE" },
      });

      const context = await buildAssistantCoachContext({ organisationId: fixtureIds.organisationId, scopeId: playerA });
      expect(context).not.toBeNull();
      expect(context!.evidenceRefs.has(evidenceRefKey("HUMAN_ASSESSMENT", otherThread.id))).toBe(false);
    });

    // Gate G AU-D6a remediation: renamed to be explicit about which of the two guarantees this
    // test establishes. This test only proves the context-projection half: a measurement's own
    // `sourceRefs` (whatever shape they carry) pass through to the AI context unmodified and
    // never become a directly citable top-level evidenceRef. It does NOT prove, and never
    // claimed, that this `id` identifies one specific persisted `ActualPositionInterval` row --
    // the `sourceRefs` value below is a realistic fixture matching production's real shape, not a
    // database-verified one. The separate, real-provenance half (that `actualPositionTimelineRef`
    // is an intentional match-scoped aggregate reference, confirmed from the actual derivation
    // logic -- not an individual interval row id) is established by
    // `metric-derivation.test.ts`'s own new test, "produces an ACTUAL_POSITION_INTERVAL sourceRef
    // keyed by the match scopeKey...".
    it("CONTEXT PROJECTION ONLY: passes a measurement's ACTUAL_POSITION_INTERVAL source reference through to the AI context verbatim, but never exposes it as a directly citable top-level evidenceRef", async () => {
      const playerId = fixtureIds.players[0]!.id;
      const measurement = await testDb.derivedMeasurement.create({
        data: {
          organisationId: fixtureIds.organisationId,
          matchId: fixtureIds.matches["Bla"],
          playerId,
          metricKey: "role_seconds",
          metricVersion: 1,
          scopeType: "MATCH",
          scopeKey: fixtureIds.matches["Bla"],
          value: 1800,
          unit: "seconds",
          coverage: "COMPLETE",
          eligible: true,
          missingInputs: [],
          warnings: [],
          dimensions: { position: "RB" },
          // The real shape metric-derivation.ts's actualPositionTimelineRef() produces -- a
          // realistic fixture, not independently re-derived from a real ActualPositionInterval
          // row in this particular test (see metric-derivation.test.ts for that half).
          sourceRefs: [{ kind: "ACTUAL_POSITION_INTERVAL", id: fixtureIds.matches["Bla"], label: "Actual-position timeline" }],
          inputRevision: "fixture-rev-interval-source",
        },
      });

      const context = await buildAssistantCoachContext({ organisationId: fixtureIds.organisationId, scopeId: playerId });
      expect(context).not.toBeNull();

      // The interval is visible to the model only as embedded provenance metadata on the
      // measurement -- it is never itself an allowed citation target. A hypothesis that cited
      // {kind: "ACTUAL_POSITION_INTERVAL", id: ...} directly would be rejected by the runner's own
      // semantic check (runner.ts's `allRefsKnown`), which checks membership in exactly this set.
      expect(context!.evidenceRefs.has(evidenceRefKey("ACTUAL_POSITION_INTERVAL", fixtureIds.matches["Bla"]!))).toBe(false);
      expect(context!.evidenceRefs.has(evidenceRefKey("DERIVED_MEASUREMENT", measurement.id))).toBe(true);

      const normalized = context!.normalizedContext as {
        measurements: { evidenceRef: { id: string }; sourceRefs: { kind: string; id: string }[] }[];
      };
      const found = normalized.measurements.find((m) => m.evidenceRef.id === measurement.id);
      expect(found?.sourceRefs).toEqual([{ kind: "ACTUAL_POSITION_INTERVAL", id: fixtureIds.matches["Bla"], label: "Actual-position timeline" }]);
    });

    it("instructs the model to interpret, never recalculate, the supplied deterministic values", async () => {
      const playerId = fixtureIds.players[0]!.id;
      await testDb.derivedMeasurement.create({
        data: {
          organisationId: fixtureIds.organisationId,
          matchId: fixtureIds.matches["Bla"],
          playerId,
          metricKey: "role_seconds",
          metricVersion: 1,
          scopeType: "MATCH",
          scopeKey: fixtureIds.matches["Bla"],
          value: 300,
          unit: "seconds",
          coverage: "COMPLETE",
          eligible: true,
          missingInputs: [],
          warnings: [],
          dimensions: { position: "CM" },
          sourceRefs: [],
          inputRevision: "fixture-rev-instructions",
        },
      });

      const context = await buildAssistantCoachContext({ organisationId: fixtureIds.organisationId, scopeId: playerId });
      expect(context!.instructions).toMatch(/never recalculate/i);
      expect(context!.instructions).toMatch(/never construct or guess a ref/i);
    });
  });

  // Gate G AU-D6a remediation: an independent review found `normalizedContext` previously
  // included `generatedAt: new Date().toISOString()` -- a volatile wall-clock field hashed
  // directly by `computeSourceFingerprint()` (runner.ts's `currentFingerprint`), so two builds of
  // byte-identical evidence produced different fingerprints every time, defeating the "reuse a
  // review until relevant source state changes" contract. Each test below uses its own fresh,
  // isolated organisation/player fixture (not the shared `fixtureIds` above) specifically so
  // nothing from file-order evidence accumulation can interfere with an exact-equality fingerprint
  // comparison.
  describe("AU-D6a source-fingerprint stability", () => {
    async function freshPlayerFixture(teamName: string) {
      return seedTestFixture(testDb, { createOrganisation: true, teams: [{ name: teamName }], playersPerTeam: 1, rotationPaths: [] });
    }

    it("produces an identical fingerprint for two builds of the same unchanged evidence, even though real wall-clock time elapses between them", async () => {
      const fixture = await freshPlayerFixture("AU-D6a Fingerprint Stable A");
      const playerId = fixture.players[0]!.id;
      await testDb.derivedMeasurement.create({
        data: {
          organisationId: fixture.organisationId,
          matchId: Object.values(fixture.matches)[0],
          playerId,
          metricKey: "role_seconds",
          metricVersion: 1,
          scopeType: "MATCH",
          scopeKey: Object.values(fixture.matches)[0]!,
          value: 500,
          unit: "seconds",
          coverage: "COMPLETE",
          eligible: true,
          missingInputs: [],
          warnings: [],
          dimensions: { position: "CM" },
          sourceRefs: [],
          inputRevision: "fixture-fp-stable-a",
        },
      });

      const first = await buildAssistantCoachContext({ organisationId: fixture.organisationId, scopeId: playerId });
      // Real elapsed time between builds -- this must not be the reason two fingerprints differ.
      await new Promise((resolve) => setTimeout(resolve, 5));
      const second = await buildAssistantCoachContext({ organisationId: fixture.organisationId, scopeId: playerId });

      expect(first).not.toBeNull();
      expect(second).not.toBeNull();
      expect(computeSourceFingerprint(second!.normalizedContext)).toBe(computeSourceFingerprint(first!.normalizedContext));
    });

    it("produces a different fingerprint once relevant evidence actually changes", async () => {
      const fixture = await freshPlayerFixture("AU-D6a Fingerprint Changes B");
      const playerId = fixture.players[0]!.id;
      const firstMatchId = Object.values(fixture.matches)[0]!;
      await testDb.derivedMeasurement.create({
        data: {
          organisationId: fixture.organisationId,
          matchId: firstMatchId,
          playerId,
          metricKey: "role_seconds",
          metricVersion: 1,
          scopeType: "MATCH",
          scopeKey: firstMatchId,
          value: 500,
          unit: "seconds",
          coverage: "COMPLETE",
          eligible: true,
          missingInputs: [],
          warnings: [],
          dimensions: { position: "CM" },
          sourceRefs: [],
          inputRevision: "fixture-fp-change-b-1",
        },
      });
      const before = await buildAssistantCoachContext({ organisationId: fixture.organisationId, scopeId: playerId });

      // A genuine, authorized evidence change through the real model: a second eligible
      // measurement for the same player, from a second real match.
      const secondMatch = await testDb.match.create({
        data: {
          matchRoundId: fixture.matchRoundId,
          teamId: fixture.players[0]!.coreTeamId!,
          opponent: "AU-D6a Fingerprint Changes Opponent",
          startsAt: new Date(2026, 1, 2),
          homeAway: "HOME",
          squadSize: 11,
          matchType: "LEAGUE",
          gameFormat: "ELEVEN_A_SIDE",
          organisationId: fixture.organisationId,
        },
      });
      await testDb.derivedMeasurement.create({
        data: {
          organisationId: fixture.organisationId,
          matchId: secondMatch.id,
          playerId,
          metricKey: "role_seconds",
          metricVersion: 1,
          scopeType: "MATCH",
          scopeKey: secondMatch.id,
          value: 700,
          unit: "seconds",
          coverage: "COMPLETE",
          eligible: true,
          missingInputs: [],
          warnings: [],
          dimensions: { position: "CM" },
          sourceRefs: [],
          inputRevision: "fixture-fp-change-b-2",
        },
      });
      const after = await buildAssistantCoachContext({ organisationId: fixture.organisationId, scopeId: playerId });

      expect(computeSourceFingerprint(after!.normalizedContext)).not.toBe(computeSourceFingerprint(before!.normalizedContext));
    });

    it("produces a stable fingerprint across repeated builds even when two measurements for the same match share an identical computedAt tie", async () => {
      const fixture = await freshPlayerFixture("AU-D6a Fingerprint Ties C");
      const playerId = fixture.players[0]!.id;
      const matchId = Object.values(fixture.matches)[0]!;
      const tiedComputedAt = new Date("2026-01-01T00:00:00.000Z");

      // Two sibling measurements for the identical match, explicitly given the same `computedAt`
      // -- reproducing the real production tie condition (persistMatchContextPack() creates every
      // measurement for one match inside a single transaction, so Postgres's `now()` is constant
      // across them).
      await testDb.derivedMeasurement.create({
        data: {
          organisationId: fixture.organisationId,
          matchId,
          playerId,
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
          inputRevision: "fixture-fp-tie-c-1",
          computedAt: tiedComputedAt,
        },
      });
      await testDb.derivedMeasurement.create({
        data: {
          organisationId: fixture.organisationId,
          matchId,
          playerId,
          metricKey: "role_seconds",
          metricVersion: 1,
          scopeType: "MATCH",
          scopeKey: matchId,
          value: 200,
          unit: "seconds",
          coverage: "COMPLETE",
          eligible: true,
          missingInputs: [],
          warnings: [],
          dimensions: { position: "RW" },
          sourceRefs: [],
          inputRevision: "fixture-fp-tie-c-2",
          computedAt: tiedComputedAt,
        },
      });

      const first = await buildAssistantCoachContext({ organisationId: fixture.organisationId, scopeId: playerId });
      const second = await buildAssistantCoachContext({ organisationId: fixture.organisationId, scopeId: playerId });
      expect(computeSourceFingerprint(second!.normalizedContext)).toBe(computeSourceFingerprint(first!.normalizedContext));
    });
  });
});
