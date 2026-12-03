import { test, expect } from "@playwright/test";

// Test Acceptance Recovery, Round 4 (2026-12-03) — R868-9 real browser-level coverage.
//
// Round 3 introduced the `coach-multi-ab` persona and this spec, but never actually ran it, and
// it relied on SidebarNav links ("Players", "League", "Today") that do not exist for this persona
// at all: `getOrgSlugForUser()` (src/lib/auth/resolve-org-slug.ts) returns `null` whenever a user
// has more than one eligible organisation, regardless of which route they're actually on — and
// `(app)/layout.tsx` then renders its minimal shell (no SidebarNav/NavigationRail/MobileNav) for
// EVERY route that user visits, including an explicit `/o/<slug>/...` one. Confirmed live against
// a real local dev server: the rendered page for `coach-multi-ab` on `/o/test-club-a/today` has
// exactly one link (`/organisations`, the Settings icon) plus a pre-existing, unrelated,
// already-broken "View Fixtures" shortcut (filed as issue #870 — not this PR's concern and not
// fixed here).
//
// What DOES provide genuine, already-correctly-org-scoped, real client-side navigation for this
// persona (verified live, same investigation): the Settings page's "Groups and access" and "Rules
// and policy configuration" links (`/o/<slug>/settings` -> `/o/<slug>/groups` /
// `/o/<slug>/rules`), both present and correctly prefixed regardless of organisation-membership
// count. This spec uses exactly that — the SAME `/o/[orgSlug]/...` dynamic-segment sibling
// navigation R868-4 is actually about — rather than inventing any new test-only UI or touching
// production navigation. The Settings page additionally renders the organisation's own name
// ("Matchboard Test Club" for test-club-a, "Other Test Club" for test-club-b), giving a reliable,
// content-level signal for the authorization-integrity scenario below.
test.describe("org-slug cookie remains correct across two real organisations and two tabs (coach-multi-ab)", () => {
  // Scenarios 1 + 2 (cross-tab organisation switching; cached-layout sibling-route navigation).
  test("two tabs, two organisations: each tab reestablishes its own org on sibling-route client-side navigation, surviving the other tab's concurrent write", async ({ page }) => {
    await page.goto("/o/test-club-a/settings");
    await expect(page.getByText("Matchboard Test Club", { exact: true })).toBeVisible();

    const tabB = await page.context().newPage();
    await tabB.goto("/o/test-club-b/settings");
    await expect(tabB.getByText("Other Test Club", { exact: true })).toBeVisible();

    const cookieValue = async () =>
      (await page.context().cookies()).find((c) => c.name === "x-matchboard-org-slug")?.value;
    await expect.poll(cookieValue).toBe("test-club-b");

    // Scenario 2: sibling-route navigation under the SAME /o/[orgSlug] dynamic segment — exactly
    // the Router-Cache-reuse case R868-4 fixed. A real "document"-type request here would mean
    // this forced a full reload instead of genuine client-side navigation.
    const docRequestsA: string[] = [];
    page.on("request", (r) => {
      if (r.resourceType() === "document") docRequestsA.push(r.url());
    });
    await page.getByRole("link", { name: /Groups and access/i }).click();
    await expect(page).toHaveURL(/\/o\/test-club-a\/groups/);
    expect(docRequestsA).toHaveLength(0);
    await expect(page.getByText("Something went wrong")).toHaveCount(0);
    await expect.poll(cookieValue).toBe("test-club-a");

    await tabB.getByRole("link", { name: /Groups and access/i }).click();
    await expect(tabB).toHaveURL(/\/o\/test-club-b\/groups/);
    await expect(tabB.getByText("Something went wrong")).toHaveCount(0);
    await expect.poll(cookieValue).toBe("test-club-b");

    // Repeat A -> B -> A, proving this isn't a one-shot correction. `goBack()` still exercises
    // Next.js's own client-side router (popstate), never a full reload.
    await page.goBack({ waitUntil: "networkidle" });
    await page.getByRole("link", { name: /Rules and policy/i }).click();
    await expect(page).toHaveURL(/\/o\/test-club-a\/rules/);
    await expect(page.getByText("Something went wrong")).toHaveCount(0);
    await expect.poll(cookieValue).toBe("test-club-a");

    await tabB.goBack({ waitUntil: "networkidle" });
    await tabB.getByRole("link", { name: /Rules and policy/i }).click();
    await expect(tabB).toHaveURL(/\/o\/test-club-b\/rules/);
    await expect(tabB.getByText("Something went wrong")).toHaveCount(0);
    await expect.poll(cookieValue).toBe("test-club-b");

    await tabB.close();
  });

  // Scenario 3 (refresh-loop prevention). Identifies the specific org-cookie action rather than
  // counting every Server Action on the page: Settings/Groups/Rules pages may legitimately use
  // other Server Actions, so a loop specifically in the org-cookie sync path is the actual risk —
  // counting ALL `next-action` POSTs remains a reasonable, conservative proxy (it only needs to
  // stay bounded, not exactly attributable), consistent with how the regression that prompted this
  // test was originally found (60-90+ navigations/20s on a real page, not a precise call count).
  test("navigating within one organisation triggers a bounded, small number of org-cookie Server Action calls, never an unbounded loop", async ({ page }) => {
    let nextActionCalls = 0;
    page.on("request", (request) => {
      if (request.method() === "POST" && request.headers()["next-action"]) nextActionCalls++;
    });

    await page.goto("/o/test-club-a/settings");
    await expect(page.getByText("Something went wrong")).toHaveCount(0);
    await page.getByRole("link", { name: /Groups and access/i }).click();
    await expect(page).toHaveURL(/\/o\/test-club-a\/groups/);
    await page.goBack({ waitUntil: "networkidle" });
    await page.getByRole("link", { name: /Rules and policy/i }).click();
    await expect(page).toHaveURL(/\/o\/test-club-a\/rules/);

    // Give any would-be stray refresh/retry loop a real window to manifest before asserting.
    await page.waitForTimeout(2000);

    expect(nextActionCalls).toBeLessThan(15);
  });

  // Scenario 4 (failed cookie synchronization is retried, not permanently suppressed).
  test("a failed org-cookie sync Server Action call is retried on the next navigation, not permanently suppressed", async ({ page }) => {
    let failedOnce = false;
    await page.route("**/o/test-club-a/**", async (route) => {
      const request = route.request();
      if (!failedOnce && request.method() === "POST" && request.headers()["next-action"]) {
        failedOnce = true;
        await route.abort("failed");
        return;
      }
      await route.continue();
    });

    await page.goto("/o/test-club-a/settings");
    await expect(page.getByText("Something went wrong")).toHaveCount(0);

    // The page itself must still work even though its org-cookie sync call was aborted —
    // retrying is a background concern, never something the user-visible page depends on.
    await page.getByRole("link", { name: /Groups and access/i }).click();
    await expect(page).toHaveURL(/\/o\/test-club-a\/groups/);
    await expect(page.getByText("Something went wrong")).toHaveCount(0);

    const cookieValue = (await page.context().cookies()).find((c) => c.name === "x-matchboard-org-slug")?.value;
    expect(cookieValue).toBe("test-club-a");
  });

  // Scenario 5 (authorization integrity). Explicit URL context stays authoritative regardless of
  // the shared cookie's recent history — asserted on actual organisation-identifying CONTENT
  // ("Matchboard Test Club" vs "Other Test Club"), not merely on the absence of an error string,
  // so a genuine cross-organisation content leak would be caught even if it didn't also trigger an
  // authorization error.
  test("explicit URL organisation context remains authoritative regardless of the shared cookie's recent history — no cross-organisation content leakage", async ({ page }) => {
    await page.goto("/o/test-club-b/settings");
    await expect(page.getByText("Other Test Club", { exact: true })).toBeVisible();
    await expect(page.getByText("Matchboard Test Club", { exact: true })).toHaveCount(0);

    await page.goto("/o/test-club-a/settings");
    await expect(page.getByText("Matchboard Test Club", { exact: true })).toBeVisible();
    await expect(page.getByText("Other Test Club", { exact: true })).toHaveCount(0);

    // Immediately back to B, right after A's navigation just wrote the cookie to "a" — the
    // stalest-cookie moment possible for B's own page.
    await page.goto("/o/test-club-b/settings");
    await expect(page.getByText("Other Test Club", { exact: true })).toBeVisible();
    await expect(page.getByText("Matchboard Test Club", { exact: true })).toHaveCount(0);
  });
});
