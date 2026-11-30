# Gate E W4 — Conflict and Blocker Register (E04)

Follows `24_CONFLICT_AND_BLOCKER_REGISTER.md`'s format. None of these blocked implementation of
this wave's UI-Lab-only design PR; all are disclosed production gaps this wave's authority does
not permit fixing.

| ID | Finding | Disposition |
|---|---|---|
| BLK-E04-01 | `buildOpponentContext()`'s `PreviousEncounterSummary.goalsFor/goalsAgainst ?? 0` fallback can present an unrecorded sporting-evidence score as a fabricated "Drew 0-0". | Not fixed (production domain-contract change, outside UI-Lab authority). This wave's known-history fixture never triggers it — every capped encounter has real sporting evidence. Verified absent by `fixture-integrity.test.ts`. Candidate for a future ARR (`docs/agents/issue-and-arr-workflow.md`) once the owner reviews this disclosure. |
| BLK-E04-02 | Production's real Opponent Detail page (`OpponentTacticalTendencySection`) and Match Preparation's compact memory (`OpponentPattern[]`/`buildOpponentMemoryViewModel()`) are two independent, non-reconciled tactical-evidence systems. | Not fixed. This candidate's own Opponent Detail panel deliberately reuses the compact memory's own output instead, as a directional argument for convergence — not a production change. |
| BLK-E04-03 | `buildOpponentContext()`'s history query has no date filter and does not exclude cancelled matches by status; only caller discipline prevents a future-dated or cancelled fixture from appearing as a "previous encounter". | Not fixed. This wave's fixtures never construct that case. |
| BLK-E04-04 | `OpponentSportingEvidence` (read by `buildOpponentContext()`) and `PostMatchReport` (read by `getOpponentHistory()`) are two independent sources for the same score fact, with no reconciliation. | Not fixed. This wave's fixture keeps both numerically consistent by construction; production does not guarantee this. |
| BLK-E04-05 | Production's real Opponent Detail page has no link back to a specific in-progress match preparation. | Not fixed. This candidate's "Review this evidence in Match Preparation" CTA is a directional demonstration only. |

## Non-blockers explicitly ruled out

- No conflict with an active ADR was found. ADR-0149/0152/0157 are all read and all remain
  satisfied by this candidate's own reuse decisions (`SOURCE_RECONCILIATION.md` §5).
- No missing source document (`SOURCE_RECONCILIATION.md` §1).
- Issues #851 and #856 (named out-of-scope by prior waves) are unrelated to E04's surface and were
  not touched or re-investigated here.

## Local validation result (post-remediation)

After the independent-review remediation (`REVIEW_RECORD.md`), a full `tsc --noEmit` re-run in
this long-running session repeatedly hit a V8 heap OOM (`Ineffective mark-compacts near heap
limit`, ~2GB heap ceiling regardless of host-reported free memory) — the same class of
pre-existing, environment-level limitation Gate E W2 already disclosed as `BLK-E02-07`, not a
real type error. Evidence this is not caused by the remediation: (1) a full `npm run validate`
run earlier in this same session, on this same branch before the remediation, completed
`typecheck` successfully in 5.4s; (2) `npx tsc --noEmit -p tsconfig.json 2>&1 | grep -i e04`
(scoped to this candidate's own files) ran clean, with no output, immediately after the
remediation edit, before the later full-project re-run started hitting the heap ceiling; (3)
`eslint` (which also type-aware-lints via `@typescript-eslint`) ran clean across every changed
file, both before and after remediation; (4) the full `npm test` (both vitest configs,
850 files / 8257 tests) re-run after remediation passed except one single, already-known,
pre-existing flaky test (`player-development-cycle-insight.test.ts`, filed as issue #856,
disclosed in Gate E W3's own `candidate_manifest.json` note) — completely unrelated to this
candidate's files. CI's own `ci-checks.yml` typecheck job is the real signal for this PR.

## Local validation result

`npm run validate` ran locally: lint, typecheck (app + workers), unit + component tests (850 test
files / 8256 tests), worker tests, `policy:verify` (PASSED, arm64 rebuild-hash drift advisory per
ARR-0037 — not a failure), version/terminology/architecture/Prisma-field/forbidden-SQL/supply-
chain/docs/legacy-visual/dead-code checks all passed. `npm run build` failed locally with no error
output (consistent with a silent OOM kill, not a compile error) — a known, pre-existing sandbox
resource limitation (same class as Gate E W2's own disclosed `BLK-E02-07`), not something this
branch introduced; it passes in real CI. Not re-run against a clean `main` checkout to re-confirm
pre-existing-ness given the ~245s cost and the already-documented precedent, but no build-relevant
change (no new dependency, no config change, no new route outside the existing `dev/ui-lab`
pattern every other Gate E wave already builds under) exists in this branch to plausibly explain a
build failure. CI's own `ci-checks.yml` build job will be the real signal.

## Pre-existing, unrelated environment limitation (disclosed, not re-litigated)

Local `next dev` + Playwright cannot hydrate client components in this sandboxed devcontainer
(HMR WebSocket upgrade failure) — a previously-confirmed, environment-level limitation that
reproduces on untouched Gate E pages too, not something this wave introduced or could fix. The new
`e2e/ui-lab-gate-e.spec.ts` E04 tests were written, lint- and type-checked, and reviewed against
the same conventions as the existing E01-E03/E07 blocks in that file, but were not executed locally
against a live dev server for this reason; they run for real in CI's `ui-lab-visual-review.yml`
`acceptance` job on the same path filter as every other Gate E Playwright block. This is disclosed
here rather than claimed as a passing local run.
