# ARR-0057: Baseline redeploy and Visual Authority release both bypass the acceptance-ownership contract

## State

Dispositioned — the Option A/B choice is decided (see Disposition below); tracked for
implementation in [issue #871](https://github.com/lagebj/matchboard/issues/871).

## Identified

2026-12-03 (PR #868 Round 5 final self-review, R868-10/11/12 remediation)

## Residue

Three independent mechanisms can each alias the shared `test.matchboard.football` slot, and only
one of them proves authorization against the current Test-slot ownership record before doing so.

1. **Acceptance pipeline** (`scripts/test-acceptance/{deploy.sh,cleanup.sh}`, the
   `acceptance-manual-recovery` workflow job): as of this round, every operation that changes the
   shared alias, the shared `DATABASE_URL`/`DIRECT_URL` env vars, or the ownership record itself
   first calls `verify-recovery-ownership.sh` → `recovery-decision.mjs`'s `decideRestoreBaseline`,
   which fails closed (never mutates) unless the request's own identity is verifiably authorized
   against the current owner and Vercel's own independently-observed alias state.
2. **Test-baseline redeploy** (`scripts/test-acceptance/deploy-test-baseline.sh`, triggered by
   `test-db-migrate.yml`'s `deploy-test-baseline` job after a merge to `main` brings a schema
   migration): unconditionally deploys `main` and aliases `test.matchboard.football` to the
   result, with **no ownership check of any kind** — only the shared `test-slot` concurrency group
   (serialization, not authorization — exactly the property this whole remediation programme
   established is insufficient on its own) protects it from racing an in-flight acceptance run.
3. **Visual Authority Gate release/failure paths** (`.github/workflows/visual-review-deploy.yml`
   lines ~97-98 and ~180-181): both call `scripts/test-acceptance/restore-baseline-alias.sh`
   unconditionally, gated only on the SEPARATE Visual Authority Test-slot lease's own state
   (`scripts/visual-authority/lease-cli.mjs get`) — never on the acceptance ownership record.
   `acceptance-ownership.mjs`'s own header comment already documents that this lease is a
   deliberately separate mechanism from acceptance ownership ("conflating them would mean a
   `/visual-review deploy` release could incorrectly look like an acceptance release, or vice
   versa") — but that same deliberate separation means a `/visual-review release` command, or a
   failed `/visual-review deploy` attempt, can restore the shared baseline with no awareness that
   a PR might currently hold a verified, accepted acceptance deployment there.

Concretely (mechanism 2): if PR B currently owns the Test slot with a verified, accepted
deployment, and a *different*, unrelated PR is merged to `main` with a migration,
`deploy-test-baseline.sh` runs and unconditionally overwrites `test.matchboard.football` —
destroying PR B's still-valid, accepted deployment with no record of why, and no status update to
PR B's own PR (which would still claim `ACCEPTED_ON_TEST` after Test no longer serves it,
reintroducing exactly the failure mode R868-12 fixed for the acceptance pipeline's own internal
transitions). Mechanism 3 produces the identical failure mode through a different trigger: a
maintainer running `/visual-review release` (or a visual-review deploy attempt failing) while an
unrelated PR legitimately owns the slot.

This is plausibly **not simply a bug** rather than an unexamined assumption: the same
`deploy-test-baseline` job's adjacent step, clearing the Visual Authority Gate's Test-slot lease,
carries its own explicit comment stating the opposite policy on purpose — "a baseline redeploy
legitimately preempts any held Visual Authority Gate Test-slot lease — main's own schema/code
just changed, so the Test slot reverts to baseline regardless of who held it. Unconditional, not
scoped to any one PR." A schema migration landing on `main` could plausibly invalidate *any*
PR's current Test occupancy anyway (that PR's own deployment was built against the pre-migration
schema), which would make "always force back to baseline on a migration, regardless of who's
there" a defensible, intentional design choice distinct from R868-10's cleanup scenario (where the
closing PR has no comparable claim to override anyone). Whether that reasoning was ever actually
applied to the ACCEPTANCE ownership record (as opposed to just the Visual Authority lease) is not
established anywhere in the codebase or its documentation — hence recorded here as residue, not
silently "fixed" by guessing which of the two competing policies is the intended one.

## Intended architecture

Not yet decided. Two live options, both consistent with "every operation that changes the shared
Test environment must prove it is authorized" (this remediation's own primary invariant), and both
apply uniformly to mechanisms 2 AND 3 above — whichever policy is chosen should not differ between
"a migration forced this" and "a human released a visual-review lease":

- **Option A — both callers also prove authorization.** `deploy-test-baseline.sh` and
  `visual-review-deploy.yml`'s own restore call sites run the same shared
  `verify-recovery-ownership.sh`/`decideRestoreBaseline` contract before aliasing, using a non-PR
  requester identity; proceed only on `NO_OP` (nobody currently owns the slot) and refuse
  (report, do not alias) when a real PR verifiably owns it. This treats "is it safe to touch the
  shared slot" as the same question regardless of which trigger is asking.
- **Option B — the existing override-on-migration policy (already explicit for the Visual
  Authority lease) is extended, deliberately, to acceptance ownership too**: either trigger always
  wins, any current acceptance owner is explicitly marked (R868-12's own machinery:
  `ACCEPTED_SUPERSEDED` or an equivalent "preempted" state) rather than left silently
  contradicted, and ownership is explicitly released as part of the restore.

Either is implementable with the infrastructure this remediation already built; neither should be
chosen without the project owner confirming which failure mode (destroying a PR's accepted
deployment silently, vs. a migration-pending PR or a maintainer's `/visual-review release` that
can't proceed until an active acceptance run or stale ownership record clears) is actually the
lesser evil for these two triggers.

## Evidence

- `scripts/test-acceptance/deploy-test-baseline.sh:28-29` — unconditional `vercel_ alias set
  "$DEPLOY_URL" test.matchboard.football`, no ownership read anywhere in the file.
- `.github/workflows/test-db-migrate.yml:107-123` (`deploy-test-baseline` job) — `concurrency:
  group: test-slot` is the *only* safeguard; already has `GH_TOKEN`/`GITHUB_REPOSITORY` env and
  `issues: write` permission (for the unrelated Visual Authority lease clear), so wiring in
  Option A would need no new workflow permission/env configuration.
- `.github/workflows/test-db-migrate.yml:140-143` — the adjacent step's own comment, explicitly
  stating the "overrides regardless of who held it" policy for the Visual Authority lease
  specifically, not extended to (or ruled out for) acceptance ownership.
- `scripts/test-acceptance/recovery-decision.mjs` — the shared `decideRestoreBaseline` decision
  layer Option A would reuse without modification (a non-PR requester identity for which no real
  ownership record would ever match naturally resolves to `NO_OP` when unowned, `STALE` when a
  real PR owns it and the alias verifies, `UNKNOWN` otherwise — already correct for Option A's
  needs with zero changes to that function).
- `.github/workflows/visual-review-deploy.yml:97-98,180-181` — the two unconditional
  `restore-baseline-alias.sh` calls, each gated only on `scripts/visual-authority/lease-cli.mjs`'s
  own (unrelated) lease state.
- `scripts/test-acceptance/acceptance-ownership.mjs:1-13` — its own header comment, already
  documenting the deliberate separation between the Visual Authority lease and acceptance
  ownership, written before this ARR's specific failure scenario (a release/failure path
  physically restoring the shared alias with no acceptance-ownership awareness) was identified.

## Impact

- A migration-triggered baseline redeploy, OR a `/visual-review release`/failed-deploy path, can
  silently destroy another PR's accepted, currently-serving Test deployment, with no record of
  why and no status update to that PR — reintroducing, via two further unaudited paths, exactly
  the "two PRs both look like the current occupant" / "an accepted PR's status silently goes
  stale" failure modes R868-10/12 fixed for the acceptance pipeline's own internal operations.
- This is a real, currently-live gap, not merely a historical concern: nothing in this round's
  remediation closes it, since `test-db-migrate.yml`/`deploy-test-baseline.sh` and
  `visual-review-deploy.yml` were outside the Round 5 brief's named file list (`deploy.sh`,
  `cleanup.sh`, the acceptance-ownership/recovery-decision modules,
  `verify-recovery-ownership.sh`, `test-acceptance.yml`).

## Containment

- Do not assume either caller's alias change is observably "safe" merely because the `test-slot`
  concurrency group serializes it against acceptance-deploy/cleanup/manual-recovery —
  serialization is not authorization, the exact distinction this whole remediation programme
  exists to enforce everywhere else.
- Do not independently patch `deploy-test-baseline.sh` or `visual-review-deploy.yml` with their
  own, different ownership checks without resolving which of Option A/B above is intended — that
  would create a FOURTH and FIFTH, subtly different ownership rule, the precise anti-pattern
  R868-10/11/12's own brief explicitly warned against ("Do not create separate, subtly different
  ownership rules in each shell script").

## Resolution criteria

- [x] Project owner decides between Option A and Option B — **decided 2026-12-07 (ADR-0169,
      Gate F PR #881): Option A**, applied consistently to both mechanism 2 and mechanism 3.
      Routine baseline redeploys and `/visual-review release`/failed-deploy paths must not
      silently preempt an active, valid acceptance owner; any forced restoration must go through
      a separately defined, explicit, auditable emergency-override contract, not the default
      unconditional path either mechanism uses today.
- [ ] `deploy-test-baseline.sh` and `visual-review-deploy.yml`'s restore call sites implement
      Option A, reusing `recovery-decision.mjs`'s existing `decideRestoreBaseline` rather than new,
      separate rules. **Not yet implemented.**
- [ ] A regression test proves each refuses to overwrite a verified, currently-owned acceptance
      deployment, and that the defined emergency-override path remains available and auditable
      when deliberately invoked. **Not yet implemented.**

## Disposition

**Decision recorded (ADR-0169, 2026-12-07): Option A.** Active Test-slot ownership must not be
silently preempted by either mechanism 2 (migration-triggered baseline redeploy) or mechanism 3
(Visual Authority release/failure paths); both must prove authorization via the shared
`decideRestoreBaseline` contract before aliasing, with a separately defined emergency-override
path for deliberate forced restoration. **Implementation pending** — `deploy-test-baseline.sh`
and `visual-review-deploy.yml` have not yet been updated, and issues #871–#874 remain open. This
ARR becomes `Resolved` once both call sites implement Option A and the regression test above
passes — a decided architecture is not the same as an implemented one.

## Related decisions

ADR-0169 (2026-12-07) — records the product owner's Option A decision, per Gate F PR #881's
Decision Register `DR-7`. Does not itself modify any deployment workflow.

## History

### 2026-12-03

Identified during PR #868 Round 5 final self-review remediation (R868-10/11/12).

### 2026-12-07

Gate F PR #881 remediation reconciled this ARR as Decision Register item `DR-7`. The product
owner decided Option A (ADR-0169). State moved to `Dispositioned`. Implementation (updating
`deploy-test-baseline.sh` and `visual-review-deploy.yml`, closing issues #871–#874) has not
started; this ARR remains open until it does.
