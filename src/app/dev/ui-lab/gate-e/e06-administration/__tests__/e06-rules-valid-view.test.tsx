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
});
