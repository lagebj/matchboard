import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "@/lib/theme/theme-provider";
import E03SparsePage from "../page";

async function renderPage(tab?: string) {
  const element = await E03SparsePage({ searchParams: Promise.resolve({ tab }) });
  return render(<ThemeProvider>{element}</ThemeProvider>);
}

describe("Gate E W3 — E03 sparse season evidence", () => {
  it("Overview renders exactly the two eligible stories, never a fabricated minimum count", async () => {
    await renderPage();
    expect(screen.getByText("Opportunity distribution")).toBeInTheDocument();
    expect(screen.getByText("Unresolved coaching and development themes")).toBeInTheDocument();
    expect(screen.queryByText("Support and movement concentration")).not.toBeInTheDocument();
    expect(screen.queryByText("Positional breadth and development exposure")).not.toBeInTheDocument();
    expect(screen.queryByText("Recurring tactical and team patterns")).not.toBeInTheDocument();
  });

  it("the directional comparator panel honestly states no earlier season exists", async () => {
    await renderPage();
    expect(screen.getByText(/No earlier finalised league season exists/)).toBeInTheDocument();
  });

  it("Teams tab shows the single team with zero support/movement, not an invented value", async () => {
    await renderPage("teams");
    expect(screen.getByText("Fjellsiden IF")).toBeInTheDocument();
    const zeros = screen.getAllByText("0");
    expect(zeros.length).toBeGreaterThanOrEqual(2);
  });

  it("Development tab shows the one active development focus", async () => {
    await renderPage("development");
    expect(screen.getByText("Active development focuses")).toBeInTheDocument();
    expect(screen.getByText("Ball control")).toBeInTheDocument();
  });

  it("Players/Opportunity tabs disclose they are out of this wave's scope", async () => {
    await renderPage("opportunity");
    expect(screen.getByText(/out of this wave's scope/)).toBeInTheDocument();
  });
});
