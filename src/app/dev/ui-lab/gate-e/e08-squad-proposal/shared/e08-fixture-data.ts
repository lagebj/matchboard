import { createHash } from "node:crypto";
import type {
  FixtureExistingAssignment,
  FixtureFormationSlot,
  FixtureMatchContext,
  FixtureParticipant,
  FixtureRotationPath,
  PlanningContext,
  ProposedPlayerIntention,
  SquadProposalPayload,
} from "./e08-fixture-types";
import { computeFixtureFingerprint } from "./e08-validation";

/**
 * Gate E W7 — E08 synthetic fixture family: `gate-e-w7-e08-structured-squad-proposal` v1.
 *
 * One fictional organisation ("Nordlia IF"), one Event ("Høstcup"), a shared 16-player roster
 * whose declared positions exercise every tier/edge the brief requires (section 16's "Essential
 * position fixtures"), and two base match contexts (League + Event) sharing one 7-a-side
 * formation. All identifiers are ephemeral refs (`P01`, `M01`, ...) — never real database ids.
 */

export const FIXTURE_IDENTITY = {
  fixtureId: "gate-e-w7-e08-structured-squad-proposal",
  fixtureVersion: 1,
  sourceClass: "SYNTHETIC_LABELED" as const,
  fixedDateTimeUtc: "2026-11-30T10:00:00.000Z",
  locale: "en-GB",
  viewerTimeZone: "Europe/Oslo",
};

// Team "refs" double as display names here (no separate name-lookup table needed) — both are
// ephemeral fixture identifiers, never real database ids.
export const TEAM_T1_REF = "Nordlia IF 1"; // the core/first team most non-T2 players belong to
export const TEAM_T2_REF = "Nordlia IF 2"; // this fixture family's target team
export const EVENT_SQUAD_REF = "ES1"; // Høstcup A

// ── Squad ───────────────────────────────────────────────────────────

export const PARTICIPANTS: FixtureParticipant[] = [
  { ref: "P01", displayName: "Ida Fossum", kind: "PLAYER", primaryPosition: "GK", coreTeamRef: TEAM_T2_REF, availableForMatch: true, eventMembership: "SQUAD" },
  { ref: "P02", displayName: "Mina Skjelbred", kind: "PLAYER", primaryPosition: "CB", coreTeamRef: TEAM_T2_REF, availableForMatch: true, eventMembership: "SQUAD" },
  { ref: "P03", displayName: "Tobias Lindgren", kind: "PLAYER", primaryPosition: "RB", bestSide: "RIGHT", coreTeamRef: TEAM_T2_REF, availableForMatch: true, eventMembership: "SQUAD" },
  { ref: "P04", displayName: "Nora Haugen", kind: "PLAYER", primaryPosition: "CM", coreTeamRef: TEAM_T2_REF, availableForMatch: true, eventMembership: "SQUAD" },
  // Unsided winger declaration, best side RIGHT — exercises the side modifier (section 6).
  { ref: "P05", displayName: "Oskar Dahl", kind: "PLAYER", primaryPosition: "W", bestSide: "RIGHT", coreTeamRef: TEAM_T1_REF, availableForMatch: true, eventMembership: "HELPER" },
  { ref: "P06", displayName: "Elise Vangen", kind: "PLAYER", primaryPosition: "LW", coreTeamRef: TEAM_T1_REF, availableForMatch: true, eventMembership: "SQUAD" },
  { ref: "P07", displayName: "Kristian Moe", kind: "PLAYER", primaryPosition: "RW", coreTeamRef: TEAM_T2_REF, availableForMatch: true, eventMembership: "SQUAD" },
  { ref: "P08", displayName: "Amalie Rud", kind: "PLAYER", primaryPosition: "ST", coreTeamRef: TEAM_T2_REF, availableForMatch: true, eventMembership: "SQUAD" },
  // Striker with a secondary winger declaration — a safe emergency winger via the real matrix,
  // never via tactical value or fairness (section 16 "a striker ... can be a stronger emergency
  // winger option than a central midfielder").
  { ref: "P09", displayName: "Sander Bakke", kind: "PLAYER", primaryPosition: "ST", secondaryPosition: "RW", coreTeamRef: TEAM_T1_REF, availableForMatch: true, eventMembership: "HELPER" },
  // CM-only — must never gain automatic winger eligibility through a broad midfield-equivalence
  // shortcut (section 16, section 20 "CM does not gain automatic winger eligibility").
  { ref: "P10", displayName: "Jonas Lie", kind: "PLAYER", primaryPosition: "CM", coreTeamRef: TEAM_T2_REF, availableForMatch: true, eventMembership: "SQUAD" },
  // Unsupported/unknown declared position string.
  { ref: "P11", displayName: "Hedda Strand", kind: "PLAYER", primaryPosition: "LIBERO", coreTeamRef: TEAM_T2_REF, availableForMatch: true, eventMembership: "SQUAD" },
  // Versatile CB/CM — the protected existing-assignment holder in the E08-C fixture.
  { ref: "P12", displayName: "Theodor Berg", kind: "PLAYER", primaryPosition: "CB", secondaryPosition: "CM", coreTeamRef: TEAM_T2_REF, availableForMatch: true, eventMembership: "SQUAD" },
  // Guest player — no declared position; Event-only. Suitability must stay UNSUPPORTED/null,
  // never invented (section 14 "a guest lacks the information needed ... classify as unresolved").
  { ref: "P13", displayName: "Guest — Markus (Lillomarka FK)", kind: "GUEST_PLAYER", primaryPosition: null, availableForMatch: true, eventMembership: "SQUAD" },
  // Unavailable for this match — otherwise a strong RW fit.
  { ref: "P14", displayName: "Frida Eide", kind: "PLAYER", primaryPosition: "RW", coreTeamRef: TEAM_T2_REF, availableForMatch: false, availabilityReason: "Marked unavailable for this match.", eventMembership: "SQUAD" },
  // No valid movement path to the target team/squad — non-rotatable, so even an active
  // SUPPORT/DEVELOPMENT path from their core team never authorizes the move (real rule, see
  // `getTargetTeamEligibility`'s non-rotatable check).
  { ref: "P15", displayName: "Emil Rønning", kind: "PLAYER", primaryPosition: "CM", coreTeamRef: TEAM_T1_REF, nonRotatable: true, availableForMatch: true, eventMembership: "NONE" },
  // Already committed to a sibling League match in the same round.
  { ref: "P16", displayName: "Vilde Nystad", kind: "PLAYER", primaryPosition: "CM", coreTeamRef: TEAM_T2_REF, availableForMatch: true, eventMembership: "SQUAD" },
];

export function participant(ref: string): FixtureParticipant {
  const found = PARTICIPANTS.find((p) => p.ref === ref);
  if (!found) throw new Error(`Unknown fixture participant ${ref}`);
  return found;
}

// ── Formation geometry — 7-a-side, 2 DEF / 1 MID / 3 FWD (GK, RB, CB, CM, LW, CF, RW) ──────

export const FORMATION_NAME = "2-3-1 (7-a-side)";

// `slot-lw`/`slot-rw` sit at gridY 1 ("attacking midfield" depth lane, `DEPTH_LANES[1]` in
// `src/lib/formations/types.ts`), not gridY 0 alongside the striker — a visual-only correction
// (PR #867 follow-up): `LW`/`RW` have a genuine two-cell canonical identity (ADR-0154 §3,
// `src/domain/positions/grid.ts`'s `GRID_TABLE`) and resolve to the identical canonical position
// at either y0 or y1, so this does not change `deriveExactTargetRole`'s output, eligibility, or
// any validation outcome — only where the wide attackers render relative to the lone striker.
export const FORMATION_SLOTS: FixtureFormationSlot[] = [
  { slotId: "slot-gk", roleType: "GOALKEEPER", gridX: 2, gridY: 5, label: "Goalkeeper" },
  { slotId: "slot-rb", roleType: "DEFENDER", gridX: 4, gridY: 4, label: "Right back" },
  { slotId: "slot-cb", roleType: "DEFENDER", gridX: 2, gridY: 4, label: "Centre back" },
  { slotId: "slot-cm", roleType: "MIDFIELDER", gridX: 2, gridY: 2, label: "Centre midfield" },
  { slotId: "slot-lw", roleType: "FORWARD", gridX: 0, gridY: 1, label: "Left wing" },
  { slotId: "slot-st", roleType: "FORWARD", gridX: 2, gridY: 0, label: "Striker" },
  { slotId: "slot-rw", roleType: "FORWARD", gridX: 4, gridY: 1, label: "Right wing" },
];

/** Every slot FREE — derives no exact target role at all (section 6/9's "missing exact formation
 * context" case). Not a contradiction, a genuine absence: a flexible-only formation. */
export const NO_EXACT_CONTEXT_SLOTS: FixtureFormationSlot[] = FORMATION_SLOTS.map((s) => ({ ...s, roleType: "FREE" }));

export const ROTATION_PATHS: FixtureRotationPath[] = [
  { fromTeamRef: TEAM_T1_REF, toTeamRef: TEAM_T2_REF, role: "SUPPORT", active: true },
  { fromTeamRef: TEAM_T1_REF, toTeamRef: TEAM_T2_REF, role: "DEVELOPMENT", active: true },
];

export const PROTECTED_BASE_ASSIGNMENTS: FixtureExistingAssignment[] = [
  { slotId: "slot-gk", playerRef: "P01", protected: true, source: "LOCKED" },
  { slotId: "slot-rb", playerRef: "P03", protected: true, source: "MANUAL" },
];

export const MATCH_REF_LEAGUE = "M01";
export const MATCH_REF_LEAGUE_SIBLING = "M02";
export const MATCH_REF_EVENT = "M03";

export function buildBaseLeagueMatch(): FixtureMatchContext {
  return {
    matchRef: MATCH_REF_LEAGUE,
    context: "LEAGUE",
    label: "Nordlia IF 2 vs Åsveien BK — Round 11",
    teamRef: TEAM_T2_REF,
    teamName: "Nordlia IF 2",
    targetTeamRef: TEAM_T2_REF,
    formationName: FORMATION_NAME,
    slots: FORMATION_SLOTS,
    participants: PARTICIPANTS,
    existingAssignments: PROTECTED_BASE_ASSIGNMENTS,
    editable: true,
    rotationPaths: ROTATION_PATHS,
    sameRoundConflicts: [{ playerRef: "P16", conflictingMatchRef: MATCH_REF_LEAGUE_SIBLING }],
  };
}

export function buildBaseEventMatch(): FixtureMatchContext {
  return {
    matchRef: MATCH_REF_EVENT,
    context: "EVENT",
    label: "Høstcup A vs Lillomarka FK — Semi-final",
    teamRef: EVENT_SQUAD_REF,
    teamName: "Høstcup A",
    formationName: FORMATION_NAME,
    slots: FORMATION_SLOTS,
    participants: PARTICIPANTS,
    existingAssignments: PROTECTED_BASE_ASSIGNMENTS,
    editable: true,
  };
}

export function withMatch(base: FixtureMatchContext, patch: Partial<FixtureMatchContext>): FixtureMatchContext {
  return { ...base, ...patch };
}

export function withParticipantPatch(
  match: FixtureMatchContext,
  ref: string,
  patch: Partial<FixtureParticipant>,
): FixtureMatchContext {
  return {
    ...match,
    participants: match.participants.map((p) => (p.ref === ref ? { ...p, ...patch } : p)),
  };
}

// ── Proposals ────────────────────────────────────────────────────────

function intention(playerRef: string, roleIntention: string, rationale: string, extra?: Partial<ProposedPlayerIntention>): ProposedPlayerIntention {
  return { playerRef, roleIntention, rationale, requestedAction: "INCLUDE", evidenceRef: `fact:declared-position:${playerRef}`, ...extra };
}

export function buildProposal(match: FixtureMatchContext, intentions: ProposedPlayerIntention[], idSuffix: string): SquadProposalPayload {
  return {
    proposalId: `prop-${match.matchRef}-${idSuffix}`,
    matchRef: match.matchRef,
    generatedAtUtc: FIXTURE_IDENTITY.fixedDateTimeUtc,
    inputFingerprint: computeFixtureFingerprint(match),
    sourceClass: "SIMULATED_STRUCTURED_OUTPUT",
    intentions,
  };
}

export function buildValidLeagueProposal(): { match: FixtureMatchContext; proposal: SquadProposalPayload } {
  const match = buildBaseLeagueMatch();
  const proposal = buildProposal(
    match,
    [
      intention("P12", "CB", "Primary centre-back, available and eligible."),
      intention("P04", "CM", "Primary centre midfielder."),
      intention("P06", "W", "Natural left winger."),
      intention("P07", "W", "Natural right winger."),
      intention("P08", "ST", "Primary striker."),
    ],
    "valid",
  );
  return { match, proposal };
}

export function buildValidEventProposal(): { match: FixtureMatchContext; proposal: SquadProposalPayload } {
  const match = buildBaseEventMatch();
  const proposal = buildProposal(
    match,
    [
      intention("P02", "CB", "Primary centre-back, squad member."),
      intention("P04", "CM", "Primary centre midfielder."),
      intention("P06", "W", "Natural left winger."),
      intention("P07", "W", "Natural right winger."),
      intention("P08", "ST", "Primary striker."),
    ],
    "valid",
  );
  return { match, proposal };
}

export type InvalidScenario = {
  id: string;
  title: string;
  context: PlanningContext;
  explanation: string;
  match: FixtureMatchContext;
  proposal: SquadProposalPayload;
};

export const INVALID_SCENARIOS: InvalidScenario[] = (() => {
  const league = buildBaseLeagueMatch();
  const scenarios: InvalidScenario[] = [];

  // 1. Unavailable player.
  scenarios.push({
    id: "unavailable-player",
    title: "Player unavailable for the match",
    context: "LEAGUE",
    explanation: "P14 is a strong right-winger fit, but is marked unavailable for this match — availability blocks the proposal regardless of positional fit.",
    match: league,
    proposal: buildProposal(league, [intention("P12", "CB", "Primary fit."), intention("P04", "CM", "Primary fit."), intention("P06", "W", "Natural fit."), intention("P14", "W", "Proposed right winger."), intention("P08", "ST", "Primary fit.")], "unavailable"),
  });

  // 2. No valid eligibility path.
  scenarios.push({
    id: "no-eligibility-path",
    title: "Player without a valid eligibility path",
    context: "LEAGUE",
    explanation: "P15 has no active rotation path from Nordlia IF 1 to Nordlia IF 2 — proposing them is rejected at match eligibility, independent of positional fit.",
    match: league,
    proposal: buildProposal(league, [intention("P15", "CM", "Proposed centre midfielder."), intention("P06", "W", "Natural fit."), intention("P07", "W", "Natural fit."), intention("P08", "ST", "Primary fit.")], "no-path"),
  });

  // 3. Duplicate player assignment.
  scenarios.push({
    id: "duplicate-assignment",
    title: "Duplicate player assignment",
    context: "LEAGUE",
    explanation: "P08 is proposed for both the striker slot and (duplicated) for centre midfield — the second reference is rejected and the proposal is blocked.",
    match: league,
    proposal: buildProposal(league, [intention("P12", "CB", "Primary fit."), intention("P08", "CM", "Duplicate reference."), intention("P06", "W", "Natural fit."), intention("P07", "W", "Natural fit."), intention("P08", "ST", "Primary fit.")], "duplicate"),
  });

  // 4. Proposed winger below the automatic eligibility threshold.
  scenarios.push({
    id: "below-threshold-winger",
    title: "Proposed winger below the automatic eligibility threshold",
    context: "LEAGUE",
    explanation: "P10 (centre-midfield only, no secondary declaration) is proposed for the right-wing slot. The canonical matrix does not rate a pure centre-midfielder as automatically eligible for a wide role — the slot is left unresolved, never promoted by tactical framing.",
    match: league,
    proposal: buildProposal(league, [intention("P12", "CB", "Primary fit."), intention("P04", "CM", "Primary fit."), intention("P06", "W", "Natural fit."), intention("P10", "W", "Proposed as emergency right winger."), intention("P08", "ST", "Primary fit.")], "below-threshold"),
  });

  // 5. Goalkeeper shortage — remove the protected GK and propose no replacement.
  const noGkLeague = withMatch(league, { existingAssignments: PROTECTED_BASE_ASSIGNMENTS.filter((a) => a.slotId !== "slot-gk") });
  scenarios.push({
    id: "goalkeeper-shortage",
    title: "Goalkeeper shortage",
    context: "LEAGUE",
    explanation: "No goalkeeper-capable player is proposed once the existing goalkeeper assignment is removed — the goalkeeper slot is left unresolved.",
    match: noGkLeague,
    proposal: buildProposal(noGkLeague, [intention("P12", "CB", "Primary fit."), intention("P04", "CM", "Primary fit."), intention("P06", "W", "Natural fit."), intention("P07", "W", "Natural fit."), intention("P08", "ST", "Primary fit.")], "no-gk"),
  });

  // 6. A formation slot with no eligible candidate at all.
  scenarios.push({
    id: "slot-no-candidate",
    title: "Formation slot with no eligible candidate",
    context: "LEAGUE",
    explanation: "The centre-back slot is left unaddressed by the proposal and no existing assignment covers it — it has no automatically eligible candidate and is left unresolved.",
    match: league,
    proposal: buildProposal(league, [intention("P04", "CM", "Primary fit."), intention("P06", "W", "Natural fit."), intention("P07", "W", "Natural fit."), intention("P08", "ST", "Primary fit.")], "no-candidate"),
  });

  // 7. One player counted for two exact slots (same shape as duplicate, different framing:
  // a malformed payload with a claimed exact slot id on two intentions for the same player).
  scenarios.push({
    id: "one-player-two-slots",
    title: "One player claimed for two exact slots",
    context: "LEAGUE",
    explanation: "P07 is proposed for both the right wing and (duplicated, with a claimed exact slot id on each) centre midfield. The claimed slot ids are untrusted and ignored; the duplicate reference itself is what is rejected.",
    match: league,
    proposal: buildProposal(league, [intention("P12", "CB", "Primary fit."), intention("P07", "CM", "First claim.", { claimedExactSlotId: "slot-cm", claimedEligible: true }), intention("P06", "W", "Natural fit."), intention("P07", "W", "Second claim, same player.", { claimedExactSlotId: "slot-rw", claimedEligible: true }), intention("P08", "ST", "Primary fit.")], "two-slots"),
  });

  // 8. Unsupported or unknown player reference.
  scenarios.push({
    id: "unknown-reference",
    title: "Unsupported or unknown player reference",
    context: "LEAGUE",
    explanation: "The proposal references P99, which does not exist in this match's participant pool — the reference is rejected outright, never silently resolved to a similar-looking player.",
    match: league,
    proposal: buildProposal(league, [intention("P12", "CB", "Primary fit."), intention("P04", "CM", "Primary fit."), intention("P06", "W", "Natural fit."), intention("P99", "W", "Unknown reference."), intention("P08", "ST", "Primary fit.")], "unknown-ref"),
  });

  // 9. Missing/contradictory exact formation context.
  const noContextLeague = withMatch(league, { slots: NO_EXACT_CONTEXT_SLOTS, existingAssignments: [] });
  scenarios.push({
    id: "no-formation-context",
    title: "Missing exact formation context",
    context: "LEAGUE",
    explanation: "Every slot in this match's formation is FREE — no exact target role can be derived for any of them, so automatic validation cannot proceed for any proposed player.",
    match: noContextLeague,
    proposal: buildProposal(noContextLeague, [intention("P12", "CB", "Primary fit."), intention("P04", "CM", "Primary fit.")], "no-context"),
  });

  // 10. Alternative that violates an existing protected assignment.
  scenarios.push({
    id: "protected-violation",
    title: "Alternative violates a protected assignment",
    context: "LEAGUE",
    explanation: "P07 is proposed as an alternative to P01, the protected goalkeeper assignment — a protected assignment can never be silently replaced by a proposal.",
    match: league,
    proposal: buildProposal(league, [intention("P07", "GK", "Proposed alternative goalkeeper.", { requestedAction: "ALTERNATIVE_TO", alternativeToPlayerRef: "P01" }), intention("P12", "CB", "Primary fit."), intention("P04", "CM", "Primary fit."), intention("P06", "W", "Natural fit."), intention("P08", "ST", "Primary fit.")], "protected-violation"),
  });

  return scenarios;
})();

// ── E08-C: existing squads ───────────────────────────────────────────

export function buildExistingSquadScenario(context: PlanningContext): {
  match: FixtureMatchContext;
  additionProposal: SquadProposalPayload;
  rejectedAlternativeProposal: SquadProposalPayload;
} {
  const base = context === "LEAGUE" ? buildBaseLeagueMatch() : buildBaseEventMatch();
  // A fuller existing plan: GK/RB protected (as base), plus CB/CM already manually assigned
  // (not protected — an ordinary coach decision the proposal may still improve on), leaving
  // left wing, striker, and right wing open.
  const match = withMatch(base, {
    existingAssignments: [
      ...PROTECTED_BASE_ASSIGNMENTS,
      { slotId: "slot-cb", playerRef: "P12", protected: true, source: "MANUAL" },
      { slotId: "slot-cm", playerRef: "P04", protected: false, source: "AUTO" },
    ],
  });

  const additionProposal = buildProposal(
    match,
    [intention("P06", "W", "Fills the open left-wing slot."), intention("P07", "W", "Fills the open right-wing slot."), intention("P08", "ST", "Fills the open striker slot.")],
    "addition",
  );

  const rejectedAlternativeProposal = buildProposal(
    match,
    [
      intention("P11", "CB", "Proposed alternative to the protected centre-back.", { requestedAction: "ALTERNATIVE_TO", alternativeToPlayerRef: "P12" }),
      intention("P06", "W", "Fills the open left-wing slot."),
      intention("P07", "W", "Fills the open right-wing slot."),
      intention("P08", "ST", "Fills the open striker slot."),
    ],
    "rejected-alt",
  );

  return { match, additionProposal, rejectedAlternativeProposal };
}

// ── E08-D: provider failure ──────────────────────────────────────────

export function buildProviderFailureMatch(context: PlanningContext): FixtureMatchContext {
  return context === "LEAGUE" ? buildBaseLeagueMatch() : buildBaseEventMatch();
}

// ── Fixture integrity ─────────────────────────────────────────────────

/** Strips a proposal's own `inputFingerprint` before hashing — PR #867 remediation (E08-R6): the
 * fingerprint is a DERIVED value (computed from a match by `computeFixtureFingerprint()`), never
 * a raw source fact, so including it would make `fixtureSha256` partly depend on its own
 * validator's output rather than purely on synthetic source data (the circularity section 16
 * explicitly forbids). Every other field on a proposal — `intentions` above all — is a genuine
 * authored source record and stays. */
function sourceFactsOf(proposalPayload: SquadProposalPayload): Omit<SquadProposalPayload, "inputFingerprint"> {
  const { inputFingerprint: _inputFingerprint, ...sourceFacts } = proposalPayload;
  return sourceFacts;
}

const validLeagueForHash = buildValidLeagueProposal();
const validEventForHash = buildValidEventProposal();
const existingSquadLeagueForHash = buildExistingSquadScenario("LEAGUE");
const existingSquadEventForHash = buildExistingSquadScenario("EVENT");

/**
 * Every raw source record that materially affects a candidate outcome (section 16) — changing
 * any of these must change `fixtureSha256`. Recomputed independently in `e08-fixture-data.test.ts`
 * from copies this module did not itself build (PR #867 remediation (E08-R6) — the previous
 * version here hashed only `INVALID_SCENARIOS.map((s) => s.id)`, i.e. the ten scenario labels, not
 * their actual match/proposal content — a scenario's facts could change completely without
 * changing `fixtureSha256` at all, which is the opposite of provenance. Every scenario's full
 * match and proposal source data (proposal content minus its own derived fingerprint, per
 * `sourceFactsOf` above) is included now, alongside the valid-proposal and existing-squad
 * fixtures that were previously absent entirely. */
export const rawRecordsForHash = {
  FIXTURE_IDENTITY,
  PARTICIPANTS,
  FORMATION_SLOTS,
  NO_EXACT_CONTEXT_SLOTS,
  ROTATION_PATHS,
  PROTECTED_BASE_ASSIGNMENTS,
  validLeagueProposal: sourceFactsOf(validLeagueForHash.proposal),
  validEventProposal: sourceFactsOf(validEventForHash.proposal),
  invalidScenarios: INVALID_SCENARIOS.map((s) => ({ id: s.id, context: s.context, match: s.match, proposal: sourceFactsOf(s.proposal) })),
  existingSquadLeagueMatch: existingSquadLeagueForHash.match,
  existingSquadLeagueAdditionProposal: sourceFactsOf(existingSquadLeagueForHash.additionProposal),
  existingSquadLeagueRejectedProposal: sourceFactsOf(existingSquadLeagueForHash.rejectedAlternativeProposal),
  existingSquadEventMatch: existingSquadEventForHash.match,
  existingSquadEventAdditionProposal: sourceFactsOf(existingSquadEventForHash.additionProposal),
  existingSquadEventRejectedProposal: sourceFactsOf(existingSquadEventForHash.rejectedAlternativeProposal),
};

export const fixtureSha256 = createHash("sha256").update(JSON.stringify(rawRecordsForHash)).digest("hex");
