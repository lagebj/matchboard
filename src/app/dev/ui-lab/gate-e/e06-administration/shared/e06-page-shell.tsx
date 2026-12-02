import Link from "next/link";
import { AppearanceControl } from "@/components/touchline";
import type { E06Fixture } from "./e06-fixture-types";

/** Shared UI-Lab-only chrome for every E06 child candidate, mirroring the `E05PageShell`
 *  convention (back link + appearance control + scenario label, product surface below at the
 *  real shell's own content width). */
export function E06PageShell({ label, fixture, children }: { label: string; fixture: E06Fixture; children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <div className="mx-auto flex max-w-[960px] flex-wrap items-center justify-between gap-2 px-4 pt-8">
        <Link href="/dev/ui-lab/gate-e/e06-administration" className="text-[12px] text-[var(--text-muted)] hover:underline">
          &larr; E06
        </Link>
        <AppearanceControl />
      </div>
      <p className="mx-auto mb-4 max-w-[960px] px-4 text-[13px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
        E06 &middot; {label} &middot; fixture v{fixture.identity.fixtureVersion}
      </p>
      <div className="mx-auto w-full max-w-[72rem] px-4 pb-10 sm:px-6" data-e06-product-surface="">
        {children}
      </div>
    </div>
  );
}

/** Synthetic-only preview-mode banner — every candidate must disclose that any Save/Cancel/
 *  Add-access action below only mutates fixture-local state, never production. */
export function E06PreviewOnlyBanner({ children }: { children?: React.ReactNode }) {
  return (
    <div className="mb-4 rounded-lg border border-[var(--border-soft)] bg-[var(--surface-muted)]/40 px-3 py-2 text-[12px] text-[var(--text-muted)]">
      <span className="font-semibold text-[var(--foreground)]">UI Lab preview.</span>{" "}
      {children ?? "Every action on this page changes fixture-local state only. No production configuration was changed, and no Server Action or API route is called."}
    </div>
  );
}
