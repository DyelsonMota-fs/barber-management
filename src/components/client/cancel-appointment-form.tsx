"use client";

import { useActionState } from "react";
import { FormError } from "@/components/auth/form-field";
import { SubmitButton } from "@/components/auth/submit-button";
import { cancelAppointmentAction } from "@/lib/client-portal/actions";

type Props = { appointmentId: string };

export function CancelAppointmentForm({ appointmentId }: Props) {
  const [state, formAction] = useActionState(cancelAppointmentAction, undefined);

  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="appointment_id" value={appointmentId} />
      <FormError message={state?.error} />
      {state?.success ? (
        <p role="status" className="text-sm text-emerald-300">
          {state.success}
        </p>
      ) : (
        <SubmitButton label="Cancelar agendamento" pendingLabel="Cancelando..." />
      )}
    </form>
  );
}
