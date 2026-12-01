import { describe, it, expect } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "@/lib/theme/theme-provider";
import E05FocusPage from "../focus/page";
import E05MovementPage from "../movement/page";
import E05HistoryPage from "../history/page";

function renderPage(Page: () => React.ReactElement) {
  return render(
    <ThemeProvider>
      <Page />
    </ThemeProvider>,
  );
}

describe("Gate E W5 — E05 shared identity stays stable across Focus/Movement/History", () => {
  for (const [label, Page] of [
    ["Focus", E05FocusPage],
    ["Movement", E05MovementPage],
    ["History", E05HistoryPage],
  ] as const) {
    it(`${label} renders the same team, group, and season identity`, () => {
      renderPage(Page);
      expect(screen.getByRole("heading", { name: "Lions U12" })).toBeInTheDocument();
      expect(screen.getByText("Eagles U12 Group")).toBeInTheDocument();
      expect(screen.getByText("Autumn 2026")).toBeInTheDocument();
    });

    it(`${label} shows the out-of-scope tabs as disabled references, never as working controls`, () => {
      renderPage(Page);
      for (const tabLabel of ["Squad", "Current Round", "Recommended lineup", "Possible movement", "Patterns", "Rules & Links"]) {
        const tab = screen.getByRole("button", { name: tabLabel });
        expect(tab).toBeDisabled();
      }
      expect(screen.getByText(/remain in production Team Detail/)).toBeInTheDocument();
    });

    it(`${label} marks exactly one tab as the current page`, () => {
      renderPage(Page);
      const current = screen.getAllByRole("link").filter((el) => el.getAttribute("aria-current") === "page");
      expect(current).toHaveLength(1);
      expect(current[0]).toHaveTextContent(label);
    });

    it(`${label} shows the collapsed season patterns row, not a repeated 3-card grid`, () => {
      renderPage(Page);
      expect(screen.getByText("Season patterns")).toBeInTheDocument();
      // E05-R1 remediation: the genuinely-derived pattern (built via the real
      // buildTacticalThemePatterns(), not hand-classified) is ESTABLISHED, not EMERGING.
      expect(screen.getByText("Pressing")).toBeInTheDocument();
      expect(screen.getByText("Established pattern")).toBeInTheDocument();
    });

    // E05-R4 remediation: the collapsed row previously had no way to inspect evidence at all.
    it(`${label} can expand the Season Patterns chip to reveal its evidence sentence, collapsed by default`, async () => {
      const user = userEvent.setup();
      renderPage(Page);
      const evidenceSentence = screen.getByText(/Recorded as working in 6 matches this season/);
      expect(evidenceSentence).not.toBeVisible();
      await user.click(screen.getByText("Pressing"));
      expect(evidenceSentence).toBeVisible();
      expect(screen.getByText(/Trajectory: Stronger recently/)).toBeVisible();
    });
  }

  it("the other two task tabs are real links that would navigate to a different page", () => {
    renderPage(E05FocusPage);
    expect(screen.getByRole("link", { name: "Movement" })).toHaveAttribute("href", "/dev/ui-lab/gate-e/e05-team-detail/movement");
    expect(screen.getByRole("link", { name: "History" })).toHaveAttribute("href", "/dev/ui-lab/gate-e/e05-team-detail/history");
  });
});

describe("Gate E W5 — E05-FOCUS page", () => {
  it("shows active focuses first and a past-focus disclosure, not a large empty header", () => {
    renderPage(E05FocusPage);
    expect(screen.getByText("Build out from the back under press")).toBeInTheDocument();
    expect(screen.getByText("First-touch control in tight channels")).toBeInTheDocument();
    expect(screen.getByText(/Past focus \(2\)/)).toBeInTheDocument();
    // Collapsed, not absent — visibility is the real assertion for a closed <details> (brief §17).
    expect(screen.getByText("Set-piece marking assignments")).not.toBeVisible();
  });

  it("the local-only banner is present and no production card-strip metrics appear", () => {
    renderPage(E05FocusPage);
    expect(screen.getByText(/not saved/)).toBeInTheDocument();
    expect(screen.queryByText("Core")).not.toBeInTheDocument();
    expect(screen.queryByText("Sent")).not.toBeInTheDocument();
  });
});

describe("Gate E W5 — E05-MOVEMENT page", () => {
  it("shows explicit incoming/outgoing text labels, not only arrow orientation", () => {
    renderPage(E05MovementPage);
    // Two "Outgoing support" entries exist by design: the established Round 2 movement and the
    // draft Round 6 (planning) proposal for the same player (brief §9 "draft vs. established").
    expect(screen.getAllByText("Outgoing support")).toHaveLength(2);
    expect(screen.getByText("Incoming support")).toBeInTheDocument();
    expect(screen.getByText("Incoming development movement")).toBeInTheDocument();
    expect(screen.getByText("Incoming squad repair")).toBeInTheDocument();
  });

  it("shows a draft entry distinctly, and the draft/established distinction is visible", () => {
    renderPage(E05MovementPage);
    expect(screen.getByText("Draft — not yet finalised")).toBeInTheDocument();
  });

  it("keeps Possible movement as a named reference, never merged into recorded movement", () => {
    renderPage(E05MovementPage);
    expect(screen.getByText(/Possible movement \(production\)/)).toBeInTheDocument();
  });
});

describe("Gate E W5 — E05-HISTORY page", () => {
  it("lists finalized rounds newest first", () => {
    renderPage(E05HistoryPage);
    const list = screen.getByTestId("e05-history-list");
    const headings = within(list).getAllByText(/^Round \d$/).map((el) => el.textContent);
    expect(headings).toEqual(["Round 5", "Round 4", "Round 3", "Round 2", "Round 1"]);
  });

  it("declares its League Season scope honestly instead of claiming a filter that does not exist", () => {
    renderPage(E05HistoryPage);
    expect(screen.getByText(/does not currently filter finalized-round history/)).toBeInTheDocument();
  });

  it("a round's detail disclosure is closed by default and opens to show its own reconciled movement", async () => {
    renderPage(E05HistoryPage);
    const list = screen.getByTestId("e05-history-list");
    const rows = within(list).getAllByRole("group");
    const round3 = rows.find((r) => within(r).queryByText("Round 3"))! as HTMLDetailsElement;
    expect(round3.tagName).toBe("DETAILS");
    expect(round3).not.toHaveAttribute("open");
    const noahBerg = within(round3).getByText(/Noah Berg/);
    expect(noahBerg).not.toBeVisible();
    const user = userEvent.setup();
    await user.click(within(round3).getByText("Round 3"));
    expect(noahBerg).toBeVisible();
  });

  it("a round with no recorded movement says so explicitly", () => {
    renderPage(E05HistoryPage);
    const list = screen.getByTestId("e05-history-list");
    const rows = within(list).getAllByRole("group");
    const round1 = rows.find((r) => within(r).queryByText("Round 1"))!;
    expect(within(round1).getByText("No movement recorded for this round.")).toBeInTheDocument();
  });
});
