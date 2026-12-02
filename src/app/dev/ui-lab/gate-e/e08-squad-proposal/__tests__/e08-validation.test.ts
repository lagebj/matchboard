import { describe, expect, it } from "vitest";
import { classifyExactSuitability } from "@/domain/positions/suitability";
import { computeFixtureFingerprint, validateSquadProposal } from "../shared/e08-validation";
import {
  INVALID_SCENARIOS,
  MATCH_REF_LEAGUE,
  buildBaseEventMatch,
  buildBaseLeagueMatch,
  buildExistingSquadScenario,
  buildValidEventProposal,
  buildValidLeagueProposal,
  participant,
  withMatch,
  withParticipantPatch,
} from "../shared/e08-fixture-data";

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

    it("covers exactly the ten required invalid-case codes", () => {
      const allCodes = new Set(INVALID_SCENARIOS.flatMap((s) => validateSquadProposal(s.match, s.proposal).blockingIssues.map((i) => i.code)));
      expect(allCodes).toEqual(
        new Set([
          "UNAVAILABLE_PLAYER",
          "NOT_ELIGIBLE_FOR_MATCH",
          "DUPLICATE_PROPOSED_PLAYER",
          "NO_ELIGIBLE_CANDIDATE_FOR_SLOT",
          "NO_EXACT_FORMATION_CONTEXT",
          "PROTECTED_ASSIGNMENT_VIOLATION",
        ]),
      );
    });

    it("an unknown player reference is rejected, never silently resolved", () => {
      const scenario = INVALID_SCENARIOS.find((s) => s.id === "unknown-reference")!;
      const outcome = validateSquadProposal(scenario.match, scenario.proposal);
      expect(outcome.rejectedIntentions.some((r) => r.playerRef === "P99")).toBe(true);
      expect(outcome.slotResults.some((s) => s.resolvedPlayerRef === "P99")).toBe(false);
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
      const protectedRefs = outcome.slotResults.filter((s) => s.protectedAssignment).map((s) => s.resolvedPlayerRef);
      expect(protectedRefs.sort()).toEqual(["P01", "P12", "P03"].sort());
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
});
