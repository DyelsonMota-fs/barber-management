import Link from "next/link";
import { buildWeekDays } from "@/lib/appointments/calendar";
import type { AppointmentListItem } from "@/lib/appointments/types";
import { formatTime } from "@/lib/client-portal/format";
import { toDateKey } from "@/lib/dashboard/period";
import type { AppointmentStatus } from "@/types/database";

type Props = {
  date: string;
  todayKey: string;
  items: AppointmentListItem[];
  timeZone: string;
};

const WEEKDAY_NAMES = [
  "Seg",
  "Ter",
  "Qua",
  "Qui",
  "Sex",
  "Sáb",
  "Dom",
] as const;

const STATUS_ACCENT: Record<AppointmentStatus, string> = {
  pending: "bg-zinc-500",
  confirmed: "bg-sky-400",
  in_service: "bg-amber-400",
  completed: "bg-emerald-400",
  cancelled: "bg-red-400",
  no_show: "bg-orange-400",
};

// Semana em sete colunas; em telas pequenas rola horizontalmente em vez de empilhar tudo.
export function AgendaWeekGrid({ date, todayKey, items, timeZone }: Props) {
  const days = buildWeekDays(date);

  const byDay = new Map<string, AppointmentListItem[]>();
  for (const item of items) {
    const key = toDateKey(new Date(item.startAt), timeZone);
    byDay.set(key, [...(byDay.get(key) ?? []), item]);
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-900/60">
      <div className="grid min-w-[56rem] grid-cols-7 divide-x divide-zinc-800">
        {days.map((day, index) => {
          const dayItems = byDay.get(day) ?? [];
          const isToday = day === todayKey;
          return (
            <section
              key={day}
              aria-label={`${WEEKDAY_NAMES[index]} ${day}`}
              className="flex min-h-[18rem] flex-col"
            >
              <header
                className={`flex items-center justify-between gap-2 border-b border-zinc-800 px-3 py-2 ${
                  isToday ? "bg-amber-400/10" : "bg-zinc-950/60"
                }`}
              >
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  {WEEKDAY_NAMES[index]}
                </span>
                <span
                  className={`inline-flex h-7 min-w-7 items-center justify-center rounded-full px-2 text-sm font-semibold ${
                    isToday ? "bg-amber-400 text-zinc-950" : "text-zinc-200"
                  }`}
                >
                  {Number(day.slice(8, 10))}
                </span>
              </header>

              <ul className="flex flex-1 flex-col gap-2 p-2">
                {dayItems.length === 0 ? (
                  <li className="px-1 py-4 text-center text-xs text-zinc-600">
                    Livre
                  </li>
                ) : null}
                {dayItems.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={`/agendamentos/${item.id}`}
                      className="relative block overflow-hidden rounded-lg border border-zinc-800 bg-zinc-950/70 py-2 pl-3 pr-2 transition-colors hover:border-zinc-600 hover:bg-zinc-800/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/50"
                    >
                      <span
                        aria-hidden
                        className={`absolute inset-y-0 left-0 w-1 ${STATUS_ACCENT[item.status]}`}
                      />
                      <span className="block font-mono text-sm font-semibold text-zinc-50">
                        {formatTime(item.startAt, timeZone)}
                      </span>
                      <span className="block truncate text-xs font-medium text-zinc-200">
                        {item.clientName}
                      </span>
                      <span className="block truncate text-[11px] text-zinc-500">
                        {item.serviceName} · {item.barberName}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
