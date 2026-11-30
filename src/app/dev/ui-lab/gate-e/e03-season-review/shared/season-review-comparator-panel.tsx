import { DistributionBar, DeltaMetric } from "@/components/viz";
import { Surface } from "@/components/ui/surface";
import { compareOpportunityShares, type OpportunitySeasonFacts } from "./opportunity-share-comparison";

/**
 * Gate E W3 — E03 directional comparator/distribution layer (UI-Lab-only, not a production
 * change). `buildSeasonReviewViewModel()`'s real Overview story cards (`season-review-overview.tsx`)
 * render a story's `supportingVisual` as a plain two-number pair -- not through one of the seven
 * ADR-0124/0125 evidence-visualization primitives, and with no season-over-season comparator at
 * all. XR-A01 ("comparison over time and meaningful baselines") and XR-A02 ("distribution that
 * explains opportunities") both require more than that.
 *
 * Remediation (2026-11-30, see `docs/ui-lab/gate-e-w3-candidates/REVIEW_RECORD.md` "Remediation
 * review"): this component previously (a) only rendered at all when the current season's
 * `OPPORTUNITY_DISTRIBUTION` story happened to be eligible, conflating "the canonical selector
 * omitted a story" with "the underlying fact is unavailable", and (b) passed raw
 * `playersWithoutCoreOpportunity` counts from two differently-sized squads straight into
 * `DeltaMetric`. It now reads the raw `OpportunityDistributionInput` facts directly (the same
 * facts the real selector's own input already carries) and compares SHARES via
 * `compareOpportunityShares()` (pure arithmetic, no new domain calculation), which correctly
 * treats a genuine zero baseline as a valid, usable comparator.
 */
export function SeasonReviewComparatorPanel({
  current,
  previous,
  previousLeagueSeasonName,
}: {
  current: OpportunitySeasonFacts;
  previous: OpportunitySeasonFacts | null;
  previousLeagueSeasonName: string | null;
}) {
  if (current.totalPlayers <= 0) return null;

  const comparison = compareOpportunityShares(current, previous);

  const withOpportunity = current.totalPlayers - current.playersWithoutCoreOpportunity;
  const currentSharePct = (current.playersWithoutCoreOpportunity / current.totalPlayers) * 100;

  return (
    <Surface variant="info" padding="lg" data-e03-comparator={comparison.status === "AVAILABLE" ? "available" : "unavailable"}>
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--info)]">Directional — UI Lab only</p>
      <h3 className="mt-1 text-sm font-semibold text-[var(--foreground)]">Opportunity distribution — distribution and comparator</h3>
      <p className="mt-1 text-xs text-[var(--text-muted)]">
        Composed only from the real <code>OpportunityDistributionInput</code> facts the real selector&apos;s own input
        already carries for this (and, when available, the previous) league season — no second domain calculation.
        Production&apos;s Overview does not render this view today.
      </p>

      <div className="mt-3">
        <DistributionBar
          question="How is this season's core-team opportunity split?"
          segments={[
            { label: "With core opportunity", value: withOpportunity },
            { label: "Without core opportunity", value: current.playersWithoutCoreOpportunity },
          ]}
          sampleContext={`Based on finalised selections across ${current.totalPlayers} players this season (${current.playersWithoutCoreOpportunity} of ${current.totalPlayers}, ${currentSharePct.toFixed(1)}% without core opportunity).`}
        />
      </div>

      {comparison.status === "AVAILABLE" ? (
        <div className="mt-3">
          <p className="text-xs text-[var(--text-soft)]">
            {current.playersWithoutCoreOpportunity} of {current.totalPlayers} players ({comparison.currentSharePct.toFixed(1)}%) this season vs{" "}
            {previous!.playersWithoutCoreOpportunity} of {previous!.totalPlayers} players ({comparison.previousSharePct.toFixed(1)}%) in{" "}
            {previousLeagueSeasonName ?? "the previous season"} — both original counts and denominators, not only the share.
          </p>
          <div className="mt-2">
            <DeltaMetric
              label="Share of players without core opportunity"
              current={comparison.currentSharePct}
              baseline={comparison.previousSharePct}
              unit="pp"
              formatValue={(v) => v.toFixed(1)}
              baselineLabel={previousLeagueSeasonName ? `vs ${previousLeagueSeasonName}` : "vs previous season"}
              sampleContext="Denominator-normalised share, in percentage points — not a relative percentage change, and not a claim that any difference was caused by coaching decisions (XR-A01: two compatible periods)."
            />
          </div>
        </div>
      ) : (
        <p className="mt-3 text-xs text-[var(--text-muted)]">{comparison.reason} No comparison is shown rather than inventing one.</p>
      )}
    </Surface>
  );
}
