import Link from "next/link";
import { Package } from "lucide-react";
import { formatCurrency } from "@/lib/services/format";
import type { ProductListItem } from "@/lib/products/types";

type Props = {
  products: ProductListItem[];
  canManage: boolean;
};

export function ProductsGrid({ products, canManage }: Props) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {products.map((product) => (
        <li
          key={product.id}
          className={`flex h-full flex-col rounded-xl border border-zinc-800 bg-zinc-900 p-5 ${
            product.active ? "" : "opacity-60"
          }`}
        >
          {product.photoUrl ? (
            <div className="-mx-5 -mt-5 mb-4 aspect-[4/3] overflow-hidden rounded-t-xl border-b border-zinc-800 bg-zinc-950">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={product.photoUrl}
                alt={`Foto do produto ${product.name}`}
                loading="lazy"
                className="block h-full w-full object-cover"
              />
            </div>
          ) : null}
          <div className="flex items-start justify-between gap-3">
            {product.photoUrl ? null : (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-amber-400/30 bg-amber-400/10 text-amber-300">
                <Package size={18} aria-hidden="true" />
              </span>
            )}
            <StatusBadge active={product.active} />
          </div>

          <div className="min-w-0 flex-1">
            <h2 className="truncate text-base font-semibold text-zinc-100">
              {product.name}
            </h2>
            <p className="mt-2 text-sm">
              {product.stockQuantity === 0 ? (
                <span className="text-red-300">Sem estoque</span>
              ) : (
                <span className="text-zinc-300">
                  {product.stockQuantity} un. em estoque
                </span>
              )}
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Comissão:{" "}
              {product.commissionPercentage === null
                ? "padrão da barbearia"
                : `${product.commissionPercentage}%`}
            </p>
          </div>

          <div className="mt-5 flex items-end justify-between gap-3 border-t border-zinc-800 pt-4">
            <div>
              <p className="text-xs text-zinc-500">Preço</p>
              <p className="font-mono text-lg font-semibold text-amber-300">
                {formatCurrency(product.price)}
              </p>
            </div>
            {canManage ? (
              <Link
                href={`/produtos/${product.id}/editar`}
                className="rounded-lg px-3 py-2 text-sm font-medium text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40"
              >
                Editar<span className="sr-only"> {product.name}</span>
              </Link>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}

function StatusBadge({ active }: { active: boolean }) {
  return (
    <span
      className={
        active
          ? "ms-auto inline-flex rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-0.5 text-xs font-medium text-emerald-300"
          : "ms-auto inline-flex rounded-full border border-zinc-600 bg-zinc-800 px-2.5 py-0.5 text-xs font-medium text-zinc-400"
      }
    >
      {active ? "Ativo" : "Inativo"}
    </span>
  );
}
