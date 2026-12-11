import Link from "next/link";
import { Package, Plus } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeading } from "@/components/page-heading";
import { ProductsGrid } from "@/components/products/products-grid";
import { hasPermission } from "@/lib/auth/permissions";
import { requirePermission } from "@/lib/auth/session";
import { listProducts } from "@/lib/products/queries";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const NOTICES: Record<string, string> = {
  criado: "Produto cadastrado.",
  atualizado: "Produto atualizado.",
};

export default async function ProdutosPage({ searchParams }: Props) {
  const profile = await requirePermission("products:view");
  const canManage = hasPermission(profile.role, "products:manage");
  const query = await searchParams;
  const aviso = Array.isArray(query.aviso) ? query.aviso[0] : query.aviso;
  const notice = NOTICES[aviso ?? ""];
  const products = await listProducts();

  return (
    <>
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <PageHeading
          eyebrow="Catálogo"
          title="Produtos"
          description="Produtos à venda, com estoque e comissão. A equipe os vincula aos atendimentos."
        />
        {canManage && (
          <Link
            href="/produtos/novo"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-amber-400 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-900"
          >
            <Plus size={16} aria-hidden="true" /> Novo produto
          </Link>
        )}
      </div>

      <div className="space-y-6">
        {notice && (
          <p
            role="status"
            className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200"
          >
            {notice}
          </p>
        )}

        {products.length === 0 ? (
          <EmptyState
            icon={Package}
            title="Nenhum produto cadastrado"
            description="Cadastre os produtos para vendê-los junto com os atendimentos."
          />
        ) : (
          <ProductsGrid products={products} canManage={canManage} />
        )}
      </div>
    </>
  );
}
