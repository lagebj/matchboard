import { describe, expect, it } from "vitest";
import { classifyExactSuitability } from "@/domain/positions/suitability";
import { computeFixtureFingerprint, validateSquadProposal } from "../shared/e08-validation";
import {
  INVALID_SCENARIOS,
  MATCH_REF_LEAGUE,
  TEAM_T1_REF,
  buildBaseEventMatch,
  buildBaseLeagueMatch,
  buildExistingSquadScenario,
  buildValidEventProposal,
  buildValidLeagueProposal,
  participant,
  withMatch,
  withParticipantPatch,
} from "../shared/e08-fixture-data";
import type { FixtureMatchContext, FixtureParticipant, SquadProposalPayload } from "../shared/e08-fixture-types";

/** Minimal, deterministic, always-current proposal for tests that only care about the
 * existing-assignment graph itself, not any particular set of proposed intentions. */
function emptyProposal(match: FixtureMatchContext, idSuffix: string): SquadProposalPayload {
  return {
    proposalId: `prop-${idSuffix}`,
    matchRef: match.matchRef,
    generatedAtUtc: "2026-11-30T10:00:00.000Z",
    inputFingerprint: computeFixtureFingerprint(match),
    sourceClass: "SIMULATED_STRUCTURED_OUTPUT",
    intentions: [],
  };
}

describe("Gate E W7 (E08) — structured squad proposal validator", () => {
  it("accepts a fully eligible, fully covered League proposal as VALID_ALTERNATIVE", () => {
    const { match, proposal } = buildValidLeagueProposal();
    const outcome = validateSquadProposal(match, proposal);
    expect(outcome.disposition).toBe("VALID_ALTERNATIVE");
    expect(outcome.blockingIssues).toHaveLength(0);
    expect(outcome.warnings).toHaveLength(0);
    expect(outcome.unresolvedSlotCount).toBe(0);
    expect(outcome.coveredSimultaneously).toBe(true);
    expect(outcome.requiredExactSlotCount).toBe(7);
    // Both protected assignments are preserved untouched.
    expect(outcome.preservedAssignments.map((a) => a.playerRef).sort()).toEqual(["P01", "P03"]);
  });

  it("accepts a fully eligible Event-context proposal as VALID_ALTERNATIVE", () => {
    const { match, proposal } = buildValidEventProposal();
    const outcome = validateSquadProposal(match, proposal);
    expect(outcome.disposition).toBe("VALID_ALTERNATIVE");
    expect(outcome.blockingIssues).toHaveLength(0);
  });

  it("ignores untrusted provider claims entirely (claimedEligible/claimedReadyToApply never change the outcome)", () => {
    const { match, proposal } = buildValidLeagueProposal();
    const tampered = {
      ...proposal,
      intentions: proposal.intentions.map((i) => ({ ...i, claimedEligible: true, claimedReadyToApply: true, claimedFormationCoverage: "complete" as const })),
    };
    const outcome = validateSquadProposal(match, proposal);
    const tamperedOutcome = validateSquadProposal(match, tampered);
    expect(tamperedOutcome.disposition).toBe(outcome.disposition);
    expect(tamperedOutcome.slotResults).toEqual(outcome.slotResults);
  });

  it("rejects a proposal targeting a different match entirely as UNVERIFIABLE", () => {
    const { match, proposal } = buildValidLeagueProposal();
    const outcome = validateSquadProposal(match, { ...proposal, matchRef: "M99" });
    expect(outcome.disposition).toBe("UNVERIFIABLE");
    expect(outcome.blockingIssues[0]?.code).toBe("MATCH_CONTEXT_MISMATCH");
  });

  it("flags a stale input fingerprint even though the proposal would otherwise be valid", () => {
    const { match, proposal } = buildValidLeagueProposal();
    const outcome = validateSquadProposal(match, { ...proposal, inputFingerprint: "v1:stale000" });
    expect(outcome.disposition).toBe("STALE");
  });

  it("recomputes the fixture fingerprint independently and detects a real material change", () => {
    const match = buildBaseLeagueMatch();
    const original = computeFixtureFingerprint(match);
    const changed = withParticipantPatch(match, "P08", { availableForMatch: false });
    expect(computeFixtureFingerprint(changed)).not.toBe(original);
  });

  it("blocks automatic validation entirely when the planning boundary is closed", () => {
    const { match, proposal } = buildValidLeagueProposal();
    const closed = withMatch(match, { editable: false, editableReason: "Scheduled kickoff has passed." });
    const closedProposal = { ...proposal, inputFingerprint: computeFixtureFingerprint(closed) };
    const outcome = validateSquadProposal(closed, closedProposal);
    expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
    expect(outcome.blockingIssues.some((i) => i.code === "PLANNING_BOUNDARY_CLOSED")).toBe(true);
  });

  it("never fills two slots with the same player (matcher-level 1:1 guarantee)", () => {
    const { match, proposal } = buildValidLeagueProposal();
    const outcome = validateSquadProposal(match, proposal);
    const resolvedRefs = outcome.slotResults.map((s) => s.resolvedPlayerRef).filter((r): r is string => r !== null);
    expect(new Set(resolvedRefs).size).toBe(resolvedRefs.length);
  });

  it("CM-only suitability never becomes automatic winger eligibility (no broad-role equivalence shortcut)", () => {
    const match = buildBaseLeagueMatch();
    const proposal = {
      proposalId: "prop-test-cm-winger",
      matchRef: MATCH_REF_LEAGUE,
      generatedAtUtc: "2026-11-30T10:00:00.000Z",
      inputFingerprint: computeFixtureFingerprint(match),
      sourceClass: "SIMULATED_STRUCTURED_OUTPUT" as const,
      intentions: [
        { playerRef: "P12", roleIntention: "CB", rationale: "Primary fit.", requestedAction: "INCLUDE" as const },
        { playerRef: "P04", roleIntention: "CM", rationale: "Primary fit.", requestedAction: "INCLUDE" as const },
        { playerRef: "P10", roleIntention: "W", rationale: "Proposed emergency winger.", requestedAction: "INCLUDE" as const },
        { playerRef: "P08", roleIntention: "ST", rationale: "Primary fit.", requestedAction: "INCLUDE" as const },
      ],
    };
    const outcome = validateSquadProposal(match, proposal);
    const rwSlot = outcome.slotResults.find((s) => s.targetRole === "RW");
    expect(rwSlot?.automaticallyEligible).toBe(false);
    expect(rwSlot?.resolvedPlayerRef).toBeNull();
    expect(outcome.blockingIssues.some((i) => i.code === "NO_ELIGIBLE_CANDIDATE_FOR_SLOT" && i.slotId === "slot-rw")).toBe(true);
  });

  it("an unsupported/unknown declared position never becomes automatically eligible for any exact slot", () => {
    const match = buildBaseLeagueMatch();
    const libero = match.participants.find((p) => p.ref === "P11")!;
    expect(libero.primaryPosition).toBe("LIBERO");
    for (const target of ["GK", "CB", "CM", "LW", "RW", "ST"] as const) {
      const outcome = validateSquadProposal(
        match,
        {
          proposalId: "prop-test-unsupported",
          matchRef: MATCH_REF_LEAGUE,
          generatedAtUtc: "2026-11-30T10:00:00.000Z",
          inputFingerprint: computeFixtureFingerprint(match),
          sourceClass: "SIMULATED_STRUCTURED_OUTPUT" as const,
          intentions: [{ playerRef: "P11", roleIntention: target, rationale: "Testing unsupported position.", requestedAction: "INCLUDE" }],
        },
      );
      const slot = outcome.slotResults.find((s) => s.resolvedPlayerRef === "P11");
      expect(slot).toBeUndefined();
    }
  });

  it("an unsided winger with a known side preference (P05, bestSide RIGHT) is evaluated against the actual requested exact side, not a side-less aggregate score", () => {
    const p05 = participant("P05");
    const rw = classifyExactSuitability({ primaryPosition: p05.primaryPosition, bestSide: p05.bestSide }, "RW");
    const lw = classifyExactSuitability({ primaryPosition: p05.primaryPosition, bestSide: p05.bestSide }, "LW");
    expect(rw.automaticallyEligible).toBe(true);
    expect(rw.score).toBeGreaterThan(lw.score);

    const match = buildBaseLeagueMatch();
    const proposal = {
      proposalId: "prop-test-p05-side",
      matchRef: MATCH_REF_LEAGUE,
      generatedAtUtc: "2026-11-30T10:00:00.000Z",
      inputFingerprint: computeFixtureFingerprint(match),
      sourceClass: "SIMULATED_STRUCTURED_OUTPUT" as const,
      intentions: [{ playerRef: "P05", roleIntention: "W", rationale: "Unsided winger, best side right.", requestedAction: "INCLUDE" as const }],
    };
    const outcome = validateSquadProposal(match, proposal);
    const rwSlot = outcome.slotResults.find((s) => s.targetRole === "RW");
    expect(rwSlot?.resolvedPlayerRef).toBe("P05");
    expect(rwSlot?.automaticallyEligible).toBe(true);
  });

  it("a striker with a secondary winger declaration (P09) is a safe emergency winger option where a pure centre-midfielder (P10) is not", () => {
    const p09 = participant("P09");
    const p10 = participant("P10");
    const p09Rw = classifyExactSuitability({ primaryPosition: p09.primaryPosition, secondaryPosition: p09.secondaryPosition }, "RW");
    const p10Rw = classifyExactSuitability({ primaryPosition: p10.primaryPosition }, "RW");
    expect(p09Rw.automaticallyEligible).toBe(true);
    expect(p10Rw.automaticallyEligible).toBe(false);
    expect(p09Rw.score).toBeGreaterThan(p10Rw.score);
  });

  it("a guest player with no declared position (P13) is never automatically eligible for any exact slot — unresolved, never invented", () => {
    const p13 = participant("P13");
    expect(p13.primaryPosition).toBeNull();
    for (const target of ["GK", "CB", "CM", "LW", "RW", "ST"] as const) {
      const classification = classifyExactSuitability({ primaryPosition: p13.primaryPosition }, target);
      expect(classification.score).toBe(0);
      expect(classification.automaticallyEligible).toBe(false);
    }
  });

  it("an eligible proposed player can remain unassigned when simultaneous coverage already requires the slot elsewhere (INCOMPLETE_ALTERNATIVE)", () => {
    const { match, proposal } = buildValidLeagueProposal();
    const withRedundantIntention = {
      ...proposal,
      intentions: [...proposal.intentions, { playerRef: "P10", roleIntention: "CM", rationale: "Also centre midfield capable.", requestedAction: "INCLUDE" as const }],
    };
    const outcome = validateSquadProposal(match, withRedundantIntention);
    expect(outcome.blockingIssues).toHaveLength(0);
    expect(outcome.unresolvedSlotCount).toBe(0);
    expect(outcome.disposition).toBe("INCOMPLETE_ALTERNATIVE");
    expect(outcome.benchedProposedPlayerRefs).toHaveLength(1);
    expect(outcome.warnings.some((w) => w.code === "PROPOSED_PLAYER_NOT_ASSIGNED")).toBe(true);
  });

  describe("invalid alternative scenarios (section 9 — all ten)", () => {
    for (const scenario of INVALID_SCENARIOS) {
      it(`${scenario.id}: ${scenario.title}`, () => {
        const outcome = validateSquadProposal(scenario.match, scenario.proposal);
        expect(outcome.disposition).not.toBe("VALID_ALTERNATIVE");
        expect(outcome.blockingIssues.length).toBeGreaterThan(0);
      });
    }

    it("covers exactly the required invalid-case codes", () => {
      // PR #867 remediation (E08-R2): UNKNOWN_PLAYER_REFERENCE is new — the "unknown-reference"
      // scenario previously only produced a `rejectedIntentions` entry with no blocking issue at
      // all (the bug this finding fixed), so this set grew from six codes to seven.
      const allCodes = new Set(INVALID_SCENARIOS.flatMap((s) => validateSquadProposal(s.match, s.proposal).blockingIssues.map((i) => i.code)));
      expect(allCodes).toEqual(
        new Set([
          "UNAVAILABLE_PLAYER",
          "NOT_ELIGIBLE_FOR_MATCH",
          "DUPLICATE_PROPOSED_PLAYER",
          "NO_ELIGIBLE_CANDIDATE_FOR_SLOT",
          "NO_EXACT_FORMATION_CONTEXT",
          "PROTECTED_ASSIGNMENT_VIOLATION",
          "UNKNOWN_PLAYER_REFERENCE",
        ]),
      );
    });

    it("an unknown player reference is rejected with a blocking issue, never silently resolved", () => {
      const scenario = INVALID_SCENARIOS.find((s) => s.id === "unknown-reference")!;
      const outcome = validateSquadProposal(scenario.match, scenario.proposal);
      expect(outcome.rejectedIntentions.some((r) => r.playerRef === "P99")).toBe(true);
      expect(outcome.slotResults.some((s) => s.resolvedPlayerRef === "P99")).toBe(false);
      // PR #867 remediation (E08-R2): previously this scenario's other six slots could still be
      // fully covered, with no blocking issue at all for the rejected P99 reference.
      expect(outcome.blockingIssues.some((i) => i.code === "UNKNOWN_PLAYER_REFERENCE" && i.playerRef === "P99")).toBe(true);
      expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
    });

    it("the protected-violation scenario never reassigns the protected goalkeeper", () => {
      const scenario = INVALID_SCENARIOS.find((s) => s.id === "protected-violation")!;
      const outcome = validateSquadProposal(scenario.match, scenario.proposal);
      const gkSlot = outcome.slotResults.find((s) => s.slotId === "slot-gk");
      expect(gkSlot?.resolvedPlayerRef).toBe("P01");
      expect(gkSlot?.protectedAssignment).toBe(true);
    });
  });

  describe("existing squads", () => {
    it("BLOCKING fix: an unprotected existing assignee who has since become unavailable is rejected, never silently kept as automatically eligible", () => {
      const { match, additionProposal } = buildExistingSquadScenario("LEAGUE");
      // P04 holds the unprotected slot-cm assignment and is NOT named anywhere in this proposal —
      // this reproduces the independent-review finding exactly: a pre-existing, unprotected
      // assignee's eligibility was never re-checked before this fix.
      const changedMatch = withParticipantPatch(match, "P04", { availableForMatch: false });
      const staleProposal = { ...additionProposal, inputFingerprint: computeFixtureFingerprint(changedMatch) };
      const outcome = validateSquadProposal(changedMatch, staleProposal);
      expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
      expect(outcome.blockingIssues.some((i) => i.code === "EXISTING_ASSIGNMENT_NO_LONGER_ELIGIBLE" && i.playerRef === "P04")).toBe(true);
      const cmSlot = outcome.slotResults.find((s) => s.slotId === "slot-cm");
      expect(cmSlot?.resolvedPlayerRef).not.toBe("P04");
    });

    it("preserves every protected assignment and only fills the genuinely open slots (League)", () => {
      const { match, additionProposal } = buildExistingSquadScenario("LEAGUE");
      const outcome = validateSquadProposal(match, additionProposal);
      expect(outcome.disposition).toBe("VALID_ALTERNATIVE");
      const protectedResults = outcome.slotResults.filter((s) => s.protectedAssignment);
      expect(protectedResults.map((s) => s.resolvedPlayerRef).sort()).toEqual(["P01", "P12", "P03"].sort());
      // PR #867 remediation (E08-R1): preservation and validation are separate — every protected
      // assignment here is ALSO genuinely valid, not merely preserved-and-unchecked.
      expect(protectedResults.every((s) => s.protectedAssignmentStatus === "VALID")).toBe(true);
    });

    it("rejects an alternative that targets a protected assignment, in both contexts", () => {
      for (const context of ["LEAGUE", "EVENT"] as const) {
        const { match, rejectedAlternativeProposal } = buildExistingSquadScenario(context);
        const outcome = validateSquadProposal(match, rejectedAlternativeProposal);
        expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
        expect(outcome.blockingIssues.some((i) => i.code === "PROTECTED_ASSIGNMENT_VIOLATION")).toBe(true);
        const cbSlot = outcome.slotResults.find((s) => s.slotId === "slot-cb");
        expect(cbSlot?.resolvedPlayerRef).toBe("P12");
      }
    });
  });

  it("Event and League produce different eligibility outcomes for the same player (P15)", () => {
    const league = buildBaseLeagueMatch();
    const event = buildBaseEventMatch();
    const base = { generatedAtUtc: "2026-11-30T10:00:00.000Z", sourceClass: "SIMULATED_STRUCTURED_OUTPUT" as const };
    const leagueOutcome = validateSquadProposal(league, {
      ...base,
      proposalId: "p15-league",
      matchRef: league.matchRef,
      inputFingerprint: computeFixtureFingerprint(league),
      intentions: [{ playerRef: "P15", roleIntention: "CM", rationale: "test", requestedAction: "INCLUDE" }],
    });
    const eventOutcome = validateSquadProposal(event, {
      ...base,
      proposalId: "p15-event",
      matchRef: event.matchRef,
      inputFingerprint: computeFixtureFingerprint(event),
      intentions: [{ playerRef: "P15", roleIntention: "CM", rationale: "test", requestedAction: "INCLUDE" }],
    });
    // Both reject P15, but for their own context-specific reason — proving the two eligibility
    // paths are genuinely independent, not one shared stand-in.
    expect(leagueOutcome.blockingIssues.some((i) => i.code === "NOT_ELIGIBLE_FOR_MATCH" && i.message.includes("non-rotatable"))).toBe(true);
    expect(eventOutcome.blockingIssues.some((i) => i.code === "NOT_ELIGIBLE_FOR_MATCH" && i.message.includes("support helper"))).toBe(true);
  });

  it("a same-round-conflicted League player is rejected even when positionally perfect", () => {
    const match = buildBaseLeagueMatch();
    const outcome = validateSquadProposal(match, {
      proposalId: "p16-conflict",
      matchRef: match.matchRef,
      generatedAtUtc: "2026-11-30T10:00:00.000Z",
      inputFingerprint: computeFixtureFingerprint(match),
      sourceClass: "SIMULATED_STRUCTURED_OUTPUT",
      intentions: [{ playerRef: "P16", roleIntention: "CM", rationale: "test", requestedAction: "INCLUDE" }],
    });
    expect(outcome.blockingIssues.some((i) => i.code === "SAME_ROUND_CONFLICT")).toBe(true);
  });

  // ───────────────────────────────────────────────────────────────────
  // PR #867 remediation — E08-R1 through E08-R6 (independent source review).
  // Essential invariant: VALID_ALTERNATIVE must never coexist with an unverified or invalid
  // required match condition, structural requirement, or exact-slot validation.
  // ───────────────────────────────────────────────────────────────────

  describe("E08-R1: protected assignments are validated, not merely preserved", () => {
    it("R1.1: a valid protected goalkeeper is reported VALID, not merely preserved", () => {
      const { match, proposal } = buildValidLeagueProposal();
      const outcome = validateSquadProposal(match, proposal);
      const gkSlot = outcome.slotResults.find((s) => s.slotId === "slot-gk");
      expect(gkSlot?.protectedAssignmentStatus).toBe("VALID");
      expect(gkSlot?.automaticallyEligible).toBe(true);
    });

    it("R1.2 (repro A): an unavailable protected goalkeeper blocks the proposal instead of remaining silently valid", () => {
      const { match, proposal } = buildValidLeagueProposal();
      const changedMatch = withParticipantPatch(match, "P01", { availableForMatch: false });
      const restaledProposal = { ...proposal, inputFingerprint: computeFixtureFingerprint(changedMatch) };
      const outcome = validateSquadProposal(changedMatch, restaledProposal);
      expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
      const gkSlot = outcome.slotResults.find((s) => s.slotId === "slot-gk");
      expect(gkSlot?.resolvedPlayerRef).toBe("P01"); // still shown — preservation, not deletion
      expect(gkSlot?.protectedAssignmentStatus).toBe("INVALID");
      expect(outcome.blockingIssues.some((i) => i.code === "PROTECTED_ASSIGNMENT_INELIGIBLE" && i.playerRef === "P01")).toBe(true);
    });

    it("R1.3 (repro B): a protected goalkeeper whose declared position no longer fits the slot is never falsely automatically eligible", () => {
      const { match, proposal } = buildValidLeagueProposal();
      const changedMatch = withParticipantPatch(match, "P01", { primaryPosition: "CM", secondaryPosition: null });
      const restaledProposal = { ...proposal, inputFingerprint: computeFixtureFingerprint(changedMatch) };
      const outcome = validateSquadProposal(changedMatch, restaledProposal);
      const classification = classifyExactSuitability({ primaryPosition: "CM" }, "GK");
      expect(classification.automaticallyEligible).toBe(false);
      const gkSlot = outcome.slotResults.find((s) => s.slotId === "slot-gk");
      expect(gkSlot?.automaticallyEligible).toBe(false);
      expect(gkSlot?.protectedAssignmentStatus).not.toBe("VALID");
      // DEVELOPMENTAL is a legitimate manual placement (ADR-0129) and would not block; anything
      // below that (UNSUPPORTED, no declared fit) must block without a confirmed override.
      if (classification.tier !== "DEVELOPMENTAL") {
        expect(gkSlot?.protectedAssignmentStatus).toBe("INVALID");
        expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
      }
    });

    it("R1.4 (repro C precursor): a protected League player who loses their eligibility path blocks the proposal", () => {
      const { match, proposal } = buildValidLeagueProposal();
      const changedMatch = withParticipantPatch(match, "P03", { coreTeamRef: TEAM_T1_REF, nonRotatable: true });
      const restaledProposal = { ...proposal, inputFingerprint: computeFixtureFingerprint(changedMatch) };
      const outcome = validateSquadProposal(changedMatch, restaledProposal);
      expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
      expect(outcome.blockingIssues.some((i) => i.code === "PROTECTED_ASSIGNMENT_INELIGIBLE" && i.playerRef === "P03")).toBe(true);
    });

    it("R1.5: a protected Event participant with no recognised membership blocks the proposal", () => {
      const { match, proposal } = buildValidEventProposal();
      const changedMatch = withParticipantPatch(match, "P01", { eventMembership: "NONE" });
      const restaledProposal = { ...proposal, inputFingerprint: computeFixtureFingerprint(changedMatch) };
      const outcome = validateSquadProposal(changedMatch, restaledProposal);
      expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
      expect(outcome.blockingIssues.some((i) => i.code === "PROTECTED_ASSIGNMENT_INELIGIBLE" && i.playerRef === "P01")).toBe(true);
    });

    it("R1.6: a protected assignment naming an unknown player is reported, never silently displayed as eligible", () => {
      const { match, proposal } = buildValidLeagueProposal();
      const changedMatch = withMatch(match, {
        existingAssignments: match.existingAssignments.map((a) => (a.slotId === "slot-gk" ? { ...a, playerRef: "P999" } : a)),
      });
      const restaledProposal = { ...proposal, inputFingerprint: computeFixtureFingerprint(changedMatch) };
      const outcome = validateSquadProposal(changedMatch, restaledProposal);
      expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
      expect(outcome.blockingIssues.some((i) => i.code === "UNKNOWN_PROTECTED_PLAYER" && i.playerRef === "P999")).toBe(true);
      const gkSlot = outcome.slotResults.find((s) => s.slotId === "slot-gk");
      expect(gkSlot?.protectedAssignmentStatus).toBe("UNVERIFIABLE");
    });

    it("R1.7 (repro C): one player protected-assigned to two exact slots is detected, not silently accepted — both remain visible", () => {
      const { match, proposal } = buildValidLeagueProposal();
      const changedMatch = withMatch(match, {
        existingAssignments: [...match.existingAssignments, { slotId: "slot-cb", playerRef: "P01", protected: true, source: "MANUAL" as const }],
      });
      const restaledProposal = { ...proposal, inputFingerprint: computeFixtureFingerprint(changedMatch) };
      const outcome = validateSquadProposal(changedMatch, restaledProposal);
      expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
      expect(outcome.blockingIssues.filter((i) => i.code === "DUPLICATE_PROTECTED_ASSIGNMENT").length).toBeGreaterThanOrEqual(1);
      expect(outcome.preservedAssignments.filter((a) => a.playerRef === "P01").length).toBe(2);
    });

    it("R1.8: an UNSUPPORTED protected assignment with no confirmed override is reported invalid, not automatically eligible", () => {
      const { match, proposal } = buildValidLeagueProposal();
      const changedMatch = withParticipantPatch(match, "P03", { primaryPosition: "GK", secondaryPosition: null, bestSide: undefined });
      const restaledProposal = { ...proposal, inputFingerprint: computeFixtureFingerprint(changedMatch) };
      const outcome = validateSquadProposal(changedMatch, restaledProposal);
      const rbSlot = outcome.slotResults.find((s) => s.slotId === "slot-rb");
      expect(rbSlot?.automaticallyEligible).toBe(false);
      const classification = classifyExactSuitability({ primaryPosition: "GK" }, "RB");
      if (classification.tier !== "DEVELOPMENTAL") {
        expect(rbSlot?.protectedAssignmentStatus).toBe("INVALID");
        expect(outcome.blockingIssues.some((i) => i.code === "PROTECTED_ASSIGNMENT_UNSUPPORTED_POSITION" && i.playerRef === "P03")).toBe(true);
        expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
      }
    });

    it("R1.9: a fixture-confirmed manual override authorises an otherwise-UNSUPPORTED protected assignment", () => {
      const { match, proposal } = buildValidLeagueProposal();
      const withUnsupportedPosition = withParticipantPatch(match, "P03", { primaryPosition: "GK", secondaryPosition: null, bestSide: undefined });
      const classification = classifyExactSuitability({ primaryPosition: "GK" }, "RB");
      if (classification.tier === "DEVELOPMENTAL") return; // this scenario only tests the UNSUPPORTED path
      const withConfirmedOverride = withMatch(withUnsupportedPosition, {
        existingAssignments: withUnsupportedPosition.existingAssignments.map((a) => (a.slotId === "slot-rb" ? { ...a, positionalOverrideConfirmed: true } : a)),
      });
      const restaledProposal = { ...proposal, inputFingerprint: computeFixtureFingerprint(withConfirmedOverride) };
      const outcome = validateSquadProposal(withConfirmedOverride, restaledProposal);
      const rbSlot = outcome.slotResults.find((s) => s.slotId === "slot-rb");
      expect(rbSlot?.protectedAssignmentStatus).toBe("MANUAL_OVERRIDE_AUTHORISED");
      expect(outcome.blockingIssues.some((i) => i.code === "PROTECTED_ASSIGNMENT_UNSUPPORTED_POSITION")).toBe(false);
    });
  });

  describe("E08-R2: structurally rejected entries prevent VALID_ALTERNATIVE", () => {
    it("R2.1: a fully valid, untouched proposal remains VALID_ALTERNATIVE (baseline)", () => {
      const { match, proposal } = buildValidLeagueProposal();
      expect(validateSquadProposal(match, proposal).disposition).toBe("VALID_ALTERNATIVE");
    });

    it("R2.2: an otherwise-complete valid proposal plus one unknown reference becomes invalid, not merely rejected-and-ignored", () => {
      const { match, proposal } = buildValidLeagueProposal();
      const withUnknown = { ...proposal, intentions: [...proposal.intentions, { playerRef: "P99", roleIntention: "W", rationale: "Additional winger option.", requestedAction: "INCLUDE" as const }] };
      const outcome = validateSquadProposal(match, withUnknown);
      expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
      expect(outcome.blockingIssues.some((i) => i.code === "UNKNOWN_PLAYER_REFERENCE" && i.playerRef === "P99")).toBe(true);
    });

    it("R2.3: an otherwise-complete valid proposal plus a missing role intention becomes invalid", () => {
      const { match, proposal } = buildValidLeagueProposal();
      const withMissingRole = { ...proposal, intentions: [...proposal.intentions, { playerRef: "P02", roleIntention: "", rationale: "x", requestedAction: "INCLUDE" as const }] };
      const outcome = validateSquadProposal(match, withMissingRole);
      expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
      expect(outcome.blockingIssues.some((i) => i.code === "MISSING_REQUIRED_FIELD")).toBe(true);
    });

    it("R2.4: an otherwise-complete valid proposal plus an unsupported role becomes invalid", () => {
      const { match, proposal } = buildValidLeagueProposal();
      const withBadRole = { ...proposal, intentions: [...proposal.intentions, { playerRef: "P02", roleIntention: "WIZARD", rationale: "x", requestedAction: "INCLUDE" as const }] };
      const outcome = validateSquadProposal(match, withBadRole);
      expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
      expect(outcome.blockingIssues.some((i) => i.code === "UNSUPPORTED_ROLE_INTENTION" && i.playerRef === "P02")).toBe(true);
    });

    it("R2.5: a duplicate player reference remains blocking even within an otherwise-valid proposal", () => {
      const { match, proposal } = buildValidLeagueProposal();
      const withDup = { ...proposal, intentions: [...proposal.intentions, { ...proposal.intentions[0]! }] };
      const outcome = validateSquadProposal(match, withDup);
      expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
      expect(outcome.blockingIssues.some((i) => i.code === "DUPLICATE_PROPOSED_PLAYER")).toBe(true);
    });

    it("R2.6: an invalid requested-action value is rejected", () => {
      const { match, proposal } = buildValidLeagueProposal();
      const withBadAction = {
        ...proposal,
        intentions: [...proposal.intentions, { playerRef: "P02", roleIntention: "CB", rationale: "x", requestedAction: "REPLACE_EVERYONE" as unknown as "INCLUDE" }],
      };
      const outcome = validateSquadProposal(match, withBadAction);
      expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
      expect(outcome.blockingIssues.some((i) => i.code === "INVALID_REQUESTED_ACTION" && i.playerRef === "P02")).toBe(true);
    });

    it("R2.7: an ALTERNATIVE_TO intention missing its required alternative reference is rejected", () => {
      const { match, proposal } = buildValidLeagueProposal();
      const withMissingAlt = { ...proposal, intentions: [...proposal.intentions, { playerRef: "P02", roleIntention: "CB", rationale: "x", requestedAction: "ALTERNATIVE_TO" as const }] };
      const outcome = validateSquadProposal(match, withMissingAlt);
      expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
      expect(outcome.blockingIssues.some((i) => i.code === "MISSING_ALTERNATIVE_REFERENCE" && i.playerRef === "P02")).toBe(true);
    });

    it("R2.8: missing optional advisory evidence produces a warning, never an invented domain error", () => {
      const { match, proposal } = buildValidLeagueProposal();
      const withoutEvidence = { ...proposal, intentions: proposal.intentions.map((i, idx) => (idx === 0 ? { ...i, evidenceRef: undefined, rationale: "" } : i)) };
      const outcome = validateSquadProposal(match, withoutEvidence);
      expect(outcome.warnings.some((w) => w.code === "MISSING_EVIDENCE")).toBe(true);
      expect(outcome.blockingIssues).toHaveLength(0);
      expect(outcome.disposition).toBe("INCOMPLETE_ALTERNATIVE");
    });

    it("R2.9: rejected intentions remain visible in the review alongside their blocking issue", () => {
      const { match, proposal } = buildValidLeagueProposal();
      const withUnknown = { ...proposal, intentions: [...proposal.intentions, { playerRef: "P99", roleIntention: "W", rationale: "x", requestedAction: "INCLUDE" as const }] };
      const outcome = validateSquadProposal(match, withUnknown);
      expect(outcome.rejectedIntentions.some((r) => r.playerRef === "P99")).toBe(true);
      expect(outcome.blockingIssues.some((i) => i.playerRef === "P99")).toBe(true);
    });
  });

  describe("E08-R3: invalid formation slots are never silently dropped", () => {
    it("R3.1: a fully valid formation reports no invalid or free slots", () => {
      const { match, proposal } = buildValidLeagueProposal();
      const outcome = validateSquadProposal(match, proposal);
      expect(outcome.invalidFormationSlotIds).toEqual([]);
      expect(outcome.freeFormationSlotIds).toEqual([]);
    });

    it("R3.2: an all-FREE formation remains unverifiable for automatic exact coverage (unchanged behaviour)", () => {
      const scenario = INVALID_SCENARIOS.find((s) => s.id === "no-formation-context")!;
      const outcome = validateSquadProposal(scenario.match, scenario.proposal);
      expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
      expect(outcome.blockingIssues.some((i) => i.code === "NO_EXACT_FORMATION_CONTEXT")).toBe(true);
      expect(outcome.freeFormationSlotIds.length).toBe(scenario.match.slots.length);
    });

    it("R3.3: one contradictory roleType/geometry slot is reported, not silently dropped — six valid slots cannot reach VALID_ALTERNATIVE", () => {
      const { match, proposal } = buildValidLeagueProposal();
      // slot-cb is a DEFENDER at (2,4) (the defence row) — relabelling its roleType to
      // MIDFIELDER while keeping the same coordinates is a genuine depth contradiction.
      const contradictorySlots = match.slots.map((s) => (s.slotId === "slot-cb" ? { ...s, roleType: "MIDFIELDER" as const } : s));
      const changedMatch = withMatch(match, { slots: contradictorySlots });
      const restaledProposal = { ...proposal, inputFingerprint: computeFixtureFingerprint(changedMatch) };
      const outcome = validateSquadProposal(changedMatch, restaledProposal);
      expect(outcome.invalidFormationSlotIds).toEqual(["slot-cb"]);
      expect(outcome.blockingIssues.some((i) => i.code === "INVALID_FORMATION_SLOT_GEOMETRY" && i.slotId === "slot-cb")).toBe(true);
      expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
      expect(outcome.requiredExactSlotCount).toBe(6);
    });

    it("R3.4: one out-of-range grid coordinate is reported, not silently dropped", () => {
      const { match, proposal } = buildValidLeagueProposal();
      const outOfRangeSlots = match.slots.map((s) => (s.slotId === "slot-st" ? { ...s, gridX: 99 } : s));
      const changedMatch = withMatch(match, { slots: outOfRangeSlots });
      const restaledProposal = { ...proposal, inputFingerprint: computeFixtureFingerprint(changedMatch) };
      const outcome = validateSquadProposal(changedMatch, restaledProposal);
      expect(outcome.invalidFormationSlotIds).toEqual(["slot-st"]);
      expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
    });

    it("R3.5: a FREE slot among otherwise-exact slots is manual-only — never an error, never automatically assigned", () => {
      const { match, proposal } = buildValidLeagueProposal();
      const withOneFree = match.slots.map((s) => (s.slotId === "slot-st" ? { ...s, roleType: "FREE" as const } : s));
      const changedMatch = withMatch(match, { slots: withOneFree });
      const restaledProposal = { ...proposal, inputFingerprint: computeFixtureFingerprint(changedMatch) };
      const outcome = validateSquadProposal(changedMatch, restaledProposal);
      expect(outcome.freeFormationSlotIds).toEqual(["slot-st"]);
      expect(outcome.invalidFormationSlotIds).toEqual([]);
      expect(outcome.slotResults.some((s) => s.slotId === "slot-st")).toBe(false);
      expect(outcome.requiredExactSlotCount).toBe(6);
    });

    it("R3.6: duplicate slot ids are rejected", () => {
      const { match, proposal } = buildValidLeagueProposal();
      const withDuplicateId = [...match.slots, { ...match.slots[0]! }];
      const changedMatch = withMatch(match, { slots: withDuplicateId });
      const restaledProposal = { ...proposal, inputFingerprint: computeFixtureFingerprint(changedMatch) };
      const outcome = validateSquadProposal(changedMatch, restaledProposal);
      expect(outcome.blockingIssues.some((i) => i.code === "DUPLICATE_FORMATION_SLOT_ID")).toBe(true);
      expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
    });

    it("R3.7: no fallback formation is selected — an invalid slot is excluded from results, never reinterpreted as a different geometry", () => {
      const { match, proposal } = buildValidLeagueProposal();
      const contradictorySlots = match.slots.map((s) => (s.slotId === "slot-cb" ? { ...s, roleType: "MIDFIELDER" as const } : s));
      const changedMatch = withMatch(match, { slots: contradictorySlots });
      const restaledProposal = { ...proposal, inputFingerprint: computeFixtureFingerprint(changedMatch) };
      const outcome = validateSquadProposal(changedMatch, restaledProposal);
      expect(outcome.slotResults.some((s) => s.slotId === "slot-cb")).toBe(false);
    });
  });

  describe("E08-R4: Event eligibility is a positive allowlist, not a negative check against NONE", () => {
    function eventProposalFor(match: ReturnType<typeof buildBaseEventMatch>, playerRef: string, roleIntention: string): Parameters<typeof validateSquadProposal>[1] {
      return {
        proposalId: `r4-${playerRef}`,
        matchRef: match.matchRef,
        generatedAtUtc: "2026-11-30T10:00:00.000Z",
        inputFingerprint: computeFixtureFingerprint(match),
        sourceClass: "SIMULATED_STRUCTURED_OUTPUT",
        intentions: [{ playerRef, roleIntention, rationale: "test", requestedAction: "INCLUDE" }],
      };
    }

    it("R4.1/R4.2: explicit SQUAD and HELPER membership are both accepted", () => {
      const match = buildBaseEventMatch();
      const squadOutcome = validateSquadProposal(match, eventProposalFor(match, "P02", "CB"));
      const helperOutcome = validateSquadProposal(match, eventProposalFor(match, "P05", "W"));
      expect(squadOutcome.blockingIssues.some((i) => i.playerRef === "P02")).toBe(false);
      expect(helperOutcome.blockingIssues.some((i) => i.playerRef === "P05")).toBe(false);
    });

    it("R4.3: NONE membership is rejected", () => {
      const match = withParticipantPatch(buildBaseEventMatch(), "P02", { eventMembership: "NONE" });
      const outcome = validateSquadProposal(match, eventProposalFor(match, "P02", "CB"));
      expect(outcome.blockingIssues.some((i) => i.code === "NOT_ELIGIBLE_FOR_MATCH" && i.playerRef === "P02")).toBe(true);
    });

    it("R4.4: missing (undefined) membership is rejected — the fail-open regression this fix closes", () => {
      const match = withParticipantPatch(buildBaseEventMatch(), "P02", { eventMembership: undefined });
      const outcome = validateSquadProposal(match, eventProposalFor(match, "P02", "CB"));
      expect(outcome.blockingIssues.some((i) => i.code === "NOT_ELIGIBLE_FOR_MATCH" && i.playerRef === "P02")).toBe(true);
    });

    it("R4.5: an unrecognised membership string is rejected at the untrusted-input boundary", () => {
      const match = withParticipantPatch(buildBaseEventMatch(), "P02", {
        eventMembership: "VIP" as unknown as FixtureParticipant["eventMembership"],
      });
      const outcome = validateSquadProposal(match, eventProposalFor(match, "P02", "CB"));
      expect(outcome.blockingIssues.some((i) => i.code === "NOT_ELIGIBLE_FOR_MATCH" && i.playerRef === "P02")).toBe(true);
    });

    it("R4.6: a guest with valid Event membership can participate, but without positional data cannot automatically fill any slot", () => {
      const match = buildBaseEventMatch();
      const p13 = participant("P13");
      expect(p13.eventMembership).toBe("SQUAD");
      const outcome = validateSquadProposal(match, eventProposalFor(match, "P13", "CM"));
      expect(outcome.blockingIssues.some((i) => i.code === "NOT_ELIGIBLE_FOR_MATCH" && i.playerRef === "P13")).toBe(false);
      expect(outcome.slotResults.some((s) => s.resolvedPlayerRef === "P13")).toBe(false);
    });

    it("R4.7: excellent positional suitability never overrides missing Event membership", () => {
      const match = withParticipantPatch(buildBaseEventMatch(), "P07", { eventMembership: undefined }); // P07 is a NATURAL RW fit
      const outcome = validateSquadProposal(match, eventProposalFor(match, "P07", "W"));
      expect(outcome.blockingIssues.some((i) => i.code === "NOT_ELIGIBLE_FOR_MATCH" && i.playerRef === "P07")).toBe(true);
      expect(outcome.slotResults.some((s) => s.resolvedPlayerRef === "P07")).toBe(false);
    });
  });

  describe("E08-R5: the input fingerprint is sensitive to every material fact", () => {
    it("R5.1: changing Event membership changes the fingerprint", () => {
      const match = buildBaseEventMatch();
      const changed = withParticipantPatch(match, "P02", { eventMembership: "HELPER" });
      expect(computeFixtureFingerprint(changed)).not.toBe(computeFixtureFingerprint(match));
    });

    it("R5.2: changing participant kind changes the fingerprint", () => {
      const match = buildBaseEventMatch();
      const changed = withParticipantPatch(match, "P13", { kind: "PLAYER" });
      expect(computeFixtureFingerprint(changed)).not.toBe(computeFixtureFingerprint(match));
    });

    it("R5.3: changing the target team changes the fingerprint", () => {
      const match = buildBaseLeagueMatch();
      const changed = withMatch(match, { targetTeamRef: "Some Other Team" });
      expect(computeFixtureFingerprint(changed)).not.toBe(computeFixtureFingerprint(match));
    });

    it("R5.4: changing availability changes the fingerprint", () => {
      const match = buildBaseLeagueMatch();
      const changed = withParticipantPatch(match, "P08", { availableForMatch: false });
      expect(computeFixtureFingerprint(changed)).not.toBe(computeFixtureFingerprint(match));
    });

    it("R5.5: changing the core team changes the fingerprint", () => {
      const match = buildBaseLeagueMatch();
      const changed = withParticipantPatch(match, "P06", { coreTeamRef: "Different Team" });
      expect(computeFixtureFingerprint(changed)).not.toBe(computeFixtureFingerprint(match));
    });

    it("R5.6: changing the non-rotatable flag changes the fingerprint", () => {
      const match = buildBaseLeagueMatch();
      const changed = withParticipantPatch(match, "P15", { nonRotatable: false });
      expect(computeFixtureFingerprint(changed)).not.toBe(computeFixtureFingerprint(match));
    });

    it("R5.7: changing rotation-path activation changes the fingerprint", () => {
      const match = buildBaseLeagueMatch();
      const changed = withMatch(match, { rotationPaths: (match.rotationPaths ?? []).map((r) => ({ ...r, active: false })) });
      expect(computeFixtureFingerprint(changed)).not.toBe(computeFixtureFingerprint(match));
    });

    it("R5.8: changing an existing protected assignment changes the fingerprint", () => {
      const match = buildBaseLeagueMatch();
      const changed = withMatch(match, { existingAssignments: match.existingAssignments.map((a) => (a.slotId === "slot-gk" ? { ...a, playerRef: "P02" } : a)) });
      expect(computeFixtureFingerprint(changed)).not.toBe(computeFixtureFingerprint(match));
    });

    it("R5.9: changing exact slot geometry changes the fingerprint", () => {
      const match = buildBaseLeagueMatch();
      const changed = withMatch(match, { slots: match.slots.map((s) => (s.slotId === "slot-st" ? { ...s, gridX: 1 } : s)) });
      expect(computeFixtureFingerprint(changed)).not.toBe(computeFixtureFingerprint(match));
    });

    it("R5.10: changing a same-round conflict changes the fingerprint", () => {
      const match = buildBaseLeagueMatch();
      const changed = withMatch(match, { sameRoundConflicts: [...(match.sameRoundConflicts ?? []), { playerRef: "P02", conflictingMatchRef: "M77" }] });
      expect(computeFixtureFingerprint(changed)).not.toBe(computeFixtureFingerprint(match));
    });

    it("R5.11: reordering logically equivalent participant records does not change the fingerprint", () => {
      const match = buildBaseLeagueMatch();
      const reordered = withMatch(match, { participants: [...match.participants].reverse() });
      expect(computeFixtureFingerprint(reordered)).toBe(computeFixtureFingerprint(match));
    });

    it("R5.12: unchanged input remains stable across repeated calls", () => {
      const match = buildBaseLeagueMatch();
      expect(computeFixtureFingerprint(match)).toBe(computeFixtureFingerprint(match));
    });

    it("R5.13: a proposal generated against old material facts becomes STALE, distinct from a canonical eligibility failure", () => {
      const { match, proposal } = buildValidLeagueProposal();
      const changedMatch = withParticipantPatch(match, "P06", { eventMembership: "HELPER" }); // irrelevant to League eligibility, but a real fact change
      const outcome = validateSquadProposal(changedMatch, proposal); // proposal.inputFingerprint still matches the ORIGINAL match
      expect(outcome.disposition).toBe("STALE");
    });

    it("R5.14: staleness cannot be cleared by a provider simply re-asserting the original fingerprint", () => {
      const { match, proposal } = buildValidLeagueProposal();
      const changedMatch = withParticipantPatch(match, "P08", { availableForMatch: false });
      const outcome = validateSquadProposal(changedMatch, { ...proposal, inputFingerprint: proposal.inputFingerprint });
      expect(outcome.disposition).toBe("STALE");
    });
  });

  describe("central invariant — VALID_ALTERNATIVE requires every condition, verified via separate branches", () => {
    it("cannot coexist with a structural error, an invalid protected assignment, an unresolved slot, or a stale fingerprint", () => {
      const { match, proposal } = buildValidLeagueProposal();
      expect(validateSquadProposal(match, proposal).disposition).toBe("VALID_ALTERNATIVE");

      const withUnknown = { ...proposal, intentions: [...proposal.intentions, { playerRef: "P99", roleIntention: "W", rationale: "x", requestedAction: "INCLUDE" as const }] };
      expect(validateSquadProposal(match, withUnknown).disposition).not.toBe("VALID_ALTERNATIVE");

      const unavailableGk = withParticipantPatch(match, "P01", { availableForMatch: false });
      const restaledForGk = { ...proposal, inputFingerprint: computeFixtureFingerprint(unavailableGk) };
      expect(validateSquadProposal(unavailableGk, restaledForGk).disposition).not.toBe("VALID_ALTERNATIVE");

      const noStriker = { ...proposal, intentions: proposal.intentions.filter((i) => i.playerRef !== "P08") };
      expect(validateSquadProposal(match, noStriker).disposition).not.toBe("VALID_ALTERNATIVE");

      const staleMatch = withParticipantPatch(match, "P08", { availableForMatch: false });
      expect(validateSquadProposal(staleMatch, proposal).disposition).toBe("STALE");
    });
  });

  // ───────────────────────────────────────────────────────────────────
  // PR #867 remediation, Round 4 — E08-R7 through E08-R10 (assignment-graph integrity).
  // Core invariant: the complete existing-assignment graph is validated once, before matching —
  // player uniqueness, slot uniqueness, and referential integrity apply identically across
  // every protected/unprotected combination.
  // ───────────────────────────────────────────────────────────────────

  describe("E08-R7: player uniqueness across protected and unprotected assignments", () => {
    it("R7.1: a player already protected into one slot cannot also be reintroduced through an unprotected assignment", () => {
      const { match } = buildExistingSquadScenario("LEAGUE"); // P12 protected@slot-cb, P04 unprotected@slot-cm
      const duplicated = withMatch(match, {
        existingAssignments: match.existingAssignments.map((a) => (a.slotId === "slot-cm" ? { ...a, playerRef: "P12" } : a)),
      });
      const { additionProposal } = buildExistingSquadScenario("LEAGUE");
      const restaledProposal = { ...additionProposal, inputFingerprint: computeFixtureFingerprint(duplicated) };
      const outcome = validateSquadProposal(duplicated, restaledProposal);
      expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
      expect(outcome.blockingIssues.some((i) => i.code === "DUPLICATE_EXISTING_PLAYER_ASSIGNMENT" && i.playerRef === "P12")).toBe(true);
      // The protected assignment remains preserved and visible, not silently repaired.
      expect(outcome.preservedAssignments.some((a) => a.playerRef === "P12" && a.slotId === "slot-cb")).toBe(true);
      // P12 is never counted twice in the resolved result.
      expect(outcome.slotResults.filter((s) => s.resolvedPlayerRef === "P12").length).toBeLessThanOrEqual(1);
    });

    it("R7.2: two unprotected assignments for the same player are detected", () => {
      const base = buildBaseLeagueMatch();
      const duplicated = withMatch(base, {
        existingAssignments: [
          ...base.existingAssignments,
          { slotId: "slot-cb", playerRef: "P02", protected: false, source: "AUTO" as const },
          { slotId: "slot-cm", playerRef: "P02", protected: false, source: "AUTO" as const },
        ],
      });
      const outcome = validateSquadProposal(duplicated, emptyProposal(duplicated, "r7-2"));
      expect(outcome.blockingIssues.some((i) => i.code === "DUPLICATE_EXISTING_PLAYER_ASSIGNMENT" && i.playerRef === "P02")).toBe(true);
      expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
      expect(outcome.slotResults.filter((s) => s.resolvedPlayerRef === "P02").length).toBeLessThanOrEqual(1);
    });

    it("R7.3 (regression): two protected assignments for the same player still report only DUPLICATE_PROTECTED_ASSIGNMENT, not a duplicate cross-category report", () => {
      const { match, proposal } = buildValidLeagueProposal();
      const changedMatch = withMatch(match, {
        existingAssignments: [...match.existingAssignments, { slotId: "slot-cb", playerRef: "P01", protected: true, source: "MANUAL" as const }],
      });
      const restaledProposal = { ...proposal, inputFingerprint: computeFixtureFingerprint(changedMatch) };
      const outcome = validateSquadProposal(changedMatch, restaledProposal);
      expect(outcome.blockingIssues.some((i) => i.code === "DUPLICATE_PROTECTED_ASSIGNMENT")).toBe(true);
      expect(outcome.blockingIssues.some((i) => i.code === "DUPLICATE_EXISTING_PLAYER_ASSIGNMENT")).toBe(false);
    });

    it("R7.4: a valid existing squad with no duplicate ownership remains VALID_ALTERNATIVE", () => {
      const { match, additionProposal } = buildExistingSquadScenario("LEAGUE");
      expect(validateSquadProposal(match, additionProposal).disposition).toBe("VALID_ALTERNATIVE");
    });
  });

  describe("E08-R8: slot uniqueness across protected and unprotected assignments", () => {
    it("R8.1: two different protected players claiming the same slot are both detected, never resolved by '.find() picks the first'", () => {
      const { match, proposal } = buildValidLeagueProposal();
      const changedMatch = withMatch(match, {
        existingAssignments: [...match.existingAssignments, { slotId: "slot-gk", playerRef: "P02", protected: true, source: "MANUAL" as const }],
      });
      const restaledProposal = { ...proposal, inputFingerprint: computeFixtureFingerprint(changedMatch) };
      const outcome = validateSquadProposal(changedMatch, restaledProposal);
      expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
      expect(outcome.blockingIssues.some((i) => i.code === "DUPLICATE_EXISTING_SLOT_ASSIGNMENT" && i.slotId === "slot-gk")).toBe(true);
      expect(outcome.preservedAssignments.filter((a) => a.slotId === "slot-gk").length).toBe(2);
    });

    it("R8.2: a protected and an unprotected assignment claiming the same slot are both detected", () => {
      const match = buildBaseLeagueMatch();
      const changedMatch = withMatch(match, {
        existingAssignments: [...match.existingAssignments, { slotId: "slot-gk", playerRef: "P02", protected: false, source: "AUTO" as const }],
      });
      const outcome = validateSquadProposal(changedMatch, emptyProposal(changedMatch, "r8-2"));
      expect(outcome.blockingIssues.some((i) => i.code === "DUPLICATE_EXISTING_SLOT_ASSIGNMENT" && i.slotId === "slot-gk")).toBe(true);
      expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
    });

    it("R8.3: two unprotected assignments claiming the same slot are detected, and neither is silently chosen as the automatic winner", () => {
      const match = buildBaseLeagueMatch();
      const changedMatch = withMatch(match, {
        existingAssignments: [
          ...match.existingAssignments,
          { slotId: "slot-cm", playerRef: "P02", protected: false, source: "AUTO" as const },
          { slotId: "slot-cm", playerRef: "P10", protected: false, source: "AUTO" as const },
        ],
      });
      const outcome = validateSquadProposal(changedMatch, emptyProposal(changedMatch, "r8-3"));
      expect(outcome.blockingIssues.some((i) => i.code === "DUPLICATE_EXISTING_SLOT_ASSIGNMENT" && i.slotId === "slot-cm")).toBe(true);
      const cmSlot = outcome.slotResults.find((s) => s.slotId === "slot-cm");
      expect(cmSlot?.resolvedPlayerRef).toBeNull();
      expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
    });

    it("R8.4: an existing assignment referencing an unknown slot is rejected, never silently ignored", () => {
      const match = buildBaseLeagueMatch();
      const changedMatch = withMatch(match, {
        existingAssignments: [...match.existingAssignments, { slotId: "slot-nonexistent", playerRef: "P02", protected: false, source: "AUTO" as const }],
      });
      const outcome = validateSquadProposal(changedMatch, emptyProposal(changedMatch, "r8-4"));
      expect(outcome.blockingIssues.some((i) => i.code === "UNKNOWN_EXISTING_ASSIGNMENT_SLOT" && i.slotId === "slot-nonexistent" && i.playerRef === "P02")).toBe(true);
      expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
    });

    it("R8.5: a valid one-player-per-slot configuration passes", () => {
      const { match, additionProposal } = buildExistingSquadScenario("LEAGUE");
      const outcome = validateSquadProposal(match, additionProposal);
      expect(outcome.blockingIssues.some((i) => i.code === "DUPLICATE_EXISTING_SLOT_ASSIGNMENT" || i.code === "UNKNOWN_EXISTING_ASSIGNMENT_SLOT")).toBe(false);
    });
  });

  describe("E08-R9: existing-assignment referential integrity", () => {
    it("R9.1: an unknown player in an unprotected existing assignment is rejected with a controlled issue, never a runtime exception", () => {
      const { match, additionProposal } = buildExistingSquadScenario("LEAGUE");
      const changedMatch = withMatch(match, {
        existingAssignments: match.existingAssignments.map((a) => (a.slotId === "slot-cm" ? { ...a, playerRef: "P999" } : a)),
      });
      const restaledProposal = { ...additionProposal, inputFingerprint: computeFixtureFingerprint(changedMatch) };
      expect(() => validateSquadProposal(changedMatch, restaledProposal)).not.toThrow();
      const outcome = validateSquadProposal(changedMatch, restaledProposal);
      expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
      expect(outcome.blockingIssues.some((i) => i.code === "UNKNOWN_EXISTING_ASSIGNMENT_PLAYER" && i.playerRef === "P999" && i.slotId === "slot-cm")).toBe(true);
      expect(outcome.slotResults.some((s) => s.resolvedPlayerRef === "P999")).toBe(false);
    });

    it("R9.2 (regression): an unknown player in a protected assignment still reports only UNKNOWN_PROTECTED_PLAYER, not a duplicate report", () => {
      const { match, proposal } = buildValidLeagueProposal();
      const changedMatch = withMatch(match, {
        existingAssignments: match.existingAssignments.map((a) => (a.slotId === "slot-gk" ? { ...a, playerRef: "P999" } : a)),
      });
      const restaledProposal = { ...proposal, inputFingerprint: computeFixtureFingerprint(changedMatch) };
      expect(() => validateSquadProposal(changedMatch, restaledProposal)).not.toThrow();
      const outcome = validateSquadProposal(changedMatch, restaledProposal);
      expect(outcome.blockingIssues.some((i) => i.code === "UNKNOWN_PROTECTED_PLAYER" && i.playerRef === "P999")).toBe(true);
      expect(outcome.blockingIssues.some((i) => i.code === "UNKNOWN_EXISTING_ASSIGNMENT_PLAYER")).toBe(false);
    });

    it("R9.3: a valid participant reference continues to work (baseline)", () => {
      const { match, additionProposal } = buildExistingSquadScenario("LEAGUE");
      expect(validateSquadProposal(match, additionProposal).disposition).toBe("VALID_ALTERNATIVE");
    });

    it("R9.4: multiple unknown unprotected references each produce their own deterministic issue", () => {
      const match = buildBaseLeagueMatch();
      const changedMatch = withMatch(match, {
        existingAssignments: [
          ...match.existingAssignments,
          { slotId: "slot-cm", playerRef: "P997", protected: false, source: "AUTO" as const },
          { slotId: "slot-st", playerRef: "P998", protected: false, source: "AUTO" as const },
        ],
      });
      const outcome = validateSquadProposal(changedMatch, emptyProposal(changedMatch, "r9-4"));
      expect(outcome.blockingIssues.some((i) => i.code === "UNKNOWN_EXISTING_ASSIGNMENT_PLAYER" && i.playerRef === "P997")).toBe(true);
      expect(outcome.blockingIssues.some((i) => i.code === "UNKNOWN_EXISTING_ASSIGNMENT_PLAYER" && i.playerRef === "P998")).toBe(true);
    });
  });

  describe("E08-R10: ALTERNATIVE_TO targets must resolve to a real, unprotected, unambiguous existing assignment", () => {
    it("R10.1: a valid alternative to an existing unprotected assignment is not rejected at the structural level", () => {
      const { match, additionProposal } = buildExistingSquadScenario("LEAGUE"); // P04 holds unprotected slot-cm
      const withAlternative = {
        ...additionProposal,
        intentions: [
          ...additionProposal.intentions,
          { playerRef: "P10", roleIntention: "CM", rationale: "Alternative centre midfielder.", requestedAction: "ALTERNATIVE_TO" as const, alternativeToPlayerRef: "P04" },
        ],
      };
      const outcome = validateSquadProposal(match, withAlternative);
      expect(outcome.rejectedIntentions.some((r) => r.playerRef === "P10")).toBe(false);
      expect(outcome.blockingIssues.some((i) => i.playerRef === "P10")).toBe(false);
    });

    it("R10.3: an alternative targeting an unknown player reference is rejected", () => {
      const { match, proposal } = buildValidLeagueProposal();
      const withBadTarget = {
        ...proposal,
        intentions: [...proposal.intentions, { playerRef: "P09", roleIntention: "W", rationale: "x", requestedAction: "ALTERNATIVE_TO" as const, alternativeToPlayerRef: "P999" }],
      };
      const outcome = validateSquadProposal(match, withBadTarget);
      expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
      expect(outcome.blockingIssues.some((i) => i.code === "UNKNOWN_ALTERNATIVE_TARGET" && i.playerRef === "P09")).toBe(true);
    });

    it("R10.4: an alternative targeting a known player who holds no existing assignment is rejected", () => {
      const { match, proposal } = buildValidLeagueProposal();
      const withBadTarget = {
        ...proposal,
        intentions: [...proposal.intentions, { playerRef: "P09", roleIntention: "W", rationale: "x", requestedAction: "ALTERNATIVE_TO" as const, alternativeToPlayerRef: "P02" }],
      };
      const outcome = validateSquadProposal(match, withBadTarget);
      expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
      expect(outcome.blockingIssues.some((i) => i.code === "ALTERNATIVE_TARGET_NOT_ASSIGNED" && i.playerRef === "P09")).toBe(true);
    });

    it("R10.5 (regression): an alternative targeting a protected assignment remains rejected", () => {
      const scenario = INVALID_SCENARIOS.find((s) => s.id === "protected-violation")!;
      const outcome = validateSquadProposal(scenario.match, scenario.proposal);
      expect(outcome.blockingIssues.some((i) => i.code === "PROTECTED_ASSIGNMENT_VIOLATION")).toBe(true);
    });

    it("R10.6: an alternative targeting a player with more than one existing (unprotected) assignment is rejected as ambiguous", () => {
      const match = buildBaseLeagueMatch();
      const changedMatch = withMatch(match, {
        existingAssignments: [
          ...match.existingAssignments,
          { slotId: "slot-cm", playerRef: "P02", protected: false, source: "AUTO" as const },
          { slotId: "slot-st", playerRef: "P02", protected: false, source: "AUTO" as const },
        ],
      });
      const proposal: SquadProposalPayload = {
        ...emptyProposal(changedMatch, "r10-6"),
        intentions: [{ playerRef: "P09", roleIntention: "W", rationale: "x", requestedAction: "ALTERNATIVE_TO", alternativeToPlayerRef: "P02" }],
      };
      const outcome = validateSquadProposal(changedMatch, proposal);
      expect(outcome.blockingIssues.some((i) => i.code === "AMBIGUOUS_ALTERNATIVE_TARGET" && i.playerRef === "P09")).toBe(true);
      // The underlying duplicate ownership is also independently reported — not silently chosen between.
      expect(outcome.blockingIssues.some((i) => i.code === "DUPLICATE_EXISTING_PLAYER_ASSIGNMENT" && i.playerRef === "P02")).toBe(true);
    });

    it("R10.7: self-replacement is rejected", () => {
      const { match, proposal } = buildValidLeagueProposal();
      const withSelf = {
        ...proposal,
        intentions: [...proposal.intentions, { playerRef: "P09", roleIntention: "W", rationale: "x", requestedAction: "ALTERNATIVE_TO" as const, alternativeToPlayerRef: "P09" }],
      };
      const outcome = validateSquadProposal(match, withSelf);
      expect(outcome.blockingIssues.some((i) => i.code === "SELF_REPLACEMENT" && i.playerRef === "P09")).toBe(true);
    });

    it("R10.8: a replacement player who is independently ineligible is still rejected via the normal eligibility gate — ALTERNATIVE_TO never bypasses it", () => {
      const { match, additionProposal } = buildExistingSquadScenario("LEAGUE");
      const withIneligibleReplacement = {
        ...additionProposal,
        intentions: [
          ...additionProposal.intentions,
          { playerRef: "P14", roleIntention: "CM", rationale: "x", requestedAction: "ALTERNATIVE_TO" as const, alternativeToPlayerRef: "P04" },
        ],
      };
      const outcome = validateSquadProposal(match, withIneligibleReplacement);
      expect(outcome.blockingIssues.some((i) => i.code === "UNAVAILABLE_PLAYER" && i.playerRef === "P14")).toBe(true);
    });

    it("R10.9: an invalid alternative target never allows VALID_ALTERNATIVE", () => {
      const { match, proposal } = buildValidLeagueProposal();
      const withBadTarget = {
        ...proposal,
        intentions: [...proposal.intentions, { playerRef: "P09", roleIntention: "W", rationale: "x", requestedAction: "ALTERNATIVE_TO" as const, alternativeToPlayerRef: "P999" }],
      };
      expect(validateSquadProposal(match, withBadTarget).disposition).not.toBe("VALID_ALTERNATIVE");
    });
  });

  describe("assignment-graph invariants (section 8/10) — proven across protected and unprotected combinations together", () => {
    it("one existing player occupies at most one slot, regardless of protected/unprotected mix", () => {
      const { match: mixedBase } = buildExistingSquadScenario("LEAGUE");
      const mixedMatch = withMatch(mixedBase, {
        existingAssignments: mixedBase.existingAssignments.map((a) => (a.slotId === "slot-cm" ? { ...a, playerRef: "P12" } : a)),
      });
      expect(validateSquadProposal(mixedMatch, emptyProposal(mixedMatch, "inv-1a")).blockingIssues.some((i) => i.code === "DUPLICATE_EXISTING_PLAYER_ASSIGNMENT")).toBe(true);

      const base = buildBaseLeagueMatch();
      const bothUnprotected = withMatch(base, {
        existingAssignments: [
          ...base.existingAssignments,
          { slotId: "slot-cb", playerRef: "P02", protected: false, source: "AUTO" as const },
          { slotId: "slot-cm", playerRef: "P02", protected: false, source: "AUTO" as const },
        ],
      });
      expect(validateSquadProposal(bothUnprotected, emptyProposal(bothUnprotected, "inv-1b")).blockingIssues.some((i) => i.code === "DUPLICATE_EXISTING_PLAYER_ASSIGNMENT")).toBe(true);
    });

    it("one exact slot is occupied by at most one existing player, regardless of protected/unprotected mix", () => {
      const base = buildBaseLeagueMatch();
      const protectedPlusProtected = withMatch(base, {
        existingAssignments: [...base.existingAssignments, { slotId: "slot-gk", playerRef: "P02", protected: true, source: "MANUAL" as const }],
      });
      expect(
        validateSquadProposal(protectedPlusProtected, emptyProposal(protectedPlusProtected, "inv-2a")).blockingIssues.some((i) => i.code === "DUPLICATE_EXISTING_SLOT_ASSIGNMENT"),
      ).toBe(true);

      const unprotectedPlusUnprotected = withMatch(base, {
        existingAssignments: [
          ...base.existingAssignments,
          { slotId: "slot-cm", playerRef: "P02", protected: false, source: "AUTO" as const },
          { slotId: "slot-cm", playerRef: "P10", protected: false, source: "AUTO" as const },
        ],
      });
      expect(
        validateSquadProposal(unprotectedPlusUnprotected, emptyProposal(unprotectedPlusUnprotected, "inv-2b")).blockingIssues.some((i) => i.code === "DUPLICATE_EXISTING_SLOT_ASSIGNMENT"),
      ).toBe(true);
    });

    it("every assigned player resolves to a known participant, and every assigned slot resolves to a known formation slot", () => {
      const base = buildBaseLeagueMatch();
      const unknownPlayer = withMatch(base, {
        existingAssignments: [...base.existingAssignments, { slotId: "slot-cm", playerRef: "P996", protected: false, source: "AUTO" as const }],
      });
      expect(() => validateSquadProposal(unknownPlayer, emptyProposal(unknownPlayer, "inv-3a"))).not.toThrow();
      expect(validateSquadProposal(unknownPlayer, emptyProposal(unknownPlayer, "inv-3a")).blockingIssues.some((i) => i.code === "UNKNOWN_EXISTING_ASSIGNMENT_PLAYER")).toBe(true);

      const unknownSlot = withMatch(base, {
        existingAssignments: [...base.existingAssignments, { slotId: "slot-does-not-exist", playerRef: "P02", protected: false, source: "AUTO" as const }],
      });
      expect(validateSquadProposal(unknownSlot, emptyProposal(unknownSlot, "inv-3b")).blockingIssues.some((i) => i.code === "UNKNOWN_EXISTING_ASSIGNMENT_SLOT")).toBe(true);
    });

    it("every alternative target resolves to an actual, unprotected, unambiguous existing assignment", () => {
      const { match, proposal } = buildValidLeagueProposal();
      const unknown = {
        ...proposal,
        intentions: [...proposal.intentions, { playerRef: "P09", roleIntention: "W", rationale: "x", requestedAction: "ALTERNATIVE_TO" as const, alternativeToPlayerRef: "P999" }],
      };
      expect(validateSquadProposal(match, unknown).blockingIssues.some((i) => i.code === "UNKNOWN_ALTERNATIVE_TARGET")).toBe(true);

      const notAssigned = {
        ...proposal,
        intentions: [...proposal.intentions, { playerRef: "P09", roleIntention: "W", rationale: "x", requestedAction: "ALTERNATIVE_TO" as const, alternativeToPlayerRef: "P02" }],
      };
      expect(validateSquadProposal(match, notAssigned).blockingIssues.some((i) => i.code === "ALTERNATIVE_TARGET_NOT_ASSIGNED")).toBe(true);
    });
  });

  // ───────────────────────────────────────────────────────────────────
  // PR #867 remediation, Round 5 — E08-R11 and E08-R12.
  // Central invariant: a proposal must never receive VALID_ALTERNATIVE while any required match
  // condition, assignment-integrity requirement, requested replacement, or exact-slot validation
  // remains unverified or invalid.
  // ───────────────────────────────────────────────────────────────────

  /** Clones a base League match's formation, adding one FREE slot and a protected assignment to
   * it — the minimal fixture shape every E08-R11 test needs. */
  function withFreeSlotProtectedAssignment(
    match: FixtureMatchContext,
    playerRef: string,
  ): FixtureMatchContext {
    return withMatch(match, {
      slots: [...match.slots, { slotId: "slot-free-test", roleType: "FREE" as const, gridX: 0, gridY: 5, label: "Free bench slot" }],
      existingAssignments: [...match.existingAssignments, { slotId: "slot-free-test", playerRef, protected: true, source: "MANUAL" as const }],
    });
  }

  describe("E08-R11: protected assignments in FREE slots are validated, never bypassed", () => {
    it("R11.1: an unavailable protected player in a FREE slot blocks VALID_ALTERNATIVE", () => {
      const { match, proposal } = buildValidLeagueProposal();
      const withFreeSlot = withFreeSlotProtectedAssignment(match, "P09");
      const unavailable = withParticipantPatch(withFreeSlot, "P09", { availableForMatch: false });
      const restaledProposal = { ...proposal, inputFingerprint: computeFixtureFingerprint(unavailable) };
      const outcome = validateSquadProposal(unavailable, restaledProposal);
      expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
      expect(outcome.blockingIssues.some((i) => i.code === "PROTECTED_ASSIGNMENT_INELIGIBLE" && i.playerRef === "P09" && i.slotId === "slot-free-test")).toBe(true);
    });

    it("R11.2: an unknown protected player in a FREE slot produces a controlled blocking issue without throwing", () => {
      const { match, proposal } = buildValidLeagueProposal();
      const withFreeSlot = withFreeSlotProtectedAssignment(match, "P999");
      const restaledProposal = { ...proposal, inputFingerprint: computeFixtureFingerprint(withFreeSlot) };
      expect(() => validateSquadProposal(withFreeSlot, restaledProposal)).not.toThrow();
      const outcome = validateSquadProposal(withFreeSlot, restaledProposal);
      expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
      expect(outcome.blockingIssues.some((i) => i.code === "UNKNOWN_PROTECTED_PLAYER" && i.playerRef === "P999" && i.slotId === "slot-free-test")).toBe(true);
    });

    it("R11.3: a protected player with a same-round conflict in a FREE slot is rejected", () => {
      const { match, proposal } = buildValidLeagueProposal();
      const withFreeSlot = withFreeSlotProtectedAssignment(match, "P16"); // P16 has a same-round conflict in League
      const restaledProposal = { ...proposal, inputFingerprint: computeFixtureFingerprint(withFreeSlot) };
      const outcome = validateSquadProposal(withFreeSlot, restaledProposal);
      expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
      expect(outcome.blockingIssues.some((i) => i.code === "PROTECTED_ASSIGNMENT_INELIGIBLE" && i.playerRef === "P16")).toBe(true);
    });

    it("R11.4: a protected player with invalid League eligibility in a FREE slot is rejected", () => {
      const { match, proposal } = buildValidLeagueProposal();
      const withFreeSlot = withFreeSlotProtectedAssignment(match, "P15"); // non-rotatable, no valid path
      const restaledProposal = { ...proposal, inputFingerprint: computeFixtureFingerprint(withFreeSlot) };
      const outcome = validateSquadProposal(withFreeSlot, restaledProposal);
      expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
      expect(outcome.blockingIssues.some((i) => i.code === "PROTECTED_ASSIGNMENT_INELIGIBLE" && i.playerRef === "P15")).toBe(true);
    });

    it("R11.4b: a protected player with invalid Event eligibility in a FREE slot is rejected (Event context differs from League)", () => {
      const { match, proposal } = buildValidEventProposal();
      const withFreeSlot = withFreeSlotProtectedAssignment(match, "P15"); // eventMembership: NONE
      const restaledProposal = { ...proposal, inputFingerprint: computeFixtureFingerprint(withFreeSlot) };
      const outcome = validateSquadProposal(withFreeSlot, restaledProposal);
      expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
      expect(outcome.blockingIssues.some((i) => i.code === "PROTECTED_ASSIGNMENT_INELIGIBLE" && i.playerRef === "P15" && i.message.includes("support helper"))).toBe(true);
    });

    it("R11.5: a valid protected player in a FREE slot is preserved, with no positional suitability invented", () => {
      const { match, proposal } = buildValidLeagueProposal();
      const withFreeSlot = withFreeSlotProtectedAssignment(match, "P09");
      const restaledProposal = { ...proposal, inputFingerprint: computeFixtureFingerprint(withFreeSlot) };
      const outcome = validateSquadProposal(withFreeSlot, restaledProposal);
      expect(outcome.blockingIssues).toHaveLength(0);
      const freeEntry = outcome.freeSlotProtectedAssignments.find((s) => s.slotId === "slot-free-test");
      expect(freeEntry?.resolvedPlayerRef).toBe("P09");
      expect(freeEntry?.protectedAssignmentStatus).toBe("MANUAL_OVERRIDE_AUTHORISED");
      expect(freeEntry?.tier).toBeNull();
      expect(freeEntry?.automaticallyEligible).toBe(false); // never claimed, since there is no exact target to be automatically eligible for
    });

    it("R11.6: a mixed formation with exact and FREE slots can still produce VALID_ALTERNATIVE when every applicable condition passes", () => {
      const { match, proposal } = buildValidLeagueProposal();
      const withFreeSlot = withFreeSlotProtectedAssignment(match, "P09");
      const restaledProposal = { ...proposal, inputFingerprint: computeFixtureFingerprint(withFreeSlot) };
      const outcome = validateSquadProposal(withFreeSlot, restaledProposal);
      expect(outcome.disposition).toBe("VALID_ALTERNATIVE");
      expect(outcome.freeFormationSlotIds).toEqual(["slot-free-test"]);
      expect(outcome.requiredExactSlotCount).toBe(7); // the FREE slot never joins exact coverage
    });

    it("R11.7 (regression): an all-FREE formation retains its existing no-exact-context behaviour", () => {
      const scenario = INVALID_SCENARIOS.find((s) => s.id === "no-formation-context")!;
      const outcome = validateSquadProposal(scenario.match, scenario.proposal);
      expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
      expect(outcome.blockingIssues.some((i) => i.code === "NO_EXACT_FORMATION_CONTEXT")).toBe(true);
      expect(outcome.freeSlotProtectedAssignments).toEqual([]); // no protected assignments in this scenario
    });

    it("R11.8: duplicate player and slot ownership remain blocked across exact and FREE slots", () => {
      const { match, proposal } = buildValidLeagueProposal();
      // P01 is already protected at the exact slot-gk; also protect them into the new FREE slot.
      const withFreeSlot = withFreeSlotProtectedAssignment(match, "P01");
      const restaledProposal = { ...proposal, inputFingerprint: computeFixtureFingerprint(withFreeSlot) };
      const outcome = validateSquadProposal(withFreeSlot, restaledProposal);
      expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
      expect(outcome.blockingIssues.some((i) => i.code === "DUPLICATE_PROTECTED_ASSIGNMENT" && i.playerRef === "P01")).toBe(true);
    });
  });

  describe("E08-R12: ALTERNATIVE_TO requires the proposed replacement to actually occupy the target slot", () => {
    function leagueMatchWithIncumbent(incumbentRef: string): FixtureMatchContext {
      const base = buildBaseLeagueMatch();
      return withMatch(base, {
        existingAssignments: [...base.existingAssignments, { slotId: "slot-cm", playerRef: incumbentRef, protected: false, source: "AUTO" as const }],
      });
    }

    function proposalFor(match: FixtureMatchContext, idSuffix: string, intentions: SquadProposalPayload["intentions"]): SquadProposalPayload {
      return { ...emptyProposal(match, idSuffix), intentions };
    }

    it("R12.1/R12.9: a valid replacement actually occupies its target slot, and the fulfilled replacement can reach VALID_ALTERNATIVE", () => {
      // P02 (CB-primary, only PLAUSIBLE for CM) is the weak unprotected incumbent at slot-cm;
      // P04 (CM-primary, NATURAL) is proposed as the replacement and deterministically outranks
      // P02's tier — the only way this can reach VALID_ALTERNATIVE is if P04 genuinely ends up
      // resolved at slot-cm, not merely eligible somewhere.
      const match = leagueMatchWithIncumbent("P02");
      const proposal = proposalFor(match, "r12-1", [
        { playerRef: "P06", roleIntention: "W", rationale: "x", requestedAction: "INCLUDE" },
        { playerRef: "P07", roleIntention: "W", rationale: "x", requestedAction: "INCLUDE" },
        { playerRef: "P08", roleIntention: "ST", rationale: "x", requestedAction: "INCLUDE" },
        { playerRef: "P04", roleIntention: "CM", rationale: "x", requestedAction: "ALTERNATIVE_TO", alternativeToPlayerRef: "P02" },
      ]);
      const outcome = validateSquadProposal(match, proposal);
      expect(outcome.blockingIssues.some((i) => i.code === "ALTERNATIVE_TARGET_NOT_REPLACED")).toBe(false);
      expect(outcome.slotResults.find((s) => s.slotId === "slot-cm")?.resolvedPlayerRef).toBe("P04");
      expect(outcome.disposition).toBe("VALID_ALTERNATIVE");
    });

    it("R12.2: a replacement player assigned to a different slot does not satisfy ALTERNATIVE_TO", () => {
      // The exact bug reproduction: P09 is proposed as an alternative to P04 at slot-cm, but P09
      // (ST-primary) is not CM-suited and the matcher instead places P09 at the open slot-st —
      // leaving P04 untouched at slot-cm.
      const match = leagueMatchWithIncumbent("P04");
      const proposal = proposalFor(match, "r12-2", [
        { playerRef: "P12", roleIntention: "CB", rationale: "x", requestedAction: "INCLUDE" },
        { playerRef: "P06", roleIntention: "W", rationale: "x", requestedAction: "INCLUDE" },
        { playerRef: "P07", roleIntention: "W", rationale: "x", requestedAction: "INCLUDE" },
        { playerRef: "P09", roleIntention: "ST", rationale: "x", requestedAction: "ALTERNATIVE_TO", alternativeToPlayerRef: "P04" },
      ]);
      const outcome = validateSquadProposal(match, proposal);
      expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
      expect(outcome.blockingIssues.some((i) => i.code === "ALTERNATIVE_TARGET_NOT_REPLACED" && i.playerRef === "P09" && i.slotId === "slot-cm")).toBe(true);
      expect(outcome.slotResults.find((s) => s.slotId === "slot-st")?.resolvedPlayerRef).toBe("P09");
      expect(outcome.slotResults.find((s) => s.slotId === "slot-cm")?.resolvedPlayerRef).toBe("P04");
    });

    it("R12.3: retaining the original player in the target slot does not satisfy ALTERNATIVE_TO", () => {
      // P02 (PLAUSIBLE for CM) is proposed as an alternative to P04 (NATURAL for CM, the
      // incumbent) — P04 deterministically outranks P02 by tier, so the original is retained.
      const match = leagueMatchWithIncumbent("P04");
      const proposal = proposalFor(match, "r12-3", [
        { playerRef: "P12", roleIntention: "CB", rationale: "x", requestedAction: "INCLUDE" },
        { playerRef: "P06", roleIntention: "W", rationale: "x", requestedAction: "INCLUDE" },
        { playerRef: "P07", roleIntention: "W", rationale: "x", requestedAction: "INCLUDE" },
        { playerRef: "P08", roleIntention: "ST", rationale: "x", requestedAction: "INCLUDE" },
        { playerRef: "P02", roleIntention: "CM", rationale: "x", requestedAction: "ALTERNATIVE_TO", alternativeToPlayerRef: "P04" },
      ]);
      const outcome = validateSquadProposal(match, proposal);
      expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
      const issue = outcome.blockingIssues.find((i) => i.code === "ALTERNATIVE_TARGET_NOT_REPLACED" && i.playerRef === "P02");
      expect(issue).toBeDefined();
      expect(issue?.message).toMatch(/retained/i);
      expect(outcome.slotResults.find((s) => s.slotId === "slot-cm")?.resolvedPlayerRef).toBe("P04");
    });

    it("R12.4: an eligible replacement with insufficient exact positional suitability does not bypass canonical validation", () => {
      const match = leagueMatchWithIncumbent("P04");
      const proposal = proposalFor(match, "r12-4", [
        { playerRef: "P12", roleIntention: "CB", rationale: "x", requestedAction: "INCLUDE" },
        { playerRef: "P06", roleIntention: "W", rationale: "x", requestedAction: "INCLUDE" },
        { playerRef: "P07", roleIntention: "W", rationale: "x", requestedAction: "INCLUDE" },
        { playerRef: "P08", roleIntention: "ST", rationale: "x", requestedAction: "INCLUDE" },
        { playerRef: "P11", roleIntention: "CM", rationale: "x", requestedAction: "ALTERNATIVE_TO", alternativeToPlayerRef: "P04" }, // LIBERO — unsupported everywhere
      ]);
      const outcome = validateSquadProposal(match, proposal);
      const issue = outcome.blockingIssues.find((i) => i.code === "ALTERNATIVE_TARGET_NOT_REPLACED" && i.playerRef === "P11");
      expect(issue).toBeDefined();
      expect(issue?.message).toMatch(/positional-suitability threshold/i);
      expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
    });

    it("R12.5 (regression): a replacement targeting a protected assignment remains rejected", () => {
      const scenario = INVALID_SCENARIOS.find((s) => s.id === "protected-violation")!;
      const outcome = validateSquadProposal(scenario.match, scenario.proposal);
      expect(outcome.blockingIssues.some((i) => i.code === "PROTECTED_ASSIGNMENT_VIOLATION")).toBe(true);
      expect(outcome.blockingIssues.some((i) => i.code === "ALTERNATIVE_TARGET_NOT_REPLACED")).toBe(false); // rejected at L1, never reaches the new check
    });

    it("R12.6 (regression): unknown, unassigned, self-referential, and ambiguous targets remain rejected before the new check runs", () => {
      const { match, proposal } = buildValidLeagueProposal();
      for (const [alternativeToPlayerRef, expectedCode] of [
        ["P999", "UNKNOWN_ALTERNATIVE_TARGET"],
        ["P02", "ALTERNATIVE_TARGET_NOT_ASSIGNED"],
        ["P09", "SELF_REPLACEMENT"],
      ] as const) {
        const withAlt = { ...proposal, intentions: [...proposal.intentions, { playerRef: "P09", roleIntention: "W", rationale: "x", requestedAction: "ALTERNATIVE_TO" as const, alternativeToPlayerRef }] };
        const outcome = validateSquadProposal(match, withAlt);
        expect(outcome.blockingIssues.some((i) => i.code === expectedCode)).toBe(true);
        expect(outcome.blockingIssues.some((i) => i.code === "ALTERNATIVE_TARGET_NOT_REPLACED")).toBe(false);
      }
    });

    it("R12.7: multiple conflicting alternatives targeting one existing assignment cannot silently all succeed", () => {
      const match = leagueMatchWithIncumbent("P04");
      const proposal = proposalFor(match, "r12-7", [
        { playerRef: "P06", roleIntention: "W", rationale: "x", requestedAction: "INCLUDE" },
        { playerRef: "P07", roleIntention: "W", rationale: "x", requestedAction: "INCLUDE" },
        { playerRef: "P08", roleIntention: "ST", rationale: "x", requestedAction: "INCLUDE" },
        { playerRef: "P10", roleIntention: "CM", rationale: "x", requestedAction: "ALTERNATIVE_TO", alternativeToPlayerRef: "P04" },
        { playerRef: "P02", roleIntention: "CM", rationale: "x", requestedAction: "ALTERNATIVE_TO", alternativeToPlayerRef: "P04" },
      ]);
      const outcome = validateSquadProposal(match, proposal);
      const notReplacedFor = outcome.blockingIssues.filter((i) => i.code === "ALTERNATIVE_TARGET_NOT_REPLACED" && (i.playerRef === "P10" || i.playerRef === "P02"));
      // At most one of the two competing requests can ever occupy slot-cm — at least one must fail.
      expect(notReplacedFor.length).toBeGreaterThanOrEqual(1);
      expect(outcome.disposition).not.toBe("VALID_ALTERNATIVE");
    });

    it("R12.8: an ordinary INCLUDE intention is never subject to replacement-specific requirements", () => {
      const { match, proposal } = buildValidLeagueProposal();
      const outcome = validateSquadProposal(match, proposal);
      expect(outcome.blockingIssues.some((i) => i.code === "ALTERNATIVE_TARGET_NOT_REPLACED")).toBe(false);
    });

    it("R12.10: provider-claimed fields cannot override an unfulfilled replacement", () => {
      const match = leagueMatchWithIncumbent("P04");
      const proposal = proposalFor(match, "r12-10", [
        { playerRef: "P12", roleIntention: "CB", rationale: "x", requestedAction: "INCLUDE" },
        { playerRef: "P06", roleIntention: "W", rationale: "x", requestedAction: "INCLUDE" },
        { playerRef: "P07", roleIntention: "W", rationale: "x", requestedAction: "INCLUDE" },
        {
          playerRef: "P09",
          roleIntention: "ST",
          rationale: "x",
          requestedAction: "ALTERNATIVE_TO",
          alternativeToPlayerRef: "P04",
          claimedEligible: true,
          claimedReadyToApply: true,
          claimedFormationCoverage: "complete",
        },
      ]);
      const outcome = validateSquadProposal(match, proposal);
      expect(outcome.blockingIssues.some((i) => i.code === "ALTERNATIVE_TARGET_NOT_REPLACED" && i.playerRef === "P09")).toBe(true);
      expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
    });
  });

  describe("E08-R13: an empty formation is never treated as successfully validated", () => {
    it("R13.1: a completely empty formation with no intentions is INVALID_ALTERNATIVE with NO_EXACT_FORMATION_CONTEXT", () => {
      const { match } = buildValidLeagueProposal();
      const emptyMatch = withMatch(match, { slots: [], existingAssignments: [] });
      const proposal = emptyProposal(emptyMatch, "r13-1");
      const outcome = validateSquadProposal(emptyMatch, proposal);
      // PR #867 remediation (E08-R13): previously the `NO_EXACT_FORMATION_CONTEXT` check required
      // `match.slots.length > 0`, so a totally empty formation (zero slots at all) fell through
      // with zero blocking issues and zero warnings — VALID_ALTERNATIVE, despite validating nothing.
      expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
      expect(outcome.blockingIssues.some((i) => i.code === "NO_EXACT_FORMATION_CONTEXT")).toBe(true);
      expect(outcome.requiredExactSlotCount).toBe(0);
    });

    it("R13.2: a completely empty formation with otherwise-eligible proposed intentions still never resolves VALID_ALTERNATIVE", () => {
      const { match } = buildValidLeagueProposal();
      const emptyMatch = withMatch(match, { slots: [], existingAssignments: [] });
      const proposal: SquadProposalPayload = {
        proposalId: "prop-r13-2",
        matchRef: emptyMatch.matchRef,
        generatedAtUtc: "2026-11-30T10:00:00.000Z",
        inputFingerprint: computeFixtureFingerprint(emptyMatch),
        sourceClass: "SIMULATED_STRUCTURED_OUTPUT",
        intentions: [
          { playerRef: "P06", roleIntention: "W", rationale: "x", requestedAction: "INCLUDE" },
          { playerRef: "P07", roleIntention: "W", rationale: "x", requestedAction: "INCLUDE" },
        ],
      };
      const outcome = validateSquadProposal(emptyMatch, proposal);
      expect(outcome.disposition).not.toBe("VALID_ALTERNATIVE");
      expect(outcome.blockingIssues.some((i) => i.code === "NO_EXACT_FORMATION_CONTEXT")).toBe(true);
    });

    it("R13.3: an all-FREE formation remains invalid for automatic exact coverage (unchanged, confirmatory)", () => {
      const scenario = INVALID_SCENARIOS.find((s) => s.id === "no-formation-context")!;
      const outcome = validateSquadProposal(scenario.match, scenario.proposal);
      expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
      expect(outcome.blockingIssues.some((i) => i.code === "NO_EXACT_FORMATION_CONTEXT")).toBe(true);
    });

    it("R13.4: a formation containing only invalid/duplicate slots cannot resolve VALID_ALTERNATIVE (unchanged, confirmatory)", () => {
      const { match } = buildValidLeagueProposal();
      // Every slot relabelled to DEFENSIVE_MIDFIELDER — a depth no cell in this 7-a-side formation
      // (GK/DEF/MID/FWD rows only, no DM row) satisfies, so every slot becomes contradictory; none
      // is FREE, so none is a deliberate manual-only exclusion either.
      const allContradictory = match.slots.map((s) => ({ ...s, roleType: "DEFENSIVE_MIDFIELDER" as const }));
      const changedMatch = withMatch(match, { slots: allContradictory, existingAssignments: [] });
      const proposal = emptyProposal(changedMatch, "r13-4");
      const outcome = validateSquadProposal(changedMatch, proposal);
      expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");
      expect(outcome.requiredExactSlotCount).toBe(0);
      expect(outcome.coveredSimultaneously).toBe(false);
    });

    it("R13.5: a valid, fully covered formation still resolves VALID_ALTERNATIVE (regression)", () => {
      const { match, proposal } = buildValidLeagueProposal();
      const outcome = validateSquadProposal(match, proposal);
      expect(outcome.disposition).toBe("VALID_ALTERNATIVE");
      expect(outcome.requiredExactSlotCount).toBeGreaterThan(0);
      expect(outcome.coveredSimultaneously).toBe(true);
    });

    it("R13.6: an empty formation never reports coveredSimultaneously: true", () => {
      const { match } = buildValidLeagueProposal();
      const emptyMatch = withMatch(match, { slots: [], existingAssignments: [] });
      const proposal = emptyProposal(emptyMatch, "r13-6");
      const outcome = validateSquadProposal(emptyMatch, proposal);
      expect(outcome.coveredSimultaneously).toBe(false);
    });
  });
});
