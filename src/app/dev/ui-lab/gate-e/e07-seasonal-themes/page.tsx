import Link from "next/link";
import { AppearanceControl } from "@/components/touchline";

const STATES = [
  { href: "/dev/ui-lab/gate-e/e07-seasonal-themes/two-windows", title: "Supported seasonal theme comparison", id: "GATE-E-W3-E07-TWO-WINDOWS" },
  { href: "/dev/ui-lab/gate-e/e07-seasonal-themes/insufficient", title: "Insufficient sample for comparison", id: "GATE-E-W3-E07-INSUFFICIENT" },
];

/**
 * `/dev/ui-lab/gate-e/e07-seasonal-themes` index — Gate E register row E07 ("Season review /
 * Assistant Coach seasonal themes"). See `docs/ui-lab/gate-e-w3-candidates/SCENARIO_REGISTER.md`.
 */
export default function E07IndexPage() {
  return (
    <div className="touchline mx-auto max-w-[560px] px-6 py-10">
      <Link href="/dev/ui-lab/gate-e" className="text-[12px] text-[var(--text-muted)] hover:underline">
        &larr; Gate E
      </Link>
      <h1 className="mt-2 text-[22px] font-[650] text-[var(--foreground)]">E07 — Seasonal team themes</h1>
      <p className="mt-1 text-[13px] text-[var(--text-muted)]">
        Time-based team themes with sample/caveat, no made-up causal claims. Reuses the real,
        unmodified <code>TeamPatternsTab</code> and <code>presentPattern()</code>.
      </p>

      <div className="mt-6">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">Appearance</p>
        <AppearanceControl />
      </div>

      <ul className="mt-8 flex flex-col gap-1.5">
        {STATES.map((s) => (
          <li key={s.href}>
            <Link
              href={s.href}
              className="flex items-center justify-between rounded-lg border border-[var(--border-soft)] bg-[var(--surface-muted)]/30 px-3 py-2.5 text-[13px] text-[var(--foreground)] hover:border-[var(--accent)]"
            >
              <span>{s.title}</span>
              <span className="text-[11px] text-[var(--text-muted)]">{s.id}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
