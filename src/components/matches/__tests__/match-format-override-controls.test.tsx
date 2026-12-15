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
