# Gate E — Wave 4 Scope (E04)

## Selection

The mission brief explicitly names E04 only ("Implement Gate E Wave 4... Official register row
E04... Do not incorporate E05, E06, or E08"). This continues the same brief-authorised departure
from the strict "earliest unaccepted row" rule that Wave 3 (E03+E07) already used — see
`SOURCE_RECONCILIATION.md` §6.

## Exact acceptance criteria

1. Recorded opponent history is made useful for preparing an upcoming match against the exact
   same opponent — "Opponent memory actionable in Match Preparation" (the register row's own
   acceptance question, verbatim).
2. A coach can answer, from the candidate alone: what do we know from previous encounters; how
   reliable/recent is that evidence; which observations are relevant; how to inspect supporting
   evidence without losing match context; what the interface shows when history is unknown or
   insufficient.
3. Evidence integrity: exact-opponent scoping, no fabricated result, no pattern shown as
   recurring from a single observation, no future-certainty claim about the opponent, cancelled
   and unrecorded encounters distinguishable from every real result.
4. Required states: history known, history unknown (linked opponent, zero encounters), plus an
   unlinked-opponent variant tested as a fixture-only negative state (mission brief §8, not a
   third official candidate).
5. Required captures: desktop dark + mobile light (register row), captured for both local panels
   (Match Preparation, Opponent Detail) of each state — four capture scenarios total.
6. No new opponent-intelligence engine, no new AI capability, no production functionality change.

## Candidate states

| Candidate | Official row | State |
|---|---|---|
| `GATE-E-W4-E04-KNOWN` | E04 | Exact-opponent history available |
| `GATE-E-W4-E04-UNKNOWN` | E04 | No usable previous encounter history (linked opponent) |

The unlinked-opponent profile is covered only as a fixture variant inside `GATE-E-W4-E04-UNKNOWN`'s
own test suite (`unlinkedOpponentContext`/`unlinkedOpponentHistory` in
`history-unknown/fixtures.ts`), per the mission brief's explicit instruction to prefer a fixture
variant over a third official candidate.

## Reused / new

- **Reused unmodified (production):** `buildOpponentMemoryViewModel()`
  (`opponent-memory-view-model.ts`), `MatchOpponentMemory`, `MatchIdentityCard`,
  `MatchPreparationWidget`, `buildMatchPresentation()`, `computeMatchOutcome()`,
  `TouchlinePageHeader`, `TabRail` (`pill` variant — the exact pattern the design system already
  reserves for "major mode switches (e.g., Match detail's Squad/After match/Opponent context)"),
  `Surface`, `SectionHeader`, `TouchlineButton`, `AppearanceControl`. `PreviousEncountersDisplay`
  is reused as a markup/logic reference, not rendered directly — see "New, UI-Lab-only,
  directional" below (E04-R3 remediation: its own real `/opponents/{id}`/`/matches/{id}` links
  cannot resolve this candidate's synthetic fixture ids).
- **Read but not called directly (server-only; fixture instead builds the typed output literal,
  independently re-verified):** `buildOpponentContext()` (`opponent-context.ts`),
  `getOpponentHistory()` (`opponent-history.ts`) — both are `"server-only"`/DB-bound and cannot run
  against static fixture data; see `DATA_TRUTH_AND_FIXTURES.md`.
- **New, UI-Lab-only, directional:** `DirectionalEmptyHistoryNote` (explicit "no evidence yet"
  explainer for Match Preparation — mission brief §8's "Important existing behaviour" exception),
  `EncounterDetailList` (per-encounter `<details>` disclosure for Opponent Detail — "detail on
  demand"), `LocalPreviousEncounters` (E04-R3 remediation: the real `PreviousEncountersDisplay`'s
  own markup/summary/W-D-L, with its two links redirected to a fixture-local `?open=<matchId>
  #e04-encounter-<matchId>` destination), the "Recurring tactical evidence" section inside
  `OpponentDetailView` (reuses the real compact `OpponentMemoryViewModel.patterns` output, adds no
  new classification), the "Review this evidence in Match Preparation" CTA, and the `?panel=`/
  `?open=` local navigation itself (`e04-candidate-page.tsx`'s `resolveE04Panel()`/
  `resolveE04OpenMatchId()`).
- **Not reused:** `OpponentTacticalTendencySection`, `OpponentCombinationEvidenceSection`,
  `OpponentCombinationSituationalSummary`, `SportingLevelSection` — production's real Opponent
  Detail page renders these, but they belong to a different evidence system
  (`CURRENT_STATE_AUDIT.md` §C, BLK-E04-02) outside this wave's scope; reusing them here would
  blur, not demonstrate, the opponent-memory/Match-Preparation connection the register row asks
  for.

## Capture matrix

Registered in `scripts/ui-lab-visual-review.mjs`'s `scenarios` array (ADR-0161, on-demand only):
`gate-e-w4-e04-known-preparation`, `gate-e-w4-e04-known-opponent-detail`,
`gate-e-w4-e04-unknown-preparation`, `gate-e-w4-e04-unknown-opponent-detail` — one entry per
(state × panel), since the panel switch is a real navigation (a `?panel=` query param), not
client-side state a single capture could show mid-interaction (unlike E02's continuity-match
selection). Each is captured at desktop 1440×900 and mobile 390×844, dark and light, per the
script's own default viewport/theme matrix.
