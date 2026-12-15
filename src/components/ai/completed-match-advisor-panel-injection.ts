/**
 * Gate G Slice G2 — `CompletedMatchAdvisorPanel` injection seam.
 *
 * `CompletedMatchAdvisorPanel` has two execution modes, chosen once at mount by whether the
 * optional `injection` prop is supplied:
 *
 * - **Production mode** (no `injection`, every real call site): the panel resolves the real
 *   organisation slug via `useOrgSlug()` and calls the three real Server Actions
 *   (`answerAiInsightClarificationAction`, `confirmAiDevelopmentSuggestionAction`,
 *   `dismissAiInsightAction`) exactly as before. Authentication, tenant scope, match-group
 *   access, persisted insight lookup/state transitions, the canonical development-thread write,
 *   and security audit logging all stay where they are — in those Server Actions and the domain
 *   services they call. Nothing in this file participates in production mode.
 * - **Injected mode** (`injection` supplied): all three mutations go through the caller-supplied
 *   `injection.actions` instead, using the caller-supplied `injection.orgSlug` as the fixture
 *   execution context. No production Server Action is ever invoked.
 *
 * The panel never self-fetches — the server-owned `CompletedMatchAdvisorViewModel`
 * (`@/lib/ai/presentation/completed-match-advisor`) is always supplied as the `viewModel` prop by
 * the caller, in both modes. This seam therefore only replaces the three mutation operations;
 * there is no initial-data/read contract to add, and this file must never introduce one.
 *
 * The contract is atomic: once a caller injects at all, every one of the three handlers plus a
 * non-empty fixture `orgSlug` is required. There is deliberately no `Partial<...>` anywhere in
 * this shape, so a missing handler or an invalid fixture context can never fall back to a real
 * production mutation. `assertCompletedMatchAdvisorInjection()` enforces the same rule at runtime
 * for callers that build the object loosely (e.g. untyped fixtures).
 *
 * The injected `orgSlug` is a fixture execution context only — it is never an authorization
 * mechanism and is never passed to a real Server Action. Client-side injection exists so a
 * non-production caller (e.g. a UI Lab scenario, AU-B1) can mount the real component with
 * real-shaped data and without a real authenticated organisation context; it must never be used
 * to route fixture data into production mutations.
 */
import type {
  answerAiInsightClarificationAction,
  confirmAiDevelopmentSuggestionAction,
  dismissAiInsightAction,
} from "@/app/(app)/o/[orgSlug]/matches/[matchId]/ai-insight-actions";

/** Every mutation `CompletedMatchAdvisorPanel` performs, mirroring the production Server Actions
 * one-for-one (same parameters, same `AiInsightActionResult` success/failure shape). */
export type CompletedMatchAdvisorActions = {
  answerClarification: typeof answerAiInsightClarificationAction;
  confirmDevelopmentSuggestion: typeof confirmAiDevelopmentSuggestionAction;
  dismissInsight: typeof dismissAiInsightAction;
};

export type CompletedMatchAdvisorInjection = {
  /** A fixture execution context only — not a permission grant. Must be a non-empty string. */
  orgSlug: string;
  actions: CompletedMatchAdvisorActions;
};

const ACTION_KEYS = [
  "answerClarification",
  "confirmDevelopmentSuggestion",
  "dismissInsight",
] as const satisfies readonly (keyof CompletedMatchAdvisorActions)[];

// Compile-time proof the runtime key list covers the whole type — adding an operation to
// `CompletedMatchAdvisorActions` without adding it here fails `tsc`, so the runtime guard can
// never silently fall behind.
type Exhaustive<T, K extends readonly PropertyKey[]> = [Exclude<keyof T, K[number]>] extends [never] ? true : false;
const _exhaustive: Exhaustive<CompletedMatchAdvisorActions, typeof ACTION_KEYS> = true;
void _exhaustive;

function missingFunctions(group: unknown, keys: readonly string[], prefix: string): string[] {
  if (typeof group !== "object" || group === null) return [prefix];
  const record = group as Record<string, unknown>;
  return keys.filter((key) => typeof record[key] !== "function").map((key) => `${prefix}.${key}`);
}

/**
 * Fails closed when an injection is incomplete or its fixture context is invalid: throws (rather
 * than letting the panel run and later reach a missing handler) and names every missing or
 * invalid piece. Never substitutes a production operation or a production organisation slug.
 */
export function assertCompletedMatchAdvisorInjection(injection: CompletedMatchAdvisorInjection): void {
  const problems: string[] = [];
  const candidate = injection as unknown as Record<string, unknown>;
  if (typeof candidate.orgSlug !== "string" || candidate.orgSlug.length === 0) {
    problems.push("orgSlug (must be a non-empty string)");
  }
  problems.push(...missingFunctions(candidate.actions, ACTION_KEYS, "actions"));
  if (problems.length > 0) {
    throw new Error(
      `CompletedMatchAdvisorPanel injection is incomplete (${problems.join(", ")}). Injected mode never falls back to production Server Actions or a production organisation context; supply every handler and a valid fixture orgSlug.`,
    );
  }
}
