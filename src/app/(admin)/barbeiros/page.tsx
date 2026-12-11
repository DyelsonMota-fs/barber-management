import Link from "next/link";
import { Plus, UserRound } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeading } from "@/components/page-heading";
import { BarbersFilterForm, BarbersTable } from "@/components/barbers/barbers-table";
import { hasPermission } from "@/lib/auth/permissions";
import { requirePermission } from "@/lib/auth/session";
import { parseBarberFilters } from "@/lib/barbers/filters";
import { listBarbers } from "@/lib/barbers/queries";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function BarbeirosPage({ searchParams }: Props) {
  const profile = await requirePermission("barbers:view");
  const canManage = hasPermission(profile.role, "barbers:manage");
  const filters = parseBarberFilters(await searchParams);
  const rows = await listBarbers(filters);
  const hasFilters = filters.q !== "" || filters.status !== "all";

  return (
    <>
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <PageHeading
          eyebrow="Equipe"
          title="Barbeiros"
          description="Profissionais da barbearia, seus serviços e comissões."
        />
        {canManage && (
          <Link
            href="/barbeiros/novo"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-amber-400 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-900"
          >
            <Plus size={16} aria-hidden="true" /> Novo barbeiro
          </Link>
        )}
      </div>

      <div className="space-y-6">
        <BarbersFilterForm filters={filters} />

        {rows.length === 0 ? (
          <EmptyState
            icon={UserRound}
            title={hasFilters ? "Nenhum barbeiro encontrado" : "Nenhum barbeiro cadastrado"}
            description={
              hasFilters
                ? "Ajuste a busca ou o status para ver outros resultados."
                : "Cadastre os profissionais da equipe para liberar os agendamentos."
            }
          />
        ) : (
          <BarbersTable rows={rows} />
        )}
      </div>
    </>
  );
}
