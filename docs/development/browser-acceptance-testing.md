# Browser acceptance testing (Layer 2)

Matchboard's testing model has three layers: Layer 1 (lint/typecheck/unit/component tests — the
existing `npm test`), Layer 2 (Playwright functional validation in a real browser — this
document), Layer 3 (agent-driven exploratory UX inspection via the `browser-testing-with-devtools`
skill — a documented process, not automated code).

See `docs/adr/0069-browser-acceptance-testing-layer2.md` for why Layer 2 targets the hosted Test
slot directly rather than a locally-started server, and for the exact Auth.js login protocol
`e2e/auth.setup.ts` drives.

## Current scope

Smoke, accessibility, one mutation/persistence flow, and expected-authorization-failure coverage
(see ADR-0078 for the mutation/authz-failure design):

- `e2e/smoke.spec.ts` — unauthenticated redirect to `/signin`, authenticated landing resolves to
  the Today page, one core navigation (League), no console errors.
- `e2e/accessibility.spec.ts` — `@axe-core/playwright` (WCAG 2.2 AA, superset of 2.1 A/AA) against
  Today, League, Players, Opponents, and Round Board. Runs under three Playwright projects
  (`chromium` desktop, `accessibility-phone` at 390×844, `accessibility-tablet` at 768×1024) —
  the phone/tablet viewport matrix, scoped to this one spec rather than every spec (Phase 2.18:
  the goal is catching responsive-layout a11y issues at real device sizes, not redundantly
  re-running mutation/business-logic specs across viewports).
- `e2e/mobile-critical.spec.ts` — bounded compact-viewport critical-flow suite (ADR-0124 §8):
  fixed bottom nav + the five primary destinations, no page-level horizontal scroll on the
  primary surfaces, Today → next action, League → round board, compact Round Board one-match
  selector + URL-backed `?match=`, Players → player detail. Runs under **two** projects —
  `mobile-critical-chromium` (390×844) and `mobile-critical-webkit` (iPhone-13 preset, **WebKit**
  engine, 390×664). This is the **only** WebKit coverage in the repo, and CI installs the WebKit
  binary (`npx playwright install --with-deps chromium webkit`) solely for it. Navigation/layout
  focused and defensive — data-dependent assertions `test.skip()` when the shared Test slot lacks
  the precondition, to stay low-flake.
- `e2e/round-mutation.spec.ts` — regenerates real draft selections for a round, verifies they
  persisted (a player chip on the Round Board), then clears them back to an empty draft.
  Deliberately self-cleaning, safe to run repeatedly against the shared Test slot.
- `e2e/authz-failure.spec.ts` — runs under a separate `chromium-viewer` project as `viewer-a` (a
  real VIEWER-role persona): asserts creating a team is denied and never persisted, and asserts
  cross-organisation access (Org B) is denied and leaks no Org B data.
- `e2e/live-reporting.spec.ts` — creates a throwaway finalized match (see
  `e2e/helpers/live-match-fixtures.ts`), then covers the real live-reporting flow: start session,
  record a goal, verify the scoreboard updates, finish cleanly; and a regression test for the
  2026-08-24 score data-integrity fix (`handleEndSession` in `live-match-client.tsx`) — going
  offline mid-session, recording an event, and confirming "Finish live reporting" refuses to end
  the session and lose the event, then succeeds once back online.
- `e2e/follow-live.spec.ts` — a genuine two-actor scenario: the reporting coach (`coach-all-a`)
  starts a live session; a second, distinct login (`coach-a1`, GROUP_COACH on the same group,
  opened via `browser.newContext({ storageState: "e2e/.auth/coach-a1.json" })`) opens "Follow
  live" for the same match and asserts the connection actually reaches the Cloudflare Durable
  Object over a real WebSocket, and that an event the reporter records actually arrives.
- `e2e/post-match-evidence-parity.spec.ts` (Event Evidence Parity programme, ADR-0104) — reuses
  `live-match-fixtures.ts`'s create/finalize/live-report/end-session flow, then goes one step
  further than `live-reporting.spec.ts` stops (accepting the native `window.confirm()` and
  clicking "Complete report") to assert the report reaches `LOCKED` — proving
  `runPostMatchLearning()` runs to completion through the real UI, not just via direct
  domain-function calls in a unit/integration test. League only; no Event-side equivalent yet
  (Event has no fixture helper analogous to `createFinalizedLiveTestMatch` — see ARR-0034).

Unlike `round-mutation.spec.ts`, the live-reporting/follow-live specs cannot be made
self-cleaning — finalizing creates real selections and (once a session ends) a permanent
`PostMatchReport`, with no "delete match" UI action. Each test creates its own throwaway match
(unique opponent name, and deliberately spread across a wide randomized *future* date range —
see the comment in `live-match-fixtures.ts` for why matches dated "today" collided with each
other's player pool in round-level generation) rather than mutating the shared canonical seed
dataset. This is accepted as ongoing accumulation in the shared Test dataset.

**Live match reporting and CSP** — while building this coverage (2026-08-24), a Playwright
console listener caught the real root cause of both the "Follow live" `Connection problem` UI
state and reporting-coach events occasionally getting stuck in `Sync issue — data saved locally`:
the app's own Content-Security-Policy `connect-src` directive (`src/lib/security/csp.ts`) never
listed the Cloudflare Worker's WebSocket origins (`wss://realtime.matchboard.football`,
`wss://realtime-test.matchboard.football`) when the live-match-realtime-programme shipped, so the
*browser itself* silently blocked every connection attempt regardless of server-side
correctness. Fixed by adding both origins to `connect-src`; confirmed live in CI that the
connection now succeeds (the "Live" connected-state check in `follow-live.spec.ts` passes).

Two further bugs surfaced only once the CSP fix let these specs run past the connection step,
both fixed the same day: `follow-live.spec.ts` asserted rendered text that
`follow-live-client.tsx` could never produce (`"goal for us"` vs. the actual `"goal for"` —
`eventType.replaceAll("_", " ").toLowerCase()`), and `live-reporting.spec.ts`'s sync wait only
checked that "syncing…" text had disappeared, which is a false positive when an attempt instead
lands in the terminal `Sync issue` error state — `waitForEventsToSync()` in
`live-match-fixtures.ts` now polls for both states and actively nudges a retry (dispatching the
same `"online"` window event the app's own reconnect handler listens for) rather than trusting
the pending state's mere absence.

**A fourth, far more significant bug surfaced after all of the above were fixed and
`waitForEventsToSync` still timed out even on a plain online run with no offline simulation at
all**: every goal recorded without an immediately-attributed scorer had been silently failing
server validation and getting permanently stuck in `Sync issue`, since the very first commit that
introduced the live-match data layer. `live-match-client.tsx`'s `handleGoalFor` records `GOAL_FOR`
immediately with no `playerId` by design — attribution is a separate, optional `SCORER_SET` event
recorded later if/when the coach picks a scorer from the "Who scored?" sheet ("Skip" is a
supported, intentional choice) — but `GOAL_FOR` was also listed in
`LIVE_EVENT_TYPES_THAT_REQUIRE_PLAYER`, so `validateLiveEventInput` rejected every one of those
calls outright. Found by adding a temporary `page.on("response", ...)` listener locally (against a
live deployment, for fast iteration — see "Debugging a failing run" below) and reading the actual
`recordEvent` response body: `{"success":false,"error":"Event type GOAL_FOR requires a playerId"}`.
Fixed by removing `GOAL_FOR` from the required-player set; see the fix commit and
`src/lib/live-match/live-match-types.ts` for detail.

A third, unrelated bug also surfaced under CI's `fullyParallel`/2-worker concurrency: the shared
fixture identified "my" newly created round by assuming it was always the first card in
`/rounds`' org-wide, `createdAt desc`-ordered list — true for a single test running alone, but
not guaranteed once multiple specs create matches concurrently against the same shared,
unbounded, never-cleaned org. The fixture now locates the round by its rendered ISO week label
instead (the round card shows no opponent/match-identifying text, only the week label), which is
specific to the match this fixture just created regardless of what other tests are doing
concurrently.

**Round-generation transaction contention (`playwright.config.ts`'s `workers: 1`)** — even after
the fix above, CI still failed: `round-mutation.spec.ts`'s own pre-existing, unrelated round
lookup came up empty, and the round board crashed outright with a redacted "Server Components
render" error (React digest, no detail in the Playwright output). `vercel logs` against the
failed run's still-live ephemeral preview deployment (found via the CI job log's `Deployment:
<url>` line) surfaced the real, unredacted error: `PrismaClientKnownRequestError: Transaction API
error: Unable to start a transaction in the given time` (P2028). Each of `round-mutation.spec.ts`,
`live-reporting.spec.ts` (2 tests), and `follow-live.spec.ts` triggers a full round-level
generation transaction (AGENTS.md: per-match core selection, support resolution, conflict
resolution, development routing, squad repair, validation, policy evaluation); with 2 Playwright
workers, several of these could be mid-generation at once. Dropping CI to `workers: 1` reduces
that contention (roughly doubles wall-clock time, ~10min → ~20min observed) and is worth keeping
regardless, but investigating *why* transaction pressure was severe enough to matter at all led to
a much bigger finding: this per-PR run wasn't actually hitting its own isolated Neon branch in the
first place — it (and, it turned out, every PR before it) was mutating the shared, persistent
`test` branch, the same one every *other* concurrent PR's run and `ci-checks.yml`'s post-merge job
also use. See ARR-0024 and ADR-0075's History for the full record and fix (a missing checkout
`ref:`, causing Vercel's git-metadata branch-scoped env var selection to silently fail). `workers:
1` remains a reasonable safety margin against a freshly forked child branch's smaller initial
compute allocation, but the *cross-PR* contention is what the isolation fix actually addresses.

**Not yet implemented** — explicitly flagged, not silently missing:

- Team-creation mutation coverage — there is currently no UI-driven way to delete or archive a
  team (`deleteTeamAction` exists in `src/app/(app)/teams/actions.ts` but no component calls
  it), so a create-team e2e flow would leave permanent residue in the shared local Test dataset.
  Add this once team deletion/archival has a UI entry point.
- Finalizing selections as a mutation flow (round generate/clear is covered; finalize/un-finalize
  round-trip coverage is a natural next slice once prioritized).
- Broader mutation/persistence-flow coverage beyond the one round-generation flow — accessibility
  coverage now includes Today/League/Players/Opponents/Round Board (see above), but mutation
  flows for those pages are still only the one round-mutation spec.
- Running against a locally-started server in CI (currently CI runs against the hosted Test
  slot only — see the ADR for why).

## Running locally

```bash
npm run test:e2e
```

Requires `TEST_AGENT_AUTH_SECRET` in your environment, matching the value configured on the
`https://test.matchboard.football` deployment (find it in the `matchboard` Vercel project's
`test` Custom Environment settings — see ADR-0153 — or ask whoever manages that project; it is
never committed or documented here). Against the hosted Test slot, also requires
`VERCEL_AUTOMATION_BYPASS_SECRET` (Vercel's "Protection Bypass for Automation" value for the
`matchboard` project) — the `test` Custom Environment is behind Vercel's SSO Deployment
Protection, which (confirmed live) does not exempt a non-Production Custom Environment's domain
the way it exempts a project's Production domain, so every request gets redirected to Vercel's
own login page without it. By default this targets the hosted Test slot; to run against a local
dev server instead (where neither secret is needed, since a local server has no Vercel
deployment protection at all):

```bash
PLAYWRIGHT_BASE_URL=http://localhost:3333 TEST_AGENT_AUTH_SECRET=... npm run test:e2e
```

(the local server needs `TEST_AGENT_AUTH_ENABLED=true` and a matching `TEST_AGENT_AUTH_SECRET`
of its own — see `docs/adr/0066-test-auth-and-canonical-dataset.md`).

`playwright.config.ts` hard-refuses any `baseURL` containing `app.matchboard.football` — Layer 2
must never run against production.

Via Swamp (see `docs/development/swamp-workflows.md`):

```bash
swamp --no-telemetry model method run verify-browser-acceptance execute \
  --input env.TEST_AGENT_AUTH_SECRET='<secret>' \
  --input env.VERCEL_AUTOMATION_BYPASS_SECRET='<bypass-secret>'
```

First run downloads the browser binaries if not already cached (WebKit is needed only for
`e2e/mobile-critical.spec.ts`):

```bash
npx playwright install --with-deps chromium webkit
```

## Debugging a failing run

```bash
npm run test:e2e:ui
```

opens Playwright's UI mode for step-by-step replay. `playwright-report/` (gitignored) has the
HTML report after any run; `trace: "on-first-retry"` in the config means a trace file is captured
automatically once a test has failed once.

In CI, both the `e2e` job (`ci-checks.yml`) and `test-acceptance.yml`'s Playwright step upload
`test-results/` (screenshots, traces, `error-context.md` for every failure) as a
`playwright-results-<run-id>` build artifact, 5-day retention, regardless of outcome — added
2026-08-24 after a flaky-fixture failure took a full debugging cycle to diagnose from the console
log's text summary alone, with no screenshot or trace available. Download via the run's Actions
summary page or `gh run download <run-id> -n playwright-results-<run-id>`.

Next.js redacts Server Component render error messages in production builds down to a generic
`Minified React error #441` with an opaque digest — exactly what the deploy target runs, so
`error-context.md`/screenshots alone won't show the real error for a server-side crash. If the
failed run's deployment step logged a `Deployment: <url>` line (both `deploy.sh` and CI's own
`vercel deploy` steps do) and the deployment hasn't been torn down yet, `vercel logs <url>`
retrieves real runtime error logs (unredacted) for that specific ephemeral deployment — this is
how the 2026-08-24 `P2028` transaction-timeout root cause below was actually found, after the
Playwright output alone gave nothing but the redacted digest.

**Fast local iteration against a live deployment** — waiting for a full CI run (~10-20 minutes:
deploy + browser install + the whole serialized suite) to debug one failing spec is slow. Once a
PR's deploy step has run at least once, `test.matchboard.football` is already aliased to that
exact commit's build — run just the failing spec directly against it locally instead of waiting
on CI again:

```bash
PLAYWRIGHT_BASE_URL=https://test.matchboard.football TEST_AGENT_AUTH_SECRET=<secret> \
  VERCEL_AUTOMATION_BYPASS_SECRET=<bypass-secret> \
  npx playwright test e2e/live-reporting.spec.ts -g "start live reporting" \
  --project=chromium --retries=0 --reporter=list --workers=1
```

This turns a ~2-minute local loop instead of a ~20-minute CI round trip. Caveats: (1) hitting a
raw `*.vercel.app` preview URL directly (rather than the aliased custom domain) fails with an
HTML deployment-protection page instead of a JSON auth response — always go through the alias;
(2) `VERCEL_AUTOMATION_BYPASS_SECRET` is required even against the aliased custom domain
(ADR-0153) — unlike before that ADR, the domain's own Deployment Protection exemption no longer
applies now that it sits on a Custom Environment rather than a project's Production target; (3)
this shares the same isolated per-PR Neon branch as any CI run currently using it, so avoid
running both at once (the transaction contention this section already describes applies here too).
For genuinely opaque failures, add a temporary `page.on("response", ...)` listener to log response
bodies (Next.js Server Action responses are RSC-stream-encoded, but the actual `{"success":
false, "error": "..."}` payload is still readable in the raw text) — this is how the `GOAL_FOR`
bug two sections up was actually found, after `vercel logs` alone wasn't the right tool (that PR's
build was fine; the bug was in application logic, not deployment). Remove such instrumentation
before committing — it's a debugging aid, not permanent test code.

## CI

A separate `e2e` job in `.github/workflows/ci-checks.yml` (named "Browser Acceptance Tests") runs
**only on `push`** (post-merge), not on `pull_request` — pre-merge PR-level Playwright validation
is `test-acceptance.yml`'s job instead, which deploys the PR commit to an isolated per-PR Neon
branch and Vercel preview and aliases `test.matchboard.football` to it for the duration of the
run (ADR-0075), rather than racing the shared hosted Test slot against whatever other PR might be
running at the same time. The `ci-checks.yml` job serves post-merge smoke validation against the
just-restored baseline instead, using a `TEST_AGENT_AUTH_SECRET` GitHub Actions secret. The job is
decoupled from `build`'s `needs:` (a slow/flaky Test-slot-dependent job shouldn't block the build
check).

### Keeping the persistent test branch migrated

Each PR's `test-acceptance.yml` deploy forks an isolated Neon *child* branch from the
persistent `test` branch and migrates only that child (ADR-0075) — nothing ever migrated the
parent branch itself until `.github/workflows/test-db-migrate.yml` was added
(2026-08-23, see ADR-0075's History). That workflow runs `prisma migrate deploy` against the
persistent branch automatically after every CI success on `main`. If a fresh per-PR fork or a
local devcontainer run (pointed at the same branch via ambient `TEST_DATABASE_URL`) starts
failing with `type "X" does not exist` or similar schema-mismatch errors across many unrelated
specs, suspect this branch falling behind before assuming a real regression — check whether
`test-db-migrate.yml` has run recently and successfully.

That workflow only ever migrates schema — it never reseeds data. If the persistent branch's
canonical dataset itself becomes corrupted (e.g. a crashed seed run leaving partial data —
this happened for real, 2026-08-23, see ADR-0075's History), the fix is the `restore-test-baseline`
swamp procedure (`docs/development/swamp-workflows.md`), not this workflow.

The job deliberately does **not** set `BYPASS_AUTH` — see ARR-0021
(`docs/arr/0021-ci-bypass-auth-env-var-residue.md`), which records that other CI/test config
files still do despite ADR-0067 stating the mechanism was fully removed. Don't copy that pattern
into future jobs either.

## Test-slot ownership model

The shared Test environment (`test.matchboard.football`, the single Vercel Custom Environment
ADR-0153 converged on) is a single physical resource multiple PRs' acceptance runs can compete
for. This section describes the **current** model that keeps that competition safe; the "Known
incident" entries below record how each piece of it was found and fixed, in order, but this
section is the one to read for how the system behaves today — it is not a changelog.

**The primary invariant: every operation that changes the shared Test environment must prove it
is authorized to change the current ownership state.** `test-slot` concurrency
(`.github/workflows/test-acceptance.yml`'s workflow-level `concurrency: group: test-slot`, shared
with `test-db-migrate.yml`'s baseline-redeploy job and `visual-review-deploy.yml`) only prevents
two operations from running *at the same instant* — it does not, by itself, prove that an
operation running now still targets the attempt that actually owns the slot by the time it runs.
**Concurrency is necessary but not sufficient; it is not a substitute for the ownership check
below, and no operation should rely on it alone.**

### Acceptance attempt identity

A PR number and commit SHA are not enough to identify one acceptance attempt: an interrupted run,
re-labeled and re-run, can share both with its own later, successful retry. The full identity
tracked everywhere ownership is claimed, checked, or reported is:

```
{ prNumber, workflowRunId, workflowRunAttempt, commitSha, deploymentUrl, status, claimedAt }
```

`status` is one of `"transitioning"` (claimed before any shared mutation, commit/deployment
fields still unknown — see "Ownership transfer" below), `"owned"` (verified, the slot genuinely
serves this exact attempt), or `"released"` (nobody owns it). This record is stored the same way
the Visual Authority Gate's own, **separate** Test-slot lease is (a well-known GitHub Issue
holding one fenced JSON block — `GITHUB_TOKEN` cannot write repository Variables at all) but is
never the same record; see `acceptance-ownership.mjs`'s own header comment for why conflating the
two would make one feature's release look like the other's.

### Ownership transfer (`deploy.sh`)

Claiming ownership is two-phase: a `"transitioning"` record (just `prNumber` +
`workflowRunId`/`workflowRunAttempt`) is written and verified *before* any shared resource (the
Neon branch, the `DATABASE_URL`/`DIRECT_URL` env vars, the alias) is touched, so an interruption
anywhere in the deploy never leaves Test genuinely serving a PR's deployment with no ownership
record reflecting it. Only once the deployment is verified against `PR_HEAD_SHA` and aliased is
the record promoted to `"owned"` with the real commit/deployment identity — and that promotion is
itself write-then-read-back verified, failing closed (restoring the baseline) on any mismatch,
never best-effort. If a *different* PR's record still says `"owned"` at that exact point (which,
by construction of the concurrency lock serializing whole job runs, can only mean that PR's own
functional acceptance genuinely passed), its status comment is updated to `ACCEPTED_SUPERSEDED` —
its historical acceptance result is preserved, but it no longer claims to be the current occupant.

**Before claiming anything, the existing ownership state must itself be trustworthy.** `deploy.sh`
never captures "whatever `getOwnership()` happened to return" as the previous state — a read
failure (a transient GitHub API error, a search-API denial, a malformed record) must never be
mistaken for a verified empty slot, since both can otherwise look identical. Instead it runs the
same ownership-diagnostic-plus-alias-metadata check `cleanup.sh` and manual recovery already rely
on (`verify-recovery-ownership.sh` → `decideRestoreBaseline`, with a PR-level-only request for its
own number) and only proceeds on a trustworthy outcome:

- a **verified existing owner** (its own prior record, or a different PR's — either way, a real,
  `"found"` record), captured as the previous state to protect;
- a **verified unowned baseline** (no record, or an explicit release, independently confirmed
  against Vercel's own alias metadata — never assumed from the ownership record alone); or
- **unknown** — the read failed, is malformed, or disagrees with the observed environment. The
  deployment refuses to claim ownership or mutate any shared resource on top of an untrustworthy
  picture of what it would be displacing.

**Failure during the transfer is mutation-phase-aware, not a single blanket restore, and that
phase survives past this one process.** `deploy.sh` tracks, in a small, explicit `MUTATION_PHASE`
value, how far a run actually got before failing: `BEFORE_SHARED_MUTATION` → `TRANSITION_CLAIMED`
→ `PARTIAL_SHARED_MUTATION` → `DEPLOYMENT_ALIASED` → `OWNERSHIP_VERIFIED`. This is written to
*both* the current shell's own exported environment (for its own failure trap's same-process
child) *and* `$GITHUB_ENV`, the file GitHub Actions itself applies to every later step's
environment in the same job — a plain `export` alone is invisible across that step boundary, and
the acceptance-deploy job's own later catch-all step ("On any failure or cancellation, restore
Test slot to main baseline") always runs whenever `deploy.sh`'s own step reports failure, which it
always does once its trap fires, regardless of how that trap's own recovery went. Without this,
the workflow's later step would always fall back to assuming full mutation had occurred, including
right after the trap had already correctly preserved a previous owner — undoing that correct
preservation moments later.

A failure in `BEFORE_SHARED_MUTATION` or `TRANSITION_CLAIMED` has, by construction, never touched
the shared alias or env vars at all — only the (separate, per-PR) ownership record is at risk of
being left in a stray state — so the failure handler delegates to
`reconcile-ownership-after-early-failure.sh` instead of running a full restore: it independently
re-verifies, via Vercel's own deployment metadata for the alias (never a database connection
string), that whatever `deploy.sh` captured as the genuinely previous owner
(`PREVIOUS_OWNERSHIP_JSON`, read *before* the transitioning claim, also persisted via
`$GITHUB_ENV`) still matches what Test actually serves, and only then writes that record back —
reconciling this attempt's own stray claim without evicting a previous owner's still-valid
deployment. Even the "nobody owned it" case is re-verified, not trusted from the snapshot alone:
before clearing a stray claim, this script re-confirms Test's *current* alias still verifiably
serves the baseline, since the snapshot that said "released" could itself have been an unreliable
read rather than a genuinely verified empty slot. If verification cannot be made (no previous
owner was captured, the previous owner's own record wasn't itself `"owned"`, the alias no longer
matches it, or the "no owner" case's own re-check fails), it reports an explicit, honest
recovery-required condition rather than guessing — it never silently writes a `"released"` record
over genuine uncertainty, and never reports a restoration that did not happen (see "Distinct
preservation and restoration statuses" below). A failure from `PARTIAL_SHARED_MUTATION` onward
(the env vars and/or alias may already be mid-mutation, a genuinely broken hybrid state) still
runs the full, verified restore-to-baseline path unchanged.

**A second recovery attempt in the same job never repeats, or conflicts with, the first.**
Alongside `MUTATION_PHASE`, a `RECOVERY_RESULT` value (`SUCCEEDED` or `FAILED`) is written to
`$GITHUB_ENV` by whichever invocation actually completes a recovery action. The workflow's later
catch-all step reads this first: `SUCCEEDED` means skip entirely (an earlier invocation — the
deploy step's own trap — already established the right end state); anything else means still
attempt recovery, using the SAME persisted `MUTATION_PHASE` to choose the right action, never a
blind retry of a destructive default. `MUTATION_PHASE` being entirely absent from `$GITHUB_ENV` (never
written at all) means `deploy.sh`'s own step never started running in the first place — an earlier
job step (checkout, `npm ci`, the docs-only check) failed first, so nothing shared could possibly
have been touched, and the correct action is to do nothing destructive at all, not fall back to a
full restore.

### Safe deletion of a PR's isolated Neon branch

Restoring the shared alias/env vars safely (the decision above) and deleting a *specific* PR's
isolated Neon branch safely are two different questions, answered by two independent decisions —
`cleanup.sh` consults both, never treating one as a proxy for the other. A `STALE` restore
decision only establishes that a *different* PR or attempt is **recorded** as the current owner;
it does not by itself prove that owner's own transition has reached the point of actually
repointing `DATABASE_URL`/`DIRECT_URL` away from the branch under consideration — a `"transitioning"`
record is written before any shared resource is touched, so the previous owner's branch can still
be exactly what Test serves even while a different PR is recorded as about to take over.

`recovery-decision.mjs`'s `decideNeonBranchDeletion` answers the narrower question directly: a
branch is reported `SAFE_TO_DELETE` only when the current owner's own transition is **both**
recorded as `"owned"` **and** independently confirmed against Vercel's own alias metadata (never
inferred from the ownership record or the alias commit alone, and never from reading a database
connection string, which would expose credentials). Anything short of that — a `"transitioning"`
owner, a disagreement between the two evidence sources, an unreadable ownership record, or an
unresolved alias — reports `IN_USE` or `UNKNOWN`, and `cleanup.sh` does not delete. A known,
explicitly accepted limitation: this still relies on the structural invariant that every known
code path in this repo changes the alias and the env vars together, never one without the other —
there is no credential-free way to directly confirm the env vars' own current value, so a
hypothetical future code path that broke that pairing would not be caught by this check.

### Normal PR-close cleanup and manual recovery (the shared decision)

Both PR-close cleanup (`cleanup.sh`, triggered automatically by GitHub's `closed` event) and
manual recovery (the `acceptance-manual-recovery` workflow job, human-triggered) restore the
shared slot to baseline — and both go through the exact same decision function,
`recovery-decision.mjs`'s `decideRestoreBaseline`, via the shared `verify-recovery-ownership.sh`.
Neither encodes its own, separately-reasoned ownership rule. The only difference between the two
callers is the identity they assert: PR-close cleanup only ever knows its own PR number (the
`closed` event carries no attempt identity), so it asserts PR-level identity only; manual recovery
must specify the exact `workflow_run_id` (required) and, if applicable, `workflow_run_attempt` of
the interrupted run it means to recover — a bare PR number is not accepted, precisely because it
cannot disambiguate an old, dead run from its own later, successful retry.

The decision is one of four explicit outcomes, each with a distinct exit code
(`verify-recovery-ownership.sh`'s own usage comment has the exact mapping):

- **PROCEED** — the request's identity (PR-level, or the exact attempt) matches the recorded
  owner, and Vercel's own alias metadata independently confirms it. Safe to restore.
- **NO_OP** — nobody owns the slot, and the alias independently verifies as the baseline already.
  Nothing is mutated — this is deliberately *not* treated as authorization to restore; Case C of
  the lifecycle requires this to stay a true no-op, not a redundant alias/env-var round-trip.
- **STALE** — a different PR, or a different (newer) attempt of the same PR, verifiably owns the
  slot. Never mutates the shared alias, environment configuration, or ownership record; for
  cleanup, this is the fix for the original R868-10 failure (PR A closing while PR B legitimately
  owns the slot) — only PR A's own, now-unused Neon branch is deleted.
- **UNKNOWN** — required evidence (the ownership record, Vercel's own alias state, or the
  requested attempt's own identity) is missing, contradictory, or unavailable. Fails closed: no
  shared mutation, **and no Neon branch deletion either** — an unresolved state is exactly what
  "might still be referenced" means, so cleanup leaves the isolated branch in place and reports
  that manual investigation is required rather than guessing in either direction.

`cleanup.sh` additionally consults the separate Neon-branch-deletion decision described above
before deleting its own isolated branch — never inferring deletion safety from this restore
decision alone (a `STALE` or `NO_OP` outcome here does not, by itself, authorize a deletion; see
"Safe deletion of a PR's isolated Neon branch").

### Attempt-scoped status reporting and stale recovery requests

A PR has exactly one authoritative status comment, updated in place through its acceptance
lifecycle — but a *recovery* request names a specific historical attempt (`workflow_run_id` +
`workflow_run_attempt`), which is not necessarily the attempt that comment currently describes.
Before touching that comment at all, the manual-recovery workflow job checks whether the recorded
owner names the *same* PR but a *different* (or unconfirmable) attempt than the one requested —
`recovery-decision.mjs`'s `isSamePrDifferentAttempt`. When it does (the requested attempt is
stale because a newer run of the *same* PR has since taken over), the job never writes to the
main comment at all — not even "stale, superseded," which would itself overwrite whatever that
newer run had already correctly reported there. The stale outcome is instead recorded in the
triggering workflow run's own job summary, a non-authoritative record scoped to that one
recovery attempt. The main comment is only ever touched when the recovery request concerns the
PR's own *current* attempt (the common case), or when a genuinely *different* PR owns the slot
(in which case the requested PR's own comment has no newer, same-PR status to protect).

### Superseded acceptance results and status-reporting degradation

`post-status-comment.sh` separates two facts the status comment must never conflate: a PR's
*historical* acceptance result (did its own commit pass functional acceptance against its own
deployment — this never changes retroactively) and the slot's *current* occupant (does
`test.matchboard.football` still serve that commit right now). `ACCEPTED_SUPERSEDED` represents
"both are true, but no longer currently" — a PR whose deployment was accepted and has since been
replaced by a newer accepted deployment. It is never posted merely because another PR *began*
deploying — only once that other PR's own ownership transfer is itself verified.

Every status-comment write is best-effort and never retried in a loop against a possibly
unavailable GitHub API: `post-status-comment.sh`'s own contract is to never fail its caller
(a logged warning is the degraded-reporting outcome), and required cleanup (restoring the shared
environment) always runs and is evaluated *before* any status comment is attempted — a reporting
failure never bypasses or blocks that cleanup, and a cleanup failure is never masked by a
status-reporting success.

### Distinct preservation and restoration statuses

A failed acceptance attempt's status must describe the *verified resulting environment*, not
merely which recovery script happened to run — restoring the shared slot to the baseline and
leaving it completely untouched are different outcomes and are reported differently:

- **`FAILED_RESTORED`** — Test was *actually* restored to the `main` baseline; a real alias/env-var
  mutation occurred.
- **`FAILED_PREVIOUS_OWNER_PRESERVED`** — no shared mutation occurred at all. Either the failure
  happened before any was attempted, or whatever this attempt may have displaced was independently
  re-verified and reconciled back. Used both when `deploy.sh`'s own step never started at all, and
  when the early-failure reconciliation above successfully protects a genuinely previous owner.
- **`FAILED_ALREADY_BASELINE`** — Test already verifiably served the baseline before this attempt
  started, and no shared mutation occurred, so none was needed.
- **`RESTORE_FAILED`** — an attempted restoration, or a recovery verification, could not establish
  a trustworthy outcome; manual investigation is required. Never posted as if it were a success.

The distinction matters because a reconciliation or a "nothing to do" outcome is not a
restoration, and claiming one when none happened would misrepresent what actually happened to the
shared environment to anyone reading the PR's own status comment.

### Remaining limits

- GitHub Actions cannot guarantee any step runs after a sufficiently abrupt cancellation or
  runner failure — `deploy.sh`'s own `TERM`/`INT` trap and `test-acceptance.yml`'s later
  catch-all step are both best-effort, not guarantees. The manually-triggered
  `acceptance-manual-recovery` job is the intended answer for an interruption severe enough that
  neither ran at all — but see the next point.
- **Known, currently open gap (ARR-0057) — the ownership contract above is not yet complete.**
  `deploy-test-baseline.sh` (triggered by a migration landing on `main`) and
  `visual-review-deploy.yml`'s own restore paths can each still alias the shared slot without
  going through `decideRestoreBaseline`, `decideNeonBranchDeletion`, or any attempt-scoped
  reporting check at all — only the `test-slot` concurrency group protects them, which (as this
  whole section explains) is not sufficient on its own. This is not resolved by the mutation-phase
  tracking, branch-deletion decision, or attempt-scoped reporting described above — those apply
  only within `deploy.sh`/`cleanup.sh`/the manual-recovery job. Recorded as architectural residue,
  not fixed, pending an explicit project-owner decision between its two live options (every caller
  also proves authorization, or the existing override-on-migration/release policy is extended to
  acceptance ownership deliberately); see that ARR for the full write-up. **Consequence for merge
  readiness: a PR's accepted, currently-serving Test deployment can still be silently evicted by a
  baseline redeploy or a Visual Authority release/failure path with no record of why — this is a
  known, accepted limitation of the current acceptance pipeline, not a regression introduced by
  any of the rounds that produced this document, and does not block merging work that stays
  within `deploy.sh`/`cleanup.sh`/the manual-recovery job's own ownership contract.**
- The two-organisation browser test (`e2e/org-slug-cookie-tabs.spec.ts`) and the exact-revision
  verification contract (`verify-revision.sh`, `get_deployment_meta`) are unrelated to the
  ownership model above and are not affected by it — see their own entries below.

## Test data

`e2e/auth.setup.ts` authenticates four personas from the canonical seed dataset
(`scripts/seed-test-dataset.ts`): `coach-all-a@test-agent.matchboard.football` (full access to
Org A's two groups, A1/A2 — used by `smoke.spec.ts`, `accessibility.spec.ts`,
`round-mutation.spec.ts`, and as the reporting coach in `live-reporting.spec.ts`/
`follow-live.spec.ts`), `viewer-a@test-agent.matchboard.football` (VIEWER role, Org A only — used
by `authz-failure.spec.ts`), `coach-a1@test-agent.matchboard.football` (GROUP_COACH on group
A1 only — a second, genuinely distinct login used as the following coach in
`follow-live.spec.ts`'s two-actor scenario, opened via a manual
`browser.newContext({ storageState: "e2e/.auth/coach-a1.json" })` rather than a second Playwright
project, since both personas are needed live within the same test), and
`coach-multi-ab@test-agent.matchboard.football` (COACH role in *both* Organisation A and
Organisation B — the one persona with genuine access to two organisations, used by
`org-slug-cookie-tabs.spec.ts`'s cross-organisation, same-session scenarios).

**Authentication alone never proves organisation membership.** `/api/auth/test-agent` (the
provider `e2e/auth.setup.ts` drives) only ever upserts the `User` row — it has no reason to touch
`OrganisationMembership` at all, since every other persona's membership is expected to already
exist from the canonical seed. Confirmed incident (2026-12-04/05): a long-lived, *reused* PR
acceptance branch (Neon branches don't retroactively pick up later changes to their parent, and
`deploy.sh` reuses an existing branch rather than recreating it) predated `coach-multi-ab`'s own
membership rows being added to the canonical seed, so that persona authenticated successfully
while having zero real access — the application's own authorization check
(`getOrgSlugForUser()`/`resolveOrganisationAccess()`) correctly found no eligible memberships and
redirected to `/organisations`, which then timed out four unrelated-looking Playwright assertions
with no indication of the real cause.

Two safeguards now exist for this specific gap, deliberately layered rather than relying on
either alone:

- **`deploy.sh` runs `scripts/test-acceptance/ensure-canonical-personas.ts`** immediately after
  migrations, for every acceptance deploy (a fresh branch or a reused one). It is narrowly
  additive — it never deletes or modifies anything, requires the persona's `User` row and both
  `Organisation` rows to already exist (failing loudly if either is missing outright, rather than
  attempting to recreate a fundamentally broken seed), and only ever creates the specific
  `OrganisationMembership` rows that are missing. Running it when nothing is missing is a no-op.
- **`e2e/auth.setup.ts`'s `coach-multi-ab` setup step verifies real access to both organisations**
  immediately after authenticating, by requesting the real, deployed `/organisations` page (never
  inferring anything from the persona's own email address) and asserting both organisation names
  appear in it. A gap here fails fast, in the setup step itself, with an explicit
  `Test prerequisite failed: ...` message — never as a pile of confusing navigation timeouts in a
  completely different spec file.

`round-mutation.spec.ts` is the one spec that mutates data. It's deliberately self-cleaning
(generate → verify → clear, ending in the same not-generated state it started from), so it needs
no separate teardown against the shared Test dataset. Any future mutation-coverage work that
can't be made self-cleaning this way must account for shared-state cleanup — or use
`restore-test-baseline` (`docs/development/swamp-workflows.md`) to reset the dataset, deliberately
and out-of-band from routine CI runs.

### Fast fixture setup for live-match specs

`follow-live.spec.ts`, `live-reporting.spec.ts`, and `post-match-evidence-parity.spec.ts` all need
a finalized League match to exist before they can test what they're actually about (live
reporting, following). They get one via `createFinalizedLiveTestMatch()`
(`e2e/helpers/live-match-fixtures.ts`), which calls the test-only
`POST /api/test-agent/seed-finalized-match` endpoint rather than driving the create → generate →
finalize UI flow through real clicks — that UI flow is already covered by
`round-mutation.spec.ts`/`smoke.spec.ts`, and driving it again per live-match spec was measured to
cost 1-3+ minutes of setup per test (and, under load, could exceed even a generous timeout
budget) for coverage these specs don't actually need.

The endpoint calls the exact same domain functions the real UI actions call
(`createMatchCore`/`refreshDraftRound`/`finalizeSingleMatch` — never a reimplementation) and is
gated by `isTestAgentAuthEnabled()`, the same environment check `/api/auth/test-agent` (the login
endpoint) already uses — `MATCHBOARD_ENV=test` plus the `TEST_AGENT_AUTH_SECRET`/
`TEST_AGENT_AUTH_ENABLED` pair described above, already required for `auth.setup.ts` to work, so
no additional environment configuration is needed. It still requires a real, already-authenticated
session (`requirePageActorContext()`/`requireMutationRole()`/`requireTeamGroupAccess()`) — this is
not an auth bypass, only a fast-path around UI navigation for a caller who is already a genuine
coach.

#### Known incident: two distinct causes behind `seed-finalized-match` flakes (fixed 2026-08-30)

`createFinalizedLiveTestMatch()` picks each fixture match's date via `randomFutureMatchDate()`.
An unusually long-lived PR (#389, 17+ commits) hit `seed-finalized-match failed (500)` repeatedly
during CI, with two *different* error messages that turned out to have two *unrelated* root
causes — investigated and fixed separately rather than treated as one flake:

1. **`"Finalised matches cannot be recalculated"`** — a genuine birthday-paradox collision.
   `randomFutureMatchDate()` draws from a fixed future-week pool so unrelated test runs don't
   collide on the same `MatchRound` (matches are grouped by ISO week). Because the per-PR Neon
   branch this endpoint writes to is reused and never cleaned for the life of the PR (see "Fast
   fixture setup for live-match specs" above), every additional commit's CI run draws more dates
   from that same pool, and an outlier-long PR can accumulate enough draws to hit a real
   collision. Confirmed live three times across two team-wide incidents plus this one; each prior
   fix simply widened the pool (500 → 5,000 weeks), which only raises the commit-count threshold
   before it recurs. Fixed properly this time in `e2e/helpers/live-match-fixtures.ts`:
   `process.hrtime.bigint()` replaces `Math.random()` (making same-run collisions structurally
   impossible, not just unlikely) and the pool widened another 10x (5,000 → 50,000 weeks). If this
   resurfaces on some future, even-longer-lived PR, the durable fix is not a fourth widening —
   it's giving `createFinalizedLiveTestMatch()` a real teardown (delete the match/round it
   created) instead of accepting permanent accumulation on the shared branch, or switching to a
   collision-proof key (e.g. a monotonically assigned round-slot per PR) instead of random
   sampling at all.

2. **`"This date is outside the current league season..."`** — a **separate, real product bug**,
   not another instance of the birthday-paradox mechanism above, and not fixed by anything in
   item 1. `createMatchCore()` (`src/app/(app)/matches/actions.ts`) looked up the covering league
   season by whether it overlapped the match's *whole ISO week*, but
   `resolveOrCreateMatchRoundForDate()` then validates the match's *exact* `startsAt` against that
   season's exact bounds — a mismatch whenever a match's week straddles a season boundary (season
   cutoffs are Jan1/Jun30/Jul1/Dec31, none of which are generally ISO-week-aligned). This is also
   reachable from the real "add match" UI, for any coach scheduling a match in the first few days
   of a new league-season half when the adjacent half's season already exists — not test-only
   fallout. Fixed at the source: `createMatchCore` now looks up the covering season by the exact
   `startsAt` instead of the ISO week range. Regression test:
   `src/app/(app)/matches/__tests__/create-match-core.test.ts` (reproduces the exact boundary
   scenario against a real Postgres test DB, confirmed to fail against the pre-fix code and pass
   against the fix).

#### Known incident: deployment-vs-acceptance status reporting, two strict-mode violations, and one flaky timeout (fixed 2026-12-03)

PR #867's acceptance run (workflow run 47048997950) failed with 2 deterministic Playwright
failures and 1 flaky one, then restored the Test slot to the main baseline — but the PR's
deployment comment still read "Test slot now serves this PR" afterward, with no indication
acceptance had failed or that the slot had been rolled back. Investigated and fixed as four
separate issues, not one:

1. **Deployment success was reported as if it were final acceptance, with no update on
   failure.** `deploy.sh` posted its "now serves this PR" comment immediately after aliasing —
   before Playwright even ran — and nothing ever revised it if acceptance later failed. Fixed by
   introducing a single authoritative status comment per PR
   (`scripts/test-acceptance/post-status-comment.sh`), found-and-edited in place via a hidden
   marker (never `gh pr comment --edit-last`, which blindly edits whatever comment the bot
   identity posted most recently — including an unrelated one, like
   `acceptance-invalidate`'s "new commits were pushed" notice), moving through
   `DEPLOYED_PENDING_ACCEPTANCE` -> `ACCEPTED_ON_TEST` or -> `FAILED_RESTORED`/`RESTORE_FAILED`.
   `scripts/test-acceptance/handle-acceptance-failure.sh` is the shared failure/cancellation path
   (restore first, always; the status comment reflects whether that restore itself succeeded) —
   used by `deploy.sh`'s own `ERR` trap and by `test-acceptance.yml`'s own later catch-all step,
   which now also fires on `cancelled()`, not only `failure()`.
2. **The deployment comment's reported commit was GitHub's synthetic PR merge commit, not the
   PR HEAD.** `test-acceptance.yml` set a job-level `env: GITHUB_SHA: ${{
   github.event.pull_request.head.sha }}` specifically to override GitHub Actions' own *built-in*
   `GITHUB_SHA` (which is the `refs/pull/<PR>/merge` commit for a `pull_request` event, not the
   PR's real head) — but the built-in won in practice anyway; the real incident's comment reported
   the merge commit. Renamed to `PR_HEAD_SHA`, a name with no built-in collision to lose.
3. **`e2e/pwa-installability.spec.ts` and `e2e/authz-failure.spec.ts` each hit a genuine
   `strict mode violation: ... resolved to 2 elements`** for a page-wide exact-text match
   (`"Install Matchboard"`) and a bare `#name` CSS id locator respectively. Root-cause
   investigation (SSR HTML from the actual failed run's own Playwright trace contained each
   affected element exactly once in both cases, ruling out a persistent composition defect;
   5 clean local reproduction attempts each; a real structural defect found along the way: both
   pages sit under `/o/[orgSlug]/...`, where `(app)/layout.tsx` and the nested
   `(app)/o/[orgSlug]/layout.tsx` each independently mount `OrgSlugCookieSetter`, firing a
   cookie-mutating Server Action twice with an identical value for every single-organisation user
   — each independently triggering Next.js's automatic post-action router refresh, a real,
   confirmed race) points to a transient client-side double-render during that race as the most
   likely cause, though it could not be conclusively reproduced locally (dev mode's near-zero
   round-trip latency likely coalesces the race before any observable window; a local production
   build was blocked by this sandbox's pre-existing `npm run build` memory limit). Fixed on both
   fronts regardless: `src/components/shell/org-slug-cookie-setter.tsx` deduplicated the
   redundant Server Action call via a module-scoped "last requested value" cache, shared across
   both render sites. **This cache was found, in Round 2 below, not to be state-safe (not shared
   across browser tabs, and could permanently suppress a retry after a failed call) and has since
   been replaced** — see "Known incident: org-cookie sync, cancellation safety, and revision
   verification" below for the corrected mechanism. Both specs now use stable, semantic locators
   (`getByRole("heading", ...)`-scoped section,
   `getByLabel("Team name")`) instead of page-wide text/DOM-position matches — never
   `.first()`/`.nth()` suppression; either locator still correctly fails its own strict-mode
   violation if its specific, intended section or form ever genuinely grows a second match.
4. **`e2e/lineup-evidence.spec.ts` was flaky** ("element(s) not found", passed on retry). Two
   real, independently-confirmed causes: (a) the only two assertions in the file with no explicit
   timeout (silently falling back to the 5000ms global default, inconsistent with every other
   real-data-dependent wait in the same test, 10,000-20,000ms) — fixed by matching that existing
   pattern; (b) found while verifying fix (a) locally: the canonical seed roster names every A1
   Blues player `Blues Player${i + 1}`, so an unanchored `new RegExp(evidencePlayerName)` against
   `"Blues Player1"` also matches `"Blues Player10"`/`"Blues Player11"` — reproduced directly (a
   genuine `strict mode violation: ... resolved to 3 elements`), fixed with a word-boundary-
   anchored regex helper. A third, separate symptom (the specific candidate the seed endpoint
   names sometimes shows no evidence caption at all) reproduced repeatedly during this
   investigation but is consistent with — and not fixed by — this file's own already-documented,
   already-accepted tradeoff: `seed-lineup-evidence-match` accumulates history matches on the
   shared/persistent Test branch across repeated invocations rather than resetting per call (see
   "Fast fixture setup for live-match specs" above); heavy local re-invocation during this
   investigation reproduced the same accumulation characteristic the team already decided to
   accept for CI's real, long-lived Test branch. Disclosed, not fixed here — a durable fix would
   need the seed endpoint itself to become self-contained per invocation, a larger change than
   this round's scope. **Round 2 below found a more likely, more precise explanation for the
   third symptom specifically** (a genuine, separate client-side refresh loop on the match-detail
   page) — see that section and [issue #869](https://github.com/lagebj/matchboard/issues/869).

See `scripts/test-acceptance/__tests__/acceptance-orchestration.test.ts` for regression coverage
of (1) and (2) (fake `gh`/`neonctl`/`vercel`/`curl` executables on `PATH`, never a real API call),
and `src/components/shell/__tests__/org-slug-cookie-setter.test.tsx` for (3)'s application fix.

#### Known incident: org-cookie sync, cancellation safety, and revision verification (fixed 2026-12-03, PR #868 Round 2)

A second independent review of PR #868 found three further gaps, all now fixed.

1. **The org-cookie dedup cache from the incident above was not state-safe.** A module-scoped
   "last requested value" cache has no way to observe another browser tab changing the real,
   shared `x-matchboard-org-slug` cookie — a tab that already "remembered" requesting org A has no
   way to notice tab B just changed the real cookie to org B, and would wrongly skip a genuinely
   needed update. Worse, the cache recorded a value as requested *before* the Server Action
   resolved, so a failed call could permanently suppress ever retrying that exact value.

   Fixed by removing the cache entirely: `OrgSlugCookieSetter` now takes a `currentCookieValue`
   prop — the real, current cookie value, read server-side via the existing
   `getOrgSlugFromCookie()` in both `(app)/layout.tsx` and `(app)/o/[orgSlug]/layout.tsx` — and
   only calls the Server Action when `orgSlug !== currentCookieValue`. There is no client-side
   state for two tabs to disagree about, since the comparison value is re-read from the real HTTP
   request's cookie header on every render.

   **A genuine, more severe regression was found and fixed while building this fix.** A first,
   purely structural (pathname-only, no cookie comparison) redesign passed every component test
   but, verified live against a running dev server with a `framenavigated`-counting Playwright
   script, caused an unbounded client-side refresh loop (60-90+ navigations in 20 seconds):
   `setOrgSlugCookieAction`'s `cookies().set()` call triggers Next.js's router refresh
   *unconditionally*, on every invocation, regardless of whether the value actually changed — so a
   redesign with no memory at all just kept calling it every time the layout re-rendered. The
   `currentCookieValue` comparison above fixes this too, confirmed by the same live-reproduction
   method (3 navigations/20s on a control page, stable, versus 60-90+ before the fix).

   **Correcting a claim from the incident above**: do not take "fixed" or "deduplicates" as
   evidence of cross-tab correctness — a plain component test cannot observe real router-refresh
   or multi-tab behaviour at all, which is exactly how the regression above passed every component
   test while being broken. Cross-tab correctness here follows from the comparison value being a
   real, fresh server read, not from any test asserting it directly; `e2e/org-slug-cookie-tabs.spec.ts`
   adds real two-tab, shared-cookie coverage on top of the component tests in
   `org-slug-cookie-setter.test.tsx`.
   **This specific claim was itself still incomplete — see Round 3 below (R868-4): the
   `currentCookieValue` server-side read could still be served from a stale, cached layout render
   across certain client-side navigations, which this round's own two-tab spec did not exercise
   (it only used one organisation). Round 3 replaced this design; do not rely on
   `currentCookieValue` as a concept — it no longer exists.**

2. **A cancelled run could bypass rollback.** The workflow's catch-all cleanup step required
   `steps.deploy.outcome == 'success'`, which is false when the deploy step itself was the one
   *cancelled* — exactly the case most likely to leave the shared Test environment mid-mutation
   (Neon branch created, env vars repointed, maybe already aliased) with nothing to clean it up.
   `if: cancelled()` on a later step is not a guarantee that step actually runs — GitHub Actions
   gives a cancelled job only a brief grace period before force-killing it outright, and a signal
   delivered to a running shell's process group does not reliably trigger a bash `ERR` trap (only
   a command returning non-zero does).

   Fixed three ways: the catch-all step no longer gates on `steps.deploy.outcome`; `deploy.sh` now
   traps `TERM`/`INT` in addition to `ERR` (with an explicit `exit`, since a signal trap — unlike
   `ERR` — doesn't stop bash resuming the script afterward on its own), giving it a best-effort
   chance to run the same restore-then-report path during that grace period; and a new
   `workflow_dispatch`-triggered `acceptance-manual-recovery` job exists for interruptions severe
   enough that neither in-job mechanism runs (e.g. the runner itself dies). That job reuses the
   existing `concurrency: group: test-slot` lock already serializing every acceptance run, so it
   can only start once any active run has actually ended — ownership comes for free from a
   primitive that already existed, with no new bespoke coordination logic.

   None of this is a complete guarantee — a sufficiently abrupt termination (e.g. a host/runner
   failure) can still prevent any of this repo's own code from running at all. The manual recovery
   job is the intended answer for that remaining gap: a maintainer triggers it, and it posts a
   `RECOVERY_REQUIRED` status comment on the PR explicitly stating the prior status may be stale
   while it runs.

3. **The reported PR HEAD was never verified against what was actually deployed.** The earlier fix
   above (`PR_HEAD_SHA`, not the colliding `GITHUB_SHA`) corrected *which value* gets reported, but
   the checkout step (`ref: github.head_ref`) checks out a mutable branch *name*, not an immutable
   revision — new commits landing on the PR's branch between the triggering event and that
   checkout could silently deploy a different commit than every status comment claims.

   Fixed with a new, shared, fail-closed `scripts/test-acceptance/verify-revision.sh`, used twice:
   once right after checkout (`git rev-parse HEAD` vs. `PR_HEAD_SHA`), and once after `vercel
   deploy` (Vercel's own recorded `meta.githubCommitSha` for the deployment just built, via
   `vercel-api.sh`'s new `get_deployment_commit_sha`, vs. `PR_HEAD_SHA`). Both checks run before
   the shared alias is ever pointed at the new deployment, so a mismatch can never reach
   `ACCEPTED_ON_TEST`. Deliberately does not touch the `github.head_ref`-based checkout itself —
   `resolve_test_baseline_deployment_url` depends on that branch name being real for a PR deploy
   (vs. the literal string `"HEAD"` for a baseline deploy), so switching to a detached-SHA checkout
   would have broken Test-baseline discovery as a side effect.

**Investigated, found not to be this PR's defect**: the existing Lineup evidence flakiness
(item 4 above) was re-examined per this round's instruction not to treat retries/longer timeouts
as proof of resolution. The evidence/position-history query logic has no chronological gate (ruled
out as a correctness bug), and local seed-endpoint accumulation was confirmed real but minor.
Using the same live `framenavigated`-counting method that caught the regression in finding (1)
above, found a separate, pre-existing, unrelated unbounded refresh loop specific to the
match-detail/Lineup editor page — not caused by `org-slug-cookie-setter.tsx` (confirmed stable on
a control page, unstable there). Filed as
[issue #869](https://github.com/lagebj/matchboard/issues/869) rather than expanded into a general
evidence-engine redesign, since no concrete correctness defect in the evidence computation itself
was found.

See `scripts/test-acceptance/__tests__/acceptance-orchestration.test.ts` for regression coverage
of (2) and (3) (including a real `SIGTERM` delivered to `deploy.sh`'s process group mid-run, and
`deploy.sh`'s fail-closed behaviour on a deliberate Vercel-metadata mismatch), and
`src/components/shell/__tests__/org-slug-cookie-setter.test.tsx` plus
`e2e/org-slug-cookie-tabs.spec.ts` for (1).

#### Known incident: org-cookie stale-layout-cache, unverified manual recovery, and a duplicate concurrency lock (fixed 2026-12-03, PR #868 Round 3)

A third independent review found three further gaps, all now fixed.

1. **(R868-4) The `currentCookieValue` server-side comparison from Round 2 could still be stale.**
   That design read the real cookie server-side and passed it down as a prop through each layout —
   correct in principle, but Next.js's client Router Cache can reuse an already-rendered layout's
   output across sibling client-side navigations within the same dynamic segment (e.g.
   `/o/a/today -> /o/a/players`) without re-running the layout function server-side. If another
   tab changed the real cookie in between, `currentCookieValue` could still be whatever it was the
   last time the layout actually executed — a stale snapshot, not the current value.

   Fixed by removing `currentCookieValue` (and the server-side read backing it) entirely, and
   moving the compare-and-set itself into the Server Action
   (`ensureOrgSlugCookieAction`, `src/app/(app)/o/[orgSlug]/org-slug-actions.ts`): a Server Action
   always executes live on the server when called — never served from the Router Cache — so
   reading the cookie immediately before comparing there is never stale. `OrgSlugCookieSetter`
   itself now calls that action on every change to `usePathname()`'s value (not just on mount),
   since that hook always reflects the browser's real, current URL regardless of whether the
   server did fresh work for a given navigation. The action's own internal no-op (no
   `cookies().set()` call when the value already matches) is what keeps this from reintroducing
   the Round 2 refresh-loop regression — a refresh-triggered re-render has the same `pathname` and
   `orgSlug`, so the effect's dependencies are unchanged and it never fires again.

   **Do not describe the org-cookie sync as cross-tab-correct based on a single-organisation test.**
   Round 2's `e2e/org-slug-cookie-tabs.spec.ts` used two tabs of the SAME single-organisation
   persona and could not have caught this — the finding is specifically about a SECOND
   organisation's concurrent write. Fixed by seeding a genuine two-organisation persona
   (`coach-multi-ab`, COACH role in both Org A and Org B — see `scripts/seed-test-dataset.ts` and
   `e2e/auth.setup.ts`) and rewriting the spec around it, run under its own
   `chromium-multi-org` Playwright project (`playwright.config.ts`) so it never accidentally runs
   under the single-organisation `coach-all-a` persona instead.

2. **(R868-5) A manually-triggered recovery could overwrite a newer, legitimate owner.** The
   `test-slot` concurrency group only proves no OTHER run is executing at the exact instant a
   recovery job starts — it does not prove the PR number a human supplied to `workflow_dispatch`,
   acted on at some arbitrary later time, still identifies the attempt that currently owns the
   slot. A different, newer PR could have deployed and been accepted in the meantime and still
   legitimately own it.

   Fixed with a new, separate Test-slot **ownership record** — deliberately not a reuse of the
   Visual Authority Gate's own Test-slot lease (`scripts/visual-authority/test-slot-lease.mjs`),
   since that lease's lifecycle (who may currently run a `/visual-review deploy`) answers a
   different question with a different lifecycle than "which PR's acceptance deployment is the
   slot actually serving" — conflating them would make one feature's release look like the
   other's. The new record (`scripts/test-acceptance/acceptance-ownership.mjs`, stored the same
   way the lease is: one well-known, found-or-created GitHub Issue holding a fenced JSON block,
   since `GITHUB_TOKEN` cannot write repository Variables at all — see that lease's own header
   comment for the confirmed `403`) is claimed by `deploy.sh` immediately after a verified, aliased
   deploy succeeds, and cleared by `restore-baseline-alias.sh` after every successful restore.

   The manually-triggered `acceptance-manual-recovery` job now runs
   `scripts/test-acceptance/verify-recovery-ownership.sh` before touching anything. That script
   gathers the ownership record and Vercel's own recorded commit for whatever
   `test.matchboard.football` currently aliases to (`get_deployment_commit_sha`, which also accepts
   a bare alias hostname, not only a deployment URL), and hands both to the pure, directly
   unit-tested decision function in `recovery-decision.mjs`:
   - **Proceed** (exit 0) — this request's own PR still owns the slot, or nobody currently does
     (already-baseline is always safe to re-restore, idempotently).
   - **Stale/superseded** (exit 2) — a different PR owns the slot now; nothing is touched, and the
     *requesting* PR's own status comment is updated to say so (`RECOVERY_STALE_SUPERSEDED`) — the
     newer PR's own comment is never touched by this job at all.
   - **Unknown** (exit 1) — the record couldn't be read, or disagrees with Vercel's own alias
     metadata; nothing is touched, and `RECOVERY_UNKNOWN_STATE` asks a maintainer to investigate
     directly rather than guessing in either direction.

   **Corrected in Round 4 below (R868-7): claiming ownership in `deploy.sh` is no longer
   best-effort** — see that section for why, and for the permission gap that made every real
   claim fail silently until fixed. Clearing it in `restore-baseline-alias.sh` remains best-effort,
   for the reason originally given here: a missed clear only makes a *later* recovery request for
   some *other* PR more cautious, never destructive, since `recovery-decision.mjs`'s own
   disagreement case already fails closed.

3. **(R868-6) A duplicate, self-referential concurrency declaration.** `test-acceptance.yml`
   declared `concurrency: group: test-slot` at the workflow level (governing every job in every
   run of the file, already including `acceptance-manual-recovery`) and, redundantly, *again* at
   the job level on that same job — a job asking to additionally acquire a lock the run containing
   it already held. Fixed by removing the job-level duplicate; the other three files sharing this
   exact group name (`test-db-migrate.yml`'s `deploy-test-baseline` job, `ci-checks.yml`'s `e2e`
   job, `visual-review-deploy.yml`'s own workflow-level declaration) were each already the *only*
   concurrency declaration in their file, so none of them had this problem.

**Concurrency is not ownership verification — this is the central correction this round makes to
the Round 2 write-up above.** Round 2's manual-recovery job description said the `test-slot`
group "guarantees it never runs concurrently with... a genuinely still-active... run" and framed
that as sufficient. It is sufficient for *that* property (no simultaneous mutation), but it says
nothing about whether a request queued behind an old, dead attempt still targets the right PR by
the time it actually executes — that is what the new ownership record and
`verify-recovery-ownership.sh` establish, as a genuinely separate check layered on top of (not a
replacement for) the existing concurrency serialization.

See `scripts/test-acceptance/__tests__/recovery-decision.test.ts` and `acceptance-ownership.test.ts`
for direct unit coverage of (2)'s decision logic and storage, `acceptance-orchestration.test.ts`
for its bash-level integration (ownership claiming/clearing, `verify-recovery-ownership.sh`'s exit
codes) and (3) (`workflow-concurrency.test.ts`), and
`src/components/shell/__tests__/org-slug-cookie-setter.test.tsx` plus the rewritten
`e2e/org-slug-cookie-tabs.spec.ts` for (1).

#### Known incident: missing ownership permissions, fail-open recovery, and an unexecuted browser test (fixed 2026-12-03, PR #868 Round 4)

A fourth independent review found two further BLOCKING gaps and one MAJOR gap in work the
previous three rounds had not actually run end-to-end.

1. **(R868-7) Ownership writes had no permission to succeed, and deploy.sh didn't notice.**
   `test-acceptance.yml`'s top-level `permissions:` block (`contents: read`, `pull-requests:
   write`) has no `issues: write` — and job-level `permissions:` *replaces* the workflow-level
   block for that job entirely, not merges with it. `acceptance-deploy` and
   `acceptance-manual-recovery` had no job-level `permissions:` of their own, so both inherited
   the workflow-level block verbatim: every real ownership-record write or read from either job
   would have failed with `403`. Round 3's own design made deploy.sh's claim best-effort
   specifically to avoid rolling back a good deployment over a *transient* failure — but this
   wasn't transient, it was *total*: every single real acceptance deploy would have claimed
   ownership, failed with 403, logged a warning, and reported itself accepted anyway, with no
   ownership record ever actually existing. R868-8's entire fail-closed recovery design depends on
   that record being reliably establishable; silently tolerating its total absence defeated it.

   Fixed two ways:
   - Added `issues: write` (restating `contents: read` and `pull-requests: write` alongside it, so
     job-level permissions don't accidentally narrow what either job already relied on) to both
     jobs' own `permissions:` blocks.
   - **Claiming ownership in `deploy.sh` is no longer best-effort.** It now writes, then
     immediately reads back, the record it just wrote, and fails closed (restores the baseline,
     reports `FAILED_RESTORED`/`RESTORE_FAILED`) on any mismatch — proving the write actually
     landed as intended, not just that the HTTP call returned success. This also moved to a
     two-phase model: a `"transitioning"` claim is written *before* any shared resource (Neon
     branch, env vars, alias) is touched at all, and only promoted to `"owned"` (with the real
     commit/deployment identity) after the deploy is verified and aliased — closing the window
     where Test already served a PR deployment with no ownership record reflecting that yet.
     Clearing ownership in `restore-baseline-alias.sh` remains best-effort (unchanged from Round
     3) — the Vercel/Neon restore itself is what that script's success actually depends on; a
     missed clear only makes a *later*, unrelated recovery request more cautious, never
     destructive.

2. **(R868-8) Recovery failed open on missing or unreadable ownership data.** Two unsafe
   assumptions in the Round 3 design: `getOwnership()` collapsed every failure mode (API
   unavailable, access denied, malformed body, genuinely never-claimed) into the *same*
   released-looking shape, and `decideRecovery()` treated "no owner recorded" as unconditionally
   safe to restore — *without independently checking that Test actually serves the baseline*.
   Combined with R868-7's permission gap, this was directly exploitable: a PR could deploy for
   real (serving real traffic on the shared slot) while its *own* ownership write silently failed,
   leaving the record looking exactly like "nobody owns this" — indistinguishable, in the old
   design, from a genuinely idle slot a stale recovery request could safely restore over.

   Fixed with a richer ownership-read result (`getOwnershipDiagnostic`/`ownership-cli.mjs
   get-diagnostic`) distinguishing `found` / `not_found` / `malformed` / `api_unavailable` /
   `api_denied`, and a Vercel alias lookup that also returns the deployment's git *ref*
   (`get_deployment_meta`, not just the commit SHA) — `"HEAD"` marks a verified baseline deploy,
   a real branch name marks some PR's own deploy, the same distinction
   `resolve_test_baseline_deployment_url` already relies on. `decideRecovery()` now implements the
   brief's full decision table exactly: a **missing** record is only safe to restore over when the
   alias *independently, verifiably* already serves the baseline — never merely because no record
   exists. Every other ambiguous combination (malformed record, unreadable API, alias lookup
   failure, a disagreement between the record and the alias, an incomplete `"transitioning"`
   record) resolves to **unknown**, which `verify-recovery-ownership.sh` and the manual-recovery
   job never allow to mutate anything — only a verified match (same PR) or a verified baseline
   (nobody's) reaches the actual restore step; a different, verified newer owner is reported as
   stale and left untouched.

   `restore-baseline-alias.sh` also now verifies the *actual* post-restore alias state (re-resolving
   what `test.matchboard.football` serves after `vercel alias set` and comparing it against the
   baseline deployment's own commit) rather than trusting that CLI call's exit code alone — a
   successful exit proves the API request was accepted, not that the alias had actually finished
   pointing where intended.

3. **(R868-9) The Round 3 cross-organisation browser test had never been run, and its own
   navigation targets didn't exist for its own persona.** `getOrgSlugForUser()`
   (`src/lib/auth/resolve-org-slug.ts`) returns `null` for any user with more than one eligible
   organisation — not route-aware, purely membership-count-based — and `(app)/layout.tsx` then
   renders its minimal shell (no `SidebarNav`/`NavigationRail`/`MobileNav`) for *every* route that
   user visits, including an explicit `/o/<slug>/...` one. Round 3's spec used SidebarNav link
   text (`"Players"`, `"League"`, `"Today"`) that simply does not exist on the page for
   `coach-multi-ab`. Confirmed live, against a real local dev server with the current seed data:
   the rendered page for this persona on `/o/test-club-a/today` has exactly one link at all
   (`/organisations`, the Settings icon).

   Investigated rather than assumed: the Settings page's own content links
   (`/o/<slug>/settings` → `/o/<slug>/groups` / `/o/<slug>/rules`) are genuinely, correctly
   org-scoped and render regardless of organisation-membership count — confirmed as a real,
   zero-full-reload client-side navigation (no `document`-type network request) via a live
   Playwright session. The spec was rewritten around these, rather than inventing any new
   test-only UI or touching production navigation, satisfying the brief's explicit preference for
   "an existing legitimate client-side navigation path." (A separate, pre-existing, unrelated
   defect was found along the way — a "View Fixtures" shortcut on the Today page's assistant card
   uses a hardcoded, unscoped `/fixtures` href that resolves to `/organisations` instead of the
   intended org-scoped fixtures page for a no-group-access user; filed as
   [issue #870](https://github.com/lagebj/matchboard/issues/870), not fixed
   here, since it is orthogonal to this remediation and the Settings-page path already gave this
   spec everything it needed.)

   **Executed for real, against a local dev server** (`PLAYWRIGHT_BASE_URL=http://localhost:3333
   npx playwright test --project=chromium-multi-org e2e/org-slug-cookie-tabs.spec.ts`, plus the
   `setup` project's auth steps) — not merely authored. All 4 spec tests (covering all 5 required
   scenarios: cross-tab switching, cached-layout sibling-route navigation, bounded refresh-loop
   prevention, failed-sync retry, and authorization-integrity content checks) passed, repeated 3
   times for stability. The existing single-organisation specs (`authz-failure.spec.ts`,
   `pwa-installability.spec.ts`) were also re-run against the same local server to confirm no
   regression; all passed in isolation (a handful of unrelated transient failures appeared only
   when run concurrently with several other spec files against one shared local dev server —
   confirmed as resource contention, not a real regression, by re-running them alone).

**Limitation carried forward honestly**: this round's browser verification used a local dev
server, per the brief's own stated preference for an isolated, seeded local environment over the
shared Test slot — it did not exercise a real GitHub Issue-backed ownership record or a real
`workflow_dispatch` recovery run (both remain unit/integration-tested with faked I/O only, as in
prior rounds).

See `scripts/test-acceptance/__tests__/workflow-concurrency.test.ts` (permissions + step-ordering
checks) and `acceptance-orchestration.test.ts` (deploy.sh's two-phase claim and fail-closed
verification; `restore-baseline-alias.sh`'s post-restore check) for (1);
`recovery-decision.test.ts` and `acceptance-ownership.test.ts` (the `getOwnershipDiagnostic`
failure-mode tests specifically) for (2); the rewritten `e2e/org-slug-cookie-tabs.spec.ts` itself,
actually executed, for (3).

#### Known incident: normal PR-close could overwrite a newer owner; recovery couldn't tell two runs of the same PR apart; superseded PRs kept a stale accepted status (fixed 2026-12-03, PR #868 Round 5)

A fifth independent review found that Round 4's ownership contract was real but incomplete:
`cleanup.sh` (the automatic, PR-close path) never consulted it at all, manual recovery's request
shape couldn't express "this exact run, not just this PR," and nothing ever told a superseded
PR's own status comment that it was no longer the current occupant. The "Test-slot ownership
model" section above describes the resulting, consolidated design in full; this entry records
only what changed and why, concisely, per the current convention for this file.

- **PR-close restored the baseline unconditionally.** `cleanup.sh` called
  `restore-baseline-alias.sh` on every close with no ownership check — PR A closing while PR B
  legitimately owned the slot destroyed B's accepted deployment. Fixed by routing `cleanup.sh`
  through the same `verify-recovery-ownership.sh`/`decideRestoreBaseline` contract manual
  recovery already used, asserting PR-level identity (the `closed` event carries no attempt
  identity) and gating Neon-branch deletion on the same decision (never deleted on `UNKNOWN`).
- **A bare PR number could not identify one acceptance attempt.** An interrupted run, re-labeled
  and re-run to a later success, shares both its PR number and commit SHA with itself — a
  recovery request for the dead run could restore over its own successful retry. Fixed by adding
  `workflowRunId`/`workflowRunAttempt` to the ownership record and requiring
  `workflow_dispatch.inputs.workflow_run_id` (not just `pr_number`); `decideRestoreBaseline` was
  generalized from `decideRecovery` into one shared decision (`PROCEED`/`NO_OP`/`STALE`/`UNKNOWN`)
  used by both PR-close and manual recovery, rather than two separately-reasoned rules.
- **A superseded PR's status comment silently went stale.** `ACCEPTED_ON_TEST` never updated
  when a newer PR's deployment took over, so two PRs could both appear to be the current
  occupant. Fixed with a new `ACCEPTED_SUPERSEDED` state, posted by `deploy.sh` itself right
  after its own ownership transfer is verified — and only when the previous record's own status
  was `"owned"` (which, by construction of the concurrency lock, can only mean that PR's
  functional acceptance had genuinely passed), never merely because a newer deploy began.

**Found during this round's own required final self-review, not fixed**: `deploy-test-baseline.sh`
and `visual-review-deploy.yml`'s restore paths can each still alias the shared slot without any
ownership check — recorded as `ARR-0057`, since resolving it requires an explicit project-owner
policy decision (see that ARR), not a guess made while fixing R868-10/11/12.

See `scripts/test-acceptance/__tests__/acceptance-orchestration.test.ts`'s `cleanup.sh` describe
block (R868-10, including forbidden-mutation assertions) and `deploy.sh`'s supersession tests
(R868-12), `recovery-decision.test.ts` (the full decision table plus the R868-11 attempt-identity
scenarios), and `workflow-concurrency.test.ts` (the new `workflow_dispatch` inputs and env wiring).
