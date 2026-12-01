import { describe, it, expect } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@/lib/theme/theme-provider";
import KnownPage from "../history-known/page";
import UnknownPage from "../history-unknown/page";

async function renderKnown(panel?: string, open?: string) {
  const element = await KnownPage({ searchParams: Promise.resolve({ panel, open }) });
  return render(<ThemeProvider>{element}</ThemeProvider>);
}

async function renderUnknown(panel?: string, open?: string) {
  const element = await UnknownPage({ searchParams: Promise.resolve({ panel, open }) });
  return render(<ThemeProvider>{element}</ThemeProvider>);
}

describe("Gate E W4 — E04-KNOWN (opponent history known)", () => {
  it("defaults to the Match Preparation panel with the real upcoming match identity", async () => {
    await renderKnown();
    expect(screen.getByText("Nordstrand IL vs Lysaker FK")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Match preparation" })).toHaveAttribute("aria-current", "page");
  });

  it("the compact opponent memory shows recent encounters and recurring patterns with qualifiers, never a false 0-0", async () => {
    await renderKnown();
    expect(screen.getByText("What we know about this opponent")).toBeInTheDocument();
    expect(screen.getByText("Pressing described as a problem in 2 of 3 recorded meetings against this opponent.")).toBeInTheDocument();
    expect(screen.getByText("Consistent · seen in the most recent meeting")).toBeInTheDocument();
    expect(screen.getByText("Chance creation evidence is mixed across recorded meetings against this opponent.")).toBeInTheDocument();
    expect(screen.queryByText(/Drew 0.0/)).not.toBeInTheDocument();
    expect(screen.queryByText("Set plays has one recorded observation against this opponent.")).not.toBeInTheDocument();
  });

  it("switching to Opponent detail preserves the same opponent and upcoming match identity", async () => {
    await renderKnown("opponent-detail");
    expect(screen.getByRole("link", { name: "Opponent detail" })).toHaveAttribute("aria-current", "page");
    expect(screen.getAllByText("Lysaker FK").length).toBeGreaterThan(0);
    expect(screen.getByText(/Preparing for the upcoming match on/)).toBeInTheDocument();
    expect(screen.getByText(/Saturday, 27 March 2027/)).toBeInTheDocument();
  });

  it("Opponent detail shows the real full W/D/L record from the uncapped history", async () => {
    await renderKnown("opponent-detail");
    expect(screen.getByText("2W")).toBeInTheDocument();
    expect(screen.getByText("2D")).toBeInTheDocument();
    expect(screen.getByText("1L")).toBeInTheDocument();
    expect(screen.getByText("10–7")).toBeInTheDocument();
    const list = screen.getByTestId("e04-encounter-detail-list");
    expect(within(list).getAllByRole("listitem")).toHaveLength(5);
  });

  it("the cancelled and unrecorded-result encounters outside the compact memory's 5-match cap are actually rendered, distinctly, not just present in data", async () => {
    await renderKnown("opponent-detail");
    const older = screen.getByTestId("e04-older-encounters");
    expect(within(older).getAllByRole("listitem")).toHaveLength(2);
    const cancelled = screen.getByTestId("e04-older-encounter-match-gate-e-w4-e04-2025-04");
    expect(cancelled).toHaveTextContent("Cancelled");
    const unrecorded = screen.getByTestId("e04-older-encounter-match-gate-e-w4-e04-2024-09");
    expect(unrecorded).toHaveTextContent("Result not recorded");
    // Neither of these ever appears inside the capped, 5-row chronology.
    const cappedList = screen.getByTestId("e04-encounter-detail-list");
    expect(within(cappedList).queryByTestId("e04-encounter-match-gate-e-w4-e04-2025-04")).not.toBeInTheDocument();
    expect(within(cappedList).queryByTestId("e04-encounter-match-gate-e-w4-e04-2024-09")).not.toBeInTheDocument();
  });

  it("the recurring-evidence section in Opponent detail is the exact same patterns as Match Preparation's compact memory", async () => {
    await renderKnown("opponent-detail");
    const section = screen.getByTestId("e04-recurring-patterns");
    expect(within(section).getAllByRole("listitem")).toHaveLength(2);
    expect(within(section).getByText("Pressing described as a problem in 2 of 3 recorded meetings against this opponent.")).toBeInTheDocument();
    expect(screen.getByText(/One or more additional observations exist/)).toBeInTheDocument();
  });

  it("each encounter is a disclosure the coach can open for its own observation — detail on demand, not a second table", async () => {
    await renderKnown("opponent-detail");
    const row = screen.getByTestId("e04-encounter-match-gate-e-w4-e04-2026-11");
    expect(row.tagName).toBe("DETAILS");
    expect(row).not.toHaveAttribute("open");
    expect(row).toHaveTextContent(/Same early high press again from kickoff/);
    const noObservationRow = screen.getByTestId("e04-encounter-match-gate-e-w4-e04-2026-05");
    expect(noObservationRow).toHaveTextContent("No coach observation recorded for this meeting.");
  });

  it('"Review this evidence in Match Preparation" returns to the same upcoming match, never a mutation', async () => {
    await renderKnown("opponent-detail");
    const cta = screen.getByTestId("e04-review-in-preparation");
    expect(cta.tagName).toBe("A");
    expect(cta.getAttribute("href")).toBe("/dev/ui-lab/gate-e/e04-opponent-context/history-known");
    expect(screen.queryByRole("button", { name: /apply|accept|update plan|update lineup/i })).not.toBeInTheDocument();
  });

  it("switching panels never changes the route's own upcoming-match context (same kickoff on both panels)", async () => {
    const { unmount } = await renderKnown();
    expect(screen.getByText(/Upcoming League match.*27 March 2027.*18:00/)).toBeInTheDocument();
    unmount();
    await renderKnown("opponent-detail");
    expect(screen.getByText(/Preparing for the upcoming match on Saturday, 27 March 2027, 18:00/)).toBeInTheDocument();
  });

  it("Match Preparation section order follows ADR-0157 §6: identity/readiness, then opponent memory, then the ranked-insights placeholder", async () => {
    const { container } = await renderKnown();
    const order = [...container.querySelectorAll('[data-testid^="e04-prep-"]')].map((el) => el.getAttribute("data-testid"));
    expect(order).toEqual(["e04-prep-readiness", "e04-prep-opponent-memory", "e04-prep-insights-placeholder", "e04-prep-secondary-context"]);
  });

  it("the local history adapter renders the real fixture data, with every link kept inside the UI Lab fixture environment", async () => {
    await renderKnown("opponent-detail");
    const anchors = screen.getAllByRole("link") as HTMLAnchorElement[];
    for (const a of anchors) {
      const href = a.getAttribute("href") ?? "";
      expect(href).not.toMatch(/^\/opponents\//);
      expect(href).not.toMatch(/^\/matches\//);
    }
    const recentLink = screen.getByTestId("e04-recent-match-link-match-gate-e-w4-e04-2026-11");
    expect(recentLink.getAttribute("href")).toBe(
      "/dev/ui-lab/gate-e/e04-opponent-context/history-known?panel=opponent-detail&open=match-gate-e-w4-e04-2026-11#e04-encounter-match-gate-e-w4-e04-2026-11",
    );
    const viewHistoryLink = screen.getByRole("link", { name: "View encounter history" });
    expect(viewHistoryLink.getAttribute("href")).toBe("/dev/ui-lab/gate-e/e04-opponent-context/history-known?panel=opponent-detail#e04-encounter-chronology");
  });

  it("?open=<matchId> pre-expands the correct encounter via real server-rendered state, not client JS", async () => {
    await renderKnown("opponent-detail", "match-gate-e-w4-e04-2026-11");
    const openRow = screen.getByTestId("e04-encounter-match-gate-e-w4-e04-2026-11");
    expect(openRow).toHaveAttribute("open");
    const closedRow = screen.getByTestId("e04-encounter-match-gate-e-w4-e04-2026-08");
    expect(closedRow).not.toHaveAttribute("open");
  });

  it("an unrecognised ?open value matches no encounter — every disclosure stays collapsed", async () => {
    await renderKnown("opponent-detail", "not-a-real-match-id");
    for (const row of screen.getByTestId("e04-encounter-detail-list").querySelectorAll("details")) {
      expect(row).not.toHaveAttribute("open");
    }
  });
});

describe("Gate E W4 — E04-UNKNOWN (opponent history unknown)", () => {
  it("the opponent remains identifiable even though no history exists", async () => {
    await renderUnknown();
    expect(screen.queryByText("Lysaker FK")).not.toBeInTheDocument();
    expect(screen.getByText("Nordstrand IL vs Brattholmen UIL")).toBeInTheDocument();
  });

  it("no fictional encounter, pattern, or confidence label appears anywhere in Match Preparation", async () => {
    await renderUnknown();
    expect(screen.queryByText("What we know about this opponent")).not.toBeInTheDocument();
    expect(screen.queryByText(/Consistent|Mixed|Single observation/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Won|Lost|Drew/)).not.toBeInTheDocument();
  });

  it("the absence of history is explained clearly via the explicitly directional note, not silently", async () => {
    await renderUnknown();
    const note = screen.getByTestId("e04-directional-empty-history-note");
    expect(note).toHaveTextContent("Directional — not yet in production");
    expect(note).toHaveTextContent("No recorded meetings with this opponent yet.");
  });

  it("coach preparation continues normally — the preparation checklist still renders", async () => {
    await renderUnknown();
    expect(screen.getByText(/complete/)).toBeInTheDocument();
  });

  it("Opponent detail shows the real linked-opponent empty state, not an invented one", async () => {
    await renderUnknown("opponent-detail");
    expect(screen.getByText("No previous encounters with this opponent.")).toBeInTheDocument();
    expect(screen.queryByTestId("e04-recurring-patterns")).not.toBeInTheDocument();
    expect(screen.queryByTestId("e04-encounter-detail-list")).not.toBeInTheDocument();
    expect(screen.queryByTestId("e04-older-encounters")).not.toBeInTheDocument();
  });

  it("the review-in-preparation CTA is still offered from Opponent detail even with no evidence yet", async () => {
    await renderUnknown("opponent-detail");
    expect(screen.getByTestId("e04-review-in-preparation")).toBeInTheDocument();
  });

  it("Match Preparation section order follows ADR-0157 §6, with the directional empty-history note in the opponent-memory position", async () => {
    const { container } = await renderUnknown();
    const order = [...container.querySelectorAll('[data-testid^="e04-prep-"]')].map((el) => el.getAttribute("data-testid"));
    expect(order).toEqual(["e04-prep-readiness", "e04-prep-opponent-memory", "e04-prep-insights-placeholder", "e04-prep-secondary-context"]);
    const memorySection = screen.getByTestId("e04-prep-opponent-memory");
    expect(within(memorySection).getByTestId("e04-directional-empty-history-note")).toBeInTheDocument();
  });

  it("no visible link resolves to a synthetic production record", async () => {
    await renderUnknown("opponent-detail");
    for (const a of screen.getAllByRole("link") as HTMLAnchorElement[]) {
      const href = a.getAttribute("href") ?? "";
      expect(href).not.toMatch(/^\/opponents\//);
      expect(href).not.toMatch(/^\/matches\//);
    }
  });
});
