import { setAppointmentStatusAction } from "@/lib/appointments/actions";
import { MAX_CANCEL_REASON_LENGTH } from "@/lib/appointments/types";
import { STATUS_ACTION_LABELS } from "@/lib/appointments/status";
import type { AppointmentStatus } from "@/types/database";

type Props = {
  appointmentId: string;
  allowed: AppointmentStatus[];
};

const TEXTAREA_CLASS =
  "w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 transition-colors hover:border-zinc-600 focus-visible:border-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40";

export function AppointmentStatusActions({ appointmentId, allowed }: Props) {
  if (allowed.length === 0) return null;

  return (
    <form action={setAppointmentStatusAction} className="space-y-3">
      <input type="hidden" name="appointment_id" value={appointmentId} />
      <div className="space-y-1.5">
        <label
          htmlFor="status-reason"
          className="block text-sm font-medium text-zinc-300"
        >
          Motivo (opcional, registrado em cancelamentos)
        </label>
        <textarea
          id="status-reason"
          name="reason"
          rows={2}
          maxLength={MAX_CANCEL_REASON_LENGTH}
          className={TEXTAREA_CLASS}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        {allowed.map((status) => (
          <button
            key={status}
            type="submit"
            name="status"
            value={status}
            className={`inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/60 ${
              status === "cancelled"
                ? "border border-red-500/50 text-red-300 hover:bg-red-500/10"
                : "bg-amber-400 text-zinc-950 hover:bg-amber-300"
            }`}
          >
            {STATUS_ACTION_LABELS[status]}
          </button>
        ))}
      </div>
    </form>
  );
}
