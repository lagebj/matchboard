// AU-A2 (Gate G G1, A03-S3 "permission denied without private planning-data disclosure"). Today
// and Round Board have no role-based in-page denial state for squad/planning data — only tenant
// and org-membership boundaries exist (see `PRODUCTION_CONTRACTS.md`'s AU-A2 entry and the Gate G
// kickoff brief's own non-goal: "No new authorization rules"). The real production equivalent of
// A03-S3 is `computeRoundPlanIntegrity()` (the exact function both decision-anatomy surfaces this
// unit touches depend on) only ever returning data for the organisation whose tenant context is
// active, never another organisation's — enforced by the tenantRLS extension's where-clause
// injection (ADR-0087), not by anything this function computes itself.
//
// `computeRoundPlanIntegrity()`'s own MatchRound lookup carries no explicit `organisationId` in
// its `where` clause (`db.matchRound.findFirst({ where: { id: matchRoundId }, ... })`) — it relies
// entirely on the extension injecting one from AsyncLocalStorage. This exercises the REAL
// extended `db` client (not the raw test client `compute-plan-integrity.test.ts` mocks @/lib/db
// to), matching the pattern in `db-tenant-fail-closed.test.ts` /
// `event-live-actions-tenant-scoping.test.ts`.
import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { setupTestDb, teardownTestDb, cleanTestDb } from "@/test/test-db";
import { runWithTenantOrganisationId } from "@/lib/tenancy/tenant-async-storage";
import {
  createTestOrganisation,
  createTestGroup,
  createTestTeam,
  createTestSeason,
  createTestLeagueSeason,
  createTestRound,
  createTestMatch,
} from "@/test/support/factories";

describe("computeRoundPlanIntegrity: tenant isolation (AU-A2, Gate G G1 — A03-S3)", () => {
  let testDb: PrismaClient;
  let TenantContextError: new (message: string) => Error;
  let computeRoundPlanIntegrity: typeof import("@/lib/selection/compute-plan-integrity").computeRoundPlanIntegrity;

  const originalDatabaseUrl = process.env.DATABASE_URL;

  let orgAId: string;
  let orgARoundId: string;
  let orgBRoundId: string;

  beforeAll(async () => {
    testDb = await setupTestDb();

    // src/lib/db.ts reads DATABASE_URL at module-load time — point it at the same disposable
    // database before dynamically importing it, so this file exercises the real tenantRLS
    // extension without ever touching a real dev/prod database.
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;

    const dbModule = await import("@/lib/db");
    TenantContextError = dbModule.TenantContextError;
    ({ computeRoundPlanIntegrity } = await import("@/lib/selection/compute-plan-integrity"));
  });

  afterAll(async () => {
    process.env.DATABASE_URL = originalDatabaseUrl;
    await teardownTestDb();
  });

  beforeEach(async () => {
    await cleanTestDb(testDb);

    const orgA = await createTestOrganisation(testDb);
    orgAId = orgA.id;
    const groupA = await createTestGroup(testDb, orgAId);
    const teamA = await createTestTeam(testDb, orgAId, groupA.id);
    const seasonA = await createTestSeason(testDb, orgAId);
    const leagueSeasonA = await createTestLeagueSeason(testDb, orgAId, groupA.id, seasonA.id);
    const roundA = await createTestRound(testDb, orgAId, leagueSeasonA.id);
    orgARoundId = roundA.id;
    // No selections created — the team's minAcceptedSquadSize (9) exceeds the 0 selected,
    // guaranteeing a real SQUAD_BELOW_MINIMUM signal for org A's own round.
    await createTestMatch(testDb, orgAId, orgARoundId, teamA.id, null);

    const orgB = await createTestOrganisation(testDb);
    const groupB = await createTestGroup(testDb, orgB.id);
    const teamB = await createTestTeam(testDb, orgB.id, groupB.id);
    const seasonB = await createTestSeason(testDb, orgB.id);
    const leagueSeasonB = await createTestLeagueSeason(testDb, orgB.id, groupB.id, seasonB.id);
    const roundB = await createTestRound(testDb, orgB.id, leagueSeasonB.id);
    orgBRoundId = roundB.id;
    await createTestMatch(testDb, orgB.id, orgBRoundId, teamB.id, null);
  });

  it("computes real signals for an organisation's own round under its own tenant context", async () => {
    const integrity = await runWithTenantOrganisationId(orgAId, () => computeRoundPlanIntegrity(orgARoundId));
    expect(integrity.signals.length).toBeGreaterThan(0);
    expect(integrity.signals.some((s) => s.ruleCode === "SQUAD_BELOW_MINIMUM")).toBe(true);
  });

  it("never returns another organisation's plan-integrity signals, even when given that organisation's exact round id", async () => {
    const integrity = await runWithTenantOrganisationId(orgAId, () => computeRoundPlanIntegrity(orgBRoundId));
    // The real MatchRound lookup is tenant-scoped by the extension, not by anything this
    // function writes itself — under org A's context, org B's round id resolves to "not found",
    // the same safe empty result a genuinely missing round produces. No org B data is returned.
    expect(integrity.signals).toEqual([]);
    expect(integrity.planningNotes).toEqual([]);
  });

  it("fails closed — throws TenantContextError rather than running the lookup unscoped with no tenant context at all", async () => {
    await expect(computeRoundPlanIntegrity(orgARoundId)).rejects.toThrow(TenantContextError);
  });
});
