import { describe, it, expect, vi, beforeEach } from "vitest";
import { render } from "@testing-library/react";
import { OrgSlugCookieSetter } from "../org-slug-cookie-setter";

// Test Acceptance Recovery, Round 2 (2026-12-03) — regression coverage for R868-1.
//
// Round 1's fix (a module-scoped "last requested value" cache) was not state-safe: not shared
// with other browser tabs (so another tab changing the real, shared cookie could leave THIS tab's
// cache wrongly believing its own, different value was already set), and it recorded a value as
// "requested" optimistically, before the Server Action resolved, so a failed call could
// permanently suppress retrying that exact value.
//
// This round's FIRST fix attempt replaced the cache with a purely structural, pathname-based rule
// and NO memory of any kind — which introduced a WORSE, genuinely critical defect this test file's
// first draft did not catch (a plain component test cannot: render counts stayed bounded with a
// mocked action, but the real failure only appears through actual Next.js router-refresh
// behavior). `setOrgSlugCookieAction`'s `cookies().set()` call triggers an automatic router
// refresh on EVERY invocation, unconditionally — calling it again for a value that hasn't
// actually changed still refreshes, which this project's layout re-execution does not reconcile
// as a stable component instance, re-firing the effect and calling the action again: a genuine,
// unbounded client-side refresh loop, confirmed live (63 navigations in 20 seconds against a real
// running server) before being caught and fixed. Round 1's cache had accidentally prevented this
// exact failure mode as a side effect of surviving those remounts (module state, unlike component
// state, persists through them) — removing it without replacing what it inadvertently provided
// was the actual bug.
//
// Fixed by reading the cookie's REAL, current value server-side (`getOrgSlugFromCookie()`,
// already `actor-context.ts`'s own source of truth) and passing it down as `currentCookieValue` —
// the tests below marked "(regression: prevents the refresh loop)" are the ones that specifically
// exercise this; every other test in this file would have passed even against the broken,
// loop-causing version, which is exactly why a live, timed reproduction — not just this file —
// was necessary before calling this fixed. `deferToNestedRoute` is kept for the complementary,
// different reason it was added for: deciding which of two SIMULTANEOUSLY-mismatched instances
// (the cold-cookie, first-ever-visit case) should be the one to act at all.
//
// Cross-tab correctness follows from `currentCookieValue` being read fresh, server-side, from the
// real HTTP request's cookie header on every single render — there is no shared client-side state
// for two tabs to disagree about. The browser-level claim this test file makes is scoped to what a
// component test can actually establish: the comparison/skip logic itself. Real cross-tab/cookie-
// write behaviour against a live browser is additionally covered by
// `e2e/org-slug-cookie-tabs.spec.ts`, and the real two-layout composition (including the refresh-
// loop property specifically) by the pre-existing `e2e/authz-failure.spec.ts`/
// `pwa-installability.spec.ts` suites.

const mockUsePathname = vi.fn<() => string>();
vi.mock("next/navigation", () => ({
  usePathname: () => mockUsePathname(),
}));

const setOrgSlugCookieAction = vi.fn();
vi.mock("@/app/(app)/o/[orgSlug]/org-slug-actions", () => ({
  setOrgSlugCookieAction: (...args: unknown[]) => setOrgSlugCookieAction(...args),
}));

describe("OrgSlugCookieSetter — pathname-derived authority + real-cookie-value comparison (no cache, no cross-render memory)", () => {
  beforeEach(() => {
    setOrgSlugCookieAction.mockClear();
    mockUsePathname.mockReset();
  });

  it("(regression: prevents the refresh loop) never calls the action when currentCookieValue already matches orgSlug", () => {
    mockUsePathname.mockReturnValue("/o/test-club-a/today");
    render(<OrgSlugCookieSetter orgSlug="test-club-a" currentCookieValue="test-club-a" />);
    expect(setOrgSlugCookieAction).not.toHaveBeenCalled();
  });

  it("(regression: prevents the refresh loop) a render triggered by the action's own refresh — same props, same now-correct cookie value — never calls the action again", () => {
    mockUsePathname.mockReturnValue("/o/test-club-a/today");
    // First render: cold cookie, genuinely needs setting.
    const { rerender } = render(<OrgSlugCookieSetter orgSlug="test-club-a" currentCookieValue={undefined} />);
    expect(setOrgSlugCookieAction).toHaveBeenCalledTimes(1);
    // Simulates the server re-reading the cookie after the action committed it — the exact
    // "remounted by the router refresh" render that looped indefinitely before this fix.
    rerender(<OrgSlugCookieSetter orgSlug="test-club-a" currentCookieValue="test-club-a" />);
    expect(setOrgSlugCookieAction).toHaveBeenCalledTimes(1); // still 1 — no second call, no loop
  });

  it("calls the action when currentCookieValue is absent (cold cookie, first-ever visit)", () => {
    mockUsePathname.mockReturnValue("/o/test-club-a/today");
    render(<OrgSlugCookieSetter orgSlug="test-club-a" currentCookieValue={undefined} />);
    expect(setOrgSlugCookieAction).toHaveBeenCalledTimes(1);
    expect(setOrgSlugCookieAction).toHaveBeenCalledWith("test-club-a");
  });

  it("calls the action when currentCookieValue genuinely differs from orgSlug (a real correction is needed)", () => {
    mockUsePathname.mockReturnValue("/o/test-club-b/today");
    render(<OrgSlugCookieSetter orgSlug="test-club-b" currentCookieValue="test-club-a" />);
    expect(setOrgSlugCookieAction).toHaveBeenCalledTimes(1);
    expect(setOrgSlugCookieAction).toHaveBeenCalledWith("test-club-b");
  });

  it("the default-layout instance (deferToNestedRoute) skips when the current pathname is org-scoped — the nested, authoritative instance owns it there — even with a mismatched cookie", () => {
    mockUsePathname.mockReturnValue("/o/test-club-a/today");
    render(<OrgSlugCookieSetter orgSlug="test-club-a" currentCookieValue={undefined} deferToNestedRoute />);
    expect(setOrgSlugCookieAction).not.toHaveBeenCalled();
  });

  it("the default-layout instance fires normally on a non-org-scoped route (e.g. /organisations), where it is the only instance", () => {
    mockUsePathname.mockReturnValue("/organisations");
    render(<OrgSlugCookieSetter orgSlug="test-club-a" currentCookieValue={undefined} deferToNestedRoute />);
    expect(setOrgSlugCookieAction).toHaveBeenCalledTimes(1);
    expect(setOrgSlugCookieAction).toHaveBeenCalledWith("test-club-a");
  });

  it("both instances together, cold cookie, org-scoped route: only the authoritative (route) one fires — the exact first-ever-visit composition that would otherwise race", () => {
    mockUsePathname.mockReturnValue("/o/test-club-a/settings");
    render(
      <>
        <OrgSlugCookieSetter orgSlug="test-club-a" currentCookieValue={undefined} deferToNestedRoute />
        <OrgSlugCookieSetter orgSlug="test-club-a" currentCookieValue={undefined} />
      </>,
    );
    expect(setOrgSlugCookieAction).toHaveBeenCalledTimes(1);
    expect(setOrgSlugCookieAction).toHaveBeenCalledWith("test-club-a");
  });

  it("navigation A -> B -> A: the authoritative instance re-fires for every distinct, genuinely-mismatched value, with no suppression from history", () => {
    mockUsePathname.mockReturnValue("/o/test-club-a/today");
    const { rerender } = render(<OrgSlugCookieSetter orgSlug="test-club-a" currentCookieValue={undefined} />);
    expect(setOrgSlugCookieAction).toHaveBeenNthCalledWith(1, "test-club-a");

    mockUsePathname.mockReturnValue("/o/test-club-b/today");
    rerender(<OrgSlugCookieSetter orgSlug="test-club-b" currentCookieValue="test-club-a" />);
    expect(setOrgSlugCookieAction).toHaveBeenNthCalledWith(2, "test-club-b");

    mockUsePathname.mockReturnValue("/o/test-club-a/today");
    rerender(<OrgSlugCookieSetter orgSlug="test-club-a" currentCookieValue="test-club-b" />);
    expect(setOrgSlugCookieAction).toHaveBeenNthCalledWith(3, "test-club-a");
    expect(setOrgSlugCookieAction).toHaveBeenCalledTimes(3);
  });

  it("a rejected Server Action call does not prevent the next render from firing again for the same org slug — nothing is recorded as 'already requested', and the cookie genuinely never changed so the mismatch persists", async () => {
    mockUsePathname.mockReturnValue("/o/test-club-a/today");
    setOrgSlugCookieAction.mockRejectedValueOnce(new Error("transient failure"));
    const { unmount } = render(<OrgSlugCookieSetter orgSlug="test-club-a" currentCookieValue={undefined} />);
    expect(setOrgSlugCookieAction).toHaveBeenCalledTimes(1);
    // Let the rejected promise settle before continuing, so it doesn't surface as an unhandled
    // rejection attributed to a later assertion.
    await Promise.resolve().then(() => {});
    unmount();

    // The action failed, so the real cookie was never actually updated — a fresh server read
    // would still report the old (or absent) value, still mismatched against "test-club-a".
    render(<OrgSlugCookieSetter orgSlug="test-club-a" currentCookieValue={undefined} />);
    expect(setOrgSlugCookieAction).toHaveBeenCalledTimes(2);
    expect(setOrgSlugCookieAction).toHaveBeenNthCalledWith(2, "test-club-a");
  });

  it("a multi-organisation user navigating directly to a non-default organisation is never overridden by the default-layout instance (which is simply absent in that case, by construction)", () => {
    // getOrgSlugForUser() returns null for a multi-org user, so (app)/layout.tsx never renders
    // OrgSlugCookieSetter at all in that case — only the route-authoritative instance exists.
    mockUsePathname.mockReturnValue("/o/test-club-b/today");
    render(<OrgSlugCookieSetter orgSlug="test-club-b" currentCookieValue={undefined} />);
    expect(setOrgSlugCookieAction).toHaveBeenCalledTimes(1);
    expect(setOrgSlugCookieAction).toHaveBeenCalledWith("test-club-b");
  });

  it("the default-layout instance never overwrites the route-authoritative org even if its own resolved default differs (the actual multi-org correction scenario)", () => {
    // (app)/layout.tsx resolved "test-club-a" as this user's default, but the user is on
    // /o/test-club-b/... directly — the default-layout instance must never fire its own,
    // different, less-authoritative value here.
    mockUsePathname.mockReturnValue("/o/test-club-b/today");
    render(
      <>
        <OrgSlugCookieSetter orgSlug="test-club-a" currentCookieValue={undefined} deferToNestedRoute />
        <OrgSlugCookieSetter orgSlug="test-club-b" currentCookieValue={undefined} />
      </>,
    );
    expect(setOrgSlugCookieAction).toHaveBeenCalledTimes(1);
    expect(setOrgSlugCookieAction).toHaveBeenCalledWith("test-club-b");
  });

  it("renders nothing visible (a pure side-effect component)", () => {
    mockUsePathname.mockReturnValue("/o/test-club-a/today");
    const { container } = render(<OrgSlugCookieSetter orgSlug="test-club-a" currentCookieValue="test-club-a" />);
    expect(container).toBeEmptyDOMElement();
  });
});
