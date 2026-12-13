"use client";

import { useState, useTransition } from "react";
import type { PlannedAbsenceReason } from "@/generated/prisma/client";

/** `markMatchAbsenceAction`/`clearMatchAbsenceAction`'s own result shape. */
export type AbsenceActionResult = { success: boolean; error?: string };

/**
 * Gate G G2 injection seam: caller-supplied replacements for the two production absence Server
 * Actions, with the same parameters and result shape. Both are required together — supplying
 * `actions` replaces the production path entirely (no per-action fallback). Used by
 * `MatchTacticsPanel`'s injected mode; omitted by every production call site.
 */
export type AbsenceControlActions = {
  markMatchAbsence: (matchId: string, playerId: string, reason: PlannedAbsenceReason) => Promise<AbsenceActionResult>;
  clearMatchAbsence: (matchId: string, playerId: string) => Promise<AbsenceActionResult>;
};

type AbsenceControlProps = {
  matchId: string;
  playerId: string;
  currentReason?: string | null;
  isLocked: boolean;
  /** Called after a mark/clear attempt resolves, so a parent holding its own copy of the
   * selection (e.g. `MatchTacticsPanel`'s server-provided `selections` prop) can refetch and
   * pick up the new absence state. Optional — standalone/isolated usages don't need it. */
  onChanged?: () => void;
  /** Optional injected actions (see `AbsenceControlActions`). Absent = production Server Actions. */
  actions?: AbsenceControlActions;
};

const ABSENCE_REASON_LABELS: Record<string, string> = {
  AWAY: "Away",
  SICK: "Sick",
  NO_SHOW: "No-show",
  DECLINED: "Declined",
  INJURED: "Injured",
  OTHER: "Other",
};

const ABSENCE_REASONS: PlannedAbsenceReason[] = ["AWAY", "SICK", "NO_SHOW", "DECLINED", "INJURED", "OTHER"];

/**
 * Match-specific player absence control (production consistency pass item #3). Marks/clears an
 * assigned player's participation state for THIS match only — the round/team assignment
 * (Selection row) is never touched. Available before or around kick-off, not only after the
 * match. Once the report is locked, use the existing post-match correction mechanism instead.
 */
export function AbsenceControl({ matchId, playerId, currentReason, isLocked, onChanged, actions }: AbsenceControlProps) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleChange(value: string) {
    setError(null);
    startTransition(async () => {
      if (!value) {
        const result = actions
          ? await actions.clearMatchAbsence(matchId, playerId)
          : await (await import("@/app/(app)/matches/absence-actions")).clearMatchAbsenceAction(matchId, playerId);
        if (!result.success) {
          setError(result.error ?? "Failed to clear absence.");
          return;
        }
        onChanged?.();
        return;
      }
      const reason = value as PlannedAbsenceReason;
      const result = actions
        ? await actions.markMatchAbsence(matchId, playerId, reason)
        : await (await import("@/app/(app)/matches/absence-actions")).markMatchAbsenceAction(matchId, playerId, reason);
      if (!result.success) {
        setError(result.error ?? "Failed to mark player absent.");
        return;
      }
      onChanged?.();
    });
  }

  if (isLocked) {
    if (!currentReason) return null;
    return (
      <span className="text-[9px] font-semibold uppercase tracking-wider text-[var(--danger)]" title="Match-specific absence">
        {ABSENCE_REASON_LABELS[currentReason] ?? currentReason}
      </span>
    );
  }

  return (
    <span className="inline-flex flex-col items-end">
      <select
        className="text-[9px] bg-transparent border border-zinc-700/50 rounded px-0.5 py-0 text-[var(--danger)] hover:border-red-500/50 focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500/30 disabled:opacity-50 max-w-[80px]"
        value={currentReason ?? ""}
        onChange={(e) => handleChange(e.target.value)}
        disabled={isPending}
        title={currentReason ? `Marked ${ABSENCE_REASON_LABELS[currentReason] ?? currentReason} for this match` : "Mark absent for this match"}
      >
        <option value="">Present</option>
        {ABSENCE_REASONS.map((r) => (
          <option key={r} value={r}>{ABSENCE_REASON_LABELS[r]}</option>
        ))}
      </select>
      {error && <span className="mt-0.5 max-w-[100px] text-right text-[9px] text-[var(--danger)]">{error}</span>}
    </span>
  );
}
