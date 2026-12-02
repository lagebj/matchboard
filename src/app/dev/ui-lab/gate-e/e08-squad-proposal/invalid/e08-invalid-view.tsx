"use client";

import { useMemo, useState } from "react";
import { E08PageShell, E08PreviewOnlyBanner } from "../shared/e08-page-shell";
import { E08ContextHeader, E08ProposalSummary, E08ProposedChanges, E08ExactSlotValidation, E08FreeSlotAssignments, E08IssueList, E08DecisionReview } from "../shared/e08-proposal-panel";
import { validateSquadProposal } from "../shared/e08-validation";
import { INVALID_SCENARIOS } from "../shared/e08-fixture-data";

export function E08InvalidView() {
  const [scenarioId, setScenarioId] = useState(INVALID_SCENARIOS[0]!.id);
  const scenario = useMemo(() => INVALID_SCENARIOS.find((s) => s.id === scenarioId) ?? INVALID_SCENARIOS[0]!, [scenarioId]);
  const outcome = useMemo(() => validateSquadProposal(scenario.match, scenario.proposal), [scenario]);

  return (
    <E08PageShell label="GATE-E-W7-E08-INVALID &middot; Invalid alternative">
      <E08PreviewOnlyBanner />
      <div className="mb-4">
        <label htmlFor="e08-invalid-scenario" className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
          Scenario
        </label>
        <select
          id="e08-invalid-scenario"
          value={scenarioId}
          onChange={(event) => setScenarioId(event.target.value)}
          className="w-full rounded-lg border border-[var(--border-soft)] bg-[var(--surface-base)] px-3 py-2 text-[13px] text-[var(--foreground)] sm:w-auto"
        >
          {INVALID_SCENARIOS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.title}
            </option>
          ))}
        </select>
        <p className="mt-1.5 text-[12px] text-[var(--text-muted)]">{scenario.explanation}</p>
      </div>
      <E08ContextHeader match={scenario.match} />
      <E08ProposalSummary outcome={outcome} />
      <E08IssueList title="Blocking" issues={outcome.blockingIssues} tone="danger" />
      <E08IssueList title="Warnings" issues={outcome.warnings} tone="attention" />
      <E08ProposedChanges match={scenario.match} proposal={scenario.proposal} outcome={outcome} />
      <E08ExactSlotValidation match={scenario.match} outcome={outcome} />
      <E08FreeSlotAssignments match={scenario.match} outcome={outcome} />
      <E08DecisionReview outcome={outcome} />
    </E08PageShell>
  );
}
