/**
 * Gate G Slice G2 — `MatchFormatOverrideControls` injection seam.
 *
 * `MatchFormatOverrideControls` has two execution modes, chosen once at mount by whether the
 * optional `injection` prop is supplied:
 *
 * - **Production mode** (no `injection`, every real call site): the component calls the real
 *   `updateMatchFormatOverrideAction` Server Action exactly as before. Authentication,
 *   organisation scope, match-group access, canonical validation, persistence and revalidation
 *   all stay where they are — in that Server Action and `updateMatchFormatOverride()`
 *   (`src/lib/matches/match-format-override.ts`). Nothing in this file participates in
 *   production mode.
 * - **Injected mode** (`injection` supplied): the one mutation this component performs goes
 *   through `injection.update` instead. The component keeps its static top-level import of
 *   `updateMatchFormatOverrideAction` regardless of mode (dynamic-importing it would not make
 *   the guarantee below any stronger) — the actual guarantee is narrower and exact: injected
 *   mode never *invokes* the production Server Action.
 *
 * Unlike `MatchTacticsPanel`/`PlannedPlayingTimePanel`, this component already receives every
 * read-side value it needs as props (`matchOverride`, `inheritedFormat`, `liveReportingStarted`,
 * `frozenFormat`) — it never self-fetches. This seam therefore only needs to replace the single
 * mutation operation; there is no initial-data/read contract to add.
 *
 * The contract is atomic: once `injection` is present, `update` is required. There is
 * deliberately no `Partial<...>` here, so an incomplete injection can never fall back to a real
 * production mutation. `assertMatchFormatOverrideInjection()` enforces the same rule at runtime
 * for callers that build the object loosely (e.g. untyped fixtures).
 *
 * The handler signature mirrors the production Server Action one-for-one (same parameters, same
 * result shape) so the component's own save/clear logic is identical in both modes.
 *
 * Client-side injection is not an authorization mechanism. It exists so a non-production caller
 * (e.g. a UI Lab scenario, AU-B1) can mount the real component with real-shaped data; it must
 * never be used to route fixture data into production mutations.
 */
import type { MatchFormatDefinition } from "@/lib/live-match/match-format";
import type { updateMatchFormatOverrideAction } from "@/app/(app)/matches/actions";

/** The exact result shape `updateMatchFormatOverrideAction` returns — reused, never reinvented. */
export type MatchFormatOverrideResult = Awaited<ReturnType<typeof updateMatchFormatOverrideAction>>;

/** Every mutation `MatchFormatOverrideControls` performs, mirroring the production Server Action. */
export type MatchFormatOverrideActions = {
  /**
   * `format: null` means "remove the match-specific override and inherit from Team/LeagueSeason"
   * — never "write the inherited values as a new match-level override." A non-null `format` is
   * always a complete three-field definition; the component never submits a partial one.
   */
  update: (matchId: string, format: MatchFormatDefinition | null) => Promise<MatchFormatOverrideResult>;
};

export type MatchFormatOverrideInjection = MatchFormatOverrideActions;

const ACTION_KEYS = ["update"] as const satisfies readonly (keyof MatchFormatOverrideActions)[];

// Compile-time proof the runtime key list covers the whole type — adding an operation to
// `MatchFormatOverrideActions` without adding it here fails `tsc`, so the runtime guard can never
// silently fall behind.
type Exhaustive<T, K extends readonly PropertyKey[]> = [Exclude<keyof T, K[number]>] extends [never] ? true : false;
const _exhaustive: Exhaustive<MatchFormatOverrideActions, typeof ACTION_KEYS> = true;
void _exhaustive;

function missingFunctions(group: unknown, keys: readonly string[], prefix: string): string[] {
  if (typeof group !== "object" || group === null) return [prefix];
  const record = group as Record<string, unknown>;
  return keys.filter((key) => typeof record[key] !== "function").map((key) => `${prefix}.${key}`);
}

/**
 * Fails closed when an injection is incomplete: throws (rather than letting the component run
 * and later reach a missing handler) and names every missing piece. Never substitutes a
 * production operation.
 */
export function assertMatchFormatOverrideInjection(injection: MatchFormatOverrideInjection): void {
  const problems = missingFunctions(injection as unknown, ACTION_KEYS, "injection");
  if (problems.length > 0) {
    throw new Error(
      `MatchFormatOverrideControls injection is incomplete (${problems.join(", ")}). Injected mode never falls back to production Server Actions; supply every handler.`,
    );
  }
}
