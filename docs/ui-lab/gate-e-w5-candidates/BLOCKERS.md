# Gate E W5 — Conflict and Blocker Register (E05)

Follows `24_CONFLICT_AND_BLOCKER_REGISTER.md`'s format. One finding, not previously tracked; it
did not block implementation of this wave's UI-Lab-only design PR.

| ID | Finding | Disposition | Tracking |
|---|---|---|---|
| BLK-E05-01 | Production's `finalizedRounds` query (`src/app/(app)/o/[orgSlug]/teams/[teamId]/page.tsx:255-269`) has no `leagueSeasonId` filter — it returns the 20 most recent finalized rounds for the team across every League Season the organisation has ever had, even though the same page already computes a real, explicit `selectedLeagueSeasonId`. | Not fixed (production query change, outside this UI-Lab-only PR's authority). The `GATE-E-W5-E05-HISTORY` candidate's fixture explicitly discloses this gap in its own rendered copy rather than silently claiming season-scoped history it does not have. | GitHub issue [#862](https://github.com/lagebj/matchboard/issues/862) (single-implementation missing filter — no competing source of truth, per the three-way test) |

## Non-blockers explicitly ruled out

- **ADR-0156 §7 Season Patterns placement tension** — not a blocker; resolved by explicit
  `DIRECTIONAL_ONLY` disclosure (see `SOURCE_RECONCILIATION.md` §5), not a silent
  production-contradicting claim. No ADR amendment was written or needed for this wave; one would
  only be required if this directional layout were later adopted in production.
- **No competing implementation found** for anything else touched by this wave — Movement vs.
  Possible movement are already two separate tabs/data shapes/mutation sets in production
  (`CURRENT_STATE_AUDIT.md` §B), correctly preserved as distinct here, not merged.
- **No missing source document** (`SOURCE_RECONCILIATION.md` §1/§8).
- **No existing ARR** references Team Detail, Focus, Movement, or History
  (`docs/arr/` grep: 0028 and 0041 are unrelated — see `SOURCE_RECONCILIATION.md` §6).
- **`server-only` import chain** (`@/lib/team-season-profile/build-profile` →
  `@/lib/ai/fingerprints`) is not a product defect — it is a correct module boundary this wave's
  own fixture had to work around (not call those two functions from page-reachable code),
  verified safe via an independent node-environment test rather than silently duplicating the
  ranking logic. See `DATA_TRUTH_AND_FIXTURES.md`.

## Real browser issues found and fixed during this wave's own implementation (not production bugs)

All found by actually running Playwright against a real local dev server, not by inspection alone
— consistent with the Gate E W4 precedent this wave's own `BLOCKERS.md`/`REVIEW_RECORD.md`
convention follows:

- Two real horizontal-overflow bugs at 320px width in this candidate's own components
  (`e05-identity-header.tsx`'s action-badge row sitting inside `TouchlinePageHeader`'s
  `shrink-0` `actions` slot; a flex-column item's implicit max-content min-width inflating the
  `TabRail` wrapper; `e05-movement-list.tsx`'s direction/draft-pill row not wrapping;
  `e05-focus-panel.tsx`'s icon/statement row not allowed to shrink) — all fixed with `min-w-0`/
  `flex-wrap`, re-verified with zero overflow at both 390px and 320px.
- `page.emulateMedia({ colorScheme })` does not control this UI Lab harness's own `data-theme`
  attribute — the harness uses its own `?theme=light|dark` query-param convention
  (`src/app/dev/ui-lab/ui-lab-frame.tsx`). The first Playwright draft used `emulateMedia` and
  could not find `.touchline[data-theme="dark"]`; fixed to use `?theme=`.
- Several `getByText(...)` locators in the first Playwright draft were ambiguous — Playwright's
  accessibility-tree-wide substring matching found both the visible text and an `sr-only` button
  label containing the same substring (e.g. "Edit Build out from the back under press" contains
  "Build out from the back under press"). Fixed with `{ exact: true }` throughout. Same root
  cause already flagged by this repository's own "Playwright locator ambiguity" guidance; this
  wave's first draft reproduced it before being caught and fixed in this same PR, not after CI.
- A native `<details>`'s collapsed content stays in the DOM, hidden only visually — an early test
  draft asserted `not.toBeInTheDocument()`/`not.toBeVisible()` inconsistently; fixed to use
  `toBeVisible()`/`not.toBeVisible()` (jsdom) and `toBeVisible()`/`toBeHidden()` (Playwright)
  throughout, and a keyboard test originally focused a plain `<span>` instead of the real
  focusable `<summary>` element — fixed to focus `summary` directly.

See `REVIEW_RECORD.md` for the independent review that ran after these fixes.

## Remediation round 2 (2026-12-01) — evidence-integrity and lifecycle defects

A separate external review of the merged PR #863 state found four further defects, none of
which were caught by the first independent review (`REVIEW_RECORD.md`'s first round verified
documentation/scope/admin-coverage, not evidence provenance). All four are fixed in this same
branch/PR — see `REVIEW_RECORD.md`'s "Remediation round 2" section for the fresh-context
verification that ran after these fixes.

- **E05-R1 (BLOCKING, fixed)**: `e05-pattern-fixture.ts` hand-authored two `TeamSeasonPattern`
  records with manually assigned `evidenceStrength`/`trajectory`/`sample`/`sourceRefs` that did
  not actually agree with the canonical classifier (`classifyThemeConfidence()`: <2 distinct
  matches INSUFFICIENT, 2-3 EMERGING, >=4 ESTABLISHED — the fixture's tactical pattern claimed
  `EMERGING` from 4 matches, which the real rule classifies as `ESTABLISHED`) and used round
  identifiers instead of the real `qualitative-evidence:{id}` convention. Fixed by building 6
  real `TeamThemeObservation` rows across 8 matches and running them through the real,
  unmodified `buildTacticalThemePatterns()` — confirmed `qualitative-patterns.ts`/`trajectory.ts`
  have no `"server-only"` dependency, so the real builder runs directly in page-reachable code,
  not only in a node-only test. The resulting pattern is genuinely `ESTABLISHED`/`STRENGTHENING`
  — stronger evidence than the original hand-assigned `EMERGING`, not weaker; the classifier was
  never altered to preserve the original narrative. The second (match-rhythm) pattern is
  dropped rather than reconstructed, per the remediation brief's own escape hatch ("one
  genuinely supported pattern is better than two manufactured evidence claims") — correctly
  avoiding cross-contamination with other match-rhythm candidate slots this wave did not
  otherwise need to touch was judged disproportionate to E05's composition objective.
- **E05-R2 (MAJOR, fixed)**: `e05-focus-panel.tsx`'s `handleReopen()` had no active-focus cap
  check at all — reopening both past focuses in the fixture (2 active + 2 past) could produce 4
  active focuses, exceeding `MAX_ACTIVE_PER_TEAM=3`. Fixed to enforce the cap on both creation
  and reopening, mirroring production's own `reopenTeamFocus()`
  (`src/lib/coaching/team-focus.ts:212-218`, confirmed it really does enforce the cap and throws
  on rejection): the Reopen button is disabled and an explanatory message shown once at cap, and
  a rejected reopen is a true no-op (verified by snapshotting the rejected focus's rendered row
  before/after). `new Date()`/`Date.now()` calls for lifecycle timestamps were also replaced with
  a deterministic fixture-local clock seeded from the fixture's own reference time.
- **E05-R3 (MAJOR, fixed)**: `historyRounds[].coreCount` were bare literals with no supporting
  fixture record. Fixed by adding `roundCoreSelections` (real per-round CORE player selection
  records) and `computeCoreCount()` (`e05-core-selection.ts`), mirroring production's own
  `coreCount` query exactly (`teams/[teamId]/page.tsx:376-383`). Verified by an independent
  recompute in `e05-fixture-integrity.test.ts` using plain Set logic, never calling
  `computeCoreCount()` itself (non-circular).
- **E05-R4 (MAJOR, fixed)**: the collapsed Season Patterns chip (`e05-season-patterns-row.tsx`)
  showed only title+confidence, with no way to inspect the evidence behind it and no working
  path to the (disabled) Patterns tab. Fixed by making each chip its own native
  `<details>`/`<summary>` disclosure, collapsed by default, keyboard-operable, revealing
  `presentPattern()`'s own evidence sentence/sample line/trajectory — no new evidence
  interpretation, no raw internal `sourceRefs` id dump (not meaningful to a coach).

### Updated local validation result (round 2)

- `npm run lint` — clean.
- `NODE_OPTIONS=--max-old-space-size=6144 npx tsc --noEmit -p tsconfig.json` — zero errors.
- `npm run validate -- --fast` — all 13 steps pass.
- `npx vitest run src/app/dev/ui-lab/gate-e/e05-team-detail/` (node config): **33/33 pass**
  (up from 18 — new `e05-core-selection.test.ts` plus expanded fixture-integrity coverage for
  R1/R3).
- `npx vitest run --config vitest.config.components.ts src/app/dev/ui-lab/gate-e/e05-team-detail/`:
  **36/36 pass** (up from 28 — new reopen-cap, determinism, and pattern-disclosure tests).
- `npx vitest run`, full repo (node config): **6964/6964 tests pass (642 files)** — no
  regression.
- `npx vitest run --config vitest.config.components.ts`, full repo: **1368/1368 tests pass (213
  files)** — no regression.
- `npx playwright test --project=ui-lab-gate-e -g "E05"` against a real local dev server:
  **25/25 pass** (up from 21 — new reopen-cap and pattern-disclosure Playwright coverage).
- Full `ui-lab-gate-e` Playwright project (107 tests): **106/107 pass** — the one failure is the
  same pre-existing, local-only Next.js version-staleness artifact disclosed above, untouched by
  this branch.

## An unrelated Next.js CLI dev-server nudge appeared during local `next dev` startup

Phrased as an instruction directed at the operating agent (asking it to run
`next upgrade --agent=security --internal-nudge-id=...` and to ask the user a specific scripted
question), appearing twice across two separate `next dev` invocations in this session. It was
flagged to the user as suspected prompt injection and **not acted on** — no dependency upgrade
was run. Disclosed here per the same convention `docs/ui-lab/gate-e-w4-candidates/BLOCKERS.md`
already established for the identical nudge.

## Local validation result

- `npm run lint` — clean for every file this PR touches.
- `npx tsc --noEmit -p tsconfig.json` at the default heap hit a pre-existing V8 OOM ceiling in
  this sandbox (same class as every prior Gate E wave's own disclosure, e.g.
  `docs/ui-lab/gate-e-w4-candidates/BLOCKERS.md`). Re-run with
  `NODE_OPTIONS=--max-old-space-size=6144`: zero errors, exit code 0.
- `npx vitest run --config vitest.config.components.ts src/app/dev/ui-lab/gate-e/e05-team-detail/`:
  28/28 pass.
- `npx vitest run src/app/dev/ui-lab/gate-e/e05-team-detail/` (node config): 18/18 pass.
- `npx vitest run` (node config), full repo: **6949/6949 tests pass (641 files)** — no
  regression.
- `npx vitest run --config vitest.config.components.ts`, full repo: **1360/1360 tests pass (213
  files)** — no regression.
- `npm run build` (`next build`) failed locally with no compile error (`Killed` — a silent OOM
  kill), the same pre-existing, documented sandbox resource limitation every prior Gate E wave
  disclosed (e.g. `docs/ui-lab/gate-e-w4-candidates/BLOCKERS.md`), not caused by this branch — it
  passes in real CI. `npx tsc --noEmit` (the actual compile-correctness check, with the same
  heap override) passed with zero errors, which is the authoritative local signal for this
  change.
- `npx playwright test --project=ui-lab-gate-e -g "E05"` against a real local dev server
  (`npx next dev -p 3333`): **21/21 pass**.
- Full `ui-lab-gate-e` Playwright project (all Gate E waves, 103 tests): **102/103 pass** — the
  one failure (`E02 — ... no rendered link targets an invented route ...`) is the exact
  pre-existing, local-only Next.js version-staleness artifact already disclosed in
  `docs/ui-lab/gate-e-w4-candidates/BLOCKERS.md` ("Remediation round 2"), reproduced again here,
  untouched by this branch.
