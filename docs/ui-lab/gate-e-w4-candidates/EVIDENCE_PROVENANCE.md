# Gate E W4 — Evidence Provenance (E04)

Distinguishes, per the mission brief §9, what kind of evidence each displayed element is.

## Objective match facts

- Encounter date, home/away orientation, cancellation status: raw fixture facts
  (`E04RawEncounter`), presented unchanged (`LocalPreviousEncounters` — the real
  `PreviousEncountersDisplay`'s own markup with only its two links redirected locally, E04-R3 —
  and `EncounterDetailList`).
- Result (W/D/L, goals): derived once by `computeMatchOutcome()` (real, pure, exported production
  function) from raw home/away-literal goals — never re-derived a second way, never guessed from a
  team-relative description.

## Structured coach observations

- `trustedObservation.text` (shown per-encounter in `EncounterDetailList`, labelled "coach
  observation" or "post-match note" depending on `TrustedObservation.source`) — exactly
  `buildOpponentContext()`'s own `buildTrustedObservation()` contract: bounded (truncated at 400
  chars in production; this fixture's text is well under that), attributed, never merged into a
  structured/objective field. Presented in quotation marks, explicitly labelled by source, never
  presented as an established fact about the opponent.

## Deterministic recurring-pattern classifications

- `OpponentPattern.summary`/`.consistency`/`.recency` and the compact memory's `qualifier` string
  — deterministic templated text, already computed before this wave (`opponent-context.ts`'s
  `buildOpponentPatternSummary()`, `opponent-memory-view-model.ts`'s `buildQualifier()`). This
  wave adds no new classification logic; `OpponentDetailView`'s "Recurring tactical evidence"
  section renders the literal `OpponentMemoryViewModel.patterns` array Match Preparation's compact
  memory already computed — the two panels are provably showing the same evidence, not two
  independently-derived summaries that could drift apart.
- Labelled explicitly as a **consideration**, never a prediction: the Opponent Detail CTA copy
  reads "Review this evidence in Match Preparation — a consideration grounded in recorded history,
  never a claim about what this opponent will do next." No pattern summary or trusted-observation
  text anywhere in this candidate uses future-tense opponent-behaviour language (independently
  checked by `fixture-integrity.test.ts`'s banned-phrase assertion: "will press", "will attack",
  "always presses", "guaranteed", "will repeat").

## AI hypotheses

None are present in this candidate. No AI provider call is made or required to render either
state (verified by the Playwright "no Server Action/AI call" assertions in both `e2e/ui-lab-gate-
e.spec.ts` describe blocks). The real Match Insights/pitch panel that would self-fetch from a live
match in production is explicitly disclosed as not static-fixtured here (`match-preparation-
view.tsx`'s own "Rendered by the live surface only" note), matching the Atlas Follow-up Match
Preparation fixture's existing, already-approved exclusion.

## Directional / UI-Lab-only additions (never claimed as deployed)

- `DirectionalEmptyHistoryNote` — explicitly labelled "Directional — not yet in production" in its
  own rendered copy, not merely in a code comment.
- The "Recurring tactical evidence" and "Previous encounter chronology" sections of
  `OpponentDetailView`, and the `EncounterDetailList` per-encounter disclosure — none of these
  exist on the real production Opponent Detail page today (`CURRENT_STATE_AUDIT.md` §C). They are
  presented as a candidate design, inside a page whose own chrome (`E04CandidatePage`) already
  identifies it as `E04 · GATE-E-W4-E04-*** · fixture v*` — never mounted under a real
  organisation route.
- The `?panel=` connection between Match Preparation and Opponent Detail itself is directional:
  production can navigate Match Preparation → Opponent Detail today (an existing `?tab=` link),
  but the real Opponent Detail page has no link back to the specific match being prepared
  (`CURRENT_STATE_AUDIT.md` BLK-E04-05). This candidate's "Review this evidence in Match
  Preparation" CTA demonstrates what that return link could look like; it is not evidence that
  production already has it.

## What is explicitly NOT present, by design

No AI-sourced interpretation, no numeric confidence percentage, no opponent-strength ranking, no
fabricated crest/colour, no claim that the opponent will repeat a historical pattern, no automatic
change to squad/lineup/rotation/formation/coaching intent/match notes. `OpponentDetailView`'s CTA
is a plain navigation link (`<a>`), not a button wired to any mutation — verified directly
(`pages.test.tsx`: "the review-in-preparation CTA... never a mutation" tests assert the element is
an anchor and that no apply/accept/update-plan/update-lineup control exists anywhere on the page).
