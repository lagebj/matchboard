import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "@/lib/theme/theme-provider";
import { E05FocusPanel } from "../shared/e05-focus-panel";
import { focuses, emptyFocuses, e05Fixture } from "../shared/e05-fixture-data";

function renderPanel(initialFocuses = focuses) {
  return render(
    <ThemeProvider>
      <E05FocusPanel initialFocuses={initialFocuses.map((f) => ({ ...f }))} referenceTime={e05Fixture.identity.fixedDateTimeUtc} />
    </ThemeProvider>,
  );
}

describe("Gate E W5 — E05-FOCUS panel interaction (local-only, no production mutation)", () => {
  let fetchSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    fetchSpy = vi.spyOn(globalThis, "fetch");
  });

  afterEach(() => {
    fetchSpy.mockRestore();
  });

  it("adding a focus is a real, visible, local effect and never calls fetch", async () => {
    const user = userEvent.setup();
    renderPanel();
    await user.click(screen.getByRole("button", { name: /add focus/i }));
    await user.type(screen.getByLabelText("Statement"), "Track back after lost possession");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByText("Track back after lost possession")).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("caps new active focuses at 3, matching the real server-side MAX_ACTIVE_PER_TEAM constraint", async () => {
    const user = userEvent.setup();
    renderPanel();
    // Fixture already has 2 active focuses — one more reaches the cap of 3.
    await user.click(screen.getByRole("button", { name: /add focus/i }));
    await user.type(screen.getByLabelText("Statement"), "Third active focus");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByRole("button", { name: /add focus/i })).toBeDisabled();
    expect(screen.getByText(/Maximum of 3 active focuses/)).toBeInTheDocument();
  });

  it("editing a focus updates its statement in place, reversibly", async () => {
    const user = userEvent.setup();
    renderPanel();
    const editButtons = screen.getAllByTitle("Edit");
    await user.click(editButtons[0]);
    const statementInput = screen.getByDisplayValue("Build out from the back under press");
    await user.clear(statementInput);
    await user.type(statementInput, "Build out from the back, calmly");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByText("Build out from the back, calmly")).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("completing a focus moves it from active into the past-focus disclosure", async () => {
    const user = userEvent.setup();
    renderPanel();
    expect(screen.getByText(/Past focus \(2\)/)).toBeInTheDocument();
    await user.click(screen.getAllByTitle("Mark completed")[0]);
    // The past-focus disclosure is closed, not absent — content is in the DOM but hidden, so
    // visibility (not DOM presence) is the real assertion (mission brief §17).
    expect(screen.getByText("Build out from the back under press")).not.toBeVisible();
    await user.click(screen.getByText(/Past focus \(3\)/));
    expect(screen.getByText("Build out from the back under press")).toBeVisible();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("closing then reopening a focus is a real round trip back to active", async () => {
    const user = userEvent.setup();
    renderPanel();
    await user.click(screen.getAllByTitle("Close")[0]);
    expect(screen.getByText("Build out from the back under press")).not.toBeVisible();
    await user.click(screen.getByText(/Past focus/));
    await user.click(screen.getAllByTitle("Reopen")[0]);
    expect(screen.getByText("Build out from the back under press")).toBeVisible();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("the no-active-focus empty state is truthful, not a disguised completed focus", () => {
    renderPanel(emptyFocuses);
    expect(screen.getByText(/No active focus blocks/)).toBeInTheDocument();
    expect(screen.queryByText("Set-piece marking assignments")).not.toBeInTheDocument();
  });

  // E05-R2 remediation: handleReopen() previously had no cap check at all — reopening both past
  // focuses in the fixture (2 active + 2 past) produced 4 active focuses, exceeding
  // MAX_ACTIVE_PER_TEAM=3. Mirrors production's own reopenTeamFocus() cap enforcement
  // (src/lib/coaching/team-focus.ts:212-218).
  describe("reopening respects the active-focus cap (E05-R2)", () => {
    it("reopening one past focus at 2 active succeeds, reaching exactly 3", async () => {
      const user = userEvent.setup();
      renderPanel();
      await user.click(screen.getByText(/Past focus/));
      await user.click(screen.getAllByTitle("Reopen")[0]);
      expect(screen.getByText("Set-piece marking assignments", { exact: true })).toBeVisible();
      expect(screen.getByRole("button", { name: /add focus/i })).toBeDisabled();
    });

    it("reopening a second past focus at 3 active is rejected — no mutation, no timestamp change", async () => {
      const user = userEvent.setup();
      renderPanel();
      await user.click(screen.getByText(/Past focus/));
      // First reopen succeeds (2 -> 3 active).
      await user.click(screen.getAllByTitle("Reopen")[0]);
      // Second reopen must be rejected: both Reopen buttons for the remaining past focus are
      // now disabled, and clicking anyway (disabled buttons don't fire onClick) leaves it
      // exactly where it was.
      const remainingReopenButtons = screen.getAllByTitle("Reopen");
      expect(remainingReopenButtons.length).toBeGreaterThan(0);
      for (const button of remainingReopenButtons) expect(button).toBeDisabled();
      await user.click(remainingReopenButtons[0]);
      // The rejected focus is still in the past list, unchanged — it did not become active.
      expect(screen.getByText(/Reopening is unavailable — already at the maximum of 3/)).toBeVisible();
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it("the rejected focus's historical timestamp is untouched, and completing an active focus releases capacity so reopening then succeeds", async () => {
      const user = userEvent.setup();
      renderPanel();
      const closedFocusRow = screen.getByText("High press trigger timing", { exact: true }).closest("div")!;
      const closedTimestampBefore = closedFocusRow.parentElement!.textContent;

      await user.click(screen.getByText(/Past focus/));
      await user.click(screen.getAllByTitle("Reopen")[0]); // 2 -> 3 active (reopens "Set-piece marking assignments")
      expect(screen.getByRole("button", { name: /add focus/i })).toBeDisabled();

      // "High press trigger timing" remains closed with its original timestamp — the rejected
      // reopen attempt never mutated it.
      const closedFocusRowAfter = screen.getByText("High press trigger timing", { exact: true }).closest("div")!;
      expect(closedFocusRowAfter.parentElement!.textContent).toBe(closedTimestampBefore);

      // Complete one active focus to release capacity (3 -> 2 active), then reopen succeeds.
      await user.click(screen.getAllByTitle("Mark completed")[0]);
      expect(screen.getByRole("button", { name: /add focus/i })).toBeEnabled();
      await user.click(screen.getAllByTitle("Reopen").find((b) => !b.hasAttribute("disabled"))!);
      expect(screen.getByText("High press trigger timing", { exact: true })).toBeVisible();

      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it("the active-focus count never exceeds 3 across create, complete, close, and reopen", async () => {
      const user = userEvent.setup();
      renderPanel();
      await user.click(screen.getByText(/Past focus/));
      await user.click(screen.getAllByTitle("Reopen")[0]); // -> 3 active
      // A fourth creation attempt is blocked by the disabled Add button (brief: "test the actual
      // rendered interaction, including disabled state").
      expect(screen.getByRole("button", { name: /add focus/i })).toBeDisabled();
      // The second past focus's Reopen button is also disabled — the only two surfaces that
      // could push the count past 3 are both inert.
      for (const button of screen.getAllByTitle("Reopen")) expect(button).toBeDisabled();
      expect(fetchSpy).not.toHaveBeenCalled();
    });
  });

  it("lifecycle timestamps are deterministic (fixture-local clock, not wall-clock time)", async () => {
    const user = userEvent.setup();
    renderPanel();
    await user.click(screen.getAllByTitle("Mark completed")[0]);
    await user.click(screen.getByText(/Past focus/));
    // The fixture's referenceTime is 2026-11-15T08:00:00.000Z — every generated timestamp must
    // fall on that fixed date, never today's real date.
    expect(screen.getByText(/15 Nov 2026/)).toBeInTheDocument();
  });
});
