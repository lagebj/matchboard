import { describe, it, expect } from "vitest";
import { classify, classifyLightweightDeployEligibility } from "../classify.mjs";

describe("classify", () => {
  it("an ordinary unrelated PR is not applicable", () => {
    const result = classify(["src/lib/matches/completed-match-story.ts", "src/app/api/health/route.ts"]);
    expect(result.applicable).toBe(false);
  });

  it("a new UI Lab candidate PR is applicable", () => {
    const result = classify(["src/app/dev/ui-lab/gate-b/b05-post-match-report/page.tsx"]);
    expect(result.applicable).toBe(true);
    expect(result.scenarios).toContain("gate-b/b05-post-match-report");
  });

  it("a shared Touchline component change is applicable", () => {
    const result = classify(["src/components/touchline/pitch/touchline-planning-pitch.tsx"]);
    expect(result.applicable).toBe(true);
  });

  it("a shared match-detail component change is applicable", () => {
    const result = classify(["src/components/matches/match-detail/match-flow-panel.tsx"]);
    expect(result.applicable).toBe(true);
  });

  it("a doc-only PR under docs/ui-lab is not applicable on its own", () => {
    const result = classify(["docs/ui-lab/gate-b-w1-candidates/BLOCKERS.md"]);
    expect(result.applicable).toBe(false);
  });

  it("a candidate_manifest.json change is applicable even though it's under docs/ui-lab", () => {
    const result = classify(["docs/ui-lab/gate-b-w1-candidates/candidate_manifest.json"]);
    expect(result.applicable).toBe(true);
  });

  it("a capture-attestation.json change is applicable", () => {
    const result = classify(["docs/ui-lab/gate-b-w1-candidates/capture-attestation.json"]);
    expect(result.applicable).toBe(true);
  });

  it("the ui-lab-visual-review.mjs script itself is applicable", () => {
    const result = classify(["scripts/ui-lab-visual-review.mjs"]);
    expect(result.applicable).toBe(true);
  });

  it("fails closed when the changed-file inventory is marked incomplete, regardless of the paths given", () => {
    const result = classify(["README.md"], { incomplete: true });
    expect(result.applicable).toBe(true);
    expect(result.reason).toMatch(/incomplete/i);
  });

  it("mixed PR (one relevant file among many unrelated ones) is applicable", () => {
    const result = classify(["src/lib/foo.ts", "src/app/dev/ui-lab/gate-b/b01-planned-ready/fixtures.ts", "README.md"]);
    expect(result.applicable).toBe(true);
  });

  /**
   * Gate G AU-D1a remediation (PR #888): a test-only file nested under a broad
   * APPLICABLE_PREFIXES directory can never change what gets rendered or captured — it is never
   * imported by a production component, a UI Lab candidate page, or the capture script. Matching
   * it anyway made an unrelated test-only PR inherit the whole registry's unresolved approval
   * debt via resolve-approval.mjs's unscopedScenarioIds() fallback (no scenario ever lists a test
   * file as its own componentOwners entry).
   */
  it("a new test file nested under a shared Touchline component directory is NOT applicable on its own", () => {
    const result = classify(["src/components/touchline/player/__tests__/player-position-map-widget.test.tsx"]);
    expect(result.applicable).toBe(false);
  });

  it("a .test.ts file (not under __tests__/) under a UI Lab candidate directory is NOT applicable on its own", () => {
    const result = classify(["src/app/dev/ui-lab/gate-b/b01-planned-ready/page.test.tsx"]);
    expect(result.applicable).toBe(false);
  });

  it("a match-detail component's own __tests__ file is NOT applicable on its own", () => {
    const result = classify(["src/components/matches/match-detail/__tests__/match-identity-card.test.tsx"]);
    expect(result.applicable).toBe(false);
  });

  it("a real production component change under the same directory as a test file remains applicable", () => {
    const result = classify([
      "src/components/touchline/player/player-position-map-widget.tsx",
      "src/components/touchline/player/__tests__/player-position-map-widget.test.tsx",
    ]);
    expect(result.applicable).toBe(true);
  });

  it("a real UI Lab candidate page change remains applicable even alongside its own test file", () => {
    const result = classify([
      "src/app/dev/ui-lab/gate-b/b01-planned-ready/page.tsx",
      "src/app/dev/ui-lab/gate-b/b01-planned-ready/__tests__/page.test.tsx",
    ]);
    expect(result.applicable).toBe(true);
    expect(result.scenarios).toContain("gate-b/b01-planned-ready");
  });

  it("the ui-lab-visual-review.mjs script's own test file is NOT itself applicable (only the real script is)", () => {
    const result = classify(["scripts/visual-authority/__tests__/classify.test.ts"]);
    expect(result.applicable).toBe(false);
  });
});

describe("classifyLightweightDeployEligibility", () => {
  it("a UI-Lab-only change is eligible", () => {
    const result = classifyLightweightDeployEligibility(["src/app/dev/ui-lab/gate-b/b01-planned-ready/page.tsx"]);
    expect(result.eligible).toBe(true);
  });

  it("a Prisma schema change is ineligible", () => {
    const result = classifyLightweightDeployEligibility(["prisma/schema.prisma"]);
    expect(result.eligible).toBe(false);
  });

  it("a migration change is ineligible", () => {
    const result = classifyLightweightDeployEligibility(["prisma/migrations/20261020_add_x/migration.sql"]);
    expect(result.eligible).toBe(false);
  });

  it("an auth-code change is ineligible", () => {
    const result = classifyLightweightDeployEligibility(["src/lib/auth/session.ts"]);
    expect(result.eligible).toBe(false);
  });

  it("a middleware/proxy change is ineligible", () => {
    const result = classifyLightweightDeployEligibility(["src/proxy.ts"]);
    expect(result.eligible).toBe(false);
  });

  it("a workflow-file change is ineligible (CI/CD itself can't self-certify as lightweight)", () => {
    const result = classifyLightweightDeployEligibility([".github/workflows/visual-review-deploy.yml"]);
    expect(result.eligible).toBe(false);
  });

  it("an env/secret-looking path is ineligible", () => {
    const result = classifyLightweightDeployEligibility([".env.production"]);
    expect(result.eligible).toBe(false);
  });
});
