import { TabRail } from "@/components/ui/tab-rail";
import { Surface } from "@/components/ui/surface";
import { SectionHeader } from "@/components/ui/section-header";
import { TouchlineButton, TouchlinePageHeader } from "@/components/touchline";
import { buildOpponentMemoryViewModel } from "@/lib/matches/match-insights/opponent-memory-view-model";
import { EncounterDetailList } from "./encounter-detail-list";
import { LocalPreviousEncounters } from "./local-previous-encounters";
import { formatOsloDateTime, formatDateInDisplayTimezone } from "./e04-date-format";
import type { E04Fixture } from "./e04-fixture-types";
import type { E04Panel } from "./e04-candidate-page";

/**
 * Opponent Detail composition (mission brief §10 order: identity → compact historical summary →
 * most relevant substantiated observations → previous encounter chronology → detail on demand →
 * contextual return to Match Preparation). `LocalPreviousEncounters` (`./local-previous-
 * encounters.tsx`) renders the same `OpponentHistoryData` shape `getOpponentHistory()` returns —
 * identical markup/summary/W-D-L/score-orientation to the real, unmodified
 * `PreviousEncountersDisplay` (`src/components/opponents/previous-encounters-display.tsx`), with
 * only its two outbound links redirected to fixture-local destinations (E04-R3: that production
 * component's real `/opponents/{id}`/`/matches/{id}` links are meaningless for a synthetic
 * fixture id — see `local-previous-encounters.tsx`'s own doc comment). The recurring-evidence section
 * reuses the SAME `OpponentMemoryViewModel.patterns` Match Preparation's compact memory already
 * computed — not a second pattern-presentation implementation — so the two surfaces can never
 * disagree about which patterns qualify (BLK-E04-02 in BLOCKERS.md discloses the one real
 * architectural gap this exposes: production's actual Opponent Detail page instead renders a
 * different, unrelated tactical-tendency system, `OpponentTacticalTendencySection`, which this
 * candidate deliberately does not reuse).
 */
/** Presentation-only result-to-words mapping over an already-computed `OpponentMatchRecord`
 * (`result`/`isCancelled`/literal `homeGoals`/`awayGoals`) — not a second orientation/aggregation
 * implementation; `result` and the literal goals are already `computeMatchOutcome()`'s own
 * output, read here, never recomputed. */
function olderEncounterLabel(m: { isCancelled: boolean; result: "won" | "drawn" | "lost" | null; homeGoals: number | null; awayGoals: number | null; homeAway: string }): string {
  if (m.isCancelled) return "Cancelled";
  if (m.result === null || m.homeGoals === null || m.awayGoals === null) return "Result not recorded";
  const [ourGoals, theirGoals] = m.homeAway === "HOME" ? [m.homeGoals, m.awayGoals] : [m.awayGoals, m.homeGoals];
  const verb = m.result === "won" ? "Won" : m.result === "lost" ? "Lost" : "Drew";
  return `${verb} ${ourGoals}–${theirGoals}`;
}

export function OpponentDetailView({ fixture, basePath, openMatchId }: { fixture: E04Fixture; basePath: string; openMatchId?: string }) {
  const opponentMemory = buildOpponentMemoryViewModel(fixture.opponentContext);
  const { previousEncounters, opponentPatterns } = fixture.opponentContext;
  const cappedMatchIds = new Set(previousEncounters.map((e) => e.matchId));
  // The real, uncapped `getOpponentHistory()` output includes every match ever played against
  // this opponent; `buildOpponentContext()`'s own compact memory caps at the 5 most recent. The
  // encounters outside that cap are real history this candidate must not silently drop — shown
  // here, distinctly, rather than only existing in an unrendered data structure.
  const olderEncounters = (fixture.opponentHistory?.matches ?? []).filter((m) => !cappedMatchIds.has(m.matchId));

  return (
    <div className="mx-auto flex max-w-[720px] flex-col gap-5 py-4">
      <TabRail
        ariaLabel="Opponent context view"
        variant="pill"
        activeKey={"opponent-detail" as E04Panel}
        items={[
          { key: "preparation", label: "Match preparation", href: basePath },
          { key: "opponent-detail", label: "Opponent detail", href: `${basePath}?panel=opponent-detail` },
        ]}
      />

      <TouchlinePageHeader
        title={fixture.opponentDisplayName}
        context={`Preparing for the upcoming match on ${formatOsloDateTime(fixture.upcomingMatch.kickoffAt)} (Europe/Oslo)`}
      />

      {fixture.opponentHistory ? (
        <LocalPreviousEncounters history={fixture.opponentHistory} concernCount={0} latestConcernDate={null} basePath={basePath} />
      ) : null}

      {opponentMemory.hasHistory ? (
        <Surface padding="md">
          <SectionHeader
            title="Recurring tactical evidence"
            description="Patterns observed in more than one meeting against this exact opponent. A single observation is never shown here as a pattern."
          />
          <ul className="mt-3 flex flex-col gap-2" data-testid="e04-recurring-patterns">
            {opponentMemory.patterns.map((p) => (
              <li key={p.summary} className="text-[13px]">
                <p className="text-[var(--foreground)]">{p.summary}</p>
                <p className="text-[12px] text-[var(--text-muted)]">{p.qualifier}</p>
              </li>
            ))}
          </ul>
          {opponentPatterns.some((p) => p.consistency === "SINGLE_OBSERVATION") ? (
            <p className="mt-3 text-[12px] text-[var(--text-muted)]">
              One or more additional observations exist against this opponent with only a single recorded instance each — shown
              in the encounter chronology below, not here, since one observation is not yet a pattern.
            </p>
          ) : null}
        </Surface>
      ) : null}

      {previousEncounters.length > 0 ? (
        <Surface padding="md" id="e04-encounter-chronology">
          <SectionHeader
            title="Previous encounter chronology"
            description={`Observations recorded for ${previousEncounters.filter((e) => e.trustedObservation !== null).length} of ${previousEncounters.length} recorded meetings with this opponent.`}
          />
          <div className="mt-3">
            <EncounterDetailList encounters={previousEncounters} openMatchId={openMatchId} />
          </div>
        </Surface>
      ) : null}

      {olderEncounters.length > 0 ? (
        <Surface padding="md">
          <SectionHeader
            title="Earlier encounters outside the recent window"
            description="Not included in the 5-match compact memory above, but part of the real recorded history with this opponent."
          />
          <ul className="mt-3 flex flex-col gap-1.5 text-[13px]" data-testid="e04-older-encounters">
            {olderEncounters.map((m) => (
              <li key={m.matchId} className="flex items-baseline justify-between gap-3" data-testid={`e04-older-encounter-${m.matchId}`}>
                <span className="text-[var(--foreground)]">{olderEncounterLabel(m)}</span>
                <span className="text-[12px] text-[var(--text-muted)]">{formatDateInDisplayTimezone(m.matchDate!)}</span>
              </li>
            ))}
          </ul>
        </Surface>
      ) : null}

      <Surface padding="md" className="flex flex-col gap-3">
        <SectionHeader
          title="Use this evidence in preparation"
          description="Review this evidence in Match Preparation — a consideration grounded in recorded history, never a claim about what this opponent will do next."
        />
        <TouchlineButton as="a" href={basePath} variant="primary" size="md" className="self-start" data-testid="e04-review-in-preparation">
          Review this evidence in Match Preparation
        </TouchlineButton>
      </Surface>
    </div>
  );
}
