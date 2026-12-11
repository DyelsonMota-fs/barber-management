import Link from "next/link";
import { DatePicker } from "@/components/date-picker";
import {
  PERIOD_OPTIONS,
  MAX_CUSTOM_DAYS,
  type DashboardPeriod,
} from "@/lib/dashboard/period";

type Props = { period: DashboardPeriod; today: string };

const linkBase =
  "rounded-lg border px-3 py-1.5 text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400";
const linkActive = "border-amber-400/60 bg-amber-400/10 text-amber-300";
const linkIdle =
  "border-zinc-800 text-zinc-300 hover:border-zinc-700 hover:bg-zinc-800";

// Filtro via query string: funciona sem JavaScript e mantém a página como Server Component.
export function PeriodFilter({ period, today }: Props) {
  const isCustom = period.key === "personalizado";

  return (
    <div className="mb-6 flex flex-col gap-4 rounded-2xl border border-zinc-800 bg-zinc-900 p-4 xl:flex-row xl:items-end xl:justify-between">
      <nav aria-label="Período do dashboard" className="flex flex-wrap gap-2">
        {PERIOD_OPTIONS.map((option) => (
          <Link
            key={option.key}
            href={`/dashboard?periodo=${option.key}`}
            aria-current={period.key === option.key ? "page" : undefined}
            className={`${linkBase} ${period.key === option.key ? linkActive : linkIdle}`}
          >
            {option.label}
          </Link>
        ))}
      </nav>

      <form
        method="get"
        action="/dashboard"
        className="flex flex-wrap items-end gap-2"
      >
        <input type="hidden" name="periodo" value="personalizado" />
        <label className="flex flex-col gap-1 text-xs text-zinc-400">
          De
          <DatePicker
            name="de"
            defaultValue={isCustom ? period.from : today}
            aria-label="Data inicial"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-zinc-400">
          Até
          <DatePicker
            name="para"
            defaultValue={isCustom ? period.to : today}
            aria-label="Data final"
          />
        </label>
        <button
          type="submit"
          className={`${linkBase} ${isCustom ? linkActive : linkIdle} hover:bg-zinc-800`}
          title={`Até ${MAX_CUSTOM_DAYS} dias`}
        >
          Aplicar período
        </button>
      </form>
    </div>
  );
}
