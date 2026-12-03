"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { setOrgSlugCookieAction } from "@/app/(app)/o/[orgSlug]/org-slug-actions";

// Test Acceptance Recovery, Round 2 (2026-12-03) — Round 1 fixed the duplicate-render race (two
// nested layouts each independently firing the cookie-mutating Server Action with an identical
// value, racing Next.js's automatic post-action router refresh) with a module-scoped "last
// requested value" cache. That cache conflated two different concerns — deduplicating a genuinely
// concurrent pair of calls vs. remembering history — and was not state-safe:
//
// - The real browser cookie is shared across every same-origin tab; the module cache is not (each
//   tab has its own JS module instance). A SECOND tab changing the cookie to a different org
//   leaves the FIRST tab's cache holding a now-wrong "already set" belief, silently suppressing a
//   genuinely necessary update the next time that tab navigates within its own, different org.
// - The cache recorded the requested value optimistically, before the Server Action resolved — a
//   failed call still marked that value as "already requested," permanently (until a *different*
//   value came along) suppressing any retry of the one that actually failed.
//
// The FIRST fix attempt for this round replaced the cache with a purely structural,
// pathname-based rule (only one of the two instances ever acts, decided by `deferToNestedRoute` +
// the current URL) and NO memory of any kind. That introduced a NEW, worse defect, caught only by
// a live, timed reproduction (a component/unit test cannot see it: render counts stayed
// bounded, but real `usePathname()`/Server Component refresh behavior does not) — an unconditional
// call to `setOrgSlugCookieAction` on every "authoritative" render produced a genuine, unbounded
// client-side refresh loop: `cookies().set()` inside a Server Action triggers Next.js's automatic
// router refresh EVERY time it is called, regardless of whether the value actually changed; that
// refresh re-executes the enclosing Server Component layout, which this project's own Next.js
// version does not reconcile as a stable instance — it re-fires the effect, which calls the
// action again, which refreshes again... confirmed directly: a live page re-navigated 63 times in
// 20 seconds. Round 1's cache had accidentally prevented this specific failure mode as a side
// effect of persisting across those remounts (module state, unlike component state, survives
// them) — removing it without replacing what it inadvertently provided was the bug.
//
// Fixed by reading the REAL, authoritative source of truth instead of remembering anything: each
// Server Component layout reads the cookie's CURRENT value itself (`getOrgSlugFromCookie()`,
// already the exact function `actor-context.ts` uses) and passes it down as `currentCookieValue`.
// The effect below compares against that, and only calls the action when they genuinely differ —
// this is read fresh from the real HTTP request's cookie header on every single render, so it is
// inherently correct across tabs (no shared client-side state to disagree with reality) and across
// retries (a failed action leaves the cookie unchanged, so the next render's fresh read still
// shows a mismatch and tries again — nothing is ever marked "already handled" optimistically).
// `deferToNestedRoute` is kept alongside it for a different, complementary reason: on a FIRST-EVER
// visit (cookie not yet set at all), BOTH layout instances would otherwise see the same mismatch
// and fire simultaneously, recreating the original Round-1 race — the pathname check is what
// picks exactly one of them to ever act, before either's write can resolve and re-render.
export function OrgSlugCookieSetter({
  orgSlug,
  currentCookieValue,
  deferToNestedRoute = false,
}: {
  orgSlug: string;
  /** This cookie's real, current value, read server-side by the caller (`getOrgSlugFromCookie()`)
   * from the actual HTTP request — never a remembered/assumed one. */
  currentCookieValue?: string;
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
    if (orgSlug === currentCookieValue) return;
    setOrgSlugCookieAction(orgSlug);
  }, [orgSlug, currentCookieValue, deferToNestedRoute, isOrgScopedRoute]);

  return null;
}
