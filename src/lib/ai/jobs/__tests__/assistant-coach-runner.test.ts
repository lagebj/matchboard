import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { generateKeyPair, exportPKCS8 } from "jose";

vi.mock("server-only", () => ({}));

import { setupTestDb, teardownTestDb, seedTestFixture } from "@/test/test-db";

let testDb: PrismaClient;

vi.mock("@/lib/db", () => ({
  get db() {
    return testDb;
  },
}));

import { FakeProviderAdapter } from "@/lib/ai/providers/fake-provider-adapter";

let fakeAdapter: FakeProviderAdapter;

vi.mock("@/lib/ai/providers/provider-adapter-registry", () => ({
  getProviderAdapter: () => fakeAdapter,
}));

import { FakeMatchboardSecurityTransport } from "@/lib/ai/security-client/fake-transport";
import { setMatchboardSecurityTransport, resetMatchboardSecurityTransport } from "@/lib/ai/security-client/transport-factory";
import { registerAiCapabilityHandler, resetAiCapabilityHandlers, type AiCapabilityContext } from "@/lib/ai/jobs/capability-handler";
import { enqueueAiJob } from "@/lib/ai/jobs/enqueue";
import { processAiJobsBatch } from "@/lib/ai/jobs/runner";
import { generateAiProviderConnectionId } from "@/lib/ai/connection-id";
import { ASSISTANT_COACH_CONTRACT_VERSION } from "@/lib/ai/contracts";
import { assistantCoachCapabilityHandler } from "@/lib/ai/context/assistant-coach";
import { persistMatchContextPack } from "@/lib/development-context/persist-match-context";
import { rebuildActualTimeline } from "@/lib/evidence/actual-timeline";
import { buildLeagueMatchRef } from "@/lib/evidence/adapters/league-evidence-adapter";

/**
 * ADR-0155 step B7: the Assistant Coach runner branch, using the same fake-adapter/fake-transport
 * integration pattern runner.test.ts already uses for every other capability -- a registered
 * fake handler (not the real context builder, which has its own test) exercises only the
 * runner's own claim/provider-call/validate/persist branch.
 */

const AI_ENV_KEYS = ["AI_CREDENTIAL_ACCESS_SIGNING_PRIVATE_KEY_B64"] as const;
const originalEnv: Record<string, string | undefined> = {};

beforeAll(async () => {
  testDb = await setupTestDb();
  const { privateKey } = await generateKeyPair("EdDSA", { crv: "Ed25519", extractable: true });
  const keyB64 = Buffer.from(await exportPKCS8(privateKey), "utf8").toString("base64");
  for (const key of AI_ENV_KEYS) originalEnv[key] = process.env[key];
  process.env.AI_CREDENTIAL_ACCESS_SIGNING_PRIVATE_KEY_B64 = keyB64;
});

afterAll(async () => {
  for (const key of AI_ENV_KEYS) {
    if (originalEnv[key] !== undefined) process.env[key] = originalEnv[key];
    else delete process.env[key];
  }
  await teardownTestDb();
});

let organisationId: string;
let connectionId: string;
let fakeTransport: FakeMatchboardSecurityTransport;

const CONTEXT: AiCapabilityContext = {
  normalizedContext: { schemaVersion: "1.0", player: { id: "P01", displayName: "Test Player" } },
  instructions: "Build hypotheses about this player.",
  refMap: new Map([["P01", { subjectType: "PLAYER", entityId: "real-player-id-1" }]]),
  evidenceRefs: new Set(["DERIVED_MEASUREMENT\u0000meas-1"]),
};

function validHypothesesRaw() {
  return {
    schemaVersion: ASSISTANT_COACH_CONTRACT_VERSION,
    hypotheses: [
      {
        statement: "Role-adjusted actions increased across the latest eligible window.",
        uncertainty: "MEDIUM",
        supportingRefs: [{ kind: "DERIVED_MEASUREMENT", id: "meas-1" }],
        contradictingRefs: [],
        missingEvidence: ["More recent matches would reduce uncertainty."],
      },
    ],
  };
}

beforeEach(async () => {
  const org = await testDb.organisation.create({ data: { name: "Org", slug: `org-${Date.now()}-${Math.random()}` } });
  organisationId = org.id;

  connectionId = generateAiProviderConnectionId();
  await testDb.aiProviderConnection.create({
    data: { id: connectionId, organisationId, provider: "OPENAI", status: "READY", model: "gpt-5" },
  });
  await testDb.organisationAiSettings.create({
    data: { organisationId, enabled: true, activeConnectionId: connectionId, assistantCoachEnabled: true },
  });

  fakeAdapter = new FakeProviderAdapter({ id: "openai", label: "OpenAI" });
  fakeAdapter.setNextExecuteResponse(validHypothesesRaw());

  fakeTransport = new FakeMatchboardSecurityTransport();
  fakeTransport.seedCredential(connectionId, "sk-test-credential");
  setMatchboardSecurityTransport(fakeTransport);

  resetAiCapabilityHandlers();
  registerAiCapabilityHandler({ capability: "ASSISTANT_COACH", buildContext: async () => CONTEXT });
});

afterEach(() => {
  resetMatchboardSecurityTransport();
  resetAiCapabilityHandlers();
});

async function enqueueAndClaim(scopeId = "player-1", fingerprint = "fp-1") {
  await enqueueAiJob({ organisationId, capability: "ASSISTANT_COACH", scopeType: "PLAYER", scopeId, sourceFingerprint: fingerprint });
}

describe("ai/jobs/runner: Assistant Coach branch", () => {
  it("processes a claimed job end to end: calls the provider with the hypothesis schema, validates, persists the run and hypothesis, marks the job SUCCEEDED", async () => {
    await enqueueAndClaim();

    const summary = await processAiJobsBatch();
    expect(summary).toMatchObject({ claimed: 1, succeeded: 1, failed: 0, retried: 0 });

    const job = await testDb.aiAdvisorJob.findFirst({ where: { organisationId } });
    expect(job?.status).toBe("SUCCEEDED");

    expect(fakeAdapter.executeReviewCalls).toHaveLength(1);
    expect(fakeAdapter.executeReviewCalls[0].responseSchema).toBeDefined();
    expect(fakeAdapter.executeReviewCalls[0].responseSchema).not.toBe(undefined);

    const run = await testDb.assistantCoachRun.findFirst({ where: { organisationId } });
    expect(run).toMatchObject({
      status: "SUCCEEDED",
      playerId: "player-1",
      provider: "OPENAI",
      model: "gpt-5",
      schemaVersion: ASSISTANT_COACH_CONTRACT_VERSION,
      providerConnectionId: connectionId,
    });

    const hypothesis = await testDb.assistantCoachHypothesis.findFirst({ where: { organisationId } });
    expect(hypothesis).toMatchObject({
      statement: "Role-adjusted actions increased across the latest eligible window.",
      uncertainty: "MEDIUM",
      state: "ACTIVE",
    });
    expect(hypothesis?.supportingRefs).toEqual([{ kind: "DERIVED_MEASUREMENT", id: "meas-1" }]);
  });

  it("supersedes the previous run rather than duplicating it on a later successful re-run", async () => {
    await enqueueAndClaim("player-1", "fp-1");
    await processAiJobsBatch();
    const firstRun = await testDb.assistantCoachRun.findFirst({ where: { organisationId } });

    // The runner always recomputes the fingerprint from the context it builds right now (never
    // the job's own stored fingerprint) -- so a genuinely different re-run needs the underlying
    // context to actually differ, exactly like new match data changing between runs would.
    resetAiCapabilityHandlers();
    registerAiCapabilityHandler({
      capability: "ASSISTANT_COACH",
      buildContext: async () => ({ ...CONTEXT, normalizedContext: { ...(CONTEXT.normalizedContext as object), changed: true } }),
    });
    fakeAdapter.setNextExecuteResponse(validHypothesesRaw());
    await enqueueAndClaim("player-1", "fp-2");
    await processAiJobsBatch();

    const runs = await testDb.assistantCoachRun.findMany({ where: { organisationId }, orderBy: { createdAt: "asc" } });
    expect(runs).toHaveLength(2);
    expect(runs[0]!.id).toBe(firstRun!.id);
    expect(runs[0]!.status).toBe("SUPERSEDED");
    expect(runs[1]!.status).toBe("SUCCEEDED");
  });

  it("fails the job (never retries) when the response cites an evidence ref the context never produced", async () => {
    fakeAdapter.setNextExecuteResponse({
      schemaVersion: ASSISTANT_COACH_CONTRACT_VERSION,
      hypotheses: [
        {
          statement: "Invented claim.",
          uncertainty: "HIGH",
          supportingRefs: [{ kind: "DERIVED_MEASUREMENT", id: "never-issued" }],
          contradictingRefs: [],
          missingEvidence: [],
        },
      ],
    });
    await enqueueAndClaim();

    const summary = await processAiJobsBatch();
    expect(summary).toMatchObject({ claimed: 1, succeeded: 0, failed: 1, retried: 0 });

    const job = await testDb.aiAdvisorJob.findFirst({ where: { organisationId } });
    expect(job).toMatchObject({ status: "FAILED", lastErrorCode: "PROVIDER_OUTPUT_INVALID" });
    expect(await testDb.assistantCoachRun.findFirst({ where: { organisationId } })).toBeNull();
  });

  it("fails the job when the response fails schema validation (e.g. an unknown uncertainty value)", async () => {
    fakeAdapter.setNextExecuteResponse({ schemaVersion: ASSISTANT_COACH_CONTRACT_VERSION, hypotheses: [{ statement: "x", uncertainty: "VERY_HIGH" }] });
    await enqueueAndClaim();

    const summary = await processAiJobsBatch();
    expect(summary).toMatchObject({ failed: 1 });
    const job = await testDb.aiAdvisorJob.findFirst({ where: { organisationId } });
    expect(job?.lastErrorCode).toBe("PROVIDER_OUTPUT_INVALID");
  });

  it("never persists into AiAdvisorReview/AiAdvisorInsight -- the shared contract stays untouched by this capability", async () => {
    await enqueueAndClaim();
    await processAiJobsBatch();

    expect(await testDb.aiAdvisorReview.findFirst({ where: { organisationId } })).toBeNull();
    expect(await testDb.aiAdvisorInsight.findFirst({ where: { organisationId } })).toBeNull();
  });

  // Gate G AU-D6a verification round: D03-SPARSE/D06-SPARSE require a schema-valid, zero-
  // hypothesis response to be a legitimate SUCCEEDED outcome, never a fabricated hypothesis;
  // D03-DECISION-FLOW requires multiple hypotheses to preserve independent identity and order;
  // D06-CONTRADICTION requires a contradicting-only citation to validate the same way a
  // supporting one does; and the acceptance matrix's "Failed generation -> No false successful
  // hypothesis" row was previously only exercised generically by runner.test.ts's shared-path
  // tests, never for this capability's own branch specifically.
  describe("AU-D6a: zero-hypothesis, multi-hypothesis, and provider-failure persistence", () => {
    it("accepts and persists a successful response with zero hypotheses -- never a fabricated one", async () => {
      fakeAdapter.setNextExecuteResponse({ schemaVersion: ASSISTANT_COACH_CONTRACT_VERSION, hypotheses: [] });
      await enqueueAndClaim();

      const summary = await processAiJobsBatch();
      expect(summary).toMatchObject({ claimed: 1, succeeded: 1, failed: 0 });

      const run = await testDb.assistantCoachRun.findFirst({ where: { organisationId } });
      expect(run?.status).toBe("SUCCEEDED");
      expect(await testDb.assistantCoachHypothesis.count({ where: { runId: run!.id } })).toBe(0);

      const job = await testDb.aiAdvisorJob.findFirst({ where: { organisationId } });
      expect(job?.status).toBe("SUCCEEDED");
    });

    it("preserves multiple hypotheses' independent identity and stable display order", async () => {
      fakeAdapter.setNextExecuteResponse({
        schemaVersion: ASSISTANT_COACH_CONTRACT_VERSION,
        hypotheses: [
          { statement: "First hypothesis.", uncertainty: "LOW", supportingRefs: [{ kind: "DERIVED_MEASUREMENT", id: "meas-1" }], contradictingRefs: [], missingEvidence: [] },
          { statement: "Second hypothesis.", uncertainty: "MEDIUM", supportingRefs: [], contradictingRefs: [{ kind: "DERIVED_MEASUREMENT", id: "meas-1" }], missingEvidence: ["More data."] },
          { statement: "Third hypothesis.", uncertainty: "HIGH", supportingRefs: [{ kind: "DERIVED_MEASUREMENT", id: "meas-1" }], contradictingRefs: [{ kind: "DERIVED_MEASUREMENT", id: "meas-1" }], missingEvidence: [] },
        ],
      });
      await enqueueAndClaim();
      await processAiJobsBatch();

      const run = await testDb.assistantCoachRun.findFirst({ where: { organisationId } });
      const hypotheses = await testDb.assistantCoachHypothesis.findMany({ where: { runId: run!.id }, orderBy: { displayOrder: "asc" } });
      expect(hypotheses).toHaveLength(3);
      expect(hypotheses.map((h) => h.displayOrder)).toEqual([0, 1, 2]);
      expect(hypotheses.map((h) => h.statement)).toEqual(["First hypothesis.", "Second hypothesis.", "Third hypothesis."]);
      expect(hypotheses.map((h) => h.uncertainty)).toEqual(["LOW", "MEDIUM", "HIGH"]);
      // Each row keeps its own independent state -- acting on one must never touch another's.
      await testDb.assistantCoachHypothesis.update({ where: { id: hypotheses[1]!.id }, data: { state: "DISMISSED" } });
      const reread = await testDb.assistantCoachHypothesis.findMany({ where: { runId: run!.id }, orderBy: { displayOrder: "asc" } });
      expect(reread.map((h) => h.state)).toEqual(["ACTIVE", "DISMISSED", "ACTIVE"]);
    });

    // Gate G AU-D6a remediation: renamed from "...cites only contradictingRefs, with no
    // supportingRefs" and re-scoped. The original name and the statement text below ("the two
    // most recent coach observations disagree") implied this test establishes genuine cross-
    // source contradiction behavior -- it does not: it cites one single, generic, fixture-fake
    // `DERIVED_MEASUREMENT` ref, never two actual disagreeing sources. What it genuinely proves,
    // precisely: the runner's schema/reference validation accepts and persists a hypothesis whose
    // `supportingRefs` array is empty while `contradictingRefs` is not -- i.e. contradicting-only
    // citation shapes are validated the same way supporting ones are, with no special-casing that
    // would silently drop or reject them. A real, source-grounded, two-real-record contradiction
    // test is added separately below ("D06-CONTRADICTION: genuinely disagreeing real sources").
    it("validates and persists a contradicting-only citation shape (empty supportingRefs, non-empty contradictingRefs) the same way a supporting one is validated", async () => {
      fakeAdapter.setNextExecuteResponse({
        schemaVersion: ASSISTANT_COACH_CONTRACT_VERSION,
        hypotheses: [
          {
            statement: "A cited measurement is referenced only as contradicting evidence, with no supporting citation at all.",
            uncertainty: "HIGH",
            supportingRefs: [],
            contradictingRefs: [{ kind: "DERIVED_MEASUREMENT", id: "meas-1" }],
            missingEvidence: ["A resolving third observation."],
          },
        ],
      });
      await enqueueAndClaim();

      const summary = await processAiJobsBatch();
      expect(summary).toMatchObject({ succeeded: 1, failed: 0 });

      const hypothesis = await testDb.assistantCoachHypothesis.findFirst({ where: { organisationId } });
      expect(hypothesis?.supportingRefs).toEqual([]);
      expect(hypothesis?.contradictingRefs).toEqual([{ kind: "DERIVED_MEASUREMENT", id: "meas-1" }]);
    });

    it("does not create a run row at all when the provider call itself fails", async () => {
      fakeAdapter.forceNextExecuteFailure("PROVIDER_RATE_LIMITED");
      await enqueueAndClaim();

      const summary = await processAiJobsBatch();
      expect(summary).toMatchObject({ claimed: 1, succeeded: 0, retried: 1 });

      expect(await testDb.assistantCoachRun.findFirst({ where: { organisationId } })).toBeNull();
      const job = await testDb.aiAdvisorJob.findFirst({ where: { organisationId } });
      expect(job).toMatchObject({ status: "QUEUED", lastErrorCode: "PROVIDER_RATE_LIMITED" });
    });
  });

  // Gate G AU-D6a remediation: the tests above all register a fixed, hand-built fake
  // `AiCapabilityContext` (the `CONTEXT` constant) as the capability handler, so they never
  // exercised the REAL `buildAssistantCoachContext()` -- meaning none of them could have caught
  // the unstable-`generatedAt`-fingerprint defect an independent review found. This block
  // registers the real, unmodified handler against a real, database-backed player fixture
  // instead, to prove the runner's own "reuse a completed run for unchanged evidence, never
  // re-call the provider" contract actually holds end to end.
  describe("AU-D6a: real-context fingerprint reuse through the runner", () => {
    it("reuses a completed run and makes no redundant provider call for unchanged real evidence, then generates a new one once evidence changes", async () => {
      const fixture = await seedTestFixture(testDb, {
        createOrganisation: true,
        teams: [{ name: "AU-D6a Runner Fingerprint Reuse" }],
        playersPerTeam: 1,
        rotationPaths: [],
      });
      const realPlayerId = fixture.players[0]!.id;
      const realOrganisationId = fixture.organisationId;
      const matchId = Object.values(fixture.matches)[0]!;

      const realConnectionId = generateAiProviderConnectionId();
      await testDb.aiProviderConnection.create({
        data: { id: realConnectionId, organisationId: realOrganisationId, provider: "OPENAI", status: "READY", model: "gpt-5" },
      });
      await testDb.organisationAiSettings.create({
        data: { organisationId: realOrganisationId, enabled: true, activeConnectionId: realConnectionId, assistantCoachEnabled: true },
      });
      fakeTransport.seedCredential(realConnectionId, "sk-test-credential-real-context");

      await testDb.derivedMeasurement.create({
        data: {
          organisationId: realOrganisationId,
          matchId,
          playerId: realPlayerId,
          metricKey: "role_seconds",
          metricVersion: 1,
          scopeType: "MATCH",
          scopeKey: matchId,
          value: 600,
          unit: "seconds",
          coverage: "COMPLETE",
          eligible: true,
          missingInputs: [],
          warnings: [],
          dimensions: { position: "CM" },
          sourceRefs: [],
          inputRevision: "fixture-real-context-reuse-1",
        },
      });

      resetAiCapabilityHandlers();
      registerAiCapabilityHandler(assistantCoachCapabilityHandler);
      // A zero-hypothesis response, deliberately: the real context's own evidenceRefs use real
      // cuids this test does not predict, so a response citing any specific ref would fail the
      // runner's real semantic validation. This test is about reuse/invalidation, not hypothesis
      // content.
      fakeAdapter.setNextExecuteResponse({ schemaVersion: ASSISTANT_COACH_CONTRACT_VERSION, hypotheses: [] });

      await enqueueAiJob({
        organisationId: realOrganisationId,
        capability: "ASSISTANT_COACH",
        scopeType: "PLAYER",
        scopeId: realPlayerId,
        sourceFingerprint: "irrelevant-enqueue-time-fingerprint-1",
      });
      await processAiJobsBatch();
      expect(fakeAdapter.executeReviewCalls).toHaveLength(1);
      expect(await testDb.assistantCoachRun.count({ where: { organisationId: realOrganisationId, status: "SUCCEEDED" } })).toBe(1);

      // Trigger a second review for the identical, unchanged evidence. The enqueue-time
      // fingerprint is deliberately a different placeholder -- the runner always recomputes its
      // own fingerprint from the real context at run time (runner.ts's `currentFingerprint`), so
      // only that recomputation's own stability determines reuse, never the enqueued value.
      await enqueueAiJob({
        organisationId: realOrganisationId,
        capability: "ASSISTANT_COACH",
        scopeType: "PLAYER",
        scopeId: realPlayerId,
        sourceFingerprint: "irrelevant-enqueue-time-fingerprint-2",
      });
      await processAiJobsBatch();
      expect(fakeAdapter.executeReviewCalls).toHaveLength(1); // still 1 -- no redundant provider call.
      expect(await testDb.assistantCoachRun.count({ where: { organisationId: realOrganisationId } })).toBe(1); // still 1 run row total.

      const jobs = await testDb.aiAdvisorJob.findMany({ where: { organisationId: realOrganisationId } });
      expect(jobs.every((j) => j.status === "SUCCEEDED")).toBe(true);

      // Now change relevant evidence for real and confirm a genuinely new review is generated.
      const secondMatch = await testDb.match.create({
        data: {
          matchRoundId: fixture.matchRoundId,
          teamId: fixture.players[0]!.coreTeamId!,
          opponent: "AU-D6a Runner Fingerprint Reuse Opponent",
          startsAt: new Date(2026, 2, 2),
          homeAway: "HOME",
          squadSize: 11,
          matchType: "LEAGUE",
          gameFormat: "ELEVEN_A_SIDE",
          organisationId: realOrganisationId,
        },
      });
      await testDb.derivedMeasurement.create({
        data: {
          organisationId: realOrganisationId,
          matchId: secondMatch.id,
          playerId: realPlayerId,
          metricKey: "role_seconds",
          metricVersion: 1,
          scopeType: "MATCH",
          scopeKey: secondMatch.id,
          value: 900,
          unit: "seconds",
          coverage: "COMPLETE",
          eligible: true,
          missingInputs: [],
          warnings: [],
          dimensions: { position: "CM" },
          sourceRefs: [],
          inputRevision: "fixture-real-context-reuse-2",
        },
      });
      fakeAdapter.setNextExecuteResponse({ schemaVersion: ASSISTANT_COACH_CONTRACT_VERSION, hypotheses: [] });
      await enqueueAiJob({
        organisationId: realOrganisationId,
        capability: "ASSISTANT_COACH",
        scopeType: "PLAYER",
        scopeId: realPlayerId,
        sourceFingerprint: "irrelevant-enqueue-time-fingerprint-3",
      });
      await processAiJobsBatch();

      expect(fakeAdapter.executeReviewCalls).toHaveLength(2); // a genuine new call for changed evidence.
      const runs = await testDb.assistantCoachRun.findMany({ where: { organisationId: realOrganisationId }, orderBy: { createdAt: "asc" } });
      expect(runs).toHaveLength(2);
      expect(runs[0]!.status).toBe("SUPERSEDED");
      expect(runs[1]!.status).toBe("SUCCEEDED");
    });
  });

  // Gate G AU-D6a remediation: a genuinely source-grounded D06-CONTRADICTION test, using the real
  // `buildAssistantCoachContext()` against two real, seeded, genuinely disagreeing records -- not
  // the fixture-fake single ref the earlier "contradicting-only citation shape" test above uses.
  describe("D06-CONTRADICTION: genuinely disagreeing real sources", () => {
    it("carries and preserves a model-identified contradiction between a real, earlier coach assessment and a real, later qualitative observation about the identical substantive claim", async () => {
      const fixture = await seedTestFixture(testDb, {
        createOrganisation: true,
        teams: [{ name: "AU-D6a D06 Contradiction" }],
        playersPerTeam: 1,
        rotationPaths: [],
      });
      const realPlayerId = fixture.players[0]!.id;
      const realOrganisationId = fixture.organisationId;
      const teamId = Object.values(fixture.teams)[0]!;

      const realConnectionId = generateAiProviderConnectionId();
      await testDb.aiProviderConnection.create({
        data: { id: realConnectionId, organisationId: realOrganisationId, provider: "OPENAI", status: "READY", model: "gpt-5" },
      });
      await testDb.organisationAiSettings.create({
        data: { organisationId: realOrganisationId, enabled: true, activeConnectionId: realConnectionId, assistantCoachEnabled: true },
      });
      fakeTransport.seedCredential(realConnectionId, "sk-test-credential-contradiction");

      // Source 1 (earlier): a real coach assessment -- an active DevelopmentThread stating the
      // player reads defensive transitions well.
      const assessmentThread = await testDb.developmentThread.create({
        data: {
          organisationId: realOrganisationId,
          playerId: realPlayerId,
          focus: "Reads defensive transitions consistently",
          status: "ACTIVE",
          startedAt: new Date("2026-09-20T00:00:00Z"),
        },
      });

      // Source 2 (later): a real, successfully-extracted qualitative observation describing
      // repeated difficulty with the identical substantive claim (defensive-transition
      // recognition) -- a genuine disagreement about the same subject, not a strawman built from
      // two compatible statements.
      const extractionRun = await testDb.qualitativeEvidenceExtractionRun.create({
        data: {
          organisationId: realOrganisationId,
          sourceType: "TEAM_REFLECTION_NOTE",
          sourceId: "au-d6a-d06-contradiction-source",
          sourceFingerprint: "au-d6a-d06-contradiction-fp",
          derivationMethod: "DETERMINISTIC",
          status: "SUCCEEDED",
        },
      });
      const observation = await testDb.qualitativeEvidenceObservation.create({
        data: {
          organisationId: realOrganisationId,
          extractionRunId: extractionRun.id,
          teamId,
          playerId: realPlayerId,
          scope: "PLAYER",
          phase: "DEFENSIVE_TRANSITION",
          polarity: "PROBLEM",
          statement: "Repeated difficulty recognizing defensive-transition situations across the last three matches.",
          createdAt: new Date("2026-10-11T00:00:00Z"),
        },
      });

      // Confirm both sources are present and individually referenceable in the real context
      // before even involving the runner.
      resetAiCapabilityHandlers();
      registerAiCapabilityHandler(assistantCoachCapabilityHandler);
      const context = await assistantCoachCapabilityHandler.buildContext({ organisationId: realOrganisationId, scopeId: realPlayerId });
      expect(context).not.toBeNull();
      expect(context!.evidenceRefs.has(`HUMAN_ASSESSMENT\u0000${assessmentThread.id}`)).toBe(true);
      expect(context!.evidenceRefs.has(`QUALITATIVE_OBSERVATION\u0000${observation.id}`)).toBe(true);

      fakeAdapter.setNextExecuteResponse({
        schemaVersion: ASSISTANT_COACH_CONTRACT_VERSION,
        hypotheses: [
          {
            statement:
              "A recent observation reports repeated difficulty with defensive-transition recognition, which disagrees with the earlier coach assessment that the player reads these transitions consistently.",
            uncertainty: "HIGH",
            supportingRefs: [{ kind: "QUALITATIVE_OBSERVATION", id: observation.id }],
            contradictingRefs: [{ kind: "HUMAN_ASSESSMENT", id: assessmentThread.id }],
            missingEvidence: ["A third, more recent observation to resolve the disagreement."],
          },
        ],
      });

      await enqueueAiJob({
        organisationId: realOrganisationId,
        capability: "ASSISTANT_COACH",
        scopeType: "PLAYER",
        scopeId: realPlayerId,
        sourceFingerprint: "irrelevant-enqueue-time-fingerprint",
      });
      const summary = await processAiJobsBatch();
      expect(summary).toMatchObject({ succeeded: 1, failed: 0 });

      const hypothesis = await testDb.assistantCoachHypothesis.findFirst({ where: { organisationId: realOrganisationId } });
      expect(hypothesis).not.toBeNull();
      expect(hypothesis!.supportingRefs).toEqual([{ kind: "QUALITATIVE_OBSERVATION", id: observation.id }]);
      expect(hypothesis!.contradictingRefs).toEqual([{ kind: "HUMAN_ASSESSMENT", id: assessmentThread.id }]);
      expect(hypothesis!.uncertainty).toBe("HIGH");

      // Both real sources remain independently inspectable afterward -- neither write overwrote
      // or altered the other; this is carrying/preserving a contradiction, never resolving it.
      const reloadedThread = await testDb.developmentThread.findUnique({ where: { id: assessmentThread.id } });
      const reloadedObservation = await testDb.qualitativeEvidenceObservation.findUnique({ where: { id: observation.id } });
      expect(reloadedThread?.focus).toBe("Reads defensive transitions consistently");
      expect(reloadedObservation?.statement).toBe("Repeated difficulty recognizing defensive-transition situations across the last three matches.");
      expect(reloadedThread!.startedAt.getTime()).toBeLessThan(reloadedObservation!.createdAt.getTime());

      // Precision, per this unit's own instruction: this proves carrying/preserving a model-
      // identified contradiction between two real sources. It does not, and this test does not
      // claim to, prove that Matchboard automatically detects contradictions -- nothing in the
      // context builder or the runner's validation computed that these two statements disagree;
      // the fake provider response above was handed the disagreement as a fixed input, exactly as
      // a real provider's own interpretation would be: an untrusted claim the runner only checks
      // for reference validity, never for semantic correctness (see assistant-coach.ts/runner.ts
      // and GATE_G_STATUS.md's AU-D6a §7/§8).
    });
  });

  // Gate G AU-D6a second remediation round (2026-12-10): the "real-context fingerprint reuse"
  // test above directly seeds `DerivedMeasurement` rows -- it never exercises the real
  // recomputation lifecycle (`persistMatchContextPack`) that can itself churn row identity. This
  // test closes that gap: it drives a real League match through the real lineup ->
  // `rebuildActualTimeline` -> `persistMatchContextPack` pipeline, then through the real runner,
  // confirming reuse survives an actual idempotent replay (not just a second read of untouched
  // rows) and that a genuinely new match's worth of evidence still correctly invalidates it.
  describe("[Test H, AU-D6a second remediation] Assistant Coach run reuse survives a real recomputation replay", () => {
    async function buildLeagueLineup(db: PrismaClient, orgId: string, matchId: string, teamId: string, playerIds: string[]) {
      const formation = await db.formation.create({
        data: { name: "AU-D6a Runner Lifecycle Formation", gameFormat: "ELEVEN_A_SIDE", organisationId: orgId },
      });
      const slots = [];
      for (let i = 0; i < playerIds.length; i++) {
        const slot = await db.formationSlot.create({
          data: {
            formationId: formation.id,
            gridX: i,
            gridY: 0,
            label: `Slot ${i}`,
            shortLabel: `S${i}`,
            roleType: i === 0 ? "GOALKEEPER" : "DEFENDER",
            organisationId: orgId,
          },
        });
        slots.push(slot);
      }
      const lineup = await db.matchLineup.create({
        data: { matchId, teamId, formationId: formation.id, status: "CONFIRMED", organisationId: orgId },
      });
      for (let i = 0; i < playerIds.length; i++) {
        await db.matchLineupAssignment.create({
          data: { matchLineupId: lineup.id, slotId: slots[i]!.id, playerId: playerIds[i]!, organisationId: orgId },
        });
      }
    }

    it("makes no redundant provider call across a real idempotent replay, and a genuinely new match's evidence still triggers a real new review", async () => {
      const fixture = await seedTestFixture(testDb, {
        createOrganisation: true,
        teams: [{ name: "AU-D6a Runner Lifecycle Team" }],
        playersPerTeam: 3,
        rotationPaths: [],
      });
      const realOrganisationId = fixture.organisationId;
      const teamId = Object.values(fixture.teams)[0]!;
      const subjectPlayerId = fixture.players[0]!.id;

      const realConnectionId = generateAiProviderConnectionId();
      await testDb.aiProviderConnection.create({
        data: { id: realConnectionId, organisationId: realOrganisationId, provider: "OPENAI", status: "READY", model: "gpt-5" },
      });
      await testDb.organisationAiSettings.create({
        data: { organisationId: realOrganisationId, enabled: true, activeConnectionId: realConnectionId, assistantCoachEnabled: true },
      });
      fakeTransport.seedCredential(realConnectionId, "sk-test-credential-lifecycle");

      const firstMatch = await testDb.match.create({
        data: {
          matchRoundId: fixture.matchRoundId,
          teamId,
          opponent: "AU-D6a Runner Lifecycle Opponent 1",
          startsAt: new Date("2026-04-01T10:00:00Z"),
          homeAway: "HOME",
          matchType: "LEAGUE",
          gameFormat: "ELEVEN_A_SIDE",
          matchDurationMinutes: 50,
          organisationId: realOrganisationId,
        },
      });
      await buildLeagueLineup(
        testDb,
        realOrganisationId,
        firstMatch.id,
        teamId,
        fixture.players.map((p) => p.id),
      );
      await rebuildActualTimeline(firstMatch.id);
      const firstRef = await buildLeagueMatchRef(firstMatch.id);
      await persistMatchContextPack(firstRef);

      resetAiCapabilityHandlers();
      registerAiCapabilityHandler(assistantCoachCapabilityHandler);
      fakeAdapter.setNextExecuteResponse({ schemaVersion: ASSISTANT_COACH_CONTRACT_VERSION, hypotheses: [] });

      await enqueueAiJob({
        organisationId: realOrganisationId,
        capability: "ASSISTANT_COACH",
        scopeType: "PLAYER",
        scopeId: subjectPlayerId,
        sourceFingerprint: "irrelevant-enqueue-time-fingerprint-1",
      });
      await processAiJobsBatch();
      expect(fakeAdapter.executeReviewCalls).toHaveLength(1);
      expect(await testDb.assistantCoachRun.count({ where: { organisationId: realOrganisationId, status: "SUCCEEDED" } })).toBe(1);

      // The real idempotent replay -- exactly what "Rebuild Evidence"/REPLAY does against
      // completely unchanged underlying lineup/interval data for this same match.
      await persistMatchContextPack(firstRef);

      await enqueueAiJob({
        organisationId: realOrganisationId,
        capability: "ASSISTANT_COACH",
        scopeType: "PLAYER",
        scopeId: subjectPlayerId,
        sourceFingerprint: "irrelevant-enqueue-time-fingerprint-2",
      });
      await processAiJobsBatch();
      expect(fakeAdapter.executeReviewCalls).toHaveLength(1); // still 1 -- the replay changed nothing real.
      expect(await testDb.assistantCoachRun.count({ where: { organisationId: realOrganisationId } })).toBe(1); // still 1 run total.

      // A genuinely new match for the same player -- real new evidence, not a replay.
      const secondMatch = await testDb.match.create({
        data: {
          matchRoundId: fixture.matchRoundId,
          teamId,
          opponent: "AU-D6a Runner Lifecycle Opponent 2",
          startsAt: new Date("2026-04-08T10:00:00Z"),
          homeAway: "HOME",
          matchType: "LEAGUE",
          gameFormat: "ELEVEN_A_SIDE",
          matchDurationMinutes: 50,
          organisationId: realOrganisationId,
        },
      });
      await buildLeagueLineup(
        testDb,
        realOrganisationId,
        secondMatch.id,
        teamId,
        fixture.players.map((p) => p.id),
      );
      await rebuildActualTimeline(secondMatch.id);
      const secondRef = await buildLeagueMatchRef(secondMatch.id);
      await persistMatchContextPack(secondRef);

      fakeAdapter.setNextExecuteResponse({ schemaVersion: ASSISTANT_COACH_CONTRACT_VERSION, hypotheses: [] });
      await enqueueAiJob({
        organisationId: realOrganisationId,
        capability: "ASSISTANT_COACH",
        scopeType: "PLAYER",
        scopeId: subjectPlayerId,
        sourceFingerprint: "irrelevant-enqueue-time-fingerprint-3",
      });
      await processAiJobsBatch();

      expect(fakeAdapter.executeReviewCalls).toHaveLength(2); // a genuine new call for genuinely new evidence.
      const runs = await testDb.assistantCoachRun.findMany({ where: { organisationId: realOrganisationId }, orderBy: { createdAt: "asc" } });
      expect(runs).toHaveLength(2);
      expect(runs[0]!.status).toBe("SUPERSEDED");
      expect(runs[1]!.status).toBe("SUCCEEDED");
    });
  });
});
