import { PeriodBars } from "@/components/viz";
import { Surface } from "@/components/ui/surface";
import { trajectoryLabel, confidenceLabel } from "@/lib/team-season-profile/presentation";
import type { TeamSeasonPattern } from "@/lib/team-season-profile/contracts";
import type { SeasonWindowBounds } from "./seasonal-themes-fixtures";

/**
 * Gate E W3 — E07 directional two-window breakdown (UI-Lab-only, not a production change).
 * Production's real `TeamPatternsTab`/`TeamSeasonPatternSummary` already show a pattern's
 * `trajectoryLabel` (the CONCLUSION of an earlier-vs-recent comparison
 * `classifyRateTrajectory()`/`classifyThemeTrajectory()` already computed) but never the two
 * windows' own observation counts side by side. E07's register acceptance ("at least two time
 * windows versus insufficient sample") asks for exactly that per-window visibility.
 *
 * Remediation (2026-11-30): this component previously derived window boundary dates from
 * `pattern.firstObservedAt`/`lastObservedAt` (observation-creation timestamps, not window
 * boundaries) and never distinguished a pattern's own SUPPORTING-match count from the window's
 * TOTAL ELIGIBLE-match count. It now takes `windowBounds` — real fixture match dates and eligible
 * totals (`seasonal-themes-fixtures.ts`'s `SeasonWindowBounds`, UI-Lab-only, no production
 * contract change) — explicitly, and labels each count as "N of M eligible matches". The
 * SUPPORTING count itself is still the same legitimate `sample.matches - sample.recentMatches`
 * subtraction `presentTacticalTheme()` already implies; only the eligible-total and the dates
 * are new. No second recurring-theme or trajectory algorithm is introduced.
 */
export function SeasonalWindowBreakdown({ pattern, title, windowBounds }: { pattern: TeamSeasonPattern; title: string; windowBounds: SeasonWindowBounds }) {
  const recentSupporting = pattern.sample.recentMatches ?? 0;
  const earlierSupporting = Math.max(0, pattern.sample.matches - recentSupporting);
  const { earlierWindow, recentWindow } = windowBounds;

  return (
    <Surface variant="info" padding="lg" data-e07-window-breakdown={pattern.key}>
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--info)]">Directional — UI Lab only</p>
      <h3 className="mt-1 text-sm font-semibold text-[var(--foreground)]">{title} — two-window breakdown</h3>
      <p className="mt-1 text-xs text-[var(--text-muted)]">
        Window dates and eligible-match totals come from the fixed fixture match list, not from{" "}
        <code>firstObservedAt</code>/<code>lastObservedAt</code> (observation timestamps, not window boundaries).
        Trajectory and confidence are the real <code>buildTacticalThemePatterns()</code> classifier output — no
        second recurring-theme or trajectory calculation. Production&apos;s <code>TeamPatternsTab</code> shows the
        trajectory label but not this per-window breakdown today.
      </p>

      <div className="mt-3">
        <PeriodBars
          question={`When did matches supporting "${title}" occur?`}
          bars={[
            { label: `Earlier (${earlierWindow.startDate} to ${earlierWindow.endDate})`, value: earlierSupporting },
            { label: `Recent (${recentWindow.startDate} to ${recentWindow.endDate})`, value: recentSupporting },
          ]}
          sampleContext={`${earlierSupporting} of ${earlierWindow.eligibleMatches} eligible matches earlier · ${recentSupporting} of ${recentWindow.eligibleMatches} eligible matches recently${
            pattern.approximateTiming ? " · some timing approximate" : ""
          }`}
        />
        <p className="mt-2 text-xs text-[var(--text-soft)]">
          {trajectoryLabel(pattern.trajectory) ?? "No material change"} — {confidenceLabel(pattern.evidenceStrength)}.
        </p>
      </div>
    </Surface>
  );
}
