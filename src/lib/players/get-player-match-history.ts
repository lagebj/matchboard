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

/**
 * The lifecycle-independent, enrichment-independent part of a row — everything this loader can
 * compute from the candidate's own canonical evidence (interval minutes/positions, or the
 * confirmed-attendance fallback's known minutes) plus the one cheap lifecycle fact (`playedAt` +
 * match `status`) needed to decide eligibility (PR #883, F883-05/F883-07). Deliberately excludes
 * `opponentOrEventName`/`goals`/`assists`/`plannedRole` — those require the enrichment queries
 * further down, which must stay scoped to the final, already-limited result (see F883-07 in
 * `GATE_G_STATUS.md` for why).
 */
type CandidateShell = Pick<
  PlayerMatchHistoryEntry,
  "matchKey" | "source" | "playedAt" | "minutes" | "actualPositions" | "startedAtKickoff" | "eventId"
>;

export async function getPlayerMatchHistory(
  playerId: string,
  orgFilter: OrgFilterMode,
  limit = 20,
  now: Date = new Date(),
): Promise<PlayerMatchHistoryEntry[]> {
  if (orgFilter.type !== "org") return [];

  // PR #883 remediation (F883-07, superseding F883-05's fixed oversampling buffer): this
  // loader's own invariant is "the `limit` newest ELIGIBLE appearances", not "the `limit` newest
  // CANDIDATES that happened to survive lifecycle filtering". No finite buffer can guarantee that
  // invariant against an arbitrary number of lifecycle-ineligible candidates newer than the
  // oldest genuinely eligible one — so this now requests the player's COMPLETE interval-backed
  // candidate set via the `"unbounded"` sentinel, never an artificial intermediate cap.
  // `getPlayersActualPositionHistory()`'s own underlying query was already unconditional at the
  // database level for every caller (re-confirmed by reading `position-usage-history.ts` again
  // for this fix) — `"unbounded"` adds no new database query and no new row fetched from
  // `ActualPositionInterval` itself; it only skips that function's own final in-memory slice.
  // What DOES change, honestly: this loader's own candidate set can now be as large as the
  // player's entire interval-backed match history, not a bounded window — see the lifecycle
  // query below for how the rest of this function avoids inheriting that same unbounded cost for
  // its own (more expensive) enrichment queries.
  const usage = await getPlayerActualPositionHistory(playerId, orgFilter, "unbounded");

  const intervalLeagueKeys = usage.filter((u) => u.source === "LEAGUE_MATCH").map((u) => u.matchKey);
  const intervalEventKeys = usage.filter((u) => u.source === "EVENT_MATCH").map((u) => u.matchKey);

  // Gate G AU-D2: a match can be a confirmed appearance — `PostMatchReport`/`EventPostMatchReport`
  // reached REPORTED/LOCKED with this player recorded as attending — with zero qualifying
  // `ActualPositionInterval` rows (e.g. Live Reporting was never used and no lineup/rotation data
  // exists to derive intervals from). `getPlayerActualPositionHistory()` alone can never surface
  // such a match at all. This query was already unbounded (no `take`/limit) before F883-07 and is
  // unchanged here.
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

  // PR #883 remediation (F883-07): the FULL candidate set — every match that could possibly
  // appear, before lifecycle filtering or limiting. Used ONLY for the lifecycle-metadata query
  // immediately below (status + the `playedAt` confirmed-only rows still need). This query's own
  // result size scales with the player's full interval-backed-or-confirmed candidate history, not
  // with `limit` — a real, honest cost increase (two narrow, indexed-by-id columns, plus
  // Event's `eventId` for the href, per candidate match) that this loader did not have before
  // F883-07. It is still the minimum necessary work: eligibility cannot be decided without it.
  const candidateLeagueKeys = [...new Set([...intervalLeagueKeys, ...leagueConfirmedOnlyKeys])];
  const candidateEventKeys = [...new Set([...intervalEventKeys, ...eventConfirmedOnlyKeys])];

  const [leagueLifecycle, eventLifecycle] = await Promise.all([
    candidateLeagueKeys.length > 0
      ? db.match.findMany({
          where: { id: { in: candidateLeagueKeys }, organisationId: orgFilter.organisationId },
          select: { id: true, startsAt: true, status: true },
        })
      : Promise.resolve([]),
    candidateEventKeys.length > 0
      ? db.eventMatch.findMany({
          where: { id: { in: candidateEventKeys }, organisationId: orgFilter.organisationId },
          select: { id: true, startsAt: true, status: true, eventId: true },
        })
      : Promise.resolve([]),
  ]);

  const leagueStartsAtById = new Map(leagueLifecycle.map((m) => [m.id, m.startsAt]));
  const eventStartsAtById = new Map(eventLifecycle.map((m) => [m.id, m.startsAt]));
  const leagueStatusById = new Map(leagueLifecycle.map((m) => [m.id, m.status]));
  const eventStatusById = new Map(eventLifecycle.map((m) => [m.id, m.status]));
  const eventEventIdById = new Map(eventLifecycle.map((m) => [m.id, m.eventId]));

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

  // PR #883 remediation (F883-07): build every candidate's full eligibility-relevant shell —
  // canonical minutes/positions/kickoff fact for interval-backed rows, or the confirmed-attendance
  // fallback's known minutes — filter out lifecycle-ineligible ones, sort newest-first, and ONLY
  // THEN slice to the caller's `limit`. This is the correctness-critical step F883-07 fixes: it
  // operates over the COMPLETE eligible set, so an arbitrary number of ineligible candidates
  // newer than the oldest eligible one can never hide it.
  const intervalShells: CandidateShell[] = usage.flatMap((u): CandidateShell[] => {
    const status = u.source === "LEAGUE_MATCH" ? leagueStatusById.get(u.matchKey) : eventStatusById.get(u.matchKey);
    // Canonical actual-position evidence is independent of report completion (ADR-0164) -- this
    // loader never requires a completed report for an interval-backed row, matching the
    // established history contract. It still must pass the same lifecycle eligibility check as
    // every other row: a cancelled or not-yet-kicked-off match's intervals (inconsistent
    // persisted data) must not present as a completed appearance either.
    if (!isEligibleAppearance(u.playedAt, status)) return [];

    const totalMinutes = Object.values(u.minutesByPosition).reduce((sum, m) => sum + m, 0);
    const actualPositions = Object.entries(u.minutesByPosition)
      .sort(([, a], [, b]) => b - a)
      .map(([position]) => position);

    return [
      {
        matchKey: u.matchKey,
        source: u.source,
        playedAt: u.playedAt,
        minutes: Math.round(totalMinutes),
        actualPositions,
        startedAtKickoff: u.startedAtKickoff,
        eventId: u.source === "EVENT_MATCH" ? (eventEventIdById.get(u.matchKey) ?? null) : null,
      },
    ];
  });

  // Confirmed appearances with no qualifying interval coverage (see above) — minutes/position
  // evidence is genuinely absent, never backfilled from a plan or approximated from a schedule.
  const leagueConfirmedShells: CandidateShell[] = leagueConfirmedOnlyKeys.flatMap((matchId): CandidateShell[] => {
    const playedAt = leagueStartsAtById.get(matchId);
    if (!playedAt) return []; // org filter excluded the match — skip defensively, never throw.
    if (!isEligibleAppearance(playedAt, leagueStatusById.get(matchId))) return [];
    return [
      {
        matchKey: matchId,
        source: "LEAGUE_MATCH",
        playedAt,
        minutes: null,
        actualPositions: [],
        startedAtKickoff: false,
        eventId: null,
      },
    ];
  });

  const eventConfirmedShells: CandidateShell[] = eventConfirmedOnlyKeys.flatMap((matchId): CandidateShell[] => {
    const playedAt = eventStartsAtById.get(matchId);
    if (!playedAt) return [];
    if (!isEligibleAppearance(playedAt, eventStatusById.get(matchId))) return [];
    return [
      {
        matchKey: matchId,
        source: "EVENT_MATCH",
        playedAt,
        minutes: eventConfirmedMinutesByKey.get(matchId) ?? null,
        actualPositions: [],
        startedAtKickoff: false,
        eventId: eventEventIdById.get(matchId) ?? null,
      },
    ];
  });

  const finalShells = [...intervalShells, ...leagueConfirmedShells, ...eventConfirmedShells]
    .sort((a, b) => b.playedAt.getTime() - a.playedAt.getTime())
    .slice(0, limit);

  if (finalShells.length === 0) return [];

  // PR #883 remediation (F883-07): enrichment (opponent name, goals, assists, planned role) is
  // deliberately deferred until AFTER the eligibility filter + sort + limit above, scoped ONLY to
  // `finalShells`'s own match keys — never to the full candidate set. This restores this loader's
  // pre-F883-05 cost profile for every query below: each one's result size is bounded by `limit`,
  // exactly as it always was, regardless of how large the player's full candidate history is.
  const finalLeagueKeys = [...new Set(finalShells.filter((s) => s.source === "LEAGUE_MATCH").map((s) => s.matchKey))];
  const finalEventKeys = [...new Set(finalShells.filter((s) => s.source === "EVENT_MATCH").map((s) => s.matchKey))];

  const [leagueMatches, eventMatches, leagueGoals, leagueAssists, leagueSelections, eventGoals, eventAssists] =
    await Promise.all([
      finalLeagueKeys.length > 0
        ? db.match.findMany({
            where: { id: { in: finalLeagueKeys }, organisationId: orgFilter.organisationId },
            select: { id: true, opponent: true },
          })
        : Promise.resolve([]),
      finalEventKeys.length > 0
        ? db.eventMatch.findMany({
            where: { id: { in: finalEventKeys }, organisationId: orgFilter.organisationId },
            select: { id: true, opponentName: true },
          })
        : Promise.resolve([]),
      finalLeagueKeys.length > 0
        ? db.goal.findMany({
            where: { playerId, report: { matchId: { in: finalLeagueKeys }, status: { in: ["REPORTED", "LOCKED"] } } },
            select: { id: true, report: { select: { matchId: true } } },
          })
        : Promise.resolve([]),
      finalLeagueKeys.length > 0
        ? db.assist.findMany({
            where: { playerId, report: { matchId: { in: finalLeagueKeys }, status: { in: ["REPORTED", "LOCKED"] } } },
            select: { id: true, report: { select: { matchId: true } } },
          })
        : Promise.resolve([]),
      finalLeagueKeys.length > 0
        ? db.selection.findMany({
            where: { playerId, matchId: { in: finalLeagueKeys }, organisationId: orgFilter.organisationId },
            select: { matchId: true, role: true },
          })
        : Promise.resolve([]),
      finalEventKeys.length > 0
        ? db.eventGoalEvent.findMany({
            where: { playerId, report: { eventMatchId: { in: finalEventKeys }, status: { in: ["REPORTED", "LOCKED"] } } },
            select: { id: true, report: { select: { eventMatchId: true } } },
          })
        : Promise.resolve([]),
      finalEventKeys.length > 0
        ? db.eventAssistEvent.findMany({
            where: { playerId, report: { eventMatchId: { in: finalEventKeys }, status: { in: ["REPORTED", "LOCKED"] } } },
            select: { id: true, report: { select: { eventMatchId: true } } },
          })
        : Promise.resolve([]),
    ]);

  const leagueOpponentById = new Map(leagueMatches.map((m) => [m.id, m.opponent]));
  const eventOpponentById = new Map(eventMatches.map((m) => [m.id, m.opponentName]));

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

  return finalShells.map((shell): PlayerMatchHistoryEntry => {
    const opponent = shell.source === "LEAGUE_MATCH" ? leagueOpponentById.get(shell.matchKey) : eventOpponentById.get(shell.matchKey);
    return {
      ...shell,
      opponentOrEventName: opponent ?? "Unknown opponent",
      goals:
        shell.source === "LEAGUE_MATCH" ? (leagueGoalCount.get(shell.matchKey) ?? 0) : (eventGoalCount.get(shell.matchKey) ?? 0),
      assists:
        shell.source === "LEAGUE_MATCH"
          ? (leagueAssistCount.get(shell.matchKey) ?? 0)
          : (eventAssistCount.get(shell.matchKey) ?? 0),
      plannedRole: shell.source === "LEAGUE_MATCH" ? (leagueRoleById.get(shell.matchKey) ?? null) : null,
    };
  });
}
