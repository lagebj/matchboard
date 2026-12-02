import { chromium } from "playwright";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { parseCaptureArgs, resolveSelectedScenarios } from "./ui-lab-visual-review/select-scenarios.mjs";

// Fixture-only visual evidence, not an approved golden. Never access production.
const base = new URL(process.env.UI_LAB_BASE_URL ?? "http://127.0.0.1:3333");
if (!["127.0.0.1", "localhost"].includes(base.hostname)) throw new Error("Local UI Lab only");
const output = path.resolve("test-results/ui-lab-review");

function resolveCommitSha() {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA;
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  } catch {
    return "unknown";
  }
}

// B08 W5 remediation (independent review, P1-4): measures the REAL rendered layout — a page that
// overflows its own requested viewport horizontally (the whole document growing wider than the
// window, as opposed to a deliberately scrollable element WITHIN it) is a layout defect, not a
// capture artifact. `document.documentElement.scrollWidth` is the authoritative measure Chromium
// itself uses for "does this page have horizontal overflow"; a >1px tolerance absorbs sub-pixel
// rounding, never a real multi-pixel-or-more overflow.
async function measureHorizontalOverflow(page) {
  return page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
}
/**
 * A04's `source-open`-family interactions (Gate A W2): clicks the NAMED "Inspect..." control on
 * the page (independent review round 1, PR #778, finding R3 — several A04 scenes now have more
 * than one scoped inspect trigger, so "click the first match" is no longer correct; each
 * interaction targets its own exact accessible name) and waits for the resulting context-local
 * dialog (inline inspector or bottom sheet) to settle — same settle-detection approach as A01's
 * `lineup-open` (a bottom sheet is DOM-"visible" mid-transform the instant it mounts, so wait on
 * its real rendered position, not just `state: "visible"`; the inline inspector has nothing to
 * settle).
 *
 * Independent review round 2 (finding R4): scenarios with more than one scoped inspector (S1, S4,
 * S6) now enforce exactly one active claim in a single `SourceInspector` (`useActiveSourceClaim`),
 * so a SECOND `source-open`-family interaction in the same page/context should click its trigger
 * DIRECTLY, without closing the first — on desktop (`aria-modal="false"`) this is the real
 * switch-without-closing behavior the review asked to demonstrate, not a workaround. Only a
 * genuinely MODAL dialog (the mobile bottom sheet, `aria-modal="true"`) still needs an explicit
 * close first, since its full-screen backdrop would otherwise intercept the next click — that
 * mirrors real mobile modal behavior, it isn't masking a bug.
 */
function openSourceInspectorByName(name) {
  return async function perform(page) {
    const openDialogs = page.getByRole("dialog");
    if ((await openDialogs.count()) > 0) {
      const isModal = await openDialogs.first().getAttribute("aria-modal");
      if (isModal === "true") {
        await page.keyboard.press("Escape");
        await openDialogs.first().waitFor({ state: "detached", timeout: 10000 }).catch(() => {});
      }
    }
    await page.getByRole("button", { name, exact: true }).click();
    await page.getByRole("dialog").first().waitFor({ state: "visible", timeout: 10000 });
    const isSheet = await page.evaluate(() => document.querySelector('[role="dialog"]')?.getAttribute("aria-modal") === "true");
    if (isSheet) {
      await page.waitForFunction(() => {
        const dialog = document.querySelector('[role="dialog"]');
        if (!dialog) return false;
        const rect = dialog.getBoundingClientRect();
        return rect.height > 0 && rect.bottom <= window.innerHeight + 2;
      }, { timeout: 10000 });
      await page.waitForTimeout(100);
    }
  };
}

// A04 smoke widths near the 600px inspector threshold (independent review round 1, PR #778,
// "verification gaps"). Named `a04-*` (not `tablet-*`) to stay unambiguous from A01's own
// tablet-width extras above.
const a04ExtraSmokeViewports = [
  { name: "a04-360", width: 360, height: 800 },
  { name: "a04-430", width: 430, height: 900 },
];

// Gate A W3 (A03/A07/A09) smoke widths, same 360/430px rationale as A04's — named `a0x-*` to stay
// unambiguous from both A01's `tablet-*` and A04's `a04-*` extras.
const w3ExtraSmokeViewports = [
  { name: "a0x-360", width: 360, height: 800 },
  { name: "a0x-430", width: 430, height: 900 },
];

// Gate A W4 (A05/A08/A10/A11) smoke widths, same 600px inspector-threshold rationale as W3's —
// own named set per this script's established "no hidden coupling between waves" convention.
const w4ExtraSmokeViewports = [
  { name: "w4-360", width: 360, height: 800 },
  { name: "w4-430", width: 430, height: 900 },
];

// Gate B W1 (B01-B04 Match Details) smoke widths, same 360/430px rationale as Gate A's — own
// named set per this script's established "no hidden coupling between waves" convention.
const gbExtraSmokeViewports = [
  { name: "gb-360", width: 360, height: 800 },
  { name: "gb-430", width: 430, height: 900 },
];

// Gate C W1 (C01-C03 Today) smoke widths, same 360/430px rationale as every prior gate's — own
// named set per this script's established "no hidden coupling between waves" convention.
const gcExtraSmokeViewports = [
  { name: "gc-360", width: 360, height: 800 },
  { name: "gc-430", width: 430, height: 900 },
];

// Gate C W2 (C04-C06 Round Board) — own named set, same rationale. 430px additionally lands just
// above the board's `isCompactViewport` breakpoint (`(max-width: 839px)`) remaining squarely
// inside the compact, match-first composition.
const gcW2ExtraSmokeViewports = [
  { name: "gc-360", width: 360, height: 800 },
  { name: "gc-430", width: 430, height: 900 },
];

// Gate C W3 (C07 Assistant Coach fallback, C08 Today-side same-day quick add) — own named set,
// same rationale. C08-D/E (guest, late arrival) are not registered here at all — they are not
// `/dev/ui-lab` fixture routes (the real `AddPlayerDialog` self-fetches via Server Actions and
// cannot be meaningfully fixture-mocked), so they are evidenced by authenticated Playwright
// screenshots instead; see docs/ui-lab/gate-c-w3-candidates/VISUAL_VS_CURRENT.md.
const gcW3ExtraSmokeViewports = [
  { name: "gc-360", width: 360, height: 800 },
  { name: "gc-430", width: 430, height: 900 },
];

// Gate B W5 (B08 information ownership) — same 360/430px smoke rationale as every prior Gate B
// wave, plus 600/768/900px for AFTER and the two Report compositions specifically: these are the
// three transition-sensitive/layout-dense B08 pages (tab rail + multi-widget Overview, or the
// shared report shell's own tab rail), the same squeeze range Gate A's A01/A04 rounds already
// proved matters between the mobile and desktop tab-rail thresholds. BEFORE/LIVE stay on the
// standard `gbExtraSmokeViewports` smoke set only — neither has a tab rail or a comparably dense
// layout at those intermediate widths.
const b08ExtraViewports = [
  { name: "gb-360", width: 360, height: 800 },
  { name: "gb-430", width: 430, height: 900 },
  { name: "b08-600", width: 600, height: 900 },
  { name: "b08-768", width: 768, height: 1000 },
  { name: "b08-900", width: 900, height: 1000 },
];

// B08-REPORT-DRAFT's one real fixture-local completion flow: resolve the genuine incomplete-data
// condition (the second half's unconfirmed running-clock duration — `fixture-history.ts`'s own
// `b08TimingReview("draft")`) via the real shared `SafePostMatchReportShell`'s own "Confirm
// duration" control, then complete the report. Same real component, same real button names as
// B05's own `completeB05DraftWithUnresolvedGapFlow`/`completeB05DraftReconciledFlow` — B08 has no
// goal-attribution gap (see `fixture-history.ts`'s doc comment), so completion succeeds cleanly
// once timing is confirmed, unlike B05's own deliberately-messier two-interaction chain.
function completeB08DraftFlow() {
  return async function perform(page) {
    await page.getByRole("button", { name: "Confirm duration", exact: true }).click();
    await page.getByText("Confirm duration", { exact: true }).waitFor({ state: "detached", timeout: 10000 });

    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "Complete report", exact: true }).click();
    await page.getByRole("button", { name: "Reopen report", exact: true }).waitFor({ state: "visible", timeout: 10000 });
  };
}

// Gate A W5 finding: A07 and A10 both reuse A01's `max-w-[920px] ... flex-row` two-column
// inspector-beside-content layout, and (A07 still; A10 fixed in this PR) reused A01's pre-round-4
// `medium:flex-row` (600px) engagement — the same threshold used to decide inspector-vs-sheet at
// all, leaving almost no room for the inspector between ~600-840px. A01's own round-4 remediation
// added these same three tablet widths to prove the fix; applying the identical set here is the
// only way to get real capture evidence for this exact squeeze range (W3/W4 only had 360/430px
// smoke widths, which are below the 600px inspector threshold and so never exercised this layout
// state at all). See docs/ui-lab/gate-a-w5-convergence/INTERACTION_STATE_AUDIT.md.
const inspectorSqueezeSmokeViewports = [
  { name: "squeeze-600", width: 600, height: 900 },
  { name: "squeeze-768", width: 768, height: 1024 },
  { name: "squeeze-900", width: 900, height: 1024 },
];

/**
 * Gate A W3 interaction helpers (`04_TESTS_AND_CAPTURE_MATRIX.md`: "no random timers/network; use
 * a deterministic fixture-step controller/test gate"). A07/A09's shared editor renders its own
 * outer page-level trigger ("Edit lineup" / the scenario's `actionLabel`) AND, once open, an
 * in-dialog confirm button that reuses the SAME accessible name (A09's `actionLabel` is shared by
 * both the outer trigger and the in-dialog confirm control) — `clickWithinDialog` scopes to the
 * open dialog specifically so the two never collide; `clickByName` is for the unambiguous
 * page-level trigger (clicked before any dialog exists) and for controls with their own distinct
 * name (A07's "Confirm assignment", both families' "Continue fixture simulation →", "Close").
 */
/**
 * Real-CI finding (commit 1c0ff4c97's capture run): three mobile `sheet-open` captures
 * (add-player-denied, add-player-rsvp-blocked, match-day-addition) came back ~50% different from
 * their own prior-run hashes — not noise (compare: unrelated same-content captures differed by
 * single-digit pixel counts out of ~330k). Direct visual inspection showed the mobile bottom
 * sheet had not opened at all in the new captures: still off-screen, as if the screenshot fired
 * before `TouchlineBottomSheet`'s own `requestAnimationFrame`-driven enter transition committed.
 * `clickByName` — used for every A07/A09 "open" trigger — never waited for this, unlike A01's and
 * A04's own open-interaction helpers (which already settle-wait the sheet). This is pre-existing,
 * timing-dependent flakiness in the capture script itself (not an application bug, not something
 * this round's code changes caused) that happened not to manifest in earlier runs purely by luck
 * — S1's `sheet-open` in this exact run was unaffected. Fixed generically: after the click, if a
 * genuinely modal dialog now exists (`aria-modal="true"`, i.e. the mobile sheet), wait for it to
 * settle into its final on-screen position before returning — the same settle check already used
 * elsewhere in this script. A07's `editor-open` step uses this same helper and was equally
 * exposed; fixing it here covers both families without duplicating the wait logic.
 */
function clickByName(name) {
  return async function perform(page) {
    await page.getByRole("button", { name, exact: true }).click();
    const isSheet = await page.evaluate(() => document.querySelector('[role="dialog"]')?.getAttribute("aria-modal") === "true");
    if (isSheet) {
      await page.waitForFunction(() => {
        const dialog = document.querySelector('[role="dialog"]');
        if (!dialog) return false;
        const rect = dialog.getBoundingClientRect();
        return rect.height > 0 && rect.bottom <= window.innerHeight + 2;
      }, { timeout: 10000 });
      await page.waitForTimeout(100);
    }
  };
}
/**
 * Gate C W2 (Round Board C04-C06): selects a player by name, drilling into the compact
 * match-first composition first when needed. Below the board's own `isCompactViewport` breakpoint
 * (`(max-width: 839px)`, `round-board.tsx`), the desktop workbench's "Select {name}" buttons are
 * genuinely CSS-hidden (`hidden medium:grid`) and the compact section starts in its "overview"
 * mode, which shows no player rows at all — the coach must drill Matches -> a specific team's
 * squad first (real production navigation, not a capture-script workaround) before any "Select"
 * button exists in the accessibility tree. `anyMatchTeamName` only has to name ONE match in the
 * round: the drilled-in view's own "Available" sub-list is the same global unassigned-players
 * list regardless of which match was opened, so it reaches an unassigned player too.
 */
function selectPlayerGateCW2(playerName, anyMatchTeamName) {
  return async function perform(page) {
    // A SECOND selection on mobile (e.g. C05's open-match-then-closed-match sequence) arrives
    // with the first player's assignment sheet still open as a genuinely MODAL dialog
    // (`aria-modal="true"`), which intercepts clicks on the tab strip underneath it — close it
    // first, same precedent as `openSourceInspectorByName`'s own modal-dialog handling above.
    const openModal = page.getByRole("dialog");
    if ((await openModal.count()) > 0 && (await openModal.first().getAttribute("aria-modal")) === "true") {
      await page.keyboard.press("Escape");
      await openModal.first().waitFor({ state: "detached", timeout: 10000 }).catch(() => {});
    }
    const selectButton = page.getByRole("button", { name: `Select ${playerName}`, exact: true });
    if (!(await selectButton.first().isVisible().catch(() => false))) {
      await page.getByRole("tab", { name: "matches", exact: true }).click();
      await page.getByRole("button", { name: new RegExp(anyMatchTeamName) }).first().click();
    }
    await selectButton.first().click({ timeout: 10000 });
    const isSheet = await page.evaluate(() => document.querySelector('[role="dialog"]')?.getAttribute("aria-modal") === "true");
    if (isSheet) {
      await page.waitForFunction(() => {
        const dialog = document.querySelector('[role="dialog"]');
        if (!dialog) return false;
        const rect = dialog.getBoundingClientRect();
        return rect.height > 0 && rect.bottom <= window.innerHeight + 2;
      }, { timeout: 10000 });
      await page.waitForTimeout(100);
    }
  };
}
function clickWithinDialog(name) {
  return async function perform(page) {
    await page.getByRole("dialog").first().getByRole("button", { name, exact: true }).click();
  };
}
function clickTestId(testId) {
  return async function perform(page) {
    await page.getByTestId(testId).click();
  };
}

/**
 * The fixture-simulation "resolve" step (clicking "Continue fixture simulation →" to settle
 * PENDING into its final predeclared outcome). A plain `clickWithinDialog` here raced the
 * screenshot ahead of React's post-click re-render on a real CI runner: the click itself always
 * succeeded, but the heavier A07 pitch re-render in particular was consistently still mid-flight
 * when the screenshot fired immediately after, producing a "resolved" capture pixel-identical to
 * the "pending" one it should differ from (found by inspecting this PR's own first CI capture
 * run — the app's state machine itself was independently verified correct by component tests, so
 * this is a capture-script wait gap, not an app bug). Waiting for the universal "Saving… (fixture
 * simulation)" text to detach after the click guarantees the screenshot reflects the settled
 * state, for every A07/A09 resolve step.
 */
function clickResolvePending() {
  return async function perform(page) {
    const dialog = page.getByRole("dialog").first();
    await dialog.getByRole("button", { name: "Continue fixture simulation →", exact: true }).click();
    await dialog.getByText("Saving… (fixture simulation)").waitFor({ state: "detached", timeout: 10000 });
  };
}

/**
 * B06/W3 remediation (B2-R3/R5) — drives B05 draft's real fixture-local lifecycle instead of the
 * old whole-fixture-swap control this replaced: confirm the real timing blocker, add the real
 * missing goal, then click the real "Complete report" button (native confirm() dialog
 * auto-accepted — this never reaches a production server action, see
 * shared/use-safe-report-lifecycle.ts). Waits for "Reopen report" to confirm the transition
 * actually completed before the screenshot fires.
 */
// B5/R1 — the real `complete()` gate only blocks on timing review (`getTimingSubmissionBlockers()`
// parity), never on goal-attribution reconciliation, matching production's own `completeReport()`
// exactly (see BLOCKERS.md/DATA_TRUTH_AND_FIXTURES.md). That means a report CAN legally reach
// LOCKED with the goal-attribution gap still open — a real, reachable path, not a hypothetical —
// and the candidate must disclose it rather than silently let it look reconciled. Two sequential
// interaction states demonstrate both real outcomes from the one draft page, in order:
//   1. completeB05DraftWithUnresolvedGapFlow — confirm timing ONLY, then complete. Legal; the
//      gap banner must still be visible once locked (B5/R1's visual correction).
//   2. completeB05DraftReconciledFlow — reopen, add the real missing goal (Sindre, 34', via the
//      actual minute input — B5/R1's capture fix), then complete again. The standard/golden
//      completed reference path: fully reconciled, matching `completed/fixtures.ts` exactly.
function completeB05DraftWithUnresolvedGapFlow() {
  return async function perform(page) {
    await page.getByRole("button", { name: "Confirm duration", exact: true }).click();
    await page.getByText("Confirm duration", { exact: true }).waitFor({ state: "detached", timeout: 10000 });

    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "Complete report", exact: true }).click();
    await page.getByRole("button", { name: "Reopen report", exact: true }).waitFor({ state: "visible", timeout: 10000 });
    // R8-1 — the disclosure must still be showing, AND it must be the LOCKED-state wording
    // specifically ("Reopen the report to add..."), never the editable-state wording — this
    // state is legally LOCKED but NOT reconciled, and the coach must be told to reopen, not to
    // complete an already-completed report.
    await page.getByText(/Reopen the report to add/i).waitFor({ state: "visible", timeout: 10000 });
  };
}

function completeB05DraftReconciledFlow() {
  return async function perform(page) {
    const reopenButton = page.getByRole("button", { name: "Reopen report", exact: true });
    // This exact click was observed failing twice in real CI, on the `mobile` (hasTouch: true)
    // viewport only — Playwright's pre-click actionability check reported an ancestor
    // `<div class="flex flex-col gap-5">` "intercepting pointer events" at the computed click
    // point, every retry, for the full 30s timeout, even after an explicit scroll/viewport reset.
    // Desktop (not touch-emulated) performs the identical click, in the identical application
    // state, successfully every run. The real screenshot from that same failing run's own CI
    // capture (gate-b-w2-b05-draft-mobile-dark-completed-with-gap-transition.png, downloaded and
    // inspected directly) shows the button fully visible and unobstructed — nothing in the
    // rendered page actually covers it. This matches a known Playwright touch-emulation
    // hit-testing false positive, not a real reachability bug; `force: true` skips that
    // pointer-interception pre-check while still performing a real click on the real element —
    // `scrollIntoViewIfNeeded()` beforehand keeps the click honest about the element actually
    // being on-screen first.
    await reopenButton.scrollIntoViewIfNeeded();
    page.once("dialog", (dialog) => dialog.accept());
    await reopenButton.click({ force: true });
    await page.getByRole("button", { name: "Complete report", exact: true }).waitFor({ state: "visible", timeout: 10000 });

    const scorerSelect = page.locator("select").filter({ has: page.locator('option[value=""]', { hasText: "Select scorer" }) });
    await scorerSelect.selectOption({ value: "player-gb5-sindre" });
    await page.getByPlaceholder("Min", { exact: true }).fill("34");
    await page.getByRole("button", { name: "Add goal", exact: true }).click();
    await page.getByText(/recorded during Live Reporting/i).waitFor({ state: "detached", timeout: 10000 });

    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "Complete report", exact: true }).click();
    await page.getByRole("button", { name: "Reopen report", exact: true }).waitFor({ state: "visible", timeout: 10000 });
    // R8-1 required check: a fully reconciled LOCKED report shows no warning at all.
    await page.getByText(/recorded during Live Reporting/i).waitFor({ state: "detached", timeout: 10000 });
  };
}

/**
 * Gate A W4 (A05/A11) interaction helper: fills the AssistantCoachHypothesisCard's/
 * ProfileChangeReviewCard's text input (where present) before clicking a button whose
 * disabled/enabled state depends on it — a plain `clickByName` alone can't exercise the
 * "Promote to development focus" control, which stays disabled until non-empty.
 */
function fillAndClick(labelText, value, buttonName) {
  return async function perform(page) {
    const input = page.getByLabel(labelText, { exact: true });
    if ((await input.count()) > 0) {
      await input.fill(value);
    }
    await page.getByRole("button", { name: buttonName, exact: true }).click();
  };
}

// `slug` names the output file; `route` is the dev UI Lab path under /dev/ui-lab/.
// `interactions` (PR #777 remediation, A01/A12 finding): optional extra captures of the SAME
// page, in the SAME browser context (no reload), after performing a deterministic interaction —
// proves initial render AND the reviewable interaction state, and that the action never navigates.
// Gate E W2 (E02): select the continuity match that all three E02 states share.
const selectE02ContinuityMatch = {
  id: "continuity-match-selected",
  async perform(page) {
    await page.locator('[data-e02-hydrated="true"]').waitFor({ state: "attached", timeout: 30000 });
    await page.locator('[data-e02-match-row="gate-e-w2-e02-m06"] a').click();
    await page.locator('[data-e02-selected-match="gate-e-w2-e02-m06"]').waitFor({ state: "visible", timeout: 10000 });
  },
};

const scenarios = [
  { slug: "match-preparation", route: "atlas-followup/match-preparation" },
  { slug: "completed-match", route: "atlas-followup/completed-match" },
  { slug: "player-detail", route: "atlas-followup/player-detail" },
  { slug: "position-map", route: "atlas-followup/position-map" },
  // Gate A W1 candidates (programme_v054 `20_UI_LAB_CANDIDATE_WAVES.md`) — CANDIDATE, not approved.
  {
    slug: "gate-a-a01-sports-first",
    route: "gate-a/a01-sports-first",
    // Owner/independent review follow-up: verify the 600-840px range where the contextual
    // inspector turns on (useMediaQuery's 600px threshold) but the row layout hasn't yet engaged
    // (Touchline's wider `expanded`, 840px, breakpoint) — the exact range a fixed-width two-column
    // layout would have squeezed, before the row/stacked decoupling fix.
    extraViewports: [
      { name: "tablet-600", width: 600, height: 900 },
      { name: "tablet-768", width: 768, height: 1024 },
      { name: "tablet-900", width: 900, height: 1024 },
    ],
    interactions: [
      {
        id: "lineup-open",
        perform: async (page) => {
          await page.getByText("Lineup", { exact: true }).click();
          await page.getByTestId("lineup-preview-list").waitFor({ state: "visible", timeout: 10000 });
          // Two different presentations open here depending on viewport (A01 final correction):
          // the mobile TouchlineBottomSheet (aria-modal="true", fixed overlay, slides in via a
          // CSS-transform/requestAnimationFrame state flip) or the desktop LineupContextualInspector
          // (aria-modal="false", plain inline flow, no animation at all). Only the sheet needs a
          // settle wait — it's already DOM-"visible" mid-transform, off-screen, the instant it
          // mounts (CSS transforms don't affect visibility). The inspector has nothing to settle,
          // and on a stacked (600-840px) layout its natural position legitimately extends below the
          // viewport fold — waiting for it to be "flush with the viewport bottom" would hang
          // forever, which is exactly what happened here before this fix.
          const isSheet = await page.evaluate(() => document.querySelector('[role="dialog"]')?.getAttribute("aria-modal") === "true");
          if (isSheet) {
            // A `getComputedStyle().transform` read was tried here first and proved unreliable (it
            // can report the settled value a moment before the dialog's actual rendered position/
            // boundingClientRect catches up) — wait on the real rendered position instead: once
            // settled, the sheet's bottom edge sits flush with the viewport bottom; mid-transition
            // (or pre-transition) it extends below it.
            await page.waitForFunction(() => {
              const dialog = document.querySelector('[role="dialog"]');
              if (!dialog) return false;
              const rect = dialog.getBoundingClientRect();
              return rect.height > 0 && rect.bottom <= window.innerHeight + 2;
            }, { timeout: 10000 });
            await page.waitForTimeout(100); // settle grace period
          }
        },
      },
    ],
  },
  { slug: "gate-a-a02-match-lifecycle", route: "gate-a/a02-match-lifecycle" },
  // Gate A W2 candidate (programme_v054 `20_UI_LAB_CANDIDATE_WAVES.md` W2, A04) — CANDIDATE, not
  // approved. `interactionViewports` is a bounded script extension (A04 test/capture matrix: "at
  // minimum source-open ... at 1440 and 390") — when set, interactions only run at those viewport
  // names, not every viewport in `viewports`; omitting it (every W1 scenario above) keeps the
  // original all-viewports behavior unchanged. `a04ExtraSmokeViewports` adds the 360/430px smoke
  // widths independent review round 1 (PR #778) asked for near the 600px inspector threshold.
  {
    slug: "gate-a-a04-partial-minutes",
    route: "gate-a/a04-evidence-grammar/partial-minutes",
    extraViewports: a04ExtraSmokeViewports,
    interactionViewports: ["desktop", "mobile"],
    interactions: [
      { id: "source-open", perform: openSourceInspectorByName("Inspect sources") },
      { id: "source-open-minutes", perform: openSourceInspectorByName("Inspect minutes source") },
    ],
  },
  {
    slug: "gate-a-a04-role-exposure-sparse",
    route: "gate-a/a04-evidence-grammar/role-exposure-sparse",
    extraViewports: a04ExtraSmokeViewports,
  },
  {
    slug: "gate-a-a04-role-exposure-supported",
    route: "gate-a/a04-evidence-grammar/role-exposure-supported",
    extraViewports: a04ExtraSmokeViewports,
    interactionViewports: ["desktop", "mobile"],
    interactions: [{ id: "source-open", perform: openSourceInspectorByName("Inspect sources") }],
  },
  {
    slug: "gate-a-a04-sparse-score-events",
    route: "gate-a/a04-evidence-grammar/sparse-score-events",
    extraViewports: a04ExtraSmokeViewports,
    interactionViewports: ["desktop", "mobile"],
    interactions: [
      { id: "source-open-result", perform: openSourceInspectorByName("Inspect result source") },
      { id: "source-open-event", perform: openSourceInspectorByName("Inspect event source") },
    ],
  },
  {
    slug: "gate-a-a04-central-profile-projection",
    route: "gate-a/a04-evidence-grammar/central-profile-projection",
    extraViewports: a04ExtraSmokeViewports,
    interactionViewports: ["desktop", "mobile"],
    interactions: [{ id: "source-open", perform: openSourceInspectorByName("Inspect sources") }],
  },
  {
    slug: "gate-a-a04-declared-only-versus-evidenced",
    route: "gate-a/a04-evidence-grammar/declared-only-versus-evidenced",
    extraViewports: a04ExtraSmokeViewports,
    interactionViewports: ["desktop", "mobile"],
    interactions: [
      { id: "source-open", perform: openSourceInspectorByName("Inspect case A declaration source") },
      { id: "source-open-case-b", perform: openSourceInspectorByName("Inspect case B evidence sources") },
    ],
  },
  { slug: "gate-a-a06-position-pitches", route: "gate-a/a06-position-pitches" },
  {
    slug: "gate-a-a12-profile-editor",
    route: "gate-a/a12-profile-editor",
    interactions: [
      {
        id: "editor-expanded",
        perform: async (page) => {
          await page.getByRole("button", { name: "Edit" }).click();
          await page.getByRole("combobox").first().waitFor({ state: "visible", timeout: 10000 });
        },
      },
    ],
  },
  // Gate A W3 candidates (programme_v054 `20_UI_LAB_CANDIDATE_WAVES.md` W3) — A03/A07/A09,
  // CANDIDATE, not approved. `w3ExtraSmokeViewports` mirrors A04's 360/430px smoke widths.
  {
    slug: "gate-a-w3-a03-open-decision",
    route: "gate-a/a03-decision-anatomy/open-decision",
    extraViewports: w3ExtraSmokeViewports,
    interactions: [{ id: "why-open", perform: clickByName("Why?") }],
  },
  {
    slug: "gate-a-w3-a03-closed-plan-review",
    route: "gate-a/a03-decision-anatomy/closed-plan-review",
    extraViewports: w3ExtraSmokeViewports,
    interactions: [{ id: "review-open", perform: clickByName("Review plan") }],
  },
  {
    slug: "gate-a-w3-a03-permission-denied",
    route: "gate-a/a03-decision-anatomy/permission-denied",
    extraViewports: w3ExtraSmokeViewports,
  },
  {
    slug: "gate-a-w3-a03-integrity-signal",
    route: "gate-a/a03-decision-anatomy/integrity-signal",
    extraViewports: w3ExtraSmokeViewports,
    interactions: [{ id: "why-open", perform: clickByName("Why?") }],
  },
  {
    slug: "gate-a-w3-a07-assign-reserve-success",
    route: "gate-a/a07-match-details-edit-lineup/assign-reserve-success",
    extraViewports: [...w3ExtraSmokeViewports, ...inspectorSqueezeSmokeViewports],
    interactionViewports: ["desktop", "mobile", "squeeze-600", "squeeze-768", "squeeze-900"],
    interactions: [
      { id: "editor-open", perform: clickByName("Edit lineup") },
      { id: "draft-preview", perform: clickTestId("lineup-candidate-row") },
      { id: "pending", perform: clickWithinDialog("Confirm assignment") },
      { id: "saved", perform: clickResolvePending() },
    ],
  },
  {
    slug: "gate-a-w3-a07-assign-reserve-denied",
    route: "gate-a/a07-match-details-edit-lineup/assign-reserve-denied",
    extraViewports: [...w3ExtraSmokeViewports, ...inspectorSqueezeSmokeViewports],
    interactionViewports: ["desktop", "mobile", "squeeze-600", "squeeze-768", "squeeze-900"],
    interactions: [
      { id: "editor-open", perform: clickByName("Edit lineup") },
      { id: "draft-preview", perform: clickTestId("lineup-candidate-row") },
      { id: "pending", perform: clickWithinDialog("Confirm assignment") },
      { id: "denied", perform: clickResolvePending() },
    ],
  },
  {
    slug: "gate-a-w3-a07-server-conflict",
    route: "gate-a/a07-match-details-edit-lineup/server-conflict",
    extraViewports: [...w3ExtraSmokeViewports, ...inspectorSqueezeSmokeViewports],
    interactionViewports: ["desktop", "mobile", "squeeze-600", "squeeze-768", "squeeze-900"],
    interactions: [
      { id: "editor-open", perform: clickByName("Edit lineup") },
      { id: "draft-preview", perform: clickTestId("lineup-candidate-row") },
      { id: "pending", perform: clickWithinDialog("Confirm assignment") },
      { id: "conflict", perform: clickResolvePending() },
    ],
  },
  {
    slug: "gate-a-w3-a07-planning-closed-after-opening",
    route: "gate-a/a07-match-details-edit-lineup/planning-closed-after-opening",
    extraViewports: [...w3ExtraSmokeViewports, ...inspectorSqueezeSmokeViewports],
    interactionViewports: ["desktop", "mobile", "squeeze-600", "squeeze-768", "squeeze-900"],
    interactions: [
      { id: "editor-open", perform: clickByName("Edit lineup") },
      { id: "draft-preview", perform: clickTestId("lineup-candidate-row") },
      { id: "pending", perform: clickWithinDialog("Confirm assignment") },
      { id: "planning-closed", perform: clickResolvePending() },
    ],
  },
  {
    slug: "gate-a-w3-a07-dirty-draft-close",
    route: "gate-a/a07-match-details-edit-lineup/dirty-draft-close",
    extraViewports: [...w3ExtraSmokeViewports, ...inspectorSqueezeSmokeViewports],
    interactionViewports: ["desktop", "mobile", "squeeze-600", "squeeze-768", "squeeze-900"],
    interactions: [
      { id: "editor-open", perform: clickByName("Edit lineup") },
      { id: "draft-preview", perform: clickTestId("lineup-candidate-row") },
      { id: "discard-prompt", perform: clickWithinDialog("Close") },
      { id: "discarded-and-closed", perform: clickTestId("confirm-discard-and-close") },
    ],
  },
  {
    slug: "gate-a-w3-a09-add-eligible-player-success",
    route: "gate-a/a09-today-quick-action/add-eligible-player-success",
    extraViewports: w3ExtraSmokeViewports,
    interactionViewports: ["desktop", "mobile"],
    interactions: [
      { id: "sheet-open", perform: clickByName("Add player") },
      { id: "draft-preview", perform: clickTestId("today-candidate-row") },
      { id: "pending", perform: clickWithinDialog("Add player") },
      { id: "saved", perform: clickResolvePending() },
      // Independent review (duplicate-addition finding): close after SUCCESS, then reopen —
      // captures the genuinely new "already included" visual state (disabled candidate row,
      // "Already included in this match" reason) that no prior capture exercised.
      { id: "closed-after-saved", perform: clickWithinDialog("Close") },
      { id: "reopened-already-included", perform: clickByName("Add player") },
    ],
  },
  {
    slug: "gate-a-w3-a09-add-player-denied",
    route: "gate-a/a09-today-quick-action/add-player-denied",
    extraViewports: w3ExtraSmokeViewports,
    interactionViewports: ["desktop", "mobile"],
    interactions: [{ id: "sheet-open", perform: clickByName("Add player") }],
  },
  {
    slug: "gate-a-w3-a09-add-player-rsvp-blocked",
    route: "gate-a/a09-today-quick-action/add-player-rsvp-blocked",
    extraViewports: w3ExtraSmokeViewports,
    interactionViewports: ["desktop", "mobile"],
    interactions: [{ id: "sheet-open", perform: clickByName("Add player") }],
  },
  {
    slug: "gate-a-w3-a09-add-player-planning-closed",
    route: "gate-a/a09-today-quick-action/add-player-planning-closed",
    extraViewports: w3ExtraSmokeViewports,
    interactionViewports: ["desktop", "mobile"],
    interactions: [
      { id: "sheet-open", perform: clickByName("Add player") },
      { id: "draft-preview", perform: clickTestId("today-candidate-row") },
      { id: "pending", perform: clickWithinDialog("Add player") },
      { id: "planning-closed", perform: clickResolvePending() },
    ],
  },
  {
    slug: "gate-a-w3-a09-add-player-conflict",
    route: "gate-a/a09-today-quick-action/add-player-conflict",
    extraViewports: w3ExtraSmokeViewports,
    interactionViewports: ["desktop", "mobile"],
    interactions: [
      { id: "sheet-open", perform: clickByName("Add player") },
      { id: "draft-preview", perform: clickTestId("today-candidate-row") },
      { id: "pending", perform: clickWithinDialog("Add player") },
      { id: "conflict", perform: clickResolvePending() },
    ],
  },
  {
    slug: "gate-a-w3-a09-match-day-addition",
    route: "gate-a/a09-today-quick-action/match-day-addition",
    extraViewports: w3ExtraSmokeViewports,
    interactionViewports: ["desktop", "mobile"],
    interactions: [
      { id: "sheet-open", perform: clickByName("Add match-day helper") },
      { id: "draft-preview", perform: clickTestId("today-candidate-row") },
      { id: "pending", perform: clickWithinDialog("Add match-day helper") },
      { id: "saved", perform: clickResolvePending() },
      // Independent review (duplicate-addition finding): close after SUCCESS, then reopen —
      // captures the genuinely new "already included" visual state, and that the separate
      // planned-squad line still reads unchanged in this state too.
      { id: "closed-after-saved", perform: clickWithinDialog("Close") },
      { id: "reopened-already-included", perform: clickByName("Add match-day helper") },
    ],
  },
  // Gate A W4 candidates (programme_v054 `20_UI_LAB_CANDIDATE_WAVES.md` W4) — A05/A08/A10/A11,
  // CANDIDATE, not approved. `w4ExtraSmokeViewports` mirrors A04's/W3's 360/430px smoke widths.
  {
    slug: "gate-a-w4-a05-disabled",
    route: "gate-a/a05-assistant-coach-semantic-grammar/disabled",
    extraViewports: w4ExtraSmokeViewports,
  },
  {
    slug: "gate-a-w4-a05-enabled-with-pattern",
    route: "gate-a/a05-assistant-coach-semantic-grammar/enabled-with-pattern",
    extraViewports: w4ExtraSmokeViewports,
    interactionViewports: ["desktop", "mobile"],
    interactions: [{ id: "promoted", perform: fillAndClick("Development focus to record if promoted", "Composure under pressure", "Promote to development focus") }],
  },
  {
    slug: "gate-a-w4-a05-enabled-without-pattern",
    route: "gate-a/a05-assistant-coach-semantic-grammar/enabled-without-pattern",
    extraViewports: w4ExtraSmokeViewports,
  },
  {
    slug: "gate-a-w4-a05-unavailable",
    route: "gate-a/a05-assistant-coach-semantic-grammar/unavailable",
    extraViewports: w4ExtraSmokeViewports,
  },
  {
    slug: "gate-a-w4-a08-off",
    route: "gate-a/a08-assistant-coach-activation-parity/off",
    extraViewports: w4ExtraSmokeViewports,
  },
  {
    slug: "gate-a-w4-a08-on-strong-pattern",
    route: "gate-a/a08-assistant-coach-activation-parity/on-strong-pattern",
    extraViewports: w4ExtraSmokeViewports,
  },
  {
    slug: "gate-a-w4-a08-on-no-insight",
    route: "gate-a/a08-assistant-coach-activation-parity/on-no-insight",
    extraViewports: w4ExtraSmokeViewports,
  },
  {
    slug: "gate-a-w4-a10-review-alternative-success",
    route: "gate-a/a10-assistant-coach-structured-action/review-alternative-success",
    extraViewports: [...w4ExtraSmokeViewports, ...inspectorSqueezeSmokeViewports],
    interactionViewports: ["desktop", "mobile", "squeeze-600", "squeeze-768", "squeeze-900"],
    interactions: [
      { id: "editor-open", perform: clickByName("Review lineup") },
      { id: "draft-preview", perform: clickTestId("lineup-proposal-row") },
      { id: "pending", perform: clickWithinDialog("Apply proposal") },
      { id: "saved", perform: clickResolvePending() },
      // Independent review finding R4: reopening after a successful apply must show an honest
      // "already applied" state, never a freshly-actionable proposal — capture it explicitly
      // rather than only proving it in component tests.
      { id: "closed-after-saved", perform: clickWithinDialog("Close") },
      { id: "reopened-already-applied", perform: clickByName("Review lineup") },
    ],
  },
  {
    slug: "gate-a-w4-a10-stale-proposal-blocked",
    route: "gate-a/a10-assistant-coach-structured-action/stale-proposal-blocked",
    extraViewports: [...w4ExtraSmokeViewports, ...inspectorSqueezeSmokeViewports],
    interactionViewports: ["desktop", "mobile", "squeeze-600", "squeeze-768", "squeeze-900"],
    // Remediation finding R2: a blocked (stale) proposal no longer renders a selectable
    // `lineup-proposal-row` at all — only the inspectable rationale/evidence inside the blocked-
    // reason banner. "editor-open" alone already captures that settled state; there is no further
    // interaction to perform.
    interactions: [{ id: "editor-open", perform: clickByName("Review lineup") }],
  },
  {
    slug: "gate-a-w4-a10-disabled-or-failed",
    route: "gate-a/a10-assistant-coach-structured-action/disabled-or-failed",
    extraViewports: [...w4ExtraSmokeViewports, ...inspectorSqueezeSmokeViewports],
    interactionViewports: ["desktop", "mobile", "squeeze-600", "squeeze-768", "squeeze-900"],
    interactions: [{ id: "editor-open", perform: clickByName("Review lineup") }],
  },
  {
    slug: "gate-a-w4-a11-coach-text-and-parsed-evidence",
    route: "gate-a/a11-qualitative-evidence-and-mutation/coach-text-and-parsed-evidence",
    extraViewports: w4ExtraSmokeViewports,
  },
  {
    slug: "gate-a-w4-a11-profile-change-review-guarded",
    route: "gate-a/a11-qualitative-evidence-and-mutation/profile-change-review-guarded",
    extraViewports: w4ExtraSmokeViewports,
    interactions: [{ id: "accepted", perform: clickByName("Accept change") }],
  },
  {
    slug: "gate-a-w4-a11-profile-change-review-rejected",
    route: "gate-a/a11-qualitative-evidence-and-mutation/profile-change-review-rejected",
    extraViewports: w4ExtraSmokeViewports,
    interactions: [{ id: "rejected", perform: clickByName("Reject") }],
  },
  // Gate B W1 candidates (official register `25_OFFICIAL_GOLDEN_WAVE_REGISTER.csv` B01-B04) —
  // CANDIDATE, not approved. B01 reuses A07's two-column inspector-beside-content layout and the
  // same A07 fixture-operation grammar, so it gets the same squeeze-width coverage; B02-B04 are
  // static read-only compositions with no responsive inspector threshold, so only the 360/430px
  // smoke widths apply.
  {
    slug: "gate-b-w1-b01-planned-ready",
    route: "gate-b/b01-planned-ready",
    extraViewports: [...gbExtraSmokeViewports, ...inspectorSqueezeSmokeViewports],
    interactionViewports: ["desktop", "mobile", "squeeze-600", "squeeze-768", "squeeze-900"],
    interactions: [
      { id: "editor-open", perform: clickByName("Edit lineup") },
      { id: "draft-preview", perform: clickTestId("lineup-candidate-row") },
      { id: "pending", perform: clickWithinDialog("Confirm assignment") },
      { id: "saved", perform: clickResolvePending() },
    ],
  },
  // B1-R4 remediation: B01's same-match AFTER-state companion — proves the register-required
  // before/after lifecycle identity continuity. Read-only, no inspector, so only the 360/430px
  // smoke widths apply (same as B02-B04).
  {
    slug: "gate-b-w1-b01-after",
    route: "gate-b/b01-planned-ready/after",
    extraViewports: gbExtraSmokeViewports,
  },
  {
    slug: "gate-b-w1-b02-planned-incomplete",
    route: "gate-b/b02-planned-incomplete",
    extraViewports: gbExtraSmokeViewports,
  },
  {
    slug: "gate-b-w1-b03-completed-sparse",
    route: "gate-b/b03-completed-sparse",
    extraViewports: gbExtraSmokeViewports,
  },
  // B1-R8 remediation: B04's evidence-inspection trigger ("Inspect combination evidence") was
  // reachable and component-tested, but no capture ever opened it — every prior B04 capture was
  // `initial` only. Reuses A01/A04's exact responsive squeeze set so the inline-inspector-vs-sheet
  // transition gets the same real evidence B01's Edit Lineup already has.
  {
    slug: "gate-b-w1-b04-completed-rich",
    route: "gate-b/b04-completed-rich",
    extraViewports: [...gbExtraSmokeViewports, ...inspectorSqueezeSmokeViewports],
    interactionViewports: ["desktop", "mobile", "squeeze-600", "squeeze-768", "squeeze-900"],
    interactions: [{ id: "evidence-open", perform: clickByName("Inspect combination evidence") }],
  },
  // Gate B W2 candidate (official register B05, deferred row — now picked up) — CANDIDATE, not
  // approved. The real `PostMatchReportPageShell`/`PostMatchReportShell`/`PostMatchDebrief`, no
  // responsive inspector threshold, so only the 360/430px smoke widths apply (same as B02-B04).
  {
    slug: "gate-b-w2-b05-draft",
    route: "gate-b/b05-post-match-report/draft",
    extraViewports: gbExtraSmokeViewports,
    interactionViewports: ["desktop", "mobile"],
    // fixtureVersion 2 (B2-R3/R5/B5-R1 remediation): drives the real fixture-local lifecycle
    // (confirm timing, click the real "Complete report" button — a native confirm() dialog,
    // auto-accepted) rather than a whole-fixture-swap button, and never reaches a production
    // server action (shared/use-safe-report-lifecycle.ts). Two sequential states from the SAME
    // page load (B5/R1): the real "legally locked but still unresolved" path first, then the
    // real "reopen, add the missing goal, reconcile" path — proving both real outcomes the
    // production completion gate actually allows, plus the pinned-`?tab=players` regression
    // (post-match-report-page-shell.test.tsx's own coverage), with real capture evidence.
    interactions: [
      { id: "completed-with-gap-transition", perform: completeB05DraftWithUnresolvedGapFlow() },
      { id: "completed-transition", perform: completeB05DraftReconciledFlow() },
    ],
  },
  {
    slug: "gate-b-w2-b05-completed",
    route: "gate-b/b05-post-match-report/completed",
    extraViewports: gbExtraSmokeViewports,
  },
  // B5/R5/B5/R7 — the real navigation destination `breadcrumbHref`/"Back to match" now link to,
  // registered for capture so it is not a silent coverage gap the way B06's own two nav pages
  // were (found and fixed in the same pass — see below).
  {
    slug: "gate-b-w2-b05-match-details",
    route: "gate-b/b05-post-match-report/match-details",
    extraViewports: gbExtraSmokeViewports,
  },
  // Gate B W3 candidate (official register B06, "League/Event match comparison") — CANDIDATE,
  // not approved. Four static read-only compositions, no responsive inspector threshold, so only
  // the 360/430px smoke widths apply (same as B02-B04/B05) — reuses `gbExtraSmokeViewports`
  // directly, the same Gate B smoke-width concept every prior Gate B wave has used.
  {
    slug: "gate-b-w3-b06-league-before",
    route: "gate-b/b06-league-event-parity/league/before",
    extraViewports: gbExtraSmokeViewports,
  },
  {
    slug: "gate-b-w3-b06-league-after",
    route: "gate-b/b06-league-event-parity/league/after",
    extraViewports: gbExtraSmokeViewports,
  },
  {
    slug: "gate-b-w3-b06-event-before",
    route: "gate-b/b06-league-event-parity/event/before",
    extraViewports: gbExtraSmokeViewports,
  },
  {
    slug: "gate-b-w3-b06-event-after",
    route: "gate-b/b06-league-event-parity/event/after",
    extraViewports: gbExtraSmokeViewports,
  },
  // B5/R7 — these two real B3-R5 navigation-origin pages existed since the B06 remediation but
  // were never registered here, so they had zero real CI capture evidence despite being linked
  // from every League/Event Before/After page. Found and fixed in this same pass.
  {
    slug: "gate-b-w3-b06-league-match-details",
    route: "gate-b/b06-league-event-parity/league/match-details",
    extraViewports: gbExtraSmokeViewports,
  },
  {
    slug: "gate-b-w3-b06-event-detail",
    route: "gate-b/b06-league-event-parity/event/event-detail",
    extraViewports: gbExtraSmokeViewports,
  },
  // Gate B W4 candidate (official register B07, "Assistant Coach longitudinal match context") —
  // CANDIDATE, not approved. Two contrasting static read-only compositions (meaningful historical
  // pattern vs. trivial hat-trick fact), same smoke-width convention as every prior Gate B wave.
  // Registered here explicitly so this wave does not repeat B06's own B5/R7 finding (two real
  // navigation pages shipped with zero capture evidence because they were never added to this
  // array).
  // W4-R9 (independent-review remediation): B07-A's primary interaction — opening the historical
  // evidence inspector — previously had no capture evidence beyond its default-closed state.
  // Desktop + mobile only (`interactionViewports`), both themes, matching A04's own
  // `openSourceInspectorByName` convention exactly rather than inventing a new interaction helper.
  {
    slug: "gate-b-w4-b07-historical-pattern",
    route: "gate-b/b07-assistant-coach-longitudinal/historical-pattern",
    extraViewports: gbExtraSmokeViewports,
    interactionViewports: ["desktop", "mobile"],
    interactions: [{ id: "evidence-open", perform: openSourceInspectorByName("Inspect historical evidence") }],
  },
  {
    slug: "gate-b-w4-b07-trivial-fact",
    route: "gate-b/b07-assistant-coach-longitudinal/trivial-fact",
    extraViewports: gbExtraSmokeViewports,
  },
  // Gate B W5 candidate (official register B08, "Match Details, Information Ownership and
  // Transitions") — CANDIDATE, not approved. One real match identity across five lifecycle
  // snapshots (BEFORE/LIVE/AFTER/REPORT-DRAFT/REPORT-COMPLETED) — see
  // docs/ui-lab/gate-b-w5-candidates/ for the full review record. Registered here from the first
  // commit so this wave does not repeat B06's own B5/R7 finding (real pages shipped with zero
  // capture evidence because they were never added to this array).
  {
    slug: "gate-b-w5-b08-before",
    route: "gate-b/b08-information-ownership/before",
    extraViewports: gbExtraSmokeViewports,
  },
  {
    slug: "gate-b-w5-b08-live",
    route: "gate-b/b08-information-ownership/live",
    extraViewports: gbExtraSmokeViewports,
  },
  {
    slug: "gate-b-w5-b08-after",
    route: "gate-b/b08-information-ownership/after",
    extraViewports: b08ExtraViewports,
  },
  // Interaction: resolves the fixture's one genuine incomplete-data condition (unconfirmed
  // second-half timing) and completes the report, ending LOCKED — desktop + mobile only, matching
  // B07's own `openSourceInspectorByName` convention for a single demonstrative interaction rather
  // than every viewport.
  {
    slug: "gate-b-w5-b08-report-draft",
    route: "gate-b/b08-information-ownership/report-draft",
    extraViewports: b08ExtraViewports,
    interactionViewports: ["desktop", "mobile"],
    interactions: [{ id: "resolved-completion-transition", perform: completeB08DraftFlow() }],
  },
  {
    slug: "gate-b-w5-b08-report-completed",
    route: "gate-b/b08-information-ownership/report-completed",
    extraViewports: b08ExtraViewports,
  },
  // Gate C W1 candidates (official register C01-C03, "Today Operational Decision Surface") —
  // CANDIDATE, not approved; no official Gate C wave-ordering document exists at all (see
  // docs/ui-lab/gate-c-w1-candidates/SOURCE_RECONCILIATION.md), so this wave's scope is
  // self-assigned. Registered here from the first commit so this wave does not repeat B06's own
  // B5/R7 finding (real pages shipped with zero capture evidence because they were never added
  // to this array).
  {
    slug: "gate-c-w1-c01-quiet-day",
    route: "gate-c/c01-quiet-day",
    extraViewports: gcExtraSmokeViewports,
  },
  {
    slug: "gate-c-w1-c02-decision-day",
    route: "gate-c/c02-decision-day",
    extraViewports: gcExtraSmokeViewports,
  },
  {
    slug: "gate-c-w1-c03-league-prepare",
    route: "gate-c/c03-matchday-prelive/league/prepare",
    extraViewports: gcExtraSmokeViewports,
  },
  {
    slug: "gate-c-w1-c03-league-verify",
    route: "gate-c/c03-matchday-prelive/league/verify",
    extraViewports: gcExtraSmokeViewports,
  },
  {
    slug: "gate-c-w1-c03-league-imminent",
    route: "gate-c/c03-matchday-prelive/league/imminent",
    extraViewports: gcExtraSmokeViewports,
  },
  {
    slug: "gate-c-w1-c03-event-prepare",
    route: "gate-c/c03-matchday-prelive/event/prepare",
    extraViewports: gcExtraSmokeViewports,
  },
  {
    slug: "gate-c-w1-c03-event-verify",
    route: "gate-c/c03-matchday-prelive/event/verify",
    extraViewports: gcExtraSmokeViewports,
  },
  {
    slug: "gate-c-w1-c03-event-imminent",
    route: "gate-c/c03-matchday-prelive/event/imminent",
    extraViewports: gcExtraSmokeViewports,
  },
  // Gate C W2 candidates (register C04-C06, "Round Board") — CANDIDATE, not approved. Same
  // self-assigned-scope disclosure as W1 (see docs/ui-lab/gate-c-w2-candidates/
  // SOURCE_RECONCILIATION.md). Registered from the first commit, per the same B5/R7 lesson W1
  // already applied. `clickByName`'s existing sheet-settle handling covers the mobile assignment
  // sheet automatically (it opens on its own at `isCompactViewport` widths) — no separate
  // "open sheet" interaction id is needed.
  {
    slug: "gate-c-w2-c04-planning-open",
    route: "gate-c/c04-planning-open",
    extraViewports: gcW2ExtraSmokeViewports,
    interactions: [{ id: "unresolved-player-selected", perform: selectPlayerGateCW2("Noah", "Rød") }],
  },
  {
    slug: "gate-c-w2-c05-planning-closed",
    route: "gate-c/c05-planning-closed",
    extraViewports: gcW2ExtraSmokeViewports,
    interactions: [
      { id: "open-match-player-selected", perform: selectPlayerGateCW2("Erik", "Hvit") },
      { id: "closed-match-player-selected", perform: selectPlayerGateCW2("Oskar", "Rød") },
      // Remediation finding: the desktop Move picker offered every other match regardless of
      // its planning boundary. Markus is assigned to Hvit (open); Rød, the round's only other
      // match, is closed — the picker must show neither it nor a selectable option at all,
      // only the accurate "closed" explanation. The chip's own "Move to..." button only exists
      // in the desktop workbench grid (`hidden medium:grid`, round-board.tsx) — below `medium`
      // it's genuinely absent from the accessibility tree (not merely CSS-hidden-but-present, the
      // jsdom-vs-real-browser distinction that bit this exact file before), so this is a
      // deliberate no-op on mobile/narrow/gc captures, same precedent as the Allocation-toggle
      // interaction above. A real CI run surfaced this (30s timeout on mobile), not just local
      // reasoning — checked here rather than letting a doomed `.click()` abort the whole capture.
      {
        id: "move-picker-excludes-closed",
        perform: async (page) => {
          const moveButton = page.getByRole("button", { name: "Move Markus to...", exact: true });
          if (await moveButton.isVisible().catch(() => false)) await moveButton.click();
        },
      },
    ],
  },
  // Remediation finding: match-specific Resolve had no effective desktop behavior (it only
  // updated mobile-only state). This sub-route's warning has no single player — it's the real,
  // reachable case for proving the fix (scroll + focus on desktop, the existing match-first
  // drill-in on mobile) in CI capture evidence, not only in component/Playwright tests.
  //
  // Third remediation pass: Resolve no longer focuses an already-assigned lane player (who can
  // never fill a shortage by being assigned to the match they're already on) — it directs the
  // coach at "Select Isak", the round's first genuinely unassigned candidate, in both
  // compositions. The two further interactions below capture the actual correction workflow
  // (candidate selection, then a committed assignment), not just the Resolve click itself.
  {
    slug: "gate-c-w2-c05-open-match-warning",
    route: "gate-c/c05-planning-closed/open-match-warning",
    extraViewports: gcW2ExtraSmokeViewports,
    interactions: [
      { id: "match-resolved", perform: clickByName("Resolve") },
      { id: "candidate-selected", perform: clickByName("Select Isak") },
      { id: "assignment-committed", perform: clickByName("Assign player") },
    ],
  },
  // Same fixture, plus one deliberately rejected destination for Isak — proves the UI never
  // shows a successful result before a real accepted one for a match-targeted Resolve's commit,
  // not just the happy path above.
  {
    slug: "gate-c-w2-c05-open-match-warning-denied",
    route: "gate-c/c05-planning-closed/open-match-warning/denied",
    extraViewports: gcW2ExtraSmokeViewports,
    interactions: [
      { id: "match-resolved", perform: clickByName("Resolve") },
      { id: "candidate-selected", perform: clickByName("Select Isak") },
      { id: "assignment-denied", perform: clickByName("Assign player") },
    ],
  },
  {
    slug: "gate-c-w2-c06-dense-allocation",
    route: "gate-c/c06-dense-allocation",
    extraViewports: gcW2ExtraSmokeViewports,
    // Order matters — interactions run cumulatively on one page (same convention as A07's
    // editor-open -> draft-preview -> pending -> saved sequence): select William FIRST, while
    // the board view (with its per-player "Select" buttons) is still showing; only THEN switch
    // to the allocation matrix, which replaces the board view entirely and would otherwise have
    // already removed the button this step needs.
    interactions: [
      { id: "assigned-player-selected", perform: selectPlayerGateCW2("William", "Rød") },
      // `interactionViewports` is scenario-wide, not per-interaction, so this interaction stays
      // registered for every viewport but is a deliberate no-op below `medium` — the
      // Board/Allocation toggle is itself CSS-hidden there (`hidden items-center gap-1
      // medium:flex`). Mobile's own match-first composition has no equivalent secondary mode by
      // design (the mobile assignment sheet, exercised above, is its own, separate path). A
      // thrown error here would abort the whole capture run, so this checks visibility first
      // rather than letting a doomed `.click()` time out.
      {
        id: "allocation-matrix",
        perform: async (page) => {
          const toggle = page.getByRole("button", { name: "Allocation", exact: true });
          if (await toggle.isVisible().catch(() => false)) await toggle.click();
        },
      },
    ],
  },
  // Gate C W3 candidates (register C07, "Today — Assistant Coach contextual fallback") —
  // CANDIDATE, not approved. Fixture-driven only, per the explicit authority-override disclosed
  // in docs/ui-lab/gate-c-w3-candidates/SOURCE_RECONCILIATION.md — Today has no real Assistant
  // Coach data loader in production. Registered from the first commit, per the same B5/R7 lesson
  // every prior Gate C wave already applied.
  {
    slug: "gate-c-w3-c07-off",
    route: "gate-c/c07-assistant-coach-fallback/off",
    extraViewports: gcW3ExtraSmokeViewports,
  },
  {
    slug: "gate-c-w3-c07-on",
    route: "gate-c/c07-assistant-coach-fallback/on",
    extraViewports: gcW3ExtraSmokeViewports,
  },
  {
    slug: "gate-c-w3-c07-empty",
    route: "gate-c/c07-assistant-coach-fallback/empty",
    extraViewports: gcW3ExtraSmokeViewports,
  },
  {
    slug: "gate-c-w3-c07-error",
    route: "gate-c/c07-assistant-coach-fallback/error",
    extraViewports: gcW3ExtraSmokeViewports,
  },
  {
    slug: "gate-c-w3-c07-stale",
    route: "gate-c/c07-assistant-coach-fallback/stale",
    extraViewports: gcW3ExtraSmokeViewports,
  },
  // Gate C W3 candidates (register C08, "Round Board + Today — Same-day quick add"), Today-side
  // only (A planning open / B after RSVP / C planning closed) — these three are fully prop-driven
  // real `TodaySurface` fixtures, so they fit this capture pipeline. D (guest) and E (late
  // arrival) do not: see the note on `gcW3ExtraSmokeViewports` above.
  {
    slug: "gate-c-w3-c08-planning-open",
    route: "gate-c/c08-same-day-quick-add/planning-open",
    extraViewports: gcW3ExtraSmokeViewports,
  },
  {
    slug: "gate-c-w3-c08-after-availability-change",
    route: "gate-c/c08-same-day-quick-add/after-availability-change",
    extraViewports: gcW3ExtraSmokeViewports,
  },
  {
    slug: "gate-c-w3-c08-planning-closed",
    route: "gate-c/c08-same-day-quick-add/planning-closed",
    extraViewports: gcW3ExtraSmokeViewports,
  },
  // Gate D W1 (D01 Overview position evidence, D02 Evidence position-dot consolidation, D04
  // Matches minute coverage) — CANDIDATE, not approved. Fixture-driven only. Registered from the
  // first commit, per the same B5/R7 lesson every prior gate's wave already applied. See
  // docs/ui-lab/gate-d-w1-candidates/SOURCE_RECONCILIATION.md and WAVE_SCOPE.md for scope.
  {
    slug: "gate-d-w1-d01-agreeing-positions",
    route: "gate-d/d01-overview-position-evidence/agreeing-positions",
  },
  {
    slug: "gate-d-w1-d01-diverging-positions",
    route: "gate-d/d01-overview-position-evidence/diverging-positions",
  },
  {
    slug: "gate-d-w1-d02-populated-evidence",
    route: "gate-d/d02-evidence-dot-consolidation/populated-evidence",
  },
  {
    slug: "gate-d-w1-d02-sparse-evidence",
    route: "gate-d/d02-evidence-dot-consolidation/sparse-evidence",
  },
  {
    slug: "gate-d-w1-d04-full-coverage",
    route: "gate-d/d04-matches-coverage/full-coverage",
  },
  {
    slug: "gate-d-w1-d04-partial-coverage",
    route: "gate-d/d04-matches-coverage/partial-coverage",
  },
  // Gate D W1 extension (2026-11-23 owner decision, ADR-0160): D07/D08 directional candidates and
  // D09 evidence-lineage exposure. CANDIDATE, not approved. See
  // docs/ui-lab/gate-d-w1-candidates/WAVE_SCOPE.md's "Wave 1 extension" section.
  {
    slug: "gate-d-w1-d07-automatic-non-material",
    route: "gate-d/d07-attribute-evolution-review/automatic-non-material",
  },
  {
    slug: "gate-d-w1-d07-pending-material-approval",
    route: "gate-d/d07-attribute-evolution-review/pending-material-approval",
  },
  // 2026-11-24 remediation: the previously-deferred manual-edit/attribute-level-rebase state
  // (ADR-0160 §5), added per the owner's remediation brief.
  {
    slug: "gate-d-w1-d07-manual-edit-rebase",
    route: "gate-d/d07-attribute-evolution-review/manual-edit-rebase",
  },
  {
    slug: "gate-d-w1-d08-strong-evidence",
    route: "gate-d/d08-primary-position-proposal/strong-evidence",
  },
  {
    slug: "gate-d-w1-d08-conflicting-note",
    route: "gate-d/d08-primary-position-proposal/conflicting-note",
  },
  {
    slug: "gate-d-w1-d09-superseded-lineage",
    route: "gate-d/d09-evidence-lineage/superseded-lineage",
  },
  // 2026-11-24 remediation: the real validateExtractionSemantics rejection behavior (an
  // unresolvable player reference discards the whole extraction, never a kept-but-ambiguous
  // observation) — added per the owner's remediation brief's D09 coverage requirement.
  {
    slug: "gate-d-w1-d09-ambiguous-reference-rejected",
    route: "gate-d/d09-evidence-lineage/ambiguous-reference-rejected",
  },
  // Gate D W2 (register D03 Player Detail Development/AI, D06 Player intelligence cross-source
  // hypothesis) — CANDIDATE, not approved. Fixture-driven only, reusing the real, unmodified
  // AssistantCoachHypothesisPanel. See docs/ui-lab/gate-d-w2-candidates/SOURCE_RECONCILIATION.md
  // and WAVE_SCOPE.md for scope.
  {
    slug: "gate-d-w2-d03-grounded-longitudinal-hypothesis",
    route: "gate-d/d03-development-ai/grounded-longitudinal-hypothesis",
  },
  {
    slug: "gate-d-w2-d03-sparse-no-hypothesis",
    route: "gate-d/d03-development-ai/sparse-no-hypothesis",
  },
  {
    slug: "gate-d-w2-d03-coach-decision-flow",
    route: "gate-d/d03-development-ai/coach-decision-flow",
  },
  {
    slug: "gate-d-w2-d06-coherent-synthesis",
    route: "gate-d/d06-cross-source-hypothesis/coherent-synthesis",
  },
  {
    slug: "gate-d-w2-d06-genuine-contradiction",
    route: "gate-d/d06-cross-source-hypothesis/genuine-contradiction",
  },
  {
    slug: "gate-d-w2-d06-sparse-cross-source",
    route: "gate-d/d06-cross-source-hypothesis/sparse-cross-source",
  },
  {
    slug: "gate-d-w2-d06-source-inspection-confirmation",
    route: "gate-d/d06-cross-source-hypothesis/source-inspection-confirmation",
  },
  // Gate E W1 (register E01, "League — temporal orientation, period navigation, context
  // restoration") — CANDIDATE, not approved. Reuses the real, unmodified
  // buildLeagueOperatingViewModel()/LeagueSurface via a fixture-safe URL-state mount. See
  // docs/ui-lab/gate-e-w1-candidates/SOURCE_RECONCILIATION.md and WAVE_SCOPE.md for scope.
  {
    slug: "gate-e-w1-e01-mid-season-current-round",
    route: "gate-e/e01-league-temporal-orientation/mid-season-current-round",
  },
  {
    slug: "gate-e-w1-e01-season-closed-no-current-round",
    route: "gate-e/e01-league-temporal-orientation/season-closed-no-current-round",
  },
  // Gate E W2 (register E02, "Events — Event day: multi-match progression across squads/states
  // with persistent event and match identity") — CANDIDATE, not approved. Canonical event-match
  // fixture records rendered through the real buildMatchPresentation()/TouchlineTimeline/
  // ScorebookMatchRow. See docs/ui-lab/gate-e-w2-candidates/SOURCE_RECONCILIATION.md and
  // WAVE_SCOPE.md. All three states are the SAME Event day observed at three times; each adds one
  // interaction capture selecting the same continuity match (11:20 Blå vs Kvisten IL,
  // gate-e-w2-e02-m06) — scheduled / live / completed side by side (XR-S01). Every other
  // transition is covered by e2e/ui-lab-gate-e.spec.ts.
  { slug: "gate-e-w2-e02-upcoming", route: "gate-e/e02-event-day/upcoming", interactions: [selectE02ContinuityMatch] },
  { slug: "gate-e-w2-e02-mixed-progression", route: "gate-e/e02-event-day/mixed-progression", interactions: [selectE02ContinuityMatch] },
  { slug: "gate-e-w2-e02-completed", route: "gate-e/e02-event-day/completed", interactions: [selectE02ContinuityMatch] },
  // Gate E W3 (register rows E03 "Season Review / Story-first season evidence" and E07 "Season
  // review / Assistant Coach seasonal themes") — CANDIDATE, not approved. Reuses the real,
  // unmodified buildSeasonReviewViewModel()/SeasonReviewOverview/SeasonReviewTeams/
  // SeasonReviewDevelopment (E03) and TeamPatternsTab/presentPattern() (E07). See
  // docs/ui-lab/gate-e-w3-candidates/SOURCE_RECONCILIATION.md and WAVE_SCOPE.md.
  { slug: "gate-e-w3-e03-sparse", route: "gate-e/e03-season-review/sparse" },
  { slug: "gate-e-w3-e03-rich", route: "gate-e/e03-season-review/rich" },
  { slug: "gate-e-w3-e07-two-windows", route: "gate-e/e07-seasonal-themes/two-windows" },
  { slug: "gate-e-w3-e07-insufficient", route: "gate-e/e07-seasonal-themes/insufficient" },
  // Gate E W4 (register E04, "Opponent Detail — Previous encounter context") — CANDIDATE, not
  // approved. Reuses the real, unmodified buildOpponentMemoryViewModel()/MatchOpponentMemory/
  // MatchIdentityCard/PreviousEncountersDisplay. Each state is captured in both local panels
  // (`?panel=opponent-detail` is a real navigation, not client state) so the owner can review the
  // Match Preparation <-> Opponent Detail connection directly. See
  // docs/ui-lab/gate-e-w4-candidates/SOURCE_RECONCILIATION.md and WAVE_SCOPE.md.
  { slug: "gate-e-w4-e04-known-preparation", route: "gate-e/e04-opponent-context/history-known" },
  { slug: "gate-e-w4-e04-known-opponent-detail", route: "gate-e/e04-opponent-context/history-known?panel=opponent-detail" },
  { slug: "gate-e-w4-e04-unknown-preparation", route: "gate-e/e04-opponent-context/history-unknown" },
  { slug: "gate-e-w4-e04-unknown-opponent-detail", route: "gate-e/e04-opponent-context/history-unknown?panel=opponent-detail" },
  // Gate E W5 (register E05, "Team Detail — Tab-specific task") — CANDIDATE, not approved. One
  // shared fixture (one team, group, League Season, reconciled round sequence) across three real
  // pages (Focus/Movement/History), each demonstrating a reduced, task-specific header instead of
  // production's repeated 7-card metric strip + full Season Patterns grid above every tab. See
  // docs/ui-lab/gate-e-w5-candidates/SOURCE_RECONCILIATION.md and WAVE_SCOPE.md.
  { slug: "gate-e-w5-e05-focus", route: "gate-e/e05-team-detail/focus" },
  { slug: "gate-e-w5-e05-movement", route: "gate-e/e05-team-detail/movement" },
  { slug: "gate-e-w5-e05-history", route: "gate-e/e05-team-detail/history" },
  // Gate E W6 (register E06, "Settings and rules — Administrative workflow") — CANDIDATE, not
  // approved. One shared fixture family (one organisation, two groups, three teams, four
  // members, one ruleset, two rotation paths) across four real pages (Settings discovery, Rules
  // valid, Rules edge states, Group access). Official visual review: desktop light + mobile
  // dark. See docs/ui-lab/gate-e-w6-candidates/SOURCE_RECONCILIATION.md and WAVE_SCOPE.md.
  { slug: "gate-e-w6-e06-settings", route: "gate-e/e06-administration/settings" },
  { slug: "gate-e-w6-e06-rules-valid", route: "gate-e/e06-administration/rules-valid" },
  { slug: "gate-e-w6-e06-rules-edge", route: "gate-e/e06-administration/rules-edge" },
  { slug: "gate-e-w6-e06-group-access", route: "gate-e/e06-administration/group-access" },
];
// ADR-0161: on-demand, bounded scenario selection. No flags (the script's original contract) still
// captures every registered scenario above, unchanged — this only narrows the loop below when
// --scenarios=<slugs> or --all is explicitly passed (see scripts/ui-lab-visual-review.mjs callers
// in ui-lab-visual-review.yml's `capture` job).
const captureArgs = parseCaptureArgs(process.argv.slice(2));
const { selected: selectedScenarios, requestedIds: requestedScenarioIds } = resolveSelectedScenarios(
  scenarios,
  captureArgs,
);
const viewports = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 },
  { name: "narrow", width: 320, height: 720 },
];
const records = [];
await mkdir(output,{recursive:true});
const browser = await chromium.launch();
// B3-R1: set only once every registered scenario's loop iteration completes without throwing —
// guards the coverage-completeness check below from masking a real mid-run crash with a less
// useful "missing scenario" error (a crash already fails the run on its own).
let completedAllScenarios = false;
try {
  // A04's own route guard for the data-ui-lab-ready/console-error gates below — bounded to A04
  // only, so every W1/baseline scenario's capture behavior is provably unchanged (independent
  // review round 1, PR #778).
  const isA04Route = (route) => route.startsWith("gate-a/a04-evidence-grammar/");
  // Same gate, extended additively to Gate A W3 (A03/A07/A09) — every W3 page also marks its root
  // with `data-ui-lab-ready="true"`. Scoped to the three W3 family prefixes only, so A01/A02/A04/
  // A06/A12 and the non-Gate-A baseline scenarios are provably unaffected by this addition.
  const isW3Route = (route) =>
    route.startsWith("gate-a/a03-decision-anatomy/") ||
    route.startsWith("gate-a/a07-match-details-edit-lineup/") ||
    route.startsWith("gate-a/a09-today-quick-action/");
  // Same gate, extended additively to Gate A W4 (A05/A08/A10/A11) — every W4 page also marks its
  // root with `data-ui-lab-ready="true"`. Scoped to the four W4 family prefixes only, so every
  // earlier wave is provably unaffected by this addition.
  const isW4Route = (route) =>
    route.startsWith("gate-a/a05-assistant-coach-semantic-grammar/") ||
    route.startsWith("gate-a/a08-assistant-coach-activation-parity/") ||
    route.startsWith("gate-a/a10-assistant-coach-structured-action/") ||
    route.startsWith("gate-a/a11-qualitative-evidence-and-mutation/");
  // Same gate, extended additively to Gate B W1 (B01-B04) — every Gate B page also marks its
  // root with `data-ui-lab-ready="true"`. Scoped to the gate-b/ prefix only, so every Gate A wave
  // is provably unaffected by this addition.
  const isGateBRoute = (route) => route.startsWith("gate-b/");
  // Same gate, extended additively to Gate C W1 (C01-C03) — every Gate C page also marks its
  // root with `data-ui-lab-ready="true"`. Scoped to the gate-c/ prefix only, so every earlier
  // wave is provably unaffected by this addition.
  const isGateCRoute = (route) => route.startsWith("gate-c/");

  for (const scenario of selectedScenarios) for (const viewport of [...viewports, ...(scenario.extraViewports ?? [])]) for (const theme of ["dark","light"]) {
    // Width-based, not name-based: correct for any current or future viewport, including the
    // tablet-* extras above, without special-casing each new name.
    const isNarrowDevice = viewport.width < 600;
    const context = await browser.newContext({
      viewport:{width:viewport.width,height:viewport.height},
      isMobile:isNarrowDevice,hasTouch:isNarrowDevice,
      colorScheme:theme,reducedMotion:"reduce",deviceScaleFactor:1,
    });
    try {
      const page = await context.newPage();
      const consoleErrors = [];
      // Pre-existing, environment-level noise observed on EVERY scenario (W1 and baseline
      // included) in this local dev-server setup — a report-only CSP directive warning and two
      // resource-load failures unrelated to any page's own rendering. Filtered everywhere (not
      // just A04) so the gate only reacts to a genuinely new error.
      const isKnownDevServerNoise = (text) => /upgrade-insecure-requests/i.test(text) || /net::ERR_FAILED/.test(text);
      page.on("console",(msg)=>{ if (msg.type()==="error" && !isKnownDevServerNoise(msg.text())) consoleErrors.push(msg.text()); });
      page.on("pageerror",(err)=>{ const text=String(err); if (!isKnownDevServerNoise(text)) consoleErrors.push(text); });
      const url = new URL("/dev/ui-lab/"+scenario.route,base);
      url.searchParams.set("theme",theme);
      const response = await page.goto(url.toString(),{waitUntil:"networkidle",timeout:90000});
      if (response?.status()!==200) throw new Error(url.pathname+": HTTP "+response?.status());
      await page.locator("h1").first().waitFor({state:"visible",timeout:30000});
      await page.locator('.touchline[data-theme="'+theme+'"]').first().waitFor({state:"attached",timeout:30000});
      // A04 candidate-ready signal (04_TEST_AND_CAPTURE_MATRIX.md: "Wait for an explicit
      // candidate-ready indicator"), independent review round 1 verification gap — every A04
      // scenario page marks its root with `data-ui-lab-ready="true"` once mounted.
      if (isA04Route(scenario.route) || isW3Route(scenario.route) || isW4Route(scenario.route) || isGateBRoute(scenario.route) || isGateCRoute(scenario.route)) {
        await page.locator('[data-ui-lab-ready="true"]').first().waitFor({state:"attached",timeout:30000});
      }
      await page.evaluate(()=>document.fonts.ready);
      await page.addStyleTag({content:"nextjs-portal,#__next-build-watcher,[data-nextjs-dev-tools-button],[data-nextjs-toast]{display:none!important}"});
      // P1-4 overflow gate — same fail-for-Gate-B/warn-elsewhere discipline as the console-error
      // gate below, checked BEFORE the initial screenshot so a real defect is caught even if the
      // screenshot itself would otherwise look plausible at a glance.
      {
        const { scrollWidth, innerWidth } = await measureHorizontalOverflow(page);
        if (scrollWidth > innerWidth + 1) {
          const message = scenario.slug+" "+viewport.name+"/"+theme+" (initial): horizontal overflow — document.scrollWidth="+scrollWidth+" > window.innerWidth="+innerWidth;
          if (isGateBRoute(scenario.route) || isGateCRoute(scenario.route)) throw new Error(message);
          console.warn("WARNING (non-Gate-B scenario, not failing the run): "+message);
        }
      }
      const initialName=scenario.slug+"-"+viewport.name+"-"+theme+".png";
      const initialPath = path.join(output,initialName);
      await page.screenshot({path:initialPath,fullPage:true,animations:"disabled",caret:"hide"});
      const initialSha256 = createHash("sha256").update(await readFile(initialPath)).digest("hex");
      records.push({
        scenario: scenario.slug,
        route: scenario.route,
        viewport: viewport.name,
        viewportWidth: viewport.width,
        viewportHeight: viewport.height,
        theme,
        interactionState: "initial",
        file: initialName,
        sha256: initialSha256,
      });
      console.log("Captured "+initialName+" sha256="+initialSha256);

      for (const interaction of scenario.interactions ?? []) {
        if (scenario.interactionViewports && !scenario.interactionViewports.includes(viewport.name)) continue;
        await interaction.perform(page);
        const urlBefore = url.pathname;
        if (page.url() && new URL(page.url()).pathname !== urlBefore) {
          throw new Error(
            scenario.slug+" interaction '"+interaction.id+"' navigated away from "+urlBefore+" to "+page.url()+" — context-local actions must not navigate.",
          );
        }
        {
          const { scrollWidth, innerWidth } = await measureHorizontalOverflow(page);
          if (scrollWidth > innerWidth + 1) {
            const message = scenario.slug+" "+viewport.name+"/"+theme+" ("+interaction.id+"): horizontal overflow — document.scrollWidth="+scrollWidth+" > window.innerWidth="+innerWidth;
            if (isGateBRoute(scenario.route) || isGateCRoute(scenario.route)) throw new Error(message);
            console.warn("WARNING (non-Gate-B scenario, not failing the run): "+message);
          }
        }
        const name=scenario.slug+"-"+viewport.name+"-"+theme+"-"+interaction.id+".png";
        const filePath = path.join(output,name);
        await page.screenshot({path:filePath,fullPage:true,animations:"disabled",caret:"hide"});
        const sha256 = createHash("sha256").update(await readFile(filePath)).digest("hex");
        records.push({
          scenario: scenario.slug,
          route: scenario.route,
          viewport: viewport.name,
          viewportWidth: viewport.width,
          viewportHeight: viewport.height,
          theme,
          interactionState: interaction.id,
          file: name,
          sha256,
        });
        console.log("Captured "+name+" sha256="+sha256);
        // A `fullPage` screenshot can temporarily resize the viewport to capture content taller
        // than the configured window and leave scroll position wherever the last captured
        // segment left it. A SECOND chained interaction (B5/R1's two-step B05 draft flow is the
        // first Gate B scenario to do this) then clicks against coordinates computed from that
        // stale geometry, which resolved to the whole-page wrapper div instead of the intended
        // button on the narrow (`mobile`) viewport in CI. Reassert the real viewport size and
        // reset scroll before any further interaction runs.
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await page.evaluate(() => window.scrollTo(0, 0));
      }

      // Console/page-error gate (independent review round 1, PR #778, verification gap): bounded
      // to A04 (and now W3/W4) — fails loudly there, only warns elsewhere so no W1/baseline
      // scenario's CI result can change as a side effect of this addition.
      if (consoleErrors.length > 0) {
        const message = scenario.slug+" "+viewport.name+"/"+theme+": "+consoleErrors.length+" console/page error(s): "+consoleErrors.slice(0,3).join(" | ");
        if (isA04Route(scenario.route) || isW3Route(scenario.route) || isW4Route(scenario.route) || isGateBRoute(scenario.route) || isGateCRoute(scenario.route)) throw new Error(message);
        console.warn("WARNING (non-A04 scenario, not failing the run): "+message);
      }
    } finally { await context.close(); }
  }
  completedAllScenarios = true;
} finally {
  await browser.close();
  const sourceCommitSha = resolveCommitSha();
  await writeFile(path.join(output,"manifest.json"),JSON.stringify({
    description:"Temporary UI Lab visual-review evidence; requires human approval. Not an approved golden.",
    sourceCommitSha,
    generatedAt:new Date().toISOString(),
    environment:{node:process.version,platform:process.platform,ci:Boolean(process.env.CI)},
    // ADR-0161: on-demand capture selection metadata. captureMode/requestedScenarios reflect what
    // was asked for; resolvedScenarios is what was actually registered and selected (identical to
    // requestedScenarios in targeted mode, since unknown ids are rejected before any capture runs).
    captureMode:captureArgs.mode,
    requestedScenarios:requestedScenarioIds,
    resolvedScenarios:selectedScenarios.map((s)=>s.slug),
    workflowRunId:process.env.GITHUB_RUN_ID ?? null,
    workflowRunAttempt:process.env.GITHUB_RUN_ATTEMPT ?? null,
    knownLimitations:[
      "Captured against a local/ephemeral dev server, not a production or preview deployment.",
      "Gate A scenarios (scenario slugs prefixed gate-a-) are CANDIDATE only — see docs/ui-lab/gate-a-w1-candidates/.",
    ],
    approvalStatus:"CANDIDATE",
    captures:records,
  },null,2)+"\n");

  // B3-R1: coverage-completeness verifier. The original B06 capture run was green but silently
  // produced zero B06 captures (the scenario simply wasn't registered in `scenarios` above) —
  // this makes that exact class of regression a hard CI failure instead of something only a
  // manual artifact inspection would ever catch. Only runs when the capture loop itself didn't
  // already crash (a crash is already a failure on its own, and re-throwing from `finally`
  // would mask the real error with this one).
  // ADR-0161: checked against selectedScenarios, not the full registry — a deliberate targeted
  // capture of N scenarios is complete once those N produced captures, not every scenario ever
  // registered.
  if (completedAllScenarios) {
    const capturedSlugs = new Set(records.map((r) => r.scenario));
    const missing = selectedScenarios.map((s) => s.slug).filter((slug) => !capturedSlugs.has(slug));
    if (missing.length > 0) {
      throw new Error(
        "Capture coverage incomplete — "+missing.length+" selected scenario(s) produced zero captures: "+missing.join(", ")+
        ". A selected scenario must always produce at least one capture; see manifest.json for what was actually captured.",
      );
    }
  }
}
