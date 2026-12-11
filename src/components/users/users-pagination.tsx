import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buildUsersHref, type UserFilters } from "@/lib/users/filters";

type Props = {
  filters: UserFilters;
  total: number;
  pageCount: number;
};

const NAV_CLASS =
  "inline-flex items-center gap-1 rounded-lg border border-zinc-700 px-3 py-2 text-sm text-zinc-200 transition-colors hover:border-amber-400/60 hover:text-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60";
const DISABLED_CLASS = "inline-flex items-center gap-1 rounded-lg border border-zinc-800 px-3 py-2 text-sm text-zinc-600";

export function UsersPagination({ filters, total, pageCount }: Props) {
  const hasPrevious = filters.page > 1;
  const hasNext = filters.page < pageCount;

  return (
    <nav aria-label="Paginação de usuários" className="flex flex-col items-center justify-between gap-3 sm:flex-row">
      <p className="text-sm text-zinc-400">
        {total} {total === 1 ? "usuário" : "usuários"} · Página {filters.page} de {pageCount}
      </p>
      <div className="flex gap-2">
        {hasPrevious ? (
          <Link href={buildUsersHref(filters, filters.page - 1)} className={NAV_CLASS}>
            <ChevronLeft size={16} aria-hidden="true" /> Anterior
          </Link>
        ) : (
          <span aria-disabled="true" className={DISABLED_CLASS}><ChevronLeft size={16} aria-hidden="true" /> Anterior</span>
        )}
        {hasNext ? (
          <Link href={buildUsersHref(filters, filters.page + 1)} className={NAV_CLASS}>
            Próxima <ChevronRight size={16} aria-hidden="true" />
          </Link>
        ) : (
          <span aria-disabled="true" className={DISABLED_CLASS}>Próxima <ChevronRight size={16} aria-hidden="true" /></span>
        )}
      </div>
    </nav>
  );
}
