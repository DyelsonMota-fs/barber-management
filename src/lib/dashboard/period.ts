import { zonedDateTimeToIso } from "@/lib/availability/time";

export type PeriodKey = "hoje" | "7d" | "30d" | "mes" | "personalizado";

export type DateRange = { from: string; to: string };

export type DashboardPeriod = DateRange & { key: PeriodKey; label: string };

export type PeriodParams = { periodo?: string; de?: string; para?: string };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;
export const MAX_CUSTOM_DAYS = 366;

export const PERIOD_OPTIONS: { key: Exclude<PeriodKey, "personalizado">; label: string }[] = [
  { key: "hoje", label: "Hoje" },
  { key: "7d", label: "Últimos 7 dias" },
  { key: "30d", label: "Últimos 30 dias" },
  { key: "mes", label: "Mês atual" },
];

// Data (AAAA-MM-DD) de um instante no fuso informado.
export function toDateKey(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

export function isValidDateKey(value: string | undefined): value is string {
  if (!value || !DATE_RE.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function keyToUtcMs(key: string): number {
  const [year, month, day] = key.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

export function addDays(key: string, days: number): string {
  return new Date(keyToUtcMs(key) + days * DAY_MS).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((keyToUtcMs(to) - keyToUtcMs(from)) / DAY_MS);
}

// Lista todas as datas do intervalo, inclusive, para que os gráficos não tenham lacunas.
export function eachDay(range: DateRange): string[] {
  const days: string[] = [];
  for (let offset = 0; offset <= daysBetween(range.from, range.to); offset += 1) {
    days.push(addDays(range.from, offset));
  }
  return days;
}

// Converte o filtro da URL em um período válido; entradas inválidas caem para "hoje".
export function resolvePeriod(params: PeriodParams, today: string): DashboardPeriod {
  const todayPeriod: DashboardPeriod = { key: "hoje", label: "Hoje", from: today, to: today };

  switch (params.periodo) {
    case "7d":
      return { key: "7d", label: "Últimos 7 dias", from: addDays(today, -6), to: today };
    case "30d":
      return { key: "30d", label: "Últimos 30 dias", from: addDays(today, -29), to: today };
    case "mes": {
      const [year, month] = today.split("-").map(Number);
      const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
      const prefix = today.slice(0, 8);
      return {
        key: "mes",
        label: "Mês atual",
        from: `${prefix}01`,
        to: `${prefix}${String(lastDay).padStart(2, "0")}`,
      };
    }
    case "personalizado": {
      const { de, para } = params;
      if (!isValidDateKey(de) || !isValidDateKey(para)) return todayPeriod;
      const span = daysBetween(de, para);
      if (span < 0 || span >= MAX_CUSTOM_DAYS) return todayPeriod;
      return { key: "personalizado", label: "Personalizado", from: de, to: para };
    }
    default:
      return todayPeriod;
  }
}

// Limites em UTC do intervalo, considerando o horário da barbearia. O fim é exclusivo.
export function periodBounds(range: DateRange, timeZone: string): { startIso: string; endIso: string } | null {
  const startIso = zonedDateTimeToIso(`${range.from}T00:00`, timeZone);
  const endIso = zonedDateTimeToIso(`${addDays(range.to, 1)}T00:00`, timeZone);
  if (!startIso || !endIso) return null;
  return { startIso, endIso };
}
