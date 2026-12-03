import { SidebarNav } from "@/components/shell/sidebar-nav";
import { NavigationRail } from "@/components/shell/navigation-rail";
import { TopContextBar } from "@/components/shell/top-context-bar";
import { MobileNav } from "@/components/shell/mobile-nav";
import { UserNav } from "@/components/shell/user-nav";
import { OrgSlugProvider } from "@/components/shell/org-slug-context";
import { OrgSlugCookieSetter } from "@/components/shell/org-slug-cookie-setter";
import { getOrgSlugFromCookie } from "@/lib/auth/org-slug-cookie";
import { getOrgSlugForUser } from "@/lib/auth/resolve-org-slug";
import { resolveOrganisationAccess } from "@/lib/organisations/organisation-resolver";
import { runWithTenantOrganisationId } from "@/lib/tenancy/tenant-async-storage";
import { headers } from "next/headers";

/**
 * TestEnvironmentBadge — an in-app marker so an installed Test PWA can never
 * be mistaken for Production, even without looking at the home-screen icon
 * (PROGRAMME.md §41). Host-detected server-side, same convention as
 * src/app/manifest.ts. A distinct Test-marker home-screen icon is separate,
 * owner-approval-adjacent asset work (UX-2.10-01) — this badge doesn't wait
 * on that.
 *
 * Text uses --foreground, not --warning: the border/background carry the
 * amber "test" identity, but text-on-its-own-subtle-tinted-background (same
 * hue for both) measures only 4.3:1 in light theme against this badge's
 * specific composited background (caught live in CI, ADR-0134 Phase 10) —
 * short of the 4.5:1 AA minimum. --foreground is calibrated for legibility
 * against any of this app's subtle-tinted surfaces, in both themes.
 */
function TestEnvironmentBadge() {
  return (
    <span className="shrink-0 rounded-md border border-[var(--warning)]/40 bg-[var(--warning-subtle)] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[var(--foreground)]">
      Test
    </span>
  );
}

export default async function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const host = (await headers()).get("host") ?? "";
  const isTestEnvironment = host.startsWith("test.");

  const orgSlug = await getOrgSlugForUser();

  if (!orgSlug) {
    // No single resolvable organisation (none, or more than one — ambiguous).
    // Render a minimal shell instead of redirecting: /organisations and
    // /invite/[token] live inside this same (app) group and must stay
    // reachable in this state, or redirecting to them here loops forever.
    return (
      // Touchline hoisted to the shell root (ADR-0134 Phase 10) — every route now renders inside
      // this scope, so PS 1.0's old bare-:root color tokens were removed from globals.css.
      <div className="touchline flex min-h-screen flex-col bg-background">
        <header
          className="sticky top-0 z-20 flex items-center border-b border-[var(--border-soft)] bg-[var(--tl-c-canvas-raised)]"
        >
          <div className="flex flex-1 min-w-0 items-center gap-2 px-4 py-3">
            <span className="text-[13px] font-semibold uppercase tracking-[0.22em] text-[var(--foreground)]">
              Matchboard
            </span>
            {isTestEnvironment && <TestEnvironmentBadge />}
          </div>
          <div className="shrink-0 px-3">
            <UserNav />
          </div>
        </header>
        <main className="min-w-0 flex-1 pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-0">
          <div className="mx-auto w-full max-w-[96rem] px-4 py-5 sm:px-6">
            {children}
          </div>
        </main>
      </div>
    );
  }

  let organisationId: string | undefined;
  try {
    const access = await resolveOrganisationAccess(orgSlug);
    organisationId = access.organisationId;
  } catch {
    // Continue without tenant context; page will handle auth errors
  }

  // Test Acceptance Recovery, Round 2: read, never assume, the cookie's real current value — see
  // org-slug-cookie-setter.tsx's doc comment for why this is what actually prevents an unbounded
  // client-side refresh loop (setOrgSlugCookieAction's cookies().set() call triggers Next.js's
  // automatic router refresh unconditionally, on every invocation, regardless of whether the
  // value changed).
  const currentOrgSlugCookie = await getOrgSlugFromCookie();

  const content = (
    <OrgSlugProvider orgSlug={orgSlug}>
      {/* Test Acceptance Recovery, Round 2: deferToNestedRoute — on an org-scoped route, the
          nested (app)/o/[orgSlug]/layout.tsx's own instance is always also active and is the sole
          authoritative owner of this cookie there; see org-slug-cookie-setter.tsx's doc comment. */}
      <OrgSlugCookieSetter orgSlug={orgSlug} currentCookieValue={currentOrgSlugCookie} deferToNestedRoute />
      {/* Touchline hoisted to the shell root (ADR-0134 Phase 10) — every route now renders
          inside this scope; PS 1.0's old bare-:root color tokens were removed from
          globals.css since nothing renders outside `.touchline` anymore. */}
      <div className="touchline app-shell flex min-h-screen bg-background">
        <aside className="sticky top-0 z-30 hidden h-screen w-[var(--rail-width)] shrink-0 flex-col medium:flex expanded:hidden">
          <NavigationRail orgSlug={orgSlug} />
        </aside>
        <aside className="sticky top-0 z-30 hidden h-screen w-[216px] shrink-0 flex-col expanded:flex">
          <SidebarNav orgSlug={orgSlug} />
        </aside>
        <div className="flex min-h-screen min-w-0 flex-1 flex-col">
          <header
            className="sticky top-0 z-20 flex items-center border-b border-[var(--border-soft)] bg-[var(--tl-c-canvas-raised)]"
          >
            <div className="min-w-0 flex-1">
              <TopContextBar />
            </div>
            {isTestEnvironment && (
              <div className="shrink-0 pr-1">
                <TestEnvironmentBadge />
              </div>
            )}
            <div className="shrink-0 px-3 py-2">
              <UserNav settingsHref={`/o/${orgSlug}/settings`} />
            </div>
          </header>
          <main className="min-w-0 flex-1 pb-[var(--nav-clearance)]">
            <div className="mx-auto w-full max-w-[96rem] px-4 py-5 sm:px-6">
              {children}
            </div>
          </main>
        </div>
        <MobileNav orgSlug={orgSlug} />
      </div>
    </OrgSlugProvider>
  );

  if (organisationId) {
    // NOTE: runWithTenantOrganisationId sets context for this layout's own
    // queries only. It does NOT propagate to child server components because
    // Next.js App Router renders server components as separate async operations.
    // Child components must call requireActorContext() which sets context via
    // setTenantOrganisationId (enterWith) for the rest of the request.
    return runWithTenantOrganisationId(organisationId, async () => content);
  }

  return content;
}