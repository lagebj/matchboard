// Gate G AU-E3 — real-database verification of the production Season Review route (`page.tsx`):
// league-season selection/fallback, tenant scoping, local-tab navigation, empty states, and
// story drill-down hrefs. Before this file existed, the route itself had zero integration-level
// coverage -- only the pure view-model (`season-review-view-model.test.ts`) and leaf presentation
// components (`season-review-overview.test.tsx`, `season-review-development.test.tsx`) were
// tested, none of which prove the real Prisma-backed route wires league-season selection or tab
// resolution correctly. Follows the same real-route-function-plus-render pattern as
// `match-detail-page-identity.test.ts` (Gate G AU-B3a) and the Gate E W3 UI Lab page tests.
import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { PrismaClient } from "@/generated/prisma/client";
import { ThemeProvider } from "@/lib/theme/theme-provider";
import { setupTestDb, teardownTestDb, cleanTestDb, getTestDb } from "@/test/test-db";
import { mockAuthContext } from "@/test/support/auth-mock";
import {
  createTestOrganisation,
  createTestGroup,
  createTestTeam,
  createTestPlayer,
  createTestSeason,
  createTestLeagueSeason,
} from "@/test/support/factories";

vi.mock("@/lib/db", () => ({
  get db() {
    return getTestDb();
  },
}));

const auth = mockAuthContext({ role: "COACH" });

let testDb: PrismaClient;

async function renderSeasonPage(orgSlug: string, searchParams: { created?: string; leagueSeasonId?: string; tab?: string } = {}) {
  const { default: SeasonPage } = await import("../page");
  const element = await SeasonPage({ params: Promise.resolve({ orgSlug }), searchParams: Promise.resolve(searchParams) });
  return render(<ThemeProvider>{element}</ThemeProvider>);
}

describe("Season Review route (Gate G AU-E3)", () => {
  beforeAll(async () => {
    testDb = await setupTestDb();
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  beforeEach(async () => {
    await cleanTestDb(testDb);
  });

  it("renders the honest 'no league season yet' empty state when the organisation has none", async () => {
    const org = await createTestOrganisation(testDb);
    auth.updateOrganisationId(org.id);

    await renderSeasonPage(org.slug);

    expect(screen.getByText("No league season yet")).toBeInTheDocument();
  });

  it("defaults to the most recent league season when no leagueSeasonId is requested", async () => {
    const org = await createTestOrganisation(testDb);
    const group = await createTestGroup(testDb, org.id);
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

    const { container } = await renderSeasonPage(org.slug);

    // Both seasons appear in the season-switcher dropdown, but the real selected value (and the
    // header context line above it) must be the most recent one, not the older one.
    const select = container.querySelector("select#season-review-select") as HTMLSelectElement;
    expect(select.value).toBe(recent.id);
    expect(screen.getAllByText("Most recent season").length).toBeGreaterThan(0);
  });

  it("falls back to the default (most recent) season for an unresolvable leagueSeasonId, without claiming URL canonicalization", async () => {
    const org = await createTestOrganisation(testDb);
    const group = await createTestGroup(testDb, org.id);
    const season = await createTestSeason(testDb, org.id);
    await createTestLeagueSeason(testDb, org.id, group.id, season.id, { name: "Only season" });
    auth.updateOrganisationId(org.id);

    await renderSeasonPage(org.slug, { leagueSeasonId: "not-a-real-league-season-id" });

    // Safe fallback: renders the org's own real season, never crashes and never silently shows
    // an empty page for an unresolvable id.
    expect(screen.getByText("Only season")).toBeInTheDocument();
  });

  it("never resolves another organisation's league season id — falls back to this organisation's own default instead of leaking foreign data", async () => {
    const orgA = await createTestOrganisation(testDb);
    const groupA = await createTestGroup(testDb, orgA.id);
    const seasonA = await createTestSeason(testDb, orgA.id);
    await createTestLeagueSeason(testDb, orgA.id, groupA.id, seasonA.id, { name: "Org A season" });

    const orgB = await createTestOrganisation(testDb);
    const groupB = await createTestGroup(testDb, orgB.id);
    const seasonB = await createTestSeason(testDb, orgB.id);
    const leagueSeasonB = await createTestLeagueSeason(testDb, orgB.id, groupB.id, seasonB.id, { name: "Org B season" });

    auth.updateOrganisationId(orgA.id);
    await renderSeasonPage(orgA.slug, { leagueSeasonId: leagueSeasonB.id });

    expect(screen.getByText("Org A season")).toBeInTheDocument();
    expect(screen.queryByText("Org B season")).not.toBeInTheDocument();
  });

  it("selects an explicit, valid league season and marks a finalised historical season as such", async () => {
    const org = await createTestOrganisation(testDb);
    const group = await createTestGroup(testDb, org.id);
    const season = await createTestSeason(testDb, org.id);
    const current = await createTestLeagueSeason(testDb, org.id, group.id, season.id, {
      name: "Current season",
      startDate: new Date("2027-01-01"),
      endDate: new Date("2027-06-01"),
    });
    const historical = await createTestLeagueSeason(testDb, org.id, group.id, season.id, {
      name: "Finalised season",
      startDate: new Date("2026-01-01"),
      endDate: new Date("2026-06-01"),
    });
    await testDb.leagueSeason.update({ where: { id: historical.id }, data: { status: "FINALIZED", finalizedAt: new Date("2026-06-02") } });
    auth.updateOrganisationId(org.id);

    const { container } = await renderSeasonPage(org.slug, { leagueSeasonId: historical.id });

    const select = container.querySelector("select#season-review-select") as HTMLSelectElement;
    expect(select.value).toBe(historical.id);
    expect(screen.getAllByText("Finalised season · Finalised").length).toBeGreaterThan(0);
    void current;
  });

  it("renders the Teams tab with real team data for the selected league season", async () => {
    // This fixture creates only one league season and one team -- it establishes that the real
    // Teams tab renders real production data for a real route call, nothing more. It does NOT
    // establish cross-season or cross-football-group isolation (a different claim the original
    // title made without constructing a scenario capable of proving it); that negative scenario
    // is covered separately by the real-database tests in get-season-review-data.test.ts (issues
    // #896, #897, #899).
    const org = await createTestOrganisation(testDb);
    const group = await createTestGroup(testDb, org.id);
    const team = await createTestTeam(testDb, org.id, group.id, { name: "Only Team" });
    const season = await createTestSeason(testDb, org.id);
    const leagueSeason = await createTestLeagueSeason(testDb, org.id, group.id, season.id);
    await createTestPlayer(testDb, org.id, team.id);
    auth.updateOrganisationId(org.id);

    await renderSeasonPage(org.slug, { leagueSeasonId: leagueSeason.id, tab: "teams" });

    expect(screen.getByText("Only Team")).toBeInTheDocument();
    expect(screen.getByText("Support and movement distribution")).toBeInTheDocument();
  });

  it("renders the honest 'no evidence-backed stories yet' Overview empty state, distinct from 'no league season', when a real season has no eligible stories", async () => {
    const org = await createTestOrganisation(testDb);
    const group = await createTestGroup(testDb, org.id);
    const season = await createTestSeason(testDb, org.id);
    await createTestLeagueSeason(testDb, org.id, group.id, season.id);
    auth.updateOrganisationId(org.id);

    await renderSeasonPage(org.slug);

    expect(screen.getByText("No evidence-backed stories yet")).toBeInTheDocument();
    expect(screen.queryByText("No league season yet")).not.toBeInTheDocument();
  });

  it("an eligible Overview story's Explore-evidence link preserves the selected league season and resolves to a real local tab", async () => {
    const org = await createTestOrganisation(testDb);
    const group = await createTestGroup(testDb, org.id);
    const team = await createTestTeam(testDb, org.id, group.id);
    const player = await createTestPlayer(testDb, org.id, team.id);
    const season = await createTestSeason(testDb, org.id);
    const leagueSeason = await createTestLeagueSeason(testDb, org.id, group.id, season.id);
    auth.updateOrganisationId(org.id);

    await testDb.developmentThread.create({
      data: { organisationId: org.id, playerId: player.id, focus: "Passing range", status: "ACTIVE", category: "BALL_CONTROL" },
    });

    await renderSeasonPage(org.slug, { leagueSeasonId: leagueSeason.id });

    // This fixture also has one player with no core-team opportunity, so the Opportunity-
    // distribution story is eligible too -- assert on the specific story's own link, not an
    // assumed single match.
    const links = screen.getAllByRole("link", { name: /explore evidence/i });
    const developmentLink = links.find((l) => l.getAttribute("href")?.includes("tab=development"));
    expect(developmentLink).toBeDefined();
    expect(developmentLink).toHaveAttribute("href", `?leagueSeasonId=${leagueSeason.id}&tab=development`);
  });

  it("preserves the active tab when the season-selection form is submitted (hidden tab field)", async () => {
    const org = await createTestOrganisation(testDb);
    const group = await createTestGroup(testDb, org.id);
    const season = await createTestSeason(testDb, org.id);
    const seasonOne = await createTestLeagueSeason(testDb, org.id, group.id, season.id, { name: "Season one", startDate: new Date("2026-01-01"), endDate: new Date("2026-06-01") });
    await createTestLeagueSeason(testDb, org.id, group.id, season.id, { name: "Season two", startDate: new Date("2027-01-01"), endDate: new Date("2027-06-01") });
    auth.updateOrganisationId(org.id);

    const { container } = await renderSeasonPage(org.slug, { leagueSeasonId: seasonOne.id, tab: "development" });

    const hiddenTabInput = container.querySelector('input[name="tab"]') as HTMLInputElement | null;
    expect(hiddenTabInput).not.toBeNull();
    expect(hiddenTabInput!.value).toBe("development");
  });
});
