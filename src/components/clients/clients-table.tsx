import Link from "next/link";
import { formatPhone } from "@/lib/clients/format";
import { buildClientsHref, type ClientFilters } from "@/lib/clients/filters";
import type { ClientListItem } from "@/lib/clients/types";

const INPUT_CLASS =
  "w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 transition-colors hover:border-zinc-600 focus-visible:border-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40";

export function ClientFiltersForm({ filters }: { filters: ClientFilters }) {
  return (
    <form method="get" action="/clientes" role="search" className="grid gap-4 rounded-xl border border-zinc-800 bg-zinc-900 p-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] md:items-end">
      <div className="space-y-1.5">
        <label htmlFor="client-q" className="block text-sm font-medium text-zinc-300">Pesquisar por nome ou telefone</label>
        <input id="client-q" name="q" type="search" defaultValue={filters.q} placeholder="Ex.: Maria ou 81 99999" className={INPUT_CLASS} />
      </div>
      <div className="space-y-1.5">
        <label htmlFor="client-status" className="block text-sm font-medium text-zinc-300">Status</label>
        <select id="client-status" name="status" defaultValue={filters.status} className={INPUT_CLASS}>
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
          href="/clientes"
          className="inline-flex items-center justify-center rounded-lg px-3 py-2.5 text-sm font-medium text-zinc-400 transition-colors hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40"
        >
          Limpar
        </Link>
      </div>
    </form>
  );
}

export function ClientsTable({ rows }: { rows: ClientListItem[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-900">
      <table className="w-full min-w-[560px] text-left text-sm">
        <caption className="sr-only">Lista de clientes</caption>
        <thead className="border-b border-zinc-800 text-xs uppercase tracking-wide text-zinc-500">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">Cliente</th>
            <th scope="col" className="px-4 py-3 font-medium">Telefone</th>
            <th scope="col" className="px-4 py-3 font-medium">E-mail</th>
            <th scope="col" className="px-4 py-3 font-medium">Status</th>
            <th scope="col" className="px-4 py-3"><span className="sr-only">Ações</span></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-800">
          {rows.map((client) => (
            <tr key={client.id} className="transition-colors hover:bg-zinc-800/50">
              <td className="px-4 py-3 font-medium text-zinc-100">{client.name}</td>
              <td className="px-4 py-3 text-zinc-300">{formatPhone(client.phone)}</td>
              <td className="px-4 py-3 text-zinc-300">{client.email ?? "—"}</td>
              <td className="px-4 py-3">
                <span
                  className={
                    client.active
                      ? "inline-flex rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-0.5 text-xs font-medium text-emerald-300"
                      : "inline-flex rounded-full border border-zinc-600 bg-zinc-800 px-2.5 py-0.5 text-xs font-medium text-zinc-400"
                  }
                >
                  {client.active ? "Ativo" : "Inativo"}
                </span>
              </td>
              <td className="px-4 py-3 text-right">
                <Link
                  href={`/clientes/${client.id}`}
                  className="rounded text-sm font-medium text-amber-300 transition-colors hover:text-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  Detalhes<span className="sr-only"> de {client.name}</span>
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ClientsPagination({ filters, total, pageCount }: { filters: ClientFilters; total: number; pageCount: number }) {
  if (total === 0) return null;
  const linkClass = "rounded-lg border border-zinc-700 px-3 py-1.5 text-sm text-zinc-200 transition-colors hover:border-zinc-500 hover:text-zinc-100";
  return (
    <nav aria-label="Paginação de clientes" className="flex items-center justify-between gap-4 text-sm text-zinc-400">
      <span>Página {filters.page} de {pageCount} · {total} cliente(s)</span>
      <div className="flex gap-2">
        {filters.page > 1 ? (
          <Link href={buildClientsHref(filters, filters.page - 1)} className={linkClass}>Anterior</Link>
        ) : (
          <span className="rounded-lg border border-zinc-800 px-3 py-1.5 text-zinc-600">Anterior</span>
        )}
        {filters.page < pageCount ? (
          <Link href={buildClientsHref(filters, filters.page + 1)} className={linkClass}>Próxima</Link>
        ) : (
          <span className="rounded-lg border border-zinc-800 px-3 py-1.5 text-zinc-600">Próxima</span>
        )}
      </div>
    </nav>
  );
}
