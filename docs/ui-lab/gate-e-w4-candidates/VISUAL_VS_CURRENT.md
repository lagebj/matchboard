# Gate E W4 — Visual vs Current (E04)

## What production already does well (unchanged here)

- `MatchOpponentMemory`'s compact memory (identity → recent encounters → recurring patterns →
  "View full opponent context" link) is already a calm, correctly-gated, deterministic
  presentation. This wave renders it byte-identical; no change proposed.
- `PreviousEncountersDisplay`'s W/D/L/goals summary and recent-match list already distinguish an
  unrecorded result (`"—"`) from a real score. This wave renders it byte-identical.
- `buildOpponentMemoryViewModel()`'s own exclusion of `SINGLE_OBSERVATION` patterns and 3/2 caps
  are already correct and are not loosened anywhere in this candidate.

## Concrete improvement this candidate demonstrates over current production

1. **The connection itself.** Today, a coach can go from Match Preparation to Opponent Detail (an
   existing `?tab=opponent-context` link), but cannot get back to the specific match they were
   preparing from Opponent Detail — that page only links to each historical match's own detail
   page (`CURRENT_STATE_AUDIT.md` BLK-E04-05; tracked as GitHub issue #860). This candidate's "Review this evidence in Match
   Preparation" CTA closes that loop directionally, preserving the exact same upcoming-match
   identity throughout.
2. **Evidence-coverage disclosure.** Production never states how many of the recorded encounters
   actually have a coach observation attached. This candidate's Opponent Detail panel states it
   plainly ("Observations recorded for 4 of 5 recorded meetings with this opponent"), so a coach
   can calibrate confidence without guessing from a flat list.
3. **One shared pattern narrative instead of two unrelated ones.** Production's real Opponent
   Detail page renders `OpponentTacticalTendencySection`, a different evidence system from the
   compact memory's `OpponentPattern[]` (BLK-E04-02; tracked as `docs/arr/0055-opponent-tactical-evidence-has-two-unreconciled-presentation-systems.md`). This candidate deliberately reuses the exact
   same `OpponentMemoryViewModel.patterns` output on both of its own panels, so a coach reading
   Opponent Detail sees the identical recurring-pattern evidence Match Preparation already showed
   them — never a second, possibly-contradictory narrative. This is the candidate's own directional
   choice (not a change to the real `OpponentTacticalTendencySection`), offered as a concrete
   argument for why a future production change should converge the two systems, not duplicate the
   one that works.
4. **Detail on demand without a second table.** Each previous encounter is one line by default,
   with its own recorded observation, style tags, and concern tags revealed on click — not a
   second, wider table duplicating the W/D/L summary already shown above it.
5. **An honest, explicit "no evidence yet" explainer in Match Preparation**, rather than the
   section simply not appearing (which is correct, but can read as "broken" to a coach who does
   not know whether the absence is a bug or a fact). `DirectionalEmptyHistoryNote` demonstrates
   the explicit version, labelled as not yet in production — not a silent change to the real
   `MatchOpponentMemory`, which still correctly renders nothing.

## What this candidate deliberately does NOT improve on

- It does not propose replacing `OpponentTacticalTendencySection`/`OpponentCombinationEvidence
  Section`/`SportingLevelSection` — those remain real, more detailed evidence systems with real
  database-backed sporting-level and combination analysis this candidate's own fixtures do not
  attempt to reproduce or supersede. A real convergence decision between the two tactical-evidence
  systems (BLK-E04-02; ARR-0055) is a separate, future architectural decision, not this wave's to make.
- It does not fix the `?? 0` fallback (BLK-E04-01) — the known-history fixture simply avoids
  triggering it, as instructed.

## No baseline capture available for a rendered side-by-side

Same limitation every prior Gate E wave has recorded: production's real Opponent Detail page
requires authentication and real organisation data; there is no `NO_BASELINE_CAPABILITY`-free way
to render it inside this UI-Lab-only session. Production's current behaviour above is described
directly from reading its source (`CURRENT_STATE_AUDIT.md`), not from a screenshot comparison.
