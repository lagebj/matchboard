import { describe, it, expect, vi } from "vitest";

// Gate G AU-E7: regression test for the Team Detail redirect shim (`/teams/[teamId]` ->
// `/o/[orgSlug]/teams/[teamId]`). Before this fix, `TeamPeriodSelector`'s `router.push("/teams/
// <id>?periodId=...")` (the real client-side season-change navigation `team-detail.tsx` wires up)
// silently lost its query string here, so changing the League season dropdown (or any navigation
// that preserves `tab=patterns`) landed back on the default season/tab instead.
vi.mock("@/lib/auth/resolve-org-slug", () => ({
  resolveOrgSlugForLayout: vi.fn(async () => "acme"),
}));

const redirectMock = vi.fn((url: string) => {
  throw new Error(`REDIRECT:${url}`);
});
vi.mock("next/navigation", () => ({
  redirect: redirectMock,
}));

describe("Team Detail redirect shim (Gate G AU-E7)", () => {
  it("forwards the query string (periodId, tab) to the org-scoped route instead of dropping it", async () => {
    const { default: TeamDetailRedirect } = await import("../page");

    await expect(
      TeamDetailRedirect({
        params: Promise.resolve({ teamId: "team-1" }),
        searchParams: Promise.resolve({ periodId: "season-2", tab: "patterns" }),
      }),
    ).rejects.toThrow("REDIRECT:/o/acme/teams/team-1?periodId=season-2&tab=patterns");
  });

  it("redirects without a trailing '?' when there is no query string", async () => {
    const { default: TeamDetailRedirect } = await import("../page");

    await expect(
      TeamDetailRedirect({
        params: Promise.resolve({ teamId: "team-1" }),
        searchParams: Promise.resolve({}),
      }),
    ).rejects.toThrow("REDIRECT:/o/acme/teams/team-1");
  });
});
