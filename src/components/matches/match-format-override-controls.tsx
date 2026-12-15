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

/** Structural (value) equality for a three-field match format, never object identity. */
function sameFormat(a: MatchFormat | null, b: MatchFormat | null): boolean {
  if (a === null || b === null) return a === b;
  return (
    a.numberOfPeriods === b.numberOfPeriods &&
    a.periodDurationMinutes === b.periodDurationMinutes &&
    a.breakDurationMinutes === b.breakDurationMinutes
  );
}

/**
 * Tracks one outstanding local mutation's expected effect on `matchOverride` while the parent's
 * server props have not yet caught up to it. `previousServerOverride` is the authoritative value
 * observed immediately before the mutation was submitted; `expectedOverride` is the value the
 * mutation is expected to establish (the saved format, or `null` for a clear).
 */
type PendingAck = {
  matchId: string;
  previousServerOverride: MatchFormat | null;
  expectedOverride: MatchFormat | null;
};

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
  // state. This also guards a pending mutation: its result is discarded below if the match has
  // since changed, so a slow mutation for Match A can never apply to Match B.
  const matchIdRef = useRef(matchId);
  const [renderedMatchId, setRenderedMatchId] = useState(matchId);
  // `matchOverride` as last reconciled against (see the same-match reconciliation block below).
  // Reset alongside everything else on a genuine match-identity change, so the new match starts
  // from a clean observation rather than comparing against the previous match's last value.
  const observedMatchOverrideRef = useRef(matchOverride);
  // One outstanding local mutation's expected effect, pending the parent's server props catching
  // up to it (see "Reconcile a locally confirmed mutation result" below). Cleared on every
  // genuine match-identity change — a pending ack belongs to the match it was issued for.
  const pendingAckRef = useRef<PendingAck | null>(null);
  if (renderedMatchId !== matchId) {
    setRenderedMatchId(matchId);
    setIsEditing(false);
    setError(null);
    setCurrent(draftFor(matchOverride, inheritedFormat));
    setSavedOverride(matchOverride);
    observedMatchOverrideRef.current = matchOverride;
    pendingAckRef.current = null;
  } else if (!sameFormat(matchOverride, observedMatchOverrideRef.current)) {
    // Reconcile a changed authoritative `matchOverride` for the SAME match — an ordinary parent
    // rerender that merely creates a new-but-equal object never reaches this branch (the
    // `sameFormat` guard above is structural, not identity-based), so an active unsaved edit
    // (`current`, while `isEditing`) is never disturbed by one. Only `savedOverride` — the
    // committed, non-editing display value — is reconciled here; the open draft (if any) is left
    // alone until the coach explicitly saves or cancels (see the Edit/Cancel handlers below,
    // which reseed `current` from the latest authoritative-or-locally-confirmed value at that
    // point, never from this stale-at-open-time closure).
    const ack = pendingAckRef.current;
    if (ack && ack.matchId === matchId) {
      if (sameFormat(matchOverride, ack.expectedOverride)) {
        // The server has caught up with our own successful mutation — acknowledged.
        pendingAckRef.current = null;
        setSavedOverride(matchOverride);
      } else if (sameFormat(matchOverride, ack.previousServerOverride)) {
        // Still the exact stale value observed before our mutation (the parent simply hasn't
        // re-rendered with the new state yet) — keep showing our locally confirmed result rather
        // than briefly reverting to a value we already know is superseded.
      } else {
        // Neither the pre-mutation value nor our own expected result: a genuinely different
        // authoritative value arrived while our local result was still unacknowledged — most
        // plausibly a concurrent edit by someone else. Without a server revision/timestamp on
        // this contract, this case cannot be told apart with certainty from "the server is still
        // relaying an even older intermediate state" — but a newer-looking authoritative value
        // must never be silently discarded, so it is adopted as authoritative and the stale local
        // acknowledgement is dropped. This seam introduces no optimistic-concurrency protocol;
        // the Server Action's own validation remains the actual authority for what persists.
        pendingAckRef.current = null;
        setSavedOverride(matchOverride);
      }
    } else {
      // No outstanding local mutation — a plain external update (replacement, removal, or
      // creation of the match-specific override). Adopt it directly.
      setSavedOverride(matchOverride);
    }
    observedMatchOverrideRef.current = matchOverride;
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

  function openEditor() {
    setError(null);
    setCurrent(draftFor(savedOverride, inheritedFormat));
    setIsEditing(true);
  }

  function closeEditorWithoutSaving() {
    setIsEditing(false);
    setError(null);
    setCurrent(draftFor(savedOverride, inheritedFormat));
  }

  function handleSave(useOverride: boolean) {
    setError(null);
    const format = useOverride ? current : null;
    const matchIdAtCall = matchId;
    const previousServerOverride = observedMatchOverrideRef.current;
    startTransition(async () => {
      try {
        const result = await runUpdate(format);
        if (matchIdRef.current !== matchIdAtCall || frozenRef.current) return;
        if (result.success) {
          // A successful mutation result is stronger evidence than a server prop the parent
          // simply hasn't refreshed yet: record what we now expect that prop to eventually show,
          // so the reconciliation block above does not immediately revert this result if the
          // parent's next render still supplies the pre-mutation value.
          pendingAckRef.current = { matchId: matchIdAtCall, previousServerOverride, expectedOverride: result.format };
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
        <TouchlineButton type="button" variant="ghost" size="sm" onClick={openEditor}>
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
        <TouchlineButton type="button" variant="ghost" size="sm" onClick={closeEditorWithoutSaving} disabled={isPending}>
          Cancel
        </TouchlineButton>
      </div>
    </div>
  );
}