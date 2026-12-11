import {
  addDays,
  isValidDateKey,
  toDateKey,
  type DateRange,
} from "@/lib/dashboard/period";
import type { AgendaView } from "./types";

export const AGENDA_VIEW_KEYS: readonly AgendaView[] = [
  "dia",
  "semana",
  "mes",
  "barbeiro",
];

export function parseAgendaView(value: string | undefined): AgendaView {
  return AGENDA_VIEW_KEYS.find((key) => key === value) ?? "dia";
}

export function resolveAgendaDate(
  value: string | undefined,
  timeZone: string,
): string {
  return isValidDateKey(value) ? value : toDateKey(new Date(), timeZone);
}

function firstDayOfMonth(key: string): string {
  return `${key.slice(0, 7)}-01`;
}

function firstDayOfNextMonth(key: string): string {
  const [year, month] = key.split("-").map(Number);
  return new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10);
}

function startOfWeekMonday(key: string): string {
  const weekday = new Date(`${key}T00:00:00Z`).getUTCDay();
  return addDays(key, -((weekday + 6) % 7));
}

// Semana começa na segunda; mês cobre do dia 1 até o último dia (to é inclusivo).
export function agendaRange(view: AgendaView, date: string): DateRange {
  if (view === "semana") {
    const from = startOfWeekMonday(date);
    return { from, to: addDays(from, 6) };
  }
  if (view === "mes") {
    return {
      from: firstDayOfMonth(date),
      to: addDays(firstDayOfNextMonth(date), -1),
    };
  }
  return { from: date, to: date };
}

export function shiftAgendaDate(
  view: AgendaView,
  date: string,
  direction: 1 | -1,
): string {
  if (view === "semana") return addDays(date, 7 * direction);
  if (view === "mes") {
    const [year, month] = date.split("-").map(Number);
    const shifted = new Date(Date.UTC(year, month - 1 + direction, 1));
    return shifted.toISOString().slice(0, 10);
  }
  return addDays(date, direction);
}
