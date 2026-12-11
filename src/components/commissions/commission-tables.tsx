import { formatCurrency, formatDateTime } from "@/lib/client-portal/format";
import {
  PAYMENT_METHOD_LABELS,
  type ManualPaymentMethod,
} from "@/lib/finance/types";
import {
  COMMISSION_STATUS_LABELS,
  type CommissionItem,
  type CommissionStatus,
  type PayoutItem,
} from "@/lib/commissions/types";

export const STATUS_BADGE: Record<CommissionStatus, string> = {
  pending: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  paid: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  cancelled: "border-zinc-600 bg-zinc-800 text-zinc-400",
};

export function formatPercent(value: number): string {
  return `${value.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
}

function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

function BarberName({ name }: { name: string }) {
  return (
    <span className="flex items-center gap-3">
      <span
        aria-hidden
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-amber-500/30 bg-amber-500/10 text-xs font-semibold text-amber-300"
      >
        {initials(name)}
      </span>
      <span className="text-zinc-100">{name}</span>
    </span>
  );
}

export function CommissionTable({
  items,
  timeZone,
}: {
  items: CommissionItem[];
  timeZone: string;
}) {
  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-zinc-700 bg-zinc-900/60 p-8 text-center text-sm text-zinc-400">
        Nenhuma comissão encontrada para os filtros escolhidos.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-900">
      <table className="w-full min-w-[760px] text-left text-sm">
        <caption className="sr-only">
          Comissões geradas pelos atendimentos
        </caption>
        <thead className="border-b border-zinc-800 text-xs uppercase tracking-wide text-zinc-500">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">
              Atendimento
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Barbeiro
            </th>
            <th scope="col" className="px-4 py-3 text-right font-medium">
              Base
            </th>
            <th scope="col" className="px-4 py-3 text-right font-medium">
              Percentual
            </th>
            <th scope="col" className="px-4 py-3 text-right font-medium">
              Comissão
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Situação
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-800">
          {items.map((item) => (
            <tr
              key={item.id}
              className="align-middle transition-colors hover:bg-zinc-800/50"
            >
              <td className="px-4 py-3">
                <p className="font-medium text-zinc-100">{item.serviceName}</p>
                <p className="text-xs text-zinc-500">
                  {item.clientName}
                  {item.appointmentStart
                    ? ` · ${formatDateTime(item.appointmentStart, timeZone)}`
                    : ""}
                </p>
              </td>
              <td className="px-4 py-3">
                <BarberName name={item.barberName} />
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-zinc-300">
                {formatCurrency(item.baseAmount)}
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-right">
                <span className="inline-flex rounded-full border border-zinc-700 bg-zinc-800 px-2.5 py-0.5 font-mono text-xs text-zinc-300">
                  {formatPercent(item.percentage)}
                </span>
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-semibold text-amber-300">
                {formatCurrency(item.commissionAmount)}
              </td>
              <td className="px-4 py-3">
                <span
                  className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE[item.status]}`}
                >
                  {COMMISSION_STATUS_LABELS[item.status]}
                </span>
                {item.paidAt ? (
                  <p className="mt-1 text-xs text-zinc-500">
                    Paga em {formatDateTime(item.paidAt, timeZone)}
                  </p>
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function PayoutTable({
  items,
  timeZone,
}: {
  items: PayoutItem[];
  timeZone: string;
}) {
  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-zinc-700 bg-zinc-900/60 p-8 text-center text-sm text-zinc-400">
        Nenhum repasse registrado no período.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-900">
      <table className="w-full min-w-[640px] text-left text-sm">
        <caption className="sr-only">Repasses já pagos aos barbeiros</caption>
        <thead className="border-b border-zinc-800 text-xs uppercase tracking-wide text-zinc-500">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">
              Data
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Barbeiro
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Forma
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Observações
            </th>
            <th scope="col" className="px-4 py-3 text-right font-medium">
              Valor pago
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-800">
          {items.map((item) => (
            <tr
              key={item.id}
              className="align-middle transition-colors hover:bg-zinc-800/50"
            >
              <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-zinc-400">
                {formatDateTime(item.paymentDate, timeZone)}
              </td>
              <td className="px-4 py-3">
                <BarberName name={item.barberName} />
              </td>
              <td className="px-4 py-3">
                <span className="inline-flex rounded-full border border-zinc-700 bg-zinc-800 px-2.5 py-0.5 text-xs text-zinc-300">
                  {PAYMENT_METHOD_LABELS[item.method as ManualPaymentMethod] ??
                    item.method}
                </span>
              </td>
              <td className="px-4 py-3 text-zinc-400">{item.notes ?? "—"}</td>
              <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-semibold text-emerald-300">
                {formatCurrency(item.amount)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
