import type { FixtureIdentity } from "@/app/dev/ui-lab/gate-a/shared/fixture-identity";

/**
 * Gate E W6 (E06) fixture shapes. Mirrors production shapes closely enough for
 * `validateRuleConfig()`/`validateImportedRuleConfig()`/`exportRuleConfig()` (real,
 * unmodified, `src/lib/rules/validate-rules.ts`) to run against this fixture data
 * unchanged — see docs/ui-lab/gate-e-w6-candidates/DATA_TRUTH_AND_FIXTURES.md.
 */

export type E06OrgRole = "OWNER" | "ADMIN" | "COACH" | "VIEWER" | "SUPPORT";
export type E06GroupAccessRole = "GROUP_COACH" | "GROUP_VIEWER";

/** Canonical rotation-path roles, reproduced from `src/app/(app)/rules/actions.ts`'s
 *  `VALID_ROLES` (not exported there) — never invent a fourth role here. */
export const E06_ROTATION_PATH_ROLES = ["SUPPORT", "DEVELOPMENT", "BACKFILL"] as const;
export type E06RotationPathRole = typeof E06_ROTATION_PATH_ROLES[number];

export type E06Organisation = {
  id: string;
  name: string;
  slug: string;
  suspendedAt: string | null;
};

export type E06Member = {
  membershipId: string;
  role: E06OrgRole;
  name: string;
  email: string;
};

export type E06Group = {
  id: string;
  slug: string;
  name: string;
  type: "AGE_GROUP" | "GENDER_GROUP" | "COMPETITIVE_GROUP" | "CUSTOM";
  cohortYear: number | null;
  isActive: boolean;
};

export type E06Team = {
  id: string;
  name: string;
  groupId: string;
};

export type E06GroupAccessEntry = {
  id: string;
  groupId: string;
  membershipId: string;
  role: E06GroupAccessRole;
};

/** Field shape matches `MatchboardRuleConfig` (`src/lib/rules/get-rules.ts`) exactly —
 *  reproduced rather than runtime-imported so this fixture file never pulls in
 *  `@/lib/db` through a value import. */
export type E06RuleConfig = {
  id: string;
  name: string;
  version: number;
  minDaysBetweenAnyMatches: number;
  warningThreshold: number;
  organisationId?: string | null;
};

export type E06RotationPath = {
  id: string;
  fromTeamId: string;
  toTeamId: string;
  role: E06RotationPathRole;
  purpose: string;
  priority: number | null;
  minimumCount: number | null;
  targetCount: number | null;
  maximumCount: number | null;
  cooldownRounds: number | null;
  active: boolean;
};

export type E06Fixture = {
  identity: FixtureIdentity;
  organisation: E06Organisation;
  members: E06Member[];
  groups: E06Group[];
  teams: E06Team[];
  groupAccess: E06GroupAccessEntry[];
  rules: E06RuleConfig;
  rotationPaths: E06RotationPath[];
};
