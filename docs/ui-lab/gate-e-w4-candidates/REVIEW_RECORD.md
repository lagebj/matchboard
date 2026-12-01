# Gate E W4 — Independent Review Record (E04)

One independent review pass, performed by a fresh agent with no prior context of this
implementation, against the official E04 register row and the full mission brief. The reviewer
inspected source code, fixtures, both test files, and `git diff --stat HEAD` directly — not the
implementer's summary — and hand-recomputed pattern classification and home/away-goal conversion
rather than trusting the fixture's own literals.

## Findings

### BLOCKING — fixed

**The candidate's own headline differentiator — "cancelled vs. unrecorded-result encounters
distinguishable from a real result, outside the 5-match compact-memory cap" — was asserted as
demonstrated in `SCENARIO_REGISTER.md`, `DATA_TRUTH_AND_FIXTURES.md`, `WAVE_SCOPE.md`, and
`candidate_manifest.json`, and in a `pages.test.tsx` test *title*, but was never actually rendered
anywhere.**

- `PreviousEncountersDisplay` (real, unmodified production component) hard-slices to
  `history.matches.slice(0, 5)` — the two oldest records (the cancelled and the unrecorded-result
  encounter) never appear in its own "Recent matches" list.
- `EncounterDetailList` was fed only `fixture.opponentContext.previousEncounters`, itself already
  capped to 5 by `buildCappedPreviousEncounters()` — the same two encounters were excluded there
  too.
- Net effect: both encounters existed only inside `fixture.opponentHistory.matches`, an in-memory
  array checked exclusively by `fixture-integrity.test.ts` (a unit/data-level test). Nothing on
  either rendered page ever showed them. The `pages.test.tsx` test titled "Opponent detail shows
  the real full W/D/L record, including the cancelled and unrecorded-result encounters that
  compact memory never sees" asserted only aggregate W/D/L/goal counts and
  `toHaveLength(5)` — it never actually checked either excluded match was visible. This is exactly
  the "claim verification before it is actually produced" failure pattern this programme has
  caught before.

**Outcome: fixed.** `shared/opponent-detail-view.tsx` now computes `olderEncounters` (every
`opponentHistory.matches` row whose `matchId` is not in the capped `previousEncounters` set) and
renders them in a new, explicit "Earlier encounters outside the recent window" section
(`data-testid="e04-older-encounters"`), each row labelled distinctly via a new local,
presentation-only `olderEncounterLabel()` ("Cancelled" / "Result not recorded" / a real `Won/Lost/
Drew` score) — never a second business-logic implementation, since `result`/`isCancelled`/literal
`homeGoals`/`awayGoals` are already `computeMatchOutcome()`'s own output, only read here.
`pages.test.tsx` gained a dedicated test ("the cancelled and unrecorded-result encounters outside
the compact memory's 5-match cap are actually rendered, distinctly, not just present in data")
asserting both rows are visible with the correct label and absent from the capped chronology list;
`e2e/ui-lab-gate-e.spec.ts` gained the matching Playwright assertion. `SCENARIO_REGISTER.md` and
`candidate_manifest.json`'s note were corrected to state what is actually rendered, including a
note that this was a post-review remediation.

### MAJOR — fixed

**`fixture-integrity.test.ts`'s CHANCE_CREATION re-derivation hand-copied the fixture's own
`chanceCreationByMatchId` map as a second literal instead of importing it — a future edit to the
fixture's map could silently desync from the test without either catching the drift.**

**Outcome: fixed.** The test now imports `known.chanceCreationByMatchId` directly and derives the
`Map<matchId, polarity>` it needs from that one real export, so the fixture and its own
verification can no longer diverge.

### MINOR — disclosed, no action required

**`fixture-integrity.test.ts`'s test 1 ("every previous encounter... belongs to the one exact
opponent") is weak/near-tautological** — it compares two fields both hand-set to the same constant
in the same file, and there is only one opponent's data in either fixture to cross-contaminate
with. The reviewer independently confirmed the production-side exact-opponent scoping itself
(`opponentTeamId` foreign-key filters, no name matching) directly from `opponent-context.ts`/
`opponent-history.ts`, which is the real guarantee this test's assertion is a weak proxy for. Left
as-is: a second synthetic opponent purely to strengthen this one fixture-level assertion would add
fixture complexity disproportionate to the risk it guards against.

**`candidate_manifest.json`'s `componentOwners` omitted `e04-date-format.ts`** (a real new file).
**Outcome: fixed** — added to both candidates' `componentOwners` arrays.

**`docs/ui-lab/gate-e-w4-candidates/CHANGED_FILES.md` was untracked (not yet `git add`ed) at
review time.** **Outcome: fixed** — staged along with every other file in this PR before commit.

## What the review confirmed as correct (not re-litigated)

- Scope: every new/modified file is confined to `src/app/dev/ui-lab/**`,
  `e2e/ui-lab-gate-e.spec.ts`, `scripts/ui-lab-visual-review.mjs`, and
  `docs/ui-lab/gate-e-w4-candidates/**`. No production route, shared component, or domain service
  touched.
- `MatchOpponentMemory`, `PreviousEncountersDisplay`, `MatchIdentityCard`,
  `MatchPreparationWidget`, `buildMatchPresentation()`, `buildOpponentMemoryViewModel()`,
  `computeMatchOutcome()`, `TabRail` are genuinely imported from their real production paths,
  unmodified, never forked.
- Hand-recomputed PRESSING (CONSISTENT/RECENT), CHANCE_CREATION (MIXED/RECENT), SET_PLAYS
  (SINGLE_OBSERVATION/OLD) classifications against `opponent-context.ts`'s documented rule — all
  correct.
- Hand-traced the home/away-goal conversion in `e04-fixture-builders.ts`'s `buildOpponentHistory()`
  for both a HOME+won and an AWAY+drawn raw encounter — both correctly convert team-relative
  `reportGoalsFor/Against` to home/away-literal `homeGoals/awayGoals` and agree with
  `computeMatchOutcome()`.
- Every encounter inside the 5-match cap has a non-null `sportingGoalsFor/Against` pair, so
  `opponent-context.ts`'s own `?? 0` fallback (BLK-E04-01) is genuinely never triggered by this
  fixture.
- `SET_PLAYS` is correctly excluded from the compact memory but still individually visible in the
  encounter chronology.
- No `Date.now()` anywhere in the new fixture files; every raw encounter date precedes both `now`
  and the upcoming match's kickoff.
- No future-certainty language anywhere in rendered copy; the CTA explicitly hedges ("a
  consideration... never a claim about what this opponent will do next").
- `?panel=` is real server-side URL navigation (`resolveE04Panel()` reads `searchParams`;
  `TabRail`'s `pill` variant renders a real `<Link href>`), not client-side state — direct URL load
  and browser Back work without special-casing.
- Both panels are built from the same `basePath` string passed into `page.tsx` — no independently
  reconstructed href that could drift from the TabRail link or the "Review this evidence" CTA.
- The UNKNOWN fixture's linked-vs-unlinked distinction is a genuine, distinct domain input that
  both correctly collapse to the identical honest empty memory.
- `DirectionalEmptyHistoryNote` is labelled "Directional — not yet in production" in its own
  rendered text, not merely in a code comment.

## Unverified / could not check (disclosed by the reviewer, not treated as a finding)

- Playwright was not executed against a live dev server (the same pre-existing devcontainer HMR/
  WebSocket limitation already disclosed in `BLOCKERS.md`) — the new `e2e/ui-lab-gate-e.spec.ts`
  blocks were read and reasoned through, not run, by either the reviewer or the implementer. They
  run for real in CI's `ui-lab-visual-review.yml` `acceptance` job.
- `vitest`/`tsc`/`eslint` were not re-run by the reviewer itself (reasoned through by hand
  instead); the implementer did run all three directly, before and after remediation, and all
  pass (`fixture-integrity.test.ts`: 19/19; `pages.test.tsx`: 15/15 after remediation; `tsc
  --noEmit`: clean; `eslint`: clean).

## Disposition after remediation: READY_FOR_OWNER_ACCEPTANCE

The one BLOCKING finding and the one MAJOR finding are both fixed and re-verified (tests re-run
green after the fix, not merely asserted fixed). The two MINOR findings are either fixed
(manifest, `CHANGED_FILES.md`) or disclosed with a stated reason for not fixing (the weak-but-
harmless fixture-level opponent-identity assertion). No unresolved BLOCKING or MAJOR finding
remains.

---

## Remediation review (round 2) — CI failure + further external review

After the above round was committed and PR #858 opened, Technical CI and Security both passed,
but GitHub's own `UI Lab acceptance (Playwright, no capture)` job failed 2 of 76 Gate E tests —
confirmed directly from the real CI run (`gh run view --log-failed`, run `46514455135`), not from
a bug report alone. A further external review, working from that CI failure plus direct code
reading, found two more issues. All four were fixed; this section records what was actually wrong
and how each was verified fixed.

### E04-R1 (BLOCKING, fixed) — Playwright locator ambiguity

`page.getByRole("link", { name: "Match preparation" })` (no `exact: true`) does substring
matching in Playwright (unlike Testing Library's exact-by-default), so it matched BOTH the
`TabRail` tab and the "Review this evidence in Match Preparation" CTA — a strict-mode violation,
reproduced verbatim from the real CI log. Fixed by scoping the locator to the `TabRail`'s own
`<nav aria-label="Opponent context view">` plus `exact: true`. The CTA itself was not renamed or
removed. Re-verified: the test passes against a real local dev server (see below) and in the
remediation-round independent review's own direct trace of the rendered DOM.

### E04-R2 (BLOCKING, fixed) — invalid collapsed-`<details>` assertion

A test asserted `not.toContainText()` against a collapsed native `<details>` — invalid, since
collapsed `<details>` content stays in the DOM, hidden only visually (confirmed by the exact CI
failure: `Received string: "Won 3–1...Same early high press again..."` even while collapsed).
Fixed to assert `toBeHidden()`/`toBeVisible()` instead. `encounter-detail-list.tsx`'s native
`<details>` implementation itself was not changed.

### E04-R3 (MAJOR, fixed) — synthetic fixture links escaping to real production routes

The real, unmodified `PreviousEncountersDisplay` renders real `/opponents/{id}`/`/matches/{id}`
links — meaningless for this candidate's synthetic fixture ids. Fixed with a new, narrow adapter,
`shared/local-previous-encounters.tsx`, rendering identical markup/summary/W-D-L (zero new
business logic — every number is `OpponentHistoryData`'s own already-computed output) with its
two links redirected to a fixture-local `?open=<matchId>#e04-encounter-<matchId>` destination that
actually expands the matching `<details>` server-side (`resolveE04OpenMatchId()`), not merely
scrolls to a still-collapsed one. `PreviousEncountersDisplay` itself was not changed.

### E04-R4 (MAJOR, fixed) — Match Preparation hierarchy

`MatchPreparationView` placed its "Ranked insights and current plan" placeholder before
`MatchOpponentMemory`, contradicting ADR-0157 §6. Fixed by reordering (identity/readiness →
opponent memory → ranked-insights placeholder → secondary context); a DOM-order test
(`data-testid^="e04-prep-"` markers) now proves this directly.

### Fresh-context independent review of this round

A second independent reviewer, with no prior context of either remediation round, verified all
four fixes by direct code trace (not by trusting this document) and by **actually running** the
relevant tests — not reasoning through them:

- `fixture-integrity.test.ts`: 19/19 pass (re-run personally).
- `pages.test.tsx`: 21/21 pass (re-run personally).
- `eslint` on every changed file: clean.
- A real local `next dev` server plus a real local Playwright run (the previously-disclosed
  devcontainer limitation turned out to affect interactive agent-browser hydration, not
  Playwright's own automation): **21/21 E04 tests pass**; the whole `ui-lab-gate-e` Playwright
  project (82 tests): 81 passed, 1 failed — confirmed to be the exact same pre-existing,
  unrelated, local-only E02 failure this document's `BLOCKERS.md` already discloses (a Next.js
  version-staleness banner link injected into an untouched test's DOM by this outdated local dev
  server), not a regression.
- `git diff ead124de7 --stat` on the full working tree: confirmed confined to
  `src/app/dev/ui-lab/gate-e/e04-opponent-context/**`, `e2e/ui-lab-gate-e.spec.ts`,
  `scripts/ui-lab-visual-review.mjs`, `docs/ui-lab/gate-e-w4-candidates/**`, `docs/arr/0055`/
  `0056`, and the standard version-bump files. No production file touched.
- `docs/arr/0055`/`0056` read in full: well-formed (every required section present). GitHub
  issues [#859](https://github.com/lagebj/matchboard/issues/859) and
  [#860](https://github.com/lagebj/matchboard/issues/860) confirmed to exist, OPEN, with content
  matching the docs' own description.
- Diffed the test files against the pre-remediation commit line by line: every removed assertion
  is paired with a strictly equal-or-stronger replacement; no test deleted outright; the new
  `net::ERR_FAILED` console-error exemption matches the pre-existing, already-verified
  `isKnownDevServerNoise` convention in `scripts/ui-lab-visual-review.mjs`, not a fabricated
  excuse. No `href="#"` anywhere.

**MINOR (fixed):** `local-previous-encounters.tsx`'s two links used a plain `<a>` instead of
`next/link`'s `<Link>` (which the real `PreviousEncountersDisplay` uses) — functionally
equivalent (both Playwright and RTL confirmed correct navigation and disclosure-opening either
way), but inconsistent with the component it mirrors. Fixed: both links now use `<Link>`;
re-verified 21/21 E04 Playwright tests and 21/21 `pages.test.tsx` still pass unchanged.

No BLOCKING or MAJOR finding from this review round. "Unverified / could not check" from this
reviewer: `npm run validate`, a full `npm run build`, and the full (non-E04-scoped) `vitest run`
suites were not re-run by the reviewer itself (only the E04-scoped subset was in its remit); the
implementer separately re-ran the full suites (see `BLOCKERS.md` "Local validation result (round
2, post-remediation)").

## Disposition after remediation round 2: READY_FOR_OWNER_ACCEPTANCE

All four E04-R1–R4 fixes are verified real and correct by independent fresh-context review, with
actual test execution (not reasoning alone) matching this document's own claims exactly. The one
MINOR finding from this round is fixed and re-verified. No unresolved BLOCKING or MAJOR finding
remains from either review round.
