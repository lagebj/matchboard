"use server";

import { cookies } from "next/headers";

const ORG_SLUG_COOKIE = "x-matchboard-org-slug";

// Test Acceptance Recovery, Round 3 (2026-12-03, R868-4) — this is now a true, server-side
// compare-and-set, not an unconditional write. Round 2 moved the "is this still necessary?"
// comparison to the CLIENT (org-slug-cookie-setter.tsx), comparing against a `currentCookieValue`
// prop read by a Server Component layout — which turned out to still be unsafe: Next.js's Router
// Cache can reuse an already-rendered layout's output across sibling client-side navigations
// within the same dynamic segment (e.g. /o/a/today -> /o/a/players), so that prop can be a stale
// snapshot from whenever the layout last actually re-ran server-side, not the browser's current,
// real cookie value — exactly the gap another tab's concurrent write could exploit.
//
// Fixed by moving the comparison HERE instead: every invocation of this Server Action runs live
// on the server (Server Actions are never served from the Router Cache), so `cookies()` here is
// never stale — reading it immediately before the comparison is the actual real-time cookie
// value, regardless of anything any client-side snapshot believed. Only the `cookies().set()` call
// itself triggers Next.js's automatic router refresh, so the no-op path (value already correct)
// truly performs zero writes and triggers zero refreshes — this is what keeps the client free to
// call this action on every relevant navigation (see org-slug-cookie-setter.tsx) without
// reintroducing the unbounded refresh loop Round 2 found and fixed.
export async function ensureOrgSlugCookieAction(orgSlug: string) {
  const cookieStore = await cookies();
  if (cookieStore.get(ORG_SLUG_COOKIE)?.value === orgSlug) return;
  cookieStore.set(ORG_SLUG_COOKIE, orgSlug, {
    path: "/",
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 30,
  });
}
