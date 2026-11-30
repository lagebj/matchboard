# Gate E W3 — Interaction and State Audit (E03, E07)

## E03 — local tab navigation

Unlike E01/E02 (which needed a client `"use client"` fixture mount with `useRouter()`/
`useSearchParams()` to reproduce production's season/round comboboxes and match-selection panel),
E03's four tabs are reused via the real, unmodified `TabRail` component rendering plain `<Link
href="?tab=...">` elements — exactly how production's own `/season/page.tsx` already renders its
tab rail. Both candidate pages (`sparse/page.tsx`, `rich/page.tsx`) are plain async Server
Components reading `searchParams: Promise<{ tab?: string }>`, resolving the active tab through the
real `resolveSeasonReviewTab()` — no client-side state, no router mocking required for either the
component tests or the e2e suite.

- **Direct URL load**: `?tab=development` resolves the Development tab with no click, verified by
  both a component test (`rich/__tests__/page.test.tsx`) and an e2e test.
- **Browser Back**: clicking Teams then Development, then pressing Back, restores the
  `?tab=teams` URL and its content (e2e test) — a real Next.js full navigation per click (no
  client router involved), so Back behaves exactly as any other `<Link>`-based navigation would.
- **Unknown/missing tab**: falls back to Overview via the real `resolveSeasonReviewTab()`'s own
  fallback — not reimplemented, exercised implicitly by every test that omits `tab`.
- **Context preservation**: the league season is fixed per-route (sparse/rich are separate
  routes, not a selector), so there is no season-selection state to preserve across tab changes in
  this wave's candidates — a deliberate simplification disclosed in `WAVE_SCOPE.md` (no
  season-selector interaction is part of either register row's own acceptance question).
- **No Server Action, no AI call**: neither candidate route renders any mutation control or
  AI-sourced content requiring a provider call (the real `SeasonReviewOverview`/`SeasonReviewTeams`/
  `SeasonReviewDevelopment` are pure, prop-driven; the one AI-labelled section rendered in the rich
  Development tab — `developmentCycleReviews`/`unresolvedNextFocus` — is static fixture text, not
  a live call).

## E07 — no interactivity at all

Both E07 candidates (`two-windows/page.tsx`, `insufficient/page.tsx`) are plain, argument-less
Server Components — no query params, no tabs, no links beyond the "← E07" back link and the
AppearanceControl's own theme radios. This matches the register row's own required states
("at least two time windows versus insufficient sample") exactly: each state is its own static
route, not a toggle within one page. An e2e test explicitly asserts no `next-action` POST request
occurs when loading either route, confirming no Server Action or AI provider call is made or
required.

## Accessibility

- `AppearanceControl`'s theme radios (`role="radiogroup"`/`role="radio"`) are reused unmodified
  from production chrome (every other Gate E candidate uses the same control).
- `TabRail`'s real `aria-current="page"` marking on the active tab link is exercised by the direct
  URL-load e2e test.
- `PeriodBars`/`DistributionBar`/`DeltaMetric` each carry their own real visually-hidden text
  equivalent (`sr-only` span) per ADR-0124/0125's own accessibility requirement — reused
  unmodified, not re-implemented by either directional wrapper component.
- No new interactive control (button, input, combobox) is introduced by this wave at all — both
  directional panels (`SeasonReviewComparatorPanel`, `SeasonalWindowBreakdown`) are read-only
  `<section>`s, so there is no new focus-management or keyboard-operability surface to audit
  beyond what `TabRail`/`Link` already provide.

## What this wave does not prove

- No cross-route journey (League → Season Review → back) is exercised — XR-V02 is not part of
  either register row's acceptance criteria for this wave (`WAVE_SCOPE.md`).
- No concurrent/stale-state conflict exists to test, since nothing in either candidate mutates
  state.
