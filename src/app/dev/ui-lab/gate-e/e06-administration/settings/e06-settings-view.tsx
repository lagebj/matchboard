"use client";

import { useState } from "react";
import Link from "next/link";
import { Users, ListChecks, Database, FlaskConical, Wrench, Smartphone, Bot, KeySquare, ShieldAlert } from "lucide-react";
import { Surface } from "@/components/ui/surface";
import { SectionHeader } from "@/components/ui/section-header";
import { E06RoleToggle } from "../shared/e06-role-toggle";
import type { E06Fixture, E06OrgRole } from "../shared/e06-fixture-types";

type PreviewRole = "OWNER" | "COACH";

const ROLE_OPTIONS: { value: PreviewRole; label: string }[] = [
  { value: "OWNER", label: "OWNER" },
  { value: "COACH", label: "Ordinary member (COACH)" },
];

function isAdminRole(role: E06OrgRole | PreviewRole): boolean {
  return role === "OWNER" || role === "ADMIN";
}

function DiscoveryRow({ icon: Icon, label, description, href, internal }: { icon: typeof Users; label: string; description: string; href?: string; internal?: boolean }) {
  const inner = (
    <div className="flex items-center gap-3 px-4 py-3">
      <Icon className="h-5 w-5 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-[var(--foreground)]">{label}</span>
        <span className="block text-xs leading-relaxed text-[var(--text-muted)]">{description}</span>
      </span>
    </div>
  );
  if (href) {
    return (
      <li>
        <Link href={href} className="block transition-colors hover:bg-[var(--surface-hover)] focus-visible:bg-[var(--surface-hover)] focus-visible:outline-none">
          {inner}
        </Link>
      </li>
    );
  }
  return (
    <li className={internal ? "opacity-70" : ""} title={internal ? "Production-only capability — referenced here, not reproduced in this UI Lab candidate" : undefined}>
      {inner}
    </li>
  );
}

/**
 * `GATE-E-W6-E06-SETTINGS` — "Where do I manage this organisation, and what am I allowed to
 * change?" Reproduces production Settings' real information architecture
 * (`org-settings-client.tsx` + `settings-discovery-sections.tsx`) as a discovery surface, not a
 * copy of every detailed form — each row either links to a real E06 UI Lab candidate route or is
 * a named, honest, non-interactive reference to the production capability it stands in for.
 */
export function E06SettingsView({ fixture }: { fixture: E06Fixture }) {
  const [previewRole, setPreviewRole] = useState<PreviewRole>("OWNER");
  const isAdmin = isAdminRole(previewRole);
  const isOwner = previewRole === "OWNER";

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <Surface variant="default" padding="lg">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">Organisation</p>
            <h1 className="mt-1 text-xl font-semibold text-[var(--foreground)]">{fixture.organisation.name}</h1>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              {fixture.teams.length} teams · {fixture.groups.length} groups · {fixture.members.length} members
            </p>
          </div>
          <E06RoleToggle role={previewRole} onChange={setPreviewRole} options={ROLE_OPTIONS} />
        </div>
      </Surface>

      <Surface variant="default" padding="lg">
        <SectionHeader eyebrow="Structure and configuration" title="Groups, rules, and squads" description="Every role reaches these — production's Settings discovery surface is role-agnostic here." />
        <ul className="mt-3 divide-y divide-[var(--border-soft)] rounded-lg border border-[var(--border-soft)] bg-[var(--surface-raised)]">
          <DiscoveryRow
            icon={Users}
            label="Groups and access"
            description="Football groups, shared player pools, group access administration."
            href="/dev/ui-lab/gate-e/e06-administration/group-access"
          />
          <DiscoveryRow
            icon={ListChecks}
            label="Rules and policy configuration"
            description="Selection rules, support priority, and rotation paths."
            href="/dev/ui-lab/gate-e/e06-administration/rules-valid"
          />
        </ul>
      </Surface>

      <Surface variant="default" padding="lg">
        <SectionHeader eyebrow="App installation" title="Install Matchboard" description="Production reference only — install prompts need a real browser/PWA context not reproduced here." />
        <div className="mt-3 flex items-center gap-3 rounded-lg border border-dashed border-[var(--border-soft)] px-4 py-3 text-[var(--text-muted)]">
          <Smartphone className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span className="text-xs">Production's install-PWA card lives on the real Settings page. Not reproduced here — no functional change to demonstrate.</span>
        </div>
      </Surface>

      {isAdmin && (
        <Surface variant="default" padding="lg">
          <SectionHeader eyebrow="OWNER / ADMIN" title="Season administration" description="League season creation, finalisation, and default match-length configuration." />
          <p className="mt-3 text-xs text-[var(--text-muted)]">
            Production reference only (`season-administration-section.tsx`) — not reproduced as a working form in E06. The official register row scopes this wave to Settings discovery,
            Rules, and Group access.
          </p>
        </Surface>
      )}

      {isAdmin && (
        <Surface variant="default" padding="lg">
          <SectionHeader eyebrow="OWNER / ADMIN" title="Advanced tools" description="Admin-only. These never appear in primary football navigation." />
          <ul className="mt-3 divide-y divide-[var(--border-soft)] rounded-lg border border-[var(--border-soft)] bg-[var(--surface-raised)]">
            <DiscoveryRow icon={FlaskConical} label="Season Planning Simulation" description="Dry-run season simulation using the real generation engine." internal />
            <DiscoveryRow icon={Wrench} label="Policy workbench" description="Policy evaluation workbench and fixture comparison." internal />
            <DiscoveryRow icon={Database} label="Rebuild historical evidence" description="Reprocess completed matches through the current evidence engine." internal />
          </ul>
        </Surface>
      )}

      {isOwner && (
        <Surface variant="default" padding="lg">
          <SectionHeader eyebrow="OWNER only" title="Owner-only capabilities" description="Not functionally reproduced here — truthful references only, per mission brief §8." />
          <ul className="mt-3 divide-y divide-[var(--border-soft)] rounded-lg border border-[var(--border-soft)] bg-[var(--surface-raised)]">
            <DiscoveryRow icon={Bot} label="AI Advisor configuration" description="Optional, disabled by default, org-controlled (ADR-0148). No credential is shown or generated here." internal />
            <DiscoveryRow icon={KeySquare} label="Machine principals" description="API clients for automation. No real or fictional credential is ever displayed." internal />
          </ul>
          <div className="mt-3 rounded-lg border border-[var(--danger)]/35 bg-[var(--danger-subtle)] p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-[var(--danger)]">
              <ShieldAlert className="h-4 w-4" aria-hidden="true" /> Danger zone
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Suspend/delete organisation exist in production and are intentionally not executable here.
            </p>
            <div className="mt-3 flex gap-2">
              <button type="button" disabled title="Disabled in UI Lab preview — this action is never executable here" className="rounded-md bg-[var(--surface-muted)] px-3 py-1.5 text-xs font-medium text-[var(--text-muted)] opacity-60">
                Suspend organisation
              </button>
              <button type="button" disabled title="Disabled in UI Lab preview — this action is never executable here" className="rounded-md bg-[var(--surface-muted)] px-3 py-1.5 text-xs font-medium text-[var(--text-muted)] opacity-60">
                Delete organisation
              </button>
            </div>
          </div>
        </Surface>
      )}

      {!isAdmin && (
        <Surface variant="subtle" padding="md">
          <p className="text-xs text-[var(--text-muted)]">
            Signed in as <span className="font-medium text-[var(--foreground)]">{previewRole}</span>. Season administration, Advanced tools, and
            Owner-only capabilities are not shown — your role cannot act on them, and production enforces this server-side regardless of what renders.
          </p>
        </Surface>
      )}
    </div>
  );
}
