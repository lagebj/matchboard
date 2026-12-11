// Gate G AU-B3a — regression coverage for `MatchDetailShell` itself. Every other Match Details
// component test exercises a leaf (`BeforeMatchOverview`, `AfterMatchOverview`,
// `MatchIdentityCard`, ...) with manually fabricated props; none of them cover the shell's own
// orchestration logic — `?tab=` resolution against the active surface's real tab set, the
// primary-action visibility rule, the cancelled-match banner, and real navigation-control
// activation. This file closes that gap (identified during Gate G AU-B3a's production-code
// audit — `match-detail-shell.tsx` had zero direct component-test coverage).
//
// AU-B3a review remediation: the original version of this file only asserted *rendered content*
// for a given `?tab=` value — it never activated a real tab control and observed the resulting
// navigation call, and it never inspected a real link's `href`. This revision adds that: real
// `TabRail` buttons (the shell renders `variant="pill"`, which is plain `<button>` elements, not
// an ARIA tab/tabpanel pattern — selected via accessible role/name, not a test id), real click
// and keyboard activation via `@testing-library/user-event`, and `getAttribute("href")` checks on
// the shell's own directly-rendered links (the primary live-reporting action, the breadcrumb).
// The Post-Match Report link lives inside `AfterMatchOverview`, which this file mocks for
// isolation — its real-component href coverage lives in `after-match-overview.test.tsx` instead
// (see that file's "links 'View full report'/'Continue report' to the real postMatchHref" test).
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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
  beforeEach(() => {
    mockReplace.mockClear();
    mockSearchParams = new URLSearchParams();
  });

  it("falls back to the surface's default tab when the requested tab is invalid", () => {
    mockSearchParams = new URLSearchParams("tab=not-a-real-tab");
    render(<MatchDetailShell {...baseProps()} />);
    expect(screen.getByTestId("before-overview")).toBeInTheDocument();
    // The invalid value is NOT canonicalized out of the URL — the shell only ever rewrites
    // `?tab=` in response to an explicit tab activation (see the interaction tests below), never
    // as a side effect of resolving an invalid one for rendering. Recorded accurately rather than
    // assumed: no `router.replace()` call happens here.
    expect(mockReplace).not.toHaveBeenCalled();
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
    // Same non-canonicalization behavior as above, now exercised across a lifecycle/surface
    // transition specifically — the stale BEFORE-only `tab=notes` stays in the URL as-is until
    // the coach actually activates a different tab.
    expect(mockReplace).not.toHaveBeenCalled();
    // The match identity the shell was given is unaffected by the tab-fallback resolution.
    expect(screen.getByRole("heading", { name: "Hvit vs Rival FC" })).toBeInTheDocument();
  });

  it("activating a real BEFORE tab control navigates via router.replace, preserving unrelated query params and match identity", async () => {
    const user = userEvent.setup();
    mockSearchParams = new URLSearchParams("tab=overview&foo=bar");
    render(<MatchDetailShell {...baseProps()} />);

    const rotationsTab = screen.getByRole("button", { name: "Rotations" });
    expect(rotationsTab.tagName).toBe("BUTTON"); // real control, not a test double
    await user.click(rotationsTab);

    expect(mockReplace).toHaveBeenCalledTimes(1);
    const [destination, options] = mockReplace.mock.calls[0]!;
    expect(destination).toBe("?tab=rotations&foo=bar");
    expect(options).toEqual({ scroll: false });
    // The navigation call carries no match-identity parameter at all — selecting a tab can only
    // ever change `?tab=`, never the match being viewed.
    expect(destination).not.toMatch(/matchId|m1/);
    expect(screen.getByRole("heading", { name: "Hvit vs Rival FC" })).toBeInTheDocument();
  });

  it("activating a real AFTER tab control (Events) navigates via router.replace to the correct destination", async () => {
    const user = userEvent.setup();
    mockSearchParams = new URLSearchParams();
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

    const eventsTab = screen.getByRole("button", { name: "Events" });
    await user.click(eventsTab);

    expect(mockReplace).toHaveBeenCalledExactlyOnceWith("?tab=events", { scroll: false });
    expect(screen.getByRole("heading", { name: "Hvit vs Rival FC" })).toBeInTheDocument();
  });

  it("is keyboard-activatable: focusing a real tab control and pressing Enter produces the same navigation as a click", async () => {
    const user = userEvent.setup();
    mockSearchParams = new URLSearchParams("tab=overview");
    render(<MatchDetailShell {...baseProps()} />);

    const opponentTab = screen.getByRole("button", { name: "Opponent context" });
    opponentTab.focus();
    expect(document.activeElement).toBe(opponentTab);

    await user.keyboard("{Enter}");

    expect(mockReplace).toHaveBeenCalledExactlyOnceWith("?tab=opponent-context", { scroll: false });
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

  it("shows the primary live-reporting action only on BEFORE with canLiveReport, labelled from the canonical resolver, and targeting the real Live Reporting workspace for this exact match", () => {
    mockSearchParams = new URLSearchParams();
    render(
      <MatchDetailShell
        {...baseProps({
          matchId: "m1",
          canLiveReport: true,
          livePrimaryAction: { kind: "START_LIVE_REPORTING" },
        })}
      />,
    );
    const liveLink = screen.getByRole("link", { name: "Start live reporting" });
    // Workspace navigation (Finding 1.B): the link's actual destination, not merely its label —
    // same organisation (`orgUrl()` prefix), same canonical match id, the dedicated Live
    // Reporting route, never a route embedded inside Match Details itself.
    expect(liveLink).toHaveAttribute("href", "/o/test-org/matches/m1/live");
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

  // Finding 1.C / §6: return-context restoration. The breadcrumb is real, existing production
  // behavior — its destination is verified here exactly as it actually behaves, not as the B06
  // contract might be assumed to want it to behave. It does NOT carry the coach's previously
  // selected League `season`/`round` back with it; it is a plain link to the League root. Any
  // restoration of a previously selected season/round, if the coach got here by clicking into
  // this match from a specific League selection, would have to come from the browser's own
  // history entry (native Back), not from this link — see
  // `docs/architecture/experience-convergence/GATE_G_STATUS.md`'s AU-B3a section ("Navigation and
  // return-context continuity") for why that distinction is recorded as `UNVERIFIED` rather than
  // assumed from source reading alone, and why this PR does not add a new
  // `?season=&round=`-carrying breadcrumb — that would be new navigation behavior invented to
  // satisfy an assumption, not a demonstrated contract violation.
  it("renders the breadcrumb as a plain link to the League root — it does not carry a previously selected season/round back with it", () => {
    mockSearchParams = new URLSearchParams();
    render(<MatchDetailShell {...baseProps()} />);
    const breadcrumb = screen.getByRole("link", { name: "Matches" });
    expect(breadcrumb).toHaveAttribute("href", "/o/test-org/fixtures");
    expect(breadcrumb.getAttribute("href")).not.toMatch(/season=|round=/);
  });
});
