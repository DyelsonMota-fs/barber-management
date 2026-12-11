import { CalendarDays, CheckCircle2, Clock, Percent, Receipt, Wallet, XCircle } from "lucide-react";
import { PageHeading } from "@/components/page-heading";
import { StatCard } from "@/components/stat-card";
import { BarChart } from "@/components/dashboard/bar-chart";
import { PeriodFilter } from "@/components/dashboard/period-filter";
import { TodayAgenda } from "@/components/dashboard/today-agenda";
import { requirePermission } from "@/lib/auth/session";
import { getBusinessTimeZone } from "@/lib/client-portal/queries";
import { formatCurrency } from "@/lib/client-portal/format";
import { getDashboardData } from "@/lib/dashboard/queries";
import { resolvePeriod, toDateKey, type PeriodParams } from "@/lib/dashboard/period";

type PageProps = { searchParams: Promise<PeriodParams> };

export default async function DashboardPage({ searchParams }: PageProps) {
  const profile = await requirePermission("dashboard:view");
  const params = await searchParams;
  const timeZone = await getBusinessTimeZone();
  const today = toDateKey(new Date(), timeZone);
  const period = resolvePeriod(params, today);
  const data = await getDashboardData(profile, period, timeZone);
  const { kpis, finance, pendingCommissions, charts } = data;

  return (
    <>
      <PageHeading
        eyebrow="Painel administrativo"
        title="Dashboard"
        description={`Visão geral da operação · ${period.label}`}
      />

      <PeriodFilter period={period} today={today} />

      <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Agendamentos" value={String(kpis.scheduled)} helper={period.label} icon={CalendarDays} />
        <StatCard label="Atendimentos concluídos" value={String(kpis.completed)} helper={period.label} icon={CheckCircle2} />
        <StatCard label="Agendamentos pendentes" value={String(kpis.pending)} helper="Aguardando confirmação" icon={Clock} />
        <StatCard label="Cancelamentos" value={String(kpis.cancelled)} helper={period.label} icon={XCircle} />
        {finance && (
          <>
            <StatCard label="Faturamento do dia" value={formatCurrency(finance.revenueToday)} helper="Pagamentos confirmados hoje" icon={Wallet} />
            <StatCard label="Faturamento do mês" value={formatCurrency(finance.revenueMonth)} helper="Pagamentos confirmados no mês" icon={Wallet} />

            <StatCard
              label="Ticket médio"
              value={finance.ticketAverage === null ? "—" : formatCurrency(finance.ticketAverage)}
              helper={finance.ticketAverage === null ? "Sem atendimentos concluídos" : "Por atendimento concluído"}
              icon={Receipt}
            />
          </>
        )}
        {pendingCommissions && (
          <StatCard
            label="Comissões pendentes"
            value={formatCurrency(pendingCommissions.amount)}
            helper={`${pendingCommissions.count} ${pendingCommissions.count === 1 ? "lançamento" : "lançamentos"} em aberto`}
            icon={Percent}
          />
        )}
      </div>

      <div className="mb-8 grid gap-4 xl:grid-cols-2">
        {charts.revenueByDay && (
          <BarChart
            title="Faturamento por período"
            description="Pagamentos confirmados por dia."
            points={charts.revenueByDay}
            formatValue={formatCurrency}
            emptyTitle="Sem faturamento no período"
          />
        )}
        <BarChart
          title="Quantidade de atendimentos"
          description="Atendimentos concluídos por dia."
          points={charts.attendancesByDay}
          formatValue={(value) => String(value)}
          emptyTitle="Sem atendimentos no período"
        />
        <BarChart
          title="Serviços mais realizados"
          description="Principais serviços concluídos no período."
          points={charts.topServices}
          formatValue={(value) => `${value} ${value === 1 ? "atendimento" : "atendimentos"}`}
          emptyTitle="Sem serviços concluídos"
        />
        {charts.barberPerformance && (
          <BarChart
            title="Desempenho por barbeiro"
            description="Atendimentos concluídos por barbeiro."
            points={charts.barberPerformance}
            formatValue={(value) => String(value)}
            emptyTitle="Sem barbeiros com atendimentos"
          />
        )}
      </div>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
        <h2 className="mb-5 font-semibold text-zinc-100">Agenda de hoje</h2>
        <TodayAgenda items={data.todayAgenda} timeZone={timeZone} />
      </section>
    </>
  );
}
