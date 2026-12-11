import { Banknote, CalendarDays, CheckCircle2, Clock, Percent, Receipt, RotateCcw, TrendingUp, Users, Wallet } from "lucide-react";
import { PageHeading } from "@/components/page-heading";
import { StatCard } from "@/components/stat-card";
import { BarChart } from "@/components/dashboard/bar-chart";
import { PrintButton } from "@/components/print-button";
import { ReportFiltersForm, describePeriod } from "@/components/reports/report-filters";
import { ReportTable, type ReportRow } from "@/components/reports/report-table";
import { requirePermission } from "@/lib/auth/session";
import { formatCurrency, formatDateTime } from "@/lib/client-portal/format";
import { getBusinessTimeZone } from "@/lib/client-portal/queries";
import { toDateKey } from "@/lib/dashboard/period";
import { EXPENSE_CATEGORY_LABELS, PAYMENT_METHOD_LABELS, type ManualPaymentMethod } from "@/lib/finance/types";
import { parseReportFilters } from "@/lib/reports/validation";
import { getFinancialReport, listReportOptions, listReportTransactions } from "@/lib/reports/queries";
import { deriveMetrics } from "@/lib/reports/metrics";
import { REPORT_CATEGORY_LABELS, type ReportFilters, type ReportUnit } from "@/lib/reports/types";

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const percent = (value: number | null) => (value === null ? "—" : `${(value * 100).toFixed(1).replace(".", ",")}%`);

function bucketLabel(bucket: string, unit: ReportUnit): string {
  const [year, month, day] = bucket.split("-");
  return unit === "day" ? `${day}/${month}` : `${month}/${year}`;
}

function transactionCategory(category: string): string {
  if (category === "service") return "Serviço";
  if (category === "refund") return "Estorno";
  if (category === "commission") return "Comissão";
  return EXPENSE_CATEGORY_LABELS[category as keyof typeof EXPENSE_CATEGORY_LABELS] ?? category;
}

function methodLabel(method: string): string {
  if (method in PAYMENT_METHOD_LABELS) return PAYMENT_METHOD_LABELS[method as ManualPaymentMethod | "online"];
  return "—";
}

function hasScopeFilters(filters: ReportFilters): boolean {
  return Boolean(filters.barberId || filters.serviceId || filters.status || filters.category);
}

export default async function RelatoriosPage({ searchParams }: PageProps) {
  await requirePermission("reports:view");
  const params = await searchParams;
  const timeZone = await getBusinessTimeZone();
  const today = toDateKey(new Date(), timeZone);
  const filters = parseReportFilters(params, today);

  const [report, options, transactions] = await Promise.all([
    getFinancialReport(filters, timeZone),
    listReportOptions(),
    listReportTransactions(filters.period, timeZone),
  ]);
  const metrics = deriveMetrics(report);
  const filtered = hasScopeFilters(filters);
  const periodText = `${filters.period.label} · ${describePeriod(filters.period)}`;

  const serviceRows: ReportRow[] = report.byService.map((row) => ({
    id: row.id,
    cells: [
      { text: row.name },
      { text: String(row.completed) },
      { text: String(row.cancelled) },
      { text: String(row.noShow) },
      { text: formatCurrency(row.revenue), sort: row.revenue, csv: row.revenue },
    ],
  }));

  const barberRows: ReportRow[] = report.byBarber.map((row) => ({
    id: row.id,
    cells: [
      { text: row.name },
      { text: String(row.completed) },
      { text: String(row.cancelled) },
      { text: formatCurrency(row.revenue), sort: row.revenue, csv: row.revenue },
      { text: formatCurrency(row.commissions), sort: row.commissions, csv: row.commissions },
    ],
  }));

  const categoryRows: ReportRow[] = (report.expenseCategories ?? []).map((row) => ({
    id: row.category,
    cells: [
      { text: REPORT_CATEGORY_LABELS[row.category] },
      { text: String(row.count) },
      { text: formatCurrency(row.total), sort: row.total, csv: row.total },
    ],
  }));

  const transactionRows: ReportRow[] = transactions.map((row) => {
    const signed = row.type === "income" ? row.amount : -row.amount;
    return {
      id: row.id,
      cells: [
        { text: formatDateTime(row.date, timeZone), sort: row.date },
        { text: row.type === "income" ? "Entrada" : "Saída" },
        { text: transactionCategory(row.category) },
        { text: row.description },
        { text: methodLabel(row.method) },
        { text: formatCurrency(signed), sort: signed, csv: signed },
      ],
    };
  });

  const { series } = report;
  const pointsFor = (pick: (point: (typeof series)[number]) => number) =>
    series.map((point) => ({ label: bucketLabel(point.bucket, report.unit), value: pick(point) }));

  return (
    <>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <PageHeading eyebrow="Gestão" title="Relatórios" description={`Indicadores financeiros e operacionais · ${periodText}`} />
        <div className="print:hidden">
          <PrintButton />
        </div>
      </div>

      <ReportFiltersForm filters={filters} options={options} today={today} />

      <p className="mb-6 rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 text-sm text-zinc-400">
        {filtered
          ? "Com filtros de barbeiro, serviço, status ou categoria, despesas e resultado operacional ficam indisponíveis, e receitas e estornos consideram só os agendamentos vinculados. "
          : "Faturamento considera atendimentos concluídos pela data do agendamento; valores recebidos, estornos e despesas usam a data da transação. "}
        O histórico de transações não é afetado pelos filtros de barbeiro, serviço, status e categoria.
      </p>

      <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Faturamento bruto" value={formatCurrency(report.revenue.gross)} helper="Atendimentos concluídos" icon={Wallet} />
        <StatCard label="Valores recebidos" value={formatCurrency(report.revenue.received)} helper="Entradas no caixa" icon={Banknote} />
        <StatCard label="Valores pendentes" value={formatCurrency(report.revenue.pending)} helper="Concluídos sem pagamento" icon={Clock} />
        <StatCard label="Estornos" value={formatCurrency(report.revenue.refunds)} helper="Devoluções no período" icon={RotateCcw} />
        <StatCard
          label="Despesas"
          value={report.revenue.expenses === null ? "—" : formatCurrency(report.revenue.expenses)}
          helper={report.revenue.expenses === null ? "Indisponível com filtros" : "Inclui repasses de comissão"}
          icon={Receipt}
        />
        <StatCard
          label="Resultado operacional"
          value={metrics.operatingResult === null ? "—" : formatCurrency(metrics.operatingResult)}
          helper="Faturado − estornos − despesas"
          icon={TrendingUp}
        />
        <StatCard
          label="Ticket médio"
          value={metrics.ticket === null ? "—" : formatCurrency(metrics.ticket)}
          helper="Faturamento ÷ atendimentos"
          icon={Percent}
        />
        <StatCard
          label="Taxa de cancelamento"
          value={percent(metrics.cancellationRate)}
          helper={`${report.appointments.cancelled} cancelados · ${report.appointments.noShow} faltas`}
          icon={CalendarDays}
        />
        <StatCard label="Atendimentos concluídos" value={String(report.appointments.completed)} helper={periodText} icon={CheckCircle2} />
        <StatCard
          label="Clientes novos e recorrentes"
          value={`${report.clients.new} / ${report.clients.recurring}`}
          helper="Novos: primeiro atendimento no período"
          icon={Users}
        />
      </div>

      <div className="mb-8 grid gap-4 xl:grid-cols-2">
        <BarChart
          title="Faturamento por período"
          description={report.unit === "day" ? "Atendimentos concluídos por dia." : "Atendimentos concluídos por mês."}
          points={pointsFor((point) => point.revenue)}
          formatValue={formatCurrency}
          emptyTitle="Sem faturamento no período"
        />
        <BarChart
          title="Valores recebidos por período"
          description="Entradas de caixa, sem estornos."
          points={pointsFor((point) => point.received)}
          formatValue={formatCurrency}
          emptyTitle="Sem recebimentos no período"
        />
        <BarChart
          title="Atendimentos por período"
          description="Atendimentos concluídos."
          points={pointsFor((point) => point.completed)}
          formatValue={(value) => String(value)}
          emptyTitle="Sem atendimentos no período"
        />
      </div>

      <div className="mb-8 grid gap-4 xl:grid-cols-2">
        <ReportTable
          title="Faturamento por serviço"
          description="Concluídos, cancelamentos, faltas e faturamento de cada serviço."
          columns={[
            { label: "Serviço" },
            { label: "Concluídos", numeric: true },
            { label: "Cancelados", numeric: true },
            { label: "Faltas", numeric: true },
            { label: "Faturamento", numeric: true },
          ]}
          rows={serviceRows}
          exportName="faturamento-por-servico"
        />
        <ReportTable
          title="Faturamento e comissões por barbeiro"
          description="Comissões criadas no período, exceto canceladas."
          columns={[
            { label: "Barbeiro" },
            { label: "Concluídos", numeric: true },
            { label: "Cancelados", numeric: true },
            { label: "Faturamento", numeric: true },
            { label: "Comissões", numeric: true },
          ]}
          rows={barberRows}
          exportName="faturamento-por-barbeiro"
        />
        {report.expenseCategories === null ? (
          <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
            <h2 className="font-semibold text-zinc-100">Despesas por categoria</h2>
            <p className="mt-2 text-sm text-zinc-500">
              Indisponível com filtros de barbeiro, serviço ou status. Remova esses filtros para ver as despesas.
            </p>
          </section>
        ) : (
          <ReportTable
            title="Despesas por categoria"
            description="Saídas do período, sem estornos."
            columns={[
              { label: "Categoria" },
              { label: "Lançamentos", numeric: true },
              { label: "Total", numeric: true },
            ]}
            rows={categoryRows}
            exportName="despesas-por-categoria"
          />
        )}
      </div>

      <div className="mb-8">
        <ReportTable
          title="Histórico de transações"
          description={`Até ${transactions.length} transações do período, sem os filtros de barbeiro, serviço, status e categoria.`}
          columns={[
            { label: "Data" },
            { label: "Tipo" },
            { label: "Categoria" },
            { label: "Descrição" },
            { label: "Forma" },
            { label: "Valor", numeric: true },
          ]}
          rows={transactionRows}
          exportName="historico-de-transacoes"
          emptyText="Nenhuma transação no período."
        />
      </div>

      <section aria-labelledby="formulas" className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
        <h2 id="formulas" className="font-semibold text-zinc-100">Fórmulas dos indicadores</h2>
        <dl className="mt-4 grid gap-4 text-sm md:grid-cols-2">
          <div>
            <dt className="font-medium text-zinc-200">Faturamento bruto</dt>
            <dd className="text-zinc-500">Soma do preço registrado dos atendimentos concluídos, pela data de início (competência).</dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-200">Valores recebidos</dt>
            <dd className="text-zinc-500">Entradas de caixa pela data da transação (caixa).</dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-200">Valores pendentes</dt>
            <dd className="text-zinc-500">Faturamento bruto menos os pagamentos confirmados dos atendimentos concluídos.</dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-200">Estornos</dt>
            <dd className="text-zinc-500">Devoluções registradas no período, pela data da transação.</dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-200">Despesas</dt>
            <dd className="text-zinc-500">Saídas de caixa, exceto estornos, pela data da transação. Inclui repasses de comissão.</dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-200">Resultado operacional</dt>
            <dd className="text-zinc-500">Faturamento bruto − estornos − despesas.</dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-200">Ticket médio</dt>
            <dd className="text-zinc-500">Faturamento bruto ÷ atendimentos concluídos.</dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-200">Taxa de cancelamento</dt>
            <dd className="text-zinc-500">Cancelados ÷ (concluídos + cancelados + faltas).</dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-200">Clientes novos e recorrentes</dt>
            <dd className="text-zinc-500">Novos: primeiro atendimento concluído no período. Recorrentes: os demais com atendimento concluído no período.</dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-200">Comissões</dt>
            <dd className="text-zinc-500">Comissões criadas no período, exceto canceladas, na coluna por barbeiro. Repasses pagos entram em despesas pela data do pagamento.</dd>
          </div>
        </dl>
      </section>
    </>
  );
}
