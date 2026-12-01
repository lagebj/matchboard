import Link from "next/link";
import { AppearanceControl } from "@/components/touchline";
import type { E04Fixture } from "./e04-fixture-types";

export type E04Panel = "preparation" | "opponent-detail";

/** URL query-param-only panel toggle (`?panel=preparation|opponent-detail`) — a real navigation
 * via `<Link>`, not client-side state, so direct URL loading and Browser Back work for free
 * (XR-I01's `SAME_OBJECT_TAB` decision; same convention as the real app's own `?tab=` panels,
 * e.g. `MatchOpponentMemory`'s `opponentTabHref`). `preparation` is the default — "the upcoming
 * match remains the action context" (mission brief §6). */
export function resolveE04Panel(searchParams: { panel?: string | string[] } | undefined): E04Panel {
  const raw = Array.isArray(searchParams?.panel) ? searchParams?.panel[0] : searchParams?.panel;
  return raw === "opponent-detail" ? "opponent-detail" : "preparation";
}

/** `?open=<matchId>` — E04-R3 remediation. A real, bookmarkable "selected encounter" URL state:
 * `LocalPreviousEncounters`' row links set it so the destination `<details>` in
 * `EncounterDetailList` is already expanded on arrival, never merely scrolled-to-but-collapsed.
 * An unrecognised or missing value simply matches no encounter — `EncounterDetailList` only ever
 * opens a row whose own `matchId` equals this value, so no validation is needed here. */
export function resolveE04OpenMatchId(searchParams: { open?: string | string[] } | undefined): string | undefined {
  const raw = Array.isArray(searchParams?.open) ? searchParams?.open[0] : searchParams?.open;
  return raw || undefined;
}

/** Shared page frame for every E04 child candidate (mirrors `E02CandidatePage`/
 * `E03CandidatePage`'s UI-Lab-only chrome convention: back link + appearance control + scenario
 * label at a narrow reading width, product surface below using the real shell's own content
 * container, not an artificially narrow column). */
export function E04CandidatePage({ label, fixture, children }: { label: string; fixture: E04Fixture; children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <div className="mx-auto flex max-w-[720px] flex-wrap items-center justify-between gap-2 px-4 pt-8">
        <Link href="/dev/ui-lab/gate-e/e04-opponent-context" className="text-[12px] text-[var(--text-muted)] hover:underline">
          &larr; E04
        </Link>
        <AppearanceControl />
      </div>
      <p className="mx-auto mb-4 max-w-[720px] px-4 text-[13px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
        E04 &middot; {label} &middot; fixture v{fixture.identity.fixtureVersion}
      </p>
      <div className="mx-auto w-full max-w-[96rem] px-4 pb-10 sm:px-6" data-e04-product-surface="">
        {children}
      </div>
    </div>
  );
}
