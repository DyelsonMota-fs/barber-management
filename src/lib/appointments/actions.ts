"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getBusinessTimeZone } from "@/lib/client-portal/queries";
import { requirePermission } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/services/validation";
import { parseAppointmentForm, parseStatusForm } from "./validation";
import { APPOINTMENT_STATUSES, type AppointmentFormState } from "./types";
import type { AppointmentStatus } from "@/types/database";

const SAVE_ERROR = "Não foi possível salvar o agendamento. Tente novamente.";

type RpcError = { code?: string; message?: string } | null;

function isAppointmentStatus(value: string): value is AppointmentStatus {
  return (APPOINTMENT_STATUSES as readonly string[]).includes(value);
}

// P0001 e 42501 são mensagens de negócio escritas pelo banco (conflito, horário passado, cliente inativo etc.).
function saveFailure(error: RpcError): AppointmentFormState {
  if (error?.code === "P0001" || error?.code === "42501") {
    return { error: error.message ?? SAVE_ERROR };
  }
  return { error: SAVE_ERROR };
}

function revalidateAgenda(id?: string) {
  revalidatePath("/agendamentos");
  revalidatePath("/dashboard");
  if (id) revalidatePath(`/agendamentos/${id}`);
}

type SaveOutcome = { id: string } | { state: AppointmentFormState };

async function saveAppointment(
  appointmentId: string | null,
  formData: FormData,
): Promise<SaveOutcome> {
  await requirePermission("appointments:manage");
  const timeZone = await getBusinessTimeZone();

  const parsed = parseAppointmentForm(formData, timeZone);
  if (!parsed.ok) {
    return {
      state: {
        error: "Revise os campos destacados.",
        fieldErrors: parsed.errors,
        values: parsed.values,
      },
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("staff_save_appointment", {
    p_appointment_id: appointmentId,
    p_client_id: parsed.data.clientId,
    p_barber_id: parsed.data.barberId,
    p_service_id: parsed.data.serviceId,
    p_start_at: parsed.data.startAt,
    p_notes: parsed.data.notes,
  });
  if (error || typeof data !== "string") {
    console.error("Falha ao salvar agendamento", error);
    return { state: { ...saveFailure(error), values: parsed.values } };
  }
  return { id: data };
}

export async function createAppointmentAction(
  _previous: AppointmentFormState,
  formData: FormData,
): Promise<AppointmentFormState> {
  const outcome = await saveAppointment(null, formData);
  if (!("id" in outcome)) return outcome.state;
  revalidateAgenda(outcome.id);
  redirect(`/agendamentos/${outcome.id}?aviso=criado`);
}

export async function updateAppointmentAction(
  appointmentId: string,
  _previous: AppointmentFormState,
  formData: FormData,
): Promise<AppointmentFormState> {
  if (!isUuid(appointmentId)) return { error: "Agendamento inválido." };
  const outcome = await saveAppointment(appointmentId, formData);
  if (!("id" in outcome)) return outcome.state;
  revalidateAgenda(appointmentId);
  redirect(`/agendamentos/${appointmentId}?aviso=atualizado`);
}

// Usada como action de formulário simples; o servidor decide o que o perfil pode fazer (set_appointment_status).
export async function setAppointmentStatusAction(
  formData: FormData,
): Promise<void> {
  await requirePermission("appointments:update_status");

  const parsed = parseStatusForm(formData);
  if (!parsed || !isAppointmentStatus(parsed.status))
    redirect("/agendamentos?erro=status");

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_appointment_status", {
    p_appointment_id: parsed.appointmentId,
    p_status: parsed.status,
    p_reason: parsed.reason,
  });

  if (error) {
    console.error("Falha ao alterar status do agendamento", error);
    const reason =
      error.code === "P0001"
        ? "transicao"
        : error.code === "42501"
          ? "permissao"
          : "status";
    redirect(`/agendamentos/${parsed.appointmentId}?erro=${reason}`);
  }

  revalidateAgenda(parsed.appointmentId);
  redirect(`/agendamentos/${parsed.appointmentId}?aviso=status`);
}
