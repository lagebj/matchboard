import { createHash } from "node:crypto";
import type {
  E06Fixture,
  E06Group,
  E06GroupAccessEntry,
  E06Member,
  E06Organisation,
  E06RotationPath,
  E06RuleConfig,
  E06Team,
} from "./e06-fixture-types";

/**
 * Gate E W6 (E06) — one shared, coherent fixture family for all four candidates
 * (GATE-E-W6-E06-SETTINGS/RULES-VALID/RULES-EDGE/GROUP-ACCESS), per mission brief §14. One
 * fictional organisation, two groups, three teams, four members, one ruleset, two existing
 * rotation paths, one duplicate-path example, one no-paths variant. See
 * docs/ui-lab/gate-e-w6-candidates/DATA_TRUTH_AND_FIXTURES.md for the full reconciliation table.
 *
 * Fixed reference time — never `Date.now()` anywhere a candidate reads "now".
 */
export const now = new Date("2026-11-30T08:00:00.000Z"); // 09:00 Europe/Oslo (CET)

export const organisation: E06Organisation = {
  id: "org-gate-e-w6-lindvoll",
  name: "Lindvoll IF",
  slug: "lindvoll-if-w6-fixture",
  suspendedAt: null,
};

/** Four org memberships: one OWNER, two COACH (one with group access, one without), one VIEWER. */
export const members: E06Member[] = [
  { membershipId: "mem-w6-owner", role: "OWNER", name: "Kari Haugen", email: "kari.haugen@example.test" },
  { membershipId: "mem-w6-coach-1", role: "COACH", name: "Jonas Berg", email: "jonas.berg@example.test" },
  { membershipId: "mem-w6-coach-2", role: "COACH", name: "Henrik Olsen", email: "henrik.olsen@example.test" },
  { membershipId: "mem-w6-viewer-1", role: "VIEWER", name: "Mette Dahl", email: "mette.dahl@example.test" },
];

export const groups: E06Group[] = [
  { id: "group-w6-u12", slug: "u12-group-w6", name: "U12 Group", type: "AGE_GROUP", cohortYear: 2015, isActive: true },
  { id: "group-w6-u14", slug: "u14-group-w6", name: "U14 Group", type: "AGE_GROUP", cohortYear: 2013, isActive: true },
];

export const teams: E06Team[] = [
  { id: "team-w6-lions", name: "Lindvoll U12 Lions", groupId: "group-w6-u12" },
  { id: "team-w6-wolves", name: "Lindvoll U12 Wolves", groupId: "group-w6-u12" },
  { id: "team-w6-hawks", name: "Lindvoll U14 Hawks", groupId: "group-w6-u14" },
];

/**
 * U12 Group: Jonas (COACH) already has GROUP_COACH access — Henrik (COACH) and Mette (VIEWER)
 * remain available to add (GROUP-ACCESS's primary interactive state).
 * U14 Group: every COACH/VIEWER membership already has access — the "no available new members"
 * edge state (brief §11 "A group with no available new members"), deliberately not the same
 * group as the interactive add-access demonstration.
 */
export const groupAccess: E06GroupAccessEntry[] = [
  { id: "access-w6-1", groupId: "group-w6-u12", membershipId: "mem-w6-coach-1", role: "GROUP_COACH" },
  { id: "access-w6-2", groupId: "group-w6-u14", membershipId: "mem-w6-coach-1", role: "GROUP_COACH" },
  { id: "access-w6-3", groupId: "group-w6-u14", membershipId: "mem-w6-coach-2", role: "GROUP_COACH" },
  { id: "access-w6-4", groupId: "group-w6-u14", membershipId: "mem-w6-viewer-1", role: "GROUP_VIEWER" },
];

/** Canonical defaults (`src/lib/rules/get-rules.ts`'s `defaultRuleConfigData`): 3/3, version
 *  bumped to 4 to represent an organisation that has saved rules a few times already. */
export const rules: E06RuleConfig = {
  id: "rules-w6-1",
  name: "Lindvoll IF ruleset",
  version: 4,
  minDaysBetweenAnyMatches: 3,
  warningThreshold: 3,
  organisationId: organisation.id,
};

/** Invalid/concerning rule variants for RULES-EDGE, each isolated to one field so the UI's
 *  per-field error/warning attribution is exercised independently. */
export const invalidNegativeSpacingRules: E06RuleConfig = { ...rules, id: "rules-w6-edge-a", minDaysBetweenAnyMatches: -1 };
export const invalidNegativeThresholdRules: E06RuleConfig = { ...rules, id: "rules-w6-edge-a2", warningThreshold: -2 };
/** Both fields invalid at once — RULES-EDGE scenario A renders both field-level errors together. */
export const invalidNumericRules: E06RuleConfig = { ...rules, id: "rules-w6-edge-a3", minDaysBetweenAnyMatches: -1, warningThreshold: -2 };
export const warningHighSpacingRules: E06RuleConfig = { ...rules, id: "rules-w6-edge-b", minDaysBetweenAnyMatches: 10 };
export const warningZeroThresholdRules: E06RuleConfig = { ...rules, id: "rules-w6-edge-b2", warningThreshold: 0 };
/** Both warning conditions at once — RULES-EDGE scenario B renders both warnings together. */
export const warningBothRules: E06RuleConfig = { ...rules, id: "rules-w6-edge-b3", minDaysBetweenAnyMatches: 10, warningThreshold: 0 };

export const rotationPaths: E06RotationPath[] = [
  {
    id: "path-w6-1",
    fromTeamId: "team-w6-wolves",
    toTeamId: "team-w6-lions",
    role: "SUPPORT",
    purpose: "Cover Lions matchday squad when short",
    priority: 1,
    minimumCount: 1,
    targetCount: 2,
    maximumCount: 3,
    cooldownRounds: 1,
    active: true,
  },
  {
    id: "path-w6-2",
    fromTeamId: "team-w6-lions",
    toTeamId: "team-w6-hawks",
    role: "DEVELOPMENT",
    purpose: "Develop promising U12 players against U14 Hawks",
    priority: 2,
    minimumCount: null,
    targetCount: 1,
    maximumCount: 2,
    cooldownRounds: null,
    active: true,
  },
];

/** Zero-path variant for RULES-EDGE's empty state (brief §10.D). */
export const emptyRotationPaths: E06RotationPath[] = [];

/**
 * The fixture-hash source — every raw record that materially affects any rendered or
 * validated E06 candidate state, including the edge-state variants. The E05 review found a
 * fingerprint that excluded the source observations feeding a displayed pattern (see
 * docs/ui-lab/gate-e-w5-candidates/REVIEW_RECORD.md, E05-R1) — this hash is deliberately
 * exhaustive to avoid repeating that mistake, and is recomputed independently in
 * `__tests__/e06-fixture-data.test.ts`, never copied back as the expectation.
 */
const rawRecordsForHash = {
  now,
  organisation,
  members,
  groups,
  teams,
  groupAccess,
  rules,
  invalidNegativeSpacingRules,
  invalidNegativeThresholdRules,
  invalidNumericRules,
  warningHighSpacingRules,
  warningZeroThresholdRules,
  warningBothRules,
  rotationPaths,
  emptyRotationPaths,
};

export const fixtureSha256 = createHash("sha256").update(JSON.stringify(rawRecordsForHash)).digest("hex");

export function buildE06Fixture(scenarioId: string): E06Fixture {
  return {
    identity: {
      scenarioId,
      fixtureId: "gate-e-w6-e06-administration",
      fixtureVersion: 1,
      fixtureSha256,
      sourceClass: "SYNTHETIC_LABELED",
      fixedDateTimeUtc: now.toISOString(),
      viewerTimeZone: "Europe/Oslo",
      locale: "nb-NO",
    },
    organisation,
    members,
    groups,
    teams,
    groupAccess,
    rules,
    rotationPaths,
  };
}
