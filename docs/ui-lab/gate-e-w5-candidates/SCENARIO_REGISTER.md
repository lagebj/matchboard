# Gate E W5 — Scenario Register (E05)

Status: `CANDIDATE` for all three. One official register row, three child candidates sharing one
fixture family.

| Candidate ID | Official row | State | Route | Captures | Interactions verified (Playwright) |
|---|---|---|---|---|---|
| `GATE-E-W5-E05-FOCUS` | E05 | Team Focus task | `/dev/ui-lab/gate-e/e05-team-detail/focus` | desktop 1440×900 dark, mobile 390/320×844 light | active focuses visible immediately, past focuses collapsed (`toBeHidden`/`toBeVisible`, not DOM absence); adding a focus is a real local effect capped at 3 active, no Server Action POST; keyboard: Tab reaches "Add focus", Enter opens the form; identity (team/group/season) stable; out-of-scope tabs rendered `disabled`; no synthetic production links; no console/hydration error; no horizontal overflow at 390/320px |
| `GATE-E-W5-E05-MOVEMENT` | E05 | Player Movement task | `/dev/ui-lab/gate-e/e05-team-detail/movement` | desktop 1440×900 dark, mobile 390/320×844 light | explicit "Incoming support"/"Outgoing support"/"Incoming development movement"/"Incoming squad repair" text labels (not arrow orientation alone); draft entry distinctly labelled "Draft — not yet finalised"; "Possible movement (production)"/"Rules & Links (production)" remain named references, never merged; same identity/tab checks as Focus |
| `GATE-E-W5-E05-HISTORY` | E05 | Historical round review | `/dev/ui-lab/gate-e/e05-team-detail/history` | desktop 1440×900 dark, mobile 390/320×844 light | 5 finalized rounds render newest-first; honest League-Season-scope disclosure (no claimed filter that doesn't exist); each round's `<details>` disclosure closed by default, opens on click/Enter to show its own reconciled movement (visibility-based assertions); the zero-movement round says so explicitly; same identity/tab checks as Focus |

Shared, cross-candidate checks (all three pages): tab navigation Focus → Movement → History →
Focus preserves team/group/season identity throughout; browser Back restores the previous task
view; direct URL loads of each task render with the correct tab marked `aria-current="page"`; no
AI provider call or Server Action POST on any task; no console/hydration error.

## Per-candidate acceptance

- **FOCUS** — team "Lions U12". Fixture: 2 active focuses (one long context, one with no
  context — the brief's required no-context case), 1 completed, 1 closed, four distinct
  start/completion/closure dates. All five Team Focus lifecycle actions (add, edit, complete,
  close, reopen) are demonstrated as real, reversible local React state — never a call to
  `createTeamFocusAction`/`updateTeamFocusAction`/`completeTeamFocusAction`/
  `closeTeamFocusAction`/`reopenTeamFocusAction`. The cap (`MAX_ACTIVE_PER_TEAM = 3`) is enforced
  on both creation and reopening — identically to the real server-side constraint
  (`reopenTeamFocus()`, `team-focus.ts:212-218`) — a gap in reopening found and fixed during
  remediation (E05-R2, see `BLOCKERS.md`).
- **MOVEMENT** — same team. Fixture: outgoing support (Round 2, Lions → Wolves U13, with
  rationale), incoming support (Round 3, Panthers U12 → Lions, with rationale), incoming
  development movement (Round 4, Hawks U11 → Lions), incoming squad repair/backfill (Round 5,
  Tigers U12 → Lions, with rationale), and one draft entry (Round 6 — planning, Lions → Wolves
  U13 again, `isDraft: true`, no `matchRoundId`) demonstrating the draft-vs-established
  distinction. Direction is derived, never stored, by `deriveMovementDirection()` comparing
  `fromTeamName`/`toTeamName` against the selected team — the one real presentation gap production
  has today (`CURRENT_STATE_AUDIT.md` §B "Movement").
- **HISTORY** — same team, five finalized rounds (Round 1–5), each reconciled 1:1 with the
  Movement fixture except Round 1 (deliberately zero recorded movement — the brief's required
  empty-movement round). The draft movement (Round 6, not finalized) is deliberately absent from
  this list. The League-Season-scope disclosure states plainly that production's
  `finalizedRounds` query is not scoped to the selected League Season (verified by reading
  `src/app/(app)/o/[orgSlug]/teams/[teamId]/page.tsx:255-269` — see `SOURCE_RECONCILIATION.md`
  §7) — this fixture does not claim a filter that does not exist.

## Capture matrix

Registered in `scripts/ui-lab-visual-review.mjs`: `gate-e-w5-e05-focus`, `gate-e-w5-e05-movement`,
`gate-e-w5-e05-history` — on-demand only (ADR-0161), not automatic. Theme/viewport overrides use
this UI Lab harness's own `?theme=light|dark` query-param convention
(`src/app/dev/ui-lab/ui-lab-frame.tsx`), not `emulateMedia` — confirmed the only real mechanism
after an initial Playwright draft incorrectly relied on `emulateMedia` and could not find
`data-theme` on the `.touchline` scope (see `REVIEW_RECORD.md`).
