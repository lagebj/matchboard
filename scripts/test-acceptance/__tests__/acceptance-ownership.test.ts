import { describe, it, expect } from "vitest";
import {
  getOwnership,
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
    const ownership = { prNumber: 868, commitSha: "abc123", deploymentUrl: "https://x.vercel.app", workflowRunId: "999", status: "owned", claimedAt: "2026-12-03T00:00:00Z" };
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
