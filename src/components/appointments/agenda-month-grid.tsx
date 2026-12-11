import Link from "next/link";
import { agendaHref } from "@/components/appointments/agenda-toolbar";
import { buildMonthGrid, WEEKDAY_LABELS } from "@/lib/appointments/calendar";
import type { AppointmentListItem } from "@/lib/appointments/types";
import { formatTime } from "@/lib/client-portal/format";
import { toDateKey } from "@/lib/dashboard/period";
import type { AppointmentStatus } from "@/types/database";

type Props = {
  date: string;
  todayKey: string;
  items: AppointmentListItem[];
  timeZone: string;
  barberId: string | null;
};

const MAX_CHIPS = 3;

const STATUS_CHIP: Record<AppointmentStatus, string> = {
  pending: "border-zinc-600 bg-zinc-800 text-zinc-300",
  confirmed: "border-sky-400/40 bg-sky-400/10 text-sky-200",
  in_service: "border-amber-400/40 bg-amber-400/10 text-amber-200",
  completed: "border-emerald-400/40 bg-emerald-400/10 text-emerald-200",
  cancelled: "border-red-400/40 bg-red-400/10 text-red-200 line-through",
  no_show: "border-orange-400/40 bg-orange-400/10 text-orange-200",
};

export function AgendaMonthGrid({
  date,
  todayKey,
  items,
  timeZone,
  barberId,
}: Props) {
  const weeks = buildMonthGrid(date);

  const byDay = new Map<string, AppointmentListItem[]>();
  for (const item of items) {
    const key = toDateKey(new Date(item.startAt), timeZone);
    byDay.set(key, [...(byDay.get(key) ?? []), item]);
  }

  return (
    <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/60">
      <div className="grid grid-cols-7 border-b border-zinc-800 bg-zinc-950/60">
        {WEEKDAY_LABELS.map((label) => (
          <div
            key={label}
            className="px-2 py-2 text-center text-[11px] font-semibold uppercase tracking-wider text-zinc-500"
          >
            {label}
          </div>
        ))}
      </div>

      <div className="divide-y divide-zinc-800">
        {weeks.map((week) => (
          <div
            key={week[0].date}
            className="grid grid-cols-7 divide-x divide-zinc-800"
          >
            {week.map((cell) => {
              const dayItems = byDay.get(cell.date) ?? [];
              const isToday = cell.date === todayKey;
              const extra = dayItems.length - MAX_CHIPS;
              return (
                <Link
                  key={cell.date}
                  href={agendaHref("dia", cell.date, barberId)}
                  aria-label={`${cell.date}: ${dayItems.length} agendamento(s)`}
                  className={`group flex min-h-[5.5rem] flex-col gap-1 p-1.5 transition-colors hover:bg-zinc-800/60 focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-400/50 sm:min-h-[7.5rem] sm:p-2 ${
                    cell.inMonth ? "" : "opacity-40"
                  }`}
                >
                  <span className="flex items-center justify-between">
                    <span
                      className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs font-semibold ${
                        isToday
                          ? "bg-amber-400 text-zinc-950"
                          : cell.inMonth
                            ? "text-zinc-200"
                            : "text-zinc-500"
                      }`}
                    >
                      {cell.day}
                    </span>
                    {dayItems.length > 0 ? (
                      <span className="text-[11px] font-medium text-amber-300 sm:hidden">
                        {dayItems.length}
                      </span>
                    ) : null}
                  </span>

                  <span className="hidden flex-col gap-1 sm:flex">
                    {dayItems.slice(0, MAX_CHIPS).map((item) => (
                      <span
                        key={item.id}
                        className={`truncate rounded border px-1.5 py-0.5 text-[11px] leading-4 ${STATUS_CHIP[item.status]}`}
                      >
                        <span className="font-mono">
                          {formatTime(item.startAt, timeZone)}
                        </span>{" "}
                        {item.clientName}
                      </span>
                    ))}
                    {extra > 0 ? (
                      <span className="text-[11px] font-medium text-amber-300">
                        +{extra} mais
                      </span>
                    ) : null}
                  </span>
                </Link>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
