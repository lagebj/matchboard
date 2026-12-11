import Link from "next/link";
import { AppearanceControl, TouchlinePageHeader } from "@/components/touchline";
import { TabRail } from "@/components/ui/tab-rail";
import { getSeasonReviewTabs, resolveSeasonReviewTab } from "@/lib/season/season-review-tabs";
import { buildSeasonReviewViewModel } from "@/lib/season/season-review-view-model";
import { SeasonReviewOverview } from "@/app/(app)/o/[orgSlug]/season/season-review-overview";
import { SeasonReviewTeams } from "@/app/(app)/o/[orgSlug]/season/season-review-teams";
import { SeasonReviewDevelopment } from "@/app/(app)/o/[orgSlug]/season/season-review-development";
import { SeasonReviewComparatorPanel } from "../shared/season-review-comparator-panel";
import { buildE03SparseFixture } from "../shared/season-review-fixtures";

/**
 * Gate E W3 — `GATE-E-W3-E03-SPARSE`. A league season with deliberately limited recorded
 * evidence: the real, unmodified `buildSeasonReviewViewModel()` emits exactly two eligible
 * stories (Opportunity distribution, Unresolved coaching themes); every other family is
 * genuinely empty and omitted, never padded to a fixed count. See `season-review-fixtures.ts`'s
 * own doc comment and `SCENARIO_REGISTER.md` for the exact pair (Gate G AU-E3 correction: this
 * comment previously said "exactly one eligible story", which was stale against the fixture and
 * its own test assertions). Reuses the real `SeasonReviewOverview`/`SeasonReviewTeams`/
 * `SeasonReviewDevelopment` components and the real local-tab contract
 * (`getSeasonReviewTabs()`/`resolveSeasonReviewTab()`) unmodified. Players/Opportunity tabs are
 * out of this wave's scope (WAVE_SCOPE.md) — only Overview/Teams/Development render here.
 */
export default async function E03SparsePage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const activeTab = resolveSeasonReviewTab(tab);
  const fixture = buildE03SparseFixture();
  const currentModel = buildSeasonReviewViewModel(fixture.current);

  return (
    <div className="min-h-screen">
      <div className="mx-auto flex max-w-[720px] flex-wrap items-center justify-between gap-2 px-4 pt-8">
        <Link href="/dev/ui-lab/gate-e/e03-season-review" className="text-[12px] text-[var(--text-muted)] hover:underline">
          &larr; E03
        </Link>
        <AppearanceControl />
      </div>
      <h2 className="mx-auto mb-4 max-w-[720px] px-4 text-[13px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
        E03 &middot; Sparse season evidence
      </h2>
      <div className="touchline mx-auto w-full max-w-[96rem] flex-col gap-3 px-4 pb-10 sm:px-6" data-e03-ready="true">
        <TouchlinePageHeader title="Season Review" context="What we're learning across the league season, and where to look deeper." />
        <p className="text-xs text-[var(--text-muted)]">{fixture.leagueSeasonName}</p>

        <div className="mt-3">
          <TabRail
            items={getSeasonReviewTabs().map((t) => ({ ...t, href: `?tab=${t.key}` }))}
            activeKey={activeTab}
            ariaLabel="Season Review tabs"
          />
        </div>

        <div className="mt-3 flex flex-col gap-3">
          {activeTab === "overview" && (
            <>
              <SeasonReviewOverview stories={currentModel.stories} />
              <SeasonReviewComparatorPanel
                current={{ leagueSeasonId: fixture.leagueSeasonId, ...fixture.current.opportunityDistribution }}
                previous={fixture.previous ? { leagueSeasonId: fixture.previous.leagueSeasonId, ...fixture.previous.opportunityDistribution } : null}
                previousLeagueSeasonName={fixture.previousLeagueSeasonName}
              />
            </>
          )}
          {activeTab === "teams" && <SeasonReviewTeams teams={fixture.teams} movementPaths={fixture.movementPaths} />}
          {activeTab === "development" && <SeasonReviewDevelopment data={fixture.development} />}
          {(activeTab === "players" || activeTab === "opportunity") && (
            <p className="text-xs text-[var(--text-muted)]">
              {activeTab === "players" ? "Players" : "Opportunity"} is out of this wave&apos;s scope — see
              docs/ui-lab/gate-e-w3-candidates/WAVE_SCOPE.md.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
