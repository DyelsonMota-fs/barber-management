import { AgendaList } from "@/components/appointments/agenda-list";
import { AgendaMonthGrid } from "@/components/appointments/agenda-month-grid";
import { AgendaWeekGrid } from "@/components/appointments/agenda-week-grid";
import { AgendaToolbar } from "@/components/appointments/agenda-toolbar";
import { PageHeading } from "@/components/page-heading";
import { hasPermission } from "@/lib/auth/permissions";
import { requirePermission } from "@/lib/auth/session";
import { getBusinessTimeZone } from "@/lib/client-portal/queries";
import { toDateKey } from "@/lib/dashboard/period";
import {
  agendaRange,
  parseAgendaView,
  resolveAgendaDate,
} from "@/lib/appointments/period";
import {
  getAppointmentFormOptions,
  listAppointments,
} from "@/lib/appointments/queries";
import { isUuid } from "@/lib/services/validation";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function AgendamentosPage({ searchParams }: PageProps) {
  const profile = await requirePermission("appointments:view");
  const params = await searchParams;
  const timeZone = await getBusinessTimeZone();

  const view = parseAgendaView(firstParam(params.visao));
  const date = resolveAgendaDate(firstParam(params.data), timeZone);
  const requestedBarber = firstParam(params.barbeiro) ?? null;
  const barberId =
    requestedBarber && isUuid(requestedBarber) ? requestedBarber : null;
  const canCreate = hasPermission(profile.role, "appointments:manage");

  const [items, options] = await Promise.all([
    listAppointments(agendaRange(view, date), timeZone, barberId),
    getAppointmentFormOptions(),
  ]);

  return (
    <>
      <PageHeading
        eyebrow="Operação"
        title="Agendamentos"
        description="Agenda diária, semanal, mensal e por barbeiro. Horários no fuso da barbearia."
      />
      <div className="space-y-6">
        <AgendaToolbar
          view={view}
          date={date}
          todayKey={toDateKey(new Date(), timeZone)}
          barberId={barberId}
          barbers={options.barbers}
          canCreate={canCreate}
        />
        {view === "mes" ? (
          <AgendaMonthGrid
            date={date}
            todayKey={toDateKey(new Date(), timeZone)}
            items={items}
            timeZone={timeZone}
            barberId={barberId}
          />
        ) : view === "semana" ? (
          <AgendaWeekGrid
            date={date}
            todayKey={toDateKey(new Date(), timeZone)}
            items={items}
            timeZone={timeZone}
          />
        ) : (
          <AgendaList view={view} items={items} timeZone={timeZone} />
        )}
      </div>
    </>
  );
}
