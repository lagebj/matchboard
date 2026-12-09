# ARR-0058: Visual Authority scenario fingerprinting has two divergent implementations

## State

Identified

## Identified

2026-12-09 (independent review of PR #888, AU-D1a remediation)

## Residue

Two separate functions each compute "the effective visual-content fingerprint for a scenario at a
given ref," and they can disagree for the same scenario at the same ref.

1. **`run-gate.mjs`'s `fingerprintForScenarioAtRef()`** (used by the live, merge-blocking
   `Visual Authority Gate` check): for a `componentOwners` path that is **shared** by more than one
   scenario (`computeSharedComponentOwnerPaths()`, `scoped-export-content.mjs`, issue #827), it
   resolves the path to only the named-export text that scenario's *other* `componentOwners` files
   actually import from it, not the whole file — and it determines "is this path shared" from the
   **current** (`headSha`) scenario registry, even when the fingerprint being computed is for an
   **older** ref (e.g. a `legacyApproval.revisionSha` from months earlier).
2. **`status-report.mjs`'s own, separate `fingerprintForScenarioAtRef()`** (used by the read-only
   `npm run visual-authority:status` reporting tool, which the repository's own `DESIGN_AUTHORITY_
   REGISTER.md` was built from): reads every `componentOwners` path's raw, whole-file content
   directly — no shared-path detection, no export scoping, at any ref.

Observed concretely on PR #888 (test-only diff, touching no file either scenario names as an
owner): the live gate's evaluation reported `A01`/`A02` as `STALE`/`INVALID` ("Historical manifest
approval ... no longer matches the current visual-content fingerprint"), while
`npm run visual-authority:status -- --gate A`, run against the identical commit, reported both as
`APPROVED` via the same `LEGACY_MANIFEST` approval record. Both tools claim to answer the same
question about the same scenario at the same ref and give opposite answers.

The scoped-export mechanism (`scoped-export-content.mjs`, issue #827) was added after `A01`/`A02`'s
original legacy approval (PR #777, predating the scoped-export module by a clearly later issue
number) — so that original approval's fingerprint was never computed with export-scoping applied
at all. Whether `A01`/`A02`'s `touchline-widget.tsx` (or another named owner) has since become
"shared" with a scenario introduced after PR #777 is not established in this record; what is
established is that the two tools' algorithms differ in a way that can independently flip a
scenario's reported state without any of its own `componentOwners` file content changing.

## Intended architecture

Not yet decided which of the two algorithms (or a third, reconciled one) should be the single
answer. Both tools' own header comments assert they are "the one approval-decision algorithm" via
shared use of `resolve-approval.mjs` — true for the decision *logic*, not for the fingerprint
*input* that logic consumes, which is exactly the gap this record exists to close. Candidates,
none selected here:

- Make `status-report.mjs` call the same scoped-export-aware fingerprint function `run-gate.mjs`
  uses (one owning implementation, per this repository's own centralisation principle), likely by
  extracting `run-gate.mjs`'s `fingerprintForScenarioAtRef()` into a shared module both import.
- Make the scoped-export fingerprint computation time-consistent: when fingerprinting an older ref,
  determine "is this path shared" from the scenario registry **as it existed at that ref**, not
  from the current registry — otherwise a scenario's own historical approval can be invalidated
  retroactively by scenarios introduced after it, with no change to its own files.
- Or decide that `status-report.mjs`'s simpler, un-scoped algorithm is the one that should survive,
  and move the live gate to match it (accepting the over-invalidation cost scoped-export exists to
  avoid).

## Evidence

- `scripts/visual-authority/run-gate.mjs:188-205` (`fingerprintForScenarioAtRef`) — applies
  `scopedSharedContent()` for any path in `sharedComponentOwnerPaths`, computed once from
  `loadScenarioRegistry(headSha)` (line 292) and reused for every fingerprint call in the run,
  including historical-sha lookups (lines 307-333).
- `scripts/visual-authority/status-report.mjs:165-169` (`fingerprintForScenarioAtRef`, inside
  `resolveScenariosForSourcePr`) — reads each `componentOwners` path's raw content directly via
  `client.readFileAtRef`, with no shared-path detection and no call into
  `scoped-export-content.mjs` at all.
- `scripts/visual-authority/scoped-export-content.mjs:130-136` (`computeSharedComponentOwnerPaths`)
  — pure over "the already-loaded scenario registry," i.e. whichever registry snapshot its caller
  happened to load; `run-gate.mjs` always passes the current-`headSha` snapshot, even when
  fingerprinting a different ref.
- Direct observation (2026-12-09): `gh run view` on PR #888's `Evaluate Visual Authority Gate` job
  logged `INVALID: A01: Historical manifest approval ... no longer matches the current
  visual-content fingerprint ... A02: ...` for the exact HEAD `417fc05d4b48c1104187f9f2fb92f70f71356d0c`,
  while `npm run visual-authority:status -- --gate A` run locally against a checkout of that same
  commit printed `A01 APPROVED LEGACY_MANIFEST #777 ... 7dbdf85ccf` and `A02 APPROVED LEGACY_MANIFEST
  #777 ... 7dbdf85ccf`.

## Impact

- The live, merge-blocking `Visual Authority Gate` check and the repository's own read-only
  governance reporting tool can disagree about whether a scenario is currently approved, for the
  identical commit. `DESIGN_AUTHORITY_REGISTER.md` (and any future reconciliation pass built from
  `status-report.mjs`) can therefore assert a scenario is `APPROVED`/`GOLDEN_*` while the live gate
  would independently report it `STALE`/`INVALID` for the same content — a real, not hypothetical,
  disagreement between this repository's two sources of truth for the same fact.
- Any future PR that happens to touch a broad, applicable prefix (even correctly, for real
  rendered-content reasons) and causes the gate to evaluate `A01`/`A02` (or any other scenario
  whose approval predates the scoped-export mechanism) risks an unexplained `INVALID` that a
  maintainer cannot resolve by inspecting the scenario's own files — only by understanding this
  two-algorithm divergence first.
- This is architectural residue, not an ordinary bug: two independently-maintained implementations
  compete to answer "what is this scenario's fingerprint," each internally consistent, each
  documented as authoritative, and neither aware the other exists or differs.

## Containment

- Do not "fix" a scenario's reported staleness by re-running `promote-to-golden.mjs` or editing a
  manifest's `approval` block to paper over a disagreement between the two tools — that would
  record a new approval against whichever algorithm happens to be checked at the time, not resolve
  which algorithm is correct.
- Do not add a third, independent fingerprint implementation anywhere else in this subsystem
  (e.g. inside a future reconciliation script) without first reading this record.
- Do not assume `status-report.mjs`'s output is authoritative over the live gate's, or vice versa,
  when investigating a scenario's approval state until this ARR is dispositioned.

## Resolution criteria

- [ ] One fingerprint algorithm (scoped-export-aware or not) is selected and implemented as the
      single shared function both `run-gate.mjs` and `status-report.mjs` call.
- [ ] If the scoped-export algorithm survives, it is also made time-consistent: fingerprinting an
      older ref uses that ref's own scenario registry to determine path-sharing, not the current
      one.
- [ ] A regression test proves `run-gate.mjs`'s and `status-report.mjs`'s fingerprints agree for
      the same scenario/ref across at least one shared-path case and one non-shared-path case.
- [ ] `A01`/`A02`'s actual current state is re-verified under the reconciled algorithm and, if
      genuinely stale, given a fresh `/visual-approve`; if not, confirmed to no longer disagree
      between the two tools.

## Disposition

Pending. No ADR exists yet deciding which algorithm should be authoritative; this record does not
invent that decision.

## Related decisions

None yet.

## Related implementation

None yet. Found and disclosed during PR #888 (Gate G AU-D1a) and PR #889's (governance fix for the
unrelated `classify.mjs` test-file-matching defect) independent review; neither PR implements a
fix for this finding — PR #889 scoped itself to the test-file classification defect only, per its
own brief's explicit "minimum safe classification correction" instruction.

## Supersedes

None.

## Superseded by

None.

## History

### 2026-12-09

Record created during the independent review of PR #888 (Gate G AU-D1a), while investigating why
the live Visual Authority Gate reported `A01`/`A02` as stale on a PR that touched neither
scenario's own component files.
