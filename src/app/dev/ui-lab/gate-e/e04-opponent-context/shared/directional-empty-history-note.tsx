/**
 * Mission brief §8 "Important existing behaviour": `MatchOpponentMemory` correctly renders
 * `null` when `hasHistory` is false — legitimate production behaviour, not changed here. This
 * block is an explicitly labelled, UI-Lab-only DIRECTIONAL addition shown *alongside* the real
 * (empty) `MatchOpponentMemory` render, demonstrating what an honest "no evidence yet" explainer
 * could look like in Match Preparation without claiming it is already deployed (§8: "Do not
 * pretend the directional empty state is already deployed").
 */
export function DirectionalEmptyHistoryNote() {
  return (
    <div
      className="rounded-[var(--tl-c-radius-object)] border border-dashed border-[var(--border-soft)] bg-[var(--tl-c-surface)] p-4"
      data-testid="e04-directional-empty-history-note"
    >
      <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
        Directional — not yet in production
      </p>
      <p className="mt-1 text-[13px] text-[var(--text-default)]">No recorded meetings with this opponent yet.</p>
      <p className="mt-1 text-[12px] text-[var(--text-muted)]">
        Nothing is known yet about this exact opponent. This is not a judgement on their quality — it means Matchboard has no
        recorded encounter to draw on. Preparation can continue as normal; evidence will appear here after the first recorded
        meeting.
      </p>
    </div>
  );
}
