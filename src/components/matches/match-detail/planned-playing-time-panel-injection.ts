/**
 * Gate G Slice G2 — `PlannedPlayingTimePanel` injection seam.
 *
 * Mirrors the `MatchTacticsPanel` seam (`@/components/matches/match-tactics-panel-injection`): the
 * panel has two execution modes, chosen once at mount by whether the optional `injection` prop is
 * supplied.
 *
 * - **Production mode** (no `injection`, every real call site): the panel self-fetches through the
 *   existing `getPlannedPlayingTimeAction` Server Action exactly as before. Authentication,
 *   organisation scope, lineup/rotation-plan resolution and the planned-minutes calculation stay
 *   where they are -- in that Server Action and the canonical `planned-rotation.ts` domain
 *   functions it calls. Nothing in this file participates in production mode.
 * - **Injected mode** (`injection` supplied): the panel's single read goes through the caller's
 *   `read` function instead, optionally seeded with an already-resolved result so no read happens
 *   at all on mount. The production Server Action is never imported or called in this mode.
 *
 * `PlannedPlayingTimePanel` has no mutations and no nested self-mutating controls, so this
 * contract is deliberately smaller than `MatchTacticsPanel`'s: one result type, one read function,
 * one initial-state seed.
 *
 * Client-side injection is not an authorization mechanism. It exists so a non-production caller
 * (e.g. a UI Lab scenario, AU-B1) can mount the real component with real-shaped data; it must never
 * be used to route fixture data into production mutations (this component has none to begin with).
 */
import type { getPlannedPlayingTimeAction } from "@/app/(app)/matches/planned-rotation-actions";

/** The exact result shape `getPlannedPlayingTimeAction` returns -- reused, never reinvented. */
export type PlannedPlayingTimeResult = Awaited<ReturnType<typeof getPlannedPlayingTimeAction>>;

/**
 * Initial state for injected mode. Read once, at mount (like an uncontrolled input's
 * `defaultValue`) -- later changes to this object are ignored; subsequent state comes from the
 * injected `read`.
 *
 * - `loading`: the panel starts in its loading state and calls the injected `read` on mount (and
 *   again whenever `matchId`/`teamId` change, same as production).
 * - `resolved`: the panel renders `result` immediately and never calls `read` for this mount. A
 *   later change to `matchId`/`teamId` does **not** re-trigger a read in this case -- a resolved
 *   seed is frozen for the life of the mount. Mount a new panel instance (e.g. with a `key`) for a
 *   different match/team rather than expecting it to re-fetch; this is a deliberate, explicit
 *   contract, not an oversight, and it is what keeps a resolved fixture seed from ever being
 *   silently overwritten by a stale cross-match read.
 */
export type PlannedPlayingTimeInitialData =
  | { status: "loading" }
  | { status: "resolved"; result: PlannedPlayingTimeResult };

export type PlannedPlayingTimeInjection = {
  initial: PlannedPlayingTimeInitialData;
  read: (matchId: string, teamId: string) => Promise<PlannedPlayingTimeResult>;
};

function initialDataProblems(initial: unknown): string[] {
  if (typeof initial !== "object" || initial === null) return ["initial"];
  const data = initial as Record<string, unknown>;
  switch (data.status) {
    case "loading":
      return [];
    case "resolved":
      return "result" in data ? [] : ["initial.result"];
    default:
      return ["initial.status"];
  }
}

/**
 * Fails closed when an injection is incomplete: throws (rather than letting the panel run and
 * later reach a missing handler) and names every missing piece. Never substitutes a production
 * operation.
 */
export function assertPlannedPlayingTimeInjection(injection: PlannedPlayingTimeInjection): void {
  const candidate = injection as unknown as Record<string, unknown>;
  const problems = [
    ...initialDataProblems(candidate.initial),
    ...(typeof candidate.read === "function" ? [] : ["read"]),
  ];
  if (problems.length > 0) {
    throw new Error(
      `PlannedPlayingTimePanel injection is incomplete (${problems.join(", ")}). Injected mode never falls back to production Server Actions; supply every handler.`,
    );
  }
}
