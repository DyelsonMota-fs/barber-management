import { ROLE_LABELS } from "@/lib/auth/permissions";
import type { AppRole } from "@/types/database";

const ROLE_STYLES: Record<AppRole, string> = {
  admin: "border-amber-400/40 bg-amber-400/10 text-amber-300",
  barber: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300",
  client: "border-zinc-500/40 bg-zinc-500/10 text-zinc-300",
};

const BADGE_BASE = "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap";

export function RoleBadge({ role }: { role: AppRole }) {
  return <span className={`${BADGE_BASE} ${ROLE_STYLES[role]}`}>{ROLE_LABELS[role]}</span>;
}

export function StatusBadge({ active }: { active: boolean }) {
  return (
    <span
      className={`${BADGE_BASE} ${active ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300" : "border-zinc-600 bg-zinc-800 text-zinc-400"}`}
    >
      {active ? "Ativo" : "Inativo"}
    </span>
  );
}

export function InviteBadge({ pending }: { pending: boolean | undefined }) {
  if (pending === undefined) return <span className="text-xs text-zinc-500">Indisponível</span>;
  return pending ? (
    <span className={`${BADGE_BASE} border-amber-400/30 bg-amber-400/10 text-amber-300`}>Convite pendente</span>
  ) : (
    <span className="text-xs text-zinc-500">Senha definida</span>
  );
}
