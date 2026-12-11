import Link from "next/link";
import { FormField } from "@/components/auth/form-field";
import { ROLE_LABELS } from "@/lib/auth/permissions";
import type { UserFilters } from "@/lib/users/filters";

const SELECT_CLASS =
  "w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-100 transition-colors hover:border-zinc-600 focus-visible:border-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40";

const BUTTON_CLASS =
  "inline-flex items-center justify-center rounded-lg bg-amber-400 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-900";

export function UserFiltersForm({ filters }: { filters: UserFilters }) {
  const hasFilters = filters.q !== "" || filters.role !== "all" || filters.status !== "all";
  return (
    <form method="get" role="search" className="grid gap-4 rounded-xl border border-zinc-800 bg-zinc-900 p-4 md:grid-cols-[minmax(0,2fr)_repeat(2,minmax(0,1fr))_auto]">
      <FormField label="Buscar por nome ou e-mail" name="q" type="search" defaultValue={filters.q} placeholder="Ex.: Ana ou ana@barbearia.com" />
      <div className="space-y-1.5">
        <label htmlFor="role" className="block text-sm font-medium text-zinc-300">Perfil</label>
        <select id="role" name="role" defaultValue={filters.role} className={SELECT_CLASS}>
          <option value="all">Todos os perfis</option>
          <option value="admin">{ROLE_LABELS.admin}</option>
          <option value="client">{ROLE_LABELS.client}</option>
          <option value="barber">{ROLE_LABELS.barber}</option>
        </select>
      </div>
      <div className="space-y-1.5">
        <label htmlFor="status" className="block text-sm font-medium text-zinc-300">Status</label>
        <select id="status" name="status" defaultValue={filters.status} className={SELECT_CLASS}>
          <option value="all">Todos</option>
          <option value="active">Ativos</option>
          <option value="inactive">Inativos</option>
        </select>
      </div>
      <div className="flex items-end gap-2">
        <button type="submit" className={BUTTON_CLASS}>Filtrar</button>
        {hasFilters && (
          <Link href="/users" className="inline-flex items-center rounded-lg px-3 py-2.5 text-sm text-zinc-400 transition-colors hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40">
            Limpar
          </Link>
        )}
      </div>
    </form>
  );
}
