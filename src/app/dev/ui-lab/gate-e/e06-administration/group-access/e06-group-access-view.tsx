"use client";

import { useMemo, useState } from "react";
import { Plus, Trash2, Users } from "lucide-react";
import { Surface } from "@/components/ui/surface";
import { SectionHeader } from "@/components/ui/section-header";
import { TabRail, type TabItem } from "@/components/ui/tab-rail";
import { E06RoleToggle } from "../shared/e06-role-toggle";
import type { E06Fixture, E06GroupAccessEntry, E06GroupAccessRole } from "../shared/e06-fixture-types";

type PreviewRole = "GROUP_COACH" | "GROUP_VIEWER";

const ROLE_PREVIEW_OPTIONS: { value: PreviewRole; label: string }[] = [
  { value: "GROUP_COACH", label: "Group access manager (GROUP_COACH)" },
  { value: "GROUP_VIEWER", label: "Read-only (GROUP_VIEWER)" },
];

const ACCESS_ROLE_LABELS: Record<E06GroupAccessRole, string> = {
  GROUP_COACH: "Coach",
  GROUP_VIEWER: "Viewer",
};

/**
 * `GATE-E-W6-E06-GROUP-ACCESS` — "Who has access to this group, and how can I manage that
 * access?" (brief §11). Uses only the two canonical `GroupAccessRole` values, never confused
 * with organisation-wide roles. Add/remove only ever touch local state — never
 * `addGroupAccessAction()`/`removeGroupAccessAction()`.
 */
export function E06GroupAccessView({ fixture }: { fixture: E06Fixture }) {
  const [groupId, setGroupId] = useState(fixture.groups[0]?.id ?? "");
  const [previewRole, setPreviewRole] = useState<PreviewRole>("GROUP_COACH");
  const [accessByGroup, setAccessByGroup] = useState<Record<string, E06GroupAccessEntry[]>>(() => {
    const byGroup: Record<string, E06GroupAccessEntry[]> = {};
    for (const group of fixture.groups) {
      byGroup[group.id] = fixture.groupAccess.filter((a) => a.groupId === group.id);
    }
    return byGroup;
  });
  const [selectedMemberId, setSelectedMemberId] = useState("");
  const [newRole, setNewRole] = useState<E06GroupAccessRole>("GROUP_COACH");
  const [addedBanner, setAddedBanner] = useState<string | null>(null);
  const [localAccessCounter, setLocalAccessCounter] = useState(0);

  const canMutate = previewRole === "GROUP_COACH";
  const group = fixture.groups.find((g) => g.id === groupId) ?? fixture.groups[0];
  const currentAccess = accessByGroup[groupId] ?? [];
  const availableMembers = useMemo(
    () =>
      fixture.members.filter(
        (m) => (m.role === "COACH" || m.role === "VIEWER") && !currentAccess.some((a) => a.membershipId === m.membershipId),
      ),
    [fixture.members, currentAccess],
  );

  const groupTabs: TabItem<string>[] = fixture.groups.map((g) => ({ key: g.id, label: g.name }));

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedMemberId) return;
    const member = fixture.members.find((m) => m.membershipId === selectedMemberId);
    if (!member) return;
    const alreadyHasAccess = currentAccess.some((a) => a.membershipId === selectedMemberId);
    if (alreadyHasAccess) return; // duplicate assignment prevented — selection is already excluded from availableMembers
    const entry: E06GroupAccessEntry = {
      id: `access-w6-local-${localAccessCounter + 1}`,
      groupId,
      membershipId: selectedMemberId,
      role: newRole,
    };
    setLocalAccessCounter((c) => c + 1);
    setAccessByGroup((prev) => ({ ...prev, [groupId]: [...(prev[groupId] ?? []), entry] }));
    setAddedBanner(`${member.name} added as ${ACCESS_ROLE_LABELS[newRole]}. Preview only — no production group access was created.`);
    setSelectedMemberId("");
  }

  function handleRemove(accessId: string) {
    setAccessByGroup((prev) => ({ ...prev, [groupId]: (prev[groupId] ?? []).filter((a) => a.id !== accessId) }));
    setAddedBanner(null);
  }

  if (!group) return null;

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <Surface variant="default" padding="lg">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">Group</p>
            <h1 className="mt-1 text-xl font-semibold text-[var(--foreground)]">{group.name}</h1>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              {group.type === "AGE_GROUP" ? "Age group" : group.type} {group.cohortYear ? `· Cohort ${group.cohortYear}` : ""}
            </p>
          </div>
          <E06RoleToggle role={previewRole} onChange={setPreviewRole} options={ROLE_PREVIEW_OPTIONS} />
        </div>
        <TabRail items={groupTabs} activeKey={groupId} onSelect={(key) => { setGroupId(key); setAddedBanner(null); }} className="mt-4" ariaLabel="Select group" />
      </Surface>

      <Surface variant="default" padding="lg">
        <SectionHeader eyebrow={`${currentAccess.length} with access`} title="Group access" description="Coaches and viewers with explicit access to this group. OWNER/ADMIN have implicit access to every group and never appear here." />
        {currentAccess.length === 0 ? (
          <div className="mt-3 rounded-lg border border-dashed border-[var(--border-soft)] p-6 text-center text-xs text-[var(--text-muted)]">
            No coaches or viewers have explicit group access yet.
          </div>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {currentAccess.map((access) => {
              const member = fixture.members.find((m) => m.membershipId === access.membershipId);
              return (
                <li key={access.id} className="flex items-center justify-between rounded-lg border border-[var(--border-soft)] bg-[var(--surface-muted)]/20 px-3 py-2 text-xs">
                  <span className="flex items-center gap-2">
                    <Users className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                    <span className="font-medium text-[var(--foreground)]">{member?.name ?? access.membershipId}</span>
                    <span className="rounded-full bg-[var(--surface-raised)] px-2 py-0.5 text-[var(--text-muted)]">{ACCESS_ROLE_LABELS[access.role]}</span>
                  </span>
                  {canMutate && (
                    <button
                      type="button"
                      onClick={() => handleRemove(access.id)}
                      title="Remove access"
                      className="rounded-md p-1 text-[var(--text-muted)] hover:bg-[var(--danger-subtle)] hover:text-[var(--danger)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {canMutate ? (
          <form onSubmit={handleAdd} className="mt-4 flex flex-col gap-3 rounded-lg border border-dashed border-[var(--border-soft)] p-3">
            <p className="text-xs font-semibold text-[var(--foreground)]">Add group access</p>
            {addedBanner && (
              <p className="rounded-md border border-[var(--accent)]/35 bg-[var(--accent-subtle)] px-3 py-2 text-xs text-[var(--foreground)]">{addedBanner}</p>
            )}
            {availableMembers.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">All coaches and viewers already have access to this group.</p>
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1 text-xs font-medium text-[var(--foreground)]">
                    Member
                    <select value={selectedMemberId} onChange={(e) => setSelectedMemberId(e.target.value)} className="h-9 rounded-md border border-[var(--border-soft)] bg-[var(--surface-raised)] px-2 text-xs font-normal">
                      <option value="">Select a member</option>
                      {availableMembers.map((m) => (
                        <option key={m.membershipId} value={m.membershipId}>{m.name} ({m.role})</option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-medium text-[var(--foreground)]">
                    Role
                    <select value={newRole} onChange={(e) => setNewRole(e.target.value as E06GroupAccessRole)} className="h-9 rounded-md border border-[var(--border-soft)] bg-[var(--surface-raised)] px-2 text-xs font-normal">
                      <option value="GROUP_COACH">Coach</option>
                      <option value="GROUP_VIEWER">Viewer</option>
                    </select>
                  </label>
                </div>
                <div className="flex">
                  <button type="submit" disabled={!selectedMemberId} className="inline-flex items-center gap-1 rounded-md bg-[var(--tl-c-accent)] px-4 py-2 text-xs font-medium text-[var(--tl-c-accent-on-fill)] hover:brightness-105 disabled:opacity-50">
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add access
                  </button>
                </div>
              </>
            )}
          </form>
        ) : (
          <p className="mt-4 rounded-lg border border-dashed border-[var(--border-soft)] p-3 text-xs text-[var(--text-muted)]">
            Read-only preview (GROUP_VIEWER). Adding or removing group access requires GROUP_COACH access to this group — production enforces this server-side via <code>requireGroupMutationRole()</code>, regardless of what renders here.
          </p>
        )}
      </Surface>

      <Surface variant="subtle" padding="md">
        <SectionHeader title="Other group administration" description="Not reproduced as working controls in this candidate — see ADMIN_CAPABILITY_PRESERVATION.md for the full matrix." />
        <ul className="mt-2 flex flex-col gap-1 text-xs text-[var(--text-muted)]">
          <li>Group creation — production route <code>/o/[orgSlug]/groups/new</code>.</li>
          <li>Group details editing — production route <code>/o/[orgSlug]/groups/[groupSlug]/settings</code>.</li>
          <li>Player-group membership — same production route, Player pool section.</li>
          <li>Group movement paths — same production route, Movement paths section.</li>
          <li>Group deactivation — same production route, Danger zone.</li>
        </ul>
      </Surface>
    </div>
  );
}
