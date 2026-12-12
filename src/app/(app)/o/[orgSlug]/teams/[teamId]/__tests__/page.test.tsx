// Gate G AU-E7 — real-database verification of the production Team Detail route (`page.tsx`):
// league-season selection/fallback (including the invalid/cross-org regression this unit fixed),
// the real Team Season Profile data path end to end (confidence/trajectory derived from real
// match/report/qualitative-evidence rows, not hand-built fixtures), the two distinct Patterns-tab
// empty states, season switching, and navigation (direct-tab selection, the compact summary's
// link, the season selector's query-string preservation). Before this file existed, the route had
// zero integration-level coverage -- only the pure builders/classifiers (`qualitative-patterns
// .test.ts`, `trajectory.test.ts`, ...), the cache/tenancy service layer (`service.test.ts`), and
// the leaf presentation components (`team-patterns-tab.test.tsx`,
// `team-season-pattern-summary.test.tsx`) were tested, none of which prove the real Prisma-backed
// route wires season selection, source loading, and presentation together correctly. Follows the
// same real-route-function-plus-render pattern as `match-detail-page-identity.test.ts` (Gate G
// AU-B3a) and the Season Review `page.test.tsx` (Gate G AU-E3).
import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { PrismaClient } from "@/generated/prisma/client";
import { ThemeProvider } from "@/lib/theme/theme-provider";
import { OrgSlugProvider } from "@/components/shell/org-slug-context";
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
import { buildWeeklyTeamReviewScopeId } from "@/lib/ai/context/weekly-team-review";

vi.mock("@/lib/db", () => ({
  get db() {
    return getTestDb();
  },
}));

// Same `next/navigation` mocking approach as `event-detail.test.tsx`: `TeamPeriodSelector`
// (rendered inside the real `TeamDetail` client component) needs a real `useRouter`/
// `useSearchParams` to exist, but this is a route/data-correctness suite, not a router e2e test --
// `routerPush` lets the one navigation-focused test assert the exact destination without a real
// router.
const searchParamsState = vi.hoisted(() => ({ value: new URLSearchParams() }));
const routerPush = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: routerPush, replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/o/acme/teams/team-1",
  useSearchParams: () => searchParamsState.value,
}));

const auth = mockAuthContext({ role: "COACH" });

let testDb: PrismaClient;

async function renderTeamPage(orgSlug: string, teamId: string, searchParams: { periodId?: string; tab?: string } = {}) {
  const { default: TeamDetailPage } = await import("../page");
  const element = await TeamDetailPage({ params: Promise.resolve({ orgSlug, teamId }), searchParams: Promise.resolve(searchParams) });
  return render(
    <ThemeProvider>
      <OrgSlugProvider orgSlug={orgSlug}>{element}</OrgSlugProvider>
    </ThemeProvider>,
  );
}

/** Seeds `count` real completed (REPORTED/LOCKED) League matches for one team/season, ordered by
 * kickoff ascending -- the exact shape `loadTeamSeasonProfileSources()` reads (canonical
 * completion = `Match.status: "SCHEDULED"` + a `PostMatchReport` in `REPORTED`/`LOCKED`). */
async function seedCompletedLeagueMatches(
  testDb: PrismaClient,
  organisationId: string,
  leagueSeasonId: string,
  teamId: string,
  count: number,
  startDate: Date,
) {
  const round = await createTestRound(testDb, organisationId, leagueSeasonId);
  const matches = [];
  for (let i = 0; i < count; i++) {
    const startsAt: Date = new Date(startDate.getTime() + i * 7 * 24 * 60 * 60 * 1000);
    const match = await createTestMatch(testDb, organisationId, round.id, teamId, null, { startsAt, matchType: "LEAGUE" });
    await testDb.postMatchReport.create({ data: { matchId: match.id, organisationId, status: "LOCKED", homeGoals: 1, awayGoals: 0 } });
    matches.push(match);
  }
  return matches;
}

async function seedTeamThemeObservation(
  testDb: PrismaClient,
  organisationId: string,
  teamId: string,
  matchId: string,
  phase: "PRESSING" | "DEFENSIVE_TRANSITION",
  polarity: "WORKING" | "PROBLEM",
) {
  const run = await testDb.qualitativeEvidenceExtractionRun.create({
    data: {
      organisationId,
      sourceType: "TEAM_REFLECTION_NOTE",
      sourceId: `source-${matchId}-${phase}-${polarity}`,
      sourceFingerprint: `fp-${matchId}-${phase}-${polarity}`,
      derivationMethod: "DETERMINISTIC",
      status: "SUCCEEDED",
    },
  });
  await testDb.qualitativeEvidenceObservation.create({
    data: {
      organisationId,
      extractionRunId: run.id,
      teamId,
      matchId,
      scope: "TEAM",
      phase,
      polarity,
      statement: `${phase} ${polarity} in ${matchId}`,
    },
  });
}

describe("Team Detail route (Gate G AU-E7)", () => {
  beforeAll(async () => {
    testDb = await setupTestDb();
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  beforeEach(async () => {
    await cleanTestDb(testDb);
    searchParamsState.value = new URLSearchParams();
    routerPush.mockClear();
  });

  describe("league-season identity and selection", () => {
    it("defaults to the most recent league season when no periodId is requested", async () => {
      const org = await createTestOrganisation(testDb);
      const group = await createTestGroup(testDb, org.id);
      const team = await createTestTeam(testDb, org.id, group.id);
      const season = await createTestSeason(testDb, org.id);
      await createTestLeagueSeason(testDb, org.id, group.id, season.id, {
        name: "Older season",
        startDate: new Date("2026-01-01"),
        endDate: new Date("2026-06-01"),
      });
      const recent = await createTestLeagueSeason(testDb, org.id, group.id, season.id, {
        name: "Most recent season",
        startDate: new Date("2027-01-01"),
        endDate: new Date("2027-06-01"),
      });
      auth.updateOrganisationId(org.id);

      const { container } = await renderTeamPage(org.slug, team.id);

      const select = container.querySelector("select") as HTMLSelectElement;
      expect(select.value).toBe(recent.id);
    });

    it("regression: falls back to the organisation's own default season for an unresolvable periodId, instead of crashing the route", async () => {
      const org = await createTestOrganisation(testDb);
      const group = await createTestGroup(testDb, org.id);
      const team = await createTestTeam(testDb, org.id, group.id);
      const season = await createTestSeason(testDb, org.id);
      const only = await createTestLeagueSeason(testDb, org.id, group.id, season.id, { name: "Only season" });
      auth.updateOrganisationId(org.id);

      const { container } = await renderTeamPage(org.slug, team.id, { periodId: "not-a-real-league-season-id" });

      const select = container.querySelector("select") as HTMLSelectElement;
      expect(select.value).toBe(only.id);
    });

    it("never resolves another organisation's league season id — falls back to this organisation's own default instead of leaking foreign data", async () => {
      const orgA = await createTestOrganisation(testDb);
      const groupA = await createTestGroup(testDb, orgA.id);
      const teamA = await createTestTeam(testDb, orgA.id, groupA.id);
      const seasonA = await createTestSeason(testDb, orgA.id);
      const leagueSeasonA = await createTestLeagueSeason(testDb, orgA.id, groupA.id, seasonA.id, { name: "Org A season" });

      const orgB = await createTestOrganisation(testDb);
      const groupB = await createTestGroup(testDb, orgB.id);
      const seasonB = await createTestSeason(testDb, orgB.id);
      const leagueSeasonB = await createTestLeagueSeason(testDb, orgB.id, groupB.id, seasonB.id, { name: "Org B season" });

      auth.updateOrganisationId(orgA.id);
      const { container } = await renderTeamPage(orgA.slug, teamA.id, { periodId: leagueSeasonB.id });

      const select = container.querySelector("select") as HTMLSelectElement;
      expect(select.value).toBe(leagueSeasonA.id);
      expect(screen.queryByText("Org B season")).not.toBeInTheDocument();
    });

    it("selects an explicit, valid historical league season when requested", async () => {
      const org = await createTestOrganisation(testDb);
      const group = await createTestGroup(testDb, org.id);
      const team = await createTestTeam(testDb, org.id, group.id);
      const season = await createTestSeason(testDb, org.id);
      await createTestLeagueSeason(testDb, org.id, group.id, season.id, {
        name: "Current season",
        startDate: new Date("2027-01-01"),
        endDate: new Date("2027-06-01"),
      });
      const historical = await createTestLeagueSeason(testDb, org.id, group.id, season.id, {
        name: "Older season",
        startDate: new Date("2026-01-01"),
        endDate: new Date("2026-06-01"),
      });
      auth.updateOrganisationId(org.id);

      const { container } = await renderTeamPage(org.slug, team.id, { periodId: historical.id });

      const select = container.querySelector("select") as HTMLSelectElement;
      expect(select.value).toBe(historical.id);
    });

    it("renders without a season selector at all when the organisation has no league season yet", async () => {
      const org = await createTestOrganisation(testDb);
      const group = await createTestGroup(testDb, org.id);
      const team = await createTestTeam(testDb, org.id, group.id);
      auth.updateOrganisationId(org.id);

      const { container } = await renderTeamPage(org.slug, team.id, { tab: "patterns" });

      expect(container.querySelector("select")).toBeNull();
      expect(screen.getByText("No completed matches in this season")).toBeInTheDocument();
    });
  });

  describe("Patterns tab — empty states", () => {
    it("renders the zero-completed-matches empty state, distinct from the insufficient-pattern state", async () => {
      const org = await createTestOrganisation(testDb);
      const group = await createTestGroup(testDb, org.id);
      const team = await createTestTeam(testDb, org.id, group.id);
      const season = await createTestSeason(testDb, org.id);
      const leagueSeason = await createTestLeagueSeason(testDb, org.id, group.id, season.id);
      auth.updateOrganisationId(org.id);

      await renderTeamPage(org.slug, team.id, { periodId: leagueSeason.id, tab: "patterns" });

      expect(screen.getByText("No completed matches in this season")).toBeInTheDocument();
      expect(screen.queryByText(/Season patterns will appear as completed-match evidence builds/)).not.toBeInTheDocument();
    });

    it("E07-INSUFFICIENT reproduction: a genuinely sparse real sample renders the honest insufficient-pattern state, never a fabricated trend", async () => {
      const org = await createTestOrganisation(testDb);
      const group = await createTestGroup(testDb, org.id);
      const team = await createTestTeam(testDb, org.id, group.id);
      const season = await createTestSeason(testDb, org.id);
      const leagueSeason = await createTestLeagueSeason(testDb, org.id, group.id, season.id);
      await seedCompletedLeagueMatches(testDb, org.id, leagueSeason.id, team.id, 2, new Date("2027-02-14"));
      auth.updateOrganisationId(org.id);

      await renderTeamPage(org.slug, team.id, { periodId: leagueSeason.id, tab: "patterns" });

      expect(screen.getByText("Season patterns will appear as completed-match evidence builds.")).toBeInTheDocument();
      expect(screen.getByText(/2 completed matches so far this season/)).toBeInTheDocument();
      expect(screen.queryByText("Established pattern")).not.toBeInTheDocument();
      expect(screen.queryByText("Emerging pattern")).not.toBeInTheDocument();
      expect(screen.queryByText(/No completed matches in this season/)).not.toBeInTheDocument();
    });
  });

  describe("real Team Season Profile data path — confidence and trajectory", () => {
    it("E07-TWO-WINDOWS reproduction: derives real STRENGTHENING/ESTABLISHED and WEAKENING/ESTABLISHED patterns end to end from real match/report/qualitative-evidence rows", async () => {
      const org = await createTestOrganisation(testDb);
      const group = await createTestGroup(testDb, org.id);
      const team = await createTestTeam(testDb, org.id, group.id);
      const season = await createTestSeason(testDb, org.id);
      const leagueSeason = await createTestLeagueSeason(testDb, org.id, group.id, season.id, {
        startDate: new Date("2027-01-01"),
        endDate: new Date("2027-08-01"),
      });
      const matches = await seedCompletedLeagueMatches(testDb, org.id, leagueSeason.id, team.id, 10, new Date("2027-02-14"));
      // Matches [0..5] are the earlier window (6), [6..9] are the recent window (the loader's own
      // "latest 4 eligible completed matches" rule) -- the same split
      // `seasonal-themes-fixtures.ts` (Gate E W3) uses for the real `buildTacticalThemePatterns()`
      // output it independently re-derives.
      const earlier = matches.slice(0, 6);
      const recent = matches.slice(6, 10);

      // Pressing/WORKING: 2 of 6 earlier, 4 of 4 recent -> STRENGTHENING, 6 distinct matches -> ESTABLISHED.
      for (const m of [earlier[0], earlier[1], ...recent]) {
        await seedTeamThemeObservation(testDb, org.id, team.id, m.id, "PRESSING", "WORKING");
      }
      // Defensive transition/PROBLEM: 6 of 6 earlier, 2 of 4 recent -> WEAKENING, 8 distinct matches -> ESTABLISHED.
      for (const m of [...earlier, recent[0], recent[1]]) {
        await seedTeamThemeObservation(testDb, org.id, team.id, m.id, "DEFENSIVE_TRANSITION", "PROBLEM");
      }
      auth.updateOrganisationId(org.id);

      await renderTeamPage(org.slug, team.id, { periodId: leagueSeason.id, tab: "patterns" });

      // "Pressing" (and, per the production component's own disclosed duplication -- see
      // `team-patterns-tab.tsx`'s "Existing repeated-card behavior" -- also "Defensive
      // transition") can legitimately render in both the Strongest-patterns section and its own
      // family section.
      expect(screen.getAllByText("Pressing").length).toBeGreaterThan(0);
      expect(screen.getAllByText("Defensive transition").length).toBeGreaterThan(0);
      expect(screen.getAllByText("Established pattern").length).toBeGreaterThanOrEqual(2);
      expect(screen.getAllByText("Stronger recently").length).toBeGreaterThan(0);
      expect(screen.getAllByText("Less evident recently").length).toBeGreaterThan(0);
      expect(screen.queryByText("Emerging pattern")).not.toBeInTheDocument();
      expect(screen.getByText(/10 completed matches/)).toBeInTheDocument();
    });

    it("switching the selected league season changes the real pattern evidence, never blending the two seasons", async () => {
      const org = await createTestOrganisation(testDb);
      const group = await createTestGroup(testDb, org.id);
      const team = await createTestTeam(testDb, org.id, group.id);
      const season = await createTestSeason(testDb, org.id);
      const seasonOne = await createTestLeagueSeason(testDb, org.id, group.id, season.id, {
        name: "Season one",
        startDate: new Date("2026-01-01"),
        endDate: new Date("2026-06-01"),
      });
      const seasonTwo = await createTestLeagueSeason(testDb, org.id, group.id, season.id, {
        name: "Season two",
        startDate: new Date("2027-01-01"),
        endDate: new Date("2027-06-01"),
      });
      const matchesOne = await seedCompletedLeagueMatches(testDb, org.id, seasonOne.id, team.id, 4, new Date("2026-02-01"));
      for (const m of matchesOne) await seedTeamThemeObservation(testDb, org.id, team.id, m.id, "PRESSING", "WORKING");
      // Season two has completed matches but zero qualitative evidence -- its own real
      // insufficient state, not season one's established pressing pattern leaking across.
      await seedCompletedLeagueMatches(testDb, org.id, seasonTwo.id, team.id, 2, new Date("2027-02-01"));
      auth.updateOrganisationId(org.id);

      const viewOne = await renderTeamPage(org.slug, team.id, { periodId: seasonOne.id, tab: "patterns" });
      expect(screen.getAllByText("Pressing").length).toBeGreaterThan(0);
      viewOne.unmount();

      await renderTeamPage(org.slug, team.id, { periodId: seasonTwo.id, tab: "patterns" });
      expect(screen.queryAllByText("Pressing").length).toBe(0);
      expect(screen.getByText("Season patterns will appear as completed-match evidence builds.")).toBeInTheDocument();
    });
  });

  describe("navigation", () => {
    it("direct URL ?tab=patterns selects the Patterns tab on load", async () => {
      const org = await createTestOrganisation(testDb);
      const group = await createTestGroup(testDb, org.id);
      const team = await createTestTeam(testDb, org.id, group.id);
      const season = await createTestSeason(testDb, org.id);
      const leagueSeason = await createTestLeagueSeason(testDb, org.id, group.id, season.id);
      await seedCompletedLeagueMatches(testDb, org.id, leagueSeason.id, team.id, 2, new Date("2027-02-14"));
      auth.updateOrganisationId(org.id);

      await renderTeamPage(org.slug, team.id, { periodId: leagueSeason.id, tab: "patterns" });

      // The Patterns tab's own content renders immediately, without an extra click -- proving
      // `initialTab` actually drove the client component's initial state, not just that the tab
      // button is present (every tab button renders regardless of which one is active).
      expect(screen.getByText("Season patterns will appear as completed-match evidence builds.")).toBeInTheDocument();
    });

    it("the compact Season patterns summary links to the Patterns tab with the selected season preserved", async () => {
      const org = await createTestOrganisation(testDb);
      const group = await createTestGroup(testDb, org.id);
      const team = await createTestTeam(testDb, org.id, group.id);
      const season = await createTestSeason(testDb, org.id);
      const leagueSeason = await createTestLeagueSeason(testDb, org.id, group.id, season.id);
      const matches = await seedCompletedLeagueMatches(testDb, org.id, leagueSeason.id, team.id, 4, new Date("2027-02-14"));
      for (const m of matches) await seedTeamThemeObservation(testDb, org.id, team.id, m.id, "PRESSING", "WORKING");
      auth.updateOrganisationId(org.id);

      await renderTeamPage(org.slug, team.id, { periodId: leagueSeason.id });

      const viewPatternsLink = screen.getByRole("link", { name: /view patterns/i });
      expect(viewPatternsLink).toHaveAttribute("href", `/o/${org.slug}/teams/${team.id}?periodId=${leagueSeason.id}&tab=patterns`);
    });

    it("omits the compact Season patterns summary entirely when no pattern is surfaceable", async () => {
      const org = await createTestOrganisation(testDb);
      const group = await createTestGroup(testDb, org.id);
      const team = await createTestTeam(testDb, org.id, group.id);
      const season = await createTestSeason(testDb, org.id);
      const leagueSeason = await createTestLeagueSeason(testDb, org.id, group.id, season.id);
      await seedCompletedLeagueMatches(testDb, org.id, leagueSeason.id, team.id, 2, new Date("2027-02-14"));
      auth.updateOrganisationId(org.id);

      await renderTeamPage(org.slug, team.id, { periodId: leagueSeason.id });

      expect(screen.queryByText("Season patterns")).not.toBeInTheDocument();
      expect(screen.queryByRole("link", { name: /view patterns/i })).not.toBeInTheDocument();
    });

    it("the season selector navigates directly to the organisation-scoped route, preserving organisation, team, and other query params (e.g. tab)", async () => {
      // PR #901 remediation: the season selector's `basePath` must be organisation-scoped
      // (`orgUrl(...)`, i.e. `/o/<orgSlug>/teams/<teamId>`), never the bare `/teams/<teamId>`
      // legacy route. The bare route re-resolves the organisation via
      // `resolveOrgSlugForLayout()`, which redirects a coach with more than one eligible
      // organisation membership to `/organisations` instead of preserving the Team Detail
      // context this component already has. This is a navigation-contract test against the real
      // rendered `TeamDetail` component and its real `useOrgUrl()`/`TeamPeriodSelector` wiring --
      // it does not exercise `mockAuthContext()`'s own membership-resolution chain (that remains
      // a real, separate production mechanism this test does not re-prove), so it does not claim
      // to be a full authentication/multi-membership integration test. It establishes the
      // narrower, sufficient property that matters here: the destination URL carries the
      // organisation identity explicitly, so reaching it never depends on
      // `resolveOrgSlugForLayout()` resolving anything at all.
      const org = await createTestOrganisation(testDb);
      const group = await createTestGroup(testDb, org.id);
      const team = await createTestTeam(testDb, org.id, group.id);
      const season = await createTestSeason(testDb, org.id);
      const seasonOne = await createTestLeagueSeason(testDb, org.id, group.id, season.id, {
        name: "Season one",
        startDate: new Date("2026-01-01"),
        endDate: new Date("2026-06-01"),
      });
      const seasonTwo = await createTestLeagueSeason(testDb, org.id, group.id, season.id, {
        name: "Season two",
        startDate: new Date("2027-01-01"),
        endDate: new Date("2027-06-01"),
      });
      auth.updateOrganisationId(org.id);
      searchParamsState.value = new URLSearchParams({ periodId: seasonOne.id, tab: "patterns" });

      const { container } = await renderTeamPage(org.slug, team.id, { periodId: seasonOne.id, tab: "patterns" });
      const select = container.querySelector("select") as HTMLSelectElement;

      const { fireEvent } = await import("@testing-library/react");
      fireEvent.change(select, { target: { value: seasonTwo.id } });

      const expectedDestination = `/o/${org.slug}/teams/${team.id}?periodId=${seasonTwo.id}&tab=patterns`;
      expect(routerPush).toHaveBeenCalledWith(expectedDestination);

      // Explicit invariants (brief §6): season changed, team/organisation unchanged, tab
      // preserved, and -- critically -- the destination never uses the bare unscoped route.
      const [destination] = routerPush.mock.calls[0];
      expect(destination).toContain(`/o/${org.slug}/`);
      expect(destination).toContain(`/teams/${team.id}`);
      expect(destination).toContain(`periodId=${seasonTwo.id}`);
      expect(destination).not.toContain(`periodId=${seasonOne.id}`);
      expect(destination).toContain("tab=patterns");
      expect(destination.startsWith(`/teams/${team.id}`)).toBe(false);
    });
  });

  describe("Assistant Coach weekly excerpt — separate from deterministic patterns", () => {
    it("renders the separately-labelled excerpt only when a succeeded weekly review exists", async () => {
      const org = await createTestOrganisation(testDb);
      const group = await createTestGroup(testDb, org.id);
      const team = await createTestTeam(testDb, org.id, group.id);
      const season = await createTestSeason(testDb, org.id);
      const leagueSeason = await createTestLeagueSeason(testDb, org.id, group.id, season.id);
      const matches = await seedCompletedLeagueMatches(testDb, org.id, leagueSeason.id, team.id, 4, new Date("2027-02-14"));
      for (const m of matches) await seedTeamThemeObservation(testDb, org.id, team.id, m.id, "PRESSING", "WORKING");

      const review = await testDb.aiAdvisorReview.create({
        data: {
          organisationId: org.id,
          capability: "WEEKLY_TEAM_REVIEW",
          scopeType: "TEAM_WEEK",
          scopeId: buildWeeklyTeamReviewScopeId(team.id, "2027-W10"),
          sourceFingerprint: "fp-1",
          status: "SUCCEEDED",
          contractVersion: "1",
          terminologyVersion: "1",
          completedAt: new Date(),
        },
      });
      await testDb.aiAdvisorInsight.create({
        data: {
          organisationId: org.id,
          reviewId: review.id,
          kind: "OBSERVATION",
          subjectType: "TEAM",
          title: "Recurring pressing success",
          body: "The team consistently wins the ball back high up the pitch.",
          evidenceRefs: [],
          analysisRole: "RECURRING_PATTERN",
        },
      });
      auth.updateOrganisationId(org.id);

      await renderTeamPage(org.slug, team.id, { periodId: leagueSeason.id, tab: "patterns" });

      expect(screen.getByText("Assistant Coach · Latest weekly review")).toBeInTheDocument();
      expect(screen.getByText("Recurring pressing success")).toBeInTheDocument();
      expect(screen.getByRole("link", { name: /open team review/i })).toHaveAttribute("href", `/o/${org.slug}/teams/${team.id}/review`);
    });

    it("renders no weekly excerpt at all when no succeeded weekly review exists, without implying a negative result", async () => {
      const org = await createTestOrganisation(testDb);
      const group = await createTestGroup(testDb, org.id);
      const team = await createTestTeam(testDb, org.id, group.id);
      const season = await createTestSeason(testDb, org.id);
      const leagueSeason = await createTestLeagueSeason(testDb, org.id, group.id, season.id);
      const matches = await seedCompletedLeagueMatches(testDb, org.id, leagueSeason.id, team.id, 4, new Date("2027-02-14"));
      for (const m of matches) await seedTeamThemeObservation(testDb, org.id, team.id, m.id, "PRESSING", "WORKING");
      auth.updateOrganisationId(org.id);

      await renderTeamPage(org.slug, team.id, { periodId: leagueSeason.id, tab: "patterns" });

      expect(screen.queryByText("Assistant Coach · Latest weekly review")).not.toBeInTheDocument();
      expect(screen.getAllByText("Pressing").length).toBeGreaterThan(0);
    });
  });
});
