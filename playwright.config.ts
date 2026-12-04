import { defineConfig, devices } from "@playwright/test";

const DEFAULT_BASE_URL = "https://test.matchboard.football";
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? DEFAULT_BASE_URL;

if (baseURL.includes("app.matchboard.football")) {
  throw new Error(
    "playwright.config.ts: baseURL must never point at production (app.matchboard.football). " +
      "Layer 2 browser acceptance testing runs against the Test slot or a local dev server only.",
  );
}

// ADR-0153: test.matchboard.football now lives on the `matchboard` project's `test` Custom
// Environment, which Vercel's SSO Deployment Protection does not exempt the way it exempts a
// project's Production custom domain (confirmed live) — every request gets redirected to
// Vercel's own login page (302) without this header. Not required against a local dev server,
// which has no Vercel deployment protection at all.
const vercelAutomationBypassSecret = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
const extraHTTPHeaders = vercelAutomationBypassSecret
  ? {
      "x-vercel-protection-bypass": vercelAutomationBypassSecret,
      "x-vercel-set-bypass-cookie": "true",
    }
  : undefined;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  // 1, not 2: confirmed live in CI (2026-08-24) that 2 workers running round-generation-heavy
  // specs concurrently (round-mutation.spec.ts, live-reporting.spec.ts, follow-live.spec.ts —
  // each triggers a full round-level generation transaction) can exhaust the target Neon
  // branch's transaction capacity: `PrismaClientKnownRequestError: Transaction API error: Unable
  // to start a transaction in the given time` (P2028), pulled from the deployment's Vercel
  // runtime logs. This hit hardest against test-acceptance.yml's freshly forked, smaller-capacity
  // per-PR child branch, but the risk isn't specific to that branch's sizing — it's concurrent
  // heavy transactions against one Postgres instance, so this applies to ci-checks.yml's run
  // against the persistent Test branch too. Serializing removes the contention outright at the
  // cost of roughly doubling wall-clock time (~10min -> ~20min observed) — a correctness/speed
  // trade worth taking over intermittent, hard-to-diagnose failures with no useful error surfaced
  // to the test itself (this one only became visible via direct Vercel log access, not from
  // Playwright's own output).
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    ...(extraHTTPHeaders ? { extraHTTPHeaders } : {}),
  },
  projects: [
    {
      name: "setup",
      testMatch: /auth\.setup\.ts/,
    },
    // B08 W5 remediation (independent review, section 11 "Browser-based acceptance coverage") —
    // `/dev/ui-lab` is explicitly no-auth/no-org-context/no-database (`src/app/dev/ui-lab/
    // layout.tsx`'s own doc comment), so this project deliberately has no `dependencies: ["setup"]`
    // and no `storageState` — it needs neither, and inheriting the coach persona's auth cookies
    // would only risk masking a real auth-independence regression. Points at the SAME local
    // `next dev` server `scripts/ui-lab-visual-review.mjs` already starts in CI
    // (`.github/workflows/ui-lab-visual-review.yml`), never the shared Test slot or production —
    // `UI_LAB_BASE_URL`/`PLAYWRIGHT_BASE_URL` both default to that same local port for consistency
    // with the capture script's own env var.
    //
    // Deliberately excluded from `npm run test:e2e`'s own `--project` list (package.json) — that
    // script backs both `ci-checks.yml`'s post-merge smoke job and `test-acceptance.yml`'s
    // functional-acceptance job, neither of which starts a local dev server, so a bare `playwright
    // test` picking this project up by default produces `ERR_CONNECTION_REFUSED` at
    // localhost:3333 (confirmed live in test-acceptance.yml's run for this PR, 2026-11-09).
    // `ui-lab-visual-review.yml` is the only workflow that should ever run it, and already does so
    // explicitly via `--project=ui-lab-b08`.
    {
      name: "ui-lab-b08",
      use: {
        ...devices["Desktop Chrome"],
        baseURL: process.env.UI_LAB_BASE_URL ?? process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3333",
      },
      testMatch: /ui-lab-b08\.spec\.ts/,
    },
    // Gate C W1 (C01-C03 Today) — same no-auth/no-org-context/no-database rationale and same
    // local dev-server target as `ui-lab-b08` above; its own project (rather than widening
    // `ui-lab-b08`'s own `testMatch`) so each wave's Playwright project stays named after and
    // scoped to its own spec file, the same "no hidden coupling between waves" convention
    // `scripts/ui-lab-visual-review.mjs` already uses for its own capture smoke-viewport sets.
    {
      name: "ui-lab-gate-c",
      use: {
        ...devices["Desktop Chrome"],
        baseURL: process.env.UI_LAB_BASE_URL ?? process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3333",
      },
      testMatch: /ui-lab-gate-c\.spec\.ts/,
    },
    // Gate D W1 remediation — same no-auth/no-database rationale and same local dev-server target
    // as the Gate C project above; its own project, scoped to its own spec file, same convention.
    {
      name: "ui-lab-gate-d",
      use: {
        ...devices["Desktop Chrome"],
        baseURL: process.env.UI_LAB_BASE_URL ?? process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3333",
      },
      testMatch: /ui-lab-gate-d\.spec\.ts/,
    },
    // Gate E W1 (E01 League) — same no-auth/no-database rationale and same local dev-server
    // target as the Gate C/D projects above; its own project, scoped to its own spec file, same
    // convention.
    {
      name: "ui-lab-gate-e",
      use: {
        ...devices["Desktop Chrome"],
        baseURL: process.env.UI_LAB_BASE_URL ?? process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3333",
      },
      testMatch: /ui-lab-gate-e\.spec\.ts/,
    },
    // Shared Match Presentation correction (issues #852/#853) — same no-auth/no-database
    // rationale and same local dev-server target as the Gate C/D/E projects above; its own
    // project, scoped to its own spec file, same convention. Not a Gate wave.
    {
      name: "ui-lab-scorebook-match-row",
      use: {
        ...devices["Desktop Chrome"],
        baseURL: process.env.UI_LAB_BASE_URL ?? process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3333",
      },
      testMatch: /scorebook-match-row-regression\.spec\.ts/,
    },
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        storageState: "e2e/.auth/coach.json",
      },
      dependencies: ["setup"],
      // authz-failure.spec.ts asserts what a restricted VIEWER-role persona is denied — running
      // it under the full-access coach persona would make its "denied" assertions false. It runs
      // only under the "chromium-viewer" project below (ADR-0078). mobile-critical.spec.ts is a
      // compact-viewport-only contract — it runs under the two mobile-critical-* projects below.
      testIgnore: [
        /authz-failure\.spec\.ts/,
        /mobile-critical\.spec\.ts/,
        /ui-lab-b08\.spec\.ts/,
        /ui-lab-gate-c\.spec\.ts/,
        /ui-lab-gate-d\.spec\.ts/,
        /ui-lab-gate-e\.spec\.ts/,
        /scorebook-match-row-regression\.spec\.ts/,
        // Test Acceptance Recovery, Round 3 (R868-4): needs the coach-multi-ab persona (real
        // access to two organisations) to exercise the actual cross-organisation, same-cookie-jar
        // scenario — running it under single-organisation coach-all-a as well would be redundant
        // at best and silently non-representative at worst. See "chromium-multi-org" below.
        /org-slug-cookie-tabs\.spec\.ts/,
      ],
    },
    {
      name: "chromium-viewer",
      use: {
        ...devices["Desktop Chrome"],
        storageState: "e2e/.auth/viewer.json",
      },
      dependencies: ["setup"],
      testMatch: /authz-failure\.spec\.ts/,
    },
    {
      name: "chromium-multi-org",
      use: {
        ...devices["Desktop Chrome"],
        storageState: "e2e/.auth/coach-multi-ab.json",
      },
      dependencies: ["setup"],
      testMatch: /org-slug-cookie-tabs\.spec\.ts/,
    },
    // Phone/tablet viewport matrix (Phase 2.18) — scoped to accessibility.spec.ts only, not
    // every spec: the point is catching responsive/adaptive-layout a11y issues at real device
    // sizes, not redundantly re-running mutation/business-logic specs across viewports for no
    // accessibility benefit.
    //
    // Deliberately built from Desktop Chrome + a manual viewport/touch override rather than
    // devices["iPhone 13"]/["iPad Mini"] — those presets default to WebKit, a browser engine
    // this repo's CI never installs (only `npx playwright install --with-deps chromium` — see
    // docs/development/browser-acceptance-testing.md). What actually matters for this matrix is
    // viewport size + touch/mobile flags, not literally using Safari's engine, and this keeps
    // every project on the one browser engine CI already has.
    {
      name: "accessibility-phone",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        storageState: "e2e/.auth/coach.json",
      },
      dependencies: ["setup"],
      testMatch: /accessibility\.spec\.ts/,
    },
    {
      name: "accessibility-tablet",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 768, height: 1024 },
        isMobile: true,
        hasTouch: true,
        storageState: "e2e/.auth/coach.json",
      },
      dependencies: ["setup"],
      testMatch: /accessibility\.spec\.ts/,
    },
    // Bounded compact-viewport critical-flow suite (ADR-0124 §8). Two engines only:
    // Chromium at 390×844, and WebKit at an iPhone-like compact viewport — the one place this
    // repo's CI installs WebKit, scoped to just this spec (see
    // docs/development/browser-acceptance-testing.md). Nothing else runs on WebKit.
    {
      name: "mobile-critical-chromium",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        storageState: "e2e/.auth/coach.json",
      },
      dependencies: ["setup"],
      testMatch: /mobile-critical\.spec\.ts/,
    },
    {
      name: "mobile-critical-webkit",
      use: {
        // iPhone 13 preset → WebKit engine + 390×664 compact viewport + touch/mobile flags.
        ...devices["iPhone 13"],
        storageState: "e2e/.auth/coach.json",
      },
      dependencies: ["setup"],
      testMatch: /mobile-critical\.spec\.ts/,
    },
  ],
});
