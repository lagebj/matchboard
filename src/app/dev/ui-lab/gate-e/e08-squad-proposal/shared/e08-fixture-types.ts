import type { FormationSlotRoleType } from "@/lib/formations/types";
import type { SideInput } from "@/domain/positions/roles";
import type { SuitabilityTier } from "@/domain/positions/matrix";

/**
 * E08 fixture-local structured-squad-proposal contract (Gate E W7, register row E08, XR-P02).
 *
 * This file defines UI-Lab-only, synthetic types. It is NOT the production AI wire contract
 * (`src/lib/ai/contracts.ts`'s `advisorResponseSchema` is an insight contract, not a squad-
 * allocation one — see `docs/ui-lab/gate-e-w7-candidates/SOURCE_RECONCILIATION.md`) and must
 * never be imported by production code. Ephemeral reference shape (`P01`, `M01`, ...) mirrors
 * `EPHEMERAL_REF_PATTERN` in `src/lib/ai/contracts.ts` for a consistent convention, not because
 * this is that contract.
 */

export type PlanningContext = "EVENT" | "LEAGUE";

/** `P01`, `P02`, ... — never a real database id (see `EPHEMERAL_REF_PATTERN`). */
export type PlayerRef = string;
/** `M01`, `M02`, ... */
export type MatchRef = string;

export interface FixtureParticipant {
  ref: PlayerRef;
  displayName: string;
  kind: "PLAYER" | "GUEST_PLAYER";
  primaryPosition: string | null;
  secondaryPosition?: string | null;
  tertiaryPosition?: string | null;
  bestSide?: SideInput;
  /** League only — `Player.coreTeamId`/`nonRotatable` facts `getTargetTeamEligibility` reads. */
  coreTeamRef?: string | null;
  nonRotatable?: boolean;
  /** Event only — fixture-local reproduction of `assertEligibleEventMatchPlayer()`'s decision
   * rule (squad member / approved support helper / neither). See `e08-validation.ts` header. */
  eventMembership?: "SQUAD" | "HELPER" | "NONE";
  /** Match-specific availability fact — the actual gate for "can this participant play at all". */
  availableForMatch: boolean;
  availabilityReason?: string;
}

export interface FixtureFormationSlot {
  slotId: string;
  roleType: FormationSlotRoleType;
  gridX: number;
  gridY: number;
  label: string;
}

export interface FixtureRotationPath {
  fromTeamRef: string;
  toTeamRef: string;
  role: "SUPPORT" | "DEVELOPMENT" | "BACKFILL" | "CONFIDENCE_REBUILD";
  active: boolean;
  cooldownRounds?: number | null;
}

export type AssignmentSource = "MANUAL" | "AUTO" | "LOCKED";

export interface FixtureExistingAssignment {
  slotId: string;
  playerRef: PlayerRef;
  /** A protected assignment may never be silently reassigned by the validator (section 15). */
  protected: boolean;
  source: AssignmentSource;
  /** PR #867 remediation (E08-R1) — meaningful only for a `protected` assignment whose classified
   * tier is `UNSUPPORTED` (ADR-0129): explicit fixture-local evidence that the coach confirmed
   * this placement despite unsupported canonical suitability. Never inferred — its absence means
   * the validator must report a blocking issue rather than invent a confirmation that was never
   * recorded. `DEVELOPMENTAL` tier needs no such confirmation (a neutral manual annotation). */
  positionalOverrideConfirmed?: boolean;
}

export interface FixtureMatchContext {
  matchRef: MatchRef;
  context: PlanningContext;
  label: string;
  teamRef: string;
  teamName: string;
  formationName: string;
  slots: FixtureFormationSlot[];
  /** The full candidate pool this match may draw from — squad + eligible helpers/paths. */
  participants: FixtureParticipant[];
  existingAssignments: FixtureExistingAssignment[];
  editable: boolean;
  editableReason?: string;
  /** League only — real input to `getTargetTeamEligibility`/`canMoveForRole`. */
  rotationPaths?: FixtureRotationPath[];
  targetTeamRef?: string;
  /** League only — another match in the same round a participant is already committed to. */
  sameRoundConflicts?: { playerRef: PlayerRef; conflictingMatchRef: MatchRef }[];
}

/** An unsided or sided source-role-like label the provider attaches to a suggestion. Purely a
 * descriptive rationale — never trusted as the actual target role (section 6: the real target
 * role is always derived from the real formation slot, never from this string). */
export type ProposedRoleIntention = string;

export interface ProposedPlayerIntention {
  /** Untrusted — may name an unknown or duplicate participant. */
  playerRef: PlayerRef;
  roleIntention: ProposedRoleIntention;
  rationale: string;
  evidenceRef?: string;
  uncertainty?: string;
  requestedAction: "INCLUDE" | "ALTERNATIVE_TO";
  /** Present only for `ALTERNATIVE_TO` — the existing assignment this intention proposes to replace. */
  alternativeToPlayerRef?: PlayerRef;
  /** Untrusted authoritative claims a malformed/adversarial payload may carry. Section 12: these
   * must be rejected or ignored by the validator, never trusted as fact. */
  claimedEligible?: boolean;
  claimedExactSlotId?: string;
  claimedReadyToApply?: boolean;
  claimedFormationCoverage?: "complete" | "incomplete";
}

export interface SquadProposalPayload {
  proposalId: string;
  matchRef: MatchRef;
  generatedAtUtc: string;
  /** Must equal the match context's own fingerprint for the proposal to still apply (section 16). */
  inputFingerprint: string;
  sourceClass: "SIMULATED_STRUCTURED_OUTPUT";
  intentions: ProposedPlayerIntention[];
}

export type ProposalDisposition =
  | "VALID_ALTERNATIVE"
  | "INVALID_ALTERNATIVE"
  | "INCOMPLETE_ALTERNATIVE"
  | "UNVERIFIABLE"
  | "STALE";

export interface ValidationIssue {
  code: string;
  message: string;
  playerRef?: PlayerRef;
  slotId?: string;
  blocking: boolean;
}

export interface SlotValidationResult {
  slotId: string;
  targetRole: string;
  resolvedPlayerRef: PlayerRef | null;
  tier: SuitabilityTier | null;
  automaticallyEligible: boolean;
  /** Set only when the resolved player was explicitly named anywhere in the proposal — the
   * "original suggestion vs. resolved outcome" disclosure (section 15) this contract can honestly
   * make. A proposal only carries unsided, broad role intentions (e.g. "W"), never an exact slot
   * id, so there is no reliable way to tell "player X was proposed for THIS specific slot but
   * player Y was assigned instead" without inventing slot-specific precision the proposal itself
   * never claimed (forbidden by section 6). The aggregate signal — `benchedProposedPlayerRefs` /
   * the `PROPOSED_PLAYER_NOT_ASSIGNED` warning — is what actually discloses "this proposed player
   * was not used," at the proposal level rather than a fabricated per-slot comparison. */
  proposedPlayerRef: PlayerRef | null;
  protectedAssignment: boolean;
  /** PR #867 remediation (E08-R1) — `null` when `protectedAssignment` is false. Preservation
   * (never automatically reassigned) is a separate concern from validation (still eligible and
   * positionally consistent): a protected assignment is an existing coach decision, not a source
   * of canonical positional eligibility, and this field is how the validator reports the
   * difference instead of silently treating "preserved" as "valid". */
  protectedAssignmentStatus: ProtectedAssignmentStatus | null;
}

/**
 * PR #867 remediation (E08-R1) — see `SlotValidationResult.protectedAssignmentStatus`.
 * `VALID`: automatically eligible (NATURAL/STRONG/PLAUSIBLE) and passes match eligibility.
 * `MANUAL_OVERRIDE_AUTHORISED`: not automatically eligible, but either a `DEVELOPMENTAL` tier
 * (ADR-0129 neutral manual annotation, no confirmation required) or an `UNSUPPORTED` tier with
 * the fixture's own `positionalOverrideConfirmed: true`.
 * `INVALID`: fails match eligibility, is duplicated across protected slots, or is `UNSUPPORTED`
 * with no confirmed override.
 * `UNVERIFIABLE`: the assignment references an unknown participant.
 */
export type ProtectedAssignmentStatus = "VALID" | "MANUAL_OVERRIDE_AUTHORISED" | "INVALID" | "UNVERIFIABLE";

export interface ProposalValidationOutcome {
  disposition: ProposalDisposition;
  blockingIssues: ValidationIssue[];
  warnings: ValidationIssue[];
  rejectedIntentions: { playerRef: PlayerRef; reason: string }[];
  slotResults: SlotValidationResult[];
  preservedAssignments: FixtureExistingAssignment[];
  unresolvedSlotCount: number;
  requiredExactSlotCount: number;
  coveredSimultaneously: boolean;
  benchedProposedPlayerRefs: PlayerRef[];
  /** PR #867 remediation (E08-R3) — non-`FREE` slots whose `roleType`/grid-coordinate combination
   * does not derive a valid canonical position. Never silently dropped from the result; each one
   * also carries a blocking `INVALID_FORMATION_SLOT_GEOMETRY` issue. */
  invalidFormationSlotIds: string[];
  /** PR #867 remediation (E08-R3) — deliberate manual-only slots (`roleType === "FREE"`), excluded
   * from `requiredExactSlotCount`/exact coverage but never reported as an error. */
  freeFormationSlotIds: string[];
  /** PR #867 remediation (E08-R11) — protected assignments occupying a `FREE` (manual-only)
   * formation slot. Validated for integrity and match eligibility exactly like any other
   * protected assignment (unknown-participant/duplicate/`matchEligibilityFor()` checks), but
   * NEVER exact-positional suitability — `FREE` derives no target role, so there is nothing to
   * classify. `protectedAssignmentStatus` is `MANUAL_OVERRIDE_AUTHORISED` when integrity/
   * eligibility pass (a `FREE` placement is always manual by construction — there is no
   * suitability question to ask, so none is asked), `INVALID`/`UNVERIFIABLE` otherwise.
   * Deliberately excluded from `requiredExactSlotCount`/`coveredSimultaneously`/
   * `unresolvedSlotCount`/`slotResults`, which remain scoped to real exact slots only — see
   * `EXISTING_ASSIGNMENT_PRESERVATION.md`. */
  freeSlotProtectedAssignments: SlotValidationResult[];
}

export type ProviderFailureStatus = "NOT_CONFIGURED" | "UNAVAILABLE" | "TIMEOUT" | "INVALID_OUTPUT" | "STALE";
