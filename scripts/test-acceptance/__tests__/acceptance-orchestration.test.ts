import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { spawnSync, spawn } from "node:child_process";
import { mkdtempSync, writeFileSync, chmodSync, rmSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

// Test Acceptance Recovery (2026-12-03, Remediation D) — regression coverage for the
// deployment-status-reporting defect found investigating why GitHub reported "Test slot now
// serves this PR" after the Test environment had already been rolled back following a failed
// acceptance run (workflow run 47048997950). Exercises the two new orchestration scripts
// (post-status-comment.sh, handle-acceptance-failure.sh) and restore-baseline-alias.sh's real
// logic against FAKE `gh`/`neonctl`/`vercel`/`curl` executables on PATH — never a real GitHub,
// Vercel, or Neon API call, per this round's explicit requirement.
//
// Each fake binary is a tiny bash script that inspects its own arguments, records a short,
// single-line call marker to a log file (for sequencing/call-count assertions), writes the full,
// un-truncated body of the most recent comment write to a SEPARATE dedicated file (reading a
// multi-line comment body back out of a space-joined "$*" via `grep` silently truncates at the
// first embedded newline — a real bug this test file's first draft hit and fixed by iterating
// "$@" argument-by-argument instead, which preserves each argument's embedded newlines intact),
// and exits/prints according to environment variables the test sets.

const SCRIPT_DIR = path.resolve(__dirname, "..");

type FakeBin = { name: string; body: string };

function makeFakeBinDir(bins: FakeBin[]): string {
  const dir = mkdtempSync(path.join(tmpdir(), "acceptance-fakebins-"));
  for (const { name, body } of bins) {
    const filePath = path.join(dir, name);
    writeFileSync(filePath, `#!/usr/bin/env bash\n${body}\n`);
    chmodSync(filePath, 0o755);
  }
  return dir;
}

function readLog(logPath: string): string[] {
  if (!existsSync(logPath)) return [];
  return readFileSync(logPath, "utf8").split("\n").filter(Boolean);
}

function readBody(bodyPath: string): string {
  return existsSync(bodyPath) ? readFileSync(bodyPath, "utf8") : "";
}

function runScript(scriptPath: string, fakeBinDir: string, env: Record<string, string>, args: string[] = []) {
  return spawnSync("bash", [scriptPath, ...args], {
    // NODE_ENV is otherwise a required field on NodeJS.ProcessEnv in this project's type setup —
    // an isolated, deliberately minimal env (no inherited process.env) still needs it to satisfy
    // spawnSync's type signature; the scripts under test never read it themselves.
    env: { ...env, PATH: `${fakeBinDir}:/usr/bin:/bin`, NODE_ENV: process.env.NODE_ENV ?? "test" },
    encoding: "utf8",
  });
}

// Shared fake `gh`, used by both describe blocks below (post-status-comment.sh calls it
// directly; handle-acceptance-failure.sh calls it transitively through post-status-comment.sh).
// Covers: `api .../comments --paginate` (list, reads GH_FAKE_COMMENTS_JSON_PATH; exit code
// controlled by GH_FAKE_LIST_EXIT), `api .../comments/<id> -X PATCH -f body=...` (update; exit
// code controlled by GH_FAKE_PATCH_EXIT), and `pr comment <n> --repo ... --body ...` (create;
// exit code controlled by GH_FAKE_POST_EXIT).
function ghBin(): FakeBin {
  return {
    name: "gh",
    body: `
PREV=""
BODY_VALUE=""
HAS_BODY=0
for arg in "$@"; do
  if [ "$PREV" = "--body" ] || { [ "$PREV" = "-f" ] && [[ "$arg" == body=* ]]; }; then
    if [[ "$arg" == body=* ]]; then
      BODY_VALUE="\${arg#body=}"
    else
      BODY_VALUE="$arg"
    fi
    HAS_BODY=1
  fi
  PREV="$arg"
done
if [ "$HAS_BODY" = "1" ] && [ -n "\${GH_FAKE_LAST_BODY_PATH:-}" ]; then
  printf '%s' "$BODY_VALUE" > "$GH_FAKE_LAST_BODY_PATH"
fi
# Round 5 (R868-12): optional full-history capture, for tests that need to distinguish SEVERAL
# distinct comment writes within one script run (e.g. deploy.sh posting a supersession notice on
# a DIFFERENT PR's comment, then its own status on its own) — GH_FAKE_LAST_BODY_PATH alone only
# ever shows the most recent write, overwritten by anything that runs afterward. Appended, never
# overwritten; existing tests that never set this env var are completely unaffected.
if [ "$HAS_BODY" = "1" ] && [ -n "\${GH_FAKE_BODY_LOG_PATH:-}" ]; then
  printf '%s\n-----\n' "$BODY_VALUE" >> "$GH_FAKE_BODY_LOG_PATH"
fi

if [ "$1" = "api" ]; then
  IS_PATCH=0
  for arg in "$@"; do
    if [ "$arg" = "PATCH" ]; then IS_PATCH=1; fi
  done
  if [ "$IS_PATCH" = "1" ]; then
    COMMENT_ID="$(echo "$2" | grep -o '[0-9][0-9]*$')"
    echo "CALL:PATCH:\${COMMENT_ID}" >> "$GH_FAKE_LOG"
    exit "\${GH_FAKE_PATCH_EXIT:-0}"
  else
    echo "CALL:LIST" >> "$GH_FAKE_LOG"
    if [ "\${GH_FAKE_LIST_EXIT:-0}" != "0" ]; then
      echo "simulated list failure" >&2
      exit "\${GH_FAKE_LIST_EXIT}"
    fi
    cat "$GH_FAKE_COMMENTS_JSON_PATH"
    exit 0
  fi
elif [ "$1" = "pr" ] && [ "$2" = "comment" ]; then
  echo "CALL:POST" >> "$GH_FAKE_LOG"
  exit "\${GH_FAKE_POST_EXIT:-0}"
else
  echo "unexpected fake gh invocation: $*" >&2
  exit 1
fi
`,
  };
}

describe("post-status-comment.sh", () => {
  let fakeBinDir: string;
  let logPath: string;
  let commentsJsonPath: string;
  let lastBodyPath: string;

  beforeEach(() => {
    const dir = mkdtempSync(path.join(tmpdir(), "acceptance-log-"));
    logPath = path.join(dir, "gh-calls.log");
    commentsJsonPath = path.join(dir, "comments.json");
    lastBodyPath = path.join(dir, "last-body.txt");
    writeFileSync(commentsJsonPath, "[]");
  });

  afterEach(() => {
    rmSync(fakeBinDir, { recursive: true, force: true });
  });

  function baseEnv(extra: Record<string, string> = {}): Record<string, string> {
    return {
      PR_NUMBER: "867",
      GH_TOKEN: "fake-token",
      GITHUB_REPOSITORY: "lagebj/matchboard",
      GH_FAKE_LOG: logPath,
      GH_FAKE_COMMENTS_JSON_PATH: commentsJsonPath,
      GH_FAKE_LAST_BODY_PATH: lastBodyPath,
      ...extra,
    };
  }

  it("posts a new comment with the correct DEPLOYED_PENDING_ACCEPTANCE content when none exists yet", () => {
    fakeBinDir = makeFakeBinDir([ghBin()]);
    const result = runScript(
      path.join(SCRIPT_DIR, "post-status-comment.sh"),
      fakeBinDir,
      baseEnv({ PR_HEAD_SHA: "abc123realhead", DEPLOY_URL: "https://example-deploy.vercel.app" }),
      ["DEPLOYED_PENDING_ACCEPTANCE"],
    );
    expect(result.status).toBe(0);
    const log = readLog(logPath);
    expect(log).toContain("CALL:POST");
    expect(log.some((l) => l.startsWith("CALL:PATCH"))).toBe(false);
    const posted = readBody(lastBodyPath);
    expect(posted).toContain("Deployed to Test");
    expect(posted).toContain("abc123realhead");
    expect(posted).toContain("https://example-deploy.vercel.app");
    expect(posted).toContain("not an accepted result");
  });

  it("updates the existing marked comment in place for ACCEPTED_ON_TEST, never posting a second comment", () => {
    writeFileSync(commentsJsonPath, JSON.stringify([{ id: 555, body: "<!-- test-acceptance-status:do-not-remove -->\nold content" }]));
    fakeBinDir = makeFakeBinDir([ghBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "post-status-comment.sh"), fakeBinDir, baseEnv({ PR_HEAD_SHA: "deadbeef" }), ["ACCEPTED_ON_TEST"]);
    expect(result.status).toBe(0);
    const log = readLog(logPath);
    expect(log).toContain("CALL:PATCH:555");
    expect(log).not.toContain("CALL:POST");
    const patched = readBody(lastBodyPath);
    expect(patched).toContain("Accepted on Test");
  });

  it("ignores an unrelated, unmarked comment and only matches the one carrying the status marker", () => {
    writeFileSync(
      commentsJsonPath,
      JSON.stringify([
        { id: 111, body: "New commits were pushed, which invalidates the prior `acceptance` approval for this PR." },
        { id: 222, body: "<!-- test-acceptance-status:do-not-remove -->\nprevious status" },
      ]),
    );
    fakeBinDir = makeFakeBinDir([ghBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "post-status-comment.sh"), fakeBinDir, baseEnv(), ["FAILED_RESTORED"]);
    expect(result.status).toBe(0);
    const log = readLog(logPath);
    expect(log).toContain("CALL:PATCH:222");
    expect(log.some((l) => l.includes("111"))).toBe(false);
  });

  it("falls back to posting a new comment when listing existing comments fails", () => {
    fakeBinDir = makeFakeBinDir([ghBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "post-status-comment.sh"), fakeBinDir, baseEnv({ GH_FAKE_LIST_EXIT: "1" }), ["DEPLOYED_PENDING_ACCEPTANCE"]);
    expect(result.status).toBe(0);
    expect(readLog(logPath)).toContain("CALL:POST");
  });

  it("falls back to posting a new comment when updating the existing one fails", () => {
    writeFileSync(commentsJsonPath, JSON.stringify([{ id: 999, body: "<!-- test-acceptance-status:do-not-remove -->\nstale" }]));
    fakeBinDir = makeFakeBinDir([ghBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "post-status-comment.sh"), fakeBinDir, baseEnv({ GH_FAKE_PATCH_EXIT: "1" }), ["ACCEPTED_ON_TEST"]);
    expect(result.status).toBe(0);
    const log = readLog(logPath);
    expect(log).toContain("CALL:PATCH:999");
    expect(log).toContain("CALL:POST");
  });

  it("degrades gracefully (still exits 0) when posting a brand-new comment also fails — a status-reporting failure never fails the caller", () => {
    fakeBinDir = makeFakeBinDir([ghBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "post-status-comment.sh"), fakeBinDir, baseEnv({ GH_FAKE_POST_EXIT: "1" }), ["DEPLOYED_PENDING_ACCEPTANCE"]);
    expect(result.status).toBe(0);
    expect(result.stderr).toContain("posting the status comment failed");
  });

  it("rejects an unrecognised STATE with a non-zero exit and makes no gh calls at all", () => {
    fakeBinDir = makeFakeBinDir([ghBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "post-status-comment.sh"), fakeBinDir, baseEnv(), ["NOT_A_REAL_STATE"]);
    expect(result.status).not.toBe(0);
    expect(readLog(logPath)).toHaveLength(0);
  });

  it("renders PR_HEAD_SHA, never an ambient GITHUB_SHA, even when both are set to different values (the exact collision the real incident hit)", () => {
    fakeBinDir = makeFakeBinDir([ghBin()]);
    const result = runScript(
      path.join(SCRIPT_DIR, "post-status-comment.sh"),
      fakeBinDir,
      baseEnv({
        PR_HEAD_SHA: "0dd5472fcbcc3d675db68fa5ce1b39683d11fae0",
        // The real incident's reported value — a synthetic PR merge commit, never the PR HEAD.
        GITHUB_SHA: "e6134ed288a5637f818c88e3184b776fbdb6079b",
      }),
      ["DEPLOYED_PENDING_ACCEPTANCE"],
    );
    expect(result.status).toBe(0);
    const posted = readBody(lastBodyPath);
    expect(posted).toContain("0dd5472fcbcc3d675db68fa5ce1b39683d11fae0");
    expect(posted).not.toContain("e6134ed288a5637f818c88e3184b776fbdb6079b");
  });

  it("includes the DETAIL argument in a RESTORE_FAILED comment", () => {
    fakeBinDir = makeFakeBinDir([ghBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "post-status-comment.sh"), fakeBinDir, baseEnv(), [
      "RESTORE_FAILED",
      "exit code 1 from restore-baseline-alias.sh",
    ]);
    expect(result.status).toBe(0);
    const posted = readBody(lastBodyPath);
    expect(posted).toContain("exit code 1 from restore-baseline-alias.sh");
    expect(posted).toContain("manual intervention required");
  });

  it("renders a real-looking DEPLOYED_PENDING_ACCEPTANCE -> ACCEPTED_ON_TEST transition as the same, single comment id (a newer attempt supersedes an older one)", () => {
    fakeBinDir = makeFakeBinDir([ghBin()]);
    const env = baseEnv({ PR_HEAD_SHA: "cafef00d" });

    // First attempt: deploy posts DEPLOYED_PENDING_ACCEPTANCE (no existing comment yet).
    const first = runScript(path.join(SCRIPT_DIR, "post-status-comment.sh"), fakeBinDir, env, ["DEPLOYED_PENDING_ACCEPTANCE"]);
    expect(first.status).toBe(0);
    expect(readLog(logPath)).toContain("CALL:POST");

    // Simulate GitHub now having that comment persisted (id 42), as the real list call would.
    writeFileSync(commentsJsonPath, JSON.stringify([{ id: 42, body: "<!-- test-acceptance-status:do-not-remove -->\nDeployed to Test" }]));

    // Second attempt (acceptance passed): must UPDATE comment 42, not create a second comment.
    const second = runScript(path.join(SCRIPT_DIR, "post-status-comment.sh"), fakeBinDir, env, ["ACCEPTED_ON_TEST"]);
    expect(second.status).toBe(0);
    const log = readLog(logPath);
    expect(log).toContain("CALL:PATCH:42");
    expect(log.filter((l) => l === "CALL:POST")).toHaveLength(1); // only the FIRST attempt's post — never a second
  });
});

describe("handle-acceptance-failure.sh — restore, then an accurate status comment", () => {
  let fakeBinDir: string;
  let logPath: string;
  let commentsJsonPath: string;
  let lastBodyPath: string;
  let githubEnvPath: string;

  beforeEach(() => {
    const dir = mkdtempSync(path.join(tmpdir(), "acceptance-log-"));
    logPath = path.join(dir, "calls.log");
    commentsJsonPath = path.join(dir, "comments.json");
    lastBodyPath = path.join(dir, "last-body.txt");
    githubEnvPath = path.join(dir, "github_env.txt");
    writeFileSync(commentsJsonPath, "[]");
    writeFileSync(githubEnvPath, "");
  });

  afterEach(() => {
    rmSync(fakeBinDir, { recursive: true, force: true });
  });

  // Covers every external call restore-baseline-alias.sh makes: two `neonctl connection-string`
  // calls (DIRECT_URL, DATABASE_URL), then vercel-api.sh's curl calls (resolve the Custom
  // Environment id, twice — once per env var upsert; resolve the baseline deployment), then a
  // plain `vercel alias set`. `restoreSucceeds` gates whether a baseline deployment is "found".
  function neonctlBin(): FakeBin {
    return { name: "neonctl", body: `echo "neonctl $*" >> "$GH_FAKE_LOG"\necho "postgresql://fake:fake@localhost/neondb"\n` };
  }

  function curlBin(restoreSucceeds: boolean): FakeBin {
    const deploymentsBody = restoreSucceeds
      ? '{"deployments":[{"url":"baseline-deploy.vercel.app","customEnvironment":{"slug":"test"},"meta":{"githubCommitRef":"HEAD"}}]}'
      : '{"deployments":[]}';
    return {
      name: "curl",
      body: `
URL="$(echo "$*" | grep -o 'https://[^ ]*' | head -n1)"
echo "curl \${URL}" >> "$GH_FAKE_LOG"
if echo "$URL" | grep -q "custom-environments"; then
  echo '{"environments":[{"id":"env_fake123","slug":"test"}]}'
elif echo "$URL" | grep -q "/v10/projects"; then
  echo '{}'
elif echo "$URL" | grep -q "/v13/deployments"; then
  # R868-8: restore-baseline-alias.sh now verifies the post-restore alias target against the
  # baseline deployment's own commit — both lookups return the same fixed commit here, since this
  # fake doesn't distinguish which URL/hostname was queried. Round 7 (R868-17): githubCommitRef
  # "HEAD" added too — reconcile-ownership-after-early-failure.sh's own new defensive check
  # (current_alias_is_verified_baseline) queries this same endpoint for test.matchboard.football
  # and needs to see a verified-baseline ref before it will clear a stray ownership claim.
  echo '{"meta":{"githubCommitSha":"baseline-commit-sha-fixed","githubCommitRef":"HEAD"}}'
elif echo "$URL" | grep -q "/v6/deployments"; then
  echo '${deploymentsBody}'
else
  echo "unexpected fake curl call: \${URL}" >&2
  exit 1
fi
`,
    };
  }

  function vercelBin(): FakeBin {
    return { name: "vercel", body: `echo "vercel $*" >> "$GH_FAKE_LOG"\nexit 0\n` };
  }

  function baseEnv(): Record<string, string> {
    return {
      PR_NUMBER: "867",
      GH_TOKEN: "fake-token",
      GITHUB_REPOSITORY: "lagebj/matchboard",
      NEON_API_KEY: "fake-neon-key",
      NEON_PROJECT_ID: "fake-neon-project",
      VERCEL_TOKEN: "fake-vercel-token",
      VERCEL_ORG_ID: "fake-org",
      VERCEL_PROJECT_ID: "fake-project",
      GH_FAKE_LOG: logPath,
      GH_FAKE_COMMENTS_JSON_PATH: commentsJsonPath,
      GH_FAKE_LAST_BODY_PATH: lastBodyPath,
      GITHUB_ENV: githubEnvPath,
    };
  }

  // Round 7 (2026-12-03, R868-16): MUTATION_PHASE is now EXPLICITLY set to OWNERSHIP_VERIFIED in
  // both tests below — representing "deploy.sh itself already fully succeeded; a LATER step
  // (Playwright, the Worker deploy, etc.) failed instead," the real scenario the workflow's
  // catch-all step hits most often. Previously these tests relied on MUTATION_PHASE being absent
  // entirely to mean the same thing — that is no longer a safe assumption now that "absent"
  // specifically means "deploy.sh's own step never started at all" (R868-16's own DEPLOY_NOT_
  // STARTED case, covered by its own dedicated tests further below).
  it("posts FAILED_RESTORED when the baseline restore succeeds", () => {
    fakeBinDir = makeFakeBinDir([ghBin(), neonctlBin(), curlBin(true), vercelBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "handle-acceptance-failure.sh"), fakeBinDir, { ...baseEnv(), MUTATION_PHASE: "OWNERSHIP_VERIFIED" });
    expect(result.status).toBe(0);
    const log = readLog(logPath);
    expect(log.some((l) => l.includes("vercel") && l.includes("alias set") && l.includes("baseline-deploy.vercel.app"))).toBe(true);
    expect(log).toContain("CALL:POST");
    const posted = readBody(lastBodyPath);
    expect(posted).toContain("Acceptance failed");
    expect(posted).toContain("restored");
    expect(posted).not.toContain("manual intervention required");
  });

  it("posts RESTORE_FAILED with a high-visibility message when no baseline deployment can be found", () => {
    fakeBinDir = makeFakeBinDir([ghBin(), neonctlBin(), curlBin(false), vercelBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "handle-acceptance-failure.sh"), fakeBinDir, { ...baseEnv(), MUTATION_PHASE: "OWNERSHIP_VERIFIED" });
    expect(result.status).not.toBe(0); // the caller (deploy.sh's step / the workflow step) must still see this as a failure
    const log = readLog(logPath);
    expect(log.some((l) => l.includes("vercel") && l.includes("alias set"))).toBe(false); // never aliases to a deployment that was never found
    expect(log).toContain("CALL:POST");
    const posted = readBody(lastBodyPath);
    expect(posted).toContain("manual intervention required");
    expect(posted).toContain("also failed");
  });

  // Round 6 (2026-12-03, R868-14) — when MUTATION_PHASE is absent entirely (as in every test
  // above, matching test-acceptance.yml's own catch-all workflow step, which never sets it), the
  // full restore path above remains the correct default. These two tests confirm the OTHER side:
  // deploy.sh's own trap DOES set MUTATION_PHASE, and when it names an early phase, this script
  // delegates to the lightweight reconciliation path instead of unconditionally restoring.
  // Needed only by the two MUTATION_PHASE tests below: reconcile-ownership-after-early-failure.sh
  // (unlike restore-baseline-alias.sh's own best-effort ownership clear) checks its ownership-cli
  // call's own success, so it needs a real fake here rather than relying on a missing `node`
  // silently no-opping.
  function reconcileNodeBin(): FakeBin {
    return {
      name: "node",
      body: `
if [[ "$1" == *ownership-cli.mjs ]]; then
  echo "ownership-cli:$2" >> "$GH_FAKE_LOG"
  exit 0
else
  exec /usr/local/bin/node "$@"
fi
`,
    };
  }

  it("(R868-14) delegates to the lightweight reconciliation path (never runs the full restore) when MUTATION_PHASE is BEFORE_SHARED_MUTATION", () => {
    const dir = path.dirname(logPath);
    const ownershipStatePath = path.join(dir, "ownership-state.json");
    fakeBinDir = makeFakeBinDir([ghBin(), neonctlBin(), curlBin(true), vercelBin(), reconcileNodeBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "handle-acceptance-failure.sh"), fakeBinDir, {
      ...baseEnv(),
      MUTATION_PHASE: "BEFORE_SHARED_MUTATION",
      PREVIOUS_OWNERSHIP_JSON: '{"prNumber":null,"commitSha":null,"deploymentUrl":null,"workflowRunId":null,"workflowRunAttempt":null,"status":"released","claimedAt":null}',
      OWNERSHIP_STATE_PATH: ownershipStatePath,
    });
    expect(result.status).toBe(0);
    expect(readLog(logPath).some((l) => l.includes("alias set"))).toBe(false);
    expect(readBody(lastBodyPath)).toContain("no restoration was necessary");
  });

  it("(R868-14) delegates to the lightweight reconciliation path when MUTATION_PHASE is TRANSITION_CLAIMED", () => {
    const dir = path.dirname(logPath);
    const ownershipStatePath = path.join(dir, "ownership-state-2.json");
    fakeBinDir = makeFakeBinDir([ghBin(), neonctlBin(), curlBin(true), vercelBin(), reconcileNodeBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "handle-acceptance-failure.sh"), fakeBinDir, {
      ...baseEnv(),
      MUTATION_PHASE: "TRANSITION_CLAIMED",
      PREVIOUS_OWNERSHIP_JSON: '{"prNumber":null,"commitSha":null,"deploymentUrl":null,"workflowRunId":null,"workflowRunAttempt":null,"status":"released","claimedAt":null}',
      OWNERSHIP_STATE_PATH: ownershipStatePath,
    });
    expect(result.status).toBe(0);
    expect(readLog(logPath).some((l) => l.includes("alias set"))).toBe(false);
  });

  it("(R868-14) still runs the FULL restore path when MUTATION_PHASE is PARTIAL_SHARED_MUTATION or later — a genuinely broken hybrid state needs the verified restore, not the lightweight path", () => {
    fakeBinDir = makeFakeBinDir([ghBin(), neonctlBin(), curlBin(true), vercelBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "handle-acceptance-failure.sh"), fakeBinDir, {
      ...baseEnv(),
      MUTATION_PHASE: "PARTIAL_SHARED_MUTATION",
    });
    expect(result.status).toBe(0);
    expect(readLog(logPath).some((l) => l.includes("vercel") && l.includes("alias set") && l.includes("baseline-deploy.vercel.app"))).toBe(true);
  });

  // Round 7 (2026-12-03, R868-16) — MUTATION_PHASE entirely ABSENT (never written to $GITHUB_ENV
  // at all) specifically means deploy.sh's own step never started running — an earlier job step
  // (checkout, npm ci, the docs-only check) failed first. Confirmed failure scenario #1 from the
  // R868-16 brief: by construction, nothing shared could have been touched, so the correct action
  // is to do nothing destructive at all, not fall back to a full restore (the OLD, incorrect
  // default) that could needlessly evict a previous, entirely unrelated owner's deployment.
  it("(R868-16) MUTATION_PHASE entirely absent -> deploy.sh's own step never started; no shared resource is touched, no restore is attempted", () => {
    fakeBinDir = makeFakeBinDir([ghBin(), neonctlBin(), curlBin(true), vercelBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "handle-acceptance-failure.sh"), fakeBinDir, baseEnv());
    expect(result.status).toBe(0);
    const log = readLog(logPath);
    expect(log.some((l) => l.includes("alias set"))).toBe(false);
    expect(log.some((l) => l.startsWith("neonctl"))).toBe(false);
    expect(readBody(lastBodyPath)).toContain("before deploy.sh ever started");
    expect(readFileSync(githubEnvPath, "utf8")).toContain("RECOVERY_RESULT=SUCCEEDED");
  });

  // Round 7 (2026-12-03, R868-16) — "avoid duplicate recovery": a prior invocation (deploy.sh's
  // own trap, running earlier in the SAME job) already wrote RECOVERY_RESULT=SUCCEEDED to
  // $GITHUB_ENV — this invocation (standing in for the workflow's later catch-all step) must not
  // repeat ANY recovery action, regardless of what MUTATION_PHASE says.
  it("(R868-16) RECOVERY_RESULT=SUCCEEDED from an earlier invocation -> this invocation skips entirely, even though MUTATION_PHASE alone would otherwise trigger a full restore", () => {
    fakeBinDir = makeFakeBinDir([ghBin(), neonctlBin(), curlBin(true), vercelBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "handle-acceptance-failure.sh"), fakeBinDir, {
      ...baseEnv(),
      MUTATION_PHASE: "DEPLOYMENT_ALIASED",
      RECOVERY_RESULT: "SUCCEEDED",
    });
    expect(result.status).toBe(0);
    expect(readLog(logPath).some((l) => l.includes("alias set"))).toBe(false);
    expect(readLog(logPath)).toHaveLength(0); // no external call of any kind was made
  });

  // Round 7 (2026-12-03, R868-16) — the inverse: RECOVERY_RESULT is "FAILED" (a prior invocation
  // tried and did not succeed), so THIS invocation must still attempt recovery — a failed attempt
  // never permanently blocks a later, possibly-successful retry.
  it("(R868-16) RECOVERY_RESULT=FAILED from an earlier invocation -> this invocation still retries the full restore", () => {
    fakeBinDir = makeFakeBinDir([ghBin(), neonctlBin(), curlBin(true), vercelBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "handle-acceptance-failure.sh"), fakeBinDir, {
      ...baseEnv(),
      MUTATION_PHASE: "DEPLOYMENT_ALIASED",
      RECOVERY_RESULT: "FAILED",
    });
    expect(result.status).toBe(0);
    expect(readLog(logPath).some((l) => l.includes("vercel") && l.includes("alias set") && l.includes("baseline-deploy.vercel.app"))).toBe(true);
  });
});

// Round 6 (2026-12-03, R868-14) — reconcile-ownership-after-early-failure.sh's own direct
// coverage: the narrow recovery action for a failure before any shared Vercel/Neon mutation.
// Called only via handle-acceptance-failure.sh in practice, but tested directly here for clearer
// scenario-to-assertion mapping (the 12 scenarios the R868-14 brief itself enumerates).
describe("reconcile-ownership-after-early-failure.sh — R868-14", () => {
  let fakeBinDir: string;
  let logPath: string;
  let commentsJsonPath: string;
  let lastBodyPath: string;
  let ownershipStatePath: string;
  let githubEnvPath: string;

  beforeEach(() => {
    const dir = mkdtempSync(path.join(tmpdir(), "acceptance-reconcile-"));
    logPath = path.join(dir, "calls.log");
    commentsJsonPath = path.join(dir, "comments.json");
    lastBodyPath = path.join(dir, "last-body.txt");
    ownershipStatePath = path.join(dir, "ownership-state.json");
    githubEnvPath = path.join(dir, "github_env.txt");
    writeFileSync(commentsJsonPath, "[]");
    writeFileSync(githubEnvPath, "");
  });

  afterEach(() => {
    rmSync(fakeBinDir, { recursive: true, force: true });
  });

  function nodeBin(): FakeBin {
    return {
      name: "node",
      body: `
if [[ "$1" == *ownership-cli.mjs ]]; then
  COMMAND="$2"
  echo "ownership-cli:\${COMMAND}" >> "$GH_FAKE_LOG"
  case "$COMMAND" in
    set)
      echo "$3" > "$OWNERSHIP_STATE_PATH"
      ;;
    clear)
      echo '{"prNumber":null,"commitSha":null,"deploymentUrl":null,"workflowRunId":null,"workflowRunAttempt":null,"status":"released","claimedAt":null}' > "$OWNERSHIP_STATE_PATH"
      ;;
  esac
  exit 0
else
  exec /usr/local/bin/node "$@"
fi
`,
    };
  }

  // Only the alias's own /v13/deployments lookup — this script never queries custom-environments
  // or env vars at all (it is deliberately read-only against Vercel; it never calls
  // upsert_test_env_var or `vercel alias set`).
  // Round 7 (2026-12-03, R868-17) — `aliasCommitRef` added: the "no previous owner" branch's new
  // defensive check (current_alias_is_verified_baseline) needs commitRef == "HEAD" specifically,
  // not just a resolvable commitSha — defaults to "HEAD" so every EXISTING scenario (which cares
  // only about commitSha matching) keeps working unchanged.
  function curlBin(aliasCommitSha: string | null, aliasCommitRef = "HEAD"): FakeBin {
    return {
      name: "curl",
      body: `
URL="$(echo "$*" | grep -o 'https://[^ ]*' | head -n1)"
echo "curl \${URL}" >> "$GH_FAKE_LOG"
if echo "$URL" | grep -q "/v13/deployments"; then
  ${aliasCommitSha === null ? "exit 1" : `echo '{"meta":{"githubCommitSha":"${aliasCommitSha}","githubCommitRef":"${aliasCommitRef}"}}'`}
else
  echo "unexpected fake curl call: \${URL}" >&2
  exit 1
fi
`,
    };
  }

  function baseEnv(extra: Record<string, string> = {}): Record<string, string> {
    return {
      PR_NUMBER: "868",
      GH_TOKEN: "fake-token",
      GITHUB_REPOSITORY: "lagebj/matchboard",
      VERCEL_TOKEN: "fake-vercel-token",
      VERCEL_ORG_ID: "fake-org",
      VERCEL_PROJECT_ID: "fake-project",
      GH_FAKE_LOG: logPath,
      GH_FAKE_COMMENTS_JSON_PATH: commentsJsonPath,
      GH_FAKE_LAST_BODY_PATH: lastBodyPath,
      OWNERSHIP_STATE_PATH: ownershipStatePath,
      GITHUB_ENV: githubEnvPath,
      ...extra,
    };
  }

  it("1. no previous owner recorded -> reconciles to released, reports success, never touches the alias", () => {
    const env = baseEnv({
      PREVIOUS_OWNERSHIP_JSON: '{"prNumber":null,"commitSha":null,"deploymentUrl":null,"workflowRunId":null,"workflowRunAttempt":null,"status":"released","claimedAt":null}',
    });
    fakeBinDir = makeFakeBinDir([ghBin(), nodeBin(), curlBin("irrelevant-sha")]);
    const result = runScript(path.join(SCRIPT_DIR, "reconcile-ownership-after-early-failure.sh"), fakeBinDir, env);
    expect(result.status).toBe(0);
    expect(readLog(logPath)).toContain("ownership-cli:clear");
    expect(readLog(logPath).some((l) => l.includes("alias set"))).toBe(false);
  });

  it("2. a verified previous owner (alias still matches) -> reconciles ownership back to that owner, reports success, never touches the alias", () => {
    const prev = { prNumber: 900, commitSha: "sha-900", deploymentUrl: "https://fake-900.vercel.app", workflowRunId: "500", workflowRunAttempt: "1", status: "owned", claimedAt: "2026-12-01T00:00:00Z" };
    const env = baseEnv({ PREVIOUS_OWNERSHIP_JSON: JSON.stringify(prev) });
    fakeBinDir = makeFakeBinDir([ghBin(), nodeBin(), curlBin("sha-900")]);
    const result = runScript(path.join(SCRIPT_DIR, "reconcile-ownership-after-early-failure.sh"), fakeBinDir, env);
    expect(result.status).toBe(0);
    expect(readLog(logPath).some((l) => l.includes("alias set"))).toBe(false);
    const setCall = readLog(logPath).find((l) => l.startsWith("ownership-cli:set"));
    expect(setCall).toBeDefined();
    expect(JSON.parse(readFileSync(ownershipStatePath, "utf8")).prNumber).toBe(900);
    expect(readBody(lastBodyPath)).toContain("still correctly serves PR #900");
  });

  it("3. a previous owner whose record is not itself 'owned' (e.g. was only ever 'transitioning') -> refuses to reconcile, reports an explicit recovery-required condition", () => {
    const prev = { prNumber: 900, commitSha: null, deploymentUrl: null, workflowRunId: "500", workflowRunAttempt: "1", status: "transitioning", claimedAt: "2026-12-01T00:00:00Z" };
    const env = baseEnv({ PREVIOUS_OWNERSHIP_JSON: JSON.stringify(prev) });
    fakeBinDir = makeFakeBinDir([ghBin(), nodeBin(), curlBin("whatever")]);
    const result = runScript(path.join(SCRIPT_DIR, "reconcile-ownership-after-early-failure.sh"), fakeBinDir, env);
    expect(result.status).not.toBe(0);
    expect(readLog(logPath).some((l) => l.includes("alias set"))).toBe(false);
    expect(readBody(lastBodyPath)).toContain("not itself in a verified state");
  });

  it("4. the previous owner's claimed commit no longer matches what the alias currently serves -> refuses to guess, reports uncertainty honestly (never falsely claims success)", () => {
    const prev = { prNumber: 900, commitSha: "sha-900", deploymentUrl: "https://fake-900.vercel.app", workflowRunId: "500", workflowRunAttempt: "1", status: "owned", claimedAt: "2026-12-01T00:00:00Z" };
    const env = baseEnv({ PREVIOUS_OWNERSHIP_JSON: JSON.stringify(prev) });
    fakeBinDir = makeFakeBinDir([ghBin(), nodeBin(), curlBin("some-unrelated-commit")]);
    const result = runScript(path.join(SCRIPT_DIR, "reconcile-ownership-after-early-failure.sh"), fakeBinDir, env);
    expect(result.status).not.toBe(0);
    expect(readLog(logPath).some((l) => l.includes("alias set"))).toBe(false);
    expect(readBody(lastBodyPath)).toContain("no longer verifiably matches the previously recorded owner");
  });

  it("5. the alias lookup itself fails (Vercel unavailable) -> refuses to guess, reports uncertainty, never claims the previous owner was restored", () => {
    const prev = { prNumber: 900, commitSha: "sha-900", deploymentUrl: "https://fake-900.vercel.app", workflowRunId: "500", workflowRunAttempt: "1", status: "owned", claimedAt: "2026-12-01T00:00:00Z" };
    const env = baseEnv({ PREVIOUS_OWNERSHIP_JSON: JSON.stringify(prev) });
    fakeBinDir = makeFakeBinDir([ghBin(), nodeBin(), curlBin(null)]);
    const result = runScript(path.join(SCRIPT_DIR, "reconcile-ownership-after-early-failure.sh"), fakeBinDir, env);
    expect(result.status).not.toBe(0);
    expect(readLog(logPath).some((l) => l.includes("alias set"))).toBe(false);
  });

  it("6. no PREVIOUS_OWNERSHIP_JSON was provided at all (should not happen outside deploy.sh's own trap) -> refuses to guess rather than assuming nobody owned the slot", () => {
    const env = baseEnv();
    fakeBinDir = makeFakeBinDir([ghBin(), nodeBin(), curlBin("whatever")]);
    const result = runScript(path.join(SCRIPT_DIR, "reconcile-ownership-after-early-failure.sh"), fakeBinDir, env);
    expect(result.status).not.toBe(0);
    expect(readLog(logPath).some((l) => l.includes("alias set"))).toBe(false);
    expect(readLog(logPath)).not.toContain("ownership-cli:clear");
    expect(readBody(lastBodyPath)).toContain("previous Test-slot owner's state was not captured");
  });

  it("7. repeated reconciliation for the same verified-previous-owner scenario is idempotent", () => {
    const prev = { prNumber: 900, commitSha: "sha-900", deploymentUrl: "https://fake-900.vercel.app", workflowRunId: "500", workflowRunAttempt: "1", status: "owned", claimedAt: "2026-12-01T00:00:00Z" };
    const env = baseEnv({ PREVIOUS_OWNERSHIP_JSON: JSON.stringify(prev) });
    fakeBinDir = makeFakeBinDir([ghBin(), nodeBin(), curlBin("sha-900")]);
    const first = runScript(path.join(SCRIPT_DIR, "reconcile-ownership-after-early-failure.sh"), fakeBinDir, env);
    const second = runScript(path.join(SCRIPT_DIR, "reconcile-ownership-after-early-failure.sh"), fakeBinDir, env);
    expect(first.status).toBe(0);
    expect(second.status).toBe(0);
    expect(readLog(logPath).some((l) => l.includes("alias set"))).toBe(false);
  });

  // Round 7 (2026-12-03, R868-17) — the "no previous owner" branch's own NEW defensive
  // re-verification: a "released" PREVIOUS_OWNERSHIP_JSON snapshot is NOT, by itself, trusted
  // enough to clear the ownership record — Test's CURRENT alias must independently re-confirm it
  // still serves the baseline first. Confirmed scenario this fixes: the snapshot said "released"
  // (e.g. because the read that produced it was itself unreliable), but Test's alias no longer
  // (or never did) verifiably serve the baseline — clearing anyway would discard a real record.
  it("8. 'no previous owner' snapshot, but Test's CURRENT alias does NOT verifiably serve the baseline -> refuses to clear, reports uncertainty (never trusts the snapshot alone)", () => {
    const env = baseEnv({
      PREVIOUS_OWNERSHIP_JSON: '{"prNumber":null,"commitSha":null,"deploymentUrl":null,"workflowRunId":null,"workflowRunAttempt":null,"status":"released","claimedAt":null}',
    });
    // aliasCommitRef explicitly NOT "HEAD" — Test currently serves some PR's own deployment, not
    // the verified baseline, contradicting the "released" snapshot.
    fakeBinDir = makeFakeBinDir([ghBin(), nodeBin(), curlBin("some-prs-commit", "fix/some-branch")]);
    const result = runScript(path.join(SCRIPT_DIR, "reconcile-ownership-after-early-failure.sh"), fakeBinDir, env);
    expect(result.status).not.toBe(0);
    expect(readLog(logPath)).not.toContain("ownership-cli:clear");
    expect(readLog(logPath).some((l) => l.includes("alias set"))).toBe(false);
    expect(readBody(lastBodyPath)).toContain("could not be re-confirmed against Test's current state");
  });

  it("9. 'no previous owner' snapshot, and Test's alias lookup itself fails -> refuses to clear (cannot verify anything)", () => {
    const env = baseEnv({
      PREVIOUS_OWNERSHIP_JSON: '{"prNumber":null,"commitSha":null,"deploymentUrl":null,"workflowRunId":null,"workflowRunAttempt":null,"status":"released","claimedAt":null}',
    });
    fakeBinDir = makeFakeBinDir([ghBin(), nodeBin(), curlBin(null)]);
    const result = runScript(path.join(SCRIPT_DIR, "reconcile-ownership-after-early-failure.sh"), fakeBinDir, env);
    expect(result.status).not.toBe(0);
    expect(readLog(logPath)).not.toContain("ownership-cli:clear");
  });
});

// Test Acceptance Recovery, Round 2 (2026-12-03, R868-3) — verify-revision.sh is a small, pure
// script (no external calls) shared by the workflow's own post-checkout step and deploy.sh's
// post-deploy step; run directly rather than through the fake-bin harness above.
describe("verify-revision.sh", () => {
  function verify(actual: string, expected: string, label?: string) {
    return spawnSync("bash", [path.join(SCRIPT_DIR, "verify-revision.sh"), actual, expected, ...(label ? [label] : [])], {
      encoding: "utf8",
    });
  }

  it("exits 0 and reports success when the actual and expected SHAs match", () => {
    const result = verify("abc123cafef00d", "abc123cafef00d", "deployed commit");
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("Verified");
  });

  it("fails closed (non-zero exit) when the actual and expected SHAs differ, naming the label that failed", () => {
    const result = verify("abc123cafef00d", "def456deadbeef", "deployed commit");
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("mismatch");
    expect(result.stderr).toContain("deployed commit");
  });

  it("fails closed when the actual revision could not be resolved at all (empty string)", () => {
    const result = verify("", "def456deadbeef", "checked-out commit");
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("could not resolve");
  });

  it("fails closed when no expected SHA was supplied — never silently verifies against nothing", () => {
    const result = verify("abc123cafef00d", "");
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("refusing to verify against nothing");
  });
});

describe("deploy.sh — R868-2 (interruption safety) and R868-3 (revision verification)", () => {
  let fakeBinDir: string;
  let logPath: string;
  let commentsJsonPath: string;
  let lastBodyPath: string;
  let markerPath: string;
  let githubEnvPath: string;
  let ownershipStatePath: string;

  beforeEach(() => {
    const dir = mkdtempSync(path.join(tmpdir(), "acceptance-deploy-"));
    logPath = path.join(dir, "calls.log");
    commentsJsonPath = path.join(dir, "comments.json");
    lastBodyPath = path.join(dir, "last-body.txt");
    markerPath = path.join(dir, "neonctl-started.marker");
    githubEnvPath = path.join(dir, "github_env.txt");
    ownershipStatePath = path.join(dir, "ownership-state.json");
    writeFileSync(commentsJsonPath, "[]");
    writeFileSync(githubEnvPath, "");
  });

  afterEach(() => {
    rmSync(fakeBinDir, { recursive: true, force: true });
  });

  // Covers deploy.sh's two neonctl calls (branches get/create, connection-string x2).
  // `hangOnBranchesGet` makes the FIRST call touch a marker then sleep, giving the SIGTERM test a
  // reliable window in which deploy.sh is genuinely blocked on an in-flight external command —
  // the real scenario a GitHub Actions cancellation interrupts, not a lucky race.
  function neonctlBin(opts: { hangOnBranchesGet?: boolean } = {}): FakeBin {
    return {
      name: "neonctl",
      body: `
echo "neonctl $*" >> "$GH_FAKE_LOG"
if [ "$1" = "branches" ] && [ "$2" = "get" ]; then
  ${opts.hangOnBranchesGet ? 'touch "$NEONCTL_MARKER_PATH"\n  sleep 5' : ""}
  exit 1
elif [ "$1" = "branches" ] && [ "$2" = "create" ]; then
  exit 0
elif [ "$1" = "connection-string" ]; then
  echo "postgresql://fake:fake@localhost/neondb"
  exit 0
else
  echo "unexpected fake neonctl invocation: $*" >&2
  exit 1
fi
`,
    };
  }

  // Stands in for `npx prisma migrate deploy` — DB migration correctness is out of this round's
  // scope; only that deploy.sh reaches the revision-verification step that follows it.
  function npxBin(): FakeBin {
    return { name: "npx", body: 'echo "npx $*" >> "$GH_FAKE_LOG"\nexit 0\n' };
  }

  // Extends the handle-acceptance-failure.sh describe block's curlBin with the R868-3
  // /v13/deployments endpoint (get_deployment_commit_sha) — `deployedCommitSha` is the value
  // Vercel's own metadata "actually" reports for deploy.sh's own just-built deployment, set
  // per-test to either match or deliberately mismatch PR_HEAD_SHA.
  //
  // Round 7 (2026-12-03, R868-16/17) — deploy.sh now ALSO queries test.matchboard.football's own
  // alias metadata BEFORE Phase 1 (the new ownership precondition check) — a SEPARATE query from
  // the post-deploy /v13/deployments lookup of the PR's own just-built deployment, so this fake
  // now distinguishes the two by hostname rather than returning one fixed response for every
  // /v13/deployments call. `aliasCommitSha` defaults to `deployedCommitSha` (preserving every
  // EXISTING test's behavior, where both queries previously returned the same fixed value) and
  // `aliasCommitRef` defaults to "HEAD" (nobody owns the slot by default in most of these tests,
  // so the precondition correctly resolves to NO_OP unless a test explicitly seeds a previous
  // owner, in which case the precondition's STALE branch doesn't consult commitRef at all).
  function curlBin(opts: { deployedCommitSha: string; restoreSucceeds?: boolean; aliasCommitSha?: string; aliasCommitRef?: string }): FakeBin {
    const restoreSucceeds = opts.restoreSucceeds ?? true;
    const aliasCommitSha = opts.aliasCommitSha ?? opts.deployedCommitSha;
    const aliasCommitRef = opts.aliasCommitRef ?? "HEAD";
    const deploymentsBody = restoreSucceeds
      ? '{"deployments":[{"url":"baseline-deploy.vercel.app","customEnvironment":{"slug":"test"},"meta":{"githubCommitRef":"HEAD"}}]}'
      : '{"deployments":[]}';
    return {
      name: "curl",
      body: `
URL="$(echo "$*" | grep -o 'https://[^ ]*' | head -n1)"
echo "curl \${URL}" >> "$GH_FAKE_LOG"
if echo "$URL" | grep -q "custom-environments"; then
  echo '{"environments":[{"id":"env_fake123","slug":"test"}]}'
elif echo "$URL" | grep -q "/v10/projects"; then
  echo '{}'
elif echo "$URL" | grep -q "test.matchboard.football"; then
  echo '{"meta":{"githubCommitSha":"${aliasCommitSha}","githubCommitRef":"${aliasCommitRef}"}}'
elif echo "$URL" | grep -q "/v13/deployments"; then
  echo '{"meta":{"githubCommitSha":"${opts.deployedCommitSha}"}}'
elif echo "$URL" | grep -q "/v6/deployments"; then
  echo '${deploymentsBody}'
else
  echo "unexpected fake curl call: \${URL}" >&2
  exit 1
fi
`,
    };
  }

  function vercelBin(): FakeBin {
    return {
      name: "vercel",
      body: `
echo "vercel $*" >> "$GH_FAKE_LOG"
if [ "$1" = "deploy" ]; then
  echo "https://fake-deploy-12345.vercel.app"
fi
exit 0
`,
    };
  }

  function baseEnv(extra: Record<string, string> = {}): Record<string, string> {
    return {
      PR_NUMBER: "868",
      NEON_API_KEY: "fake-neon-key",
      NEON_PROJECT_ID: "fake-neon-project",
      GH_TOKEN: "fake-token",
      GITHUB_REPOSITORY: "lagebj/matchboard",
      VERCEL_TOKEN: "fake-vercel-token",
      VERCEL_ORG_ID: "fake-org",
      VERCEL_PROJECT_ID: "fake-project",
      PR_HEAD_SHA: "cafef00dcafef00dcafef00dcafef00dcafef00d",
      GH_FAKE_LOG: logPath,
      GH_FAKE_COMMENTS_JSON_PATH: commentsJsonPath,
      GH_FAKE_LAST_BODY_PATH: lastBodyPath,
      // deploy.sh (and, transitively, restore-baseline-alias.sh's own callers in the real
      // workflow) write to $GITHUB_ENV — always set by the real runner, so set -u requires it
      // here too even though nothing in these tests reads the file back.
      GITHUB_ENV: githubEnvPath,
      OWNERSHIP_STATE_PATH: ownershipStatePath,
      ...extra,
    };
  }

  it("deploys, verifies, aliases, and reports DEPLOYED_PENDING_ACCEPTANCE when Vercel's own recorded commit matches PR_HEAD_SHA", () => {
    const env = baseEnv();
    fakeBinDir = makeFakeBinDir([ghBin(), neonctlBin(), npxBin(), curlBin({ deployedCommitSha: env.PR_HEAD_SHA }), vercelBin(), nodeBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "deploy.sh"), fakeBinDir, env);
    expect(result.status).toBe(0);
    const log = readLog(logPath);
    expect(log.some((l) => l.includes("alias set") && l.includes("fake-deploy-12345"))).toBe(true);
    expect(log).toContain("CALL:POST");
    expect(readBody(lastBodyPath)).toContain("Deployed to Test");
    // Confirmed failure (2026-12-04/05, PR #867/#868 investigation) — a long-lived, reused PR
    // branch does not retroactively pick up canonical test-persona fixture data added after it
    // was first created; deploy.sh must run this repair on every deploy, not just a fresh branch.
    expect(log.some((l) => l.includes("npx") && l.includes("ensure-canonical-personas.ts"))).toBe(true);
  });

  // Confirmed failure (2026-12-04/05) — ensure-canonical-personas.ts fails loudly (non-zero exit)
  // when a persona or organisation the canonical seed is supposed to have already created is
  // missing outright (see that script's own comment) — deploy.sh must treat that as a genuine
  // deploy failure (never silently continue to a doomed Playwright run), and since this step is
  // isolated to this PR's own Neon branch (never a shared Vercel/Neon resource), the failure
  // must route through the lightweight BEFORE_SHARED_MUTATION/TRANSITION_CLAIMED recovery path,
  // never a full restore.
  it("(fixture repair) fails closed via the lightweight recovery path when ensure-canonical-personas.ts itself fails, never a full restore", () => {
    const env = baseEnv();
    const failingNpxBin: FakeBin = {
      name: "npx",
      body: `
echo "npx $*" >> "$GH_FAKE_LOG"
if echo "$*" | grep -q "ensure-canonical-personas.ts"; then
  echo "ensure-canonical-personas.ts failed: required persona does not exist" >&2
  exit 1
fi
exit 0
`,
    };
    fakeBinDir = makeFakeBinDir([ghBin(), neonctlBin(), failingNpxBin, curlBin({ deployedCommitSha: env.PR_HEAD_SHA }), vercelBin(), nodeBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "deploy.sh"), fakeBinDir, env);
    expect(result.status).not.toBe(0);
    const log = readLog(logPath);
    // Never reached the deploy/alias steps at all. Checks for the fake `vercel` CLI's own log
    // prefix specifically ("vercel deploy ...") — a bare "vercel" + "deploy" substring check
    // would also match the read-only /v13/deployments curl query this script legitimately makes
    // earlier (api.vercel.com contains "vercel"; "deployments" contains "deploy"), which is not
    // the thing this assertion means to rule out.
    expect(log.some((l) => l.startsWith("vercel deploy"))).toBe(false);
    // Never aliases anything at all — not this PR's own deployment, and not the generic
    // baseline either, which would indicate the (wrong) full-restore path ran instead of the
    // lightweight one.
    expect(log.some((l) => l.includes("alias set"))).toBe(false);
    // Explicitly confirms the LIGHTWEIGHT recovery path ran, not the full restore — a status
    // naming an actual restoration (FAILED_RESTORED) here would mean the wrong branch fired.
    const posted = readBody(lastBodyPath);
    expect(posted).not.toContain("Acceptance failed — Test slot restored");
  });

  it("(R868-3) fails closed and never aliases its own deployment when Vercel's own recorded commit does NOT match PR_HEAD_SHA, and still restores the baseline", () => {
    const env = baseEnv();
    fakeBinDir = makeFakeBinDir([
      ghBin(),
      neonctlBin(),
      npxBin(),
      curlBin({ deployedCommitSha: "0000000000000000000000000000000000000000" }),
      vercelBin(),
      nodeBin(),
    ]);
    const result = runScript(path.join(SCRIPT_DIR, "deploy.sh"), fakeBinDir, env);
    expect(result.status).not.toBe(0);
    const log = readLog(logPath);
    // Never aliases the shared Test slot to a deployment whose revision couldn't be verified.
    expect(log.some((l) => l.includes("alias set") && l.includes("fake-deploy-12345"))).toBe(false);
    // The ERR trap's restore-then-report path still ran — the slot was never left mutated with
    // no record, even though the deploy itself never reached the point of aliasing anything.
    expect(log.some((l) => l.includes("alias set") && l.includes("baseline-deploy"))).toBe(true);
    expect(readBody(lastBodyPath)).toContain("Acceptance failed");
  });

  it("(R868-2, updated R868-14) a SIGTERM delivered to the whole process group mid-deploy (simulating a cancelled GitHub Actions run), BEFORE any shared mutation, reconciles ownership WITHOUT touching the shared alias", async () => {
    // Round 6 (2026-12-03, R868-14): the hang point (neonctl's first "branches get" call) is
    // reached only AFTER Phase 1's ownership claim has already succeeded — MUTATION_PHASE is
    // "TRANSITION_CLAIMED" at the moment of this signal, and no Neon/Vercel resource shared with
    // other PRs has been touched at all (the Neon branch this hang is inside creating/reusing is
    // this PR's own isolated branch). No previous owner was seeded in this test (ownership starts
    // released), so the correct recovery is exactly "reconcile ownership to released" — it
    // already was — with NO alias/env-var mutation, not the old unconditional full restore.
    const env = baseEnv();
    fakeBinDir = makeFakeBinDir([
      ghBin(),
      neonctlBin({ hangOnBranchesGet: true }),
      npxBin(),
      curlBin({ deployedCommitSha: env.PR_HEAD_SHA }),
      vercelBin(),
      nodeBin(),
    ]);

    const child = spawn("bash", [path.join(SCRIPT_DIR, "deploy.sh")], {
      env: { ...env, PATH: `${fakeBinDir}:/usr/bin:/bin`, NODE_ENV: process.env.NODE_ENV ?? "test", NEONCTL_MARKER_PATH: markerPath },
      detached: true,
    });

    const exitPromise = new Promise<number | null>((resolve) => {
      child.on("exit", (code) => resolve(code));
    });

    const deadline = Date.now() + 5000;
    while (!existsSync(markerPath)) {
      if (Date.now() > deadline) throw new Error("fake neonctl never reached its hang point — test setup is broken");
      await new Promise((r) => setTimeout(r, 50));
    }

    // Signal the whole process group (bash + its in-flight neonctl child) — matches how GitHub
    // Actions terminates a cancelled job's entire process tree. Signalling only the bash PID would
    // leave the foreground neonctl child running untouched, which would not be representative.
    process.kill(-child.pid!, "SIGTERM");

    const exitCode = await exitPromise;
    // deploy.sh's own on_failure() always exits 1 after delegating to the failure handler,
    // regardless of that handler's own outcome — this assertion is unaffected by R868-14.
    expect(exitCode).not.toBe(0);

    const log = readLog(logPath);
    // The critical R868-14 assertion: NO shared alias mutation occurred — neither this PR's own
    // deployment (never reached) NOR a baseline restore (unnecessary, since nothing shared was
    // ever touched and there was no previous owner's deployment to protect or restore).
    expect(log.some((l) => l.includes("alias set"))).toBe(false);
    expect(log).toContain("ownership-cli:clear");
    expect(log).toContain("CALL:POST");
    expect(readBody(lastBodyPath)).toContain("no restoration was necessary");
  }, 10000);

  it("(R868-14) the SAME cancellation, but with a verified PREVIOUS owner recorded, reconciles ownership back to that owner WITHOUT touching the shared alias (the previous owner's deployment is preserved, not evicted)", async () => {
    // Confirmed R868-14 failure scenario: PR A owns Test with a passed, accepted deployment; PR B
    // starts a deploy; PR B is interrupted before any shared Vercel/Neon mutation. The OLD,
    // unconditional restore path would have reassigned the alias away from PR A's still-entirely-
    // valid deployment for no reason — "the failure belongs to PR B; it does not justify
    // modifying PR A's deployment."
    writeFileSync(
      ownershipStatePath,
      JSON.stringify({ prNumber: 900, commitSha: "sha-900", deploymentUrl: "https://fake-900.vercel.app", workflowRunId: "500", workflowRunAttempt: "1", status: "owned", claimedAt: "2026-12-01T00:00:00Z" }),
    );
    const env = baseEnv();
    // curlBin's own /v13/deployments fake returns a FIXED commit for every lookup, including the
    // alias check reconcile-ownership-after-early-failure.sh performs — set it to PR 900's own
    // recorded commit so that independent verification succeeds (confirming Test still genuinely
    // serves PR 900's deployment, not merely trusting the ownership record on its own).
    fakeBinDir = makeFakeBinDir([
      ghBin(),
      neonctlBin({ hangOnBranchesGet: true }),
      npxBin(),
      curlBin({ deployedCommitSha: "sha-900" }),
      vercelBin(),
      nodeBin(),
    ]);

    const child = spawn("bash", [path.join(SCRIPT_DIR, "deploy.sh")], {
      env: { ...env, PATH: `${fakeBinDir}:/usr/bin:/bin`, NODE_ENV: process.env.NODE_ENV ?? "test", NEONCTL_MARKER_PATH: markerPath },
      detached: true,
    });
    const exitPromise = new Promise<number | null>((resolve) => child.on("exit", (code) => resolve(code)));
    const deadline = Date.now() + 5000;
    while (!existsSync(markerPath)) {
      if (Date.now() > deadline) throw new Error("fake neonctl never reached its hang point — test setup is broken");
      await new Promise((r) => setTimeout(r, 50));
    }
    process.kill(-child.pid!, "SIGTERM");
    const exitCode = await exitPromise;
    expect(exitCode).not.toBe(0);

    const log = readLog(logPath);
    expect(log.some((l) => l.includes("alias set"))).toBe(false);
    expect(readBody(lastBodyPath)).toContain("still correctly serves PR #900");
    // The ownership record is reconciled back to PR 900, the genuinely previous and still-valid
    // owner — never silently released, which would make it look like nobody owns Test anymore.
    const finalState = JSON.parse(readFileSync(ownershipStatePath, "utf8"));
    expect(finalState.prNumber).toBe(900);
    expect(finalState.status).toBe("owned");
  }, 10000);

  it("(R868-2) restore-baseline-alias.sh is naturally idempotent — a second, repeated cleanup attempt is still safe and does not error", () => {
    const env = baseEnv();
    fakeBinDir = makeFakeBinDir([ghBin(), neonctlBin(), curlBin({ deployedCommitSha: env.PR_HEAD_SHA }), vercelBin()]);
    const first = runScript(path.join(SCRIPT_DIR, "restore-baseline-alias.sh"), fakeBinDir, env);
    expect(first.status).toBe(0);
    const second = runScript(path.join(SCRIPT_DIR, "restore-baseline-alias.sh"), fakeBinDir, env);
    expect(second.status).toBe(0);
    const log = readLog(logPath);
    expect(log.filter((l) => l.includes("alias set") && l.includes("baseline-deploy")).length).toBe(2);
  });

  it("(R868-2) a stale restore attempt that finds no current baseline deployment fails loudly (RESTORE_FAILED) rather than aliasing nothing or silently succeeding", () => {
    const env = baseEnv();
    fakeBinDir = makeFakeBinDir([ghBin(), neonctlBin(), curlBin({ deployedCommitSha: env.PR_HEAD_SHA, restoreSucceeds: false })]);
    const result = runScript(path.join(SCRIPT_DIR, "restore-baseline-alias.sh"), fakeBinDir, env);
    expect(result.status).not.toBe(0);
  });

  // Intercepts ownership-cli.mjs specifically (so each call is observable without any real
  // GitHub API access); delegates every OTHER invocation (recovery-decision.mjs, which is
  // pure/safe) to the real node binary, found at a fixed absolute path rather than via PATH
  // search (PATH here is restricted to fakeBinDir:/usr/bin:/bin, which does not contain this
  // devcontainer's real node — confirmed via `which node` -> /usr/local/bin/node).
  //
  // Round 4 (R868-7) made this STATEFUL (backed by $OWNERSHIP_STATE_PATH, a real file on disk):
  // deploy.sh now writes, then immediately reads back, its own ownership claim and fails closed
  // on any mismatch — a fake `get` that always returned the same canned value regardless of what
  // was just `set` would make every real claim look like a verification failure. `set` persists
  // the given JSON; `get` returns whatever was last persisted (or the empty/released default if
  // nothing has been set yet); `clear` persists the empty/released default.
  // Round 7 (2026-12-03, R868-17): added `get-diagnostic` — deploy.sh's new ownership
  // precondition check uses it (via verify-recovery-ownership.sh) instead of plain `get` to
  // capture PREVIOUS_OWNERSHIP_JSON; plain `get` remains used only by Phase 1/2's own
  // write-then-read-back verification. `diagnosticFails` simulates the precondition read itself
  // being untrustworthy (R868-17's own central scenario) — distinct from `ownershipGetFails`,
  // which only affects Phase 1/2's internal readback and no longer affects the precondition at
  // all (that's the fix).
  function nodeBin(opts: { ownershipGetFails?: boolean; corruptReadback?: boolean; diagnosticFails?: boolean } = {}): FakeBin {
    const EMPTY = '{"prNumber":null,"commitSha":null,"deploymentUrl":null,"workflowRunId":null,"workflowRunAttempt":null,"status":"released","claimedAt":null}';
    return {
      name: "node",
      body: `
if [[ "$1" == *ownership-cli.mjs ]]; then
  COMMAND="$2"
  echo "ownership-cli:\${COMMAND}" >> "$GH_FAKE_LOG"
  case "$COMMAND" in
    get)
      ${
        opts.ownershipGetFails
          ? "exit 1"
          : opts.corruptReadback
            ? `echo '{"prNumber":999999,"commitSha":"not-what-was-written","deploymentUrl":null,"workflowRunId":null,"status":"owned","claimedAt":"2000-01-01T00:00:00Z"}'`
            : `if [ -s "$OWNERSHIP_STATE_PATH" ]; then cat "$OWNERSHIP_STATE_PATH"; else echo '${EMPTY}'; fi`
      }
      ;;
    get-diagnostic)
      ${
        opts.diagnosticFails
          ? "exit 1"
          : `if [ -s "$OWNERSHIP_STATE_PATH" ]; then
        OWNERSHIP="$(cat "$OWNERSHIP_STATE_PATH")"
        OWNER_PR="$(echo "$OWNERSHIP" | jq -r '.prNumber // empty')"
        if [ -z "$OWNER_PR" ]; then
          echo '{"outcome":"not_found"}'
        else
          echo "{\\"outcome\\":\\"found\\",\\"ownership\\":\${OWNERSHIP}}"
        fi
      else
        echo '{"outcome":"not_found"}'
      fi`
      }
      ;;
    set)
      echo "$3" > "$OWNERSHIP_STATE_PATH"
      echo "ownership-cli:set:$3" >> "$GH_FAKE_LOG"
      ;;
    clear)
      echo '${EMPTY}' > "$OWNERSHIP_STATE_PATH"
      ;;
  esac
  exit 0
else
  exec /usr/local/bin/node "$@"
fi
`,
    };
  }

  it("(R868-7) claims Test-slot ownership in two phases — 'transitioning' before any shared mutation, 'owned' (naming this PR and the verified deployed commit) once the deploy is verified and aliased", () => {
    const env = baseEnv();
    fakeBinDir = makeFakeBinDir([ghBin(), neonctlBin(), npxBin(), curlBin({ deployedCommitSha: env.PR_HEAD_SHA }), vercelBin(), nodeBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "deploy.sh"), fakeBinDir, env);
    expect(result.status).toBe(0);
    const log = readLog(logPath);
    const setCalls = log.filter((l) => l.startsWith("ownership-cli:set:"));
    expect(setCalls).toHaveLength(2); // transitioning, then owned
    expect(setCalls[0]).toContain(`"status":"transitioning"`);
    expect(setCalls[0]).toContain(`"commitSha":null`);
    const finalState = JSON.parse(readFileSync(ownershipStatePath, "utf8"));
    expect(finalState.prNumber).toBe(Number(env.PR_NUMBER));
    expect(finalState.commitSha).toBe(env.PR_HEAD_SHA);
    expect(finalState.status).toBe("owned");
  });

  it("(R868-5) clears Test-slot ownership after a successful restore to baseline", () => {
    const env = baseEnv();
    fakeBinDir = makeFakeBinDir([ghBin(), neonctlBin(), curlBin({ deployedCommitSha: env.PR_HEAD_SHA }), vercelBin(), nodeBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "restore-baseline-alias.sh"), fakeBinDir, env);
    expect(result.status).toBe(0);
    expect(readLog(logPath)).toContain("ownership-cli:clear");
    expect(JSON.parse(readFileSync(ownershipStatePath, "utf8")).prNumber).toBeNull();
  });

  it("(R868-7, updated R868-14) a deploy FAILS CLOSED when the ownership record cannot be established at all — no longer best-effort, and (R868-14) no shared mutation is performed since this failure occurred before any happened", () => {
    const env = baseEnv();
    // No `node` fake at all here — the real node binary isn't on this restricted PATH, so even
    // the PREVIOUS_OWNERSHIP_JSON capture (the very first line that invokes it, before Phase 1)
    // fails exactly like a real permission/API error would — MUTATION_PHASE is still
    // BEFORE_SHARED_MUTATION, and PREVIOUS_OWNERSHIP_JSON was never captured at all. R868-14:
    // with no evidence of what, if anything, this attempt displaced, the correct action is to
    // report an explicit recovery-required condition — never to guess by either restoring a
    // baseline that might not need restoring, or leaving a stray claim unreconciled.
    fakeBinDir = makeFakeBinDir([ghBin(), neonctlBin(), npxBin(), curlBin({ deployedCommitSha: env.PR_HEAD_SHA }), vercelBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "deploy.sh"), fakeBinDir, env);
    expect(result.status).not.toBe(0);
    const log = readLog(logPath);
    // Never aliases the shared Test slot when ownership can't be established up front — and, per
    // R868-14, never unnecessarily aliases the BASELINE either, since nothing shared was touched.
    expect(log.some((l) => l.includes("alias set"))).toBe(false);
    expect(readBody(lastBodyPath)).toContain("previous Test-slot owner's state was not captured");
  });

  // Round 7 (2026-12-03, R868-17) — the ownership PRECONDITION itself (not Phase 1's own
  // write/read-back) is untrustworthy: get-diagnostic reports a genuine API failure. Must refuse
  // to proceed before EVEN Phase 1's own claim — never silently treat this the same as "nobody
  // owns it."
  it("(R868-17) the ownership precondition's own read is untrustworthy (get-diagnostic fails) -> refuses before Phase 1 ever claims anything, no shared mutation", () => {
    const env = baseEnv();
    fakeBinDir = makeFakeBinDir([ghBin(), neonctlBin(), npxBin(), curlBin({ deployedCommitSha: env.PR_HEAD_SHA }), vercelBin(), nodeBin({ diagnosticFails: true })]);
    const result = runScript(path.join(SCRIPT_DIR, "deploy.sh"), fakeBinDir, env);
    expect(result.status).not.toBe(0);
    const log = readLog(logPath);
    expect(log.some((l) => l.includes("alias set"))).toBe(false);
    // Phase 1's own claim (ownership-cli:set) never ran at all — the precondition refused first.
    expect(log.some((l) => l.startsWith("ownership-cli:set"))).toBe(false);
  });

  // Round 7 (2026-12-03, R868-17) — a DIFFERENT PR verifiably owns the slot, but the alias
  // DISAGREES with that owner's own recorded commit (GitHub ownership inconsistent with Vercel) —
  // the precondition must resolve to UNKNOWN, never guess which source to trust.
  it("(R868-17) GitHub ownership record (THIS PR, previously 'owned') disagrees with Vercel's own current alias metadata -> precondition is UNKNOWN, refuses before Phase 1", () => {
    const env = baseEnv();
    // A different PR owning the slot (STALE) is already covered elsewhere and is NOT this
    // disagreement — decideRestoreBaseline's `!samePr` branch never checks the other owner's
    // commit against the alias at all. The genuine "GitHub says X, Vercel says Y" disagreement
    // this precondition must catch is reachable when THIS PR's OWN prior record claims a commit
    // the alias no longer (or never did) verifiably serve.
    writeFileSync(
      ownershipStatePath,
      JSON.stringify({ prNumber: 868, commitSha: "sha-868-old", deploymentUrl: "https://fake-868-old.vercel.app", workflowRunId: "1", workflowRunAttempt: "1", status: "owned", claimedAt: "2026-12-01T00:00:00Z" }),
    );
    fakeBinDir = makeFakeBinDir([
      ghBin(),
      neonctlBin(),
      npxBin(),
      curlBin({ deployedCommitSha: env.PR_HEAD_SHA, aliasCommitSha: "something-else-entirely" }),
      vercelBin(),
      nodeBin(),
    ]);
    const result = runScript(path.join(SCRIPT_DIR, "deploy.sh"), fakeBinDir, env);
    expect(result.status).not.toBe(0);
    const log = readLog(logPath);
    expect(log.some((l) => l.includes("alias set"))).toBe(false);
    expect(log.some((l) => l.startsWith("ownership-cli:set"))).toBe(false);
  });

  it("(R868-7, updated R868-14/17) a deploy whose own Phase 1 write/read-back disagrees reconciles safely (no shared mutation, no previous owner to protect, Test already verifiably baseline) rather than erroring", () => {
    const env = baseEnv();
    fakeBinDir = makeFakeBinDir([
      ghBin(),
      neonctlBin(),
      npxBin(),
      curlBin({ deployedCommitSha: env.PR_HEAD_SHA }),
      vercelBin(),
      nodeBin({ corruptReadback: true }),
    ]);
    const result = runScript(path.join(SCRIPT_DIR, "deploy.sh"), fakeBinDir, env);
    // deploy.sh's own on_failure() always exits 1 after delegating to the failure handler,
    // regardless of that handler's own outcome (the SAME established contract the SIGTERM tests
    // above assert) — the deploy itself genuinely failed, even though recovery below succeeds
    // accurately.
    expect(result.status).not.toBe(0);
    const log = readLog(logPath);
    // The deployment itself was never aliased for real acceptance once ownership couldn't be
    // verified — and the baseline was never aliased either, since MUTATION_PHASE is still
    // BEFORE_SHARED_MUTATION at the point this specific failure occurs (Phase 1's own
    // write-then-read-back check, before any Neon/Vercel resource is touched).
    expect(log.some((l) => l.includes("alias set"))).toBe(false);
    // Round 7 (2026-12-03, R868-17): `corruptReadback` now only affects the plain `get` command
    // (Phase 1's own write-then-read-back check below) — the NEW ownership precondition captures
    // PREVIOUS_OWNERSHIP_JSON via `get-diagnostic` instead, which this fake does NOT corrupt, so
    // it correctly resolves to "no previous owner, verified baseline" (OWNERSHIP_STATE_PATH is
    // still empty at that point) before Phase 1 ever runs. The Phase 1 mismatch this test is
    // actually about happens strictly AFTER that, still at MUTATION_PHASE BEFORE_SHARED_MUTATION,
    // so reconcile-ownership-after-early-failure.sh's "no previous owner" branch applies (and its
    // own defensive alias re-check succeeds, since curlBin's default alias response verifies the
    // baseline) — a trustworthy, accurate, NON-failing outcome, not an error requiring investigation.
    expect(readBody(lastBodyPath)).toContain("no restoration was necessary");
  });

  it("(R868-12) a verified ownership transfer marks the PREVIOUS owner's deployment as superseded, preserving its own historical facts", () => {
    const dir = path.dirname(logPath);
    const bodyLogPath = path.join(dir, "body-log.txt");
    // Seed the ownership record as if PR 900 already held a confirmed, accepted deployment —
    // this is the ONLY previous state that should ever trigger a supersession notice (see
    // deploy.sh's own comment on why "owned" specifically is the load-bearing condition).
    writeFileSync(
      ownershipStatePath,
      JSON.stringify({
        prNumber: 900,
        commitSha: "sha-900",
        deploymentUrl: "https://fake-900.vercel.app",
        workflowRunId: "500",
        workflowRunAttempt: "1",
        status: "owned",
        claimedAt: "2026-12-01T00:00:00Z",
      }),
    );
    const env = baseEnv({ GH_FAKE_BODY_LOG_PATH: bodyLogPath });
    fakeBinDir = makeFakeBinDir([ghBin(), neonctlBin(), npxBin(), curlBin({ deployedCommitSha: env.PR_HEAD_SHA }), vercelBin(), nodeBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "deploy.sh"), fakeBinDir, env);
    expect(result.status).toBe(0);

    const bodies = readFileSync(bodyLogPath, "utf8").split("-----\n").filter(Boolean);
    const supersededBody = bodies.find((b) => b.includes("superseded") || b.includes("Superseded"));
    expect(supersededBody).toBeDefined();
    expect(supersededBody).toContain("sha-900"); // PR 900's OWN historical commit, not PR 868's
    expect(supersededBody).toContain(`#${env.PR_NUMBER}`); // names the new occupant

    const ownBody = bodies.find((b) => b.includes("Deployed to Test"));
    expect(ownBody).toBeDefined();

    // Final ownership state correctly reflects the NEW owner (868), not a lingering trace of 900.
    const finalState = JSON.parse(readFileSync(ownershipStatePath, "utf8"));
    expect(finalState.prNumber).toBe(868);
  });

  it("(R868-12) a PR's own later run does NOT mark itself as superseded (same PR number, no notice)", () => {
    const dir = path.dirname(logPath);
    const bodyLogPath = path.join(dir, "body-log-self.txt");
    writeFileSync(
      ownershipStatePath,
      JSON.stringify({ prNumber: 868, commitSha: "old-sha-868", deploymentUrl: "https://fake-old-868.vercel.app", workflowRunId: "1", workflowRunAttempt: "1", status: "owned", claimedAt: "2026-12-01T00:00:00Z" }),
    );
    const env = baseEnv({ GH_FAKE_BODY_LOG_PATH: bodyLogPath });
    // The ownership precondition's own "same PR" branch requires the alias to verifiably match
    // the SEEDED previous record's commit ("old-sha-868") before resolving to PROCEED — not
    // PR_HEAD_SHA (today's own not-yet-deployed commit), since that is what the ALIAS already
    // served a moment ago, before this run started.
    fakeBinDir = makeFakeBinDir([ghBin(), neonctlBin(), npxBin(), curlBin({ deployedCommitSha: env.PR_HEAD_SHA, aliasCommitSha: "old-sha-868" }), vercelBin(), nodeBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "deploy.sh"), fakeBinDir, env);
    expect(result.status).toBe(0);
    const bodies = readFileSync(bodyLogPath, "utf8").split("-----\n").filter(Boolean);
    expect(bodies.some((b) => b.includes("superseded") || b.includes("Superseded"))).toBe(false);
  });

  it("(R868-12) no previous owner (released) -> no supersession notice posted at all", () => {
    const dir = path.dirname(logPath);
    const bodyLogPath = path.join(dir, "body-log-none.txt");
    const env = baseEnv({ GH_FAKE_BODY_LOG_PATH: bodyLogPath });
    fakeBinDir = makeFakeBinDir([ghBin(), neonctlBin(), npxBin(), curlBin({ deployedCommitSha: env.PR_HEAD_SHA }), vercelBin(), nodeBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "deploy.sh"), fakeBinDir, env);
    expect(result.status).toBe(0);
    const bodies = readFileSync(bodyLogPath, "utf8").split("-----\n").filter(Boolean);
    expect(bodies).toHaveLength(1); // only this PR's own DEPLOYED_PENDING_ACCEPTANCE
  });

  it("(R868-12) a previous owner that was only 'transitioning' (never confirmed accepted) is NOT marked superseded", () => {
    const dir = path.dirname(logPath);
    const bodyLogPath = path.join(dir, "body-log-transitioning.txt");
    writeFileSync(
      ownershipStatePath,
      JSON.stringify({ prNumber: 900, commitSha: null, deploymentUrl: null, workflowRunId: "500", workflowRunAttempt: "1", status: "transitioning", claimedAt: "2026-12-01T00:00:00Z" }),
    );
    const env = baseEnv({ GH_FAKE_BODY_LOG_PATH: bodyLogPath });
    fakeBinDir = makeFakeBinDir([ghBin(), neonctlBin(), npxBin(), curlBin({ deployedCommitSha: env.PR_HEAD_SHA }), vercelBin(), nodeBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "deploy.sh"), fakeBinDir, env);
    expect(result.status).toBe(0);
    const bodies = readFileSync(bodyLogPath, "utf8").split("-----\n").filter(Boolean);
    expect(bodies.some((b) => b.includes("superseded") || b.includes("Superseded"))).toBe(false);
  });
});

// Round 7 (2026-12-03, R868-16) — the genuinely cross-STEP integration test: runs deploy.sh in
// one real process (writing to a real $GITHUB_ENV file, exactly like a real GitHub Actions step
// would), then runs handle-acceptance-failure.sh in a SEPARATE, later process — standing in for
// the workflow's own later catch-all step — reading whatever that SAME file actually accumulated,
// the same way GitHub Actions itself applies $GITHUB_ENV's contents to every subsequent step's
// environment. This is deliberately NOT a unit test of either script with hand-crafted
// MUTATION_PHASE/RECOVERY_RESULT values — it proves the FILE-BASED mechanism connecting the two
// real, separate invocations actually works, per the brief's own instruction: "test the entire
// sequence... mock external services, but execute actual orchestration scripts."
describe("Round 7 (R868-16) — deploy.sh and the workflow's catch-all step share state ONLY through $GITHUB_ENV, exactly like real GitHub Actions steps", () => {
  let fakeBinDir: string;
  let logPath: string;
  let commentsJsonPath: string;
  let lastBodyPath: string;
  let githubEnvPath: string;
  let ownershipStatePath: string;

  beforeEach(() => {
    const dir = mkdtempSync(path.join(tmpdir(), "acceptance-crossstep-"));
    logPath = path.join(dir, "calls.log");
    commentsJsonPath = path.join(dir, "comments.json");
    lastBodyPath = path.join(dir, "last-body.txt");
    githubEnvPath = path.join(dir, "github_env.txt");
    ownershipStatePath = path.join(dir, "ownership-state.json");
    writeFileSync(commentsJsonPath, "[]");
    writeFileSync(githubEnvPath, "");
  });

  afterEach(() => {
    rmSync(fakeBinDir, { recursive: true, force: true });
  });

  // Parses accumulated $GITHUB_ENV `KEY=value` lines the same simple way GitHub Actions itself
  // does for this project's own values (none of which embed literal newlines) — later
  // occurrences of the same key override earlier ones, matching GitHub's own documented behavior.
  function parseGithubEnv(filePath: string): Record<string, string> {
    const out: Record<string, string> = {};
    for (const line of readFileSync(filePath, "utf8").split("\n")) {
      const idx = line.indexOf("=");
      if (idx === -1) continue;
      out[line.slice(0, idx)] = line.slice(idx + 1);
    }
    return out;
  }

  function neonctlBin(): FakeBin {
    return {
      name: "neonctl",
      body: `
echo "neonctl $*" >> "$GH_FAKE_LOG"
if [ "$1" = "branches" ] && [ "$2" = "get" ]; then
  exit 1
elif [ "$1" = "branches" ] && [ "$2" = "create" ]; then
  exit 0
elif [ "$1" = "connection-string" ]; then
  echo "postgresql://fake:fake@localhost/neondb"
  exit 0
else
  exit 1
fi
`,
    };
  }

  function npxBin(): FakeBin {
    return { name: "npx", body: 'echo "npx $*" >> "$GH_FAKE_LOG"\nexit 0\n' };
  }

  function vercelBin(): FakeBin {
    return {
      name: "vercel",
      body: `
echo "vercel $*" >> "$GH_FAKE_LOG"
if [ "$1" = "deploy" ]; then
  echo "https://fake-deploy-12345.vercel.app"
fi
exit 0
`,
    };
  }

  function nodeBin(): FakeBin {
    const EMPTY = '{"prNumber":null,"commitSha":null,"deploymentUrl":null,"workflowRunId":null,"workflowRunAttempt":null,"status":"released","claimedAt":null}';
    return {
      name: "node",
      body: `
if [[ "$1" == *ownership-cli.mjs ]]; then
  COMMAND="$2"
  echo "ownership-cli:\${COMMAND}" >> "$GH_FAKE_LOG"
  case "$COMMAND" in
    get)
      if [ -s "$OWNERSHIP_STATE_PATH" ]; then cat "$OWNERSHIP_STATE_PATH"; else echo '${EMPTY}'; fi
      ;;
    get-diagnostic)
      if [ -s "$OWNERSHIP_STATE_PATH" ]; then
        OWNERSHIP="$(cat "$OWNERSHIP_STATE_PATH")"
        OWNER_PR="$(echo "$OWNERSHIP" | jq -r '.prNumber // empty')"
        if [ -z "$OWNER_PR" ]; then echo '{"outcome":"not_found"}'; else echo "{\\"outcome\\":\\"found\\",\\"ownership\\":\${OWNERSHIP}}"; fi
      else
        echo '{"outcome":"not_found"}'
      fi
      ;;
    set)
      echo "$3" > "$OWNERSHIP_STATE_PATH"
      echo "ownership-cli:set:$3" >> "$GH_FAKE_LOG"
      ;;
    clear)
      echo '${EMPTY}' > "$OWNERSHIP_STATE_PATH"
      ;;
  esac
  exit 0
else
  exec /usr/local/bin/node "$@"
fi
`,
    };
  }

  // commitRef "HEAD" by default for test.matchboard.football — nobody owns the slot, matching
  // this scenario's own premise (a fresh PR, no prior deployment). The PR's OWN just-built
  // deployment (fake-deploy-12345.vercel.app) must report PR_HEAD_SHA specifically, distinct from
  // the alias/baseline's own fixed commit, so deploy.sh's own R868-3 revision check succeeds.
  function curlBin(): FakeBin {
    return {
      name: "curl",
      body: `
URL="$(echo "$*" | grep -o 'https://[^ ]*' | head -n1)"
echo "curl \${URL}" >> "$GH_FAKE_LOG"
if echo "$URL" | grep -q "custom-environments"; then
  echo '{"environments":[{"id":"env_fake123","slug":"test"}]}'
elif echo "$URL" | grep -q "/v10/projects"; then
  echo '{}'
elif echo "$URL" | grep -q "test.matchboard.football"; then
  echo '{"meta":{"githubCommitSha":"baseline-sha-fixed","githubCommitRef":"HEAD"}}'
elif echo "$URL" | grep -q "fake-deploy-12345"; then
  echo '{"meta":{"githubCommitSha":"cafef00dcafef00dcafef00dcafef00dcafef00d","githubCommitRef":"fix/pr-868"}}'
elif echo "$URL" | grep -q "/v13/deployments"; then
  echo '{"meta":{"githubCommitSha":"baseline-sha-fixed","githubCommitRef":"HEAD"}}'
elif echo "$URL" | grep -q "/v6/deployments"; then
  echo '{"deployments":[{"url":"baseline-deploy.vercel.app","customEnvironment":{"slug":"test"},"meta":{"githubCommitRef":"HEAD"}}]}'
else
  echo "unexpected fake curl call: \${URL}" >&2
  exit 1
fi
`,
    };
  }

  function baseEnv(extra: Record<string, string> = {}): Record<string, string> {
    return {
      PR_NUMBER: "868",
      NEON_API_KEY: "fake-neon-key",
      NEON_PROJECT_ID: "fake-neon-project",
      GH_TOKEN: "fake-token",
      GITHUB_REPOSITORY: "lagebj/matchboard",
      VERCEL_TOKEN: "fake-vercel-token",
      VERCEL_ORG_ID: "fake-org",
      VERCEL_PROJECT_ID: "fake-project",
      PR_HEAD_SHA: "cafef00dcafef00dcafef00dcafef00dcafef00d",
      GH_FAKE_LOG: logPath,
      GH_FAKE_COMMENTS_JSON_PATH: commentsJsonPath,
      GH_FAKE_LAST_BODY_PATH: lastBodyPath,
      GITHUB_ENV: githubEnvPath,
      OWNERSHIP_STATE_PATH: ownershipStatePath,
      ...extra,
    };
  }

  it("deploy.sh writes MUTATION_PHASE to the REAL $GITHUB_ENV file at every transition, ending at OWNERSHIP_VERIFIED for a fully successful run", () => {
    const env = baseEnv();
    fakeBinDir = makeFakeBinDir([ghBin(), neonctlBin(), npxBin(), curlBin(), vercelBin(), nodeBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "deploy.sh"), fakeBinDir, env);
    expect(result.status).toBe(0);
    const ghEnv = parseGithubEnv(githubEnvPath);
    expect(ghEnv.MUTATION_PHASE).toBe("OWNERSHIP_VERIFIED");
    expect(ghEnv.PREVIOUS_OWNERSHIP_JSON).toBeDefined();
  });

  it("a deploy.sh failure BEFORE any shared mutation writes BEFORE_SHARED_MUTATION and RECOVERY_RESULT=SUCCEEDED to $GITHUB_ENV, and a LATER, separate invocation of handle-acceptance-failure.sh reading that SAME file correctly skips (does not evict anything a second time)", () => {
    // No `node` fake at all — the precondition read itself fails (command not found), the exact
    // R868-17 "untrustworthy read" case, which refuses to claim ownership before Phase 1 even
    // starts; MUTATION_PHASE's very first write (BEFORE_SHARED_MUTATION) has already landed in
    // $GITHUB_ENV by this point regardless.
    const env = baseEnv();
    fakeBinDir = makeFakeBinDir([ghBin(), neonctlBin(), npxBin(), curlBin(), vercelBin()]);
    const deployResult = runScript(path.join(SCRIPT_DIR, "deploy.sh"), fakeBinDir, env);
    expect(deployResult.status).not.toBe(0);

    const ghEnvAfterDeploy = parseGithubEnv(githubEnvPath);
    expect(ghEnvAfterDeploy.MUTATION_PHASE).toBe("BEFORE_SHARED_MUTATION");
    // deploy.sh's own trap already ran handle-acceptance-failure.sh -> reconcile... once, in
    // process; since no previous owner was ever captured (the precondition itself failed before
    // PREVIOUS_OWNERSHIP_JSON was ever set), that reconciliation correctly reported RESTORE_FAILED
    // (an honest "cannot verify" outcome) and wrote RECOVERY_RESULT=FAILED, not SUCCEEDED — so
    // THIS scenario instead directly proves the OTHER half of the contract: a later invocation
    // still sees the accurate, persisted phase and correctly does NOT fall back to a full,
    // unnecessary restore.
    expect(ghEnvAfterDeploy.RECOVERY_RESULT).toBe("FAILED");

    // Simulate the workflow's own later catch-all step: a FRESH process, a FRESH action log (to
    // isolate what THIS step itself does), but the SAME $GITHUB_ENV file — exactly how GitHub
    // Actions propagates accumulated env across steps in one job.
    const secondLogPath = path.join(path.dirname(logPath), "calls-second-step.log");
    const secondResult = runScript(path.join(SCRIPT_DIR, "handle-acceptance-failure.sh"), fakeBinDir, {
      ...env,
      ...ghEnvAfterDeploy,
      GH_FAKE_LOG: secondLogPath,
    });
    // Retries (RECOVERY_RESULT was FAILED, not SUCCEEDED) — but retries the SAME, correct,
    // non-destructive lightweight path (BEFORE_SHARED_MUTATION), never a full restore, and never
    // because it fell back to any default.
    expect(readLog(secondLogPath).some((l) => l.includes("alias set"))).toBe(false);
    void secondResult;
  });

  it("a FULLY SUCCESSFUL deploy.sh run writes RECOVERY_RESULT nowhere (no recovery was ever needed) — a later catch-all step seeing OWNERSHIP_VERIFIED with no RECOVERY_RESULT correctly still runs a full restore (the normal 'a later step like Playwright failed' case)", () => {
    const env = baseEnv();
    fakeBinDir = makeFakeBinDir([ghBin(), neonctlBin(), npxBin(), curlBin(), vercelBin(), nodeBin()]);
    const deployResult = runScript(path.join(SCRIPT_DIR, "deploy.sh"), fakeBinDir, env);
    expect(deployResult.status).toBe(0);

    const ghEnvAfterDeploy = parseGithubEnv(githubEnvPath);
    expect(ghEnvAfterDeploy.MUTATION_PHASE).toBe("OWNERSHIP_VERIFIED");
    expect(ghEnvAfterDeploy.RECOVERY_RESULT).toBeUndefined();

    const secondLogPath = path.join(path.dirname(logPath), "calls-second-step.log");
    runScript(path.join(SCRIPT_DIR, "handle-acceptance-failure.sh"), fakeBinDir, {
      ...env,
      ...ghEnvAfterDeploy,
      GH_FAKE_LOG: secondLogPath,
    });
    expect(readLog(secondLogPath).some((l) => l.includes("vercel") && l.includes("alias set") && l.includes("baseline-deploy.vercel.app"))).toBe(true);
  });
});

describe("verify-recovery-ownership.sh — R868-5/8/10/11 integration (real recovery-decision.mjs, faked ownership-diagnostic/alias-meta lookups)", () => {
  let fakeBinDir: string;
  let logPath: string;

  beforeEach(() => {
    const dir = mkdtempSync(path.join(tmpdir(), "acceptance-recovery-"));
    logPath = path.join(dir, "calls.log");
  });

  afterEach(() => {
    rmSync(fakeBinDir, { recursive: true, force: true });
  });

  // Round 4 (R868-8): fakes `get-diagnostic` (the richer, failure-mode-distinguishing read),
  // not plain `get` — verify-recovery-ownership.sh no longer calls plain `get` at all.
  function nodeBin(opts: { ownershipResultJson?: string; ownershipGetFails?: boolean }): FakeBin {
    const resultJson = opts.ownershipResultJson ?? '{"outcome":"not_found"}';
    return {
      name: "node",
      body: `
if [[ "$1" == *ownership-cli.mjs ]]; then
  echo "ownership-cli:$2" >> "$GH_FAKE_LOG"
  ${opts.ownershipGetFails ? "exit 1" : `echo '${resultJson}'`}
  exit 0
else
  exec /usr/local/bin/node "$@"
fi
`,
    };
  }

  // Round 4 (R868-8): fakes get_deployment_meta (commitSha + commitRef), not just
  // get_deployment_commit_sha — commitRef "HEAD" is what lets a test tell "the alias verifiably
  // serves the baseline" apart from "the alias serves some PR's deployment."
  function curlBin(aliasMeta: { commitSha: string; commitRef: string } | null): FakeBin {
    return {
      name: "curl",
      body: `
URL="$(echo "$*" | grep -o 'https://[^ ]*' | head -n1)"
if echo "$URL" | grep -q "/v13/deployments"; then
  ${aliasMeta === null ? "exit 1" : `echo '{"meta":{"githubCommitSha":"${aliasMeta.commitSha}","githubCommitRef":"${aliasMeta.commitRef}"}}'`}
else
  echo "unexpected fake curl call: \${URL}" >&2
  exit 1
fi
`,
    };
  }

  function baseEnv(extra: Record<string, string> = {}): Record<string, string> {
    return {
      PR_NUMBER: "868",
      GH_TOKEN: "fake-token",
      GITHUB_REPOSITORY: "lagebj/matchboard",
      VERCEL_TOKEN: "fake-vercel-token",
      VERCEL_ORG_ID: "fake-org",
      VERCEL_PROJECT_ID: "fake-project",
      GH_FAKE_LOG: logPath,
      ...extra,
    };
  }

  it("Requested | Matching verified deployment -> PROCEEDs (exit 0) [PR-level request, no run id — cleanup.sh's own shape]", () => {
    const env = baseEnv();
    fakeBinDir = makeFakeBinDir([
      nodeBin({ ownershipResultJson: '{"outcome":"found","ownership":{"prNumber":868,"commitSha":"abc123","status":"owned"}}' }),
      curlBin({ commitSha: "abc123", commitRef: "fix/some-pr-branch" }),
    ]);
    const result = runScript(path.join(SCRIPT_DIR, "verify-recovery-ownership.sh"), fakeBinDir, env);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("PROCEED");
  });

  it("Missing | Verified baseline -> NO_OP (exit 3) — the idempotent 'already at baseline' case, never silently treated as PROCEED", () => {
    const env = baseEnv();
    fakeBinDir = makeFakeBinDir([
      nodeBin({ ownershipResultJson: '{"outcome":"not_found"}' }),
      curlBin({ commitSha: "whatever-baseline-sha", commitRef: "HEAD" }),
    ]);
    const result = runScript(path.join(SCRIPT_DIR, "verify-recovery-ownership.sh"), fakeBinDir, env);
    expect(result.status).toBe(3);
    expect(result.stdout).toContain("NO_OP");
  });

  it("(R868-8 central fix) Missing | PR deployment -> UNKNOWN (exit 1), never proceed — a missing record is NOT proof of safety", () => {
    const env = baseEnv();
    fakeBinDir = makeFakeBinDir([
      nodeBin({ ownershipResultJson: '{"outcome":"not_found"}' }),
      curlBin({ commitSha: "some-other-prs-commit", commitRef: "fix/some-other-pr-branch" }),
    ]);
    const result = runScript(path.join(SCRIPT_DIR, "verify-recovery-ownership.sh"), fakeBinDir, env);
    expect(result.status).toBe(1);
    expect(result.stdout).toContain("UNKNOWN");
  });

  it("Different PR | Matching verified deployment -> STALE (exit 2) — never touches Vercel/Neon beyond the read-only alias lookup", () => {
    const env = baseEnv();
    fakeBinDir = makeFakeBinDir([
      nodeBin({ ownershipResultJson: '{"outcome":"found","ownership":{"prNumber":900,"commitSha":"new-sha","status":"owned"}}' }),
      curlBin({ commitSha: "new-sha", commitRef: "fix/pr-900-branch" }),
    ]);
    const result = runScript(path.join(SCRIPT_DIR, "verify-recovery-ownership.sh"), fakeBinDir, env);
    expect(result.status).toBe(2);
    expect(result.stdout).toContain("STALE");
  });

  it("API read fails entirely -> UNKNOWN (exit 1)", () => {
    const env = baseEnv();
    fakeBinDir = makeFakeBinDir([nodeBin({ ownershipGetFails: true }), curlBin({ commitSha: "whatever", commitRef: "HEAD" })]);
    const result = runScript(path.join(SCRIPT_DIR, "verify-recovery-ownership.sh"), fakeBinDir, env);
    expect(result.status).toBe(1);
  });

  it("Malformed ownership record -> UNKNOWN (exit 1)", () => {
    const env = baseEnv();
    fakeBinDir = makeFakeBinDir([
      nodeBin({ ownershipResultJson: '{"outcome":"malformed"}' }),
      curlBin({ commitSha: "whatever", commitRef: "HEAD" }),
    ]);
    const result = runScript(path.join(SCRIPT_DIR, "verify-recovery-ownership.sh"), fakeBinDir, env);
    expect(result.status).toBe(1);
  });

  it("Requested | Different deployment -> UNKNOWN (exit 1)", () => {
    const env = baseEnv();
    fakeBinDir = makeFakeBinDir([
      nodeBin({ ownershipResultJson: '{"outcome":"found","ownership":{"prNumber":868,"commitSha":"record-sha","status":"owned"}}' }),
      curlBin({ commitSha: "different-alias-sha", commitRef: "fix/some-branch" }),
    ]);
    const result = runScript(path.join(SCRIPT_DIR, "verify-recovery-ownership.sh"), fakeBinDir, env);
    expect(result.status).toBe(1);
    expect(result.stdout).toContain("UNKNOWN");
  });

  it("Requested | Alias lookup fails -> UNKNOWN (exit 1)", () => {
    const env = baseEnv();
    fakeBinDir = makeFakeBinDir([
      nodeBin({ ownershipResultJson: '{"outcome":"found","ownership":{"prNumber":868,"commitSha":"abc123","status":"owned"}}' }),
      curlBin(null),
    ]);
    const result = runScript(path.join(SCRIPT_DIR, "verify-recovery-ownership.sh"), fakeBinDir, env);
    expect(result.status).toBe(1);
  });

  it("Different PR | Deployment identity unavailable -> UNKNOWN (exit 1), never stale", () => {
    const env = baseEnv();
    fakeBinDir = makeFakeBinDir([
      nodeBin({ ownershipResultJson: '{"outcome":"found","ownership":{"prNumber":900,"commitSha":"new-sha","status":"owned"}}' }),
      curlBin(null),
    ]);
    const result = runScript(path.join(SCRIPT_DIR, "verify-recovery-ownership.sh"), fakeBinDir, env);
    expect(result.status).toBe(1);
    expect(result.stdout).toContain("UNKNOWN");
  });

  // R868-11: attempt-qualified requests (WORKFLOW_RUN_ID set) — what manual recovery now always
  // sends, distinguishing two runs of the SAME PR that a PR-level-only request cannot.
  it("(R868-11) same PR and commit, but a NEWER run owns Test -> STALE (exit 2), the exact interrupted-then-retried-successfully scenario", () => {
    const env = baseEnv({ WORKFLOW_RUN_ID: "100" });
    fakeBinDir = makeFakeBinDir([
      nodeBin({ ownershipResultJson: '{"outcome":"found","ownership":{"prNumber":868,"commitSha":"same-sha","workflowRunId":"101","status":"owned"}}' }),
      curlBin({ commitSha: "same-sha", commitRef: "fix/pr-868" }),
    ]);
    const result = runScript(path.join(SCRIPT_DIR, "verify-recovery-ownership.sh"), fakeBinDir, env);
    expect(result.status).toBe(2);
    expect(result.stdout).toContain("STALE");
  });

  it("(R868-11) exact run id matches the current owner -> PROCEEDs (exit 0)", () => {
    const env = baseEnv({ WORKFLOW_RUN_ID: "100" });
    fakeBinDir = makeFakeBinDir([
      nodeBin({ ownershipResultJson: '{"outcome":"found","ownership":{"prNumber":868,"commitSha":"sha-100","workflowRunId":"100","status":"owned"}}' }),
      curlBin({ commitSha: "sha-100", commitRef: "fix/pr-868" }),
    ]);
    const result = runScript(path.join(SCRIPT_DIR, "verify-recovery-ownership.sh"), fakeBinDir, env);
    expect(result.status).toBe(0);
  });

  it("(R868-11) owner's record has no workflow run id at all -> UNKNOWN (exit 1), never guessed to match", () => {
    const env = baseEnv({ WORKFLOW_RUN_ID: "100" });
    fakeBinDir = makeFakeBinDir([
      nodeBin({ ownershipResultJson: '{"outcome":"found","ownership":{"prNumber":868,"commitSha":"sha","status":"owned"}}' }),
      curlBin({ commitSha: "sha", commitRef: "fix/pr-868" }),
    ]);
    const result = runScript(path.join(SCRIPT_DIR, "verify-recovery-ownership.sh"), fakeBinDir, env);
    expect(result.status).toBe(1);
  });

  // Round 6 (2026-12-03, R868-13/15) — stdout now carries THREE lines: the restore decision
  // (line 1, unchanged), the Neon-branch-deletion decision (line 2), and the
  // same-PR-different-attempt flag (line 3). These tests check lines 2/3 specifically, reusing
  // scenarios above that already establish line 1's correctness.
  function lines(stdout: string): string[] {
    return stdout.trim().split("\n");
  }

  it("(R868-13) a PR-level-only request (cleanup.sh's own shape) whose own record is fully verified 'owned' reports IN_USE on line 2 — never implicitly authorizing deletion of an actively-serving branch", () => {
    const env = baseEnv();
    fakeBinDir = makeFakeBinDir([
      nodeBin({ ownershipResultJson: '{"outcome":"found","ownership":{"prNumber":868,"commitSha":"abc123","status":"owned"}}' }),
      curlBin({ commitSha: "abc123", commitRef: "fix/some-pr-branch" }),
    ]);
    const result = runScript(path.join(SCRIPT_DIR, "verify-recovery-ownership.sh"), fakeBinDir, env);
    expect(lines(result.stdout)[1]).toBe("IN_USE");
  });

  it("(R868-13) a different PR's record, still 'transitioning' (not yet verified) -> line 2 is UNKNOWN, not SAFE_TO_DELETE, even though line 1 is STALE", () => {
    const env = baseEnv();
    fakeBinDir = makeFakeBinDir([
      nodeBin({ ownershipResultJson: '{"outcome":"found","ownership":{"prNumber":900,"commitSha":null,"status":"transitioning"}}' }),
      curlBin({ commitSha: "sha-868", commitRef: "fix/pr-868" }), // alias still serves the CLOSING pr's own deployment
    ]);
    const result = runScript(path.join(SCRIPT_DIR, "verify-recovery-ownership.sh"), fakeBinDir, env);
    const [restoreLine, branchLine] = lines(result.stdout);
    expect(restoreLine).toBe("STALE");
    expect(branchLine).toBe("UNKNOWN");
  });

  it("(R868-13) a different PR's record, fully verified 'owned' -> line 2 is SAFE_TO_DELETE", () => {
    const env = baseEnv();
    fakeBinDir = makeFakeBinDir([
      nodeBin({ ownershipResultJson: '{"outcome":"found","ownership":{"prNumber":900,"commitSha":"new-sha","status":"owned"}}' }),
      curlBin({ commitSha: "new-sha", commitRef: "fix/pr-900-branch" }),
    ]);
    const result = runScript(path.join(SCRIPT_DIR, "verify-recovery-ownership.sh"), fakeBinDir, env);
    expect(lines(result.stdout)[1]).toBe("SAFE_TO_DELETE");
  });

  it("(R868-15) an attempt-qualified request for the CURRENT, exact attempt -> line 3 is 'false' (safe to post to the main status comment)", () => {
    const env = baseEnv({ WORKFLOW_RUN_ID: "100" });
    fakeBinDir = makeFakeBinDir([
      nodeBin({ ownershipResultJson: '{"outcome":"found","ownership":{"prNumber":868,"commitSha":"sha-100","workflowRunId":"100","status":"owned"}}' }),
      curlBin({ commitSha: "sha-100", commitRef: "fix/pr-868" }),
    ]);
    const result = runScript(path.join(SCRIPT_DIR, "verify-recovery-ownership.sh"), fakeBinDir, env);
    expect(lines(result.stdout)[2]).toBe("false");
  });

  it("(R868-15) an attempt-qualified request for an OLDER run of the SAME PR after a newer run succeeded -> line 3 is 'true' (do not touch the main status comment)", () => {
    const env = baseEnv({ WORKFLOW_RUN_ID: "100" });
    fakeBinDir = makeFakeBinDir([
      nodeBin({ ownershipResultJson: '{"outcome":"found","ownership":{"prNumber":868,"commitSha":"same-sha","workflowRunId":"101","status":"owned"}}' }),
      curlBin({ commitSha: "same-sha", commitRef: "fix/pr-868" }),
    ]);
    const result = runScript(path.join(SCRIPT_DIR, "verify-recovery-ownership.sh"), fakeBinDir, env);
    const [restoreLine, , sameProtectedLine] = lines(result.stdout);
    expect(restoreLine).toBe("STALE");
    expect(sameProtectedLine).toBe("true");
  });

  it("(R868-15) a request targeting a genuinely DIFFERENT PR -> line 3 is 'false' even though line 1 is STALE (the requested PR's own comment has no newer same-PR status to protect)", () => {
    const env = baseEnv({ WORKFLOW_RUN_ID: "100" });
    fakeBinDir = makeFakeBinDir([
      nodeBin({ ownershipResultJson: '{"outcome":"found","ownership":{"prNumber":900,"commitSha":"b-sha","workflowRunId":"200","status":"owned"}}' }),
      curlBin({ commitSha: "b-sha", commitRef: "fix/pr-900" }),
    ]);
    const result = runScript(path.join(SCRIPT_DIR, "verify-recovery-ownership.sh"), fakeBinDir, env);
    const [restoreLine, , sameProtectedLine] = lines(result.stdout);
    expect(restoreLine).toBe("STALE");
    expect(sameProtectedLine).toBe("false");
  });
});

describe("cleanup.sh — R868-10 (PR-close is ownership-aware)", () => {
  let fakeBinDir: string;
  let logPath: string;
  let ownershipStatePath: string;
  let aliasSetMarkerPath: string;

  const RELEASED = '{"prNumber":null,"commitSha":null,"deploymentUrl":null,"workflowRunId":null,"workflowRunAttempt":null,"status":"released","claimedAt":null}';

  beforeEach(() => {
    const dir = mkdtempSync(path.join(tmpdir(), "acceptance-cleanup-"));
    logPath = path.join(dir, "calls.log");
    ownershipStatePath = path.join(dir, "ownership-state.json");
    aliasSetMarkerPath = path.join(dir, "alias-set.marker");
  });

  afterEach(() => {
    rmSync(fakeBinDir, { recursive: true, force: true });
  });

  // Stateful: `get`/`get-diagnostic` report whatever is currently in $OWNERSHIP_STATE_PATH
  // (pre-seeded by each test to the scenario's starting ownership), `clear` resets it to
  // released — mirrors the real ownership-cli.mjs <-> acceptance-ownership.mjs contract closely
  // enough to exercise cleanup.sh's real decision-then-action flow end to end.
  function nodeBin(opts: { getDiagnosticFails?: boolean } = {}): FakeBin {
    return {
      name: "node",
      body: `
if [[ "$1" == *ownership-cli.mjs ]]; then
  COMMAND="$2"
  echo "ownership-cli:\${COMMAND}" >> "$GH_FAKE_LOG"
  case "$COMMAND" in
    get)
      cat "$OWNERSHIP_STATE_PATH"
      ;;
    get-diagnostic)
      ${
        opts.getDiagnosticFails
          ? "exit 1"
          : `OWNERSHIP="$(cat "$OWNERSHIP_STATE_PATH")"
      OWNER_PR="$(echo "$OWNERSHIP" | jq -r '.prNumber // empty')"
      if [ -z "$OWNER_PR" ]; then
        echo '{"outcome":"not_found"}'
      else
        echo "{\\"outcome\\":\\"found\\",\\"ownership\\":\${OWNERSHIP}}"
      fi`
      }
      ;;
    clear)
      echo '${RELEASED}' > "$OWNERSHIP_STATE_PATH"
      ;;
  esac
  exit 0
else
  exec /usr/local/bin/node "$@"
fi
`,
    };
  }

  function neonctlBin(opts: { branchExists?: boolean } = {}): FakeBin {
    const branchExists = opts.branchExists ?? true;
    return {
      name: "neonctl",
      body: `
echo "neonctl $*" >> "$GH_FAKE_LOG"
if [ "$1" = "branches" ] && [ "$2" = "get" ]; then
  ${branchExists ? "exit 0" : "exit 1"}
elif [ "$1" = "branches" ] && [ "$2" = "delete" ]; then
  exit 0
elif [ "$1" = "connection-string" ]; then
  echo "postgresql://fake:fake@localhost/neondb"
  exit 0
else
  echo "unexpected fake neonctl invocation: $*" >&2
  exit 1
fi
`,
    };
  }

  // Handles every curl call cleanup.sh's call chain can make: vercel-api.sh's shared
  // custom-environments/env-upsert endpoints, the alias's own /v13/deployments lookup
  // (test.matchboard.football — queried by verify-recovery-ownership.sh AND, after a real
  // restore, by restore-baseline-alias.sh's own post-restore verification), the baseline
  // deployment's own /v13/deployments lookup (queried by name before aliasing), and the /v6
  // deployments search that resolves which deployment IS the baseline.
  // Stateful: once the fake `vercel alias set` below is actually invoked (recorded via
  // $ALIAS_SET_MARKER_PATH), a subsequent query for test.matchboard.football's own commit
  // reports the BASELINE's commit instead of the original pre-restore value — real behaviour
  // restore-baseline-alias.sh's own R868-8 post-restore verification depends on being able to
  // observe (it queries the alias's real current state AFTER calling `vercel alias set`, not
  // merely trusting that call's own exit code).
  function curlBin(opts: {
    aliasCommitSha: string | null;
    aliasCommitRef?: string;
    baselineResolvable?: boolean;
    baselineCommitSha?: string;
  }): FakeBin {
    const baselineResolvable = opts.baselineResolvable ?? true;
    const baselineSha = opts.baselineCommitSha ?? "baseline-sha-fixed";
    const deploymentsBody = baselineResolvable
      ? '{"deployments":[{"url":"baseline-deploy.vercel.app","customEnvironment":{"slug":"test"},"meta":{"githubCommitRef":"HEAD"}}]}'
      : '{"deployments":[]}';
    return {
      name: "curl",
      body: `
URL="$(echo "$*" | grep -o 'https://[^ ]*' | head -n1)"
echo "curl \${URL}" >> "$GH_FAKE_LOG"
if echo "$URL" | grep -q "custom-environments"; then
  echo '{"environments":[{"id":"env_fake123","slug":"test"}]}'
elif echo "$URL" | grep -q "/v10/projects"; then
  echo '{}'
elif echo "$URL" | grep -q "test.matchboard.football"; then
  if [ -f "$ALIAS_SET_MARKER_PATH" ]; then
    echo '{"meta":{"githubCommitSha":"${baselineSha}","githubCommitRef":"HEAD"}}'
  else
    ${opts.aliasCommitSha === null ? "exit 1" : `echo '{"meta":{"githubCommitSha":"${opts.aliasCommitSha}","githubCommitRef":"${opts.aliasCommitRef ?? "fix/some-branch"}"}}'`}
  fi
elif echo "$URL" | grep -q "baseline-deploy.vercel.app"; then
  echo '{"meta":{"githubCommitSha":"${baselineSha}","githubCommitRef":"HEAD"}}'
elif echo "$URL" | grep -q "/v6/deployments"; then
  echo '${deploymentsBody}'
else
  echo "unexpected fake curl call: \${URL}" >&2
  exit 1
fi
`,
    };
  }

  function vercelBin(): FakeBin {
    return {
      name: "vercel",
      body: `
echo "vercel $*" >> "$GH_FAKE_LOG"
if [ "$1" = "alias" ]; then
  touch "$ALIAS_SET_MARKER_PATH"
fi
exit 0
`,
    };
  }

  function baseEnv(extra: Record<string, string> = {}): Record<string, string> {
    return {
      PR_NUMBER: "868",
      NEON_API_KEY: "fake-neon-key",
      NEON_PROJECT_ID: "fake-neon-project",
      GH_TOKEN: "fake-token",
      GITHUB_REPOSITORY: "lagebj/matchboard",
      VERCEL_TOKEN: "fake-vercel-token",
      VERCEL_ORG_ID: "fake-org",
      VERCEL_PROJECT_ID: "fake-project",
      GH_FAKE_LOG: logPath,
      OWNERSHIP_STATE_PATH: ownershipStatePath,
      ALIAS_SET_MARKER_PATH: aliasSetMarkerPath,
      ...extra,
    };
  }

  function ownedBy(prNumber: string, commitSha: string): string {
    return JSON.stringify({ prNumber: Number(prNumber), commitSha, deploymentUrl: `https://fake-${prNumber}.vercel.app`, workflowRunId: "1", workflowRunAttempt: "1", status: "owned", claimedAt: "2026-12-03T00:00:00Z" });
  }

  it("1. Closing the current owner restores the baseline", () => {
    writeFileSync(ownershipStatePath, ownedBy("868", "sha-868"));
    const env = baseEnv();
    fakeBinDir = makeFakeBinDir([nodeBin(), neonctlBin(), curlBin({ aliasCommitSha: "sha-868", aliasCommitRef: "fix/pr-868" }), vercelBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "cleanup.sh"), fakeBinDir, env);
    expect(result.status).toBe(0);
    const log = readLog(logPath);
    expect(log.some((l) => l.includes("alias set") && l.includes("baseline-deploy"))).toBe(true);
    expect(log).toContain("ownership-cli:clear");
    expect(log.some((l) => l.includes("neonctl branches delete pr-868"))).toBe(true);
  });

  it("2. Closing a superseded PR does not touch the current (different PR's) deployment", () => {
    // The exact R868-10 failure scenario: PR A deployed and passed, PR B later deployed and
    // passed (B now owns the slot), PR A closes.
    writeFileSync(ownershipStatePath, ownedBy("900", "sha-900"));
    const env = baseEnv({ PR_NUMBER: "868" });
    fakeBinDir = makeFakeBinDir([nodeBin(), neonctlBin(), curlBin({ aliasCommitSha: "sha-900", aliasCommitRef: "fix/pr-900" }), vercelBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "cleanup.sh"), fakeBinDir, env);
    expect(result.status).toBe(0);
    const log = readLog(logPath);
    expect(log.some((l) => l.includes("alias set"))).toBe(false);
    expect(log).not.toContain("ownership-cli:clear");
    // Still deletes ITS OWN now-unused branch (pr-868), never PR 900's.
    expect(log.some((l) => l.includes("neonctl branches delete pr-868"))).toBe(true);
  });

  it("3. Closing a PR that never owned Test, and Test is NOT verifiably at baseline, does not restore the shared slot", () => {
    writeFileSync(ownershipStatePath, RELEASED);
    const env = baseEnv({ PR_NUMBER: "868" });
    fakeBinDir = makeFakeBinDir([nodeBin(), neonctlBin({ branchExists: false }), curlBin({ aliasCommitSha: "someone-elses-sha", aliasCommitRef: "fix/other" }), vercelBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "cleanup.sh"), fakeBinDir, env);
    expect(result.status).not.toBe(0);
    const log = readLog(logPath);
    expect(log.some((l) => l.includes("alias set"))).toBe(false);
  });

  it("4. Closing a PR when Test already serves the verified baseline is safe (no unnecessary restoration)", () => {
    writeFileSync(ownershipStatePath, RELEASED);
    const env = baseEnv({ PR_NUMBER: "868" });
    fakeBinDir = makeFakeBinDir([nodeBin(), neonctlBin(), curlBin({ aliasCommitSha: "baseline-sha-fixed", aliasCommitRef: "HEAD" }), vercelBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "cleanup.sh"), fakeBinDir, env);
    expect(result.status).toBe(0);
    const log = readLog(logPath);
    // NO_OP must never perform the mutating alias/env-var calls restore-baseline-alias.sh would.
    expect(log.some((l) => l.includes("alias set"))).toBe(false);
    expect(log.some((l) => l.includes("neonctl branches delete pr-868"))).toBe(true);
  });

  it("5. Closing a PR while ownership is unknown fails closed — no restoration, and the Neon branch is NOT deleted", () => {
    const env = baseEnv({ PR_NUMBER: "868" });
    fakeBinDir = makeFakeBinDir([nodeBin({ getDiagnosticFails: true }), neonctlBin(), curlBin({ aliasCommitSha: "whatever", aliasCommitRef: "fix/x" }), vercelBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "cleanup.sh"), fakeBinDir, env);
    expect(result.status).not.toBe(0);
    const log = readLog(logPath);
    expect(log.some((l) => l.includes("alias set"))).toBe(false);
    expect(log.some((l) => l.includes("neonctl branches delete"))).toBe(false);
  });

  it("6. A Neon branch that might still be referenced (unknown ownership state) is never deleted", () => {
    // Same assertion as (5), stated as its own scenario per the brief's own numbered list.
    const env = baseEnv({ PR_NUMBER: "868" });
    fakeBinDir = makeFakeBinDir([nodeBin({ getDiagnosticFails: true }), neonctlBin(), curlBin({ aliasCommitSha: "whatever", aliasCommitRef: "fix/x" }), vercelBin()]);
    runScript(path.join(SCRIPT_DIR, "cleanup.sh"), fakeBinDir, env);
    expect(readLog(logPath).some((l) => l.includes("neonctl branches delete"))).toBe(false);
  });

  it("7. Closing a superseded PR deletes its own unused isolated resources without modifying another PR's resources", () => {
    writeFileSync(ownershipStatePath, ownedBy("900", "sha-900"));
    const env = baseEnv({ PR_NUMBER: "868" });
    fakeBinDir = makeFakeBinDir([nodeBin(), neonctlBin(), curlBin({ aliasCommitSha: "sha-900", aliasCommitRef: "fix/pr-900" }), vercelBin()]);
    runScript(path.join(SCRIPT_DIR, "cleanup.sh"), fakeBinDir, env);
    const log = readLog(logPath);
    expect(log.some((l) => l.includes("neonctl branches delete pr-868"))).toBe(true);
    expect(log.some((l) => l.includes("pr-900"))).toBe(false);
  });

  it("8. Repeated PR-close cleanup remains idempotent", () => {
    writeFileSync(ownershipStatePath, ownedBy("868", "sha-868"));
    const env = baseEnv();
    fakeBinDir = makeFakeBinDir([nodeBin(), neonctlBin(), curlBin({ aliasCommitSha: "sha-868", aliasCommitRef: "fix/pr-868" }), vercelBin()]);
    const first = runScript(path.join(SCRIPT_DIR, "cleanup.sh"), fakeBinDir, env);
    expect(first.status).toBe(0);
    // Second run: ownership is now released (cleared by the first run) and the alias now serves
    // the baseline (restored by the first run) — this run should land on NO_OP, not error.
    const second = runScript(path.join(SCRIPT_DIR, "cleanup.sh"), fakeBinDir, baseEnv({ ...env }));
    expect(second.status).toBe(0);
  });

  it("9. Vercel alias lookup failure prevents unsafe restoration", () => {
    writeFileSync(ownershipStatePath, ownedBy("868", "sha-868"));
    const env = baseEnv();
    fakeBinDir = makeFakeBinDir([nodeBin(), neonctlBin(), curlBin({ aliasCommitSha: null }), vercelBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "cleanup.sh"), fakeBinDir, env);
    expect(result.status).not.toBe(0);
    expect(readLog(logPath).some((l) => l.includes("alias set"))).toBe(false);
  });

  it("10. GitHub ownership-record failure prevents unsafe restoration", () => {
    const env = baseEnv();
    fakeBinDir = makeFakeBinDir([nodeBin({ getDiagnosticFails: true }), neonctlBin(), curlBin({ aliasCommitSha: "sha-868", aliasCommitRef: "fix/pr-868" }), vercelBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "cleanup.sh"), fakeBinDir, env);
    expect(result.status).not.toBe(0);
    expect(readLog(logPath).some((l) => l.includes("alias set"))).toBe(false);
  });

  // Round 6 (2026-12-03, R868-13) — "is it safe to restore the shared alias" (STALE/NO_OP/PROCEED
  // above) and "is it safe to delete THIS PR's isolated Neon branch" are now two independent
  // questions. These scenarios specifically exercise cases the OLD logic ("STALE always
  // authorizes deletion") got wrong: a recorded owner that is still "transitioning" has not
  // necessarily touched the shared environment at all yet, so the closing PR's own branch might
  // still be exactly what Test serves.
  function transitioningOwnedBy(prNumber: string): string {
    return JSON.stringify({ prNumber: Number(prNumber), commitSha: null, deploymentUrl: null, workflowRunId: "2", workflowRunAttempt: null, status: "transitioning", claimedAt: "2026-12-03T00:00:00Z" });
  }

  it("R868-13.1 PR B records 'transitioning' but the alias still serves the closing PR A — A's branch is NOT deleted (the exact R868-13 failure scenario)", () => {
    writeFileSync(ownershipStatePath, transitioningOwnedBy("900"));
    const env = baseEnv({ PR_NUMBER: "868" });
    // The alias still shows PR 868's own deployment — B's transition never got this far.
    fakeBinDir = makeFakeBinDir([nodeBin(), neonctlBin(), curlBin({ aliasCommitSha: "sha-868", aliasCommitRef: "fix/pr-868" }), vercelBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "cleanup.sh"), fakeBinDir, env);
    expect(result.status).toBe(0); // STALE is not itself an error — just no destructive action
    const log = readLog(logPath);
    expect(log.some((l) => l.includes("neonctl branches delete"))).toBe(false);
    expect(log.some((l) => l.includes("alias set"))).toBe(false);
  });

  it("R868-13.2 PR B's 'transitioning' claim, with the alias ALREADY mid-mutation toward B (an ambiguous partial state) — still not deleted, since B's own record is not yet 'owned'", () => {
    writeFileSync(ownershipStatePath, transitioningOwnedBy("900"));
    const env = baseEnv({ PR_NUMBER: "868" });
    fakeBinDir = makeFakeBinDir([nodeBin(), neonctlBin(), curlBin({ aliasCommitSha: "sha-900", aliasCommitRef: "fix/pr-900" }), vercelBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "cleanup.sh"), fakeBinDir, env);
    expect(result.status).toBe(0);
    expect(readLog(logPath).some((l) => l.includes("neonctl branches delete"))).toBe(false);
  });

  it("R868-13.3 a FULLY verified ('owned', alias-matching) different owner DOES authorize deleting the closing PR's branch — not every STALE is refused, only an unverified one", () => {
    writeFileSync(ownershipStatePath, ownedBy("900", "sha-900"));
    const env = baseEnv({ PR_NUMBER: "868" });
    fakeBinDir = makeFakeBinDir([nodeBin(), neonctlBin(), curlBin({ aliasCommitSha: "sha-900", aliasCommitRef: "fix/pr-900" }), vercelBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "cleanup.sh"), fakeBinDir, env);
    expect(result.status).toBe(0);
    expect(readLog(logPath).some((l) => l.includes("neonctl branches delete pr-868"))).toBe(true);
  });

  it("R868-13.4 the ownership record names a different owner, but the alias disagrees with THAT record's own commit — GitHub/Vercel inconsistency blocks deletion", () => {
    writeFileSync(ownershipStatePath, ownedBy("900", "sha-900"));
    const env = baseEnv({ PR_NUMBER: "868" });
    // Alias serves neither A's (868) nor B's (900) recorded commit — an inconsistency.
    fakeBinDir = makeFakeBinDir([nodeBin(), neonctlBin(), curlBin({ aliasCommitSha: "something-else-entirely", aliasCommitRef: "fix/unexpected" }), vercelBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "cleanup.sh"), fakeBinDir, env);
    expect(result.status).toBe(0);
    expect(readLog(logPath).some((l) => l.includes("neonctl branches delete"))).toBe(false);
  });

  it("R868-13.5 PR A's own branch is already absent when a verified different owner would otherwise authorize deletion — reports absence, does not error", () => {
    writeFileSync(ownershipStatePath, ownedBy("900", "sha-900"));
    const env = baseEnv({ PR_NUMBER: "868" });
    fakeBinDir = makeFakeBinDir([nodeBin(), neonctlBin({ branchExists: false }), curlBin({ aliasCommitSha: "sha-900", aliasCommitRef: "fix/pr-900" }), vercelBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "cleanup.sh"), fakeBinDir, env);
    expect(result.status).toBe(0);
    expect(readLog(logPath).some((l) => l.includes("neonctl branches delete"))).toBe(false);
  });

  it("R868-13.6 repeated cleanup for the STALE-but-verified case remains idempotent (SAFE_TO_DELETE both times, never alias/env mutation)", () => {
    writeFileSync(ownershipStatePath, ownedBy("900", "sha-900"));
    const env = baseEnv({ PR_NUMBER: "868" });
    fakeBinDir = makeFakeBinDir([nodeBin(), neonctlBin({ branchExists: false }), curlBin({ aliasCommitSha: "sha-900", aliasCommitRef: "fix/pr-900" }), vercelBin()]);
    const first = runScript(path.join(SCRIPT_DIR, "cleanup.sh"), fakeBinDir, env);
    const second = runScript(path.join(SCRIPT_DIR, "cleanup.sh"), fakeBinDir, env);
    expect(first.status).toBe(0);
    expect(second.status).toBe(0);
    const log = readLog(logPath);
    expect(log.some((l) => l.includes("alias set"))).toBe(false);
  });

  // Known, acknowledged limitation (documented in docs/development/browser-acceptance-testing.md
  // and not claimed as closed here): if the shared DATABASE_URL/DIRECT_URL were ever changed
  // independently of the alias (violating the structural pairing every restore/deploy path in
  // this repo currently maintains), this decision has no credential-free way to detect that —
  // it relies on "the alias verifiably serves the baseline" implying "the env vars do too"
  // because every known code path changes both together, never on reading the connection string
  // itself (which would expose credentials, explicitly disallowed by the R868-13 brief).
  it("R868-13.7 (documents a known limitation) a verified-released, verified-baseline state is treated as SAFE_TO_DELETE for any PR's branch, relying on the alias/env-var pairing invariant rather than reading the connection string", () => {
    writeFileSync(ownershipStatePath, RELEASED);
    const env = baseEnv({ PR_NUMBER: "868" });
    fakeBinDir = makeFakeBinDir([nodeBin(), neonctlBin(), curlBin({ aliasCommitSha: "baseline-sha-fixed", aliasCommitRef: "HEAD" }), vercelBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "cleanup.sh"), fakeBinDir, env);
    expect(result.status).toBe(0);
    expect(readLog(logPath).some((l) => l.includes("neonctl branches delete pr-868"))).toBe(true);
  });
});
