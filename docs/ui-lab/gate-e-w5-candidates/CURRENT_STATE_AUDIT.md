# Gate E W5 — Current-State Audit (E05)

Audit of what production already does, performed before any candidate file was written, per the
mission brief's required order. Every claim below is sourced from reading the named file directly
in this session.

## A. Shared identity

What must remain consistent across Focus/Movement/History in production today
(`src/components/team/team-detail.tsx:1106-1216`):

- **Team identity**: `TeamShield` (team name-derived) + `TouchlinePageHeader title={data.teamName}`
  (`team-detail.tsx:1117-1120`).
- **Squad configuration line**: "Target N · Min N · Max N · Min core N · Support priority rank..."
  — a single text line inside `TouchlinePageHeader`'s `context` prop (`team-detail.tsx:1121-1123`).
  This is configuration data, not task-relevant to any of Focus/Movement/History.
- **Group identity + navigation**: group name link to `/groups/{slug}` inside the same `context`
  node (`team-detail.tsx:1124-1126`), plus a separate "Back to group" button in `actions`
  (`team-detail.tsx:1147-1149`) — the group is named/linked **twice** in the header region.
- **Selected League Season**: `TeamPeriodSelector` (`team-detail.tsx:1203-1207`), rendered only
  when `selectedPeriodId && periodOptions.length > 0`.
- **Prev/next/all-teams navigation**: four more buttons in the same `actions` row
  (`team-detail.tsx:1137-1152`): Auto-select teams, Squad settings, Previous team, Next team, Back
  to group, All teams — six action buttons total, all equal visual weight, none distinguished as
  primary vs. administrative.

None of these facts are tab-specific; all are legitimately "identity" and must survive tab
switches unchanged. The `selectedPeriodId` is additionally load-bearing for Record, Season
Patterns, and Patterns-tab consistency (ADR-0156 §07 §2) — it must never silently change when the
coach switches between Focus/Movement/History.

## B. Tab-specific task ownership (verified against actual components)

### Focus — `TeamFocusPanel` (`src/components/team/team-focus-panel.tsx`)

- Owns: active focuses first (`activeFocuses = focuses.filter(f => f.status === "ACTIVE")`,
  line 134), past focuses behind a native `<details>` disclosure (`pastFocuses`, lines 135,
  289-323) labelled "Past focus (N)".
- Lifecycle actions wired directly to Server Actions: `createTeamFocusAction`,
  `updateTeamFocusAction`, `completeTeamFocusAction`, `closeTeamFocusAction`,
  `reopenTeamFocusAction`, `getTeamFocusesForTeamAction` (imports at lines 9-15, calls at
  82-132). These are real mutations against the live `TeamFocus` model, re-fetched via
  `refresh()` after every mutation (lines 67-80).
- A production team can have at most 3 active focuses (`MAX_ACTIVE_PER_TEAM = 3`,
  `src/lib/coaching/team-focus.ts:42`) — not enforced by the panel itself, but a real server-side
  constraint the candidate's fixture should respect for truthfulness.
- Already correctly separates active from past; already shows start date, and completed/closed
  date in past entries (lines 303-307). The brief's "avoid a large empty header followed by
  several visually identical cards" concern is about the *Team Detail* identity header above this
  panel, not a defect inside `TeamFocusPanel` itself.

### Movement (recorded) — `MovementTab` (`team-detail.tsx:659-720`)

- Owns: a flat list of `MovementEntry` rows (`movementHistory`), each rendering player name,
  `formatRoleLabel(entry.role)` as a `StatusPill`, an optional "Draft" pill when `isDraft`,
  `MovementArrow` (compact — role text label is suppressed in compact mode, see §D), an optional
  `entry.reason` line, and a round-label link.
- **No explicit incoming/outgoing field exists on `MovementEntry`** — direction is only
  recoverable by a reader comparing `fromTeamName`/`toTeamName` against the current team's own
  name, which the component never does explicitly. This is the real gap the brief's §9 "Critical
  distinction" section is pointing at.
- Sourced from `db.movementLedger.findMany({ where: { OR: [{fromTeamId: team.id},
  {toTeamId: team.id}] } }, take: 30, orderBy: createdAt desc)`
  (`src/app/(app)/o/[orgSlug]/teams/[teamId]/page.tsx:240-254`) — not season-scoped either (same
  class of gap as `finalizedRounds`, not separately filed since the brief's §10 scope-rule concern
  is specific to History).

### Possible movement (not History's concern, but adjacent) — `MovementCandidatesTab`
(`team-detail.tsx:845-1104`)

- A genuinely distinct responsibility: `MovementCandidateEntry[]` (status `ACTIVE`/`PAUSED`,
  `rationaleCategory`, `reviewBy`, `movementCountInPeriod`) — these are *candidates for future
  movement*, never a record of movement that happened. Real mutations:
  `createMovementCandidateAction` (a `<form action={...}>`, not a button+handler),
  `toggleMovementCandidateStatusAction`, `deleteMovementCandidateAction`
  (`team-detail.tsx:29-33, 876-888`).
- Confirms the brief's §9 "Critical distinction" is real and already structurally honoured in
  production — Movement and Possible movement are already two separate tabs with two separate
  data shapes and two separate mutation sets. E05 must preserve, not merge, this split.

### History — `HistoryTab` (`team-detail.tsx:722-757`)

- Owns: `finalizedRounds: HistoryRound[]`, each with `coreCount`, `supportSentCount`,
  `supportReceivedCount`, `squadRepairReceivedCount`, `developmentReceivedCount`, rendered as a
  flat list of links to `/rounds/{id}`, newest-first (`orderBy: createdAt desc`,
  `page.tsx:267`).
- **Not League-Season-scoped** — see `SOURCE_RECONCILIATION.md` §7. Capped at the 20 most recent
  finalized rounds for the team, full stop.
- Links to real production `/rounds/{id}` routes — the brief explicitly forbids a UI Lab candidate
  from linking a synthetic fixture id into that real route (§10 "Detail on demand"), so the
  candidate needs its own local round-detail disclosure instead of reusing this href pattern.

## C. Administrative capability inventory (narrative — see `ADMIN_CAPABILITY_PRESERVATION.md` for
the full table)

Every mutation entry point reachable from `team-detail.tsx` or its child tabs, with exact
file:function:

| Capability | File : export |
|---|---|
| Core player add/remove | `team-detail.tsx` `SquadTab` → `src/app/(app)/players/actions.ts` `updatePlayerCoreTeamAction` |
| Round pin in/out/unpin | `team-detail.tsx` `PinControl` → `src/app/(app)/teams/player-lock-actions.ts` `pinPlayerAction`/`unpinPlayerAction` |
| Recommended lineup / formation | `src/components/team/best-lineup-tab.tsx` `BestLineupTab` (own mutation surface, not audited line-by-line here — out of E05's three target states, brief §12 "Other existing tabs" governs its treatment) |
| Movement candidate create | `team-detail.tsx` `MovementCandidatesTab` form → `src/app/(app)/teams/movement-candidate-actions.ts` `createMovementCandidateAction` |
| Movement candidate pause/reactivate | same file, `toggleMovementCandidateStatusAction` |
| Movement candidate delete | same file, `deleteMovementCandidateAction` |
| Rotation path create | `team-detail.tsx` `RulesTab` → `src/components/rules/rotation-path-create-form.tsx` `RotationPathCreateForm` |
| Rotation path management (per-path) | `src/components/rules/rotation-path-card.tsx` `RotationPathCard` |
| Focus create/edit | `team-focus-panel.tsx` → `createTeamFocusAction`/`updateTeamFocusAction` |
| Focus complete/close/reopen | `team-focus-panel.tsx` → `completeTeamFocusAction`/`closeTeamFocusAction`/`reopenTeamFocusAction` |
| Squad settings navigation | `team-detail.tsx:1134-1136`, link to `/teams/{id}/configuration` |
| Auto-select teams navigation | `team-detail.tsx:1131-1133`, link to `/groups/{slug}?tab=composition` |
| Global rules navigation | `RulesTab` (`team-detail.tsx:816-820`), link to `/rules` |

All Server Actions above are real, live mutation entry points — none are UI-Lab-safe to invoke
with synthetic fixture ids (brief §15 "Avoid false functionality").

## D. Repetition and density findings (concrete, with citations)

1. **Group identity appears twice** in the header actions/context region: once as a link inside
   `TouchlinePageHeader`'s `context` (`team-detail.tsx:1124-1126`, "{data.groupName}") and again
   as a separate "Back to group" button (`team-detail.tsx:1147-1149`). Two controls for the same
   destination, different labels.
2. **Six equal-weight action buttons** in one row (`team-detail.tsx:1130-1152`): Auto-select
   teams, Squad settings, Previous team, Next team, Back to group, All teams — no visual
   distinction between "primary task" (none, really — these are all navigation/admin) and
   "secondary/admin" actions, contradicting XR-S02's reject case ("equally weighted nested
   widgets").
3. **Seven `MetricTile`/`IssueMarker` cards rendered unconditionally above the tab rail**
   (`team-detail.tsx:1159-1201`): Record, Round, Status, Core, Sent, Received, (conditionally)
   Signals. Of these, only **Round/Status** are meaningfully relevant to a coach who just clicked
   "Current Round" — the other five (Record, Core, Sent, Received, Signals) describe the *current
   round's* planning state or the *season's* result record, neither of which is Focus, Movement,
   or History. A coach who clicks "Focus" sees all seven before reaching a single focus statement;
   a coach who clicks "History" sees the exact same seven cards, including "Round: {current round
   label}" and "Status: Draft", immediately above a list of *finalized, non-current* rounds — this
   is the literal failure mode the brief's §10 "Do not present historical rounds as current tasks"
   warns about, caused by the shared header, not by `HistoryTab` itself.
4. **Season Patterns summary renders identically above every tab** (`team-detail.tsx:1209`,
   unconditional once `patterns.length > 0`) — a 3-card grid that is exactly as relevant (or
   irrelevant) to Focus as to Movement as to History, repeated in full regardless of selected task.
   See `SOURCE_RECONCILIATION.md` §5 for the governing ADR-0156 constraint and this wave's
   directional resolution.
5. **No card title/description is literally duplicated word-for-word**, but `MetricTile`'s own
   `label` props ("Round", "Status", "Core", "Sent", "Received") are generic enough that they read
   as a dashboard strip rather than task-specific information — exactly XR-S02's reject case ("the
   same card-grid skeleton copied to different contexts").
6. **Vertical distance to task content**: on History specifically, a coach scrolls past the full
   identity block, the 6-button action row, the 7-card metric strip, the period selector, and the
   3-card pattern summary before reaching the first finalized round — five distinct repeated
   regions, none of which describe history.

## Data contracts (for fixture design — avoid re-reading production files)

**`TeamFocus`** (`src/lib/coaching/team-focus.ts:28-39`, trimmed to the client-facing shape used by
`TeamFocusPanel`, `team-detail.tsx:198-207`):
```ts
{
  id: string;
  statement: string;          // max 300 chars
  context: string | null;     // max 1000 chars
  status: "ACTIVE" | "COMPLETED" | "CLOSED";
  startedAt: string;          // ISO
  completedAt: string | null; // ISO
  closedAt: string | null;    // ISO
  linkedIntentId: string | null;
}
```
`MAX_ACTIVE_PER_TEAM = 3` (`team-focus.ts:42`).

**Recorded Movement entry** (`team-detail.tsx:58-69`, `MovementEntry`):
```ts
{
  id: string;
  playerName: string;
  playerId: string;
  role: string;            // "CORE" | "SUPPORT" | "DEVELOPMENT" | "BACKFILL" | "CONFIDENCE_REBUILD"
                            // | "CORE_MATCH_DROP" | "REDUCED_MATCH_LOAD_DROP" | "MANUAL_OVERRIDE"
                            // — formatRoleLabel() at team-detail.tsx:234-255
  fromTeamName: string;
  toTeamName: string;
  roundLabel: string;
  matchRoundId: string;
  reason: string | null;
  isDraft: boolean;
}
```
No `direction` field exists; a consumer must derive incoming/outgoing by comparing
`fromTeamName`/`toTeamName` against the selected team's own name (§B above — this is the gap E05's
Movement candidate must close with an explicit text label, per brief §9).

**`HistoryRound`** (`team-detail.tsx:71-79`):
```ts
{
  matchRoundId: string;
  roundLabel: string;
  coreCount: number;
  supportSentCount: number;
  supportReceivedCount: number;
  squadRepairReceivedCount: number;
  developmentReceivedCount: number;
}
```
Not League-Season-scoped in production (§7 of `SOURCE_RECONCILIATION.md`).

**`MovementArrow`** contract (`src/components/ui/movement-arrow.tsx`):
`{ fromTeam: string; toTeam: string; role?: string | null; week?: string | null; compact?: boolean;
className?: string }`. Already renders a text role label **but only when `compact` is false**
(`movement-arrow.tsx:40-44`) — production's own `MovementTab` always passes `compact` (line
702 in `team-detail.tsx`), which is exactly why direction/role currently has no text-equivalent in
the one place it's used today. E05's Movement candidate should use `compact={false}` (or add its
own adjacent text label) to satisfy the brief's "available as text" requirement without inventing
a new component.
