"use client";

import { useMemo, useState } from "react";
import { E08PageShell, E08ContextSwitch, E08PreviewOnlyBanner } from "../shared/e08-page-shell";
import { E08ContextHeader, E08ProposalSummary, E08ProposedChanges, E08ExactSlotValidation, E08FreeSlotAssignments, E08IssueList, E08DecisionReview } from "../shared/e08-proposal-panel";
import { validateSquadProposal } from "../shared/e08-validation";
import { buildExistingSquadScenario } from "../shared/e08-fixture-data";
import type { PlanningContext } from "../shared/e08-fixture-types";

type AlternativeKey = "addition" | "rejected";

export function E08ExistingView() {
  const [context, setContext] = useState<PlanningContext>("LEAGUE");
  const [alternative, setAlternative] = useState<AlternativeKey>("addition");

  const scenario = useMemo(() => buildExistingSquadScenario(context), [context]);
  const proposal = alternative === "addition" ? scenario.additionProposal : scenario.rejectedAlternativeProposal;
  const outcome = useMemo(() => validateSquadProposal(scenario.match, proposal), [scenario, proposal]);

  const protectedSummary = scenario.match.existingAssignments.filter((a) => a.protected);
  const openSummary = scenario.match.existingAssignments.filter((a) => !a.protected);

  return (
    <E08PageShell label="GATE-E-W7-E08-EXISTING &middot; Existing squads">
      <E08PreviewOnlyBanner />
      <E08ContextSwitch context={context} onChange={setContext} />

      <div className="mb-4 rounded-lg border border-[var(--border-soft)] p-3 text-[13px]">
        <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">Existing plan (before)</p>
        <p className="text-[var(--foreground)]">
          {protectedSummary.length} protected assignment(s), {openSummary.length} unprotected manual/auto assignment(s), remaining slots open.
        </p>
      </div>

      <div className="mb-4">
        <label htmlFor="e08-existing-alternative" className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
          Alternative
        </label>
        <select
          id="e08-existing-alternative"
          value={alternative}
          onChange={(event) => setAlternative(event.target.value as AlternativeKey)}
          className="w-full rounded-lg border border-[var(--border-soft)] bg-[var(--surface-base)] px-3 py-2 text-[13px] text-[var(--foreground)] sm:w-auto"
        >
          <option value="addition">Fill the open slots (addition)</option>
          <option value="rejected">Replace the protected centre-back (rejected)</option>
        </select>
      </div>

      <E08ContextHeader match={scenario.match} />
      <E08ProposalSummary outcome={outcome} />
      <E08IssueList title="Blocking" issues={outcome.blockingIssues} tone="danger" />
      <E08ProposedChanges match={scenario.match} proposal={proposal} outcome={outcome} />
      <E08ExactSlotValidation match={scenario.match} outcome={outcome} />
      <E08FreeSlotAssignments match={scenario.match} outcome={outcome} />
      <E08DecisionReview outcome={outcome} />
    </E08PageShell>
  );
}
