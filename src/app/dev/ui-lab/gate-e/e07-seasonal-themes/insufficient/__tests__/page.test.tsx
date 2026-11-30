import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "@/lib/theme/theme-provider";
import E07InsufficientPage from "../page";

function renderPage() {
  return render(
    <ThemeProvider>
      <E07InsufficientPage />
    </ThemeProvider>,
  );
}

describe("Gate E W3 — E07 insufficient sample for comparison", () => {
  it("renders the real TeamPatternsTab empty-evidence state, naming the real match count", () => {
    renderPage();
    expect(screen.getByText("Season patterns will appear as completed-match evidence builds.")).toBeInTheDocument();
    expect(screen.getByText(/2 completed matches so far this season/)).toBeInTheDocument();
  });

  it("never shows a trajectory label, confidence label or fabricated trend for the insufficient state", () => {
    renderPage();
    expect(screen.queryByText("Established pattern")).not.toBeInTheDocument();
    expect(screen.queryByText("Emerging pattern")).not.toBeInTheDocument();
    expect(screen.queryByText(/Stronger recently|Less evident recently/)).not.toBeInTheDocument();
  });

  it("the directional note explicitly names the evidence-sufficiency bar and the real sample count", () => {
    renderPage();
    expect(screen.getByText(/2 completed matches this season/)).toBeInTheDocument();
    expect(screen.getByText(/ConfidenceLevel.INSUFFICIENT/)).toBeInTheDocument();
  });
});
