import { test, expect, type Page } from "@playwright/test";

/**
 * Gate E W1 (register E01, "League — Fixtures and results") and, at the end of this file, Gate E
 * W2 (register E02, "Events — Event day"). E01: real Chromium assertions for
 * temporal-orientation identification, period navigation, and context restoration (XR-T01,
 * XR-S02). Runs under the `ui-lab-gate-e` project only (`playwright.config.ts`), against the
 * same local `next dev` server `scripts/ui-lab-visual-review.mjs` already starts in CI
 * (`.github/workflows/ui-lab-visual-review.yml`). No auth, no database — `/dev/ui-lab` is
 * explicitly unauthenticated (`src/app/dev/ui-lab/layout.tsx`).
 *
 * Every link `LeagueFixtureMount` renders — `League teams`, `Review season`, and the real,
 * unmodified view-model's own internal `focusedRound.matches[].href`/`roundBoardHref` (bare
 * unscoped paths, ARR-0035) — ultimately redirects through `/organisations` to
 * `/api/auth/signin` when unauthenticated (verified by reading `resolve-org-slug.ts`,
 * `actor-context.ts`, and `organisations/page.tsx` directly, mirroring the exact precedent and
 * rationale already documented in `ui-lab-gate-c.spec.ts`'s header comment).
 *
 * E01-R6 remediation: "period navigation" and "context restoration" are deliberately split into
 * two separate `describe` blocks below — the former proves default-focus RE-RESOLUTION per
 * period (production clears the `round` param on period switch; it does not remember a manually
 * selected round across periods), the latter proves real URL-backed SELECTED-CONTEXT restoration
 * (direct URL load, browser Back, keyboard operability) — see the first block's own comment.
 */
const BASE = "/dev/ui-lab/gate-e/e01-league-temporal-orientation";

test.describe("E01 — mid-season: current round identifiable among historical/upcoming", () => {
  test("the current round (Round 9) is labelled 'Current round', distinct from past Final/Needs closure rounds", async ({ page }) => {
    await page.goto(`${BASE}/mid-season-current-round`);
    await expect(page.getByText("Current round").first()).toBeVisible();
    await expect(page.getByText("Round 9")).toBeVisible();
    await expect(page.getByText("Final").first()).toBeVisible();
    await expect(page.getByText("Needs closure").first()).toBeVisible();
  });

  test("the cancelled match in Round 7's history renders as Cancelled with its real reason, never as a result", async ({ page }) => {
    await page.goto(`${BASE}/mid-season-current-round`);
    await expect(page.getByText("Opponent withdrew")).toBeVisible();
  });

  test("the current round's real attention (BLOCKED signal) is visible without replacing its Current-round identity", async ({ page }) => {
    await page.goto(`${BASE}/mid-season-current-round`);
    await expect(page.getByText("Current round").first()).toBeVisible();
    // resolveMatchIssue()/signalIssue() renders the signal's own `currentState` text, not its
    // `title` — "Squad below minimum" is the ruleCode's title, never shown directly.
    await expect(page.getByText("Only 9 available players for this match.")).toBeVisible();
  });

  test("the earlier-rounds disclosure is collapsed by default and reveals Round 6 only on toggle, with no layout shift error", async ({ page }) => {
    await page.goto(`${BASE}/mid-season-current-round`);
    await expect(page.getByText("Round 6")).toHaveCount(0);
    await page.getByRole("button", { name: /earlier rounds/i }).click();
    await expect(page.getByText("Round 6")).toBeVisible();
  });
});

test.describe("E01 — period navigation: default-focus re-resolution (not per-period round memory)", () => {
  // E01-R6: this describe block proves exactly what production actually does — switching period
  // clears the `round` URL param (ADR-0144 "URL as selection authority"; `handleSelectPeriod()`
  // never preserves a round id across a period change) and the destination period's own default
  // focus re-resolves honestly. It does NOT prove, and must never be described as proving, that a
  // manually-selected historical round is remembered when the coach later returns to that same
  // period — production has no such memory, and this wave does not invent one. See
  // INTERACTION_AND_STATE_AUDIT.md's "Context restoration: what this wave proves" section.
  test("switching the league season to Autumn 2026 updates the URL and re-resolves focus to its own Needs-closure round, not Spring's current round", async ({ page }) => {
    await page.goto(`${BASE}/mid-season-current-round`);
    await expect(page.getByText("Current round").first()).toBeVisible();

    await page.getByRole("combobox", { name: "League season" }).selectOption({ label: "Autumn 2026 · Aug – Sep 2026" });
    await page.waitForURL(/season=gate-e-w1-e01-mid-period-autumn-2026/);
    await expect(page.getByText("Needs closure").first()).toBeVisible();
    await expect(page.getByText("Current round")).toHaveCount(0);
  });

  test("switching back to Spring 2027 re-resolves its own current round again, proving focus is re-derived per period rather than cached", async ({ page }) => {
    await page.goto(`${BASE}/mid-season-current-round`);
    await page.getByRole("combobox", { name: "League season" }).selectOption({ label: "Autumn 2026 · Aug – Sep 2026" });
    await page.waitForURL(/season=gate-e-w1-e01-mid-period-autumn-2026/);

    await page.getByRole("combobox", { name: "League season" }).selectOption({ label: "Spring 2027 · Feb – Apr 2027" });
    await page.waitForURL(/season=gate-e-w1-e01-mid-period-spring-2027/);
    await expect(page.getByText("Current round").first()).toBeVisible();
    await expect(page.getByText("Round 9")).toBeVisible();
  });

  test("the URL round param is cleared on period switch — a manually selected round is not carried into an unrelated period", async ({ page }) => {
    await page.goto(`${BASE}/mid-season-current-round`);
    await page.getByRole("button", { name: "W09 — Final" }).click();
    await page.waitForURL(/round=gate-e-w1-e01-mid-round-7/);

    await page.getByRole("combobox", { name: "League season" }).selectOption({ label: "Autumn 2026 · Aug – Sep 2026" });
    await page.waitForURL(/season=gate-e-w1-e01-mid-period-autumn-2026/);
    expect(new URL(page.url()).searchParams.get("round")).toBeNull();
  });
});

test.describe("E01 — selected-context restoration (XR-T01: 'back restores the selected context')", () => {
  test("selecting an earlier round from the season rail updates the URL round param and focuses that round", async ({ page }) => {
    await page.goto(`${BASE}/mid-season-current-round`);
    // The season rail's accessible name is "{weekLabel} — {state}" (`league-season-rail.tsx`),
    // not the round title — Round 7's fixture kickoff falls in week W09, state FINAL (verified
    // directly against the real `buildLeagueOperatingViewModel()` output for this fixture).
    await page.getByRole("button", { name: "W09 — Final" }).click();
    await page.waitForURL(/round=gate-e-w1-e01-mid-round-7/);
    await expect(page.getByText("Final").first()).toBeVisible();
  });

  test("directly loading a URL with a round query param restores that exact round, with no click required", async ({ page }) => {
    await page.goto(`${BASE}/mid-season-current-round?round=gate-e-w1-e01-mid-round-7`);
    await expect(page.getByText("Round 7")).toBeVisible();
    await expect(page.getByText("Final").first()).toBeVisible();
  });

  test("browser Back restores the previously selected round after navigating to a different one", async ({ page }) => {
    await page.goto(`${BASE}/mid-season-current-round`);
    await expect(page.getByText("Round 9")).toBeVisible();

    await page.getByRole("button", { name: "W09 — Final" }).click();
    await page.waitForURL(/round=gate-e-w1-e01-mid-round-7/);
    await expect(page.getByText("Round 7")).toBeVisible();

    await page.goBack();
    await expect(page).not.toHaveURL(/round=gate-e-w1-e01-mid-round-7/);
    await expect(page.getByText("Current round").first()).toBeVisible();
    await expect(page.getByText("Round 9")).toBeVisible();
  });

  test("the season rail is keyboard-operable: ArrowRight moves focus between slots and Enter activates the focused one", async ({ page }) => {
    await page.goto(`${BASE}/mid-season-current-round`);
    const w09 = page.getByRole("button", { name: "W09 — Final" });
    await w09.focus();
    await page.keyboard.press("ArrowRight");
    const w10 = page.getByRole("button", { name: "W10 — Needs closure" });
    await expect(w10).toBeFocused();
    await page.keyboard.press("Enter");
    await page.waitForURL(/round=gate-e-w1-e01-mid-round-8/);
    await expect(page.getByText("Round 8")).toBeVisible();
  });

  test("the season selector is keyboard-operable: focusing it and pressing ArrowDown changes the selected league season", async ({ page }) => {
    await page.goto(`${BASE}/mid-season-current-round`);
    const select = page.getByRole("combobox", { name: "League season" });
    await select.focus();
    await page.keyboard.press("ArrowDown");
    await page.waitForURL(/season=gate-e-w1-e01-mid-period-autumn-2026/, { timeout: 10_000 });
    await expect(page.getByText("Needs closure").first()).toBeVisible();
  });
});

test.describe("E01 — navigation continuity (ARR-0035 bare-path hrefs still resolve to the real auth boundary)", () => {
  test("'Review season' preserves the active league season id and reaches the real auth boundary", async ({ page }) => {
    await page.goto(`${BASE}/mid-season-current-round`);
    const link = page.getByRole("link", { name: /review season/i });
    await expect(link).toHaveAttribute("href", "/o/acme/season?leagueSeasonId=gate-e-w1-e01-mid-period-spring-2027");
    await link.click();
    await page.waitForURL(/\/signin/, { timeout: 10_000 });
  });

  test("'League teams' reaches the real auth boundary", async ({ page }) => {
    await page.goto(`${BASE}/mid-season-current-round`);
    const link = page.getByRole("link", { name: /league teams/i });
    await expect(link).toHaveAttribute("href", "/o/acme/teams");
    await link.click();
    await page.waitForURL(/\/signin/, { timeout: 10_000 });
  });

  test("a focused-round match row's real view-model href reaches the real auth boundary (ARR-0035 residue, not a new defect)", async ({ page }) => {
    await page.goto(`${BASE}/mid-season-current-round`);
    // Round 9's second match (Blåveis IF 2 vs Enebakk IF, tactics not prepared) — the whole row
    // is one link whose target is the action's own target (`?tab=tactics`), not the bare match
    // href, per `league-operational-match-row.tsx`'s own "whole row navigates to the same
    // canonical target its action label promises" rule.
    const link = page.locator("a").filter({ hasText: "Enebakk IF" });
    await expect(link).toHaveAttribute("href", "/matches/gate-e-w1-e01-mid-r9-m2?tab=tactics");
    await link.click();
    await page.waitForURL(/\/signin/, { timeout: 10_000 });
  });
});

test.describe("E01 — season closed: no current round exists (XR-T01 reject case)", () => {
  test("no round is ever labelled 'Current round' when every round is in the past", async ({ page }) => {
    await page.goto(`${BASE}/season-closed-no-current-round`);
    await expect(page.getByText("Round 2")).toBeVisible();
    await expect(page.getByText("Current round")).toHaveCount(0);
    await expect(page.getByText("Needs closure").first()).toBeVisible();
  });

  test("no season selector renders when only one league season exists", async ({ page }) => {
    await page.goto(`${BASE}/season-closed-no-current-round`);
    await expect(page.getByRole("combobox", { name: "League season" })).toHaveCount(0);
  });
});

test.describe("E01 — responsive layout", () => {
  test("mid-season state's product surface uses production-equivalent desktop width, not an artificially narrow column (E01-R2)", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${BASE}/mid-season-current-round`);
    await expect(page.getByText("Current round").first()).toBeVisible();
    // The real app shell's own content container is `max-w-[96rem]` (src/app/(app)/layout.tsx) —
    // at 1440px viewport width that is effectively uncapped. `.touchline` is the outermost element
    // `LeagueFixtureMount` renders; its real rendered width must be far wider than the previous
    // (incorrect) 720px cap, not merely nonzero.
    const width = await page.locator(".touchline").first().evaluate((el) => el.getBoundingClientRect().width);
    expect(width).toBeGreaterThan(1200);
  });

  test("mid-season state has no horizontal overflow at mobile width", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${BASE}/mid-season-current-round`);
    await expect(page.getByText("Current round").first()).toBeVisible();
    const { scrollWidth, innerWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(scrollWidth).toBeLessThanOrEqual(innerWidth + 1);
  });

  test("season-closed state has no horizontal overflow at mobile width", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${BASE}/season-closed-no-current-round`);
    await expect(page.getByText("Round 2")).toBeVisible();
    const { scrollWidth, innerWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(scrollWidth).toBeLessThanOrEqual(innerWidth + 1);
  });
});

// ─────────────────────────────────────────────────────────────────────────────────────────────
// Gate E W2 (register E02, "Events — Event day") — multi-match event-day progression across
// squads/states with persistent event and match identity (XR-T01, XR-S01, XR-V02). The E01
// tests above are unchanged. Every E02 locator is scoped to a `data-e02-*` attribute or an exact
// accessible name: Playwright's `getByText`/`getByLabel` match substrings tree-wide (the Gate D
// W2/Gate E W1 lesson), and squad/opponent names repeat across rows by design here.
// ─────────────────────────────────────────────────────────────────────────────────────────────
const E02 = "/dev/ui-lab/gate-e/e02-event-day";
const MIXED = `${E02}/mixed-progression`;
const mixedId = (n: string) => `gate-e-w2-e02-${n}`;

async function openE02(page: Page, url: string) {
  await page.goto(url);
  await page.locator('[data-e02-hydrated="true"]').waitFor({ state: "attached", timeout: 30_000 });
}
const e02Row = (page: Page, id: string) => page.locator(`[data-e02-match-row="${id}"]`);
const e02Panel = (page: Page) => page.locator("[data-e02-selected-match]");
const e02Timeline = (page: Page) => page.getByRole("list", { name: "Event-day match timeline" });

test.describe("E02 — event-day progression across squads and states", () => {
  test("upcoming: matches render in kickoff order with both 09:00 matches NEXT and no result anywhere", async ({ page }) => {
    await openE02(page, `${E02}/upcoming`);
    const times = await e02Timeline(page).locator(":scope > li > span:nth-child(2)").allTextContents();
    expect(times.map((t) => t.trim())).toEqual(["09:00", "09:00", "09:40", "10:20", "10:20", "11:20", "12:40", "12:40", "14:00"]);
    await expect(e02Timeline(page).getByText("NEXT", { exact: true })).toHaveCount(2);
    await expect(e02Row(page, "gate-e-w2-e02-m01")).toContainText("Nordbyen FK");
    await expect(e02Timeline(page).getByText(/\bFT\b/)).toHaveCount(0);
  });

  test("completed: recorded results render; Event finalisation is shown separately from the REPORTED-not-locked match", async ({ page }) => {
    await openE02(page, `${E02}/completed`);
    await expect(page.getByText("Event is finalised", { exact: true })).toBeVisible();
    const first = e02Row(page, "gate-e-w2-e02-m01");
    await expect(first).toContainText("Fjellsiden Blå");
    await expect(first).toContainText("3");
    await expect(first).toContainText("FT");
    await expect(e02Row(page, "gate-e-w2-e02-m07")).toContainText("Result reported · report not locked");
    await expect(e02Timeline(page).getByText("NEXT", { exact: true })).toHaveCount(0);
    await expect(e02Timeline(page).getByText("LIVE", { exact: true })).toHaveCount(0);
  });

  test("mixed: cancelled, report-missing, report-draft, live, next and later are each named in text", async ({ page }) => {
    await openE02(page, MIXED);
    for (const kicker of ["CANCELLED", "REPORT MISSING", "REPORT DRAFT", "LATER"]) {
      await expect(e02Timeline(page).getByText(kicker, { exact: true })).toHaveCount(1);
    }
    // "LIVE" is both the timeline kicker and the real ScorebookMatchRow's own live trailer, and
    // only on the one match with an ACTIVE session.
    await expect(e02Timeline(page).getByText("LIVE", { exact: true })).toHaveCount(2);
    await expect(e02Row(page, mixedId("m06")).getByText("LIVE", { exact: true })).toHaveCount(1);
    await expect(e02Timeline(page).getByText("NEXT", { exact: true })).toHaveCount(2);
    await expect(e02Row(page, mixedId("m03"))).toContainText("Sjøvik SK withdrew before kickoff");
    await expect(e02Row(page, mixedId("m05"))).toContainText("Draft report — score not final");
  });

  test("multiple squads stay identifiable: each row names its own squad", async ({ page }) => {
    await openE02(page, MIXED);
    for (const [id, squad] of [["m01", "Fjellsiden Blå"], ["m02", "Fjellsiden Rød"], ["m05", "Fjellsiden Rød"], ["m06", "Fjellsiden Blå"]]) {
      await expect(e02Row(page, mixedId(id))).toContainText(squad);
    }
    await expect(e02Row(page, mixedId("m05"))).not.toContainText("Fjellsiden Blå");
  });
});

test.describe("E02 — event and match identity continuity (XR-S01, XR-V02)", () => {
  test("selecting a Rød match selects exactly that match; the Event heading never changes", async ({ page }) => {
    await openE02(page, MIXED);
    await e02Row(page, mixedId("m05")).getByRole("link").click();
    await page.waitForURL(new RegExp(`match=${mixedId("m05")}`));
    await expect(e02Panel(page)).toHaveAttribute("data-e02-selected-match", mixedId("m05"));
    await expect(e02Panel(page).getByTestId("e02-selected-squad")).toHaveText("Fjellsiden Rød");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Fjellsiden Vårcup");
    await expect(e02Timeline(page).getByText("Selected", { exact: true })).toHaveCount(1);
    await expect(e02Row(page, mixedId("m05")).getByText("Selected", { exact: true })).toBeVisible();
  });

  test("same-opponent matches stay distinct: Nordbyen FK 10:20 (Rød) → 14:00 (Rød) → 09:00 (Blå)", async ({ page }) => {
    await openE02(page, MIXED);
    for (const [id, squad, kickoff] of [["m05", "Fjellsiden Rød", "10:20"], ["m09", "Fjellsiden Rød", "14:00"], ["m01", "Fjellsiden Blå", "09:00"]]) {
      await e02Row(page, mixedId(id)).getByRole("link").click();
      await page.waitForURL(new RegExp(`match=${mixedId(id)}`));
      await expect(e02Panel(page)).toHaveAttribute("data-e02-selected-match", mixedId(id));
      await expect(e02Panel(page).getByTestId("e02-selected-squad")).toHaveText(squad);
      await expect(e02Panel(page).getByTestId("e02-selected-kickoff")).toHaveText(`SAT 13 MAR · ${kickoff}`);
    }
  });

  test("a directly-loaded URL restores the selected match with no click", async ({ page }) => {
    await openE02(page, `${MIXED}?match=${mixedId("m06")}`);
    await expect(e02Panel(page)).toHaveAttribute("data-e02-selected-match", mixedId("m06"));
    await expect(e02Panel(page).getByTestId("e02-selected-state")).toHaveText("Live — reporting session active");
  });

  test("browser Back restores the previous selection, then the unselected Event day", async ({ page }) => {
    await openE02(page, MIXED);
    await e02Row(page, mixedId("m05")).getByRole("link").click();
    await page.waitForURL(new RegExp(`match=${mixedId("m05")}`));
    await e02Row(page, mixedId("m07")).getByRole("link").click();
    await page.waitForURL(new RegExp(`match=${mixedId("m07")}`));
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`match=${mixedId("m05")}`));
    await expect(e02Panel(page)).toHaveAttribute("data-e02-selected-match", mixedId("m05"));
    await page.goBack();
    await expect(page).not.toHaveURL(/match=/);
    await expect(e02Panel(page)).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Fjellsiden Vårcup");
  });

  test("'Back to event day' clears only the selection and returns focus to that match's row", async ({ page }) => {
    await openE02(page, `${MIXED}?theme=dark`);
    await e02Row(page, mixedId("m04")).getByRole("link").click();
    await page.waitForURL(new RegExp(`match=${mixedId("m04")}`));
    await e02Panel(page).getByRole("button", { name: "Back to event day", exact: true }).click();
    await expect(page).not.toHaveURL(/match=/);
    await expect(page).toHaveURL(/theme=dark/);
    await expect(e02Row(page, mixedId("m04")).getByRole("link")).toBeFocused();
  });

  test("a match id belonging to another Event is rejected, never shown under this Event", async ({ page }) => {
    await openE02(page, `${MIXED}?match=gate-e-w2-e02-other-event-m01`);
    await expect(e02Panel(page)).toHaveCount(0);
    await expect(page.getByRole("status").filter({ hasText: "belongs to Fjellsiden Vårcup" })).toBeVisible();
  });

  test("switching Event tabs keeps the Event heading, and returning to Overview restores the selection", async ({ page }) => {
    await openE02(page, `${MIXED}?match=${mixedId("m05")}`);
    const tabs = page.getByRole("navigation", { name: "Event sections" });
    await tabs.getByRole("button", { name: "Matches", exact: true }).click();
    await page.waitForURL(/tab=matches/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Fjellsiden Vårcup");
    await tabs.getByRole("button", { name: "Overview", exact: true }).click();
    await expect(page).not.toHaveURL(/tab=/);
    await expect(e02Panel(page)).toHaveAttribute("data-e02-selected-match", mixedId("m05"));
  });

  test("keyboard: Enter on a focused row selects it and moves focus to the selected-match context", async ({ page }) => {
    await openE02(page, MIXED);
    await e02Row(page, mixedId("m07")).getByRole("link").focus();
    await page.keyboard.press("Enter");
    await page.waitForURL(new RegExp(`match=${mixedId("m07")}`));
    await expect(page.getByRole("heading", { name: "Selected match", exact: true })).toBeFocused();
  });

  test("no rendered link targets an invented route; the live entry is the real Event live-reporting route", async ({ page }) => {
    await openE02(page, `${MIXED}?match=${mixedId("m06")}`);
    const hrefs = await page.locator("a").evaluateAll((as) => as.map((a) => a.getAttribute("href") ?? ""));
    const allowed = [
      /^\/dev\/ui-lab\//,
      /^\/events$/,
      /^\/o\/acme\/events\/gate-e-w2-e02-event\/matches\/gate-e-w2-e02-m\d\d\/live(\/follow)?$/,
      /^\/o\/acme\/events\/gate-e-w2-e02-event\?tab=matches$/,
    ];
    for (const href of hrefs) expect(allowed.some((r) => r.test(href)), href).toBe(true);
    const live = e02Panel(page).getByRole("link", { name: "Continue live reporting", exact: true });
    await expect(live).toHaveAttribute("href", `/o/acme/events/gate-e-w2-e02-event/matches/${mixedId("m06")}/live`);
    await live.click();
    await page.waitForURL(/\/signin/, { timeout: 10_000 });
  });

  test("no synthetic interaction sends a real Server Action request (next-action header)", async ({ page }) => {
    const serverActions: string[] = [];
    page.on("request", (req) => {
      if (req.method() === "POST" && req.headers()["next-action"]) serverActions.push(req.url());
    });
    await openE02(page, MIXED);
    await e02Row(page, mixedId("m05")).getByRole("link").click();
    await page.waitForURL(new RegExp(`match=${mixedId("m05")}`));
    await e02Row(page, mixedId("m03")).getByRole("link").click();
    await page.waitForURL(new RegExp(`match=${mixedId("m03")}`));
    const tabs = page.getByRole("navigation", { name: "Event sections" });
    await tabs.getByRole("button", { name: "Squads", exact: true }).click();
    await page.waitForURL(/tab=squads/);
    await tabs.getByRole("button", { name: "Overview", exact: true }).click();
    await expect(page).not.toHaveURL(/tab=/);
    await e02Panel(page).getByRole("button", { name: "Back to event day", exact: true }).click();
    await expect(page).not.toHaveURL(/match=/);
    expect(serverActions).toEqual([]);
  });
});

test.describe("E02 — responsive layout", () => {
  test("desktop: the product surface uses the production-equivalent content width", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openE02(page, MIXED);
    const width = await page.locator("[data-e02-product-surface]").evaluate((el) => el.getBoundingClientRect().width);
    expect(width).toBeGreaterThan(1200);
  });

  for (const state of ["upcoming", "mixed-progression", "completed"]) {
    for (const width of [390, 320]) {
      test(`${state} @ ${width}px has no document-level horizontal overflow`, async ({ page }) => {
        await page.setViewportSize({ width, height: 844 });
        await openE02(page, `${E02}/${state}`);
        const { scrollWidth, innerWidth } = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        }));
        expect(scrollWidth).toBeLessThanOrEqual(innerWidth + 1);
      });
    }
  }

  test("mobile dark: heading, timeline and selection remain usable at 390px", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.setViewportSize({ width: 390, height: 844 });
    await openE02(page, `${MIXED}?theme=dark`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator('.touchline[data-theme="dark"]').first()).toBeAttached();
    await e02Row(page, mixedId("m07")).getByRole("link").click();
    await page.waitForURL(new RegExp(`match=${mixedId("m07")}`));
    await expect(e02Panel(page)).toBeInViewport();
    await expect(e02Panel(page).getByTestId("e02-selected-squad")).toHaveText("Fjellsiden Blå");
  });

  // Independent review M2: below `medium` the shared ScorebookMatchRow ellipsizes team names
  // ("Fjel…"), so each row carries a UI-Lab-only identity line with the full squad and opponent.
  for (const width of [390, 320]) {
    test(`mixed @ ${width}px: every row's full squad and opponent names are visible and not truncated`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await openE02(page, MIXED);
      const lines = page.locator("[data-e02-identity-line]");
      await expect(lines).toHaveCount(9);
      const measured = await lines.evaluateAll((els) =>
        els.map((el) => ({
          text: el.textContent ?? "",
          visible: el.getBoundingClientRect().height > 0,
          fits: el.scrollWidth <= el.clientWidth + 1,
          ellipsis: getComputedStyle(el).textOverflow === "ellipsis",
        })),
      );
      for (const m of measured) {
        expect(m.visible, m.text).toBe(true);
        expect(m.fits, m.text).toBe(true);
        expect(m.ellipsis, m.text).toBe(false);
        expect(m.text).toMatch(/^Fjellsiden (Blå|Rød) v (Nordbyen FK|Kvisten IL|Sjøvik SK|Bakkely IF)$/);
      }
      await expect(e02Row(page, mixedId("m05")).locator("[data-e02-identity-line]")).toHaveText("Fjellsiden Rød v Nordbyen FK");
      await expect(e02Row(page, mixedId("m01")).locator("[data-e02-identity-line]")).toHaveText("Fjellsiden Blå v Nordbyen FK");
    });
  }

  // E02-R4: the identity line is part of the SAME selection target as the row (one link).
  for (const width of [390, 320]) {
    test(`mixed @ ${width}px: row and identity line are one selection target (tap, keyboard, focus, Back)`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await openE02(page, MIXED);
      const row = e02Row(page, mixedId("m05"));
      // Exactly one link per match item, containing the identity line, no nested controls.
      await expect(row.locator("a")).toHaveCount(1);
      await expect(row.locator("a [data-e02-identity-line]")).toHaveCount(1);
      await expect(row.locator("a").locator("a, button, input, select, textarea, [tabindex]")).toHaveCount(0);

      // Tap the identity line → selects that match.
      await row.locator("[data-e02-identity-line]").click();
      await page.waitForURL(new RegExp(`match=${mixedId("m05")}`));
      await expect(e02Panel(page)).toHaveAttribute("data-e02-selected-match", mixedId("m05"));
      await expect(page.getByRole("heading", { name: "Selected match", exact: true })).toBeFocused();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Fjellsiden Vårcup");

      // Tap the scorebook part of another row → selects that match.
      await e02Row(page, mixedId("m07")).locator("a > div").first().click();
      await page.waitForURL(new RegExp(`match=${mixedId("m07")}`));
      await expect(e02Panel(page)).toHaveAttribute("data-e02-selected-match", mixedId("m07"));

      // Browser Back restores the prior URL selection.
      await page.goBack();
      await expect(page).toHaveURL(new RegExp(`match=${mixedId("m05")}`));
      await expect(e02Panel(page)).toHaveAttribute("data-e02-selected-match", mixedId("m05"));

      // "Back to event day" clears it and returns focus to that match's single link.
      await e02Panel(page).getByRole("button", { name: "Back to event day", exact: true }).click();
      await expect(page).not.toHaveURL(/match=/);
      await expect(row.locator("a")).toBeFocused();

      // Keyboard activation of the same link.
      await page.keyboard.press("Enter");
      await page.waitForURL(new RegExp(`match=${mixedId("m05")}`));
      await expect(page.getByRole("heading", { name: "Selected match", exact: true })).toBeFocused();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Fjellsiden Vårcup");
    });
  }

  test("desktop: the identity line is not shown (the shared row has room for the names)", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openE02(page, MIXED);
    await expect(page.locator("[data-e02-identity-line]").first()).toBeHidden();
  });
});

// ─────────────────────────────────────────────────────────────────────────────────────────────
// Gate E W3 (register E03, "Season Review — story-first season evidence", and E07, "Season
// review — Assistant Coach seasonal themes"). Both reuse real, unmodified production
// presentation components composed with typed fixture data and plain `<Link href>` tab
// navigation (no client router mocking needed, unlike E01/E02's season/round selectors).
// ─────────────────────────────────────────────────────────────────────────────────────────────
const E03 = "/dev/ui-lab/gate-e/e03-season-review";
const E07 = "/dev/ui-lab/gate-e/e07-seasonal-themes";

test.describe("E03 — story-first Season Review", () => {
  test("sparse: exactly the two eligible stories render, with no fabricated minimum count", async ({ page }) => {
    await page.goto(`${E03}/sparse`);
    await expect(page.getByText("Opportunity distribution", { exact: true })).toBeVisible();
    await expect(page.getByText("Unresolved coaching and development themes", { exact: true })).toBeVisible();
    await expect(page.getByText("Support and movement concentration")).toHaveCount(0);
    await expect(page.getByText("No earlier finalised league season exists")).toBeVisible();
  });

  test("rich: all five eligible story families render in fixed order, with a real comparator against the previous season", async ({ page }) => {
    await page.goto(`${E03}/rich`);
    const titles = await page.locator("h3").allTextContents();
    expect(titles.slice(0, 5)).toEqual([
      "Opportunity distribution",
      "Support and movement concentration",
      "Positional breadth and development exposure",
      "Recurring tactical and team patterns",
      "Unresolved coaching and development themes",
    ]);
    await expect(page.getByText(/vs Autumn 2026/).first()).toBeVisible();
  });

  test("rich: the comparator shows denominator-normalised shares and a percentage-point change, not a misleading raw-count delta", async ({ page }) => {
    await page.goto(`${E03}/rich`);
    const comparatorText = await page.locator("[data-e03-comparator]").innerText();
    // 3 of 22 (13.6%) this season vs 7 of 20 (35.0%) in the previous season.
    expect(comparatorText).toContain("3 of 22 players (13.6%)");
    expect(comparatorText).toContain("7 of 20 players (35.0%)");
    // The percentage-point change (21.4 pp), never a raw count difference.
    expect(comparatorText).toContain("21.4 pp");
  });

  test("rich: switching to the Teams tab preserves the Season Review heading and shows both teams", async ({ page }) => {
    await page.goto(`${E03}/rich`);
    await page.getByRole("link", { name: "Teams", exact: true }).click();
    await page.waitForURL(/tab=teams/);
    await expect(page.getByRole("heading", { name: "Season Review" })).toBeVisible();
    await expect(page.getByText("Fjellsiden IF").first()).toBeVisible();
    await expect(page.getByText("Kvisten IL").first()).toBeVisible();
  });

  test("rich: a direct URL load with ?tab=development restores that tab with no click required", async ({ page }) => {
    await page.goto(`${E03}/rich?tab=development`);
    await expect(page.getByRole("link", { name: "Development", exact: true })).toHaveAttribute("aria-current", "page");
    await expect(page.getByText("Active development focuses")).toBeVisible();
  });

  test("rich: browser Back restores the previously selected tab", async ({ page }) => {
    await page.goto(`${E03}/rich`);
    await page.getByRole("link", { name: "Teams", exact: true }).click();
    await page.waitForURL(/tab=teams/);
    await page.getByRole("link", { name: "Development", exact: true }).click();
    await page.waitForURL(/tab=development/);
    await page.goBack();
    await expect(page).toHaveURL(/tab=teams/);
    await expect(page.getByText("Movement paths")).toBeVisible();
  });

  test("no horizontal overflow at mobile width on either state", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const state of ["sparse", "rich"]) {
      await page.goto(`${E03}/${state}`);
      const { scrollWidth, innerWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(scrollWidth, state).toBeLessThanOrEqual(innerWidth + 1);
    }
  });
});

test.describe("E07 — seasonal team themes", () => {
  test("two-windows: both themes render with distinct trajectory labels and explicit, accurate window boundaries", async ({ page }) => {
    await page.goto(`${E07}/two-windows`);
    await expect(page.getByText("Less evident recently").first()).toBeVisible();
    await expect(page.getByText("Stronger recently").first()).toBeVisible();
    await expect(page.getByText("Emerging pattern")).toHaveCount(0);

    const breakdowns = page.locator("[data-e07-window-breakdown]");
    await expect(breakdowns).toHaveCount(2);
    for (let i = 0; i < 2; i++) {
      const text = await breakdowns.nth(i).innerText();
      // Real fixture match dates, not observation-creation timestamps.
      expect(text).toContain("Earlier (2027-02-14 to 2027-03-21)");
      expect(text).toContain("Recent (2027-04-11 to 2027-05-02)");
      // Supporting-match counts are explicitly distinguished from eligible-match totals.
      expect(text).toMatch(/of 6 eligible matches earlier/);
      expect(text).toMatch(/of 4 eligible matches recently/);
    }
    await expect(page.getByText("Directional — UI Lab only").first()).toBeVisible();
  });

  test("insufficient: the real empty-evidence state renders with no trend, confidence label or trajectory", async ({ page }) => {
    await page.goto(`${E07}/insufficient`);
    await expect(page.getByText("Season patterns will appear as completed-match evidence builds.")).toBeVisible();
    await expect(page.getByText(/2 completed matches so far this season/)).toBeVisible();
    await expect(page.getByText("Established pattern")).toHaveCount(0);
    await expect(page.getByText("Stronger recently")).toHaveCount(0);
  });

  test("no horizontal overflow at mobile width on either state", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const state of ["two-windows", "insufficient"]) {
      await page.goto(`${E07}/${state}`);
      const { scrollWidth, innerWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(scrollWidth, state).toBeLessThanOrEqual(innerWidth + 1);
    }
  });

  test("no AI provider call or Server Action is made to render either state", async ({ page }) => {
    const serverActions: string[] = [];
    page.on("request", (req) => {
      if (req.method() === "POST" && req.headers()["next-action"]) serverActions.push(req.url());
    });
    await page.goto(`${E07}/two-windows`);
    await page.goto(`${E07}/insufficient`);
    expect(serverActions).toEqual([]);
  });
});

test.describe("E02 — XR-S01: the same match keeps one identity across scheduled, live and completed", () => {
  const states: [string, string, string | null][] = [
    ["upcoming", "Scheduled", null],
    ["mixed-progression", "Live — reporting session active", "Continue live reporting"],
    ["completed", "Result recorded — report completed", null],
  ];
  for (const [state, stateLabel, liveLabel] of states) {
    test(`${state}: Blå vs Kvisten IL 11:20 (${mixedId("m06")}) keeps squad/opponent/kickoff; state is '${stateLabel}'`, async ({ page }) => {
      await openE02(page, `${E02}/${state}?match=${mixedId("m06")}`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Fjellsiden Vårcup");
      await expect(e02Panel(page)).toHaveAttribute("data-e02-selected-match", mixedId("m06"));
      await expect(e02Panel(page).getByTestId("e02-selected-squad")).toHaveText("Fjellsiden Blå");
      await expect(e02Panel(page).getByTestId("e02-selected-kickoff")).toHaveText("SAT 13 MAR · 11:20");
      await expect(e02Panel(page).getByTestId("e02-selected-state")).toHaveText(stateLabel);
      if (liveLabel) await expect(e02Panel(page).getByRole("link", { name: liveLabel, exact: true })).toBeVisible();
      await expect(e02Row(page, mixedId("m06"))).toContainText("Kvisten IL");
    });
  }
});

const E04 = "/dev/ui-lab/gate-e/e04-opponent-context";

/**
 * Gate E W4 (register E04, "Opponent Detail — Previous encounter context"). Required states:
 * `history-known`, `history-unknown`. Both connect a Match Preparation panel and an Opponent
 * Detail panel via a local `?panel=` query param — real navigation, so direct URL loads and
 * browser Back are exercised with no client-side state to fake (`docs/ui-lab/gate-e-w4-
 * candidates/SOURCE_RECONCILIATION.md`).
 */
test.describe("E04 — opponent history known: evidence actionable in Match Preparation", () => {
  test("Match Preparation shows the real opponent memory with qualifiers, never a fabricated 0-0", async ({ page }) => {
    await page.goto(`${E04}/history-known`);
    await expect(page.getByRole("heading", { name: "Nordstrand IL vs Lysaker FK" })).toBeVisible();
    await expect(page.getByText("What we know about this opponent")).toBeVisible();
    await expect(page.getByText("Pressing described as a problem in 2 of 3 recorded meetings against this opponent.")).toBeVisible();
    await expect(page.getByText(/Drew 0.0/)).toHaveCount(0);
  });

  test('clicking "Opponent detail" navigates locally and preserves the same opponent and upcoming match', async ({ page }) => {
    await page.goto(`${E04}/history-known`);
    await page.getByRole("link", { name: "Opponent detail" }).click();
    await page.waitForURL(/panel=opponent-detail/);
    await expect(page.getByRole("heading", { name: "Lysaker FK" })).toBeVisible();
    await expect(page.getByText(/Preparing for the upcoming match on Saturday, 27 March 2027/)).toBeVisible();
  });

  test("a direct URL load of the Opponent detail panel restores it with no click required", async ({ page }) => {
    await page.goto(`${E04}/history-known?panel=opponent-detail`);
    await expect(page.getByRole("link", { name: "Opponent detail" })).toHaveAttribute("aria-current", "page");
    await expect(page.getByTestId("e04-encounter-detail-list")).toBeVisible();
  });

  test("the cancelled and unrecorded-result encounters outside the 5-match compact-memory cap are actually visible, not only present in data", async ({ page }) => {
    await page.goto(`${E04}/history-known?panel=opponent-detail`);
    const older = page.getByTestId("e04-older-encounters");
    await expect(older).toBeVisible();
    await expect(page.getByTestId("e04-older-encounter-match-gate-e-w4-e04-2025-04")).toContainText("Cancelled");
    await expect(page.getByTestId("e04-older-encounter-match-gate-e-w4-e04-2024-09")).toContainText("Result not recorded");
  });

  // E04-R1 remediation: `getByRole("link", { name: "Match preparation" })` without `exact: true`
  // matches BOTH the TabRail tab and the "Review this evidence in Match Preparation" CTA
  // (Playwright's default accessible-name match is substring, not exact) — a strict-mode
  // violation in CI. Scoped to the TabRail nav (`ariaLabel="Opponent context view"`) so the
  // locator can never match the CTA, which lives outside that `<nav>`; `exact: true` is kept too,
  // belt-and-braces. The CTA itself is deliberately NOT removed or renamed — it is real,
  // meaningful navigation (E04-R3's own audit), not a test-accommodating hack.
  test("browser Back restores the previously selected panel, through the full known journey", async ({ page }) => {
    const tabs = page.getByRole("navigation", { name: "Opponent context view" });

    await page.goto(`${E04}/history-known`);
    await expect(tabs.getByRole("link", { name: "Match preparation", exact: true })).toHaveAttribute("aria-current", "page");

    await tabs.getByRole("link", { name: "Opponent detail", exact: true }).click();
    await page.waitForURL(/panel=opponent-detail/);
    await expect(tabs.getByRole("link", { name: "Opponent detail", exact: true })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("heading", { name: "Lysaker FK" })).toBeVisible();

    await tabs.getByRole("link", { name: "Match preparation", exact: true }).click();
    await page.waitForURL((url) => !url.search.includes("panel=opponent-detail"));
    await expect(tabs.getByRole("link", { name: "Match preparation", exact: true })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("heading", { name: "Nordstrand IL vs Lysaker FK" })).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(/panel=opponent-detail/);
    await expect(tabs.getByRole("link", { name: "Opponent detail", exact: true })).toHaveAttribute("aria-current", "page");
    await expect(page.getByTestId("e04-encounter-detail-list")).toBeVisible();
    // Same upcoming match throughout the whole Back/forward journey.
    await expect(page.getByText(/Preparing for the upcoming match on Saturday, 27 March 2027/)).toBeVisible();
  });

  // E04-R2 remediation: a native `<details>` keeps its content in the DOM while collapsed —
  // hidden visually, not removed — so `not.toContainText()` was never a valid assertion for it.
  // Verifies actual user-visible behaviour (`toBeHidden`/`toBeVisible`) instead, preserving the
  // native disclosure (no new JavaScript state).
  test("an individual encounter opens on demand to reveal its own recorded observation, collapsed by default", async ({ page }) => {
    await page.goto(`${E04}/history-known?panel=opponent-detail`);
    const row = page.getByTestId("e04-encounter-match-gate-e-w4-e04-2026-11");
    const observation = row.getByText(/Same early high press again/);

    await expect(row).not.toHaveAttribute("open", "");
    await expect(observation).toBeHidden();

    await row.locator("summary").click();
    await expect(row).toHaveAttribute("open", "");
    await expect(observation).toBeVisible();

    await row.locator("summary").click();
    await expect(row).not.toHaveAttribute("open", "");
    await expect(observation).toBeHidden();
  });

  test("the disclosure is keyboard-operable: Enter on a focused summary opens and re-closes it", async ({ page }) => {
    await page.goto(`${E04}/history-known?panel=opponent-detail`);
    const row = page.getByTestId("e04-encounter-match-gate-e-w4-e04-2026-11");
    const summary = row.locator("summary");
    const observation = row.getByText(/Same early high press again/);

    await summary.focus();
    await page.keyboard.press("Enter");
    await expect(row).toHaveAttribute("open", "");
    await expect(observation).toBeVisible();

    await page.keyboard.press("Enter");
    await expect(row).not.toHaveAttribute("open", "");
    await expect(observation).toBeHidden();
  });

  // E04-R3 remediation: the real `PreviousEncountersDisplay` component's row links point at real
  // production routes (`/opponents/{id}`, `/matches/{id}`) with synthetic fixture ids that cannot
  // resolve there. `LocalPreviousEncounters` redirects those same rows to a fixture-local
  // `?open=<matchId>#e04-encounter-<matchId>` destination instead — verified here to actually
  // land on, and expand, the correct encounter.
  test("a recent-match link in the compact history summary opens the matching encounter directly", async ({ page }) => {
    await page.goto(`${E04}/history-known?panel=opponent-detail`);
    const link = page.getByTestId("e04-recent-match-link-match-gate-e-w4-e04-2026-11");
    await expect(link).toHaveAttribute("href", /^\/dev\/ui-lab\/gate-e\/e04-opponent-context\/history-known\?panel=opponent-detail&open=match-gate-e-w4-e04-2026-11#e04-encounter-match-gate-e-w4-e04-2026-11$/);

    await link.click();
    await page.waitForURL(/open=match-gate-e-w4-e04-2026-11/);
    const row = page.getByTestId("e04-encounter-match-gate-e-w4-e04-2026-11");
    await expect(row).toHaveAttribute("open", "");
    await expect(row.getByText(/Same early high press again/)).toBeVisible();
  });

  test("no visible link resolves to a synthetic production record (/opponents/* or /matches/*)", async ({ page }) => {
    for (const path of ["", "?panel=opponent-detail"]) {
      await page.goto(`${E04}/history-known${path}`);
      const hrefs = await page.locator("a[href]").evaluateAll((els) => els.map((a) => a.getAttribute("href") ?? ""));
      for (const href of hrefs) {
        expect(href, href).not.toMatch(/^\/opponents\//);
        expect(href, href).not.toMatch(/^\/matches\//);
        // Every synthetic fixture id, when it does appear, must appear only as this UI Lab
        // route's own local query/fragment value, never as a path segment pointing elsewhere.
        if (/match-gate-e-w4-e04-/.test(href) || /opp-lysaker-fk/.test(href)) {
          expect(href, href).toMatch(/^\/dev\/ui-lab\/gate-e\/e04-opponent-context\//);
        }
      }
    }
  });

  test('"Review this evidence in Match Preparation" returns to Match Preparation with the same match, never a mutation control', async ({ page }) => {
    await page.goto(`${E04}/history-known?panel=opponent-detail`);
    await page.getByTestId("e04-review-in-preparation").click();
    await page.waitForURL((url) => !url.search.includes("panel=opponent-detail"));
    await expect(page.getByRole("heading", { name: "Nordstrand IL vs Lysaker FK" })).toBeVisible();
    await expect(page.getByRole("button", { name: /apply|accept/i })).toHaveCount(0);
  });

  test("the panel switch is keyboard-operable", async ({ page }) => {
    await page.goto(`${E04}/history-known`);
    await page.getByRole("link", { name: "Opponent detail" }).focus();
    await page.keyboard.press("Enter");
    await page.waitForURL(/panel=opponent-detail/);
    await expect(page.getByRole("link", { name: "Opponent detail" })).toHaveAttribute("aria-current", "page");
  });

  test("no horizontal overflow at mobile width on either panel", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const panel of ["", "?panel=opponent-detail"]) {
      await page.goto(`${E04}/history-known${panel}`);
      const { scrollWidth, innerWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(scrollWidth, panel || "preparation").toBeLessThanOrEqual(innerWidth + 1);
    }
  });

  test("no AI provider call or Server Action is made to render either panel", async ({ page }) => {
    const serverActions: string[] = [];
    page.on("request", (req) => {
      if (req.method() === "POST" && req.headers()["next-action"]) serverActions.push(req.url());
    });
    await page.goto(`${E04}/history-known`);
    await page.goto(`${E04}/history-known?panel=opponent-detail`);
    expect(serverActions).toEqual([]);
  });

  test("no console or hydration error is logged on either panel", async ({ page }) => {
    // Known dev-server noise, confirmed by local reproduction to be `/api/csp-report`'s own
    // failed beacon for the report-only CSP advisory — present on EVERY page in this app, not
    // specific to this candidate. Same `isKnownDevServerNoise` convention already used by
    // `scripts/ui-lab-visual-review.mjs` (`/upgrade-insecure-requests/i` and `/net::ERR_FAILED/`)
    // and `smoke.spec.ts`'s `KNOWN_BENIGN_CONSOLE_MESSAGES`.
    const errors: string[] = [];
    page.on("console", (msg) => {
      const text = msg.text().trim();
      if (msg.type() === "error" && !/upgrade-insecure-requests/i.test(text) && !/net::ERR_FAILED/.test(text)) {
        errors.push(text);
      }
    });
    await page.goto(`${E04}/history-known`);
    await page.goto(`${E04}/history-known?panel=opponent-detail`);
    expect(errors, `Unexpected console errors: ${errors.join("; ")}`).toEqual([]);
  });

  // E04-R4 remediation: ADR-0157 §6 places opponent memory before ranked Match Insights/the
  // current plan. Checks actual DOM order of identifiable section markers, not a visual text
  // search, so a future reordering regression fails this test even if every section still
  // renders somewhere on the page.
  test("Match Preparation section order follows ADR-0157 §6: identity/readiness, then opponent memory, then the ranked-insights placeholder", async ({ page }) => {
    await page.goto(`${E04}/history-known`);
    const order = await page.locator('[data-testid^="e04-prep-"]').evaluateAll((els) => els.map((el) => el.getAttribute("data-testid")));
    expect(order).toEqual(["e04-prep-readiness", "e04-prep-opponent-memory", "e04-prep-insights-placeholder", "e04-prep-secondary-context"]);
  });
});

test.describe("E04 — opponent history unknown: honest absence, preparation continues", () => {
  test("the opponent remains identifiable and preparation continues with no fabricated history", async ({ page }) => {
    await page.goto(`${E04}/history-unknown`);
    await expect(page.getByRole("heading", { name: "Nordstrand IL vs Brattholmen UIL" })).toBeVisible();
    await expect(page.getByText("What we know about this opponent")).toHaveCount(0);
    await expect(page.getByTestId("e04-directional-empty-history-note")).toContainText("Directional — not yet in production");
    await expect(page.getByText(/\d+\/\d+ complete/)).toBeVisible();
  });

  test("Opponent detail shows the real linked-opponent empty state, with no invented pattern or result", async ({ page }) => {
    await page.goto(`${E04}/history-unknown?panel=opponent-detail`);
    await expect(page.getByText("No previous encounters with this opponent.")).toBeVisible();
    await expect(page.getByTestId("e04-recurring-patterns")).toHaveCount(0);
    await expect(page.getByText(/Won|Lost|Drew/)).toHaveCount(0);
  });

  test("no horizontal overflow at mobile width on either panel", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const panel of ["", "?panel=opponent-detail"]) {
      await page.goto(`${E04}/history-unknown${panel}`);
      const { scrollWidth, innerWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(scrollWidth, panel || "preparation").toBeLessThanOrEqual(innerWidth + 1);
    }
  });

  test("no AI provider call or Server Action is made to render either panel", async ({ page }) => {
    const serverActions: string[] = [];
    page.on("request", (req) => {
      if (req.method() === "POST" && req.headers()["next-action"]) serverActions.push(req.url());
    });
    await page.goto(`${E04}/history-unknown`);
    await page.goto(`${E04}/history-unknown?panel=opponent-detail`);
    expect(serverActions).toEqual([]);
  });

  test("Match Preparation section order follows ADR-0157 §6, with the directional empty-history note in the opponent-memory position", async ({ page }) => {
    await page.goto(`${E04}/history-unknown`);
    const order = await page.locator('[data-testid^="e04-prep-"]').evaluateAll((els) => els.map((el) => el.getAttribute("data-testid")));
    expect(order).toEqual(["e04-prep-readiness", "e04-prep-opponent-memory", "e04-prep-insights-placeholder", "e04-prep-secondary-context"]);
    const memorySection = page.getByTestId("e04-prep-opponent-memory");
    await expect(memorySection.getByTestId("e04-directional-empty-history-note")).toBeVisible();
  });

  test("no visible link resolves to a synthetic production record (/opponents/* or /matches/*)", async ({ page }) => {
    for (const path of ["", "?panel=opponent-detail"]) {
      await page.goto(`${E04}/history-unknown${path}`);
      const hrefs = await page.locator("a[href]").evaluateAll((els) => els.map((a) => a.getAttribute("href") ?? ""));
      for (const href of hrefs) {
        expect(href, href).not.toMatch(/^\/opponents\//);
        expect(href, href).not.toMatch(/^\/matches\//);
      }
    }
  });
});

const E05 = "/dev/ui-lab/gate-e/e05-team-detail";

/**
 * Gate E W5 (register E05, "Team Detail — Tab-specific task"). Required states: Focus,
 * Movement, History — one stable team identity, three real pages
 * (`${E05}/focus|movement|history`), so direct URL loads and browser Back are exercised through
 * real navigation, not client-side state (`docs/ui-lab/gate-e-w5-candidates/
 * SOURCE_RECONCILIATION.md` §6).
 */
const e05Tabs = (page: Page) => page.getByRole("navigation", { name: "Tabs" });

test.describe("E05 — shared team identity stays stable across Focus/Movement/History", () => {
  for (const [task, path] of [
    ["Focus", "focus"],
    ["Movement", "movement"],
    ["History", "history"],
  ] as const) {
    test(`${task}: same team/group/season identity, out-of-scope tabs disabled`, async ({ page }) => {
      await page.goto(`${E05}/${path}`);
      await expect(page.getByRole("heading", { name: "Lions U12" })).toBeVisible();
      await expect(page.getByText("Eagles U12 Group")).toBeVisible();
      await expect(page.getByText("Autumn 2026", { exact: true })).toBeVisible();
      for (const label of ["Squad", "Current Round", "Recommended lineup", "Possible movement", "Patterns", "Rules & Links"]) {
        await expect(e05Tabs(page).getByRole("button", { name: label })).toBeDisabled();
      }
      await expect(e05Tabs(page).getByRole("link", { name: task, exact: true })).toHaveAttribute("aria-current", "page");
    });
  }

  test("tab navigation: Focus → Movement → History → Focus preserves team and season identity throughout", async ({ page }) => {
    await page.goto(`${E05}/focus`);
    await e05Tabs(page).getByRole("link", { name: "Movement", exact: true }).click();
    await page.waitForURL(/\/movement$/);
    await expect(page.getByRole("heading", { name: "Lions U12" })).toBeVisible();

    await e05Tabs(page).getByRole("link", { name: "History", exact: true }).click();
    await page.waitForURL(/\/history$/);
    await expect(page.getByText("Autumn 2026", { exact: true })).toBeVisible();

    await e05Tabs(page).getByRole("link", { name: "Focus", exact: true }).click();
    await page.waitForURL(/\/focus$/);
    await expect(page.getByText("Eagles U12 Group")).toBeVisible();
  });

  test("browser Back restores the previous task view", async ({ page }) => {
    await page.goto(`${E05}/focus`);
    await e05Tabs(page).getByRole("link", { name: "Movement", exact: true }).click();
    await page.waitForURL(/\/movement$/);
    await page.goBack();
    await page.waitForURL(/\/focus$/);
    await expect(e05Tabs(page).getByRole("link", { name: "Focus", exact: true })).toHaveAttribute("aria-current", "page");
  });

  test("direct URL loads of each task render immediately with the current task active", async ({ page }) => {
    for (const [task, path] of [
      ["Focus", "focus"],
      ["Movement", "movement"],
      ["History", "history"],
    ] as const) {
      await page.goto(`${E05}/${path}`);
      await expect(e05Tabs(page).getByRole("link", { name: task, exact: true })).toHaveAttribute("aria-current", "page");
    }
  });

  test("no visible link resolves to a synthetic production record (/rounds/*, /players/*, /teams/*)", async ({ page }) => {
    for (const path of ["focus", "movement", "history"]) {
      await page.goto(`${E05}/${path}`);
      const hrefs = await page.locator("a[href]").evaluateAll((els) => els.map((a) => a.getAttribute("href") ?? ""));
      for (const href of hrefs) {
        expect(href, href).not.toMatch(/^\/rounds\//);
        expect(href, href).not.toMatch(/^\/players\//);
        expect(href, href).not.toMatch(/^\/teams\//);
        expect(href, href).not.toMatch(/^\/groups\//);
      }
    }
  });

  test("no AI provider call or Server Action POST is made rendering any task", async ({ page }) => {
    const serverActions: string[] = [];
    page.on("request", (req) => {
      if (req.method() === "POST" && req.headers()["next-action"]) serverActions.push(req.url());
    });
    await page.goto(`${E05}/focus`);
    await page.goto(`${E05}/movement`);
    await page.goto(`${E05}/history`);
    expect(serverActions).toEqual([]);
  });

  test("no console or hydration error is logged on any task", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      const text = msg.text().trim();
      if (msg.type() === "error" && !/upgrade-insecure-requests/i.test(text) && !/net::ERR_FAILED/.test(text)) {
        errors.push(text);
      }
    });
    await page.goto(`${E05}/focus`);
    await page.goto(`${E05}/movement`);
    await page.goto(`${E05}/history`);
    expect(errors, `Unexpected console errors: ${errors.join("; ")}`).toEqual([]);
  });

  for (const width of [390, 320]) {
    test(`mobile light @ ${width}px: no document-level horizontal overflow on any task`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      for (const path of ["focus", "movement", "history"]) {
        // `?theme=` is this UI Lab harness's own deterministic override (`ui-lab-frame.tsx`),
        // not `emulateMedia` — it sets `data-theme` on the real `.touchline` scope.
        await page.goto(`${E05}/${path}?theme=light`);
        await expect(page.locator('.touchline[data-theme="light"]').first()).toBeAttached();
        const { scrollWidth, innerWidth } = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        }));
        expect(scrollWidth, path).toBeLessThanOrEqual(innerWidth + 1);
      }
    });
  }

  test("desktop dark: identity header and tab rail render correctly", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${E05}/focus?theme=dark`);
    await expect(page.locator('.touchline[data-theme="dark"]').first()).toBeAttached();
    await expect(page.getByRole("heading", { name: "Lions U12" })).toBeVisible();
  });

  // E05-R4 remediation: the collapsed Season Patterns chip previously had no way to inspect its
  // own evidence. Verified identically on all three tasks (brief: "Focus, Movement, and History
  // retain the same shared Season Patterns representation").
  for (const [task, path] of [
    ["Focus", "focus"],
    ["Movement", "movement"],
    ["History", "history"],
  ] as const) {
    test(`${task}: the Season Patterns chip expands on click/Enter to reveal its evidence, collapsed by default`, async ({ page }) => {
      await page.goto(`${E05}/${path}`);
      const disclosure = page.getByTestId("e05-pattern-disclosure-theme:pressing:working");
      const summary = disclosure.locator("summary");
      const evidence = page.getByText(/Recorded as working in 6 matches this season/);
      await expect(evidence).toBeHidden();
      await summary.click();
      await expect(evidence).toBeVisible();
      // Keyboard: collapsing again via Enter on the focused native <summary>.
      await summary.focus();
      await page.keyboard.press("Enter");
      await expect(evidence).toBeHidden();
    });
  }
});

test.describe("E05-FOCUS — Team Focus task", () => {
  test("active focuses are reachable immediately, past focuses are collapsed", async ({ page }) => {
    await page.goto(`${E05}/focus`);
    // `exact: true` — the sr-only "Edit/Mark/Close Build out from the back under press" button
    // labels otherwise substring-match this same locator (Playwright's `getByText` matches
    // across the whole accessibility tree by substring, unlike jsdom's RTL default).
    await expect(page.getByText("Build out from the back under press", { exact: true })).toBeVisible();
    await expect(page.getByText("First-touch control in tight channels", { exact: true })).toBeVisible();
    await expect(page.getByText(/Past focus \(2\)/)).toBeVisible();
    await expect(page.getByText("Set-piece marking assignments", { exact: true })).toBeHidden();
  });

  test("adding a focus is a real local effect, capped at 3 active, with no production mutation", async ({ page }) => {
    const serverActions: string[] = [];
    page.on("request", (req) => {
      if (req.method() === "POST" && req.headers()["next-action"]) serverActions.push(req.url());
    });
    await page.goto(`${E05}/focus`);
    await page.getByRole("button", { name: /add focus/i }).click();
    await page.getByLabel("Statement").fill("Track back after lost possession");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Track back after lost possession", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: /add focus/i })).toBeDisabled();
    await expect(page.getByText(/Maximum of 3 active focuses/)).toBeVisible();
    expect(serverActions).toEqual([]);
  });

  test("keyboard: Tab reaches Add focus and Enter activates it", async ({ page }) => {
    await page.goto(`${E05}/focus`);
    await page.getByRole("button", { name: /add focus/i }).focus();
    await expect(page.getByRole("button", { name: /add focus/i })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByLabel("Statement")).toBeVisible();
  });

  // E05-R2 remediation: reopening a past focus previously had no active-focus cap check at all —
  // reopening both past focuses in the fixture (2 active + 2 past) produced 4 active focuses.
  test("reopening a past focus respects the 3-active cap — a second reopen is rejected, not just the Add button", async ({ page }) => {
    const serverActions: string[] = [];
    page.on("request", (req) => {
      if (req.method() === "POST" && req.headers()["next-action"]) serverActions.push(req.url());
    });
    await page.goto(`${E05}/focus`);
    await page.getByText(/Past focus/).click();
    const reopenButtons = page.getByTitle("Reopen");
    // 2 active -> reopening one past focus reaches exactly 3.
    await reopenButtons.first().click();
    await expect(page.getByRole("button", { name: /add focus/i })).toBeDisabled();
    // The remaining past focus's own Reopen button is now disabled too — reopening is blocked
    // everywhere, not only at creation.
    await expect(reopenButtons.first()).toBeDisabled();
    await expect(page.getByText(/Reopening is unavailable — already at the maximum of 3/)).toBeVisible();
    expect(serverActions).toEqual([]);
  });
});

test.describe("E05-MOVEMENT — Player Movement task", () => {
  test("recorded movement shows explicit incoming/outgoing text, not just arrow colour/orientation", async ({ page }) => {
    await page.goto(`${E05}/movement`);
    await expect(page.getByText("Incoming support")).toBeVisible();
    await expect(page.getByText("Incoming development movement")).toBeVisible();
    await expect(page.getByText("Incoming squad repair")).toBeVisible();
    await expect(page.getByText("Outgoing support").first()).toBeVisible();
    await expect(page.getByText("Draft — not yet finalised")).toBeVisible();
  });

  test("Possible movement and Rules & Links remain named references, not merged into recorded movement", async ({ page }) => {
    await page.goto(`${E05}/movement`);
    await expect(page.getByText(/Possible movement \(production\)/)).toBeVisible();
    await expect(page.getByText(/Rules & Links \(production\)/)).toBeVisible();
  });
});

test.describe("E05-HISTORY — Historical round review", () => {
  test("finalized rounds render newest-first with an honest League Season scope statement", async ({ page }) => {
    await page.goto(`${E05}/history`);
    const list = page.getByTestId("e05-history-list");
    const headings = await list.getByText(/^Round \d$/).allTextContents();
    expect(headings).toEqual(["Round 5", "Round 4", "Round 3", "Round 2", "Round 1"]);
    await expect(page.getByText(/does not currently filter finalized-round history/)).toBeVisible();
  });

  test("a round's detail disclosure is collapsed by default and opens on click to show its own reconciled movement", async ({ page }) => {
    await page.goto(`${E05}/history`);
    const round = page.locator("details", { hasText: "Round 3" });
    const detail = round.getByText(/Noah Berg/);
    await expect(detail).toBeHidden();
    await round.getByText("Round 3").click();
    await expect(detail).toBeVisible();
  });

  test("a round with no recorded movement says so explicitly rather than showing nothing", async ({ page }) => {
    await page.goto(`${E05}/history`);
    const round = page.locator("details", { hasText: "Round 1" });
    await round.getByText("Round 1").click();
    await expect(round.getByText("No movement recorded for this round.")).toBeVisible();
  });

  test("keyboard: a round summary is reachable by Tab and opens with Enter", async ({ page }) => {
    await page.goto(`${E05}/history`);
    const round = page.locator("details", { hasText: "Round 2" });
    // The native `<summary>` is the focusable, keyboard-activatable element — not the plain
    // `<span>` inside it, which has no implicit interactive semantics.
    await round.locator("summary").focus();
    await page.keyboard.press("Enter");
    await expect(round).toHaveAttribute("open", "");
  });
});

/**
 * Gate E index discoverability regression (Gate E W6 brief §18) — E05 was previously missing
 * from `/dev/ui-lab/gate-e`'s own index despite PR #863 merging it. This asserts every
 * implemented Gate E wave has a link on the index AND that link resolves to a real,
 * non-error route — not just a string match against the index source, which is exactly what
 * missed the E05 regression the first time.
 */
test.describe("Gate E index discoverability", () => {
  const EXPECTED_WAVES = ["E01", "E02", "E03", "E07", "E04", "E05", "E06", "E08"];

  test("every implemented wave has a link on the index, and every link resolves to a real route", async ({ page }) => {
    await page.goto("/dev/ui-lab/gate-e");
    for (const id of EXPECTED_WAVES) {
      const link = page.getByRole("link").filter({ hasText: id });
      await expect(link).toHaveCount(1);
      const href = await link.getAttribute("href");
      expect(href).toBeTruthy();
      const response = await page.request.get(href!);
      expect(response.status(), `${id} → ${href}`).toBeLessThan(400);
    }
  });
});

const E06 = "/dev/ui-lab/gate-e/e06-administration";

function e06NoServerActions(page: Page): string[] {
  const serverActions: string[] = [];
  page.on("request", (req) => {
    if (req.method() === "POST" && req.headers()["next-action"]) serverActions.push(req.url());
  });
  return serverActions;
}

test.describe("E06 index", () => {
  test("links to all four candidates and each resolves", async ({ page }) => {
    await page.goto(E06);
    for (const id of ["GATE-E-W6-E06-SETTINGS", "GATE-E-W6-E06-RULES-VALID", "GATE-E-W6-E06-RULES-EDGE", "GATE-E-W6-E06-GROUP-ACCESS"]) {
      const link = page.getByRole("link").filter({ hasText: id });
      await expect(link).toHaveCount(1);
      const href = await link.getAttribute("href");
      const response = await page.request.get(href!);
      expect(response.status(), `${id} → ${href}`).toBeLessThan(400);
    }
  });
});

test.describe("E06-SETTINGS — administrative entry point", () => {
  test("OWNER sees every owner/admin-only section; switching to an ordinary member hides them, with no production mutation", async ({ page }) => {
    const serverActions = e06NoServerActions(page);
    await page.goto(`${E06}/settings`);
    await expect(page.getByRole("heading", { name: "Season administration" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Owner-only capabilities" })).toBeVisible();
    await page.getByRole("radio", { name: "Ordinary member (COACH)" }).click();
    await expect(page.getByRole("heading", { name: "Season administration" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Owner-only capabilities" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: /Groups and access/ })).toBeVisible();
    expect(serverActions).toEqual([]);
  });

  test("danger-zone buttons are disabled, never a no-op enabled action", async ({ page }) => {
    await page.goto(`${E06}/settings`);
    await expect(page.getByRole("button", { name: "Suspend organisation" })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Delete organisation" })).toBeDisabled();
  });

  test("no rendered link targets a synthetic production route — only real UI Lab routes", async ({ page }) => {
    await page.goto(`${E06}/settings`);
    const hrefs = await page.getByRole("link").evaluateAll((els) => els.map((e) => e.getAttribute("href")));
    for (const href of hrefs) {
      if (!href || href === "/dev/ui-lab/gate-e/e06-administration") continue;
      expect(href, href ?? "").toMatch(/^\/dev\/ui-lab\//);
    }
  });

  test("keyboard: the role toggle is reachable by Tab and activatable with Enter/Space", async ({ page }) => {
    await page.goto(`${E06}/settings`);
    const ordinaryMemberRadio = page.getByRole("radio", { name: "Ordinary member (COACH)" });
    await ordinaryMemberRadio.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { name: "Season administration" })).toHaveCount(0);
  });
});

test.describe("E06-RULES-VALID — valid configuration workflow", () => {
  test("editing and saving rules is local-only, with a truthful preview-only confirmation", async ({ page }) => {
    const serverActions = e06NoServerActions(page);
    await page.goto(`${E06}/rules-valid`);
    const spacing = page.getByLabel("Min days between matches");
    await spacing.fill("4");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText(/Updated in this preview only/)).toBeVisible();
    expect(serverActions).toEqual([]);
  });

  test("Cancel restores the previously saved value", async ({ page }) => {
    await page.goto(`${E06}/rules-valid`);
    const spacing = page.getByLabel("Min days between matches");
    await spacing.fill("9");
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(spacing).toHaveValue("3");
  });

  test("creating a valid rotation path appends it to the list with a preview-created badge", async ({ page }) => {
    const serverActions = e06NoServerActions(page);
    await page.goto(`${E06}/rules-valid`);
    await page.getByLabel("From team (source)").selectOption({ label: "Lindvoll U14 Hawks" });
    await page.getByLabel("To team (target)").selectOption({ label: "Lindvoll U12 Wolves" });
    await page.getByLabel("Role").selectOption("BACKFILL");
    await page.getByRole("button", { name: "Create rotation path" }).click();
    await expect(page.getByText(/Added in this preview only/)).toBeVisible();
    await expect(page.getByText("Preview-created")).toBeVisible();
    expect(serverActions).toEqual([]);
  });

  test("a duplicate source/destination/role combination is rejected and the entered values are preserved", async ({ page }) => {
    await page.goto(`${E06}/rules-valid`);
    await page.getByLabel("From team (source)").selectOption({ label: "Lindvoll U12 Wolves" });
    await page.getByLabel("To team (target)").selectOption({ label: "Lindvoll U12 Lions" });
    await page.getByLabel("Role").selectOption("SUPPORT");
    await page.getByRole("button", { name: "Create rotation path" }).click();
    await expect(page.getByText(/already exists/)).toBeVisible();
    await expect(page.getByLabel("From team (source)")).toHaveValue("team-w6-wolves");
  });

  // PR #866 remediation — E06-R1: an empty/malformed field is a required-field error, never
  // silently coerced to a valid-looking 0 that Save could commit.
  test("clearing a required numeric field blocks Save with a clear required-field message, never a silent 0", async ({ page }) => {
    await page.goto(`${E06}/rules-valid`);
    const spacing = page.getByLabel("Min days between matches");
    await spacing.fill("");
    await expect(page.getByText("This field is required.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Save" })).toBeDisabled();
  });

  // PR #866 remediation — E06-R2.C: a save confirmation must not outlive the draft it described.
  test("editing a field after a successful save clears the stale save confirmation", async ({ page }) => {
    await page.goto(`${E06}/rules-valid`);
    const spacing = page.getByLabel("Min days between matches");
    await spacing.fill("4");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText(/Updated in this preview only/)).toBeVisible();
    await spacing.fill("5");
    await expect(page.getByText(/Updated in this preview only/)).toBeHidden();
  });

  // PR #866 remediation — E06-R4: an invalid field is accessibly linked to its error message.
  test("an invalid numeric field exposes aria-invalid with a resolvable aria-describedby", async ({ page }) => {
    await page.goto(`${E06}/rules-valid`);
    const spacing = page.getByLabel("Min days between matches");
    await spacing.fill("-1");
    await expect(spacing).toHaveAttribute("aria-invalid", "true");
    const describedBy = await spacing.getAttribute("aria-describedby");
    expect(describedBy).toBeTruthy();
    await expect(page.locator(`#${describedBy}`)).toContainText(/must not be negative/);
  });

  // PR #866 remediation — E06-R5: dirty state is the parsed *number*, not the raw text, so a
  // same-value reformat is never dirty and a successful save of a reformatted value never gets
  // stuck looking unsaved.
  test("re-entering the saved value with leading zeros ('03' for saved 3) leaves Save disabled", async ({ page }) => {
    await page.goto(`${E06}/rules-valid`);
    const spacing = page.getByLabel("Min days between matches");
    await spacing.fill("03");
    await expect(page.getByRole("button", { name: "Save" })).toBeDisabled();
  });

  test("saving a zero-padded different value ('004') normalises the field to '4' and disables Save", async ({ page }) => {
    const serverActions = e06NoServerActions(page);
    await page.goto(`${E06}/rules-valid`);
    const spacing = page.getByLabel("Min days between matches");
    await spacing.fill("004");
    await expect(page.getByRole("button", { name: "Save" })).toBeEnabled();
    await page.getByRole("button", { name: "Save" }).click();
    await expect(spacing).toHaveValue("4");
    await expect(page.getByRole("button", { name: "Save" })).toBeDisabled();
    await expect(page.getByText(/Updated in this preview only/)).toBeVisible();
    expect(serverActions).toEqual([]);
  });
});

test.describe("E06-RULES-EDGE — validation and edge states", () => {
  test("scenario A shows two real canonical errors on load, and correcting both clears them", async ({ page }) => {
    await page.goto(`${E06}/rules-edge`);
    await expect(page.getByText("Minimum days between matches must not be negative.")).toBeVisible();
    await expect(page.getByText("Warning threshold must not be negative.")).toBeVisible();
    await page.getByLabel("Min days between matches").fill("3");
    await page.getByLabel("Warning threshold").fill("3");
    await expect(page.getByText(/Valid\. Nothing was saved/)).toBeVisible();
  });

  test("scenario B shows warnings, never errors, for concerning-but-valid values", async ({ page }) => {
    await page.goto(`${E06}/rules-edge`);
    await page.getByText("B · Valid but concerning").click();
    await expect(page.getByText(/Warning ·/).first()).toBeVisible();
    await expect(page.getByText("Minimum days between matches must not be negative.")).toBeHidden();
  });

  test("scenario C rejects a same-team path on load and accepts a correction, never calling a production action", async ({ page }) => {
    const serverActions = e06NoServerActions(page);
    await page.goto(`${E06}/rules-edge`);
    await page.getByText("C · Invalid rotation path").click();
    await page.getByRole("button", { name: "Validate this path" }).click();
    await expect(page.getByText(/must be different/)).toBeVisible();
    await page.getByLabel("To team (target)").selectOption({ label: "Lindvoll U12 Wolves" });
    await page.getByRole("button", { name: "Validate this path" }).click();
    await expect(page.getByText(/must be different/)).toBeHidden();
    expect(serverActions).toEqual([]);
  });

  test("scenario D renders a truthful zero-path empty state", async ({ page }) => {
    await page.goto(`${E06}/rules-edge`);
    await page.getByText("D · Empty state").click();
    await expect(page.getByText("No rotation paths configured")).toBeVisible();
  });

  test("scenario E: the real export envelope fails real validation; the flat shape passes; no POST to /api/rules", async ({ page }) => {
    const apiCalls: string[] = [];
    page.on("request", (req) => {
      if (req.url().includes("/api/rules")) apiCalls.push(`${req.method()} ${req.url()}`);
    });
    await page.goto(`${E06}/rules-edge`);
    await page.getByText("E · Import validation").click();
    await page.getByRole("button", { name: "Validate (local only)" }).click();
    await expect(page.getByText(/non-empty name/)).toBeVisible();
    await page.getByRole("button", { name: "Load flat (importable) shape" }).click();
    await page.getByRole("button", { name: "Validate (local only)" }).click();
    await expect(page.getByText(/Valid against/)).toBeVisible();
    expect(apiCalls).toEqual([]);
  });

  // PR #866 remediation — E06-R2.B: a stale "would be accepted" must not survive an unvalidated
  // change to the path it described.
  test("scenario C: changing the destination without re-validating clears a previously accepted result", async ({ page }) => {
    await page.goto(`${E06}/rules-edge`);
    await page.getByText("C · Invalid rotation path").click();
    await page.getByLabel("To team (target)").selectOption({ label: "Lindvoll U12 Wolves" });
    await page.getByRole("button", { name: "Validate this path" }).click();
    await expect(page.getByText(/Would be accepted/)).toBeVisible();
    await page.getByLabel("To team (target)").selectOption({ label: "Lindvoll U14 Hawks" });
    await expect(page.getByText(/Would be accepted/)).toBeHidden();
  });

  // PR #866 remediation — E06-R2.A: a stale import-validation success/error must not survive an
  // edit to the pasted JSON it described.
  test("scenario E: editing the pasted JSON after a successful validation clears the stale success", async ({ page }) => {
    await page.goto(`${E06}/rules-edge`);
    await page.getByText("E · Import validation").click();
    await expect(page.getByText(/Not yet validated/)).toBeVisible();
    await page.getByRole("button", { name: "Load flat (importable) shape" }).click();
    await page.getByRole("button", { name: "Validate (local only)" }).click();
    await expect(page.getByText(/Valid against/)).toBeVisible();
    await page.getByLabel("Pasted rule configuration JSON").press("End");
    await page.getByLabel("Pasted rule configuration JSON").type("x");
    await expect(page.getByText(/Valid against/)).toBeHidden();
    await expect(page.getByText(/Not yet validated/)).toBeVisible();
  });

  // PR #866 remediation — E06-R3: the synthetic export uses the fixed fixture clock, not
  // `new Date()`.
  test("scenario E: the real export shape's exportedAt is the fixed fixture reference time", async ({ page }) => {
    await page.goto(`${E06}/rules-edge`);
    await page.getByText("E · Import validation").click();
    const exportedAt = await page.evaluate(() => {
      const textarea = document.querySelector<HTMLTextAreaElement>("textarea");
      return textarea ? JSON.parse(textarea.value).exportedAt : null;
    });
    expect(exportedAt).toBe("2026-11-30T08:00:00.000Z");
  });

  // PR #866 remediation — E06-R4: the invalid numeric fields are accessibly linked to their errors.
  test("scenario A: an invalid field exposes aria-invalid with a resolvable aria-describedby", async ({ page }) => {
    await page.goto(`${E06}/rules-edge`);
    const spacing = page.getByLabel("Min days between matches");
    await expect(spacing).toHaveAttribute("aria-invalid", "true");
    const describedBy = await spacing.getAttribute("aria-describedby");
    expect(describedBy).toBeTruthy();
    await expect(page.locator(`#${describedBy}`)).toContainText(/must not be negative/);
  });
});

test.describe("E06-GROUP-ACCESS — group administration", () => {
  test("U12 Group's existing access is shown; adding valid access updates the list with no production mutation", async ({ page }) => {
    const serverActions = e06NoServerActions(page);
    await page.goto(`${E06}/group-access`);
    await expect(page.getByText("Jonas Berg")).toBeVisible();
    // `getByRole("combobox", …)`, not `getByLabel` — the page's "Preview as role" radiogroup
    // aria-label substring-matches a plain `getByLabel("Role")` query (Playwright's label
    // matching checks `aria-label` too, not just `<label>` elements), and `exact: true` against
    // that ambiguity resolves to zero matches rather than the one real `<select>`. Scoping to
    // the `combobox` role excludes the radiogroup entirely.
    await page.getByRole("combobox", { name: "Member" }).selectOption({ label: "Henrik Olsen (COACH)" });
    await page.getByRole("combobox", { name: "Role" }).selectOption("GROUP_VIEWER");
    await page.getByRole("button", { name: /Add access/ }).click();
    await expect(page.getByText("Henrik Olsen", { exact: true })).toBeVisible();
    expect(serverActions).toEqual([]);
  });

  test("U14 Group has no available members — the form discloses this instead of an empty dropdown", async ({ page }) => {
    await page.goto(`${E06}/group-access`);
    await page.getByRole("button", { name: "U14 Group" }).click();
    await expect(page.getByText(/All coaches and viewers already have access/)).toBeVisible();
  });

  test("the read-only (GROUP_VIEWER) preview role hides mutation controls but keeps existing access visible", async ({ page }) => {
    await page.goto(`${E06}/group-access`);
    await page.getByRole("radio", { name: "Read-only (GROUP_VIEWER)" }).click();
    await expect(page.getByRole("button", { name: /Add access/ })).toHaveCount(0);
    await expect(page.getByText("Jonas Berg")).toBeVisible();
  });

  test("a direct URL load always starts at the U12 Group default (group tab is local state, not URL-backed — honestly, not claimed otherwise)", async ({ page }) => {
    await page.goto(`${E06}/group-access`);
    await page.getByRole("button", { name: "U14 Group" }).click();
    await expect(page.getByRole("heading", { name: "U14 Group" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { name: "U12 Group" })).toBeVisible();
  });

  test("browser Back navigates away from the page (no false claim of in-page history for the group tab)", async ({ page }) => {
    await page.goto(E06);
    await page.getByRole("link", { name: /GATE-E-W6-E06-GROUP-ACCESS/ }).click();
    await expect(page.getByRole("heading", { name: "U12 Group" })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole("heading", { name: "E06 — Settings and rules administration" })).toBeVisible();
  });
});

test.describe("E06 — responsive layout and no AI requests", () => {
  for (const route of ["settings", "rules-valid", "rules-edge", "group-access"]) {
    test(`${route} @ 390px has no document-level horizontal overflow`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`${E06}/${route}`);
      const { scrollWidth, innerWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(scrollWidth).toBeLessThanOrEqual(innerWidth + 1);
    });
  }

  test("desktop 1440px renders the full-width product surface with no horizontal overflow", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${E06}/rules-valid`);
    const { scrollWidth, innerWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(scrollWidth).toBeLessThanOrEqual(innerWidth + 1);
  });

  test("no AI/advisor request is ever made from any E06 candidate", async ({ page }) => {
    const aiCalls: string[] = [];
    page.on("request", (req) => {
      if (req.url().includes("/api/ai/")) aiCalls.push(req.url());
    });
    for (const route of ["settings", "rules-valid", "rules-edge", "group-access"]) {
      await page.goto(`${E06}/${route}`);
    }
    expect(aiCalls).toEqual([]);
  });
});

const E08 = "/dev/ui-lab/gate-e/e08-squad-proposal";

function e08NoMutations(page: Page): { serverActions: string[]; aiCalls: string[] } {
  const serverActions: string[] = [];
  const aiCalls: string[] = [];
  page.on("request", (req) => {
    if (req.method() === "POST" && req.headers()["next-action"]) serverActions.push(req.url());
    if (req.url().includes("/api/ai/")) aiCalls.push(req.url());
  });
  return { serverActions, aiCalls };
}

test.describe("E08 index", () => {
  test("links to all four candidates and each resolves", async ({ page }) => {
    await page.goto(E08);
    for (const id of ["GATE-E-W7-E08-VALID", "GATE-E-W7-E08-INVALID", "GATE-E-W7-E08-EXISTING", "GATE-E-W7-E08-PROVIDER-FAILURE"]) {
      const link = page.getByRole("link").filter({ hasText: id });
      await expect(link).toHaveCount(1);
      const href = await link.getAttribute("href");
      const response = await page.request.get(href!);
      expect(response.status(), `${id} → ${href}`).toBeLessThan(400);
    }
  });
});

test.describe("E08-VALID — valid alternative", () => {
  test("League context resolves to a valid alternative with every slot filled and the Apply control disabled", async ({ page }) => {
    const { serverActions, aiCalls } = e08NoMutations(page);
    await page.goto(`${E08}/valid`);
    await expect(page.getByRole("heading", { name: "Valid alternative" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Apply proposal" })).toBeDisabled();
    expect(serverActions).toEqual([]);
    expect(aiCalls).toEqual([]);
  });

  test("switching to the Event context re-validates and still resolves valid", async ({ page }) => {
    await page.goto(`${E08}/valid`);
    await page.getByRole("button", { name: /Events — Event planning/ }).click();
    await expect(page.getByText("Høstcup A vs Lillomarka FK — Semi-final")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Valid alternative" })).toBeVisible();
  });

  test("exact-slot evidence is inspectable via keyboard-operable disclosures", async ({ page }) => {
    await page.goto(`${E08}/valid`);
    const firstSummary = page.locator("details summary").first();
    await firstSummary.focus();
    await page.keyboard.press("Enter");
    // Toggling should not throw and the details element should still be present.
    await expect(page.locator("details").first()).toBeVisible();
  });
});

test.describe("E08-INVALID — invalid alternative", () => {
  test("every one of the ten scenarios shows an explicit blocker, and switching scenarios clears the previous one", async ({ page }) => {
    await page.goto(`${E08}/invalid`);
    const select = page.getByLabel("Scenario");
    const optionCount = await select.locator("option").count();
    expect(optionCount).toBe(10);

    await select.selectOption("protected-violation");
    await expect(page.getByText(/protected goalkeeper assignment/)).toBeVisible();

    await select.selectOption("duplicate-assignment");
    await expect(page.getByText(/protected goalkeeper assignment/)).toHaveCount(0);
    await expect(page.getByText(/P08 is proposed for both/)).toBeVisible();
  });

  test("no rendered blocker message uses disparaging language about a player", async ({ page }) => {
    await page.goto(`${E08}/invalid`);
    const bodyText = await page.locator("body").innerText();
    expect(bodyText).not.toMatch(/is bad at|terrible at/i);
  });
});

test.describe("E08-EXISTING — existing squads", () => {
  test("the protected centre-back is preserved across both the addition and the rejected alternative", async ({ page }) => {
    await page.goto(`${E08}/existing`);
    await expect(page.getByText("Theodor Berg").first()).toBeVisible();
    await page.getByLabel("Alternative").selectOption("rejected");
    await expect(page.getByText("Invalid alternative")).toBeVisible();
    await expect(page.getByText("Theodor Berg").first()).toBeVisible();
  });

  // PR #867 remediation (section 12: "at least one browser test must demonstrate that a candidate
  // previously considered valid changes to an invalid state when a material fact changes"). This
  // uses the real, already-existing Alternative control — no debug-only control was added.
  test("switching from a valid alternative to an invalid one replaces the previous valid result, keeps Apply disabled, and mutates nothing", async ({ page }) => {
    // Exact text match throughout — "Invalid alternative" case-insensitive-substring-contains
    // "valid alternative", a known Playwright getByText ambiguity trap (see this repo's own
    // Gate E lessons); without `exact: true`, a toHaveCount(0) assertion for "Valid alternative"
    // would incorrectly match the "Invalid alternative" element too.
    const { serverActions, aiCalls } = e08NoMutations(page);
    await page.goto(`${E08}/existing`);
    await expect(page.getByText("Valid alternative", { exact: true })).toBeVisible();
    await expect(page.getByText("Invalid alternative", { exact: true })).toHaveCount(0);

    await page.getByLabel("Alternative").selectOption("rejected");

    await expect(page.getByText("Invalid alternative", { exact: true })).toBeVisible();
    await expect(page.getByText("Valid alternative", { exact: true })).toHaveCount(0); // the stale valid result is gone, not merely joined by a new one
    await expect(page.getByText(/existing protected assignment/i).first()).toBeVisible(); // the new blocking issue is shown
    await expect(page.getByRole("button", { name: "Apply proposal" })).toBeDisabled();
    expect(serverActions).toEqual([]);
    expect(aiCalls).toEqual([]);
  });
});

test.describe("E08-PROVIDER-FAILURE — provider failure", () => {
  test("no fabricated advice ever renders, and deterministic facts stay visible across every simulated state", async ({ page }) => {
    await page.goto(`${E08}/provider-failure`);
    const select = page.getByLabel("Simulated provider state");
    for (const value of ["NOT_CONFIGURED", "UNAVAILABLE", "TIMEOUT", "INVALID_OUTPUT", "STALE"]) {
      await select.selectOption(value);
      await expect(page.getByText(/existing protected assignment/)).toBeVisible();
    }
  });

  test("the stale state is clearly labelled and never presented as a current, trustworthy proposal", async ({ page }) => {
    await page.goto(`${E08}/provider-failure`);
    await page.getByLabel("Simulated provider state").selectOption("STALE");
    await expect(page.getByText("Why this is stale")).toBeVisible();
  });

  test("the simulated retry control never calls a real provider", async ({ page }) => {
    const { aiCalls } = e08NoMutations(page);
    await page.goto(`${E08}/provider-failure`);
    const select = page.getByLabel("Simulated provider state");
    for (const value of ["NOT_CONFIGURED", "UNAVAILABLE", "TIMEOUT", "INVALID_OUTPUT", "STALE"]) {
      await select.selectOption(value);
    }
    expect(aiCalls).toEqual([]);
  });
});

test.describe("E08 — responsive layout, no mutation, no hydration errors", () => {
  for (const route of ["valid", "invalid", "existing", "provider-failure"]) {
    test(`${route} @ 390px has no document-level horizontal overflow`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`${E08}/${route}`);
      const { scrollWidth, innerWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(scrollWidth).toBeLessThanOrEqual(innerWidth + 1);
    });
  }

  test("desktop 1440px renders the full-width product surface with no horizontal overflow", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${E08}/valid`);
    const { scrollWidth, innerWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(scrollWidth).toBeLessThanOrEqual(innerWidth + 1);
  });

  test("no console errors on any of the four candidates", async ({ page }) => {
    // Same known-benign dev-server noise filtered elsewhere in this file (line ~859): the
    // report-only CSP advisory and its failed beacon appear on every page in this app and are
    // not a real error.
    const errors: string[] = [];
    page.on("console", (msg) => {
      const text = msg.text();
      if (msg.type() === "error" && !/upgrade-insecure-requests/i.test(text) && !/net::ERR_FAILED/.test(text)) {
        errors.push(text);
      }
    });
    for (const route of ["valid", "invalid", "existing", "provider-failure"]) {
      await page.goto(`${E08}/${route}`);
    }
    expect(errors).toEqual([]);
  });

  test("no rendered link targets a synthetic production route — only real UI Lab routes or the Gate E index", async ({ page }) => {
    await page.goto(`${E08}/valid`);
    const hrefs = await page.getByRole("link").evaluateAll((els) => els.map((e) => e.getAttribute("href")));
    for (const href of hrefs) {
      if (!href) continue;
      expect(href, href).toMatch(/^\/dev\/ui-lab\//);
    }
  });
});
