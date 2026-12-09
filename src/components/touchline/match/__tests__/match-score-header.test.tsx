import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MatchScoreHeader } from "../match-score-header";
import { buildMatchPresentation } from "@/lib/matches/match-presentation";

// Issue #853 regression: MatchScoreHeader is the Match Details page header ("Match headers |
// Final-state truth" in the cross-surface audit) — a DRAFT report filled in before kickoff has
// passed must never render as a confirmed "FT" result.
describe("MatchScoreHeader", () => {
  it("never shows FT for a played match (kicked off, no report)", () => {
    const presentation = buildMatchPresentation({
      id: "m1",
      teamName: "Rød",
      opponentName: "Graabein United",
      isHome: true,
      kickoffAt: new Date("2027-03-13T12:40:00Z"),
      lifecycleStatus: "played",
    });
    render(<MatchScoreHeader presentation={presentation} />);
    expect(screen.queryByText(/^FT/)).not.toBeInTheDocument();
    expect(screen.getByText("Played")).toBeInTheDocument();
  });

  it("never shows FT for a report_incomplete match, even though its draft score stays visible", () => {
    const presentation = buildMatchPresentation({
      id: "m1",
      teamName: "Rød",
      opponentName: "Graabein United",
      isHome: true,
      kickoffAt: new Date("2027-03-13T12:40:00Z"),
      lifecycleStatus: "report_incomplete",
      ownGoals: 2,
      opponentGoals: 0,
      outcome: "WON",
    });
    render(<MatchScoreHeader presentation={presentation} />);
    expect(screen.queryByText(/^FT/)).not.toBeInTheDocument();
    expect(screen.getByText("Report incomplete")).toBeInTheDocument();
    expect(screen.getByText("2 : 0")).toBeInTheDocument();
  });

  it("shows FT and the real score for a done result", () => {
    const presentation = buildMatchPresentation({
      id: "m1",
      teamName: "Rød",
      opponentName: "Graabein United",
      isHome: true,
      kickoffAt: new Date("2027-03-13T12:40:00Z"),
      lifecycleStatus: "done",
      ownGoals: 2,
      opponentGoals: 0,
      outcome: "WON",
    });
    render(<MatchScoreHeader presentation={presentation} />);
    expect(screen.getByText(/^FT/)).toBeInTheDocument();
    expect(screen.getByText("2 : 0")).toBeInTheDocument();
  });

  // AU-A1 (Gate F's disclosed A02 gap): a cancelled match's own-production header (Follow Live's
  // framed scoreboard) must show "Cancelled" and an em dash, never FT, never a fabricated score
  // or outcome, and never a live/awaiting-report reading.
  it("shows Cancelled and an em dash for a cancelled match, never FT or a fabricated score", () => {
    const presentation = buildMatchPresentation({
      id: "m1",
      teamName: "Rød",
      opponentName: "Graabein United",
      isHome: true,
      kickoffAt: new Date("2027-03-13T12:40:00Z"),
      lifecycleStatus: "cancelled",
      ownGoals: 2,
      opponentGoals: 0,
      outcome: "WON",
      cancelledReason: "Waterlogged pitch",
    });
    render(<MatchScoreHeader presentation={presentation} />);
    expect(screen.getByText("Cancelled")).toBeInTheDocument();
    expect(screen.getByText("—")).toBeInTheDocument();
    expect(screen.queryByText(/^FT/)).not.toBeInTheDocument();
    expect(screen.queryByText("2 : 0")).not.toBeInTheDocument();
    expect(screen.queryByText("LIVE")).not.toBeInTheDocument();
  });

  it("preserves correct home/away team identity for a cancelled match", () => {
    const presentation = buildMatchPresentation({
      id: "m1",
      teamName: "Rød",
      opponentName: "Graabein United",
      isHome: false,
      kickoffAt: new Date("2027-03-13T12:40:00Z"),
      lifecycleStatus: "cancelled",
    });
    render(<MatchScoreHeader presentation={presentation} />);
    expect(screen.getByText("Graabein United")).toBeInTheDocument();
    expect(screen.getByText("Rød")).toBeInTheDocument();
  });
});
