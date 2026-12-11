// Gate G AU-E3 — real-database verification of `getSeasonReviewData()`, Season Review's
// production source-data assembly. Before this file existed, the only coverage of this module
// was through hand-built `SeasonReviewViewModelInput` fixtures (`season-review-view-model.test.ts`,
// the Gate E W3 UI Lab fixtures) — none of those prove the real Prisma-backed assembly that feeds
// the pure selector actually computes correct, season-scoped facts. This file exercises the real
// function directly against a disposable Postgres database, the same pattern as
// `match-detail-page-identity.test.ts` (Gate G AU-B3a).
//
// Three real, independently-rooted findings are pinned here as disclosed, not-fixed-in-this-PR
// gaps (see docs/architecture/experience-convergence/GATE_G_STATUS.md "AU-E3" for the full
// writeup and the filed issue numbers) rather than silently assumed correct. Keep them
// distinguishable -- they are three separate data-scoping defects, not one generic "Season Review
// scoping is wrong" problem:
//
// 1. `getSeasonPlayerRoundMatrix()` (src/lib/selection/get-season-overview.ts) scopes its
//    `totalPlayers` population by `coreTeam.organisationId` only, never by the selected league
//    season's `footballGroupId` — a different football group's active players leak into the
//    Opportunity-distribution denominator. This function is shared beyond Season Review (the
//    production Season matrix / Opportunity tab also reads it), so fixing it is out of this
//    bounded unit's scope. Filed as issue #896.
// 2. `findRecentLockedMatches()` (src/lib/evidence/qualitative-evidence-service.ts), which
//    `getSeasonReviewData()` uses for the recurring-team-patterns story, is a 42-day rolling
//    window ending at the reviewed league season's `endDate` — not a `matchRound.leagueSeasonId`
//    membership filter. A different league season's locked match for the same team, within that
//    window, is attributed to the reviewed season's recurring-pattern evidence. This function is
//    shared with `post_match_review`/`weekly_team_review`, so fixing it is likewise out of scope.
//    Filed as issue #897.
// 3. `getSeasonReviewData()`'s own `teams` query, inside this very file (not a shared function
//    elsewhere), scopes by `organisationId` only, never by the selected league season's
//    `footballGroupId` — an unrelated football group's team leaks into `SeasonReviewData.teams`,
//    `teamsConsidered`, the per-team recurring-pattern loop, and the per-team development-cycle-
//    review query. Unlike #896/#897, this query lives inside AU-E3's own named data-assembly
//    module — not fixed here anyway because the correct historical-team-membership/archival
//    contract needs to be reconciled before changing this behavior, not because the code belongs
//    to someone else. Filed as issue #899.
import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { setupTestDb, teardownTestDb, cleanTestDb, getTestDb } from "@/test/test-db";
import {
  createTestOrganisation,
  createTestGroup,
  createTestTeam,
  createTestPlayer,
  createTestSeason,
  createTestLeagueSeason,
  createTestRound,
  createTestMatch,
} from "@/test/support/factories";
import { getSeasonReviewData } from "../get-season-review-data";

vi.mock("@/lib/db", () => ({
  get db() {
    return getTestDb();
  },
}));

let testDb: PrismaClient;

describe("getSeasonReviewData (Gate G AU-E3 — real production source-data assembly)", () => {
  beforeAll(async () => {
    testDb = await setupTestDb();
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  beforeEach(async () => {
    await cleanTestDb(testDb);
  });

  it("returns null for a league season that does not belong to the given organisation (tenant scoping)", async () => {
    const orgA = await createTestOrganisation(testDb);
    const orgB = await createTestOrganisation(testDb);
    const groupB = await createTestGroup(testDb, orgB.id);
    const seasonB = await createTestSeason(testDb, orgB.id);
    const leagueSeasonB = await createTestLeagueSeason(testDb, orgB.id, groupB.id, seasonB.id);

    const result = await getSeasonReviewData(orgA.id, leagueSeasonB.id);
    expect(result).toBeNull();
  });

  it("reconciles opportunity, movement, and support counts with their underlying records for a single, cleanly-scoped season", async () => {
    const org = await createTestOrganisation(testDb);
    const group = await createTestGroup(testDb, org.id);
    const teamA = await createTestTeam(testDb, org.id, group.id, { name: "Team A" });
    const teamB = await createTestTeam(testDb, org.id, group.id, { name: "Team B" });
    // p2 is intentionally never selected -- it is the "without core opportunity" player below.
    const [p1, _p2, p3] = await Promise.all([
      createTestPlayer(testDb, org.id, teamA.id),
      createTestPlayer(testDb, org.id, teamA.id),
      createTestPlayer(testDb, org.id, teamB.id),
    ]);
    const season = await createTestSeason(testDb, org.id);
    const leagueSeason = await createTestLeagueSeason(testDb, org.id, group.id, season.id, {
      startDate: new Date("2027-01-01"),
      endDate: new Date("2027-06-01"),
    });
    const round = await createTestRound(testDb, org.id, leagueSeason.id, { status: "FINALIZED" });
    const matchA = await createTestMatch(testDb, org.id, round.id, teamA.id, null, { startsAt: new Date("2027-03-01T10:00:00Z") });

    // p1 has a core appearance; p2 has none (counts toward "without core opportunity"); p3
    // (a different team, same season) moves to Team A as SUPPORT -- a real movement-ledger row.
    await testDb.selection.create({
      data: { matchId: matchA.id, matchRoundId: round.id, playerId: p1.id, role: "CORE", status: "FINALIZED", organisationId: org.id },
    });
    await testDb.selection.create({
      data: { matchId: matchA.id, matchRoundId: round.id, playerId: p3.id, role: "SUPPORT", status: "FINALIZED", organisationId: org.id },
    });
    await testDb.movementLedger.create({
      data: {
        matchRoundId: round.id,
        matchId: matchA.id,
        playerId: p3.id,
        fromTeamId: teamB.id,
        toTeamId: teamA.id,
        role: "SUPPORT",
        isDraft: false,
        organisationId: org.id,
      },
    });

    const data = await getSeasonReviewData(org.id, leagueSeason.id);
    expect(data).not.toBeNull();

    // Opportunity denominator matches the real active-player population this org has (3 players).
    expect(data!.overviewInput.opportunityDistribution.totalPlayers).toBe(3);
    expect(data!.overviewInput.opportunityDistribution.playersWithoutCoreOpportunity).toBe(2); // p2, p3

    // Movement/support reconciles: the Overview's aggregate equals the Teams tab's own sum.
    expect(data!.movementPaths).toHaveLength(1);
    expect(data!.overviewInput.supportMovementConcentration.distinctMovementPaths).toBe(data!.movementPaths.length);
    expect(data!.overviewInput.supportMovementConcentration.totalMovements).toBe(
      data!.movementPaths.reduce((sum, p) => sum + p.count, 0),
    );
    const teamASummary = data!.teams.find((t) => t.teamId === teamA.id)!;
    const teamBSummary = data!.teams.find((t) => t.teamId === teamB.id)!;
    expect(teamASummary.supportReceived).toBe(1);
    expect(teamBSummary.supportSent).toBe(1);
  });

  it("[disclosed gap, not fixed in this PR — issue #896] includes another football group's active players in the Opportunity-distribution denominator", async () => {
    const org = await createTestOrganisation(testDb);

    const groupU15 = await createTestGroup(testDb, org.id, { name: "U15" });
    const teamU15 = await createTestTeam(testDb, org.id, groupU15.id, { name: "U15 A" });
    const season = await createTestSeason(testDb, org.id);
    const leagueSeasonU15 = await createTestLeagueSeason(testDb, org.id, groupU15.id, season.id);
    await createTestPlayer(testDb, org.id, teamU15.id); // the U15 season's own, genuinely in-scope player

    // A completely unrelated age group under the SAME organisation -- never a participant in the
    // U15 league season under review.
    const groupU17 = await createTestGroup(testDb, org.id, { name: "U17" });
    const teamU17 = await createTestTeam(testDb, org.id, groupU17.id, { name: "U17 A" });
    await createTestPlayer(testDb, org.id, teamU17.id);
    await createTestPlayer(testDb, org.id, teamU17.id);

    const data = await getSeasonReviewData(org.id, leagueSeasonU15.id);
    expect(data).not.toBeNull();

    // Demonstrated, disclosed defect: the real denominator is 3 (U15's one player plus U17's two),
    // not 1 -- getSeasonPlayerRoundMatrix() has no footballGroupId scoping. If this count ever
    // drops to 1, the shared fix has landed and this test (and the GATE_G_STATUS.md record it
    // cites) should be updated together, not left stale.
    expect(data!.overviewInput.opportunityDistribution.totalPlayers).toBe(3);
    expect(data!.overviewInput.opportunityDistribution.playersWithoutCoreOpportunity).toBe(3);
  });

  it("[documented defect, issue #899 — characterization test, NOT desired behavior] includes teams from an unrelated football group in a selected league season's team summaries", async () => {
    // getSeasonReviewData()'s own `teams` query (this file, not a shared function elsewhere) is
    // `db.team.findMany({ where: { organisationId, archivedAt: null }, ... })` -- organisation-
    // wide, never scoped to the selected league season's own football group. This is a distinct
    // root cause from issue #896 (getSeasonPlayerRoundMatrix()'s player population) and issue
    // #897 (findRecentLockedMatches()'s cross-season match window) -- all three are real,
    // independent data-scoping defects, not one generic "Season Review scoping is wrong" problem.
    //
    // EXPECTED (future, correct) behavior: reviewing the U15 league season should return exactly
    // the U15 team(s) -- `teams: [U15 A]`, `teamsConsidered: 1`.
    // ACTUAL (current, defective) behavior, asserted below: the unrelated U17 team leaks in too.
    //
    // This test intentionally asserts the CURRENT INCORRECT output so it stays green until a
    // dedicated fix PR lands. When that fix ships, this test must be updated to assert only the
    // correct U15-scoped team population -- do not leave it asserting defective behavior forever.
    const org = await createTestOrganisation(testDb);

    const groupU15 = await createTestGroup(testDb, org.id, { name: "U15" });
    const teamU15 = await createTestTeam(testDb, org.id, groupU15.id, { name: "U15 A" });
    const season = await createTestSeason(testDb, org.id);
    const leagueSeasonU15 = await createTestLeagueSeason(testDb, org.id, groupU15.id, season.id);

    // A completely unrelated football group under the SAME organisation -- its team never plays
    // in, and has no round/match under, the U15 league season under review.
    const groupU17 = await createTestGroup(testDb, org.id, { name: "U17" });
    const teamU17 = await createTestTeam(testDb, org.id, groupU17.id, { name: "U17 A" });

    const data = await getSeasonReviewData(org.id, leagueSeasonU15.id);
    expect(data).not.toBeNull();

    const teamNames = data!.teams.map((t) => t.teamName).sort();
    // Demonstrated, disclosed defect: both teams come back, not just U15 A.
    expect(teamNames).toEqual(["U15 A", "U17 A"]);
    expect(data!.teams.some((t) => t.teamId === teamU15.id)).toBe(true);
    expect(data!.teams.some((t) => t.teamId === teamU17.id)).toBe(true);
    // teamsConsidered (feeding the Overview's recurringTeamPatterns story and its coverage text)
    // inherits the same unrelated-team inflation: 2, not the correct 1.
    expect(data!.overviewInput.recurringTeamPatterns.teamsConsidered).toBe(2);
  });

  it("[disclosed gap, not fixed in this PR — issue #897] attributes a different league season's locked match to the reviewed season's recurring-pattern story", async () => {
    const org = await createTestOrganisation(testDb);
    const group = await createTestGroup(testDb, org.id);
    const team = await createTestTeam(testDb, org.id, group.id);
    await createTestPlayer(testDb, org.id, team.id);
    const season = await createTestSeason(testDb, org.id);

    // The season under review -- its own match has no qualitative evidence at all.
    const leagueSeasonReviewed = await createTestLeagueSeason(testDb, org.id, group.id, season.id, {
      name: "Reviewed season",
      startDate: new Date("2027-05-01"),
      endDate: new Date("2027-05-20"),
    });
    const roundReviewed = await createTestRound(testDb, org.id, leagueSeasonReviewed.id);
    await createTestMatch(testDb, org.id, roundReviewed.id, team.id, null, { startsAt: new Date("2027-05-10T10:00:00Z") });

    // A DIFFERENT, earlier league season for the same team -- genuinely not part of the reviewed
    // season -- whose own match falls within 42 days before the reviewed season's `endDate`.
    const leagueSeasonOther = await createTestLeagueSeason(testDb, org.id, group.id, season.id, {
      name: "Prior season",
      startDate: new Date("2027-03-01"),
      endDate: new Date("2027-04-15"),
    });
    const roundOther = await createTestRound(testDb, org.id, leagueSeasonOther.id);
    const matchOther1 = await createTestMatch(testDb, org.id, roundOther.id, team.id, null, { startsAt: new Date("2027-04-10T10:00:00Z") });
    const matchOther2 = await createTestMatch(testDb, org.id, roundOther.id, team.id, null, { startsAt: new Date("2027-04-12T10:00:00Z") });

    for (const match of [matchOther1, matchOther2]) {
      await testDb.postMatchReport.create({ data: { matchId: match.id, organisationId: org.id, status: "LOCKED", homeGoals: 1, awayGoals: 0 } });
      const run = await testDb.qualitativeEvidenceExtractionRun.create({
        data: {
          organisationId: org.id,
          sourceType: "TEAM_REFLECTION_NOTE",
          sourceId: `source-${match.id}`,
          sourceFingerprint: `fp-${match.id}`,
          derivationMethod: "DETERMINISTIC",
          status: "SUCCEEDED",
        },
      });
      await testDb.qualitativeEvidenceObservation.create({
        data: {
          organisationId: org.id,
          extractionRunId: run.id,
          teamId: team.id,
          matchId: match.id,
          scope: "TEAM",
          phase: "PRESSING",
          polarity: "WORKING",
          statement: `Pressing worked well in ${match.id}`,
        },
      });
    }

    const data = await getSeasonReviewData(org.id, leagueSeasonReviewed.id);
    expect(data).not.toBeNull();

    // Demonstrated, disclosed defect: the reviewed season's own match has zero qualitative
    // evidence, yet the recurring-pattern story reports a real pattern -- entirely sourced from
    // the OTHER league season's two locked matches, which fall inside the 42-day window ending at
    // the reviewed season's own `endDate`. If this count is ever 0, the shared fix has landed and
    // this test (and the GATE_G_STATUS.md record it cites) should be updated together.
    expect(data!.overviewInput.recurringTeamPatterns.recurringPatternCount).toBe(1);
    const teamSummary = data!.teams.find((t) => t.teamId === team.id)!;
    expect(teamSummary.recurringPatterns).toHaveLength(1);
    expect(teamSummary.recurringPatterns[0]!.phase).toBe("PRESSING");
  });

  it("scopes active development focuses at organisation level, not league-season level — an intentional, documented distinction, not a defect", async () => {
    const org = await createTestOrganisation(testDb);
    const group = await createTestGroup(testDb, org.id);
    const team = await createTestTeam(testDb, org.id, group.id);
    const player = await createTestPlayer(testDb, org.id, team.id);
    const season = await createTestSeason(testDb, org.id);
    const leagueSeason = await createTestLeagueSeason(testDb, org.id, group.id, season.id);

    // Active development thread with no connection to any match or round in this league season --
    // it is a currently-active coaching focus, not a historical fact scoped to this season.
    await testDb.developmentThread.create({
      data: { organisationId: org.id, playerId: player.id, focus: "First touch under pressure", status: "ACTIVE", category: "BALL_CONTROL" },
    });

    const data = await getSeasonReviewData(org.id, leagueSeason.id);
    expect(data).not.toBeNull();
    expect(data!.overviewInput.unresolvedCoachingThemes.activeDevelopmentFocusCount).toBe(1);
    expect(data!.development.activeDevelopmentFocusCount).toBe(1);
  });

  it("scopes AI-sourced unresolved-next-focus insights to this league season's own matches only", async () => {
    const org = await createTestOrganisation(testDb);
    const group = await createTestGroup(testDb, org.id);
    const team = await createTestTeam(testDb, org.id, group.id);
    await createTestPlayer(testDb, org.id, team.id);
    const season = await createTestSeason(testDb, org.id);

    const leagueSeasonA = await createTestLeagueSeason(testDb, org.id, group.id, season.id, { name: "Season A" });
    const roundA = await createTestRound(testDb, org.id, leagueSeasonA.id);
    const matchA = await createTestMatch(testDb, org.id, roundA.id, team.id, null);

    const leagueSeasonB = await createTestLeagueSeason(testDb, org.id, group.id, season.id, { name: "Season B" });
    const roundB = await createTestRound(testDb, org.id, leagueSeasonB.id);
    const matchB = await createTestMatch(testDb, org.id, roundB.id, team.id, null);

    const reviewA = await testDb.aiAdvisorReview.create({
      data: {
        organisationId: org.id,
        scopeType: "MATCH",
        scopeId: matchA.id,
        capability: "POST_MATCH_REVIEW",
        sourceFingerprint: `fp-${matchA.id}`,
        status: "SUCCEEDED",
        contractVersion: "1",
        terminologyVersion: "1",
      },
    });
    const reviewB = await testDb.aiAdvisorReview.create({
      data: {
        organisationId: org.id,
        scopeType: "MATCH",
        scopeId: matchB.id,
        capability: "POST_MATCH_REVIEW",
        sourceFingerprint: `fp-${matchB.id}`,
        status: "SUCCEEDED",
        contractVersion: "1",
        terminologyVersion: "1",
      },
    });
    await testDb.aiAdvisorInsight.create({
      data: {
        organisationId: org.id,
        reviewId: reviewA.id,
        analysisRole: "NEXT_FOCUS",
        state: "ACTIVE",
        kind: "OBSERVATION",
        subjectType: "MATCH",
        subjectId: matchA.id,
        title: "Season A focus",
        body: "...",
        evidenceRefs: [],
      },
    });
    await testDb.aiAdvisorInsight.create({
      data: {
        organisationId: org.id,
        reviewId: reviewB.id,
        analysisRole: "NEXT_FOCUS",
        state: "ACTIVE",
        kind: "OBSERVATION",
        subjectType: "MATCH",
        subjectId: matchB.id,
        title: "Season B focus",
        body: "...",
        evidenceRefs: [],
      },
    });

    const dataA = await getSeasonReviewData(org.id, leagueSeasonA.id);
    expect(dataA!.development.unresolvedNextFocus.map((i) => i.title)).toEqual(["Season A focus"]);

    const dataB = await getSeasonReviewData(org.id, leagueSeasonB.id);
    expect(dataB!.development.unresolvedNextFocus.map((i) => i.title)).toEqual(["Season B focus"]);
  });
});
