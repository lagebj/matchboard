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

  beforeEach(() => {
    const dir = mkdtempSync(path.join(tmpdir(), "acceptance-log-"));
    logPath = path.join(dir, "calls.log");
    commentsJsonPath = path.join(dir, "comments.json");
    lastBodyPath = path.join(dir, "last-body.txt");
    writeFileSync(commentsJsonPath, "[]");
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
    };
  }

  it("posts FAILED_RESTORED when the baseline restore succeeds", () => {
    fakeBinDir = makeFakeBinDir([ghBin(), neonctlBin(), curlBin(true), vercelBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "handle-acceptance-failure.sh"), fakeBinDir, baseEnv());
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
    const result = runScript(path.join(SCRIPT_DIR, "handle-acceptance-failure.sh"), fakeBinDir, baseEnv());
    expect(result.status).not.toBe(0); // the caller (deploy.sh's step / the workflow step) must still see this as a failure
    const log = readLog(logPath);
    expect(log.some((l) => l.includes("vercel") && l.includes("alias set"))).toBe(false); // never aliases to a deployment that was never found
    expect(log).toContain("CALL:POST");
    const posted = readBody(lastBodyPath);
    expect(posted).toContain("manual intervention required");
    expect(posted).toContain("also failed");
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

  beforeEach(() => {
    const dir = mkdtempSync(path.join(tmpdir(), "acceptance-deploy-"));
    logPath = path.join(dir, "calls.log");
    commentsJsonPath = path.join(dir, "comments.json");
    lastBodyPath = path.join(dir, "last-body.txt");
    markerPath = path.join(dir, "neonctl-started.marker");
    githubEnvPath = path.join(dir, "github_env.txt");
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
  function curlBin(opts: { deployedCommitSha: string; restoreSucceeds?: boolean }): FakeBin {
    const restoreSucceeds = opts.restoreSucceeds ?? true;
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
      ...extra,
    };
  }

  it("deploys, verifies, aliases, and reports DEPLOYED_PENDING_ACCEPTANCE when Vercel's own recorded commit matches PR_HEAD_SHA", () => {
    const env = baseEnv();
    fakeBinDir = makeFakeBinDir([ghBin(), neonctlBin(), npxBin(), curlBin({ deployedCommitSha: env.PR_HEAD_SHA }), vercelBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "deploy.sh"), fakeBinDir, env);
    expect(result.status).toBe(0);
    const log = readLog(logPath);
    expect(log.some((l) => l.includes("alias set") && l.includes("fake-deploy-12345"))).toBe(true);
    expect(log).toContain("CALL:POST");
    expect(readBody(lastBodyPath)).toContain("Deployed to Test");
  });

  it("(R868-3) fails closed and never aliases its own deployment when Vercel's own recorded commit does NOT match PR_HEAD_SHA, and still restores the baseline", () => {
    const env = baseEnv();
    fakeBinDir = makeFakeBinDir([
      ghBin(),
      neonctlBin(),
      npxBin(),
      curlBin({ deployedCommitSha: "0000000000000000000000000000000000000000" }),
      vercelBin(),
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

  it("(R868-2) a SIGTERM delivered to the whole process group mid-deploy (simulating a cancelled GitHub Actions run) still restores the baseline and reports a status", async () => {
    const env = baseEnv();
    fakeBinDir = makeFakeBinDir([
      ghBin(),
      neonctlBin({ hangOnBranchesGet: true }),
      npxBin(),
      curlBin({ deployedCommitSha: env.PR_HEAD_SHA }),
      vercelBin(),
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
    expect(exitCode).not.toBe(0);

    const log = readLog(logPath);
    expect(log.some((l) => l.includes("alias set") && l.includes("baseline-deploy"))).toBe(true);
    expect(log).toContain("CALL:POST");
    expect(readBody(lastBodyPath)).toContain("Acceptance failed");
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

  // Intercepts ownership-cli.mjs specifically (so the call is observable without any real GitHub
  // API access); delegates every OTHER invocation (recovery-decision.mjs, which is pure/safe) to
  // the real node binary, found at a fixed absolute path rather than via PATH search (PATH here
  // is restricted to fakeBinDir:/usr/bin:/bin, which does not contain this devcontainer's real
  // node — confirmed via `which node` -> /usr/local/bin/node).
  function nodeBin(opts: { ownershipGetJson?: string; ownershipGetFails?: boolean } = {}): FakeBin {
    const getJson =
      opts.ownershipGetJson ??
      '{"prNumber":null,"commitSha":null,"deploymentUrl":null,"workflowRunId":null,"status":"released","claimedAt":null}';
    return {
      name: "node",
      body: `
if [[ "$1" == *ownership-cli.mjs ]]; then
  COMMAND="$2"
  echo "ownership-cli:\${COMMAND}" >> "$GH_FAKE_LOG"
  case "$COMMAND" in
    get)
      ${opts.ownershipGetFails ? "exit 1" : `echo '${getJson}'`}
      ;;
    set)
      echo "ownership-cli:set:$3" >> "$GH_FAKE_LOG"
      ;;
    clear)
      : # no-op; the call itself is already logged above
      ;;
  esac
  exit 0
else
  exec /usr/local/bin/node "$@"
fi
`,
    };
  }

  it("(R868-5) claims Test-slot ownership, naming this PR and the verified deployed commit, after a successful deploy", () => {
    const env = baseEnv();
    fakeBinDir = makeFakeBinDir([ghBin(), neonctlBin(), npxBin(), curlBin({ deployedCommitSha: env.PR_HEAD_SHA }), vercelBin(), nodeBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "deploy.sh"), fakeBinDir, env);
    expect(result.status).toBe(0);
    const log = readLog(logPath);
    expect(log).toContain("ownership-cli:set");
    const setCall = log.find((l) => l.startsWith("ownership-cli:set:"))!;
    expect(setCall).toContain(`"prNumber":${env.PR_NUMBER}`);
    expect(setCall).toContain(`"commitSha":"${env.PR_HEAD_SHA}"`);
    expect(setCall).toContain(`"status":"owned"`);
  });

  it("(R868-5) clears Test-slot ownership after a successful restore to baseline", () => {
    const env = baseEnv();
    fakeBinDir = makeFakeBinDir([ghBin(), neonctlBin(), curlBin({ deployedCommitSha: env.PR_HEAD_SHA }), vercelBin(), nodeBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "restore-baseline-alias.sh"), fakeBinDir, env);
    expect(result.status).toBe(0);
    expect(readLog(logPath)).toContain("ownership-cli:clear");
  });

  it("(R868-5) a deploy still succeeds even if claiming ownership itself fails — the verified, aliased deployment is what matters, not the ownership record's own write", () => {
    const env = baseEnv();
    // No `node` fake at all here — the real node binary isn't on this restricted PATH, so the
    // ownership-claim call fails exactly like a real transient failure would; deploy.sh's
    // best-effort guard around that call must keep the script's own exit code at 0 regardless.
    fakeBinDir = makeFakeBinDir([ghBin(), neonctlBin(), npxBin(), curlBin({ deployedCommitSha: env.PR_HEAD_SHA }), vercelBin()]);
    const result = runScript(path.join(SCRIPT_DIR, "deploy.sh"), fakeBinDir, env);
    expect(result.status).toBe(0);
  });
});

describe("verify-recovery-ownership.sh — R868-5 integration (real recovery-decision.mjs, faked ownership/alias lookups)", () => {
  let fakeBinDir: string;
  let logPath: string;

  beforeEach(() => {
    const dir = mkdtempSync(path.join(tmpdir(), "acceptance-recovery-"));
    logPath = path.join(dir, "calls.log");
  });

  afterEach(() => {
    rmSync(fakeBinDir, { recursive: true, force: true });
  });

  function nodeBin(opts: { ownershipGetJson?: string; ownershipGetFails?: boolean }): FakeBin {
    const getJson = opts.ownershipGetJson ?? "{}";
    return {
      name: "node",
      body: `
if [[ "$1" == *ownership-cli.mjs ]]; then
  echo "ownership-cli:$2" >> "$GH_FAKE_LOG"
  ${opts.ownershipGetFails ? "exit 1" : `echo '${getJson}'`}
  exit 0
else
  exec /usr/local/bin/node "$@"
fi
`,
    };
  }

  function curlBin(aliasCommitSha: string | null): FakeBin {
    return {
      name: "curl",
      body: `
URL="$(echo "$*" | grep -o 'https://[^ ]*' | head -n1)"
if echo "$URL" | grep -q "/v13/deployments"; then
  ${aliasCommitSha === null ? "exit 1" : `echo '{"meta":{"githubCommitSha":"${aliasCommitSha}"}}'`}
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

  it("proceeds (exit 0) when this PR still owns the slot, matching Vercel's own alias metadata", () => {
    const env = baseEnv();
    fakeBinDir = makeFakeBinDir([
      nodeBin({ ownershipGetJson: '{"prNumber":868,"commitSha":"abc123"}' }),
      curlBin("abc123"),
    ]);
    const result = runScript(path.join(SCRIPT_DIR, "verify-recovery-ownership.sh"), fakeBinDir, env);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("proceed");
  });

  it("proceeds (exit 0) when nobody currently owns the slot", () => {
    const env = baseEnv();
    fakeBinDir = makeFakeBinDir([nodeBin({ ownershipGetJson: "{}" }), curlBin("whatever-baseline-sha")]);
    const result = runScript(path.join(SCRIPT_DIR, "verify-recovery-ownership.sh"), fakeBinDir, env);
    expect(result.status).toBe(0);
  });

  it("is stale (exit 2) when a different, newer PR owns the slot — never touches Vercel/Neon beyond the read-only alias lookup", () => {
    const env = baseEnv();
    fakeBinDir = makeFakeBinDir([
      nodeBin({ ownershipGetJson: '{"prNumber":900,"commitSha":"new-sha"}' }),
      curlBin("new-sha"),
    ]);
    const result = runScript(path.join(SCRIPT_DIR, "verify-recovery-ownership.sh"), fakeBinDir, env);
    expect(result.status).toBe(2);
    expect(result.stdout).toContain("stale");
  });

  it("is unknown (exit 1) when the ownership record cannot be read at all", () => {
    const env = baseEnv();
    fakeBinDir = makeFakeBinDir([nodeBin({ ownershipGetFails: true }), curlBin("whatever")]);
    const result = runScript(path.join(SCRIPT_DIR, "verify-recovery-ownership.sh"), fakeBinDir, env);
    expect(result.status).toBe(1);
  });

  it("is unknown (exit 1) when the ownership record disagrees with Vercel's own alias metadata", () => {
    const env = baseEnv();
    fakeBinDir = makeFakeBinDir([
      nodeBin({ ownershipGetJson: '{"prNumber":868,"commitSha":"record-sha"}' }),
      curlBin("different-alias-sha"),
    ]);
    const result = runScript(path.join(SCRIPT_DIR, "verify-recovery-ownership.sh"), fakeBinDir, env);
    expect(result.status).toBe(1);
    expect(result.stdout).toContain("unknown");
  });
});
