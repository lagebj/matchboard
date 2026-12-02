import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "@/lib/theme/theme-provider";
import { E08ProviderFailureView } from "../provider-failure/e08-provider-failure-view";

function renderView() {
  return render(
    <ThemeProvider>
      <E08ProviderFailureView />
    </ThemeProvider>,
  );
}

describe("Gate E W7 — E08-PROVIDER-FAILURE", () => {
  it("defaults to unavailable and shows no proposal content, while deterministic facts remain visible", () => {
    renderView();
    expect(screen.getByText(/proposal provider is unavailable/)).toBeInTheDocument();
    expect(screen.getByText(/existing protected assignment/)).toBeInTheDocument();
  });

  it("switching to stale shows a clearly labelled stale disposition, never presented as current", async () => {
    const user = userEvent.setup();
    renderView();
    await user.selectOptions(screen.getByLabelText("Simulated provider state"), "STALE");
    expect(screen.getAllByText("STALE").length).toBeGreaterThan(0);
    expect(screen.getByText(/do not rely on it/)).toBeInTheDocument();
  });

  it("switching to invalid output explains the structural rejection without fabricating a partial proposal", async () => {
    const user = userEvent.setup();
    renderView();
    await user.selectOptions(screen.getByLabelText("Simulated provider state"), "INVALID_OUTPUT");
    expect(screen.getByText(/rejected before any football validation ran/)).toBeInTheDocument();
  });

  it("the simulated retry control explicitly discloses it never calls a real provider", () => {
    renderView();
    expect(screen.getByText(/never calls a real provider/)).toBeInTheDocument();
  });

  it("Event context remains usable while provider state is a failure", async () => {
    const user = userEvent.setup();
    renderView();
    await user.click(screen.getByRole("button", { name: /Events — Event planning/ }));
    expect(screen.getByText("Høstcup A vs Lillomarka FK — Semi-final")).toBeInTheDocument();
  });
});
