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
 *
 * E05-R4 remediation: collapsing the full card into a chip previously discarded the evidence
 * sentence, sample size, and trajectory entirely — a coach could see a confidence label but
 * never inspect what it meant, with no working path to the (disabled) Patterns tab. Each chip
 * is now a native `<summary>` for its own evidence disclosure — collapsed by default, keyboard-
 * operable (native `<details>` semantics), revealing `presentPattern()`'s own evidence sentence,
 * sample line, and trajectory. No new evidence interpretation, no AI prose, no raw internal
 * `sourceRefs` id dump (not meaningful to a coach) — only the same coach-readable fields
 * production's own three-card grid already shows, just disclosed on demand instead of always
 * visible, keeping the collapsed row itself compact on mobile.
 */
export function E05SeasonPatternsRow({ patterns }: { patterns: PatternViewModel[] }) {
  if (patterns.length === 0) return null;

  return (
    <div aria-labelledby="e05-season-patterns-heading" className="flex flex-col gap-2 rounded-lg border border-[var(--border-soft)] bg-[var(--surface-muted)]/30 px-3 py-2">
      <div className="flex flex-wrap items-center gap-2">
        <span id="e05-season-patterns-heading" className="text-[10px] font-semibold uppercase tracking-widest text-[var(--text-muted)]">
          Season patterns
        </span>
        <span className="text-[11px] text-[var(--text-muted)]">Patterns tab (production)</span>
      </div>

      {patterns.map((pattern) => (
        <details key={pattern.key} className="group" data-testid={`e05-pattern-disclosure-${pattern.key}`}>
          <summary className="flex w-fit cursor-pointer list-none flex-wrap items-center gap-1.5 rounded-full bg-[var(--surface-base)] px-2.5 py-1 text-[12px]">
            <span className="font-medium text-[var(--foreground)]">{pattern.title}</span>
            <StatusPill variant={pattern.confidenceLabel === "Established pattern" ? "success" : "info"} size="sm">
              {pattern.confidenceLabel}
            </StatusPill>
          </summary>
          <div className="mt-1.5 flex flex-col gap-1 pl-1 text-[12px] text-[var(--text-soft)]">
            <p>{pattern.evidenceSentence}</p>
            {pattern.secondarySentence && <p className="text-[11px] text-[var(--text-muted)]">{pattern.secondarySentence}</p>}
            <p className="text-[11px] text-[var(--text-muted)]">{pattern.sampleLine}</p>
            {pattern.trajectoryLabel && <p className="text-[11px] text-[var(--text-muted)]">Trajectory: {pattern.trajectoryLabel}</p>}
          </div>
        </details>
      ))}
    </div>
  );
}
