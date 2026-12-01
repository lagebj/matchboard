import type { E05MovementEntry, E05MovementRole } from "./e05-fixture-types";

/**
 * Production's `MovementEntry` has no `direction` field (`CURRENT_STATE_AUDIT.md` §B
 * "Movement") — a reader must compare `fromTeamName`/`toTeamName` against the selected team's
 * own name. This is the one real gap E05's Movement candidate closes with an explicit text
 * label (mission brief §9 "Critical distinction" / "Movement direction must also be available
 * as text"). Pure and independently unit-tested — never duplicated inline in a component.
 */
export type E05MovementDirection = "INCOMING" | "OUTGOING";

export function deriveMovementDirection(entry: E05MovementEntry, selectedTeamName: string): E05MovementDirection {
  if (entry.toTeamName === selectedTeamName) return "INCOMING";
  if (entry.fromTeamName === selectedTeamName) return "OUTGOING";
  throw new Error(
    `Movement entry ${entry.id} does not reference the selected team ("${selectedTeamName}") as either side (from="${entry.fromTeamName}", to="${entry.toTeamName}")`,
  );
}

const ROLE_DIRECTION_LABELS: Record<E05MovementRole, { incoming: string; outgoing: string }> = {
  CORE: { incoming: "Incoming core", outgoing: "Outgoing core" },
  SUPPORT: { incoming: "Incoming support", outgoing: "Outgoing support" },
  DEVELOPMENT: { incoming: "Incoming development movement", outgoing: "Outgoing development movement" },
  BACKFILL: { incoming: "Incoming squad repair", outgoing: "Outgoing squad repair" },
  CONFIDENCE_REBUILD: { incoming: "Incoming confidence rebuild", outgoing: "Outgoing confidence rebuild" },
  CORE_MATCH_DROP: { incoming: "Dropped in (core match conflict)", outgoing: "Dropped (core match conflict)" },
  REDUCED_MATCH_LOAD_DROP: { incoming: "Dropped in (reduced load)", outgoing: "Dropped (reduced load)" },
  MANUAL_OVERRIDE: { incoming: "Incoming (manual override)", outgoing: "Outgoing (manual override)" },
};

/** The one text label the candidate renders next to `MovementArrow` — combines direction and
 * role so "incoming"/"outgoing" is never conveyed by arrow orientation or colour alone. */
export function movementDirectionRoleLabel(entry: E05MovementEntry, selectedTeamName: string): string {
  const direction = deriveMovementDirection(entry, selectedTeamName);
  const labels = ROLE_DIRECTION_LABELS[entry.role];
  return direction === "INCOMING" ? labels.incoming : labels.outgoing;
}
