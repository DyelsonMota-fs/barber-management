import { CancelAppointmentForm } from "@/components/client/cancel-appointment-form";
import { appointmentStatusLabel, canClientCancel, CANCELLATION_NOTICE_HOURS, formatCurrency, formatDateTime } from "@/lib/client-portal/format";
import { getBusinessTimeZone, listMyAppointments } from "@/lib/client-portal/queries";
import type { ClientAppointment } from "@/lib/client-portal/types";

export const metadata = { title: "Meus agendamentos · Jr's Barber" };

type Props = { searchParams: Promise<{ agendado?: string }> };

const ACTIVE_STATUSES = new Set(["pending", "confirmed", "in_service"]);

export default async function MeusAgendamentosPage({ searchParams }: Props) {
  const { agendado } = await searchParams;
  const now = new Date();
  const [appointments, timeZone] = await Promise.all([listMyAppointments(), getBusinessTimeZone()]);

  const upcoming = appointments
    .filter((item) => ACTIVE_STATUSES.has(item.status) && new Date(item.endAt) >= now)
    .sort((a, b) => a.startAt.localeCompare(b.startAt));
  const history = appointments.filter((item) => !upcoming.includes(item));

  return (
    <section className="space-y-8">
      <header>
        <h1 className="text-2xl font-semibold text-zinc-50">Meus agendamentos</h1>
        <p className="mt-1 text-sm text-zinc-400">Acompanhe seus horários marcados e o histórico de atendimentos.</p>
      </header>

      {agendado === "1" ? (
        <p role="status" className="rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-3 py-2 text-sm text-emerald-300">
          Agendamento confirmado! Pagamento na barbearia.
        </p>
      ) : null}

      <div className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Próximos</h2>
        {upcoming.length === 0 ? (
          <EmptyState text="Você não tem agendamentos futuros." />
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {upcoming.map((item) => (
              <AppointmentCard key={item.id} item={item} timeZone={timeZone} now={now} showCancel />
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Histórico</h2>
        {history.length === 0 ? (
          <EmptyState text="Seus atendimentos anteriores aparecerão aqui." />
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {history.map((item) => (
              <AppointmentCard key={item.id} item={item} timeZone={timeZone} now={now} showCancel={false} />
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function EmptyState({ text }: { text: string }) {
  return <p className="rounded-xl border border-dashed border-zinc-700 px-4 py-8 text-center text-sm text-zinc-500">{text}</p>;
}

type CardProps = {
  item: ClientAppointment;
  timeZone: string;
  now: Date;
  showCancel: boolean;
};

function AppointmentCard({ item, timeZone, now, showCancel }: CardProps) {
  const cancellable = showCancel && canClientCancel(item.status, item.startAt, now);
  const tooLateToCancel = showCancel && !cancellable && ["pending", "confirmed"].includes(item.status);

  return (
    <li className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 transition-colors hover:border-zinc-700">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-medium text-zinc-100">{item.serviceName}</p>
          <p className="text-sm text-zinc-400">com {item.barberName}</p>
        </div>
        <span className="shrink-0 rounded-full border border-zinc-700 px-2.5 py-0.5 text-xs text-zinc-300">
          {appointmentStatusLabel(item.status)}
        </span>
      </div>
      <div className="flex items-center justify-between text-sm">
        <p className="capitalize text-zinc-200">{formatDateTime(item.startAt, timeZone)}</p>
        <p className="text-zinc-400">{formatCurrency(item.price)}</p>
      </div>
      {cancellable ? <CancelAppointmentForm appointmentId={item.id} /> : null}
      {tooLateToCancel ? (
        <p className="text-xs text-zinc-500">Cancelamento disponível somente até {CANCELLATION_NOTICE_HOURS} horas antes do horário.</p>
      ) : null}
    </li>
  );
}
