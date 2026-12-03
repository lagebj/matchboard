"use client";

import { useEffect } from "react";
import { setOrgSlugCookieAction } from "@/app/(app)/o/[orgSlug]/org-slug-actions";

// Test Acceptance Recovery (2026-12-03) — this component is mounted TWICE on every page under
// `/o/[orgSlug]/...`: once by `(app)/layout.tsx` (the user's single resolvable default
// organisation, `getOrgSlugForUser()`) and once by the nested `(app)/o/[orgSlug]/layout.tsx`
// (the route's own, authoritative org slug). For a single-organisation user — every real test
// persona, and the common real-world case — both instances resolve the identical slug, so both
// independently fired `setOrgSlugCookieAction`, a Server Action that mutates an httpOnly cookie.
// Next.js automatically refreshes the client router after a cookie-mutating Server Action; two
// near-simultaneous, redundant refreshes raced each other on every single page load. Under real
// network latency (confirmed via the actual failed acceptance run's Playwright trace: the
// server-rendered HTML for both the PWA-installability and VIEWER-authz-failure pages contained
// the affected element exactly once, ruling out a persistent markup defect), this left a brief
// window where React was reconciling two overlapping refreshes — the most likely explanation for
// the "strict mode violation: resolved to 2 elements" failures reported against both pages,
// which share nothing else in common except both being nested under this layout pair.
//
// Deduplicated here, not by removing either render site (the outer layout's instance is still
// required for non-org-scoped pages, and the inner layout's instance is still required to CORRECT
// a stale/default cookie when a multi-organisation user navigates directly to a specific org's
// URL that differs from their resolved default — `getOrgSlugForUser()` returns `null` for a
// multi-org user, so the outer layout's instance never mounts at all in that case, meaning this
// cache is only ever contended by two instances that are guaranteed to agree). Module-scoped (not
// a per-instance ref) so it is shared across both rendered instances: whichever mounts first
// (React runs effects child-before-parent on mount, so the inner, more specific layout's instance
// always runs first) wins; the second instance is a no-op only when the value actually matches —
// a genuinely different value (the multi-org correction case) still fires normally.
let lastRequestedOrgSlug: string | null = null;

export function OrgSlugCookieSetter({ orgSlug }: { orgSlug: string }) {
  useEffect(() => {
    if (lastRequestedOrgSlug === orgSlug) return;
    lastRequestedOrgSlug = orgSlug;
    setOrgSlugCookieAction(orgSlug);
  }, [orgSlug]);

  return null;
}
