"use client";

import { useRouter, usePathname } from "next/navigation";
import { useState, useTransition, useCallback, useEffect, useMemo, useRef } from "react";
import { cn } from "@/lib/cn";
import { PlayerPicker } from "@/components/formations/player-picker";
import { TouchlineButton, TouchlinePlanningPitch, buildPlanningPitchSlotsFromFormationSlots, buildPlanningPitchAssignments } from "@/components/touchline";
import { Surface } from "@/components/ui/surface";
import { SectionHeader } from "@/components/ui/section-header";
import { StatusPill } from "@/components/ui/status-pill";
import { DecisionBanner } from "@/components/ui/decision-banner";
import { MatchInsights } from "@/components/matches/match-insights/match-insights";
import type { FormationSlotRoleType, BroadPosition } from "@/lib/formations/types";
import { GAME_FORMAT_PLAYERS, ROLE_TYPE_LABELS, formatGameFormatShort } from "@/lib/formations/types";
import type { MatchInsightsViewModel } from "@/lib/matches/match-insights/get-match-insights";
import { Copy, UserPlus } from "lucide-react";
import { TouchlineInspector } from "@/components/touchline/workbench/touchline-inspector";
import { PositionFitList } from "@/components/touchline/workbench/position-fit-list";
import { computePlayerPositionFitEntries } from "@/domain/positions/position-fit-entries";
import { summarizePositionEvidence } from "@/domain/positions/position-evidence";
import type { CanonicalTacticalPosition } from "@/domain/positions/roles";
import type { PlayerMatchPositionUsage } from "@/lib/player-development/position-usage-history";
import { resolveKitColorSwatch } from "@/lib/teams/kit-color";
import { AddPlayerDialog } from "@/components/matches/add-player-dialog";
import { AbsenceControl } from "@/components/matches/absence-control";
import { FormationLibraryDrawer } from "@/components/matches/formation-library-drawer";
import type { GameFormat } from "@/generated/prisma/client";
import type { FormationSuggestion } from "@/lib/formations/suggest";
import {
  assertMatchTacticsInjection,
  type MatchTacticsFormationOption,
  type MatchTacticsInjection,
  type MatchTacticsLineup,
  type MatchTacticsMutationOperations,
  type MatchTacticsNestedControlOperations,
  type MatchTacticsReadOperations,
} from "@/components/matches/match-tactics-panel-injection";

type LineupData = MatchTacticsLineup;

// --- Production data/action source (Gate G G2) --------------------------------------------------
// The panel's default source: the existing Server Actions, loaded lazily exactly as before. The
// Server Actions remain the sole authority for authentication, organisation scope, planning
// boundary, eligibility and persistence — nothing here re-implements any of it.

/** A persisted lineup as the Server Actions return it (`benchPlayerIds` is a Prisma `Json`). */
type PersistedLineup = Omit<MatchTacticsLineup, "benchPlayerIds"> & { benchPlayerIds: unknown };

/** Normalizes a Server Action lineup result into the panel's single lineup representation. */
function normalizeLineup(lineup: PersistedLineup): MatchTacticsLineup {
  const benchPlayerIds = Array.isArray(lineup.benchPlayerIds)
    ? lineup.benchPlayerIds.filter((id): id is string => typeof id === "string")
    : [];
  return { ...lineup, benchPlayerIds };
}

const PRODUCTION_READS: MatchTacticsReadOperations = {
  async getSuggestFormationData(matchId) {
    const { getSuggestFormationData } = await import("@/app/(app)/matches/suggest-actions");
    const data = await getSuggestFormationData(matchId);
    return { formations: data.formations, suggestion: data.suggestion };
  },
  async getMatchLineup(matchId, teamId) {
    const { getMatchLineup } = await import("@/app/(app)/matches/lineup-actions");
    const lineup = await getMatchLineup(matchId, teamId);
    return lineup ? normalizeLineup(lineup) : null;
  },
  async getTeamKitColor(teamId) {
    const { fetchTeamConfiguration } = await import("@/domain/team-configuration/actions");
    const config = await fetchTeamConfiguration(teamId);
    return config?.kitColor ?? null;
  },
  async getMatchInsights(matchId) {
    const { getMatchInsightsAction } = await import("@/app/(app)/matches/match-insights-actions");
    return getMatchInsightsAction(matchId);
  },
  async suggestLineupForMatch(matchId, formationId) {
    const { suggestLineupForMatch } = await import("@/app/(app)/matches/suggest-actions");
    return suggestLineupForMatch(matchId, formationId);
  },
};

const PRODUCTION_ACTIONS: MatchTacticsMutationOperations = {
  async createMatchLineup(data) {
    const { createMatchLineup } = await import("@/app/(app)/matches/lineup-actions");
    return normalizeLineup(await createMatchLineup(data));
  },
  async changeMatchLineupFormation(lineupId, formationId) {
    const { changeMatchLineupFormation } = await import("@/app/(app)/matches/lineup-actions");
    return normalizeLineup(await changeMatchLineupFormation(lineupId, formationId));
  },
  async assignPlayerToSlot(assignmentId, playerId) {
    const { assignPlayerToSlot } = await import("@/app/(app)/matches/lineup-actions");
    await assignPlayerToSlot(assignmentId, playerId);
  },
  async removePlayerFromSlot(assignmentId) {
    const { removePlayerFromSlot } = await import("@/app/(app)/matches/lineup-actions");
    await removePlayerFromSlot(assignmentId);
  },
  async applySuggestedLineup(matchId, formationId, assignments, benchPlayerIds) {
    const { applySuggestedLineup } = await import("@/app/(app)/matches/suggest-actions");
    await applySuggestedLineup(matchId, formationId, assignments, benchPlayerIds);
  },
  async clearSuggestedAssignments(lineupId) {
    const { clearSuggestedAssignments } = await import("@/app/(app)/matches/suggest-actions");
    await clearSuggestedAssignments(lineupId);
  },
  async fillEmptySlots(lineupId) {
    const { fillEmptySlots } = await import("@/app/(app)/matches/suggest-actions");
    await fillEmptySlots(lineupId);
  },
  async generateIntegratedMatchPlan(matchId, formationId) {
    const { generateIntegratedMatchPlanAction } = await import("@/app/(app)/matches/integrated-match-plan-actions");
    return generateIntegratedMatchPlanAction(matchId, formationId);
  },
  async copyBestLineupToMatch(teamId, matchId) {
    const { copyBestLineupToMatchAction } = await import("@/app/(app)/o/[orgSlug]/teams/[teamId]/best-lineup-actions/actions");
    return copyBestLineupToMatchAction(teamId, matchId);
  },
};

/** Injected-mode source: every call delegates to the caller's *current* injection (read through
 * `getInjection`), so the bound object — and every callback/effect depending on it — stays stable
 * even if the caller passes a new `injection` object identity on each render. Never touches a
 * production module. */
function bindInjectedOperations(getInjection: () => MatchTacticsInjection): {
  reads: MatchTacticsReadOperations;
  actions: MatchTacticsMutationOperations;
  controls: MatchTacticsNestedControlOperations;
  onSquadChanged: () => void | Promise<void>;
} {
  const reads = () => getInjection().reads;
  const actions = () => getInjection().actions;
  const controls = () => getInjection().controls;
  return {
    reads: {
      getSuggestFormationData: (...args) => reads().getSuggestFormationData(...args),
      getMatchLineup: (...args) => reads().getMatchLineup(...args),
      getTeamKitColor: (...args) => reads().getTeamKitColor(...args),
      getMatchInsights: (...args) => reads().getMatchInsights(...args),
      suggestLineupForMatch: (...args) => reads().suggestLineupForMatch(...args),
    },
    actions: {
      createMatchLineup: (...args) => actions().createMatchLineup(...args),
      changeMatchLineupFormation: (...args) => actions().changeMatchLineupFormation(...args),
      assignPlayerToSlot: (...args) => actions().assignPlayerToSlot(...args),
      removePlayerFromSlot: (...args) => actions().removePlayerFromSlot(...args),
      applySuggestedLineup: (...args) => actions().applySuggestedLineup(...args),
      clearSuggestedAssignments: (...args) => actions().clearSuggestedAssignments(...args),
      fillEmptySlots: (...args) => actions().fillEmptySlots(...args),
      generateIntegratedMatchPlan: (...args) => actions().generateIntegratedMatchPlan(...args),
      copyBestLineupToMatch: (...args) => actions().copyBestLineupToMatch(...args),
    },
    controls: {
      absence: {
        markMatchAbsence: (...args) => controls().absence.markMatchAbsence(...args),
        clearMatchAbsence: (...args) => controls().absence.clearMatchAbsence(...args),
      },
      matchDayAdditions: {
        getHelperCandidates: (...args) => controls().matchDayAdditions.getHelperCandidates(...args),
        getGuestCandidates: (...args) => controls().matchDayAdditions.getGuestCandidates(...args),
        addHelper: (...args) => controls().matchDayAdditions.addHelper(...args),
        addGuest: (...args) => controls().matchDayAdditions.addGuest(...args),
        createAndAddGuest: (...args) => controls().matchDayAdditions.createAndAddGuest(...args),
      },
      formationLibrary: {
        getFormationsForFormat: (...args) => controls().formationLibrary.getFormationsForFormat(...args),
        duplicateFormation: (...args) => controls().formationLibrary.duplicateFormation(...args),
        archiveFormation: (...args) => controls().formationLibrary.archiveFormation(...args),
        openFormationCreator: (...args) => controls().formationLibrary.openFormationCreator(...args),
        openFormationEditor: (...args) => controls().formationLibrary.openFormationEditor(...args),
      },
    },
    onSquadChanged: () => getInjection().onSquadChanged(),
  };
}

type FormationOptionView = {
  id: string;
  name: string;
  source: string;
  slots: { id: string; gridX: number; gridY: number; label: string; shortLabel: string; roleType: string; acceptedPositionIds: string[]; sortOrder: number }[];
};

function toFormationOptionViews(formations: MatchTacticsFormationOption[]): FormationOptionView[] {
  return formations.map((f) => ({
    ...f,
    slots: f.slots.map((s) => ({ ...s, id: s.id ?? `${s.gridX}-${s.gridY}` })),
  }));
}

type FormationSuggestionView = { formationId: string; formationName: string; confidence: string; reasons: string[]; warnings: string[] };

function toFormationSuggestionView(suggestion: FormationSuggestion | null): FormationSuggestionView | null {
  return suggestion
    ? {
        formationId: suggestion.formationId,
        formationName: suggestion.formationName,
        confidence: suggestion.confidence,
        reasons: suggestion.reasons,
        warnings: suggestion.warnings,
      }
    : null;
}

type MatchTacticsPanelProps = {
  matchId: string;
  teamId: string;
  teamName: string;
  gameFormat: string;
  /** False once the match's planning boundary has closed (kickoff passed or live reporting
   * started) — the lineup becomes read-only, matching every other pre-match plan mutation
   * (ADR-0109 §6). There is no separate "Confirm lineup" ceremony. */
  planningEditable: boolean;
  selections: {
    playerId: string;
    playerName: string;
    role: string;
    primaryPosition: string;
    secondaryPosition: string | null;
    coreTeamName: string;
    /** Match-specific absence reason — null/undefined means the player is an active participant.
     * Absent/no-show players are excluded from the tactics player pool (they cannot be placed
     * on the field) but remain visible in the squad list for context. */
    absenceReason?: string | null;
    source?: "planned" | "helper" | "match_day_addition" | "guest";
  }[];
  /**
   * C06-B (Gate C W2 remediation — PR #829): real completed-match positional evidence
   * (`getPlayersActualPositionHistory()`, ADR-0096's `ActualPositionInterval`) for every player
   * in `selections`, keyed by `playerId`. Fetched once, server-side, at page-load time (the same
   * pattern `selections` itself already uses) — never a new client-side query, never a parallel
   * evidence pipeline. `undefined`/absent (e.g. existing tests that don't yet pass it) renders
   * every evidence surface exactly as it rendered before this prop existed.
   */
  positionUsageByPlayerId?: Record<string, PlayerMatchPositionUsage[]>;
  /**
   * Gate G G2 injection seam (`match-tactics-panel-injection.ts`). Omitted by every production
   * call site — the panel then uses the existing Server Actions exactly as before. When supplied,
   * every read, mutation and nested-control operation goes through it instead, atomically: no
   * production Server Action is called and the route is never `router.refresh()`ed. The mode is
   * fixed at mount; adding or removing `injection` on a mounted panel throws rather than switching
   * data sources mid-life.
   */
  injection?: MatchTacticsInjection;
};

export function MatchTacticsPanel({
  matchId,
  teamId,
  teamName,
  gameFormat,
  planningEditable,
  positionUsageByPlayerId = {},
  selections,
  injection,
}: MatchTacticsPanelProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  // Gate G G2: the execution mode is decided exactly once, at mount, and validated fail-closed.
  const [isInjected] = useState(() => {
    if (injection === undefined) return false;
    assertMatchTacticsInjection(injection);
    return true;
  });
  if (isInjected !== (injection !== undefined)) {
    throw new Error(
      "MatchTacticsPanel cannot switch between production and injected mode after mount; remount it (e.g. with a new key) instead.",
    );
  }
  const injectionRef = useRef(injection);
  useEffect(() => {
    if (injection) assertMatchTacticsInjection(injection);
    injectionRef.current = injection;
  }, [injection]);
  const injected = useMemo(
    () => (isInjected ? bindInjectedOperations(() => injectionRef.current as MatchTacticsInjection) : null),
    [isInjected],
  );
  const reads = injected?.reads ?? PRODUCTION_READS;
  const actions = injected?.actions ?? PRODUCTION_ACTIONS;
  // Injected `initialData` is read once (mount-time seed); `loaded` seeds every piece of state the
  // production load sequence would otherwise fetch.
  const [initialData] = useState(() => injection?.initialData ?? null);
  const seeded = initialData?.status === "loaded" ? initialData : null;

  // ADR-0157 slice C8: formation library reachable without leaving the match ("Formations in
  // Tactics"). `/formations` itself remains the create/edit canvas (returnTo brings the coach
  // back here) -- only the discovery/select/duplicate/archive jobs move into this drawer.
  const [showFormationLibrary, setShowFormationLibrary] = useState(false);
  const [lineup, setLineup] = useState<LineupData | null>(() => seeded?.lineup ?? null);
  const [formations, setFormations] = useState<FormationOptionView[]>(() =>
    seeded ? toFormationOptionViews(seeded.formationData.formations) : [],
  );
  const [selectedFormationId, setSelectedFormationId] = useState<string | null>(() => seeded?.lineup?.formationId ?? null);
  const [suggestion, setSuggestion] = useState<FormationSuggestionView | null>(() =>
    seeded ? toFormationSuggestionView(seeded.formationData.suggestion) : null,
  );
  const [lineupSuggestion, setLineupSuggestion] = useState<{ assignments: { slotId: string; playerId: string; source: string; locked: boolean; reasons: string[]; confidence: string }[]; benchPlayerIds: string[]; warnings: string[]; unfilledSlotIds: string[] } | null>(null);
  const [error, setError] = useState<string | null>(() => (initialData?.status === "failed" ? initialData.error : null));
  const [loaded, setLoaded] = useState(() => seeded !== null);
  const [pickerState, setPickerState] = useState<{ assignmentId: string | null; slotId: string; slotLabel: string; acceptedPositions: BroadPosition[] } | null>(null);
  /** Touchline Design Atlas (ADR-0136, Phase 5): the "selected-player inspector" target
   * (`08_ROUTE_COMPOSITION_PLANNING_TACTICS.md §C`). Set from the same slot-click signal that
   * already opens the assignment picker -- a purely additive read of already-passed data, not a
   * new interaction. Persists after the picker closes so the inspector stays visible. */
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  /** Atlas Follow-up (05_SHIRT_IDENTITY_AND_TEAM_KIT_COLOR.md): resolved kit-colour hex for
   * `PitchShirtToken`s on the canonical planning pitch. Reuses the existing
   * `fetchTeamConfiguration()` action (Team Settings) rather than a new query. */
   const [teamKitColor, setTeamKitColor] = useState<string | null>(() =>
     seeded ? resolveKitColorSwatch(seeded.kitColor)?.hex ?? null : null,
   );
   const [showAddPlayer, setShowAddPlayer] = useState(false);

  /** Eligible players for tactical selection — absent/no-show players are excluded.
   * The tactics board answers "Who is currently eligible to play?", not "Who belongs to this
   * match?". Squad membership is a separate concept from tactical eligibility. */
  const eligibleSelections = selections.filter((s) => !s.absenceReason);

  const playerPool = eligibleSelections.map((s) => ({
    id: s.playerId,
    firstName: s.playerName.split(" ")[0],
    lastName: s.playerName.split(" ").slice(1).join(" ") || null,
    primaryPosition: s.primaryPosition,
    secondaryPosition: s.secondaryPosition,
    coreTeamName: s.coreTeamName,
  }));

  // Touchline Design Atlas (ADR-0136, Phase 5): "selected-player inspector" data, computed
  // entirely from already-loaded `selections` -- no new query. `tertiaryPosition`/`bestSide`
  // are not yet loaded onto `selections`, so the fit computation is based on primary/secondary
  // declarations only -- a disclosed, deliberate scope reduction (see the provenance doc).
  const selectedPlayer = selections.find((s) => s.playerId === selectedPlayerId) ?? null;
  const selectedPlayerFitEntries = selectedPlayer
    ? computePlayerPositionFitEntries({
        primaryPosition: selectedPlayer.primaryPosition,
        secondaryPosition: selectedPlayer.secondaryPosition,
      })
    : [];

  // C06-B (Gate C W2 remediation — PR #829): the selected player's real completed-match
  // evidence, summarized per exact canonical position already shown by `PositionFitList`'s role
  // chips -- never a new query here, just aggregating the already-fetched (page-load-time)
  // `positionUsageByPlayerId` the same way `PlayerPicker` does below. Additive captions only;
  // `selectedPlayerFitEntries`'s own tier grouping above is untouched.
  const selectedPlayerEvidenceCaptionByRole: Record<string, string> = {};
  if (selectedPlayer) {
    const usage = positionUsageByPlayerId[selectedPlayer.playerId] ?? [];
    for (const entry of selectedPlayerFitEntries) {
      for (const role of entry.roles) {
        const summary = summarizePositionEvidence(usage, role as CanonicalTacticalPosition);
        if (summary.matchCount > 0) {
          selectedPlayerEvidenceCaptionByRole[role] =
            summary.matchCount === 1
              ? `1 match, ${Math.round(summary.totalMinutes)} min`
              : `${summary.matchCount} matches, ${Math.round(summary.totalMinutes)} min`;
        }
      }
    }
  }

  // Match Insights (ADR-0149) -- replaces the former standalone Partnership Evidence list and
  // AI Advisor panel. Refetched on every plan mutation via `refreshLineup` below (which already
  // runs after every mutation handler in this component) so deterministic insights stay current
  // without a page reload; AI enrichment freshness is decided server-side by `getMatchInsights()`.
  const [matchInsights, setMatchInsights] = useState<MatchInsightsViewModel | null>(() => seeded?.matchInsights ?? null);

  const refreshMatchInsights = useCallback(async () => {
    try {
      const result = await reads.getMatchInsights(matchId);
      if (result.success) setMatchInsights(result.viewModel);
    } catch {
      // Same as a `{ success: false }` result: keep the last good insights and the lineup.
    }
  }, [matchId, reads]);

  const refreshLineup = useCallback(async () => {
    const updated = await reads.getMatchLineup(matchId, teamId);
    if (updated) setLineup(updated);
    refreshMatchInsights();
  }, [matchId, teamId, reads, refreshMatchInsights]);

  // Mount-time Match Insights read. Skipped only when injected `loaded` initial data already
  // seeded the insights (re-read after every lineup change via `refreshLineup` either way).
  const [insightsSeeded] = useState(() => seeded !== null);
  useEffect(() => {
    if (insightsSeeded) return;
    refreshMatchInsights();
  }, [insightsSeeded, refreshMatchInsights]);

  /** `selections` is caller-owned (the page's server component in production), so picking up a
   * new absence or a match-day addition means asking the owner to re-derive it: production
   * re-runs the server component (`router.refresh()`); injected mode calls the caller's own
   * `onSquadChanged` and never refreshes the authenticated route. */
  const refreshSquad = useCallback(async () => {
    if (injected) {
      await injected.onSquadChanged();
      return;
    }
    router.refresh();
  }, [injected, router]);

  /** After a Squad-row `AbsenceControl` mark/clear resolves: `selections` is a server-provided
   * prop (this component doesn't own that data), so picking up the new absence state means
   * re-running the page's server component, same as `AddPlayerDialog`'s `onAdded` below. */
  const handleAbsenceChanged = useCallback(() => {
    startTransition(async () => {
      await refreshLineup();
      await refreshSquad();
    });
  }, [refreshLineup, refreshSquad]);

  const handleLoad = useCallback(() => {
    startTransition(async () => {
      try {
        setError(null);
        reads.getTeamKitColor(teamId)
          .then((kitColor) => setTeamKitColor(resolveKitColorSwatch(kitColor)?.hex ?? null))
          .catch(() => setTeamKitColor(null));
        const data = await reads.getSuggestFormationData(matchId);
        setFormations(toFormationOptionViews(data.formations));
        setSuggestion(toFormationSuggestionView(data.suggestion));
        const lineupData = await reads.getMatchLineup(matchId, teamId);
        if (lineupData) {
          setLineup(lineupData);
          setSelectedFormationId(lineupData.formationId);
        }
        setLoaded(true);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load formation data");
      }
    });
  }, [matchId, teamId, reads]);

  // Production (and injected `loading`) run the load sequence on mount. Injected `failed` initial
  // data deliberately does not — it starts in the error state and waits for Retry.
  const [autoLoad] = useState(() => initialData === null || initialData.status === "loading");
  useEffect(() => {
    if (!loaded && autoLoad) {
      handleLoad();
    }
  }, [loaded, autoLoad, handleLoad]);

  const handleCreateLineup = useCallback(() => {
    if (!selectedFormationId) return;
    startTransition(async () => {
      try {
        setError(null);
        const result = await actions.createMatchLineup({ matchId, teamId, formationId: selectedFormationId });
        setLineup(result);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to create lineup");
      }
    });
  }, [matchId, teamId, selectedFormationId, actions]);

  const handleSuggestLineup = useCallback(async () => {
    const formationId = lineup?.formationId;
    if (!formationId) return;
    try {
      setError(null);
      const result = await reads.suggestLineupForMatch(matchId, formationId);
      setLineupSuggestion(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to suggest lineup");
    }
  }, [matchId, lineup, reads]);

  const handleApplySuggestion = useCallback(async () => {
    const formationId = lineup?.formationId;
    if (!formationId || !lineupSuggestion) return;
    try {
      setError(null);
      const assignments = lineupSuggestion.assignments.map((a) => ({
        slotId: a.slotId,
        playerId: a.playerId,
        source: a.source === "suggested" ? ("SUGGESTED" as const) : ("MANUAL" as const),
      }));
      await actions.applySuggestedLineup(matchId, formationId, assignments, lineupSuggestion.benchPlayerIds);
      setLineupSuggestion(null);
      await refreshLineup();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to apply suggestion");
    }
  }, [matchId, lineup, lineupSuggestion, refreshLineup, actions]);

  const handleGenerateIntegrated = useCallback(() => {
    const formationId = lineup?.formationId;
    if (!formationId) return;
    startTransition(async () => {
      try {
        setError(null);
        const result = await actions.generateIntegratedMatchPlan(matchId, formationId);
        if (!result.success) {
          setError(result.error);
          return;
        }
        await refreshLineup();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to generate the integrated match plan");
      }
    });
  }, [matchId, lineup, refreshLineup, actions]);

  const handleClearSuggestions = useCallback(() => {
    if (!lineup) return;
    startTransition(async () => {
      try {
        setError(null);
        await actions.clearSuggestedAssignments(lineup.id);
        await refreshLineup();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to clear suggestions");
      }
    });
  }, [lineup, refreshLineup, actions]);

  const handleFillEmpty = useCallback(() => {
    if (!lineup) return;
    startTransition(async () => {
      try {
        setError(null);
        await actions.fillEmptySlots(lineup.id);
        await refreshLineup();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to fill slots");
      }
    });
  }, [lineup, refreshLineup, actions]);

  const handleUseBestLineup = useCallback(() => {
    if (!lineup) return;
    startTransition(async () => {
      try {
        setError(null);
        const result = await actions.copyBestLineupToMatch(teamId, matchId);
        if (result.skipped > 0) {
          setError(`Applied ${result.applied} player(s) from the team's recommended lineup. ${result.skipped} player(s) skipped: ${result.skippedReasons.map((r: { reason: string }) => r.reason).join(', ')}`);
        } else {
          setError(null);
        }
        await refreshLineup();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to apply recommended lineup");
      }
    });
  }, [teamId, matchId, lineup, refreshLineup, actions]);

  const slots = (lineup?.formation?.slots ?? []).map((s) => ({
    id: s.id,
    gridX: s.gridX,
    gridY: s.gridY,
    label: s.label,
    shortLabel: s.shortLabel,
    roleType: s.roleType as FormationSlotRoleType,
    acceptedPositionIds: (s.acceptedPositionIds ?? []) as BroadPosition[],
    sortOrder: s.sortOrder,
  }));

  // Atlas Follow-up (Phase F7 production pitch migration,
  // `06_CANONICAL_PITCH_RENDERING_CONTRACT.md`): adapts the existing `FormationSlot`/
  // `MatchLineupAssignment` data (unchanged, canonical) into `TouchlinePlanningPitch`'s
  // presentation shape via the shared, independently unit-tested projection helpers
  // (`@/components/touchline`) — also reused by the Event match lineup panel.
  const planningSlots = buildPlanningPitchSlotsFromFormationSlots(slots);
  const planningAssignments = buildPlanningPitchAssignments(lineup?.assignments ?? [], playerPool, teamKitColor, selectedPlayerId);

  const handleSlotClick = useCallback((assignmentId: string | null, slotId: string, _playerId: string | null) => {
    if (!lineup || lineup.status === "CONFIRMED") return;
    const slot = slots.find((s) => s.id === slotId);
    setPickerState({
      assignmentId,
      slotId,
      slotLabel: slot?.label ?? "Slot",
      acceptedPositions: (slot?.acceptedPositionIds ?? []) as BroadPosition[],
    });
  }, [lineup, slots]);
  /** Touchline Design Atlas (ADR-0136, Phase 5): fires on every slot click regardless of
   * whether editing is currently allowed -- see `TacticsBoard`'s `onSlotView` doc comment. This
   * is what lets the "selected-player inspector" work even once planning has closed, without
   * touching `handleSlotClick`'s own existing edit gating above at all. */
  const handleSlotView = useCallback((_assignmentId: string | null, _slotId: string, playerId: string | null) => {
    setSelectedPlayerId(playerId);
  }, []);
  const handlePlayerSelect = useCallback((playerId: string) => {
    if (!pickerState || !lineup) return;
    startTransition(async () => {
      try {
        if (pickerState.assignmentId) {
          await actions.assignPlayerToSlot(pickerState.assignmentId, playerId);
        } else {
          const emptyAssignment = lineup.assignments.find((a) => a.slotId === pickerState.slotId && !a.playerId);
          if (emptyAssignment) {
            await actions.assignPlayerToSlot(emptyAssignment.id, playerId);
          }
        }
        setPickerState(null);
        await refreshLineup();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to assign player");
      }
    });
  }, [pickerState, lineup, refreshLineup, actions]);

  const handleRemovePlayer = useCallback(() => {
    if (!pickerState?.assignmentId || !lineup) return;
    startTransition(async () => {
      try {
        await actions.removePlayerFromSlot(pickerState.assignmentId!);
        setPickerState(null);
        await refreshLineup();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to remove player");
      }
    });
  }, [pickerState, lineup, refreshLineup, actions]);

  const handleChangeFormation = useCallback((formationId: string) => {
    if (!lineup) return;
    startTransition(async () => {
      try {
        setError(null);
        if (lineup.formationId === formationId) return;

        const hasAssignments = lineup.assignments.some((a) => a.playerId !== null);
        if (hasAssignments) {
          const confirmed = window.confirm(
            "Changing formation will reassign players to matching positions where possible. Players who don't fit the new formation will move to the bench. Continue?"
          );
          if (!confirmed) return;
        }

        const newLineup = await actions.changeMatchLineupFormation(lineup.id, formationId);

        setSelectedFormationId(formationId);
        setLineup(newLineup);
        setLineupSuggestion(null);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to change formation");
      }
    });
  }, [lineup, actions]);

  const assignedPlayerIds = new Set(
    lineup?.assignments?.filter((a) => a.playerId).map((a) => a.playerId!) ?? []
  );

  // PlayerPicker classifies exact positional fit and orders candidates itself (ADR-0129 §04).
  const pickerCompatiblePlayers = pickerState ? playerPool : [];

  // A failed initial load (no lineup yet) shows the error + Retry below rather than an
  // indefinite "Loading…" message (Gate G G2 — the failed-load state was previously unreachable
  // because this check came first and ignored `error`).
  if (!loaded && !error) {
    return (
      <Surface padding="lg">
        <SectionHeader title="Tactics" description={`Formation and lineup planning for ${teamName}.`} />
        <div className="mt-4">
          <p className="text-xs text-[var(--text-muted)]">{isPending ? "Loading…" : "Loading formation data…"}</p>
        </div>
      </Surface>
    );
  }

  if (error && !lineup) {
    return (
      <Surface padding="md">
        <DecisionBanner variant="blocked" title="Error" description={error} />
        <div className="mt-3">
          <TouchlineButton variant="ghost" size="sm" onClick={handleLoad}>Retry</TouchlineButton>
        </div>
      </Surface>
    );
  }

  if (!lineup) {
    return (
      <Surface padding="lg">
        <SectionHeader title="Tactics" description={`Choose a formation for ${teamName}.`} />
        {suggestion && (
          <Surface padding="sm" className="mt-3 border-[var(--accent)]/30 bg-[var(--accent-subtle)]">
            <p className="text-xs text-[var(--text-soft)]">
              Suggested formation: <strong className="text-[var(--foreground)]">{suggestion.formationName}</strong>
              <span className="ml-2 text-[var(--text-muted)]">
                ({suggestion.confidence} confidence)
              </span>
            </p>
            {suggestion.reasons.length > 0 && (
              <ul className="mt-1 text-[10px] text-[var(--text-muted)] list-disc ml-3">
                {suggestion.reasons.map((r, i) => <li key={i}>{r}</li>)}
              </ul>
            )}
          </Surface>
        )}
        <div className="mt-4 flex flex-col gap-3">
          <p className="text-xs text-[var(--text-muted)]">
            {formatGameFormatShort(gameFormat)} · {GAME_FORMAT_PLAYERS[gameFormat as keyof typeof GAME_FORMAT_PLAYERS] ?? "?"} players per side
          </p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {formations.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setSelectedFormationId(f.id)}
                className={cn(
                  "rounded-lg border p-3 text-left transition-colors",
                  selectedFormationId === f.id
                    ? "border-[var(--accent)] bg-[var(--accent-subtle)]"
                    : "border-[var(--border-soft)] bg-[var(--surface-muted)] hover:border-[var(--border-strong)]"
                )}
              >
                <span className="text-sm font-medium text-[var(--foreground)]">{f.name}</span>
                <span className="mt-0.5 block text-[10px] text-[var(--text-muted)]">
                  {f.source === "CUSTOM" ? "Custom" : "System"} · {f.slots.length} slots
                </span>
              </button>
            ))}
          </div>
        </div>
        {selectedFormationId && (
          <div className="mt-4">
            <TouchlineButton variant="primary" fullWidth disabled={isPending} onClick={handleCreateLineup}>
              {isPending ? "Creating…" : "Create lineup"}
            </TouchlineButton>
          </div>
        )}
        <div className="mt-4 border-t border-[var(--border-soft)] pt-3">
          <TouchlineButton variant="ghost" size="sm" onClick={() => setShowFormationLibrary(true)}>
            Manage formations
          </TouchlineButton>
        </div>
        <FormationLibraryDrawer
          isOpen={showFormationLibrary}
          onClose={() => setShowFormationLibrary(false)}
          gameFormat={gameFormat as GameFormat}
          currentFormationId={selectedFormationId}
          onSelect={(formationId) => setSelectedFormationId(formationId)}
          returnTo={pathname}
          operations={injected?.controls.formationLibrary}
        />
      </Surface>
    );
  }

  // The lineup is read-only once the match's planning boundary has closed — there is no
  // separate "Confirm lineup" ceremony (ADR-0109 §6). `isConfirmed` names the read-only state
  // for minimal diff against the surrounding JSX below, not lineup.status.
  const isConfirmed = !planningEditable;
  const unassignedCount = lineup.assignments.filter((a) => !a.playerId).length;
  const totalSlots = lineup.assignments.length;
  const lineupStatus = isConfirmed
    ? { label: "Planning closed", variant: "finalized" as const }
    : { label: "Current plan", variant: "warning" as const };
  const currentAssignedPlayerId = pickerState?.assignmentId
    ? lineup.assignments.find((a) => a.id === pickerState.assignmentId)?.playerId ?? null
    : null;
  const currentAssignedPlayerInfo = currentAssignedPlayerId && !isConfirmed
    ? (() => { const p = playerPool.find((p) => p.id === currentAssignedPlayerId); return p ? { id: p.id, firstName: p.firstName, lastName: p.lastName, primaryPosition: p.primaryPosition } : null; })()
    : null;

  return (
    <div className="flex flex-col gap-4">
      {error && <DecisionBanner variant="blocked" title="Error" description={error} />}

      <Surface padding="md">
        <div className="flex items-center justify-between">
          <SectionHeader
            title="Lineup"
            eyebrow={lineup.formation?.name ?? "No formation"}
            description={`${totalSlots - unassignedCount}/${totalSlots} slots filled`}
          />
          {lineupStatus && <StatusPill variant={lineupStatus.variant}>{lineupStatus.label}</StatusPill>}
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {!isConfirmed && (
            <>
              <TouchlineButton variant="secondary" size="sm" disabled={isPending} onClick={handleSuggestLineup}>
                Suggest lineup
              </TouchlineButton>
              <TouchlineButton variant="secondary" size="sm" disabled={isPending} onClick={handleGenerateIntegrated}>
                Generate lineup &amp; rotation plan
              </TouchlineButton>
              <TouchlineButton variant="ghost" size="sm" disabled={isPending} onClick={handleUseBestLineup}>
                <Copy className="mr-1 h-3.5 w-3.5" />
                Use team's recommended lineup
              </TouchlineButton>
              <TouchlineButton variant="ghost" size="sm" disabled={isPending} onClick={handleFillEmpty}>
                Fill empty slots
              </TouchlineButton>
              <TouchlineButton variant="ghost" size="sm" disabled={isPending} onClick={handleClearSuggestions}>
                Clear suggestions
              </TouchlineButton>
            </>
          )}
        </div>

        {!isConfirmed && (
          <div className="mt-3 flex flex-col gap-3">
            {formations.length > 0 && (
              <div>
                <label className="text-xs text-[var(--text-muted)] mb-1 block">
                  Formation
                </label>
                <select
                  className="w-full rounded-md border border-[var(--border-soft)] bg-[var(--surface-muted)] px-3 py-2 text-sm text-[var(--foreground)] focus:border-[var(--accent)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                  value={lineup.formationId ?? ""}
                  onChange={(e) => {
                    const formationId = e.target.value;
                    if (formationId && formationId !== lineup.formationId) {
                      handleChangeFormation(formationId);
                    }
                  }}
                >
                  {formations.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="pt-1">
              <TouchlineButton variant="ghost" size="sm" onClick={() => setShowFormationLibrary(true)}>
                Manage formations
              </TouchlineButton>
            </div>
          </div>
        )}
        <FormationLibraryDrawer
          isOpen={showFormationLibrary}
          onClose={() => setShowFormationLibrary(false)}
          gameFormat={gameFormat as GameFormat}
          currentFormationId={lineup.formationId}
          onSelect={(formationId) => handleChangeFormation(formationId)}
          returnTo={pathname}
          operations={injected?.controls.formationLibrary}
        />

        {lineupSuggestion && (
          <Surface padding="sm" className="mt-3 border-[var(--accent)]/30 bg-[var(--accent-subtle)]">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-[var(--foreground)]">Suggested lineup</p>
                <p className="text-[10px] text-[var(--text-muted)]">
                  {lineupSuggestion.assignments.filter((a) => a.playerId).length} players assigned · {lineupSuggestion.benchPlayerIds.length} on bench
                </p>
              </div>
              <div className="flex gap-2">
                <TouchlineButton variant="primary" size="sm" disabled={isPending} onClick={handleApplySuggestion}>
                  Apply
                </TouchlineButton>
                <TouchlineButton variant="ghost" size="sm" onClick={() => setLineupSuggestion(null)}>
                  Dismiss
                </TouchlineButton>
              </div>
            </div>
            {lineupSuggestion.warnings.length > 0 && (
              <ul className="mt-2 text-[10px] text-[var(--warning)] list-disc ml-3">
                {lineupSuggestion.warnings.map((w, i) => <li key={i}>{w}</li>)}
              </ul>
            )}
          </Surface>
        )}
      </Surface>

      {slots.length > 0 && (
        // ADR-0149 Decision 6: the pitch/sidebar split (formerly `lg:grid-cols-[1fr_280px]`) is
        // retargeted so the pitch column stays ~35-40% and Match Insights gets the larger share.
        // Squad/Empty-slots (pitch/plan management, not decision-support) move under the pitch in
        // the left column; the right column is Match Insights, temporarily replaced by the
        // selected-player Inspector (least disruptive per the bundle, and gives the Inspector --
        // previously 352px wide inside a 280px column -- real room to render).
        <div className="grid gap-4 lg:grid-cols-[2fr_3fr] lg:items-start">
          <div className="flex min-w-0 flex-col gap-4 lg:min-w-[360px]">
            <Surface padding="md">
              <SectionHeader title="Pitch" eyebrow={lineup.formation?.name ?? "Formation"} />
              <div className="mt-3">
                <TouchlinePlanningPitch
                  slots={planningSlots}
                  assignments={planningAssignments}
                  onSlotClick={
                    isConfirmed
                      ? undefined
                      : (slotId) => {
                          const assignment = lineup?.assignments.find((a) => a.slotId === slotId) ?? null;
                          handleSlotClick(assignment?.id ?? null, slotId, assignment?.playerId ?? null);
                        }
                  }
                  onSlotView={(slotId, assignment) => {
                    handleSlotView(null, slotId, assignment?.playerId ?? null);
                  }}
                  readOnly={isConfirmed}
                />
              </div>
              {!isConfirmed && (
                <p className="mt-2 text-[10px] text-[var(--text-muted)]">
                  Tap any slot to assign or manage a player.
                </p>
              )}
            </Surface>

            <Surface padding="md">
              <SectionHeader
                title="Squad"
                eyebrow={`${selections.length} available`}
                actions={
                  !isConfirmed ? (
                    <button
                      type="button"
                      onClick={() => setShowAddPlayer(true)}
                      className="inline-flex items-center gap-1 text-xs text-[var(--accent)] hover:text-[var(--accent-strong)] transition-colors"
                    >
                      <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                      Add player
                    </button>
                  ) : undefined
                }
              />
              <div className="mt-2 flex flex-col gap-1">
                {selections.map((s) => {
                  const isAssigned = assignedPlayerIds.has(s.playerId);
                  const sourceLabel =
                    s.source === "match_day_addition" ? "Match-day addition" :
                    s.source === "guest" ? "Guest" :
                    s.source === "helper" ? "Helper" :
                    null;
                  const absenceLabel = s.absenceReason
                    ? s.absenceReason === "AWAY" ? "Away" :
                      s.absenceReason === "SICK" ? "Sick" :
                      s.absenceReason === "INJURED" ? "Injured" :
                      s.absenceReason === "NO_SHOW" ? "No show" :
                      s.absenceReason === "DECLINED" ? "Declined" :
                      "Absent"
                    : null;
                  return (
                    <div
                      key={s.playerId}
                      className={cn(
                        "flex items-center justify-between rounded-md px-2 py-1 text-xs w-full transition-colors",
                        s.absenceReason
                          ? "bg-[var(--surface-muted)] text-[var(--text-disabled)]"
                          : isAssigned
                            ? "bg-[var(--accent)]/10 text-[var(--accent-strong)]"
                            : "text-[var(--text-soft)] hover:bg-[var(--surface-muted)] cursor-pointer"
                      )}
                      onClick={() => {
                        if (!isAssigned && !isConfirmed && !s.absenceReason && pickerState) {
                          handlePlayerSelect(s.playerId);
                        }
                      }}
                      role={(!isAssigned && !isConfirmed && !s.absenceReason) ? "button" : undefined}
                    >
                      <span className="truncate font-medium">{s.playerName}</span>
                      <span className="flex items-center gap-1.5 text-[10px] text-[var(--text-muted)] ml-1 shrink-0">
                        {s.source !== "guest" ? (
                          // Match-specific absence (Away/Sick/No-show/Declined/Injured/Other) —
                          // only real Players (planned/helper/match-day-addition) can be marked;
                          // GuestPlayer isn't a valid MatchReportAbsence target (see ADR-0151 §9,
                          // guests are removed rather than marked absent). Stops propagation so
                          // interacting with the select doesn't also fire the row's own onClick
                          // (assign-to-picker-slot) handler above.
                          <span onClick={(e) => e.stopPropagation()}>
                            <AbsenceControl
                              matchId={matchId}
                              playerId={s.playerId}
                              currentReason={s.absenceReason}
                              isLocked={isConfirmed}
                              onChanged={handleAbsenceChanged}
                              actions={injected?.controls.absence}
                            />
                          </span>
                        ) : (
                          absenceLabel && (
                            <span className="rounded bg-[var(--danger)]/10 px-1 py-0.5 text-[10px] text-[var(--danger)]">{absenceLabel}</span>
                          )
                        )}
                        {sourceLabel && !absenceLabel && (
                          <span className="rounded bg-[var(--accent)]/10 px-1 py-0.5 text-[10px] text-[var(--accent-strong)]">{sourceLabel}</span>
                        )}
                        <span>{s.role}</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </Surface>

            {!isConfirmed && unassignedCount > 0 && (
              <Surface padding="md">
                <SectionHeader title="Empty slots" description={`${unassignedCount} unassigned`} />
                <div className="mt-2 flex flex-col gap-1">
                  {lineup.assignments
                    .filter((a) => !a.playerId)
                    .map((a) => {
                      const slot = slots.find((s) => s.id === a.slotId);
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => setPickerState({ assignmentId: a.id, slotId: a.slotId, slotLabel: slot?.label ?? "Slot", acceptedPositions: slot?.acceptedPositionIds ?? [] })}
                          className="flex items-center justify-between rounded-md px-2 py-1 text-xs text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text-soft)] transition-colors w-full text-left"
                        >
                          <span>{slot?.shortLabel ?? "Slot"}</span>
                          <span>{slot ? ROLE_TYPE_LABELS[slot.roleType] : "Unknown"}</span>
                        </button>
                      );
                    })}
                </div>
              </Surface>
            )}
          </div>

          <div className="flex flex-col gap-3">
            {selectedPlayer ? (
              <TouchlineInspector title={selectedPlayer.playerName} headline={selectedPlayer.primaryPosition}>
                <PositionFitList entries={selectedPlayerFitEntries} evidenceCaptionByRole={selectedPlayerEvidenceCaptionByRole} />
              </TouchlineInspector>
            ) : (
              <MatchInsights viewModel={matchInsights} />
            )}
          </div>
        </div>
      )}

      {pickerState && (
        <PlayerPicker
          isOpen={true}
          onClose={() => setPickerState(null)}
          players={pickerCompatiblePlayers.map((p) => ({
            id: p.id,
            firstName: p.firstName,
            lastName: p.lastName,
            primaryPosition: p.primaryPosition,
            secondaryPosition: p.secondaryPosition,
            coreTeamName: p.coreTeamName,
          }))}
          slot={(() => {
            const s = slots.find((s) => s.id === pickerState.slotId);
            return {
              id: pickerState.slotId,
              gridX: s?.gridX ?? 2,
              gridY: s?.gridY ?? 2,
              label: pickerState.slotLabel,
              shortLabel: pickerState.slotLabel.split(" ")[0]?.slice(0, 4) ?? "",
              roleType: (s?.roleType ?? "FREE") as FormationSlotRoleType,
              acceptedPositionIds: pickerState.acceptedPositions,
              sortOrder: 0,
            };
          })()}
          assignedPlayerIds={assignedPlayerIds}
          currentAssignedPlayer={currentAssignedPlayerInfo}
          onSelect={handlePlayerSelect}
          onClear={currentAssignedPlayerId && !isConfirmed ? handleRemovePlayer : () => {}}
          evidenceByPlayerId={positionUsageByPlayerId}
        />
      )}

      {showAddPlayer && (
        <AddPlayerDialog
          matchId={matchId}
          isOpen={showAddPlayer}
          onClose={() => setShowAddPlayer(false)}
          onAdded={() => {
            startTransition(async () => {
              await refreshLineup();
              await refreshSquad();
            });
          }}
          operations={injected?.controls.matchDayAdditions}
        />
      )}
    </div>
  );
}