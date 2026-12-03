import { describe, it, expect } from "vitest";
import {
  getOwnership,
  getOwnershipDiagnostic,
  setOwnership,
  clearOwnership,
  parseOwnershipBody,
  renderOwnershipBody,
  EMPTY_OWNERSHIP,
} from "../acceptance-ownership.mjs";

// Test Acceptance Recovery, Round 3 (2026-12-03, R868-5) — mirrors
// scripts/visual-authority/__tests__/test-slot-lease.test.ts's own pattern exactly: a mocked
// GitHub `fetchImpl` passed directly to the dependency-injected ctx, no network or process
// spawning at all.

type FakeIssue = { title: string; body?: string };

function fakeGitHub() {
  const state = { issues: new Map<number, FakeIssue>(), nextNumber: 1 };
  const fetchImpl = async (path: string, init: { method?: string; body?: string; headers?: Record<string, string> } = {}) => {
    const method = init.method ?? "GET";
    if (path.startsWith("/search/issues")) {
      const items = [...state.issues.entries()].map(([number, issue]) => ({ number, title: issue.title }));
      return { ok: true, json: async () => ({ items }) };
    }
    const m = path.match(/^\/repos\/o\/r\/issues\/(\d+)$/);
    if (m) {
      const number = Number(m[1]);
      if (method === "GET") {
        const issue = state.issues.get(number);
        return issue ? { ok: true, json: async () => issue } : { ok: false, status: 404, text: async () => "not found" };
      }
      if (method === "PATCH") {
        const body = JSON.parse(init.body!) as Partial<FakeIssue>;
        const existing = state.issues.get(number) ?? { title: "x" };
        state.issues.set(number, { ...existing, ...body });
        return { ok: true, json: async () => state.issues.get(number) };
      }
    }
    if (path === "/repos/o/r/issues" && method === "POST") {
      const body = JSON.parse(init.body!) as FakeIssue;
      const number = state.nextNumber++;
      state.issues.set(number, body);
      return { ok: true, json: async () => ({ number, ...body }) };
    }
    return { ok: false, status: 404, text: async () => "unhandled" };
  };
  return { fetchImpl, state };
}

describe("parseOwnershipBody / renderOwnershipBody", () => {
  it("round-trips an ownership record through render then parse", () => {
    const ownership = { prNumber: 868, commitSha: "abc123", deploymentUrl: "https://x.vercel.app", workflowRunId: "999", workflowRunAttempt: "1", status: "owned", claimedAt: "2026-12-03T00:00:00Z" };
    expect(parseOwnershipBody(renderOwnershipBody(ownership))).toEqual(ownership);
  });

  it("returns the empty/released record for a body with no JSON block", () => {
    expect(parseOwnershipBody("just some text")).toEqual(EMPTY_OWNERSHIP);
  });

  it("returns the empty/released record for malformed JSON rather than throwing", () => {
    expect(parseOwnershipBody("```json\n{not valid json\n```")).toEqual(EMPTY_OWNERSHIP);
  });

  it("returns the empty/released record for undefined/null body", () => {
    expect(parseOwnershipBody(undefined)).toEqual(EMPTY_OWNERSHIP);
    expect(parseOwnershipBody(null)).toEqual(EMPTY_OWNERSHIP);
  });
});

describe("getOwnership / setOwnership / clearOwnership (mocked GitHub)", () => {
  it("returns the empty/released record when no ownership issue exists yet", async () => {
    const { fetchImpl } = fakeGitHub();
    expect(await getOwnership({ owner: "o", repo: "r", fetchImpl })).toEqual(EMPTY_OWNERSHIP);
  });

  it("creates the ownership issue on first set, then reads it back correctly", async () => {
    const { fetchImpl } = fakeGitHub();
    const ownership = { ...EMPTY_OWNERSHIP, prNumber: 868, commitSha: "abc123", status: "owned" };
    await setOwnership({ owner: "o", repo: "r", fetchImpl }, ownership);
    expect(await getOwnership({ owner: "o", repo: "r", fetchImpl })).toEqual(ownership);
  });

  it("updates the existing ownership issue on a second set, rather than creating a duplicate", async () => {
    const { fetchImpl, state } = fakeGitHub();
    await setOwnership({ owner: "o", repo: "r", fetchImpl }, { ...EMPTY_OWNERSHIP, prNumber: 1, status: "owned" });
    await setOwnership({ owner: "o", repo: "r", fetchImpl }, { ...EMPTY_OWNERSHIP, prNumber: 2, status: "owned" });
    expect(state.issues.size).toBe(1);
    const ownership = await getOwnership({ owner: "o", repo: "r", fetchImpl });
    expect(ownership.prNumber).toBe(2);
  });

  it("clearOwnership resets to the empty/released record", async () => {
    const { fetchImpl } = fakeGitHub();
    await setOwnership({ owner: "o", repo: "r", fetchImpl }, { ...EMPTY_OWNERSHIP, prNumber: 868, status: "owned" });
    await clearOwnership({ owner: "o", repo: "r", fetchImpl });
    expect(await getOwnership({ owner: "o", repo: "r", fetchImpl })).toEqual(EMPTY_OWNERSHIP);
  });

  it("a newer PR's claim correctly supersedes an older PR's claim (the real deploy.sh -> deploy.sh sequence across two PRs)", async () => {
    const { fetchImpl } = fakeGitHub();
    const ctx = { owner: "o", repo: "r", fetchImpl };
    await setOwnership(ctx, { ...EMPTY_OWNERSHIP, prNumber: 868, commitSha: "old-sha", status: "owned" });
    await clearOwnership(ctx); // simulates PR 868's own restore-baseline-alias.sh on failure/close
    await setOwnership(ctx, { ...EMPTY_OWNERSHIP, prNumber: 900, commitSha: "new-sha", status: "owned" });
    const ownership = await getOwnership(ctx);
    expect(ownership.prNumber).toBe(900);
    expect(ownership.commitSha).toBe("new-sha");
  });
});

// Test Acceptance Recovery, Round 4 (2026-12-03, R868-8) — getOwnershipDiagnostic distinguishes
// WHY a trustworthy record couldn't be read, rather than collapsing every failure into the same
// released-looking shape getOwnership (above) intentionally still does, for its own simpler
// write-then-read-back use case in deploy.sh.
function fakeGitHubWithSearchFailure(status: number) {
  const fetchImpl = async (path: string) => {
    if (path.startsWith("/search/issues")) {
      return { ok: false, status, text: async () => "simulated failure" };
    }
    return { ok: false, status: 404, text: async () => "unhandled" };
  };
  return { fetchImpl };
}

function fakeGitHubWithIssueReadFailure(status: number) {
  const fetchImpl = async (path: string) => {
    if (path.startsWith("/search/issues")) {
      return { ok: true, json: async () => ({ items: [{ number: 1, title: "Test Acceptance: shared Test-slot ownership record (automated — do not close)" }] }) };
    }
    if (path === "/repos/o/r/issues/1") {
      return { ok: false, status, text: async () => "simulated failure" };
    }
    return { ok: false, status: 404, text: async () => "unhandled" };
  };
  return { fetchImpl };
}

function fakeGitHubWithMalformedIssue() {
  const fetchImpl = async (path: string) => {
    if (path.startsWith("/search/issues")) {
      return { ok: true, json: async () => ({ items: [{ number: 1, title: "Test Acceptance: shared Test-slot ownership record (automated — do not close)" }] }) };
    }
    if (path === "/repos/o/r/issues/1") {
      return { ok: true, json: async () => ({ number: 1, body: "no fenced json block here at all" }) };
    }
    return { ok: false, status: 404, text: async () => "unhandled" };
  };
  return { fetchImpl };
}

describe("getOwnershipDiagnostic (mocked GitHub) — R868-8 failure-mode distinction", () => {
  it("returns not_found when no ownership issue exists yet (distinct from a genuinely released record)", async () => {
    const { fetchImpl } = fakeGitHub();
    expect(await getOwnershipDiagnostic({ owner: "o", repo: "r", fetchImpl })).toEqual({ outcome: "not_found" });
  });

  it("returns found + the real ownership record when one exists", async () => {
    const { fetchImpl } = fakeGitHub();
    const ownership = { ...EMPTY_OWNERSHIP, prNumber: 868, commitSha: "abc123", status: "owned" };
    await setOwnership({ owner: "o", repo: "r", fetchImpl }, ownership);
    expect(await getOwnershipDiagnostic({ owner: "o", repo: "r", fetchImpl })).toEqual({ outcome: "found", ownership });
  });

  it("returns api_denied when the search API returns 403", async () => {
    const { fetchImpl } = fakeGitHubWithSearchFailure(403);
    expect(await getOwnershipDiagnostic({ owner: "o", repo: "r", fetchImpl })).toEqual({ outcome: "api_denied" });
  });

  it("returns api_denied when the search API returns 401", async () => {
    const { fetchImpl } = fakeGitHubWithSearchFailure(401);
    expect(await getOwnershipDiagnostic({ owner: "o", repo: "r", fetchImpl })).toEqual({ outcome: "api_denied" });
  });

  it("returns api_unavailable when the search API returns a transient 500", async () => {
    const { fetchImpl } = fakeGitHubWithSearchFailure(500);
    expect(await getOwnershipDiagnostic({ owner: "o", repo: "r", fetchImpl })).toEqual({ outcome: "api_unavailable" });
  });

  it("returns api_unavailable when the issue itself can't be read even though search found it (404 on the issue GET)", async () => {
    const { fetchImpl } = fakeGitHubWithIssueReadFailure(404);
    expect(await getOwnershipDiagnostic({ owner: "o", repo: "r", fetchImpl })).toEqual({ outcome: "api_unavailable" });
  });

  it("returns api_denied when the issue itself can't be read due to a permission error (403 on the issue GET)", async () => {
    const { fetchImpl } = fakeGitHubWithIssueReadFailure(403);
    expect(await getOwnershipDiagnostic({ owner: "o", repo: "r", fetchImpl })).toEqual({ outcome: "api_denied" });
  });

  it("returns malformed when the issue body has no fenced JSON block at all", async () => {
    const { fetchImpl } = fakeGitHubWithMalformedIssue();
    expect(await getOwnershipDiagnostic({ owner: "o", repo: "r", fetchImpl })).toEqual({ outcome: "malformed" });
  });

  it("getOwnership (the simpler read) still safely collapses an API failure to the empty/released shape — never spuriously matches a real expected record in deploy.sh's own read-back comparison", async () => {
    const { fetchImpl } = fakeGitHubWithSearchFailure(500);
    expect(await getOwnership({ owner: "o", repo: "r", fetchImpl })).toEqual(EMPTY_OWNERSHIP);
  });

  it("setOwnership no longer creates a DUPLICATE issue when the search API transiently fails — it now throws instead of silently treating the failure as 'never created' (a real latent bug this round fixed incidentally)", async () => {
    const { fetchImpl } = fakeGitHubWithSearchFailure(500);
    await expect(setOwnership({ owner: "o", repo: "r", fetchImpl }, { ...EMPTY_OWNERSHIP, prNumber: 868 })).rejects.toThrow();
  });
});
