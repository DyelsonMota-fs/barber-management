import { isValidTime, zonedDateTimeToIso } from "@/lib/availability/time";
import { isValidDateKey } from "@/lib/dashboard/period";
import { isUuid } from "@/lib/services/validation";
import {
  MAX_APPOINTMENT_NOTES_LENGTH,
  type AppointmentFieldName,
} from "./types";

export type AppointmentInput = {
  clientId: string;
  barberId: string;
  serviceId: string;
  startAt: string;
  notes: string | null;
};

export type AppointmentParseResult =
  | { ok: true; data: AppointmentInput; values: Record<string, string> }
  | {
      ok: false;
      errors: Partial<Record<AppointmentFieldName, string>>;
      values: Record<string, string>;
    };

function formValues(formData: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string") values[key] = value.trim();
  }
  return values;
}

// A regra de "não agendar no passado" e a disponibilidade são validadas de novo no banco (staff_save_appointment).
export function parseAppointmentForm(
  formData: FormData,
  timeZone: string,
): AppointmentParseResult {
  const values = formValues(formData);
  const errors: Partial<Record<AppointmentFieldName, string>> = {};

  if (!values.client_id || !isUuid(values.client_id))
    errors.client_id = "Escolha o cliente.";
  if (!values.barber_id || !isUuid(values.barber_id))
    errors.barber_id = "Escolha o barbeiro.";
  if (!values.service_id || !isUuid(values.service_id))
    errors.service_id = "Escolha o serviço.";

  const dateOk = isValidDateKey(values.date);
  if (!dateOk) errors.date = "Informe uma data válida.";

  const timeOk = isValidTime(values.time ?? "");
  if (!timeOk) errors.time = "Informe um horário válido.";

  let startAt: string | null = null;
  if (dateOk && timeOk) {
    startAt = zonedDateTimeToIso(`${values.date}T${values.time}`, timeZone);
    if (!startAt) errors.time = "Informe um horário válido.";
  }

  const notes = values.notes ?? "";
  if (notes.length > MAX_APPOINTMENT_NOTES_LENGTH) {
    errors.notes = `Use até ${MAX_APPOINTMENT_NOTES_LENGTH} caracteres.`;
  }

  if (Object.keys(errors).length > 0 || !startAt)
    return { ok: false, errors, values };

  return {
    ok: true,
    data: {
      clientId: values.client_id,
      barberId: values.barber_id,
      serviceId: values.service_id,
      startAt,
      notes: notes || null,
    },
    values,
  };
}

export function parseStatusForm(
  formData: FormData,
): { appointmentId: string; status: string; reason: string | null } | null {
  const values = formValues(formData);
  if (!isUuid(values.appointment_id ?? "")) return null;
  return {
    appointmentId: values.appointment_id,
    status: values.status ?? "",
    reason: values.reason ? values.reason.slice(0, 200) : null,
  };
}
