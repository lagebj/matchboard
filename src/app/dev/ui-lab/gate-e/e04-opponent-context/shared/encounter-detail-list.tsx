import type { PreviousEncounterSummary } from "@/lib/matches/match-insights/types";
import { formatDateInDisplayTimezone } from "./e04-date-format";

/** Presentation-only goal-to-words mapping over already-known, already-oriented numbers — the
 * same class of formatting `PreviousEncountersDisplay`'s own module-private `formatResult()`
 * does independently for its own (different: home/away-literal, nullable) shape. Not a second
 * implementation of `opponent-memory-view-model.ts`'s module-private `resultLabel()`, which is
 * not exported for reuse; this one happens to read `PreviousEncounterSummary`'s already
 * team-relative `goalsFor/goalsAgainst` fields directly. */
function summariseGoals(goalsFor: number, goalsAgainst: number): string {
  if (goalsFor > goalsAgainst) return `Won ${goalsFor}–${goalsAgainst}`;
  if (goalsFor < goalsAgainst) return `Lost ${goalsFor}–${goalsAgainst}`;
  return `Drew ${goalsFor}–${goalsAgainst}`;
}

/**
 * "Detail on demand" (mission brief §10 Opponent Detail composition item 5): each previous
 * encounter is collapsed to one line by default; a native `<details>` disclosure (keyboard- and
 * screen-reader-accessible with no JS) reveals the encounter's own recorded observation, style
 * tags, and concern tags — never a second table duplicating `PreviousEncountersDisplay`'s own
 * W/D/L summary above it. An encounter with no recorded observation says so plainly rather than
 * hiding the disclosure control (coverage must be visibly sparse, not silently absent).
 *
 * `openMatchId` (E04-R3 remediation): when set, that one encounter's `<details>` renders with
 * the native `open` attribute already present server-side — a real, bookmarkable, browser-Back-
 * friendly "selected encounter" URL state (`?open=<matchId>`), not new client-side JavaScript
 * disclosure state. `id={`e04-encounter-${matchId}`}` makes each row a real same-page fragment
 * target for `LocalPreviousEncounters`'s row links.
 */
export function EncounterDetailList({ encounters, openMatchId }: { encounters: PreviousEncounterSummary[]; openMatchId?: string }) {
  return (
    <ul className="flex flex-col gap-2" data-testid="e04-encounter-detail-list">
      {encounters.map((e) => (
        <li key={e.matchId}>
          <details
            id={`e04-encounter-${e.matchId}`}
            open={e.matchId === openMatchId ? true : undefined}
            className="group rounded-[var(--tl-c-radius-object)] border border-[var(--border-soft)] bg-[var(--tl-c-surface)] px-4 py-2.5"
            data-testid={`e04-encounter-${e.matchId}`}
          >
            <summary className="flex cursor-pointer list-none items-baseline justify-between gap-3 text-[13px] text-[var(--foreground)]">
              <span className="font-medium">{summariseGoals(e.goalsFor, e.goalsAgainst)}</span>
              <span className="text-[12px] text-[var(--text-muted)]">{formatDateInDisplayTimezone(e.occurredAt)}</span>
            </summary>
            <div className="mt-2 flex flex-col gap-1 text-[12px] text-[var(--text-muted)]">
              {e.trustedObservation ? (
                <p className="text-[var(--text-default)]">
                  &ldquo;{e.trustedObservation.text}&rdquo;
                  <span className="ml-1 text-[11px] text-[var(--text-muted)]">
                    ({e.trustedObservation.source === "OPPONENT_ENCOUNTER_SUMMARY" ? "coach observation" : "post-match note"})
                  </span>
                </p>
              ) : (
                <p>No coach observation recorded for this meeting.</p>
              )}
              {e.overallEnvironment ? <p>Environment: {e.overallEnvironment.toLowerCase()}</p> : null}
              {e.playingStyleTags.length > 0 ? <p>Style noted: {e.playingStyleTags.join(", ")}</p> : null}
              {e.concernCategories.length > 0 ? <p>Concerns: {e.concernCategories.join(", ")}</p> : null}
            </div>
          </details>
        </li>
      ))}
    </ul>
  );
}
