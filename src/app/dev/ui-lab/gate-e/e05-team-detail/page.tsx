import Link from "next/link";
import { AppearanceControl } from "@/components/touchline";

const STATES = [
  { href: "/dev/ui-lab/gate-e/e05-team-detail/focus", title: "Team Focus task", id: "GATE-E-W5-E05-FOCUS" },
  { href: "/dev/ui-lab/gate-e/e05-team-detail/movement", title: "Player Movement task", id: "GATE-E-W5-E05-MOVEMENT" },
  { href: "/dev/ui-lab/gate-e/e05-team-detail/history", title: "Historical round review", id: "GATE-E-W5-E05-HISTORY" },
];

/**
 * `/dev/ui-lab/gate-e/e05-team-detail` index — Gate E register row E05 ("Team Detail /
 * Tab-specific task"). See `docs/ui-lab/gate-e-w5-candidates/SCENARIO_REGISTER.md`.
 */
export default function E05IndexPage() {
  return (
    <div className="touchline mx-auto max-w-[560px] px-6 py-10">
      <Link href="/dev/ui-lab/gate-e" className="text-[12px] text-[var(--text-muted)] hover:underline">
        &larr; Gate E
      </Link>
      <h1 className="mt-2 text-[22px] font-[650] text-[var(--foreground)]">E05 — Team Detail, task-specific composition</h1>
      <p className="mt-1 text-[13px] text-[var(--text-muted)]">
        One stable team identity, three task-specific views. All three share the same team, group, selected League Season, players, and a
        reconciled sequence of rounds — only the promoted content changes per task.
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
