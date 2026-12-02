"use client";

/**
 * Deterministic, explicitly-labelled synthetic role selector (brief §8/§11 "Use a deterministic
 * role selector ... Clearly label the role selection as synthetic."). Never a real session or
 * auth check — purely which fixture-local view the candidate renders.
 */
export function E06RoleToggle<TRole extends string>({
  role,
  onChange,
  options,
}: {
  role: TRole;
  onChange: (role: TRole) => void;
  options: { value: TRole; label: string }[];
}) {
  return (
    <div className="flex flex-col gap-1.5 rounded-lg border border-dashed border-[var(--border-soft)] bg-[var(--surface-muted)]/30 px-3 py-2">
      <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
        Synthetic role preview — not a real session
      </span>
      <div className="flex gap-1.5" role="radiogroup" aria-label="Preview as role">
        {options.map((opt) => (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={role === opt.value}
            onClick={() => onChange(opt.value)}
            className={`rounded-md px-2.5 py-1 text-[12px] font-medium transition-colors ${
              role === opt.value
                ? "bg-[var(--accent-subtle)] text-[var(--foreground)]"
                : "text-[var(--text-muted)] hover:bg-[var(--surface-hover)]"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}
