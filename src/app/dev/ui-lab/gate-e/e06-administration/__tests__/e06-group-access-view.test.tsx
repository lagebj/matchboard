import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "@/lib/theme/theme-provider";
import { E06GroupAccessView } from "../group-access/e06-group-access-view";
import { buildE06Fixture } from "../shared/e06-fixture-data";

const fixture = buildE06Fixture("GATE-E-W6-E06-GROUP-ACCESS");

function renderView() {
  return render(
    <ThemeProvider>
      <E06GroupAccessView fixture={fixture} />
    </ThemeProvider>,
  );
}

describe("Gate E W6 — E06-GROUP-ACCESS (canonical GroupAccessRole, local-only)", () => {
  let fetchSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    fetchSpy = vi.spyOn(globalThis, "fetch");
  });

  afterEach(() => {
    fetchSpy.mockRestore();
  });

  it("shows the U12 Group's existing access with the correct role", () => {
    renderView();
    const jonasRow = screen.getByText("Jonas Berg").closest("li")!;
    expect(jonasRow).toHaveTextContent("Coach");
  });

  it("adding valid local access changes the list and removes that member from the available pool, never calling fetch", async () => {
    const user = userEvent.setup();
    renderView();
    await user.selectOptions(screen.getByLabelText("Member"), "mem-w6-coach-2");
    await user.selectOptions(screen.getByLabelText("Role"), "GROUP_VIEWER");
    await user.click(screen.getByRole("button", { name: /Add access/ }));
    expect(screen.getByText("Henrik Olsen")).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /Henrik Olsen/ })).not.toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("the U14 Group has no available members — the add form discloses this instead of an empty dropdown", async () => {
    const user = userEvent.setup();
    renderView();
    await user.click(screen.getByRole("button", { name: "U14 Group" }));
    expect(screen.getByText(/All coaches and viewers already have access/)).toBeInTheDocument();
  });

  it("switching to the read-only (GROUP_VIEWER) preview role hides mutation controls and explains why", async () => {
    const user = userEvent.setup();
    renderView();
    await user.click(screen.getByRole("radio", { name: "Read-only (GROUP_VIEWER)" }));
    expect(screen.queryByRole("button", { name: /Add access/ })).not.toBeInTheDocument();
    expect(screen.getByText(/requires GROUP_COACH access/)).toBeInTheDocument();
    // Existing access remains visible even in the read-only preview.
    expect(screen.getByText("Jonas Berg")).toBeInTheDocument();
  });

  it("removing access returns the member to the available pool", async () => {
    const user = userEvent.setup();
    renderView();
    await user.click(screen.getByTitle("Remove access"));
    expect(screen.queryByText("Jonas Berg")).not.toBeInTheDocument();
    expect(screen.getByRole("option", { name: /Jonas Berg/ })).toBeInTheDocument();
  });

  it("group identity remains stable across group switches", async () => {
    const user = userEvent.setup();
    renderView();
    expect(screen.getByRole("heading", { name: "U12 Group" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "U14 Group" }));
    expect(screen.getByRole("heading", { name: "U14 Group" })).toBeInTheDocument();
  });
});
