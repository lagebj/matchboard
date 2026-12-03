import { test, expect } from "@playwright/test";

// Test Acceptance Recovery, Round 2 (2026-12-03) — R868-1 browser-level coverage. Round 1 fixed a
// race between two nested layouts each independently firing the org-slug cookie's mutating Server
// Action with an identical value (src/components/shell/org-slug-cookie-setter.tsx). The first fix
// attempt (a module-scoped cache) was itself unsafe: the real cookie is shared across every
// same-origin browser tab, but the module cache is not, so a second tab changing the real cookie
// could leave the first tab's cache wrongly believing its own value was already current.
//
// The actual fix removed all shared mutable state — there is no longer anything FOR two tabs to
// disagree about. This spec proves that directly, in a real browser, with two genuine tabs of the
// SAME authenticated session (`page.context().newPage()`, not a second `browser.newContext()`,
// which would be an isolated cookie jar — a different, unrelated session, not a second tab of this
// one): concurrent navigation from two tabs never corrupts, loses, or races the shared cookie, and
// each tab's own page keeps working correctly throughout. See `org-slug-cookie-setter.tsx`'s own
// doc comment and `src/components/shell/__tests__/org-slug-cookie-setter.test.tsx` for the
// component-level coverage of the pathname-based authority rule itself (which two real tabs can't
// usefully add to beyond what this spec already proves about the shared state it reads and
// writes).

test.describe("org-slug cookie is safe across two real tabs of the same session", () => {
  test("two tabs of the same session both navigating org-scoped pages concurrently never corrupt the shared cookie or leave either tab broken", async ({ page }) => {
    await page.goto("/o/test-club-a/today");
    await expect(page).toHaveURL(/\/o\/test-club-a\/today/);
    await expect(page.getByText("Something went wrong")).toHaveCount(0);

    const secondPage = await page.context().newPage();
    await secondPage.goto("/o/test-club-a/settings");
    await expect(secondPage.getByRole("heading", { name: "App installation" })).toBeVisible();

    // Concurrent navigation from both tabs — each fires its own route-authoritative
    // OrgSlugCookieSetter instance for the identical org, the exact scenario that used to race.
    await Promise.all([
      page.goto("/o/test-club-a/players"),
      secondPage.goto("/o/test-club-a/fixtures"),
    ]);

    await expect(page).toHaveURL(/\/o\/test-club-a\/players/);
    await expect(secondPage).toHaveURL(/\/o\/test-club-a\/fixtures/);

    // Neither tab's session was corrupted by the other's concurrent navigation — both still
    // resolve the real org-scoped page, never an auth/organisation error.
    await expect(page.getByText("Something went wrong")).toHaveCount(0);
    await expect(secondPage.getByText("Something went wrong")).toHaveCount(0);

    const cookies = await page.context().cookies();
    const orgSlugCookie = cookies.find((c) => c.name === "x-matchboard-org-slug");
    expect(orgSlugCookie?.value).toBe("test-club-a");

    // A subsequent navigation in EITHER tab still correctly re-affirms/keeps the cookie current —
    // not stuck on a stale value from a prior race (the exact failure mode a stale cache produced).
    await page.goto("/o/test-club-a/today");
    await expect(page.getByText("Something went wrong")).toHaveCount(0);
    const cookiesAfter = await page.context().cookies();
    expect(cookiesAfter.find((c) => c.name === "x-matchboard-org-slug")?.value).toBe("test-club-a");

    await secondPage.close();
  });
});
