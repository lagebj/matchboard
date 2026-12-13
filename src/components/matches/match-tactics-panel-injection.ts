/**
 * Gate G Slice G2 — `MatchTacticsPanel` injection seam.
 *
 * `MatchTacticsPanel` has two execution modes, chosen once at mount by whether the optional
 * `injection` prop is supplied:
 *
 * - **Production mode** (no `injection`, every real call site): the panel self-fetches and
 *   self-mutates through the existing Server Actions exactly as before. Server-side
 *   authentication, organisation scope, planning-boundary, eligibility and persistence rules stay
 *   where they are — in those Server Actions. Nothing in this file participates in production mode.
 * - **Injected mode** (`injection` supplied): every read, mutation and nested-control operation
 *   goes through the caller-supplied handlers below. No production Server Action module is ever
 *   imported or called, and the authenticated route is never `router.refresh()`ed.
 *
 * The contract is atomic: once `injection` is present, every operation in it is required. There
 * is deliberately no `Partial<...>` anywhere in this shape, so a missing handler can never fall
 * back to a real production mutation. `assertMatchTacticsInjection()` enforces the same rule at
 * runtime for callers that build the object loosely (e.g. untyped fixtures).
 *
 * The handler signatures mirror the production Server Actions one-for-one (same parameters, same
 * success/failure shapes) so the panel's own interaction logic is identical in both modes.
 *
 * Client-side injection is not an authorization mechanism. It exists so a non-production caller
 * (e.g. a UI Lab scenario, AU-B1) can mount the real component with real-shaped data; it must
 * never be used to route fixture data into production mutations.
 */
import type { MatchInsightsViewModel } from "@/lib/matches/match-insights/get-match-insights";
import type { FormationSuggestion, LineupSuggestion, SuggestFormationInput } from "@/lib/formations/suggest";
import type { AbsenceControlActions } from "@/components/matches/absence-control";
import type { AddPlayerDialogOperations } from "@/components/matches/add-player-dialog";
import type { FormationLibraryOperations } from "@/components/matches/formation-library-drawer";

/**
 * The client-facing projection of a persisted `MatchLineup` (+ its formation slots and
 * assignments) that `MatchTacticsPanel` renders. This is the single representation of a Match
 * Lineup the panel uses in both modes — production results are normalized into it at the Server
 * Action boundary; injected callers supply it directly.
 */
export type MatchTacticsLineup = {
  id: string;
  status: string;
  formationId: string | null;
  formationSnapshot: unknown;
  benchPlayerIds: string[];
  notes: string | null;
  formation: {
    id: string;
    name: string;
    gameFormat: string;
    slots: {
      id: string;
      gridX: number;
      gridY: number;
      label: string;
      shortLabel: string;
      roleType: string;
      acceptedPositionIds: unknown;
      sortOrder: number;
    }[];
  } | null;
  assignments: {
    id: string;
    slotId: string;
    playerId: string | null;
    locked: boolean;
    source: string;
  }[];
};

/** One selectable formation — exactly `getSuggestFormationData()`'s own `formations[]` element. */
export type MatchTacticsFormationOption = SuggestFormationInput["formations"][number];

/** `getSuggestFormationData()`'s formation list + deterministic formation suggestion. */
export type MatchTacticsFormationData = {
  formations: MatchTacticsFormationOption[];
  suggestion: FormationSuggestion | null;
};

/** `getMatchInsightsAction()`'s own result shape. */
export type MatchTacticsInsightsResult =
  | { success: true; viewModel: MatchInsightsViewModel }
  | { success: false; error: string };

/** `generateIntegratedMatchPlanAction()`'s own result shape. */
export type MatchTacticsIntegratedPlanResult =
  | { success: true; changeCount: number }
  | { success: false; error: string };

/** `copyBestLineupToMatchAction()`'s own result shape. */
export type MatchTacticsBestLineupCopyResult = {
  applied: number;
  skipped: number;
  skippedReasons: Array<{ slotId: string; playerId: string; reason: string }>;
};

/** `applySuggestedLineup()`'s own assignment input element. */
export type MatchTacticsAppliedAssignment = {
  slotId: string;
  playerId: string;
  source: "SUGGESTED" | "MANUAL";
};

/**
 * Initial state for injected mode. Read once, at mount (like an uncontrolled input's
 * `defaultValue`) — later changes to this object are ignored; subsequent state comes from the
 * injected reads/actions.
 *
 * - `loading`: the panel starts in its loading state and runs its normal load sequence through the
 *   injected `reads` (formation data, lineup, kit colour, Match Insights).
 * - `failed`: a failed initial load. The panel shows its error state; Retry re-runs the load
 *   sequence through the injected `reads`.
 * - `loaded`: a successful load. `lineup: null` means "no lineup exists yet" (the formation
 *   chooser) — it is never a signal to fetch anything. Match Insights are seeded from
 *   `matchInsights` and only re-read (through `reads.getMatchInsights`) after a lineup change.
 */
export type MatchTacticsInitialData =
  | { status: "loading" }
  | { status: "failed"; error: string }
  | {
      status: "loaded";
      formationData: MatchTacticsFormationData;
      lineup: MatchTacticsLineup | null;
      /** Raw team kit-colour token (`TeamConfiguration.kitColor`), resolved by the panel itself. */
      kitColor: string | null;
      matchInsights: MatchInsightsViewModel | null;
    };

/** Every data read `MatchTacticsPanel` performs, mirroring the production Server Actions. */
export type MatchTacticsReadOperations = {
  getSuggestFormationData: (matchId: string) => Promise<MatchTacticsFormationData>;
  getMatchLineup: (matchId: string, teamId: string) => Promise<MatchTacticsLineup | null>;
  /** Production: `fetchTeamConfiguration(teamId)` → `kitColor`. */
  getTeamKitColor: (teamId: string) => Promise<string | null>;
  getMatchInsights: (matchId: string) => Promise<MatchTacticsInsightsResult>;
  /** Computes (does not persist) a lineup suggestion — production `suggestLineupForMatch()`. */
  suggestLineupForMatch: (matchId: string, formationId: string) => Promise<LineupSuggestion>;
};

/** Every lineup mutation `MatchTacticsPanel` performs, mirroring the production Server Actions. */
export type MatchTacticsMutationOperations = {
  createMatchLineup: (data: { matchId: string; teamId: string; formationId: string }) => Promise<MatchTacticsLineup>;
  changeMatchLineupFormation: (lineupId: string, formationId: string) => Promise<MatchTacticsLineup>;
  assignPlayerToSlot: (assignmentId: string, playerId: string) => Promise<void>;
  removePlayerFromSlot: (assignmentId: string) => Promise<void>;
  applySuggestedLineup: (
    matchId: string,
    formationId: string,
    assignments: MatchTacticsAppliedAssignment[],
    benchPlayerIds: string[],
  ) => Promise<void>;
  clearSuggestedAssignments: (lineupId: string) => Promise<void>;
  fillEmptySlots: (lineupId: string) => Promise<void>;
  generateIntegratedMatchPlan: (matchId: string, formationId: string) => Promise<MatchTacticsIntegratedPlanResult>;
  copyBestLineupToMatch: (teamId: string, matchId: string) => Promise<MatchTacticsBestLineupCopyResult>;
};

/** The nested controls' own operations, routed through the panel in injected mode. */
export type MatchTacticsNestedControlOperations = {
  /** Squad-row `AbsenceControl` (mark/clear a match-specific absence). */
  absence: AbsenceControlActions;
  /** `AddPlayerDialog` (match-day additions: candidates, add player, add/create guest). */
  matchDayAdditions: AddPlayerDialogOperations;
  /** `FormationLibraryDrawer` (list/duplicate/archive, plus create/edit navigation). */
  formationLibrary: FormationLibraryOperations;
};

export type MatchTacticsInjection = {
  initialData: MatchTacticsInitialData;
  reads: MatchTacticsReadOperations;
  actions: MatchTacticsMutationOperations;
  controls: MatchTacticsNestedControlOperations;
  /**
   * Injected replacement for the production `router.refresh()` that follows an absence change or
   * a match-day addition. `selections` is a caller-owned prop, so in injected mode the caller
   * re-derives it from its own (injected) authoritative state; the panel never refreshes the
   * authenticated route.
   */
  onSquadChanged: () => void | Promise<void>;
};

// --- Runtime completeness guard -----------------------------------------------------------------

const READ_KEYS = [
  "getSuggestFormationData",
  "getMatchLineup",
  "getTeamKitColor",
  "getMatchInsights",
  "suggestLineupForMatch",
] as const satisfies readonly (keyof MatchTacticsReadOperations)[];

const MUTATION_KEYS = [
  "createMatchLineup",
  "changeMatchLineupFormation",
  "assignPlayerToSlot",
  "removePlayerFromSlot",
  "applySuggestedLineup",
  "clearSuggestedAssignments",
  "fillEmptySlots",
  "generateIntegratedMatchPlan",
  "copyBestLineupToMatch",
] as const satisfies readonly (keyof MatchTacticsMutationOperations)[];

const ABSENCE_KEYS = ["markMatchAbsence", "clearMatchAbsence"] as const satisfies readonly (keyof AbsenceControlActions)[];

const MATCH_DAY_ADDITION_KEYS = [
  "getHelperCandidates",
  "getGuestCandidates",
  "addHelper",
  "addGuest",
  "createAndAddGuest",
] as const satisfies readonly (keyof AddPlayerDialogOperations)[];

const FORMATION_LIBRARY_KEYS = [
  "getFormationsForFormat",
  "duplicateFormation",
  "archiveFormation",
  "openFormationCreator",
  "openFormationEditor",
] as const satisfies readonly (keyof FormationLibraryOperations)[];

// Compile-time proof that each runtime key list covers its whole type — adding an operation to a
// type without adding it here fails `tsc`, so the runtime guard can never silently fall behind.
type Exhaustive<T, K extends readonly PropertyKey[]> = [Exclude<keyof T, K[number]>] extends [never] ? true : false;
const _exhaustive: [
  Exhaustive<MatchTacticsReadOperations, typeof READ_KEYS>,
  Exhaustive<MatchTacticsMutationOperations, typeof MUTATION_KEYS>,
  Exhaustive<AbsenceControlActions, typeof ABSENCE_KEYS>,
  Exhaustive<AddPlayerDialogOperations, typeof MATCH_DAY_ADDITION_KEYS>,
  Exhaustive<FormationLibraryOperations, typeof FORMATION_LIBRARY_KEYS>,
] = [true, true, true, true, true];
void _exhaustive;

function missingFunctions(group: unknown, keys: readonly string[], prefix: string): string[] {
  if (typeof group !== "object" || group === null) return [prefix];
  const record = group as Record<string, unknown>;
  return keys.filter((key) => typeof record[key] !== "function").map((key) => `${prefix}.${key}`);
}

function initialDataProblems(initialData: unknown): string[] {
  if (typeof initialData !== "object" || initialData === null) return ["initialData"];
  const data = initialData as Record<string, unknown>;
  switch (data.status) {
    case "loading":
      return [];
    case "failed":
      return typeof data.error === "string" ? [] : ["initialData.error"];
    case "loaded": {
      const problems: string[] = [];
      const formationData = data.formationData as Record<string, unknown> | null | undefined;
      if (typeof formationData !== "object" || formationData === null || !Array.isArray(formationData.formations)) {
        problems.push("initialData.formationData");
      } else if (formationData.suggestion === undefined) {
        problems.push("initialData.formationData.suggestion");
      }
      // `null` is a meaningful value for each of these ("no lineup", "no kit colour", "no
      // insights yet"); `undefined` is a missing field and is rejected rather than guessed at.
      if (data.lineup === undefined) problems.push("initialData.lineup");
      if (data.kitColor === undefined) problems.push("initialData.kitColor");
      if (data.matchInsights === undefined) problems.push("initialData.matchInsights");
      return problems;
    }
    default:
      return ["initialData.status"];
  }
}

/**
 * Fails closed when an injection is incomplete: throws (rather than letting the panel run and
 * later reach a missing handler) and names every missing piece. Never substitutes a production
 * operation.
 */
export function assertMatchTacticsInjection(injection: MatchTacticsInjection): void {
  const candidate = injection as unknown as Record<string, unknown>;
  const controls = (typeof candidate.controls === "object" && candidate.controls !== null
    ? candidate.controls
    : {}) as Record<string, unknown>;
  const problems = [
    ...initialDataProblems(candidate.initialData),
    ...missingFunctions(candidate.reads, READ_KEYS, "reads"),
    ...missingFunctions(candidate.actions, MUTATION_KEYS, "actions"),
    ...missingFunctions(controls.absence, ABSENCE_KEYS, "controls.absence"),
    ...missingFunctions(controls.matchDayAdditions, MATCH_DAY_ADDITION_KEYS, "controls.matchDayAdditions"),
    ...missingFunctions(controls.formationLibrary, FORMATION_LIBRARY_KEYS, "controls.formationLibrary"),
    ...(typeof candidate.onSquadChanged === "function" ? [] : ["onSquadChanged"]),
  ];
  if (problems.length > 0) {
    throw new Error(
      `MatchTacticsPanel injection is incomplete (${problems.join(", ")}). Injected mode never falls back to production Server Actions; supply every handler.`,
    );
  }
}
