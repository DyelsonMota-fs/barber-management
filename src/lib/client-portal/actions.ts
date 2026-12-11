"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/users/validation";
import { getBusinessTimeZone } from "./queries";
import { formatTime } from "./format";
import type { ClientActionState, SlotsState } from "./types";
import { parseBookingInput, parseSlotQuery, readText, type SlotQueryInput } from "./validation";

// Códigos lançados pelas RPCs do cliente com mensagens pensadas para o usuário.
const USER_FACING_ERROR_CODES = new Set(["P0001", "P0002", "42501"]);
const GENERIC_ERROR = "Não foi possível concluir a operação. Tente novamente.";

function errorMessage(error: { code?: string; message: string }): string {
  return USER_FACING_ERROR_CODES.has(error.code ?? "") ? error.message : GENERIC_ERROR;
}

export async function loadSlotsAction(input: SlotQueryInput): Promise<SlotsState> {
  await requirePermission("client_portal:use");

  const parsed = parseSlotQuery(input);
  if (!parsed.ok) return { error: parsed.error };

  const supabase = await createClient();
  const [{ data, error }, timeZone] = await Promise.all([
    supabase.rpc("get_available_slots", {
      p_barber_id: parsed.data.barberId,
      p_service_id: parsed.data.serviceId,
      p_date: parsed.data.date,
    }),
    getBusinessTimeZone(),
  ]);

  if (error) return { error: GENERIC_ERROR };

  const rows = (data ?? []) as { slot_start: string }[];
  return {
    slots: rows.map((row) => ({ startAt: row.slot_start, label: formatTime(row.slot_start, timeZone) })),
  };
}

export async function bookAppointmentAction(_previous: ClientActionState, formData: FormData): Promise<ClientActionState> {
  await requirePermission("client_portal:use");

  const parsed = parseBookingInput({
    barberId: readText(formData, "barber_id"),
    serviceId: readText(formData, "service_id"),
    startAt: readText(formData, "start_at"),
  });
  if (!parsed.ok) return { error: parsed.error };

  const supabase = await createClient();
  const { error } = await supabase.rpc("client_book_appointment", {
    p_barber_id: parsed.data.barberId,
    p_service_id: parsed.data.serviceId,
    p_start_at: parsed.data.startAt,
  });
  if (error) return { error: errorMessage(error) };

  revalidatePath("/meus-agendamentos");
  redirect("/meus-agendamentos?agendado=1");
}

export async function cancelAppointmentAction(_previous: ClientActionState, formData: FormData): Promise<ClientActionState> {
  await requirePermission("client_portal:use");

  const appointmentId = readText(formData, "appointment_id");
  if (!isUuid(appointmentId)) return { error: "Agendamento inválido." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("client_cancel_appointment", { p_appointment_id: appointmentId });
  if (error) return { error: errorMessage(error) };

  revalidatePath("/meus-agendamentos");
  return { success: "Agendamento cancelado." };
}
