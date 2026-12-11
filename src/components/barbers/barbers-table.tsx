import Link from "next/link";
import { BarberAvatar } from "@/components/barbers/barber-avatar";
import type { BarberFilters, BarberListRow } from "@/lib/barbers/queries";

const INPUT_CLASS =
  "w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 transition-colors hover:border-zinc-600 focus-visible:border-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40";

export function BarbersFilterForm({ filters }: { filters: BarberFilters }) {
  return (
    <form method="get" action="/barbeiros" role="search" className="grid gap-4 rounded-xl border border-zinc-800 bg-zinc-900 p-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] md:items-end">
      <div className="space-y-1.5">
        <label htmlFor="barber-q" className="block text-sm font-medium text-zinc-300">Pesquisar por nome</label>
        <input id="barber-q" name="q" type="search" defaultValue={filters.q} placeholder="Ex.: João" className={INPUT_CLASS} />
      </div>
      <div className="space-y-1.5">
        <label htmlFor="barber-status" className="block text-sm font-medium text-zinc-300">Status</label>
        <select id="barber-status" name="status" defaultValue={filters.status} className={INPUT_CLASS}>
          <option value="all">Todos</option>
          <option value="active">Ativos</option>
          <option value="inactive">Inativos</option>
        </select>
      </div>
      <div className="flex gap-3">
        <button
          type="submit"
          className="inline-flex flex-1 items-center justify-center rounded-lg bg-zinc-100 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-900"
        >
          Filtrar
        </button>
        <Link
          href="/barbeiros"
          className="inline-flex items-center justify-center rounded-lg px-3 py-2.5 text-sm font-medium text-zinc-400 transition-colors hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40"
        >
          Limpar
        </Link>
      </div>
    </form>
  );
}

export function BarbersTable({ rows }: { rows: BarberListRow[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-900">
      <table className="w-full min-w-[560px] text-left text-sm">
        <caption className="sr-only">Lista de barbeiros</caption>
        <thead className="border-b border-zinc-800 text-xs uppercase tracking-wide text-zinc-500">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">Barbeiro</th>
            <th scope="col" className="px-4 py-3 font-medium">Acesso ao sistema</th>
            <th scope="col" className="px-4 py-3 font-medium">Status</th>
            <th scope="col" className="px-4 py-3"><span className="sr-only">Ações</span></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-800">
          {rows.map((barber) => (
            <tr key={barber.id} className="transition-colors hover:bg-zinc-800/50">
              <td className="px-4 py-3">
                <div className="flex items-center gap-3">
                  <BarberAvatar name={barber.display_name} photoUrl={barber.photo_url} />
                  <span className="font-medium text-zinc-100">{barber.display_name}</span>
                </div>
              </td>
              <td className="px-4 py-3 text-zinc-300">{barber.profile_id ? "Vinculado" : "Sem acesso"}</td>
              <td className="px-4 py-3">
                <span
                  className={
                    barber.active
                      ? "inline-flex rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-0.5 text-xs font-medium text-emerald-300"
                      : "inline-flex rounded-full border border-zinc-600 bg-zinc-800 px-2.5 py-0.5 text-xs font-medium text-zinc-400"
                  }
                >
                  {barber.active ? "Ativo" : "Inativo"}
                </span>
              </td>
              <td className="px-4 py-3 text-right">
                <Link
                  href={`/barbeiros/${barber.id}`}
                  className="rounded text-sm font-medium text-amber-300 transition-colors hover:text-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  Detalhes<span className="sr-only"> de {barber.display_name}</span>
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
