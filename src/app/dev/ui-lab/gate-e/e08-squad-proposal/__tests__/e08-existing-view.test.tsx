import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "@/lib/theme/theme-provider";
import { E08ExistingView } from "../existing/e08-existing-view";

function renderView() {
  return render(
    <ThemeProvider>
      <E08ExistingView />
    </ThemeProvider>,
  );
}

describe("Gate E W7 — E08-EXISTING", () => {
  it("shows the existing protected plan before any alternative is applied", () => {
    renderView();
    expect(screen.getByText(/3 protected assignment/)).toBeInTheDocument();
  });

  it("the addition alternative is valid and preserves every protected player", () => {
    renderView();
    expect(screen.getAllByText("VALID_ALTERNATIVE").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Theodor Berg").length).toBeGreaterThan(0);
  });

  it("switching to the rejected alternative blocks the proposal and keeps the protected centre-back", async () => {
    const user = userEvent.setup();
    renderView();
    await user.selectOptions(screen.getByLabelText("Alternative"), "rejected");
    expect(screen.getAllByText("INVALID_ALTERNATIVE").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Theodor Berg").length).toBeGreaterThan(0);
  });

  it("works identically for the Event context", async () => {
    const user = userEvent.setup();
    renderView();
    await user.click(screen.getByRole("button", { name: /Events — Event planning/ }));
    expect(screen.getAllByText("VALID_ALTERNATIVE").length).toBeGreaterThan(0);
  });
});
