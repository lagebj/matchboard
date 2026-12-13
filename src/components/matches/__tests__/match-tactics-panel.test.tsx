import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent, within } from "@testing-library/react";
import { MatchTacticsPanel } from "../match-tactics-panel";
import * as lineupActions from "@/app/(app)/matches/lineup-actions";
import * as suggestActions from "@/app/(app)/matches/suggest-actions";
import * as teamConfigurationActions from "@/domain/team-configuration/actions";
import * as matchInsightsActions from "@/app/(app)/matches/match-insights-actions";

// Regression coverage: AbsenceControl (production consistency pass item #3, wired into the
// Round Board via `AbsenceControl` since #362) was never re-mounted onto the Squad list after
// PR #617 replaced the old monolithic match-detail.tsx with the lifecycle-aware surfaces —
// leaving no way to mark an already-planned player absent from Match Details. This covers the
// fix: the Squad row for a real Player (planned/helper/match-day-addition, not a Guest) exposes
// the same mark/clear-absence control, and picking a reason calls the existing server action and
// refreshes so `selections` (a server-provided prop) picks up the new state.

const routerRefresh = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: routerRefresh, push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  // ADR-0157 C8: MatchTacticsPanel reads usePathname() for the formation-library drawer's
  // `returnTo` round-trip.
  usePathname: () => "/o/test-org/matches/m1",
}));

const { markMatchAbsenceActionMock, clearMatchAbsenceActionMock } = vi.hoisted(() => ({
  markMatchAbsenceActionMock: vi.fn(async () => ({ success: true })),
  clearMatchAbsenceActionMock: vi.fn(async () => ({ success: true })),
}));
vi.mock("@/app/(app)/matches/absence-actions", () => ({
  markMatchAbsenceAction: markMatchAbsenceActionMock,
  clearMatchAbsenceAction: clearMatchAbsenceActionMock,
}));

const lineup = {
  id: "lineup-1",
  status: "DRAFT",
  formationId: "formation-1",
  formationSnapshot: null,
  benchPlayerIds: [],
  notes: null,
  formation: {
    id: "formation-1",
    name: "4-3-3",
    gameFormat: "SEVEN_A_SIDE",
    slots: [
      { id: "slot-1", gridX: 2, gridY: 1, label: "Striker", shortLabel: "ST", roleType: "FORWARD", acceptedPositionIds: ["ST"], sortOrder: 1 },
    ],
  },
  assignments: [
    { id: "assignment-1", slotId: "slot-1", playerId: null as string | null, locked: false, source: "MANUAL" },
  ],
};

const getMatchLineupMock = vi.fn(async (_matchId: string, _teamId: string) => lineup);
vi.mock("@/app/(app)/matches/lineup-actions", () => ({
  getMatchLineup: (matchId: string, teamId: string) => getMatchLineupMock(matchId, teamId),
  createMatchLineup: vi.fn(),
  assignPlayerToSlot: vi.fn(),
  removePlayerFromSlot: vi.fn(),
  toggleSlotLock: vi.fn(),
  changeMatchLineupFormation: vi.fn(),
}));

vi.mock("@/app/(app)/matches/suggest-actions", () => ({
  getSuggestFormationData: vi.fn(async () => ({ formations: [], suggestion: null })),
  suggestLineupForMatch: vi.fn(),
  applySuggestedLineup: vi.fn(),
  clearSuggestedAssignments: vi.fn(),
  fillEmptySlots: vi.fn(),
}));

vi.mock("@/domain/team-configuration/actions", () => ({
  fetchTeamConfiguration: vi.fn(async () => null),
}));

vi.mock("@/app/(app)/matches/match-insights-actions", () => ({
  getMatchInsightsAction: vi.fn(async () => ({ success: false })),
}));

vi.mock("@/app/(app)/matches/integrated-match-plan-actions", () => ({
  generateIntegratedMatchPlanAction: vi.fn(),
}));

vi.mock("@/app/(app)/o/[orgSlug]/teams/[teamId]/best-lineup-actions/actions", () => ({
  copyBestLineupToMatchAction: vi.fn(),
}));

// AddPlayerDialog (statically imported by MatchTacticsPanel, though only mounted once "Add
// player" is clicked) imports these "use server" modules at module scope, which otherwise pull
// in next-auth/next/server transitively and break under jsdom — same reasoning as
// `before-match-overview.test.tsx`'s mocks for its own always-imported dependencies.
vi.mock("@/app/(app)/matches/match-helper-actions", () => ({
  addLeagueMatchHelperAction: vi.fn(),
  getLeagueMatchHelperCandidatesAction: vi.fn(),
}));
vi.mock("@/app/(app)/matches/league-match-guest-actions", () => ({
  addLeagueMatchGuestAction: vi.fn(),
  getLeagueMatchGuestCandidatesAction: vi.fn(),
  createAndAddMatchGuestAction: vi.fn(),
}));

function baseSelections() {
  return [
    { playerId: "p1", playerName: "Emil Berg", role: "CORE", primaryPosition: "CM", secondaryPosition: null, coreTeamName: "Hvit", absenceReason: null as string | null, source: "planned" as const },
    { playerId: "g1", playerName: "Guest Player", role: "GUEST", primaryPosition: "GUEST", secondaryPosition: null, coreTeamName: "Guest", absenceReason: null as string | null, source: "guest" as const },
  ];
}

describe("MatchTacticsPanel — Squad row absence control", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getMatchLineupMock.mockImplementation(async () => lineup);
  });

  it("lets a coach mark a planned player absent for this match from the Squad list", async () => {
    render(
      <MatchTacticsPanel
        matchId="m1"
        teamId="t1"
        teamName="Hvit"
        gameFormat="SEVEN_A_SIDE"
        planningEditable={true}
        selections={baseSelections()}
      />,
    );

    await waitFor(() => expect(screen.getByText("Emil Berg")).toBeInTheDocument());

    // Two players -> two comboboxes rendered by react-select-less native <select>s: one absence
    // control per real Player row. The Guest row gets no absence control (not a valid
    // MatchReportAbsence target — ADR-0151 §9).
    const absenceSelects = screen.getAllByTitle(/Mark absent for this match/i);
    expect(absenceSelects).toHaveLength(1);

    fireEvent.change(absenceSelects[0], { target: { value: "SICK" } });

    await waitFor(() => expect(markMatchAbsenceActionMock).toHaveBeenCalledWith("m1", "p1", "SICK"));
    // The panel refetches the lineup and refreshes the server-provided `selections` prop so the
    // new absence state is reflected, since MatchTacticsPanel doesn't own that data itself.
    await waitFor(() => expect(getMatchLineupMock).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(routerRefresh).toHaveBeenCalled());
  });

  it("shows a read-only absence label instead of a select once planning has closed", async () => {
    render(
      <MatchTacticsPanel
        matchId="m1"
        teamId="t1"
        teamName="Hvit"
        gameFormat="SEVEN_A_SIDE"
        planningEditable={false}
        selections={[
          { playerId: "p1", playerName: "Emil Berg", role: "CORE", primaryPosition: "CM", secondaryPosition: null, coreTeamName: "Hvit", absenceReason: "SICK", source: "planned" },
        ]}
      />,
    );

    await waitFor(() => expect(screen.getByText("Emil Berg")).toBeInTheDocument());
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.getByText("Sick")).toBeInTheDocument();
  });
});

// C06-B (Gate C W2 remediation — PR #829): real completed-match positional evidence
// (`getPlayersActualPositionHistory()`, ADR-0096's `ActualPositionInterval`) integrated into the
// actual production Lineup editor — the selected-player inspector's `PositionFitList` role chips
// and the `PlayerPicker`'s candidate rows. Purely additive; `positionUsageByPlayerId` defaults to
// `{}` so every pre-existing caller/test above (none of which supply it) renders unaffected.

const lineupWithTwoSlots = {
  id: "lineup-1",
  status: "DRAFT",
  formationId: "formation-1",
  formationSnapshot: null,
  benchPlayerIds: [],
  notes: null,
  formation: {
    id: "formation-1",
    name: "4-3-3",
    gameFormat: "SEVEN_A_SIDE",
    slots: [
      { id: "slot-1", gridX: 2, gridY: 1, label: "Striker", shortLabel: "ST", roleType: "FORWARD", acceptedPositionIds: ["ST"], sortOrder: 1 },
      { id: "slot-2", gridX: 2, gridY: 2, label: "Centre Midfield", shortLabel: "CM", roleType: "MIDFIELDER", acceptedPositionIds: ["CM"], sortOrder: 2 },
    ],
  },
  assignments: [
    { id: "assignment-1", slotId: "slot-1", playerId: "p1", locked: false, source: "MANUAL" },
    { id: "assignment-2", slotId: "slot-2", playerId: null, locked: false, source: "MANUAL" },
  ],
};

function evidenceSelections() {
  return [
    { playerId: "p1", playerName: "Emil Berg", role: "CORE", primaryPosition: "CM", secondaryPosition: null, coreTeamName: "Hvit", absenceReason: null as string | null, source: "planned" as const },
    { playerId: "p2", playerName: "Nora Dahl", role: "CORE", primaryPosition: "CB", secondaryPosition: null, coreTeamName: "Hvit", absenceReason: null as string | null, source: "planned" as const },
  ];
}

const evidenceUsage = {
  p2: [
    { matchKey: "m1", source: "LEAGUE_MATCH" as const, playedAt: new Date("2026-01-01"), minutesByPosition: { CM: 60 }, startedAtKickoff: true },
  ],
};

describe("MatchTacticsPanel — real completed-match evidence (C06-B)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getMatchLineupMock.mockImplementation(async () => lineupWithTwoSlots);
  });

  it("shows a caption with real completed-match evidence on the selected player's position-fit role chip", async () => {
    render(
      <MatchTacticsPanel
        matchId="m1"
        teamId="t1"
        teamName="Hvit"
        gameFormat="SEVEN_A_SIDE"
        planningEditable={true}
        selections={evidenceSelections()}
        positionUsageByPlayerId={{
          p1: [{ matchKey: "m1", source: "LEAGUE_MATCH", playedAt: new Date("2026-01-01"), minutesByPosition: { CM: 60 }, startedAtKickoff: true }],
        }}
      />,
    );

    const token = await screen.findByRole("button", { name: /Emil B\. — ST/i });
    fireEvent.click(token);

    await waitFor(() => expect(screen.getByText("Positional fit")).toBeInTheDocument());
    const cmChips = screen.getAllByText("CM").filter((el) => el.hasAttribute("title"));
    expect(cmChips.length).toBeGreaterThan(0);
    expect(cmChips[0]).toHaveAttribute("title", "1 match, 60 min");
  });

  it("renders the selected player's position-fit role chips with no evidence caption when positionUsageByPlayerId is not supplied", async () => {
    render(
      <MatchTacticsPanel
        matchId="m1"
        teamId="t1"
        teamName="Hvit"
        gameFormat="SEVEN_A_SIDE"
        planningEditable={true}
        selections={evidenceSelections()}
      />,
    );

    const token = await screen.findByRole("button", { name: /Emil B\. — ST/i });
    fireEvent.click(token);

    await waitFor(() => expect(screen.getByText("Positional fit")).toBeInTheDocument());
    const cmChips = screen.getAllByText("CM");
    for (const chip of cmChips) {
      expect(chip).not.toHaveAttribute("title");
    }
  });

  it("shows real completed-match evidence on a PlayerPicker candidate row for an empty slot", async () => {
    render(
      <MatchTacticsPanel
        matchId="m1"
        teamId="t1"
        teamName="Hvit"
        gameFormat="SEVEN_A_SIDE"
        planningEditable={true}
        selections={evidenceSelections()}
        positionUsageByPlayerId={evidenceUsage}
      />,
    );

    const emptySlotButton = await screen.findByRole("button", { name: /CM.*Midfielder|Midfielder.*CM/i });
    fireEvent.click(emptySlotButton);

    const dialog = await screen.findByRole("dialog");
    await waitFor(() => expect(within(dialog).getByText("Nora Dahl")).toBeInTheDocument());
    expect(within(dialog).getByText("Played here in 1 match (60 min)")).toBeInTheDocument();
  });
});

// Gate G G2 (MatchTacticsPanel injection seam): with no `injection` prop — every real production
// call site — the panel must still read and mutate through the real Server Action modules (mocked
// here at the module boundary), refresh exactly as before, and surface their errors. The injected
// path has its own suite (`match-tactics-panel-injected.test.tsx`).
describe("MatchTacticsPanel — production mode (no injection) after the G2 seam", () => {
  function productionSelections() {
    return [
      { playerId: "p1", playerName: "Emil Berg", role: "CORE", primaryPosition: "CM", secondaryPosition: null, coreTeamName: "Hvit", absenceReason: null as string | null, source: "planned" as const },
      { playerId: "p3", playerName: "Ida Moe", role: "CORE", primaryPosition: "CM", secondaryPosition: null, coreTeamName: "Hvit", absenceReason: null as string | null, source: "planned" as const },
    ];
  }

  function renderProductionPanel() {
    return render(
      <MatchTacticsPanel
        matchId="m1"
        teamId="t1"
        teamName="Hvit"
        gameFormat="SEVEN_A_SIDE"
        planningEditable={true}
        selections={productionSelections()}
      />,
    );
  }

  beforeEach(() => {
    vi.clearAllMocks();
    getMatchLineupMock.mockImplementation(async () => lineupWithTwoSlots);
  });

  it("loads formation data, lineup, kit colour and Match Insights through the production Server Actions", async () => {
    renderProductionPanel();

    await screen.findByRole("button", { name: /Emil B\. — ST/i });
    expect(suggestActions.getSuggestFormationData).toHaveBeenCalledWith("m1");
    expect(getMatchLineupMock).toHaveBeenCalledWith("m1", "t1");
    expect(teamConfigurationActions.fetchTeamConfiguration).toHaveBeenCalledWith("t1");
    expect(matchInsightsActions.getMatchInsightsAction).toHaveBeenCalledWith("m1");
  });

  it("assigns a player through the production assignPlayerToSlot action, then re-reads the lineup and Match Insights", async () => {
    renderProductionPanel();

    fireEvent.click(await screen.findByRole("button", { name: /Empty slot: CM/i }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: /Ida Moe/ }));

    await waitFor(() => expect(lineupActions.assignPlayerToSlot).toHaveBeenCalledWith("assignment-2", "p3"));
    await waitFor(() => expect(getMatchLineupMock).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(matchInsightsActions.getMatchInsightsAction).toHaveBeenCalledTimes(2));
  });

  it("shows a production mutation failure and keeps the current lineup on screen", async () => {
    vi.mocked(lineupActions.assignPlayerToSlot).mockRejectedValueOnce(new Error("Planning is closed for this match."));
    renderProductionPanel();

    fireEvent.click(await screen.findByRole("button", { name: /Empty slot: CM/i }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: /Ida Moe/ }));

    await screen.findByText("Planning is closed for this match.");
    expect(screen.getByRole("button", { name: /Emil B\. — ST/i })).toBeInTheDocument();
    // No refresh after a failed mutation.
    expect(getMatchLineupMock).toHaveBeenCalledTimes(1);
  });

  it("shows a failed initial load with Retry (not an indefinite loading message), and Retry re-runs the production load", async () => {
    vi.mocked(suggestActions.getSuggestFormationData).mockRejectedValueOnce(new Error("Match not found"));
    renderProductionPanel();

    await screen.findByText("Match not found");
    expect(screen.queryByText(/Loading formation data/)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    await screen.findByRole("button", { name: /Emil B\. — ST/i });
    expect(suggestActions.getSuggestFormationData).toHaveBeenCalledTimes(2);
  });
});
