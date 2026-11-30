import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "@/lib/theme/theme-provider";
import E07TwoWindowsPage from "../page";

function renderPage() {
  return render(
    <ThemeProvider>
      <E07TwoWindowsPage />
    </ThemeProvider>,
  );
}

describe("Gate E W3 — E07 supported seasonal theme comparison", () => {
  it("shows both themes with distinct trajectory labels", () => {
    renderPage();
    expect(screen.getAllByText("Stronger recently").length).toBeGreaterThan(0);
    expect(screen.getByText("Less evident recently")).toBeInTheDocument();
  });

  it("shows the real Established/Emerging pattern confidence labels", () => {
    renderPage();
    expect(screen.getAllByText("Established pattern").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Emerging pattern").length).toBeGreaterThan(0);
  });

  it("the directional window breakdown shows two distinct window labels per theme", () => {
    renderPage();
    expect(screen.getAllByText(/^Earlier \(from/).length).toBe(2);
    expect(screen.getAllByText(/^Recent \(last/).length).toBe(2);
  });

  it("every window breakdown is explicitly labelled directional, not a production claim", () => {
    renderPage();
    expect(screen.getAllByText("Directional — UI Lab only").length).toBeGreaterThanOrEqual(2);
  });
});
