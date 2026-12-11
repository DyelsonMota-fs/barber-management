import { CalendarDays } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { appointmentStatusLabel, formatTime } from "@/lib/client-portal/format";
import type { AgendaItem } from "@/lib/dashboard/queries";
import type { AppointmentStatus } from "@/types/database";

type Props = { items: AgendaItem[]; timeZone: string };

const STATUS_CLASSES: Record<AppointmentStatus, string> = {
  pending: "border-amber-400/40 bg-amber-400/10 text-amber-300",
  confirmed: "border-sky-400/40 bg-sky-400/10 text-sky-300",
  in_service: "border-violet-400/40 bg-violet-400/10 text-violet-300",
  completed: "border-emerald-400/40 bg-emerald-400/10 text-emerald-300",
  cancelled: "border-rose-400/40 bg-rose-400/10 text-rose-300",
  no_show: "border-zinc-600 bg-zinc-800 text-zinc-300",
};

export function TodayAgenda({ items, timeZone }: Props) {
  if (items.length === 0) {
    return (
      <EmptyState
        icon={CalendarDays}
        title="Nenhum agendamento hoje"
        description="Os próximos atendimentos do dia aparecerão aqui."
      />
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="text-xs uppercase tracking-wider text-zinc-500">
          <tr>
            <th scope="col" className="pb-3 font-medium">Horário</th>
            <th scope="col" className="pb-3 font-medium">Cliente</th>
            <th scope="col" className="pb-3 font-medium">Serviço</th>
            <th scope="col" className="pb-3 font-medium">Barbeiro</th>
            <th scope="col" className="pb-3 font-medium">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-800">
          {items.map((item) => (
            <tr key={item.id} className="transition-colors hover:bg-zinc-800/50">
              <td className="py-3 font-medium text-zinc-100">{formatTime(item.startAt, timeZone)}</td>
              <td className="py-3 text-zinc-200">{item.clientName}</td>
              <td className="py-3 text-zinc-400">{item.serviceName}</td>
              <td className="py-3 text-zinc-400">{item.barberName}</td>
              <td className="py-3">
                <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs ${STATUS_CLASSES[item.status]}`}>
                  {appointmentStatusLabel(item.status)}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
