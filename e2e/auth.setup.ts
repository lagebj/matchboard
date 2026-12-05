import { test as setup, type APIRequestContext } from "@playwright/test";

// Drives the real Auth.js Credentials callback flow for the test-agent provider (ADR-0066,
// ADR-0069). POST /api/auth/test-agent upserts a user but does not establish a session — a real
// session requires this CSRF + credentials-callback exchange.
//
// Three personas from the canonical seed dataset (scripts/seed-test-dataset.ts) are authenticated
// here, producing three separate storageState files:
// - coach-all-a: full mutation access to Org A's two groups (A1, A2) — the representative
//   default persona for smoke/accessibility/mutation-flow coverage.
// - viewer-a: read-only VIEWER role in Org A only — used by e2e/authz-failure.spec.ts to assert
//   real denial of both a role-restricted mutation and cross-organisation access (ADR-0078).
// - coach-a1: GROUP_COACH on group A1 only (not A2) — a second, distinct real login that still
//   shares group A1 with coach-all-a. Used by e2e/follow-live.spec.ts as the "second coach
//   following along" persona in a genuine two-actor scenario (reporter + follower), opened via
//   a manual browser.newContext({ storageState }) rather than a dedicated Playwright project,
//   since both personas are needed within the same test.
// - coach-multi-ab: COACH role in BOTH Organisation A and Organisation B (Test Acceptance
//   Recovery, Round 3, R868-4) — every other persona above has access to exactly one
//   organisation, so none can exercise a real cross-organisation, same-cookie-jar scenario. Used
//   by e2e/org-slug-cookie-tabs.spec.ts, whose whole point is two tabs of ONE session genuinely
//   contending over the one shared x-matchboard-org-slug cookie across two different, equally
//   legitimate organisations.

const NAMESPACE = process.env.TEST_AGENT_AUTH_NAMESPACE ?? "test-agent.matchboard.football";
// Auth.js's callback route is /api/auth/callback/<provider id>, not the generic "credentials" —
// src/auth.ts registers this provider with id: "test-agent" (confirmed via GET /api/auth/providers).
const CALLBACK_PATH = "/api/auth/callback/test-agent";

async function authenticateAndSaveState(
  request: APIRequestContext,
  email: string,
  storageStatePath: string,
): Promise<void> {
  const secret = process.env.TEST_AGENT_AUTH_SECRET;
  if (!secret) {
    throw new Error(
      "e2e/auth.setup.ts: TEST_AGENT_AUTH_SECRET is not set. This must match the deployed Test " +
        "environment's TEST_AGENT_AUTH_SECRET — see docs/development/browser-acceptance-testing.md.",
    );
  }

  const csrfResponse = await request.get("/api/auth/csrf");
  if (!csrfResponse.ok()) {
    throw new Error(
      `e2e/auth.setup.ts: GET /api/auth/csrf failed (${csrfResponse.status()}) — is the target ` +
        "environment reachable and running Auth.js?",
    );
  }
  const { csrfToken } = (await csrfResponse.json()) as { csrfToken: string };

  await request.post(CALLBACK_PATH, {
    form: { email, secret, csrfToken },
    // Auth.js issues a redirect on both success and failure; a non-2xx/3xx here would indicate
    // the endpoint itself is broken, not just a credential rejection, so let Playwright surface it.
  });

  const sessionResponse = await request.get("/api/auth/session");
  const session = (await sessionResponse.json()) as { user?: { email?: string } } | null;

  if (!session?.user?.email) {
    throw new Error(
      `e2e/auth.setup.ts: sign-in did not produce a session for ${email}. Most likely cause: ` +
        "TEST_AGENT_AUTH_SECRET doesn't match the target environment's secret, or " +
        "TEST_AGENT_AUTH_ENABLED is not set there. Refusing to save an unauthenticated storage state.",
    );
  }

  await request.storageState({ path: storageStatePath });
}

// Confirmed failure (2026-12-04/05, PR #867/#868 investigation) — a successful sign-in here only
// proves `/api/auth/test-agent` upserted a `User` row and Auth.js issued a session; it proves
// nothing about organisation membership, since that endpoint never touches
// `OrganisationMembership` at all. A persona whose membership rows are missing from the deployed
// Test database's isolated branch (confirmed root cause of a real incident: a long-lived,
// reused PR branch predated this persona's own membership rows being added to the canonical
// seed) still authenticates successfully here, then fails much later and much less clearly —
// four separate org-slug-cookie-tabs.spec.ts tests each timing out on a redirect to
// `/organisations`, with no indication *why* the authenticated user ended up there.
//
// This checks the real, deployed application's own authorization state directly — the actual
// `/organisations` page this persona would see, server-rendered with its real
// `OrganisationMembership` query — never the user's email address, and never a mock. A missing
// membership fails fast, here, with an unambiguous message, instead of as a confusing pile of
// browser-test timeouts in a completely different spec file.
async function verifyOrganisationAccess(request: APIRequestContext, orgNames: readonly string[]): Promise<void> {
  const response = await request.get("/organisations");
  if (!response.ok()) {
    throw new Error(`e2e/auth.setup.ts: GET /organisations returned ${response.status()} while verifying organisation access.`);
  }
  const html = await response.text();
  const missing = orgNames.filter((name) => !html.includes(name));
  if (missing.length > 0) {
    throw new Error(
      `Test prerequisite failed: this persona lacks membership in: ${missing.join(", ")}. ` +
        "The deployed Test database's isolated branch is missing one or more canonical " +
        "OrganisationMembership rows for this persona — see ensure-canonical-personas.ts " +
        "(scripts/test-acceptance/) for the repair this acceptance deploy is supposed to have " +
        "already applied.",
    );
  }
}

setup("authenticate as coach-all-a", async ({ request }) => {
  await authenticateAndSaveState(request, `coach-all-a@${NAMESPACE}`, "e2e/.auth/coach.json");
});

setup("authenticate as viewer-a", async ({ request }) => {
  await authenticateAndSaveState(request, `viewer-a@${NAMESPACE}`, "e2e/.auth/viewer.json");
});

setup("authenticate as coach-a1", async ({ request }) => {
  await authenticateAndSaveState(request, `coach-a1@${NAMESPACE}`, "e2e/.auth/coach-a1.json");
});

setup("authenticate as coach-multi-ab", async ({ request }) => {
  await authenticateAndSaveState(request, `coach-multi-ab@${NAMESPACE}`, "e2e/.auth/coach-multi-ab.json");
  // Required by this persona's whole purpose (see the setup block comment above this file's
  // namespace constant) — e2e/org-slug-cookie-tabs.spec.ts has no meaning at all for a
  // single-organisation user.
  await verifyOrganisationAccess(request, ["Matchboard Test Club", "Other Test Club"]);
});
