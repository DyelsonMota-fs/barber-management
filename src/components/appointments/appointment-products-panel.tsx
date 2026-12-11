import { Package, Trash2 } from "lucide-react";
import {
  addAppointmentProductAction,
  removeAppointmentProductAction,
} from "@/lib/appointments/product-actions";
import { formatCurrency } from "@/lib/client-portal/format";
import type {
  AppointmentProductLine,
  ProductListItem,
} from "@/lib/products/types";

type Props = {
  appointmentId: string;
  lines: AppointmentProductLine[];
  productsTotal: number;
  // Produtos disponíveis para venda; vazio quando não há estoque ou o perfil não pode vincular.
  sellable: ProductListItem[];
  canLink: boolean;
};

const INPUT_CLASS =
  "w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-100 transition-colors hover:border-zinc-600 focus-visible:border-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40";

const BUTTON_CLASS =
  "inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40";

export function AppointmentProductsPanel({
  appointmentId,
  lines,
  productsTotal,
  sellable,
  canLink,
}: Props) {
  const addAction = addAppointmentProductAction.bind(null, appointmentId);

  return (
    <section
      aria-labelledby="products-title"
      className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900 p-6"
    >
      <div className="flex items-center justify-between gap-3">
        <h2
          id="products-title"
          className="flex items-center gap-2 text-sm font-semibold text-zinc-200"
        >
          <Package size={16} aria-hidden="true" className="text-amber-300" />{" "}
          Produtos
        </h2>
        <span className="text-sm font-semibold text-zinc-100">
          {formatCurrency(productsTotal)}
        </span>
      </div>

      {lines.length === 0 ? (
        <p className="text-sm text-zinc-400">Nenhum produto vinculado.</p>
      ) : (
        <ul className="divide-y divide-zinc-800 rounded-lg border border-zinc-800">
          {lines.map((line) => (
            <li
              key={line.id}
              className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm"
            >
              <div className="min-w-0">
                <p className="truncate text-zinc-100">{line.name}</p>
                <p className="text-xs text-zinc-500">
                  {line.quantity} × {formatCurrency(line.unitPrice)}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <span className="text-zinc-200">
                  {formatCurrency(line.total)}
                </span>
                {canLink && (
                  <form
                    action={removeAppointmentProductAction.bind(
                      null,
                      appointmentId,
                      line.id,
                    )}
                  >
                    <button
                      type="submit"
                      aria-label={`Remover ${line.name}`}
                      className={`${BUTTON_CLASS} border border-zinc-700 text-zinc-300 hover:border-red-400/60 hover:text-red-300`}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </form>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {canLink && sellable.length > 0 && (
        <form
          action={addAction}
          className="grid gap-3 border-t border-zinc-800 pt-4 sm:grid-cols-[1fr_6rem_auto] sm:items-end"
        >
          <div className="space-y-1.5">
            <label
              htmlFor="product_id"
              className="block text-sm font-medium text-zinc-300"
            >
              Produto
            </label>
            <select
              id="product_id"
              name="product_id"
              required
              className={INPUT_CLASS}
              defaultValue=""
            >
              <option value="" disabled>
                Selecione um produto
              </option>
              {sellable.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name} · {formatCurrency(product.price)} ·{" "}
                  {product.stockQuantity} em estoque
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="quantity"
              className="block text-sm font-medium text-zinc-300"
            >
              Qtd.
            </label>
            <input
              id="quantity"
              name="quantity"
              type="number"
              min={1}
              max={20}
              defaultValue={1}
              inputMode="numeric"
              required
              className={INPUT_CLASS}
            />
          </div>
          <button
            type="submit"
            className={`${BUTTON_CLASS} bg-amber-400 font-semibold text-zinc-950 hover:bg-amber-300`}
          >
            Adicionar
          </button>
        </form>
      )}

      {canLink && sellable.length === 0 && (
        <p className="border-t border-zinc-800 pt-4 text-xs text-zinc-500">
          Nenhum produto ativo com estoque disponível para vincular.
        </p>
      )}
    </section>
  );
}
