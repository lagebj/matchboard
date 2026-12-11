// Gate G AU-B3a — regression coverage for the real League Match Details route (`page.tsx`).
//
// Before this test existed, the route had zero integration-level coverage: every other test
// touching Match Details exercised either the pure domain/view-model layer
// (`match-detail-view-model.test.ts`, `match-detail-tabs.test.ts`, `planning-boundary.test.ts`)
// or the leaf presentation components with manually fabricated props
// (`before-match-overview.test.tsx`, `after-match-overview.test.tsx`, ...). None of those prove
// the real Prisma-backed loader actually wires lifecycle/identity/authorization correctly end to
// end. This file exercises the real route function directly against a disposable Postgres
// database — the same pattern as `event-live-actions-tenant-scoping.test.ts` — rather than a
// fabricated prop set.
//
// Covers the B06-LEAGUE-BEFORE/AFTER invariant (docs/architecture/experience-convergence/
// GATE_G_STATUS.md "AU-B3a"): a match retains the same canonical identity (`Match.id`, team,
// opponent) as its lifecycle moves between the BEFORE and AFTER compositions; a cancelled match
// is never represented as played; and another organisation's match cannot be loaded through this
// route (IDOR).
import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import type { ReactElement } from "react";
import { setupTestDb, teardownTestDb, cleanTestDb, getTestDb } from "@/test/test-db";
import { mockAuthContext } from "@/test/support/auth-mock";
import {
  createTestOrganisation,
  createTestGroup,
  createTestTeam,
  createTestSeason,
  createTestLeagueSeason,
  createTestRound,
  createTestMatch,
} from "@/test/support/factories";
import type { MatchDetailShellProps } from "@/components/matches/match-detail/match-detail-shell";

vi.mock("@/lib/db", () => ({
  get db() {
    return getTestDb();
  },
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

class NotFoundSentinel extends Error {
  constructor() {
    super("NEXT_NOT_FOUND");
  }
}

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new NotFoundSentinel();
  }),
}));

const auth = mockAuthContext({ role: "COACH" });

let testDb: PrismaClient;

const FUTURE_KICKOFF = new Date("2099-06-01T10:00:00Z");
const PAST_KICKOFF = new Date("2020-01-10T10:00:00Z");

async function seedLeagueMatch(overrides?: { startsAt?: Date; opponent?: string; status?: "SCHEDULED" | "CANCELLED" }) {
  const org = await createTestOrganisation(testDb);
  const group = await createTestGroup(testDb, org.id);
  const team = await createTestTeam(testDb, org.id, group.id);
  const season = await createTestSeason(testDb, org.id);
  const leagueSeason = await createTestLeagueSeason(testDb, org.id, group.id, season.id);
  const round = await createTestRound(testDb, org.id, leagueSeason.id);
  const match = await createTestMatch(testDb, org.id, round.id, team.id, null, {
    opponent: overrides?.opponent ?? "Rival FC",
    startsAt: overrides?.startsAt ?? FUTURE_KICKOFF,
    matchType: "LEAGUE",
  });
  if (overrides?.status === "CANCELLED") {
    await testDb.match.update({ where: { id: match.id }, data: { status: "CANCELLED" } });
  }
  return { org, group, team, season, leagueSeason, round, match };
}

async function renderMatchDetailPage(orgSlug: string, matchId: string): Promise<MatchDetailShellProps> {
  const { default: MatchDetailPage } = await import("../page");
  const element = (await MatchDetailPage({
    params: Promise.resolve({ orgSlug, matchId }),
  })) as ReactElement<MatchDetailShellProps>;
  return element.props;
}

describe("League Match Details route — canonical identity and lifecycle (Gate G AU-B3a)", () => {
  beforeAll(async () => {
    testDb = await setupTestDb();
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  beforeEach(async () => {
    await cleanTestDb(testDb);
  });

  it("preserves the same canonical match identity as the lifecycle moves from BEFORE to AFTER", async () => {
    const { org, team, match } = await seedLeagueMatch({ startsAt: FUTURE_KICKOFF, opponent: "Rival FC" });
    auth.updateOrganisationId(org.id);

    const before = await renderMatchDetailPage(org.slug, match.id);
    expect(before.surfaceState).toBe("BEFORE");
    expect(before.lifecycleStatus).toBe("planning_open");
    expect(before.matchId).toBe(match.id);
    expect(before.teamId).toBe(team.id);
    expect(before.opponent).toBe("Rival FC");
    expect(before.isCancelled).toBe(false);

    // Simulate the match actually happening and a locked report arriving — never a fabricated
    // event count, a real canonical report row, exactly like `get-match-detail-after-data.ts`'s
    // own "final score and event coverage remain separate" contract (§9 of the AU-B3a brief).
    await testDb.match.update({ where: { id: match.id }, data: { startsAt: PAST_KICKOFF } });
    await testDb.postMatchReport.create({
      data: { matchId: match.id, organisationId: org.id, status: "LOCKED", homeGoals: 3, awayGoals: 1 },
    });

    const after = await renderMatchDetailPage(org.slug, match.id);
    expect(after.surfaceState).toBe("AFTER");
    expect(after.lifecycleStatus).toBe("done");

    // The identity invariant: same match, same team, same opponent — only the composition and
    // lifecycle status changed, never the identity.
    expect(after.matchId).toBe(before.matchId);
    expect(after.teamId).toBe(before.teamId);
    expect(after.opponent).toBe(before.opponent);

    // Result truth: the score is the canonical report fact, not reconstructed from event rows
    // (there are zero Goal/LiveMatchEvent rows here).
    expect(after.afterData?.homeGoals).toBe(3);
    expect(after.afterData?.awayGoals).toBe(1);
    expect(after.afterData?.reportStatus).toBe("LOCKED");
  });

  it("keeps a cancelled match on the BEFORE composition even after its kickoff time has passed — never represented as played", async () => {
    const { org, match } = await seedLeagueMatch({ startsAt: PAST_KICKOFF, status: "CANCELLED" });
    auth.updateOrganisationId(org.id);

    const props = await renderMatchDetailPage(org.slug, match.id);

    expect(props.lifecycleStatus).toBe("cancelled");
    expect(props.surfaceState).toBe("BEFORE");
    expect(props.isCancelled).toBe(true);
    expect(props.afterData).toBeUndefined();
  });

  it("retains the BEFORE composition while live, with the primary action derived from the canonical live-reporting resolver", async () => {
    const { org, match } = await seedLeagueMatch({ startsAt: PAST_KICKOFF });
    auth.updateOrganisationId(org.id);

    await testDb.liveMatchSession.create({
      data: {
        matchId: match.id,
        organisationId: org.id,
        coachId: "test-coach",
        status: "ACTIVE",
        clockPeriod: "FIRST_HALF",
        clockRunning: true,
      },
    });

    const props = await renderMatchDetailPage(org.slug, match.id);

    expect(props.lifecycleStatus).toBe("live");
    expect(props.surfaceState).toBe("BEFORE");
    expect(props.isLive).toBe(true);
    // Derived from `resolveLiveReportingPrimaryAction()`, never inferred independently from the
    // bare `isLive` flag (ADR-0152 §2, `page.tsx`'s own doc comment at the call site).
    expect(props.livePrimaryAction).not.toBeNull();
  });

  it("denies loading another organisation's match through this route (cross-organisation isolation)", async () => {
    const { org: orgA } = await seedLeagueMatch({ startsAt: FUTURE_KICKOFF });
    const { org: orgB, match: matchB } = await seedLeagueMatch({ startsAt: FUTURE_KICKOFF, opponent: "Other Opponent" });
    auth.updateOrganisationId(orgA.id);

    await expect(renderMatchDetailPage(orgA.slug, matchB.id)).rejects.toThrow(NotFoundSentinel);

    // Sanity: the same match loads fine for its own organisation.
    auth.updateOrganisationId(orgB.id);
    const props = await renderMatchDetailPage(orgB.slug, matchB.id);
    expect(props.matchId).toBe(matchB.id);
  });

  it("produces the established not-found behavior for a nonexistent match id", async () => {
    const { org } = await seedLeagueMatch({ startsAt: FUTURE_KICKOFF });
    auth.updateOrganisationId(org.id);

    await expect(renderMatchDetailPage(org.slug, "nonexistent-match-id")).rejects.toThrow(NotFoundSentinel);
  });
});
