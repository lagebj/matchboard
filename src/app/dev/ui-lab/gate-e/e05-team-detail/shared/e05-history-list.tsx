import { Surface } from "@/components/ui/surface";
import { StatusPill } from "@/components/ui/status-pill";
import type { E05HistoryRound, E05MovementEntry } from "./e05-fixture-types";
import { movementDirectionRoleLabel } from "./e05-movement-direction";

function formatPlayedAt(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

/**
 * Finalised-round history for the selected team (mission brief §10), newest-first — the same
 * ordering as production `HistoryTab`. Production's real `finalizedRounds` query has no
 * `leagueSeasonId` filter (`CURRENT_STATE_AUDIT.md` §B "History" /
 * `SOURCE_RECONCILIATION.md` §7), so this fixture declares its own honest scope rather than
 * labelling every row "this season" without a verified filter (brief §10 "Important scope
 * rule"). Each round's own movement, if any, is shown inline from the same shared
 * `movements` fixture used by the Movement candidate — never a second, independently invented
 * record of the same event (brief §10 "Required fixture" / "detail on demand").
 */
export function E05HistoryList({
  teamName,
  seasonLabel,
  rounds,
  movements,
}: {
  teamName: string;
  seasonLabel: string;
  rounds: E05HistoryRound[];
  movements: E05MovementEntry[];
}) {
  if (rounds.length === 0) {
    return (
      <Surface variant="default" padding="md">
        <p className="text-sm text-[var(--text-soft)]">No finalized rounds for this team yet.</p>
      </Surface>
    );
  }

  const sorted = [...rounds].sort((a, b) => new Date(b.playedAt).getTime() - new Date(a.playedAt).getTime());

  return (
    <div className="flex flex-col gap-2" data-testid="e05-history-list">
      <Surface variant="subtle" padding="sm">
        <p className="text-xs text-[var(--text-muted)]">
          Showing this team&rsquo;s {sorted.length} most recent finalized rounds. Production does not currently filter finalized-round history
          to the selected League Season ({seasonLabel}) — these rounds span whatever League Seasons the team has finalized rounds in, same as
          production today.
        </p>
      </Surface>

      {sorted.map((round) => {
        const roundMovements = movements.filter((m) => m.matchRoundId === round.matchRoundId);
        return (
          <details key={round.matchRoundId} className="group rounded-xl border border-[var(--border-soft)] bg-[var(--surface-base)] px-4 py-3">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
              <span className="text-sm font-medium text-[var(--foreground)] group-hover:text-[var(--accent-strong)]">{round.roundLabel}</span>
              <span className="flex items-center gap-2">
                <span className="text-[11px] text-[var(--text-muted)]">{formatPlayedAt(round.playedAt)}</span>
                <StatusPill variant="finalized" size="sm">
                  Finalised
                </StatusPill>
              </span>
            </summary>
            <div className="mt-2 flex flex-wrap gap-3 text-xs text-[var(--text-soft)]">
              <span>{round.coreCount} core</span>
              {round.supportSentCount > 0 && <span>{round.supportSentCount} sent as support</span>}
              {round.supportReceivedCount > 0 && <span>{round.supportReceivedCount} received support</span>}
              {round.squadRepairReceivedCount > 0 && <span>{round.squadRepairReceivedCount} received squad repair</span>}
              {round.developmentReceivedCount > 0 && <span>{round.developmentReceivedCount} received development</span>}
            </div>
            <div className="mt-3 border-t border-[var(--border-soft)] pt-2">
              {roundMovements.length === 0 ? (
                <p className="text-[11px] text-[var(--text-muted)]">No movement recorded for this round.</p>
              ) : (
                <ul className="flex flex-col gap-1">
                  {roundMovements.map((m) => (
                    <li key={m.id} className="text-[11px] text-[var(--text-muted)]">
                      {m.playerName} — {movementDirectionRoleLabel(m, teamName)} ({m.fromTeamName} &rarr; {m.toTeamName})
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </details>
        );
      })}
    </div>
  );
}
