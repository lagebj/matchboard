import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { TodayPlanningAttention } from "../today-planning-attention";
import type { PlanIntegritySignal } from "@/lib/selection/compute-plan-integrity";

// AU-A2 (Gate G G1, A03-S1/S4): secondary plan-integrity signals previously dropped
// `classificationReason` entirely — the one inspectable-reason gap this unit closes. The primary
// signal already shows its reason via `TodayDecisionWhy` (today-composition.ts), so this is the
// remaining real production gap for Today's decision-anatomy grammar.

function makeSignal(overrides: Partial<PlanIntegritySignal> = {}): PlanIntegritySignal {
  return {
    idempotencyKey: "SQUAD_BELOW_MINIMUM|round-1|match-1||",
    kind: "BLOCKED",
    ruleCode: "SQUAD_BELOW_MINIMUM",
    matchRoundId: "round-1",
    matchId: "match-1",
    title: "Blocked: Blue is below minimum squad size",
    currentState: "5 players selected. Minimum accepted squad size is 7.",
    consequence: "The match cannot be finalised normally until the squad reaches minimum size.",
    classificationReason: "Squad below configured minimum accepted size",
    primaryActionLabel: "Review squad",
    primaryActionTarget: "/rounds/round-1",
    ...overrides,
  };
}

describe("TodayPlanningAttention — inspectable reason (AU-A2, Gate G G1)", () => {
  it("shows the real classificationReason alongside the consequence for each signal", () => {
    render(<TodayPlanningAttention signals={[makeSignal()]} orgUrl={(path) => `/o/test-org${path}`} />);
    expect(screen.getByText("The match cannot be finalised normally until the squad reaches minimum size.")).toBeInTheDocument();
    expect(screen.getByText(/squad below configured minimum accepted size/i)).toBeInTheDocument();
  });

  it("renders nothing when there are no signals", () => {
    const { container } = render(<TodayPlanningAttention signals={[]} orgUrl={(path) => path} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("links the action to the real primaryActionTarget via orgUrl, never a synthetic destination", () => {
    render(<TodayPlanningAttention signals={[makeSignal()]} orgUrl={(path) => `/o/test-org${path}`} />);
    const link = screen.getByRole("link", { name: /review squad/i });
    expect(link).toHaveAttribute("href", "/o/test-org/rounds/round-1");
  });
});
