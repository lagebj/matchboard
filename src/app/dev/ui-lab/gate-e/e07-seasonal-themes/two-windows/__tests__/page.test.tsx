import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { ThemeProvider } from "@/lib/theme/theme-provider";
import E07TwoWindowsPage from "../page";

/**
 * Plain `container.textContent` / `querySelectorAll` assertions are used throughout instead of
 * `screen.getByText(regex)` — an unanchored regex substring matcher matches every ancestor
 * element whose concatenated `textContent` happens to contain the substring (the figure, its
 * wrapping `<div>`s, ...), not just the one visible label, which silently inflates match counts
 * (the exact `getByText` strict-mode/locator-ambiguity class of bug already seen elsewhere in
 * this repo's Playwright specs).
 */
function renderPage() {
  return render(
    <ThemeProvider>
      <E07TwoWindowsPage />
    </ThemeProvider>,
  );
}

describe("Gate E W3 — E07 supported seasonal theme comparison", () => {
  it("shows both themes with distinct trajectory labels", () => {
    const { container } = renderPage();
    const text = container.textContent ?? "";
    expect(text).toContain("Stronger recently");
    expect(text).toContain("Less evident recently");
  });

  it("shows the real Established pattern confidence label for both canonically-derived patterns, never Emerging", () => {
    const { container } = renderPage();
    const matches = container.textContent?.match(/Established pattern/g) ?? [];
    expect(matches.length).toBeGreaterThanOrEqual(2);
    expect(container.textContent).not.toContain("Emerging pattern");
  });

  it("the directional window breakdown shows explicit earlier/recent date ranges and eligible-match counts for each theme", () => {
    const { container } = renderPage();
    const breakdowns = container.querySelectorAll("[data-e07-window-breakdown]");
    expect(breakdowns.length).toBe(2);
    for (const breakdown of breakdowns) {
      const text = breakdown.textContent ?? "";
      expect(text).toContain("Earlier (2027-02-14 to 2027-03-21)");
      expect(text).toContain("Recent (2027-04-11 to 2027-05-02)");
      expect(text).toMatch(/of 6 eligible matches earlier/);
      expect(text).toMatch(/of 4 eligible matches recently/);
    }
  });

  it("every window breakdown is explicitly labelled directional, not a production claim", () => {
    const { container } = renderPage();
    const matches = container.textContent?.match(/Directional — UI Lab only/g) ?? [];
    expect(matches.length).toBeGreaterThanOrEqual(2);
  });
});
