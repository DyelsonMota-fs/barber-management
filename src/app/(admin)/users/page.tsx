import Link from "next/link";
import { UserPlus, UsersRound } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeading } from "@/components/page-heading";
import { UserFiltersForm } from "@/components/users/user-filters";
import { UsersPagination } from "@/components/users/users-pagination";
import { UsersTable } from "@/components/users/users-table";
import { requirePermission } from "@/lib/auth/session";
import { parseUserFilters } from "@/lib/users/filters";
import { getPendingInvites, listUsers } from "@/lib/users/queries";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function UsersPage({ searchParams }: Props) {
  await requirePermission("users:manage");
  const filters = parseUserFilters(await searchParams);
  const { rows, total, pageCount } = await listUsers(filters);
  const pendingInvites = rows.length > 0 ? await getPendingInvites(rows.map((user) => user.id)) : new Map<string, boolean>();
  const hasFilters = filters.q !== "" || filters.role !== "all" || filters.status !== "all";

  return (
    <>
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <PageHeading
          eyebrow="Administração"
          title="Usuários"
          description="Gerencie quem acessa o painel e o perfil de cada pessoa."
        />
        <Link
          href="/users/novo"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-amber-400 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-900"
        >
          <UserPlus size={16} aria-hidden="true" /> Cadastrar usuário
        </Link>
      </div>

      <div className="space-y-6">
        <UserFiltersForm filters={filters} />

        {pendingInvites === null && (
          <p role="status" className="rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-sm text-amber-200">
            Não foi possível consultar o status dos convites. Verifique a configuração de SUPABASE_SERVICE_ROLE_KEY.
          </p>
        )}

        {rows.length === 0 ? (
          <EmptyState
            icon={UsersRound}
            title={hasFilters ? "Nenhum usuário encontrado" : "Nenhum usuário cadastrado"}
            description={
              hasFilters
                ? "Ajuste a busca ou os filtros para ver outros resultados."
                : "Cadastre o primeiro usuário para liberar o acesso à equipe."
            }
          />
        ) : (
          <>
            <UsersTable rows={rows} pendingInvites={pendingInvites} />
            <UsersPagination filters={filters} total={total} pageCount={pageCount} />
          </>
        )}
      </div>
    </>
  );
}
