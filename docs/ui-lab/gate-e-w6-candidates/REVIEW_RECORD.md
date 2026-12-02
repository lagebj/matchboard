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

---

## PR #866 remediation review (second independent pass, reviewed HEAD `04ca78e47`)

A second independent source review, prompted by an external review of the merged PR body,
inspected source, fixtures, and tests directly against the four reported findings and the scope
boundaries, not trusting the prior review's own "no unresolved findings" conclusion.

### E06-R1 — raw numeric input parsing

- Can an empty field be committed as zero? **No, fixed.** `parseWholeNumberInput("")` returns
  `{ valid: false, error: "This field is required." }`; `canSave`/scenario validity now require
  `rawValid` (both fields syntactically valid) before canonical validation even runs, so an empty
  field can never reach `validateRuleConfig()` as `0`.
- Can malformed input silently become a valid value? **No, fixed.** `Number(text) || 0` (lossy)
  replaced by a strict `^-?\d+$` syntax check; fractional, whitespace-only, non-numeric, and
  `Number.MAX_SAFE_INTEGER`-exceeding input are all rejected with a distinct raw-input error.
- Are negative integers handled by canonical validation? **Yes** — `parseWholeNumberInput("-1")`
  returns `{ valid: true, value: -1 }` (a syntactically valid whole number); only
  `validateRuleConfig()` rejects it (`rules_min_days_negative`), preserving the required
  distinction between "malformed" and "domain-invalid" (verified directly:
  `e06-numeric-input.test.ts`'s "parses negative whole numbers correctly" test).
- Are fractional values handled explicitly? **Yes** — `"1.5"`/`"-2.1"` rejected by the regex, not
  by `Number.isInteger` on an already-coerced float (which would have accepted `1.5` silently
  rounded, a different bug the chosen regex approach avoids entirely).
- Does Save eligibility match the visible form? **Yes** — `canSave = rawValid &&
  validation.errors.length === 0 && dirty`; a malformed field blocks Save regardless of what
  number it might coerce to, and the disabled button's cause is always visible as a field-level
  message (never only a disabled control with no explanation).
- Does Cancel restore the correct values? **Yes**, unchanged from the original implementation's
  already-correct behaviour — verified again post-fix (`"cancel after an invalid edit..."` test).

**Finding during this review, fixed in this pass (not in scope of the four reported findings,
but a direct correctness consequence of fixing E06-R1 naively):** the first remediation draft
gated canonical domain validation on *both* fields being syntactically valid at once
(`draftRules: E06RuleConfig | null = rawValid ? {...} : null`), falling back to
`{ errors: [], warnings: [] }` whenever either field was malformed. Since
`validateRuleConfig()` checks `minDaysBetweenAnyMatches` and `warningThreshold` independently,
this meant a real domain error on a *syntactically valid* field (e.g. `warningThreshold = -2`)
was silently hidden the moment the *other* field (`minDaysBetweenAnyMatches`) became malformed —
reintroducing exactly the "a disabled Save with no precise explanation" failure mode E06-R1 was
meant to eliminate, just for a different input combination. **Fixed** in the same pass: domain
validation now always runs against an `effectiveRules` object that substitutes each malformed
field's *last-known-good* value (the last-saved value in RULES-VALID, the scenario's `initial`
value in RULES-EDGE) purely so the other field's own domain check still executes; the malformed
field's own displayed status still comes solely from its raw parse error, never from the
substitute. Covered by a new test in both `e06-rules-valid-view.test.tsx` and
`e06-rules-edge-view.test.tsx`: "a domain error on a syntactically-valid field is still shown
even while the other field is malformed."

### E06-R2 — stale feedback invalidation

- Can stale success remain visible after a draft changes? **No, fixed** — RULES-EDGE scenario E's
  `updateText()` clears `result`/`parseError` on every textarea edit and every "Load …" button;
  verified by three new transition tests (success→broken JSON, success→different success,
  unvalidated→validated).
- Can stale errors remain visible after correction? **No, fixed** — same `updateText()` path
  covers the parse-error case; RULES-EDGE scenario C's `handleFromChange`/`handleToChange`/
  `handleRoleChange` each clear `error`/`created` before a fresh Validate click.
- Does import validation always match the submitted JSON? **Yes** — no code path sets `result`
  without the matching `text` having just been validated via `handleValidate()`, and every path
  that changes `text` without validating clears `result` first.
- Does path validation always match the current path? **Yes**, same reasoning for scenario C.
- Are previous local-save results clearly distinguished from current unsaved drafts? **Yes** —
  RULES-VALID's `savedBanner && !dirty` gate was already correct pre-remediation (any edit makes
  `dirty` true again, hiding the banner); `pathError`/`pathCreated` are now cleared by
  `updatePathDraft()` on every field-level edit to the rotation-path draft, not only on
  resubmission.

### E06-R3 — deterministic synthetic export timestamp

- Is synthetic export JSON deterministic? **Yes** — verified with `vi.useFakeTimers()` across two
  separate renders with the system clock advanced 14 days between them; `exportedAt` is identical
  both times.
- Does the timestamp match the fixed fixture reference time? **Yes** —
  `fixture.identity.fixedDateTimeUtc` (`"2026-11-30T08:00:00.000Z"`), not a derived value.
- Is the canonical export envelope preserved? **Yes** — `{ ...exportRuleConfig(fixture.rules),
  exportedAt: ... }` only overrides the one field; `version` and the nested `rules` object still
  come from the real, unmodified function (verified: "retains the real canonical envelope
  structure" test).
- Does issue #865 remain correctly represented? **Yes** — the fixture-time-stamped envelope is
  still rejected by `validateImportedRuleConfig()` at the root (verified in both
  `e06-fixture-data.test.ts` and the component test), and `BLOCKERS.md`'s BLK-E06-01 entry is
  unmodified.

### E06-R4 — accessible error relationships

- Are errors correctly associated with fields? **Yes** — `aria-describedby` added alongside every
  rendered message, removed alongside it when the message clears, verified by resolving the
  referenced element by id (not merely asserting the attribute exists).
- Are IDs unique? **Yes** — every id is `useId()`-generated per component instance; no hard-coded
  id strings.
- Does `aria-invalid` match current validation state? **Yes** — always an explicit `"true"`/
  `"false"` string (via the boolean prop), never simply omitted.
- Are obsolete relationships removed? **Yes** — `aria-describedby` is computed from the same
  `status.kind !== "none"` / `hasFeedback` condition that gates the message's own rendering, so
  the two can never fall out of sync.
- **Finding during this review, fixed in this pass:** the RULES-VALID rotation-path form's three
  team/role selects were wired inconsistently — the two team selects had `aria-invalid`/
  `aria-describedby` pointing at `pathError`, but the Role select did not, despite the duplicate-
  path error (`"A {role} path from X to Y already exists"`) depending on the selected role just
  as much as on the two teams. The RULES-EDGE equivalent (`InvalidPathScenario`) had already
  wired all three consistently. **Fixed** by adding the same `aria-invalid`/`aria-describedby`
  pair to the Role select in `e06-rules-valid-view.tsx`.
- Are keyboard and mobile interactions intact? **Yes** — no interaction handler was removed; only
  additive `aria-*` attributes and state-clearing logic were added. Re-verified by the full
  Playwright Gate E suite at 390px (mobile) and 1440px (desktop).

### Scope review

- Every change within authorised E06 scope? **Yes** — `git status --short` shows only
  `shared/e06-numeric-input.ts` (new), the two affected views, their four test files, the E2E
  spec, and the listed docs; no file under `src/app/(app)/`, `src/lib/rules/`, `src/lib/groups/`,
  or `prisma/` touched.
- Production validators unchanged? **Yes** — `src/lib/rules/validate-rules.ts` has zero diff.
- Production actions untouched? **Yes**.
- All four candidates preserved? **Yes** — SETTINGS and GROUP-ACCESS have zero diff; RULES-VALID
  and RULES-EDGE kept their existing composition, routes, and scenario set.
- Does E05 remain discoverable? **Yes** — `src/app/dev/ui-lab/gate-e/page.tsx` untouched by this
  remediation.
- No unrelated architectural changes introduced? **Yes**.

### Test results (this remediation round)

- `e06-numeric-input.test.ts` (new): 16/16 passed.
- `e06-fixture-data.test.ts`: 15/15 passed (12 original + 3 new E06-R3 tests).
- `e06-rules-valid-view.test.tsx` (component config): 16/16 passed (6 original + 10 new).
- `e06-rules-edge-view.test.tsx` (component config): 20/20 passed (6 original + 14 new).
- Full E06 suite: 31 node tests + 49 component tests = 80/80 passed.
- Full repo: `vitest run` 644 files / 6995 tests passed; `vitest run --config
  vitest.config.components.ts` 217 files / 1417 tests passed — no regression anywhere outside
  E06.
- `npx playwright test --project=ui-lab-gate-e -g E06` against a real local `next dev` server:
  32/32 passed (25 original + 7 new). Full `--project=ui-lab-gate-e` (141 tests): 140 passed, one
  pre-existing unrelated E02 failure (Next.js dev-mode "version staleness" devtools link
  appearing in that test's link-collection sweep — reproduces identically in isolation,
  dev-mode-only, not caused by this branch, already disclosed in the original PR body).
- `npm run lint`, `typecheck`, `typecheck:workers`, `docs:check`, `terminology:check`,
  `architecture:check`, `prisma:check-fields`, `security:check-sql`,
  `security:check-supply-chain`, `legacy-visual:check`, `deadcode:check`, `policy:verify`:
  all passed (policy:verify's Wasm rebuild-hash drift is the standard arm64-sandbox advisory,
  verification still PASSED). `npm run build` was not re-run in this sandbox (known pre-existing
  OOM here, unrelated to this change — see `project_build_oom_sandbox` precedent); CI's amd64
  runner is unaffected.

## Updated disposition

**READY_FOR_OWNER_ACCEPTANCE.** All four reported findings (E06-R1–R4) are fixed, plus two
findings this remediation review caught in its own first draft before they shipped (the
cross-field domain-validation suppression, and the Role-select accessibility inconsistency).
Still pending the standard owner review steps (CI, Visual Authority Gate comment, `/visual-review
deploy`).

---

## PR #866 final remediation review (third independent pass, reviewed HEAD `bb6aaaea7`)

A third independent source review, inspecting the actual `e06-rules-valid-view.tsx` source and
its tests directly against the single reported finding (E06-R5) rather than trusting the prior
remediation's own "no unresolved findings" conclusion.

### E06-R5 — semantic dirty-state consistency

- Is dirty state based on semantic numeric values? **Yes** — `dirty` now compares
  `minDaysParsed.value`/`warningParsed.value` (the parsed numbers) against `savedRules`, not the
  raw `minDaysText`/`warningText` strings.
- Does malformed input remain dirty and unsaveable? **Yes** — `dirty` is `true` whenever either
  `parsed.valid` is `false` (there is no numeric value for malformed input to equal), and `canSave`
  still separately requires `rawValid`, so a malformed field blocks Save on its own term regardless
  of `dirty`.
- Can equivalent numeric representations enable Save unnecessarily? **No** — verified directly:
  entering `"03"` against a saved `3` leaves `dirty` (and therefore Save) false (component test
  "a zero-padded re-entry..." + Playwright "re-entering the saved value with leading zeros...").
- Can a successful Save leave the form dirty? **No, this was the actual bug, now fixed** —
  reproduced the exact brief scenario (saved `3`, enter `"004"`, Save) before the fix: `dirty`
  stayed `true` forever afterwards because the raw-string comparison compared `"004"` against the
  new saved `"4"`. After the fix, `dirty` recomputes against the parsed value (`4 === 4`) and
  becomes `false` immediately.
- Does successful Save normalise input values? **Yes** — `handleSave()` now calls
  `setMinDaysText(String(draftRules.minDaysBetweenAnyMatches))` and the equivalent for
  `warningText`, verified by asserting the rendered input's `.value` directly (not just internal
  state) in both the component test and the Playwright test.
- Does the success confirmation reflect the current saved configuration? **Yes** — `savedBanner &&
  !dirty` was already correct; the fix makes `!dirty` actually become `true` after a reformatted
  save, so the banner now reliably appears where it previously could be masked by a stuck `dirty`.
- Does Cancel restore the last saved configuration? **Yes**, unchanged — `handleCancel()` was not
  touched by this fix and was already correct; re-verified directly (existing Cancel test still
  passes unmodified).
- Are canonical warnings and errors preserved? **Yes** — `fieldStatus()`/`validateRuleConfig()`
  call sites are unchanged; a new test confirms the real zero-threshold warning
  (`validateRuleConfig`'s actual message, not a paraphrase) is still shown both before *and after*
  saving `"000"` (saved value `0`), since `effectiveRules`/`validation` are recomputed from the
  post-save `savedRules`/`minDaysText`/`warningText`, not cached from the pre-save render.
- Are previous E06 remediations (E06-R1–R4) intact? **Yes** — `parseWholeNumberInput()`,
  `fieldStatus()`, the `effectiveRules` cross-field substitution, the rotation-path
  `updatePathDraft()` feedback-clearing, and every `aria-invalid`/`aria-describedby` wire-up are
  byte-identical to the prior remediation; `git diff` against `04ca78e47` for this file shows only
  the `dirty` expression and the two new lines in `handleSave()`. All pre-existing E06-R1/R2/R4
  describe blocks in `e06-rules-valid-view.test.tsx` still pass unmodified.
- Are all changes within the authorised UI Lab scope? **Yes** —
  `rules-valid/e06-rules-valid-view.tsx`, its test file, `e2e/ui-lab-gate-e.spec.ts`, and four docs
  under `docs/ui-lab/gate-e-w6-candidates/`; no production file, no `shared/e06-numeric-input.ts`
  change (the parser needed none — confirmed the bug was purely in the view's own dirty
  comparison), no new candidate, no RULES-EDGE change (it has no Save/dirty concept to fix).
- Do browser tests reproduce and prevent the original failure? **Yes** — the two new Playwright
  tests exercise exactly the brief's reproduction steps (`"03"` against saved `3`; `"004"` → saved
  `4`, input normalises, Save disables, confirmation shows) against a real running `next dev`
  server, not just jsdom.
- Does the existing production Rules implementation remain untouched? **Yes** — `src/lib/rules/`
  and `src/app/(app)/rules/` have zero diff from `main`.

### Test results (this remediation round)

- `e06-rules-valid-view.test.tsx` (component config): 24/24 passed (17 pre-existing + 7 new
  E06-R5 tests).
- Full E06 node + component suite: unaffected by this file-scoped change, re-run anyway —
  `e06-fixture-data.test.ts` (15/15) and `e06-numeric-input.test.ts` (16/16) still pass unmodified.
- Full repo: `npx vitest run` — 644 files / 6995 tests passed (one transient failure on an
  unrelated file in an earlier run of the same command reproduced as a flake — a clean immediate
  re-run and a third confirmation run both came back 644/644, consistent with the documented
  shared-resource test-run contention pattern, not a regression from this change). `npx vitest run
  --config vitest.config.components.ts` — 217 files / 1424 tests passed (1417 prior + 7 new).
- `npx playwright test e2e/ui-lab-gate-e.spec.ts -g E06 --workers=1` against a real local `next
  dev` server: 34/34 passed (32 prior + 2 new E06-R5 tests). An initial parallel-worker run showed
  11 unrelated/flaky failures (contention against a single dev server instance, including tests
  this remediation never touched, e.g. E06-GROUP-ACCESS's Back-navigation test); serial re-runs
  confirmed all pass and the parallel failures were environmental, not functional.
- `npm run lint`, `typecheck`, `typecheck:workers`, `test:workers` (132/132), `policy:verify`
  (arm64 Wasm rebuild-hash drift is the standard advisory; verification PASSED),
  `version:verify`, `terminology:check`, `architecture:check`, `prisma:check-fields`,
  `security:check-sql`, `security:check-supply-chain`, `docs:check`, `legacy-visual:check`,
  `deadcode:check`: all passed. `npm run build` reproduced the known pre-existing sandbox OOM
  (`Killed` during Turbopack's optimized production build step) — unrelated to this change, and
  CI's amd64 runner is unaffected.

## Final disposition

**READY_FOR_OWNER_ACCEPTANCE.** E06-R5 is fixed and verified with no regression to E06-R1–R4 or
to any other E06 candidate. No new findings beyond the single reported issue. Still pending the
standard owner review steps (CI, Visual Authority Gate comment, `/visual-review deploy`, and
`/visual-approve` with the final HEAD SHA once satisfied).
