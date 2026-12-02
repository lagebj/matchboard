"use client";

import { useMemo, useState } from "react";
import { Surface } from "@/components/ui/surface";
import { SectionHeader } from "@/components/ui/section-header";
import { StatusText } from "@/components/touchline";
import { computeExactFormationCoverage } from "@/domain/positions/formation-coverage";
import type { FormationSlotRoleType } from "@/lib/formations/types";
import { E08PageShell, E08ContextSwitch, E08PreviewOnlyBanner } from "../shared/e08-page-shell";
import { E08ContextHeader, E08ProposalSummary, E08IssueList } from "../shared/e08-proposal-panel";
import { validateSquadProposal } from "../shared/e08-validation";
import { buildProviderFailureMatch, buildValidEventProposal, buildValidLeagueProposal, withParticipantPatch } from "../shared/e08-fixture-data";
import type { PlanningContext, ProviderFailureStatus } from "../shared/e08-fixture-types";

const STATUS_OPTIONS: { key: ProviderFailureStatus; label: string }[] = [
  { key: "NOT_CONFIGURED", label: "Not configured" },
  { key: "UNAVAILABLE", label: "Unavailable" },
  { key: "TIMEOUT", label: "Timeout" },
  { key: "INVALID_OUTPUT", label: "Invalid output" },
  { key: "STALE", label: "Stale proposal" },
];

const STATUS_MESSAGE: Record<ProviderFailureStatus, string> = {
  NOT_CONFIGURED: "Structured squad proposals are not configured for this organisation. No proposal exists — this is not an error, it is a capability that has not been turned on.",
  UNAVAILABLE: "The proposal provider is unavailable right now. No proposal was generated for this request.",
  TIMEOUT: "The proposal request timed out before a response was returned. No proposal was generated.",
  INVALID_OUTPUT: "The provider returned a structurally invalid response (missing required fields). It was rejected before any football validation ran — never salvaged into a partial proposal.",
  STALE: "A proposal was generated earlier, but the planning state has materially changed since. It is shown below clearly marked stale — do not rely on it.",
};

export function E08ProviderFailureView() {
  const [context, setContext] = useState<PlanningContext>("LEAGUE");
  const [status, setStatus] = useState<ProviderFailureStatus>("UNAVAILABLE");

  const match = useMemo(() => buildProviderFailureMatch(context), [context]);

  const staleOutcome = useMemo(() => {
    if (status !== "STALE") return null;
    const { proposal } = context === "LEAGUE" ? buildValidLeagueProposal() : buildValidEventProposal();
    const changedMatch = withParticipantPatch(match, "P08", { availableForMatch: false });
    return validateSquadProposal(changedMatch, proposal);
  }, [status, context, match]);

  const protectedAssignments = match.existingAssignments.filter((a) => a.protected);
  const coverage = computeExactFormationCoverage(
    match.slots.map((s) => ({ slotId: s.slotId, roleType: s.roleType as FormationSlotRoleType, gridX: s.gridX, gridY: s.gridY })),
    protectedAssignments
      .map((a) => match.participants.find((p) => p.ref === a.playerRef))
      .filter((p): p is NonNullable<typeof p> => p !== undefined)
      .map((p) => ({ id: p.ref, primaryPosition: p.primaryPosition, secondaryPosition: p.secondaryPosition, tertiaryPosition: p.tertiaryPosition, bestSide: p.bestSide })),
  );

  return (
    <E08PageShell label="GATE-E-W7-E08-PROVIDER-FAILURE &middot; Provider failure">
      <E08PreviewOnlyBanner />
      <E08ContextSwitch context={context} onChange={setContext} />

      <div className="mb-4">
        <label htmlFor="e08-provider-status" className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
          Simulated provider state
        </label>
        <select
          id="e08-provider-status"
          value={status}
          onChange={(event) => setStatus(event.target.value as ProviderFailureStatus)}
          className="w-full rounded-lg border border-[var(--border-soft)] bg-[var(--surface-base)] px-3 py-2 text-[13px] text-[var(--foreground)] sm:w-auto"
        >
          {STATUS_OPTIONS.map((option) => (
            <option key={option.key} value={option.key}>
              {option.label}
            </option>
          ))}
        </select>
        <p className="mt-1.5 text-[12px] text-[var(--text-muted)]">
          This control only switches between deterministic synthetic provider states for this UI Lab candidate. It never calls a real provider and never retries a real request.
        </p>
      </div>

      <E08ContextHeader match={match} />

      <Surface variant="warning" padding="md" className="mb-4">
        <SectionHeader eyebrow="Assistant Coach" title="No structured proposal available" actions={<StatusText tone="attention" dot strong>{status.replace("_", " ")}</StatusText>} />
        <p className="mt-2 text-[13px] text-[var(--foreground)]">{STATUS_MESSAGE[status]}</p>
      </Surface>

      {status === "STALE" && staleOutcome && (
        <>
          <E08ProposalSummary outcome={staleOutcome} />
          <E08IssueList title="Why this is stale" issues={[{ code: "STALE", message: "Availability has changed since this proposal was generated — recheck before relying on it." }]} tone="attention" />
        </>
      )}

      <Surface variant="default" padding="md">
        <SectionHeader eyebrow="Still available" title="Deterministic planning facts (Matchboard-owned, not AI fallback content)" />
        <ul className="mt-2 flex flex-col gap-1.5 text-[13px] text-[var(--foreground)]">
          <li>{protectedAssignments.length} existing protected assignment(s) remain visible and unaffected by provider state.</li>
          <li>
            Exact formation coverage from existing assignments alone: {coverage.filledExactSlots}/{coverage.requiredExactSlots} slot(s) covered
            {coverage.unfilledRoles.length > 0 ? ` — unresolved: ${[...new Set(coverage.unfilledRoles)].join(", ")}.` : "."}
          </li>
          <li>Non-AI planning tools (the real Round Board / Event planning surfaces) remain fully usable regardless of provider state.</li>
        </ul>
      </Surface>
    </E08PageShell>
  );
}
