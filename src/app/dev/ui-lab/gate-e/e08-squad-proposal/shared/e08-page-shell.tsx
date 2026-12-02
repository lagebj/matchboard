import Link from "next/link";
import { AppearanceControl } from "@/components/touchline";
import { FIXTURE_IDENTITY } from "./e08-fixture-data";

/** Shared UI-Lab-only chrome for every E08 child candidate, mirroring the `E06PageShell`
 *  convention (back link + appearance control + scenario label). */
export function E08PageShell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen" data-ui-lab-ready="true">
      <div className="mx-auto flex max-w-[1080px] flex-wrap items-center justify-between gap-2 px-4 pt-8">
        <Link href="/dev/ui-lab/gate-e/e08-squad-proposal" className="text-[12px] text-[var(--text-muted)] hover:underline">
          &larr; E08
        </Link>
        <AppearanceControl />
      </div>
      <p className="mx-auto mb-4 max-w-[1080px] px-4 text-[13px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
        E08 &middot; {label} &middot; fixture v{FIXTURE_IDENTITY.fixtureVersion}
      </p>
      <div className="mx-auto w-full max-w-[1080px] px-4 pb-10 sm:px-6" data-e08-product-surface="">
        {children}
      </div>
    </div>
  );
}

/** Every E08 candidate discloses that review/validate here only mutates fixture-local state — no
 *  Server Action, API route, or provider call is ever made from this surface (section 25). */
export function E08PreviewOnlyBanner() {
  return (
    <div className="mb-4 rounded-lg border border-[var(--border-soft)] bg-[var(--surface-muted)]/40 px-3 py-2 text-[12px] text-[var(--text-muted)]">
      <span className="font-semibold text-[var(--foreground)]">UI Lab preview — advisory only.</span>{" "}
      A proposal here is advice, never an allocation decision. Validating it recalculates a local,
      fixture-only review — it never calls a provider, a Server Action, or an API route, and it
      never writes to Selection, MatchLineup, EventSquadPlayer, or any other production record.
    </div>
  );
}

/** Context switch between the two production planning surfaces a proposal may address. */
export function E08ContextSwitch({
  context,
  onChange,
}: {
  context: "EVENT" | "LEAGUE";
  onChange: (context: "EVENT" | "LEAGUE") => void;
}) {
  return (
    <div className="mb-4 inline-flex rounded-lg border border-[var(--border-soft)] bg-[var(--surface-muted)]/40 p-1 text-[12px]">
      {(["LEAGUE", "EVENT"] as const).map((key) => (
        <button
          key={key}
          type="button"
          aria-pressed={context === key}
          onClick={() => onChange(key)}
          className={`rounded-md px-3 py-1.5 font-medium transition-colors ${
            context === key ? "bg-[var(--accent-subtle)] text-[var(--foreground)]" : "text-[var(--text-muted)] hover:text-[var(--foreground)]"
          }`}
        >
          {key === "LEAGUE" ? "League — Round Board" : "Events — Event planning"}
        </button>
      ))}
    </div>
  );
}
