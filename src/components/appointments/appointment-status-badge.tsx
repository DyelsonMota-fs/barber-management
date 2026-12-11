import { appointmentStatusLabel } from "@/lib/client-portal/format";
import type { AppointmentStatus } from "@/types/database";

const STATUS_CLASSES: Record<AppointmentStatus, string> = {
  pending: "border-zinc-600 bg-zinc-800 text-zinc-300",
  confirmed: "border-sky-500/40 bg-sky-500/10 text-sky-300",
  in_service: "border-amber-400/50 bg-amber-400/10 text-amber-300",
  completed: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  cancelled: "border-red-500/40 bg-red-500/10 text-red-300",
  no_show: "border-orange-500/40 bg-orange-500/10 text-orange-300",
};

export function AppointmentStatusBadge({
  status,
}: {
  status: AppointmentStatus;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_CLASSES[status]}`}
    >
      {appointmentStatusLabel(status)}
    </span>
  );
}
