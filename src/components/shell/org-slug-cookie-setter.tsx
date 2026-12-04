"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { ensureOrgSlugCookieAction } from "@/app/(app)/o/[orgSlug]/org-slug-actions";

// Test Acceptance Recovery, Round 3 (2026-12-03, R868-4) — Round 2 fixed the cross-tab staleness
// and refresh-loop defects in the PREVIOUS design (a module-scoped cache, then a `currentCookieValue`
// prop compared on the client) by moving the comparison to a prop read server-side
// (`getOrgSlugFromCookie()`) and passed down through each layout. That still had one remaining gap:
// Next.js's client Router Cache can reuse an already-rendered layout's output across sibling
// client-side navigations within the same dynamic segment (e.g. /o/a/today -> /o/a/players) —
// the layout function does not necessarily re-execute server-side for every such navigation, so
// `currentCookieValue` could be a stale snapshot from whenever it last actually ran, not the
// browser's real, current cookie. Concretely: Tab A opens /o/a/today (cookie = a); Tab B opens
// /o/b/today and changes the real cookie to b; Tab A then navigates to /o/a/players — if Next.js
// reuses Tab A's cached layout output, the component never re-reads anything fresh, and the stale
// `currentCookieValue` ("a", captured before Tab B's write) still looks correct, so the real
// cookie is never corrected back.
//
// Fixed by no longer trusting ANY value threaded through a Server Component layout for this
// decision — `currentCookieValue` is gone entirely. Instead:
// 1. The compare-and-set itself moved fully server-side, into `ensureOrgSlugCookieAction` (see its
//    own doc comment) — a Server Action always executes live when called, never from the Router
//    Cache, so reading the cookie immediately before comparing there is never stale.
// 2. This component calls that action on every change to `pathname` (via `usePathname()`, a
//    client-side hook tracking the browser's actual current URL — always live and correct
//    regardless of whether the server did fresh work for that navigation), not just on mount.
//    Navigating within the same org (today -> players) changes `pathname`, so it re-fires and
//    re-verifies the real cookie every time — exactly what lets Tab A reestablish org A as
//    authoritative the next time it navigates, even after Tab B changed the shared cookie.
//
// This still cannot cause the Round 2 refresh loop: the action's own internal no-op (no
// `cookies().set()` call at all when the value already matches) means a refresh-triggered
// re-render — same `pathname`, same `orgSlug` — never re-fires this effect (unchanged dependency
// values), so there is nothing to call again. Only a GENUINE mismatch ever performs a write, and
// that write is exactly the correction the scenario above needs.
//
// Cross-tab/cross-organisation correctness is therefore a property of WHERE the comparison reads
// from (a live server-side cookie read, on every relevant navigation), not of any snapshot this
// component holds — there is no longer any client-side state for two tabs, or two navigations
// within one tab, to disagree about. See `e2e/org-slug-cookie-tabs.spec.ts` for the real
// two-organisation, two-tab, two-navigation browser proof of this; a component test (this file's
// own `__tests__/org-slug-cookie-setter.test.tsx`) can only ever establish the local trigger logic
// in isolation (which pathname changes call the action, which don't), never cross-tab or
// cross-render-cache behaviour — do not read passing component tests as evidence of either.
export function OrgSlugCookieSetter({
  orgSlug,
  deferToNestedRoute = false,
}: {
  orgSlug: string;
  /**
   * Only ever passed `true` by `(app)/layout.tsx`. When the current route is itself org-scoped
   * (`/o/<slug>/...`), the nested `(app)/o/[orgSlug]/layout.tsx` is always also active and is the
   * sole authoritative owner of this cookie there — this instance must not also fire and race it.
   */
  deferToNestedRoute?: boolean;
}) {
  const pathname = usePathname();
  const isOrgScopedRoute = /^\/o\/[^/]+(\/|$)/.test(pathname ?? "");

  useEffect(() => {
    if (deferToNestedRoute && isOrgScopedRoute) return;
    ensureOrgSlugCookieAction(orgSlug);
  }, [orgSlug, pathname, deferToNestedRoute, isOrgScopedRoute]);

  return null;
}
