import { TouchlinePlanningPitch, type PlanningPitchAssignment, type PlanningPitchSlot } from "@/components/touchline/pitch/touchline-planning-pitch";
import { gridToNormalizedPoint } from "@/components/touchline/pitch/projection";
import type { FixtureMatchContext, FixtureParticipant, SlotValidationResult } from "./e08-fixture-types";

/**
 * Adapts E08 fixture slot geometry + validation results onto the real, canonical
 * `TouchlinePlanningPitch` (own goalkeeper at the bottom, attack upward) — no new pitch renderer,
 * per section 17. Unresolved required slots render visibly empty (`attention` status), never a
 * fabricated placeholder player.
 */
export function E08PitchView({
  match,
  slotResults,
  participantByRef,
}: {
  match: FixtureMatchContext;
  slotResults: SlotValidationResult[];
  participantByRef: Map<string, FixtureParticipant>;
}) {
  const resultBySlot = new Map(slotResults.map((s) => [s.slotId, s]));

  const slots: PlanningPitchSlot[] = match.slots.map((slot) => ({
    id: slot.slotId,
    point: gridToNormalizedPoint(slot.gridX, slot.gridY),
    roleLabel: resultBySlot.get(slot.slotId)?.targetRole ?? slot.label,
    isGoalkeeper: slot.roleType === "GOALKEEPER",
  }));

  const assignments: PlanningPitchAssignment[] = slotResults
    .filter((s) => s.resolvedPlayerRef !== null)
    .map((s) => {
      const participant = participantByRef.get(s.resolvedPlayerRef!);
      return {
        slotId: s.slotId,
        name: participant?.displayName ?? s.resolvedPlayerRef!,
        playerId: s.resolvedPlayerRef,
        locked: s.protectedAssignment,
        status: s.automaticallyEligible ? "normal" : "attention",
      };
    });

  return (
    <div role="group" aria-label={`${match.label} exact-slot validation`}>
      <TouchlinePlanningPitch slots={slots} assignments={assignments} readOnly />
    </div>
  );
}
