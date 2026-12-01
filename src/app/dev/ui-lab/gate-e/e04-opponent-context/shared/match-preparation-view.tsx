import { TabRail } from "@/components/ui/tab-rail";
import { TouchlinePageHeader } from "@/components/touchline";
import { Surface } from "@/components/ui/surface";
import { SectionHeader } from "@/components/ui/section-header";
import { MatchIdentityCard } from "@/components/matches/match-detail/match-identity-card";
import { MatchPreparationWidget } from "@/components/matches/match-detail/match-preparation-widget";
import { MatchOpponentMemory } from "@/components/matches/match-detail/match-opponent-memory";
import { buildMatchPresentation } from "@/lib/matches/match-presentation";
import type { MatchPreparationInput } from "@/lib/matches/match-detail-view-model";
import { DirectionalEmptyHistoryNote } from "./directional-empty-history-note";
import { formatOsloDateTime } from "./e04-date-format";
import type { E04Fixture } from "./e04-fixture-types";
import type { E04Panel } from "./e04-candidate-page";
import { buildOpponentMemoryViewModel } from "@/lib/matches/match-insights/opponent-memory-view-model";

/**
 * Match Preparation composition (mission brief §10, preserving ADR-0157 §6's hierarchy: match
 * identity → opponent memory → current plan). `MatchIdentityCard`, `MatchPreparationWidget`, and
 * `MatchOpponentMemory` are the real, unmodified production components — byte-identical to the
 * ones the Atlas Follow-up Match Preparation fixture already renders
 * (`src/app/dev/ui-lab/atlas-followup/match-preparation/`). Ranked Match Insights and the pitch/
 * lineup self-fetch from a live match via Server Actions in production and are intentionally not
 * static-fixtured here, matching that existing documented exclusion.
 */
export function MatchPreparationView({ fixture, basePath }: { fixture: E04Fixture; basePath: string }) {
  const presentation = buildMatchPresentation({
    id: fixture.upcomingMatch.id,
    href: null,
    teamName: fixture.teamName,
    opponentName: fixture.opponentDisplayName,
    isHome: fixture.upcomingMatch.isHome,
    kickoffAt: fixture.upcomingMatch.kickoffAt,
    lifecycleStatus: fixture.upcomingMatch.lifecycleStatus,
  });

  const preparationInput: MatchPreparationInput = {
    squadSelectedCount: 11,
    squadTarget: 12,
    hasLineup: true,
    hasPlannedRotation: false,
  };

  const opponentMemory = buildOpponentMemoryViewModel(fixture.opponentContext);

  return (
    <div className="mx-auto flex max-w-[720px] flex-col gap-5 py-4">
      <TabRail
        ariaLabel="Opponent context view"
        variant="pill"
        activeKey={"preparation" as E04Panel}
        items={[
          { key: "preparation", label: "Match preparation", href: basePath },
          { key: "opponent-detail", label: "Opponent detail", href: `${basePath}?panel=opponent-detail` },
        ]}
      />

      <TouchlinePageHeader
        title={`${fixture.teamName} vs ${fixture.opponentDisplayName}`}
        context={`Upcoming League match — kickoff ${formatOsloDateTime(fixture.upcomingMatch.kickoffAt)} (Europe/Oslo)`}
      />

      <div className="flex items-center justify-center rounded-[var(--tl-radius-widget)] border border-[var(--tl-widget-border)] bg-[var(--tl-widget)] p-6">
        <MatchIdentityCard presentation={presentation} ownKitColor="#1d4e89" />
      </div>

      {/* Position 1: match identity and preparation readiness, together. */}
      <div data-testid="e04-prep-readiness">
        <MatchPreparationWidget input={preparationInput} />
      </div>

      {/* Position 2: opponent memory (ADR-0157 §6 — opponent memory precedes ranked Match
          Insights and the current plan; E04-R4 remediation — a prior revision of this candidate
          placed the position-3 placeholder here instead, ahead of opponent memory). */}
      <div data-testid="e04-prep-opponent-memory">
        <MatchOpponentMemory opponentMemory={opponentMemory} opponentTabHref={`${basePath}?panel=opponent-detail`} />
        {!opponentMemory.hasHistory ? <DirectionalEmptyHistoryNote /> : null}
      </div>

      {/* Position 3: ranked Match Insights / current plan — explicitly directional; the real
          components self-fetch from a live match via Server Actions in production and are
          intentionally not static-fixtured here (same documented exclusion as the Atlas
          Follow-up Match Preparation fixture). */}
      <div data-testid="e04-prep-insights-placeholder">
        <Surface padding="md">
          <SectionHeader title="Ranked insights and current plan" description="Rendered by the live surface only." />
          <p className="mt-2 text-[13px] text-[var(--text-muted)]">
            Match Insights and the pitch/lineup self-fetch from the live match in production — see the real match page. This
            candidate covers the deterministic preparation hierarchy around them; neither self-fetching component is run
            against this candidate's synthetic fixture data.
          </p>
        </Surface>
      </div>

      {/* Position 4: secondary preparation context. */}
      <Surface padding="md" className="flex flex-col gap-2" data-testid="e04-prep-secondary-context">
        <SectionHeader
          title="Opponent context"
          description={
            opponentMemory.hasHistory
              ? "Full encounter history, recurring evidence, and source drilldown."
              : "No recorded encounters yet, but the opponent profile itself is linked and inspectable."
          }
        />
        <p className="text-[13px] text-[var(--text-muted)]">
          Open the Opponent detail view above to inspect every recorded meeting, the exact matches supporting each recurring
          observation, and this opponent&apos;s full historical record.
        </p>
      </Surface>
    </div>
  );
}
