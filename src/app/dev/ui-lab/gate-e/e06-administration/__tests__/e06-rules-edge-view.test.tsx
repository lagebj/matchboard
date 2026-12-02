import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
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

  // PR #866 remediation — E06-R1: raw-input parsing in the edge scenarios themselves.
  describe("E06-R1 — raw numeric input parsing in scenario A", () => {
    it("clearing a field is reported as required, never silently treated as a valid 0", async () => {
      const user = userEvent.setup();
      renderView();
      const spacingInput = screen.getByLabelText("Min days between matches");
      await user.clear(spacingInput);
      expect(screen.getByText("This field is required.")).toBeInTheDocument();
      expect(screen.queryByText(/Valid\. Nothing was saved/)).not.toBeInTheDocument();
    });

    it("fractional input is rejected as not a whole number", async () => {
      const user = userEvent.setup();
      renderView();
      const spacingInput = screen.getByLabelText("Min days between matches");
      await user.clear(spacingInput);
      await user.type(spacingInput, "3.5");
      expect(screen.getByText(/Enter a whole number/)).toBeInTheDocument();
    });

    it("a domain error on the syntactically-valid field is still shown while the other field is malformed", async () => {
      const user = userEvent.setup();
      renderView();
      const spacingInput = screen.getByLabelText("Min days between matches");
      await user.clear(spacingInput);
      await user.type(spacingInput, "3.5"); // malformed
      // Warning threshold starts at -2 (invalidNumericRules) — already domain-invalid on its own.
      expect(screen.getByText(/Enter a whole number/)).toBeInTheDocument();
      expect(screen.getByText(/Warning threshold must not be negative/)).toBeInTheDocument();
    });
  });

  // PR #866 remediation — E06-R2: validation feedback must always describe the current input.
  describe("E06-R2 — stale feedback invalidation", () => {
    it("scenario C: changing the destination without re-validating clears a previously accepted result", async () => {
      const user = userEvent.setup();
      renderView();
      await user.click(screen.getByText("C · Invalid rotation path"));
      await user.selectOptions(screen.getByLabelText("To team (target)"), "team-w6-wolves");
      await user.click(screen.getByRole("button", { name: "Validate this path" }));
      expect(screen.getByText(/Would be accepted/)).toBeInTheDocument();
      await user.selectOptions(screen.getByLabelText("To team (target)"), "team-w6-hawks");
      expect(screen.queryByText(/Would be accepted/)).not.toBeInTheDocument();
    });

    it("scenario C: changing the role without re-validating clears a previously shown error", async () => {
      const user = userEvent.setup();
      renderView();
      await user.click(screen.getByText("C · Invalid rotation path"));
      await user.click(screen.getByRole("button", { name: "Validate this path" }));
      expect(screen.getByText(/must be different/)).toBeInTheDocument();
      await user.selectOptions(screen.getByLabelText("Role"), "DEVELOPMENT");
      expect(screen.queryByText(/must be different/)).not.toBeInTheDocument();
    });

    it("scenario C: no rotation path is ever actually created by this validate-only scenario", async () => {
      const user = userEvent.setup();
      renderView();
      await user.click(screen.getByText("C · Invalid rotation path"));
      await user.selectOptions(screen.getByLabelText("To team (target)"), "team-w6-wolves");
      await user.click(screen.getByRole("button", { name: "Validate this path" }));
      expect(screen.getByText("Would be accepted. No rotation path was created.")).toBeInTheDocument();
    });

    it("scenario E: before any Validate click, the draft is shown as not yet validated, with no stale claim", async () => {
      const user = userEvent.setup();
      renderView();
      await user.click(screen.getByText("E · Import validation"));
      expect(screen.getByText(/Not yet validated/)).toBeInTheDocument();
      expect(screen.queryByText(/Valid against/)).not.toBeInTheDocument();
    });

    it("scenario E: editing the pasted JSON after a successful validation clears the stale success", async () => {
      const user = userEvent.setup();
      renderView();
      await user.click(screen.getByText("E · Import validation"));
      await user.click(screen.getByRole("button", { name: "Load flat (importable) shape" }));
      await user.click(screen.getByRole("button", { name: "Validate (local only)" }));
      expect(screen.getByText(/Valid against/)).toBeInTheDocument();
      await user.type(screen.getByLabelText("Pasted rule configuration JSON"), "x");
      expect(screen.queryByText(/Valid against/)).not.toBeInTheDocument();
      expect(screen.getByText(/Not yet validated/)).toBeInTheDocument();
    });

    it("scenario E: editing the pasted JSON after a parse error clears the stale error", async () => {
      const user = userEvent.setup();
      renderView();
      await user.click(screen.getByText("E · Import validation"));
      await user.click(screen.getByRole("button", { name: "Load broken JSON" }));
      await user.click(screen.getByRole("button", { name: "Validate (local only)" }));
      expect(screen.getByText(/Invalid JSON/)).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Load flat (importable) shape" }));
      expect(screen.queryByText(/Invalid JSON/)).not.toBeInTheDocument();
    });

    it("scenario E: loading the real export envelope after a prior success clears that stale success", async () => {
      const user = userEvent.setup();
      renderView();
      await user.click(screen.getByText("E · Import validation"));
      await user.click(screen.getByRole("button", { name: "Load flat (importable) shape" }));
      await user.click(screen.getByRole("button", { name: "Validate (local only)" }));
      expect(screen.getByText(/Valid against/)).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Load real export shape" }));
      expect(screen.queryByText(/Valid against/)).not.toBeInTheDocument();
      expect(fetchSpy).not.toHaveBeenCalled();
    });
  });

  // PR #866 remediation — E06-R3: synthetic export timestamps use the fixed fixture clock.
  describe("E06-R3 — deterministic synthetic export timestamp", () => {
    it("the real export shape uses the fixture's fixed reference time, not the current clock", async () => {
      const user = userEvent.setup();
      renderView();
      await user.click(screen.getByText("E · Import validation"));
      const textarea = screen.getByLabelText("Pasted rule configuration JSON") as HTMLTextAreaElement;
      const exported = JSON.parse(textarea.value);
      expect(exported.exportedAt).toBe(fixture.identity.fixedDateTimeUtc);
    });

    it("stays identical even when the real clock advances between renders — proving it is not Date.now()-derived", () => {
      vi.useFakeTimers();
      try {
        vi.setSystemTime(new Date("2026-12-01T00:00:00.000Z"));
        const first = render(
          <ThemeProvider>
            <E06RulesEdgeView fixture={fixture} invalidNumeric={invalidNumericRules} warning={warningBothRules} emptyPathsFixture={emptyPathsFixture} />
          </ThemeProvider>,
        );
        fireEvent.click(within(first.container).getByText("E · Import validation"));
        const firstTextarea = within(first.container).getByLabelText("Pasted rule configuration JSON") as HTMLTextAreaElement;
        const firstExportedAt = JSON.parse(firstTextarea.value).exportedAt;
        first.unmount();

        vi.setSystemTime(new Date("2026-12-15T12:30:00.000Z"));
        const second = render(
          <ThemeProvider>
            <E06RulesEdgeView fixture={fixture} invalidNumeric={invalidNumericRules} warning={warningBothRules} emptyPathsFixture={emptyPathsFixture} />
          </ThemeProvider>,
        );
        fireEvent.click(within(second.container).getByText("E · Import validation"));
        const secondTextarea = within(second.container).getByLabelText("Pasted rule configuration JSON") as HTMLTextAreaElement;
        const secondExportedAt = JSON.parse(secondTextarea.value).exportedAt;
        second.unmount();

        expect(firstExportedAt).toBe(secondExportedAt);
        expect(firstExportedAt).toBe(fixture.identity.fixedDateTimeUtc);
      } finally {
        vi.useRealTimers();
      }
    });

    it("retains the real canonical envelope structure and is still rejected by validateImportedRuleConfig() at the root", async () => {
      const user = userEvent.setup();
      renderView();
      await user.click(screen.getByText("E · Import validation"));
      const textarea = screen.getByLabelText("Pasted rule configuration JSON") as HTMLTextAreaElement;
      const exported = JSON.parse(textarea.value);
      expect(exported).toHaveProperty("version");
      expect(exported).toHaveProperty("rules");
      expect(exported.rules).toHaveProperty("name");
      await user.click(screen.getByRole("button", { name: "Validate (local only)" }));
      expect(screen.getByText(/name:/, { exact: false })).toBeInTheDocument();
    });
  });

  // PR #866 remediation — E06-R4: accessible field-error relationships.
  describe("E06-R4 — accessible error relationships", () => {
    it("scenario A: an invalid field exposes aria-invalid with a resolvable aria-describedby", async () => {
      const user = userEvent.setup();
      renderView();
      const spacingInput = screen.getByLabelText("Min days between matches");
      expect(spacingInput).toHaveAttribute("aria-invalid", "true");
      const describedBy = spacingInput.getAttribute("aria-describedby");
      expect(describedBy).toBeTruthy();
      expect(document.getElementById(describedBy!)).not.toBeNull();
      await user.clear(spacingInput);
      await user.type(spacingInput, "3");
      expect(spacingInput).toHaveAttribute("aria-invalid", "false");
      expect(spacingInput).not.toHaveAttribute("aria-describedby");
    });

    it("scenario C: the error is referenced from the relevant selects via aria-describedby", async () => {
      const user = userEvent.setup();
      renderView();
      await user.click(screen.getByText("C · Invalid rotation path"));
      await user.click(screen.getByRole("button", { name: "Validate this path" }));
      const fromSelect = screen.getByLabelText("From team (source)");
      const describedBy = fromSelect.getAttribute("aria-describedby");
      expect(describedBy).toBeTruthy();
      expect(document.getElementById(describedBy!)?.textContent).toMatch(/must be different/);
    });
  });
});
