export const dynamic = "force-dynamic";

import { notFound } from "next/navigation";
import { RoundBoard } from "@/components/round/round-board";
import { RoundGuestPlayersPanel } from "@/components/round/round-guest-players-panel";
import { WeeklyCarryForwardPanel } from "@/components/round/weekly-carry-forward-panel";
import { getWeeklyCoachingContext } from "@/lib/weekly/get-weekly-coaching-context";
import { getPreviousIsoWeekKey } from "@/lib/weekly/derive-weekly-coaching-context";
import { formatIsoWeekKey } from "@/lib/date-utils";
import { CoachingIntentSelector } from "@/components/matches/coaching-intent-selector";
import type { PlayerInMatch } from "@/lib/round-types";
import { db } from "@/lib/db";
import { requirePageActorContext } from "@/lib/auth/actor-context";
import { formatIsoWeekLabel } from "@/lib/date-utils";
import { formatPlayerName } from "@/lib/player-metrics";
import { COACHING_INTENT_LABELS } from "@/lib/coaching/types";
import type { CoachingIntentCategory } from "@/lib/coaching/types";
import { computeRoundPlanIntegrity } from "@/lib/selection/compute-plan-integrity";
import { getRoundBoardAdvisorViewModel } from "@/lib/ai/presentation/round-board-advisor";
import { getEffectivePlayerPositionProfilesForPlayers } from "@/lib/player-development/get-effective-position-profile";
import { isMatchPlanningEditable, isMatchRoundPlanningEditable } from "@/lib/selection/planning-boundary";
import { WarningSeverity } from "@/generated/prisma/client";
import { setTenantOrganisationId } from "@/lib/tenancy/tenant-async-storage";
import { resolveKitColorSwatch } from "@/lib/teams/kit-color";

type RoundBoardPageProps = {
  params: Promise<{
    orgSlug: string;
    matchRoundId: string;
  }>;
  searchParams: Promise<{
    generated?: string;
    error?: string;
  }>;
};

export default async function RoundBoardPage({
  params,
  searchParams,
}: RoundBoardPageProps) {
  const { orgSlug, matchRoundId } = await params;
  const { generated, error } = await searchParams;

  const ctx = await requirePageActorContext(orgSlug);
  setTenantOrganisationId(ctx.organisationId);
  const orgWhere = ctx.orgFilter.filter;

  const matchRound = await db.matchRound.findUnique({
    where: { id: matchRoundId, ...orgWhere },
    include: {
      matches: {
        include: {
          team: {
            select: {
              id: true,
              name: true,
              targetSquadSize: true,
              minAcceptedSquadSize: true,
              minSupportPlayers: true,
              developmentSlots: true,
              kitColor: true,
            },
          },
        },
        orderBy: [{ startsAt: "asc" }, { createdAt: "asc" }],
       },
    },
  });

  if (!matchRound) {
    notFound();
  }

  const matchIds = matchRound.matches.map((m) => m.id);

  // Weekly Coaching Context (ADR-0108): the Round Board plans the *next* round, so this reviews
  // the previous week's carry-forward context, not the round's own week.
  const roundWeekKey =
    matchRound.matches.length > 0 ? formatIsoWeekKey(matchRound.matches[0]!.startsAt) : formatIsoWeekKey(new Date());
  const weeklyCarryForward = await getWeeklyCoachingContext(ctx.orgFilter, {
    leagueSeasonId: matchRound.leagueSeasonId,
    weekKey: getPreviousIsoWeekKey(roundWeekKey),
  });

  const [selections, allPlayers, rotationPaths, roundIntents, matchIntents, readinessSignalsRaw] = await Promise.all([
    db.selection.findMany({
      where: {
        matchId: { in: matchIds },
        status: { in: ["DRAFT", "FINALIZED"] },
        ...orgWhere,
      },
      include: {
        player: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            primaryPosition: true,
            shirtNumber: true,
            coreTeamId: true,
            nonRotatable: true,
            currentAvailability: true,
            coreTeam: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: [{ role: "asc" }],
    }),
    db.player.findMany({
      where: {
        active: true,
        removedAt: null,
        currentAvailability: {
          in: ["INJURED", "SICK", "AWAY"],
        },
        ...orgWhere,
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        coreTeamId: true,
        currentAvailability: true,
        coreTeam: { select: { id: true, name: true } },
      },
    }),
    db.rotationPath.findMany({
      where: { active: true, ...orgWhere },
      select: {
        fromTeamId: true,
        toTeamId: true,
        role: true,
      },
    }),
    db.coachingIntent.findMany({
      where: { scopeType: "MATCH_ROUND", scopeId: matchRoundId, ...orgWhere },
      orderBy: { createdAt: "desc" },
      select: { id: true, category: true, scopeType: true, scopeId: true },
    }),
    db.coachingIntent.findMany({
      where: { scopeType: "MATCH", scopeId: { in: matchIds }, ...orgWhere },
      orderBy: { createdAt: "desc" },
      select: { id: true, category: true, scopeType: true, scopeId: true },
    }),
    db.playerReadinessSignal.findMany({
      where: { value: { in: ["FALLING", "LOW", "NEEDS_ATTENTION"] }, ...orgWhere },
      select: { playerId: true, signalType: true, value: true },
    }),
  ]);

  const eligiblePlayers = await db.player.findMany({
    where: {
      active: true,
      removedAt: null,
      ...orgWhere,
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      coreTeamId: true,
      primaryPosition: true,
      shirtNumber: true,
      coreTeam: { select: { id: true, name: true, kitColor: true } },
    },
    orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
  });

  const playerNegativeReadiness = new Map<string, string[]>();
  const READINESS_SIGNAL_LABELS: Record<string, string> = {
    EFFORT_TREND: "Effort ↓",
    ATTENDANCE_RELIABILITY: "Attendance ↓",
    LEARNING_BEHAVIOR: "Learning ↓",
    TEAM_FIRST_BEHAVIOR: "Team-first ↓",
    RESET_AFTER_ERROR_RELIABILITY: "Reset ↓",
    COACH_TRUST: "Trust ↓",
  };
  for (const rs of readinessSignalsRaw) {
    const labels = playerNegativeReadiness.get(rs.playerId) ?? [];
    const label = READINESS_SIGNAL_LABELS[rs.signalType] ?? rs.signalType;
    labels.push(label);
    playerNegativeReadiness.set(rs.playerId, labels);
  }

  const availablePlayerList = eligiblePlayers.map((p) => ({
    id: p.id,
    name: formatPlayerName(p),
    coreTeamName: p.coreTeam?.name ?? "Unassigned",
    coreTeamId: p.coreTeamId ?? "",
    primaryPosition: p.primaryPosition,
  }));

  // Shirt identity (Atlas Follow-up Phase F9): shirt number + resolved kit hex per player, from
  // the player's core team's kitColor — one lookup each, built from the two queries above.
  const playerShirtNumberById = new Map<string, number | null>();
  const playerKitColorById = new Map<string, string | null>();
  const kitColorByTeamId = new Map<string, string | null>();
  for (const match of matchRound.matches) {
    if (!kitColorByTeamId.has(match.team.id)) {
      kitColorByTeamId.set(match.team.id, match.team.kitColor ?? null);
    }
  }
  for (const sel of selections) {
    playerShirtNumberById.set(sel.player.id, sel.player.shirtNumber ?? null);
    playerKitColorById.set(
      sel.player.id,
      resolveKitColorSwatch(sel.player.coreTeamId ? (kitColorByTeamId.get(sel.player.coreTeamId) ?? null) : null)?.hex ?? null,
    );
  }
  for (const p of eligiblePlayers) {
    if (!playerShirtNumberById.has(p.id)) playerShirtNumberById.set(p.id, p.shirtNumber ?? null);
    if (!playerKitColorById.has(p.id)) {
      playerKitColorById.set(p.id, resolveKitColorSwatch(p.coreTeam?.kitColor ?? null)?.hex ?? null);
    }
  }

  const selectionsByMatchId = new Map<string, typeof selections>();
  for (const sel of selections) {
    const existing = selectionsByMatchId.get(sel.matchId) ?? [];
    existing.push(sel);
    selectionsByMatchId.set(sel.matchId, existing);
  }

  const roundLabel = matchRound.matches.length > 0
    ? formatIsoWeekLabel(matchRound.matches[0]!.startsAt)
    : matchRound.name;

  const supportSentByTeamId = new Map<string, number>();
  const supportReceivedByTeamId = new Map<string, number>();
  const devSentByTeamId = new Map<string, number>();
  const devReceivedByTeamId = new Map<string, number>();
  const squadRepairReceivedByTeamId = new Map<string, number>();
  const dropsCountByTeamId = new Map<string, number>();

  const FLOATING_ROLES = new Set(["SUPPORT", "BACKFILL", "DEVELOPMENT", "CONFIDENCE_REBUILD"]);
  let crossTeamMoverCount = 0;
  for (const sel of selections) {
    if (FLOATING_ROLES.has(sel.role)) {
      const match = matchRound.matches.find((m) => m.id === sel.matchId);
      if (match && sel.player.coreTeamId !== match.teamId) {
        crossTeamMoverCount++;
      }
    }
  }
  for (const sel of selections) {
    if (sel.role === "SUPPORT" && sel.player.coreTeamId) {
      supportSentByTeamId.set(sel.player.coreTeamId, (supportSentByTeamId.get(sel.player.coreTeamId) ?? 0) + 1);
      const match = matchRound.matches.find((m) => m.id === sel.matchId);
      if (match) {
        supportReceivedByTeamId.set(match.teamId, (supportReceivedByTeamId.get(match.teamId) ?? 0) + 1);
      }
    } else if (sel.role === "DEVELOPMENT" && sel.player.coreTeamId) {
      devSentByTeamId.set(sel.player.coreTeamId, (devSentByTeamId.get(sel.player.coreTeamId) ?? 0) + 1);
      const match = matchRound.matches.find((m) => m.id === sel.matchId);
      if (match) {
        devReceivedByTeamId.set(match.teamId, (devReceivedByTeamId.get(match.teamId) ?? 0) + 1);
      }
    } else if (sel.role === "BACKFILL") {
      const match = matchRound.matches.find((m) => m.id === sel.matchId);
      if (match) {
        squadRepairReceivedByTeamId.set(match.teamId, (squadRepairReceivedByTeamId.get(match.teamId) ?? 0) + 1);
      }
    }
  }

  const integrity = await computeRoundPlanIntegrity(matchRoundId);

  // Round Board rail "Insights" mode's optional Assistant Coach synthesis (ADR-0157 §6,
  // formerly the standalone `RoundBoardAdvisorBlock`) — compact, decision-area-only; never an
  // always-present AI lane.
  const roundBoardAdvisorViewModel = await getRoundBoardAdvisorViewModel({ organisationId: ctx.organisationId, matchRoundId });

  // Round Board rail "Development" mode (ADR-0157 §6): batched for every eligible player up
  // front (never a per-player loop), since the rail's `selectedPlayerId` is client-side state
  // the page cannot know ahead of render.
  const allEligiblePlayerIds = eligiblePlayers.map((p) => p.id);
  const [effectivePositionProfiles, activeDevelopmentThreads] = await Promise.all([
    getEffectivePlayerPositionProfilesForPlayers(allEligiblePlayerIds, ctx.orgFilter),
    db.developmentThread.findMany({
      where: { playerId: { in: allEligiblePlayerIds }, organisationId: ctx.organisationId, status: "ACTIVE", category: { not: null } },
      select: { playerId: true, category: true },
    }),
  ]);
  const activeFocusByPlayerId: Record<string, string[]> = {};
  for (const thread of activeDevelopmentThreads) {
    if (!thread.category) continue;
    const existing = activeFocusByPlayerId[thread.playerId] ?? [];
    if (!existing.includes(thread.category)) existing.push(thread.category);
    activeFocusByPlayerId[thread.playerId] = existing;
  }
  const effectivePositionsByPlayerId: Record<string, { positionId: string; supportBand: "LIMITED" | "ESTABLISHED" | "STRONG" | "STRONGEST"; confidence: "LOW" | "MEDIUM" | "HIGH"; appearances: number; minutes: number | null }[]> = {};
  for (const [playerId, profile] of effectivePositionProfiles) {
    effectivePositionsByPlayerId[playerId] = profile.positions.map((p) => ({
      positionId: p.positionId,
      supportBand: p.supportBand,
      confidence: p.confidence,
      appearances: p.sources.appearances,
      minutes: p.sources.minutes,
    }));
  }

  const unresolvedSignals = integrity.signals;

  const warningSeverityMap: Record<string, WarningSeverity> = {
    SQUAD_BELOW_MINIMUM: WarningSeverity.HARD_BLOCK,
    SELECTED_PLAYER_UNAVAILABLE: WarningSeverity.HARD_BLOCK,
    DUPLICATE_PLANNED_ASSIGNMENT_INTEGRITY_FAILURE: WarningSeverity.HARD_BLOCK,
    AVAILABLE_PLAYER_WITHOUT_PLANNED_OPPORTUNITY: WarningSeverity.REQUIRES_OVERRIDE,
  };

  const unavailableByTeamId = new Map<string, typeof allPlayers>();
  for (const p of allPlayers) {
    const teamId = p.coreTeamId ?? "";
    const existing = unavailableByTeamId.get(teamId) ?? [];
    existing.push(p);
    unavailableByTeamId.set(teamId, existing);
  }

  const SELECTED_ROLES = new Set(["CORE", "SUPPORT", "BACKFILL", "DEVELOPMENT", "CONFIDENCE_REBUILD", "MANUAL_OVERRIDE"]);

  // Live per-match planning-boundary check (ADR-0109), not the persisted MatchRound.status: a
  // round finalized by the coach-operated action that existed before ADR-0109 removed it can
  // still carry a stale MatchRound.status of "FINALIZED" even though none of its matches have
  // actually reached their real planning boundary (kickoff passed / live reporting started) —
  // the migration that introduced planningClosedAt never went back and corrected historical
  // MatchRound rows that were finalized early under the old model. isMatchPlanningEditable()
  // re-derives the real boundary per match, so the board reflects what manual-edit actions
  // (which already check this same function server-side) will actually allow.
  const planningEditableByMatchId = new Map(
    await Promise.all(
      matchRound.matches.map(async (match) => {
        const result = await isMatchPlanningEditable(match.id);
        return [match.id, result.editable] as const;
      }),
    ),
  );
  const roundPlanningBoundary = await isMatchRoundPlanningEditable(matchRoundId);

  const squads = matchRound.matches.map((match) => {
    const matchSels = (selectionsByMatchId.get(match.id) ?? [])
      .filter((s) => !s.manuallyRemoved);

    const seenPlayerIds = new Set<string>();
    const players: PlayerInMatch[] = [];

    const selectedSels = matchSels.filter((s) => SELECTED_ROLES.has(s.role));
    const droppedSels = matchSels.filter((s) => !SELECTED_ROLES.has(s.role));

    for (const sel of [...selectedSels, ...droppedSels]) {
      if (seenPlayerIds.has(sel.player.id)) continue;
      seenPlayerIds.add(sel.player.id);

      const explanation = (sel.explanation ?? {}) as Record<string, unknown>;
      // `save-generated-draft.ts` stores the full record array under `explanations`; `records`
      // is a legacy key kept as a fallback. Carry the structured `reason` (C6 / ADR-0128).
      const storedRecords =
        (Array.isArray(explanation.explanations) && (explanation.explanations as unknown[])) ||
        (Array.isArray(explanation.records) && (explanation.records as unknown[])) ||
        null;
      const explanations = storedRecords
        ? (storedRecords as Array<{
            code: string;
            summary: string;
            details?: string;
            hardRule?: boolean;
            reason?: unknown;
          }>)
        : [{
            code: (explanation.code as string) ?? sel.role,
            summary: (explanation.summary as string) ?? "",
            details: explanation.details as string | undefined,
            hardRule: explanation.hardRule as boolean | undefined,
          }];

      players.push({
        playerId: sel.player.id,
        playerName: formatPlayerName(sel.player),
        coreTeamName: sel.player.coreTeam?.name ?? "Unassigned",
        selectionCategory: sel.role as PlayerInMatch["selectionCategory"],
        selectionReason: (explanation.summary as string) ?? "",
        explanations,
        priorityScore: (explanation.priorityScore as number | null) ?? null,
        manualOverride: (explanation.manualOverride as boolean) ?? false,
        playerPosition: sel.player.primaryPosition ?? "",
        controlledDoubleLoad: sel.controlledDoubleLoad ?? false,
        matchdayResponsibility: sel.matchdayResponsibility,
      });
    }

    const unavailableForTeam = unavailableByTeamId.get(match.teamId) ?? [];
    for (const p of unavailableForTeam) {
      if (!seenPlayerIds.has(p.id)) {
        seenPlayerIds.add(p.id);
        players.push({
          playerId: p.id,
          playerName: formatPlayerName(p),
    coreTeamName: p.coreTeam?.name ?? "Unassigned",
          selectionCategory: "UNAVAILABLE",
          selectionReason: `Unavailable: ${p.currentAvailability}`,
          explanations: [{
            code: "UNAVAILABLE",
            summary: `Player is ${p.currentAvailability?.toLowerCase()}`,
            hardRule: true,
          }],
          priorityScore: null,
          manualOverride: false,
          playerPosition: "",
          controlledDoubleLoad: false,
        });
      }
    }

    const selectedPlayerIds = new Set<string>();
    for (const sel of selectedSels) {
      selectedPlayerIds.add(sel.player.id);
    }
    const selectedCount = selectedPlayerIds.size;
    const matchWarnings = unresolvedSignals.filter(
      (s) => (s.matchId === match.id || s.teamId === match.teamId),
    );
    const minSupport = match.team.minSupportPlayers ?? 0;

    let supportStatus: "fulfilled" | "partial" | "missing" | "none" = "none";
    if (minSupport > 0) {
      const actualSupport = matchSels.filter((s) => s.role === "SUPPORT").length;
      if (actualSupport >= minSupport) {
        supportStatus = "fulfilled";
      } else if (actualSupport > 0) {
        supportStatus = "partial";
      } else {
        supportStatus = "missing";
      }
    }

    return {
      matchId: match.id,
      teamName: match.team.name,
      opponent: match.opponent,
      matchDate: match.startsAt,
      targetSquadSize: match.team.targetSquadSize,
      minSquadSize: match.team.minAcceptedSquadSize ?? match.team.targetSquadSize,
      selectedCount,
      players,
      supportStatus,
      squadRepairCount: squadRepairReceivedByTeamId.get(match.teamId) ?? 0,
      warningCount: matchWarnings.length,
      isFinalized: !(planningEditableByMatchId.get(match.id) ?? true),
    };
  });

  const totalSupportSent = Array.from(supportSentByTeamId.values()).reduce((a, b) => a + b, 0);
  const totalSupportReceived = Array.from(supportReceivedByTeamId.values()).reduce((a, b) => a + b, 0);
  const totalDevSent = Array.from(devSentByTeamId.values()).reduce((a, b) => a + b, 0);
  const totalDevReceived = Array.from(devReceivedByTeamId.values()).reduce((a, b) => a + b, 0);
  const totalSquadRepairReceived = Array.from(squadRepairReceivedByTeamId.values()).reduce((a, b) => a + b, 0);
  const totalDrops = Array.from(dropsCountByTeamId.values()).reduce((a, b) => a + b, 0);

  // Gate C W2 remediation (P1-04): `playerId`/`matchId`/`idempotencyKey` were previously dropped
  // here, which silently broke match-specific Resolve routing and per-match-boundary
  // resolvability for every production warning (only hand-authored UI Lab fixtures carried
  // these fields, masking the gap). `playerNameById` is built from data already fetched above —
  // no new query.
  const playerNameById = new Map<string, string>();
  for (const p of eligiblePlayers) playerNameById.set(p.id, formatPlayerName(p));
  for (const p of allPlayers) if (!playerNameById.has(p.id)) playerNameById.set(p.id, formatPlayerName(p));

  const warnings = unresolvedSignals.map((s) => ({
    code: s.ruleCode,
    message: s.title,
    severity: warningSeverityMap[s.ruleCode] ?? (s.kind === "BLOCKED" ? WarningSeverity.HARD_BLOCK : s.kind === "DECISION_REQUIRED" ? WarningSeverity.REQUIRES_OVERRIDE : WarningSeverity.WARNING),
    teamName: matchRound.matches.find((m) => m.teamId === s.teamId)?.team.name,
    playerId: s.playerId,
    playerName: s.playerId ? playerNameById.get(s.playerId) : undefined,
    matchId: s.matchId,
    idempotencyKey: s.idempotencyKey,
    // AU-A2 (Gate G G1): the real decision-anatomy consequence/reason from
    // `PlanIntegritySignal` (compute-plan-integrity.ts), threaded to the rail's "Why?" disclosure.
    consequence: s.consequence,
    reason: s.classificationReason,
  }));

  const signalSummary = {
    blocked: integrity.summary.blockerCount,
    decisionRequired: integrity.summary.decisionRequiredCount,
    planningNote: integrity.planningNotes.length,
  };

  const uniqueSelectedPlayerIds = new Set<string>();
  for (const s of selections) {
    if (SELECTED_ROLES.has(s.role)) {
      uniqueSelectedPlayerIds.add(s.playerId);
    }
  }

  const fairnessMetrics = [
    { label: "Players selected", value: uniqueSelectedPlayerIds.size },
    { label: "Matches this round", value: matchRound.matches.length },
    { label: "Cross-team movers", value: crossTeamMoverCount },
    {
      label: "Squad fill rate",
      value: squads.length > 0
        ? `${Math.round(squads.reduce((sum, s) => sum + (s.selectedCount / s.targetSquadSize), 0) / squads.length * 100)}%`
        : "N/A",
    },
  ];

  const playerCoreTeamMap = new Map<string, string>();
  for (const sel of selections) {
    if (!playerCoreTeamMap.has(sel.player.id) && sel.player.coreTeamId) {
      playerCoreTeamMap.set(sel.player.id, sel.player.coreTeamId);
    }
  }
  for (const p of eligiblePlayers) {
    if (!playerCoreTeamMap.has(p.id) && p.coreTeamId) {
      playerCoreTeamMap.set(p.id, p.coreTeamId);
    }
  }

  const boardMatches = squads.map((s) => {
    const matchRecord = matchRound.matches.find((m) => m.id === s.matchId);
    const matchIntent = matchIntents.find((i) => i.scopeId === s.matchId);
    return {
      matchId: s.matchId,
      teamId: matchRecord?.teamId ?? "",
      teamName: s.teamName,
      teamKitColor: matchRecord?.team?.kitColor ?? null,
      opponent: s.opponent,
      matchDate: s.matchDate,
      targetSquadSize: s.targetSquadSize,
      minSquadSize: s.minSquadSize,
      isFinalized: s.isFinalized,
      coachingIntentCategory: matchIntent?.category ?? undefined,
      coachingIntentId: matchIntent?.id ?? undefined,
      players: s.players
        .filter((p) => p.selectionCategory === "CORE" || p.selectionCategory === "SUPPORT" || p.selectionCategory === "BACKFILL" || p.selectionCategory === "DEVELOPMENT")
        .map((p) => ({
             id: p.playerId,
             name: p.playerName,
             coreTeamName: p.coreTeamName,
             primaryPosition: p.playerPosition || undefined,
             playerCoreTeamId: playerCoreTeamMap.get(p.playerId) ?? "",
             role: p.selectionCategory as "CORE" | "SUPPORT" | "BACKFILL" | "DEVELOPMENT",
             manualOverride: p.manualOverride,
             controlledDoubleLoad: p.controlledDoubleLoad,
             matchdayResponsibility: p.matchdayResponsibility,
             selectionReason: p.selectionReason,
             explanations: p.explanations,
             shirtNumber: playerShirtNumberById.get(p.playerId) ?? null,
             kitColor: playerKitColorById.get(p.playerId) ?? null,
              warningCount: (() => {
              const playerWarnings = unresolvedSignals.filter(
                (sig) => (sig.matchId === s.matchId || sig.teamId === (matchRecord?.teamId ?? "")) && sig.playerId === p.playerId,
              );
              return playerWarnings.length;
            })(),
             negativeReadinessSignals: playerNegativeReadiness.get(p.playerId) ?? [],
        })),
    };
  });

  const boardAvailablePlayers = availablePlayerList.map((p) => ({
    id: p.id,
    name: p.name,
    coreTeamName: p.coreTeamName,
    coreTeamId: p.coreTeamId,
    primaryPosition: p.primaryPosition,
    shirtNumber: playerShirtNumberById.get(p.id) ?? null,
    kitColor: playerKitColorById.get(p.id) ?? null,
    negativeReadinessSignals: playerNegativeReadiness.get(p.id) ?? [],
  }));

  const rotationPathMap: Record<string, string[]> = {};
  for (const path of rotationPaths) {
    const key = `${path.fromTeamId}:${path.toTeamId}`;
    if (!rotationPathMap[key]) rotationPathMap[key] = [];
    if (!rotationPathMap[key].includes(path.role)) {
      rotationPathMap[key].push(path.role);
    }
  }

  return (
    // Touchline island (theme-aware, no longer dark-pinned — ADR-0134 Phase 6).
    <div className="touchline flex flex-col gap-4">
      {error && (
        <div className="rounded-[var(--tl-c-radius-object)] border border-[color-mix(in_srgb,var(--danger)_35%,transparent)] bg-[var(--danger-subtle)] px-4 py-3 text-sm text-[var(--danger)]">
          {error}
        </div>
      )}
      {generated && (
        <div className="rounded-[var(--tl-c-radius-object)] border border-[var(--border-soft)] bg-[var(--tl-c-surface)] px-4 py-3 text-sm text-[var(--text-soft)]">
          Round generated successfully.
        </div>
      )}
      <WeeklyCarryForwardPanel result={weeklyCarryForward} />
      <RoundBoard
        roundLabel={roundLabel}
        planningBoundaryOpen={roundPlanningBoundary.editable}
        planningBoundaryReason={roundPlanningBoundary.reason}
        matchRoundId={matchRoundId}
        orgSlug={orgSlug}
        matches={boardMatches}
        availablePlayers={boardAvailablePlayers}
        rotationPathMap={rotationPathMap}
        warnings={warnings}
        signalSummary={signalSummary}
        movementSummary={{
          supportSent: totalSupportSent,
          supportReceived: totalSupportReceived,
          developmentSent: totalDevSent,
          developmentReceived: totalDevReceived,
          squadRepairReceived: totalSquadRepairReceived,
          drops: totalDrops,
        }}
        fairnessMetrics={fairnessMetrics}
        coverage={integrity.coverage}
        assistantCoach={roundBoardAdvisorViewModel}
        effectivePositionsByPlayerId={effectivePositionsByPlayerId}
        activeFocusByPlayerId={activeFocusByPlayerId}
      />
      <RoundGuestPlayersPanel matchRoundId={matchRoundId} />
      {roundPlanningBoundary.editable && (
        <div className="flex flex-col gap-3">
          <div className="rounded-[var(--tl-c-radius-object)] border border-[var(--border-soft)] bg-[var(--tl-c-surface)] p-4">
            <h3 className="text-sm font-semibold text-[var(--foreground)] mb-3">Coaching intent</h3>
            <div className="flex flex-col gap-2">
              <div className="text-xs text-[var(--text-muted)]">Round intent</div>
              <CoachingIntentSelector
                scopeType="MATCH_ROUND"
                scopeId={matchRoundId}
                currentIntent={roundIntents[0]?.category ?? undefined}
                currentIntentId={roundIntents[0]?.id ?? undefined}
                label="Round intent"
              />
              {matchIntents.length > 0 && (
                <div className="mt-2 flex flex-col gap-1">
                  {matchIntents.map((intent) => {
                    const match = matchRound.matches.find((m) => m.id === intent.scopeId);
                    return (
                      <div key={intent.id} className="text-[10px] text-[var(--text-muted)]">
                        {match ? `${match.team.name} vs ${match.opponent}` : intent.scopeId}: {COACHING_INTENT_LABELS[intent.category as CoachingIntentCategory] ?? intent.category}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}