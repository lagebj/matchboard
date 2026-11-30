import Link from "next/link";
import { AppearanceControl, TouchlinePageHeader } from "@/components/touchline";
import { TeamPatternsTab } from "@/components/team/team-patterns-tab";
import { OrgSlugProvider } from "@/components/shell/org-slug-context";
import { SeasonalWindowBreakdown } from "../shared/seasonal-window-breakdown";
import { buildE07TwoWindowsFixture } from "../shared/seasonal-themes-fixtures";

/**
 * Gate E W3 — `GATE-E-W3-E07-TWO-WINDOWS`. One team, one fixed 10-match season fixture run
 * through the real, unmodified `buildTacticalThemePatterns()` — the resulting two tactical-theme
 * patterns' trajectories (`STRENGTHENING` pressing, `WEAKENING` defensive transition) are the
 * classifier's own output, not hand-assigned (see `seasonal-themes-fixtures.ts`). Reuses the
 * real, unmodified `TeamPatternsTab` and `presentPattern()`; the two-window breakdown below each
 * theme is UI-Lab-only and directional (see `SeasonalWindowBreakdown`'s own header comment).
 */
export default function E07TwoWindowsPage() {
  const { data, patterns, windowBounds } = buildE07TwoWindowsFixture();
  if (!windowBounds) throw new Error("GATE-E-W3-E07-TWO-WINDOWS fixture must produce window bounds");

  return (
    <div className="min-h-screen">
      <div className="mx-auto flex max-w-[720px] flex-wrap items-center justify-between gap-2 px-4 pt-8">
        <Link href="/dev/ui-lab/gate-e/e07-seasonal-themes" className="text-[12px] text-[var(--text-muted)] hover:underline">
          &larr; E07
        </Link>
        <AppearanceControl />
      </div>
      <h2 className="mx-auto mb-4 max-w-[720px] px-4 text-[13px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
        E07 &middot; Supported seasonal theme comparison
      </h2>
      <div className="touchline mx-auto w-full max-w-[96rem] flex-col gap-3 px-4 pb-10 sm:px-6" data-e07-ready="true">
        <TouchlinePageHeader title="Season Review — Development" context="Team season themes, Assistant Coach labelled where applicable." />

        <div className="mt-3">
          <OrgSlugProvider orgSlug="acme">
            <TeamPatternsTab data={data} />
          </OrgSlugProvider>
        </div>

        <div className="mt-6 flex flex-col gap-3">
          {patterns.map((p) => (
            <SeasonalWindowBreakdown
              key={p.key}
              pattern={p}
              title={data.themes.find((t) => t.key === p.key)?.title ?? p.subtype}
              windowBounds={windowBounds}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
