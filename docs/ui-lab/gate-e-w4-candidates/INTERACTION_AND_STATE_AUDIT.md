# Gate E W4 — Interaction and State Audit (E04)

## XR-I01/XR-I02 decision

Per `17_CONTEXT_LOCAL_INTERACTION_CONTRACT.md`'s mandatory decision rule, stated explicitly rather
than implied:

- **Origin object/screen:** the upcoming League match's Match Preparation view.
- **Action purpose:** inspect the full recorded history and recurring evidence against the exact
  opponent of that same upcoming match.
- **Host location:** the same route, same match context — a second local panel
  (`?panel=opponent-detail`), not a new page.
- **Editing representation:** none — this is a read/inspect action, never a mutation.
- **Server/domain owner:** unchanged; both panels read the same fixture-safe `OpponentPreparation
  Context`/`OpponentHistoryData` the candidate was given.
- **Expected state/feedback:** the active panel is reflected in the `TabRail`'s `aria-current`;
  switching never changes which upcoming match/opponent is shown.
- **Context restoration:** switching panels, direct URL load, and browser Back all restore the
  exact same upcoming-match identity and opponent name — verified in both `pages.test.tsx` and
  `e2e/ui-lab-gate-e.spec.ts`.
- **Does navigation occur, and why:** yes — a URL change (`?panel=`), the documented
  `SAME_OBJECT_TAB` decision, the same category as the real app's own `?tab=opponent-context` on
  Match Details and `?tab=` on Season Review. Not `SEPARATE_WORKSPACE`: no new route, no new
  mutation engine, no loss of the selected match.

This satisfies the contract's own required review test shape ("B08/B06: use a deliberately
separate workspace and return... without lost draft, identity or selections" — here, there is no
separate workspace at all, only a same-route panel switch, which is the *less* exceptional path
the contract prefers).

## State matrix

| Action | Mechanism | Verified by |
|---|---|---|
| Match Preparation → Opponent Detail | Click "Opponent detail" tab (real `<Link>`, no client state) | `pages.test.tsx`, `e2e` |
| Opponent Detail → Match Preparation | Click "Match preparation" tab, or the "Review this evidence in Match Preparation" CTA | `pages.test.tsx`, `e2e` |
| Direct URL load | `GET /history-known?panel=opponent-detail` renders the Opponent Detail panel with no click | `pages.test.tsx`, `e2e` |
| Browser Back | Switching panels pushes a real history entry; Back restores the prior panel | `e2e` |
| Mobile navigation | Same `TabRail` component, no separate mobile-only control; verified at 390×844 for horizontal overflow | `e2e` |
| Evidence detail opening | Native `<details>`/`<summary>` per encounter, collapsed by default, opens on click or Enter (native semantics, no custom JS) | `pages.test.tsx`, `e2e` |
| Fixture-local encounter navigation (E04-R3) | A recent-match row link carries `?open=<matchId>#e04-encounter-<matchId>`, resolved server-side (`resolveE04OpenMatchId()`) so the destination `<details>` is already expanded on arrival, not merely scrolled to while collapsed | `pages.test.tsx`, `e2e` |
| Return to the selected match | Both panels render the same `fixture.upcomingMatch`/`fixture.opponentDisplayName`; no second match identity ever appears | `pages.test.tsx`, `e2e`, `fixture-integrity.test.ts` |
| Keyboard operability | Tab/Enter activates the panel-switch link and the per-encounter disclosure (opens and re-closes) | `e2e` ("the panel switch is keyboard-operable", "the disclosure is keyboard-operable") |

## No dead controls / no unauthorized Server Action calls

Every interactive element renders as a real `<a>`/native `<details>` with a real, checkable
destination — no `onClick` handler that does nothing, no button styled as a link with no `href`.
`e2e/ui-lab-gate-e.spec.ts`'s "no AI provider call or Server Action is made" tests assert zero
`next-action` POST requests across both panels of both states. `pages.test.tsx` asserts no
apply/accept/update-plan/update-lineup control exists anywhere.

## Navigation audit (E04-R3) — every anchor checked

Every rendered `<a href>` across both panels of both candidates was enumerated
(`page.locator("a[href]").evaluateAll(...)` in `e2e`, `screen.getAllByRole("link")` in
`pages.test.tsx`) and asserted to never start with `/opponents/` or `/matches/` — the two real
production route prefixes a synthetic fixture id cannot resolve. Covered: the Match Preparation
and Opponent Detail `TabRail` tabs; `MatchOpponentMemory`'s "View full opponent context" link; the
`LocalPreviousEncounters` adapter's "View encounter history" and per-row recent-match links (the
two the real `PreviousEncountersDisplay` would have pointed at `/opponents/*`/`/matches/*`); the
"Review this evidence in Match Preparation" CTA; the `EncounterDetailList`'s native `<details>`
(no links, so trivially compliant); and the UI Lab chrome's own `← E04` breadcrumb and
`AppearanceControl`. None required replacing with `href="#"` or a non-interactive placeholder —
every control already had, or was given, a real, checkable, fixture-local destination.

## Known limitation: production does not yet have this exact return link

As recorded in `CURRENT_STATE_AUDIT.md` (BLK-E04-05) and `EVIDENCE_PROVENANCE.md`: production's
real Opponent Detail page has no link back to a specific in-progress match preparation today. This
candidate's "Review this evidence in Match Preparation" CTA is a directional demonstration of what
that interaction could look like once a real match id is available to the real Opponent Detail
page — not evidence that the interaction already exists in production. No production route or
component was changed to make this demonstration possible. Tracked as GitHub issue
[#860](https://github.com/lagebj/matchboard/issues/860) (`BLOCKERS.md`).
