import { StatusPill } from "@/components/ui/status-pill";
import type { PatternViewModel } from "@/lib/team-season-profile/presentation";

/**
 * E05's directional alternative to `TeamSeasonPatternSummary`'s full 3-card grid (ADR-0156 §7).
 * Same ranked `PatternViewModel[]`, same "renders nothing when empty" rule, same confidence/
 * trajectory vocabulary — only the layout changes, from a 3-card grid repeated above every tab
 * to one collapsed chip row directly under the identity strip. Marked `DIRECTIONAL_ONLY`; see
 * `docs/ui-lab/gate-e-w5-candidates/SOURCE_RECONCILIATION.md` §5 for why this does not change
 * production. The real `TeamSeasonPatternSummary`'s "View patterns →" link is replaced with a
 * plain, non-interactive "(production)" label — there is no real Patterns tab in this
 * candidate, and a link to nowhere would be false functionality (brief §15).
 */
export function E05SeasonPatternsRow({ patterns }: { patterns: PatternViewModel[] }) {
  if (patterns.length === 0) return null;

  return (
    <div
      aria-labelledby="e05-season-patterns-heading"
      className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--border-soft)] bg-[var(--surface-muted)]/30 px-3 py-2"
    >
      <span id="e05-season-patterns-heading" className="text-[10px] font-semibold uppercase tracking-widest text-[var(--text-muted)]">
        Season patterns
      </span>
      {patterns.map((pattern) => (
        <span key={pattern.key} className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-base)] px-2.5 py-1 text-[12px]">
          <span className="font-medium text-[var(--foreground)]">{pattern.title}</span>
          <StatusPill variant={pattern.confidenceLabel === "Established pattern" ? "success" : "info"} size="sm">
            {pattern.confidenceLabel}
          </StatusPill>
        </span>
      ))}
      <span className="text-[11px] text-[var(--text-muted)]">Patterns tab (production)</span>
    </div>
  );
}
