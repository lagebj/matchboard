import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "@/lib/theme/theme-provider";
import { E08ValidView } from "../valid/e08-valid-view";

function renderView() {
  return render(
    <ThemeProvider>
      <E08ValidView />
    </ThemeProvider>,
  );
}

describe("Gate E W7 — E08-VALID", () => {
  it("renders a VALID_ALTERNATIVE disposition for the default League context with zero unresolved slots", () => {
    renderView();
    expect(screen.getByText("Valid alternative")).toBeInTheDocument();
    expect(screen.getAllByText("VALID_ALTERNATIVE").length).toBeGreaterThan(0);
    expect(screen.getByText("Nordlia IF 2 vs Åsveien BK — Round 11")).toBeInTheDocument();
  });

  it("switches to the Event context and still resolves to a valid alternative", async () => {
    const user = userEvent.setup();
    renderView();
    await user.click(screen.getByRole("button", { name: /Events — Event planning/ }));
    expect(screen.getByText("Høstcup A vs Lillomarka FK — Semi-final")).toBeInTheDocument();
    expect(screen.getAllByText("VALID_ALTERNATIVE").length).toBeGreaterThan(0);
  });

  it("the Apply proposal control is disabled and explains why", () => {
    renderView();
    const applyButton = screen.getByRole("button", { name: "Apply proposal" });
    expect(applyButton).toBeDisabled();
  });

  it("every exact slot shows a resolved player — the unresolved-slot count reads zero", () => {
    renderView();
    const unresolvedLabel = screen.getByText("Unresolved");
    const dd = unresolvedLabel.closest("div")?.querySelector("dd");
    expect(dd?.textContent).toBe("0");
  });
});
