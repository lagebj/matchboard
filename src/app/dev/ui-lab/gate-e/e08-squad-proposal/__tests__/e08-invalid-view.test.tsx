import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "@/lib/theme/theme-provider";
import { E08InvalidView } from "../invalid/e08-invalid-view";
import { INVALID_SCENARIOS } from "../shared/e08-fixture-data";

function renderView() {
  return render(
    <ThemeProvider>
      <E08InvalidView />
    </ThemeProvider>,
  );
}

describe("Gate E W7 — E08-INVALID", () => {
  it("defaults to the first invalid scenario with at least one blocking issue shown", () => {
    renderView();
    expect(screen.getByText("Invalid alternative")).toBeInTheDocument();
    expect(screen.getByText(INVALID_SCENARIOS[0]!.explanation)).toBeInTheDocument();
  });

  it("switching scenarios changes the displayed blockers (stale feedback never lingers)", async () => {
    const user = userEvent.setup();
    renderView();
    const select = screen.getByLabelText("Scenario");
    await user.selectOptions(select, "protected-violation");
    expect(screen.getByText(/protected goalkeeper assignment/)).toBeInTheDocument();
    await user.selectOptions(select, "duplicate-assignment");
    expect(screen.queryByText(/protected goalkeeper assignment/)).not.toBeInTheDocument();
    expect(screen.getByText(/P08 is proposed for both/)).toBeInTheDocument();
  });

  it("the protected assignment is never shown as reassigned, even for the violation scenario", async () => {
    const user = userEvent.setup();
    renderView();
    await user.selectOptions(screen.getByLabelText("Scenario"), "protected-violation");
    expect(screen.getAllByText("Ida Fossum").length).toBeGreaterThan(0);
  });

  it("explains every scenario in neutral language, without disparaging a player's ability", () => {
    for (const scenario of INVALID_SCENARIOS) {
      expect(scenario.explanation).not.toMatch(/bad at|is bad|weak|terrible/i);
    }
  });
});
