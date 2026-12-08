import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { setupTestDb, teardownTestDb, seedTestFixture, type TestFixtureIds } from "@/test/test-db";
import { createTestMatch, createTestOrganisation, createTestGroup, createTestTeam, createTestPlayer } from "@/test/support/factories";
import { recordDeterministicExtraction, getQualitativeEvidenceLineageForPlayer } from "../qualitative-evidence-service";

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

    const groups = await getQualitativeEvidenceLineageForPlayer(player!.id, fixture.organisationId);
    const group = groups.find((g) => g.sourceId === sourceId);
    expect(group).toBeDefined();
    expect(group!.observations).toHaveLength(1);
    expect(group!.observations[0]!.isActive).toBe(true);
    expect(group!.observations[0]!.supersededAt).toBeNull();
    expect(group!.hasActiveObservation).toBe(true);
    expect(group!.hasUnresolvedFailedAttempt).toBe(false);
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

    const groups = await getQualitativeEvidenceLineageForPlayer(player!.id, fixture.organisationId);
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

    const groups = await getQualitativeEvidenceLineageForPlayer(player!.id, fixture.organisationId);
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

    const groups = await getQualitativeEvidenceLineageForPlayer(player!.id, fixture.organisationId);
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

    const groups = await getQualitativeEvidenceLineageForPlayer(player!.id, fixture.organisationId);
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

    const groups = await getQualitativeEvidenceLineageForPlayer(player!.id, fixture.organisationId);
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

    const groups = await getQualitativeEvidenceLineageForPlayer(player!.id, fixture.organisationId);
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
    const crossOrgGroups = await getQualitativeEvidenceLineageForPlayer(player!.id, otherOrg.id);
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

    const groups = await getQualitativeEvidenceLineageForPlayer(player!.id, fixture.organisationId);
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

    const groupsForA = await getQualitativeEvidenceLineageForPlayer(playerA!.id, fixture.organisationId);
    const groupsForB = await getQualitativeEvidenceLineageForPlayer(playerB!.id, fixture.organisationId);
    expect(groupsForA.some((g) => g.observations.some((o) => o.statement === "Linked up well on the overlap."))).toBe(true);
    expect(groupsForB.some((g) => g.observations.some((o) => o.statement === "Linked up well on the overlap."))).toBe(true);
  });

  it("returns no groups for a player with no recorded evidence", async () => {
    const group = await createTestGroup(testDb, fixture.organisationId);
    const soloTeam = await createTestTeam(testDb, fixture.organisationId, group.id);
    const freshPlayer = await createTestPlayer(testDb, fixture.organisationId, soloTeam.id, { playerCode: 9002 });

    const groups = await getQualitativeEvidenceLineageForPlayer(freshPlayer.id, fixture.organisationId);
    expect(groups).toEqual([]);
  });
});
