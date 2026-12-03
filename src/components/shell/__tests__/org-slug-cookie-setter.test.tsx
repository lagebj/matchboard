import { describe, it, expect, vi, beforeEach } from "vitest";
import { render } from "@testing-library/react";

// Test Acceptance Recovery (2026-12-03) — regression coverage for the duplicate-Server-Action-
// invocation defect found during root-cause investigation of two deterministic acceptance
// failures (e2e/pwa-installability.spec.ts, e2e/authz-failure.spec.ts). `OrgSlugCookieSetter` is
// mounted twice per org-scoped page (once by `(app)/layout.tsx`, once by the nested
// `(app)/o/[orgSlug]/layout.tsx`); for a single-organisation user both instances resolve the
// identical org slug, so both independently fired the cookie-mutating Server Action, each
// triggering Next.js's automatic post-action router refresh — two redundant, racing refreshes on
// every page load. See `org-slug-cookie-setter.tsx`'s own doc comment for the full account.
//
// `vi.resetModules()` + a fresh dynamic import per test resets the component's module-scoped
// dedupe cache cleanly between cases — the cache is intentionally a module singleton (shared
// across both rendered instances in real usage), so reusing one `vi.mock`ed action function
// across stale module instances would leak call counts between tests otherwise.

const setOrgSlugCookieAction = vi.fn();
vi.mock("@/app/(app)/o/[orgSlug]/org-slug-actions", () => ({
  setOrgSlugCookieAction: (...args: unknown[]) => setOrgSlugCookieAction(...args),
}));

async function freshComponent() {
  vi.resetModules();
  const mod = await import("../org-slug-cookie-setter");
  return mod.OrgSlugCookieSetter;
}

describe("OrgSlugCookieSetter — deduplicates the cookie-mutating Server Action across its two nested render sites", () => {
  beforeEach(() => {
    setOrgSlugCookieAction.mockClear();
  });

  it("fires the Server Action exactly once when two instances mount with the identical org slug (the single-organisation-user case)", async () => {
    const OrgSlugCookieSetter = await freshComponent();
    render(
      <>
        <OrgSlugCookieSetter orgSlug="test-club-a" />
        <OrgSlugCookieSetter orgSlug="test-club-a" />
      </>,
    );
    expect(setOrgSlugCookieAction).toHaveBeenCalledTimes(1);
    expect(setOrgSlugCookieAction).toHaveBeenCalledWith("test-club-a");
  });

  it("still fires the Server Action for a genuinely different org slug (preserves the multi-organisation-user correction case)", async () => {
    const OrgSlugCookieSetter = await freshComponent();
    render(
      <>
        <OrgSlugCookieSetter orgSlug="test-club-a" />
        <OrgSlugCookieSetter orgSlug="test-club-b" />
      </>,
    );
    expect(setOrgSlugCookieAction).toHaveBeenCalledTimes(2);
    expect(setOrgSlugCookieAction).toHaveBeenNthCalledWith(1, "test-club-a");
    expect(setOrgSlugCookieAction).toHaveBeenNthCalledWith(2, "test-club-b");
  });

  it("fires again on a later render with a changed org slug, after a prior identical-value render was deduplicated", async () => {
    const OrgSlugCookieSetter = await freshComponent();
    const { rerender } = render(
      <>
        <OrgSlugCookieSetter orgSlug="test-club-a" />
        <OrgSlugCookieSetter orgSlug="test-club-a" />
      </>,
    );
    expect(setOrgSlugCookieAction).toHaveBeenCalledTimes(1);

    rerender(
      <>
        <OrgSlugCookieSetter orgSlug="test-club-b" />
        <OrgSlugCookieSetter orgSlug="test-club-b" />
      </>,
    );
    expect(setOrgSlugCookieAction).toHaveBeenCalledTimes(2);
    expect(setOrgSlugCookieAction).toHaveBeenNthCalledWith(2, "test-club-b");
  });

  it("a single rendered instance still fires normally (non-org-scoped pages, where only the outer layout's instance exists)", async () => {
    const OrgSlugCookieSetter = await freshComponent();
    render(<OrgSlugCookieSetter orgSlug="test-club-a" />);
    expect(setOrgSlugCookieAction).toHaveBeenCalledTimes(1);
    expect(setOrgSlugCookieAction).toHaveBeenCalledWith("test-club-a");
  });

  it("renders nothing visible (a pure side-effect component)", async () => {
    const OrgSlugCookieSetter = await freshComponent();
    const { container } = render(<OrgSlugCookieSetter orgSlug="test-club-a" />);
    expect(container).toBeEmptyDOMElement();
  });
});
