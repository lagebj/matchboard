"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { TouchlineButton } from "@/components/touchline";
import { updateMatchFormatOverrideAction } from "@/app/(app)/matches/actions";
import type { MatchFormatDefinition } from "@/lib/live-match/match-format";
import {
  assertMatchFormatOverrideInjection,
  type MatchFormatOverrideInjection,
  type MatchFormatOverrideResult,
} from "@/components/matches/match-format-override-controls-injection";

type MatchFormat = MatchFormatDefinition;

type MatchFormatOverrideControlsProps = {
  matchId: string;
  /** The match's own complete override, or null (inherit). */
  matchOverride: MatchFormat | null;
  /** What the match inherits from Team/Season when no override is set (may itself be null —
   * "Not configured" — for a legacy/unconfigured season and team). */
  inheritedFormat: MatchFormat | null;
  /** Once Live Reporting has started, the frozen snapshot is authoritative and this control
   * becomes a read-only display of it (bundle §05.4: never present pre-live override controls
   * as though they could change the current live timing model). */
  liveReportingStarted: boolean;
  frozenFormat: MatchFormat | null;
  /**
   * Gate G G2 injection seam (`match-format-override-controls-injection.ts`). Omitted by every
   * production call site — the component then calls the real `updateMatchFormatOverrideAction`
   * Server Action exactly as before. When supplied, the one mutation this component performs
   * goes through `injection.update` instead; the production Server Action is never called. The
   * mode is fixed at mount — adding or removing `injection` on an already-mounted instance throws
   * rather than silently switching mutation sources.
   */
  injection?: MatchFormatOverrideInjection;
};

const DEFAULT_DRAFT: MatchFormat = { numberOfPeriods: 2, periodDurationMinutes: 25, breakDurationMinutes: 10 };

function formatLabel(format: MatchFormat): string {
  return `${format.numberOfPeriods} × ${format.periodDurationMinutes} min, ${format.breakDurationMinutes} min break`;
}

function draftFor(matchOverride: MatchFormat | null, inheritedFormat: MatchFormat | null): MatchFormat {
  return matchOverride ?? inheritedFormat ?? DEFAULT_DRAFT;
}

/**
 * Match-specific match-format override (ADR-0146 §1, bundle §05.4). Complete-or-inherit, never
 * partial (the action rejects a partial write; the UI only ever submits all three fields).
 * Highest precedence over Team/LeagueSeason, editable only before Live Reporting starts.
 */
export function MatchFormatOverrideControls({
  matchId,
  matchOverride,
  inheritedFormat,
  liveReportingStarted,
  frozenFormat,
  injection,
}: MatchFormatOverrideControlsProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [current, setCurrent] = useState<MatchFormat>(draftFor(matchOverride, inheritedFormat));
  const [savedOverride, setSavedOverride] = useState<MatchFormat | null>(matchOverride);

  // Gate G G2: the execution mode is decided exactly once, at mount, and re-compared every
  // render — adding or removing `injection` on an already-mounted instance throws rather than
  // silently switching mutation sources (same pattern as MatchTacticsPanel/CoachingIntentSelector).
  const hasInjection = injection !== undefined;
  const [injectedAtMount] = useState(hasInjection);
  if (injectedAtMount !== hasInjection) {
    throw new Error(
      `MatchFormatOverrideControls cannot switch between production and injected mode after mount (mounted ${injectedAtMount ? "injected" : "production"}, now ${hasInjection ? "injected" : "production"}); remount it (e.g. with a new key) instead.`,
    );
  }
  if (hasInjection) {
    assertMatchFormatOverrideInjection(injection as MatchFormatOverrideInjection);
  }
  // A fresh `injection` object every render must not itself trigger a mutation or reset any
  // state — only a user interaction does that. The ref keeps the latest handler available to
  // `handleSave` without making it (or any effect) depend on an object that's never
  // reference-stable across renders.
  const injectionRef = useRef<MatchFormatOverrideInjection | undefined>(injection);
  useEffect(() => {
    if (hasInjection) injectionRef.current = injection;
  });

  // Match identity: a mounted instance's local state must never present match A's state as
  // match B's. A genuine `matchId` change resets the editor to the new match's server-provided
  // state (never the equivalent-object-identity churn `matchOverride`/`inheritedFormat` can see
  // on an ordinary parent rerender for the *same* match, which intentionally leaves local state
  // — including an in-progress edit — untouched). This also guards a pending mutation: its
  // result is discarded below if the match has since changed, so a slow mutation for Match A can
  // never apply to Match B.
  const matchIdRef = useRef(matchId);
  const [renderedMatchId, setRenderedMatchId] = useState(matchId);
  if (renderedMatchId !== matchId) {
    setRenderedMatchId(matchId);
    setIsEditing(false);
    setError(null);
    setCurrent(draftFor(matchOverride, inheritedFormat));
    setSavedOverride(matchOverride);
  }
  matchIdRef.current = matchId;

  // Live Reporting freeze (ADR-0146): once started, the frozen snapshot below is authoritative
  // and takes precedence over any in-flight mutation. Tracked via a ref (not just the `if
  // (liveReportingStarted)` render branch) so a mutation that was already pending when the
  // transition happened cannot apply a misleading editable/saved result after the fact.
  const frozenRef = useRef(liveReportingStarted);
  frozenRef.current = liveReportingStarted;

  async function runUpdate(format: MatchFormat | null): Promise<MatchFormatOverrideResult> {
    if (hasInjection) {
      return (injectionRef.current as MatchFormatOverrideInjection).update(matchId, format);
    }
    return updateMatchFormatOverrideAction(matchId, format);
  }

  function handleSave(useOverride: boolean) {
    setError(null);
    const format = useOverride ? current : null;
    const matchIdAtCall = matchId;
    startTransition(async () => {
      try {
        const result = await runUpdate(format);
        if (matchIdRef.current !== matchIdAtCall || frozenRef.current) return;
        if (result.success) {
          setSavedOverride(result.format);
          setIsEditing(false);
        } else {
          setError(result.error);
        }
      } catch (e) {
        if (matchIdRef.current !== matchIdAtCall || frozenRef.current) return;
        setError(e instanceof Error ? e.message : "Failed to update match format.");
      }
    });
  }

  if (liveReportingStarted) {
    return (
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <span className="font-medium text-[var(--text-soft)]">Match format:</span>
        <span className="text-[var(--text-muted)]">
          {frozenFormat ? formatLabel(frozenFormat) : "Not configured (legacy live session)"}
        </span>
        <span className="text-[var(--text-muted)]">Frozen for this live match</span>
      </div>
    );
  }

  if (!isEditing) {
    return (
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <span className="font-medium text-[var(--text-soft)]">Match format:</span>
        {savedOverride ? (
          <span className="text-[var(--text-muted)]">{formatLabel(savedOverride)} (match-specific)</span>
        ) : inheritedFormat ? (
          <span className="text-[var(--text-muted)]">{formatLabel(inheritedFormat)} (inherited)</span>
        ) : (
          <span className="text-[var(--warning)]">Not configured</span>
        )}
        <TouchlineButton type="button" variant="ghost" size="sm" onClick={() => setIsEditing(true)}>
          Edit
        </TouchlineButton>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2 rounded-md border border-[var(--border-soft)] bg-[var(--surface-muted)] px-3 py-2.5">
      <div className="grid grid-cols-3 gap-2">
        <div className="flex flex-col gap-1">
          <label className="text-[10px] text-[var(--text-muted)]">Periods</label>
          <select
            value={current.numberOfPeriods}
            onChange={(e) => setCurrent({ ...current, numberOfPeriods: parseInt(e.target.value, 10) })}
            className="rounded-md border border-[var(--border-soft)] bg-[var(--surface-base)] px-2 py-1.5 text-xs"
          >
            <option value={1}>1</option>
            <option value={2}>2</option>
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[10px] text-[var(--text-muted)]">Period length (min)</label>
          <input
            type="number"
            min={1}
            max={120}
            value={current.periodDurationMinutes}
            onChange={(e) => setCurrent({ ...current, periodDurationMinutes: parseInt(e.target.value, 10) || 0 })}
            className="rounded-md border border-[var(--border-soft)] bg-[var(--surface-base)] px-2 py-1.5 text-xs"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[10px] text-[var(--text-muted)]">Break length (min)</label>
          <input
            type="number"
            min={0}
            max={60}
            value={current.breakDurationMinutes}
            onChange={(e) => setCurrent({ ...current, breakDurationMinutes: parseInt(e.target.value, 10) || 0 })}
            className="rounded-md border border-[var(--border-soft)] bg-[var(--surface-base)] px-2 py-1.5 text-xs"
          />
        </div>
      </div>
      {inheritedFormat && (
        <span className="text-[10px] text-[var(--text-muted)]">
          Inherited otherwise: {formatLabel(inheritedFormat)}
        </span>
      )}
      {error && <span className="text-xs text-[var(--danger)]">{error}</span>}
      <div className="flex flex-wrap gap-2">
        <TouchlineButton type="button" variant="primary" size="sm" onClick={() => handleSave(true)} disabled={isPending}>
          Use this match format
        </TouchlineButton>
        {savedOverride && (
          <TouchlineButton type="button" variant="ghost" size="sm" onClick={() => handleSave(false)} disabled={isPending}>
            Use inherited format
          </TouchlineButton>
        )}
        <TouchlineButton type="button" variant="ghost" size="sm" onClick={() => setIsEditing(false)} disabled={isPending}>
          Cancel
        </TouchlineButton>
      </div>
    </div>
  );
}