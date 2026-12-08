import "server-only";

import { db } from "@/lib/db";
import type { OrgFilterMode } from "@/lib/tenancy/resolve-org-filter";
import { getPlayerActualPositionHistory } from "@/lib/player-development/position-usage-history";
import { hasMatchKickedOff } from "@/lib/selection/planning-boundary";

/**
 * Player Detail's Matches tab (Atlas Follow-up Phase F8, `04_PLAYER_DETAIL_CONTRACT.md §5`) —
 * "What football has this player actually experienced?" Built directly on the existing, already-
 * canonical `getPlayerActualPositionHistory()` (League+Event parity via `ActualPositionInterval`,
 * ADR-0096/ADR-0104/ADR-0113) rather than a second actual-history query, enriched with each
 * match's opponent name (a cheap, direct field on both `Match` and `EventMatch`), the player's
 * per-match goals/assists (canonical `Goal`/`Assist` events for League — per AGENTS.md's
 * "Canonical data truth" — and `EventGoalEvent`/`EventAssistEvent` for Event), and the planned
 * selection role for League matches (`Selection.role`, DRAFT or FINALIZED — the plan context the
 * actual appearance was recorded under).
 *
 * Deliberately deferred, disclosed scope (per `00_AUTHORITY_AND_EXECUTION_CONTRACT.md §4`, "omit
 * unsupported content cleanly, never fabricate it"): `competitionLabel` — no single canonical
 * "competition name" field exists for a League match today (opponent + date already identify it
 * uniquely for this list). Event matches carry their Event's name via the caller's own
 * league-season/event context, not duplicated here.
 */
export type PlayerMatchHistoryEntry = {
  matchKey: string;
  source: "LEAGUE_MATCH" | "EVENT_MATCH";
  playedAt: Date;
  opponentOrEventName: string;
  /**
   * `null` when the match is a confirmed appearance (see below) with no qualifying
   * `ActualPositionInterval` coverage and no independently recorded minutes figure exists either
   * (Gate G AU-D2) — unknown minutes are never reported as zero.
   */
  minutes: number | null;
  /** Ordered by minutes played at that position, descending — not a chronological in-match sequence. */
  actualPositions: string[];
  goals: number;
  assists: number;
  /** The planned role this match was recorded under — `null` for Event matches and unplanned (helper/emergency) appearances. */
  plannedRole: "CORE" | "SUPPORT" | "DEVELOPMENT" | null;
  /** The player's earliest recorded interval in this match began at match minute 0 — the honest "started" fact. `false` (not "did not start") when unknown. */
  startedAtKickoff: boolean;
  /** For Event matches: the parent Event's id (the Event detail page is the canonical destination). `null` for League. */
  eventId: string | null;
};

export async function getPlayerMatchHistory(
  playerId: string,
  orgFilter: OrgFilterMode,
  limit = 20,
  now: Date = new Date(),
): Promise<PlayerMatchHistoryEntry[]> {
  if (orgFilter.type !== "org") return [];

  // PR #883 remediation (F883-05): lifecycle eligibility (below) is applied AFTER this fetch,
  // which can drop entries -- a cancelled or not-yet-kicked-off match consumed a slot here that
  // an older, genuinely eligible match would otherwise have taken. `getPlayerActualPositionHistory()`'s
  // own underlying query (`getPlayersActualPositionHistory()`) already fetches every interval for
  // the player unconditionally at the DB level and only applies its `queryLimit` as a JS slice
  // afterward (confirmed by reading `position-usage-history.ts` directly) -- so requesting a
  // larger slice here has no additional DB query cost, only a larger in-memory sort/slice over
  // data already fetched. A bounded multiplier (not an unlimited fetch) gives enough headroom for
  // the realistic case (a handful of inconsistent cancelled/future rows among otherwise-recent
  // matches) without ever fetching more rows from the database.
  const usage = await getPlayerActualPositionHistory(playerId, orgFilter, Math.max(limit * 2, 40));

  const intervalLeagueKeys = usage.filter((u) => u.source === "LEAGUE_MATCH").map((u) => u.matchKey);
  const intervalEventKeys = usage.filter((u) => u.source === "EVENT_MATCH").map((u) => u.matchKey);

  // Gate G AU-D2: a match can be a confirmed appearance — `PostMatchReport`/`EventPostMatchReport`
  // reached REPORTED/LOCKED with this player recorded as attending — with zero qualifying
  // `ActualPositionInterval` rows (e.g. Live Reporting was never used and no lineup/rotation data
  // exists to derive intervals from). `getPlayerActualPositionHistory()` alone can never surface
  // such a match at all.
  //
  // PR #883 remediation (F883-01): League's filter is deliberately stricter than
  // `effective-participation.ts`'s `attendanceStatus: { not: "NO_SHOW" }` (which also admits
  // `UNKNOWN`). By the normal write path, `UNKNOWN` cannot survive to a REPORTED/LOCKED report —
  // `completeReport()` (`src/lib/reports/report-mutations.ts`) refuses the LOCKED transition while
  // any player has `UNKNOWN` attendance, and `REPORTED` is only ever reached by reopening an
  // already-LOCKED report one step back down (`report-domain.ts`'s own comment: "no current writer
  // produces [REPORTED] [from DRAFT]"), which does not touch `playerActuals`. So in the normal
  // path, `{ not: "NO_SHOW" }` and `{ equals: "PRESENT" }` are equivalent for a REPORTED/LOCKED
  // report. They are NOT equivalent for data that reached that state outside the normal write path
  // (legacy data, import, direct repair) — the data-integrity auditor
  // (`src/lib/data-integrity/audit-data-integrity.ts`'s `REPORTED_REPORT_HAS_UNKNOWN_ATTENDANCE`,
  // `ERROR` severity) already treats exactly this combination as a recognized integrity violation
  // whose explicit recommended action is "Resolve attendance before trusting appearance counts. Do
  // not automatically convert UNKNOWN." This loader follows that same rule: an unresolved
  // attendance record is never treated as a confirmed appearance here, even though
  // `effective-participation.ts`'s season totals (left unchanged — a separate, pre-existing
  // surface, not this PR's to retroactively correct) still would. A residual mismatch between this
  // loader's confirmed-only count and `getPlayerAllTimeStats()`'s season total therefore remains
  // possible if and only if such an integrity violation already exists in the data; that is a
  // signal to run the data-integrity audit and repair the underlying report, not a bug in either
  // reader. See `GATE_G_STATUS.md` for the full disposition.
  const [leagueConfirmedOnly, eventConfirmedOnly] = await Promise.all([
    db.postMatchPlayerActual.findMany({
      where: {
        playerId,
        organisationId: orgFilter.organisationId,
        attendanceStatus: "PRESENT",
        matchId: { notIn: intervalLeagueKeys },
        report: { status: { in: ["REPORTED", "LOCKED"] } },
      },
      select: { matchId: true },
    }),
    db.eventPostMatchPlayer.findMany({
      where: {
        playerId,
        organisationId: orgFilter.organisationId,
        attendanceStatus: "PRESENT",
        report: { status: { in: ["REPORTED", "LOCKED"] }, eventMatchId: { notIn: intervalEventKeys } },
      },
      // `minutesPlayed` is itself only ever backfilled FROM this same match's actual-position
      // intervals (`populateEventPlayerActualPositions`, `src/lib/evidence/actual-timeline.ts`) —
      // it is not an independent human-entered figure. It can still legitimately be non-null here:
      // the backfill only excludes `BENCH` intervals, not `"unknown"`-position ones, so a player
      // whose only interval has an unresolved position (a substitution recorded without a known
      // in/out slot) gets real recorded minutes with no usable position evidence. Reading it is
      // honest reuse of an already-persisted fact, never a fabrication.
      select: { minutesPlayed: true, report: { select: { eventMatchId: true } } },
    }),
  ]);

  const leagueConfirmedOnlyKeys = [...new Set(leagueConfirmedOnly.map((a) => a.matchId))];
  const eventConfirmedMinutesByKey = new Map<string, number | null>();
  for (const a of eventConfirmedOnly) {
    if (!eventConfirmedMinutesByKey.has(a.report.eventMatchId)) {
      eventConfirmedMinutesByKey.set(a.report.eventMatchId, a.minutesPlayed);
    }
  }
  const eventConfirmedOnlyKeys = [...eventConfirmedMinutesByKey.keys()];

  if (usage.length === 0 && leagueConfirmedOnlyKeys.length === 0 && eventConfirmedOnlyKeys.length === 0) return [];

  const leagueKeys = [...new Set([...intervalLeagueKeys, ...leagueConfirmedOnlyKeys])];
  const eventKeys = [...new Set([...intervalEventKeys, ...eventConfirmedOnlyKeys])];

  const [leagueMatches, eventMatches, leagueGoals, leagueAssists, leagueSelections, eventGoals, eventAssists] =
    await Promise.all([
      leagueKeys.length > 0
        ? db.match.findMany({
            where: { id: { in: leagueKeys }, organisationId: orgFilter.organisationId },
            select: { id: true, opponent: true, startsAt: true, status: true },
          })
        : Promise.resolve([]),
      eventKeys.length > 0
        ? db.eventMatch.findMany({
            where: { id: { in: eventKeys }, organisationId: orgFilter.organisationId },
            select: { id: true, opponentName: true, eventId: true, startsAt: true, status: true },
          })
        : Promise.resolve([]),
      leagueKeys.length > 0
        ? db.goal.findMany({
            where: { playerId, report: { matchId: { in: leagueKeys }, status: { in: ["REPORTED", "LOCKED"] } } },
            select: { id: true, report: { select: { matchId: true } } },
          })
        : Promise.resolve([]),
      leagueKeys.length > 0
        ? db.assist.findMany({
            where: { playerId, report: { matchId: { in: leagueKeys }, status: { in: ["REPORTED", "LOCKED"] } } },
            select: { id: true, report: { select: { matchId: true } } },
          })
        : Promise.resolve([]),
      leagueKeys.length > 0
        ? db.selection.findMany({
            where: { playerId, matchId: { in: leagueKeys }, organisationId: orgFilter.organisationId },
            select: { matchId: true, role: true },
          })
        : Promise.resolve([]),
      eventKeys.length > 0
        ? db.eventGoalEvent.findMany({
            where: { playerId, report: { eventMatchId: { in: eventKeys }, status: { in: ["REPORTED", "LOCKED"] } } },
            select: { id: true, report: { select: { eventMatchId: true } } },
          })
        : Promise.resolve([]),
      eventKeys.length > 0
        ? db.eventAssistEvent.findMany({
            where: { playerId, report: { eventMatchId: { in: eventKeys }, status: { in: ["REPORTED", "LOCKED"] } } },
            select: { id: true, report: { select: { eventMatchId: true } } },
          })
        : Promise.resolve([]),
    ]);

  const leagueOpponentById = new Map(leagueMatches.map((m) => [m.id, m.opponent]));
  const eventOpponentById = new Map(eventMatches.map((m) => [m.id, m.opponentName]));
  const eventEventIdById = new Map(eventMatches.map((m) => [m.id, m.eventId]));
  const leagueStartsAtById = new Map(leagueMatches.map((m) => [m.id, m.startsAt]));
  const eventStartsAtById = new Map(eventMatches.map((m) => [m.id, m.startsAt]));
  const leagueStatusById = new Map(leagueMatches.map((m) => [m.id, m.status]));
  const eventStatusById = new Map(eventMatches.map((m) => [m.id, m.status]));

  // PR #883 remediation (F883-05): a cancelled match, or one that has not yet kicked off, must
  // never present as a completed player appearance — regardless of which path (interval-backed
  // or confirmed-attendance-only) produced the row. The persisted report/interval/attendance
  // records may themselves be inconsistent with the match's own lifecycle facts (legacy data,
  // import, direct repair); this never modifies or deletes that data, it only declines to present
  // it as a completed historical appearance here. `hasMatchKickedOff()` is the same real
  // `startsAt <= now` instant check `planning-boundary.ts` already uses elsewhere (ADR-0101) --
  // never the coarser display-day boundary.
  function isEligibleAppearance(startsAt: Date | null | undefined, status: string | undefined): boolean {
    if (status === "CANCELLED") return false;
    return hasMatchKickedOff(startsAt ?? null, now);
  }

  const leagueGoalCount = new Map<string, number>();
  for (const g of leagueGoals) {
    const matchId = g.report.matchId;
    leagueGoalCount.set(matchId, (leagueGoalCount.get(matchId) ?? 0) + 1);
  }
  const leagueAssistCount = new Map<string, number>();
  for (const a of leagueAssists) {
    const matchId = a.report.matchId;
    leagueAssistCount.set(matchId, (leagueAssistCount.get(matchId) ?? 0) + 1);
  }
  const eventGoalCount = new Map<string, number>();
  for (const g of eventGoals) {
    const matchId = g.report.eventMatchId;
    eventGoalCount.set(matchId, (eventGoalCount.get(matchId) ?? 0) + 1);
  }
  const eventAssistCount = new Map<string, number>();
  for (const a of eventAssists) {
    const matchId = a.report.eventMatchId;
    eventAssistCount.set(matchId, (eventAssistCount.get(matchId) ?? 0) + 1);
  }
  const leagueRoleById = new Map<string, PlayerMatchHistoryEntry["plannedRole"]>();
  for (const s of leagueSelections) {
    if (s.role === "CORE" || s.role === "SUPPORT" || s.role === "DEVELOPMENT") {
      // Prefer the first canonical role if multiple rows ever exist (e.g. legacy BACKFILL +
      // CORE pairs); CORE wins as the strongest planned context.
      const existing = leagueRoleById.get(s.matchId);
      if (existing !== "CORE") leagueRoleById.set(s.matchId, s.role);
    }
  }

  const intervalEntries: PlayerMatchHistoryEntry[] = usage.flatMap((u): PlayerMatchHistoryEntry[] => {
    const status = u.source === "LEAGUE_MATCH" ? leagueStatusById.get(u.matchKey) : eventStatusById.get(u.matchKey);
    // Canonical actual-position evidence is independent of report completion (ADR-0164) -- this
    // loader never requires a completed report for an interval-backed row, matching the
    // established history contract. It still must pass the same lifecycle eligibility check as
    // every other row: a cancelled or not-yet-kicked-off match's intervals (inconsistent
    // persisted data) must not present as a completed appearance either.
    if (!isEligibleAppearance(u.playedAt, status)) return [];

    const opponent = u.source === "LEAGUE_MATCH" ? leagueOpponentById.get(u.matchKey) : eventOpponentById.get(u.matchKey);
    const totalMinutes = Object.values(u.minutesByPosition).reduce((sum, m) => sum + m, 0);
    const actualPositions = Object.entries(u.minutesByPosition)
      .sort(([, a], [, b]) => b - a)
      .map(([position]) => position);

    return [
      {
        matchKey: u.matchKey,
        source: u.source,
        playedAt: u.playedAt,
        opponentOrEventName: opponent ?? "Unknown opponent",
        minutes: Math.round(totalMinutes),
        actualPositions,
        goals: u.source === "LEAGUE_MATCH" ? (leagueGoalCount.get(u.matchKey) ?? 0) : (eventGoalCount.get(u.matchKey) ?? 0),
        assists:
          u.source === "LEAGUE_MATCH" ? (leagueAssistCount.get(u.matchKey) ?? 0) : (eventAssistCount.get(u.matchKey) ?? 0),
        plannedRole: u.source === "LEAGUE_MATCH" ? (leagueRoleById.get(u.matchKey) ?? null) : null,
        startedAtKickoff: u.startedAtKickoff,
        eventId: u.source === "LEAGUE_MATCH" ? null : (eventEventIdById.get(u.matchKey) ?? null),
      },
    ];
  });

  // Confirmed appearances with no qualifying interval coverage (see above) — minutes/position
  // evidence is genuinely absent, never backfilled from a plan or approximated from a schedule.
  const leagueConfirmedEntries: PlayerMatchHistoryEntry[] = leagueConfirmedOnlyKeys.flatMap((matchId) => {
    const playedAt = leagueStartsAtById.get(matchId);
    if (!playedAt) return []; // org filter excluded the match — skip defensively, never throw.
    if (!isEligibleAppearance(playedAt, leagueStatusById.get(matchId))) return [];
    return [
      {
        matchKey: matchId,
        source: "LEAGUE_MATCH",
        playedAt,
        opponentOrEventName: leagueOpponentById.get(matchId) ?? "Unknown opponent",
        minutes: null,
        actualPositions: [],
        goals: leagueGoalCount.get(matchId) ?? 0,
        assists: leagueAssistCount.get(matchId) ?? 0,
        plannedRole: leagueRoleById.get(matchId) ?? null,
        startedAtKickoff: false,
        eventId: null,
      },
    ];
  });

  const eventConfirmedEntries: PlayerMatchHistoryEntry[] = eventConfirmedOnlyKeys.flatMap((matchId) => {
    const playedAt = eventStartsAtById.get(matchId);
    if (!playedAt) return [];
    if (!isEligibleAppearance(playedAt, eventStatusById.get(matchId))) return [];
    return [
      {
        matchKey: matchId,
        source: "EVENT_MATCH",
        playedAt,
        opponentOrEventName: eventOpponentById.get(matchId) ?? "Unknown opponent",
        minutes: eventConfirmedMinutesByKey.get(matchId) ?? null,
        actualPositions: [],
        goals: eventGoalCount.get(matchId) ?? 0,
        assists: eventAssistCount.get(matchId) ?? 0,
        plannedRole: null,
        startedAtKickoff: false,
        eventId: eventEventIdById.get(matchId) ?? null,
      },
    ];
  });

  return [...intervalEntries, ...leagueConfirmedEntries, ...eventConfirmedEntries]
    .sort((a, b) => b.playedAt.getTime() - a.playedAt.getTime())
    .slice(0, limit);
}