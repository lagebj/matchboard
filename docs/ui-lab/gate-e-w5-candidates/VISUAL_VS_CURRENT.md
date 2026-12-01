# Gate E W5 — Visual vs. Current (E05)

Measured against the actual production composition documented in `CURRENT_STATE_AUDIT.md`
(file:line citations there), not a general "feels cleaner" claim (brief §16).

## Shared sections before task content

| | Production (every tab) | This candidate (every task) |
|---|---|---|
| Identity region | 1 (team shield/name + squad-config line + group link) | 1 (team shield/name + group/season line) |
| Action button row | 1, six equal-weight buttons (Auto-select teams, Squad settings, Previous team, Next team, Back to group, All teams) | 1, three plain reference badges (Back to group, Squad settings, Auto-select teams) — Previous/Next team omitted entirely (would contradict this wave's own "stable team identity" requirement if wired to anything real) |
| Persistent metric strip | 1, seven cards (Record, Round, Status, Core, Sent, Received, Signals — conditional) | 0 — none of these seven is task-specific to Focus, Movement, or History (`CURRENT_STATE_AUDIT.md` §D.3) |
| League Season selector | 1 (interactive `TeamPeriodSelector`) | 0 interactive control — season is shown as plain text in the identity line (this fixture has exactly one season; brief does not require season-switching to be demonstrated) |
| Season Patterns | 1, full 3-card grid, identical on every tab | 1, collapsed single-row chip list, each chip individually expandable for its own evidence (E05-R4), identical on every task — **directional**, not a change to production (see `SOURCE_RECONCILIATION.md` §5) |
| **Total repeated regions before task content** | **5** | **2** (identity region, collapsed patterns row) |

## Repeated/duplicate controls

- Group identity appeared **twice** in production (a link inside the header's context line, plus
  a separate "Back to group" button). This candidate names it **once**.
- Six navigation/admin buttons at equal visual weight in production, with no primary/secondary
  distinction. This candidate renders three, as plainly-labelled quiet references (not
  equal-weight primary actions), and omits Previous/Next team entirely (see
  `ADMIN_CAPABILITY_PRESERVATION.md` for why).

## Per-task hierarchy

- **Focus**: a coach sees the two active focuses first, directly under the identity/patterns
  region — zero intervening metric cards. In production, the same coach scrolls past the
  six-button row, the seven-card metric strip, the period selector, and the full patterns grid
  before reaching a single focus statement.
- **Movement**: recorded movement (with explicit incoming/outgoing text) is the first thing
  rendered after identity/patterns — no "Round: {current round}" or "Status: Draft" metric
  (meaningless for a movement-history task) in between.
- **History**: finalized rounds render immediately after identity/patterns, each one clearly
  marked "Finalised" and chronologically ordered — the current round's planning status (which
  production shows unconditionally, even on History) never appears, so a finalized round from
  three months ago is never visually confused with "the current task."

## Required viewports

Desktop 1440×900 dark and mobile 390×844 light (register row), plus 320×844 light verified with
no document-level horizontal overflow on any of the three tasks — confirmed by a real local
Playwright run, not asserted from code inspection (two real overflow bugs were found and fixed
this way; see `REVIEW_RECORD.md`).

## What this candidate avoids (brief §16 "General")

No repeated large metric strip (removed, not relocated into three new copies). No three copies of
the team name (one `<h1>` per page, never repeated inside the body). No large administrative
button grid (three quiet badges, not six equal-weight buttons). No equal-weight cards for
unrelated information. No decorative performance scores. Movement direction is available as
explicit text, not only via `MovementArrow`'s colour/orientation. No new visual primitive was
introduced — every component above is either a real Touchline primitive or a narrow UI-Lab-only
composition of one (see `WAVE_SCOPE.md` "Reused / new").
