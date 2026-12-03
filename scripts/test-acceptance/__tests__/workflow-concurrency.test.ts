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

type WorkflowDoc = {
  concurrency?: { group?: string };
  jobs?: Record<string, { concurrency?: { group?: string } }>;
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
