import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { setupTestDb, teardownTestDb, seedTestFixture, getTestDb, type TestFixtureIds } from "@/test/test-db";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({
  get db() {
    return getTestDb();
  },
}));

import { getPlayerAssistantCoachHypotheses } from "@/lib/ai/presentation/player-assistant-coach-hypotheses";
import { generateAiProviderConnectionId } from "@/lib/ai/connection-id";

let testDb: PrismaClient;
let fixtureIds: TestFixtureIds;

async function enableAssistantCoach(organisationId: string) {
  const connectionId = generateAiProviderConnectionId();
  await testDb.aiProviderConnection.create({
    data: { id: connectionId, organisationId, provider: "OPENAI", status: "READY", model: "gpt-5" },
  });
  await testDb.organisationAiSettings.create({
    data: { organisationId, enabled: true, activeConnectionId: connectionId, assistantCoachEnabled: true },
  });
}

async function createRun(playerId: string, status: "SUCCEEDED" | "SUPERSEDED" = "SUCCEEDED") {
  return testDb.assistantCoachRun.create({
    data: {
      organisationId: fixtureIds.organisationId,
      playerId,
      sourceFingerprint: `fp-${Math.random()}`,
      status,
      completedAt: new Date(),
    },
  });
}

describe("ai/presentation/player-assistant-coach-hypotheses (ADR-0155 B7 / ADR-0157 C5)", () => {
  beforeAll(async () => {
    testDb = await setupTestDb();
    fixtureIds = await seedTestFixture(testDb, { playersPerTeam: 2 });
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  beforeEach(async () => {
    await testDb.assistantCoachHypothesis.deleteMany({});
    await testDb.assistantCoachRun.deleteMany({});
    await testDb.organisationAiSettings.deleteMany({});
    await testDb.aiProviderConnection.deleteMany({});
  });

  it("returns [] when Assistant Coach is disabled for the organisation — Development/Evidence stay useful with AI off", async () => {
    const playerId = fixtureIds.players[0]!.id;
    const run = await createRun(playerId);
    await testDb.assistantCoachHypothesis.create({
      data: {
        organisationId: fixtureIds.organisationId,
        runId: run.id,
        statement: "This player may be developing into a left-sided role.",
        uncertainty: "MEDIUM",
        supportingRefs: [],
        contradictingRefs: [],
        missingEvidence: [],
        state: "ACTIVE",
      },
    });

    const result = await getPlayerAssistantCoachHypotheses(fixtureIds.organisationId, playerId);
    expect(result).toEqual([]);
  });

  /**
   * Gate G AU-A8 verification: the loader's own doc comment claims four independent gating
   * conditions all collapse to the same empty output. Each is tested as its own distinct
   * database state, not inferred from "no settings row exists at all" alone (the only disabled
   * case the original test above covers).
   */
  it("returns [] when the organisation master AI switch is off (settings row exists, enabled: false)", async () => {
    const playerId = fixtureIds.players[0]!.id;
    const connectionId = generateAiProviderConnectionId();
    await testDb.aiProviderConnection.create({
      data: { id: connectionId, organisationId: fixtureIds.organisationId, provider: "OPENAI", status: "READY", model: "gpt-5" },
    });
    await testDb.organisationAiSettings.create({
      data: { organisationId: fixtureIds.organisationId, enabled: false, activeConnectionId: connectionId, assistantCoachEnabled: true },
    });
    const run = await createRun(playerId);
    await testDb.assistantCoachHypothesis.create({
      data: {
        organisationId: fixtureIds.organisationId,
        runId: run.id,
        statement: "Hidden while the master switch is off.",
        uncertainty: "MEDIUM",
        supportingRefs: [],
        contradictingRefs: [],
        missingEvidence: [],
      },
    });

    const result = await getPlayerAssistantCoachHypotheses(fixtureIds.organisationId, playerId);
    expect(result).toEqual([]);
  });

  it("returns [] when the master switch is on but no active connection is set", async () => {
    const playerId = fixtureIds.players[0]!.id;
    await testDb.organisationAiSettings.create({
      data: { organisationId: fixtureIds.organisationId, enabled: true, activeConnectionId: null, assistantCoachEnabled: true },
    });
    const run = await createRun(playerId);
    await testDb.assistantCoachHypothesis.create({
      data: {
        organisationId: fixtureIds.organisationId,
        runId: run.id,
        statement: "Hidden while no active connection exists.",
        uncertainty: "MEDIUM",
        supportingRefs: [],
        contradictingRefs: [],
        missingEvidence: [],
      },
    });

    const result = await getPlayerAssistantCoachHypotheses(fixtureIds.organisationId, playerId);
    expect(result).toEqual([]);
  });

  it("returns [] when the Assistant Coach capability itself is disabled, even with master switch on and a ready connection", async () => {
    const playerId = fixtureIds.players[0]!.id;
    const connectionId = generateAiProviderConnectionId();
    await testDb.aiProviderConnection.create({
      data: { id: connectionId, organisationId: fixtureIds.organisationId, provider: "OPENAI", status: "READY", model: "gpt-5" },
    });
    await testDb.organisationAiSettings.create({
      data: { organisationId: fixtureIds.organisationId, enabled: true, activeConnectionId: connectionId, assistantCoachEnabled: false },
    });
    const run = await createRun(playerId);
    await testDb.assistantCoachHypothesis.create({
      data: {
        organisationId: fixtureIds.organisationId,
        runId: run.id,
        statement: "Hidden while the capability toggle itself is off.",
        uncertainty: "MEDIUM",
        supportingRefs: [],
        contradictingRefs: [],
        missingEvidence: [],
      },
    });

    const result = await getPlayerAssistantCoachHypotheses(fixtureIds.organisationId, playerId);
    expect(result).toEqual([]);
  });

  it("returns [] when the active connection exists but is not READY", async () => {
    const playerId = fixtureIds.players[0]!.id;
    const connectionId = generateAiProviderConnectionId();
    await testDb.aiProviderConnection.create({
      data: { id: connectionId, organisationId: fixtureIds.organisationId, provider: "OPENAI", status: "PENDING", model: "gpt-5" },
    });
    await testDb.organisationAiSettings.create({
      data: { organisationId: fixtureIds.organisationId, enabled: true, activeConnectionId: connectionId, assistantCoachEnabled: true },
    });
    const run = await createRun(playerId);
    await testDb.assistantCoachHypothesis.create({
      data: {
        organisationId: fixtureIds.organisationId,
        runId: run.id,
        statement: "Hidden while the connection is not yet READY.",
        uncertainty: "MEDIUM",
        supportingRefs: [],
        contradictingRefs: [],
        missingEvidence: [],
      },
    });

    const result = await getPlayerAssistantCoachHypotheses(fixtureIds.organisationId, playerId);
    expect(result).toEqual([]);
  });

  it("returns only ACTIVE hypotheses from the current SUCCEEDED run, in displayOrder", async () => {
    const playerId = fixtureIds.players[0]!.id;
    await enableAssistantCoach(fixtureIds.organisationId);
    const run = await createRun(playerId);
    await testDb.assistantCoachHypothesis.create({
      data: {
        organisationId: fixtureIds.organisationId,
        runId: run.id,
        statement: "Second hypothesis.",
        uncertainty: "LOW",
        supportingRefs: [{ kind: "DERIVED_TREND", id: "t1" }],
        contradictingRefs: [],
        missingEvidence: [],
        displayOrder: 1,
        state: "ACTIVE",
      },
    });
    await testDb.assistantCoachHypothesis.create({
      data: {
        organisationId: fixtureIds.organisationId,
        runId: run.id,
        statement: "First hypothesis.",
        uncertainty: "HIGH",
        supportingRefs: [],
        contradictingRefs: [{ kind: "QUALITATIVE_OBSERVATION", id: "o1" }],
        missingEvidence: ["More recorded minutes at this position."],
        displayOrder: 0,
        state: "ACTIVE",
      },
    });
    // A dismissed hypothesis from the same run must never reappear as a current hypothesis.
    await testDb.assistantCoachHypothesis.create({
      data: {
        organisationId: fixtureIds.organisationId,
        runId: run.id,
        statement: "Dismissed hypothesis.",
        uncertainty: "LOW",
        supportingRefs: [],
        contradictingRefs: [],
        missingEvidence: [],
        displayOrder: 2,
        state: "DISMISSED",
      },
    });

    const result = await getPlayerAssistantCoachHypotheses(fixtureIds.organisationId, playerId);
    expect(result).toHaveLength(2);
    expect(result[0]!.statement).toBe("First hypothesis.");
    expect(result[1]!.statement).toBe("Second hypothesis.");
    expect(result[0]!.missingEvidence).toEqual(["More recorded minutes at this position."]);
    expect(result[1]!.supportingRefs).toEqual([{ kind: "DERIVED_TREND", id: "t1" }]);
  });

  it("never returns hypotheses from a SUPERSEDED (stale) run, even if their own state is still ACTIVE", async () => {
    const playerId = fixtureIds.players[1]!.id;
    await enableAssistantCoach(fixtureIds.organisationId);
    const staleRun = await createRun(playerId, "SUPERSEDED");
    await testDb.assistantCoachHypothesis.create({
      data: {
        organisationId: fixtureIds.organisationId,
        runId: staleRun.id,
        statement: "Stale hypothesis from a superseded run.",
        uncertainty: "MEDIUM",
        supportingRefs: [],
        contradictingRefs: [],
        missingEvidence: [],
        state: "ACTIVE",
      },
    });

    const result = await getPlayerAssistantCoachHypotheses(fixtureIds.organisationId, playerId);
    expect(result).toEqual([]);
  });

  it("never returns a PROMOTED hypothesis as a currently-actionable one", async () => {
    const playerId = fixtureIds.players[0]!.id;
    await enableAssistantCoach(fixtureIds.organisationId);
    const run = await createRun(playerId);
    await testDb.assistantCoachHypothesis.create({
      data: {
        organisationId: fixtureIds.organisationId,
        runId: run.id,
        statement: "Already promoted hypothesis.",
        uncertainty: "LOW",
        supportingRefs: [],
        contradictingRefs: [],
        missingEvidence: [],
        state: "PROMOTED",
        promotedAt: new Date(),
        promotedBy: "coach@example.com",
      },
    });

    const result = await getPlayerAssistantCoachHypotheses(fixtureIds.organisationId, playerId);
    expect(result).toEqual([]);
  });

  it("never discloses a hypothesis belonging to a different organisation, even for the same player id", async () => {
    const playerId = fixtureIds.players[0]!.id;
    await enableAssistantCoach(fixtureIds.organisationId);

    const otherOrg = await testDb.organisation.create({ data: { name: "Other Org", slug: `other-org-${Date.now()}` } });
    const otherConnectionId = generateAiProviderConnectionId();
    await testDb.aiProviderConnection.create({
      data: { id: otherConnectionId, organisationId: otherOrg.id, provider: "OPENAI", status: "READY", model: "gpt-5" },
    });
    await testDb.organisationAiSettings.create({
      data: { organisationId: otherOrg.id, enabled: true, activeConnectionId: otherConnectionId, assistantCoachEnabled: true },
    });
    const otherRun = await testDb.assistantCoachRun.create({
      data: { organisationId: otherOrg.id, playerId, sourceFingerprint: "fp-other-org", status: "SUCCEEDED", completedAt: new Date() },
    });
    await testDb.assistantCoachHypothesis.create({
      data: {
        organisationId: otherOrg.id,
        runId: otherRun.id,
        statement: "A hypothesis recorded under a completely different organisation.",
        uncertainty: "LOW",
        supportingRefs: [],
        contradictingRefs: [],
        missingEvidence: [],
      },
    });

    const result = await getPlayerAssistantCoachHypotheses(fixtureIds.organisationId, playerId);
    expect(result).toEqual([]);
  });

  it("never returns another player's hypotheses for this player, within the same organisation", async () => {
    const playerId = fixtureIds.players[0]!.id;
    const otherPlayerId = fixtureIds.players[1]!.id;
    await enableAssistantCoach(fixtureIds.organisationId);
    const otherPlayerRun = await createRun(otherPlayerId);
    await testDb.assistantCoachHypothesis.create({
      data: {
        organisationId: fixtureIds.organisationId,
        runId: otherPlayerRun.id,
        statement: "A hypothesis that belongs to a different player entirely.",
        uncertainty: "LOW",
        supportingRefs: [],
        contradictingRefs: [],
        missingEvidence: [],
      },
    });

    const result = await getPlayerAssistantCoachHypotheses(fixtureIds.organisationId, playerId);
    expect(result).toEqual([]);
  });
});
