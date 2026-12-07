"use client";

import { Surface } from "@/components/ui/surface";
import { SectionHeader } from "@/components/ui/section-header";
import { StatusText, type StatusTone } from "@/components/touchline";
import { E08PitchView } from "./e08-pitch-view";
import type { FixtureMatchContext, FixtureParticipant, ProposalValidationOutcome, SlotValidationResult, SquadProposalPayload } from "./e08-fixture-types";

const DISPOSITION_LABEL: Record<ProposalValidationOutcome["disposition"], string> = {
  VALID_ALTERNATIVE: "Valid alternative",
  INVALID_ALTERNATIVE: "Invalid alternative",
  INCOMPLETE_ALTERNATIVE: "Incomplete alternative",
  UNVERIFIABLE: "Unverifiable",
  STALE: "Stale — recheck before relying on this",
};

const DISPOSITION_TONE: Record<ProposalValidationOutcome["disposition"], StatusTone> = {
  VALID_ALTERNATIVE: "accent",
  INVALID_ALTERNATIVE: "danger",
  INCOMPLETE_ALTERNATIVE: "attention",
  UNVERIFIABLE: "attention",
  STALE: "attention",
};

function participantMap(match: FixtureMatchContext): Map<string, FixtureParticipant> {
  return new Map(match.participants.map((p) => [p.ref, p]));
}

export function E08ContextHeader({ match }: { match: FixtureMatchContext }) {
  return (
    <Surface variant="subtle" padding="md" className="mb-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
            {match.context === "LEAGUE" ? "League match" : "Event match"}
          </p>
          <h2 className="text-[15px] font-semibold text-[var(--foreground)]">{match.label}</h2>
        </div>
        <StatusText tone={match.editable ? "accent" : "attention"} dot strong>
          {match.editable ? "Planning open" : match.editableReason ?? "Planning closed"}
        </StatusText>
      </div>
      <p className="mt-1 text-[12px] text-[var(--text-muted)]">
        {match.teamName} &middot; formation {match.formationName}
      </p>
    </Surface>
  );
}

export function E08ProposalSummary({ outcome }: { outcome: ProposalValidationOutcome }) {
  return (
    <Surface variant="default" padding="md" className="mb-4">
      <SectionHeader
        eyebrow="Proposal review"
        title={DISPOSITION_LABEL[outcome.disposition]}
        description="Advisory review only — see Decision review below for what the coach can still do."
        actions={
          <StatusText tone={DISPOSITION_TONE[outcome.disposition]} dot strong>
            {outcome.disposition}
          </StatusText>
        }
      />
      <dl className="mt-3 grid grid-cols-2 gap-3 text-[12px] sm:grid-cols-4">
        <div>
          <dt className="text-[var(--text-muted)]">Required exact slots</dt>
          <dd className="font-medium text-[var(--foreground)]">{outcome.requiredExactSlotCount}</dd>
        </div>
        <div>
          <dt className="text-[var(--text-muted)]">Unresolved</dt>
          <dd className="font-medium text-[var(--foreground)]">{outcome.unresolvedSlotCount}</dd>
        </div>
        <div>
          <dt className="text-[var(--text-muted)]">Blocking issues</dt>
          <dd className="font-medium text-[var(--foreground)]">{outcome.blockingIssues.length}</dd>
        </div>
        <div>
          <dt className="text-[var(--text-muted)]">Warnings</dt>
          <dd className="font-medium text-[var(--foreground)]">{outcome.warnings.length}</dd>
        </div>
      </dl>
    </Surface>
  );
}

export function E08ProposedChanges({ match, proposal, outcome }: { match: FixtureMatchContext; proposal: SquadProposalPayload; outcome: ProposalValidationOutcome }) {
  const participants = participantMap(match);
  return (
    <Surface variant="default" padding="md" className="mb-4">
      <SectionHeader eyebrow="Proposal contents" title="Proposed changes" description="What the proposal suggests — advisory, not yet applied." />
      <ul className="mt-3 flex flex-col gap-2">
        {proposal.intentions.map((intention, index) => {
          const participant = participants.get(intention.playerRef);
          const rejected = outcome.rejectedIntentions.find((r) => r.playerRef === intention.playerRef);
          const notSelectedThisRound = outcome.benchedProposedPlayerRefs.includes(intention.playerRef);
          // PR #867 remediation (E08-R12) — a requested replacement vs. the actual resolved
          // assignment are two different facts; neither "named in the proposal" nor "eligible"
          // proves the requested substitution actually happened.
          const isAlternative = intention.requestedAction === "ALTERNATIVE_TO";
          const unfulfilled = isAlternative ? outcome.blockingIssues.find((i) => i.code === "ALTERNATIVE_TARGET_NOT_REPLACED" && i.playerRef === intention.playerRef) : undefined;
          const actualSlot = outcome.slotResults.find((s) => s.resolvedPlayerRef === intention.playerRef);
          return (
            <li key={`${intention.playerRef}-${index}`} className="rounded-lg border border-[var(--border-soft)] px-3 py-2 text-[13px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-[var(--foreground)]">{participant?.displayName ?? intention.playerRef}</span>
                <span className="text-[11px] text-[var(--text-muted)]">
                  {isAlternative ? `Requested replacement of ${intention.alternativeToPlayerRef}` : "Suggested inclusion"} &middot; role intent: {intention.roleIntention}
                </span>
              </div>
              <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">{intention.rationale}</p>
              {rejected && (
                <p className="mt-1 text-[12px] text-[var(--danger)]" role="alert">
                  Not considered: {rejected.reason}
                </p>
              )}
              {!rejected && isAlternative && (
                <p className={`mt-1 text-[12px] ${unfulfilled ? "text-[var(--danger)]" : "text-[var(--foreground)]"}`} role={unfulfilled ? "alert" : undefined}>
                  {unfulfilled
                    ? `Replacement not fulfilled: ${unfulfilled.message}`
                    : actualSlot
                      ? `Replacement fulfilled — now occupies ${actualSlot.slotId}.`
                      : "Actual resolved assignment: none yet determined."}
                </p>
              )}
              {notSelectedThisRound && !rejected && !isAlternative && (
                <p className="mt-1 text-[12px] text-[var(--warning)]">
                  Eligible, but not automatically assigned to any slot in this resolution.
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </Surface>
  );
}

/** PR #867 remediation (E08-R1) — a protected slot's tone/explanation must distinguish a
 * legitimate ADR-0129 manual placement from a genuinely invalid one; both previously rendered
 * identically (danger tone, no explanation) whenever `automaticallyEligible` was false. */
const PROTECTED_STATUS_TONE: Record<NonNullable<SlotValidationResult["protectedAssignmentStatus"]>, StatusTone> = {
  VALID: "accent",
  MANUAL_OVERRIDE_AUTHORISED: "attention",
  INVALID: "danger",
  UNVERIFIABLE: "danger",
};

const PROTECTED_STATUS_EXPLANATION: Record<NonNullable<SlotValidationResult["protectedAssignmentStatus"]>, string> = {
  VALID: "Protected assignment — still eligible and positionally valid.",
  MANUAL_OVERRIDE_AUTHORISED: "Protected assignment — a manual placement below the automatic threshold, authorised per the team's position rules.",
  INVALID: "Protected assignment — requires manual review. It is preserved here, but is no longer eligible or positionally supportable as-is.",
  UNVERIFIABLE: "Protected assignment — cannot be verified against this match's known participants.",
};

/** PR #867 remediation (E08-R14) — a `FREE` slot derives no exact target role (see
 * `e08-validation.ts`'s `validateProtectedAssignment()`), so no positional-suitability threshold
 * is ever evaluated for it. Reusing the exact-slot `MANUAL_OVERRIDE_AUTHORISED` wording above
 * ("below the automatic threshold") falsely implied a suitability assessment had occurred. `VALID`
 * never actually occurs for a `FREE` slot (the validator's `targetRole: null` branch only ever
 * returns `MANUAL_OVERRIDE_AUTHORISED`, `INVALID`, or `UNVERIFIABLE`) — its entry here is kept only
 * so this remains a complete `Record`, never read in practice. */
const FREE_SLOT_STATUS_EXPLANATION: Record<NonNullable<SlotValidationResult["protectedAssignmentStatus"]>, string> = {
  ...PROTECTED_STATUS_EXPLANATION,
  MANUAL_OVERRIDE_AUTHORISED: "Protected manual assignment. Match eligibility verified. No exact positional suitability assessment applies.",
};

export function E08ExactSlotValidation({ match, outcome }: { match: FixtureMatchContext; outcome: ProposalValidationOutcome }) {
  const participants = participantMap(match);
  return (
    <Surface variant="default" padding="md" className="mb-4">
      <SectionHeader eyebrow="Canonical validation" title="Exact-slot validation" description="Every slot's result comes from the real canonical position-suitability and matching functions — never an aggregate score." />
      <div className="mt-3 grid gap-4 lg:grid-cols-[minmax(0,320px)_1fr]">
        <E08PitchView match={match} slotResults={outcome.slotResults} participantByRef={participants} />
        <ul className="flex flex-col gap-2">
          {outcome.slotResults.map((slot) => {
            const resolvedParticipant = slot.resolvedPlayerRef ? participants.get(slot.resolvedPlayerRef) : null;
            const tone: StatusTone = slot.protectedAssignmentStatus
              ? PROTECTED_STATUS_TONE[slot.protectedAssignmentStatus]
              : slot.resolvedPlayerRef
                ? slot.automaticallyEligible ? "accent" : "danger"
                : "danger";
            return (
              <li key={slot.slotId}>
                <details className="rounded-lg border border-[var(--border-soft)] px-3 py-2 text-[13px]" open={!slot.resolvedPlayerRef || slot.protectedAssignmentStatus === "INVALID" || slot.protectedAssignmentStatus === "UNVERIFIABLE"}>
                  <summary className="flex cursor-pointer items-center justify-between gap-2 font-medium text-[var(--foreground)]">
                    <span>
                      {slot.targetRole} slot {slot.protectedAssignment ? "(protected)" : ""}
                    </span>
                    <StatusText tone={tone} dot>
                      {resolvedParticipant ? resolvedParticipant.displayName : "Unresolved"}
                    </StatusText>
                  </summary>
                  <div className="mt-1.5 text-[12px] text-[var(--text-muted)]">
                    {slot.protectedAssignmentStatus && <p>{PROTECTED_STATUS_EXPLANATION[slot.protectedAssignmentStatus]}</p>}
                    {slot.tier ? (
                      <p className="mt-1">
                        Positional fit tier: <span className="font-medium text-[var(--foreground)]">{slot.tier}</span>
                        {!slot.automaticallyEligible && " — below the automatic-eligibility threshold."}
                      </p>
                    ) : (
                      <p className="mt-1">No declared-position evidence is available for this slot.</p>
                    )}
                    {!slot.resolvedPlayerRef && (
                      <p className="mt-1 text-[var(--danger)]" role="alert">
                        No automatically eligible player fills the {slot.targetRole} slot in this proposal.
                      </p>
                    )}
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      </div>
    </Surface>
  );
}

/** PR #867 remediation (E08-R11) — protected assignments on a `FREE` (manual-only) slot are
 * validated (see `e08-validation.ts`) but deliberately excluded from `outcome.slotResults`/the
 * exact-slot pitch view, since `FREE` carries no exact coverage. They still need to be visible
 * in the review — a coach must never have to infer "is my FREE-slot protected player still
 * eligible?" from the absence of a result. */
export function E08FreeSlotAssignments({ match, outcome }: { match: FixtureMatchContext; outcome: ProposalValidationOutcome }) {
  if (outcome.freeSlotProtectedAssignments.length === 0) return null;
  const participants = participantMap(match);
  return (
    <Surface variant="default" padding="md" className="mb-4">
      <SectionHeader eyebrow="Manual-only slots" title="Protected assignments outside exact coverage" description="FREE slots derive no exact target role — these assignments are validated for eligibility only, never for positional suitability." />
      <ul className="mt-3 flex flex-col gap-2">
        {outcome.freeSlotProtectedAssignments.map((slot) => {
          const resolvedParticipant = slot.resolvedPlayerRef ? participants.get(slot.resolvedPlayerRef) : null;
          const tone = slot.protectedAssignmentStatus ? PROTECTED_STATUS_TONE[slot.protectedAssignmentStatus] : "danger";
          return (
            <li key={slot.slotId} className="rounded-lg border border-[var(--border-soft)] px-3 py-2 text-[13px]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-[var(--foreground)]">{resolvedParticipant?.displayName ?? slot.resolvedPlayerRef}</span>
                <StatusText tone={tone} dot>
                  {slot.slotId}
                </StatusText>
              </div>
              {slot.protectedAssignmentStatus && <p className="mt-1 text-[12px] text-[var(--text-muted)]">{FREE_SLOT_STATUS_EXPLANATION[slot.protectedAssignmentStatus]}</p>}
            </li>
          );
        })}
      </ul>
    </Surface>
  );
}

export function E08IssueList({ title, issues, tone }: { title: string; issues: { code: string; message: string }[]; tone: StatusTone }) {
  if (issues.length === 0) return null;
  return (
    <Surface variant={tone === "danger" ? "danger" : "warning"} padding="md" className="mb-4">
      <SectionHeader eyebrow={title} title={`${issues.length} ${issues.length === 1 ? "item" : "items"}`} />
      <ul className="mt-2 flex flex-col gap-1.5 text-[13px]" role="list">
        {issues.map((issue, index) => (
          <li key={`${issue.code}-${index}`} role={tone === "danger" ? "alert" : undefined}>
            <span className="font-medium text-[var(--foreground)]">{issue.message}</span>
          </li>
        ))}
      </ul>
    </Surface>
  );
}

export function E08DecisionReview({ outcome }: { outcome: ProposalValidationOutcome }) {
  const canAccept = outcome.disposition === "VALID_ALTERNATIVE";
  return (
    <Surface variant="subtle" padding="md">
      <SectionHeader eyebrow="Decision review" title="What the coach can do" />
      <ul className="mt-2 flex flex-col gap-1.5 text-[13px] text-[var(--foreground)]">
        <li>
          {canAccept
            ? "Every required slot resolves to an automatically eligible player — this alternative is safe to consider."
            : "This alternative is not ready to use as-is — see the blockers above for what would need to change."}
        </li>
        <li className="text-[var(--text-muted)]">{outcome.unresolvedSlotCount} slot(s) remain unresolved and would need a manual decision.</li>
        <li className="text-[var(--text-muted)]">{outcome.preservedAssignments.length} existing protected assignment(s) are preserved unchanged.</li>
      </ul>
      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          disabled
          aria-disabled="true"
          title="Applying a proposal to production planning is outside UI Lab"
          className="rounded-lg border border-[var(--border-soft)] bg-[var(--surface-muted)]/40 px-3 py-1.5 text-[12px] font-medium text-[var(--text-muted)] opacity-60"
        >
          Apply proposal
        </button>
        <p className="text-[11px] text-[var(--text-muted)]">
          Disabled — applying to Selection, MatchLineup, or EventSquadPlayer is outside UI Lab. The coach makes and applies this decision through the real planning workflow.
        </p>
      </div>
    </Surface>
  );
}
