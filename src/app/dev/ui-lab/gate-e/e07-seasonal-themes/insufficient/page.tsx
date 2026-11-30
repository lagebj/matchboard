import Link from "next/link";
import { AppearanceControl, TouchlinePageHeader } from "@/components/touchline";
import { Surface } from "@/components/ui/surface";
import { TeamPatternsTab } from "@/components/team/team-patterns-tab";
import { OrgSlugProvider } from "@/components/shell/org-slug-context";
import { buildE07InsufficientFixture } from "../shared/seasonal-themes-fixtures";

/**
 * Gate E W3 — `GATE-E-W3-E07-INSUFFICIENT`. Same team context, early in the season: only 2
 * completed matches, below the engine's own evidence-sufficiency bar. Reuses the real,
 * unmodified `TeamPatternsTab` — its own real "Season patterns will appear as completed-match
 * evidence builds" empty state renders honestly, with no invented trend and no fabricated
 * comparison. No AI provider call is made or required to render this state.
 */
export default function E07InsufficientPage() {
  const { data } = buildE07InsufficientFixture();

  return (
    <div className="min-h-screen">
      <div className="mx-auto flex max-w-[720px] flex-wrap items-center justify-between gap-2 px-4 pt-8">
        <Link href="/dev/ui-lab/gate-e/e07-seasonal-themes" className="text-[12px] text-[var(--text-muted)] hover:underline">
          &larr; E07
        </Link>
        <AppearanceControl />
      </div>
      <h2 className="mx-auto mb-4 max-w-[720px] px-4 text-[13px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
        E07 &middot; Insufficient sample for comparison
      </h2>
      <div className="touchline mx-auto w-full max-w-[96rem] flex-col gap-3 px-4 pb-10 sm:px-6" data-e07-ready="true">
        <TouchlinePageHeader title="Season Review — Development" context="Team season themes, Assistant Coach labelled where applicable." />

        <div className="mt-3">
          <OrgSlugProvider orgSlug="acme">
            <TeamPatternsTab data={data} />
          </OrgSlugProvider>
        </div>

        <Surface variant="info" padding="lg" className="mt-3" data-e07-insufficient-note="true">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--info)]">Directional — UI Lab only</p>
          <p className="mt-1 text-xs text-[var(--text-soft)]">
            {data.completedMatches} completed match{data.completedMatches === 1 ? "" : "es"} this season — below the
            evidence-sufficiency bar (ADR-0156 ConfidenceLevel.INSUFFICIENT) a two-window comparison needs. No trend
            direction or percentage change is shown for this reason; the real empty state above is unmodified
            production behaviour, not a UI-Lab invention.
          </p>
        </Surface>
      </div>
    </div>
  );
}
