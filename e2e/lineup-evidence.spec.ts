import { test, expect } from "@playwright/test";
import { randomFutureMatchDate } from "./helpers/live-match-fixtures";

// Test Acceptance Recovery (2026-12-03, Remediation C) — the canonical seed roster names every
// A1 Blues player `Blues Player${i + 1}` (scripts/seed-test-dataset.ts), so an unanchored
// `new RegExp(evidencePlayerName)` against "Blues Player1" also matches "Blues Player10"/"Blues
// Player11" (any index sharing that numeric prefix) — confirmed directly: a local run against a
// freshly seeded database produced a genuine `strict mode violation: ... resolved to 3 elements`
// for exactly this reason, a reproducible "incorrect locator" defect independent of the originally
// reported timeout flake, caught while verifying this file's other fix. Word-boundary-anchoring
// (`\b`) disambiguates "Player1" from "Player10"/"Player11" — "1" and the following "0" are both
// \w characters, so no boundary exists between them — while still matching inside the row's
// longer accessible name (team name + the evidence caption text), which a full `^...$` anchor
// would break.
function wordBoundaryRegExp(text: string): RegExp {
  const escaped = text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`\\b${escaped}\\b`);
}

// C06-B (Gate C W2 remediation — PR #829) browser-level integration coverage: proves the real
// completed-match positional evidence integration lands in the ACTUAL production Lineup/
// Formation editor (`src/components/matches/match-tactics-panel.tsx` → `PlayerPicker`/
// `PositionFitList`), not just in isolated component tests. Uses the test-agent
// seed-lineup-evidence-match endpoint (see its own doc comment) to create a real history match
// with a genuine, completed `ActualPositionInterval` row for one player at Centre Midfield, and
// a separate, unrelated future match whose own (empty) Lineup the spec actually drives through
// the real UI.
//
// round-mutation.spec.ts documents a cold-start timeout risk for a DIFFERENT heavy multi-write
// test-agent seed endpoint, specific to that endpoint's own measured behavior after the Next.js
// 16 proxy migration -- it is not a blanket rule about every seed endpoint. An earlier version
// of this spec speculatively skipped itself in CI on that basis without ever actually measuring
// this endpoint; that guard is removed so this spec runs for real on every CI acceptance run,
// which is the only way to find out whether the risk actually applies here.

test("the real Lineup editor shows a candidate's real completed-match evidence, and the evidence survives assignment and the selected-player inspector", async ({ page }) => {
  test.setTimeout(120_000);

  // Confirmed live (CI run 45017300372): a near-term fixed-offset date starved round-level
  // selection generation for the history match -- ISO-week-shared generation resolves core/
  // support jointly across every match in that week, and the near-term range is where real
  // seeded dataset matches and other E2E runs' fixtures concentrate (same root cause
  // live-match-fixtures.ts's own randomFutureMatchDate() was built to avoid). Reusing that
  // proven-safe wide/sparse date pool here instead of inventing a second, narrower one.
  const opponentName = `E2E C06-B ${Date.now()}`;
  const startsAt = randomFutureMatchDate().toISOString();

  const seedResponse = await page.request.post("/api/test-agent/seed-lineup-evidence-match", {
    data: { teamName: "A1 Blues", opponentName, startsAt },
    timeout: 90_000,
  });
  if (!seedResponse.ok()) {
    throw new Error(`seed-lineup-evidence-match failed (${seedResponse.status()}): ${await seedResponse.text()}`);
  }
  const { matchId, evidencePlayerName } = (await seedResponse.json()) as {
    matchId: string;
    evidencePlayerName: string;
  };

  await page.goto(`/o/test-club-a/matches/${matchId}`);
  await expect(page.getByRole("heading", { name: "Lineup", level: 2 })).toBeVisible({ timeout: 20_000 });

  // Open the one empty Centre Midfield slot's picker from the "Empty slots" list.
  await page.getByRole("button", { name: /CM.*Midfielder|Midfielder.*CM/i }).click();

  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible({ timeout: 10_000 });

  // The seeded evidence player's candidate row shows real completed-match evidence --
  // "Played here in N matches (M min)" -- not a silent/blended score (ADR-0129 §5). The exact
  // match/minute count is not asserted: this shared Test dataset accumulates each fixture run's
  // own history match rather than resetting it (the same disclosed tradeoff
  // live-match-fixtures.ts's own fixtures already accept), so a prior run's accumulated
  // evidence for the same real player is expected, not a bug.
  const candidateRow = dialog.getByRole("button", { name: wordBoundaryRegExp(evidencePlayerName) });
  // Test Acceptance Recovery (2026-12-03, Remediation C): both of these were the only two
  // assertions in this spec with no explicit timeout (silently falling back to the global
  // 5000ms default), inconsistent with every other real-data-dependent wait in this same test
  // (10_000-20_000ms, immediately above and below). A real acceptance run's first attempt failed
  // here ("element(s) not found", Timeout: 5000ms) and passed on retry — a flaky timeout, not a
  // data or sync defect: the seed endpoint's POST response is awaited before navigation, so the
  // evidence row genuinely exists in the database by the time the dialog opens; the candidate
  // list's own positional-fit evidence computation simply needs more than 5s under real load,
  // exactly like every other wait in this file already budgets for.
  await expect(candidateRow).toBeVisible({ timeout: 10_000 });
  await expect(candidateRow.getByText(/Played here in \d+ matches? \(\d+ min\)/)).toBeVisible({ timeout: 10_000 });
  await test.info().attach("c06b-player-picker-evidence", { body: await page.screenshot(), contentType: "image/png" });

  // Assign the evidence player — the coach's manual choice remains authoritative; evidence never
  // auto-assigns or blocks this click.
  await candidateRow.click();
  await expect(dialog).toBeHidden({ timeout: 10_000 });

  // The pitch now shows the real assignment. Click the shirt token to open the selected-player
  // inspector and confirm the same real evidence appears there too, as a role-chip caption
  // (never changing the declared-fit tier grouping itself — ADR-0129 §5).
  const shirtToken = page.getByRole("button", { name: new RegExp(`${evidencePlayerName.split(" ")[0]}.*—.*CM`) });
  await expect(shirtToken).toBeVisible({ timeout: 10_000 });
  await shirtToken.click();

  // Scoped to the role chip's own aria-label ("CM — N matches, M min"), not plain "CM" text --
  // confirmed live (CI run 45020847874) that the inspector also shows a plain "CM" role label
  // elsewhere (PlayerContextHeader, when the real seeded player's own declared primaryPosition
  // happens to be CM) with no evidence caption at all, which an unscoped text match can pick
  // instead of the actual role chip.
  const inspector = page.getByLabel("Inspector");
  await expect(inspector.getByText("Positional fit", { exact: true })).toBeVisible({ timeout: 10_000 });
  const cmChip = inspector.getByLabel(/^CM — /);
  await expect(cmChip).toBeVisible({ timeout: 10_000 });
  await expect(cmChip).toHaveAttribute("aria-label", /^CM — \d+ matches?, \d+ min$/);
  await test.info().attach("c06b-selected-player-inspector-evidence", { body: await page.screenshot(), contentType: "image/png" });

  // Reload to prove the exact tactical-position assignment persisted, not just the in-memory UI
  // state (brief's "exact tactical-position persistence"/"assignment changes and reloads").
  await page.reload();
  await expect(page.getByRole("button", { name: new RegExp(`${evidencePlayerName.split(" ")[0]}.*—.*CM`) })).toBeVisible({ timeout: 20_000 });
});
