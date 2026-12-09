import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PlayerPositionMapWidget } from "../player-position-map-widget";
import type { TouchlinePositionMapEntry } from "@/components/touchline/pitch/touchline-position-map";

/**
 * AU-D1a (Gate G) verification: the production `PlayerPositionMapWidget`/`TouchlinePositionMap`
 * pairing had no dedicated component test — only a UI Lab fixture page mounted it. This covers
 * the real production component directly: both `layout` modes, keyboard/pointer position
 * selection and its accessible state, and the honest empty-evidence state (no fabricated dot).
 */
const AGREEING_POSITIONS: TouchlinePositionMapEntry[] = [
  { positionCode: "CB", positionLabel: "Centre Back", rank: 1, supportBand: "STRONGEST", confidence: "HIGH" },
  { positionCode: "RB", positionLabel: "Right Back", rank: 2, supportBand: "ESTABLISHED", confidence: "LOW" },
];

describe("PlayerPositionMapWidget — default layout (Player Detail Overview)", () => {
  it("renders the effective-position-profile frame and a rank label per position", () => {
    render(<PlayerPositionMapWidget positions={AGREEING_POSITIONS} />);
    expect(screen.getByText("Effective position profile")).toBeInTheDocument();
    expect(screen.getByText("Centre Back")).toBeInTheDocument();
    expect(screen.getByText("Primary")).toBeInTheDocument();
    expect(screen.getByText("Right Back")).toBeInTheDocument();
    expect(screen.getByText("Secondary")).toBeInTheDocument();
  });

  it("renders no placeholder dot and an honest empty message when no position has legitimate support", () => {
    render(<PlayerPositionMapWidget positions={[]} />);
    expect(screen.getByText("No position evidence recorded yet.")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("exposes each position dot with an accessible name combining label, rank, support, and confidence", () => {
    render(<PlayerPositionMapWidget positions={AGREEING_POSITIONS} />);
    expect(screen.getByRole("button", { name: /Centre Back, Primary, strongest support, high confidence/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Right Back, Secondary, established support, low confidence/ })).toBeInTheDocument();
  });

  it("toggles selected state and reveals the support/confidence description on click, then hides it again", async () => {
    const user = userEvent.setup();
    render(<PlayerPositionMapWidget positions={AGREEING_POSITIONS} />);
    const cbDot = screen.getByRole("button", { name: /Centre Back/ });

    expect(cbDot).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByText(/centre back: strongest support, high confidence/i, { selector: "p" })).toBeNull();

    await user.click(cbDot);
    expect(cbDot).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(/centre back: strongest support, high confidence/i, { selector: "p" })).toBeInTheDocument();

    await user.click(cbDot);
    expect(cbDot).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByText(/centre back: strongest support, high confidence/i, { selector: "p" })).toBeNull();
  });

  it("selects a position dot via keyboard alone (Tab then Enter)", async () => {
    const user = userEvent.setup();
    render(<PlayerPositionMapWidget positions={AGREEING_POSITIONS} />);
    const rbDot = screen.getByRole("button", { name: /Right Back/ });

    await user.tab();
    await user.tab();
    expect(rbDot).toHaveFocus();

    await user.keyboard("{Enter}");
    expect(rbDot).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(/right back: established support, low confidence/i, { selector: "p" })).toBeInTheDocument();
  });
});

describe("PlayerPositionMapWidget — compact layout (Players Overview inspector)", () => {
  it("renders the position list and pitch without the default layout's own card frame/title", () => {
    render(<PlayerPositionMapWidget positions={AGREEING_POSITIONS} layout="compact" />);
    expect(screen.queryByText("Effective position profile")).toBeNull();
    expect(screen.getByText("Centre Back")).toBeInTheDocument();
    expect(screen.getByText("Primary")).toBeInTheDocument();
  });

  it("supports the same selection interaction and honest empty state as the default layout", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<PlayerPositionMapWidget positions={AGREEING_POSITIONS} layout="compact" />);
    const cbDot = screen.getByRole("button", { name: /Centre Back/ });

    await user.click(cbDot);
    expect(screen.getByText(/centre back: strongest support, high confidence/i, { selector: "p" })).toBeInTheDocument();

    rerender(<PlayerPositionMapWidget positions={[]} layout="compact" />);
    expect(screen.getByText("No position evidence recorded yet.")).toBeInTheDocument();
  });
});
