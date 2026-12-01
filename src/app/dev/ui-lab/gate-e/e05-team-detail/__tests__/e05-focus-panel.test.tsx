import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "@/lib/theme/theme-provider";
import { E05FocusPanel } from "../shared/e05-focus-panel";
import { focuses, emptyFocuses } from "../shared/e05-fixture-data";

function renderPanel(initialFocuses = focuses) {
  return render(
    <ThemeProvider>
      <E05FocusPanel initialFocuses={initialFocuses.map((f) => ({ ...f }))} />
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
});
