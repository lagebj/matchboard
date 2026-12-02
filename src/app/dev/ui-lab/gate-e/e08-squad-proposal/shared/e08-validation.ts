// ─────────────────────────────────────────────────────────────────
// E08 fixture-local structured-squad-proposal validator (Gate E W7, XR-P02).
//
// Reuses the REAL canonical exact-position owners (`src/domain/positions/`) and, for League
// context, the real PURE eligibility functions (`getTargetTeamEligibility`, `canMoveForRole`,
// `isPlanningBoundaryClosed`) — never re-implements their domain logic. Event-specific match
// eligibility (`getEligibleEventMatchPlayers`/`assertEligibleEventMatchPlayer`,
// `src/lib/events/event-match-eligibility.ts`) is DB-backed and cannot run outside a server
// request; this file reproduces its decision rule (squad member / approved helper / unavailable)
// against fixture-local facts instead of calling it — a disclosed, documented gap, not a silent
// substitute (see `docs/ui-lab/gate-e-w7-candidates/ELIGIBILITY_AUTHORITY_MATRIX.md`).
//
// The provider is never trusted for eligibility, suitability, or coverage (section 12/13 of the
// Gate E W7 brief) — every field on `ProposedPlayerIntention` prefixed `claimed*` is intentionally
// never read below.
// ─────────────────────────────────────────────────────────────────

import { deriveExactTargetRole } from "@/domain/positions/slot-target";
import { classifyExactSuitability, type DeclaredPositions } from "@/domain/positions/suitability";
import { matchSlotsToCandidates, type SafeMatchCandidate, type SafeMatchSlot } from "@/domain/positions/matching";
import type { CanonicalTacticalPosition } from "@/domain/positions/roles";
import { getTargetTeamEligibility } from "@/lib/selection/get-target-team-eligibility";
import { canMoveForRole, type RotationPathEdge } from "@/lib/selection/rotation-path-policy";
import type {
  FixtureMatchContext,
  FixtureParticipant,
  ProposalDisposition,
  ProposalValidationOutcome,
  SlotValidationResult,
  SquadProposalPayload,
  ValidationIssue,
} from "./e08-fixture-types";

function fnv1a(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

/** Deterministic hash over every raw fact that materially affects validation outcome. Changing
 * any of these must change the fingerprint (section 16) — recomputed independently in tests. */
export function computeFixtureFingerprint(match: FixtureMatchContext): string {
  const parts = [
    match.matchRef,
    match.context,
    match.teamRef,
    match.editable ? "1" : "0",
    match.slots.map((s) => `${s.slotId}:${s.roleType}:${s.gridX}:${s.gridY}`).join(","),
    match.participants
      .map((p) => `${p.ref}:${p.primaryPosition ?? ""}:${p.secondaryPosition ?? ""}:${p.tertiaryPosition ?? ""}:${p.bestSide ?? ""}:${p.availableForMatch}:${p.coreTeamRef ?? ""}:${p.nonRotatable ?? false}`)
      .sort()
      .join(","),
    match.existingAssignments.map((a) => `${a.slotId}:${a.playerRef}:${a.protected}:${a.source}`).sort().join(","),
    (match.rotationPaths ?? []).map((r) => `${r.fromTeamRef}>${r.toTeamRef}:${r.role}:${r.active}`).sort().join(","),
    (match.sameRoundConflicts ?? []).map((c) => `${c.playerRef}@${c.conflictingMatchRef}`).sort().join(","),
  ];
  return `v1:${fnv1a(parts.join("|"))}`;
}

function declaredPositionsOf(p: FixtureParticipant): DeclaredPositions {
  return {
    primaryPosition: p.primaryPosition,
    secondaryPosition: p.secondaryPosition,
    tertiaryPosition: p.tertiaryPosition,
    bestSide: p.bestSide,
  };
}

function leagueEligibility(match: FixtureMatchContext, participant: FixtureParticipant): { allowed: boolean; reason: string } {
  if (!participant.coreTeamRef) return { allowed: false, reason: "No core team on record." };
  const pathDestinations: RotationPathEdge[] = (match.rotationPaths ?? []).map((r) => ({
    fromTeamId: r.fromTeamRef,
    toTeamId: r.toTeamRef,
    role: r.role,
    active: r.active,
  }));
  const targetTeamRef = match.targetTeamRef ?? match.teamRef;
  const result = getTargetTeamEligibility(
    { coreTeamId: participant.coreTeamRef, nonRotatable: participant.nonRotatable ?? false, coreTeam: { id: participant.coreTeamRef, name: participant.coreTeamRef } },
    { id: targetTeamRef, name: match.teamName },
    pathDestinations.filter((p) => p.active).map((p) => ({ toTeamId: p.toTeamId, role: p.role })),
  );
  if (!result.allowed) return { allowed: false, reason: result.explanation };
  if (participant.coreTeamRef !== targetTeamRef) {
    const moveCheck = canMoveForRole(participant.coreTeamRef, targetTeamRef, result.selectionCategory as "SUPPORT" | "DEVELOPMENT", participant.nonRotatable ?? false, pathDestinations);
    if (!moveCheck.valid) return { allowed: false, reason: moveCheck.explanation };
  }
  return { allowed: true, reason: result.explanation };
}

function eventEligibility(participant: FixtureParticipant): { allowed: boolean; reason: string } {
  // Fixture-local reproduction of assertEligibleEventMatchPlayer()'s decision rule: in the
  // squad, or an approved support/helper assignment. See file header.
  if (participant.eventMembership === "NONE") {
    return { allowed: false, reason: "Participant is not in the squad and is not a support helper for this match." };
  }
  return { allowed: true, reason: participant.eventMembership === "HELPER" ? "Eligible as a support helper for this match." : "Eligible as a squad member for this match." };
}

type MatchEligibilityResult = { allowed: true; message: string } | { allowed: false; code: string; message: string };

/** Single L2 gate — availability, same-round conflict, then context-specific eligibility — used
 * identically for a newly proposed intention AND a pre-existing unprotected assignee, so neither
 * path can silently skip a check the other one runs. */
function matchEligibilityFor(match: FixtureMatchContext, participant: FixtureParticipant): MatchEligibilityResult {
  if (!participant.availableForMatch) {
    return { allowed: false, code: "UNAVAILABLE_PLAYER", message: `${participant.displayName} is unavailable for this match.` };
  }
  const conflict = match.sameRoundConflicts?.find((c) => c.playerRef === participant.ref);
  if (conflict) {
    return {
      allowed: false,
      code: "SAME_ROUND_CONFLICT",
      message: `${participant.displayName} is already committed to ${conflict.conflictingMatchRef} in the same round.`,
    };
  }
  const eligibility = match.context === "LEAGUE" ? leagueEligibility(match, participant) : eventEligibility(participant);
  if (!eligibility.allowed) {
    return { allowed: false, code: "NOT_ELIGIBLE_FOR_MATCH", message: `${participant.displayName}: ${eligibility.reason}` };
  }
  return { allowed: true, message: eligibility.reason };
}

export function validateSquadProposal(match: FixtureMatchContext, proposal: SquadProposalPayload): ProposalValidationOutcome {
  const participantByRef = new Map(match.participants.map((p) => [p.ref, p]));
  const protectedAssignments = match.existingAssignments.filter((a) => a.protected);
  const protectedSlotByRef = new Map(protectedAssignments.map((a) => [a.playerRef, a.slotId]));
  const protectedPlayerRefs = new Set(protectedAssignments.map((a) => a.playerRef));

  const blockingIssues: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];
  const rejectedIntentions: { playerRef: string; reason: string }[] = [];

  // Context mismatch — the proposal was generated for a different match entirely; nothing else
  // here can be trusted against this match's facts.
  if (proposal.matchRef !== match.matchRef) {
    return {
      disposition: "UNVERIFIABLE",
      blockingIssues: [{ code: "MATCH_CONTEXT_MISMATCH", message: `Proposal targets ${proposal.matchRef}, not this match (${match.matchRef}).`, blocking: true }],
      warnings: [],
      rejectedIntentions: [],
      slotResults: [],
      preservedAssignments: protectedAssignments,
      unresolvedSlotCount: 0,
      requiredExactSlotCount: 0,
      coveredSimultaneously: false,
      benchedProposedPlayerRefs: [],
    };
  }

  const isStale = proposal.inputFingerprint !== computeFixtureFingerprint(match);

  if (!match.editable) {
    blockingIssues.push({ code: "PLANNING_BOUNDARY_CLOSED", message: match.editableReason ?? "Planning is closed for this match.", blocking: true });
  }

  // ── L1: proposal structure ────────────────────────────────────────
  const seenRefs = new Set<string>();
  const survivingIntentions = proposal.intentions.filter((intention) => {
    if (!intention.playerRef || !intention.roleIntention) {
      rejectedIntentions.push({ playerRef: intention.playerRef || "(missing)", reason: "Missing required field." });
      return false;
    }
    if (!participantByRef.has(intention.playerRef)) {
      rejectedIntentions.push({ playerRef: intention.playerRef, reason: "Unknown player reference." });
      return false;
    }
    if (seenRefs.has(intention.playerRef)) {
      blockingIssues.push({ code: "DUPLICATE_PROPOSED_PLAYER", message: `${intention.playerRef} appears more than once in the proposal.`, playerRef: intention.playerRef, blocking: true });
      rejectedIntentions.push({ playerRef: intention.playerRef, reason: "Duplicate reference — only the first occurrence is considered." });
      return false;
    }
    seenRefs.add(intention.playerRef);

    if (intention.requestedAction === "ALTERNATIVE_TO") {
      if (!intention.alternativeToPlayerRef || !protectedSlotByRef.has(intention.alternativeToPlayerRef)) {
        // ALTERNATIVE_TO naming a non-protected / non-existent assignment is not a violation —
        // it is just an ordinary alternative for an open slot once resolved below.
      } else {
        blockingIssues.push({
          code: "PROTECTED_ASSIGNMENT_VIOLATION",
          message: `${intention.playerRef} is proposed as an alternative to ${intention.alternativeToPlayerRef}, an existing protected assignment.`,
          playerRef: intention.playerRef,
          blocking: true,
        });
        rejectedIntentions.push({ playerRef: intention.playerRef, reason: "Targets a protected assignment." });
        return false;
      }
    }

    if (!intention.evidenceRef && !intention.rationale) {
      warnings.push({ code: "MISSING_EVIDENCE", message: `${intention.playerRef}'s suggestion carries no rationale or evidence reference.`, playerRef: intention.playerRef, blocking: false });
    }
    return true;
  });

  // ── L2: match-specific eligibility (context-specific real/documented-equivalent rules) ───
  const eligiblePlayerRefs = new Set<string>();
  for (const intention of survivingIntentions) {
    const participant = participantByRef.get(intention.playerRef)!;
    const result = matchEligibilityFor(match, participant);
    if (!result.allowed) {
      blockingIssues.push({ code: result.code, message: result.message, playerRef: intention.playerRef, blocking: true });
      continue;
    }
    eligiblePlayerRefs.add(intention.playerRef);
  }

  // Independent-review finding (BLOCKING): a pre-existing, UNPROTECTED assignment's player was
  // being carried straight into the matching pool below with no eligibility re-check at all — an
  // existing assignee who has since become unavailable, same-round-conflicted, or otherwise
  // ineligible must be caught here exactly like a newly proposed one, never silently kept because
  // they were already assigned before this proposal existed.
  const ineligibleExistingAssigneeRefs = new Set<string>();
  for (const assignment of match.existingAssignments) {
    if (assignment.protected) continue;
    const participant = participantByRef.get(assignment.playerRef);
    if (!participant) continue;
    const result = matchEligibilityFor(match, participant);
    if (!result.allowed) {
      ineligibleExistingAssigneeRefs.add(assignment.playerRef);
      blockingIssues.push({
        code: "EXISTING_ASSIGNMENT_NO_LONGER_ELIGIBLE",
        message: `${participant.displayName}'s existing assignment (${assignment.slotId}) is no longer valid: ${result.message}`,
        playerRef: assignment.playerRef,
        slotId: assignment.slotId,
        blocking: true,
      });
    }
  }

  // ── L3/L4: exact positional eligibility + deterministic simultaneous coverage ────────────
  const requiredSlots = match.slots
    .map((slot) => ({ slotId: slot.slotId, targetRole: deriveExactTargetRole(slot.roleType, slot.gridX, slot.gridY) }))
    .filter((s): s is { slotId: string; targetRole: CanonicalTacticalPosition } => s.targetRole !== null);

  if (requiredSlots.length === 0 && match.slots.length > 0) {
    blockingIssues.push({ code: "NO_EXACT_FORMATION_CONTEXT", message: "This match's formation carries no derivable exact slot geometry — automatic validation cannot proceed.", blocking: true });
  }

  const openRequiredSlots: SafeMatchSlot[] = requiredSlots
    .filter((s) => !protectedAssignments.some((a) => a.slotId === s.slotId))
    .map((s) => ({ slotId: s.slotId, targetRole: s.targetRole }));

  const poolRefs = new Set<string>([
    ...[...eligiblePlayerRefs].filter((ref) => !protectedPlayerRefs.has(ref)),
    ...match.existingAssignments
      .filter((a) => !a.protected && !ineligibleExistingAssigneeRefs.has(a.playerRef))
      .map((a) => a.playerRef),
  ]);
  const candidates: SafeMatchCandidate[] = [...poolRefs].map((ref) => ({
    candidateId: ref,
    declaredPositions: declaredPositionsOf(participantByRef.get(ref)!),
  }));

  const matchResult = matchSlotsToCandidates(openRequiredSlots, candidates, { seed: `${match.matchRef}:${proposal.proposalId}` });

  // Independent-review finding (MINOR): named for what it actually is — "was this candidate
  // named anywhere in the proposal", not role-specific (the previous Map's value was never read).
  const explicitlyProposedPlayerRefs = new Set(survivingIntentions.filter((i) => eligiblePlayerRefs.has(i.playerRef)).map((i) => i.playerRef));

  const slotResults: SlotValidationResult[] = [];

  for (const slot of requiredSlots) {
    const protectedFor = protectedAssignments.find((a) => a.slotId === slot.slotId);
    if (protectedFor) {
      const participant = participantByRef.get(protectedFor.playerRef);
      const classification = participant ? classifyExactSuitability(declaredPositionsOf(participant), slot.targetRole) : null;
      slotResults.push({
        slotId: slot.slotId,
        targetRole: slot.targetRole,
        resolvedPlayerRef: protectedFor.playerRef,
        tier: classification?.tier ?? null,
        automaticallyEligible: classification?.automaticallyEligible ?? false,
        proposedPlayerRef: null,
        protectedAssignment: true,
      });
      continue;
    }

    const assignment = matchResult.assignments.find((a) => a.slotId === slot.slotId);
    if (assignment) {
      const explicitlyProposedForThisPlayer = explicitlyProposedPlayerRefs.has(assignment.candidateId);
      slotResults.push({
        slotId: slot.slotId,
        targetRole: slot.targetRole,
        resolvedPlayerRef: assignment.candidateId,
        tier: assignment.tier,
        automaticallyEligible: true,
        proposedPlayerRef: explicitlyProposedForThisPlayer ? assignment.candidateId : null,
        protectedAssignment: false,
      });
    } else {
      // No automatically eligible candidate — show the strongest non-eligible contender for
      // honest disclosure, never promoted to an actual assignment.
      let bestRef: string | null = null;
      let bestTier: SlotValidationResult["tier"] = null;
      let bestScore = -1;
      for (const ref of poolRefs) {
        const participant = participantByRef.get(ref);
        if (!participant) continue;
        const classification = classifyExactSuitability(declaredPositionsOf(participant), slot.targetRole);
        if (classification.score > bestScore) {
          bestScore = classification.score;
          bestRef = ref;
          bestTier = classification.tier;
        }
      }
      blockingIssues.push({
        code: "NO_ELIGIBLE_CANDIDATE_FOR_SLOT",
        message: `No automatically eligible player for the ${slot.targetRole} slot in this proposal.`,
        slotId: slot.slotId,
        blocking: true,
      });
      slotResults.push({
        slotId: slot.slotId,
        targetRole: slot.targetRole,
        resolvedPlayerRef: null,
        tier: bestTier,
        automaticallyEligible: false,
        proposedPlayerRef: bestRef,
        protectedAssignment: false,
      });
    }
  }

  const benchedProposedPlayerRefs = [...eligiblePlayerRefs].filter(
    (ref) => !protectedPlayerRefs.has(ref) && !matchResult.assignments.some((a) => a.candidateId === ref),
  );
  for (const ref of benchedProposedPlayerRefs) {
    const participant = participantByRef.get(ref)!;
    warnings.push({ code: "PROPOSED_PLAYER_NOT_ASSIGNED", message: `${participant.displayName} was proposed but is not automatically assigned to any slot.`, playerRef: ref, blocking: false });
  }

  const unresolvedSlotCount = slotResults.filter((s) => s.resolvedPlayerRef === null).length;
  const coveredSimultaneously = unresolvedSlotCount === 0 && requiredSlots.length > 0;

  let disposition: ProposalDisposition;
  if (isStale) {
    disposition = "STALE";
  } else if (blockingIssues.length > 0) {
    disposition = "INVALID_ALTERNATIVE";
  } else if (warnings.length > 0) {
    disposition = "INCOMPLETE_ALTERNATIVE";
  } else {
    disposition = "VALID_ALTERNATIVE";
  }

  return {
    disposition,
    blockingIssues,
    warnings,
    rejectedIntentions,
    slotResults,
    preservedAssignments: protectedAssignments,
    unresolvedSlotCount,
    requiredExactSlotCount: requiredSlots.length,
    coveredSimultaneously,
    benchedProposedPlayerRefs,
  };
}
