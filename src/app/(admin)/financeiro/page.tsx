import { ArrowDownLeft, ArrowUpRight, Receipt } from "lucide-react";
import { CashRegisterPanel } from "@/components/finance/cash-register-panel";
import { ExpenseForm } from "@/components/finance/expense-form";
import { PaymentForm } from "@/components/finance/payment-form";
import { RefundForm } from "@/components/finance/refund-form";
import { EmptyState } from "@/components/empty-state";
import { PageHeading } from "@/components/page-heading";
import { hasPermission } from "@/lib/auth/permissions";
import { requirePermission } from "@/lib/auth/session";
import { formatCurrency, formatDateTime } from "@/lib/client-portal/format";
import { getBusinessTimeZone } from "@/lib/client-portal/queries";
import { getFinanceSnapshot } from "@/lib/finance/queries";
import {
  PAYMENT_METHOD_LABELS,
  type ManualPaymentMethod,
} from "@/lib/finance/types";

const PANEL_CLASS =
  "space-y-4 rounded-xl border border-zinc-800 bg-zinc-900 p-6";

function StatCard({
  label,
  value,
  hint,
  tone = "neutral",
}: {
  label: string;
  value: string;
  hint: string;
  tone?: "neutral" | "positive" | "negative" | "accent";
}) {
  const valueClass = {
    neutral: "text-zinc-100",
    positive: "text-emerald-300",
    negative: "text-red-300",
    accent: "text-amber-300",
  }[tone];
  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
      <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
        {label}
      </p>
      <p className={`mt-2 font-mono text-2xl font-semibold ${valueClass}`}>
        {value}
      </p>
      <p className="mt-1 text-xs text-zinc-500">{hint}</p>
    </div>
  );
}

export default async function FinanceiroPage() {
  const profile = await requirePermission("finance:view");
  const [snapshot, timeZone] = await Promise.all([
    getFinanceSnapshot(),
    getBusinessTimeZone(),
  ]);
  const canRegister = hasPermission(profile.role, "payments:register");

  const { register, payable, transactions } = snapshot;
  const totalIn = transactions
    .filter((item) => item.type === "income")
    .reduce((sum, item) => sum + item.amount, 0);
  const totalOut = transactions
    .filter((item) => item.type === "expense")
    .reduce((sum, item) => sum + item.amount, 0);
  const receivable = payable.reduce((sum, item) => sum + item.balanceDue, 0);

  return (
    <>
      <PageHeading
        eyebrow="Financeiro"
        title="Caixa e pagamentos"
        description="Abertura e fechamento de caixa, pagamentos dos atendimentos, despesas e estornos."
      />

      <div className="space-y-8">
        <section
          aria-label="Resumo financeiro"
          className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          <StatCard
            label="Caixa"
            value={
              register ? formatCurrency(register.expectedAmount) : "Fechado"
            }
            hint={
              register
                ? "Saldo esperado do caixa aberto"
                : "Abra o caixa para receber em dinheiro"
            }
            tone={register ? "accent" : "neutral"}
          />
          <StatCard
            label="Entradas"
            value={formatCurrency(totalIn)}
            hint="Total de recebimentos registrados"
            tone="positive"
          />
          <StatCard
            label="Saídas"
            value={formatCurrency(totalOut)}
            hint="Despesas e estornos registrados"
            tone="negative"
          />
          <StatCard
            label="A receber"
            value={formatCurrency(receivable)}
            hint={`${payable.filter((item) => item.balanceDue > 0).length} atendimento(s) com saldo`}
          />
        </section>

        <div className="grid gap-6 xl:grid-cols-2">
          <section aria-labelledby="caixa-title" className={PANEL_CLASS}>
            <h2
              id="caixa-title"
              className="text-sm font-semibold text-zinc-200"
            >
              Caixa
            </h2>
            {canRegister ? (
              <CashRegisterPanel
                register={register}
                openedAtLabel={
                  register ? formatDateTime(register.openedAt, timeZone) : null
                }
              />
            ) : (
              <p className="text-sm text-zinc-400">
                Você não tem permissão para operar o caixa.
              </p>
            )}
          </section>

          {canRegister ? (
            <section aria-labelledby="pagamento-title" className={PANEL_CLASS}>
              <div className="space-y-1">
                <h2
                  id="pagamento-title"
                  className="text-sm font-semibold text-zinc-200"
                >
                  Registrar pagamento
                </h2>
                <p className="text-xs text-zinc-500">
                  Aceita até duas formas no mesmo atendimento. Pagamento em
                  dinheiro exige caixa aberto.
                </p>
              </div>
              <PaymentForm payable={payable} timeZone={timeZone} />
            </section>
          ) : null}

          {canRegister ? (
            <section
              aria-labelledby="despesa-title"
              className={`${PANEL_CLASS} xl:col-span-2`}
            >
              <div className="space-y-1">
                <h2
                  id="despesa-title"
                  className="text-sm font-semibold text-zinc-200"
                >
                  Registrar despesa
                </h2>
                <p className="text-xs text-zinc-500">
                  Despesas em dinheiro saem do caixa aberto. Lançamentos não
                  podem ser editados ou excluídos.
                </p>
              </div>
              <ExpenseForm />
            </section>
          ) : null}
        </div>

        <section aria-labelledby="transacoes-title" className="space-y-3">
          <div className="flex items-baseline justify-between gap-3 px-1">
            <h2
              id="transacoes-title"
              className="text-sm font-semibold text-amber-300"
            >
              Histórico de transações
            </h2>
            <span className="text-xs text-zinc-500">
              {transactions.length}{" "}
              {transactions.length === 1 ? "lançamento" : "lançamentos"}
            </span>
          </div>
          {transactions.length === 0 ? (
            <EmptyState
              icon={Receipt}
              title="Nenhuma transação registrada"
              description="Pagamentos, despesas e estornos aparecerão aqui."
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-900">
              <table className="w-full min-w-[860px] text-left text-sm">
                <caption className="sr-only">Transações financeiras</caption>
                <thead className="border-b border-zinc-800 text-xs uppercase tracking-wide text-zinc-500">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Data
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Descrição
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Cliente
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Atendido por
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Forma
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-3 text-right font-medium"
                    >
                      Valor
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-3 text-right font-medium"
                    >
                      Ação
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800">
                  {transactions.map((item) => {
                    const isIncome = item.type === "income";
                    const Arrow = isIncome ? ArrowDownLeft : ArrowUpRight;
                    return (
                      <tr
                        key={item.id}
                        className="transition-colors hover:bg-zinc-800/50"
                      >
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-zinc-400">
                          {formatDateTime(item.createdAt, timeZone)}
                        </td>
                        <td className="px-4 py-3">
                          <span className="flex items-center gap-3">
                            <span
                              aria-hidden
                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                                isIncome
                                  ? "bg-emerald-400/10 text-emerald-300"
                                  : "bg-red-400/10 text-red-300"
                              }`}
                            >
                              <Arrow size={16} />
                            </span>
                            <span className="text-zinc-100">
                              {item.description}
                            </span>
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-zinc-300">
                          {item.clientName ?? (
                            <span className="text-zinc-600">—</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-zinc-300">
                          {item.barberName ?? (
                            <span className="text-zinc-600">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {item.method ? (
                            <span className="inline-flex rounded-full border border-zinc-700 bg-zinc-800 px-2.5 py-0.5 text-xs text-zinc-300">
                              {PAYMENT_METHOD_LABELS[
                                item.method as ManualPaymentMethod
                              ] ?? item.method}
                            </span>
                          ) : (
                            <span className="text-zinc-600">—</span>
                          )}
                        </td>
                        <td
                          className={`whitespace-nowrap px-4 py-3 text-right font-mono font-semibold ${
                            isIncome ? "text-emerald-300" : "text-red-300"
                          }`}
                        >
                          {isIncome ? "+" : "−"} {formatCurrency(item.amount)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {canRegister && item.refundablePaymentId ? (
                            <RefundForm paymentId={item.refundablePaymentId} />
                          ) : item.isRefund ? (
                            <span className="inline-flex rounded-full border border-zinc-700 px-2.5 py-0.5 text-xs text-zinc-400">
                              Estorno
                            </span>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
