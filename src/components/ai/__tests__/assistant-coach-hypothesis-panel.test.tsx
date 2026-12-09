import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { OrgSlugProvider } from "@/components/shell/org-slug-context";
import { AssistantCoachHypothesisPanel, type AssistantCoachHypothesisViewModel } from "../assistant-coach-hypothesis-panel";

const confirmMock = vi.fn();
const dismissMock = vi.fn();

vi.mock("@/app/(app)/o/[orgSlug]/players/[playerId]/assistant-coach-actions", () => ({
  confirmAssistantCoachHypothesisAction: (...args: unknown[]) => confirmMock(...args),
  dismissAssistantCoachHypothesisAction: (...args: unknown[]) => dismissMock(...args),
}));

/**
 * Assistant Coach hypothesis display (ADR-0155 B7 / ADR-0157 C5). Covers the spec's own required
 * test: "AI hypothesis is visibly distinct and does not mutate without confirmation" — the panel
 * must label itself explicitly, cite its evidence, and must never call either action until the
 * coach presses a button.
 */

function makeHypothesis(overrides: Partial<AssistantCoachHypothesisViewModel> = {}): AssistantCoachHypothesisViewModel {
  return {
    id: "hyp1",
    statement: "This player's recent matches suggest a growing fit at left centre-back.",
    uncertainty: "MEDIUM",
    supportingRefs: [{ kind: "DERIVED_TREND", id: "t1" }],
    contradictingRefs: [],
    missingEvidence: ["More recorded minutes at this position."],
    ...overrides,
  };
}

function renderPanel(hypotheses: AssistantCoachHypothesisViewModel[]) {
  return render(
    <OrgSlugProvider orgSlug="acme">
      <AssistantCoachHypothesisPanel hypotheses={hypotheses} />
    </OrgSlugProvider>,
  );
}

describe("AssistantCoachHypothesisPanel", () => {
  it("renders nothing when there are no hypotheses", () => {
    const { container } = renderPanel([]);
    expect(container).toBeEmptyDOMElement();
  });

  it("labels itself distinctly as an AI hypothesis, never a confirmed fact, and never calls either action before a coach acts", () => {
    renderPanel([makeHypothesis()]);

    expect(screen.getByText("Assistant Coach hypothesis")).toBeInTheDocument();
    expect(screen.getByText(/not a confirmed fact/i)).toBeInTheDocument();
    expect(screen.getByText(/This player's recent matches suggest a growing fit/)).toBeInTheDocument();
    expect(screen.getByText(/Missing evidence:/)).toBeInTheDocument();
    expect(confirmMock).not.toHaveBeenCalled();
    expect(dismissMock).not.toHaveBeenCalled();
  });

  it("promotes only after the coach supplies a focus and presses Promote — never automatically", async () => {
    confirmMock.mockResolvedValue({ success: true });
    renderPanel([makeHypothesis()]);

    const promoteButton = screen.getByRole("button", { name: /promote to development focus/i });
    expect(promoteButton).toBeDisabled(); // no focus typed yet.

    fireEvent.change(screen.getByLabelText(/development focus to record if promoted/i), {
      target: { value: "Composure receiving under pressure" },
    });
    expect(promoteButton).toBeEnabled();

    fireEvent.click(promoteButton);
    await waitFor(() => expect(confirmMock).toHaveBeenCalledWith("acme", "hyp1", "Composure receiving under pressure"));
    expect(dismissMock).not.toHaveBeenCalled();

    await waitFor(() => expect(screen.queryByText("Assistant Coach hypothesis")).not.toBeInTheDocument());
  });

  it("dismisses without requiring a focus, and never promotes as a side effect", async () => {
    dismissMock.mockResolvedValue({ success: true });
    renderPanel([makeHypothesis({ id: "hyp2" })]);

    fireEvent.click(screen.getByRole("button", { name: /dismiss/i }));
    await waitFor(() => expect(dismissMock).toHaveBeenCalledWith("acme", "hyp2"));
    expect(confirmMock).not.toHaveBeenCalled();
  });

  it("shows the action's own error without hiding the card", async () => {
    confirmMock.mockResolvedValue({ success: false, error: "This hypothesis is no longer available." });
    renderPanel([makeHypothesis({ id: "hyp3" })]);

    fireEvent.change(screen.getByLabelText(/development focus to record if promoted/i), { target: { value: "Focus text" } });
    fireEvent.click(screen.getByRole("button", { name: /promote to development focus/i }));

    await waitFor(() => expect(screen.getByText("This hypothesis is no longer available.")).toBeInTheDocument());
    expect(screen.getByText("Assistant Coach hypothesis")).toBeInTheDocument();
  });

  /**
   * Gate G AU-A8 verification: the injection seam (Gate C W3 remediation) exists specifically so
   * a non-production caller never touches the real, authenticated Server Actions. Production
   * itself never passes `actions` — this proves the fixture-mode path is fully exclusive of the
   * production-mode path, not merely that both exist.
   */
  it("uses the supplied actions override exclusively and never calls the real Server Actions", async () => {
    const fixtureConfirm = vi.fn().mockResolvedValue({ success: true });
    const fixtureDismiss = vi.fn().mockResolvedValue({ success: true });

    render(
      <OrgSlugProvider orgSlug="acme">
        <AssistantCoachHypothesisPanel
          hypotheses={[makeHypothesis({ id: "hyp-fixture" })]}
          actions={{ confirm: fixtureConfirm, dismiss: fixtureDismiss }}
        />
      </OrgSlugProvider>,
    );

    fireEvent.change(screen.getByLabelText(/development focus to record if promoted/i), { target: { value: "Fixture focus" } });
    fireEvent.click(screen.getByRole("button", { name: /promote to development focus/i }));

    await waitFor(() => expect(fixtureConfirm).toHaveBeenCalledWith("hyp-fixture", "Fixture focus"));
    expect(confirmMock).not.toHaveBeenCalled();
    expect(dismissMock).not.toHaveBeenCalled();
    expect(fixtureDismiss).not.toHaveBeenCalled();
  });

  it("uses the supplied dismiss override exclusively and never calls the real Server Action", async () => {
    const fixtureConfirm = vi.fn().mockResolvedValue({ success: true });
    const fixtureDismiss = vi.fn().mockResolvedValue({ success: true });

    render(
      <OrgSlugProvider orgSlug="acme">
        <AssistantCoachHypothesisPanel
          hypotheses={[makeHypothesis({ id: "hyp-fixture-2" })]}
          actions={{ confirm: fixtureConfirm, dismiss: fixtureDismiss }}
        />
      </OrgSlugProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: /dismiss/i }));

    await waitFor(() => expect(fixtureDismiss).toHaveBeenCalledWith("hyp-fixture-2"));
    expect(dismissMock).not.toHaveBeenCalled();
    expect(confirmMock).not.toHaveBeenCalled();
    expect(fixtureConfirm).not.toHaveBeenCalled();
  });

  it("recovers to a usable card after a fixture action reports failure, without falsely reporting success", async () => {
    const fixtureConfirm = vi.fn().mockResolvedValue({ success: false, error: "Simulated fixture failure." });
    render(
      <OrgSlugProvider orgSlug="acme">
        <AssistantCoachHypothesisPanel
          hypotheses={[makeHypothesis({ id: "hyp-fixture-3" })]}
          actions={{ confirm: fixtureConfirm, dismiss: vi.fn() }}
        />
      </OrgSlugProvider>,
    );

    fireEvent.change(screen.getByLabelText(/development focus to record if promoted/i), { target: { value: "Focus" } });
    fireEvent.click(screen.getByRole("button", { name: /promote to development focus/i }));

    await waitFor(() => expect(screen.getByText("Simulated fixture failure.")).toBeInTheDocument());
    expect(screen.getByText("Assistant Coach hypothesis")).toBeInTheDocument();
    expect(confirmMock).not.toHaveBeenCalled();
  });

  /**
   * Evidence-source labelling (AU-A8 §6): `EvidenceRef.kind` is the fallback label authority
   * whenever a ref carries no explicit `label`. Each kind must render its own distinct,
   * honest label — never collapse two different kinds into the same displayed text, and never
   * fall back to a raw enum value when a human-readable label exists for that kind.
   */
  it("renders each evidence-ref kind's own distinct human-readable label, supporting and contradicting alike", () => {
    renderPanel([
      makeHypothesis({
        id: "hyp-evidence",
        supportingRefs: [
          { kind: "HUMAN_ASSESSMENT", id: "a1" },
          { kind: "ACTUAL_POSITION_INTERVAL", id: "a2" },
        ],
        contradictingRefs: [{ kind: "QUALITATIVE_OBSERVATION", id: "c1" }],
      }),
    ]);

    expect(screen.getByText(/Supporting evidence: coach assessment, actual position record/)).toBeInTheDocument();
    expect(screen.getByText(/Contradicting: coach observation/)).toBeInTheDocument();
  });

  it("prefers an explicit evidence-ref label over its kind-derived fallback", () => {
    renderPanel([
      makeHypothesis({
        id: "hyp-evidence-label",
        supportingRefs: [{ kind: "DERIVED_TREND", id: "t1", label: "Role-seconds trend (last 5 weeks)" }],
      }),
    ]);

    expect(screen.getByText(/Supporting evidence: Role-seconds trend \(last 5 weeks\)/)).toBeInTheDocument();
  });
});
