import Link from "next/link";
import { AppearanceControl } from "@/components/touchline";

const STATES = [
  { href: "/dev/ui-lab/gate-e/e03-season-review/sparse", title: "Sparse season evidence", id: "GATE-E-W3-E03-SPARSE" },
  { href: "/dev/ui-lab/gate-e/e03-season-review/rich", title: "Rich season evidence", id: "GATE-E-W3-E03-RICH" },
];

/**
 * `/dev/ui-lab/gate-e/e03-season-review` index — Gate E register row E03 ("Season Review /
 * Story-first season evidence"). See `docs/ui-lab/gate-e-w3-candidates/SCENARIO_REGISTER.md`.
 */
export default function E03IndexPage() {
  return (
    <div className="touchline mx-auto max-w-[560px] px-6 py-10">
      <Link href="/dev/ui-lab/gate-e" className="text-[12px] text-[var(--text-muted)] hover:underline">
        &larr; Gate E
      </Link>
      <h1 className="mt-2 text-[22px] font-[650] text-[var(--foreground)]">E03 — Season Review story evidence</h1>
      <p className="mt-1 text-[13px] text-[var(--text-muted)]">
        3-5 only-if-substantiated stories; distribution, evidence sample and comparators, details
        on demand (XR-A01, XR-A02, XR-A04, XR-V01). Reuses the real, unmodified
        <code> buildSeasonReviewViewModel()</code>, <code>SeasonReviewOverview</code>,
        <code> SeasonReviewTeams</code> and <code>SeasonReviewDevelopment</code>.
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
