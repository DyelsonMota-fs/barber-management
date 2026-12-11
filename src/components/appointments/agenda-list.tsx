import Link from "next/link";
import { AppointmentStatusBadge } from "@/components/appointments/appointment-status-badge";
import { formatDayHeading } from "@/lib/appointments/local-time";
import type { AgendaView, AppointmentListItem } from "@/lib/appointments/types";
import { formatCurrency, formatTime } from "@/lib/client-portal/format";
import { toDateKey } from "@/lib/dashboard/period";
import type { AppointmentStatus } from "@/types/database";

type Props = {
  view: AgendaView;
  items: AppointmentListItem[];
  timeZone: string;
};

type Group = {
  key: string;
  heading: string | null;
  items: AppointmentListItem[];
};

// Os itens chegam ordenados por start_at, então a ordem de inserção dos grupos já é cronológica.
function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

function groupItems(
  view: AgendaView,
  items: AppointmentListItem[],
  timeZone: string,
): Group[] {
  if (view === "dia") return [{ key: "dia", heading: null, items }];

  const groups = new Map<string, Group>();
  for (const item of items) {
    const byBarber = view === "barbeiro";
    const key = byBarber
      ? item.barberId
      : toDateKey(new Date(item.startAt), timeZone);
    const heading = byBarber ? item.barberName : formatDayHeading(key);
    const group = groups.get(key) ?? { key, heading, items: [] };
    group.items.push(item);
    groups.set(key, group);
  }
  return [...groups.values()];
}

const STATUS_ACCENT: Record<AppointmentStatus, string> = {
  pending: "bg-zinc-500",
  confirmed: "bg-sky-400",
  in_service: "bg-amber-400",
  completed: "bg-emerald-400",
  cancelled: "bg-red-400",
  no_show: "bg-orange-400",
};

export function AgendaList({ view, items, timeZone }: Props) {
  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-zinc-700 bg-zinc-900/50 px-6 py-12 text-center">
        <p className="text-sm font-medium text-zinc-200">
          Nenhum agendamento neste período
        </p>
        <p className="mt-1 text-sm text-zinc-500">
          Tente outra data ou crie um novo agendamento.
        </p>
      </div>
    );
  }

  const groups = groupItems(view, items, timeZone);
  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <section
          key={group.key}
          aria-label={group.heading ?? "Agendamentos"}
          className="space-y-2"
        >
          {group.heading ? (
            view === "barbeiro" ? (
              <header className="flex items-center justify-between gap-3 px-1">
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    aria-hidden
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-amber-400/40 bg-amber-400/10 text-xs font-semibold text-amber-300"
                  >
                    {getInitials(group.heading)}
                  </span>
                  <h2 className="truncate text-sm font-semibold text-zinc-100">
                    {group.heading}
                  </h2>
                </div>
                <span className="shrink-0 text-xs text-zinc-500">
                  {group.items.length}{" "}
                  {group.items.length === 1 ? "agendamento" : "agendamentos"}
                </span>
              </header>
            ) : (
              <header className="flex items-baseline justify-between gap-3 px-1">
                <h2 className="text-sm font-semibold text-amber-300">
                  {group.heading}
                </h2>
                <span className="text-xs text-zinc-500">
                  {group.items.length}{" "}
                  {group.items.length === 1 ? "agendamento" : "agendamentos"}
                </span>
              </header>
            )
          ) : null}
          <ul className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900 divide-y divide-zinc-800">
            {group.items.map((item) => (
              <li key={item.id}>
                <Link
                  href={`/agendamentos/${item.id}`}
                  className="relative grid gap-2 py-3 pl-5 pr-4 transition-colors hover:bg-zinc-800/60 focus-visible:bg-zinc-800/60 focus-visible:outline-none sm:grid-cols-[4.5rem_1fr_auto] sm:items-center sm:gap-4"
                >
                  <span
                    aria-hidden
                    className={`absolute inset-y-2 left-0 w-1 rounded-r-full ${STATUS_ACCENT[item.status]}`}
                  />
                  <span className="font-mono text-base font-semibold text-zinc-50">
                    {formatTime(item.startAt, timeZone)}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-zinc-100">
                      {item.clientName}
                    </span>
                    <span className="block truncate text-xs text-zinc-400">
                      {item.serviceName} · {item.barberName} ·{" "}
                      {formatCurrency(item.price)}
                    </span>
                  </span>
                  <AppointmentStatusBadge status={item.status} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
