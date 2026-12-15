import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { OrgSlugProvider } from "@/components/shell/org-slug-context";
import { CompletedMatchAdvisorPanel, type CompletedMatchAdvisorPanelProps } from "../completed-match-advisor-panel";
import type { AdvisorInsightViewModel, AdvisorClarificationViewModel, DevelopmentSuggestionViewModel } from "@/lib/ai/presentation/completed-match-advisor";

/**
 * Gate G G2 — `CompletedMatchAdvisorPanel` production mode (no `injection`). Proves the real
 * `ai-insight-actions.ts` Server Actions are used, with the correct arguments, and that the
 * existing presentation hierarchy, freshness, five-insight default, evidence labels, pending and
 * error behaviour all hold unchanged. The injected path is covered in
 * `completed-match-advisor-panel-injected.test.tsx`.
 */

const { answerAiInsightClarificationActionMock, confirmAiDevelopmentSuggestionActionMock, dismissAiInsightActionMock } = vi.hoisted(() => ({
  answerAiInsightClarificationActionMock: vi.fn(async (..._args: unknown[]): Promise<unknown> => ({ success: true })),
  confirmAiDevelopmentSuggestionActionMock: vi.fn(async (..._args: unknown[]): Promise<unknown> => ({ success: true })),
  dismissAiInsightActionMock: vi.fn(async (..._args: unknown[]): Promise<unknown> => ({ success: true })),
}));

vi.mock("@/app/(app)/o/[orgSlug]/matches/[matchId]/ai-insight-actions", () => ({
  answerAiInsightClarificationAction: (...args: unknown[]) => answerAiInsightClarificationActionMock(...args),
  confirmAiDevelopmentSuggestionAction: (...args: unknown[]) => confirmAiDevelopmentSuggestionActionMock(...args),
  dismissAiInsightAction: (...args: unknown[]) => dismissAiInsightActionMock(...args),
}));

type AdvisorViewModel = CompletedMatchAdvisorPanelProps["viewModel"];

function makeInsight(overrides: Partial<AdvisorInsightViewModel> = {}): AdvisorInsightViewModel {
  return {
    sectionLabel: "Supported",
    title: "Default insight title",
    body: "Default insight body.",
    evidenceSources: [],
    ...overrides,
  };
}

function makeClarification(overrides: Partial<AdvisorClarificationViewModel> = {}): AdvisorClarificationViewModel {
  return {
    insightId: "clarify-1",
    question: "Did the player play as planned?",
    options: ["Yes", "No"],
    title: "Clarify",
    body: "",
    ...overrides,
  };
}

function makeSuggestion(overrides: Partial<DevelopmentSuggestionViewModel> = {}): DevelopmentSuggestionViewModel {
  return {
    insightId: "sugg-1",
    title: "Henrik · positional understanding",
    body: "Henrik showed growth in positional awareness.",
    ...overrides,
  };
}

function makeViewModel(overrides: Partial<AdvisorViewModel> = {}): AdvisorViewModel {
  return {
    status: "fresh",
    summary: "Solid performance overall.",
    insights: [],
    clarification: null,
    suggestions: [],
    ...overrides,
  } as AdvisorViewModel;
}

function renderPanel(viewModel: AdvisorViewModel) {
  return render(
    <OrgSlugProvider orgSlug="acme">
      <CompletedMatchAdvisorPanel viewModel={viewModel} />
    </OrgSlugProvider>,
  );
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe("CompletedMatchAdvisorPanel — production mode", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("P1: renders a fresh review's heading, summary, and insights with no mutation during render", () => {
    renderPanel(makeViewModel({ status: "fresh", insights: [makeInsight({ title: "Insight A" })] }));

    expect(screen.getByText("AI Advisor")).toBeInTheDocument();
    expect(screen.getByText("Post-match review")).toBeInTheDocument();
    expect(screen.getByText("Solid performance overall.")).toBeInTheDocument();
    expect(screen.getByText("Insight A")).toBeInTheDocument();
    expect(screen.queryByText(/Based on an earlier version/)).not.toBeInTheDocument();
    expect(answerAiInsightClarificationActionMock).not.toHaveBeenCalled();
    expect(confirmAiDevelopmentSuggestionActionMock).not.toHaveBeenCalled();
    expect(dismissAiInsightActionMock).not.toHaveBeenCalled();
  });

  it("P2: renders the stale-review warning for a stale view model", () => {
    renderPanel(makeViewModel({ status: "stale" }));
    expect(screen.getByText("Based on an earlier version of this report")).toBeInTheDocument();
  });

  it("P3: shows only the first five insights by default", () => {
    const insights = Array.from({ length: 7 }, (_, i) => makeInsight({ title: `Insight ${i + 1}` }));
    renderPanel(makeViewModel({ insights }));

    for (let i = 1; i <= 5; i++) expect(screen.getByText(`Insight ${i}`)).toBeInTheDocument();
    expect(screen.queryByText("Insight 6")).not.toBeInTheDocument();
    expect(screen.queryByText("Insight 7")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Show all (7)" })).toBeInTheDocument();
  });

  it("P4: 'Show all' reveals every insight in supplied order", async () => {
    const user = userEvent.setup();
    const insights = Array.from({ length: 7 }, (_, i) => makeInsight({ title: `Insight ${i + 1}` }));
    renderPanel(makeViewModel({ insights }));

    await user.click(screen.getByRole("button", { name: "Show all (7)" }));
    for (let i = 1; i <= 7; i++) expect(screen.getByText(`Insight ${i}`)).toBeInTheDocument();
  });

  it("P5: displays the exact supplied evidence-source labels", () => {
    renderPanel(
      makeViewModel({
        insights: [makeInsight({ evidenceSources: ["Match data", "Coach observation"] })],
      }),
    );
    expect(screen.getByText("Match data · Coach observation")).toBeInTheDocument();
  });

  it("P6: shows no clarification or suggestion card when absent", () => {
    renderPanel(makeViewModel());
    expect(screen.queryByText("Clarify")).not.toBeInTheDocument();
    expect(screen.queryByText("Development suggestion")).not.toBeInTheDocument();
  });

  it("P7: a successful clarification calls the production action with orgSlug, insightId, and the trimmed answer", async () => {
    const user = userEvent.setup();
    renderPanel(makeViewModel({ clarification: makeClarification() }));

    await user.click(screen.getByRole("button", { name: "Yes" }));
    await user.type(screen.getByPlaceholderText("Or answer in your own words"), "  extra context  ");
    await user.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() =>
      expect(answerAiInsightClarificationActionMock).toHaveBeenCalledWith("acme", "clarify-1", {
        selectedOption: "Yes",
        answerText: "extra context",
      }),
    );
    await waitFor(() => expect(screen.queryByText("Clarify")).not.toBeInTheDocument());
  });

  it("P8: a failed clarification preserves the card and shows the error", async () => {
    const user = userEvent.setup();
    answerAiInsightClarificationActionMock.mockResolvedValueOnce({ success: false, error: "This clarification is no longer available." });
    renderPanel(makeViewModel({ clarification: makeClarification() }));

    await user.click(screen.getByRole("button", { name: "Yes" }));
    await user.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() => expect(screen.getByText("This clarification is no longer available.")).toBeInTheDocument());
    expect(screen.getByText("Clarify")).toBeInTheDocument();
  });

  it("P9: a successful suggestion confirmation calls the production action with orgSlug and insightId, hiding only that card", async () => {
    const user = userEvent.setup();
    renderPanel(makeViewModel({ suggestions: [makeSuggestion()] }));

    await user.click(screen.getByRole("button", { name: "Confirm as development observation" }));

    await waitFor(() => expect(confirmAiDevelopmentSuggestionActionMock).toHaveBeenCalledWith("acme", "sugg-1"));
    await waitFor(() => expect(screen.queryByText("Development suggestion")).not.toBeInTheDocument());
    expect(dismissAiInsightActionMock).not.toHaveBeenCalled();
  });

  it("P10: a failed suggestion confirmation keeps the card visible and shows the error", async () => {
    const user = userEvent.setup();
    confirmAiDevelopmentSuggestionActionMock.mockResolvedValueOnce({ success: false, error: "This suggestion is no longer available." });
    renderPanel(makeViewModel({ suggestions: [makeSuggestion()] }));

    await user.click(screen.getByRole("button", { name: "Confirm as development observation" }));

    await waitFor(() => expect(screen.getByText("This suggestion is no longer available.")).toBeInTheDocument());
    expect(screen.getByText("Development suggestion")).toBeInTheDocument();
  });

  it("P11: a successful dismissal calls the production action with orgSlug and insightId", async () => {
    const user = userEvent.setup();
    renderPanel(makeViewModel({ suggestions: [makeSuggestion()] }));

    await user.click(screen.getByRole("button", { name: "Dismiss" }));

    await waitFor(() => expect(dismissAiInsightActionMock).toHaveBeenCalledWith("acme", "sugg-1"));
    await waitFor(() => expect(screen.queryByText("Development suggestion")).not.toBeInTheDocument());
    expect(confirmAiDevelopmentSuggestionActionMock).not.toHaveBeenCalled();
  });

  it("P12: a failed dismissal keeps the card visible and shows the error", async () => {
    const user = userEvent.setup();
    dismissAiInsightActionMock.mockResolvedValueOnce({ success: false, error: "This suggestion is no longer available." });
    renderPanel(makeViewModel({ suggestions: [makeSuggestion()] }));

    await user.click(screen.getByRole("button", { name: "Dismiss" }));

    await waitFor(() => expect(screen.getByText("This suggestion is no longer available.")).toBeInTheDocument());
    expect(screen.getByText("Development suggestion")).toBeInTheDocument();
  });

  it("P13: a thrown clarification action produces a controlled error without an unhandled rejection", async () => {
    const user = userEvent.setup();
    answerAiInsightClarificationActionMock.mockRejectedValueOnce(new Error("network down"));
    renderPanel(makeViewModel({ clarification: makeClarification() }));

    await user.click(screen.getByRole("button", { name: "Yes" }));
    await user.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() => expect(screen.getByText("network down")).toBeInTheDocument());
    expect(screen.getByText("Clarify")).toBeInTheDocument();
  });

  it("P13b: a thrown confirmation action produces a controlled error and keeps the card", async () => {
    const user = userEvent.setup();
    confirmAiDevelopmentSuggestionActionMock.mockRejectedValueOnce(new Error("network down"));
    renderPanel(makeViewModel({ suggestions: [makeSuggestion()] }));

    await user.click(screen.getByRole("button", { name: "Confirm as development observation" }));

    await waitFor(() => expect(screen.getByText("network down")).toBeInTheDocument());
    expect(screen.getByText("Development suggestion")).toBeInTheDocument();
  });

  it("P13c: a thrown dismissal action produces a controlled error and keeps the card", async () => {
    const user = userEvent.setup();
    dismissAiInsightActionMock.mockRejectedValueOnce(new Error("network down"));
    renderPanel(makeViewModel({ suggestions: [makeSuggestion()] }));

    await user.click(screen.getByRole("button", { name: "Dismiss" }));

    await waitFor(() => expect(screen.getByText("network down")).toBeInTheDocument());
    expect(screen.getByText("Development suggestion")).toBeInTheDocument();
  });

  it("P14: disables a card's own controls while its action is pending, without affecting an unrelated card", async () => {
    const user = userEvent.setup();
    const { promise, resolve } = deferred<{ success: true }>();
    confirmAiDevelopmentSuggestionActionMock.mockReturnValueOnce(promise);
    renderPanel(makeViewModel({ suggestions: [makeSuggestion({ insightId: "sugg-a" }), makeSuggestion({ insightId: "sugg-b", title: "Other suggestion" })] }));

    const confirmButtons = screen.getAllByRole("button", { name: "Confirm as development observation" });
    await user.click(confirmButtons[0]);

    expect(confirmButtons[0]).toBeDisabled();
    expect(confirmButtons[1]).toBeEnabled();

    resolve({ success: true });
    await waitFor(() => expect(confirmButtons[0]).not.toBeInTheDocument());
    expect(screen.getByText("Other suggestion")).toBeInTheDocument();
  });

  it("combined selected-option and free-text clarification input preserves both in the payload", async () => {
    const user = userEvent.setup();
    renderPanel(makeViewModel({ clarification: makeClarification() }));

    await user.click(screen.getByRole("button", { name: "Yes" }));
    fireEvent.change(screen.getByPlaceholderText("Or answer in your own words"), { target: { value: "also played out of position" } });
    await user.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() =>
      expect(answerAiInsightClarificationActionMock).toHaveBeenCalledWith("acme", "clarify-1", {
        selectedOption: "Yes",
        answerText: "also played out of position",
      }),
    );
  });
});
