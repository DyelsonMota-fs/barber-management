import Link from "next/link";
import { Plus, Scissors } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeading } from "@/components/page-heading";
import {
  ServiceFiltersForm,
  ServicesGrid,
  ServicesPagination,
} from "@/components/services/services-table";
import { hasPermission } from "@/lib/auth/permissions";
import { requirePermission } from "@/lib/auth/session";
import { parseServiceFilters } from "@/lib/services/filters";
import { listServiceCategories, listServices } from "@/lib/services/queries";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ServicosPage({ searchParams }: Props) {
  const profile = await requirePermission("services:view");
  const canManage = hasPermission(profile.role, "services:manage");
  const filters = parseServiceFilters(await searchParams);
  const [{ rows, total, pageCount }, categories] = await Promise.all([
    listServices(filters),
    listServiceCategories(),
  ]);
  const hasFilters =
    filters.q !== "" || filters.category !== "" || filters.status !== "all";

  return (
    <>
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <PageHeading
          eyebrow="Catálogo"
          title="Serviços"
          description="Preços, duração e categorias oferecidos pela barbearia."
        />
        {canManage && (
          <Link
            href="/servicos/novo"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-amber-400 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-900"
          >
            <Plus size={16} aria-hidden="true" /> Novo serviço
          </Link>
        )}
      </div>

      <div className="space-y-6">
        <ServiceFiltersForm filters={filters} categories={categories} />

        {rows.length === 0 ? (
          <EmptyState
            icon={Scissors}
            title={
              hasFilters
                ? "Nenhum serviço encontrado"
                : "Nenhum serviço cadastrado"
            }
            description={
              hasFilters
                ? "Ajuste a busca ou os filtros para ver outros resultados."
                : "Cadastre os serviços para que os clientes possam agendar."
            }
          />
        ) : (
          <>
            <ServicesGrid rows={rows} />
            <ServicesPagination
              filters={filters}
              total={total}
              pageCount={pageCount}
            />
          </>
        )}
      </div>
    </>
  );
}
