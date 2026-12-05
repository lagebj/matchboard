/**
 * Ensure canonical test-persona organisation memberships (idempotent, additive only)
 *
 * Confirmed failure (2026-12-04/05, PR #867/#868 investigation): `coach-multi-ab`'s two
 * documented memberships (COACH in both `test-club-a` and `test-club-b` — see
 * `scripts/seed-test-dataset.ts`'s own comment, added in an earlier PR #868 round, R868-4) were
 * missing from BOTH the shared `test` Neon parent branch and a long-lived PR acceptance branch
 * (`pr-867`), even though the `User` and `Organisation` rows existed. Root-caused via direct
 * source tracing, not assumption: `/api/auth/test-agent` (the Playwright auth provider) only
 * ever `db.user.upsert()`s the `User` row — it never touches `OrganisationMembership` at all —
 * so a persona's authentication session can succeed while the application's own, correct
 * authorization check (`getOrgSlugForUser()` / `resolveOrganisationAccess()`, both querying
 * `OrganisationMembership` directly) finds zero eligible memberships and redirects to
 * `/organisations`, exactly matching the observed Playwright evidence
 * (e2e/org-slug-cookie-tabs.spec.ts). This was never caught earlier because `pr-867`'s own
 * isolated Neon branch was created (2026-12-03) before this persona's membership rows were ever
 * added to the canonical seed script, and a Neon branch is a point-in-time fork — it does not
 * retroactively pick up later changes to its parent, and `deploy.sh` reuses an existing branch
 * rather than recreating it on every push.
 *
 * This script is deliberately NARROW and ADDITIVE — it is not a replacement for
 * `seed-test-dataset.ts`'s own full canonical dataset, and it never deletes or modifies anything:
 *   - It requires the `User` row and both `Organisation` rows to already exist, and fails loudly
 *     (non-zero exit, clear message) if either is missing — a missing user or organisation means
 *     the canonical seed was never run at all, which is a different, more fundamental problem
 *     this script does not attempt to paper over.
 *   - It checks whether each documented `OrganisationMembership` already exists and creates
 *     ONLY the ones that are missing, with the exact role the canonical seed script documents.
 *   - Running it twice in a row is a no-op the second time.
 *
 * Invoked by `deploy.sh` immediately after `prisma migrate deploy`, for EVERY acceptance deploy
 * (both a freshly created PR branch and a reused one) — this makes the canonical persona contract
 * self-healing for every future PR, with no manual/undocumented step ever required again, rather
 * than being a one-off fix for this single incident.
 *
 * Usage:
 *   MATCHBOARD_ENV=test DIRECT_URL=<connection-string> npx tsx scripts/test-acceptance/ensure-canonical-personas.ts
 */

import "dotenv/config";

// Mirrors scripts/seed-test-dataset.ts's own canonical contract for this one persona — kept as a
// small, explicit list (not re-derived from the seed script) so this repair script has no
// dependency on that script's own internal structure, and so it is immediately obvious, reading
// this file alone, exactly what it guarantees.
const REQUIRED_MEMBERSHIPS: ReadonlyArray<{ email: string; orgSlug: string; role: "COACH" }> = [
  { email: "coach-multi-ab@test-agent.matchboard.football", orgSlug: "test-club-a", role: "COACH" },
  { email: "coach-multi-ab@test-agent.matchboard.football", orgSlug: "test-club-b", role: "COACH" },
];

function createAdapter(url: string) {
  // Same max: 1 pooling rationale as seed-test-dataset.ts's own createAdapter — a single shared
  // session avoids the documented Neon serverless-driver read-your-own-write visibility race.
  const { PrismaPg } = require("@prisma/adapter-pg");
  const { Pool } = require("pg");
  const pool = new Pool({ connectionString: url, max: 1 });
  return new PrismaPg(pool);
}

async function main() {
  const env = process.env.MATCHBOARD_ENV;
  if (env !== "test") {
    console.error(`Refusing to run: MATCHBOARD_ENV is "${env}", not "test". This script must only run against a test database.`);
    process.exit(1);
  }

  const connectionString = process.env.DIRECT_URL || process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;
  if (!connectionString) {
    console.error("DIRECT_URL (or TEST_DATABASE_URL / DATABASE_URL) must be set.");
    process.exit(1);
  }

  const adapter = createAdapter(connectionString);
  const { PrismaClient } = require("../../src/generated/prisma/client");
  const db = new PrismaClient({ adapter, log: ["warn", "error"] });

  console.log("Ensuring canonical test-persona organisation memberships (additive, idempotent)...");

  let created = 0;
  let alreadyPresent = 0;

  try {
    for (const required of REQUIRED_MEMBERSHIPS) {
      const user = await db.user.findUnique({ where: { email: required.email } });
      if (!user) {
        console.error(
          `ensure-canonical-personas.ts: required persona "${required.email}" does not exist in this database at all. ` +
            "This script only repairs missing MEMBERSHIPS for an already-seeded persona — the canonical seed " +
            "(scripts/seed-test-dataset.ts) must be run first. Refusing to create a user from scratch here.",
        );
        process.exitCode = 1;
        continue;
      }

      const organisation = await db.organisation.findUnique({ where: { slug: required.orgSlug } });
      if (!organisation) {
        console.error(
          `ensure-canonical-personas.ts: required organisation "${required.orgSlug}" does not exist in this database at all. ` +
            "This script only repairs missing MEMBERSHIPS between already-seeded users and organisations — the canonical " +
            "seed (scripts/seed-test-dataset.ts) must be run first. Refusing to create an organisation from scratch here.",
        );
        process.exitCode = 1;
        continue;
      }

      const existing = await db.organisationMembership.findFirst({
        where: { userId: user.id, organisationId: organisation.id },
      });

      if (existing) {
        console.log(`  ${required.email} -> ${required.orgSlug}: membership already present (${existing.role}). No change.`);
        alreadyPresent += 1;
        continue;
      }

      await db.organisationMembership.create({
        data: { userId: user.id, organisationId: organisation.id, role: required.role },
      });
      console.log(`  ${required.email} -> ${required.orgSlug}: created missing ${required.role} membership.`);
      created += 1;
    }

    console.log(`Done. ${created} membership(s) created, ${alreadyPresent} already present.`);
  } finally {
    await db.$disconnect();
  }
}

main().catch((err) => {
  console.error("ensure-canonical-personas.ts failed:", err);
  process.exit(1);
});
