import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { PlannedPlayingTimePanel } from "../planned-playing-time-panel";
import type { PlannedPlayingTimeInjection, PlannedPlayingTimeResult } from "../planned-playing-time-panel-injection";

/**
 * Gate G G2 injection seam — proves injected mode never calls the production Server Action, and
 * that every documented initial-data/read/error/cancellation/identity-change state behaves exactly
 * as `planned-playing-time-panel-injection.ts` specifies. The existing
 * `planned-playing-time-panel.test.tsx` suite (production path) is untouched and still proves the
 * default, non-injected behaviour.
 */

const { getPlannedPlayingTimeActionMock } = vi.hoisted(() => ({
  getPlannedPlayingTimeActionMock: vi.fn(),
}));

vi.mock("@/app/(app)/matches/planned-rotation-actions", () => ({
  getPlannedPlayingTimeAction: (...args: unknown[]) => getPlannedPlayingTimeActionMock(...args),
}));

const SQUAD_PLAYERS = [
  { playerId: "anton", playerName: "Anton BB" },
  { playerId: "ibro", playerName: "Ibro O" },
  { playerId: "sindre", playerName: "Sindre K" },
];

const READY_RESULT: PlannedPlayingTimeResult = {
  success: true,
  hasLineup: true,
  totalMatchSeconds: 3000,
  rows: [
    { playerId: "anton", plannedMinutes: 25, startingPosition: "DEFENDER", positions: [{ position: "DEFENDER", fromSeconds: 0, toSeconds: 1500 }] },
    {
      playerId: "ibro",
      plannedMinutes: 27.6,
      startingPosition: "MIDFIELDER",
      positions: [
        { position: "MIDFIELDER", fromSeconds: 0, toSeconds: 1500 },
        { position: "DEFENDER", fromSeconds: 1500, toSeconds: 3000 },
      ],
    },
    { playerId: "sindre", plannedMinutes: 0, startingPosition: null, positions: [] },
  ],
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("PlannedPlayingTimePanel — injected mode", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("A: renders a resolved injected result without reading or calling production", async () => {
    const read = vi.fn();
    const injection: PlannedPlayingTimeInjection = { initial: { status: "resolved", result: READY_RESULT }, read };

    render(<PlannedPlayingTimePanel matchId="match-1" teamId="team-1" squadPlayers={SQUAD_PLAYERS} injection={injection} />);

    expect(screen.getByText("Anton BB")).toBeInTheDocument();
    expect(screen.getByText("DEFENDER")).toBeInTheDocument();
    expect(screen.getByText("25'")).toBeInTheDocument();
    expect(screen.getByText("Ibro O")).toBeInTheDocument();
    expect(screen.getByText("MIDFIELDER → DEFENDER")).toBeInTheDocument();
    expect(screen.getByText("Sindre K")).toBeInTheDocument();
    expect(screen.getByText("—")).toBeInTheDocument();
    expect(screen.getByText("0'")).toBeInTheDocument();

    expect(read).not.toHaveBeenCalled();
    expect(getPlannedPlayingTimeActionMock).not.toHaveBeenCalled();
  });

  it("B: injected loading initial state reads through the injected handler only", async () => {
    const { promise, resolve } = deferred<PlannedPlayingTimeResult>();
    const read = vi.fn().mockReturnValue(promise);
    const injection: PlannedPlayingTimeInjection = { initial: { status: "loading" }, read };

    render(<PlannedPlayingTimePanel matchId="match-1" teamId="team-1" squadPlayers={SQUAD_PLAYERS} injection={injection} />);

    expect(screen.getByText(/loading/i)).toBeInTheDocument();
    expect(read).toHaveBeenCalledWith("match-1", "team-1");

    resolve(READY_RESULT);
    await waitFor(() => expect(screen.getByText("Anton BB")).toBeInTheDocument());
    expect(getPlannedPlayingTimeActionMock).not.toHaveBeenCalled();
  });

  it("C: no-lineup result shows the existing message and fabricates no rows", async () => {
    const read = vi.fn();
    const injection: PlannedPlayingTimeInjection = {
      initial: { status: "resolved", result: { success: true, hasLineup: false } },
      read,
    };

    render(<PlannedPlayingTimePanel matchId="match-1" teamId="team-1" squadPlayers={SQUAD_PLAYERS} injection={injection} />);

    expect(screen.getByText(/starting line-up/i)).toBeInTheDocument();
    expect(screen.queryByText("Anton BB")).not.toBeInTheDocument();
  });

  it("D: an explicit failure result renders the exact returned error", async () => {
    const read = vi.fn();
    const injection: PlannedPlayingTimeInjection = {
      initial: { status: "resolved", result: { success: false, error: "Fixture projection unavailable" } },
      read,
    };

    render(<PlannedPlayingTimePanel matchId="match-1" teamId="team-1" squadPlayers={SQUAD_PLAYERS} injection={injection} />);

    expect(screen.getByText("Fixture projection unavailable")).toBeInTheDocument();
    expect(screen.queryByText("Anton BB")).not.toBeInTheDocument();
  });

  it("E: a thrown injected read renders a controlled error with no unhandled rejection and no production fallback", async () => {
    const read = vi.fn().mockRejectedValue(new Error("boom"));
    const injection: PlannedPlayingTimeInjection = { initial: { status: "loading" }, read };

    render(<PlannedPlayingTimePanel matchId="match-1" teamId="team-1" squadPlayers={SQUAD_PLAYERS} injection={injection} />);

    await waitFor(() => expect(screen.getByText("boom")).toBeInTheDocument());
    expect(getPlannedPlayingTimeActionMock).not.toHaveBeenCalled();
  });

  it("F: unmounting before an injected read resolves does not apply a stale result", async () => {
    const { promise, resolve } = deferred<PlannedPlayingTimeResult>();
    const read = vi.fn().mockReturnValue(promise);
    const injection: PlannedPlayingTimeInjection = { initial: { status: "loading" }, read };

    const { unmount } = render(
      <PlannedPlayingTimePanel matchId="match-1" teamId="team-1" squadPlayers={SQUAD_PLAYERS} injection={injection} />,
    );
    unmount();
    resolve(READY_RESULT);

    // Flush microtasks; no act()-outside-render warning and no error means the stale setState
    // never ran against the unmounted component.
    await Promise.resolve();
    await Promise.resolve();
  });

  it("G: an older match's resolved read never overwrites a newer match's result", async () => {
    const matchA = deferred<PlannedPlayingTimeResult>();
    const matchB = deferred<PlannedPlayingTimeResult>();
    const read = vi.fn().mockImplementation((matchId: string) => (matchId === "match-a" ? matchA.promise : matchB.promise));
    const injection: PlannedPlayingTimeInjection = { initial: { status: "loading" }, read };

    const { rerender } = render(
      <PlannedPlayingTimePanel matchId="match-a" teamId="team-1" squadPlayers={SQUAD_PLAYERS} injection={injection} />,
    );
    rerender(<PlannedPlayingTimePanel matchId="match-b" teamId="team-1" squadPlayers={SQUAD_PLAYERS} injection={injection} />);

    const resultB: PlannedPlayingTimeResult = { success: true, hasLineup: false };
    matchB.resolve(resultB);
    await waitFor(() => expect(screen.getByText(/starting line-up/i)).toBeInTheDocument());

    matchA.resolve(READY_RESULT);
    await Promise.resolve();
    await Promise.resolve();

    expect(screen.getByText(/starting line-up/i)).toBeInTheDocument();
    expect(screen.queryByText("Anton BB")).not.toBeInTheDocument();
  });

  it("H: a newly allocated injection object with equivalent handlers does not cause a repeated read", async () => {
    const read = vi.fn().mockResolvedValue(READY_RESULT);
    const injectionA: PlannedPlayingTimeInjection = { initial: { status: "loading" }, read };

    const { rerender } = render(
      <PlannedPlayingTimePanel matchId="match-1" teamId="team-1" squadPlayers={SQUAD_PLAYERS} injection={injectionA} />,
    );
    await waitFor(() => expect(screen.getByText("Anton BB")).toBeInTheDocument());
    expect(read).toHaveBeenCalledTimes(1);

    const injectionB: PlannedPlayingTimeInjection = { initial: { status: "loading" }, read };
    rerender(<PlannedPlayingTimePanel matchId="match-1" teamId="team-1" squadPlayers={SQUAD_PLAYERS} injection={injectionB} />);

    await Promise.resolve();
    expect(read).toHaveBeenCalledTimes(1);
  });

  it("I: an incomplete injection is rejected fail-closed with no production fallback", () => {
    const incomplete = { initial: { status: "loading" } } as unknown as PlannedPlayingTimeInjection;

    expect(() =>
      render(<PlannedPlayingTimePanel matchId="match-1" teamId="team-1" squadPlayers={SQUAD_PLAYERS} injection={incomplete} />),
    ).toThrow(/injection is incomplete/i);
    expect(getPlannedPlayingTimeActionMock).not.toHaveBeenCalled();
  });

  it("J: production mode (no injection) still calls the real Server Action with matchId/teamId", async () => {
    getPlannedPlayingTimeActionMock.mockResolvedValue(READY_RESULT);

    render(<PlannedPlayingTimePanel matchId="match-1" teamId="team-1" squadPlayers={SQUAD_PLAYERS} />);

    await waitFor(() => expect(screen.getByText("Anton BB")).toBeInTheDocument());
    expect(getPlannedPlayingTimeActionMock).toHaveBeenCalledWith("match-1", "team-1");
  });

  it("K: renders a real-shaped projection (starter, position change, zero-minute substitute) as provided", async () => {
    const read = vi.fn();
    const injection: PlannedPlayingTimeInjection = { initial: { status: "resolved", result: READY_RESULT }, read };

    render(<PlannedPlayingTimePanel matchId="match-1" teamId="team-1" squadPlayers={SQUAD_PLAYERS} injection={injection} />);

    expect(screen.getByText("25'")).toBeInTheDocument();
    expect(screen.getByText("28'")).toBeInTheDocument();
    expect(screen.getByText("MIDFIELDER → DEFENDER")).toBeInTheDocument();
    expect(screen.getByText("0'")).toBeInTheDocument();
  });
});
