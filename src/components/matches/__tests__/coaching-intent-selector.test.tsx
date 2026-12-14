import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CoachingIntentSelector } from "../coaching-intent-selector";

/**
 * Gate G G2 — `CoachingIntentSelector` production mode (no `injection`, no legacy overrides).
 * Proves the real Server Actions are used, with the correct arguments, and that the pre-existing
 * reliability gap (a failed mutation previously still updated the displayed selection) is fixed
 * identically to injected mode. The injected path is covered in
 * `coaching-intent-selector-injected.test.tsx`.
 */

const { setCoachingIntentActionMock, removeCoachingIntentActionMock } = vi.hoisted(() => ({
  setCoachingIntentActionMock: vi.fn(async (..._args: unknown[]): Promise<{ success: boolean; error?: string }> => ({
    success: true,
  })),
  removeCoachingIntentActionMock: vi.fn(
    async (..._args: unknown[]): Promise<{ success: boolean; error?: string }> => ({ success: true }),
  ),
}));

vi.mock("@/app/(app)/matches/[matchId]/coaching-actions/actions", () => ({
  setCoachingIntentAction: (...args: unknown[]) => setCoachingIntentActionMock(...args),
  removeCoachingIntentAction: (...args: unknown[]) => removeCoachingIntentActionMock(...args),
}));

describe("CoachingIntentSelector — production mode", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders the initial selected intent", () => {
    render(
      <CoachingIntentSelector scopeType="MATCH" scopeId="match-1" currentIntent="TEAM_FIRST" currentIntentId="intent-1" />,
    );

    expect(screen.getByRole("combobox")).toHaveValue("TEAM_FIRST");
  });

  it("calls setCoachingIntentAction with the correct arguments and updates the selection on success", async () => {
    const user = userEvent.setup();
    setCoachingIntentActionMock.mockResolvedValueOnce({ success: true });
    render(<CoachingIntentSelector scopeType="MATCH" scopeId="match-1" />);

    await user.selectOptions(screen.getByRole("combobox"), "RESET_AFTER_ERROR");

    await waitFor(() => expect(screen.getByRole("combobox")).toHaveValue("RESET_AFTER_ERROR"));
    expect(setCoachingIntentActionMock).toHaveBeenCalledWith("MATCH", "match-1", "RESET_AFTER_ERROR", null);
  });

  it("does not update the selection when the real action reports failure (regression: previously appeared saved)", async () => {
    const user = userEvent.setup();
    setCoachingIntentActionMock.mockResolvedValueOnce({ success: false, error: "Match not found or access denied." });
    render(<CoachingIntentSelector scopeType="MATCH" scopeId="match-1" currentIntent="TEAM_FIRST" currentIntentId="intent-1" />);

    await user.selectOptions(screen.getByRole("combobox"), "RESET_AFTER_ERROR");

    await waitFor(() => expect(screen.getByText("Match not found or access denied.")).toBeInTheDocument());
    expect(screen.getByRole("combobox")).toHaveValue("TEAM_FIRST");
  });

  it("calls removeCoachingIntentAction with the persisted id and clears the selection on success", async () => {
    const user = userEvent.setup();
    removeCoachingIntentActionMock.mockResolvedValueOnce({ success: true });
    render(<CoachingIntentSelector scopeType="MATCH" scopeId="match-1" currentIntent="TEAM_FIRST" currentIntentId="intent-1" />);

    await user.selectOptions(screen.getByRole("combobox"), "");

    await waitFor(() => expect(screen.getByRole("combobox")).toHaveValue(""));
    expect(removeCoachingIntentActionMock).toHaveBeenCalledWith("intent-1");
  });

  it("preserves the previous selection when removal fails", async () => {
    const user = userEvent.setup();
    removeCoachingIntentActionMock.mockResolvedValueOnce({ success: false, error: "Intent not found." });
    render(<CoachingIntentSelector scopeType="MATCH" scopeId="match-1" currentIntent="TEAM_FIRST" currentIntentId="intent-1" />);

    await user.selectOptions(screen.getByRole("combobox"), "");

    await waitFor(() => expect(screen.getByText("Intent not found.")).toBeInTheDocument());
    expect(screen.getByRole("combobox")).toHaveValue("TEAM_FIRST");
  });

  it("shows a controlled error, with no unhandled rejection, when the Server Action throws", async () => {
    const user = userEvent.setup();
    setCoachingIntentActionMock.mockRejectedValueOnce(new Error("Network error"));
    render(<CoachingIntentSelector scopeType="MATCH" scopeId="match-1" currentIntent="TEAM_FIRST" currentIntentId="intent-1" />);

    await user.selectOptions(screen.getByRole("combobox"), "RESET_AFTER_ERROR");

    await waitFor(() => expect(screen.getByText("Network error")).toBeInTheDocument());
    expect(screen.getByRole("combobox")).toHaveValue("TEAM_FIRST");
  });

  it("disables the control while pending and re-enables it once resolved", async () => {
    const user = userEvent.setup();
    let resolveAction!: (value: { success: boolean }) => void;
    setCoachingIntentActionMock.mockReturnValueOnce(new Promise((resolve) => (resolveAction = resolve)));
    render(<CoachingIntentSelector scopeType="MATCH" scopeId="match-1" />);

    await user.selectOptions(screen.getByRole("combobox"), "RESET_AFTER_ERROR");
    expect(screen.getByRole("combobox")).toBeDisabled();

    resolveAction({ success: true });
    await waitFor(() => expect(screen.getByRole("combobox")).not.toBeDisabled());
  });

  it("does not fabricate a removal id for an inherited intent with no match-scoped record", async () => {
    const user = userEvent.setup();
    render(<CoachingIntentSelector scopeType="MATCH" scopeId="match-1" currentIntent="TEAM_FIRST" />);

    await user.selectOptions(screen.getByRole("combobox"), "");

    expect(removeCoachingIntentActionMock).not.toHaveBeenCalled();
  });
});
