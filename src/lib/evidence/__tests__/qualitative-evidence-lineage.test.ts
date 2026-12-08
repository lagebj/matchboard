import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { setupTestDb, teardownTestDb, seedTestFixture, type TestFixtureIds } from "@/test/test-db";
import {
  createTestMatch,
  createTestOrganisation,
  createTestGroup,
  createTestTeam,
  createTestPlayer,
  createTestEvent,
  createTestEventSquad,
} from "@/test/support/factories";
import {
  recordDeterministicExtraction,
  getQualitativeEvidenceLineageForPlayer,
  type QualitativeEvidenceLineageGroup,
} from "../qualitative-evidence-service";

/**
 * AU-D5 (Gate G) — the historical lineage reader (`GATE-D-W1-D09-LINEAGE` / `-AMBIGUOUS`
 * production adoption). Unlike `qualitative-evidence-service.test.ts`, these exercises
 * deliberately assert on SUPERSEDED evidence too, since this is the one reader allowed to see it.
 */
vi.mock("@/lib/db", async () => {
  const { getTestDb } = await import("@/test/test-db");
  return {
    get db() {
      return getTestDb();
    },
  };
});

let testDb: PrismaClient;
let fixture: TestFixtureIds;
let teamId: string;

beforeAll(async () => {
  testDb = await setupTestDb();
  fixture = await seedTestFixture(testDb);
  teamId = Object.values(fixture.teams)[0]!;
});

afterAll(async () => {
  await teardownTestDb();
});

async function markFailedAttempt(params: { organisationId: string; sourceType: string; sourceId: string; sourceFingerprint: string; createdAt: Date }) {
  return testDb.qualitativeEvidenceExtractionRun.create({
    data: {
      organisationId: params.organisationId,
      sourceType: params.sourceType as never,
      sourceId: params.sourceId,
      sourceFingerprint: params.sourceFingerprint,
      derivationMethod: "AI_STRUCTURED",
      status: "FAILED",
      failureCode: "PROVIDER_OUTPUT_INVALID",
      createdAt: params.createdAt,
    },
  });
}

/** Directly simulates a successful extraction that produced zero observations (a real
 * retraction), with full control over `createdAt` — needed to construct precise chronologies for
 * the unresolved-failure regression tests below. Mirrors what `recordDeterministicExtraction`
 * itself does on an empty result: supersede the prior active run for this exact source. */
async function markSucceededEmptyRun(params: { organisationId: string; sourceType: string; sourceId: string; sourceFingerprint: string; createdAt: Date }) {
  await testDb.qualitativeEvidenceExtractionRun.updateMany({
    where: { organisationId: params.organisationId, sourceType: params.sourceType as never, sourceId: params.sourceId, status: "SUCCEEDED", supersededAt: null },
    data: { supersededAt: params.createdAt },
  });
  return testDb.qualitativeEvidenceExtractionRun.create({
    data: {
      organisationId: params.organisationId,
      sourceType: params.sourceType as never,
      sourceId: params.sourceId,
      sourceFingerprint: params.sourceFingerprint,
      derivationMethod: "AI_STRUCTURED",
      status: "SUCCEEDED",
      createdAt: params.createdAt,
    },
  });
}

/** Directly creates a fully-formed, active (non-superseded) run + observation pair with explicit
 * control over `createdAt` on both rows — needed for the query-bounding and ordering regression
 * tests below, where real timing between sequential `recordDeterministicExtraction()` calls is
 * not precise enough to construct a deterministic chronology. */
async function createRawActiveObservation(params: {
  organisationId: string;
  teamId: string;
  playerId: string;
  sourceType: string;
  sourceId: string;
  statement: string;
  createdAt: Date;
  matchId?: string;
  eventMatchId?: string;
}) {
  const run = await testDb.qualitativeEvidenceExtractionRun.create({
    data: {
      organisationId: params.organisationId,
      sourceType: params.sourceType as never,
      sourceId: params.sourceId,
      sourceFingerprint: `raw-${params.sourceId}-${params.createdAt.getTime()}-${params.statement}`,
      derivationMethod: "DETERMINISTIC",
      status: "SUCCEEDED",
      createdAt: params.createdAt,
    },
  });
  const observation = await testDb.qualitativeEvidenceObservation.create({
    data: {
      organisationId: params.organisationId,
      extractionRunId: run.id,
      teamId: params.teamId,
      matchId: params.matchId ?? null,
      eventMatchId: params.eventMatchId ?? null,
      playerId: params.playerId,
      scope: "PLAYER",
      phase: "GENERAL",
      polarity: "WORKING",
      statement: params.statement,
      createdAt: params.createdAt,
    },
  });
  return { run, observation };
}

/** Same as `createRawActiveObservation`, but the run is immediately marked superseded — a
 * directly-constructed SUPERSEDED observation, for exercising the historical (non-active) side of
 * `getQualitativeEvidenceLineageForPlayer()`'s query bounding without needing a full realistic
 * active-replacement lifecycle (already covered by the retraction/revision tests above). */
async function createRawSupersededObservation(params: Parameters<typeof createRawActiveObservation>[0]) {
  const result = await createRawActiveObservation(params);
  await testDb.qualitativeEvidenceExtractionRun.update({
    where: { id: result.run.id },
    data: { supersededAt: new Date(params.createdAt.getTime() + 1) },
  });
  return result;
}

describe("getQualitativeEvidenceLineageForPlayer", () => {
  it("1. one active observation — a single ACTIVE entry, no failed-attempt flag", async () => {
    const match = await createTestMatch(testDb, fixture.organisationId, fixture.matchRoundId, teamId, null);
    const [player] = fixture.players;
    const sourceId = `lineage-active-${match.id}`;
    await recordDeterministicExtraction({
      organisationId: fixture.organisationId,
      teamId,
      sourceType: "POST_MATCH_DEBRIEF_WORKED",
      sourceId,
      fingerprintPayload: { selected: ["PRESSING"] },
      subject: { matchId: match.id },
      observations: [{ scope: "PLAYER", phase: "PRESSING", polarity: "WORKING", statement: "Won every first contact.", playerId: player!.id }],
    });

    const { groups } = await getQualitativeEvidenceLineageForPlayer(player!.id, fixture.organisationId);
    const group = groups.find((g) => g.sourceId === sourceId);
    expect(group).toBeDefined();
    expect(group!.observations).toHaveLength(1);
    expect(group!.observations[0]!.isActive).toBe(true);
    expect(group!.observations[0]!.supersededAt).toBeNull();
    expect(group!.hasActiveObservation).toBe(true);
    expect(group!.hasUnresolvedFailedAttempt).toBe(false);
    expect(group!.sourceContext).toEqual({
      matchKey: match.id,
      source: "LEAGUE_MATCH",
      eventId: null,
      startsAt: match.startsAt,
      opponent: match.opponent,
    });
  });

  it("2/3. multiple successive revisions appear chronologically, only the latest is active", async () => {
    const match = await createTestMatch(testDb, fixture.organisationId, fixture.matchRoundId, teamId, null);
    const [player] = fixture.players;
    const sourceId = `lineage-revisions-${match.id}`;

    for (const note of ["First read.", "Second read.", "Third read."]) {
      await recordDeterministicExtraction({
        organisationId: fixture.organisationId,
        teamId,
        sourceType: "POST_MATCH_DEBRIEF_NEEDS_ATTENTION",
        sourceId,
        fingerprintPayload: { note },
        subject: { matchId: match.id },
        observations: [{ scope: "PLAYER", phase: "GENERAL", polarity: "PROBLEM", statement: note, playerId: player!.id }],
      });
    }

    const { groups } = await getQualitativeEvidenceLineageForPlayer(player!.id, fixture.organisationId);
    const group = groups.find((g) => g.sourceId === sourceId)!;
    expect(group.observations.map((o) => o.statement)).toEqual(["First read.", "Second read.", "Third read."]);
    expect(group.observations.map((o) => o.isActive)).toEqual([false, false, true]);
    expect(group.hasActiveObservation).toBe(true);
  });

  it("4. explicit revision superseded by a tentative restatement preserves each entry's own explicitness", async () => {
    const match = await createTestMatch(testDb, fixture.organisationId, fixture.matchRoundId, teamId, null);
    const [player] = fixture.players;
    const sourceId = `lineage-explicitness-${match.id}`;

    await recordDeterministicExtraction({
      organisationId: fixture.organisationId,
      teamId,
      sourceType: "POST_MATCH_DEBRIEF_WORKED",
      sourceId,
      fingerprintPayload: { note: "Clearly composed on the ball." },
      subject: { matchId: match.id },
      observations: [{ scope: "PLAYER", phase: "BUILD_UP", polarity: "WORKING", statement: "Clearly composed on the ball.", playerId: player!.id, explicitness: "EXPLICIT" }],
    });
    await recordDeterministicExtraction({
      organisationId: fixture.organisationId,
      teamId,
      sourceType: "POST_MATCH_DEBRIEF_WORKED",
      sourceId,
      fingerprintPayload: { note: "Maybe a bit more composed." },
      subject: { matchId: match.id },
      observations: [{ scope: "PLAYER", phase: "BUILD_UP", polarity: "WORKING", statement: "Maybe a bit more composed.", playerId: player!.id, explicitness: "TENTATIVE" }],
    });

    const { groups } = await getQualitativeEvidenceLineageForPlayer(player!.id, fixture.organisationId);
    const group = groups.find((g) => g.sourceId === sourceId)!;
    expect(group.observations.map((o) => o.explicitness)).toEqual(["EXPLICIT", "TENTATIVE"]);
  });

  it("5. a successful empty replacement retracts prior evidence without fabricating a new observation", async () => {
    const match = await createTestMatch(testDb, fixture.organisationId, fixture.matchRoundId, teamId, null);
    const [player] = fixture.players;
    const sourceId = `lineage-retraction-${match.id}`;

    await recordDeterministicExtraction({
      organisationId: fixture.organisationId,
      teamId,
      sourceType: "POST_MATCH_DEBRIEF_CHANGE",
      sourceId,
      fingerprintPayload: { option: "WE_CHANGED", description: "Switched to a back three." },
      subject: { matchId: match.id },
      observations: [{ scope: "PLAYER", phase: "DEFENSIVE_SHAPE", polarity: "NEUTRAL", statement: "Switched to a back three.", playerId: player!.id }],
    });
    await recordDeterministicExtraction({
      organisationId: fixture.organisationId,
      teamId,
      sourceType: "POST_MATCH_DEBRIEF_CHANGE",
      sourceId,
      fingerprintPayload: { option: "UNSURE", description: "" },
      subject: { matchId: match.id },
      observations: [],
    });

    const { groups } = await getQualitativeEvidenceLineageForPlayer(player!.id, fixture.organisationId);
    const group = groups.find((g) => g.sourceId === sourceId)!;
    expect(group.observations).toHaveLength(1);
    expect(group.observations[0]!.statement).toBe("Switched to a back three.");
    expect(group.observations[0]!.isActive).toBe(false);
    expect(group.observations[0]!.supersededAt).not.toBeNull();
    expect(group.hasActiveObservation).toBe(false);
  });

  it("6. a failed replacement is surfaced generically without hiding the previous active observation", async () => {
    const match = await createTestMatch(testDb, fixture.organisationId, fixture.matchRoundId, teamId, null);
    const [player] = fixture.players;
    const sourceId = `lineage-failed-${match.id}`;
    const sourceType = "POST_MATCH_DEBRIEF_OTHER";

    const first = await recordDeterministicExtraction({
      organisationId: fixture.organisationId,
      teamId,
      sourceType,
      sourceId,
      fingerprintPayload: { note: "Good recovery runs all half." },
      subject: { matchId: match.id },
      observations: [{ scope: "PLAYER", phase: "DEFENSIVE_TRANSITION", polarity: "WORKING", statement: "Good recovery runs all half.", playerId: player!.id }],
    });
    expect(first.status).toBe("RECORDED");

    await markFailedAttempt({
      organisationId: fixture.organisationId,
      sourceType,
      sourceId,
      sourceFingerprint: "failed-fingerprint-1",
      createdAt: new Date(Date.now() + 60_000),
    });

    const { groups } = await getQualitativeEvidenceLineageForPlayer(player!.id, fixture.organisationId);
    const group = groups.find((g) => g.sourceId === sourceId)!;
    expect(group.observations).toHaveLength(1);
    expect(group.observations[0]!.isActive).toBe(true);
    expect(group.hasActiveObservation).toBe(true);
    expect(group.hasUnresolvedFailedAttempt).toBe(true);
    expect(group.latestUnresolvedFailedAttemptAt).not.toBeNull();
  });

  it("7. an unchanged fingerprint resubmission does not duplicate the lineage entry", async () => {
    const match = await createTestMatch(testDb, fixture.organisationId, fixture.matchRoundId, teamId, null);
    const [player] = fixture.players;
    const sourceId = `lineage-unchanged-${match.id}`;
    const call = () =>
      recordDeterministicExtraction({
        organisationId: fixture.organisationId,
        teamId,
        sourceType: "POST_MATCH_DEBRIEF_WORKED",
        sourceId,
        fingerprintPayload: { note: "Same note twice." },
        subject: { matchId: match.id },
        observations: [{ scope: "PLAYER", phase: "GENERAL", polarity: "WORKING", statement: "Same note twice.", playerId: player!.id }],
      });
    await call();
    await call();

    const { groups } = await getQualitativeEvidenceLineageForPlayer(player!.id, fixture.organisationId);
    const group = groups.find((g) => g.sourceId === sourceId)!;
    expect(group.observations).toHaveLength(1);
  });

  it("8. distinct sources for the same player form separate, independently ordered groups", async () => {
    const match = await createTestMatch(testDb, fixture.organisationId, fixture.matchRoundId, teamId, null);
    const [player] = fixture.players;
    const sourceIdWorked = `lineage-group-a-${match.id}`;
    const sourceIdAttention = `lineage-group-b-${match.id}`;

    await recordDeterministicExtraction({
      organisationId: fixture.organisationId,
      teamId,
      sourceType: "POST_MATCH_DEBRIEF_WORKED",
      sourceId: sourceIdWorked,
      fingerprintPayload: { note: "Group A note." },
      subject: { matchId: match.id },
      observations: [{ scope: "PLAYER", phase: "GENERAL", polarity: "WORKING", statement: "Group A note.", playerId: player!.id }],
    });
    await recordDeterministicExtraction({
      organisationId: fixture.organisationId,
      teamId,
      sourceType: "POST_MATCH_DEBRIEF_NEEDS_ATTENTION",
      sourceId: sourceIdAttention,
      fingerprintPayload: { note: "Group B note." },
      subject: { matchId: match.id },
      observations: [{ scope: "PLAYER", phase: "GENERAL", polarity: "PROBLEM", statement: "Group B note.", playerId: player!.id }],
    });

    const { groups } = await getQualitativeEvidenceLineageForPlayer(player!.id, fixture.organisationId);
    const groupA = groups.find((g) => g.sourceId === sourceIdWorked);
    const groupB = groups.find((g) => g.sourceId === sourceIdAttention);
    expect(groupA).toBeDefined();
    expect(groupB).toBeDefined();
    expect(groupA!.observations.map((o) => o.statement)).toEqual(["Group A note."]);
    expect(groupB!.observations.map((o) => o.statement)).toEqual(["Group B note."]);
  });

  it("security: a different organisation cannot read this player's lineage", async () => {
    const match = await createTestMatch(testDb, fixture.organisationId, fixture.matchRoundId, teamId, null);
    const [player] = fixture.players;
    const sourceId = `lineage-tenant-${match.id}`;
    await recordDeterministicExtraction({
      organisationId: fixture.organisationId,
      teamId,
      sourceType: "POST_MATCH_DEBRIEF_WORKED",
      sourceId,
      fingerprintPayload: { note: "Tenant-scoped note." },
      subject: { matchId: match.id },
      observations: [{ scope: "PLAYER", phase: "GENERAL", polarity: "WORKING", statement: "Tenant-scoped note.", playerId: player!.id }],
    });

    const otherOrg = await createTestOrganisation(testDb, { name: "AU-D5 Outsider Org" });
    const { groups: crossOrgGroups } = await getQualitativeEvidenceLineageForPlayer(player!.id, otherOrg.id);
    expect(crossOrgGroups).toHaveLength(0);
  });

  it("security: a player's lineage never includes another player's unrelated source history", async () => {
    const match = await createTestMatch(testDb, fixture.organisationId, fixture.matchRoundId, teamId, null);
    const group = await createTestGroup(testDb, fixture.organisationId);
    const soloTeam = await createTestTeam(testDb, fixture.organisationId, group.id);
    const otherPlayer = await createTestPlayer(testDb, fixture.organisationId, soloTeam.id, { playerCode: 9001 });
    const [player] = fixture.players;

    await recordDeterministicExtraction({
      organisationId: fixture.organisationId,
      teamId,
      sourceType: "POST_MATCH_DEBRIEF_WORKED",
      sourceId: `lineage-isolated-${match.id}`,
      fingerprintPayload: { note: "Belongs only to the other player." },
      subject: { matchId: match.id },
      observations: [{ scope: "PLAYER", phase: "GENERAL", polarity: "WORKING", statement: "Belongs only to the other player.", playerId: otherPlayer.id }],
    });

    const { groups } = await getQualitativeEvidenceLineageForPlayer(player!.id, fixture.organisationId);
    expect(groups.some((g) => g.observations.some((o) => o.statement === "Belongs only to the other player."))).toBe(false);
  });

  it("security: primary and secondary PAIR references both surface the shared observation in each player's own lineage", async () => {
    const match = await createTestMatch(testDb, fixture.organisationId, fixture.matchRoundId, teamId, null);
    const [playerA, playerB] = fixture.players;
    const sourceId = `lineage-pair-${match.id}`;

    await recordDeterministicExtraction({
      organisationId: fixture.organisationId,
      teamId,
      sourceType: "POST_MATCH_DEBRIEF_WORKED",
      sourceId,
      fingerprintPayload: { pair: [playerA!.id, playerB!.id] },
      subject: { matchId: match.id },
      observations: [{ scope: "PAIR", phase: "PROGRESSION", polarity: "WORKING", statement: "Linked up well on the overlap.", playerId: playerA!.id, secondaryPlayerId: playerB!.id }],
    });

    const { groups: groupsForA } = await getQualitativeEvidenceLineageForPlayer(playerA!.id, fixture.organisationId);
    const { groups: groupsForB } = await getQualitativeEvidenceLineageForPlayer(playerB!.id, fixture.organisationId);
    expect(groupsForA.some((g) => g.observations.some((o) => o.statement === "Linked up well on the overlap."))).toBe(true);
    expect(groupsForB.some((g) => g.observations.some((o) => o.statement === "Linked up well on the overlap."))).toBe(true);
  });

  it("returns no groups for a player with no recorded evidence", async () => {
    const group = await createTestGroup(testDb, fixture.organisationId);
    const soloTeam = await createTestTeam(testDb, fixture.organisationId, group.id);
    const freshPlayer = await createTestPlayer(testDb, fixture.organisationId, soloTeam.id, { playerCode: 9002 });

    const { groups } = await getQualitativeEvidenceLineageForPlayer(freshPlayer.id, fixture.organisationId);
    expect(groups).toEqual([]);
  });

  // PR #884 remediation 1: a failed attempt's resolution must be checked against the source's
  // true latest SUCCEEDED run (including one that produced zero observations), not merely the
  // latest run visible via an observation row.
  it("a failed attempt resolved by a later successful empty replacement is not reported as unresolved", async () => {
    const grp = await createTestGroup(testDb, fixture.organisationId);
    const soloTeam = await createTestTeam(testDb, fixture.organisationId, grp.id);
    const player = await createTestPlayer(testDb, fixture.organisationId, soloTeam.id, { playerCode: 9101 });
    const sourceId = "lineage-bugfix-resolved-1";
    const sourceType = "POST_MATCH_DEBRIEF_OTHER";

    await createRawActiveObservation({
      organisationId: fixture.organisationId,
      teamId: soloTeam.id,
      playerId: player.id,
      sourceType,
      sourceId,
      statement: "Original observation.",
      createdAt: new Date("2026-01-01T00:00:00Z"),
    });
    await markFailedAttempt({
      organisationId: fixture.organisationId,
      sourceType,
      sourceId,
      sourceFingerprint: "failed-before-retraction",
      createdAt: new Date("2026-01-02T00:00:00Z"),
    });
    await markSucceededEmptyRun({
      organisationId: fixture.organisationId,
      sourceType,
      sourceId,
      sourceFingerprint: "empty-retraction",
      createdAt: new Date("2026-01-03T00:00:00Z"),
    });

    const { groups } = await getQualitativeEvidenceLineageForPlayer(player.id, fixture.organisationId);
    const group = groups.find((g) => g.sourceId === sourceId)!;
    expect(group.observations).toHaveLength(1);
    expect(group.observations[0]!.statement).toBe("Original observation.");
    expect(group.observations[0]!.isActive).toBe(false);
    expect(group.hasActiveObservation).toBe(false);
    expect(group.hasUnresolvedFailedAttempt).toBe(false);
    expect(group.latestUnresolvedFailedAttemptAt).toBeNull();
  });

  it("a failed attempt occurring after a successful empty replacement is still reported as unresolved", async () => {
    const grp = await createTestGroup(testDb, fixture.organisationId);
    const soloTeam = await createTestTeam(testDb, fixture.organisationId, grp.id);
    const player = await createTestPlayer(testDb, fixture.organisationId, soloTeam.id, { playerCode: 9102 });
    const sourceId = "lineage-bugfix-unresolved-1";
    const sourceType = "POST_MATCH_DEBRIEF_OTHER";

    await createRawActiveObservation({
      organisationId: fixture.organisationId,
      teamId: soloTeam.id,
      playerId: player.id,
      sourceType,
      sourceId,
      statement: "Original observation.",
      createdAt: new Date("2026-01-01T00:00:00Z"),
    });
    await markSucceededEmptyRun({
      organisationId: fixture.organisationId,
      sourceType,
      sourceId,
      sourceFingerprint: "empty-retraction",
      createdAt: new Date("2026-01-02T00:00:00Z"),
    });
    await markFailedAttempt({
      organisationId: fixture.organisationId,
      sourceType,
      sourceId,
      sourceFingerprint: "failed-after-retraction",
      createdAt: new Date("2026-01-03T00:00:00Z"),
    });

    const { groups } = await getQualitativeEvidenceLineageForPlayer(player.id, fixture.organisationId);
    const group = groups.find((g) => g.sourceId === sourceId)!;
    expect(group.hasActiveObservation).toBe(false);
    expect(group.hasUnresolvedFailedAttempt).toBe(true);
    expect(group.latestUnresolvedFailedAttemptAt?.getTime()).toBe(new Date("2026-01-03T00:00:00Z").getTime());
  });

  // PR #884 remediation 2 (first round): active and superseded evidence must be queried
  // separately so a `limit`-bounded window can never drop an old but still-active observation.
  it("an old active observation survives even when newer unrelated sources are numerous, with no superseded evidence at all", async () => {
    const grp = await createTestGroup(testDb, fixture.organisationId);
    const soloTeam = await createTestTeam(testDb, fixture.organisationId, grp.id);
    const player = await createTestPlayer(testDb, fixture.organisationId, soloTeam.id, { playerCode: 9103 });

    const { observation: oldActive } = await createRawActiveObservation({
      organisationId: fixture.organisationId,
      teamId: soloTeam.id,
      playerId: player.id,
      sourceType: "QUICK_OBSERVATION",
      sourceId: "lineage-old-active",
      statement: "Old but still active.",
      createdAt: new Date("2020-01-01T00:00:00Z"),
    });

    // Several newer, unrelated, ALSO-active observations from distinct sources -- more of them
    // than the tiny bound below. None of this is superseded evidence, so none of it should ever
    // count toward `historyTruncated` either (PR #884, second remediation round).
    for (let i = 0; i < 5; i++) {
      await createRawActiveObservation({
        organisationId: fixture.organisationId,
        teamId: soloTeam.id,
        playerId: player.id,
        sourceType: "QUICK_OBSERVATION",
        sourceId: `lineage-noise-${i}`,
        statement: `Noise ${i}.`,
        createdAt: new Date(`2026-06-1${i}T00:00:00Z`),
      });
    }

    const { groups, historyTruncated } = await getQualitativeEvidenceLineageForPlayer(player.id, fixture.organisationId, 3);
    const oldGroup = groups.find((g) => g.sourceId === "lineage-old-active");
    expect(oldGroup).toBeDefined();
    expect(oldGroup!.observations.map((o) => o.id)).toEqual([oldActive.id]);
    expect(oldGroup!.hasActiveObservation).toBe(true);
    // All 6 observations created above are active, 0 are superseded -- this must NOT be reported
    // as truncated, however small `limit` is, since `limit` only bounds superseded evidence.
    expect(historyTruncated).toBe(false);
  });

  // PR #884 remediation (second round): `historyTruncated` must be derived exclusively from the
  // SUPERSEDED side of the query, never from the total (active + superseded) count, and active
  // evidence must never be bounded by `limit` at all -- the exact table from the remediation
  // brief: 101 active / 0, 1, then 101 superseded, all at `limit: 100`.
  it("limit bounds only superseded evidence; active evidence is never truncated regardless of its own count", async () => {
    const grp = await createTestGroup(testDb, fixture.organisationId);
    const soloTeam = await createTestTeam(testDb, fixture.organisationId, grp.id);
    const player = await createTestPlayer(testDb, fixture.organisationId, soloTeam.id, { playerCode: 9110 });
    const countActive = (groups: QualitativeEvidenceLineageGroup[]) =>
      groups.reduce((n, g) => n + g.observations.filter((o) => o.isActive).length, 0);
    const countSuperseded = (groups: QualitativeEvidenceLineageGroup[]) =>
      groups.reduce((n, g) => n + g.observations.filter((o) => !o.isActive).length, 0);

    for (let i = 0; i < 101; i++) {
      await createRawActiveObservation({
        organisationId: fixture.organisationId,
        teamId: soloTeam.id,
        playerId: player.id,
        sourceType: "QUICK_OBSERVATION",
        sourceId: `lineage-bulk-active-${i}`,
        statement: `Active ${i}.`,
        createdAt: new Date(Date.UTC(2026, 10, 1 + i)),
      });
    }

    // 101 active, 0 superseded, limit 100: every active observation is returned; not truncated.
    {
      const { groups, historyTruncated } = await getQualitativeEvidenceLineageForPlayer(player.id, fixture.organisationId, 100);
      expect(countActive(groups)).toBe(101);
      expect(countSuperseded(groups)).toBe(0);
      expect(historyTruncated).toBe(false);
    }

    await createRawSupersededObservation({
      organisationId: fixture.organisationId,
      teamId: soloTeam.id,
      playerId: player.id,
      sourceType: "QUICK_OBSERVATION",
      sourceId: "lineage-bulk-superseded-single",
      statement: "A single superseded note.",
      createdAt: new Date(Date.UTC(2026, 11, 1)),
    });

    // 101 active, 1 superseded, limit 100: all 102 observations returned; still not truncated.
    {
      const { groups, historyTruncated } = await getQualitativeEvidenceLineageForPlayer(player.id, fixture.organisationId, 100);
      expect(countActive(groups)).toBe(101);
      expect(countSuperseded(groups)).toBe(1);
      expect(historyTruncated).toBe(false);
    }

    for (let i = 0; i < 100; i++) {
      await createRawSupersededObservation({
        organisationId: fixture.organisationId,
        teamId: soloTeam.id,
        playerId: player.id,
        sourceType: "QUICK_OBSERVATION",
        sourceId: `lineage-bulk-superseded-${i}`,
        statement: `Superseded ${i}.`,
        createdAt: new Date(Date.UTC(2026, 11, 2 + i)),
      });
    }

    // 101 active, 101 superseded (now), limit 100: every active observation is still complete
    // (101), but superseded evidence is bounded to exactly `limit` (100) and truncated is true.
    {
      const { groups, historyTruncated } = await getQualitativeEvidenceLineageForPlayer(player.id, fixture.organisationId, 100);
      expect(countActive(groups)).toBe(101);
      expect(countSuperseded(groups)).toBe(100);
      expect(historyTruncated).toBe(true);
    }
  }, 30000);

  it("does not duplicate an active observation that also falls inside the bounded historical window", async () => {
    const grp = await createTestGroup(testDb, fixture.organisationId);
    const soloTeam = await createTestTeam(testDb, fixture.organisationId, grp.id);
    const player = await createTestPlayer(testDb, fixture.organisationId, soloTeam.id, { playerCode: 9104 });

    await createRawActiveObservation({
      organisationId: fixture.organisationId,
      teamId: soloTeam.id,
      playerId: player.id,
      sourceType: "QUICK_OBSERVATION",
      sourceId: "lineage-dup-check",
      statement: "Recent and active.",
      createdAt: new Date("2026-07-01T00:00:00Z"),
    });

    const { groups } = await getQualitativeEvidenceLineageForPlayer(player.id, fixture.organisationId, 100);
    const group = groups.find((g) => g.sourceId === "lineage-dup-check")!;
    expect(group.observations).toHaveLength(1);
  });

  it("orders observations deterministically when two revisions share an identical timestamp", async () => {
    const grp = await createTestGroup(testDb, fixture.organisationId);
    const soloTeam = await createTestTeam(testDb, fixture.organisationId, grp.id);
    const player = await createTestPlayer(testDb, fixture.organisationId, soloTeam.id, { playerCode: 9105 });
    const tied = new Date("2026-08-01T00:00:00Z");

    const { run: firstRun, observation: first } = await createRawActiveObservation({
      organisationId: fixture.organisationId,
      teamId: soloTeam.id,
      playerId: player.id,
      sourceType: "QUICK_OBSERVATION",
      sourceId: "lineage-tied",
      statement: "Tied A.",
      createdAt: tied,
    });
    const { observation: second } = await createRawActiveObservation({
      organisationId: fixture.organisationId,
      teamId: soloTeam.id,
      playerId: player.id,
      sourceType: "QUICK_OBSERVATION",
      sourceId: "lineage-tied",
      statement: "Tied B.",
      createdAt: tied,
    });
    // Realistic chronology: the first run is superseded by the second at the same instant.
    await testDb.qualitativeEvidenceExtractionRun.update({ where: { id: firstRun.id }, data: { supersededAt: tied } });

    const expectedOrder = [first.id, second.id].sort((a, b) => a.localeCompare(b));
    const runOnce = async () => {
      const { groups } = await getQualitativeEvidenceLineageForPlayer(player.id, fixture.organisationId);
      return groups.find((g) => g.sourceId === "lineage-tied")!.observations.map((o) => o.id);
    };

    expect(await runOnce()).toEqual(expectedOrder);
    expect(await runOnce()).toEqual(expectedOrder);
  });

  it("historyTruncated is false when the bounded historical query did not reach its limit", async () => {
    const grp = await createTestGroup(testDb, fixture.organisationId);
    const soloTeam = await createTestTeam(testDb, fixture.organisationId, grp.id);
    const player = await createTestPlayer(testDb, fixture.organisationId, soloTeam.id, { playerCode: 9106 });

    await createRawActiveObservation({
      organisationId: fixture.organisationId,
      teamId: soloTeam.id,
      playerId: player.id,
      sourceType: "QUICK_OBSERVATION",
      sourceId: "lineage-not-truncated",
      statement: "Just one.",
      createdAt: new Date("2026-09-01T00:00:00Z"),
    });

    const { historyTruncated } = await getQualitativeEvidenceLineageForPlayer(player.id, fixture.organisationId, 100);
    expect(historyTruncated).toBe(false);
  });

  // PR #884 remediation 3: source identification (reused from the observation's own, already
  // persisted `match`/`eventMatch` relation -- never invented for a source that has neither).
  it("an Event-match-linked observation exposes the EVENT_MATCH source context and its parent eventId", async () => {
    const grp = await createTestGroup(testDb, fixture.organisationId);
    const soloTeam = await createTestTeam(testDb, fixture.organisationId, grp.id);
    const player = await createTestPlayer(testDb, fixture.organisationId, soloTeam.id, { playerCode: 9107 });
    const event = await createTestEvent(testDb, fixture.organisationId, grp.id);
    const eventSquad = await createTestEventSquad(testDb, fixture.organisationId, event.id);
    const eventMatch = await testDb.eventMatch.create({
      data: {
        organisationId: fixture.organisationId,
        eventId: event.id,
        eventSquadId: eventSquad.id,
        opponentName: "Harbour United",
        startsAt: new Date("2026-05-01T00:00:00Z"),
      },
    });

    await createRawActiveObservation({
      organisationId: fixture.organisationId,
      teamId: soloTeam.id,
      playerId: player.id,
      sourceType: "QUICK_OBSERVATION",
      sourceId: "lineage-event-match",
      statement: "Good tracking back.",
      createdAt: new Date("2026-05-01T00:00:00Z"),
      eventMatchId: eventMatch.id,
    });

    const { groups } = await getQualitativeEvidenceLineageForPlayer(player.id, fixture.organisationId);
    const group = groups.find((g) => g.sourceId === "lineage-event-match")!;
    expect(group.sourceContext).toEqual({
      matchKey: eventMatch.id,
      source: "EVENT_MATCH",
      eventId: event.id,
      startsAt: eventMatch.startsAt,
      opponent: "Harbour United",
    });
  });

  it("sourceContext is null when the observation has no match relation, never fabricated", async () => {
    const grp = await createTestGroup(testDb, fixture.organisationId);
    const soloTeam = await createTestTeam(testDb, fixture.organisationId, grp.id);
    const player = await createTestPlayer(testDb, fixture.organisationId, soloTeam.id, { playerCode: 9108 });

    await createRawActiveObservation({
      organisationId: fixture.organisationId,
      teamId: soloTeam.id,
      playerId: player.id,
      sourceType: "TEAM_REFLECTION_NOTE",
      sourceId: "lineage-no-match",
      statement: "Team-level note with no match link.",
      createdAt: new Date("2026-10-01T00:00:00Z"),
    });

    const { groups } = await getQualitativeEvidenceLineageForPlayer(player.id, fixture.organisationId);
    const group = groups.find((g) => g.sourceId === "lineage-no-match")!;
    expect(group.sourceContext).toBeNull();
  });

  // PR #884, third remediation round: the unresolved-failure lookup now uses a single `groupBy`
  // database aggregate (`_max: { createdAt }` per `(sourceType, sourceId, status)`) instead of
  // two `distinct` queries, which this schema (no `nativeDistinct` preview feature) does not push
  // down to PostgreSQL. These tests re-verify the same correctness properties against that
  // aggregate, not merely against the selection algorithm re-implemented in a test helper.
  it("selects the correct latest timestamps across many successive successful and failed attempts on one source", async () => {
    const grp = await createTestGroup(testDb, fixture.organisationId);
    const soloTeam = await createTestTeam(testDb, fixture.organisationId, grp.id);
    const player = await createTestPlayer(testDb, fixture.organisationId, soloTeam.id, { playerCode: 9113 });
    const sourceType = "QUICK_OBSERVATION";
    const sourceId = "lineage-many-runs";

    const checkUnresolved = async (expected: boolean) => {
      const { groups } = await getQualitativeEvidenceLineageForPlayer(player.id, fixture.organisationId);
      const group = groups.find((g) => g.sourceId === sourceId)!;
      expect(group.hasUnresolvedFailedAttempt).toBe(expected);
    };

    await createRawActiveObservation({
      organisationId: fixture.organisationId,
      teamId: soloTeam.id,
      playerId: player.id,
      sourceType,
      sourceId,
      statement: "Run 1 (success).",
      createdAt: new Date("2026-03-01T00:00:00Z"),
    });
    await checkUnresolved(false);

    await markFailedAttempt({ organisationId: fixture.organisationId, sourceType, sourceId, sourceFingerprint: "many-f1", createdAt: new Date("2026-03-02T00:00:00Z") });
    await checkUnresolved(true);

    await markSucceededEmptyRun({ organisationId: fixture.organisationId, sourceType, sourceId, sourceFingerprint: "many-e1", createdAt: new Date("2026-03-03T00:00:00Z") });
    await checkUnresolved(false);

    await markFailedAttempt({ organisationId: fixture.organisationId, sourceType, sourceId, sourceFingerprint: "many-f2", createdAt: new Date("2026-03-04T00:00:00Z") });
    await checkUnresolved(true);

    await markSucceededEmptyRun({ organisationId: fixture.organisationId, sourceType, sourceId, sourceFingerprint: "many-e2", createdAt: new Date("2026-03-05T00:00:00Z") });
    await checkUnresolved(false);

    await markFailedAttempt({ organisationId: fixture.organisationId, sourceType, sourceId, sourceFingerprint: "many-f3", createdAt: new Date("2026-03-06T00:00:00Z") });
    await checkUnresolved(true);

    const { groups } = await getQualitativeEvidenceLineageForPlayer(player.id, fixture.organisationId);
    const group = groups.find((g) => g.sourceId === sourceId)!;
    expect(group.latestUnresolvedFailedAttemptAt?.getTime()).toBe(new Date("2026-03-06T00:00:00Z").getTime());
  });

  it("an extraction run that fails at the exact same instant as the latest success is not treated as unresolved", async () => {
    const grp = await createTestGroup(testDb, fixture.organisationId);
    const soloTeam = await createTestTeam(testDb, fixture.organisationId, grp.id);
    const player = await createTestPlayer(testDb, fixture.organisationId, soloTeam.id, { playerCode: 9114 });
    const tied = new Date("2026-04-01T00:00:00Z");
    const sourceType = "QUICK_OBSERVATION";
    const sourceId = "lineage-tied-success-failure";

    await createRawActiveObservation({
      organisationId: fixture.organisationId,
      teamId: soloTeam.id,
      playerId: player.id,
      sourceType,
      sourceId,
      statement: "Tied success.",
      createdAt: tied,
    });
    await markFailedAttempt({ organisationId: fixture.organisationId, sourceType, sourceId, sourceFingerprint: "tied-failure", createdAt: tied });

    const { groups } = await getQualitativeEvidenceLineageForPlayer(player.id, fixture.organisationId);
    const group = groups.find((g) => g.sourceId === sourceId)!;
    expect(group.hasUnresolvedFailedAttempt).toBe(false);
  });

  it("the aggregate keeps unresolved-failure status correctly separated across multiple independent sources", async () => {
    const grp = await createTestGroup(testDb, fixture.organisationId);
    const soloTeam = await createTestTeam(testDb, fixture.organisationId, grp.id);
    const player = await createTestPlayer(testDb, fixture.organisationId, soloTeam.id, { playerCode: 9115 });
    const sourceType = "QUICK_OBSERVATION";
    const sourceIdA = "lineage-multi-source-a";
    const sourceIdB = "lineage-multi-source-b";

    await createRawActiveObservation({
      organisationId: fixture.organisationId,
      teamId: soloTeam.id,
      playerId: player.id,
      sourceType,
      sourceId: sourceIdA,
      statement: "Source A.",
      createdAt: new Date("2026-05-01T00:00:00Z"),
    });
    await markFailedAttempt({ organisationId: fixture.organisationId, sourceType, sourceId: sourceIdA, sourceFingerprint: "multi-a-fail", createdAt: new Date("2026-05-02T00:00:00Z") });
    await markSucceededEmptyRun({ organisationId: fixture.organisationId, sourceType, sourceId: sourceIdA, sourceFingerprint: "multi-a-resolve", createdAt: new Date("2026-05-03T00:00:00Z") });

    await createRawActiveObservation({
      organisationId: fixture.organisationId,
      teamId: soloTeam.id,
      playerId: player.id,
      sourceType,
      sourceId: sourceIdB,
      statement: "Source B.",
      createdAt: new Date("2026-05-01T00:00:00Z"),
    });
    await markFailedAttempt({ organisationId: fixture.organisationId, sourceType, sourceId: sourceIdB, sourceFingerprint: "multi-b-fail", createdAt: new Date("2026-05-04T00:00:00Z") });

    const { groups } = await getQualitativeEvidenceLineageForPlayer(player.id, fixture.organisationId);
    const groupA = groups.find((g) => g.sourceId === sourceIdA)!;
    const groupB = groups.find((g) => g.sourceId === sourceIdB)!;
    expect(groupA.hasUnresolvedFailedAttempt).toBe(false);
    expect(groupB.hasUnresolvedFailedAttempt).toBe(true);
  });

  it("security: a failed extraction run in another organisation with the same source identity never influences this organisation's result", async () => {
    const grp = await createTestGroup(testDb, fixture.organisationId);
    const soloTeam = await createTestTeam(testDb, fixture.organisationId, grp.id);
    const player = await createTestPlayer(testDb, fixture.organisationId, soloTeam.id, { playerCode: 9116 });
    const sourceType = "QUICK_OBSERVATION";
    const sourceId = "lineage-cross-org-aggregate";

    await createRawActiveObservation({
      organisationId: fixture.organisationId,
      teamId: soloTeam.id,
      playerId: player.id,
      sourceType,
      sourceId,
      statement: "Own-org active note.",
      createdAt: new Date("2026-01-01T00:00:00Z"),
    });

    const otherOrg = await createTestOrganisation(testDb, { name: "AU-D5 Aggregate Outsider Org" });
    await testDb.qualitativeEvidenceExtractionRun.create({
      data: {
        organisationId: otherOrg.id,
        sourceType: sourceType as never,
        sourceId,
        sourceFingerprint: "cross-org-failed",
        derivationMethod: "AI_STRUCTURED",
        status: "FAILED",
        failureCode: "PROVIDER_OUTPUT_INVALID",
        // Later than the own-org success -- would incorrectly flag unresolved=true if the
        // aggregate query were not organisation-scoped.
        createdAt: new Date("2026-01-02T00:00:00Z"),
      },
    });

    const { groups } = await getQualitativeEvidenceLineageForPlayer(player.id, fixture.organisationId);
    const group = groups.find((g) => g.sourceId === sourceId)!;
    expect(group.hasActiveObservation).toBe(true);
    expect(group.hasUnresolvedFailedAttempt).toBe(false);
  });
});
