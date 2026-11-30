import { PeriodBars } from "@/components/viz";
import { Surface } from "@/components/ui/surface";
import { trajectoryLabel, confidenceLabel } from "@/lib/team-season-profile/presentation";
import type { TeamSeasonPattern } from "@/lib/team-season-profile/contracts";

/**
 * Gate E W3 — E07 directional two-window breakdown (UI-Lab-only, not a production change).
 * Production's real `TeamPatternsTab`/`TeamSeasonPatternSummary` already show a pattern's
 * `trajectoryLabel` (the CONCLUSION of an earlier-vs-recent comparison
 * `classifyRateTrajectory()`/`classifyThemeTrajectory()` already computed) but never the two
 * windows' own observation counts side by side. E07's register acceptance ("at least two time
 * windows versus insufficient sample") asks for exactly that per-window visibility.
 *
 * This component reads only fields the real `TeamSeasonPattern` contract (ADR-0156) already
 * carries -- `sample.matches`, `sample.recentMatches`, `firstObservedAt`, `lastObservedAt`,
 * `trajectory`, `evidenceStrength`, `approximateTiming` -- and does no new domain math: "earlier"
 * is simply `sample.matches - sample.recentMatches`, the same subtraction `presentTacticalTheme()`
 * already implies when it shows `recentMatches` "of the last 4". No second recurring-theme or
 * trajectory algorithm is introduced.
 */
function formatDate(iso: string | null): string {
  if (!iso) return "unknown";
  return iso.slice(0, 10);
}

export function SeasonalWindowBreakdown({ pattern, title }: { pattern: TeamSeasonPattern; title: string }) {
  const recentMatches = pattern.sample.recentMatches ?? 0;
  const earlierMatches = Math.max(0, pattern.sample.matches - recentMatches);
  const hasTwoWindows = recentMatches > 0 && earlierMatches > 0;

  return (
    <Surface variant="info" padding="lg" data-e07-window-breakdown={pattern.key}>
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--info)]">Directional — UI Lab only</p>
      <h3 className="mt-1 text-sm font-semibold text-[var(--foreground)]">{title} — two-window breakdown</h3>
      <p className="mt-1 text-xs text-[var(--text-muted)]">
        Reads only existing <code>TeamSeasonPattern</code> fields — no second recurring-theme or trajectory
        calculation. Production&apos;s <code>TeamPatternsTab</code> shows the trajectory label but not this
        per-window breakdown today.
      </p>

      {hasTwoWindows ? (
        <div className="mt-3">
          <PeriodBars
            question={`When did matches supporting "${title}" occur?`}
            bars={[
              { label: `Earlier (from ${formatDate(pattern.firstObservedAt)})`, value: earlierMatches },
              { label: `Recent (last ${recentMatches})`, value: recentMatches },
            ]}
            sampleContext={`${pattern.sample.matches} matches total · through ${formatDate(pattern.lastObservedAt)}${
              pattern.approximateTiming ? " · some timing approximate" : ""
            }`}
          />
          <p className="mt-2 text-xs text-[var(--text-soft)]">
            {trajectoryLabel(pattern.trajectory) ?? "No material change"} — {confidenceLabel(pattern.evidenceStrength)}.
          </p>
        </div>
      ) : (
        <p className="mt-3 text-xs text-[var(--text-muted)]">
          {pattern.sample.matches} match{pattern.sample.matches === 1 ? "" : "es"} recorded — not enough independent
          evidence in both an earlier and a recent window to support a two-window comparison yet.
        </p>
      )}
    </Surface>
  );
}
