import Link from "next/link";
import { AppearanceControl } from "@/components/touchline";

const STATES = [
  { href: "/dev/ui-lab/gate-e/e04-opponent-context/history-known", title: "Opponent history known", id: "GATE-E-W4-E04-KNOWN" },
  { href: "/dev/ui-lab/gate-e/e04-opponent-context/history-unknown", title: "Opponent history unknown", id: "GATE-E-W4-E04-UNKNOWN" },
];

/**
 * `/dev/ui-lab/gate-e/e04-opponent-context` index — Gate E register row E04 ("Opponent Detail /
 * Previous encounter context"). See `docs/ui-lab/gate-e-w4-candidates/SCENARIO_REGISTER.md`.
 */
export default function E04IndexPage() {
  return (
    <div className="touchline mx-auto max-w-[560px] px-6 py-10">
      <Link href="/dev/ui-lab/gate-e" className="text-[12px] text-[var(--text-muted)] hover:underline">
        &larr; Gate E
      </Link>
      <h1 className="mt-2 text-[22px] font-[650] text-[var(--foreground)]">E04 — Opponent detail and Match Preparation</h1>
      <p className="mt-1 text-[13px] text-[var(--text-muted)]">
        Recorded exact-opponent history made actionable in Match Preparation, without any new opponent-intelligence engine.
        Each candidate connects a Match Preparation view and an Opponent Detail view via a local{" "}
        <code>?panel=</code> switch, preserving the same selected upcoming match throughout.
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
