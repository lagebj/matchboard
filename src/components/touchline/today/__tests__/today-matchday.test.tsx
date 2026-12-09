import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { TodayMatchday } from "../today-matchday";
import type { TodayFootballMatch } from "@/lib/touchline/presentation/today-football-match";
import type { TodayMatchdayReadiness } from "@/lib/touchline/presentation/today-matchday-readiness";
import type { TodayMatchdayAction } from "@/lib/touchline/presentation/today-matchday-readiness";

// Issue #853 regression: `TodayMatchday` is a second, pre-existing lifecycle→label surface (it
// does not go through `buildMatchPresentation()`/`matchPresentationPhase()`) that reproduced the
// exact same defect — it unconditionally rendered "FT" for `POST_MATCH` (which also covers
// `played` and `report_incomplete`, not just `done`). Fixed narrowly in place, same canonical
// "Played"/"Report incomplete"/"FT" vocabulary, no new lifecycle engine introduced.

const NOW_ISO = "2027-03-13T14:00:00.000Z";

function makeMatch(overrides: Partial<TodayFootballMatch> & Pick<TodayFootballMatch, "id">): TodayFootballMatch {
  return {
    source: "LEAGUE",
    containerId: "round-1",
    containerLabel: "Round 34",
    teamOrSquadName: "Rød",
    opponentName: "Graabein United",
    startsAt: "2027-03-13T12:40:00.000Z",
    venueLabel: "Home",
    lifecycleStatus: "planning_open",
    hasActiveLiveSession: false,
    reportState: null,
    score: null,
    href: "/matches/x",
    liveEntryHref: "/matches/x/live",
    ...overrides,
  };
}

const READINESS: TodayMatchdayReadiness = {
  selection: { state: "FINALIZED", selectedCount: 11, targetCount: 11 },
  selectedAvailability: null,
  lineup: { state: "READY" },
  tactics: { state: "READY" },
  plannedRotations: null,
  blockingSignals: [],
  decisionSignals: [],
};

const ACTION: TodayMatchdayAction = {
  kind: "REVIEW_MATCH",
  title: "Review match",
  detail: null,
  actionLabel: "Review",
  actionHref: "/matches/x",
  consumedSignalId: null,
};

describe("TodayMatchday", () => {
  it("never shows FT for a played match (kicked off, no report at all)", () => {
    const match = makeMatch({ id: "m1", lifecycleStatus: "played", score: null });
    render(<TodayMatchday match={match} readiness={READINESS} action={ACTION} nowIso={NOW_ISO} />);
    expect(screen.queryByText(/^FT/)).not.toBeInTheDocument();
    expect(screen.getByText(/^Played/)).toBeInTheDocument();
    expect(screen.getByText("—")).toBeInTheDocument();
  });

  it("never shows FT for a report_incomplete match, even though its draft score stays visible", () => {
    const match = makeMatch({
      id: "m1",
      lifecycleStatus: "report_incomplete",
      score: { own: 2, opponent: 0 },
    });
    render(<TodayMatchday match={match} readiness={READINESS} action={ACTION} nowIso={NOW_ISO} />);
    expect(screen.queryByText(/^FT/)).not.toBeInTheDocument();
    expect(screen.getByText(/^Report incomplete/)).toBeInTheDocument();
    expect(screen.getByText("2–0")).toBeInTheDocument();
  });

  it("shows FT and the real score for a done match", () => {
    const match = makeMatch({
      id: "m1",
      lifecycleStatus: "done",
      score: { own: 2, opponent: 0 },
    });
    render(<TodayMatchday match={match} readiness={READINESS} action={ACTION} nowIso={NOW_ISO} />);
    expect(screen.getByText(/^FT/)).toBeInTheDocument();
    expect(screen.getByText("2–0")).toBeInTheDocument();
    expect(screen.getByText(/Report complete/)).toBeInTheDocument();
  });

  // AU-A1 regression: a cancelled match reaching Today's Matchday card (e.g. when every same-day
  // match is cancelled, `selectFeaturedTodayFootballMatch()`'s own quiet-anchor rule) must read as
  // clearly cancelled — no fabricated score, no FT/outcome, no upcoming-match readiness/countdown
  // implying prep work still applies to a match that cannot happen.
  it("shows Cancelled, an em dash, and no readiness copy for a cancelled match", () => {
    const match = makeMatch({ id: "m1", lifecycleStatus: "cancelled", score: null });
    render(<TodayMatchday match={match} readiness={READINESS} action={ACTION} nowIso={NOW_ISO} />);
    expect(screen.getAllByText("Cancelled").length).toBeGreaterThan(0);
    expect(screen.getByText("—")).toBeInTheDocument();
    expect(screen.queryByText(/^FT/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Played/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Report incomplete/)).not.toBeInTheDocument();
    expect(screen.queryByText(/planned$/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Lineup (prepared|not prepared)/)).not.toBeInTheDocument();
  });

  it("never shows an upcoming kickoff-time countdown for a cancelled match within the imminent window", () => {
    const match = makeMatch({
      id: "m1",
      lifecycleStatus: "cancelled",
      score: null,
      startsAt: "2027-03-13T14:10:00.000Z",
    });
    render(<TodayMatchday match={match} readiness={READINESS} action={ACTION} nowIso={NOW_ISO} />);
    expect(screen.queryByText(/Kickoff in/)).not.toBeInTheDocument();
  });

  // AU-A1 remediation (PR #886 review): cancellation must suppress every preparation/review/
  // live-entry control, not just the readiness copy — the component's own secondary-action gate,
  // not only the upstream resolver, must never expose "Review lineup" for a cancelled match.
  describe("cancelled match — action controls (AU-A1 remediation)", () => {
    const CANCELLED_REVIEW_ACTION: TodayMatchdayAction = {
      kind: "REVIEW_MATCH",
      title: "Match details",
      detail: null,
      actionLabel: "Open match",
      actionHref: "/matches/m1",
      consumedSignalId: null,
    };

    it("shows exactly one action, Open match, navigating to the supplied match destination", () => {
      const match = makeMatch({ id: "m1", lifecycleStatus: "cancelled", score: null, href: "/matches/m1" });
      render(<TodayMatchday match={match} readiness={READINESS} action={CANCELLED_REVIEW_ACTION} nowIso={NOW_ISO} />);
      const links = screen.getAllByRole("link");
      expect(links).toHaveLength(1);
      expect(links[0]).toHaveTextContent("Open match");
      expect(links[0]).toHaveAttribute("href", "/matches/m1");
      expect(screen.queryByText("Review lineup")).not.toBeInTheDocument();
      expect(screen.queryByText("Prepare lineup")).not.toBeInTheDocument();
      expect(screen.queryByText("Review squad")).not.toBeInTheDocument();
      expect(screen.queryByText("Start live reporting")).not.toBeInTheDocument();
    });

    it("preserves the Event destination for a cancelled Event match", () => {
      const match = makeMatch({
        id: "em1",
        source: "EVENT",
        lifecycleStatus: "cancelled",
        score: null,
        href: "/events/e1",
      });
      const action: TodayMatchdayAction = { ...CANCELLED_REVIEW_ACTION, actionHref: "/events/e1" };
      render(<TodayMatchday match={match} readiness={READINESS} action={action} nowIso={NOW_ISO} />);
      expect(screen.getByRole("link", { name: "Open match" })).toHaveAttribute("href", "/events/e1");
    });

    it("never renders the secondary Review lineup control even if readiness/action signals conflict with cancellation", () => {
      // Deliberately adversarial: a readiness/action combination that would normally trigger a
      // preparation control, paired with a cancelled match — proves the component's own
      // `isCancelled` gate on the secondary button, not just the resolver's short-circuit, holds.
      const match = makeMatch({ id: "m1", lifecycleStatus: "cancelled", score: null });
      const conflictingReadiness: TodayMatchdayReadiness = {
        ...READINESS,
        lineup: { state: "MISSING" },
      };
      const conflictingAction: TodayMatchdayAction = {
        kind: "START_LIVE",
        title: "Start live reporting",
        detail: null,
        actionLabel: "Start live reporting",
        actionHref: "/matches/m1/live",
        consumedSignalId: null,
      };
      render(
        <TodayMatchday match={match} readiness={conflictingReadiness} action={conflictingAction} nowIso={NOW_ISO} />,
      );
      expect(screen.queryByText("Review lineup")).not.toBeInTheDocument();
    });
  });
});
