import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "@/lib/theme/theme-provider";
import { E06SettingsView } from "../settings/e06-settings-view";
import { buildE06Fixture } from "../shared/e06-fixture-data";

const fixture = buildE06Fixture("GATE-E-W6-E06-SETTINGS");

function renderSettings() {
  return render(
    <ThemeProvider>
      <E06SettingsView fixture={fixture} />
    </ThemeProvider>,
  );
}

describe("Gate E W6 — E06-SETTINGS (role-dependent discovery, no production mutation)", () => {
  let fetchSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    fetchSpy = vi.spyOn(globalThis, "fetch");
  });

  afterEach(() => {
    fetchSpy.mockRestore();
  });

  it("defaults to OWNER and shows every owner-only and admin-only section", () => {
    renderSettings();
    expect(screen.getByText("Season administration")).toBeInTheDocument();
    expect(screen.getByText("Advanced tools")).toBeInTheDocument();
    expect(screen.getByText("Owner-only capabilities")).toBeInTheDocument();
    expect(screen.getByText("Danger zone")).toBeInTheDocument();
  });

  it("switching the synthetic role to an ordinary member hides Season administration, Advanced tools, and Owner-only capabilities", async () => {
    const user = userEvent.setup();
    renderSettings();
    await user.click(screen.getByRole("radio", { name: "Ordinary member (COACH)" }));
    expect(screen.queryByText("Season administration")).not.toBeInTheDocument();
    expect(screen.queryByText("Advanced tools")).not.toBeInTheDocument();
    expect(screen.queryByText("Owner-only capabilities")).not.toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("an ordinary member still discovers the Groups and Rules administration tasks they are authorised to use", async () => {
    const user = userEvent.setup();
    renderSettings();
    await user.click(screen.getByRole("radio", { name: "Ordinary member (COACH)" }));
    expect(screen.getByRole("link", { name: /Groups and access/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Rules and policy configuration/ })).toBeInTheDocument();
  });

  it("the danger-zone suspend/delete buttons are disabled — never a no-op enabled action", () => {
    renderSettings();
    expect(screen.getByRole("button", { name: "Suspend organisation" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Delete organisation" })).toBeDisabled();
  });

  it("no synthetic production link is rendered — only real E06 UI Lab routes", () => {
    renderSettings();
    const links = screen.getAllByRole("link").map((a) => a.getAttribute("href"));
    for (const href of links) {
      expect(href).toMatch(/^\/dev\/ui-lab\//);
    }
  });
});
