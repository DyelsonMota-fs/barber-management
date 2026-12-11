import Link from "next/link";
import { Clock, Scissors } from "lucide-react";
import type { ServiceFilters } from "@/lib/services/filters";
import { buildServicesHref } from "@/lib/services/filters";
import { formatCurrency, formatDuration } from "@/lib/services/format";
import type { ServiceListItem } from "@/lib/services/types";

const INPUT_CLASS =
  "w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 transition-colors hover:border-zinc-600 focus-visible:border-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40";

export function ServiceFiltersForm({
  filters,
  categories,
}: {
  filters: ServiceFilters;
  categories: string[];
}) {
  return (
    <form
      method="get"
      action="/servicos"
      role="search"
      className="grid gap-4 rounded-xl border border-zinc-800 bg-zinc-900 p-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] md:items-end"
    >
      <div className="space-y-1.5">
        <label
          htmlFor="service-q"
          className="block text-sm font-medium text-zinc-300"
        >
          Pesquisar por nome
        </label>
        <input
          id="service-q"
          name="q"
          type="search"
          defaultValue={filters.q}
          placeholder="Ex.: corte"
          className={INPUT_CLASS}
        />
      </div>
      <div className="space-y-1.5">
        <label
          htmlFor="service-categoria"
          className="block text-sm font-medium text-zinc-300"
        >
          Categoria
        </label>
        <select
          id="service-categoria"
          name="categoria"
          defaultValue={filters.category}
          className={INPUT_CLASS}
        >
          <option value="">Todas</option>
          {categories.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1.5">
        <label
          htmlFor="service-status"
          className="block text-sm font-medium text-zinc-300"
        >
          Status
        </label>
        <select
          id="service-status"
          name="status"
          defaultValue={filters.status}
          className={INPUT_CLASS}
        >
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
          href="/servicos"
          className="inline-flex items-center justify-center rounded-lg px-3 py-2.5 text-sm font-medium text-zinc-400 transition-colors hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40"
        >
          Limpar
        </Link>
      </div>
    </form>
  );
}

export function ServicesGrid({ rows }: { rows: ServiceListItem[] }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {rows.map((service) => (
        <li key={service.id}>
          <Link
            href={`/servicos/${service.id}`}
            className={`group flex h-full flex-col rounded-xl border border-zinc-800 bg-zinc-900 p-5 transition-colors hover:border-amber-400/40 hover:bg-zinc-800/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/50 ${
              service.active ? "" : "opacity-60"
            }`}
          >
            {service.photo_url ? (
              <div className="-mx-5 -mt-5 mb-4 aspect-[4/3] overflow-hidden rounded-t-xl border-b border-zinc-800 bg-zinc-950">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={service.photo_url}
                  alt={`Foto do serviço ${service.name}`}
                  loading="lazy"
                  className="block h-full w-full object-cover"
                />
              </div>
            ) : null}
            <div className="flex items-start justify-between gap-3">
              {service.photo_url ? null : (
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-amber-400/30 bg-amber-400/10 text-amber-300">
                  <Scissors size={18} aria-hidden="true" />
                </span>
              )}
              <span
                className={
                  service.active
                    ? "ms-auto inline-flex rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-0.5 text-xs font-medium text-emerald-300"
                    : "ms-auto inline-flex rounded-full border border-zinc-600 bg-zinc-800 px-2.5 py-0.5 text-xs font-medium text-zinc-400"
                }
              >
                {service.active ? "Ativo" : "Inativo"}
              </span>
            </div>

            <div className="mt-4 min-w-0 flex-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-300/80">
                {service.category}
              </p>
              <h2 className="mt-1 truncate text-base font-semibold text-zinc-100 group-hover:text-white">
                {service.name}
              </h2>
              {service.description ? (
                <p className="mt-2 line-clamp-2 text-sm text-zinc-400">
                  {service.description}
                </p>
              ) : null}
            </div>

            <div className="mt-5 flex items-end justify-between gap-3 border-t border-zinc-800 pt-4">
              <div>
                <p className="text-xs text-zinc-500">Preço</p>
                <p className="font-mono text-lg font-semibold text-amber-300">
                  {formatCurrency(service.price)}
                </p>
              </div>
              <div className="flex items-center gap-1.5 text-sm text-zinc-300">
                <Clock size={14} aria-hidden="true" className="text-zinc-500" />
                {formatDuration(service.duration_minutes)}
              </div>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function ServicesPagination({
  filters,
  total,
  pageCount,
}: {
  filters: ServiceFilters;
  total: number;
  pageCount: number;
}) {
  if (total === 0) return null;
  const linkClass =
    "rounded-lg border border-zinc-700 px-3 py-1.5 text-sm text-zinc-200 transition-colors hover:border-zinc-500 hover:text-zinc-100";
  return (
    <nav
      aria-label="Paginação de serviços"
      className="flex items-center justify-between gap-4 text-sm text-zinc-400"
    >
      <span>
        Página {filters.page} de {pageCount} · {total} serviço(s)
      </span>
      <div className="flex gap-2">
        {filters.page > 1 ? (
          <Link
            href={buildServicesHref(filters, filters.page - 1)}
            className={linkClass}
          >
            Anterior
          </Link>
        ) : (
          <span className="rounded-lg border border-zinc-800 px-3 py-1.5 text-zinc-600">
            Anterior
          </span>
        )}
        {filters.page < pageCount ? (
          <Link
            href={buildServicesHref(filters, filters.page + 1)}
            className={linkClass}
          >
            Próxima
          </Link>
        ) : (
          <span className="rounded-lg border border-zinc-800 px-3 py-1.5 text-zinc-600">
            Próxima
          </span>
        )}
      </div>
    </nav>
  );
}
