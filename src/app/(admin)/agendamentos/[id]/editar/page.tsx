import { notFound, redirect } from "next/navigation";
import { AppointmentForm } from "@/components/appointments/appointment-form";
import { PageHeading } from "@/components/page-heading";
import { updateAppointmentAction } from "@/lib/appointments/actions";
import { localTimeKey } from "@/lib/appointments/local-time";
import {
  getAppointmentDetail,
  getAppointmentFormOptions,
} from "@/lib/appointments/queries";
import { isEditable } from "@/lib/appointments/status";
import { requirePermission } from "@/lib/auth/session";
import { getBusinessTimeZone } from "@/lib/client-portal/queries";
import { toDateKey } from "@/lib/dashboard/period";
import { isUuid } from "@/lib/services/validation";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function EditAppointmentPage({ params }: Props) {
  await requirePermission("appointments:manage");
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const [detail, options, timeZone] = await Promise.all([
    getAppointmentDetail(id),
    getAppointmentFormOptions(),
    getBusinessTimeZone(),
  ]);
  if (!detail) notFound();
  if (!isEditable(detail.status)) redirect(`/agendamentos/${id}?erro=edicao`);

  return (
    <>
      <PageHeading
        eyebrow="Operação"
        title="Editar agendamento"
        description="Alterações geram registro no histórico."
      />
      <div className="max-w-3xl">
        <AppointmentForm
          mode="edit"
          action={updateAppointmentAction.bind(null, id)}
          options={options}
          defaults={{
            client_id: detail.clientId,
            barber_id: detail.barberId,
            service_id: detail.serviceId,
            date: toDateKey(new Date(detail.startAt), timeZone),
            time: localTimeKey(detail.startAt, timeZone),
            notes: detail.notes ?? "",
          }}
          cancelHref={`/agendamentos/${id}`}
        />
      </div>
    </>
  );
}
