/**
 * Gate G Slice G2 — `CoachingIntentSelector` injection seam.
 *
 * `CoachingIntentSelector` has two execution modes, chosen once at mount:
 *
 * - **Production mode** (no `injection`, and neither legacy override prop supplied): the selector
 *   uses the real `setCoachingIntentAction`/`removeCoachingIntentAction` Server Actions exactly as
 *   before. Authentication, organisation scope, team-group access and persistence stay where they
 *   are — in those Server Actions. Nothing in this file participates in production mode.
 * - **Injected mode** (`injection` supplied, or both legacy override props supplied): both
 *   mutations go through the caller-supplied `actions` below. No production Server Action module is
 *   ever imported or called.
 *
 * The contract is atomic: once a caller injects at all, both operations are required. There is
 * deliberately no `Partial<...>` anywhere in this shape, so a missing handler can never fall back
 * to a real production mutation. `assertCoachingIntentInjection()` enforces the same rule at
 * runtime for callers that build the object loosely (e.g. untyped fixtures).
 *
 * This replaces the Gate C W2 remediation (P1-06)'s per-operation `setCoachingIntentCommand`/
 * `removeCoachingIntentCommand` override props, which the selector still accepts for backward
 * compatibility but only as an atomic pair — see `coaching-intent-selector.tsx` for the
 * normalization and fail-closed rules.
 *
 * Client-side injection is not an authorization mechanism. It exists so a non-production caller
 * (e.g. a UI Lab scenario, AU-B1) can mount the real component with real-shaped data; it must
 * never be used to route fixture data into production mutations.
 */
import type { CoachingIntentScopeType } from "@/lib/coaching/types";

/** Every mutation `CoachingIntentSelector` performs, mirroring the production Server Actions. */
export type CoachingIntentActions = {
  setCoachingIntent: (
    scopeType: CoachingIntentScopeType,
    scopeId: string,
    category: string,
    note: string | null,
  ) => Promise<{ success: boolean; error?: string }>;
  removeCoachingIntent: (intentId: string) => Promise<{ success: boolean; error?: string }>;
};

export type CoachingIntentInjection = {
  actions: CoachingIntentActions;
};

const ACTION_KEYS = [
  "setCoachingIntent",
  "removeCoachingIntent",
] as const satisfies readonly (keyof CoachingIntentActions)[];

// Compile-time proof the runtime key list covers the whole type — adding an operation to
// `CoachingIntentActions` without adding it here fails `tsc`, so the runtime guard can never
// silently fall behind.
type Exhaustive<T, K extends readonly PropertyKey[]> = [Exclude<keyof T, K[number]>] extends [never] ? true : false;
const _exhaustive: Exhaustive<CoachingIntentActions, typeof ACTION_KEYS> = true;
void _exhaustive;

function missingFunctions(group: unknown, keys: readonly string[], prefix: string): string[] {
  if (typeof group !== "object" || group === null) return [prefix];
  const record = group as Record<string, unknown>;
  return keys.filter((key) => typeof record[key] !== "function").map((key) => `${prefix}.${key}`);
}

/**
 * Fails closed when an injection is incomplete: throws (rather than letting the selector run and
 * later reach a missing handler) and names every missing piece. Never substitutes a production
 * operation.
 */
export function assertCoachingIntentInjection(injection: CoachingIntentInjection): void {
  const candidate = injection as unknown as Record<string, unknown>;
  const problems = missingFunctions(candidate.actions, ACTION_KEYS, "actions");
  if (problems.length > 0) {
    throw new Error(
      `CoachingIntentSelector injection is incomplete (${problems.join(", ")}). Injected mode never falls back to production Server Actions; supply every handler.`,
    );
  }
}
