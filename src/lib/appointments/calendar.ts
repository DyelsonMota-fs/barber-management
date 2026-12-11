import { addDays } from "@/lib/dashboard/period";

export type CalendarDay = { date: string; day: number; inMonth: boolean };

// Semanas começam no domingo, como no calendário usual do Brasil.
export function buildMonthGrid(dateKey: string): CalendarDay[][] {
  const monthKey = dateKey.slice(0, 7);
  const first = `${monthKey}-01`;
  const offset = new Date(`${first}T00:00:00Z`).getUTCDay();
  const start = addDays(first, -offset);

  const weeks: CalendarDay[][] = [];
  for (let week = 0; week < 6; week++) {
    const weekStart = addDays(start, week * 7);
    if (week > 0 && weekStart.slice(0, 7) !== monthKey) break;
    weeks.push(
      Array.from({ length: 7 }, (_, index) => {
        const date = addDays(weekStart, index);
        return {
          date,
          day: Number(date.slice(8, 10)),
          inMonth: date.slice(0, 7) === monthKey,
        };
      }),
    );
  }
  return weeks;
}

export function buildWeekDays(dateKey: string): string[] {
  const weekday = new Date(`${dateKey}T00:00:00Z`).getUTCDay();
  const monday = addDays(dateKey, -((weekday + 6) % 7));
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
}

export function formatMonthTitle(dateKey: string): string {
  const text = new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${dateKey.slice(0, 7)}-01T12:00:00Z`));
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export const WEEKDAY_LABELS = [
  "Dom",
  "Seg",
  "Ter",
  "Qua",
  "Qui",
  "Sex",
  "Sáb",
] as const;
