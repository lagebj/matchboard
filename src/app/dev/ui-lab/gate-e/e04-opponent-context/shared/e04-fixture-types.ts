import type { FixtureIdentity } from "@/app/dev/ui-lab/gate-a/shared/fixture-identity";
import type { OpponentPreparationContext, PreviousEncounterSummary } from "@/lib/matches/match-insights/types";
import type { OpponentHistoryData, OpponentMatchRecord } from "@/lib/audit/opponent-history";
import type { MatchLifecycleStatus } from "@/lib/selection/planning-boundary";

/**
 * Gate E W4 — E04 (Opponent Detail / Previous encounter context). Fixture graph shared by both
 * child candidates (history-known, history-unknown).
 *
 * Deliberately the SAME record shapes production already uses, in two independent layers that
 * production itself keeps separate (CURRENT_STATE_AUDIT.md "Two parallel evidence sources"):
 *
 * - `opponentContext` is a hand-built `OpponentPreparationContext` (the exact type
 *   `buildOpponentContext()` — `src/lib/matches/match-insights/opponent-context.ts` — returns).
 *   It cannot be produced by calling that function directly (it is `server-only` and queries
 *   `db`), so this fixture builds the typed output literal instead and the fixture-integrity
 *   tests independently re-derive every `OpponentPattern.consistency`/`recency` value from the
 *   raw per-encounter facts below using the exact documented rule
 *   (`opponent-context.ts`'s own doc comments), never trusting the literal's own label.
 * - `opponentHistory` is a hand-built `OpponentHistoryData` (the exact type `getOpponentHistory()`
 *   — `src/lib/audit/opponent-history.ts` — returns), feeding the real, unmodified
 *   `PreviousEncountersDisplay` production component.
 *
 * `buildOpponentMemoryViewModel()` (`opponent-memory-view-model.ts`) IS pure and DB-free, so it
 * is called directly on `opponentContext` below — never re-implemented.
 */

export type E04Match = {
  matchId: string;
  occurredAt: Date;
  /** Whether the own team played home or away in this historical encounter. */
  homeAway: "HOME" | "AWAY";
};

export type E04Fixture = {
  identity: FixtureIdentity;
  /** The single frozen reference instant every classification and test uses. */
  now: Date;
  orgSlug: string;
  teamName: string;
  opponentDisplayName: string;
  /** The single upcoming League match this candidate prepares for. Never part of history. */
  upcomingMatch: {
    id: string;
    kickoffAt: Date;
    isHome: boolean;
    lifecycleStatus: MatchLifecycleStatus;
  };
  /** `null` models an unlinked opponent profile (no canonical identity to query history against —
   * distinct from a linked opponent with zero recorded encounters). */
  opponentTeamId: string | null;
  opponentContext: OpponentPreparationContext;
  opponentHistory: OpponentHistoryData | null;
  /** Raw facts the fixture-integrity tests re-derive `opponentContext`/`opponentHistory` from —
   * never read back from either derived shape. */
  rawEncounters: E04RawEncounter[];
};

/** One real historical encounter's raw facts, before any derived W/D/L, pattern, or memory shape
 * is computed. `sportingGoalsFor/Against` models the `OpponentSportingEvidence` table
 * `buildOpponentContext()` actually reads for `PreviousEncounterSummary.goalsFor/goalsAgainst`;
 * `reportGoalsFor/Against` models the separate `PostMatchReport` table `getOpponentHistory()`
 * reads. Production treats these as two independent sources (CURRENT_STATE_AUDIT.md) — this
 * fixture keeps them numerically consistent by construction, which production does not
 * guarantee. */
export type E04RawEncounter = {
  matchId: string;
  occurredAt: Date;
  homeAway: "HOME" | "AWAY";
  /** `null` models a genuinely missing/unrecorded result — never collapsed to 0. Only used for
   * `opponentHistory`/`OpponentMatchRecord`, which correctly supports this; never fed into
   * `opponentContext.previousEncounters`, whose `goalsFor/goalsAgainst` fields are
   * non-nullable `number` in production (the disclosed BLK-E04-01 gap — see BLOCKERS.md). */
  reportGoalsFor: number | null;
  reportGoalsAgainst: number | null;
  isCancelled: boolean;
  /** `null` when this encounter is outside `buildOpponentContext()`'s own
   * `MAX_PREVIOUS_ENCOUNTERS = 5` cap, or genuinely has no `OpponentSportingEvidence` row. */
  sportingGoalsFor: number | null;
  sportingGoalsAgainst: number | null;
  observation: {
    phase: string;
    polarity: "WORKING" | "PROBLEM" | "NEUTRAL" | "UNCERTAIN";
    factualSummary: string;
  } | null;
};

export type { OpponentPreparationContext, PreviousEncounterSummary, OpponentHistoryData, OpponentMatchRecord };
