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
import { isSourceRole, type CanonicalTacticalPosition } from "@/domain/positions/roles";
import { getTargetTeamEligibility } from "@/lib/selection/get-target-team-eligibility";
import { canMoveForRole, type RotationPathEdge } from "@/lib/selection/rotation-path-policy";
import type {
  FixtureExistingAssignment,
  FixtureMatchContext,
  FixtureParticipant,
  ProposalDisposition,
  ProposalValidationOutcome,
  ProtectedAssignmentStatus,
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

/** PR #867 remediation (E08-R7/R8/R9/R10) — used to index the complete existing-assignment graph
 * both by slot id and by player ref; deterministic (insertion order), never relies on "first
 * match wins" as a conflict-resolution policy. */
function groupBy<T>(items: T[], keyOf: (item: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    const bucket = map.get(key);
    if (bucket) bucket.push(item);
    else map.set(key, [item]);
  }
  return map;
}

/** Deterministic hash over every raw fact that materially affects validation outcome. Changing
 * any of these must change the fingerprint (section 16) — recomputed independently in tests.
 *
 * PR #867 remediation (E08-R5): a dependency audit against every field the validator actually
 * reads found three omissions — `eventMembership` and `kind` (both read by `eventEligibility()`/
 * guest handling) and `targetTeamRef` (read by `leagueEligibility()`, and distinct from `teamRef`
 * when a match's own team differs from the League target team). Bumped to `v2:` since the
 * composition changed — there is no external consumer or persisted `v1:` fingerprint anywhere in
 * this fixture family (every proposal is built fresh by `buildProposal()` calling this same
 * function), so the bump is purely a documentation signal, not a migration. */
export function computeFixtureFingerprint(match: FixtureMatchContext): string {
  const parts = [
    match.matchRef,
    match.context,
    match.teamRef,
    match.targetTeamRef ?? "",
    match.editable ? "1" : "0",
    match.slots.map((s) => `${s.slotId}:${s.roleType}:${s.gridX}:${s.gridY}`).join(","),
    match.participants
      .map(
        (p) =>
          `${p.ref}:${p.kind}:${p.primaryPosition ?? ""}:${p.secondaryPosition ?? ""}:${p.tertiaryPosition ?? ""}:${p.bestSide ?? ""}:${p.availableForMatch}:${p.coreTeamRef ?? ""}:${p.nonRotatable ?? false}:${p.eventMembership ?? ""}`,
      )
      .sort()
      .join(","),
    match.existingAssignments
      .map((a) => `${a.slotId}:${a.playerRef}:${a.protected}:${a.source}:${a.positionalOverrideConfirmed ?? false}`)
      .sort()
      .join(","),
    (match.rotationPaths ?? []).map((r) => `${r.fromTeamRef}>${r.toTeamRef}:${r.role}:${r.active}`).sort().join(","),
    (match.sameRoundConflicts ?? []).map((c) => `${c.playerRef}@${c.conflictingMatchRef}`).sort().join(","),
  ];
  return `v2:${fnv1a(parts.join("|"))}`;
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
  //
  // PR #867 remediation (E08-R4): this was a negative check (`=== "NONE"` → reject, else allow),
  // which fails OPEN for `undefined`/`null`/any unrecognised value — `eventMembership` is an
  // OPTIONAL field on `FixtureParticipant`, so a participant with no membership fact at all was
  // being silently granted eligibility. A positive allowlist — only an explicit, recognised value
  // ever grants participation — closes this regardless of what the field actually contains.
  if (participant.eventMembership === "SQUAD") {
    return { allowed: true, reason: "Eligible as a squad member for this match." };
  }
  if (participant.eventMembership === "HELPER") {
    return { allowed: true, reason: "Eligible as a support helper for this match." };
  }
  return { allowed: false, reason: "Participant is not in the squad and is not a support helper for this match." };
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

type ProtectedAssignmentValidation = {
  status: ProtectedAssignmentStatus;
  tier: SlotValidationResult["tier"];
  automaticallyEligible: boolean;
  issues: ValidationIssue[];
};

/**
 * PR #867 remediation (E08-R1) — a protected assignment is an existing coach decision: it must
 * never be automatically reassigned (preservation), but that is a completely separate question
 * from whether it is still eligible, consistent, and positionally defensible (validation). The
 * previous implementation only ever computed a positional classification for display and never
 * let an invalid classification, an unavailable/ineligible player, or a duplicate assignment
 * affect the proposal's disposition at all.
 *
 * ADR-0129's manual-override ladder is preserved, not collapsed: `NATURAL`/`STRONG`/`PLAUSIBLE`
 * need nothing extra; `DEVELOPMENTAL` is a legitimate manual placement with a neutral annotation
 * and no confirmation requirement; `UNSUPPORTED` requires the fixture's own explicit
 * `positionalOverrideConfirmed` evidence — never invented here — or it is reported as invalid
 * rather than falsely described as automatically eligible.
 *
 * PR #867 remediation (E08-R11) — `targetRole` is `null` for a protected assignment occupying a
 * `FREE` slot: integrity and match eligibility (unknown participant, duplicate, availability/
 * same-round-conflict/League-or-Event eligibility) are validated identically regardless of
 * whether an exact target role exists, because none of those checks depend on one. Only the
 * positional-suitability classification below is conditional on a real `targetRole` — a `FREE`
 * slot has no suitability question to ask, so it is never asked, and the placement resolves
 * `MANUAL_OVERRIDE_AUTHORISED` once integrity/eligibility pass (never `VALID`, which this
 * contract reserves for an actual automatic-eligibility classification). Previously, this
 * function was only ever called from the per-slot loop over `requiredSlots` — which excludes
 * `FREE` slots by construction — so a protected assignment on a `FREE` slot never ran through
 * eligibility at all.
 */
function validateProtectedAssignment(
  match: FixtureMatchContext,
  assignment: FixtureExistingAssignment,
  targetRole: CanonicalTacticalPosition | null,
  participantByRef: Map<string, FixtureParticipant>,
  duplicateProtectedPlayerRefs: Set<string>,
): ProtectedAssignmentValidation {
  const participant = participantByRef.get(assignment.playerRef);
  if (!participant) {
    return {
      status: "UNVERIFIABLE",
      tier: null,
      automaticallyEligible: false,
      issues: [
        {
          code: "UNKNOWN_PROTECTED_PLAYER",
          message: `The protected assignment for ${assignment.slotId} references an unknown player (${assignment.playerRef}).`,
          slotId: assignment.slotId,
          playerRef: assignment.playerRef,
          blocking: true,
        },
      ],
    };
  }

  if (duplicateProtectedPlayerRefs.has(assignment.playerRef)) {
    return {
      status: "INVALID",
      tier: null,
      automaticallyEligible: false,
      issues: [
        {
          code: "DUPLICATE_PROTECTED_ASSIGNMENT",
          message: `${participant.displayName} is protected-assigned to more than one exact match slot (including ${assignment.slotId}).`,
          slotId: assignment.slotId,
          playerRef: assignment.playerRef,
          blocking: true,
        },
      ],
    };
  }

  const eligibility = matchEligibilityFor(match, participant);
  if (!eligibility.allowed) {
    return {
      status: "INVALID",
      tier: null,
      automaticallyEligible: false,
      issues: [
        {
          code: "PROTECTED_ASSIGNMENT_INELIGIBLE",
          message: `${participant.displayName}'s protected assignment (${assignment.slotId}) is no longer valid: ${eligibility.message}`,
          slotId: assignment.slotId,
          playerRef: assignment.playerRef,
          blocking: true,
        },
      ],
    };
  }

  if (targetRole === null) {
    // FREE slot: integrity and match eligibility already passed above; there is no exact target
    // role to classify suitability against, and none is invented. A legitimate manual-only
    // placement, never an automatic positional claim.
    return { status: "MANUAL_OVERRIDE_AUTHORISED", tier: null, automaticallyEligible: false, issues: [] };
  }

  const classification = classifyExactSuitability(declaredPositionsOf(participant), targetRole);
  if (classification.automaticallyEligible) {
    return { status: "VALID", tier: classification.tier, automaticallyEligible: true, issues: [] };
  }
  if (classification.tier === "DEVELOPMENTAL") {
    return { status: "MANUAL_OVERRIDE_AUTHORISED", tier: classification.tier, automaticallyEligible: false, issues: [] };
  }
  if (assignment.positionalOverrideConfirmed) {
    return { status: "MANUAL_OVERRIDE_AUTHORISED", tier: classification.tier, automaticallyEligible: false, issues: [] };
  }
  return {
    status: "INVALID",
    tier: classification.tier,
    automaticallyEligible: false,
    issues: [
      {
        code: "PROTECTED_ASSIGNMENT_UNSUPPORTED_POSITION",
        message: `${participant.displayName}'s protected assignment (${assignment.slotId}) has unsupported positional suitability for ${targetRole} and no confirmed manual override.`,
        slotId: assignment.slotId,
        playerRef: assignment.playerRef,
        blocking: true,
      },
    ],
  };
}

export function validateSquadProposal(match: FixtureMatchContext, proposal: SquadProposalPayload): ProposalValidationOutcome {
  const participantByRef = new Map(match.participants.map((p) => [p.ref, p]));
  const protectedAssignments = match.existingAssignments.filter((a) => a.protected);
  const protectedSlotByRef = new Map(protectedAssignments.map((a) => [a.playerRef, a.slotId]));
  const protectedPlayerRefs = new Set(protectedAssignments.map((a) => a.playerRef));
  const protectedPlayerCounts = new Map<string, number>();
  for (const a of protectedAssignments) protectedPlayerCounts.set(a.playerRef, (protectedPlayerCounts.get(a.playerRef) ?? 0) + 1);
  const duplicateProtectedPlayerRefs = new Set([...protectedPlayerCounts.entries()].filter(([, count]) => count > 1).map(([ref]) => ref));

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
      invalidFormationSlotIds: [],
      freeFormationSlotIds: [],
      freeSlotProtectedAssignments: [],
    };
  }

  const isStale = proposal.inputFingerprint !== computeFixtureFingerprint(match);

  if (!match.editable) {
    blockingIssues.push({ code: "PLANNING_BOUNDARY_CLOSED", message: match.editableReason ?? "Planning is closed for this match.", blocking: true });
  }

  // ── Assignment-graph integrity (PR #867 remediation, E08-R7/R8/R9/R10) ──────────────────
  //
  // The complete existing-assignment graph — protected AND unprotected together — is its own
  // integrity boundary, validated once here before any matching pool is built. Preservation
  // (an assignment is never automatically reassigned) and validation (it is safe to treat as
  // real) are independent concerns: an invalid graph must never silently become valid through
  // matching, and a malformed record must never reach the canonical matcher at all.
  const knownSlotIds = new Set(match.slots.map((s) => s.slotId));
  const assignmentsBySlotId = groupBy(match.existingAssignments, (a) => a.slotId);
  const assignmentsByPlayerRef = groupBy(match.existingAssignments, (a) => a.playerRef);

  // E08-R8 (BLOCKING) + unknown-slot integrity: an existing assignment naming a slot id that is
  // not part of this match's formation is never silently ignored, and a slot claimed by more
  // than one existing assignment (protected+protected, protected+unprotected, or
  // unprotected+unprotected — `.find()` picking "the first one" is never a conflict-resolution
  // policy) always raises its own blocking issue, distinct from the existing per-player
  // `DUPLICATE_PROTECTED_ASSIGNMENT` check below (that one is player-keyed; two DIFFERENT
  // protected players claiming the SAME slot was previously undetected entirely).
  const conflictedSlotIds = new Set<string>();
  for (const [slotId, assignments] of assignmentsBySlotId) {
    if (!knownSlotIds.has(slotId)) {
      for (const a of assignments) {
        blockingIssues.push({
          code: "UNKNOWN_EXISTING_ASSIGNMENT_SLOT",
          message: `An existing assignment for ${a.playerRef} references ${slotId}, which is not a slot in this match's formation.`,
          slotId,
          playerRef: a.playerRef,
          blocking: true,
        });
      }
      continue;
    }
    if (assignments.length > 1) {
      conflictedSlotIds.add(slotId);
      blockingIssues.push({
        code: "DUPLICATE_EXISTING_SLOT_ASSIGNMENT",
        message: `Slot ${slotId} has more than one existing assignment (${assignments.map((a) => a.playerRef).join(", ")}).`,
        slotId,
        blocking: true,
      });
    }
  }

  // E08-R9 (MAJOR): an existing UNPROTECTED assignment referencing an unknown participant must
  // never reach the matching pool, and must never throw — it must produce a controlled blocking
  // issue instead. (An unknown participant on a PROTECTED assignment is already handled by
  // `validateProtectedAssignment()`'s own `UNKNOWN_PROTECTED_PLAYER` check below — skipped here
  // to avoid reporting the same unknown reference twice.)
  const unknownExistingAssignmentPlayerRefs = new Set<string>();
  for (const [playerRef, assignments] of assignmentsByPlayerRef) {
    if (participantByRef.has(playerRef)) continue;
    const unprotected = assignments.filter((a) => !a.protected);
    if (unprotected.length === 0) continue; // all-protected: validateProtectedAssignment() reports this
    unknownExistingAssignmentPlayerRefs.add(playerRef);
    for (const a of unprotected) {
      blockingIssues.push({
        code: "UNKNOWN_EXISTING_ASSIGNMENT_PLAYER",
        message: `The existing assignment for ${a.slotId} references an unknown player (${playerRef}).`,
        slotId: a.slotId,
        playerRef,
        blocking: true,
      });
    }
  }

  // E08-R7 (BLOCKING): a player already protected into one slot must never ALSO be reachable
  // through an unprotected existing assignment (or any other duplicate-ownership combination) —
  // one player occupies at most one match slot, full stop. Pure protected+protected duplication
  // keeps its existing, already-tested `DUPLICATE_PROTECTED_ASSIGNMENT` code (via
  // `duplicateProtectedPlayerRefs`, consumed by `validateProtectedAssignment()` below); this
  // covers every combination that check does not (protected+unprotected, unprotected+unprotected)
  // so no equivalent duplicate-ownership case is left undetected.
  const crossCategoryDuplicatePlayerRefs = new Set<string>();
  for (const [playerRef, assignments] of assignmentsByPlayerRef) {
    if (assignments.length < 2) continue;
    if (unknownExistingAssignmentPlayerRefs.has(playerRef)) continue; // already reported above
    if (assignments.every((a) => a.protected)) continue; // validateProtectedAssignment() reports this
    crossCategoryDuplicatePlayerRefs.add(playerRef);
    const participant = participantByRef.get(playerRef);
    blockingIssues.push({
      code: "DUPLICATE_EXISTING_PLAYER_ASSIGNMENT",
      message: `${participant?.displayName ?? playerRef} holds more than one existing assignment (${assignments.map((a) => a.slotId).join(", ")}).`,
      playerRef,
      blocking: true,
    });
  }

  // ── L1: proposal structure ────────────────────────────────────────
  //
  // PR #867 remediation (E08-R2): every structural rejection below now ALSO pushes a blocking
  // issue, not merely a `rejectedIntentions` entry — previously, an unknown reference or a
  // missing required field was recorded for display but did not itself prevent VALID_ALTERNATIVE
  // when the remaining, structurally-sound intentions happened to still cover every slot. A
  // structurally invalid proposal is never a fully valid alternative, regardless of how much of
  // the rest of it happens to be usable. Also new: requested-action and role-vocabulary
  // validation (neither existed before) and a required `alternativeToPlayerRef` check for
  // `ALTERNATIVE_TO` (previously treated as "just an ordinary alternative" when absent, which
  // cannot be right — there is nothing to be an alternative TO).
  const seenRefs = new Set<string>();
  const survivingIntentions = proposal.intentions.filter((intention) => {
    if (!intention.playerRef || !intention.roleIntention) {
      rejectedIntentions.push({ playerRef: intention.playerRef || "(missing)", reason: "Missing required field." });
      blockingIssues.push({
        code: "MISSING_REQUIRED_FIELD",
        message: `A proposed intention is missing a required field (player reference or role intention).`,
        playerRef: intention.playerRef || undefined,
        blocking: true,
      });
      return false;
    }
    if (!participantByRef.has(intention.playerRef)) {
      rejectedIntentions.push({ playerRef: intention.playerRef, reason: "Unknown player reference." });
      blockingIssues.push({
        code: "UNKNOWN_PLAYER_REFERENCE",
        message: `Proposed player ${intention.playerRef} is not a known participant for this match.`,
        playerRef: intention.playerRef,
        blocking: true,
      });
      return false;
    }
    if (seenRefs.has(intention.playerRef)) {
      blockingIssues.push({ code: "DUPLICATE_PROPOSED_PLAYER", message: `${intention.playerRef} appears more than once in the proposal.`, playerRef: intention.playerRef, blocking: true });
      rejectedIntentions.push({ playerRef: intention.playerRef, reason: "Duplicate reference — only the first occurrence is considered." });
      return false;
    }
    seenRefs.add(intention.playerRef);

    if (intention.requestedAction !== "INCLUDE" && intention.requestedAction !== "ALTERNATIVE_TO") {
      rejectedIntentions.push({ playerRef: intention.playerRef, reason: "Invalid requested-action value." });
      blockingIssues.push({
        code: "INVALID_REQUESTED_ACTION",
        message: `${intention.playerRef}'s requested action ("${String(intention.requestedAction)}") is not recognised.`,
        playerRef: intention.playerRef,
        blocking: true,
      });
      return false;
    }

    if (!isSourceRole(intention.roleIntention)) {
      rejectedIntentions.push({ playerRef: intention.playerRef, reason: "Unsupported role intention." });
      blockingIssues.push({
        code: "UNSUPPORTED_ROLE_INTENTION",
        message: `${intention.playerRef}'s proposed role ("${intention.roleIntention}") is not a recognised source-role vocabulary value.`,
        playerRef: intention.playerRef,
        blocking: true,
      });
      return false;
    }

    if (intention.requestedAction === "ALTERNATIVE_TO") {
      // PR #867 remediation (E08-R10): every `ALTERNATIVE_TO` target is now resolved against the
      // actual existing-assignment graph (`assignmentsByPlayerRef`, built above) — a nonexistent,
      // self-referential, unknown, or ambiguous target was previously accepted as "just an
      // ordinary alternative" the moment it wasn't a *protected* assignment. A proposal must
      // never be able to claim it replaces a player who isn't actually assigned.
      if (!intention.alternativeToPlayerRef) {
        rejectedIntentions.push({ playerRef: intention.playerRef, reason: "Missing required alternative reference." });
        blockingIssues.push({
          code: "MISSING_ALTERNATIVE_REFERENCE",
          message: `${intention.playerRef}'s alternative proposal does not name which existing assignment it replaces.`,
          playerRef: intention.playerRef,
          blocking: true,
        });
        return false;
      }
      if (intention.alternativeToPlayerRef === intention.playerRef) {
        rejectedIntentions.push({ playerRef: intention.playerRef, reason: "Self-replacement is not a valid alternative." });
        blockingIssues.push({
          code: "SELF_REPLACEMENT",
          message: `${intention.playerRef} cannot be proposed as an alternative to themselves.`,
          playerRef: intention.playerRef,
          blocking: true,
        });
        return false;
      }
      if (!participantByRef.has(intention.alternativeToPlayerRef)) {
        rejectedIntentions.push({ playerRef: intention.playerRef, reason: "Unknown alternative target." });
        blockingIssues.push({
          code: "UNKNOWN_ALTERNATIVE_TARGET",
          message: `${intention.playerRef}'s alternative target (${intention.alternativeToPlayerRef}) is not a known participant for this match.`,
          playerRef: intention.playerRef,
          blocking: true,
        });
        return false;
      }
      if (protectedSlotByRef.has(intention.alternativeToPlayerRef)) {
        blockingIssues.push({
          code: "PROTECTED_ASSIGNMENT_VIOLATION",
          message: `${intention.playerRef} is proposed as an alternative to ${intention.alternativeToPlayerRef}, an existing protected assignment.`,
          playerRef: intention.playerRef,
          blocking: true,
        });
        rejectedIntentions.push({ playerRef: intention.playerRef, reason: "Targets a protected assignment." });
        return false;
      }
      const targetAssignments = assignmentsByPlayerRef.get(intention.alternativeToPlayerRef) ?? [];
      if (targetAssignments.length === 0) {
        rejectedIntentions.push({ playerRef: intention.playerRef, reason: "Alternative target is not currently assigned." });
        blockingIssues.push({
          code: "ALTERNATIVE_TARGET_NOT_ASSIGNED",
          message: `${intention.playerRef}'s alternative target (${intention.alternativeToPlayerRef}) does not hold an existing assignment in this match.`,
          playerRef: intention.playerRef,
          blocking: true,
        });
        return false;
      }
      if (targetAssignments.length > 1) {
        // Already reached here only because the target has no PROTECTED assignment (the gate
        // above would have caught that), so every remaining assignment is unprotected — this is
        // exactly the ambiguous-ownership case the graph-level duplicate check already reports
        // independently; reject the alternative itself without re-reporting the same fact.
        rejectedIntentions.push({ playerRef: intention.playerRef, reason: "Alternative target is ambiguous." });
        blockingIssues.push({
          code: "AMBIGUOUS_ALTERNATIVE_TARGET",
          message: `${intention.playerRef}'s alternative target (${intention.alternativeToPlayerRef}) holds more than one existing assignment.`,
          playerRef: intention.playerRef,
          blocking: true,
        });
        return false;
      }
      // Exactly one real, unprotected, unambiguous existing assignment — a legitimate target.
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
  //
  // PR #867 remediation (E08-R3): previously, any slot whose roleType/grid-coordinate combination
  // didn't derive a target role simply vanished from `requiredSlots` — indistinguishable from a
  // deliberate `FREE` slot, and only caught at all when EVERY slot was like that. A single
  // invalid slot among several valid ones produced no issue, let the remaining slots "complete"
  // coverage, and could still reach VALID_ALTERNATIVE. Every slot is now classified explicitly:
  // a genuinely duplicate slot id, a deliberate FREE (manual-only, never an error), a derivable
  // exact slot, or an invalid one — and an invalid slot always raises its own blocking issue
  // rather than being silently excluded.
  const slotIdCounts = new Map<string, number>();
  for (const s of match.slots) slotIdCounts.set(s.slotId, (slotIdCounts.get(s.slotId) ?? 0) + 1);
  const duplicateSlotIds = new Set([...slotIdCounts.entries()].filter(([, count]) => count > 1).map(([id]) => id));
  for (const slotId of duplicateSlotIds) {
    blockingIssues.push({ code: "DUPLICATE_FORMATION_SLOT_ID", message: `Slot id ${slotId} appears more than once in this match's formation.`, slotId, blocking: true });
  }
  const distinctSlots = match.slots.filter((s) => !duplicateSlotIds.has(s.slotId));

  const freeFormationSlotIds = distinctSlots.filter((s) => s.roleType === "FREE").map((s) => s.slotId);
  const invalidFormationSlotIds: string[] = [];
  const requiredSlots = distinctSlots
    .map((slot) => ({ slotId: slot.slotId, targetRole: deriveExactTargetRole(slot.roleType, slot.gridX, slot.gridY) }))
    .filter((s): s is { slotId: string; targetRole: CanonicalTacticalPosition } => {
      if (s.targetRole !== null) return true;
      if (freeFormationSlotIds.includes(s.slotId)) return false; // deliberate manual-only, not an error
      invalidFormationSlotIds.push(s.slotId);
      return false;
    });

  for (const slotId of invalidFormationSlotIds) {
    blockingIssues.push({
      code: "INVALID_FORMATION_SLOT_GEOMETRY",
      message: `Slot ${slotId} has a role type/grid-coordinate combination that does not derive a valid canonical position.`,
      slotId,
      blocking: true,
    });
  }

  // PR #867 remediation (E08-R13): this check previously required `match.slots.length > 0`,
  // excluding a totally empty formation (zero slots at all) from `NO_EXACT_FORMATION_CONTEXT` —
  // with zero required slots, zero blocking issues, and zero warnings, such a proposal could
  // reach `VALID_ALTERNATIVE` despite validating nothing. `requiredSlots.length === 0` alone is
  // the only condition that matters: it is already true for an empty formation, an all-`FREE`
  // formation, and a formation composed only of invalid/duplicate slots alike, and `disposition`/
  // `coveredSimultaneously` must treat all of them identically — none is successful coverage.
  if (requiredSlots.length === 0) {
    blockingIssues.push({ code: "NO_EXACT_FORMATION_CONTEXT", message: "This match's formation carries no derivable exact slot geometry — automatic validation cannot proceed.", blocking: true });
  }

  // PR #867 remediation (E08-R11, BLOCKING): a protected assignment occupying a FREE slot was
  // never visited by the per-slot result loop below (it only iterates `requiredSlots`, which
  // excludes FREE by construction) — its eligibility was never actually checked. Validated here,
  // independently of the exact-slot loop, using the exact same `validateProtectedAssignment()`
  // authority with `targetRole: null` so there is exactly one integrity/eligibility
  // implementation, not two. Deliberately excluded from `requiredExactSlotCount`/
  // `coveredSimultaneously`/`unresolvedSlotCount` — a FREE slot was never part of exact coverage.
  const freeSlotProtectedAssignments: SlotValidationResult[] = [];
  for (const assignment of protectedAssignments) {
    if (!freeFormationSlotIds.includes(assignment.slotId)) continue;
    const validation = validateProtectedAssignment(match, assignment, null, participantByRef, duplicateProtectedPlayerRefs);
    blockingIssues.push(...validation.issues);
    freeSlotProtectedAssignments.push({
      slotId: assignment.slotId,
      targetRole: "FREE",
      resolvedPlayerRef: assignment.playerRef,
      tier: validation.tier,
      automaticallyEligible: validation.automaticallyEligible,
      proposedPlayerRef: null,
      protectedAssignment: true,
      protectedAssignmentStatus: validation.status,
    });
  }

  // PR #867 remediation (E08-R8): a slot with conflicting existing-assignment ownership is
  // excluded from automatic matching too — the matcher must never silently "resolve" a slot
  // whose real existing ownership is itself unverified.
  const openRequiredSlots: SafeMatchSlot[] = requiredSlots
    .filter((s) => !protectedAssignments.some((a) => a.slotId === s.slotId))
    .filter((s) => !conflictedSlotIds.has(s.slotId))
    .map((s) => ({ slotId: s.slotId, targetRole: s.targetRole }));

  // PR #867 remediation (E08-R7/E08-R9): never reintroduce a protected player through an
  // unprotected existing assignment, never admit an unverified (unknown-participant) or
  // duplicate-owned existing assignee — only a fully verified unprotected assignee may ever
  // reach the canonical matcher.
  const poolRefs = new Set<string>([
    ...[...eligiblePlayerRefs].filter((ref) => !protectedPlayerRefs.has(ref)),
    ...match.existingAssignments
      .filter(
        (a) =>
          !a.protected &&
          !protectedPlayerRefs.has(a.playerRef) &&
          !ineligibleExistingAssigneeRefs.has(a.playerRef) &&
          !unknownExistingAssignmentPlayerRefs.has(a.playerRef) &&
          !crossCategoryDuplicatePlayerRefs.has(a.playerRef),
      )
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
      const validation = validateProtectedAssignment(match, protectedFor, slot.targetRole, participantByRef, duplicateProtectedPlayerRefs);
      blockingIssues.push(...validation.issues);
      slotResults.push({
        slotId: slot.slotId,
        targetRole: slot.targetRole,
        resolvedPlayerRef: protectedFor.playerRef,
        tier: validation.tier,
        automaticallyEligible: validation.automaticallyEligible,
        proposedPlayerRef: null,
        protectedAssignment: true,
        protectedAssignmentStatus: validation.status,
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
        protectedAssignmentStatus: null,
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
        protectedAssignmentStatus: null,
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

  // PR #867 remediation (E08-R12, MAJOR): structural target validation (above) proves an
  // `ALTERNATIVE_TO` intention NAMES a real, unprotected, unambiguous existing assignment — it
  // does not prove the requested replacement actually happened. Both the proposer and the
  // original target remain ordinary eligible candidates to the matcher below, which is free to
  // leave the original in place (unchanged) or place the proposer in a completely different
  // slot — either way the proposal could otherwise still reach VALID_ALTERNATIVE despite the
  // specific substitution it asked for never occurring. Checked here, once resolution is known,
  // against the real resolved slot the target's assignment occupies (never a slot invented from
  // the proposer's own broad, unsided `roleIntention`).
  for (const intention of survivingIntentions) {
    if (intention.requestedAction !== "ALTERNATIVE_TO") continue;
    const targetAssignments = assignmentsByPlayerRef.get(intention.alternativeToPlayerRef!) ?? [];
    if (targetAssignments.length !== 1) continue; // structurally invalid target — already blocked above
    const targetSlotId = targetAssignments[0]!.slotId;
    const resolvedOccupant = slotResults.find((s) => s.slotId === targetSlotId)?.resolvedPlayerRef ?? null;
    if (resolvedOccupant === intention.playerRef) continue; // fulfilled — the proposer now occupies the target slot

    const proposerName = participantByRef.get(intention.playerRef)?.displayName ?? intention.playerRef;
    const targetRequiredSlot = requiredSlots.find((s) => s.slotId === targetSlotId);
    let reason: string;
    if (!eligiblePlayerRefs.has(intention.playerRef)) {
      reason = `${proposerName} is not eligible for this match.`;
    } else if (!targetRequiredSlot) {
      reason = `Slot ${targetSlotId} is not an automatically resolvable exact slot.`;
    } else if (!classifyExactSuitability(declaredPositionsOf(participantByRef.get(intention.playerRef)!), targetRequiredSlot.targetRole).automaticallyEligible) {
      reason = `${proposerName} does not meet the automatic positional-suitability threshold for the ${targetRequiredSlot.targetRole} slot.`;
    } else if (resolvedOccupant === intention.alternativeToPlayerRef) {
      reason = `${participantByRef.get(intention.alternativeToPlayerRef!)?.displayName ?? intention.alternativeToPlayerRef}'s original assignment at ${targetSlotId} was retained.`;
    } else if (resolvedOccupant !== null) {
      reason = `${participantByRef.get(resolvedOccupant)?.displayName ?? resolvedOccupant} occupies ${targetSlotId} instead.`;
    } else {
      const proposerElsewhere = slotResults.find((s) => s.resolvedPlayerRef === intention.playerRef);
      reason = proposerElsewhere
        ? `${proposerName} was assigned to ${proposerElsewhere.slotId} instead of ${targetSlotId}.`
        : `${targetSlotId} remains unresolved.`;
    }
    blockingIssues.push({
      code: "ALTERNATIVE_TARGET_NOT_REPLACED",
      message: `${proposerName}'s proposed replacement at ${targetSlotId} was not fulfilled: ${reason}`,
      playerRef: intention.playerRef,
      slotId: targetSlotId,
      blocking: true,
    });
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
    invalidFormationSlotIds,
    freeFormationSlotIds,
    freeSlotProtectedAssignments,
  };
}
