import Link from "next/link";
import { AppearanceControl } from "@/components/touchline";

/**
 * `/dev/ui-lab/gate-e/e06-administration` index — Gate E W6 (E06, "Settings and rules,
 * Administrative workflow", register row E06). Four child candidates sharing one fixture
 * family; see docs/ui-lab/gate-e-w6-candidates/ for the full scope and review record.
 */
const CANDIDATES = [
  { href: "/dev/ui-lab/gate-e/e06-administration/settings", id: "GATE-E-W6-E06-SETTINGS", title: "Administrative entry point" },
  { href: "/dev/ui-lab/gate-e/e06-administration/rules-valid", id: "GATE-E-W6-E06-RULES-VALID", title: "Rules — valid configuration" },
  { href: "/dev/ui-lab/gate-e/e06-administration/rules-edge", id: "GATE-E-W6-E06-RULES-EDGE", title: "Rules — validation and edge states" },
  { href: "/dev/ui-lab/gate-e/e06-administration/group-access", id: "GATE-E-W6-E06-GROUP-ACCESS", title: "Group access administration" },
];

export default function GateEE06IndexPage() {
  return (
    <div className="touchline mx-auto max-w-[560px] px-6 py-10">
      <Link href="/dev/ui-lab/gate-e" className="text-[12px] text-[var(--text-muted)] hover:underline">
        &larr; Gate E
      </Link>
      <h1 className="mt-2 text-[22px] font-[650] text-[var(--foreground)]">E06 — Settings and rules administration</h1>
      <p className="mt-1 text-[13px] text-[var(--text-muted)]">
        Official acceptance question: &ldquo;Efficient density within same tokens, no false actions.&rdquo; See
        docs/ui-lab/gate-e-w6-candidates/ for the full scope, fixture reconciliation, and review record.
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
