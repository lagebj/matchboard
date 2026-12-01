import { Surface } from "@/components/ui/surface";
import { StatusPill } from "@/components/ui/status-pill";
import { MovementArrow } from "@/components/ui/movement-arrow";
import type { E05MovementEntry } from "./e05-fixture-types";
import { movementDirectionRoleLabel } from "./e05-movement-direction";

const ARROW_ROLE_LABEL: Record<E05MovementEntry["role"], string> = {
  CORE: "core",
  SUPPORT: "support",
  DEVELOPMENT: "development",
  BACKFILL: "squad repair",
  CONFIDENCE_REBUILD: "confidence rebuild",
  CORE_MATCH_DROP: "dropped",
  REDUCED_MATCH_LOAD_DROP: "dropped",
  MANUAL_OVERRIDE: "manual override",
};

/**
 * Recorded movement for the selected team (mission brief §9). Closes production's one real
 * presentation gap: `MovementArrow` is used with `compact={false}` (not a new component — see
 * `CURRENT_STATE_AUDIT.md` "MovementArrow contract") so the role already has a text label, and
 * `movementDirectionRoleLabel()` adds the one thing neither `MovementEntry` nor `MovementArrow`
 * has today — an explicit "Incoming support"/"Outgoing support" text label, never conveyed by
 * arrow orientation or colour alone (brief: "must also be available as text").
 */
export function E05MovementList({ teamName, movements }: { teamName: string; movements: E05MovementEntry[] }) {
  if (movements.length === 0) {
    return (
      <Surface variant="default" padding="md">
        <p className="text-sm text-[var(--text-soft)]">No cross-team movement recorded for this team yet.</p>
      </Surface>
    );
  }

  return (
    <div className="flex flex-col gap-2" data-testid="e05-movement-list">
      {movements.map((entry) => {
        const directionRoleLabel = movementDirectionRoleLabel(entry, teamName);
        return (
          <div key={entry.id} className="rounded-xl border border-[var(--border-soft)] bg-[var(--surface-base)] px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm font-medium text-[var(--foreground)]">{entry.playerName}</span>
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill variant="neutral" size="sm">
                  {directionRoleLabel}
                </StatusPill>
                {entry.isDraft && <StatusPill variant="warning" size="sm">Draft — not yet finalised</StatusPill>}
              </div>
            </div>
            <div className="mt-2">
              <MovementArrow fromTeam={entry.fromTeamName} toTeam={entry.toTeamName} role={ARROW_ROLE_LABEL[entry.role]} compact={false} />
            </div>
            {entry.reason && <p className="mt-1 text-xs text-[var(--text-muted)]">{entry.reason}</p>}
            <p className="mt-1 text-[10px] text-[var(--text-muted)]">{entry.roundLabel}</p>
          </div>
        );
      })}

      <Surface variant="subtle" padding="sm" className="mt-2">
        <p className="text-xs text-[var(--text-muted)]">
          Possible movement (production) and Rules &amp; Links (production) hold the candidate-creation and rotation-path tools behind this
          recorded history — not reproduced here.
        </p>
      </Surface>
    </div>
  );
}
