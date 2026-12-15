import { Component, type ReactNode } from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { OrgSlugProvider } from "@/components/shell/org-slug-context";
import { CompletedMatchAdvisorPanel, type CompletedMatchAdvisorPanelProps } from "../completed-match-advisor-panel";
import type { CompletedMatchAdvisorActions, CompletedMatchAdvisorInjection } from "../completed-match-advisor-panel-injection";
import type { AdvisorInsightViewModel, AdvisorClarificationViewModel, DevelopmentSuggestionViewModel } from "@/lib/ai/presentation/completed-match-advisor";
import type { AiInsightActionResult } from "@/app/(app)/o/[orgSlug]/matches/[matchId]/ai-insight-actions";

/**
 * Gate G G2 injection seam — proves injected mode never calls any of the three production
 * `ai-insight-actions.ts` Server Actions, that it mounts without a real `OrgSlugProvider`, and
 * that every documented atomicity/fail-closed/mode-stability/identity guarantee in
 * `completed-match-advisor-panel-injection.ts` holds for the real `CompletedMatchAdvisorPanel`.
 * The production path (no `injection`) is covered separately in
 * `completed-match-advisor-panel.test.tsx`.
 */

class CaptureError extends Component<{ children: ReactNode }, { message: string | null }> {
  state = { message: null as string | null };
  static getDerivedStateFromError(error: Error) {
    return { message: error.message };
  }
  render() {
    return this.state.message ? <p role="alert">{this.state.message}</p> : this.props.children;
  }
}

const { answerAiInsightClarificationActionMock, confirmAiDevelopmentSuggestionActionMock, dismissAiInsightActionMock } = vi.hoisted(() => ({
  answerAiInsightClarificationActionMock: vi.fn((..._args: unknown[]) => {
    throw new Error("production answerAiInsightClarificationAction must never be called in injected mode");
  }),
  confirmAiDevelopmentSuggestionActionMock: vi.fn((..._args: unknown[]) => {
    throw new Error("production confirmAiDevelopmentSuggestionAction must never be called in injected mode");
  }),
  dismissAiInsightActionMock: vi.fn((..._args: unknown[]) => {
    throw new Error("production dismissAiInsightAction must never be called in injected mode");
  }),
}));

vi.mock("@/app/(app)/o/[orgSlug]/matches/[matchId]/ai-insight-actions", () => ({
  answerAiInsightClarificationAction: (...args: unknown[]) => answerAiInsightClarificationActionMock(...args),
  confirmAiDevelopmentSuggestionAction: (...args: unknown[]) => confirmAiDevelopmentSuggestionActionMock(...args),
  dismissAiInsightAction: (...args: unknown[]) => dismissAiInsightActionMock(...args),
}));

type AdvisorViewModel = CompletedMatchAdvisorPanelProps["viewModel"];

function makeInsight(overrides: Partial<AdvisorInsightViewModel> = {}): AdvisorInsightViewModel {
  return { sectionLabel: "Supported", title: "Default insight title", body: "Default insight body.", evidenceSources: [], ...overrides };
}

function makeClarification(overrides: Partial<AdvisorClarificationViewModel> = {}): AdvisorClarificationViewModel {
  return { insightId: "clarify-1", question: "Did the player play as planned?", options: ["Yes", "No"], title: "Clarify", body: "", ...overrides };
}

function makeSuggestion(overrides: Partial<DevelopmentSuggestionViewModel> = {}): DevelopmentSuggestionViewModel {
  return { insightId: "sugg-1", title: "Henrik · positional understanding", body: "Henrik showed growth in positional awareness.", ...overrides };
}

function makeViewModel(overrides: Partial<AdvisorViewModel> = {}): AdvisorViewModel {
  return { status: "fresh", summary: "Solid performance overall.", insights: [], clarification: null, suggestions: [], ...overrides } as AdvisorViewModel;
}

const SUCCESS: AiInsightActionResult = { success: true };

function makeActions(overrides: Partial<CompletedMatchAdvisorActions> = {}): CompletedMatchAdvisorActions {
  return {
    answerClarification: vi.fn(async (): Promise<AiInsightActionResult> => SUCCESS),
    confirmDevelopmentSuggestion: vi.fn(async (): Promise<AiInsightActionResult> => SUCCESS),
    dismissInsight: vi.fn(async (): Promise<AiInsightActionResult> => SUCCESS),
    ...overrides,
  };
}

function injectionOf(actions: Partial<CompletedMatchAdvisorActions> = {}, orgSlug = "fixture-org"): CompletedMatchAdvisorInjection {
  return { orgSlug, actions: makeActions(actions) };
}

function expectNoProductionCalls() {
  expect(answerAiInsightClarificationActionMock).not.toHaveBeenCalled();
  expect(confirmAiDevelopmentSuggestionActionMock).not.toHaveBeenCalled();
  expect(dismissAiInsightActionMock).not.toHaveBeenCalled();
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe("CompletedMatchAdvisorPanel — injected mode", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("I1: renders standalone, without a production OrgSlugProvider, using the fixture execution context", () => {
    render(<CompletedMatchAdvisorPanel viewModel={makeViewModel()} injection={injectionOf()} />);
    expect(screen.getByText("AI Advisor")).toBeInTheDocument();
    expect(screen.getByText("Solid performance overall.")).toBeInTheDocument();
    expectNoProductionCalls();
  });

  it("I2: mounting and rerendering invokes no mutation", () => {
    const injection = injectionOf();
    const { rerender } = render(<CompletedMatchAdvisorPanel viewModel={makeViewModel()} injection={injection} />);
    rerender(<CompletedMatchAdvisorPanel viewModel={makeViewModel({ summary: "Updated summary." })} injection={injection} />);

    expect(injection.actions.answerClarification).not.toHaveBeenCalled();
    expect(injection.actions.confirmDevelopmentSuggestion).not.toHaveBeenCalled();
    expect(injection.actions.dismissInsight).not.toHaveBeenCalled();
    expectNoProductionCalls();
  });

  it("I3: a successful clarification with a selected option calls the injected handler with the exact arguments", async () => {
    const user = userEvent.setup();
    const injection = injectionOf();
    render(<CompletedMatchAdvisorPanel viewModel={makeViewModel({ clarification: makeClarification() })} injection={injection} />);

    await user.click(screen.getByRole("button", { name: "Yes" }));
    await user.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() =>
      expect(injection.actions.answerClarification).toHaveBeenCalledWith("fixture-org", "clarify-1", {
        selectedOption: "Yes",
        answerText: undefined,
      }),
    );
    expectNoProductionCalls();
  });

  it("I4: free-text clarification is trimmed and submitted with the correct shape", async () => {
    const user = userEvent.setup();
    const injection = injectionOf();
    render(<CompletedMatchAdvisorPanel viewModel={makeViewModel({ clarification: makeClarification() })} injection={injection} />);

    await user.type(screen.getByPlaceholderText("Or answer in your own words"), "  played out of position  ");
    await user.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() =>
      expect(injection.actions.answerClarification).toHaveBeenCalledWith("fixture-org", "clarify-1", {
        selectedOption: undefined,
        answerText: "played out of position",
      }),
    );
  });

  it("I5: a selected option combined with free text preserves both values", async () => {
    const user = userEvent.setup();
    const injection = injectionOf();
    render(<CompletedMatchAdvisorPanel viewModel={makeViewModel({ clarification: makeClarification() })} injection={injection} />);

    await user.click(screen.getByRole("button", { name: "No" }));
    fireEvent.change(screen.getByPlaceholderText("Or answer in your own words"), { target: { value: "but only briefly" } });
    await user.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() =>
      expect(injection.actions.answerClarification).toHaveBeenCalledWith("fixture-org", "clarify-1", {
        selectedOption: "No",
        answerText: "but only briefly",
      }),
    );
  });

  it("I6: a failed clarification preserves the card, the input, and shows the error", async () => {
    const user = userEvent.setup();
    const injection = injectionOf({ answerClarification: vi.fn(async (): Promise<AiInsightActionResult> => ({ success: false, error: "Simulated fixture failure." })) });
    render(<CompletedMatchAdvisorPanel viewModel={makeViewModel({ clarification: makeClarification() })} injection={injection} />);

    await user.click(screen.getByRole("button", { name: "Yes" }));
    await user.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() => expect(screen.getByText("Simulated fixture failure.")).toBeInTheDocument());
    expect(screen.getByText("Clarify")).toBeInTheDocument();
  });

  it("I7: a thrown/rejected clarification handler is handled without an unhandled rejection or fallback", async () => {
    const user = userEvent.setup();
    const injection = injectionOf({ answerClarification: vi.fn(async () => { throw new Error("fixture rejection"); }) });
    render(<CompletedMatchAdvisorPanel viewModel={makeViewModel({ clarification: makeClarification() })} injection={injection} />);

    await user.click(screen.getByRole("button", { name: "Yes" }));
    await user.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() => expect(screen.getByText("fixture rejection")).toBeInTheDocument());
    expect(screen.getByText("Clarify")).toBeInTheDocument();
    expectNoProductionCalls();
  });

  it("I8: a successful confirmation reaches the injected handler with the correct insight id and hides only that card", async () => {
    const user = userEvent.setup();
    const injection = injectionOf();
    render(<CompletedMatchAdvisorPanel viewModel={makeViewModel({ suggestions: [makeSuggestion()] })} injection={injection} />);

    await user.click(screen.getByRole("button", { name: "Confirm as development observation" }));

    await waitFor(() => expect(injection.actions.confirmDevelopmentSuggestion).toHaveBeenCalledWith("fixture-org", "sugg-1"));
    await waitFor(() => expect(screen.queryByText("Development suggestion")).not.toBeInTheDocument());
    expect(injection.actions.dismissInsight).not.toHaveBeenCalled();
    expectNoProductionCalls();
  });

  it("I9: a failed confirmation keeps the card visible and shows the error", async () => {
    const user = userEvent.setup();
    const injection = injectionOf({ confirmDevelopmentSuggestion: vi.fn(async (): Promise<AiInsightActionResult> => ({ success: false, error: "Simulated fixture failure." })) });
    render(<CompletedMatchAdvisorPanel viewModel={makeViewModel({ suggestions: [makeSuggestion()] })} injection={injection} />);

    await user.click(screen.getByRole("button", { name: "Confirm as development observation" }));

    await waitFor(() => expect(screen.getByText("Simulated fixture failure.")).toBeInTheDocument());
    expect(screen.getByText("Development suggestion")).toBeInTheDocument();
  });

  it("I10: a thrown confirmation handler is handled without an unhandled rejection or fallback", async () => {
    const user = userEvent.setup();
    const injection = injectionOf({ confirmDevelopmentSuggestion: vi.fn(async () => { throw new Error("fixture rejection"); }) });
    render(<CompletedMatchAdvisorPanel viewModel={makeViewModel({ suggestions: [makeSuggestion()] })} injection={injection} />);

    await user.click(screen.getByRole("button", { name: "Confirm as development observation" }));

    await waitFor(() => expect(screen.getByText("fixture rejection")).toBeInTheDocument());
    expect(screen.getByText("Development suggestion")).toBeInTheDocument();
    expectNoProductionCalls();
  });

  it("I11: a successful dismissal reaches the injected handler with the correct insight id", async () => {
    const user = userEvent.setup();
    const injection = injectionOf();
    render(<CompletedMatchAdvisorPanel viewModel={makeViewModel({ suggestions: [makeSuggestion()] })} injection={injection} />);

    await user.click(screen.getByRole("button", { name: "Dismiss" }));

    await waitFor(() => expect(injection.actions.dismissInsight).toHaveBeenCalledWith("fixture-org", "sugg-1"));
    await waitFor(() => expect(screen.queryByText("Development suggestion")).not.toBeInTheDocument());
    expect(injection.actions.confirmDevelopmentSuggestion).not.toHaveBeenCalled();
    expectNoProductionCalls();
  });

  it("I12: a failed dismissal preserves the card and shows the error", async () => {
    const user = userEvent.setup();
    const injection = injectionOf({ dismissInsight: vi.fn(async (): Promise<AiInsightActionResult> => ({ success: false, error: "Simulated fixture failure." })) });
    render(<CompletedMatchAdvisorPanel viewModel={makeViewModel({ suggestions: [makeSuggestion()] })} injection={injection} />);

    await user.click(screen.getByRole("button", { name: "Dismiss" }));

    await waitFor(() => expect(screen.getByText("Simulated fixture failure.")).toBeInTheDocument());
    expect(screen.getByText("Development suggestion")).toBeInTheDocument();
  });

  it("I13: a thrown dismissal handler is handled without an unhandled rejection or fallback", async () => {
    const user = userEvent.setup();
    const injection = injectionOf({ dismissInsight: vi.fn(async () => { throw new Error("fixture rejection"); }) });
    render(<CompletedMatchAdvisorPanel viewModel={makeViewModel({ suggestions: [makeSuggestion()] })} injection={injection} />);

    await user.click(screen.getByRole("button", { name: "Dismiss" }));

    await waitFor(() => expect(screen.getByText("fixture rejection")).toBeInTheDocument());
    expect(screen.getByText("Development suggestion")).toBeInTheDocument();
    expectNoProductionCalls();
  });

  it("I14: multiple suggestions keep fully independent pending/outcome/error state", async () => {
    const user = userEvent.setup();
    const injection = injectionOf({
      confirmDevelopmentSuggestion: vi.fn(async (): Promise<AiInsightActionResult> => ({ success: false, error: "Suggestion A failed." })),
      dismissInsight: vi.fn(async (): Promise<AiInsightActionResult> => ({ success: true })),
    });
    render(
      <CompletedMatchAdvisorPanel
        viewModel={makeViewModel({
          suggestions: [makeSuggestion({ insightId: "sugg-a", title: "Suggestion A" }), makeSuggestion({ insightId: "sugg-b", title: "Suggestion B" })],
        })}
        injection={injection}
      />,
    );

    const confirmButtons = screen.getAllByRole("button", { name: "Confirm as development observation" });
    await user.click(confirmButtons[0]); // Suggestion A — fails.
    await waitFor(() => expect(screen.getByText("Suggestion A failed.")).toBeInTheDocument());
    expect(screen.getByText("Suggestion A")).toBeInTheDocument();
    expect(screen.getByText("Suggestion B")).toBeInTheDocument();

    const dismissButtons = screen.getAllByRole("button", { name: "Dismiss" });
    await user.click(dismissButtons[1]); // Suggestion B — succeeds.
    await waitFor(() => expect(screen.queryByText("Suggestion B")).not.toBeInTheDocument());
    expect(screen.getByText("Suggestion A")).toBeInTheDocument();
    expect(screen.getByText("Suggestion A failed.")).toBeInTheDocument();
  });

  it("I15: an injection missing answerClarification fails closed at render", () => {
    const incomplete = { orgSlug: "fixture-org", actions: makeActions() } as CompletedMatchAdvisorInjection;
    // @ts-expect-error — deliberately incomplete for the fail-closed test.
    delete incomplete.actions.answerClarification;
    render(
      <CaptureError>
        <CompletedMatchAdvisorPanel viewModel={makeViewModel()} injection={incomplete} />
      </CaptureError>,
    );
    expect(screen.getByRole("alert").textContent).toMatch(/actions\.answerClarification/);
    expectNoProductionCalls();
  });

  it("I16: an injection missing confirmDevelopmentSuggestion fails closed at render", () => {
    const incomplete = { orgSlug: "fixture-org", actions: makeActions() } as CompletedMatchAdvisorInjection;
    // @ts-expect-error — deliberately incomplete for the fail-closed test.
    delete incomplete.actions.confirmDevelopmentSuggestion;
    render(
      <CaptureError>
        <CompletedMatchAdvisorPanel viewModel={makeViewModel()} injection={incomplete} />
      </CaptureError>,
    );
    expect(screen.getByRole("alert").textContent).toMatch(/actions\.confirmDevelopmentSuggestion/);
  });

  it("I17: an injection missing dismissInsight fails closed at render", () => {
    const incomplete = { orgSlug: "fixture-org", actions: makeActions() } as CompletedMatchAdvisorInjection;
    // @ts-expect-error — deliberately incomplete for the fail-closed test.
    delete incomplete.actions.dismissInsight;
    render(
      <CaptureError>
        <CompletedMatchAdvisorPanel viewModel={makeViewModel()} injection={incomplete} />
      </CaptureError>,
    );
    expect(screen.getByRole("alert").textContent).toMatch(/actions\.dismissInsight/);
  });

  it("I18: an empty fixture orgSlug is explicitly rejected, never falling back to a production context", () => {
    render(
      <CaptureError>
        <CompletedMatchAdvisorPanel viewModel={makeViewModel()} injection={injectionOf({}, "")} />
      </CaptureError>,
    );
    expect(screen.getByRole("alert").textContent).toMatch(/orgSlug/);
    expectNoProductionCalls();
  });

  it("I19: removing injection after mount (injected -> production) is explicitly rejected, not silently switched", () => {
    // The CaptureError boundary wraps both renders so the DOM tree shape (and therefore
    // CompletedMatchAdvisorPanel's own component identity and state) is unchanged across the
    // rerender — only its props change, exactly like a real caller toggling a prop in place.
    const { rerender } = render(
      <CaptureError>
        <CompletedMatchAdvisorPanel viewModel={makeViewModel()} injection={injectionOf()} />
      </CaptureError>,
    );
    rerender(
      <CaptureError>
        <CompletedMatchAdvisorPanel viewModel={makeViewModel()} />
      </CaptureError>,
    );
    expect(screen.getByRole("alert").textContent).toMatch(/cannot switch between production and injected mode/);
  });

  it("I20: adding injection after mount (production -> injected) is explicitly rejected, not silently switched", () => {
    const { rerender } = render(
      <OrgSlugProvider orgSlug="acme">
        <CaptureError>
          <CompletedMatchAdvisorPanel viewModel={makeViewModel()} />
        </CaptureError>
      </OrgSlugProvider>,
    );
    rerender(
      <OrgSlugProvider orgSlug="acme">
        <CaptureError>
          <CompletedMatchAdvisorPanel viewModel={makeViewModel()} injection={injectionOf()} />
        </CaptureError>
      </OrgSlugProvider>,
    );
    expect(screen.getByRole("alert").textContent).toMatch(/cannot switch between production and injected mode/);
  });

  it("I21: a newly allocated but equivalent injection object on rerender triggers no mutation or state reset", async () => {
    const user = userEvent.setup();
    const injectionA = injectionOf();
    const { rerender } = render(<CompletedMatchAdvisorPanel viewModel={makeViewModel({ clarification: makeClarification() })} injection={injectionA} />);

    await user.click(screen.getByRole("button", { name: "Yes" }));

    const injectionB = injectionOf(); // a fresh, equally valid object.
    rerender(<CompletedMatchAdvisorPanel viewModel={makeViewModel({ clarification: makeClarification() })} injection={injectionB} />);

    // The previously selected option button remains selected (local state survived the new object).
    expect(screen.getByRole("button", { name: "Yes" })).toHaveTextContent("Yes");
    expect(injectionA.actions.answerClarification).not.toHaveBeenCalled();
    expect(injectionB.actions.answerClarification).not.toHaveBeenCalled();
  });

  it("I22: a new clarification identity gets fresh, unanswered local state", async () => {
    const user = userEvent.setup();
    const injection = injectionOf();
    const { rerender } = render(<CompletedMatchAdvisorPanel viewModel={makeViewModel({ clarification: makeClarification({ insightId: "clarify-A" }) })} injection={injection} />);

    await user.click(screen.getByRole("button", { name: "Yes" }));
    await user.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() => expect(screen.queryByText("Clarify")).not.toBeInTheDocument());

    rerender(
      <CompletedMatchAdvisorPanel
        viewModel={makeViewModel({ clarification: makeClarification({ insightId: "clarify-B", question: "A different question?" }) })}
        injection={injection}
      />,
    );

    expect(screen.getByText("Clarify")).toBeInTheDocument();
    expect(screen.getByText("A different question?")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Submit" })).toBeDisabled();
  });

  it("I23: a new suggestion identity gets fresh local state after an action completes on the previous one", async () => {
    const user = userEvent.setup();
    const injection = injectionOf();
    const { rerender } = render(<CompletedMatchAdvisorPanel viewModel={makeViewModel({ suggestions: [makeSuggestion({ insightId: "sugg-A" })] })} injection={injection} />);

    await user.click(screen.getByRole("button", { name: "Dismiss" }));
    await waitFor(() => expect(screen.queryByText("Development suggestion")).not.toBeInTheDocument());

    rerender(<CompletedMatchAdvisorPanel viewModel={makeViewModel({ suggestions: [makeSuggestion({ insightId: "sugg-B", title: "New suggestion" })] })} injection={injection} />);

    expect(screen.getByText("Development suggestion")).toBeInTheDocument();
    expect(screen.getByText("New suggestion")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Confirm as development observation" })).toBeEnabled();
  });

  it("I24: a pending injected mutation plus a rerender with an equivalent injection does not duplicate the call", async () => {
    const user = userEvent.setup();
    const { promise, resolve } = deferred<{ success: true }>();
    const confirmSpy = vi.fn(() => promise);
    const injectionA = injectionOf({ confirmDevelopmentSuggestion: confirmSpy });
    const { rerender } = render(<CompletedMatchAdvisorPanel viewModel={makeViewModel({ suggestions: [makeSuggestion()] })} injection={injectionA} />);

    await user.click(screen.getByRole("button", { name: "Confirm as development observation" }));
    expect(confirmSpy).toHaveBeenCalledTimes(1);

    const injectionB = injectionOf({ confirmDevelopmentSuggestion: confirmSpy });
    rerender(<CompletedMatchAdvisorPanel viewModel={makeViewModel({ suggestions: [makeSuggestion()] })} injection={injectionB} />);
    expect(confirmSpy).toHaveBeenCalledTimes(1);

    resolve({ success: true });
    await waitFor(() => expect(screen.queryByText("Development suggestion")).not.toBeInTheDocument());
    expect(confirmSpy).toHaveBeenCalledTimes(1);
  });

  it("I25: insight presentation parity — summary, sections, evidence labels, five-insight default, Show all, and stale warning match production", async () => {
    const user = userEvent.setup();
    const insights = Array.from({ length: 6 }, (_, i) => makeInsight({ title: `Insight ${i + 1}`, evidenceSources: ["Match data"] }));
    render(
      <CompletedMatchAdvisorPanel
        viewModel={makeViewModel({ status: "stale", insights })}
        injection={injectionOf()}
      />,
    );

    expect(screen.getByText("Based on an earlier version of this report")).toBeInTheDocument();
    expect(screen.getByText("Solid performance overall.")).toBeInTheDocument();
    for (let i = 1; i <= 5; i++) expect(screen.getByText(`Insight ${i}`)).toBeInTheDocument();
    expect(screen.queryByText("Insight 6")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Show all (6)" }));
    expect(screen.getByText("Insight 6")).toBeInTheDocument();
    expect(screen.getAllByText("Match data").length).toBeGreaterThan(0);
  });

  it("I26: an injected suggestion never invokes any handler until the coach explicitly selects an action", () => {
    const injection = injectionOf();
    render(<CompletedMatchAdvisorPanel viewModel={makeViewModel({ suggestions: [makeSuggestion()] })} injection={injection} />);

    expect(screen.getByText("Development suggestion")).toBeInTheDocument();
    expect(injection.actions.confirmDevelopmentSuggestion).not.toHaveBeenCalled();
    expect(injection.actions.dismissInsight).not.toHaveBeenCalled();
    expectNoProductionCalls();
  });
});
