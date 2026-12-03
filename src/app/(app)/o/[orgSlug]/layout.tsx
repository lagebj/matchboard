import { OrgSlugProvider } from "@/components/shell/org-slug-context";
import { OrgSlugCookieSetter } from "@/components/shell/org-slug-cookie-setter";
import { getOrgSlugFromCookie } from "@/lib/auth/org-slug-cookie";
import { resolveOrganisationAccess } from "@/lib/organisations/organisation-resolver";
import { runWithTenantOrganisationId } from "@/lib/tenancy/tenant-async-storage";

export default async function OrgLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ orgSlug: string }>;
}>) {
  const { orgSlug } = await params;
  let organisationId: string | undefined;

  try {
    const access = await resolveOrganisationAccess(orgSlug);
    organisationId = access.organisationId;
  } catch {
    // If org resolution fails, continue without tenant context
    // The page will handle auth errors
  }

  // Test Acceptance Recovery, Round 2: read, never assume, the cookie's real current value — see
  // org-slug-cookie-setter.tsx's doc comment for why this is what actually prevents an unbounded
  // client-side refresh loop.
  const currentOrgSlugCookie = await getOrgSlugFromCookie();

  const content = (
    <OrgSlugProvider orgSlug={orgSlug}>
      {/* Always authoritative here — `orgSlug` is this route's own `[orgSlug]` segment, never a
          default/fallback. No `deferToNestedRoute` — see org-slug-cookie-setter.tsx's doc comment. */}
      <OrgSlugCookieSetter orgSlug={orgSlug} currentCookieValue={currentOrgSlugCookie} />
      {children}
    </OrgSlugProvider>
  );

  if (organisationId) {
    // NOTE: runWithTenantOrganisationId sets context for this layout's own
    // queries only. It does NOT propagate to child server components because
    // Next.js App Router renders server components as separate async operations.
    // Child components must call requirePageActorContext() which sets context via
    // setTenantOrganisationId (enterWith) for the rest of the request.
    return runWithTenantOrganisationId(organisationId, async () => content);
  }

  return content;
}