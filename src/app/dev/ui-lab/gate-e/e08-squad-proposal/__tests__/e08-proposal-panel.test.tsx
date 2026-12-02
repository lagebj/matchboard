import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "@/lib/theme/theme-provider";
import { computeFixtureFingerprint, validateSquadProposal } from "../shared/e08-validation";
import { buildBaseLeagueMatch, withMatch, withParticipantPatch } from "../shared/e08-fixture-data";
import { E08ExactSlotValidation, E08FreeSlotAssignments, E08ProposedChanges } from "../shared/e08-proposal-panel";
import type { FixtureMatchContext, SquadProposalPayload } from "../shared/e08-fixture-types";

/**
 * PR #867 remediation, Round 5 (E08-R11/E08-R12) — none of the four shipped candidates currently
 * exercise a non-rejected `ALTERNATIVE_TO` or a `FREE`-slot protected assignment, so this proves
 * the new UI logic genuinely renders the required distinctions directly, against real computed
 * `ProposalValidationOutcome`s (never hand-fabricated ones), rather than leaving it unverified.
 */
function renderWithTheme(children: React.ReactNode) {
  return render(<ThemeProvider>{children}</ThemeProvider>);
}

function leagueMatchWithIncumbent(incumbentRef: string): FixtureMatchContext {
  const base = buildBaseLeagueMatch();
  return withMatch(base, {
    existingAssignments: [...base.existingAssignments, { slotId: "slot-cm", playerRef: incumbentRef, protected: false, source: "AUTO" as const }],
  });
}

function proposalFor(match: FixtureMatchContext, idSuffix: string, intentions: SquadProposalPayload["intentions"]): SquadProposalPayload {
  return {
    proposalId: `prop-${idSuffix}`,
    matchRef: match.matchRef,
    generatedAtUtc: "2026-11-30T10:00:00.000Z",
    inputFingerprint: computeFixtureFingerprint(match),
    sourceClass: "SIMULATED_STRUCTURED_OUTPUT",
    intentions,
  };
}

describe("E08ProposedChanges — ALTERNATIVE_TO fulfilled vs. unfulfilled (E08-R12)", () => {
  it("shows 'Requested replacement of ...' and 'Replacement fulfilled' when the substitution actually occurred", () => {
    const match = leagueMatchWithIncumbent("P02"); // weak incumbent (PLAUSIBLE)
    const proposal = proposalFor(match, "panel-fulfilled", [
      { playerRef: "P06", roleIntention: "W", rationale: "x", requestedAction: "INCLUDE" },
      { playerRef: "P07", roleIntention: "W", rationale: "x", requestedAction: "INCLUDE" },
      { playerRef: "P08", roleIntention: "ST", rationale: "x", requestedAction: "INCLUDE" },
      { playerRef: "P04", roleIntention: "CM", rationale: "x", requestedAction: "ALTERNATIVE_TO", alternativeToPlayerRef: "P02" }, // NATURAL — wins the slot
    ]);
    const outcome = validateSquadProposal(match, proposal);
    expect(outcome.disposition).toBe("VALID_ALTERNATIVE"); // sanity: this is the fulfilled case

    renderWithTheme(<E08ProposedChanges match={match} proposal={proposal} outcome={outcome} />);
    // Regex matching, not an exact string: the "Requested replacement of ..." text shares a
    // <span> with " · role intent: CM" as sibling text nodes, so the element's full textContent
    // never equals the shorter literal — a known getByText exact-match pitfall.
    expect(screen.getByText(/Requested replacement of P02/)).toBeInTheDocument();
    expect(screen.getByText("Replacement fulfilled — now occupies slot-cm.")).toBeInTheDocument();
  });

  it("shows the specific unfulfilled reason when the requested substitution did not occur", () => {
    const match = leagueMatchWithIncumbent("P04"); // strong (NATURAL) incumbent
    const proposal = proposalFor(match, "panel-unfulfilled", [
      { playerRef: "P12", roleIntention: "CB", rationale: "x", requestedAction: "INCLUDE" },
      { playerRef: "P06", roleIntention: "W", rationale: "x", requestedAction: "INCLUDE" },
      { playerRef: "P07", roleIntention: "W", rationale: "x", requestedAction: "INCLUDE" },
      { playerRef: "P02", roleIntention: "CM", rationale: "x", requestedAction: "ALTERNATIVE_TO", alternativeToPlayerRef: "P04" }, // PLAUSIBLE — loses to the NATURAL incumbent
    ]);
    const outcome = validateSquadProposal(match, proposal);
    expect(outcome.disposition).toBe("INVALID_ALTERNATIVE"); // sanity: this is the unfulfilled case

    renderWithTheme(<E08ProposedChanges match={match} proposal={proposal} outcome={outcome} />);
    expect(screen.getByText(/Requested replacement of P04/)).toBeInTheDocument();
    expect(screen.getByText(/Replacement not fulfilled:.*retained/i)).toBeInTheDocument();
  });
});

describe("E08FreeSlotAssignments — protected assignments on FREE slots (E08-R11)", () => {
  function withFreeSlotProtectedAssignment(match: FixtureMatchContext, playerRef: string): FixtureMatchContext {
    return withMatch(match, {
      slots: [...match.slots, { slotId: "slot-free-panel-test", roleType: "FREE" as const, gridX: 0, gridY: 5, label: "Free bench slot" }],
      existingAssignments: [...match.existingAssignments, { slotId: "slot-free-panel-test", playerRef, protected: true, source: "MANUAL" as const }],
    });
  }

  it("renders nothing when there is no FREE-slot protected assignment (the default shape of every shipped candidate)", () => {
    const match = buildBaseLeagueMatch();
    const proposal = proposalFor(match, "panel-no-free", []);
    const outcome = validateSquadProposal(match, proposal);
    const { container } = renderWithTheme(<E08FreeSlotAssignments match={match} outcome={outcome} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows a valid FREE-slot protected assignment as a manual-only placement, never claiming automatic eligibility", () => {
    const base = buildBaseLeagueMatch();
    const match = withFreeSlotProtectedAssignment(base, "P09");
    const proposal = proposalFor(match, "panel-free-valid", []);
    const outcome = validateSquadProposal(match, proposal);
    // Other exact slots are legitimately unresolved with no proposed intentions at all — that is
    // unrelated to this assertion. What matters here is that the FREE slot itself raises nothing.
    expect(outcome.blockingIssues.some((i) => i.slotId === "slot-free-panel-test")).toBe(false);
    expect(outcome.freeSlotProtectedAssignments[0]?.protectedAssignmentStatus).toBe("MANUAL_OVERRIDE_AUTHORISED");

    renderWithTheme(<E08FreeSlotAssignments match={match} outcome={outcome} />);
    expect(screen.getByText("Sander Bakke")).toBeInTheDocument();
    // PR #867 remediation (E08-R14): a FREE slot has no exact target role, so no positional-
    // suitability threshold is ever evaluated for it — the exact-slot wording below falsely
    // implied one had been. Replaced with explicit, honest wording naming what WAS checked
    // (participant integrity + match eligibility) and what was NOT (positional suitability).
    expect(screen.getByText("Protected manual assignment. Match eligibility verified. No exact positional suitability assessment applies.")).toBeInTheDocument();
    expect(screen.queryByText(/below the automatic threshold/i)).not.toBeInTheDocument();
  });

  it("shows an invalid FREE-slot protected assignment (unavailable player) with a clear explanation", () => {
    const base = buildBaseLeagueMatch();
    const withFreeSlot = withFreeSlotProtectedAssignment(base, "P09");
    const match = withParticipantPatch(withFreeSlot, "P09", { availableForMatch: false });
    const proposal = proposalFor(match, "panel-free-invalid", []);
    const outcome = validateSquadProposal(match, proposal);
    expect(outcome.disposition).toBe("INVALID_ALTERNATIVE");

    renderWithTheme(<E08FreeSlotAssignments match={match} outcome={outcome} />);
    expect(screen.getByText("Sander Bakke")).toBeInTheDocument();
    expect(screen.getByText(/requires manual review/i)).toBeInTheDocument();
  });
});

describe("E08ExactSlotValidation — exact-slot manual overrides keep their ADR-0129 wording (E08-R14 regression)", () => {
  it("an exact-slot DEVELOPMENTAL-tier protected assignment still shows the 'below the automatic threshold' explanation, unaffected by the FREE-slot wording change", () => {
    const base = buildBaseLeagueMatch();
    // P04 (CM-primary) protected at slot-st (derives CF — the matrix's "ST" bucket): CM->ST
    // scores 45, DEVELOPMENTAL (30-49), not automatically eligible — a real, deterministic
    // ADR-0129 manual-override case at a genuine exact slot, never a FREE one.
    const match = withMatch(base, {
      existingAssignments: [...base.existingAssignments, { slotId: "slot-st", playerRef: "P04", protected: true, source: "MANUAL" as const }],
    });
    const proposal = proposalFor(match, "exact-developmental", []);
    const outcome = validateSquadProposal(match, proposal);
    const stSlot = outcome.slotResults.find((s) => s.slotId === "slot-st");
    expect(stSlot?.protectedAssignmentStatus).toBe("MANUAL_OVERRIDE_AUTHORISED");
    expect(stSlot?.tier).toBe("DEVELOPMENTAL");

    renderWithTheme(<E08ExactSlotValidation match={match} outcome={outcome} />);
    expect(screen.getByText(/manual placement below the automatic threshold/i)).toBeInTheDocument();
  });
});
