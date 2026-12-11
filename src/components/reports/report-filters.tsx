import Link from "next/link";
import { DatePicker } from "@/components/date-picker";
import {
  PERIOD_OPTIONS,
  MAX_CUSTOM_DAYS,
  type DashboardPeriod,
} from "@/lib/dashboard/period";
import {
  APPOINTMENT_STATUSES,
  REPORT_CATEGORIES,
  REPORT_CATEGORY_LABELS,
  REPORT_STATUS_LABELS,
  type ReportFilters,
  type ReportOptions,
} from "@/lib/reports/types";

type Props = {
  filters: ReportFilters;
  options: ReportOptions;
  today: string;
};

const labelClass = "flex flex-col gap-1 text-xs font-medium text-zinc-400";
const inputClass =
  "rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-amber-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400";
const buttonClass =
  "rounded-lg border border-amber-400/60 bg-amber-400/10 px-4 py-2 text-sm font-medium text-amber-300 transition-colors hover:bg-amber-400/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400";

// Filtros em GET: a página continua sendo Server Component e o estado fica na URL (compartilhável e impressa).
export function ReportFiltersForm({ filters, options, today }: Props) {
  const { period } = filters;
  const isCustom = period.key === "personalizado";

  return (
    <form
      method="get"
      action="/relatorios"
      aria-label="Filtros do relatório"
      className="mb-6 grid gap-4 rounded-2xl border border-zinc-800 bg-zinc-900 p-4 sm:grid-cols-2 xl:grid-cols-4 print:hidden"
    >
      <label className={labelClass}>
        Período
        <select name="periodo" defaultValue={period.key} className={inputClass}>
          {PERIOD_OPTIONS.map((option) => (
            <option key={option.key} value={option.key}>
              {option.label}
            </option>
          ))}
          <option value="personalizado">Personalizado</option>
        </select>
      </label>
      <label className={labelClass}>
        De
        <DatePicker
          name="de"
          defaultValue={isCustom ? period.from : today}
          aria-label="Data inicial"
          block
        />
      </label>
      <label className={labelClass}>
        Até
        <DatePicker
          name="para"
          defaultValue={isCustom ? period.to : today}
          aria-label="Data final"
          block
        />
      </label>
      <label className={labelClass}>
        Barbeiro
        <select
          name="barbeiro"
          defaultValue={filters.barberId}
          className={inputClass}
        >
          <option value="">Todos</option>
          {options.barbers.map((barber) => (
            <option key={barber.id} value={barber.id}>
              {barber.name}
            </option>
          ))}
        </select>
      </label>
      <label className={labelClass}>
        Serviço
        <select
          name="servico"
          defaultValue={filters.serviceId}
          className={inputClass}
        >
          <option value="">Todos</option>
          {options.services.map((service) => (
            <option key={service.id} value={service.id}>
              {service.name}
            </option>
          ))}
        </select>
      </label>
      <label className={labelClass}>
        Status do agendamento
        <select
          name="status"
          defaultValue={filters.status}
          className={inputClass}
        >
          <option value="">Todos</option>
          {APPOINTMENT_STATUSES.map((status) => (
            <option key={status} value={status}>
              {REPORT_STATUS_LABELS[status]}
            </option>
          ))}
        </select>
      </label>
      <label className={labelClass}>
        Categoria de despesa
        <select
          name="categoria"
          defaultValue={filters.category}
          className={inputClass}
        >
          <option value="">Todas</option>
          {REPORT_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {REPORT_CATEGORY_LABELS[category]}
            </option>
          ))}
        </select>
      </label>
      <div className="flex flex-wrap items-end gap-3">
        <button
          type="submit"
          className={buttonClass}
          title={`Período personalizado de até ${MAX_CUSTOM_DAYS} dias`}
        >
          Aplicar filtros
        </button>
        <Link
          href="/relatorios"
          className="rounded-lg px-3 py-2 text-sm text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
        >
          Limpar
        </Link>
      </div>
    </form>
  );
}

export function describePeriod(period: DashboardPeriod): string {
  return period.from === period.to
    ? period.from
    : `${period.from} a ${period.to}`;
}
