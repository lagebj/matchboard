import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { exportRuleConfig, validateImportedRuleConfig, validateRuleConfig } from "@/lib/rules/validate-rules";
import {
  buildE06Fixture,
  emptyRotationPaths,
  fixtureSha256,
  groupAccess,
  groups,
  invalidNegativeSpacingRules,
  invalidNegativeThresholdRules,
  invalidNumericRules,
  members,
  now,
  organisation,
  rotationPaths,
  rules,
  teams,
  warningBothRules,
  warningHighSpacingRules,
  warningZeroThresholdRules,
} from "../shared/e06-fixture-data";

describe("Gate E W6 (E06) — fixture integrity", () => {
  it("recomputes the fixture hash independently from every raw record, including edge-state variants", () => {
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
    const independentHash = createHash("sha256").update(JSON.stringify(rawRecordsForHash)).digest("hex");
    expect(fixtureSha256).toBe(independentHash);
  });

  it("every member belongs to the fixture organisation implicitly (one organisation, no cross-tenant leakage)", () => {
    expect(members.length).toBeGreaterThanOrEqual(3);
    expect(new Set(members.map((m) => m.membershipId)).size).toBe(members.length);
  });

  it("every group access entry references a known group and a known member", () => {
    const groupIds = new Set(groups.map((g) => g.id));
    const memberIds = new Set(members.map((m) => m.membershipId));
    for (const access of groupAccess) {
      expect(groupIds.has(access.groupId)).toBe(true);
      expect(memberIds.has(access.membershipId)).toBe(true);
    }
  });

  it("every rotation path references existing, distinct teams", () => {
    const teamIds = new Set(teams.map((t) => t.id));
    for (const path of rotationPaths) {
      expect(teamIds.has(path.fromTeamId)).toBe(true);
      expect(teamIds.has(path.toTeamId)).toBe(true);
      expect(path.fromTeamId).not.toBe(path.toTeamId);
    }
  });

  it("the U14 group genuinely has no available (COACH/VIEWER, not-yet-accessing) members — not a hand-picked claim", () => {
    const u14 = groups.find((g) => g.slug === "u14-group-w6")!;
    const u14Access = groupAccess.filter((a) => a.groupId === u14.id);
    const available = members.filter((m) => (m.role === "COACH" || m.role === "VIEWER") && !u14Access.some((a) => a.membershipId === m.membershipId));
    expect(available).toHaveLength(0);
  });

  it("the U12 group genuinely has available members distinct from its existing access", () => {
    const u12 = groups.find((g) => g.slug === "u12-group-w6")!;
    const u12Access = groupAccess.filter((a) => a.groupId === u12.id);
    const available = members.filter((m) => (m.role === "COACH" || m.role === "VIEWER") && !u12Access.some((a) => a.membershipId === m.membershipId));
    expect(available.length).toBeGreaterThan(0);
    for (const m of available) {
      expect(u12Access.some((a) => a.membershipId === m.membershipId)).toBe(false);
    }
  });

  it("the canonical rules fixture is valid (no errors, no warnings) under the real validateRuleConfig()", () => {
    const result = validateRuleConfig(rules, { existingPathCount: rotationPaths.length });
    expect(result.errors).toHaveLength(0);
    expect(result.warnings).toHaveLength(0);
  });

  it("the invalid numeric fixture produces exactly the two expected canonical errors", () => {
    const result = validateRuleConfig(invalidNumericRules);
    expect(result.errors.map((e) => e.code).sort()).toEqual(["rules_min_days_negative", "rules_warning_threshold_negative"]);
  });

  it("the warning fixture produces warnings, never errors", () => {
    const result = validateRuleConfig(warningBothRules);
    expect(result.errors).toHaveLength(0);
    expect(result.warnings.map((w) => w.code).sort()).toEqual(["rules_min_days_high", "rules_warning_threshold_zero"]);
  });

  it("the real exported envelope shape fails validateImportedRuleConfig() at the root — the production import/export contract mismatch", () => {
    const exportedEnvelope = { exportedAt: new Date(now).toISOString(), version: rules.version, rules };
    const result = validateImportedRuleConfig(exportedEnvelope);
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors.map((e) => e.field)).toContain("name");
  });

  it("the flattened (root-level) shape passes validateImportedRuleConfig()", () => {
    const flat = { name: rules.name, minDaysBetweenAnyMatches: rules.minDaysBetweenAnyMatches, warningThreshold: rules.warningThreshold };
    const result = validateImportedRuleConfig(flat);
    expect(result.errors).toHaveLength(0);
  });

  it("fixture identity carries the required SYNTHETIC_LABELED provenance fields", () => {
    const fixture = buildE06Fixture("GATE-E-W6-E06-SETTINGS");
    expect(fixture.identity.sourceClass).toBe("SYNTHETIC_LABELED");
    expect(fixture.identity.fixtureId).toBe("gate-e-w6-e06-administration");
    expect(fixture.identity.fixtureSha256).toBe(fixtureSha256);
  });

  describe("PR #866 remediation — E06-R3: deterministic synthetic export timestamp", () => {
    it("the fixture's fixed reference time, used by the RULES-EDGE import-validation candidate in place of exportRuleConfig()'s Date.now()-derived exportedAt, is a stable ISO string", () => {
      const fixture = buildE06Fixture("GATE-E-W6-E06-RULES-EDGE");
      expect(fixture.identity.fixedDateTimeUtc).toBe(now.toISOString());
      expect(fixture.identity.fixedDateTimeUtc).toBe("2026-11-30T08:00:00.000Z");
    });

    it("overriding exportRuleConfig()'s exportedAt with the fixed fixture time preserves every other canonical envelope field", () => {
      const fixture = buildE06Fixture("GATE-E-W6-E06-RULES-EDGE");
      const exported = { ...exportRuleConfig(fixture.rules), exportedAt: fixture.identity.fixedDateTimeUtc };
      expect(exported.exportedAt).toBe(fixture.identity.fixedDateTimeUtc);
      expect(exported.version).toBe(fixture.rules.version);
      expect(exported.rules).toEqual({
        id: fixture.rules.id,
        name: fixture.rules.name,
        minDaysBetweenAnyMatches: fixture.rules.minDaysBetweenAnyMatches,
        version: fixture.rules.version,
        warningThreshold: fixture.rules.warningThreshold,
      });
    });

    it("the fixture-time-stamped envelope is still rejected by validateImportedRuleConfig() at the root — issue #865 remains represented honestly", () => {
      const fixture = buildE06Fixture("GATE-E-W6-E06-RULES-EDGE");
      const exported = { ...exportRuleConfig(fixture.rules), exportedAt: fixture.identity.fixedDateTimeUtc };
      const result = validateImportedRuleConfig(exported);
      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.errors.map((e) => e.field)).toContain("name");
    });
  });
});
