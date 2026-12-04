import { test, expect } from "@playwright/test";

// Expected-authorization-failure coverage (ADR-0078, follow-up to ADR-0069). Runs under the
// "chromium-viewer" Playwright project (playwright.config.ts), authenticated as viewer-a — a
// real VIEWER-role persona in Org A only, from the canonical seed dataset
// (scripts/seed-test-dataset.ts). Both specs assert genuine server-side denial (no data leaked,
// no mutation persisted), not just that a UI element is hidden.

test.describe("VIEWER role cannot perform a mutation", () => {
  test("creating a team is denied and nothing is persisted", async ({ page }) => {
    // src/app/(app)/o/[orgSlug]/teams/new/page.tsx has no role gate of its own — the VIEWER
    // role sees the full create-team form. The denial happens inside createTeamAction's
    // requireMutationRole(ctx) check (src/app/(app)/teams/actions.ts), which — like every other
    // requireMutationRole call site in the app (51 of them) — sits before the action's own
    // try/catch, so it is not caught into a friendly inline redirect. It surfaces as the app's
    // generic error boundary (src/app/(app)/error.tsx). This is the app's real, consistent
    // behavior for every authorization failure, not a bug specific to team creation.
    const uniqueName = `E2E VIEWER Denied ${Date.now()}`;

    await page.goto("/o/test-club-a/teams/new");
    // Test Acceptance Recovery (2026-12-03, Remediation B): a bare `#name` CSS id locator, not a
    // stable accessible one — a real production acceptance run observed a strict-mode violation
    // here ("resolved to 2 elements"), traced to a confirmed, separate defect (two nested layouts
    // each independently firing the org-slug cookie Server Action, racing Next.js's automatic
    // post-action router refresh — see org-slug-cookie-setter.tsx's doc comment), not a genuine
    // second Team name form in this page's composition (confirmed: teams/new/page.tsx renders
    // exactly one `id="name"` input, grep-verified with no other call site anywhere in the
    // codebase). `getByLabel` targets the field via its real `<label htmlFor="name">` association
    // instead of DOM position, so it still correctly fails with its own strict-mode violation if
    // this page ever genuinely grows a second Team name field.
    await page.getByLabel("Team name", { exact: true }).fill(uniqueName);
    await page.getByRole("button", { name: "Create team" }).click();

    await expect(page.getByText("Something went wrong")).toBeVisible();

    // Confirm the mutation genuinely did not persist — not just that an error screen appeared.
    await page.goto("/o/test-club-a/teams");
    await expect(page.getByText(uniqueName)).toHaveCount(0);
  });
});

test.describe("cross-organisation access is denied", () => {
  test("viewer-a (Org A only) cannot load Org B's workspace", async ({ page }) => {
    // viewer-a has no membership in Org B ("Other Test Club", slug test-club-b). resolveOrganisationAccess
    // throws OrganisationMembershipError (extends AuthorizationError) inside the page component,
    // which is likewise uncaught and surfaces via the same generic error boundary — never a page
    // that renders any of Org B's data.
    await page.goto("/o/test-club-b/today");

    await expect(page.getByText("Something went wrong")).toBeVisible();
    await expect(page.getByText("B1 Lions")).toHaveCount(0);
    await expect(page.getByText("B1 Wolves")).toHaveCount(0);
  });
});
