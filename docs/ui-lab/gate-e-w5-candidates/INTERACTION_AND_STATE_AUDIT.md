# Gate E W5 — Interaction and State Audit (E05)

Classified per `17_CONTEXT_LOCAL_INTERACTION_CONTRACT.md`'s XR-I01/XR-I02 vocabulary (brief §12),
same as `SOURCE_RECONCILIATION.md` §6.

## Task selection (Focus ↔ Movement ↔ History)

**`SAME_OBJECT_TAB`** — a real Next.js route per task (`/focus`, `/movement`, `/history`), not
client-side state. This mirrors production's own existing `?tab=patterns` deep-link precedent
(`team-detail.tsx:1108,489`) rather than inventing a new interaction class, and is the directional
choice the brief explicitly permits (§12 "The UI Lab candidate may use local URL-backed task
selection to demonstrate context restoration... document it as a directional interaction
contract"). Because it is a real route change, direct URL loads and browser Back work with zero
client-side state to fake — verified by Playwright, not asserted from inspection alone.

## Required journeys (brief §12) — all verified by a real browser (Playwright, local dev server)

1. **Focus → Movement** — `TabRail` link click, real navigation. Verified.
2. **Movement → History** — same. Verified.
3. **History → Focus** — same. Verified (full round-trip test).
4. **Direct loading of each candidate** — `page.goto()` directly to each of the three routes;
   the correct tab is marked `aria-current="page"` with no prior interaction. Verified.
5. **Browser Back** — `page.goBack()` after a tab switch restores the previous task view and its
   `aria-current` state. Verified.
6. **Selected League Season preservation** — "Autumn 2026" renders identically on all three
   pages (same fixture, same `E05IdentityHeader`); there is no interactive season switcher in
   this candidate to silently change it (the brief does not require one — only that it not
   change silently, which a static, shared, single-season fixture trivially satisfies). Verified
   by a dedicated identity-stability test on each task.
7. **Return from a selected movement or round detail** — the only "detail" surface in this wave is
   History's own per-round `<details>` disclosure, which is local, in-page, and never navigates
   away — there is nothing to "return from." Movement's "contextual access" references
   (Possible movement, Rules & Links) are deliberately plain, non-interactive text, not a
   navigable detail view (see `ADMIN_CAPABILITY_PRESERVATION.md`), so this journey does not apply
   to this wave beyond the round-detail disclosure itself, which is verified open/close via
   keyboard and click.
8. **Stable team/group identity throughout** — "Lions U12" / "Eagles U12 Group" / "Autumn 2026"
   render identically on every task and every interaction above. Verified by a shared
   cross-candidate test asserting identity on each of the three pages independently, plus during
   the tab-navigation and browser-Back journeys.

## Other existing tabs (brief §12 "Other existing tabs")

Squad, Current Round, Recommended lineup, Possible movement, Patterns, and Rules & Links are
rendered as `disabled` `TabRail` items — Playwright-verified `toBeDisabled()` on every task page.
A disabled native `<button>` has no destination to misrepresent; a caption immediately below the
rail states plainly that these six "remain in production Team Detail — shown here as disabled
references, not reproduced in this candidate" (verified visible). No out-of-scope tab is rendered
as an enabled control with no real destination.

## Fixture-local "real" interactions (brief §15 — must have a real local effect, not fake)

- **Focus add/edit/complete/close/reopen** — real React state transitions in `E05FocusPanel`,
  verified by both component tests (`__tests__/e05-focus-panel.test.tsx`) and Playwright
  (adding a focus, hitting the 3-active cap). No `fetch`/Server Action is ever called — asserted
  directly by spying on `globalThis.fetch` in the component test and on `next-action` request
  headers in Playwright. The 3-active cap is enforced on **both** creation and reopening
  (E05-R2 remediation) — a rejected reopen is a true no-op: no mutation, no timestamp change,
  verified by snapshotting the rejected focus's rendered row before and after.
- **History round disclosure** — a real native `<details>`/`<summary>` toggle, keyboard-operable
  (Enter on the focused `<summary>`), verified by `toBeVisible()`/`toBeHidden()` (not DOM
  presence — brief §17's own explicit warning, and the exact mistake this wave's first test draft
  made before being corrected; see `REVIEW_RECORD.md`).
- **Season Patterns evidence disclosure** (E05-R4 remediation) — each pattern chip is its own
  native `<details>`/`<summary>`, collapsed by default, keyboard-operable, revealing
  `presentPattern()`'s own evidence sentence/sample line/trajectory label — no new evidence
  interpretation, no raw internal `sourceRefs` id dump (not meaningful to a coach). Shared
  identically across Focus/Movement/History (same fixture, same component).

## Not implemented, not faked

- Movement candidate create/pause/delete, rotation-path management, squad settings, auto-select
  teams — all presented as plain named references (badges or inline text) with no `href` and no
  `onClick`, never an enabled control that goes nowhere.
