import { PageHeading } from "@/components/page-heading";
import { AppointmentForm } from "@/components/appointments/appointment-form";
import { requirePermission } from "@/lib/auth/session";
import { createAppointmentAction } from "@/lib/appointments/actions";
import { getAppointmentFormOptions } from "@/lib/appointments/queries";
import { getBusinessTimeZone } from "@/lib/client-portal/queries";
import { toDateKey } from "@/lib/dashboard/period";
import { localTimeKey } from "@/lib/appointments/local-time";

export default async function NewAppointmentPage() {
  await requirePermission("appointments:manage");
  const [options, timeZone] = await Promise.all([
    getAppointmentFormOptions(),
    getBusinessTimeZone(),
  ]);
  const now = new Date();

  return (
    <>
      <PageHeading
        eyebrow="Operação"
        title="Novo agendamento"
        description="O horário é validado no servidor contra disponibilidade, bloqueios e agendamentos existentes."
      />
      <div className="max-w-3xl">
        <AppointmentForm
          mode="create"
          action={createAppointmentAction}
          options={options}
          defaults={{
            date: toDateKey(now, timeZone),
            time: localTimeKey(now.toISOString(), timeZone),
          }}
          cancelHref="/agendamentos"
        />
      </div>
    </>
  );
}
