import { Component, type ReactNode } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CoachingIntentSelector } from "../coaching-intent-selector";
import type { CoachingIntentInjection } from "../coaching-intent-selector-injection";

// Mirrors `match-tactics-panel-injected.test.tsx`'s `CaptureError`: a thrown render-time error
// (fail-closed validation, or a mode switch after mount) is asserted through an error boundary
// rather than `expect(() => render(...)).toThrow()`, which is not reliable across `rerender`.
class CaptureError extends Component<{ children: ReactNode }, { message: string | null }> {
  state = { message: null as string | null };
  static getDerivedStateFromError(error: Error) {
    return { message: error.message };
  }
  render() {
    return this.state.message ? <p role="alert">{this.state.message}</p> : this.props.children;
  }
}

/**
 * Gate G G2 injection seam — proves injected mode never calls the production Server Actions, and
 * that every documented initial-state/mutation-result/error/pending/scope-identity behaviour in
 * `coaching-intent-selector-injection.ts` holds for the real `CoachingIntentSelector`. The
 * production path (no injection, no legacy overrides) is covered separately in
 * `coaching-intent-selector.test.tsx`.
 */

const { setCoachingIntentActionMock, removeCoachingIntentActionMock } = vi.hoisted(() => ({
  setCoachingIntentActionMock: vi.fn((..._args: unknown[]) => {
    throw new Error("production setCoachingIntentAction must never be called in injected mode");
  }),
  removeCoachingIntentActionMock: vi.fn((..._args: unknown[]) => {
    throw new Error("production removeCoachingIntentAction must never be called in injected mode");
  }),
}));

vi.mock("@/app/(app)/matches/[matchId]/coaching-actions/actions", () => ({
  setCoachingIntentAction: (...args: unknown[]) => setCoachingIntentActionMock(...args),
  removeCoachingIntentAction: (...args: unknown[]) => removeCoachingIntentActionMock(...args),
}));

function injectionOf(overrides: Partial<CoachingIntentInjection["actions"]> = {}): CoachingIntentInjection {
  return {
    actions: {
      setCoachingIntent: vi.fn(async () => ({ success: true })),
      removeCoachingIntent: vi.fn(async () => ({ success: true })),
      ...overrides,
    },
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("CoachingIntentSelector — injected mode", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("A: renders the initial selected intent with no Server Action call", () => {
    render(
      <CoachingIntentSelector
        scopeType="MATCH"
        scopeId="match-1"
        currentIntent="TEAM_FIRST"
        currentIntentId="fixture-intent-1"
        injection={injectionOf()}
      />,
    );

    expect(screen.getByRole("combobox")).toHaveValue("TEAM_FIRST");
    expect(setCoachingIntentActionMock).not.toHaveBeenCalled();
    expect(removeCoachingIntentActionMock).not.toHaveBeenCalled();
  });

  it("B: renders 'None' when no current intent is supplied", () => {
    render(<CoachingIntentSelector scopeType="MATCH" scopeId="match-1" injection={injectionOf()} />);

    expect(screen.getByRole("combobox")).toHaveValue("");
    expect(setCoachingIntentActionMock).not.toHaveBeenCalled();
    expect(removeCoachingIntentActionMock).not.toHaveBeenCalled();
  });

  it("C: a successful injected set receives the correct args and updates the selection only after success", async () => {
    const user = userEvent.setup();
    const setCoachingIntent = vi.fn(async () => ({ success: true }));
    render(
      <CoachingIntentSelector
        scopeType="MATCH"
        scopeId="match-1"
        injection={injectionOf({ setCoachingIntent })}
      />,
    );

    await user.selectOptions(screen.getByRole("combobox"), "RESET_AFTER_ERROR");

    await waitFor(() => expect(screen.getByRole("combobox")).toHaveValue("RESET_AFTER_ERROR"));
    expect(setCoachingIntent).toHaveBeenCalledWith("MATCH", "match-1", "RESET_AFTER_ERROR", null);
    expect(setCoachingIntentActionMock).not.toHaveBeenCalled();
  });

  it("D: a rejected injected set shows the error and preserves the old selection", async () => {
    const user = userEvent.setup();
    const setCoachingIntent = vi.fn(async () => ({ success: false, error: "Fixture mutation rejected" }));
    render(
      <CoachingIntentSelector
        scopeType="MATCH"
        scopeId="match-1"
        currentIntent="TEAM_FIRST"
        currentIntentId="fixture-intent-1"
        injection={injectionOf({ setCoachingIntent })}
      />,
    );

    await user.selectOptions(screen.getByRole("combobox"), "RESET_AFTER_ERROR");

    await waitFor(() => expect(screen.getByText("Fixture mutation rejected")).toBeInTheDocument());
    expect(screen.getByRole("combobox")).toHaveValue("TEAM_FIRST");
    expect(setCoachingIntentActionMock).not.toHaveBeenCalled();
  });

  it("E: a thrown injected set is handled without an unhandled rejection and without fallback", async () => {
    const user = userEvent.setup();
    const setCoachingIntent = vi.fn(async () => {
      throw new Error("boom");
    });
    render(
      <CoachingIntentSelector
        scopeType="MATCH"
        scopeId="match-1"
        currentIntent="TEAM_FIRST"
        currentIntentId="fixture-intent-1"
        injection={injectionOf({ setCoachingIntent })}
      />,
    );

    await user.selectOptions(screen.getByRole("combobox"), "RESET_AFTER_ERROR");

    await waitFor(() => expect(screen.getByText("boom")).toBeInTheDocument());
    expect(screen.getByRole("combobox")).toHaveValue("TEAM_FIRST");
    expect(setCoachingIntentActionMock).not.toHaveBeenCalled();
  });

  it("F: a successful injected removal passes the correct id and clears the selection only after success", async () => {
    const user = userEvent.setup();
    const removeCoachingIntent = vi.fn(async () => ({ success: true }));
    render(
      <CoachingIntentSelector
        scopeType="MATCH"
        scopeId="match-1"
        currentIntent="TEAM_FIRST"
        currentIntentId="fixture-intent-1"
        injection={injectionOf({ removeCoachingIntent })}
      />,
    );

    await user.selectOptions(screen.getByRole("combobox"), "");

    await waitFor(() => expect(screen.getByRole("combobox")).toHaveValue(""));
    expect(removeCoachingIntent).toHaveBeenCalledWith("fixture-intent-1");
    expect(removeCoachingIntentActionMock).not.toHaveBeenCalled();
  });

  it("G: a rejected injected removal preserves the previous selection and shows the error", async () => {
    const user = userEvent.setup();
    const removeCoachingIntent = vi.fn(async () => ({ success: false, error: "Fixture removal rejected" }));
    render(
      <CoachingIntentSelector
        scopeType="MATCH"
        scopeId="match-1"
        currentIntent="TEAM_FIRST"
        currentIntentId="fixture-intent-1"
        injection={injectionOf({ removeCoachingIntent })}
      />,
    );

    await user.selectOptions(screen.getByRole("combobox"), "");

    await waitFor(() => expect(screen.getByText("Fixture removal rejected")).toBeInTheDocument());
    expect(screen.getByRole("combobox")).toHaveValue("TEAM_FIRST");
  });

  it("H: a thrown injected removal is handled without fallback", async () => {
    const user = userEvent.setup();
    const removeCoachingIntent = vi.fn(async () => {
      throw new Error("remove boom");
    });
    render(
      <CoachingIntentSelector
        scopeType="MATCH"
        scopeId="match-1"
        currentIntent="TEAM_FIRST"
        currentIntentId="fixture-intent-1"
        injection={injectionOf({ removeCoachingIntent })}
      />,
    );

    await user.selectOptions(screen.getByRole("combobox"), "");

    await waitFor(() => expect(screen.getByText("remove boom")).toBeInTheDocument());
    expect(screen.getByRole("combobox")).toHaveValue("TEAM_FIRST");
    expect(removeCoachingIntentActionMock).not.toHaveBeenCalled();
  });

  it("M: a pending operation disables the control and re-enables it after resolution", async () => {
    const user = userEvent.setup();
    const pending = deferred<{ success: boolean; error?: string }>();
    const setCoachingIntent = vi.fn(() => pending.promise);
    render(
      <CoachingIntentSelector scopeType="MATCH" scopeId="match-1" injection={injectionOf({ setCoachingIntent })} />,
    );

    await user.selectOptions(screen.getByRole("combobox"), "RESET_AFTER_ERROR");
    expect(screen.getByRole("combobox")).toBeDisabled();

    pending.resolve({ success: true });
    await waitFor(() => expect(screen.getByRole("combobox")).not.toBeDisabled());
    expect(screen.getByRole("combobox")).toHaveValue("RESET_AFTER_ERROR");
  });

  it("N: a pending mutation for a since-changed scope never applies its result to the new scope", async () => {
    const pending = deferred<{ success: boolean; error?: string }>();
    const setCoachingIntent = vi.fn(() => pending.promise);
    const injection = injectionOf({ setCoachingIntent });
    const user = userEvent.setup();

    const { rerender } = render(
      <CoachingIntentSelector scopeType="MATCH" scopeId="match-a" injection={injection} />,
    );
    await user.selectOptions(screen.getByRole("combobox"), "RESET_AFTER_ERROR");

    rerender(<CoachingIntentSelector scopeType="MATCH" scopeId="match-b" injection={injection} />);
    expect(screen.getByRole("combobox")).toHaveValue("");

    pending.resolve({ success: true });
    await Promise.resolve();
    await Promise.resolve();

    expect(screen.getByRole("combobox")).toHaveValue("");
  });

  it("O: an inherited intent (no match-scoped id) cannot be removed and fabricates no id", async () => {
    const removeCoachingIntent = vi.fn(async () => ({ success: true }));
    const user = userEvent.setup();
    render(
      <CoachingIntentSelector
        scopeType="MATCH"
        scopeId="match-1"
        currentIntent="TEAM_FIRST"
        injection={injectionOf({ removeCoachingIntent })}
      />,
    );

    await user.selectOptions(screen.getByRole("combobox"), "");

    expect(removeCoachingIntent).not.toHaveBeenCalled();
    expect(removeCoachingIntentActionMock).not.toHaveBeenCalled();
  });

  it("P: a newly allocated but equivalent injection object does not itself trigger any action", async () => {
    const setCoachingIntent = vi.fn(async () => ({ success: true }));
    const removeCoachingIntent = vi.fn(async () => ({ success: true }));

    const { rerender } = render(
      <CoachingIntentSelector
        scopeType="MATCH"
        scopeId="match-1"
        injection={{ actions: { setCoachingIntent, removeCoachingIntent } }}
      />,
    );

    rerender(
      <CoachingIntentSelector
        scopeType="MATCH"
        scopeId="match-1"
        injection={{ actions: { setCoachingIntent, removeCoachingIntent } }}
      />,
    );

    await Promise.resolve();
    expect(setCoachingIntent).not.toHaveBeenCalled();
    expect(removeCoachingIntent).not.toHaveBeenCalled();
  });

  it("Q: legacy override props still route to the supplied handlers with no production call", async () => {
    const user = userEvent.setup();
    const setCoachingIntentCommand = vi.fn(async () => ({ success: true }));
    const removeCoachingIntentCommand = vi.fn(async () => ({ success: true }));
    render(
      <CoachingIntentSelector
        scopeType="MATCH"
        scopeId="match-1"
        currentIntent="TEAM_FIRST"
        currentIntentId="fixture-intent-1"
        setCoachingIntentCommand={setCoachingIntentCommand}
        removeCoachingIntentCommand={removeCoachingIntentCommand}
      />,
    );

    await user.selectOptions(screen.getByRole("combobox"), "RESET_AFTER_ERROR");
    await waitFor(() => expect(setCoachingIntentCommand).toHaveBeenCalledWith("MATCH", "match-1", "RESET_AFTER_ERROR", null));

    await user.selectOptions(screen.getByRole("combobox"), "");
    await waitFor(() => expect(removeCoachingIntentCommand).toHaveBeenCalledWith("fixture-intent-1"));

    expect(setCoachingIntentActionMock).not.toHaveBeenCalled();
    expect(removeCoachingIntentActionMock).not.toHaveBeenCalled();
  });

});

describe("CoachingIntentSelector — fail-closed validation (Gate G G2)", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.mocked(console.error).mockRestore();
  });

  it("I: a set-only legacy override fails closed before any mutation can occur", () => {
    const setCoachingIntentCommand = vi.fn(async () => ({ success: true }));

    render(
      <CaptureError>
        <CoachingIntentSelector scopeType="MATCH" scopeId="match-1" setCoachingIntentCommand={setCoachingIntentCommand} />
      </CaptureError>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(/must both be supplied together/i);
    expect(setCoachingIntentCommand).not.toHaveBeenCalled();
    expect(setCoachingIntentActionMock).not.toHaveBeenCalled();
  });

  it("J: a remove-only legacy override fails closed before any mutation can occur", () => {
    const removeCoachingIntentCommand = vi.fn(async () => ({ success: true }));

    render(
      <CaptureError>
        <CoachingIntentSelector scopeType="MATCH" scopeId="match-1" removeCoachingIntentCommand={removeCoachingIntentCommand} />
      </CaptureError>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(/must both be supplied together/i);
    expect(removeCoachingIntentCommand).not.toHaveBeenCalled();
    expect(removeCoachingIntentActionMock).not.toHaveBeenCalled();
  });

  it("K: an incomplete new-style injection object is rejected with no production call", () => {
    const incomplete = { actions: { setCoachingIntent: vi.fn() } } as unknown as CoachingIntentInjection;

    render(
      <CaptureError>
        <CoachingIntentSelector scopeType="MATCH" scopeId="match-1" injection={incomplete} />
      </CaptureError>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(/injection is incomplete/i);
    expect(setCoachingIntentActionMock).not.toHaveBeenCalled();
    expect(removeCoachingIntentActionMock).not.toHaveBeenCalled();
  });

  it("L1: removing `injection` from a mounted selector throws rather than switching to production", () => {
    const injection = injectionOf();
    const { rerender } = render(
      <CaptureError>
        <CoachingIntentSelector scopeType="MATCH" scopeId="match-1" injection={injection} />
      </CaptureError>,
    );
    expect(screen.getByRole("combobox")).toBeInTheDocument();

    rerender(
      <CaptureError>
        <CoachingIntentSelector scopeType="MATCH" scopeId="match-1" />
      </CaptureError>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(/cannot switch mutation source after mount/i);
    expect(setCoachingIntentActionMock).not.toHaveBeenCalled();
    expect(removeCoachingIntentActionMock).not.toHaveBeenCalled();
  });

  it("L2: adding `injection` to a mounted production selector throws rather than switching to injected", () => {
    const { rerender } = render(
      <CaptureError>
        <CoachingIntentSelector scopeType="MATCH" scopeId="match-2" />
      </CaptureError>,
    );
    expect(screen.getByRole("combobox")).toBeInTheDocument();

    rerender(
      <CaptureError>
        <CoachingIntentSelector scopeType="MATCH" scopeId="match-2" injection={injectionOf()} />
      </CaptureError>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(/cannot switch mutation source after mount/i);
    expect(setCoachingIntentActionMock).not.toHaveBeenCalled();
    expect(removeCoachingIntentActionMock).not.toHaveBeenCalled();
  });

  it("L3: switching from the legacy override pair to the new `injection` prop (without remounting) throws", () => {
    const legacySet = vi.fn(async () => ({ success: true }));
    const legacyRemove = vi.fn(async () => ({ success: true }));
    const { rerender } = render(
      <CaptureError>
        <CoachingIntentSelector
          scopeType="MATCH"
          scopeId="match-3"
          setCoachingIntentCommand={legacySet}
          removeCoachingIntentCommand={legacyRemove}
        />
      </CaptureError>,
    );
    expect(screen.getByRole("combobox")).toBeInTheDocument();

    rerender(
      <CaptureError>
        <CoachingIntentSelector scopeType="MATCH" scopeId="match-3" injection={injectionOf()} />
      </CaptureError>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(/cannot switch mutation source after mount/i);
    expect(setCoachingIntentActionMock).not.toHaveBeenCalled();
    expect(removeCoachingIntentActionMock).not.toHaveBeenCalled();
  });

  it("L4: switching from the new `injection` prop to the legacy override pair (without remounting) throws", () => {
    const { rerender } = render(
      <CaptureError>
        <CoachingIntentSelector scopeType="MATCH" scopeId="match-4" injection={injectionOf()} />
      </CaptureError>,
    );
    expect(screen.getByRole("combobox")).toBeInTheDocument();

    rerender(
      <CaptureError>
        <CoachingIntentSelector
          scopeType="MATCH"
          scopeId="match-4"
          setCoachingIntentCommand={vi.fn(async () => ({ success: true }))}
          removeCoachingIntentCommand={vi.fn(async () => ({ success: true }))}
        />
      </CaptureError>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(/cannot switch mutation source after mount/i);
    expect(setCoachingIntentActionMock).not.toHaveBeenCalled();
    expect(removeCoachingIntentActionMock).not.toHaveBeenCalled();
  });

  it("L5: re-rendering the legacy pair with newly allocated handler functions remains valid (same source kind)", async () => {
    const user = userEvent.setup();
    const legacySetA = vi.fn(async () => ({ success: true }));
    const legacyRemoveA = vi.fn(async () => ({ success: true }));
    const { rerender } = render(
      <CoachingIntentSelector
        scopeType="MATCH"
        scopeId="match-5"
        setCoachingIntentCommand={legacySetA}
        removeCoachingIntentCommand={legacyRemoveA}
      />,
    );

    const legacySetB = vi.fn(async () => ({ success: true }));
    const legacyRemoveB = vi.fn(async () => ({ success: true }));
    rerender(
      <CoachingIntentSelector
        scopeType="MATCH"
        scopeId="match-5"
        setCoachingIntentCommand={legacySetB}
        removeCoachingIntentCommand={legacyRemoveB}
      />,
    );

    // The rerender itself (new function identities) triggers nothing.
    expect(legacySetA).not.toHaveBeenCalled();
    expect(legacySetB).not.toHaveBeenCalled();

    await user.selectOptions(screen.getByRole("combobox"), "RESET_AFTER_ERROR");

    await waitFor(() => expect(legacySetB).toHaveBeenCalledWith("MATCH", "match-5", "RESET_AFTER_ERROR", null));
    expect(legacySetA).not.toHaveBeenCalled();
    expect(setCoachingIntentActionMock).not.toHaveBeenCalled();
  });

  it("rejects supplying both `injection` and a legacy override as an ambiguous combination", () => {
    render(
      <CaptureError>
        <CoachingIntentSelector
          scopeType="MATCH"
          scopeId="match-1"
          injection={injectionOf()}
          setCoachingIntentCommand={vi.fn(async () => ({ success: true }))}
        />
      </CaptureError>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(/supply either `injection` or the legacy/i);
    expect(setCoachingIntentActionMock).not.toHaveBeenCalled();
  });
});
