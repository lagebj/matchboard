import type { E05RoundCoreSelection } from "./e05-fixture-types";

/**
 * Mirrors production's own `coreCount` derivation exactly
 * (`src/app/(app)/o/[orgSlug]/teams/[teamId]/page.tsx:376-383`):
 *
 * ```ts
 * coreCount: new Set(
 *   roundSelections.filter((s) => s.player.coreTeamId === team.id && s.role === "CORE").map((s) => s.playerId),
 * ).size
 * ```
 *
 * i.e. the distinct count of players whose own core team is the selected team AND whose
 * selection for that round is `CORE` (not `SUPPORT`/`DEVELOPMENT`/`BACKFILL`, and never a draft
 * or non-finalized selection — this fixture only ever records finalized selections, so there is
 * no separate `status` field to filter on here). E05-R3 remediation: this is the one function
 * that makes `E05HistoryRound.coreCount` traceable to real fixture records instead of a bare
 * literal with no supporting evidence.
 */
export function computeCoreCount(selections: E05RoundCoreSelection[], matchRoundId: string, teamId: string): number {
  return new Set(
    selections.filter((s) => s.matchRoundId === matchRoundId && s.role === "CORE" && s.playerCoreTeamId === teamId).map((s) => s.playerId),
  ).size;
}
