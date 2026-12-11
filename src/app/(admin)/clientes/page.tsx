import Link from "next/link";
import { Plus, Users } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeading } from "@/components/page-heading";
import { ClientFiltersForm, ClientsPagination, ClientsTable } from "@/components/clients/clients-table";
import { hasPermission } from "@/lib/auth/permissions";
import { requirePermission } from "@/lib/auth/session";
import { parseClientFilters } from "@/lib/clients/filters";
import { listClients } from "@/lib/clients/queries";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ClientesPage({ searchParams }: Props) {
  const profile = await requirePermission("clients:view");
  const canManage = hasPermission(profile.role, "clients:manage");
  const filters = parseClientFilters(await searchParams);
  const { rows, total, pageCount } = await listClients(filters);
  const hasFilters = filters.q !== "" || filters.status !== "all";

  return (
    <>
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <PageHeading
          eyebrow="Relacionamento"
          title="Clientes"
          description="Cadastro, contato e histórico de atendimentos."
        />
        {canManage && (
          <Link
            href="/clientes/novo"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-amber-400 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-900"
          >
            <Plus size={16} aria-hidden="true" /> Novo cliente
          </Link>
        )}
      </div>

      <div className="space-y-6">
        <ClientFiltersForm filters={filters} />

        {rows.length === 0 ? (
          <EmptyState
            icon={Users}
            title={hasFilters ? "Nenhum cliente encontrado" : "Nenhum cliente cadastrado"}
            description={
              hasFilters
                ? "Ajuste a busca ou o status para ver outros resultados."
                : "Cadastre o primeiro cliente para começar o histórico de atendimentos."
            }
          />
        ) : (
          <>
            <ClientsTable rows={rows} />
            <ClientsPagination filters={filters} total={total} pageCount={pageCount} />
          </>
        )}
      </div>
    </>
  );
}
