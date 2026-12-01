import Link from "next/link";
import type { OpponentHistoryData, OpponentMatchRecord } from "@/lib/audit/opponent-history";
import { PREVIOUS_ENCOUNTERS_DISCLAIMER } from "@/lib/opponents/observation-labels";
import { formatDateInDisplayTimezone } from "./e04-date-format";

/**
 * E04-R3 remediation. The real, unmodified `PreviousEncountersDisplay`
 * (`src/components/opponents/previous-encounters-display.tsx`) renders two real production
 * links — `/opponents/{opponentTeamId}` and `/matches/{matchId}` — which are correct in
 * production (real database ids) but meaningless inside UI Lab, where `opponentTeamId`/`matchId`
 * are synthetic fixture strings with no corresponding record. Clicking either would leave UI Lab
 * for a real, authenticated app route that cannot resolve the synthetic id (a false affordance,
 * not merely a cosmetic issue).
 *
 * This is a narrow, UI-Lab-only presentation adapter — not a second Opponent History component.
 * It renders the IDENTICAL summary/record/recent-matches markup as `PreviousEncountersDisplay`,
 * over the exact same `OpponentHistoryData`/`OpponentMatchRecord` values that component already
 * receives (no new W/D/L computation, no new score orientation, no new evidence classification —
 * every number here is already `getOpponentHistory()`'s/`buildOpponentHistory()`'s own output,
 * only read). The only change is where the two links point: local fragment anchors into this
 * same Opponent Detail panel's own encounter chronology (`EncounterDetailList`), each carrying an
 * `?open=<matchId>` query param so the destination disclosure is actually expanded on arrival,
 * not merely scrolled to while still collapsed (mission brief §5: "a focused but still-collapsed
 * disclosure is not sufficient evidence access").
 *
 * Only the 5 most recent records (`recentMatches`) have a corresponding `EncounterDetailList`
 * entry — by construction, `buildOpponentContext()`'s own 5-match cap and
 * `PreviousEncountersDisplay`'s own `slice(0, 5)` select the same 5 newest records from the same
 * newest-first ordering, so every rendered row here always has a real anchor target. The two
 * older records (outside both caps) are never in `recentMatches`, so no row here ever links to
 * the "Earlier encounters outside the recent window" section — that section needs no
 * fixture-local link at all since it carries no observation to disclose.
 */

function formatResult(result: "won" | "drawn" | "lost" | null): string {
  if (result === "won") return "W";
  if (result === "drawn") return "D";
  if (result === "lost") return "L";
  return "—";
}

function resultColour(result: "won" | "drawn" | "lost" | null): string {
  if (result === "won") return "text-[var(--foreground)]";
  if (result === "lost") return "text-[var(--text-muted)] font-medium";
  if (result === "drawn") return "text-[var(--text-soft)]";
  return "text-[var(--text-muted)]";
}

function formatScore(homeGoals: number | null, awayGoals: number | null): string {
  if (homeGoals === null || awayGoals === null) return "—";
  return `${homeGoals}–${awayGoals}`;
}

function encounterHref(basePath: string, m: OpponentMatchRecord): string {
  return `${basePath}?panel=opponent-detail&open=${encodeURIComponent(m.matchId)}#e04-encounter-${m.matchId}`;
}

export function LocalPreviousEncounters({
  history,
  concernCount,
  latestConcernDate,
  basePath,
}: {
  history: OpponentHistoryData;
  concernCount: number;
  latestConcernDate: string | null;
  basePath: string;
}) {
  if (history.matches.length === 0) {
    return (
      <div className="rounded-[var(--tl-c-radius-object)] border border-[var(--border-soft)] bg-[var(--tl-c-surface)] p-5 space-y-3">
        <h3 className="text-base font-semibold text-[var(--foreground)]">Previous encounters</h3>
        <p className="text-sm text-[var(--text-muted)]">No previous encounters with this opponent.</p>
      </div>
    );
  }

  const recentMatches = history.matches.slice(0, 5);

  return (
    <div className="rounded-[var(--tl-c-radius-object)] border border-[var(--border-soft)] bg-[var(--tl-c-surface)] p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold text-[var(--foreground)]">Previous encounters</h3>
        <Link href={`${basePath}?panel=opponent-detail#e04-encounter-chronology`} className="text-sm text-[var(--accent-strong)] hover:underline">
          View encounter history
        </Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
        <div>
          <p className="text-xs text-[var(--text-muted)]">Played</p>
          <p className="text-[var(--foreground)] font-medium">{history.totalPlayed}</p>
        </div>
        <div>
          <p className="text-xs text-[var(--text-muted)]">Record</p>
          <p className="text-[var(--foreground)] font-medium">
            <span>{history.totalWon}W</span>
            <span className="text-[var(--text-muted)] mx-0.5">–</span>
            <span className="text-[var(--text-soft)]">{history.totalDrawn}D</span>
            <span className="text-[var(--text-muted)] mx-0.5">–</span>
            <span className="text-[var(--text-muted)]">{history.totalLost}L</span>
          </p>
        </div>
        <div>
          <p className="text-xs text-[var(--text-muted)]">Goals for/against</p>
          <p className="text-[var(--foreground)] font-medium">{history.goalsFor}–{history.goalsAgainst}</p>
        </div>
        {concernCount > 0 && (
          <div>
            <p className="text-xs text-[var(--text-muted)]">Environment concerns</p>
            <p className="text-[var(--warning)] font-medium">{concernCount}{latestConcernDate ? ` · ${latestConcernDate}` : ""}</p>
          </div>
        )}
      </div>

      {recentMatches.length > 0 && (
        <div className="space-y-2">
          <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[var(--text-muted)]">Recent matches</p>
          {recentMatches.map((m) => (
            <Link
              key={m.matchId}
              href={encounterHref(basePath, m)}
              data-testid={`e04-recent-match-link-${m.matchId}`}
              className="flex items-center justify-between text-sm border-b border-[var(--border-soft)] pb-2 last:border-b-0 last:pb-0 hover:bg-[var(--surface-hover)] rounded-md px-1.5 -mx-1.5 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className={`text-xs font-bold w-5 text-center shrink-0 ${resultColour(m.result)}`}>
                  {formatResult(m.result)}
                </span>
                <span className="text-[var(--text-muted)] shrink-0">{m.matchDate ? formatDateInDisplayTimezone(m.matchDate) : "—"}</span>
                <span className="text-[var(--foreground)] truncate">{m.teamName}</span>
                <span className="text-[var(--text-muted)] shrink-0">{m.homeAway === "HOME" ? "H" : "A"}</span>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="text-[var(--text-soft)] tabular-nums">{formatScore(m.homeGoals, m.awayGoals)}</span>
                {m.isCancelled && <span className="text-xs text-[var(--text-muted)]">Cancelled</span>}
              </div>
            </Link>
          ))}
        </div>
      )}

      <p className="text-xs text-[var(--text-muted)] italic">
        {PREVIOUS_ENCOUNTERS_DISCLAIMER}
      </p>
    </div>
  );
}
