// Gate G AU-B3a — regression coverage for `MatchDetailShell` itself. Every other Match Details
// component test exercises a leaf (`BeforeMatchOverview`, `AfterMatchOverview`,
// `MatchIdentityCard`, ...) with manually fabricated props; none of them cover the shell's own
// orchestration logic — `?tab=` resolution against the active surface's real tab set, the
// primary-action visibility rule, and the cancelled-match banner. This file closes that gap
// (identified during Gate G AU-B3a's production-code audit — `match-detail-shell.tsx` had zero
// direct component-test coverage).
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MatchDetailShell, type MatchDetailShellProps } from "../match-detail-shell";
import { buildMatchPresentation } from "@/lib/matches/match-presentation";
import type { MatchDetailAfterData } from "@/lib/matches/get-match-detail-after-data";

const mockReplace = vi.fn();
let mockSearchParams = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => mockSearchParams,
}));

vi.mock("@/components/shell/org-slug-context", () => ({
  useOrgUrl: () => (path: string) => `/o/test-org${path}`,
}));

vi.mock("@/app/(app)/matches/actions", () => ({
  cancelMatchAction: vi.fn(),
  reopenMatchAction: vi.fn(),
}));

// Every leaf tab-content component is mocked to isolate the shell's own orchestration — the
// established pattern in this test suite (see `before-match-overview.test.tsx`'s own comment).
vi.mock("../before-match-overview", () => ({
  BeforeMatchOverview: () => <div data-testid="before-overview" />,
}));
vi.mock("../after-match-overview", () => ({
  AfterMatchOverview: () => <div data-testid="after-overview" />,
}));
vi.mock("../match-events-panel", () => ({ MatchEventsPanel: () => <div data-testid="events-panel" /> }));
vi.mock("../match-stats-panel", () => ({ MatchStatsPanel: () => <div data-testid="stats-panel" /> }));
vi.mock("../match-after-match-panel", () => ({ MatchAfterMatchPanel: () => <div data-testid="after-match-panel" /> }));
vi.mock("../match-history-panel", () => ({ MatchHistoryPanel: () => <div data-testid="history-panel" /> }));
vi.mock("../match-opponent-context-panel", () => ({ MatchOpponentContextPanel: () => <div data-testid="opponent-context-panel" /> }));
vi.mock("../match-notes-tab", () => ({ MatchNotesTab: () => <div data-testid="notes-tab" /> }));
vi.mock("@/components/matches/match-tactics-panel", () => ({ MatchTacticsPanel: () => <div data-testid="tactics-panel" /> }));
vi.mock("@/components/matches/planned-rotation-panel", () => ({ PlannedRotationPanel: () => <div data-testid="rotations-panel" /> }));
vi.mock("@/components/matches/match-edit-form", () => ({ MatchEditForm: () => <div data-testid="match-edit-form" /> }));
vi.mock("@/components/matches/match-helpers-panel", () => ({ MatchHelpersPanel: () => <div data-testid="helpers-panel" /> }));
vi.mock("@/components/matches/league-match-guests-panel", () => ({ LeagueMatchGuestsPanel: () => <div data-testid="guests-panel" /> }));

function basePresentation(lifecycleStatus: MatchDetailShellProps["lifecycleStatus"]) {
  return buildMatchPresentation({
    id: "m1",
    teamName: "Hvit",
    opponentName: "Rival FC",
    isHome: true,
    kickoffAt: new Date("2026-09-23T18:00:00"),
    lifecycleStatus,
  });
}

function baseAfterData(): MatchDetailAfterData {
  return {
    reportId: "report-1",
    reportStatus: "LOCKED",
    homeGoals: 2,
    awayGoals: 1,
    teamNote: null,
    completedBy: null,
    completedAt: null,
    attendance: [],
    attendanceSummary: { presentCount: 0, noShowCount: 0, totalCount: 0, noShowNames: [] },
    goalScorers: { scorers: [], unattributedCount: 0 },
    assistProviders: { scorers: [], unattributedCount: 0 },
    timeline: [],
    playerMinutes: new Map(),
    playerInvolvement: [],
    reflection: null,
    footballObservations: [],
    opponentObservation: null,
    combinationEvidence: [],
    goalAttributionGap: null,
    timingNeedsReviewCount: 0,
    outOfRangeEventCount: 0,
    shapeChangeRows: [],
    firstTimeCanonicalPositions: [],
  };
}

function baseProps(overrides: Partial<MatchDetailShellProps> = {}): MatchDetailShellProps {
  return {
    surfaceState: "BEFORE",
    matchId: "m1",
    teamId: "t1",
    teamName: "Hvit",
    opponent: "Rival FC",
    ownKitColor: null,
    presentation: basePresentation("planning_open"),
    lifecycleStatus: "planning_open",
    isCancelled: false,
    cancelledReason: null,
    isLive: false,
    livePrimaryAction: null,
    canLiveReport: true,
    canFollowLive: false,
    venue: "HOME",
    matchType: "LEAGUE",
    gameFormat: "SEVEN_A_SIDE",
    matchFit: "UNKNOWN",
    dateLabel: "Mon, 23 Sep 2026",
    kickoffTimeLabel: "18:00",
    roundLabel: null,
    matchRoundId: "round-1",
    matchRoundName: "Round 1",
    notes: null,
    selections: [],
    positionUsageByPlayerId: {},
    warnings: [],
    hasLineup: false,
    plannedRotation: null,
    opponentTeamId: null,
    opponentHistory: null,
    opponentConcernCount: 0,
    opponentLatestConcernDate: null,
    currentMatchStyleTags: [],
    opponentMemory: null,
    startsAt: new Date("2026-09-23T18:00:00"),
    completedMatchAdvisorViewModel: null,
    ...overrides,
  };
}

describe("MatchDetailShell", () => {
  it("falls back to the surface's default tab when the requested tab is invalid", () => {
    mockSearchParams = new URLSearchParams("tab=not-a-real-tab");
    render(<MatchDetailShell {...baseProps()} />);
    expect(screen.getByTestId("before-overview")).toBeInTheDocument();
  });

  it("falls back to the default tab when the requested tab is valid only in the other surface (BEFORE's 'notes' while AFTER)", () => {
    mockSearchParams = new URLSearchParams("tab=notes");
    render(
      <MatchDetailShell
        {...baseProps({
          surfaceState: "AFTER",
          lifecycleStatus: "done",
          presentation: basePresentation("done"),
          afterData: baseAfterData(),
        })}
      />,
    );
    // "notes" is not a valid AFTER tab — resolves to AFTER's default ("overview"), not a blank
    // or mismatched render.
    expect(screen.getByTestId("after-overview")).toBeInTheDocument();
  });

  it("renders the requested tab content when it is valid for the active surface", () => {
    mockSearchParams = new URLSearchParams("tab=events");
    render(
      <MatchDetailShell
        {...baseProps({
          surfaceState: "AFTER",
          lifecycleStatus: "done",
          presentation: basePresentation("done"),
          afterData: baseAfterData(),
        })}
      />,
    );
    expect(screen.getByTestId("events-panel")).toBeInTheDocument();
    expect(screen.queryByTestId("after-overview")).not.toBeInTheDocument();
  });

  it("shows the primary live-reporting action only on BEFORE with canLiveReport, labelled from the canonical resolver", () => {
    mockSearchParams = new URLSearchParams();
    render(
      <MatchDetailShell
        {...baseProps({
          canLiveReport: true,
          livePrimaryAction: { kind: "START_LIVE_REPORTING" },
        })}
      />,
    );
    expect(screen.getByRole("link", { name: "Start live reporting" })).toBeInTheDocument();
  });

  it("hides the primary live-reporting action once the surface is AFTER, even if canLiveReport were somehow true", () => {
    mockSearchParams = new URLSearchParams();
    render(
      <MatchDetailShell
        {...baseProps({
          surfaceState: "AFTER",
          lifecycleStatus: "done",
          presentation: basePresentation("done"),
          afterData: baseAfterData(),
          canLiveReport: true,
        })}
      />,
    );
    expect(screen.queryByRole("link", { name: /start live reporting/i })).not.toBeInTheDocument();
  });

  it("hides the primary action when canLiveReport is false even on BEFORE", () => {
    mockSearchParams = new URLSearchParams();
    render(<MatchDetailShell {...baseProps({ canLiveReport: false })} />);
    expect(screen.queryByRole("link", { name: /live reporting/i })).not.toBeInTheDocument();
  });

  it("shows the cancelled banner and never the live-reporting entry point for a cancelled match", () => {
    mockSearchParams = new URLSearchParams();
    render(
      <MatchDetailShell
        {...baseProps({
          isCancelled: true,
          cancelledReason: "Waterlogged pitch",
          lifecycleStatus: "cancelled",
          presentation: basePresentation("cancelled"),
          canLiveReport: false,
        })}
      />,
    );
    expect(screen.getByText("Match cancelled")).toBeInTheDocument();
    expect(screen.getByText(/Waterlogged pitch/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /live reporting/i })).not.toBeInTheDocument();
  });
});
