import { DistributionBar, DeltaMetric } from "@/components/viz";
import { Surface } from "@/components/ui/surface";
import type { SeasonReviewStory } from "@/lib/season/season-review-view-model";

/**
 * Gate E W3 — E03 directional comparator/distribution layer (UI-Lab-only, not a production
 * change). `buildSeasonReviewViewModel()`'s real Overview story cards (`season-review-overview.tsx`)
 * render a story's `supportingVisual` as a plain two-number pair -- not through one of the seven
 * ADR-0124/0125 evidence-visualization primitives, and with no season-over-season comparator at
 * all. XR-A01 ("comparison over time and meaningful baselines") and XR-A02 ("distribution that
 * explains opportunities") both require more than that.
 *
 * This component adds exactly that, from data already computed by the real selector -- it runs
 * the real, unmodified `buildSeasonReviewViewModel()` a second time against a second real
 * `SeasonReviewViewModelInput` (a different, already-finalised league season), which is a valid
 * XR-A01 comparator type ("two compatible periods") -- never a new domain calculation. When no
 * earlier season exists, or the earlier season's own selector did not produce a comparable
 * story, this says so plainly instead of fabricating a baseline.
 */
export function SeasonReviewComparatorPanel({
  currentStories,
  previousStories,
  previousLeagueSeasonName,
}: {
  currentStories: SeasonReviewStory[];
  previousStories: SeasonReviewStory[] | null;
  previousLeagueSeasonName: string | null;
}) {
  const current = currentStories.find((s) => s.family === "OPPORTUNITY_DISTRIBUTION");
  if (!current || current.supportingVisual?.kind !== "SIMPLE_SPLIT") return null;

  const previous = previousStories?.find((s) => s.family === "OPPORTUNITY_DISTRIBUTION") ?? null;
  const previousSplit = previous?.supportingVisual?.kind === "SIMPLE_SPLIT" ? previous.supportingVisual : null;

  return (
    <Surface variant="info" padding="lg" data-e03-comparator={previousSplit ? "available" : "unavailable"}>
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--info)]">Directional — UI Lab only</p>
      <h3 className="mt-1 text-sm font-semibold text-[var(--foreground)]">Opportunity distribution — distribution and comparator</h3>
      <p className="mt-1 text-xs text-[var(--text-muted)]">
        Composed only from the real <code>SeasonReviewStory</code> fields the real selector already produced for this
        (and, when available, the previous) league season — no second domain calculation. Production&apos;s Overview
        does not render this view today.
      </p>

      <div className="mt-3">
        <DistributionBar
          question="How is this season's core-team opportunity split?"
          segments={current.supportingVisual.parts}
          sampleContext={current.coverageNote}
        />
      </div>

      {previousSplit ? (
        <div className="mt-3">
          <DeltaMetric
            label="Players without core opportunity"
            current={current.supportingVisual.parts[1]?.value ?? 0}
            baseline={previousSplit.parts[1]?.value ?? 0}
            baselineLabel={previousLeagueSeasonName ? `vs ${previousLeagueSeasonName}` : "vs previous season"}
            sampleContext="Same measure, two completed league seasons — a valid comparator (XR-A01)."
          />
        </div>
      ) : (
        <p className="mt-3 text-xs text-[var(--text-muted)]">
          {previousLeagueSeasonName
            ? `${previousLeagueSeasonName} did not have a materially different opportunity-distribution story of its own — no comparator is shown rather than inventing one.`
            : "No earlier finalised league season exists for this organisation yet — no comparator is shown."}
        </p>
      )}
    </Surface>
  );
}
