import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { OperationalMatchCard } from "../operational-match-card";
import { buildMatchPresentation } from "@/lib/matches/match-presentation";

describe("OperationalMatchCard", () => {
  it("never claims RESULT for a report_incomplete (draft) match, even though its draft score stays visible", () => {
    const presentation = buildMatchPresentation({
      id: "m1",
      teamName: "Rød",
      opponentName: "Graabein United",
      isHome: true,
      kickoffAt: new Date("2027-03-13T12:40:00Z"),
      lifecycleStatus: "report_incomplete",
      ownGoals: 3,
      opponentGoals: 1,
      outcome: "WON",
    });
    render(<OperationalMatchCard presentation={presentation} />);
    expect(screen.getByText("3 : 1")).toBeInTheDocument();
    expect(screen.queryByText("RESULT")).not.toBeInTheDocument();
  });

  it("shows RESULT and the real score for a done match", () => {
    const presentation = buildMatchPresentation({
      id: "m1",
      teamName: "Rød",
      opponentName: "Graabein United",
      isHome: true,
      kickoffAt: new Date("2027-03-13T12:40:00Z"),
      lifecycleStatus: "done",
      ownGoals: 3,
      opponentGoals: 1,
      outcome: "WON",
    });
    render(<OperationalMatchCard presentation={presentation} />);
    expect(screen.getByText("RESULT")).toBeInTheDocument();
    expect(screen.getByText("3 : 1")).toBeInTheDocument();
  });

  // AU-A1 (Gate F's disclosed A02 gap): a cancelled match must show CANCELLED, an em dash, no
  // fabricated score, and never the live/awaiting-report kickers this component also renders.
  it("shows CANCELLED and an em dash for a cancelled match, never a fabricated score or outcome", () => {
    const presentation = buildMatchPresentation({
      id: "m1",
      teamName: "Rød",
      opponentName: "Graabein United",
      isHome: true,
      kickoffAt: new Date("2027-03-13T12:40:00Z"),
      lifecycleStatus: "cancelled",
      ownGoals: 3,
      opponentGoals: 1,
      outcome: "WON",
      cancelledReason: "Waterlogged pitch",
    });
    render(<OperationalMatchCard presentation={presentation} />);
    expect(screen.getByText("CANCELLED")).toBeInTheDocument();
    expect(screen.getByText("—")).toBeInTheDocument();
    expect(screen.queryByText("3 : 1")).not.toBeInTheDocument();
    expect(screen.queryByText("RESULT")).not.toBeInTheDocument();
    expect(screen.queryByText("LIVE")).not.toBeInTheDocument();
    expect(screen.queryByText("REPORT NEEDED")).not.toBeInTheDocument();
  });

  it("preserves correct home/away team identity and own-team marking for a cancelled match", () => {
    const presentation = buildMatchPresentation({
      id: "m1",
      teamName: "Rød",
      opponentName: "Graabein United",
      isHome: false,
      kickoffAt: new Date("2027-03-13T12:40:00Z"),
      lifecycleStatus: "cancelled",
    });
    render(<OperationalMatchCard presentation={presentation} href="/matches/m1" />);
    expect(screen.getByText("Graabein United")).toBeInTheDocument();
    expect(screen.getByText("Rød")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /open match/i })).toHaveAttribute("href", "/matches/m1");
  });
});
