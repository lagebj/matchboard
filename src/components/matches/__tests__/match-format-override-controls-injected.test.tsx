import { Component, type ReactNode } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MatchFormatOverrideControls } from "../match-format-override-controls";
import type { MatchFormatOverrideInjection, MatchFormatOverrideResult } from "../match-format-override-controls-injection";
import type { MatchFormatDefinition } from "@/lib/live-match/match-format";

/**
 * Gate G G2 injection seam — proves injected mode never calls the production
 * `updateMatchFormatOverrideAction` Server Action, and that every documented
 * initial-state/mutation-result/error/pending/identity/frozen behaviour in
 * `match-format-override-controls-injection.ts` holds for the real `MatchFormatOverrideControls`.
 * The production path (no `injection`) is covered separately in
 * `match-format-override-controls.test.tsx`.
 */

// Mirrors `coaching-intent-selector-injected.test.tsx`'s `CaptureError`: a thrown render-time
// error (fail-closed validation, or a mode switch after mount) is asserted through an error
// boundary rather than `expect(() => render(...)).toThrow()`, which is not reliable across
// `rerender`.
class CaptureError extends Component<{ children: ReactNode }, { message: string | null }> {
  state = { message: null as string | null };
  static getDerivedStateFromError(error: Error) {
    return { message: error.message };
  }
  render() {
    return this.state.message ? <p role="alert">{this.state.message}</p> : this.props.children;
  }
}

const { updateMatchFormatOverrideActionMock } = vi.hoisted(() => ({
  updateMatchFormatOverrideActionMock: vi.fn((..._args: unknown[]) => {
    throw new Error("production updateMatchFormatOverrideAction must never be called in injected mode");
  }),
}));

vi.mock("@/app/(app)/matches/actions", () => ({
  updateMatchFormatOverrideAction: (...args: unknown[]) => updateMatchFormatOverrideActionMock(...args),
}));

const INHERITED = { numberOfPeriods: 2, periodDurationMinutes: 25, breakDurationMinutes: 10 };
const MATCH_OVERRIDE = { numberOfPeriods: 2, periodDurationMinutes: 30, breakDurationMinutes: 5 };

function injectionOf(
  update: MatchFormatOverrideInjection["update"] = vi.fn(
    async (_m, format): Promise<MatchFormatOverrideResult> => ({ success: true, format }),
  ),
): MatchFormatOverrideInjection {
  return { update };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe("MatchFormatOverrideControls — injected mode", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("I1: no injected or production call happens on mount", () => {
    const update = vi.fn();
    render(
      <MatchFormatOverrideControls
        matchId="fixture-match-1"
        matchOverride={null}
        inheritedFormat={INHERITED}
        liveReportingStarted={false}
        frozenFormat={null}
        injection={injectionOf(update)}
      />,
    );
    expect(update).not.toHaveBeenCalled();
    expect(updateMatchFormatOverrideActionMock).not.toHaveBeenCalled();
  });

  it("I2: a successful injected save receives the exact match id and complete format, production action unused", async () => {
    const user = userEvent.setup();
    const update = vi.fn(
      async (_m: string, format: MatchFormatDefinition | null): Promise<MatchFormatOverrideResult> => ({
        success: true,
        format,
      }),
    );
    render(
      <MatchFormatOverrideControls
        matchId="fixture-match-1"
        matchOverride={null}
        inheritedFormat={INHERITED}
        liveReportingStarted={false}
        frozenFormat={null}
        injection={injectionOf(update)}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.selectOptions(screen.getByRole("combobox"), "2");
    const spinbuttons = screen.getAllByRole("spinbutton");
    fireEvent.change(spinbuttons[0], { target: { value: "30" } });
    fireEvent.change(spinbuttons[1], { target: { value: "8" } });
    await user.click(screen.getByRole("button", { name: "Use this match format" }));

    await waitFor(() =>
      expect(update).toHaveBeenCalledWith("fixture-match-1", {
        numberOfPeriods: 2,
        periodDurationMinutes: 30,
        breakDurationMinutes: 8,
      }),
    );
    expect(screen.getByText(/2 × 30 min, 8 min break/)).toBeInTheDocument();
    expect(updateMatchFormatOverrideActionMock).not.toHaveBeenCalled();
  });

  it("I3: a successful injected clear sends null and restores the inherited display", async () => {
    const user = userEvent.setup();
    const update = vi.fn(
      async (_m: string, format: MatchFormatDefinition | null): Promise<MatchFormatOverrideResult> => ({
        success: true,
        format,
      }),
    );
    render(
      <MatchFormatOverrideControls
        matchId="fixture-match-1"
        matchOverride={MATCH_OVERRIDE}
        inheritedFormat={INHERITED}
        liveReportingStarted={false}
        frozenFormat={null}
        injection={injectionOf(update)}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("button", { name: "Use inherited format" }));

    await waitFor(() => expect(update).toHaveBeenCalledWith("fixture-match-1", null));
    expect(screen.getByText(/\(inherited\)/)).toBeInTheDocument();
    expect(updateMatchFormatOverrideActionMock).not.toHaveBeenCalled();
  });

  it("I4: clearing with no inherited format shows 'Not configured'", async () => {
    const user = userEvent.setup();
    const update = vi.fn(
      async (_m: string, format: MatchFormatDefinition | null): Promise<MatchFormatOverrideResult> => ({
        success: true,
        format,
      }),
    );
    render(
      <MatchFormatOverrideControls
        matchId="fixture-match-1"
        matchOverride={MATCH_OVERRIDE}
        inheritedFormat={null}
        liveReportingStarted={false}
        frozenFormat={null}
        injection={injectionOf(update)}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("button", { name: "Use inherited format" }));

    await waitFor(() => expect(screen.getByText("Not configured")).toBeInTheDocument());
  });

  it("I5: a rejected injected save preserves the saved state and shows the error", async () => {
    const user = userEvent.setup();
    const update = vi.fn(async (): Promise<MatchFormatOverrideResult> => ({ success: false, error: "Fixture mutation rejected" }));
    render(
      <MatchFormatOverrideControls
        matchId="fixture-match-1"
        matchOverride={MATCH_OVERRIDE}
        inheritedFormat={INHERITED}
        liveReportingStarted={false}
        frozenFormat={null}
        injection={injectionOf(update)}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("button", { name: "Use this match format" }));

    await waitFor(() => expect(screen.getByText("Fixture mutation rejected")).toBeInTheDocument());
    expect(updateMatchFormatOverrideActionMock).not.toHaveBeenCalled();
  });

  it("I6: a rejected injected clear leaves the match-specific override unchanged", async () => {
    const user = userEvent.setup();
    const update = vi.fn(async (): Promise<MatchFormatOverrideResult> => ({ success: false, error: "Fixture clear rejected" }));
    render(
      <MatchFormatOverrideControls
        matchId="fixture-match-1"
        matchOverride={MATCH_OVERRIDE}
        inheritedFormat={INHERITED}
        liveReportingStarted={false}
        frozenFormat={null}
        injection={injectionOf(update)}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("button", { name: "Use inherited format" }));

    await waitFor(() => expect(screen.getByText("Fixture clear rejected")).toBeInTheDocument());
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByText(/\(match-specific\)/)).toBeInTheDocument();
  });

  it("I7: a thrown injected save is handled with a controlled error and no fallback", async () => {
    const user = userEvent.setup();
    const update = vi.fn(async () => {
      throw new Error("save boom");
    });
    render(
      <MatchFormatOverrideControls
        matchId="fixture-match-1"
        matchOverride={MATCH_OVERRIDE}
        inheritedFormat={INHERITED}
        liveReportingStarted={false}
        frozenFormat={null}
        injection={injectionOf(update)}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("button", { name: "Use this match format" }));

    await waitFor(() => expect(screen.getByText("save boom")).toBeInTheDocument());
    expect(updateMatchFormatOverrideActionMock).not.toHaveBeenCalled();
  });

  it("I8: a thrown injected clear is handled with a controlled error and no fallback", async () => {
    const user = userEvent.setup();
    const update = vi.fn(async () => {
      throw new Error("clear boom");
    });
    render(
      <MatchFormatOverrideControls
        matchId="fixture-match-1"
        matchOverride={MATCH_OVERRIDE}
        inheritedFormat={INHERITED}
        liveReportingStarted={false}
        frozenFormat={null}
        injection={injectionOf(update)}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("button", { name: "Use inherited format" }));

    await waitFor(() => expect(screen.getByText("clear boom")).toBeInTheDocument());
    expect(updateMatchFormatOverrideActionMock).not.toHaveBeenCalled();
  });

  it("I13: a pending injected operation disables mutation buttons until it resolves", async () => {
    const user = userEvent.setup();
    const pending = deferred<{ success: true; format: null }>();
    const update = vi.fn(() => pending.promise);
    render(
      <MatchFormatOverrideControls
        matchId="fixture-match-1"
        matchOverride={MATCH_OVERRIDE}
        inheritedFormat={INHERITED}
        liveReportingStarted={false}
        frozenFormat={null}
        injection={injectionOf(update)}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("button", { name: "Use inherited format" }));

    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();

    pending.resolve({ success: true, format: null });
    await waitFor(() => expect(screen.getByText(/\(inherited\)/)).toBeInTheDocument());
  });

  it("I14: a pending mutation for a since-changed match never applies its result to the new match", async () => {
    const pending = deferred<{ success: true; format: typeof MATCH_OVERRIDE }>();
    const update = vi.fn(() => pending.promise);
    const injection = injectionOf(update);
    const user = userEvent.setup();

    const { rerender } = render(
      <MatchFormatOverrideControls
        matchId="match-a"
        matchOverride={null}
        inheritedFormat={INHERITED}
        liveReportingStarted={false}
        frozenFormat={null}
        injection={injection}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("button", { name: "Use this match format" }));

    rerender(
      <MatchFormatOverrideControls
        matchId="match-b"
        matchOverride={null}
        inheritedFormat={null}
        liveReportingStarted={false}
        frozenFormat={null}
        injection={injection}
      />,
    );
    expect(screen.getByText("Not configured")).toBeInTheDocument();

    pending.resolve({ success: true, format: MATCH_OVERRIDE });
    await Promise.resolve();
    await Promise.resolve();

    expect(screen.getByText("Not configured")).toBeInTheDocument();
    expect(screen.queryByText(/match-specific/)).not.toBeInTheDocument();
  });

  it("I15: a frozen configured match shows the frozen snapshot with no edit controls and no injected calls", () => {
    const update = vi.fn();
    render(
      <MatchFormatOverrideControls
        matchId="fixture-match-1"
        matchOverride={null}
        inheritedFormat={INHERITED}
        liveReportingStarted={true}
        frozenFormat={{ numberOfPeriods: 1, periodDurationMinutes: 45, breakDurationMinutes: 0 }}
        injection={injectionOf(update)}
      />,
    );
    expect(screen.getByText(/1 × 45 min, 0 min break/)).toBeInTheDocument();
    expect(screen.getByText("Frozen for this live match")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(update).not.toHaveBeenCalled();
    expect(updateMatchFormatOverrideActionMock).not.toHaveBeenCalled();
  });

  it("I16: a frozen legacy match (no snapshot) shows the legacy message with no mutations possible", () => {
    const update = vi.fn();
    render(
      <MatchFormatOverrideControls
        matchId="fixture-match-1"
        matchOverride={null}
        inheritedFormat={null}
        liveReportingStarted={true}
        frozenFormat={null}
        injection={injectionOf(update)}
      />,
    );
    expect(screen.getByText("Not configured (legacy live session)")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(update).not.toHaveBeenCalled();
  });

  it("I17: transitioning from editable to frozen mid-edit shows the frozen snapshot, discarding the open editor", async () => {
    const user = userEvent.setup();
    const update = vi.fn(async (): Promise<MatchFormatOverrideResult> => ({ success: true, format: MATCH_OVERRIDE }));
    const { rerender } = render(
      <MatchFormatOverrideControls
        matchId="fixture-match-1"
        matchOverride={null}
        inheritedFormat={INHERITED}
        liveReportingStarted={false}
        frozenFormat={null}
        injection={injectionOf(update)}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByRole("button", { name: "Use this match format" })).toBeInTheDocument();

    rerender(
      <MatchFormatOverrideControls
        matchId="fixture-match-1"
        matchOverride={null}
        inheritedFormat={INHERITED}
        liveReportingStarted={true}
        frozenFormat={{ numberOfPeriods: 2, periodDurationMinutes: 25, breakDurationMinutes: 10 }}
        injection={injectionOf(update)}
      />,
    );

    expect(screen.getByText("Frozen for this live match")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Use this match format" })).not.toBeInTheDocument();
  });

  it("I18: a pending injected result that resolves after a freeze transition does not override the frozen snapshot", async () => {
    const pending = deferred<{ success: true; format: typeof MATCH_OVERRIDE }>();
    const update = vi.fn(() => pending.promise);
    const injection = injectionOf(update);
    const user = userEvent.setup();

    const { rerender } = render(
      <MatchFormatOverrideControls
        matchId="fixture-match-1"
        matchOverride={null}
        inheritedFormat={INHERITED}
        liveReportingStarted={false}
        frozenFormat={null}
        injection={injection}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("button", { name: "Use this match format" }));

    rerender(
      <MatchFormatOverrideControls
        matchId="fixture-match-1"
        matchOverride={null}
        inheritedFormat={INHERITED}
        liveReportingStarted={true}
        frozenFormat={{ numberOfPeriods: 2, periodDurationMinutes: 25, breakDurationMinutes: 10 }}
        injection={injection}
      />,
    );
    expect(screen.getByText("Frozen for this live match")).toBeInTheDocument();

    pending.resolve({ success: true, format: MATCH_OVERRIDE });
    await Promise.resolve();
    await Promise.resolve();

    expect(screen.getByText("Frozen for this live match")).toBeInTheDocument();
    expect(screen.getByText(/2 × 25 min, 10 min break/)).toBeInTheDocument();
  });

  it("I20: the periods selector only exposes 1 and 2, and the duration inputs keep their existing bounds", async () => {
    const user = userEvent.setup();
    render(
      <MatchFormatOverrideControls
        matchId="fixture-match-1"
        matchOverride={null}
        inheritedFormat={INHERITED}
        liveReportingStarted={false}
        frozenFormat={null}
        injection={injectionOf()}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Edit" }));
    const periodsOptions = screen.getAllByRole("option").map((o) => (o as HTMLOptionElement).value);
    expect(periodsOptions).toEqual(["1", "2"]);
    const spinbuttons = screen.getAllByRole("spinbutton");
    expect(spinbuttons[0]).toHaveAttribute("min", "1");
    expect(spinbuttons[0]).toHaveAttribute("max", "120");
    expect(spinbuttons[1]).toHaveAttribute("min", "0");
    expect(spinbuttons[1]).toHaveAttribute("max", "60");
  });
});

describe("MatchFormatOverrideControls — fail-closed validation and mode stability (Gate G G2)", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.mocked(console.error).mockRestore();
  });

  it("I9: an incomplete injection object is rejected before any mutation can occur", () => {
    const incomplete = {} as unknown as MatchFormatOverrideInjection;
    render(
      <CaptureError>
        <MatchFormatOverrideControls
          matchId="fixture-match-1"
          matchOverride={null}
          inheritedFormat={INHERITED}
          liveReportingStarted={false}
          frozenFormat={null}
          injection={incomplete}
        />
      </CaptureError>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(/injection is incomplete/i);
    expect(updateMatchFormatOverrideActionMock).not.toHaveBeenCalled();
  });

  it("I10: removing `injection` from a mounted instance throws rather than switching to production", () => {
    const { rerender } = render(
      <CaptureError>
        <MatchFormatOverrideControls
          matchId="fixture-match-1"
          matchOverride={null}
          inheritedFormat={INHERITED}
          liveReportingStarted={false}
          frozenFormat={null}
          injection={injectionOf()}
        />
      </CaptureError>,
    );
    expect(screen.getByRole("button", { name: "Edit" })).toBeInTheDocument();

    rerender(
      <CaptureError>
        <MatchFormatOverrideControls
          matchId="fixture-match-1"
          matchOverride={null}
          inheritedFormat={INHERITED}
          liveReportingStarted={false}
          frozenFormat={null}
        />
      </CaptureError>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(/cannot switch between production and injected mode/i);
    expect(updateMatchFormatOverrideActionMock).not.toHaveBeenCalled();
  });

  it("I11: adding `injection` to a mounted production instance throws rather than switching to injected", () => {
    const { rerender } = render(
      <CaptureError>
        <MatchFormatOverrideControls
          matchId="fixture-match-1"
          matchOverride={null}
          inheritedFormat={INHERITED}
          liveReportingStarted={false}
          frozenFormat={null}
        />
      </CaptureError>,
    );
    expect(screen.getByRole("button", { name: "Edit" })).toBeInTheDocument();

    rerender(
      <CaptureError>
        <MatchFormatOverrideControls
          matchId="fixture-match-1"
          matchOverride={null}
          inheritedFormat={INHERITED}
          liveReportingStarted={false}
          frozenFormat={null}
          injection={injectionOf()}
        />
      </CaptureError>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(/cannot switch between production and injected mode/i);
    expect(updateMatchFormatOverrideActionMock).not.toHaveBeenCalled();
  });

  it("I12: a newly allocated but equivalent injection object does not itself trigger a mutation or reset local state", async () => {
    const update = vi.fn(async (): Promise<MatchFormatOverrideResult> => ({ success: true, format: MATCH_OVERRIDE }));
    const user = userEvent.setup();
    const { rerender } = render(
      <MatchFormatOverrideControls
        matchId="fixture-match-1"
        matchOverride={null}
        inheritedFormat={INHERITED}
        liveReportingStarted={false}
        frozenFormat={null}
        injection={{ update }}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Edit" }));
    const spinbuttons = screen.getAllByRole("spinbutton");
    fireEvent.change(spinbuttons[0], { target: { value: "33" } });

    rerender(
      <MatchFormatOverrideControls
        matchId="fixture-match-1"
        matchOverride={null}
        inheritedFormat={INHERITED}
        liveReportingStarted={false}
        frozenFormat={null}
        injection={{ update }}
      />,
    );

    await Promise.resolve();
    expect(update).not.toHaveBeenCalled();
    expect(screen.getAllByRole("spinbutton")[0]).toHaveValue(33);
  });
});

/**
 * Gate G G2 remediation — same-match state synchronization, injected mode (PR #908 follow-up).
 * Mirrors `match-format-override-controls.test.tsx`'s reconciliation describe block, proving the
 * same guarantees hold when the mutation source is `injection` rather than production, and that
 * reconciliation itself never reaches the injected handler (R14) or the production action.
 */
describe("MatchFormatOverrideControls — same-match state reconciliation, injected mode (Gate G G2 remediation)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const REPLACEMENT = { numberOfPeriods: 2, periodDurationMinutes: 25, breakDurationMinutes: 10 };
  const CONCURRENT = { numberOfPeriods: 1, periodDurationMinutes: 45, breakDurationMinutes: 0 };

  it("R1 (injected): a replaced match-specific override for the same match is adopted with no injected or production call", () => {
    const update = vi.fn();
    const { rerender } = render(
      <MatchFormatOverrideControls
        matchId="fixture-match-1"
        matchOverride={MATCH_OVERRIDE}
        inheritedFormat={INHERITED}
        liveReportingStarted={false}
        frozenFormat={null}
        injection={injectionOf(update)}
      />,
    );

    rerender(
      <MatchFormatOverrideControls
        matchId="fixture-match-1"
        matchOverride={REPLACEMENT}
        inheritedFormat={INHERITED}
        liveReportingStarted={false}
        frozenFormat={null}
        injection={injectionOf(update)}
      />,
    );
    expect(screen.getByText(/2 × 25 min, 10 min break/)).toBeInTheDocument();
    expect(update).not.toHaveBeenCalled();
    expect(updateMatchFormatOverrideActionMock).not.toHaveBeenCalled();
  });

  it("R6 (injected): a genuine external change while editing preserves the open draft", () => {
    const { rerender } = render(
      <MatchFormatOverrideControls
        matchId="fixture-match-1"
        matchOverride={null}
        inheritedFormat={INHERITED}
        liveReportingStarted={false}
        frozenFormat={null}
        injection={injectionOf()}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.change(screen.getAllByRole("spinbutton")[0], { target: { value: "99" } });

    rerender(
      <MatchFormatOverrideControls
        matchId="fixture-match-1"
        matchOverride={MATCH_OVERRIDE}
        inheritedFormat={INHERITED}
        liveReportingStarted={false}
        frozenFormat={null}
        injection={injectionOf()}
      />,
    );

    expect(screen.getAllByRole("spinbutton")[0]).toHaveValue(99);
  });

  it("R8/R14 (injected): a successful local save is not reverted by stale props, and the prop-only rerender calls neither the injected handler nor production", async () => {
    const user = userEvent.setup();
    const update = vi.fn(
      async (_m: string, format: unknown): Promise<MatchFormatOverrideResult> => ({ success: true, format: format as typeof REPLACEMENT }),
    );
    const { rerender } = render(
      <MatchFormatOverrideControls
        matchId="fixture-match-1"
        matchOverride={MATCH_OVERRIDE}
        inheritedFormat={INHERITED}
        liveReportingStarted={false}
        frozenFormat={null}
        injection={injectionOf(update)}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.selectOptions(screen.getByRole("combobox"), "2");
    const spinbuttons = screen.getAllByRole("spinbutton");
    fireEvent.change(spinbuttons[0], { target: { value: "25" } });
    fireEvent.change(spinbuttons[1], { target: { value: "10" } });
    await user.click(screen.getByRole("button", { name: "Use this match format" }));
    await waitFor(() => expect(screen.getByText(/2 × 25 min, 10 min break/)).toBeInTheDocument());
    expect(update).toHaveBeenCalledTimes(1);

    rerender(
      <MatchFormatOverrideControls
        matchId="fixture-match-1"
        matchOverride={MATCH_OVERRIDE}
        inheritedFormat={INHERITED}
        liveReportingStarted={false}
        frozenFormat={null}
        injection={injectionOf(update)}
      />,
    );
    expect(screen.getByText(/2 × 25 min, 10 min break/)).toBeInTheDocument();
    expect(update).toHaveBeenCalledTimes(1);
    expect(updateMatchFormatOverrideActionMock).not.toHaveBeenCalled();
  });

  it("R9 (injected): the server catching up acknowledges the local result, and a further external change is adopted", async () => {
    const user = userEvent.setup();
    const update = vi.fn(async (): Promise<MatchFormatOverrideResult> => ({ success: true, format: REPLACEMENT }));
    const { rerender } = render(
      <MatchFormatOverrideControls
        matchId="fixture-match-1"
        matchOverride={MATCH_OVERRIDE}
        inheritedFormat={INHERITED}
        liveReportingStarted={false}
        frozenFormat={null}
        injection={injectionOf(update)}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("button", { name: "Use this match format" }));
    await waitFor(() => expect(screen.getByText(/2 × 25 min, 10 min break/)).toBeInTheDocument());

    rerender(
      <MatchFormatOverrideControls
        matchId="fixture-match-1"
        matchOverride={REPLACEMENT}
        inheritedFormat={INHERITED}
        liveReportingStarted={false}
        frozenFormat={null}
        injection={injectionOf(update)}
      />,
    );
    expect(screen.getByText(/2 × 25 min, 10 min break/)).toBeInTheDocument();

    rerender(
      <MatchFormatOverrideControls
        matchId="fixture-match-1"
        matchOverride={CONCURRENT}
        inheritedFormat={INHERITED}
        liveReportingStarted={false}
        frozenFormat={null}
        injection={injectionOf(update)}
      />,
    );
    expect(screen.getByText(/1 × 45 min, 0 min break/)).toBeInTheDocument();
    expect(update).toHaveBeenCalledTimes(1);
  });

  it("R12 (injected): a pending mutation for a since-changed match never applies its result to the new match", async () => {
    const pending = (() => {
      let resolve!: (v: MatchFormatOverrideResult) => void;
      const promise = new Promise<MatchFormatOverrideResult>((res) => (resolve = res));
      return { promise, resolve };
    })();
    const update = vi.fn(() => pending.promise);
    const injection = injectionOf(update);
    const user = userEvent.setup();
    const { rerender } = render(
      <MatchFormatOverrideControls
        matchId="match-a"
        matchOverride={null}
        inheritedFormat={INHERITED}
        liveReportingStarted={false}
        frozenFormat={null}
        injection={injection}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("button", { name: "Use this match format" }));

    rerender(
      <MatchFormatOverrideControls
        matchId="match-b"
        matchOverride={null}
        inheritedFormat={null}
        liveReportingStarted={false}
        frozenFormat={null}
        injection={injection}
      />,
    );
    expect(screen.getByText("Not configured")).toBeInTheDocument();

    pending.resolve({ success: true, format: MATCH_OVERRIDE });
    await Promise.resolve();
    await Promise.resolve();

    expect(screen.getByText("Not configured")).toBeInTheDocument();
  });

  it("R14: a prop-only reconciliation rerender never calls the injected handler", () => {
    const update = vi.fn();
    const { rerender } = render(
      <MatchFormatOverrideControls
        matchId="fixture-match-1"
        matchOverride={null}
        inheritedFormat={INHERITED}
        liveReportingStarted={false}
        frozenFormat={null}
        injection={injectionOf(update)}
      />,
    );

    rerender(
      <MatchFormatOverrideControls
        matchId="fixture-match-1"
        matchOverride={MATCH_OVERRIDE}
        inheritedFormat={INHERITED}
        liveReportingStarted={false}
        frozenFormat={null}
        injection={injectionOf(update)}
      />,
    );
    expect(screen.getByText(/\(match-specific\)/)).toBeInTheDocument();
    expect(update).not.toHaveBeenCalled();
    expect(updateMatchFormatOverrideActionMock).not.toHaveBeenCalled();
  });
});
