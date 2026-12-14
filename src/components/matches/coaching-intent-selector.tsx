"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { COACHING_INTENT_CATEGORIES, COACHING_INTENT_LABELS, type CoachingIntentScopeType } from "@/lib/coaching/types";
import {
  assertCoachingIntentInjection,
  type CoachingIntentActions,
  type CoachingIntentInjection,
} from "@/components/matches/coaching-intent-selector-injection";

type CoachingIntentSelectorProps = {
  scopeType: CoachingIntentScopeType;
  scopeId: string;
  currentIntent?: string;
  currentIntentId?: string;
  label?: string;
  /**
   * Gate G G2 injection seam (`coaching-intent-selector-injection.ts`). Omitted by every
   * production call site that doesn't also supply the legacy overrides below — the selector then
   * uses the real `setCoachingIntentAction`/`removeCoachingIntentAction` Server Actions exactly as
   * before. When supplied, both mutations go through `injection.actions` instead, atomically: the
   * production Server Actions are never called. The mutation source (production, the legacy
   * override pair, or `injection`) is fixed at mount; switching to a *different* source kind on a
   * mounted selector throws rather than silently changing data sources mid-life. This includes
   * legacy <-> `injection` — both route through the real selector, but they are distinct source
   * kinds, not one interchangeable "injected" mode.
   */
  injection?: CoachingIntentInjection;
  /**
   * Gate C W2 remediation (P1-06), hardened by Gate G G2. These two per-operation overrides
   * predate `injection` and remain for the existing `RoundBoard` caller: they must be supplied
   * together — a partial pair (only one of the two) throws rather than silently falling back to
   * the real action for whichever operation is missing. Prefer `injection` for new callers.
   */
  setCoachingIntentCommand?: (
    scopeType: CoachingIntentScopeType,
    scopeId: string,
    category: string,
    note: string | null,
  ) => Promise<{ success: boolean; error?: string }>;
  removeCoachingIntentCommand?: (intentId: string) => Promise<{ success: boolean; error?: string }>;
};

/**
 * The *kind* of mutation source, not just whether one is injected. PR #905 review remediation
 * (finding 2): fixing only `"production" | "injected"` at mount let a selector mounted with the
 * legacy override pair switch to the new `injection` prop (or vice versa) without remounting —
 * both collapsed to the same `"injected"` mode, so the mode-stability check never caught it, even
 * though the doc comment above already promised the source is fixed at mount. Fixing the actual
 * source kind closes that gap: legacy and injection are tracked as distinct, and only a same-kind
 * transition (legacy → legacy, injection → injection, or no source at all) is allowed.
 */
type CoachingIntentSource = "production" | "legacy" | "injection";
type CoachingIntentResolution =
  | { source: "production" }
  | { source: "legacy"; actions: CoachingIntentActions }
  | { source: "injection"; actions: CoachingIntentActions };

/**
 * Normalizes the three possible mutation sources (`injection`, the legacy override pair, or
 * neither) into one atomic decision. Throws — rather than returning a degraded mode — the moment
 * the inputs are ambiguous or incomplete, so an invalid combination can never reach a render that
 * might call a production Server Action for only half of a pair.
 */
function resolveCoachingIntentSource(input: {
  injection?: CoachingIntentInjection;
  setCoachingIntentCommand?: CoachingIntentSelectorProps["setCoachingIntentCommand"];
  removeCoachingIntentCommand?: CoachingIntentSelectorProps["removeCoachingIntentCommand"];
}): CoachingIntentResolution {
  const hasInjection = input.injection !== undefined;
  const hasLegacySet = input.setCoachingIntentCommand !== undefined;
  const hasLegacyRemove = input.removeCoachingIntentCommand !== undefined;
  const hasAnyLegacy = hasLegacySet || hasLegacyRemove;

  if (hasInjection && hasAnyLegacy) {
    throw new Error(
      "CoachingIntentSelector: supply either `injection` or the legacy setCoachingIntentCommand/removeCoachingIntentCommand props, not both.",
    );
  }
  if (hasInjection) {
    assertCoachingIntentInjection(input.injection as CoachingIntentInjection);
    return { source: "injection", actions: (input.injection as CoachingIntentInjection).actions };
  }
  if (hasAnyLegacy) {
    if (!(hasLegacySet && hasLegacyRemove)) {
      throw new Error(
        "CoachingIntentSelector: setCoachingIntentCommand and removeCoachingIntentCommand must both be supplied together. A partial override is rejected — injected mode never falls back to the real action for a missing handler.",
      );
    }
    return {
      source: "legacy",
      actions: {
        setCoachingIntent: input.setCoachingIntentCommand as NonNullable<CoachingIntentSelectorProps["setCoachingIntentCommand"]>,
        removeCoachingIntent: input.removeCoachingIntentCommand as NonNullable<
          CoachingIntentSelectorProps["removeCoachingIntentCommand"]
        >,
      },
    };
  }
  return { source: "production" };
}

export function CoachingIntentSelector({
  scopeType,
  scopeId,
  currentIntent,
  currentIntentId,
  label,
  injection,
  setCoachingIntentCommand,
  removeCoachingIntentCommand,
}: CoachingIntentSelectorProps) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string>(currentIntent ?? "");

  // Gate G G2: the execution *source* (not merely "production vs. injected") is decided exactly
  // once, at mount, and validated fail-closed — re-validated (and re-compared against the fixed
  // source) on every render so neither an ambiguous combination nor a source switch after mount
  // (including legacy <-> injection, which both count as "injected") can slip through.
  const resolved = resolveCoachingIntentSource({ injection, setCoachingIntentCommand, removeCoachingIntentCommand });
  const [fixedSource] = useState<CoachingIntentSource>(() => resolved.source);
  if (fixedSource !== resolved.source) {
    throw new Error(
      `CoachingIntentSelector cannot switch mutation source after mount (mounted as "${fixedSource}", now "${resolved.source}"); remount it (e.g. with a new key) instead.`,
    );
  }

  // A fresh `actions` object every render (the legacy overrides are normalized into one each time)
  // must not itself trigger a mutation or reset any state — only a user interaction does that. The
  // ref keeps the latest closures available to `handleSet`/`handleRemove` without making them (or
  // any effect) depend on an object that's never reference-stable across renders.
  const actionsRef = useRef<CoachingIntentActions | undefined>(resolved.source !== "production" ? resolved.actions : undefined);
  useEffect(() => {
    if (resolved.source !== "production") actionsRef.current = resolved.actions;
  });

  // Scope identity (not `currentIntent`/`currentIntentId` alone) is what resets the displayed
  // selection: once mounted for a given scope, the local selection is authoritative (it already
  // reflects the outcome of the coach's own last mutation), but a genuine scope change — the same
  // mounted selector now representing a different match/round/team — must never keep showing the
  // previous scope's value. This also guards a pending set/remove: its result is discarded if the
  // scope has since changed, so a slow mutation for Match A can never apply to Match B.
  const scopeKey = `${scopeType}:${scopeId}`;
  const scopeKeyRef = useRef(scopeKey);
  scopeKeyRef.current = scopeKey;
  const [renderedScopeKey, setRenderedScopeKey] = useState(scopeKey);
  if (renderedScopeKey !== scopeKey) {
    setRenderedScopeKey(scopeKey);
    setSelected(currentIntent ?? "");
    setError(null);
  }

  async function runSet(category: string): Promise<{ success: boolean; error?: string }> {
    if (fixedSource !== "production") {
      return (actionsRef.current as CoachingIntentActions).setCoachingIntent(scopeType, scopeId, category, null);
    }
    const { setCoachingIntentAction } = await import("@/app/(app)/matches/[matchId]/coaching-actions/actions");
    return setCoachingIntentAction(scopeType, scopeId, category, null);
  }

  async function runRemove(intentId: string): Promise<{ success: boolean; error?: string }> {
    if (fixedSource !== "production") {
      return (actionsRef.current as CoachingIntentActions).removeCoachingIntent(intentId);
    }
    const { removeCoachingIntentAction } = await import("@/app/(app)/matches/[matchId]/coaching-actions/actions");
    return removeCoachingIntentAction(intentId);
  }

  function handleSet(category: string) {
    setError(null);
    const scopeKeyAtCall = scopeKeyRef.current;
    startTransition(async () => {
      try {
        const result = await runSet(category);
        if (scopeKeyRef.current !== scopeKeyAtCall) return;
        // Only a successful mutation updates the displayed selection — a rejected or thrown
        // attempt must never read as saved, and the previous committed selection is simply left
        // in place (never reassigned) on failure.
        if (result.success) {
          setSelected(category);
        } else {
          setError(result.error ?? "Failed to set intent.");
        }
      } catch (e) {
        if (scopeKeyRef.current !== scopeKeyAtCall) return;
        setError(e instanceof Error ? e.message : "Failed to set intent.");
      }
    });
  }

  function handleRemove() {
    // `currentIntentId` is the only persisted identity this component is given; it is never
    // fabricated. A displayed category with no match-scoped id (an inherited intent, or one
    // created earlier in this same mount — see the injection module's doc comment on this known
    // limitation) cannot be removed from here.
    const intentId = currentIntentId;
    if (!intentId) return;
    setError(null);
    const scopeKeyAtCall = scopeKeyRef.current;
    startTransition(async () => {
      try {
        const result = await runRemove(intentId);
        if (scopeKeyRef.current !== scopeKeyAtCall) return;
        if (result.success) {
          setSelected("");
        } else {
          setError(result.error ?? "Failed to remove intent.");
        }
      } catch (e) {
        if (scopeKeyRef.current !== scopeKeyAtCall) return;
        setError(e instanceof Error ? e.message : "Failed to remove intent.");
      }
    });
  }

  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label className="text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
          {label}
        </label>
      )}
      <select
        className="rounded-md border border-zinc-700/60 bg-zinc-800/50 px-2 py-1.5 text-xs text-zinc-200 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500/30"
        value={selected}
        onChange={(e) => {
          if (e.target.value) {
            handleSet(e.target.value);
          } else {
            handleRemove();
          }
        }}
        disabled={isPending}
      >
        <option value="">None</option>
        {COACHING_INTENT_CATEGORIES.map((cat) => (
          <option key={cat} value={cat}>
            {COACHING_INTENT_LABELS[cat]}
          </option>
        ))}
      </select>
      {currentIntent && !selected && (
        <button
          type="button"
          onClick={handleRemove}
          disabled={isPending}
          className="text-[10px] text-red-400 hover:text-red-300 transition-colors disabled:opacity-50"
        >
          Remove intent
        </button>
      )}
      {error && <p className="text-[10px] text-red-400">{error}</p>}
    </div>
  );
}
