import type { TeamFocusStatus } from "@/lib/coaching/team-focus";
import type { FixtureIdentity } from "@/app/dev/ui-lab/gate-a/shared/fixture-identity";

/**
 * Gate E W5 (E05 — Team Detail, tab-specific task). One shared fixture family for all three
 * child candidates (Focus/Movement/History) — same team, group, League Season, players, and a
 * reconciled sequence of rounds, per mission brief §7/§14. Field shapes mirror the real
 * production contracts documented in `docs/ui-lab/gate-e-w5-candidates/CURRENT_STATE_AUDIT.md`
 * ("Data contracts") rather than inventing a parallel shape.
 */

export type E05TeamFocusRow = {
  id: string;
  statement: string;
  context: string | null;
  status: TeamFocusStatus;
  startedAt: string;
  completedAt: string | null;
  closedAt: string | null;
  linkedIntentId: string | null;
};

/** Mirrors production `MovementEntry` (`team-detail.tsx:58-69`) exactly — no `direction` field.
 * Incoming/outgoing is derived by comparing `fromTeamName`/`toTeamName` against the selected
 * team's own name (`deriveMovementDirection()`), the same way a reader would have to today. */
export type E05MovementRole =
  | "CORE"
  | "SUPPORT"
  | "DEVELOPMENT"
  | "BACKFILL"
  | "CONFIDENCE_REBUILD"
  | "CORE_MATCH_DROP"
  | "REDUCED_MATCH_LOAD_DROP"
  | "MANUAL_OVERRIDE";

export type E05MovementEntry = {
  id: string;
  playerName: string;
  playerId: string;
  role: E05MovementRole;
  fromTeamName: string;
  toTeamName: string;
  roundLabel: string;
  /** `null` only for a draft/plan-level entry not yet tied to a finalized round. */
  matchRoundId: string | null;
  reason: string | null;
  isDraft: boolean;
};

/** Mirrors production `HistoryRound` (`team-detail.tsx:71-79`). `playedAt` is fixture-only
 * (production orders by `createdAt desc`, not a stored match date) — added so this fixture can
 * assert and render a real chronological order without inventing a production field. */
export type E05HistoryRound = {
  matchRoundId: string;
  roundLabel: string;
  playedAt: string;
  coreCount: number;
  supportSentCount: number;
  supportReceivedCount: number;
  squadRepairReceivedCount: number;
  developmentReceivedCount: number;
};

/** A minimal fixture-only "selection" record — mirrors the fields production's own `coreCount`
 * query actually reads (`db.selection.findMany({ select: { playerId, role, player: {
 * coreTeamId } } })`, `teams/[teamId]/page.tsx:364-369`). E05-R3 remediation: gives
 * `E05HistoryRound.coreCount` real, independently verifiable source records instead of a bare
 * literal. `playerCoreTeamId` mirrors `player.coreTeamId` — the player's own home/core team,
 * compared against the selected team to match production's exact filter. */
export type E05RoundCoreSelection = {
  playerId: string;
  matchRoundId: string;
  role: "CORE";
  playerCoreTeamId: string;
};

export type E05Fixture = {
  identity: FixtureIdentity;
  team: { teamId: string; teamName: string; groupSlug: string; groupName: string };
  season: { periodId: string; periodLabel: string };
  focuses: E05TeamFocusRow[];
  movements: E05MovementEntry[];
  historyRounds: E05HistoryRound[];
  /** Deterministic season-pattern presentation, built from real `TeamSeasonPattern` objects via
   * the actual `presentPattern()`/`rankPatterns()`/`selectTopPatternKeys()` pipeline — see
   * `e05-pattern-fixture.ts`. Never hand-authored `PatternViewModel` literals. */
  summaryPatterns: import("@/lib/team-season-profile/presentation").PatternViewModel[];
};
