import { CommissionTable, PayoutTable } from "@/components/commissions/commission-tables";
import { PrintButton } from "@/components/print-button";
import { PageHeading } from "@/components/page-heading";
import { requirePermission } from "@/lib/auth/session";
import { formatCurrency } from "@/lib/client-portal/format";
import { getBusinessTimeZone } from "@/lib/client-portal/queries";
import { getCommissionTotals, listCommissions, listPayouts } from "@/lib/commissions/queries";
import type { CommissionTotal } from "@/lib/commissions/types";
import { parseCommissionFilters, resolvePeriod } from "@/lib/commissions/validation";

const LIST_LIMIT = 200;

// Estilo de impressão local: fundo branco e texto preto, sem afetar a tela.
const PRINT_CSS = `
@media print {
  .commission-report, .commission-report * { color: #000 !important; background: transparent !important; border-color: #bbb !important; }
  .commission-report { background: #fff !important; }
  .commission-report .print-highlight { font-weight: 700; }
}
`;

function totalFor(totals: CommissionTotal[], status: CommissionTotal["status"]) {
  return totals.find((item) => item.status === status) ?? { status, total: 0, count: 0 };
}

function describePeriod(from: string, to: string): string {
  if (from && to) return `${from} a ${to}`;
  if (from) return `a partir de ${from}`;
  if (to) return `até ${to}`;
  return "todo o histórico";
}

export default async function RelatorioComissoesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePermission("commissions:view");
  const filters = parseCommissionFilters(await searchParams);
  const timeZone = await getBusinessTimeZone();
  const period = resolvePeriod(filters, timeZone);

  const [items, totals, payouts] = await Promise.all([
    listCommissions(filters, period),
    getCommissionTotals(filters.barberId, period),
    listPayouts(filters, period),
  ]);

  const barberName = filters.barberId ? (items[0]?.barberName ?? "Barbeiro selecionado") : "Todos os barbeiros";
  const pending = totalFor(totals, "pending");
  const paid = totalFor(totals, "paid");
  const cancelled = totalFor(totals, "cancelled");
  const generatedAt = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone }).format(new Date());

  return (
    <>
      <div className="print:hidden">
        <PageHeading
          eyebrow="Comissões"
          title="Relatório individual"
          description="Versão para impressão das comissões no período escolhido."
        />
      </div>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <p className="text-sm text-zinc-400">Use os filtros da tela de comissões para ajustar o período e o barbeiro.</p>
        <PrintButton />
      </div>

      <article className="commission-report space-y-8 rounded-xl border border-zinc-800 bg-zinc-900 p-6 print:rounded-none print:border-0 print:p-0">
        <style>{PRINT_CSS}</style>

        <header className="space-y-1 border-b border-zinc-800 pb-4 print:border-zinc-400">
          <h2 className="text-xl font-semibold text-zinc-100 print-highlight">Comissões: {barberName}</h2>
          <p className="text-sm text-zinc-400">Período: {describePeriod(filters.from, filters.to)}</p>
          <p className="text-xs text-zinc-500">Gerado em {generatedAt}</p>
        </header>

        <section aria-labelledby="totais-report" className="space-y-3">
          <h3 id="totais-report" className="text-sm font-semibold text-zinc-200">Totais</h3>
          <dl className="grid gap-4 sm:grid-cols-3">
            <div>
              <dt className="text-xs uppercase tracking-wide text-zinc-500">Pendentes de repasse</dt>
              <dd className="text-lg font-semibold text-amber-300">
                {formatCurrency(pending.total)} <span className="text-xs font-normal text-zinc-500">({pending.count})</span>
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-zinc-500">Pagas</dt>
              <dd className="text-lg font-semibold text-emerald-300">
                {formatCurrency(paid.total)} <span className="text-xs font-normal text-zinc-500">({paid.count})</span>
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-zinc-500">Canceladas</dt>
              <dd className="text-lg font-semibold text-zinc-300">
                {cancelled.count} <span className="text-xs font-normal text-zinc-500">não entram nos valores</span>
              </dd>
            </div>
          </dl>
        </section>

        <section aria-labelledby="itens-report" className="space-y-3">
          <h3 id="itens-report" className="text-sm font-semibold text-zinc-200">Comissões do período</h3>
          <CommissionTable items={items} timeZone={timeZone} />
          {items.length >= LIST_LIMIT ? (
            <p className="text-xs text-zinc-500">
              O relatório mostra até {LIST_LIMIT} comissões. Refine o período para ver as demais.
            </p>
          ) : null}
        </section>

        <section aria-labelledby="repasses-report" className="space-y-3">
          <h3 id="repasses-report" className="text-sm font-semibold text-zinc-200">Repasses realizados</h3>
          <PayoutTable items={payouts} timeZone={timeZone} />
        </section>

        <footer className="space-y-1 border-t border-zinc-800 pt-4 text-xs text-zinc-500 print:border-zinc-400">
          <p>Valor da comissão = base do serviço × percentual ÷ 100, com o percentual vigente no momento do cálculo.</p>
          <p>
            Pendente: ainda não incluída em repasse. Paga: incluída em repasse já registrado. Cancelada: atendimento
            cancelado ou não realizado, sem comissão devida.
          </p>
          <p>O período considera a data de criação da comissão e, nos repasses, a data do pagamento.</p>
        </footer>
      </article>
    </>
  );
}
