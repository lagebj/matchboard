import Link from "next/link";
import { AppearanceControl } from "@/components/touchline";

/**
 * `/dev/ui-lab/gate-e/e08-squad-proposal` index — Gate E W7 (E08, "Structured squad proposal and
 * exact-slot validation", register row E08, XR-P02). Four child candidates sharing one fixture
 * family; see `docs/ui-lab/gate-e-w7-candidates/` for the full scope and review record.
 */
const CANDIDATES = [
  { href: "/dev/ui-lab/gate-e/e08-squad-proposal/valid", id: "GATE-E-W7-E08-VALID", title: "Valid alternative" },
  { href: "/dev/ui-lab/gate-e/e08-squad-proposal/invalid", id: "GATE-E-W7-E08-INVALID", title: "Invalid alternative" },
  { href: "/dev/ui-lab/gate-e/e08-squad-proposal/existing", id: "GATE-E-W7-E08-EXISTING", title: "Existing squads" },
  { href: "/dev/ui-lab/gate-e/e08-squad-proposal/provider-failure", id: "GATE-E-W7-E08-PROVIDER-FAILURE", title: "Provider failure" },
];

export default function GateEE08IndexPage() {
  return (
    <div className="touchline mx-auto max-w-[560px] px-6 py-10">
      <Link href="/dev/ui-lab/gate-e" className="text-[12px] text-[var(--text-muted)] hover:underline">
        &larr; Gate E
      </Link>
      <h1 className="mt-2 text-[22px] font-[650] text-[var(--foreground)]">E08 — Structured squad proposal</h1>
      <p className="mt-1 text-[13px] text-[var(--text-muted)]">
        Official acceptance question: a squad proposal refers to unsided player roles but validates every exact
        match slot via canonical eligibility and suitability (XR-P02). See
        docs/ui-lab/gate-e-w7-candidates/ for the full scope, fixture reconciliation, and review record.
      </p>

      <div className="mt-6">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">Appearance</p>
        <AppearanceControl />
      </div>

      <ul className="mt-8 flex flex-col gap-1.5">
        {CANDIDATES.map((c) => (
          <li key={c.href}>
            <Link
              href={c.href}
              className="flex items-center justify-between rounded-lg border border-[var(--border-soft)] bg-[var(--surface-muted)]/30 px-3 py-2.5 text-[13px] text-[var(--foreground)] hover:border-[var(--accent)]"
            >
              <span>{c.title}</span>
              <span className="text-[11px] text-[var(--text-muted)]">{c.id}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
