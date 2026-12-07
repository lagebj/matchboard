"use client";

import { useMemo, useState } from "react";
import { E08PageShell, E08ContextSwitch, E08PreviewOnlyBanner } from "../shared/e08-page-shell";
import { E08ContextHeader, E08ProposalSummary, E08ProposedChanges, E08ExactSlotValidation, E08FreeSlotAssignments, E08DecisionReview } from "../shared/e08-proposal-panel";
import { validateSquadProposal } from "../shared/e08-validation";
import { buildValidEventProposal, buildValidLeagueProposal } from "../shared/e08-fixture-data";
import type { PlanningContext } from "../shared/e08-fixture-types";

export function E08ValidView() {
  const [context, setContext] = useState<PlanningContext>("LEAGUE");

  const { match, proposal } = useMemo(() => (context === "LEAGUE" ? buildValidLeagueProposal() : buildValidEventProposal()), [context]);
  const outcome = useMemo(() => validateSquadProposal(match, proposal), [match, proposal]);

  return (
    <E08PageShell label="GATE-E-W7-E08-VALID &middot; Valid alternative">
      <E08PreviewOnlyBanner />
      <E08ContextSwitch context={context} onChange={setContext} />
      <E08ContextHeader match={match} />
      <E08ProposalSummary outcome={outcome} />
      <E08ProposedChanges match={match} proposal={proposal} outcome={outcome} />
      <E08ExactSlotValidation match={match} outcome={outcome} />
      <E08FreeSlotAssignments match={match} outcome={outcome} />
      <E08DecisionReview outcome={outcome} />
    </E08PageShell>
  );
}
