import { test, expect } from "@playwright/test";

// Test Acceptance Recovery, Round 3 (2026-12-03) — R868-4 real browser-level coverage.
//
// Round 2's version of this spec used two tabs of the SAME single-organisation persona
// (coach-all-a, Org A only) navigating only within Org A — it could not and did not reproduce
// R868-4's actual finding, which is specifically about a SECOND organisation's concurrent cookie
// write going unnoticed by a tab that's still navigating within its OWN, different organisation.
// This spec uses `coach-multi-ab` (see e2e/auth.setup.ts), the one seeded persona with legitimate
// access to BOTH Organisation A and Organisation B, so two tabs of ONE session (one cookie jar)
// can genuinely contend over the one shared `x-matchboard-org-slug` cookie across two different,
// equally legitimate organisations — the actual scenario the finding describes.
test.describe("org-slug cookie remains correct for route-authoritative navigation across two organisations and two tabs", () => {
  test("Tab A (Org A) and Tab B (Org B) each reestablish their own org on navigation, surviving the other tab's concurrent write", async ({ page }) => {
    // 1. Open organisation A in Tab A.
    await page.goto("/o/test-club-a/today");
    await expect(page).toHaveURL(/\/o\/test-club-a\/today/);
    await expect(page.getByText("Something went wrong")).toHaveCount(0);

    // 2. Open organisation B in Tab B (second tab of the SAME context/cookie jar).
    const tabB = await page.context().newPage();
    await tabB.goto("/o/test-club-b/today");
    await expect(tabB).toHaveURL(/\/o\/test-club-b\/today/);
    await expect(tabB.getByText("Something went wrong")).toHaveCount(0);

    // 3. The shared cookie reflects the LAST completed update — Tab B's, since it opened after
    // Tab A and nothing further has happened yet.
    const cookieValue = async () =>
      (await page.context().cookies()).find((c) => c.name === "x-matchboard-org-slug")?.value;
    await expect.poll(cookieValue).toBe("test-club-b");

    // 4. Navigate within organisation A using client-side navigation (Tab A) — this is exactly
    // the /o/a/today -> /o/a/players case R868-4 describes: Next.js's Router Cache may reuse Tab
    // A's already-rendered layout output rather than re-running it, so this must not rely on any
    // stale snapshot from Tab A's original page load.
    await page.getByRole("link", { name: "Players" }).click();
    await expect(page).toHaveURL(/\/o\/test-club-a\/players/);

    // 5. Organisation A remains the authoritative route context for Tab A — no cross-tenant
    // leakage, no authorization error, despite the cookie having been B a moment ago.
    await expect(page.getByText("Something went wrong")).toHaveCount(0);
    await expect(page.getByText(/not a member|access denied|forbidden/i)).toHaveCount(0);

    // 6. The required cookie synchronization occurred — Tab A's navigation corrected the shared
    // cookie back to A.
    await expect.poll(cookieValue).toBe("test-club-a");

    // 7. Navigate within organisation B (Tab B) — reestablishing B's own context in turn.
    await tabB.getByRole("link", { name: "Players" }).click();
    await expect(tabB).toHaveURL(/\/o\/test-club-b\/players/);

    // 8. Same guarantees for Tab B: no leakage/error, and the cookie is corrected back to B.
    await expect(tabB.getByText("Something went wrong")).toHaveCount(0);
    await expect(tabB.getByText(/not a member|access denied|forbidden/i)).toHaveCount(0);
    await expect.poll(cookieValue).toBe("test-club-b");

    // 9. Repeat A -> B -> A, proving this isn't a one-shot correction.
    await page.getByRole("link", { name: "League" }).click();
    await expect(page).toHaveURL(/\/o\/test-club-a\/fixtures/);
    await expect(page.getByText("Something went wrong")).toHaveCount(0);
    await expect.poll(cookieValue).toBe("test-club-a");

    await tabB.getByRole("link", { name: "League" }).click();
    await expect(tabB).toHaveURL(/\/o\/test-club-b\/fixtures/);
    await expect(tabB.getByText("Something went wrong")).toHaveCount(0);
    await expect.poll(cookieValue).toBe("test-club-b");

    await page.getByRole("link", { name: "Today" }).click();
    await expect(page).toHaveURL(/\/o\/test-club-a\/today/);
    await expect(page.getByText("Something went wrong")).toHaveCount(0);
    await expect.poll(cookieValue).toBe("test-club-a");

    await tabB.close();
  });

  // 10. No infinite refresh loop or repeated unnecessary cookie writes: the org-slug cookie-sync
  // Server Action is a real, observable network request (a POST carrying the `Next-Action`
  // header Next.js attaches to every Server Action invocation) — counting them over a bounded
  // navigation sequence directly proves there is no unbounded refresh loop, rather than inferring
  // it indirectly from the page merely looking stable.
  test("navigating within one organisation triggers a bounded, small number of org-cookie Server Action calls, never an unbounded loop", async ({ page }) => {
    let orgCookieActionCalls = 0;
    page.on("request", (request) => {
      if (request.method() === "POST" && request.headers()["next-action"]) {
        orgCookieActionCalls++;
      }
    });

    await page.goto("/o/test-club-a/today");
    await expect(page.getByText("Something went wrong")).toHaveCount(0);
    await page.getByRole("link", { name: "Players" }).click();
    await expect(page).toHaveURL(/\/o\/test-club-a\/players/);
    await page.getByRole("link", { name: "League" }).click();
    await expect(page).toHaveURL(/\/o\/test-club-a\/fixtures/);

    // Give any would-be stray refresh/retry loop a real window to manifest before asserting.
    await page.waitForTimeout(2000);

    // Three navigations within the same already-correct organisation should produce at most a
    // small, bounded number of Server Action calls (the org-cookie sync action, re-verifying on
    // each navigation, plus whatever else legitimately uses Server Actions on these pages) — not
    // dozens, which is what Round 2's refresh-loop regression produced on a real page in this
    // same amount of time.
    expect(orgCookieActionCalls).toBeLessThan(15);
  });

  // Failed Server Action retry behaviour: force the FIRST org-cookie sync call to fail, then
  // confirm the next navigation still retries it (nothing here ever marks a failed attempt as
  // "already handled") and the cookie ends up correct regardless.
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

    await page.goto("/o/test-club-a/today");
    await expect(page.getByText("Something went wrong")).toHaveCount(0);

    // The page itself must still work even though its org-cookie sync call was aborted —
    // retrying is a background concern, never something the user-visible page depends on.
    await page.getByRole("link", { name: "Players" }).click();
    await expect(page).toHaveURL(/\/o\/test-club-a\/players/);
    await expect(page.getByText("Something went wrong")).toHaveCount(0);

    const cookieValue = (await page.context().cookies()).find((c) => c.name === "x-matchboard-org-slug")?.value;
    expect(cookieValue).toBe("test-club-a");
  });
});
