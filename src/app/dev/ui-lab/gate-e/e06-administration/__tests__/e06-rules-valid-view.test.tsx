import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "@/lib/theme/theme-provider";
import { E06RulesValidView } from "../rules-valid/e06-rules-valid-view";
import { buildE06Fixture } from "../shared/e06-fixture-data";

const fixture = buildE06Fixture("GATE-E-W6-E06-RULES-VALID");

function renderView() {
  return render(
    <ThemeProvider>
      <E06RulesValidView fixture={fixture} />
    </ThemeProvider>,
  );
}

describe("Gate E W6 — E06-RULES-VALID (local-only save/cancel/create, no production mutation)", () => {
  let fetchSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    fetchSpy = vi.spyOn(globalThis, "fetch");
  });

  afterEach(() => {
    fetchSpy.mockRestore();
  });

  it("editing a value and saving updates local state and shows the preview-only confirmation, never calling fetch", async () => {
    const user = userEvent.setup();
    renderView();
    const spacingInput = screen.getByLabelText("Min days between matches");
    await user.clear(spacingInput);
    await user.type(spacingInput, "4");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByText(/Updated in this preview only/)).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("cancel restores the previous values and clears the dirty state", async () => {
    const user = userEvent.setup();
    renderView();
    const spacingInput = screen.getByLabelText("Min days between matches") as HTMLInputElement;
    await user.clear(spacingInput);
    await user.type(spacingInput, "9");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(spacingInput.value).toBe(String(fixture.rules.minDaysBetweenAnyMatches));
  });

  it("a negative value blocks Save and shows the real canonical error", async () => {
    const user = userEvent.setup();
    renderView();
    const spacingInput = screen.getByLabelText("Min days between matches");
    await user.clear(spacingInput);
    await user.type(spacingInput, "-1");
    expect(screen.getByText(/must not be negative/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  });

  it("creating a valid rotation path adds it to the list without calling fetch", async () => {
    const user = userEvent.setup();
    renderView();
    await user.selectOptions(screen.getByLabelText("From team (source)"), "team-w6-hawks");
    await user.selectOptions(screen.getByLabelText("To team (target)"), "team-w6-wolves");
    await user.selectOptions(screen.getByLabelText("Role"), "BACKFILL");
    await user.click(screen.getByRole("button", { name: "Create rotation path" }));
    expect(screen.getByText(/Added in this preview only/)).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("rejects a duplicate source/destination/role combination and preserves the entered values", async () => {
    const user = userEvent.setup();
    renderView();
    const existing = fixture.rotationPaths[0];
    await user.selectOptions(screen.getByLabelText("From team (source)"), existing.fromTeamId);
    await user.selectOptions(screen.getByLabelText("To team (target)"), existing.toTeamId);
    await user.selectOptions(screen.getByLabelText("Role"), existing.role);
    await user.click(screen.getByRole("button", { name: "Create rotation path" }));
    expect(screen.getByText(/already exists/)).toBeInTheDocument();
    expect((screen.getByLabelText("From team (source)") as HTMLSelectElement).value).toBe(existing.fromTeamId);
  });

  it("rejects the same team as source and destination", async () => {
    const user = userEvent.setup();
    renderView();
    await user.selectOptions(screen.getByLabelText("From team (source)"), "team-w6-lions");
    await user.selectOptions(screen.getByLabelText("To team (target)"), "team-w6-lions");
    await user.click(screen.getByRole("button", { name: "Create rotation path" }));
    expect(screen.getByText(/must be different/)).toBeInTheDocument();
  });

  // PR #866 remediation — E06-R1: raw-input parsing, strictly separate from canonical validation.
  describe("E06-R1 — raw numeric input parsing", () => {
    it("clearing a saved value is reported as a required field, not silently coerced to 0 and left saveable", async () => {
      const user = userEvent.setup();
      renderView();
      const spacingInput = screen.getByLabelText("Min days between matches");
      await user.clear(spacingInput);
      expect(screen.getByText("This field is required.")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    });

    it("fractional input is rejected as not a whole number and blocks Save", async () => {
      const user = userEvent.setup();
      renderView();
      const spacingInput = screen.getByLabelText("Min days between matches");
      await user.clear(spacingInput);
      await user.type(spacingInput, "1.5");
      expect(screen.getByText(/whole number/)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    });

    it("correcting an invalid value makes Save available and the committed value matches what was typed", async () => {
      const user = userEvent.setup();
      renderView();
      const spacingInput = screen.getByLabelText("Min days between matches");
      await user.clear(spacingInput);
      expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
      await user.type(spacingInput, "5");
      expect(screen.getByRole("button", { name: "Save" })).toBeEnabled();
      await user.click(screen.getByRole("button", { name: "Save" }));
      expect(screen.getByText(/Updated in this preview only/)).toBeInTheDocument();
      expect((spacingInput as HTMLInputElement).value).toBe("5");
    });

    it("cancel after an invalid edit restores the exact previously saved values and clears the error", async () => {
      const user = userEvent.setup();
      renderView();
      const spacingInput = screen.getByLabelText("Min days between matches") as HTMLInputElement;
      await user.clear(spacingInput);
      await user.type(spacingInput, "1.5");
      await user.click(screen.getByRole("button", { name: "Cancel" }));
      expect(spacingInput.value).toBe(String(fixture.rules.minDaysBetweenAnyMatches));
      expect(screen.queryByText(/whole number/)).not.toBeInTheDocument();
    });

    it("Save remains blocked while either required field is malformed, even if the other is valid", async () => {
      const user = userEvent.setup();
      renderView();
      const thresholdInput = screen.getByLabelText("Warning threshold");
      await user.clear(thresholdInput);
      expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    });

    it("a domain error on a syntactically-valid field is still shown even while the other field is malformed", async () => {
      const user = userEvent.setup();
      renderView();
      const spacingInput = screen.getByLabelText("Min days between matches");
      const thresholdInput = screen.getByLabelText("Warning threshold");
      await user.clear(spacingInput); // malformed (required-field error)
      await user.clear(thresholdInput);
      await user.type(thresholdInput, "-2"); // syntactically valid, domain-invalid
      expect(screen.getByText("This field is required.")).toBeInTheDocument();
      expect(screen.getByText(/Warning threshold must not be negative/)).toBeInTheDocument();
    });
  });

  // PR #866 remediation — E06-R2.C: local-save and rotation-path feedback must describe the
  // current draft, never a stale previous action.
  describe("E06-R2 — feedback invalidation on edit", () => {
    it("editing a field after a successful save clears the previous save confirmation", async () => {
      const user = userEvent.setup();
      renderView();
      const spacingInput = screen.getByLabelText("Min days between matches");
      await user.clear(spacingInput);
      await user.type(spacingInput, "4");
      await user.click(screen.getByRole("button", { name: "Save" }));
      expect(screen.getByText(/Updated in this preview only/)).toBeInTheDocument();
      await user.clear(spacingInput);
      await user.type(spacingInput, "5");
      expect(screen.queryByText(/Updated in this preview only/)).not.toBeInTheDocument();
    });

    it("changing the rotation-path draft after a validation error clears the stale error", async () => {
      const user = userEvent.setup();
      renderView();
      await user.selectOptions(screen.getByLabelText("From team (source)"), "team-w6-lions");
      await user.selectOptions(screen.getByLabelText("To team (target)"), "team-w6-lions");
      await user.click(screen.getByRole("button", { name: "Create rotation path" }));
      expect(screen.getByText(/must be different/)).toBeInTheDocument();
      await user.selectOptions(screen.getByLabelText("To team (target)"), "team-w6-wolves");
      expect(screen.queryByText(/must be different/)).not.toBeInTheDocument();
    });

    it("starting a new rotation-path draft after a successful creation clears the previous creation confirmation", async () => {
      const user = userEvent.setup();
      renderView();
      await user.selectOptions(screen.getByLabelText("From team (source)"), "team-w6-hawks");
      await user.selectOptions(screen.getByLabelText("To team (target)"), "team-w6-wolves");
      await user.selectOptions(screen.getByLabelText("Role"), "BACKFILL");
      await user.click(screen.getByRole("button", { name: "Create rotation path" }));
      expect(screen.getByText(/Added in this preview only/)).toBeInTheDocument();
      await user.selectOptions(screen.getByLabelText("From team (source)"), "team-w6-lions");
      expect(screen.queryByText(/Added in this preview only/)).not.toBeInTheDocument();
    });
  });

  // PR #866 remediation — E06-R4: field errors are accessibly linked to their inputs.
  describe("E06-R4 — accessible error relationships", () => {
    it("an invalid numeric field exposes aria-invalid and a matching aria-describedby referencing a real element", async () => {
      const user = userEvent.setup();
      renderView();
      const spacingInput = screen.getByLabelText("Min days between matches");
      await user.clear(spacingInput);
      await user.type(spacingInput, "-1");
      expect(spacingInput).toHaveAttribute("aria-invalid", "true");
      const describedBy = spacingInput.getAttribute("aria-describedby");
      expect(describedBy).toBeTruthy();
      expect(document.getElementById(describedBy!)).not.toBeNull();
      expect(document.getElementById(describedBy!)?.textContent).toMatch(/must not be negative/);
    });

    it("correcting the value removes the aria-invalid state and the obsolete description reference", async () => {
      const user = userEvent.setup();
      renderView();
      const spacingInput = screen.getByLabelText("Min days between matches");
      await user.clear(spacingInput);
      await user.type(spacingInput, "-1");
      expect(spacingInput).toHaveAttribute("aria-invalid", "true");
      await user.clear(spacingInput);
      await user.type(spacingInput, "3");
      expect(spacingInput).toHaveAttribute("aria-invalid", "false");
      expect(spacingInput).not.toHaveAttribute("aria-describedby");
    });
  });

  // PR #866 remediation — E06-R5: dirty state and Save must use the parsed *numeric* value,
  // never the raw text, so a reformatted-but-equal value never looks dirty and a successful
  // Save of a reformatted value never leaves the form stuck looking unsaved.
  describe("E06-R5 — semantic dirty-state consistency", () => {
    it("a zero-padded re-entry of the same saved value ('03' for saved 3) is not dirty and Save stays disabled", async () => {
      const user = userEvent.setup();
      renderView();
      const spacingInput = screen.getByLabelText("Min days between matches");
      await user.clear(spacingInput);
      await user.type(spacingInput, "03");
      expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
      expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
      expect(screen.queryByText(/unsaved edit/)).not.toBeInTheDocument();
    });

    it("saving a zero-padded different value ('004') commits 4, normalises the input to '4', and clears dirty state", async () => {
      const user = userEvent.setup();
      renderView();
      const spacingInput = screen.getByLabelText("Min days between matches") as HTMLInputElement;
      await user.clear(spacingInput);
      await user.type(spacingInput, "004");
      expect(screen.getByRole("button", { name: "Save" })).toBeEnabled();
      await user.click(screen.getByRole("button", { name: "Save" }));
      expect(spacingInput.value).toBe("4");
      expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
      expect(screen.getByText(/Updated in this preview only/)).toBeInTheDocument();
    });

    it("a zero-padded zero ('000') is dirty, valid, saveable, triggers the zero-threshold warning, and normalises to '0' after Save", async () => {
      const user = userEvent.setup();
      renderView();
      const thresholdInput = screen.getByLabelText("Warning threshold") as HTMLInputElement;
      await user.clear(thresholdInput);
      await user.type(thresholdInput, "000");
      expect(screen.getByText(/Warning threshold of 0 means any warning blocks finalization/)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Save" })).toBeEnabled();
      await user.click(screen.getByRole("button", { name: "Save" }));
      expect(thresholdInput.value).toBe("0");
      expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
      expect(screen.getByText(/Updated in this preview only/)).toBeInTheDocument();
      // The canonical warning remains accurate for the now-saved value, not just the pre-save draft.
      expect(screen.getByText(/Warning threshold of 0 means any warning blocks finalization/)).toBeInTheDocument();
    });

    it("saving one field normalises only that field, leaving the other field's saved value and text untouched", async () => {
      const user = userEvent.setup();
      renderView();
      const spacingInput = screen.getByLabelText("Min days between matches") as HTMLInputElement;
      const thresholdInput = screen.getByLabelText("Warning threshold") as HTMLInputElement;
      await user.clear(spacingInput);
      await user.type(spacingInput, "004");
      await user.click(screen.getByRole("button", { name: "Save" }));
      expect(spacingInput.value).toBe("4");
      expect(thresholdInput.value).toBe(String(fixture.rules.warningThreshold));
    });

    it("editing after a successful save only re-enables Save/shows an unsaved indicator when the draft is actually, semantically different", async () => {
      const user = userEvent.setup();
      renderView();
      const spacingInput = screen.getByLabelText("Min days between matches") as HTMLInputElement;
      await user.clear(spacingInput);
      await user.type(spacingInput, "004");
      await user.click(screen.getByRole("button", { name: "Save" }));
      expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();

      // Re-typing the same committed value in a different textual form must stay clean.
      await user.clear(spacingInput);
      await user.type(spacingInput, "04");
      expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
      expect(screen.getByText(/Updated in this preview only/)).toBeInTheDocument();

      // An actually different value is dirty and hides the stale confirmation.
      await user.clear(spacingInput);
      await user.type(spacingInput, "5");
      expect(screen.getByRole("button", { name: "Save" })).toBeEnabled();
      expect(screen.queryByText(/Updated in this preview only/)).not.toBeInTheDocument();
    });

    it("malformed input always remains dirty and unsaveable regardless of the last saved value", async () => {
      const user = userEvent.setup();
      renderView();
      const spacingInput = screen.getByLabelText("Min days between matches");
      await user.clear(spacingInput);
      expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
      expect(screen.getByRole("button", { name: "Cancel" })).toBeEnabled();
    });

    it("no fetch call occurs when saving a reformatted numeric value", async () => {
      const fetchSpy = vi.spyOn(globalThis, "fetch");
      const user = userEvent.setup();
      renderView();
      const spacingInput = screen.getByLabelText("Min days between matches");
      await user.clear(spacingInput);
      await user.type(spacingInput, "004");
      await user.click(screen.getByRole("button", { name: "Save" }));
      expect(fetchSpy).not.toHaveBeenCalled();
      fetchSpy.mockRestore();
    });
  });
});
