import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MatchFormatOverrideControls } from "../match-format-override-controls";

/**
 * Gate G G2 — `MatchFormatOverrideControls` production mode (no `injection`). Proves the real
 * `updateMatchFormatOverrideAction` Server Action is used, with the correct arguments, and that
 * save/clear/error/pending/frozen behaviour all hold unchanged. The injected path is covered in
 * `match-format-override-controls-injected.test.tsx`.
 */

const { updateMatchFormatOverrideActionMock } = vi.hoisted(() => ({
  updateMatchFormatOverrideActionMock: vi.fn(async (..._args: unknown[]): Promise<unknown> => ({ success: true, format: null })),
}));

vi.mock("@/app/(app)/matches/actions", () => ({
  updateMatchFormatOverrideAction: (...args: unknown[]) => updateMatchFormatOverrideActionMock(...args),
}));

const MATCH_OVERRIDE = { numberOfPeriods: 2, periodDurationMinutes: 30, breakDurationMinutes: 5 };
const INHERITED = { numberOfPeriods: 2, periodDurationMinutes: 25, breakDurationMinutes: 10 };

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe("MatchFormatOverrideControls — production mode", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("P1: renders a complete match-specific override", () => {
    render(
      <MatchFormatOverrideControls
        matchId="m1"
        matchOverride={MATCH_OVERRIDE}
        inheritedFormat={INHERITED}
        liveReportingStarted={false}
        frozenFormat={null}
      />,
    );
    expect(screen.getByText(/2 × 30 min, 5 min break/)).toBeInTheDocument();
    expect(screen.getByText(/\(match-specific\)/)).toBeInTheDocument();
  });

  it("P2: renders the inherited format when no match override is set", () => {
    render(
      <MatchFormatOverrideControls matchId="m1" matchOverride={null} inheritedFormat={INHERITED} liveReportingStarted={false} frozenFormat={null} />,
    );
    expect(screen.getByText(/2 × 25 min, 10 min break/)).toBeInTheDocument();
    expect(screen.getByText(/\(inherited\)/)).toBeInTheDocument();
  });

  it("P3: renders 'Not configured' with neither a match override nor an inherited format, never the editor's fallback draft", () => {
    render(
      <MatchFormatOverrideControls matchId="m1" matchOverride={null} inheritedFormat={null} liveReportingStarted={false} frozenFormat={null} />,
    );
    expect(screen.getByText("Not configured")).toBeInTheDocument();
    expect(screen.queryByText(/match-specific|inherited/)).not.toBeInTheDocument();
  });

  it("P4: opening the editor shows the existing override's field values", async () => {
    const user = userEvent.setup();
    render(
      <MatchFormatOverrideControls
        matchId="m1"
        matchOverride={MATCH_OVERRIDE}
        inheritedFormat={INHERITED}
        liveReportingStarted={false}
        frozenFormat={null}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Edit" }));
    const spinbuttons = screen.getAllByRole("spinbutton");
    expect(screen.getByRole("combobox")).toHaveValue("2");
    expect(spinbuttons[0]).toHaveValue(30);
    expect(spinbuttons[1]).toHaveValue(5);
  });

  it("P5: a successful save sends the matchId and the complete three-field format, and shows the new override", async () => {
    const user = userEvent.setup();
    updateMatchFormatOverrideActionMock.mockResolvedValueOnce({
      success: true,
      format: { numberOfPeriods: 1, periodDurationMinutes: 40, breakDurationMinutes: 0 },
    });
    render(
      <MatchFormatOverrideControls matchId="m1" matchOverride={null} inheritedFormat={INHERITED} liveReportingStarted={false} frozenFormat={null} />,
    );
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.selectOptions(screen.getByRole("combobox"), "1");
    const spinbuttons = screen.getAllByRole("spinbutton");
    fireEvent.change(spinbuttons[0], { target: { value: "40" } });
    fireEvent.change(spinbuttons[1], { target: { value: "0" } });
    await user.click(screen.getByRole("button", { name: "Use this match format" }));

    await waitFor(() => expect(screen.getByText(/1 × 40 min, 0 min break/)).toBeInTheDocument());
    expect(updateMatchFormatOverrideActionMock).toHaveBeenCalledWith("m1", {
      numberOfPeriods: 1,
      periodDurationMinutes: 40,
      breakDurationMinutes: 0,
    });
    expect(screen.getByText(/\(match-specific\)/)).toBeInTheDocument();
  });

  it("P6: a successful clear sends null and restores the inherited display", async () => {
    const user = userEvent.setup();
    updateMatchFormatOverrideActionMock.mockResolvedValueOnce({ success: true, format: null });
    render(
      <MatchFormatOverrideControls
        matchId="m1"
        matchOverride={MATCH_OVERRIDE}
        inheritedFormat={INHERITED}
        liveReportingStarted={false}
        frozenFormat={null}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("button", { name: "Use inherited format" }));

    await waitFor(() => expect(screen.getByText(/\(inherited\)/)).toBeInTheDocument());
    expect(updateMatchFormatOverrideActionMock).toHaveBeenCalledWith("m1", null);
  });

  it("P7: a failed update keeps the previous saved override and shows the error", async () => {
    const user = userEvent.setup();
    updateMatchFormatOverrideActionMock.mockResolvedValueOnce({ success: false, error: "Invalid match format." });
    render(
      <MatchFormatOverrideControls
        matchId="m1"
        matchOverride={MATCH_OVERRIDE}
        inheritedFormat={INHERITED}
        liveReportingStarted={false}
        frozenFormat={null}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("button", { name: "Use this match format" }));

    await waitFor(() => expect(screen.getByText("Invalid match format.")).toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Use this match format" })).toBeInTheDocument();
  });

  it("P8: a thrown action produces a controlled error with no unhandled rejection", async () => {
    const user = userEvent.setup();
    updateMatchFormatOverrideActionMock.mockRejectedValueOnce(new Error("Network error"));
    render(
      <MatchFormatOverrideControls
        matchId="m1"
        matchOverride={MATCH_OVERRIDE}
        inheritedFormat={INHERITED}
        liveReportingStarted={false}
        frozenFormat={null}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("button", { name: "Use this match format" }));

    await waitFor(() => expect(screen.getByText("Network error")).toBeInTheDocument());
  });

  it("P9: mutation buttons are disabled while pending and re-enabled on completion", async () => {
    const user = userEvent.setup();
    const pending = deferred<{ success: true; format: null }>();
    updateMatchFormatOverrideActionMock.mockReturnValueOnce(pending.promise);
    render(
      <MatchFormatOverrideControls
        matchId="m1"
        matchOverride={MATCH_OVERRIDE}
        inheritedFormat={INHERITED}
        liveReportingStarted={false}
        frozenFormat={null}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("button", { name: "Use this match format" }));

    expect(screen.getByRole("button", { name: "Use this match format" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();

    pending.resolve({ success: true, format: null });
    await waitFor(() => expect(screen.queryByRole("button", { name: "Use this match format" })).not.toBeInTheDocument());
  });

  it("P10: a frozen, configured match shows the authoritative snapshot and no edit controls", () => {
    render(
      <MatchFormatOverrideControls
        matchId="m1"
        matchOverride={MATCH_OVERRIDE}
        inheritedFormat={INHERITED}
        liveReportingStarted={true}
        frozenFormat={{ numberOfPeriods: 2, periodDurationMinutes: 20, breakDurationMinutes: 5 }}
      />,
    );
    expect(screen.getByText(/2 × 20 min, 5 min break/)).toBeInTheDocument();
    expect(screen.getByText("Frozen for this live match")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("renders the legacy-session message when live reporting started with no frozen snapshot", () => {
    render(
      <MatchFormatOverrideControls matchId="m1" matchOverride={null} inheritedFormat={null} liveReportingStarted={true} frozenFormat={null} />,
    );
    expect(screen.getByText("Not configured (legacy live session)")).toBeInTheDocument();
  });
});

/**
 * Gate G G2 remediation — same-match state synchronization (PR #908 follow-up).
 *
 * PR #908's original matchId-change reset left the component unable to reconcile authoritative
 * `matchOverride`/`inheritedFormat` changes for the SAME match (e.g. another coach editing the
 * same match concurrently, or the parent simply re-rendering with fresh server data). These tests
 * prove: (a) a genuine value change for the same match is adopted, (b) an equivalent-but-new
 * object never resets an open draft, (c) a successful local mutation is not immediately reverted
 * by server props the parent hasn't refreshed yet, and (d) reconciliation itself never triggers a
 * mutation (R15).
 */
describe("MatchFormatOverrideControls — same-match state reconciliation (Gate G G2 remediation)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const REPLACEMENT = { numberOfPeriods: 2, periodDurationMinutes: 25, breakDurationMinutes: 10 };
  const NEW_INHERITED = { numberOfPeriods: 2, periodDurationMinutes: 30, breakDurationMinutes: 5 };
  const CONCURRENT = { numberOfPeriods: 1, periodDurationMinutes: 45, breakDurationMinutes: 0 };

  it("R1: a replaced match-specific override for the same match is adopted", () => {
    const { rerender } = render(
      <MatchFormatOverrideControls matchId="m1" matchOverride={MATCH_OVERRIDE} inheritedFormat={INHERITED} liveReportingStarted={false} frozenFormat={null} />,
    );
    expect(screen.getByText(/2 × 30 min, 5 min break/)).toBeInTheDocument();

    rerender(
      <MatchFormatOverrideControls matchId="m1" matchOverride={REPLACEMENT} inheritedFormat={INHERITED} liveReportingStarted={false} frozenFormat={null} />,
    );
    expect(screen.getByText(/2 × 25 min, 10 min break/)).toBeInTheDocument();
    expect(screen.getByText(/\(match-specific\)/)).toBeInTheDocument();
    expect(updateMatchFormatOverrideActionMock).not.toHaveBeenCalled();
  });

  it("R2: an external override removal for the same match restores the inherited display", () => {
    const { rerender } = render(
      <MatchFormatOverrideControls matchId="m1" matchOverride={MATCH_OVERRIDE} inheritedFormat={INHERITED} liveReportingStarted={false} frozenFormat={null} />,
    );

    rerender(
      <MatchFormatOverrideControls matchId="m1" matchOverride={null} inheritedFormat={INHERITED} liveReportingStarted={false} frozenFormat={null} />,
    );
    expect(screen.getByText(/\(inherited\)/)).toBeInTheDocument();
    expect(screen.queryByText(/match-specific/)).not.toBeInTheDocument();
    expect(updateMatchFormatOverrideActionMock).not.toHaveBeenCalled();
  });

  it("R3: an external override creation for the same match is displayed", () => {
    const { rerender } = render(
      <MatchFormatOverrideControls matchId="m1" matchOverride={null} inheritedFormat={INHERITED} liveReportingStarted={false} frozenFormat={null} />,
    );

    rerender(
      <MatchFormatOverrideControls matchId="m1" matchOverride={MATCH_OVERRIDE} inheritedFormat={INHERITED} liveReportingStarted={false} frozenFormat={null} />,
    );
    expect(screen.getByText(/2 × 30 min, 5 min break/)).toBeInTheDocument();
    expect(screen.getByText(/\(match-specific\)/)).toBeInTheDocument();
    expect(updateMatchFormatOverrideActionMock).not.toHaveBeenCalled();
  });

  it("R4: an inherited-format change for the same match updates the display and the next edit's default", async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <MatchFormatOverrideControls matchId="m1" matchOverride={null} inheritedFormat={INHERITED} liveReportingStarted={false} frozenFormat={null} />,
    );
    expect(screen.getByText(/2 × 25 min, 10 min break/)).toBeInTheDocument();

    rerender(
      <MatchFormatOverrideControls matchId="m1" matchOverride={null} inheritedFormat={NEW_INHERITED} liveReportingStarted={false} frozenFormat={null} />,
    );
    expect(screen.getByText(/2 × 30 min, 5 min break/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Edit" }));
    const spinbuttons = screen.getAllByRole("spinbutton");
    expect(spinbuttons[0]).toHaveValue(30);
    expect(spinbuttons[1]).toHaveValue(5);
  });

  it("R5: an equivalent-but-newly-allocated server-prop object does not reset an open draft", () => {
    const { rerender } = render(
      <MatchFormatOverrideControls matchId="m1" matchOverride={null} inheritedFormat={{ ...INHERITED }} liveReportingStarted={false} frozenFormat={null} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.change(screen.getAllByRole("spinbutton")[0], { target: { value: "99" } });

    // A brand-new object with the exact same field values — structurally equal, never the same
    // reference.
    rerender(
      <MatchFormatOverrideControls matchId="m1" matchOverride={null} inheritedFormat={{ ...INHERITED }} liveReportingStarted={false} frozenFormat={null} />,
    );

    expect(screen.getAllByRole("spinbutton")[0]).toHaveValue(99);
  });

  it("R6: a genuine external change while editing preserves the open draft until save or cancel", () => {
    const { rerender } = render(
      <MatchFormatOverrideControls matchId="m1" matchOverride={null} inheritedFormat={INHERITED} liveReportingStarted={false} frozenFormat={null} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.change(screen.getAllByRole("spinbutton")[0], { target: { value: "99" } });

    rerender(
      <MatchFormatOverrideControls matchId="m1" matchOverride={MATCH_OVERRIDE} inheritedFormat={INHERITED} liveReportingStarted={false} frozenFormat={null} />,
    );

    expect(screen.getAllByRole("spinbutton")[0]).toHaveValue(99);
  });

  it("R7: cancelling after an external update discards the abandoned draft and the next edit uses the new values", async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <MatchFormatOverrideControls matchId="m1" matchOverride={null} inheritedFormat={INHERITED} liveReportingStarted={false} frozenFormat={null} />,
    );
    await user.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.change(screen.getAllByRole("spinbutton")[0], { target: { value: "99" } });

    rerender(
      <MatchFormatOverrideControls matchId="m1" matchOverride={MATCH_OVERRIDE} inheritedFormat={INHERITED} liveReportingStarted={false} frozenFormat={null} />,
    );
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByText(/\(match-specific\)/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getAllByRole("spinbutton")[0]).toHaveValue(MATCH_OVERRIDE.periodDurationMinutes);
  });

  it("R8/R15: a successful local save is not reverted by server props the parent hasn't refreshed yet, and reconciliation never mutates", async () => {
    const user = userEvent.setup();
    updateMatchFormatOverrideActionMock.mockResolvedValueOnce({ success: true, format: REPLACEMENT });
    const { rerender } = render(
      <MatchFormatOverrideControls matchId="m1" matchOverride={MATCH_OVERRIDE} inheritedFormat={INHERITED} liveReportingStarted={false} frozenFormat={null} />,
    );
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("button", { name: "Use this match format" }));
    await waitFor(() => expect(screen.getByText(/2 × 25 min, 10 min break/)).toBeInTheDocument());
    expect(updateMatchFormatOverrideActionMock).toHaveBeenCalledTimes(1);

    // The parent re-renders but its props are still the pre-mutation value (A) — the locally
    // confirmed result (REPLACEMENT) must remain displayed, and this prop-only rerender must
    // never itself call the Server Action again.
    rerender(
      <MatchFormatOverrideControls matchId="m1" matchOverride={MATCH_OVERRIDE} inheritedFormat={INHERITED} liveReportingStarted={false} frozenFormat={null} />,
    );
    expect(screen.getByText(/2 × 25 min, 10 min break/)).toBeInTheDocument();
    expect(updateMatchFormatOverrideActionMock).toHaveBeenCalledTimes(1);
  });

  it("R9: the server eventually catching up acknowledges the local result, and a further external change is adopted", async () => {
    const user = userEvent.setup();
    updateMatchFormatOverrideActionMock.mockResolvedValueOnce({ success: true, format: REPLACEMENT });
    const { rerender } = render(
      <MatchFormatOverrideControls matchId="m1" matchOverride={MATCH_OVERRIDE} inheritedFormat={INHERITED} liveReportingStarted={false} frozenFormat={null} />,
    );
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("button", { name: "Use this match format" }));
    await waitFor(() => expect(screen.getByText(/2 × 25 min, 10 min break/)).toBeInTheDocument());

    // Server catches up with our own result.
    rerender(
      <MatchFormatOverrideControls matchId="m1" matchOverride={REPLACEMENT} inheritedFormat={INHERITED} liveReportingStarted={false} frozenFormat={null} />,
    );
    expect(screen.getByText(/2 × 25 min, 10 min break/)).toBeInTheDocument();

    // A later, genuinely different authoritative value must now be adopted (the acknowledgement
    // already cleared).
    rerender(
      <MatchFormatOverrideControls matchId="m1" matchOverride={CONCURRENT} inheritedFormat={INHERITED} liveReportingStarted={false} frozenFormat={null} />,
    );
    expect(screen.getByText(/1 × 45 min, 0 min break/)).toBeInTheDocument();
    expect(updateMatchFormatOverrideActionMock).toHaveBeenCalledTimes(1);
  });

  it("R10: a successful local clear is not immediately restored by stale server props, and resumes normal sync once the server confirms", async () => {
    const user = userEvent.setup();
    updateMatchFormatOverrideActionMock.mockResolvedValueOnce({ success: true, format: null });
    const { rerender } = render(
      <MatchFormatOverrideControls matchId="m1" matchOverride={MATCH_OVERRIDE} inheritedFormat={INHERITED} liveReportingStarted={false} frozenFormat={null} />,
    );
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("button", { name: "Use inherited format" }));
    await waitFor(() => expect(screen.getByText(/\(inherited\)/)).toBeInTheDocument());

    // Stale props still show the pre-clear override.
    rerender(
      <MatchFormatOverrideControls matchId="m1" matchOverride={MATCH_OVERRIDE} inheritedFormat={INHERITED} liveReportingStarted={false} frozenFormat={null} />,
    );
    expect(screen.getByText(/\(inherited\)/)).toBeInTheDocument();
    expect(screen.queryByText(/match-specific/)).not.toBeInTheDocument();

    // The server confirms the clear.
    rerender(
      <MatchFormatOverrideControls matchId="m1" matchOverride={null} inheritedFormat={INHERITED} liveReportingStarted={false} frozenFormat={null} />,
    );
    expect(screen.getByText(/\(inherited\)/)).toBeInTheDocument();
  });

  it("R11: a genuinely different authoritative value while a local result is unacknowledged is adopted, not discarded", async () => {
    const user = userEvent.setup();
    updateMatchFormatOverrideActionMock.mockResolvedValueOnce({ success: true, format: REPLACEMENT });
    const { rerender } = render(
      <MatchFormatOverrideControls matchId="m1" matchOverride={MATCH_OVERRIDE} inheritedFormat={INHERITED} liveReportingStarted={false} frozenFormat={null} />,
    );
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("button", { name: "Use this match format" }));
    await waitFor(() => expect(screen.getByText(/2 × 25 min, 10 min break/)).toBeInTheDocument());

    rerender(
      <MatchFormatOverrideControls matchId="m1" matchOverride={CONCURRENT} inheritedFormat={INHERITED} liveReportingStarted={false} frozenFormat={null} />,
    );
    expect(screen.getByText(/1 × 45 min, 0 min break/)).toBeInTheDocument();
  });

  it("R12: a pending mutation for a since-changed match never applies its result to the new match (reconciliation path)", async () => {
    const pending = (() => {
      let resolve!: (v: unknown) => void;
      const promise = new Promise((res) => (resolve = res));
      return { promise, resolve };
    })();
    updateMatchFormatOverrideActionMock.mockReturnValueOnce(pending.promise);
    const user = userEvent.setup();
    const { rerender } = render(
      <MatchFormatOverrideControls matchId="match-a" matchOverride={null} inheritedFormat={INHERITED} liveReportingStarted={false} frozenFormat={null} />,
    );
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("button", { name: "Use this match format" }));

    rerender(
      <MatchFormatOverrideControls matchId="match-b" matchOverride={null} inheritedFormat={null} liveReportingStarted={false} frozenFormat={null} />,
    );
    expect(screen.getByText("Not configured")).toBeInTheDocument();

    pending.resolve({ success: true, format: MATCH_OVERRIDE });
    await Promise.resolve();
    await Promise.resolve();

    expect(screen.getByText("Not configured")).toBeInTheDocument();
    expect(screen.queryByText(/match-specific/)).not.toBeInTheDocument();
  });

  it("R13: a since-frozen match keeps the authoritative snapshot even after a formerly-pending mutation resolves", async () => {
    const pending = (() => {
      let resolve!: (v: unknown) => void;
      const promise = new Promise((res) => (resolve = res));
      return { promise, resolve };
    })();
    updateMatchFormatOverrideActionMock.mockReturnValueOnce(pending.promise);
    const user = userEvent.setup();
    const { rerender } = render(
      <MatchFormatOverrideControls matchId="m1" matchOverride={null} inheritedFormat={INHERITED} liveReportingStarted={false} frozenFormat={null} />,
    );
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("button", { name: "Use this match format" }));

    rerender(
      <MatchFormatOverrideControls
        matchId="m1"
        matchOverride={null}
        inheritedFormat={INHERITED}
        liveReportingStarted={true}
        frozenFormat={{ numberOfPeriods: 2, periodDurationMinutes: 25, breakDurationMinutes: 10 }}
      />,
    );
    expect(screen.getByText("Frozen for this live match")).toBeInTheDocument();

    pending.resolve({ success: true, format: MATCH_OVERRIDE });
    await Promise.resolve();
    await Promise.resolve();

    expect(screen.getByText("Frozen for this live match")).toBeInTheDocument();
    expect(screen.getByText(/2 × 25 min, 10 min break/)).toBeInTheDocument();
  });

  it("R16: editing after accepting an external update submits the current (not stale) draft", async () => {
    const user = userEvent.setup();
    updateMatchFormatOverrideActionMock.mockResolvedValueOnce({ success: true, format: REPLACEMENT });
    const { rerender } = render(
      <MatchFormatOverrideControls matchId="m1" matchOverride={MATCH_OVERRIDE} inheritedFormat={INHERITED} liveReportingStarted={false} frozenFormat={null} />,
    );

    rerender(
      <MatchFormatOverrideControls matchId="m1" matchOverride={REPLACEMENT} inheritedFormat={INHERITED} liveReportingStarted={false} frozenFormat={null} />,
    );
    expect(screen.getByText(/2 × 25 min, 10 min break/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Edit" }));
    const spinbuttons = screen.getAllByRole("spinbutton");
    expect(spinbuttons[0]).toHaveValue(25);
    await user.click(screen.getByRole("button", { name: "Use this match format" }));

    await waitFor(() =>
      expect(updateMatchFormatOverrideActionMock).toHaveBeenCalledWith("m1", REPLACEMENT),
    );
  });
});
