import {
  pageSearchParamsToUrlSearchParams,
  redirectToOrgSlugWithSearchParams,
  type PageSearchParams,
} from "@/lib/auth/redirect-to-org";

// Gate G AU-E7: this shim previously dropped the query string entirely (`redirectToOrgSlug`,
// same as every other un-migrated shim), so `TeamPeriodSelector`'s `router.push("/teams/<id>?
// periodId=...")` from the real Team Detail page silently lost the newly-selected `periodId`
// (and any `tab`, e.g. `tab=patterns`) on every season change -- the org-scoped target rendered
// with the default season/tab instead. Forwarding the query string matches the established
// pattern every `/insights/*` redirect shim already uses.
export default async function TeamDetailRedirect({
  params,
  searchParams,
}: {
  params: Promise<{ teamId: string }>;
  searchParams: Promise<PageSearchParams>;
}) {
  const { teamId } = await params;
  const sp = await searchParams;
  return redirectToOrgSlugWithSearchParams(`/teams/${teamId}`, pageSearchParamsToUrlSearchParams(sp));
}
