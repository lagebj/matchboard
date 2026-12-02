import { TeamShield } from "@/components/ui/team-shield";
import { TouchlinePageHeader } from "@/components/touchline/shell/touchline-page-header";
import { TabRail, type TabItem } from "@/components/ui/tab-rail";
import type { E05Fixture } from "./e05-fixture-types";
import { E05SeasonPatternsRow } from "./e05-season-patterns-row";

export type E05TaskKey = "focus" | "movement" | "history";

const TASK_HREFS: Record<E05TaskKey, string> = {
  focus: "/dev/ui-lab/gate-e/e05-team-detail/focus",
  movement: "/dev/ui-lab/gate-e/e05-team-detail/movement",
  history: "/dev/ui-lab/gate-e/e05-team-detail/history",
};

/** Production's own 9-tab order (`team-detail.tsx` `TABS`), preserved exactly so a coach who
 * knows Team Detail recognises the same tab set. Only Focus/Movement/History are enabled real
 * routes (XR-I02 `SAME_OBJECT_TAB` — a real page per task, so direct URLs and Browser Back work
 * for free); the other six are rendered `disabled` — a retained-capability reference, never an
 * enabled control with no destination (brief §12/§13). */
const ALL_TABS: Array<{ key: string; label: string; task?: E05TaskKey }> = [
  { key: "squad", label: "Squad" },
  { key: "current-round", label: "Current Round" },
  { key: "best-lineup", label: "Recommended lineup" },
  { key: "patterns", label: "Patterns" },
  { key: "movement", label: "Movement", task: "movement" },
  { key: "candidates", label: "Possible movement" },
  { key: "focus", label: "Focus", task: "focus" },
  { key: "history", label: "History", task: "history" },
  { key: "rules", label: "Rules & Links" },
];

const OUT_OF_SCOPE_LABELS = ALL_TABS.filter((t) => !t.task).map((t) => t.label).join(", ");

/**
 * Stable identity region shared by all three E05 candidates (brief §11 "Shared Team Detail
 * composition"). Deliberately omits the production header's duplicated group link + "Back to
 * group" button (`CURRENT_STATE_AUDIT.md` §D.1 — collapsed into one reference here), the six
 * equal-weight action buttons, and the unconditional 7-card metric strip — none of Record/Round/
 * Status/Core/Sent/Received/Signals is task-specific to Focus, Movement, or History
 * (`CURRENT_STATE_AUDIT.md` §D.3). Squad settings and Auto-select teams remain discoverable as
 * named, non-interactive references (`ADMIN_CAPABILITY_PRESERVATION.md`), not primary actions.
 */
export function E05IdentityHeader({ fixture, activeTask }: { fixture: E05Fixture; activeTask: E05TaskKey }) {
  const items: TabItem<string>[] = ALL_TABS.map((t) =>
    t.task
      ? { key: t.key, label: t.label, href: TASK_HREFS[t.task] }
      : { key: t.key, label: t.label, disabled: true },
  );

  return (
    <div className="touchline flex min-w-0 flex-col gap-4">
      <div className="flex items-start gap-3">
        <TeamShield teamName={fixture.team.teamName} size="lg" />
        <div className="min-w-0 flex-1">
          <TouchlinePageHeader
            title={fixture.team.teamName}
            context={
              <span className="flex flex-wrap items-center gap-2">
                <span>{fixture.team.groupName}</span>
                <span aria-hidden="true">·</span>
                <span>{fixture.season.periodLabel}</span>
              </span>
            }
          />
          {/* A separate, own flex-wrap row below the header (not `actions`, which is
              `shrink-0` and sits side-by-side with the title at every width) — these three are
              discoverable references, not primary actions, and must wrap freely at narrow
              viewports instead of forcing the header row wider than the screen. */}
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)]">
            <span className="rounded-full border border-[var(--border-soft)] px-2.5 py-1">Back to group (production)</span>
            <span className="rounded-full border border-[var(--border-soft)] px-2.5 py-1">Squad settings (production)</span>
            <span className="rounded-full border border-[var(--border-soft)] px-2.5 py-1">Auto-select teams (production)</span>
          </div>
        </div>
      </div>

      <E05SeasonPatternsRow patterns={fixture.summaryPatterns} />

      {/* `min-w-0` — without it, a column-flex item's auto min-width is its max-content size
          (the full combined pill width), overriding TabRail's own `max-w-full` and dragging the
          whole document wider at narrow viewports instead of letting the rail scroll within
          its own bounds. */}
      <div className="flex min-w-0 flex-col gap-1.5">
        <TabRail items={items} activeKey={activeTask} variant="pill" hideScrollbar />
        <p className="text-[11px] text-[var(--text-muted)]">
          {OUT_OF_SCOPE_LABELS} remain in production Team Detail — shown here as disabled references, not reproduced in this candidate.
        </p>
      </div>
    </div>
  );
}
