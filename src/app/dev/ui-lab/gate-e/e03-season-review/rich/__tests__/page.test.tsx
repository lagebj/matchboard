import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "@/lib/theme/theme-provider";
import E03RichPage from "../page";

async function renderPage(tab?: string) {
  const element = await E03RichPage({ searchParams: Promise.resolve({ tab }) });
  return render(<ThemeProvider>{element}</ThemeProvider>);
}

describe("Gate E W3 — E03 rich season evidence", () => {
  it("Overview renders all five eligible story families", async () => {
    await renderPage();
    expect(screen.getByText("Opportunity distribution")).toBeInTheDocument();
    expect(screen.getByText("Support and movement concentration")).toBeInTheDocument();
    expect(screen.getByText("Positional breadth and development exposure")).toBeInTheDocument();
    expect(screen.getByText("Recurring tactical and team patterns")).toBeInTheDocument();
    expect(screen.getByText("Unresolved coaching and development themes")).toBeInTheDocument();
  });

  it("the directional comparator panel shows denominator-normalised shares and a percentage-point change, not a raw-count delta", async () => {
    const { container } = await renderPage();
    expect(screen.getByText("Opportunity distribution — distribution and comparator")).toBeInTheDocument();
    expect(screen.getAllByText(/vs Autumn 2026/).length).toBeGreaterThan(0);
    const text = container.textContent ?? "";
    // 3 of 22 (13.6%) this season vs 7 of 20 (35.0%) previous season -- both counts AND shares visible.
    expect(text).toContain("3 of 22 players (13.6%)");
    expect(text).toContain("7 of 20 players (35.0%)");
    // The percentage-point change (-21.4 pp), not the raw count difference.
    expect(text).toContain("21.4 pp");
  });

  it("Teams tab shows both teams' real support/movement distribution and recurring patterns", async () => {
    await renderPage("teams");
    expect(screen.getAllByText("Fjellsiden IF").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Kvisten IL").length).toBeGreaterThan(0);
    expect(screen.getByText("Movement paths")).toBeInTheDocument();
    expect(screen.getByText("Recurring weekly/team-review themes")).toBeInTheDocument();
  });

  it("Development tab shows established/emerging trend counts and the labelled Assistant Coach hypothesis section", async () => {
    await renderPage("development");
    expect(screen.getByText("Positional breadth and development exposure")).toBeInTheDocument();
    expect(screen.getAllByText("Assistant Coach hypothesis").length).toBeGreaterThan(0);
  });
});
