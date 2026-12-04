import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

// Test Acceptance Recovery, Round 3 (2026-12-03, R868-6) — regression coverage for a duplicate,
// self-referential GitHub Actions concurrency declaration: test-acceptance.yml previously declared
// `concurrency: group: test-slot` at BOTH the workflow level (governing every job in every run of
// that file) AND, redundantly, at the job level on its own `acceptance-manual-recovery` job — a
// job asking to additionally acquire a lock the run containing it already holds. Fixed by removing
// the job-level duplicate; the workflow-level declaration already covers every job in the file.
//
// js-yaml is not a direct devDependency of this project (it's only ever present transitively,
// e.g. via eslint) — loaded with a plain `require` rather than a static import, the same pattern
// scripts/seed-test-dataset.ts already uses for other undeclared-but-resolvable packages, so this
// test adds no new dependency declaration of its own.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const yaml = require("js-yaml");

const WORKFLOWS_DIR = path.resolve(__dirname, "../../../.github/workflows");

type Step = { name?: string; id?: string; if?: string; run?: string; uses?: string };
type WorkflowDoc = {
  on?: { workflow_dispatch?: { inputs?: Record<string, { required?: boolean; type?: string; description?: string }> } };
  concurrency?: { group?: string };
  permissions?: Record<string, string>;
  jobs?: Record<string, { concurrency?: { group?: string }; permissions?: Record<string, string>; steps?: Step[] }>;
};

function loadWorkflow(filename: string): WorkflowDoc {
  return yaml.load(readFileSync(path.join(WORKFLOWS_DIR, filename), "utf8")) as WorkflowDoc;
}

function allWorkflowFiles(): string[] {
  return readdirSync(WORKFLOWS_DIR).filter((f) => f.endsWith(".yml") || f.endsWith(".yaml"));
}

describe("GitHub Actions workflow concurrency — no self-duplicate declarations", () => {
  it("no workflow file declares the SAME concurrency group at both the workflow level and a job level within itself", () => {
    const offenders: string[] = [];
    for (const file of allWorkflowFiles()) {
      const doc = loadWorkflow(file);
      const workflowGroup = doc.concurrency?.group;
      if (!workflowGroup || !doc.jobs) continue;
      for (const [jobName, job] of Object.entries(doc.jobs)) {
        if (job.concurrency?.group === workflowGroup) {
          offenders.push(`${file}: job "${jobName}" redeclares workflow-level group "${workflowGroup}"`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it("test-acceptance.yml's acceptance-manual-recovery job has no job-level concurrency declaration of its own (relies solely on the workflow-level group)", () => {
    const doc = loadWorkflow("test-acceptance.yml");
    expect(doc.jobs?.["acceptance-manual-recovery"]?.concurrency).toBeUndefined();
  });

  it("test-acceptance.yml declares exactly one workflow-level concurrency group, test-slot, which every job in the file relies on", () => {
    const doc = loadWorkflow("test-acceptance.yml");
    expect(doc.concurrency?.group).toBe("test-slot");
    expect(doc.jobs?.["acceptance-manual-recovery"]).toBeDefined();
  });

  it("every workflow file that shares the test-slot group remains parseable and internally consistent (sanity check for the group name across files)", () => {
    const sharers: { file: string; level: "workflow" | "job"; name?: string }[] = [];
    for (const file of allWorkflowFiles()) {
      const doc = loadWorkflow(file);
      if (doc.concurrency?.group === "test-slot") sharers.push({ file, level: "workflow" });
      for (const [jobName, job] of Object.entries(doc.jobs ?? {})) {
        if (job.concurrency?.group === "test-slot") sharers.push({ file, level: "job", name: jobName });
      }
    }
    // At minimum, test-acceptance.yml (workflow-level) must be among them — a sanity check that
    // this test is actually finding real declarations, not silently matching nothing.
    expect(sharers.some((s) => s.file === "test-acceptance.yml" && s.level === "workflow")).toBe(true);
    // No file should contribute the SAME group at both levels at once (the general form of the
    // specific regression above, checked again here across every file that uses this group name).
    const byFile = new Map<string, Set<string>>();
    for (const s of sharers) {
      if (!byFile.has(s.file)) byFile.set(s.file, new Set());
      byFile.get(s.file)!.add(s.level);
    }
    for (const [file, levels] of byFile) {
      expect(levels.size, `${file} declares "test-slot" at both levels`).toBe(1);
    }
  });
});

// Test Acceptance Recovery, Round 4 (2026-12-03, R868-7) — regression coverage for the missing
// `issues: write` permission that silently broke every real Test-slot ownership write (deploy.sh
// claims it; the manual-recovery job both reads and clears it), and for the step ordering that
// keeps ACCEPTED_ON_TEST unreachable without a successful (therefore ownership-verified) deploy.
describe("test-acceptance.yml — R868-7 ownership permissions and step ordering", () => {
  const doc = loadWorkflow("test-acceptance.yml");

  it("acceptance-deploy and acceptance-manual-recovery jobs both have issues: write (job-level permissions REPLACE, never merge with, the workflow-level block)", () => {
    for (const jobName of ["acceptance-deploy", "acceptance-manual-recovery"]) {
      const permissions = doc.jobs?.[jobName]?.permissions;
      expect(permissions, `${jobName} has no job-level permissions block at all`).toBeDefined();
      expect(permissions?.issues, `${jobName} is missing issues: write`).toBe("write");
      // Restated, not narrowed — contents/pull-requests were already relied on by this job
      // before this round (checkout; gh pr comment / gh api issue-comment calls).
      expect(permissions?.contents).toBe("read");
      expect(permissions?.["pull-requests"]).toBe("write");
    }
  });

  it("acceptance-deploy's steps gate ACCEPTED_ON_TEST behind a successful deploy and a successful Playwright run, with no always()/failure() override on either", () => {
    const steps = doc.jobs?.["acceptance-deploy"]?.steps ?? [];
    const deployIndex = steps.findIndex((s) => s.id === "deploy");
    const playwrightIndex = steps.findIndex((s) => s.name === "Functional acceptance (Playwright, against the aliased Test slot)");
    const acceptedIndex = steps.findIndex((s) => s.name === "Mark Test-slot acceptance as passed");
    expect(deployIndex).toBeGreaterThanOrEqual(0);
    expect(playwrightIndex).toBeGreaterThan(deployIndex);
    expect(acceptedIndex).toBeGreaterThan(playwrightIndex);
    // Neither step's `if:` opts back into running after an earlier failure — GitHub Actions'
    // default (skip remaining steps once one fails) is what actually enforces the gate.
    for (const step of [steps[playwrightIndex], steps[acceptedIndex]]) {
      expect(step.if ?? "").not.toMatch(/always\(\)|failure\(\)/);
    }
  });
});

// Test Acceptance Recovery, Round 5 (2026-12-03, R868-11) — regression coverage for the
// workflow_dispatch input change: a bare PR number cannot distinguish two separate acceptance
// attempts for the same PR, so manual recovery must require (not merely accept) an exact
// workflow run identity.
describe("test-acceptance.yml — R868-11 manual-recovery attempt identity", () => {
  const doc = loadWorkflow("test-acceptance.yml");
  const inputs = doc.on?.workflow_dispatch?.inputs ?? {};

  it("workflow_dispatch requires workflow_run_id (not merely pr_number) to identify the specific attempt to recover", () => {
    expect(inputs.workflow_run_id).toBeDefined();
    expect(inputs.workflow_run_id?.required).toBe(true);
  });

  it("workflow_dispatch accepts an optional workflow_run_attempt for a manually re-run job", () => {
    expect(inputs.workflow_run_attempt).toBeDefined();
    expect(inputs.workflow_run_attempt?.required).toBe(false);
  });

  it("acceptance-manual-recovery threads the requested attempt identity through to verify-recovery-ownership.sh via WORKFLOW_RUN_ID/WORKFLOW_RUN_ATTEMPT", () => {
    const job = doc.jobs?.["acceptance-manual-recovery"] as unknown as { env?: Record<string, string> };
    expect(job?.env?.WORKFLOW_RUN_ID).toBeDefined();
    expect(job?.env?.WORKFLOW_RUN_ATTEMPT).toBeDefined();
  });

  it("acceptance-manual-recovery handles all four decision outcomes (PROCEED/NO_OP/STALE/UNKNOWN exit codes 0/3/2/1), not just three", () => {
    const steps = doc.jobs?.["acceptance-manual-recovery"]?.steps ?? [];
    const exitCodesHandled = steps.map((s) => s.if).filter(Boolean).join(" ");
    for (const code of ["'0'", "'1'", "'2'", "'3'"]) {
      expect(exitCodesHandled).toContain(code);
    }
  });
});
