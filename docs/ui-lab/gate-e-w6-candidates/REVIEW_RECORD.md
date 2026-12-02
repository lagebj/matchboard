# Gate E W6 (E06) — review record

## Independent review pass (adversarial, fresh-eyes posture against the official E06 requirement)

Conducted after initial implementation, before opening the PR, inspecting source, fixtures,
tests, and the official register row directly (not trusting the implementation's own framing).

### Source and scope

- Satisfies the official E06 requirement ("Efficient density within same tokens, no false
  actions")? **Yes** — see `VISUAL_VS_CURRENT.md` for concrete, countable density differences and
  `PERMISSION_AND_ACTION_CONTRACT.md`'s "strict rule compliance" section for the no-false-actions
  claim.
- All required forms/edge states represented? **Yes** — RULES-EDGE's five scenarios cover every
  state the brief's §10 lists (A–E); RULES-VALID covers the valid workflow; GROUP-ACCESS covers
  both permission states and both "available members" states.
- Any new administrative capability invented? **No** — every interactive action maps to a real
  production action or canonical validator (`PERMISSION_AND_ACTION_CONTRACT.md`); no new rule
  engine, no new validation model, no new role.
- UI-Lab-only? **Yes** — confirmed via `git diff --stat` against this PR: no file outside
  `src/app/dev/ui-lab/gate-e/e06-administration/**`, the Gate E index, docs, and test files.

### Interaction correctness

- Does every enabled action work? **Yes**, verified by 23 component tests + 25 Playwright tests
  (all passing), not just visual inspection.
- Local saves correctly labelled? **Yes** — "Updated/Added in this preview only. No production
  configuration was changed" wording, never "saved"/"created" without qualification.
- Invalid inputs rejected without changing state? **Yes** — verified explicitly by
  `e06-rules-valid-view.test.tsx`'s duplicate/same-team tests and `e06-rules-edge-view.test.tsx`'s
  scenario tests, which assert the rejected input's values survive.
- Warnings distinct from errors? **Yes** — different color token (`--warning` vs `--danger`),
  different `role="alert"` usage (errors only), verified by component and Playwright tests.
- Cancel restores previous values? **Yes**, verified directly (not just "no dirty flag").
- Synthetic production links absent? **Yes** — a Playwright test walks every rendered `<a>` href
  on E06-SETTINGS and asserts each is a real `/dev/ui-lab/` route.

### Permissions

**BLOCKING finding (fixed in this pass)**: the Group access "Role" field's accessible name
("Role") substring-collided with the Settings/Group-Access role-preview toggle's
`aria-label="Preview as role"` in the Playwright suite's `getByLabel` queries, causing 30-second
timeouts rather than a clean failure. Not a user-facing defect (the two controls are visually and
semantically distinct — a `radiogroup` vs a `combobox`), but a real test-authoring hazard that
would have shipped a flaky/broken regression suite. **Fixed** by switching the affected
assertions to `getByRole("combobox", { name: ... })`, which only matches native `<select>`
elements and cannot collide with the radiogroup. Also found and fixed: two `getByText("Season
administration")` assertions that matched the ordinary-member disclosure sentence containing that
same phrase (fixed by asserting on the `heading` role instead, since `SectionHeader` renders an
`h2`), one strict-mode `getByText("Henrik Olsen")` collision against the success-banner sentence
containing the same name (fixed with `exact: true`), and one Playwright test that incorrectly
assumed `page.goBack()` would restore a different group tab despite group selection being local
React state, not URL-backed (rewritten into two honest tests — one for direct-URL-load default
state, one for the real "Back leaves the page" behaviour — rather than asserting a capability that
was never implemented).

- Organisation and group roles kept distinct? **Yes** — `E06OrgRole` and `E06GroupAccessRole` are
  separate types; the UI never conflates `OWNER`/`ADMIN`/`COACH`/`VIEWER` with
  `GROUP_COACH`/`GROUP_VIEWER`.
- Permission-dependent controls accurate? **Yes**, cross-checked against
  `src/lib/auth/actor-context.ts` directly (`CURRENT_STATE_AUDIT.md` §C) — in particular, the
  read-only GROUP_VIEWER preview correctly models that an org-level COACH without `GROUP_COACH`
  on a specific group cannot mutate that group's access, which the brief's starting permission
  table did not call out and this review added to `CURRENT_STATE_AUDIT.md`'s workflow matrix.
- Destructive actions protected? **Yes** — suspend/delete are rendered disabled, never clickable.
- Production security rules unchanged? **Yes** — no file under `src/lib/auth/` touched.

### Data integrity

- Rules validated using canonical semantics? **Yes** — `validateRuleConfig()` imported and called
  unmodified; a test asserts the exact error/warning codes produced match the real function's
  real codes, not a hand-written approximation.
- Rotation paths consistent? **Yes** — every path references two existing, distinct teams
  (test-verified).
- Group access records consistent? **Yes** — every access entry references a known group and
  member (test-verified).
- Fixture identifiers valid? **Yes** — `SYNTHETIC_LABELED`, fixed reference time, versioned.
- Fixture fingerprint includes all material source records? **Yes** — deliberately includes every
  edge-state rule variant and the empty-paths variant, not just the "happy path" fixture, directly
  addressing the brief's explicit instruction not to repeat E05's fingerprint omission; verified
  by an independent recomputation test.

### Experience quality

- Administrative density improved? **Yes**, concretely measured in `VISUAL_VS_CURRENT.md` (fewer
  stacked cards in GROUP-ACCESS, one tabbed card replacing five always-rendered edge screens in
  RULES-EDGE, task-first ordering in SETTINGS).
- Text still readable? **Yes** — no font-size reduction below the existing `text-xs`/`text-sm`
  scale already used in production equivalents.
- Errors near fields? **Yes** — `data-field` + adjacent placement, not a top-of-page banner.
- Primary actions identifiable? **Yes** — one primary action per form (Save/Create/Add access),
  secondary actions (Cancel) visually subordinate.
- Mobile layout avoids overflow? **Yes**, verified by Playwright at 390px for all four routes.
- Keyboard accessible? **Yes**, verified by Playwright (role-toggle focus + Enter) and component
  tests (userEvent, which drives real keyboard/pointer event sequences).
- Navigation preserves context? **Partially, and disclosed honestly** — the group tab within
  GROUP-ACCESS is local state, not URL-backed, so it does not survive a reload or browser Back;
  this is disclosed in the Playwright test names and in `INTERACTION_AND_STATE_AUDIT.md` rather
  than silently asserted as full persistence.

### Governance

- Production capabilities vs. directional UI Lab behaviour distinguished? **Yes** —
  `ADMIN_CAPABILITY_PRESERVATION.md`'s per-row "directly actionable" / "directional only" columns.
- Known production gaps documented? **Yes** — `BLOCKERS.md`, filed as
  [issue #865](https://github.com/lagebj/matchboard/issues/865).
- Candidate manifest correct? **Yes**, cross-checked against the four implemented scenario ids
  and their real routes.
- E05 and E06 index links present? **Yes** — `src/app/dev/ui-lab/gate-e/page.tsx` updated and
  Playwright-regression-tested.
- Tests meaningful and actually passing? **Yes** — 23 component tests
  (`npx vitest run --config vitest.config.components.ts`), 12 node tests (fixture integrity,
  `npx vitest run`), and 25 Playwright tests (`npx playwright test --project=ui-lab-gate-e -g
  E06`), all passing at the time of this review; the full Gate E Playwright project (134 tests)
  was also run and showed exactly one pre-existing, unrelated failure (an E02 test tripped by a
  Next.js dev-mode "version staleness" devtools link appearing in its link-collection sweep — not
  caused by this branch; no E02/E01/E03/E04/E07 file was touched).

## Disposition

**READY_FOR_OWNER_ACCEPTANCE**, pending the standard owner review steps in the PR description
(CI, Visual Authority Gate comment, `/visual-review deploy`).
