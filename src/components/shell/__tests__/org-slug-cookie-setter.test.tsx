import { describe, it, expect, vi, beforeEach } from "vitest";
import { render } from "@testing-library/react";
import { OrgSlugCookieSetter } from "../org-slug-cookie-setter";

// Test Acceptance Recovery, Round 3 (2026-12-03) — regression coverage for R868-4.
//
// Round 2's fix compared `orgSlug` against a `currentCookieValue` prop read server-side by each
// layout. That prop could still be a stale snapshot across a client-side navigation Next.js's
// Router Cache served from a previously-rendered layout, rather than re-running it — a plain
// component test cannot see this either (it has no router cache to reuse anything from), which is
// exactly why this file's Round 2 version passed in full while the real defect still existed.
//
// Round 3 removed `currentCookieValue` entirely and moved the comparison into
// `ensureOrgSlugCookieAction` itself (a true server-side compare-and-set, always run live, never
// served stale). This component's own job shrank to: decide WHEN to call that action at all
// (pathname-derived ownership between the two layout instances) — it no longer tries to decide
// WHETHER a write is needed, since it no longer has, or needs, any value to compare against.
//
// These tests establish ONLY that local trigger logic — which pathname changes call the action,
// and that an identical re-render never calls it twice. They cannot and do not establish cross-tab
// or cross-organisation correctness; that is `e2e/org-slug-cookie-tabs.spec.ts`'s job, against a
// real two-organisation persona and two real tabs.

const mockUsePathname = vi.fn<() => string>();
vi.mock("next/navigation", () => ({
  usePathname: () => mockUsePathname(),
}));

const ensureOrgSlugCookieAction = vi.fn();
vi.mock("@/app/(app)/o/[orgSlug]/org-slug-actions", () => ({
  ensureOrgSlugCookieAction: (...args: unknown[]) => ensureOrgSlugCookieAction(...args),
}));

describe("OrgSlugCookieSetter — pathname-derived ownership, no client-side value comparison", () => {
  beforeEach(() => {
    ensureOrgSlugCookieAction.mockClear();
    mockUsePathname.mockReset();
  });

  it("calls the action on initial mount for an org-scoped route it owns", () => {
    mockUsePathname.mockReturnValue("/o/test-club-a/today");
    render(<OrgSlugCookieSetter orgSlug="test-club-a" />);
    expect(ensureOrgSlugCookieAction).toHaveBeenCalledTimes(1);
    expect(ensureOrgSlugCookieAction).toHaveBeenCalledWith("test-club-a");
  });

  it("(regression: prevents the refresh loop) a re-render with the identical pathname and orgSlug never calls the action a second time", () => {
    mockUsePathname.mockReturnValue("/o/test-club-a/today");
    const { rerender } = render(<OrgSlugCookieSetter orgSlug="test-club-a" />);
    expect(ensureOrgSlugCookieAction).toHaveBeenCalledTimes(1);
    // Simulates the exact render a router-refresh-after-write (or any unrelated parent re-render)
    // produces: same props, same pathname. No dependency changed, so the effect must not re-fire.
    rerender(<OrgSlugCookieSetter orgSlug="test-club-a" />);
    expect(ensureOrgSlugCookieAction).toHaveBeenCalledTimes(1);
  });

  it("(R868-4: the stale-layout-cache scenario) navigating to a DIFFERENT pathname within the SAME org re-fires and re-verifies, rather than assuming a prior write still holds", () => {
    mockUsePathname.mockReturnValue("/o/test-club-a/today");
    const { rerender } = render(<OrgSlugCookieSetter orgSlug="test-club-a" />);
    expect(ensureOrgSlugCookieAction).toHaveBeenCalledTimes(1);

    // Same org, different page — e.g. the exact /o/a/today -> /o/a/players navigation the finding
    // describes, where another tab may have changed the real shared cookie in between. The
    // component has no way to know whether that happened; it must always re-ask the server.
    mockUsePathname.mockReturnValue("/o/test-club-a/players");
    rerender(<OrgSlugCookieSetter orgSlug="test-club-a" />);
    expect(ensureOrgSlugCookieAction).toHaveBeenCalledTimes(2);
    expect(ensureOrgSlugCookieAction).toHaveBeenNthCalledWith(2, "test-club-a");
  });

  it("navigation A -> B -> A: the authoritative instance re-fires for every distinct navigation, with no suppression from history", () => {
    mockUsePathname.mockReturnValue("/o/test-club-a/today");
    const { rerender } = render(<OrgSlugCookieSetter orgSlug="test-club-a" />);
    expect(ensureOrgSlugCookieAction).toHaveBeenNthCalledWith(1, "test-club-a");

    mockUsePathname.mockReturnValue("/o/test-club-b/today");
    rerender(<OrgSlugCookieSetter orgSlug="test-club-b" />);
    expect(ensureOrgSlugCookieAction).toHaveBeenNthCalledWith(2, "test-club-b");

    mockUsePathname.mockReturnValue("/o/test-club-a/today");
    rerender(<OrgSlugCookieSetter orgSlug="test-club-a" />);
    expect(ensureOrgSlugCookieAction).toHaveBeenNthCalledWith(3, "test-club-a");
    expect(ensureOrgSlugCookieAction).toHaveBeenCalledTimes(3);
  });

  it("a rejected Server Action call does not prevent the next navigation from calling it again — nothing here ever remembers a call as already handled", async () => {
    mockUsePathname.mockReturnValue("/o/test-club-a/today");
    ensureOrgSlugCookieAction.mockRejectedValueOnce(new Error("transient failure"));
    const { rerender, unmount } = render(<OrgSlugCookieSetter orgSlug="test-club-a" />);
    expect(ensureOrgSlugCookieAction).toHaveBeenCalledTimes(1);
    await Promise.resolve().then(() => {});

    // Re-navigating (even to the same pathname's value, simulated here as a distinct nav to make
    // the dependency change explicit) must still try again — there is no "already requested" flag
    // anywhere in this component for a failure to get stuck behind.
    mockUsePathname.mockReturnValue("/o/test-club-a/players");
    rerender(<OrgSlugCookieSetter orgSlug="test-club-a" />);
    expect(ensureOrgSlugCookieAction).toHaveBeenCalledTimes(2);
    unmount();
  });

  it("the default-layout instance (deferToNestedRoute) skips when the current pathname is org-scoped — the nested, authoritative instance owns it there", () => {
    mockUsePathname.mockReturnValue("/o/test-club-a/today");
    render(<OrgSlugCookieSetter orgSlug="test-club-a" deferToNestedRoute />);
    expect(ensureOrgSlugCookieAction).not.toHaveBeenCalled();
  });

  it("the default-layout instance fires normally on a non-org-scoped route (e.g. /organisations), where it is the only instance", () => {
    mockUsePathname.mockReturnValue("/organisations");
    render(<OrgSlugCookieSetter orgSlug="test-club-a" deferToNestedRoute />);
    expect(ensureOrgSlugCookieAction).toHaveBeenCalledTimes(1);
    expect(ensureOrgSlugCookieAction).toHaveBeenCalledWith("test-club-a");
  });

  it("both instances together on an org-scoped route: only the authoritative (route) one fires — never a redundant concurrent pair", () => {
    mockUsePathname.mockReturnValue("/o/test-club-a/settings");
    render(
      <>
        <OrgSlugCookieSetter orgSlug="test-club-a" deferToNestedRoute />
        <OrgSlugCookieSetter orgSlug="test-club-a" />
      </>,
    );
    expect(ensureOrgSlugCookieAction).toHaveBeenCalledTimes(1);
    expect(ensureOrgSlugCookieAction).toHaveBeenCalledWith("test-club-a");
  });

  it("the default-layout instance never overwrites the route-authoritative org even if its own resolved default differs (the real multi-organisation-user scenario)", () => {
    // (app)/layout.tsx resolved "test-club-a" as this user's default, but the user is on
    // /o/test-club-b/... directly — the default-layout instance must never fire its own,
    // different, less-authoritative value here.
    mockUsePathname.mockReturnValue("/o/test-club-b/today");
    render(
      <>
        <OrgSlugCookieSetter orgSlug="test-club-a" deferToNestedRoute />
        <OrgSlugCookieSetter orgSlug="test-club-b" />
      </>,
    );
    expect(ensureOrgSlugCookieAction).toHaveBeenCalledTimes(1);
    expect(ensureOrgSlugCookieAction).toHaveBeenCalledWith("test-club-b");
  });

  it("renders nothing visible (a pure side-effect component)", () => {
    mockUsePathname.mockReturnValue("/o/test-club-a/today");
    const { container } = render(<OrgSlugCookieSetter orgSlug="test-club-a" />);
    expect(container).toBeEmptyDOMElement();
  });
});
