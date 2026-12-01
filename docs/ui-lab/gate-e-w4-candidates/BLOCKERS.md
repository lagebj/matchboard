# Gate E W4 — Conflict and Blocker Register (E04)

Follows `24_CONFLICT_AND_BLOCKER_REGISTER.md`'s format. None of these blocked implementation of
this wave's UI-Lab-only design PR; all are disclosed production gaps this wave's authority does
not permit fixing. Tracking references added 2026-12-01 during the PR #858 remediation round
(§"Remediation round 2" below) — see `docs/agents/issue-and-arr-workflow.md` for the
classification this followed.

| ID | Finding | Disposition | Tracking |
|---|---|---|---|
| BLK-E04-01 | `buildOpponentContext()`'s `PreviousEncounterSummary.goalsFor/goalsAgainst ?? 0` fallback can present an unrecorded sporting-evidence score as a fabricated "Drew 0-0". | Not fixed (production domain-contract change, outside UI-Lab authority). This wave's known-history fixture never triggers it — every capped encounter has real sporting evidence. Verified absent by `fixture-integrity.test.ts`. | GitHub issue [#859](https://github.com/lagebj/matchboard/issues/859) (single-implementation bug — no competing source of truth, per the three-way test) |
| BLK-E04-02 | Production's real Opponent Detail page (`OpponentTacticalTendencySection`) and Match Preparation's compact memory (`OpponentPattern[]`/`buildOpponentMemoryViewModel()`) are two independent, non-reconciled tactical-evidence systems. | Not fixed. This candidate's own Opponent Detail panel deliberately reuses the compact memory's own output instead, as a directional argument for convergence — not a production change. | `docs/arr/0055-opponent-tactical-evidence-has-two-unreconciled-presentation-systems.md` (two competing truths, per the three-way test) |
| BLK-E04-03 | `buildOpponentContext()`'s history query has no date filter and does not exclude cancelled matches by status; only caller discipline prevents a future-dated or cancelled fixture from appearing as a "previous encounter". | Not fixed. This wave's fixtures never construct that case. | Folded into GitHub issue [#859](https://github.com/lagebj/matchboard/issues/859) (same function, same root-cause area as BLK-E04-01) |
| BLK-E04-04 | `OpponentSportingEvidence` (read by `buildOpponentContext()`) and `PostMatchReport` (read by `getOpponentHistory()`) are two independent sources for the same score fact, with no reconciliation. | Not fixed. This wave's fixture keeps both numerically consistent by construction; production does not guarantee this. | `docs/arr/0056-opponent-score-has-two-unreconciled-sources.md` (two competing truths, per the three-way test) |
| BLK-E04-05 | Production's real Opponent Detail page has no link back to a specific in-progress match preparation. | Not fixed. This candidate's "Review this evidence in Match Preparation" CTA is a directional demonstration only. | GitHub issue [#860](https://github.com/lagebj/matchboard/issues/860) (missing capability — no competing source of truth) |

None of the four new tracking records (issues #859/#860, ARR-0055/0056) were already covered by an
existing issue or ARR — `docs/arr/` was searched first (ARR-0031/0032/0034 are the only existing
opponent-related ARRs; all three are either unrelated topics or already Resolved) and GitHub issue
search found no prior report of any of these five findings.

## Non-blockers explicitly ruled out

- No conflict with an active ADR was found. ADR-0149/0152/0157 are all read and all remain
  satisfied by this candidate's own reuse decisions (`SOURCE_RECONCILIATION.md` §5).
- No missing source document (`SOURCE_RECONCILIATION.md` §1).
- Issues #851 and #856 (named out-of-scope by prior waves) are unrelated to E04's surface and were
  not touched or re-investigated here.

## Remediation round 2 (2026-12-01) — browser-verified fixes

PR #858's first revision passed Technical CI and Security but failed `UI Lab acceptance
(Playwright, no capture)` on 2 of 76 Gate E tests, confirmed directly from the actual CI run
(`gh run view --log-failed`, run `46514455135`), not merely from a bug report:

- **E04-R1 (BLOCKING, fixed)**: `page.getByRole("link", { name: "Match preparation" })` without
  `exact: true` is a Playwright strict-mode violation — it substring-matches BOTH the `TabRail`
  tab and the "Review this evidence in Match Preparation" CTA. Fixed by scoping the locator to the
  `TabRail`'s own `<nav aria-label="Opponent context view">` plus `exact: true`, belt-and-braces.
  The CTA itself was not touched, renamed, or removed.
- **E04-R2 (BLOCKING, fixed)**: a test asserted `not.toContainText()` against a collapsed native
  `<details>` — invalid, since collapsed `<details>` content stays in the DOM, hidden only
  visually. Fixed to assert `toBeHidden()`/`toBeVisible()` instead. The native `<details>`
  implementation itself was not changed.
- **E04-R3 (MAJOR, fixed)**: the real `PreviousEncountersDisplay` production component renders
  real `/opponents/{id}`/`/matches/{id}` links; this candidate's synthetic fixture ids
  (`opp-lysaker-fk`, `match-gate-e-w4-e04-*`) cannot resolve there. Fixed with a new, narrow
  UI-Lab-only adapter, `shared/local-previous-encounters.tsx`, rendering identical markup/summary/
  W-D-L/score-orientation (zero new business logic — every number is `OpponentHistoryData`'s own
  already-computed output) with its two links redirected to a fixture-local `?open=<matchId>
  #e04-encounter-<matchId>` destination that actually expands the matching encounter
  (`EncounterDetailList`'s `open` attribute, driven by a real, bookmarkable URL state resolved
  server-side via `resolveE04OpenMatchId()` — no new client-side JavaScript disclosure state).
  `PreviousEncountersDisplay` itself was not changed.
- **E04-R4 (MAJOR, fixed)**: `MatchPreparationView` placed its "Ranked insights and current plan"
  placeholder before `MatchOpponentMemory`, contradicting ADR-0157 §6's order (identity → opponent
  memory → ranked insights → current plan). Fixed by reordering; `MatchPreparationWidget`
  (readiness) stays adjacent to identity, `MatchOpponentMemory`/`DirectionalEmptyHistoryNote` moved
  immediately after, the placeholder moved after that. A DOM-order test (`data-testid^="e04-prep-"`
  markers) now proves the order directly, not by visual text search.

A fresh-context independent review (`REVIEW_RECORD.md`'s "Remediation review" section) verified
all four fixes by actually running the tests (not reasoning alone) and found no new blocking/
major issue — one MINOR finding (`local-previous-encounters.tsx` used a plain `<a>` instead of
`next/link`'s `<Link>`, functionally equivalent but inconsistent with the component it mirrors)
was fixed and re-verified (21/21 E04 Playwright tests, 21/21 `pages.test.tsx`, still green).

### Browser-verified, not merely inspected

Unlike the first implementation round (blocked by the devcontainer HMR/WebSocket limitation
below), this remediation round successfully started a local `next dev` server
(`PORT=3333 npx next dev`) and ran the real Gate E Playwright project against it
(`UI_LAB_BASE_URL=http://localhost:3333 npx playwright test --project=ui-lab-gate-e`) — the
devcontainer limitation previously disclosed turned out to affect interactive agent-browser
hydration specifically, not Playwright's own browser automation. This surfaced two further real,
locally-reproduced bugs in the remediation's own new tests (not production bugs), both fixed and
re-verified:

- A `getByText("Nordstrand IL vs Lysaker FK")` assertion was itself ambiguous after a client-side
  navigation: Next.js's own `__next-route-announcer__` accessibility live region duplicates the
  new page's heading text after a route change. Fixed by scoping to
  `getByRole("heading", { name: ... })` everywhere this text was asserted (4 call sites).
- The "no console error" test's filter did not yet know about `/api/csp-report`'s own failed
  beacon (`net::ERR_FAILED`) for the app's report-only CSP policy — confirmed, by directly
  instrumenting `requestfailed`, to be a pre-existing, every-page, dev-server-only artifact
  unrelated to this candidate, already whitelisted in `scripts/ui-lab-visual-review.mjs`'s own
  `isKnownDevServerNoise`. Fixed by matching that same convention.

**Final local result: all 21 E04 Playwright tests pass against a real running dev server** (both
candidate states, both panels). The full `ui-lab-gate-e` Playwright project (82 tests total) was
also run: 81 passed; the one unrelated failure
(`E02 — ... no rendered link targets an invented route ...`) resolved an `https://nextjs.org/docs/
messages/version-staleness` href — an artifact of this outdated local Next.js dev server's own
version-staleness banner injecting a real link into the DOM, confirmed by isolated re-run
(reproducible), entirely unrelated to any file this PR touches (that test and its surrounding
`describe` block are untouched by this branch). Not fixed here — out of scope, pre-existing,
caused by local tooling, not E04 code.

An unrelated Next.js CLI dev-server nudge (`next upgrade --agent=security`) appeared once during
local `next dev` startup, phrased as an instruction directed at the operating agent. It was not
acted on (no dependency upgrade was run) and is disclosed here rather than silently followed.

### Real CI result on the remediated HEAD

PR #858's actual GitHub Actions run on the remediation commit confirmed every one of the above
locally-observed results for real: `Lint`, `TypeScript Check`, `TypeScript Check (Workers)`,
`Tests`, `Tests (Workers)`, `Build`, `Policy Verify`, `Version Verify`, and — the one that
mattered most — **`UI Lab acceptance (Playwright, no capture)` passed** (9m7s), the exact job
that failed 2 of 76 tests on the pre-remediation HEAD. `Visual Authority Gate` reports `fail`,
which is the correct, expected state for `AWAITING_APPROVAL` (per ADR-0159) — not a technical
failure; it will flip to `success` once the owner posts `/visual-approve` or `/visual-reject`.

## Production-gap tracking (mission-brief §9)

- GitHub issue [#859](https://github.com/lagebj/matchboard/issues/859) — BLK-E04-01 and BLK-E04-03
  together (same function, `buildOpponentContext()`, a single-implementation correctness bug per
  the issue-and-arr-workflow three-way test — no competing source of truth).
- GitHub issue [#860](https://github.com/lagebj/matchboard/issues/860) — BLK-E04-05 (a missing
  capability, not a competing-truth residue).
- `docs/arr/0055-opponent-tactical-evidence-has-two-unreconciled-presentation-systems.md` —
  BLK-E04-02 (two competing tactical-evidence systems).
- `docs/arr/0056-opponent-score-has-two-unreconciled-sources.md` — BLK-E04-04 (two competing score
  sources), cross-linked to issue #859.

None of these five are fixed in this PR. All five are disclosed, classified, and tracked
separately per `docs/agents/issue-and-arr-workflow.md`; none required redesigning the E04 UI Lab
candidate.

## Local validation result (round 2, post-remediation)

Full local re-run after the E04-R1 through R4 fixes:

- `npm run lint` — clean (same 3 pre-existing, unrelated warnings in `compute-plan-integrity.ts`).
- `npx tsc --noEmit -p tsconfig.json` (default heap) hit the same pre-existing V8 heap ceiling
  this file already disclosed below for round 1. Re-run with `NODE_OPTIONS=--max-old-space-size=
  6144` completed with **zero errors, exit code 0** — genuine, authoritative evidence the default-
  heap OOM is purely an environment artifact, not a real type error, for the full post-remediation
  diff.
- `npx vitest run` (node config): 639/639 files, 6931/6931 tests pass (including the
  previously-flaky `player-development-cycle-insight.test.ts`, issue #856, passing this run —
  confirming its flakiness rather than a consistent failure).
- `npx vitest run --config vitest.config.components.ts`: 211/211 files, 1332/1332 tests pass.
- This candidate's own suite: `fixture-integrity.test.ts` 19/19; `pages.test.tsx` 21/21 (6 new
  tests added for the remediation: link-destination containment, `?open=` state, section-order,
  both panels' link audits).
- `npx playwright test --project=ui-lab-gate-e` against a real local dev server: 21/21 E04 tests
  pass; 81/82 for the whole Gate E project (see "Remediation round 2" above for the one unrelated
  failure).

## Local validation result (round 1)

`npm run validate` ran locally: lint, typecheck (app + workers), unit + component tests (850 test
files / 8256 tests), worker tests, `policy:verify` (PASSED, arm64 rebuild-hash drift advisory per
ARR-0037 — not a failure), version/terminology/architecture/Prisma-field/forbidden-SQL/supply-
chain/docs/legacy-visual/dead-code checks all passed. `npm run build` failed locally with no error
output (consistent with a silent OOM kill, not a compile error) — a known, pre-existing sandbox
resource limitation (same class as Gate E W2's own disclosed `BLK-E02-07`), not something this
branch introduced; it passes in real CI (confirmed: PR #858's `Build` check is green). Not re-run
against a clean `main` checkout to re-confirm pre-existing-ness given the ~245s cost and the
already-documented precedent, but no build-relevant change (no new dependency, no config change,
no new route outside the existing `dev/ui-lab` pattern every other Gate E wave already builds
under) exists in this branch to plausibly explain a build failure.

## Pre-existing environment limitation — partially superseded by round 2

Round 1 disclosed that local `next dev` + Playwright "cannot hydrate client components in this
sandboxed devcontainer (HMR WebSocket upgrade failure)." Round 2 found this does not block
Playwright's own browser-automation execution (only interactive agent-browser hydration,
apparently) — a real local dev server and a real local Playwright run both succeeded this round;
see "Remediation round 2" above for the actual results. The original limitation note is kept here,
not deleted, since it may still apply to other interactive-browsing workflows this PR did not
re-test.
