"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Surface } from "@/components/ui/surface";
import { SectionHeader } from "@/components/ui/section-header";
import { getPlannedPlayingTimeAction } from "@/app/(app)/matches/planned-rotation-actions";
import type { PlannedMinutesProjection } from "@/lib/planned-rotation/planned-rotation";
import {
  assertPlannedPlayingTimeInjection,
  type PlannedPlayingTimeInjection,
  type PlannedPlayingTimeResult,
} from "@/components/matches/match-detail/planned-playing-time-panel-injection";

/**
 * Renders a player's on-pitch position history (`projectPlannedMinutesForSquad` already excludes
 * bench segments and keeps entries time-ordered) as a compact arrow-joined summary, collapsing
 * consecutive identical positions -- subbed off and later subbed back on at the same spot reads
 * as one label, not a repeated one. "—" for a player never on the pitch at all (0 planned
 * minutes, e.g. a sub who's never brought on, or every non-starter with no rotation plan
 * configured).
 */
export function formatPlannedPositionSummary(positions: Array<{ position: string }>): string {
  if (positions.length === 0) return "—";
  const labels: string[] = [];
  for (const p of positions) {
    if (labels[labels.length - 1] !== p.position) labels.push(p.position);
  }
  return labels.join(" → ");
}

type SquadPlayerRef = { playerId: string; playerName: string };

type FetchState =
  | { status: "loading" }
  | { status: "no-lineup" }
  | { status: "error"; message: string }
  | { status: "ready"; rows: PlannedMinutesProjection[] };

function resultToState(result: PlannedPlayingTimeResult): FetchState {
  if (!result.success) return { status: "error", message: result.error };
  if (!result.hasLineup) return { status: "no-lineup" };
  return { status: "ready", rows: result.rows };
}

/**
 * Match Detail Overview — planned playing time per squad player, per position (feature request,
 * 2026-09-24): "if rotations are planned this will be most helpful, if no rotations are
 * configured, then the starting line-up will have a generic half-length view only, starting subs
 * will have 0." Both halves of that behaviour come straight from
 * `projectPlannedMinutesForSquad` (`planned-rotation.ts`) -- this component only fetches and
 * renders its result, no domain logic of its own.
 *
 * Self-fetches on mount, the same reasoning `MatchInsights` documents for its own self-fetch: the
 * rotation plan is edited on a completely separate tab (Rotations), which fully unmounts this
 * component rather than sharing live state with it -- data threaded down from the page-load-time
 * server render would go stale the moment a coach edits the plan and switches back to Overview.
 */
export function PlannedPlayingTimePanel({
  matchId,
  teamId,
  squadPlayers,
  injection,
}: {
  matchId: string;
  teamId: string;
  squadPlayers: SquadPlayerRef[];
  /**
   * Gate G G2 injection seam (`planned-playing-time-panel-injection.ts`). Omitted by every
   * production call site -- the panel then self-fetches through `getPlannedPlayingTimeAction`
   * exactly as before. When supplied, the panel's single read goes through it instead, atomically:
   * the production Server Action is never called. The mode is fixed at mount; adding or removing
   * `injection` on a mounted panel throws rather than switching data sources mid-life.
   */
  injection?: PlannedPlayingTimeInjection;
}) {
  // Gate G G2: the execution mode is decided exactly once, at mount, and validated fail-closed.
  const [isInjected] = useState(() => {
    if (injection === undefined) return false;
    assertPlannedPlayingTimeInjection(injection);
    return true;
  });
  if (isInjected !== (injection !== undefined)) {
    throw new Error(
      "PlannedPlayingTimePanel cannot switch between production and injected mode after mount; remount it (e.g. with a new key) instead.",
    );
  }
  const injectionRef = useRef(injection);
  useEffect(() => {
    if (injection) assertPlannedPlayingTimeInjection(injection);
    injectionRef.current = injection;
  }, [injection]);
  // Stable identity regardless of `injectionRef`/`.current` churn -- reading through this (rather
  // than depending on `injection` directly) is what keeps `read` below from changing identity, and
  // therefore from re-triggering a fetch, solely because a parent passed a new `injection` object.
  const getInjection = useCallback((): PlannedPlayingTimeInjection => injectionRef.current as PlannedPlayingTimeInjection, []);

  // A small reliability correction (not a production behaviour change): the production Server
  // Action already catches every internal failure and resolves to `{ success: false, error }`, so
  // this never fires in production today, but an injected `read` can throw or reject -- both modes
  // now get the same controlled error handling via the single try/catch in the effect below.
  const read = useCallback(
    (matchId: string, teamId: string): Promise<PlannedPlayingTimeResult> =>
      isInjected ? getInjection().read(matchId, teamId) : getPlannedPlayingTimeAction(matchId, teamId),
    [isInjected, getInjection],
  );

  // Injected `initial` is a mount-time seed, read once (like `MatchTacticsPanel`'s `initialData`).
  const [initial] = useState(() => injection?.initial ?? null);
  const [state, setState] = useState<FetchState>(() =>
    initial?.status === "resolved" ? resultToState(initial.result) : { status: "loading" },
  );
  // A resolved injected seed never triggers a read -- not on mount, not on a later matchId/teamId
  // change. See `PlannedPlayingTimeInitialData`'s doc comment for the explicit remount contract.
  const [autoFetch] = useState(() => initial?.status !== "resolved");

  useEffect(() => {
    if (!autoFetch) return;
    let cancelled = false;
    setState({ status: "loading" });
    (async () => {
      try {
        const result = await read(matchId, teamId);
        if (!cancelled) setState(resultToState(result));
      } catch (e) {
        if (!cancelled) {
          setState({ status: "error", message: e instanceof Error ? e.message : "Failed to load planned playing time." });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [matchId, teamId, read, autoFetch]);

  const nameById = new Map(squadPlayers.map((p) => [p.playerId, p.playerName]));

  return (
    <Surface padding="md">
      <SectionHeader
        title="Planned playing time"
        description="Minutes and position(s) each squad player is planned to be on the pitch."
      />
      <div className="mt-3">
        {state.status === "loading" && <p className="text-xs text-[var(--text-muted)]">Loading…</p>}
        {state.status === "error" && <p className="text-xs text-[var(--danger)]">{state.message}</p>}
        {state.status === "no-lineup" && (
          <p className="text-xs text-[var(--text-muted)]">Set a starting line-up to see planned playing time.</p>
        )}
        {state.status === "ready" && (
          <div className="flex flex-col gap-1">
            {state.rows.map((row) => (
              <div key={row.playerId} className="flex items-center justify-between gap-2 rounded-md px-2 py-1 text-xs">
                <span className="truncate font-medium text-[var(--foreground)]">{nameById.get(row.playerId) ?? "—"}</span>
                <span className="flex items-center gap-3 shrink-0">
                  <span className="text-[10px] text-[var(--text-muted)]">{formatPlannedPositionSummary(row.positions)}</span>
                  <span className="w-8 text-right tabular-nums text-[var(--foreground)]">{`${Math.round(row.plannedMinutes)}'`}</span>
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </Surface>
  );
}
