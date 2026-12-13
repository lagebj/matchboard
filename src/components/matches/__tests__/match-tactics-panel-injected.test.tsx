import { Component, useState, type ReactNode } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent, within } from "@testing-library/react";
import { MatchTacticsPanel } from "../match-tactics-panel";
import {
  assertMatchTacticsInjection,
  type MatchTacticsFormationOption,
  type MatchTacticsInitialData,
  type MatchTacticsInjection,
  type MatchTacticsLineup,
} from "../match-tactics-panel-injection";
import type { MatchInsightsViewModel } from "@/lib/matches/match-insights/get-match-insights";
import type { LibraryFormation } from "../formation-library-drawer";
import type { PlannedAbsenceReason } from "@/generated/prisma/client";

/**
 * Gate G G2 — `MatchTacticsPanel` injected mode.
 *
 * Every production entry point the panel (or its nested AbsenceControl / AddPlayerDialog /
 * FormationLibraryDrawer) can reach is replaced below by a spy that records the call AND throws.
 * Each test ends by asserting that spy was never called and that the route was never refreshed —
 * a rendered label alone is not treated as proof of isolation.
 */

const { productionCalls, forbidden, routerRefresh } = vi.hoisted(() => {
  const productionCalls = vi.fn();
  const forbidden = (name: string) =>
    (...args: unknown[]) => {
      productionCalls(name, ...args);
      throw new Error(`Production entry point ${name} must not run in injected mode`);
    };
  return { productionCalls, forbidden, routerRefresh: vi.fn() };
});

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: routerRefresh, push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/dev/ui-lab/fixture",
}));
vi.mock("@/app/(app)/matches/lineup-actions", () => ({
  getMatchLineup: forbidden("getMatchLineup"),
  createMatchLineup: forbidden("createMatchLineup"),
  assignPlayerToSlot: forbidden("assignPlayerToSlot"),
  removePlayerFromSlot: forbidden("removePlayerFromSlot"),
  toggleSlotLock: forbidden("toggleSlotLock"),
  changeMatchLineupFormation: forbidden("changeMatchLineupFormation"),
}));
vi.mock("@/app/(app)/matches/suggest-actions", () => ({
  getSuggestFormationData: forbidden("getSuggestFormationData"),
  suggestLineupForMatch: forbidden("suggestLineupForMatch"),
  applySuggestedLineup: forbidden("applySuggestedLineup"),
  clearSuggestedAssignments: forbidden("clearSuggestedAssignments"),
  fillEmptySlots: forbidden("fillEmptySlots"),
}));
vi.mock("@/domain/team-configuration/actions", () => ({
  fetchTeamConfiguration: forbidden("fetchTeamConfiguration"),
}));
vi.mock("@/app/(app)/matches/match-insights-actions", () => ({
  getMatchInsightsAction: forbidden("getMatchInsightsAction"),
}));
vi.mock("@/app/(app)/matches/integrated-match-plan-actions", () => ({
  generateIntegratedMatchPlanAction: forbidden("generateIntegratedMatchPlanAction"),
}));
vi.mock("@/app/(app)/o/[orgSlug]/teams/[teamId]/best-lineup-actions/actions", () => ({
  copyBestLineupToMatchAction: forbidden("copyBestLineupToMatchAction"),
}));
vi.mock("@/app/(app)/matches/absence-actions", () => ({
  markMatchAbsenceAction: forbidden("markMatchAbsenceAction"),
  clearMatchAbsenceAction: forbidden("clearMatchAbsenceAction"),
}));
vi.mock("@/app/(app)/matches/match-helper-actions", () => ({
  addLeagueMatchHelperAction: forbidden("addLeagueMatchHelperAction"),
  getLeagueMatchHelperCandidatesAction: forbidden("getLeagueMatchHelperCandidatesAction"),
}));
vi.mock("@/app/(app)/matches/league-match-guest-actions", () => ({
  addLeagueMatchGuestAction: forbidden("addLeagueMatchGuestAction"),
  getLeagueMatchGuestCandidatesAction: forbidden("getLeagueMatchGuestCandidatesAction"),
  createAndAddMatchGuestAction: forbidden("createAndAddMatchGuestAction"),
}));
vi.mock("@/app/(app)/rules/formation-actions", () => ({
  getFormationsForFormat: forbidden("getFormationsForFormat"),
  duplicateFormation: forbidden("duplicateFormation"),
  archiveFormation: forbidden("archiveFormation"),
}));

// --- Fixtures (stable ids, real shapes, mirroring the real "GK + 2-1-1" 5v5 system formation) ----

const MATCH_ID = "fixture-match-1";
const TEAM_ID = "fixture-team-1";

const FORMATION_211: MatchTacticsFormationOption = {
  id: "fixture-formation-211",
  name: "GK + 2-1-1",
  gameFormat: "FIVE_A_SIDE",
  source: "SYSTEM",
  teamId: null,
  slots: [
    { id: "fx-slot-cf", gridX: 2, gridY: 0, label: "Central Forward", shortLabel: "CF", roleType: "FORWARD", acceptedPositionIds: ["forward"], sortOrder: 0 },
    { id: "fx-slot-cm", gridX: 2, gridY: 2, label: "Central Midfield", shortLabel: "CM", roleType: "MIDFIELDER", acceptedPositionIds: ["midfielder"], sortOrder: 1 },
    { id: "fx-slot-lcb", gridX: 1, gridY: 4, label: "Left Centre Back", shortLabel: "LCB", roleType: "DEFENDER", acceptedPositionIds: ["defender", "midfielder"], sortOrder: 2 },
    { id: "fx-slot-rcb", gridX: 3, gridY: 4, label: "Right Centre Back", shortLabel: "RCB", roleType: "DEFENDER", acceptedPositionIds: ["defender", "midfielder"], sortOrder: 3 },
    { id: "fx-slot-gk", gridX: 2, gridY: 5, label: "Goalkeeper", shortLabel: "GK", roleType: "GOALKEEPER", acceptedPositionIds: ["goalkeeper"], sortOrder: 4 },
  ],
};

const FORMATION_121: MatchTacticsFormationOption = {
  id: "fixture-formation-121",
  name: "GK + 1-2-1",
  gameFormat: "FIVE_A_SIDE",
  source: "SYSTEM",
  teamId: null,
  slots: [
    { id: "fx121-slot-cf", gridX: 2, gridY: 0, label: "Central Forward", shortLabel: "CF", roleType: "FORWARD", acceptedPositionIds: ["forward"], sortOrder: 0 },
    { id: "fx121-slot-lcm", gridX: 1, gridY: 2, label: "Left Central Midfield", shortLabel: "LCM", roleType: "MIDFIELDER", acceptedPositionIds: ["midfielder", "forward"], sortOrder: 1 },
    { id: "fx121-slot-rcm", gridX: 3, gridY: 2, label: "Right Central Midfield", shortLabel: "RCM", roleType: "MIDFIELDER", acceptedPositionIds: ["midfielder", "forward"], sortOrder: 2 },
    { id: "fx121-slot-cb", gridX: 2, gridY: 4, label: "Centre Back", shortLabel: "CB", roleType: "DEFENDER", acceptedPositionIds: ["defender"], sortOrder: 3 },
    { id: "fx121-slot-gk", gridX: 2, gridY: 5, label: "Goalkeeper", shortLabel: "GK", roleType: "GOALKEEPER", acceptedPositionIds: ["goalkeeper"], sortOrder: 4 },
  ],
};

function lineupFor(
  formation: MatchTacticsFormationOption,
  lineupId: string,
  assignedBySlotId: Record<string, { playerId: string; locked?: boolean; source?: string }>,
): MatchTacticsLineup {
  return {
    id: lineupId,
    status: "DRAFT",
    formationId: formation.id,
    formationSnapshot: null,
    benchPlayerIds: [],
    notes: null,
    formation: {
      id: formation.id,
      name: formation.name,
      gameFormat: formation.gameFormat,
      slots: formation.slots.map((s) => ({ ...s, id: s.id! })),
    },
    assignments: formation.slots.map((s) => {
      const assigned = assignedBySlotId[s.id!];
      return {
        id: `${lineupId}-asg-${s.shortLabel.toLowerCase()}`,
        slotId: s.id!,
        playerId: assigned?.playerId ?? null,
        locked: assigned?.locked ?? false,
        source: assigned?.source ?? "MANUAL",
      };
    }),
  };
}

/** CM empty; CF locked (distinguishable from the unlocked SUGGESTED LCB). */
const PARTIAL_LINEUP = lineupFor(FORMATION_211, "fx-lineup-1", {
  "fx-slot-cf": { playerId: "fx-p-nora", locked: true },
  "fx-slot-lcb": { playerId: "fx-p-jonas", source: "SUGGESTED" },
  "fx-slot-rcb": { playerId: "fx-p-mats" },
  "fx-slot-gk": { playerId: "fx-p-sara" },
});

type FixtureSelection = {
  playerId: string;
  playerName: string;
  role: string;
  primaryPosition: string;
  secondaryPosition: string | null;
  coreTeamName: string;
  absenceReason: string | null;
  source: "planned" | "helper" | "match_day_addition" | "guest";
};

const BASE_SELECTIONS: FixtureSelection[] = [
  { playerId: "fx-p-sara", playerName: "Sara Holm", role: "CORE", primaryPosition: "GK", secondaryPosition: null, coreTeamName: "Hvit", absenceReason: null, source: "planned" },
  { playerId: "fx-p-jonas", playerName: "Jonas Lie", role: "CORE", primaryPosition: "CB", secondaryPosition: null, coreTeamName: "Hvit", absenceReason: null, source: "planned" },
  { playerId: "fx-p-mats", playerName: "Mats Aas", role: "CORE", primaryPosition: "CB", secondaryPosition: null, coreTeamName: "Hvit", absenceReason: null, source: "planned" },
  { playerId: "fx-p-emil", playerName: "Emil Berg", role: "CORE", primaryPosition: "CM", secondaryPosition: null, coreTeamName: "Hvit", absenceReason: null, source: "planned" },
  { playerId: "fx-p-nora", playerName: "Nora Dahl", role: "CORE", primaryPosition: "ST", secondaryPosition: null, coreTeamName: "Hvit", absenceReason: null, source: "planned" },
  { playerId: "fx-p-ida", playerName: "Ida Moe", role: "SUPPORT", primaryPosition: "CM", secondaryPosition: null, coreTeamName: "Blå", absenceReason: null, source: "helper" },
  { playerId: "fx-g-kim", playerName: "Kim Guest", role: "GUEST", primaryPosition: "GUEST", secondaryPosition: null, coreTeamName: "Guest", absenceReason: null, source: "guest" },
];

function insights(title: string): MatchInsightsViewModel {
  return {
    status: "CURRENT",
    insights: [
      {
        id: `fx-insight-${title.length}`,
        category: "CURRENT_PLAN",
        relevance: "HIGH",
        title,
        observation: `${title} (fixture observation).`,
        subjectRefs: [],
        factRefs: [],
        evidenceRefs: [],
        source: "DETERMINISTIC",
      },
    ],
    totalCount: 1,
  };
}

const LIBRARY: LibraryFormation[] = [
  { id: FORMATION_211.id, name: FORMATION_211.name, gameFormat: "FIVE_A_SIDE", source: "SYSTEM", slots: FORMATION_211.slots.map((s) => ({ id: s.id! })) },
  { id: "fixture-formation-custom", name: "Club diamond", gameFormat: "FIVE_A_SIDE", source: "CUSTOM", slots: FORMATION_121.slots.map((s) => ({ id: s.id! })) },
];

/**
 * A fixture "backend": the injected handlers mutate this in-memory store (never anything real)
 * and the injected reads return from it, so the panel's refresh-after-mutation behavior is
 * exercised end to end against the same handlers.
 */
function createFixture(options: { lineup?: MatchTacticsLineup | null; initialData?: MatchTacticsInitialData } = {}) {
  const store = {
    lineup: options.lineup === undefined ? PARTIAL_LINEUP : options.lineup,
    absences: new Map<string, PlannedAbsenceReason>(),
    extraSelections: [] as FixtureSelection[],
    insightTitle: "Central midfield is still unfilled",
  };
  const selections = (): FixtureSelection[] =>
    [...BASE_SELECTIONS, ...store.extraSelections].map((s) => ({ ...s, absenceReason: store.absences.get(s.playerId) ?? null }));

  const injection: MatchTacticsInjection = {
    initialData: options.initialData ?? {
      status: "loaded",
      formationData: { formations: [FORMATION_211, FORMATION_121], suggestion: null },
      lineup: store.lineup,
      kitColor: null,
      matchInsights: insights(store.insightTitle),
    },
    reads: {
      getSuggestFormationData: vi.fn(async () => ({ formations: [FORMATION_211, FORMATION_121], suggestion: null })),
      getMatchLineup: vi.fn(async () => store.lineup),
      getTeamKitColor: vi.fn(async () => null),
      getMatchInsights: vi.fn(async () => ({ success: true as const, viewModel: insights(store.insightTitle) })),
      suggestLineupForMatch: vi.fn(async () => ({ assignments: [], benchPlayerIds: [], warnings: [], unfilledSlotIds: [] })),
    },
    actions: {
      createMatchLineup: vi.fn(async ({ formationId }) => {
        const formation = [FORMATION_211, FORMATION_121].find((f) => f.id === formationId)!;
        store.lineup = lineupFor(formation, "fx-lineup-new", {});
        return store.lineup;
      }),
      changeMatchLineupFormation: vi.fn(async (_lineupId, formationId) => {
        const formation = [FORMATION_211, FORMATION_121].find((f) => f.id === formationId)!;
        store.lineup = lineupFor(formation, store.lineup!.id, {});
        return store.lineup;
      }),
      assignPlayerToSlot: vi.fn(async (assignmentId, playerId) => {
        const current = store.lineup!;
        store.lineup = {
          ...current,
          assignments: current.assignments.map((a) => (a.id === assignmentId ? { ...a, playerId, source: "MANUAL" } : a)),
        };
        store.insightTitle = "Every slot is planned";
      }),
      removePlayerFromSlot: vi.fn(async () => {}),
      applySuggestedLineup: vi.fn(async () => {}),
      clearSuggestedAssignments: vi.fn(async () => {}),
      fillEmptySlots: vi.fn(async () => {}),
      generateIntegratedMatchPlan: vi.fn(async () => ({ success: true as const, changeCount: 0 })),
      copyBestLineupToMatch: vi.fn(async () => ({ applied: 0, skipped: 0, skippedReasons: [] })),
    },
    controls: {
      absence: {
        markMatchAbsence: vi.fn(async (_matchId, playerId, reason) => {
          store.absences.set(playerId, reason);
          return { success: true };
        }),
        clearMatchAbsence: vi.fn(async (_matchId, playerId) => {
          store.absences.delete(playerId);
          return { success: true };
        }),
      },
      matchDayAdditions: {
        getHelperCandidates: vi.fn(async () => [
          { playerId: "fx-p-lars", firstName: "Lars", lastName: "Vik", primaryPosition: "CM", currentRoundTeamName: "Rød" },
        ]),
        getGuestCandidates: vi.fn(async () => [{ guestPlayerId: "fx-g-eva", name: "Eva Gjest", sourceLabel: "Naboklubb" }]),
        addHelper: vi.fn(async ({ playerId }) => {
          store.extraSelections.push({ playerId, playerName: "Lars Vik", role: "SUPPORT", primaryPosition: "CM", secondaryPosition: null, coreTeamName: "Rød", absenceReason: null, source: "match_day_addition" });
          return { success: true as const, assignmentId: "fx-helper-asg-1" };
        }),
        addGuest: vi.fn(async () => ({ success: true as const, assignmentId: "fx-guest-asg-1" })),
        createAndAddGuest: vi.fn(async ({ name }) => {
          store.extraSelections.push({ playerId: "fx-g-new", playerName: name, role: "GUEST", primaryPosition: "GUEST", secondaryPosition: null, coreTeamName: "Guest", absenceReason: null, source: "guest" });
          return { success: true as const, assignmentId: "fx-guest-asg-2", guestPlayerId: "fx-g-new" };
        }),
      },
      formationLibrary: {
        getFormationsForFormat: vi.fn(async () => LIBRARY),
        duplicateFormation: vi.fn(async () => {}),
        archiveFormation: vi.fn(async () => {}),
        openFormationCreator: vi.fn(),
        openFormationEditor: vi.fn(),
      },
    },
    onSquadChanged: vi.fn(),
  };
  return { store, selections, injection };
}

type Fixture = ReturnType<typeof createFixture>;

/**
 * Owns `selections` the way the real page's server component does, re-deriving them from the
 * fixture store when the panel calls `onSquadChanged`. Passes a NEW `injection` object identity on
 * every render, to prove the panel does not change mode or re-fetch because of object identity.
 */
function Harness({ fixture, planningEditable = true }: { fixture: Fixture; planningEditable?: boolean }) {
  const [selections, setSelections] = useState(fixture.selections);
  const injection: MatchTacticsInjection = {
    ...fixture.injection,
    onSquadChanged: () => {
      (fixture.injection.onSquadChanged as () => void)();
      setSelections(fixture.selections());
    },
  };
  return (
    <MatchTacticsPanel
      matchId={MATCH_ID}
      teamId={TEAM_ID}
      teamName="Hvit"
      gameFormat="FIVE_A_SIDE"
      planningEditable={planningEditable}
      selections={selections}
      injection={injection}
    />
  );
}

function expectNoProductionCalls() {
  expect(productionCalls).not.toHaveBeenCalled();
  expect(routerRefresh).not.toHaveBeenCalled();
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  expectNoProductionCalls();
});

describe("MatchTacticsPanel — injected mode (Gate G G2)", () => {
  it("A. renders an injected loaded lineup on the canonical pitch without any production read", async () => {
    const fixture = createFixture();
    render(<Harness fixture={fixture} />);

    expect(screen.getByRole("button", { name: /Nora D\. — CF/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Sara H\. — GK/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Empty slot: CM/ })).toBeInTheDocument();
    expect(screen.getByText("4/5 slots filled")).toBeInTheDocument();
    expect(screen.getAllByText("GK + 2-1-1").length).toBeGreaterThan(0);
    // Squad list (including the guest, which gets no absence control).
    expect(screen.getByText("Ida Moe")).toBeInTheDocument();
    expect(screen.getByText("Kim Guest")).toBeInTheDocument();
    expect(screen.getAllByTitle(/Mark absent for this match/i)).toHaveLength(6);
    // Seeded Match Insights; no mount-time read when insights were supplied.
    expect(screen.getByText("Central midfield is still unfilled")).toBeInTheDocument();

    await new Promise((r) => setTimeout(r, 0));
    expect(fixture.injection.reads.getMatchLineup).not.toHaveBeenCalled();
    expect(fixture.injection.reads.getSuggestFormationData).not.toHaveBeenCalled();
    expect(fixture.injection.reads.getMatchInsights).not.toHaveBeenCalled();
    expect(fixture.injection.reads.getTeamKitColor).not.toHaveBeenCalled();
  });

  it("A2. an injected `loading` state runs the normal load sequence through the injected reads only", async () => {
    const fixture = createFixture({ initialData: { status: "loading" } });
    render(<Harness fixture={fixture} />);

    await screen.findByRole("button", { name: /Nora D\. — CF/ });
    expect(fixture.injection.reads.getSuggestFormationData).toHaveBeenCalledWith(MATCH_ID);
    expect(fixture.injection.reads.getMatchLineup).toHaveBeenCalledWith(MATCH_ID, TEAM_ID);
    expect(fixture.injection.reads.getTeamKitColor).toHaveBeenCalledWith(TEAM_ID);
    await waitFor(() => expect(fixture.injection.reads.getMatchInsights).toHaveBeenCalledWith(MATCH_ID));
    // Exactly one initial request each, despite a new injection identity on every render.
    expect(fixture.injection.reads.getSuggestFormationData).toHaveBeenCalledTimes(1);
    expect(fixture.injection.reads.getMatchInsights).toHaveBeenCalledTimes(1);
  });

  it("A3. an injected `failed` state shows the error with Retry; Retry loads through the injected reads", async () => {
    const fixture = createFixture({ initialData: { status: "failed", error: "Formation data is unavailable." } });
    render(<Harness fixture={fixture} />);

    expect(screen.getByText("Formation data is unavailable.")).toBeInTheDocument();
    expect(fixture.injection.reads.getSuggestFormationData).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await screen.findByRole("button", { name: /Nora D\. — CF/ });
    expect(fixture.injection.reads.getSuggestFormationData).toHaveBeenCalledTimes(1);
  });

  it("B. an injected `lineup: null` shows the formation chooser (not loading, no fetch); create-lineup uses the injected action", async () => {
    const fixture = createFixture({ lineup: null });
    render(<Harness fixture={fixture} />);

    expect(screen.getByText("Choose a formation for Hvit.")).toBeInTheDocument();
    expect(screen.queryByText(/Loading formation data/)).toBeNull();
    expect(fixture.injection.reads.getMatchLineup).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /GK \+ 1-2-1/ }));
    fireEvent.click(screen.getByRole("button", { name: "Create lineup" }));

    await screen.findByRole("button", { name: /Empty slot: LCM/ });
    expect(fixture.injection.actions.createMatchLineup).toHaveBeenCalledWith({
      matchId: MATCH_ID,
      teamId: TEAM_ID,
      formationId: FORMATION_121.id,
    });
    expect(screen.getByText("0/5 slots filled")).toBeInTheDocument();
  });

  it("C. assigning a player through the real picker uses the injected action, then refreshes lineup and Match Insights from the injected source", async () => {
    const fixture = createFixture();
    render(<Harness fixture={fixture} />);

    fireEvent.click(screen.getByRole("button", { name: /Empty slot: CM/ }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: /Emil Berg/ }));

    await screen.findByRole("button", { name: /Emil B\. — CM/ });
    expect(fixture.injection.actions.assignPlayerToSlot).toHaveBeenCalledWith("fx-lineup-1-asg-cm", "fx-p-emil");
    expect(fixture.injection.reads.getMatchLineup).toHaveBeenCalledWith(MATCH_ID, TEAM_ID);
    await screen.findByText("Every slot is planned");
    expect(fixture.injection.reads.getMatchInsights).toHaveBeenCalledWith(MATCH_ID);
    expect(screen.getByText("5/5 slots filled")).toBeInTheDocument();
  });

  it("C2. changing formation uses the injected action and shows the returned lineup", async () => {
    const fixture = createFixture();
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<Harness fixture={fixture} />);

    // The formation <select> (its visible "Formation" label is not programmatically associated).
    fireEvent.change(screen.getByDisplayValue("GK + 2-1-1"), { target: { value: FORMATION_121.id } });

    await screen.findByRole("button", { name: /Empty slot: LCM/ });
    expect(fixture.injection.actions.changeMatchLineupFormation).toHaveBeenCalledWith("fx-lineup-1", FORMATION_121.id);
    confirmSpy.mockRestore();
  });

  it("D. a failed injected mutation shows its error, keeps the prior lineup, and never falls back to production", async () => {
    const fixture = createFixture();
    vi.mocked(fixture.injection.actions.assignPlayerToSlot).mockRejectedValueOnce(new Error("Planning is closed for this match."));
    render(<Harness fixture={fixture} />);

    fireEvent.click(screen.getByRole("button", { name: /Empty slot: CM/ }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: /Emil Berg/ }));

    await screen.findByText("Planning is closed for this match.");
    expect(screen.getByRole("button", { name: /Nora D\. — CF/ })).toBeInTheDocument();
    expect(screen.getByText("4/5 slots filled")).toBeInTheDocument();
    expect(fixture.injection.reads.getMatchLineup).not.toHaveBeenCalled();
  });

  it("D2. an injected integrated-plan `{ success: false }` result is shown like the real action's failure", async () => {
    const fixture = createFixture();
    vi.mocked(fixture.injection.actions.generateIntegratedMatchPlan).mockResolvedValueOnce({ success: false, error: "Not enough eligible players." });
    render(<Harness fixture={fixture} />);

    fireEvent.click(screen.getByRole("button", { name: /Generate lineup & rotation plan/ }));

    await screen.findByText("Not enough eligible players.");
    expect(fixture.injection.actions.generateIntegratedMatchPlan).toHaveBeenCalledWith(MATCH_ID, FORMATION_211.id);
    expect(fixture.injection.reads.getMatchLineup).not.toHaveBeenCalled();
  });

  it("E. planning closed: read-only lineup, no mutating controls, evidence inspection still available, no mutation invoked", async () => {
    const fixture = createFixture();
    render(<Harness fixture={fixture} planningEditable={false} />);

    expect(screen.getByText("Planning closed")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Suggest lineup/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Add player/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Manage formations/ })).toBeNull();
    expect(screen.queryByRole("combobox")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Nora D\. — CF/ }));
    await screen.findByText("Positional fit");
    expect(screen.queryByRole("dialog")).toBeNull();

    const mutations = [
      ...Object.values(fixture.injection.actions),
      ...Object.values(fixture.injection.controls.absence),
      ...Object.values(fixture.injection.controls.matchDayAdditions),
    ];
    for (const mutation of mutations) expect(mutation).not.toHaveBeenCalled();
  });

  it("F. marking a player absent uses the injected absence action, updates eligibility from the injected squad, and never refreshes the route", async () => {
    const fixture = createFixture();
    render(<Harness fixture={fixture} />);

    const idaRow = screen.getByText("Ida Moe").closest("div")!;
    fireEvent.change(within(idaRow).getByTitle(/Mark absent for this match/i), { target: { value: "SICK" } });

    await waitFor(() => expect(fixture.injection.controls.absence.markMatchAbsence).toHaveBeenCalledWith(MATCH_ID, "fx-p-ida", "SICK"));
    await waitFor(() => expect(fixture.injection.onSquadChanged).toHaveBeenCalledTimes(1));
    expect(fixture.injection.reads.getMatchLineup).toHaveBeenCalledWith(MATCH_ID, TEAM_ID);

    // Still visible in the squad, now shown as absent...
    await waitFor(() => expect(within(screen.getByText("Ida Moe").closest("div")!).getByTitle(/Marked Sick/i)).toBeInTheDocument());
    // ...but excluded from tactical placement.
    fireEvent.click(screen.getByRole("button", { name: /Empty slot: CM/ }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("button", { name: /Emil Berg/ })).toBeInTheDocument();
    expect(within(dialog).queryByText("Ida Moe")).toBeNull();
  });

  it("G. the real Add player dialog loads candidates and adds a player/guest only through injected handlers", async () => {
    const fixture = createFixture();
    render(<Harness fixture={fixture} />);

    fireEvent.click(screen.getByRole("button", { name: "Add player" }));
    let dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Player" }));
    fireEvent.click(await within(dialog).findByRole("button", { name: /Lars Vik/ }));

    await waitFor(() => expect(fixture.injection.controls.matchDayAdditions.addHelper).toHaveBeenCalledWith({
      matchId: MATCH_ID,
      playerId: "fx-p-lars",
      provenance: "MATCH_DAY_ADDITION",
    }));
    expect(fixture.injection.controls.matchDayAdditions.getHelperCandidates).toHaveBeenCalledWith(MATCH_ID);
    await waitFor(() => expect(fixture.injection.onSquadChanged).toHaveBeenCalledTimes(1));
    await screen.findByText("Lars Vik");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    fireEvent.click(screen.getByRole("button", { name: "Add player" }));
    dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Guest" }));
    await within(dialog).findByRole("button", { name: /Eva Gjest/ });
    expect(fixture.injection.controls.matchDayAdditions.getGuestCandidates).toHaveBeenCalledWith(MATCH_ID);
    fireEvent.change(within(dialog).getByLabelText("New guest player name"), { target: { value: "Ola Ny" } });
    fireEvent.click(within(dialog).getByRole("button", { name: /Create and add/ }));

    await waitFor(() => expect(fixture.injection.controls.matchDayAdditions.createAndAddGuest).toHaveBeenCalledWith({
      matchId: MATCH_ID,
      name: "Ola Ny",
      sourceLabel: null,
      note: null,
    }));
    await screen.findByText("Ola Ny");
  });

  it("G2. a failed injected addition keeps the dialog open with the error visible", async () => {
    const fixture = createFixture();
    vi.mocked(fixture.injection.controls.matchDayAdditions.addHelper).mockResolvedValueOnce({ success: false, error: "Player is already in this match." });
    render(<Harness fixture={fixture} />);

    fireEvent.click(screen.getByRole("button", { name: "Add player" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Player" }));
    fireEvent.click(await within(dialog).findByRole("button", { name: /Lars Vik/ }));

    await within(dialog).findByText("Player is already in this match.");
    expect(fixture.injection.onSquadChanged).not.toHaveBeenCalled();
  });

  it("H. the real formation library loads, duplicates and navigates only through injected handlers (no production links)", async () => {
    const fixture = createFixture();
    render(<Harness fixture={fixture} />);

    fireEvent.click(screen.getByRole("button", { name: "Manage formations" }));
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByText("Club diamond");
    expect(fixture.injection.controls.formationLibrary.getFormationsForFormat).toHaveBeenCalledWith("FIVE_A_SIDE");

    const customRow = within(dialog).getByText("Club diamond").closest("li")!;
    fireEvent.click(within(customRow).getByRole("button", { name: "Duplicate" }));
    await waitFor(() => expect(fixture.injection.controls.formationLibrary.duplicateFormation).toHaveBeenCalledWith("fixture-formation-custom"));
    await waitFor(() => expect(fixture.injection.controls.formationLibrary.getFormationsForFormat).toHaveBeenCalledTimes(2));

    // Create/Edit are buttons routed to the caller, never real `/formations/...` links.
    expect(dialog.querySelector("a[href*='/formations']")).toBeNull();
    fireEvent.click(within(customRow).getByRole("button", { name: "Edit" }));
    expect(fixture.injection.controls.formationLibrary.openFormationEditor).toHaveBeenCalledWith("fixture-formation-custom");
    fireEvent.click(within(dialog).getByRole("button", { name: "Create new formation" }));
    expect(fixture.injection.controls.formationLibrary.openFormationCreator).toHaveBeenCalledWith("FIVE_A_SIDE");
  });
});

class CaptureError extends Component<{ children: ReactNode }, { message: string | null }> {
  state = { message: null as string | null };
  static getDerivedStateFromError(error: Error) {
    return { message: error.message };
  }
  render() {
    return this.state.message ? <p role="alert">{this.state.message}</p> : this.props.children;
  }
}

describe("MatchTacticsPanel — injection completeness (Gate G G2)", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.mocked(console.error).mockRestore();
  });

  it("I. assertMatchTacticsInjection rejects a missing handler and a missing initial-data field, naming each", () => {
    const { injection } = createFixture();
    const { fillEmptySlots: _omitted, ...incompleteActions } = injection.actions;
    expect(() =>
      assertMatchTacticsInjection({ ...injection, actions: incompleteActions } as unknown as MatchTacticsInjection),
    ).toThrow(/actions\.fillEmptySlots/);

    const { lineup: _missing, ...loadedWithoutLineup } = injection.initialData as Extract<MatchTacticsInitialData, { status: "loaded" }>;
    expect(() =>
      assertMatchTacticsInjection({ ...injection, initialData: loadedWithoutLineup } as unknown as MatchTacticsInjection),
    ).toThrow(/initialData\.lineup/);

    const { formationLibrary: _noLibrary, ...partialControls } = injection.controls;
    expect(() =>
      assertMatchTacticsInjection({ ...injection, controls: partialControls } as unknown as MatchTacticsInjection),
    ).toThrow(/controls\.formationLibrary/);

    expect(() => assertMatchTacticsInjection(injection)).not.toThrow();
  });

  it("I2. an incomplete injection fails closed at mount instead of rendering with a production fallback", () => {
    const { injection, selections } = createFixture();
    const { markMatchAbsence: _omitted, ...halfAbsence } = injection.controls.absence;
    const incomplete = { ...injection, controls: { ...injection.controls, absence: halfAbsence } } as unknown as MatchTacticsInjection;

    render(
      <CaptureError>
        <MatchTacticsPanel matchId={MATCH_ID} teamId={TEAM_ID} teamName="Hvit" gameFormat="FIVE_A_SIDE" planningEditable selections={selections()} injection={incomplete} />
      </CaptureError>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(/controls\.absence\.markMatchAbsence/);
    expect(screen.queryByText("Ida Moe")).toBeNull();
  });

  it("I3. removing the injection from a mounted panel throws rather than switching to production Server Actions", () => {
    const { injection, selections } = createFixture();
    const props = { matchId: MATCH_ID, teamId: TEAM_ID, teamName: "Hvit", gameFormat: "FIVE_A_SIDE", planningEditable: true, selections: selections() };
    const { rerender } = render(
      <CaptureError>
        <MatchTacticsPanel {...props} injection={injection} />
      </CaptureError>,
    );
    expect(screen.getByText("Ida Moe")).toBeInTheDocument();

    rerender(
      <CaptureError>
        <MatchTacticsPanel {...props} />
      </CaptureError>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(/cannot switch between production and injected mode/);
  });
});
