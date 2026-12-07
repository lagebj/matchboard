# Design Authority Register

Every Gate A–E UI Lab scenario, its effective approval state, and the evidence for that state.
This is the Gate F reconciliation the brief asked for: **not** a re-reading of each manifest's own
`approval` field (per ADR-0159, `approval: null` is never evidence of no approval), but the actual
effective state, established as described in `README.md`'s Methodology section.

## State taxonomy (as defined by the Gate F brief)

- **CANDIDATE** — a design exists, no verified approval for this exact revision.
- **OWNER_APPROVED** — a valid owner approval exists in the GitHub comment ledger, supported by the applicable revision/fingerprint.
- **GOLDEN_RECORDED** — the approval has been promoted into `candidate_manifest.json`'s `approval` block via `scripts/visual-authority/promote-to-golden.mjs`.
- **GOLDEN_PUBLISHED** — the golden state has been archived to a durable GitHub Release and can be independently retrieved.
- **INVALID_OR_STALE** — a prior approval exists but no longer applies to the current design/content.

`OWNER_APPROVED*` (asterisked) marks a state this register **manually reconstructed** from the
PR-comment ledger because `npm run visual-authority:status` reports `UNVERIFIABLE` for it (see
"Tooling gap" below) — it is evidence-backed but not independently fingerprint-reverified the way
the live gate does automatically on every PR. Treat it as **provisional** until re-verified by a
PR that actually touches the scenario (at which point the live gate's own check settles it).

## Totals (118 logical scenario IDs across 117 manifest entries — see "A07 numbering" below)

| State | Count | Gates |
|---|---:|---|
| `GOLDEN_PUBLISHED` | 30 | A (W1–W4, minus the 9 now-stale ones) |
| `INVALID_OR_STALE` | 9 | A (A07 ×6, A10 ×3) |
| `GOLDEN_RECORDED` (not yet published) | 5 | B (W1 only) |
| `OWNER_APPROVED` (tool-verified) | 21 | B (W2–W5, 13) + C (W1, 8) |
| `OWNER_APPROVED*` (reconstructed) | 53 | C (W2–W3, 11) + D (W1–W2, 20) + E (W1–W7, 22) |

**Zero scenarios are plain `CANDIDATE` with no approval evidence at all** — every logical scenario
ID across Gates A–E has at least one real, traceable owner approval. **Zero scenarios outside Gate
A are `GOLDEN_PUBLISHED`** — only Gate A has ever been archived to a GitHub Release
(`gate-a-golden-2026-10-16`, verified to exist via `gh release view`), and that release is itself
now partially stale (see below). `scripts/visual-authority/promote-to-golden.mjs` has been run
exactly twice in this programme's history: once for all of Gate A (2026-10-16) and once for Gate B
W1 only (around PR #790, 2026-10-20, never followed by a release).

### A07 numbering

Gate A's own manifest literally combines two logical scenario IDs into one entry,
`"A07-S1/A07-S2"` — this is why the brief's expected table says Gate A has "38 manifest entries
representing 39 logical scenario IDs." This register follows the manifest's own entry grouping
and notes the 2-ID merge inline.

## Tooling gap found during this reconciliation (file as a follow-up, do not patch silently)

`scripts/visual-authority/status-report.mjs` resolves each scenario's approval by reading
`candidate.sourcePr` from its manifest entry and checking only that PR's comment thread — this is
a documented, intentional limitation (its own header comment: "a scenario whose componentOwners
were also touched by a LATER PR than its own introducing one is a known, disclosed limitation").
The `sourcePr` field is populated for Gate A (via the legacy `approval.revisionSha` path) and Gate
B/Gate C W1 (via a real `sourcePr` field), but **it was never populated for Gate C W2–W3, all of
Gate D, or all of Gate E** — 53 of 118 scenarios. For those, the tool reports `UNVERIFIABLE`
("No verified sourcePr recorded for this candidate") even where a real, explicit `/visual-approve`
comment naming that exact scenario exists on a later PR. This register reconstructs those 53
states by hand (see each row's evidence column); the live, PR-scoped `Visual Authority Gate` CI
check is unaffected by this gap (it only ever evaluates its own PR's diff and comment thread), so
no merged PR was incorrectly gated — this is a reporting/traceability gap, not a safety gap.
**Correction (2026-12-07, F881-03):** a bare metadata backfill of `sourcePr` is not by itself a
sufficient fix — see `DECISION_REGISTER.md`'s `DR-8` for the full technical remediation
specification (cross-PR provenance resolution, fingerprint re-verification, rejection precedence),
none of which is implemented by this PR. Every `OWNER_APPROVED*` entry below remains **provisional**
until that remediation ships and re-verifies it.

## PR #867's approval, scoped precisely (per the brief's explicit instruction)

PR #867 (Gate E W7, merged `8df2a31f7`) posted one unscoped `/visual-approve
5a5e4c54f6103cf17177ad84a10fe17336e9555d` comment with no `scenarios:` line. Per
`resolve-approval.mjs`'s `unscopedScenarioIds()`, an unscoped approval matches every scenario whose
`componentOwners` intersect the PR's own changed-files diff. PR #867's diff (`gh pr view 867 --json
files`) touched only `src/app/dev/ui-lab/gate-e/e08-squad-proposal/**`, its tests, `e2e/`,
`scripts/test-acceptance/`, and version/lockfile bumps — **no** file under `src/domain/positions/`,
`src/lib/selection/`, or any other gate's `componentOwners` list. The approval therefore covers
**exactly** `GATE-E-W7-E08-VALID`, `-INVALID`, `-EXISTING`, `-PROVIDER-FAILURE`, and nothing else —
not every Gate E candidate, not the Gate A–E programme. This matches the brief's explicit
instruction not to over-read this approval.

## Gate A golden release vs. current staleness

The `gate-a-golden-2026-10-16` GitHub Release is real and independently verified
(`gh release view gate-a-golden-2026-10-16`). It archives all 39 then-approved scenario IDs,
including a disclosed caveat that released capture bytes are pixel-identical but not byte-identical
to the original local captures (PNG encoder non-determinism between local and CI). Since then, 9
scenario IDs (A07's six lineup-concurrency states, A10's three structured-proposal-review states)
had a `componentOwner` change invalidate their fingerprint, and no fresh `/visual-approve` has been
posted — they are `INVALID_OR_STALE` **despite** the manifest's frozen `approval.state: APPROVED`
and the release still existing. The release itself is not deleted or wrong; it is a point-in-time
archive that no longer speaks for 9 of its 39 entries.

## Full register

### gate-a-w1

| Scenario ID | Effective state | Evidence |
|---|---|---|
| `A01` | **GOLDEN_PUBLISHED** | Release `gate-a-golden-2026-10-16`; manifest `approval.state=APPROVED` |
| `A02` | **GOLDEN_PUBLISHED** | Release `gate-a-golden-2026-10-16`; manifest `approval.state=APPROVED` |
| `A06` | **GOLDEN_PUBLISHED** | Release `gate-a-golden-2026-10-16`; manifest `approval.state=APPROVED` |
| `A12` | **GOLDEN_PUBLISHED** | Release `gate-a-golden-2026-10-16`; manifest `approval.state=APPROVED` |

### gate-a-w2

| Scenario ID | Effective state | Evidence |
|---|---|---|
| `A04-S1` | **GOLDEN_PUBLISHED** | Release `gate-a-golden-2026-10-16`; manifest `approval.state=APPROVED` |
| `A04-S2` | **GOLDEN_PUBLISHED** | Release `gate-a-golden-2026-10-16`; manifest `approval.state=APPROVED` |
| `A04-S3` | **GOLDEN_PUBLISHED** | Release `gate-a-golden-2026-10-16`; manifest `approval.state=APPROVED` |
| `A04-S4` | **GOLDEN_PUBLISHED** | Release `gate-a-golden-2026-10-16`; manifest `approval.state=APPROVED` |
| `A04-S5` | **GOLDEN_PUBLISHED** | Release `gate-a-golden-2026-10-16`; manifest `approval.state=APPROVED` |
| `A04-S6` | **GOLDEN_PUBLISHED** | Release `gate-a-golden-2026-10-16`; manifest `approval.state=APPROVED` |

### gate-a-w3

| Scenario ID | Effective state | Evidence |
|---|---|---|
| `A03-S1` | **GOLDEN_PUBLISHED** | Release `gate-a-golden-2026-10-16`; manifest `approval.state=APPROVED` |
| `A03-S2` | **GOLDEN_PUBLISHED** | Release `gate-a-golden-2026-10-16`; manifest `approval.state=APPROVED` |
| `A03-S3` | **GOLDEN_PUBLISHED** | Release `gate-a-golden-2026-10-16`; manifest `approval.state=APPROVED` |
| `A03-S4` | **GOLDEN_PUBLISHED** | Release `gate-a-golden-2026-10-16`; manifest `approval.state=APPROVED` |
| `A07-S1/A07-S2` | **INVALID_OR_STALE** | Golden-published 2026-10-16 (release `gate-a-golden-2026-10-16`); invalidated by a later componentOwner change, no fresh `/visual-approve` posted since |
| `A07-S3` | **INVALID_OR_STALE** | Golden-published 2026-10-16 (release `gate-a-golden-2026-10-16`); invalidated by a later componentOwner change, no fresh `/visual-approve` posted since |
| `A07-S4` | **INVALID_OR_STALE** | Golden-published 2026-10-16 (release `gate-a-golden-2026-10-16`); invalidated by a later componentOwner change, no fresh `/visual-approve` posted since |
| `A07-S5` | **INVALID_OR_STALE** | Golden-published 2026-10-16 (release `gate-a-golden-2026-10-16`); invalidated by a later componentOwner change, no fresh `/visual-approve` posted since |
| `A07-S6` | **INVALID_OR_STALE** | Golden-published 2026-10-16 (release `gate-a-golden-2026-10-16`); invalidated by a later componentOwner change, no fresh `/visual-approve` posted since |
| `A09-S1` | **GOLDEN_PUBLISHED** | Release `gate-a-golden-2026-10-16`; manifest `approval.state=APPROVED` |
| `A09-S2` | **GOLDEN_PUBLISHED** | Release `gate-a-golden-2026-10-16`; manifest `approval.state=APPROVED` |
| `A09-S3` | **GOLDEN_PUBLISHED** | Release `gate-a-golden-2026-10-16`; manifest `approval.state=APPROVED` |
| `A09-S4` | **GOLDEN_PUBLISHED** | Release `gate-a-golden-2026-10-16`; manifest `approval.state=APPROVED` |
| `A09-S5` | **GOLDEN_PUBLISHED** | Release `gate-a-golden-2026-10-16`; manifest `approval.state=APPROVED` |
| `A09-S6` | **GOLDEN_PUBLISHED** | Release `gate-a-golden-2026-10-16`; manifest `approval.state=APPROVED` |

### gate-a-w4

| Scenario ID | Effective state | Evidence |
|---|---|---|
| `A05-disabled` | **GOLDEN_PUBLISHED** | Release `gate-a-golden-2026-10-16`; manifest `approval.state=APPROVED` |
| `A05-enabled-with-pattern` | **GOLDEN_PUBLISHED** | Release `gate-a-golden-2026-10-16`; manifest `approval.state=APPROVED` |
| `A05-enabled-without-pattern` | **GOLDEN_PUBLISHED** | Release `gate-a-golden-2026-10-16`; manifest `approval.state=APPROVED` |
| `A05-unavailable` | **GOLDEN_PUBLISHED** | Release `gate-a-golden-2026-10-16`; manifest `approval.state=APPROVED` |
| `A08-off` | **GOLDEN_PUBLISHED** | Release `gate-a-golden-2026-10-16`; manifest `approval.state=APPROVED` |
| `A08-on-strong-pattern` | **GOLDEN_PUBLISHED** | Release `gate-a-golden-2026-10-16`; manifest `approval.state=APPROVED` |
| `A08-on-no-insight` | **GOLDEN_PUBLISHED** | Release `gate-a-golden-2026-10-16`; manifest `approval.state=APPROVED` |
| `A10-review-alternative-success` | **INVALID_OR_STALE** | Golden-published 2026-10-16 (release `gate-a-golden-2026-10-16`); invalidated by a later componentOwner change, no fresh `/visual-approve` posted since |
| `A10-stale-proposal-blocked` | **INVALID_OR_STALE** | Golden-published 2026-10-16 (release `gate-a-golden-2026-10-16`); invalidated by a later componentOwner change, no fresh `/visual-approve` posted since |
| `A10-disabled-or-failed` | **INVALID_OR_STALE** | Golden-published 2026-10-16 (release `gate-a-golden-2026-10-16`); invalidated by a later componentOwner change, no fresh `/visual-approve` posted since |
| `A11-coach-text-and-parsed-evidence` | **GOLDEN_PUBLISHED** | Release `gate-a-golden-2026-10-16`; manifest `approval.state=APPROVED` |
| `A11-profile-change-review-guarded` | **GOLDEN_PUBLISHED** | Release `gate-a-golden-2026-10-16`; manifest `approval.state=APPROVED` |
| `A11-profile-change-review-rejected` | **GOLDEN_PUBLISHED** | Release `gate-a-golden-2026-10-16`; manifest `approval.state=APPROVED` |

### gate-b-w1

| Scenario ID | Effective state | Evidence |
|---|---|---|
| `B01` | **GOLDEN_RECORDED** | `approval.state=APPROVED` in manifest (PR #790, 2026-10-20); `releaseStatus=PENDING` — never published to a GitHub Release |
| `B01-AFTER` | **GOLDEN_RECORDED** | `approval.state=APPROVED` in manifest (PR #790, 2026-10-20); `releaseStatus=PENDING` — never published to a GitHub Release |
| `B02` | **GOLDEN_RECORDED** | `approval.state=APPROVED` in manifest (PR #790, 2026-10-20); `releaseStatus=PENDING` — never published to a GitHub Release |
| `B03` | **GOLDEN_RECORDED** | `approval.state=APPROVED` in manifest (PR #790, 2026-10-20); `releaseStatus=PENDING` — never published to a GitHub Release |
| `B04` | **GOLDEN_RECORDED** | `approval.state=APPROVED` in manifest (PR #790, 2026-10-20); `releaseStatus=PENDING` — never published to a GitHub Release |

### gate-b-w2

| Scenario ID | Effective state | Evidence |
|---|---|---|
| `B05` | **OWNER_APPROVED** | `visual-authority:status` direct run, PR_COMMENT-sourced |
| `B05-COMPLETED` | **OWNER_APPROVED** | `visual-authority:status` direct run, PR_COMMENT-sourced |

### gate-b-w3

| Scenario ID | Effective state | Evidence |
|---|---|---|
| `B06-LEAGUE-BEFORE` | **OWNER_APPROVED** | `visual-authority:status` direct run, PR_COMMENT-sourced |
| `B06-LEAGUE-AFTER` | **OWNER_APPROVED** | `visual-authority:status` direct run, PR_COMMENT-sourced |
| `B06-EVENT-BEFORE` | **OWNER_APPROVED** | `visual-authority:status` direct run, PR_COMMENT-sourced |
| `B06-EVENT-AFTER` | **OWNER_APPROVED** | `visual-authority:status` direct run, PR_COMMENT-sourced |

### gate-b-w4

| Scenario ID | Effective state | Evidence |
|---|---|---|
| `B07-HISTORICAL-PATTERN` | **OWNER_APPROVED** | `visual-authority:status` direct run, PR_COMMENT-sourced |
| `B07-TRIVIAL-FACT` | **OWNER_APPROVED** | `visual-authority:status` direct run, PR_COMMENT-sourced |

### gate-b-w5

| Scenario ID | Effective state | Evidence |
|---|---|---|
| `B08-BEFORE` | **OWNER_APPROVED** | `visual-authority:status` direct run, PR_COMMENT-sourced |
| `B08-LIVE` | **OWNER_APPROVED** | `visual-authority:status` direct run, PR_COMMENT-sourced |
| `B08-AFTER` | **OWNER_APPROVED** | `visual-authority:status` direct run, PR_COMMENT-sourced |
| `B08-REPORT-DRAFT` | **OWNER_APPROVED** | `visual-authority:status` direct run, PR_COMMENT-sourced |
| `B08-REPORT-COMPLETED` | **OWNER_APPROVED** | `visual-authority:status` direct run, PR_COMMENT-sourced |

### gate-c-w1

| Scenario ID | Effective state | Evidence |
|---|---|---|
| `GATE-C-W1-C01` | **OWNER_APPROVED** | `visual-authority:status` direct run, PR_COMMENT-sourced |
| `GATE-C-W1-C02` | **OWNER_APPROVED** | `visual-authority:status` direct run, PR_COMMENT-sourced |
| `GATE-C-W1-C03-LEAGUE-PREPARE` | **OWNER_APPROVED** | `visual-authority:status` direct run, PR_COMMENT-sourced |
| `GATE-C-W1-C03-LEAGUE-VERIFY` | **OWNER_APPROVED** | `visual-authority:status` direct run, PR_COMMENT-sourced |
| `GATE-C-W1-C03-LEAGUE-IMMINENT` | **OWNER_APPROVED** | `visual-authority:status` direct run, PR_COMMENT-sourced |
| `GATE-C-W1-C03-EVENT-PREPARE` | **OWNER_APPROVED** | `visual-authority:status` direct run, PR_COMMENT-sourced |
| `GATE-C-W1-C03-EVENT-VERIFY` | **OWNER_APPROVED** | `visual-authority:status` direct run, PR_COMMENT-sourced |
| `GATE-C-W1-C03-EVENT-IMMINENT` | **OWNER_APPROVED** | `visual-authority:status` direct run, PR_COMMENT-sourced |

### gate-c-w2

| Scenario ID | Effective state | Evidence |
|---|---|---|
| `GATE-C-W2-C04` | **OWNER_APPROVED*** | reconstructed: PR #854 @ f38a261f (2026-11-28) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-C-W2-C05` | **OWNER_APPROVED*** | reconstructed: PR #854 @ f38a261f (2026-11-28) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-C-W2-C06` | **OWNER_APPROVED*** | reconstructed: PR #854 @ f38a261f (2026-11-28) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |

### gate-c-w3

| Scenario ID | Effective state | Evidence |
|---|---|---|
| `GATE-C-W3-C07-OFF` | **OWNER_APPROVED*** | reconstructed: PR #854 @ f38a261f (2026-11-28) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-C-W3-C07-ON` | **OWNER_APPROVED*** | reconstructed: PR #854 @ f38a261f (2026-11-28) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-C-W3-C07-EMPTY` | **OWNER_APPROVED*** | reconstructed: PR #854 @ f38a261f (2026-11-28) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-C-W3-C07-ERROR` | **OWNER_APPROVED*** | reconstructed: PR #854 @ f38a261f (2026-11-28) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-C-W3-C07-STALE` | **OWNER_APPROVED*** | reconstructed: PR #854 @ f38a261f (2026-11-28) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-C-W3-C08-A` | **OWNER_APPROVED*** | reconstructed: PR #854 @ f38a261f (2026-11-28) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-C-W3-C08-B` | **OWNER_APPROVED*** | reconstructed: PR #854 @ f38a261f (2026-11-28) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-C-W3-C08-C` | **OWNER_APPROVED*** | reconstructed: PR #854 @ f38a261f (2026-11-28) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |

### gate-d-w1

| Scenario ID | Effective state | Evidence |
|---|---|---|
| `GATE-D-W1-D01-AGREEING` | **OWNER_APPROVED*** | reconstructed: PR #854 @ f38a261f (2026-11-28) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-D-W1-D01-DIVERGING` | **OWNER_APPROVED*** | reconstructed: PR #854 @ f38a261f (2026-11-28) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-D-W1-D02-POPULATED` | **OWNER_APPROVED*** | reconstructed: PR #854 @ f38a261f (2026-11-28) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-D-W1-D02-SPARSE` | **OWNER_APPROVED*** | reconstructed: PR #854 @ f38a261f (2026-11-28) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-D-W1-D04-FULL` | **OWNER_APPROVED*** | reconstructed: PR #854 @ f38a261f (2026-11-28) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-D-W1-D04-PARTIAL` | **OWNER_APPROVED*** | reconstructed: PR #854 @ f38a261f (2026-11-28) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-D-W1-D07-AUTOMATIC` | **OWNER_APPROVED*** | reconstructed: PR #854 @ f38a261f (2026-11-28) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-D-W1-D07-MATERIAL` | **OWNER_APPROVED*** | reconstructed: PR #854 @ f38a261f (2026-11-28) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-D-W1-D08-STRONG` | **OWNER_APPROVED*** | reconstructed: PR #854 @ f38a261f (2026-11-28) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-D-W1-D08-CONFLICT` | **OWNER_APPROVED*** | reconstructed: PR #854 @ f38a261f (2026-11-28) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-D-W1-D09-LINEAGE` | **OWNER_APPROVED*** | reconstructed: PR #854 @ f38a261f (2026-11-28) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-D-W1-D07-REBASE` | **OWNER_APPROVED*** | reconstructed: PR #854 @ f38a261f (2026-11-28) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-D-W1-D09-AMBIGUOUS` | **OWNER_APPROVED*** | reconstructed: PR #854 @ f38a261f (2026-11-28) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |

### gate-d-w2

| Scenario ID | Effective state | Evidence |
|---|---|---|
| `GATE-D-W2-D03-GROUNDED` | **OWNER_APPROVED*** | reconstructed: PR #854 @ f38a261f (2026-11-28) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-D-W2-D03-SPARSE` | **OWNER_APPROVED*** | reconstructed: PR #854 @ f38a261f (2026-11-28) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-D-W2-D03-DECISION-FLOW` | **OWNER_APPROVED*** | reconstructed: PR #854 @ f38a261f (2026-11-28) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-D-W2-D06-COHERENT` | **OWNER_APPROVED*** | reconstructed: PR #854 @ f38a261f (2026-11-28) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-D-W2-D06-CONTRADICTION` | **OWNER_APPROVED*** | reconstructed: PR #854 @ f38a261f (2026-11-28) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-D-W2-D06-SPARSE` | **OWNER_APPROVED*** | reconstructed: PR #854 @ f38a261f (2026-11-28) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-D-W2-D06-SOURCE-INSPECTION` | **OWNER_APPROVED*** | reconstructed: PR #854 @ f38a261f (2026-11-28) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |

### gate-e-w1

| Scenario ID | Effective state | Evidence |
|---|---|---|
| `GATE-E-W1-E01-MID-SEASON` | **OWNER_APPROVED*** | reconstructed: PR #854 @ f38a261f (2026-11-28) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-E-W1-E01-SEASON-CLOSED` | **OWNER_APPROVED*** | reconstructed: PR #854 @ f38a261f (2026-11-28) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |

### gate-e-w2

| Scenario ID | Effective state | Evidence |
|---|---|---|
| `GATE-E-W2-E02-UPCOMING` | **OWNER_APPROVED*** | reconstructed: PR #855 @ c2d8fb9 (supersedes #854) (2026-11-29) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-E-W2-E02-MIXED` | **OWNER_APPROVED*** | reconstructed: PR #855 @ c2d8fb9 (supersedes #854) (2026-11-29) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-E-W2-E02-COMPLETED` | **OWNER_APPROVED*** | reconstructed: PR #855 @ c2d8fb9 (supersedes #854) (2026-11-29) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |

### gate-e-w3

| Scenario ID | Effective state | Evidence |
|---|---|---|
| `GATE-E-W3-E03-SPARSE` | **OWNER_APPROVED*** | reconstructed: PR #857 @ e8cf746b (unscoped) (2026-11-30) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-E-W3-E03-RICH` | **OWNER_APPROVED*** | reconstructed: PR #857 @ e8cf746b (unscoped) (2026-11-30) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-E-W3-E07-TWO-WINDOWS` | **OWNER_APPROVED*** | reconstructed: PR #857 @ e8cf746b (unscoped) (2026-11-30) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-E-W3-E07-INSUFFICIENT` | **OWNER_APPROVED*** | reconstructed: PR #857 @ e8cf746b (unscoped) (2026-11-30) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |

### gate-e-w4

| Scenario ID | Effective state | Evidence |
|---|---|---|
| `GATE-E-W4-E04-KNOWN` | **OWNER_APPROVED*** | reconstructed: PR #858 @ 447106d8 (unscoped) (2026-12-01) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-E-W4-E04-UNKNOWN` | **OWNER_APPROVED*** | reconstructed: PR #858 @ 447106d8 (unscoped) (2026-12-01) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |

### gate-e-w5

| Scenario ID | Effective state | Evidence |
|---|---|---|
| `GATE-E-W5-E05-FOCUS` | **OWNER_APPROVED*** | reconstructed: PR #863 @ 3e4ddc21 (2026-12-02) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-E-W5-E05-MOVEMENT` | **OWNER_APPROVED*** | reconstructed: PR #863 @ 3e4ddc21 (2026-12-02) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-E-W5-E05-HISTORY` | **OWNER_APPROVED*** | reconstructed: PR #863 @ 3e4ddc21 (2026-12-02) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |

### gate-e-w6

| Scenario ID | Effective state | Evidence |
|---|---|---|
| `GATE-E-W6-E06-SETTINGS` | **OWNER_APPROVED*** | reconstructed: PR #866 @ ad2da626 (2026-12-02) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-E-W6-E06-RULES-VALID` | **OWNER_APPROVED*** | reconstructed: PR #866 @ ad2da626 (2026-12-02) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-E-W6-E06-RULES-EDGE` | **OWNER_APPROVED*** | reconstructed: PR #866 @ ad2da626 (2026-12-02) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-E-W6-E06-GROUP-ACCESS` | **OWNER_APPROVED*** | reconstructed: PR #866 @ ad2da626 (2026-12-02) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |

### gate-e-w7

| Scenario ID | Effective state | Evidence |
|---|---|---|
| `GATE-E-W7-E08-VALID` | **OWNER_APPROVED*** | reconstructed: PR #867 @ 5a5e4c54 (unscoped, diff confirmed E08-only) (2026-12-07) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-E-W7-E08-INVALID` | **OWNER_APPROVED*** | reconstructed: PR #867 @ 5a5e4c54 (unscoped, diff confirmed E08-only) (2026-12-07) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-E-W7-E08-EXISTING` | **OWNER_APPROVED*** | reconstructed: PR #867 @ 5a5e4c54 (unscoped, diff confirmed E08-only) (2026-12-07) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
| `GATE-E-W7-E08-PROVIDER-FAILURE` | **OWNER_APPROVED*** | reconstructed: PR #867 @ 5a5e4c54 (unscoped, diff confirmed E08-only) (2026-12-07) — tool reports UNVERIFIABLE (no `sourcePr` in manifest) |
