import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "@/lib/theme/theme-provider";
import { E06RulesEdgeView } from "../rules-edge/e06-rules-edge-view";
import { buildE06Fixture, emptyRotationPaths, invalidNumericRules, warningBothRules } from "../shared/e06-fixture-data";

const fixture = buildE06Fixture("GATE-E-W6-E06-RULES-EDGE");
const emptyPathsFixture = { ...fixture, rotationPaths: emptyRotationPaths };

function renderView() {
  return render(
    <ThemeProvider>
      <E06RulesEdgeView fixture={fixture} invalidNumeric={invalidNumericRules} warning={warningBothRules} emptyPathsFixture={emptyPathsFixture} />
    </ThemeProvider>,
  );
}

describe("Gate E W6 — E06-RULES-EDGE (real canonical validators, local-only)", () => {
  let fetchSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    fetchSpy = vi.spyOn(globalThis, "fetch");
  });

  afterEach(() => {
    fetchSpy.mockRestore();
  });

  it("scenario A shows both negative-value errors on load, and correcting both clears them", async () => {
    const user = userEvent.setup();
    renderView();
    expect(screen.getAllByText(/must not be negative/).length).toBe(2);
    const spacingInput = screen.getByLabelText("Min days between matches");
    const thresholdInput = screen.getByLabelText("Warning threshold");
    await user.clear(spacingInput);
    await user.type(spacingInput, "3");
    await user.clear(thresholdInput);
    await user.type(thresholdInput, "3");
    expect(screen.getByText(/Valid\. Nothing was saved/)).toBeInTheDocument();
  });

  it("scenario B shows warnings, not errors, for concerning-but-valid values", async () => {
    const user = userEvent.setup();
    renderView();
    await user.click(screen.getByText("B · Valid but concerning"));
    expect(screen.getAllByText(/Warning ·/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/must not be negative/)).not.toBeInTheDocument();
  });

  it("scenario C rejects same-team source/destination on load and accepts a correction", async () => {
    const user = userEvent.setup();
    renderView();
    await user.click(screen.getByText("C · Invalid rotation path"));
    await user.click(screen.getByRole("button", { name: "Validate this path" }));
    expect(screen.getByText(/must be different/)).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("To team (target)"), "team-w6-wolves");
    await user.click(screen.getByRole("button", { name: "Validate this path" }));
    expect(screen.queryByText(/must be different/)).not.toBeInTheDocument();
  });

  it("scenario D renders a truthful empty state with zero invented relationships", async () => {
    const user = userEvent.setup();
    renderView();
    await user.click(screen.getByText("D · Empty state"));
    expect(screen.getByText("No rotation paths configured")).toBeInTheDocument();
  });

  it("scenario E: the real exported envelope shape fails validation, and the flat shape passes — never calling fetch", async () => {
    const user = userEvent.setup();
    renderView();
    await user.click(screen.getByText("E · Import validation"));
    await user.click(screen.getByRole("button", { name: "Validate (local only)" }));
    expect(screen.getByText(/name:/, { exact: false })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Load flat (importable) shape" }));
    await user.click(screen.getByRole("button", { name: "Validate (local only)" }));
    expect(screen.getByText(/Valid against/)).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("scenario E: broken JSON produces a parse error, never a false success", async () => {
    const user = userEvent.setup();
    renderView();
    await user.click(screen.getByText("E · Import validation"));
    await user.click(screen.getByRole("button", { name: "Load broken JSON" }));
    await user.click(screen.getByRole("button", { name: "Validate (local only)" }));
    expect(screen.getByText(/Invalid JSON/)).toBeInTheDocument();
  });
});
