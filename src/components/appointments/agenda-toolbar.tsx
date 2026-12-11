import Link from "next/link";
import { AGENDA_VIEWS, type AgendaView } from "@/lib/appointments/types";
import { shiftAgendaDate } from "@/lib/appointments/period";
import { formatDayHeading } from "@/lib/appointments/local-time";
import { DatePicker } from "@/components/date-picker";

type Props = {
  view: AgendaView;
  date: string;
  todayKey: string;
  barberId: string | null;
  barbers: { id: string; name: string }[];
  canCreate: boolean;
};

export function agendaHref(
  view: AgendaView,
  date: string,
  barberId: string | null,
): string {
  const params = new URLSearchParams({ visao: view, data: date });
  if (barberId) params.set("barbeiro", barberId);
  return `/agendamentos?${params.toString()}`;
}

const NAV_BUTTON =
  "inline-flex items-center justify-center rounded-lg border border-zinc-700 px-3 py-2 text-sm text-zinc-200 transition-colors hover:border-amber-400/60 hover:text-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40";

const FIELD_CLASS =
  "rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 transition-colors hover:border-zinc-600 focus-visible:border-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40";

export function AgendaToolbar({
  view,
  date,
  todayKey,
  barberId,
  barbers,
  canCreate,
}: Props) {
  return (
    <div className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav
          aria-label="Modo de visualização"
          className="flex flex-wrap gap-1 rounded-xl border border-zinc-800 bg-zinc-950 p-1"
        >
          {AGENDA_VIEWS.map((item) => {
            const active = item.key === view;
            return (
              <Link
                key={item.key}
                href={agendaHref(item.key, date, barberId)}
                aria-current={active ? "page" : undefined}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40 ${
                  active
                    ? "bg-amber-400 text-zinc-950"
                    : "text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        {canCreate ? (
          <Link
            href="/agendamentos/novo"
            className="inline-flex items-center justify-center rounded-lg bg-amber-400 px-4 py-2 text-sm font-semibold text-zinc-950 transition-colors hover:bg-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/60"
          >
            Novo agendamento
          </Link>
        ) : null}
      </div>

      <div className="flex flex-col gap-3 border-t border-zinc-800 pt-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1">
            <Link
              href={agendaHref(view, shiftAgendaDate(view, date, -1), barberId)}
              className={NAV_BUTTON}
              aria-label="Período anterior"
            >
              ←
            </Link>
            <Link
              href={agendaHref(view, todayKey, barberId)}
              className={NAV_BUTTON}
            >
              Hoje
            </Link>
            <Link
              href={agendaHref(view, shiftAgendaDate(view, date, 1), barberId)}
              className={NAV_BUTTON}
              aria-label="Próximo período"
            >
              →
            </Link>
          </div>
          <span className="text-base font-medium text-zinc-100">
            {formatDayHeading(date)}
          </span>
        </div>

        <form
          method="get"
          aria-label="Filtrar agenda"
          className="flex flex-wrap items-center gap-2"
        >
          <input type="hidden" name="visao" value={view} />
          <DatePicker
            name="data"
            defaultValue={date}
            todayKey={todayKey}
            autoSubmit
            aria-label="Data da agenda"
          />
          <label htmlFor="agenda-barbeiro" className="sr-only">
            Barbeiro
          </label>
          <select
            id="agenda-barbeiro"
            name="barbeiro"
            defaultValue={barberId ?? ""}
            className={FIELD_CLASS}
          >
            <option value="">Todos os barbeiros</option>
            {barbers.map((barber) => (
              <option key={barber.id} value={barber.id}>
                {barber.name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="rounded-lg border border-amber-400/40 px-3 py-2 text-sm font-medium text-amber-300 transition-colors hover:bg-amber-400/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40"
          >
            Aplicar
          </button>
        </form>
      </div>
    </div>
  );
}
