import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import {
  setupTestDb,
  teardownTestDb,
  getTestDb,
  seedTestFixture,
  type TestFixtureIds,
} from "@/test/test-db";
import type { OrgFilterMode } from "@/lib/tenancy/resolve-org-filter";
import { getPlayerMatchHistory } from "../get-player-match-history";

let db: PrismaClient;
let fixture: TestFixtureIds;
let orgFilter: OrgFilterMode;
let freshFixtureCounter = 0;

/** `Team.name` is globally unique, not per-organisation — a second `seedTestFixture()` call in
 * the same test file needs team names distinct from the default fixture's ("Bla"/"Hvit"/"Rod"). */
function freshFixtureTeams() {
  freshFixtureCounter += 1;
  return [{ name: `AU-D2 Fixture Team ${freshFixtureCounter}` }];
}

function orgFilterFor(organisationId: string): OrgFilterMode {
  return {
    type: "org",
    filter: { organisationId },
    filterNullable: { organisationId },
    organisationId,
  };
}

vi.mock("@/lib/db", () => ({
  get db() {
    return getTestDb();
  },
}));

/**
 * Atlas Follow-up Phase F8 (Player Detail production migration, `04_PLAYER_DETAIL_CONTRACT.md
 * §5`): `getPlayerMatchHistory()` builds directly on the existing, canonical
 * `getPlayerActualPositionHistory()` (League+Event parity via `ActualPositionInterval`), enriched
 * with each match's opponent name, per-match goals/assists (canonical `Goal`/`Assist` events for
 * League — per AGENTS.md's "Canonical data truth" — and `EventGoalEvent`/`EventAssistEvent` for
 * Event), and the planned selection role for League matches.
 */
describe("getPlayerMatchHistory", () => {
  beforeAll(async () => {
    db = await setupTestDb();
    fixture = await seedTestFixture(db);
    orgFilter = {
      type: "org",
      filter: { organisationId: fixture.organisationId },
      filterNullable: { organisationId: fixture.organisationId },
      organisationId: fixture.organisationId,
    };
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  it("returns an empty array when the player has no recorded actual position intervals", async () => {
    const player = fixture.players[0];
    const result = await getPlayerMatchHistory(player.id, orgFilter);
    expect(result).toEqual([]);
  });

  it("resolves a League match's opponent name and total minutes across its intervals", async () => {
    const player = fixture.players[1];
    const matchId = Object.values(fixture.matches)[0];

    await db.actualPositionInterval.create({
      data: {
        organisationId: fixture.organisationId,
        matchId,
        playerId: player.id,
        position: "CM",
        startedAtMs: 0,
        endedAtMs: 20 * 60 * 1000,
        source: "STARTING_LINEUP",
      },
    });
    await db.actualPositionInterval.create({
      data: {
        organisationId: fixture.organisationId,
        matchId,
        playerId: player.id,
        position: "CM",
        startedAtMs: 20 * 60 * 1000,
        endedAtMs: 40 * 60 * 1000,
        source: "STARTING_LINEUP",
      },
    });

    const match = await db.match.findUniqueOrThrow({ where: { id: matchId }, select: { opponent: true } });

    const result = await getPlayerMatchHistory(player.id, orgFilter);
    const row = result.find((r) => r.matchKey === matchId);

    expect(row).toBeDefined();
    expect(row!.source).toBe("LEAGUE_MATCH");
    expect(row!.opponentOrEventName).toBe(match.opponent);
    expect(row!.minutes).toBe(40);
    expect(row!.actualPositions).toEqual(["CM"]);
  });

  it("orders actualPositions by minutes played, descending", async () => {
    const player = fixture.players[2];
    const matchId = Object.values(fixture.matches)[1];

    await db.actualPositionInterval.create({
      data: {
        organisationId: fixture.organisationId,
        matchId,
        playerId: player.id,
        position: "RB",
        startedAtMs: 0,
        endedAtMs: 10 * 60 * 1000,
        source: "STARTING_LINEUP",
      },
    });
    await db.actualPositionInterval.create({
      data: {
        organisationId: fixture.organisationId,
        matchId,
        playerId: player.id,
        position: "CB",
        startedAtMs: 10 * 60 * 1000,
        endedAtMs: 40 * 60 * 1000,
        source: "POSITION_SWAP",
      },
    });

    const result = await getPlayerMatchHistory(player.id, orgFilter);
    const row = result.find((r) => r.matchKey === matchId);

    expect(row!.actualPositions).toEqual(["CB", "RB"]);
  });

  it("counts goals and assists from locked report events and resolves the planned role", async () => {
    const player = fixture.players[3];
    const matchId = Object.values(fixture.matches)[2];

    await db.actualPositionInterval.create({
      data: {
        organisationId: fixture.organisationId,
        matchId,
        playerId: player.id,
        position: "ST",
        startedAtMs: 0,
        endedAtMs: 30 * 60 * 1000,
        source: "STARTING_LINEUP",
      },
    });
    const match = await db.match.findUniqueOrThrow({ where: { id: matchId }, select: { matchRoundId: true, teamId: true } });
    await db.selection.create({
      data: {
        organisationId: fixture.organisationId,
        matchId,
        matchRoundId: match.matchRoundId,
        playerId: player.id,
        role: "SUPPORT",
        status: "FINALIZED",
      },
    });
    const report = await db.postMatchReport.create({
      data: {
        organisationId: fixture.organisationId,
        matchId,
        status: "LOCKED",
      },
    });
    await db.goal.create({
      data: { organisationId: fixture.organisationId, reportId: report.id, playerId: player.id, minute: 12 },
    });
    await db.goal.create({
      data: { organisationId: fixture.organisationId, reportId: report.id, playerId: player.id, minute: 25 },
    });
    await db.assist.create({
      data: { organisationId: fixture.organisationId, reportId: report.id, playerId: player.id },
    });

    const result = await getPlayerMatchHistory(player.id, orgFilter);
    const row = result.find((r) => r.matchKey === matchId);

    expect(row!.goals).toBe(2);
    expect(row!.assists).toBe(1);
    expect(row!.plannedRole).toBe("SUPPORT");
  });

  /**
   * Gate G AU-D2: a match can be a confirmed appearance (report REPORTED/LOCKED, attendance
   * recorded) with zero `ActualPositionInterval` rows at all — e.g. the match was never
   * Live-Reported and no lineup existed to derive intervals from. Before this fix, such a match
   * was entirely invisible to `getPlayerMatchHistory()`, even though it already counted toward
   * `getPlayerAllTimeStats()`'s season totals (`effective-participation.ts`).
   */
  it("surfaces a confirmed League appearance with unknown minutes and position when no interval exists", async () => {
    const own = await seedTestFixture(db, { createOrganisation: true, teams: freshFixtureTeams(), rotationPaths: [] });
    const player = own.players[0];
    const matchId = Object.values(own.matches)[0];

    const report = await db.postMatchReport.create({
      data: { organisationId: own.organisationId, matchId, status: "REPORTED" },
    });
    await db.postMatchPlayerActual.create({
      data: {
        organisationId: own.organisationId,
        matchId,
        reportId: report.id,
        playerId: player.id,
        attendanceStatus: "PRESENT",
      },
    });

    const ownOrgFilter = orgFilterFor(own.organisationId);
    const result = await getPlayerMatchHistory(player.id, ownOrgFilter);
    const row = result.find((r) => r.matchKey === matchId);

    expect(row).toBeDefined();
    expect(row!.source).toBe("LEAGUE_MATCH");
    expect(row!.minutes).toBeNull();
    expect(row!.actualPositions).toEqual([]);
    expect(row!.startedAtKickoff).toBe(false);
  });

  it("does not surface a League appearance whose report is still DRAFT", async () => {
    const own = await seedTestFixture(db, { createOrganisation: true, teams: freshFixtureTeams(), rotationPaths: [] });
    const player = own.players[0];
    const matchId = Object.values(own.matches)[0];

    const report = await db.postMatchReport.create({
      data: { organisationId: own.organisationId, matchId, status: "DRAFT" },
    });
    await db.postMatchPlayerActual.create({
      data: {
        organisationId: own.organisationId,
        matchId,
        reportId: report.id,
        playerId: player.id,
        attendanceStatus: "PRESENT",
      },
    });

    const ownOrgFilter = orgFilterFor(own.organisationId);
    const result = await getPlayerMatchHistory(player.id, ownOrgFilter);
    expect(result.find((r) => r.matchKey === matchId)).toBeUndefined();
  });

  it("does not surface a League appearance recorded as NO_SHOW", async () => {
    const own = await seedTestFixture(db, { createOrganisation: true, teams: freshFixtureTeams(), rotationPaths: [] });
    const player = own.players[0];
    const matchId = Object.values(own.matches)[0];

    const report = await db.postMatchReport.create({
      data: { organisationId: own.organisationId, matchId, status: "REPORTED" },
    });
    await db.postMatchPlayerActual.create({
      data: {
        organisationId: own.organisationId,
        matchId,
        reportId: report.id,
        playerId: player.id,
        attendanceStatus: "NO_SHOW",
      },
    });

    const ownOrgFilter = orgFilterFor(own.organisationId);
    const result = await getPlayerMatchHistory(player.id, ownOrgFilter);
    expect(result.find((r) => r.matchKey === matchId)).toBeUndefined();
  });

  /**
   * PR #883 remediation, F883-01: `UNKNOWN` attendance is an unresolved record, not a confirmed
   * appearance — even though a report can (per `report-domain.ts`/`completeReport()`) only reach
   * REPORTED/LOCKED with `UNKNOWN` attendance outside the normal write path (legacy/import data,
   * a scenario the data-integrity auditor's `REPORTED_REPORT_HAS_UNKNOWN_ATTENDANCE` finding
   * already recognizes). This loader must never convert that unresolved state into "played".
   */
  it("does not surface a League appearance with UNKNOWN attendance on a REPORTED report", async () => {
    const own = await seedTestFixture(db, { createOrganisation: true, teams: freshFixtureTeams(), rotationPaths: [] });
    const player = own.players[0];
    const matchId = Object.values(own.matches)[0];

    const report = await db.postMatchReport.create({
      data: { organisationId: own.organisationId, matchId, status: "REPORTED" },
    });
    await db.postMatchPlayerActual.create({
      data: {
        organisationId: own.organisationId,
        matchId,
        reportId: report.id,
        playerId: player.id,
        attendanceStatus: "UNKNOWN",
      },
    });

    const ownOrgFilter = orgFilterFor(own.organisationId);
    const result = await getPlayerMatchHistory(player.id, ownOrgFilter);
    expect(result.find((r) => r.matchKey === matchId)).toBeUndefined();
  });

  it("does not surface a League appearance with UNKNOWN attendance on a LOCKED report", async () => {
    const own = await seedTestFixture(db, { createOrganisation: true, teams: freshFixtureTeams(), rotationPaths: [] });
    const player = own.players[0];
    const matchId = Object.values(own.matches)[0];

    const report = await db.postMatchReport.create({
      data: { organisationId: own.organisationId, matchId, status: "LOCKED" },
    });
    await db.postMatchPlayerActual.create({
      data: {
        organisationId: own.organisationId,
        matchId,
        reportId: report.id,
        playerId: player.id,
        attendanceStatus: "UNKNOWN",
      },
    });

    const ownOrgFilter = orgFilterFor(own.organisationId);
    const result = await getPlayerMatchHistory(player.id, ownOrgFilter);
    expect(result.find((r) => r.matchKey === matchId)).toBeUndefined();
  });

  it("does not surface an Event appearance with UNKNOWN attendance", async () => {
    const own = await seedTestFixture(db, { createOrganisation: true, teams: freshFixtureTeams(), rotationPaths: [] });
    const event = await db.event.create({
      data: {
        name: "AU-D2 UNKNOWN Attendance Cup",
        eventType: "CUP",
        startsAt: new Date("2026-04-01T09:00:00Z"),
        endsAt: new Date("2026-04-01T17:00:00Z"),
        gameFormat: "SEVEN_A_SIDE",
        organisationId: own.organisationId,
        footballGroupId: own.footballGroupId,
      },
    });
    const squad = await db.eventSquad.create({
      data: { eventId: event.id, name: "Squad", intent: "COMPETITIVE", targetSize: 7, organisationId: own.organisationId },
    });
    const eventMatch = await db.eventMatch.create({
      data: {
        eventId: event.id,
        eventSquadId: squad.id,
        category: "CUP",
        opponentName: "Visiting FC",
        startsAt: new Date("2026-04-01T10:00:00Z"),
        organisationId: own.organisationId,
      },
    });
    const report = await db.eventPostMatchReport.create({
      data: { eventMatchId: eventMatch.id, status: "REPORTED", organisationId: own.organisationId },
    });
    const player = own.players[0];
    await db.eventPostMatchPlayer.create({
      data: {
        organisationId: own.organisationId,
        reportId: report.id,
        playerId: player.id,
        attendanceStatus: "UNKNOWN",
        minutesPlayed: 10,
      },
    });

    const ownOrgFilter = orgFilterFor(own.organisationId);
    const result = await getPlayerMatchHistory(player.id, ownOrgFilter);
    expect(result.find((r) => r.matchKey === eventMatch.id)).toBeUndefined();
  });

  /**
   * F883-01's documented, intentional divergence: this loader is stricter than
   * `effective-participation.ts`'s season totals for `UNKNOWN` attendance. Left unchanged (not
   * this PR's to retroactively correct) — this test pins down and proves the divergence rather
   * than leaving it an unverified claim in a comment.
   */
  it("diverges from getPlayerAllTimeStats() for UNKNOWN attendance by design", async () => {
    const own = await seedTestFixture(db, { createOrganisation: true, teams: freshFixtureTeams(), rotationPaths: [] });
    const player = own.players[0];
    const matchId = Object.values(own.matches)[0];

    const report = await db.postMatchReport.create({
      data: { organisationId: own.organisationId, matchId, status: "LOCKED" },
    });
    await db.postMatchPlayerActual.create({
      data: {
        organisationId: own.organisationId,
        matchId,
        reportId: report.id,
        playerId: player.id,
        attendanceStatus: "UNKNOWN",
      },
    });

    const ownOrgFilter = orgFilterFor(own.organisationId);
    const historyResult = await getPlayerMatchHistory(player.id, ownOrgFilter);
    expect(historyResult.find((r) => r.matchKey === matchId)).toBeUndefined();

    const { getPlayerAllTimeStats } = await import("@/lib/selection/effective-participation");
    const seasonStats = await getPlayerAllTimeStats(player.id);
    expect(seasonStats.actualAppearances).toBe(1);
  });

  /**
   * Lifecycle eligibility (PR #883 remediation, F883-05): a cancelled match, or one that has not
   * yet kicked off, must never present as a completed player appearance — via EITHER the
   * confirmed-attendance fallback OR an interval-backed row. The persisted report/attendance/
   * interval records may themselves be inconsistent with the match's own lifecycle facts (legacy
   * data, import, direct repair); this loader never modifies that data, it only declines to
   * present it as a completed historical appearance. All times below are explicit, deterministic
   * `now` values passed to `getPlayerMatchHistory()` — never the real wall clock.
   */
  describe("lifecycle eligibility (F883-05)", () => {
    const NOW = new Date("2026-06-15T12:00:00Z");
    const PAST = new Date("2026-06-01T10:00:00Z");
    const FUTURE = new Date("2026-07-01T10:00:00Z");

    it("includes a past match, PRESENT attendance, completed report (confirmed-attendance path)", async () => {
      const own = await seedTestFixture(db, { createOrganisation: true, teams: freshFixtureTeams(), rotationPaths: [] });
      const player = own.players[0];
      const matchId = Object.values(own.matches)[0];
      await db.match.update({ where: { id: matchId }, data: { startsAt: PAST } });

      const report = await db.postMatchReport.create({
        data: { organisationId: own.organisationId, matchId, status: "REPORTED" },
      });
      await db.postMatchPlayerActual.create({
        data: { organisationId: own.organisationId, matchId, reportId: report.id, playerId: player.id, attendanceStatus: "PRESENT" },
      });

      const result = await getPlayerMatchHistory(player.id, orgFilterFor(own.organisationId), 20, NOW);
      expect(result.find((r) => r.matchKey === matchId)).toBeDefined();
    });

    it("excludes a future match, PRESENT attendance, completed report (confirmed-attendance path)", async () => {
      const own = await seedTestFixture(db, { createOrganisation: true, teams: freshFixtureTeams(), rotationPaths: [] });
      const player = own.players[0];
      const matchId = Object.values(own.matches)[0];
      await db.match.update({ where: { id: matchId }, data: { startsAt: FUTURE } });

      const report = await db.postMatchReport.create({
        data: { organisationId: own.organisationId, matchId, status: "REPORTED" },
      });
      await db.postMatchPlayerActual.create({
        data: { organisationId: own.organisationId, matchId, reportId: report.id, playerId: player.id, attendanceStatus: "PRESENT" },
      });

      const result = await getPlayerMatchHistory(player.id, orgFilterFor(own.organisationId), 20, NOW);
      expect(result.find((r) => r.matchKey === matchId)).toBeUndefined();
    });

    it("excludes a cancelled match, PRESENT attendance, completed report (confirmed-attendance path)", async () => {
      const own = await seedTestFixture(db, { createOrganisation: true, teams: freshFixtureTeams(), rotationPaths: [] });
      const player = own.players[0];
      const matchId = Object.values(own.matches)[0];
      await db.match.update({ where: { id: matchId }, data: { startsAt: PAST, status: "CANCELLED" } });

      const report = await db.postMatchReport.create({
        data: { organisationId: own.organisationId, matchId, status: "REPORTED" },
      });
      await db.postMatchPlayerActual.create({
        data: { organisationId: own.organisationId, matchId, reportId: report.id, playerId: player.id, attendanceStatus: "PRESENT" },
      });

      const result = await getPlayerMatchHistory(player.id, orgFilterFor(own.organisationId), 20, NOW);
      expect(result.find((r) => r.matchKey === matchId)).toBeUndefined();
    });

    it("includes a past match with valid actual-position intervals (interval-backed path)", async () => {
      const own = await seedTestFixture(db, { createOrganisation: true, teams: freshFixtureTeams(), rotationPaths: [] });
      const player = own.players[0];
      const matchId = Object.values(own.matches)[0];
      await db.match.update({ where: { id: matchId }, data: { startsAt: PAST } });

      await db.actualPositionInterval.create({
        data: {
          organisationId: own.organisationId,
          matchId,
          playerId: player.id,
          position: "CM",
          startedAtMs: 0,
          endedAtMs: 30 * 60 * 1000,
          source: "STARTING_LINEUP",
        },
      });

      const result = await getPlayerMatchHistory(player.id, orgFilterFor(own.organisationId), 20, NOW);
      const row = result.find((r) => r.matchKey === matchId);
      expect(row).toBeDefined();
      expect(row!.minutes).toBe(30);
    });

    it("excludes a future match with stored actual-position intervals (interval-backed path) — ADR-0164's independence from report completion does not override lifecycle eligibility", async () => {
      const own = await seedTestFixture(db, { createOrganisation: true, teams: freshFixtureTeams(), rotationPaths: [] });
      const player = own.players[0];
      const matchId = Object.values(own.matches)[0];
      await db.match.update({ where: { id: matchId }, data: { startsAt: FUTURE } });

      await db.actualPositionInterval.create({
        data: {
          organisationId: own.organisationId,
          matchId,
          playerId: player.id,
          position: "CM",
          startedAtMs: 0,
          endedAtMs: 30 * 60 * 1000,
          source: "STARTING_LINEUP",
        },
      });

      const result = await getPlayerMatchHistory(player.id, orgFilterFor(own.organisationId), 20, NOW);
      expect(result.find((r) => r.matchKey === matchId)).toBeUndefined();
    });

    it("excludes a cancelled match with stored actual-position intervals (interval-backed path)", async () => {
      const own = await seedTestFixture(db, { createOrganisation: true, teams: freshFixtureTeams(), rotationPaths: [] });
      const player = own.players[0];
      const matchId = Object.values(own.matches)[0];
      await db.match.update({ where: { id: matchId }, data: { startsAt: PAST, status: "CANCELLED" } });

      await db.actualPositionInterval.create({
        data: {
          organisationId: own.organisationId,
          matchId,
          playerId: player.id,
          position: "CM",
          startedAtMs: 0,
          endedAtMs: 30 * 60 * 1000,
          source: "STARTING_LINEUP",
        },
      });

      const result = await getPlayerMatchHistory(player.id, orgFilterFor(own.organisationId), 20, NOW);
      expect(result.find((r) => r.matchKey === matchId)).toBeUndefined();
    });

    it("includes a match whose kickoff was earlier today (not future)", async () => {
      const own = await seedTestFixture(db, { createOrganisation: true, teams: freshFixtureTeams(), rotationPaths: [] });
      const player = own.players[0];
      const matchId = Object.values(own.matches)[0];
      await db.match.update({ where: { id: matchId }, data: { startsAt: new Date("2026-06-15T08:00:00Z") } }); // same day as NOW, earlier

      const report = await db.postMatchReport.create({
        data: { organisationId: own.organisationId, matchId, status: "REPORTED" },
      });
      await db.postMatchPlayerActual.create({
        data: { organisationId: own.organisationId, matchId, reportId: report.id, playerId: player.id, attendanceStatus: "PRESENT" },
      });

      const result = await getPlayerMatchHistory(player.id, orgFilterFor(own.organisationId), 20, NOW);
      expect(result.find((r) => r.matchKey === matchId)).toBeDefined();
    });

    it("treats kickoff exactly equal to now as having kicked off (inclusive boundary, matching hasMatchKickedOff/planning-boundary.ts)", async () => {
      const own = await seedTestFixture(db, { createOrganisation: true, teams: freshFixtureTeams(), rotationPaths: [] });
      const player = own.players[0];
      const matchId = Object.values(own.matches)[0];
      await db.match.update({ where: { id: matchId }, data: { startsAt: NOW } });

      const report = await db.postMatchReport.create({
        data: { organisationId: own.organisationId, matchId, status: "REPORTED" },
      });
      await db.postMatchPlayerActual.create({
        data: { organisationId: own.organisationId, matchId, reportId: report.id, playerId: player.id, attendanceStatus: "PRESENT" },
      });

      const result = await getPlayerMatchHistory(player.id, orgFilterFor(own.organisationId), 20, NOW);
      expect(result.find((r) => r.matchKey === matchId)).toBeDefined();
    });

    it("excludes a match one millisecond in the future of now", async () => {
      const own = await seedTestFixture(db, { createOrganisation: true, teams: freshFixtureTeams(), rotationPaths: [] });
      const player = own.players[0];
      const matchId = Object.values(own.matches)[0];
      await db.match.update({ where: { id: matchId }, data: { startsAt: new Date(NOW.getTime() + 1) } });

      const report = await db.postMatchReport.create({
        data: { organisationId: own.organisationId, matchId, status: "REPORTED" },
      });
      await db.postMatchPlayerActual.create({
        data: { organisationId: own.organisationId, matchId, reportId: report.id, playerId: player.id, attendanceStatus: "PRESENT" },
      });

      const result = await getPlayerMatchHistory(player.id, orgFilterFor(own.organisationId), 20, NOW);
      expect(result.find((r) => r.matchKey === matchId)).toBeUndefined();
    });

    it("excludes a future Event match (confirmed-attendance path) and a cancelled Event match with stored intervals", async () => {
      const own = await seedTestFixture(db, { createOrganisation: true, teams: freshFixtureTeams(), rotationPaths: [] });
      const player = own.players[0];

      // Future Event match, confirmed PRESENT attendance, no interval.
      const futureEvent = await db.event.create({
        data: {
          name: "F883-05 Future Event",
          eventType: "CUP",
          startsAt: FUTURE,
          endsAt: new Date(FUTURE.getTime() + 8 * 60 * 60 * 1000),
          gameFormat: "SEVEN_A_SIDE",
          organisationId: own.organisationId,
          footballGroupId: own.footballGroupId,
        },
      });
      const futureSquad = await db.eventSquad.create({
        data: { eventId: futureEvent.id, name: "Squad", intent: "COMPETITIVE", targetSize: 7, organisationId: own.organisationId },
      });
      const futureEventMatch = await db.eventMatch.create({
        data: {
          eventId: futureEvent.id,
          eventSquadId: futureSquad.id,
          category: "CUP",
          opponentName: "Future FC",
          startsAt: FUTURE,
          organisationId: own.organisationId,
        },
      });
      const futureReport = await db.eventPostMatchReport.create({
        data: { eventMatchId: futureEventMatch.id, status: "REPORTED", organisationId: own.organisationId },
      });
      await db.eventPostMatchPlayer.create({
        data: {
          organisationId: own.organisationId,
          reportId: futureReport.id,
          playerId: player.id,
          attendanceStatus: "PRESENT",
        },
      });

      // Cancelled Event match, valid stored interval.
      const cancelledEvent = await db.event.create({
        data: {
          name: "F883-05 Cancelled Event",
          eventType: "CUP",
          startsAt: PAST,
          endsAt: new Date(PAST.getTime() + 8 * 60 * 60 * 1000),
          gameFormat: "SEVEN_A_SIDE",
          organisationId: own.organisationId,
          footballGroupId: own.footballGroupId,
        },
      });
      const cancelledSquad = await db.eventSquad.create({
        data: { eventId: cancelledEvent.id, name: "Squad", intent: "COMPETITIVE", targetSize: 7, organisationId: own.organisationId },
      });
      const cancelledEventMatch = await db.eventMatch.create({
        data: {
          eventId: cancelledEvent.id,
          eventSquadId: cancelledSquad.id,
          category: "CUP",
          opponentName: "Cancelled FC",
          startsAt: PAST,
          status: "CANCELLED",
          organisationId: own.organisationId,
        },
      });
      await db.actualPositionInterval.create({
        data: {
          organisationId: own.organisationId,
          eventMatchId: cancelledEventMatch.id,
          playerId: player.id,
          position: "CM",
          startedAtMs: 0,
          endedAtMs: 20 * 60 * 1000,
          source: "STARTING_LINEUP",
        },
      });

      const result = await getPlayerMatchHistory(player.id, orgFilterFor(own.organisationId), 20, NOW);
      expect(result.find((r) => r.matchKey === futureEventMatch.id)).toBeUndefined();
      expect(result.find((r) => r.matchKey === cancelledEventMatch.id)).toBeUndefined();
    });

    /**
     * The history-limit buffer fix: `getPlayerActualPositionHistory()` is now requested with a
     * larger candidate pool than the caller's own `limit`, specifically so that lifecycle
     * filtering (applied after that fetch) can drop the newest, ineligible interval-backed match
     * without silently consuming the slot an older, genuinely eligible match should occupy.
     */
    it("does not let a newer cancelled interval-backed match displace an older valid one under a tight limit", async () => {
      const own = await seedTestFixture(db, {
        createOrganisation: true,
        teams: [{ name: "F883-05 Team A" }, { name: "F883-05 Team B" }],
        rotationPaths: [],
        matchDates: {
          "F883-05 Team A": new Date("2026-05-01T10:00:00Z"), // older, valid
          "F883-05 Team B": new Date("2026-06-10T10:00:00Z"), // newer, but cancelled
        },
      });
      const player = own.players[0];
      const olderValidMatchId = own.matches["F883-05 Team A"]!;
      const newerCancelledMatchId = own.matches["F883-05 Team B"]!;
      await db.match.update({ where: { id: newerCancelledMatchId }, data: { status: "CANCELLED" } });

      await db.actualPositionInterval.create({
        data: {
          organisationId: own.organisationId,
          matchId: olderValidMatchId,
          playerId: player.id,
          position: "CM",
          startedAtMs: 0,
          endedAtMs: 30 * 60 * 1000,
          source: "STARTING_LINEUP",
        },
      });
      await db.actualPositionInterval.create({
        data: {
          organisationId: own.organisationId,
          matchId: newerCancelledMatchId,
          playerId: player.id,
          position: "CM",
          startedAtMs: 0,
          endedAtMs: 30 * 60 * 1000,
          source: "STARTING_LINEUP",
        },
      });

      const result = await getPlayerMatchHistory(player.id, orgFilterFor(own.organisationId), 1, NOW);
      expect(result).toHaveLength(1);
      expect(result[0]!.matchKey).toBe(olderValidMatchId);
    });

    /**
     * PR #883 remediation (F883-07, BLOCKING, supersedes F883-05's fixed `Math.max(limit * 2, 40)`
     * oversampling buffer): no FINITE buffer can guarantee "the `limit` newest eligible
     * appearances" against an ARBITRARY number of ineligible candidates newer than the oldest
     * eligible one. This test uses 41 — one more than F883-05's buffer floor of 40 — to prove the
     * buffer itself (not just a larger one) was the wrong fix. It must fail against the F883-05
     * implementation and pass after F883-07's correction (filter the complete candidate set,
     * THEN limit).
     */
    it("returns an older eligible appearance even when more than 40 newer candidates are all cancelled (mandatory F883-07 regression)", async () => {
      const INVALID_COUNT = 41;
      const eligibleTeamName = "F883-07 Eligible Team";
      const invalidTeamName = (i: number) => `F883-07 Invalid Team ${i}`;

      const teams = [{ name: eligibleTeamName }, ...Array.from({ length: INVALID_COUNT }, (_, i) => ({ name: invalidTeamName(i) }))];
      const matchDates: Record<string, Date> = {
        // Oldest — the one genuinely eligible match.
        [eligibleTeamName]: new Date("2026-01-01T10:00:00Z"),
      };
      for (let i = 0; i < INVALID_COUNT; i++) {
        // All 41 strictly newer than the eligible match.
        matchDates[invalidTeamName(i)] = new Date(2026, 5, 1 + (i % 28), 10, 0, 0);
      }

      const own = await seedTestFixture(db, {
        createOrganisation: true,
        teams,
        playersPerTeam: 1,
        rotationPaths: [],
        matchDates,
      });
      const player = own.players[0];
      const eligibleMatchId = own.matches[eligibleTeamName]!;

      await db.actualPositionInterval.create({
        data: {
          organisationId: own.organisationId,
          matchId: eligibleMatchId,
          playerId: player.id,
          position: "CM",
          startedAtMs: 0,
          endedAtMs: 33 * 60 * 1000,
          source: "STARTING_LINEUP",
        },
      });

      const invalidMatchIds: string[] = [];
      for (let i = 0; i < INVALID_COUNT; i++) {
        const invalidMatchId = own.matches[invalidTeamName(i)]!;
        invalidMatchIds.push(invalidMatchId);
        await db.match.update({ where: { id: invalidMatchId }, data: { status: "CANCELLED" } });
        await db.actualPositionInterval.create({
          data: {
            organisationId: own.organisationId,
            matchId: invalidMatchId,
            playerId: player.id,
            position: "CM",
            startedAtMs: 0,
            endedAtMs: 20 * 60 * 1000,
            source: "STARTING_LINEUP",
          },
        });
      }

      const testNow = new Date("2026-07-01T00:00:00Z");
      const result = await getPlayerMatchHistory(player.id, orgFilterFor(own.organisationId), 20, testNow);

      const row = result.find((r) => r.matchKey === eligibleMatchId);
      expect(row).toBeDefined();
      // Canonical evidence preservation: real recorded minutes/positions, not a fallback-only row.
      expect(row!.minutes).toBe(33);
      expect(row!.actualPositions).toEqual(["CM"]);
      expect(row!.source).toBe("LEAGUE_MATCH");

      for (const invalidMatchId of invalidMatchIds) {
        expect(result.find((r) => r.matchKey === invalidMatchId)).toBeUndefined();
      }
    });

    it("surfaces an eligible interval-backed appearance with no completed-attendance record at all (ADR-0164 independence preserved)", async () => {
      const own = await seedTestFixture(db, { createOrganisation: true, teams: freshFixtureTeams(), rotationPaths: [] });
      const player = own.players[0];
      const matchId = Object.values(own.matches)[0];
      await db.match.update({ where: { id: matchId }, data: { startsAt: PAST } });

      // No PostMatchReport, no PostMatchPlayerActual at all -- only the canonical interval.
      await db.actualPositionInterval.create({
        data: {
          organisationId: own.organisationId,
          matchId,
          playerId: player.id,
          position: "RW",
          startedAtMs: 0,
          endedAtMs: 45 * 60 * 1000,
          source: "STARTING_LINEUP",
        },
      });

      const result = await getPlayerMatchHistory(player.id, orgFilterFor(own.organisationId), 20, NOW);
      const row = result.find((r) => r.matchKey === matchId);
      expect(row).toBeDefined();
      expect(row!.minutes).toBe(45);
      expect(row!.actualPositions).toEqual(["RW"]);
    });

    it("returns the newest N eligible appearances from a mixed League-interval + Event-confirmed-only + cancelled set", async () => {
      const own = await seedTestFixture(db, { createOrganisation: true, teams: freshFixtureTeams(), rotationPaths: [] });
      const player = own.players[0];
      const leagueMatchId = Object.values(own.matches)[0];

      // Oldest eligible: League interval-backed, 2026-01-01.
      await db.match.update({ where: { id: leagueMatchId }, data: { startsAt: new Date("2026-01-01T10:00:00Z") } });
      await db.actualPositionInterval.create({
        data: {
          organisationId: own.organisationId,
          matchId: leagueMatchId,
          playerId: player.id,
          position: "CB",
          startedAtMs: 0,
          endedAtMs: 40 * 60 * 1000,
          source: "STARTING_LINEUP",
        },
      });

      // Newest eligible: Event confirmed-attendance-only, 2026-03-01, no interval.
      const event = await db.event.create({
        data: {
          name: "F883-07 Mixed Event",
          eventType: "CUP",
          startsAt: new Date("2026-03-01T09:00:00Z"),
          endsAt: new Date("2026-03-01T17:00:00Z"),
          gameFormat: "SEVEN_A_SIDE",
          organisationId: own.organisationId,
          footballGroupId: own.footballGroupId,
        },
      });
      const squad = await db.eventSquad.create({
        data: { eventId: event.id, name: "Squad", intent: "COMPETITIVE", targetSize: 7, organisationId: own.organisationId },
      });
      const eventMatchId = (
        await db.eventMatch.create({
          data: {
            eventId: event.id,
            eventSquadId: squad.id,
            category: "CUP",
            opponentName: "Mixed FC",
            startsAt: new Date("2026-03-01T10:00:00Z"),
            organisationId: own.organisationId,
          },
        })
      ).id;
      const eventReport = await db.eventPostMatchReport.create({
        data: { eventMatchId, status: "REPORTED", organisationId: own.organisationId },
      });
      await db.eventPostMatchPlayer.create({
        data: { organisationId: own.organisationId, reportId: eventReport.id, playerId: player.id, attendanceStatus: "PRESENT" },
      });

      // Middle, but CANCELLED: must never consume a slot.
      const cancelledEvent = await db.event.create({
        data: {
          name: "F883-07 Cancelled Mixed Event",
          eventType: "CUP",
          startsAt: new Date("2026-02-01T09:00:00Z"),
          endsAt: new Date("2026-02-01T17:00:00Z"),
          gameFormat: "SEVEN_A_SIDE",
          organisationId: own.organisationId,
          footballGroupId: own.footballGroupId,
        },
      });
      const cancelledSquad = await db.eventSquad.create({
        data: { eventId: cancelledEvent.id, name: "Squad", intent: "COMPETITIVE", targetSize: 7, organisationId: own.organisationId },
      });
      const cancelledEventMatchId = (
        await db.eventMatch.create({
          data: {
            eventId: cancelledEvent.id,
            eventSquadId: cancelledSquad.id,
            category: "CUP",
            opponentName: "Should Not Appear FC",
            startsAt: new Date("2026-02-01T10:00:00Z"),
            status: "CANCELLED",
            organisationId: own.organisationId,
          },
        })
      ).id;
      const cancelledReport = await db.eventPostMatchReport.create({
        data: { eventMatchId: cancelledEventMatchId, status: "REPORTED", organisationId: own.organisationId },
      });
      await db.eventPostMatchPlayer.create({
        data: { organisationId: own.organisationId, reportId: cancelledReport.id, playerId: player.id, attendanceStatus: "PRESENT" },
      });

      const testNow = new Date("2026-04-01T00:00:00Z");
      const full = await getPlayerMatchHistory(player.id, orgFilterFor(own.organisationId), 20, testNow);
      expect(full.map((r) => r.matchKey)).toEqual([eventMatchId, leagueMatchId]);
      expect(full.find((r) => r.matchKey === cancelledEventMatchId)).toBeUndefined();

      // Newest N=1 eligible appearance only.
      const limited = await getPlayerMatchHistory(player.id, orgFilterFor(own.organisationId), 1, testNow);
      expect(limited).toHaveLength(1);
      expect(limited[0]!.matchKey).toBe(eventMatchId);
      expect(limited[0]!.minutes).toBeNull();
    });

    it("preserves tenant isolation under lifecycle filtering", async () => {
      const own = await seedTestFixture(db, { createOrganisation: true, teams: freshFixtureTeams(), rotationPaths: [] });
      const other = await seedTestFixture(db, { createOrganisation: true, teams: freshFixtureTeams(), rotationPaths: [] });
      const player = own.players[0];
      const matchId = Object.values(own.matches)[0];
      await db.match.update({ where: { id: matchId }, data: { startsAt: PAST } });

      const report = await db.postMatchReport.create({
        data: { organisationId: own.organisationId, matchId, status: "REPORTED" },
      });
      await db.postMatchPlayerActual.create({
        data: { organisationId: own.organisationId, matchId, reportId: report.id, playerId: player.id, attendanceStatus: "PRESENT" },
      });

      const wrongOrgResult = await getPlayerMatchHistory(player.id, orgFilterFor(other.organisationId), 20, NOW);
      expect(wrongOrgResult).toEqual([]);

      const correctOrgResult = await getPlayerMatchHistory(player.id, orgFilterFor(own.organisationId), 20, NOW);
      expect(correctOrgResult.find((r) => r.matchKey === matchId)).toBeDefined();
    });
  });

  /**
   * Minutes (F883-04): an explicit recorded zero is a known fact and must stay distinguishable
   * from "unknown" — `EventPostMatchPlayer.minutesPlayed: 0` is a real, legitimate value (e.g. a
   * substitute warmed up but the match ended before they entered, per a correction already
   * recorded), not the absence of a value.
   */
  it("preserves an explicit recorded zero minutesPlayed as 0, not null", async () => {
    const own = await seedTestFixture(db, { createOrganisation: true, teams: freshFixtureTeams(), rotationPaths: [] });
    const event = await db.event.create({
      data: {
        name: "AU-D2 Explicit Zero Cup",
        eventType: "CUP",
        startsAt: new Date("2026-04-08T09:00:00Z"),
        endsAt: new Date("2026-04-08T17:00:00Z"),
        gameFormat: "SEVEN_A_SIDE",
        organisationId: own.organisationId,
        footballGroupId: own.footballGroupId,
      },
    });
    const squad = await db.eventSquad.create({
      data: { eventId: event.id, name: "Squad", intent: "COMPETITIVE", targetSize: 7, organisationId: own.organisationId },
    });
    const eventMatch = await db.eventMatch.create({
      data: {
        eventId: event.id,
        eventSquadId: squad.id,
        category: "CUP",
        opponentName: "Visiting FC",
        startsAt: new Date("2026-04-08T10:00:00Z"),
        organisationId: own.organisationId,
      },
    });
    const report = await db.eventPostMatchReport.create({
      data: { eventMatchId: eventMatch.id, status: "LOCKED", organisationId: own.organisationId },
    });
    const player = own.players[0];
    await db.eventPostMatchPlayer.create({
      data: {
        organisationId: own.organisationId,
        reportId: report.id,
        playerId: player.id,
        attendanceStatus: "PRESENT",
        minutesPlayed: 0,
      },
    });

    const ownOrgFilter = orgFilterFor(own.organisationId);
    const result = await getPlayerMatchHistory(player.id, ownOrgFilter);
    const row = result.find((r) => r.matchKey === eventMatch.id);
    expect(row).toBeDefined();
    expect(row!.minutes).toBe(0);
    expect(row!.minutes).not.toBeNull();
  });

  /**
   * History (F883-04): the confirmed-only merge must respect the caller's `limit` the same way
   * the interval-only path always did, and a newer confirmed-only appearance must never be pushed
   * out by an older interval-backed one.
   */
  it("keeps the newest matches under a tight limit, mixing interval and confirmed-only rows correctly", async () => {
    freshFixtureCounter += 1;
    const olderTeamName = `AU-D2 Fixture Team ${freshFixtureCounter}a`;
    const newerTeamName = `AU-D2 Fixture Team ${freshFixtureCounter}b`;
    const own = await seedTestFixture(db, {
      createOrganisation: true,
      teams: [{ name: olderTeamName }, { name: newerTeamName }],
      rotationPaths: [],
      matchDates: {
        [olderTeamName]: new Date("2026-01-01T10:00:00Z"),
        [newerTeamName]: new Date("2026-02-01T10:00:00Z"),
      },
    });
    const player = own.players[0];
    const olderMatchId = own.matches[olderTeamName]!;
    const newerMatchId = own.matches[newerTeamName]!;

    // Older match: interval-backed, confirmed minutes.
    await db.actualPositionInterval.create({
      data: {
        organisationId: own.organisationId,
        matchId: olderMatchId,
        playerId: player.id,
        position: "CM",
        startedAtMs: 0,
        endedAtMs: 30 * 60 * 1000,
        source: "STARTING_LINEUP",
      },
    });
    const olderReport = await db.postMatchReport.create({
      data: { organisationId: own.organisationId, matchId: olderMatchId, status: "LOCKED" },
    });
    await db.postMatchPlayerActual.create({
      data: {
        organisationId: own.organisationId,
        matchId: olderMatchId,
        reportId: olderReport.id,
        playerId: player.id,
        attendanceStatus: "PRESENT",
      },
    });

    // Newer match: confirmed attendance, no interval at all.
    const newerReport = await db.postMatchReport.create({
      data: { organisationId: own.organisationId, matchId: newerMatchId, status: "REPORTED" },
    });
    await db.postMatchPlayerActual.create({
      data: {
        organisationId: own.organisationId,
        matchId: newerMatchId,
        reportId: newerReport.id,
        playerId: player.id,
        attendanceStatus: "PRESENT",
      },
    });

    const ownOrgFilter = orgFilterFor(own.organisationId);

    // With room for both, both appear in correct chronological (newest-first) order.
    const full = await getPlayerMatchHistory(player.id, ownOrgFilter, 10);
    expect(full.map((r) => r.matchKey)).toEqual([newerMatchId, olderMatchId]);

    // Under a limit of 1, the newer confirmed-only appearance must win — it is never displaced
    // by the older interval-backed match.
    const limited = await getPlayerMatchHistory(player.id, ownOrgFilter, 1);
    expect(limited).toHaveLength(1);
    expect(limited[0]!.matchKey).toBe(newerMatchId);
    expect(limited[0]!.minutes).toBeNull();
  });

  it("never returns a confirmed appearance under the wrong organisation's filter", async () => {
    const otherOrgFixture = await seedTestFixture(db, { createOrganisation: true, teams: freshFixtureTeams(), rotationPaths: [] });
    const matchId = Object.values(otherOrgFixture.matches)[0];
    const player = otherOrgFixture.players[0];

    const report = await db.postMatchReport.create({
      data: { organisationId: otherOrgFixture.organisationId, matchId, status: "REPORTED" },
    });
    await db.postMatchPlayerActual.create({
      data: {
        organisationId: otherOrgFixture.organisationId,
        matchId,
        reportId: report.id,
        playerId: player.id,
        attendanceStatus: "PRESENT",
      },
    });

    // Same player id, this fixture's organisation filter — must come back empty, not leak
    // the other organisation's confirmed appearance.
    const result = await getPlayerMatchHistory(player.id, orgFilter);
    expect(result).toEqual([]);

    const correctOrgResult = await getPlayerMatchHistory(player.id, orgFilterFor(otherOrgFixture.organisationId));
    expect(correctOrgResult.find((r) => r.matchKey === matchId)).toBeDefined();
  });

  it("does not duplicate a match that has both interval coverage and a confirmed-attendance row", async () => {
    const own = await seedTestFixture(db, { createOrganisation: true, teams: freshFixtureTeams(), rotationPaths: [] });
    const player = own.players[0];
    const matchId = Object.values(own.matches)[0];
    const ownOrgFilter = orgFilterFor(own.organisationId);

    await db.actualPositionInterval.create({
      data: {
        organisationId: own.organisationId,
        matchId,
        playerId: player.id,
        position: "CB",
        startedAtMs: 0,
        endedAtMs: 45 * 60 * 1000,
        source: "STARTING_LINEUP",
      },
    });
    const report = await db.postMatchReport.create({
      data: { organisationId: own.organisationId, matchId, status: "LOCKED" },
    });
    await db.postMatchPlayerActual.create({
      data: {
        organisationId: own.organisationId,
        matchId,
        reportId: report.id,
        playerId: player.id,
        attendanceStatus: "PRESENT",
      },
    });

    const result = await getPlayerMatchHistory(player.id, ownOrgFilter);
    const rows = result.filter((r) => r.matchKey === matchId);

    expect(rows.length).toBe(1);
    expect(rows[0]!.minutes).toBe(45);
    expect(rows[0]!.actualPositions).toEqual(["CB"]);
  });

  describe("Event matches with confirmed attendance but no interval coverage", () => {
    it("reports the recorded minutesPlayed figure when position evidence is unavailable", async () => {
      const event = await db.event.create({
        data: {
          name: "AU-D2 Test Cup",
          eventType: "CUP",
          startsAt: new Date("2026-03-01T09:00:00Z"),
          endsAt: new Date("2026-03-01T17:00:00Z"),
          gameFormat: "SEVEN_A_SIDE",
          organisationId: fixture.organisationId,
          footballGroupId: fixture.footballGroupId,
        },
      });
      const squad = await db.eventSquad.create({
        data: {
          eventId: event.id,
          name: "Squad A",
          intent: "COMPETITIVE",
          targetSize: 7,
          organisationId: fixture.organisationId,
        },
      });
      const eventMatch = await db.eventMatch.create({
        data: {
          eventId: event.id,
          eventSquadId: squad.id,
          category: "CUP",
          opponentName: "Visiting FC",
          startsAt: new Date("2026-03-01T10:00:00Z"),
          organisationId: fixture.organisationId,
        },
      });
      const report = await db.eventPostMatchReport.create({
        data: { eventMatchId: eventMatch.id, status: "REPORTED", organisationId: fixture.organisationId },
      });
      const player = fixture.players[7];
      await db.eventPostMatchPlayer.create({
        data: {
          organisationId: fixture.organisationId,
          reportId: report.id,
          playerId: player.id,
          attendanceStatus: "PRESENT",
          // Mirrors the real write path (`populateEventPlayerActualPositions`): minutesPlayed can
          // be independently non-null while no usable `ActualPositionInterval` exists, e.g. a
          // substitution recorded with an unresolved ("unknown") position — real duration, no
          // position evidence.
          minutesPlayed: 23,
        },
      });

      const result = await getPlayerMatchHistory(player.id, orgFilter);
      const row = result.find((r) => r.matchKey === eventMatch.id);

      expect(row).toBeDefined();
      expect(row!.source).toBe("EVENT_MATCH");
      expect(row!.minutes).toBe(23);
      expect(row!.actualPositions).toEqual([]);
      expect(row!.eventId).toBe(event.id);
    });

    it("reports unknown minutes when minutesPlayed was never recorded either", async () => {
      const event = await db.event.create({
        data: {
          name: "AU-D2 Test Cup 2",
          eventType: "CUP",
          startsAt: new Date("2026-03-08T09:00:00Z"),
          endsAt: new Date("2026-03-08T17:00:00Z"),
          gameFormat: "SEVEN_A_SIDE",
          organisationId: fixture.organisationId,
          footballGroupId: fixture.footballGroupId,
        },
      });
      const squad = await db.eventSquad.create({
        data: {
          eventId: event.id,
          name: "Squad B",
          intent: "COMPETITIVE",
          targetSize: 7,
          organisationId: fixture.organisationId,
        },
      });
      const eventMatch = await db.eventMatch.create({
        data: {
          eventId: event.id,
          eventSquadId: squad.id,
          category: "CUP",
          opponentName: "Visiting FC 2",
          startsAt: new Date("2026-03-08T10:00:00Z"),
          organisationId: fixture.organisationId,
        },
      });
      const report = await db.eventPostMatchReport.create({
        data: { eventMatchId: eventMatch.id, status: "LOCKED", organisationId: fixture.organisationId },
      });
      const player = fixture.players[7];
      await db.eventPostMatchPlayer.create({
        data: {
          organisationId: fixture.organisationId,
          reportId: report.id,
          playerId: player.id,
          attendanceStatus: "PRESENT",
        },
      });

      const result = await getPlayerMatchHistory(player.id, orgFilter);
      const row = result.find((r) => r.matchKey === eventMatch.id);

      expect(row).toBeDefined();
      expect(row!.minutes).toBeNull();
      expect(row!.actualPositions).toEqual([]);
    });

    it("does not surface a LATE_ADDITION Event appearance (matching the existing season-stats rule)", async () => {
      const event = await db.event.create({
        data: {
          name: "AU-D2 Test Cup 3",
          eventType: "CUP",
          startsAt: new Date("2026-03-15T09:00:00Z"),
          endsAt: new Date("2026-03-15T17:00:00Z"),
          gameFormat: "SEVEN_A_SIDE",
          organisationId: fixture.organisationId,
          footballGroupId: fixture.footballGroupId,
        },
      });
      const squad = await db.eventSquad.create({
        data: {
          eventId: event.id,
          name: "Squad C",
          intent: "COMPETITIVE",
          targetSize: 7,
          organisationId: fixture.organisationId,
        },
      });
      const eventMatch = await db.eventMatch.create({
        data: {
          eventId: event.id,
          eventSquadId: squad.id,
          category: "CUP",
          opponentName: "Visiting FC 3",
          startsAt: new Date("2026-03-15T10:00:00Z"),
          organisationId: fixture.organisationId,
        },
      });
      const report = await db.eventPostMatchReport.create({
        data: { eventMatchId: eventMatch.id, status: "REPORTED", organisationId: fixture.organisationId },
      });
      const player = fixture.players[7];
      await db.eventPostMatchPlayer.create({
        data: {
          organisationId: fixture.organisationId,
          reportId: report.id,
          playerId: player.id,
          attendanceStatus: "LATE_ADDITION",
          minutesPlayed: 10,
        },
      });

      const result = await getPlayerMatchHistory(player.id, orgFilter);
      expect(result.find((r) => r.matchKey === eventMatch.id)).toBeUndefined();
    });
  });

  it("reports goals/assists as zero and plannedRole as null for an unplanned appearance", async () => {
    const player = fixture.players[4];
    // One of the two matches the previous tests did not already cover.
    const matchId = Object.values(fixture.matches)[2];
    await db.actualPositionInterval.deleteMany({
      where: { matchId, playerId: player.id },
    });
    await db.selection.deleteMany({
      where: { matchId, playerId: player.id },
    });

    await db.actualPositionInterval.create({
      data: {
        organisationId: fixture.organisationId,
        matchId,
        playerId: player.id,
        position: "LW",
        startedAtMs: 0,
        endedAtMs: 15 * 60 * 1000,
        source: "STARTING_LINEUP",
      },
    });

    const result = await getPlayerMatchHistory(player.id, orgFilter);
    const row = result.find((r) => r.matchKey === matchId);

    expect(row).toBeDefined();
    expect(row!.goals).toBe(0);
    expect(row!.assists).toBe(0);
    expect(row!.plannedRole).toBeNull();
  });
});
