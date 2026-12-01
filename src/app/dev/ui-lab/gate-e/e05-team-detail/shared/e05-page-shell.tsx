import Link from "next/link";
import { AppearanceControl } from "@/components/touchline";
import type { E05Fixture } from "./e05-fixture-types";

/** Shared UI-Lab-only chrome for every E05 child candidate, mirroring the `E04CandidatePage`/
 * `E02CandidatePage` convention (back link + appearance control + scenario label at a narrow
 * reading width, product surface below at the real shell's own content width). */
export function E05PageShell({ label, fixture, children }: { label: string; fixture: E05Fixture; children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <div className="mx-auto flex max-w-[720px] flex-wrap items-center justify-between gap-2 px-4 pt-8">
        <Link href="/dev/ui-lab/gate-e/e05-team-detail" className="text-[12px] text-[var(--text-muted)] hover:underline">
          &larr; E05
        </Link>
        <AppearanceControl />
      </div>
      <p className="mx-auto mb-4 max-w-[720px] px-4 text-[13px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
        E05 &middot; {label} &middot; fixture v{fixture.identity.fixtureVersion}
      </p>
      <div className="mx-auto w-full max-w-[96rem] px-4 pb-10 sm:px-6" data-e05-product-surface="">
        {children}
      </div>
    </div>
  );
}
