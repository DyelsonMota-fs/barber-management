"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth/session";
import type { FormState } from "@/lib/availability/types";
import { createClient } from "@/lib/supabase/server";
import { parseBusinessProfile, parseNotificationPreferences } from "./validation";

const SETTINGS_PATH = "/configuracoes";
const NOTIFICATIONS_PATH = "/configuracoes/notificacoes";
const SAVE_ERROR = "Não foi possível salvar. Tente novamente.";

type RpcError = { code?: string; message?: string };

function messageFor(error: RpcError): string {
  if (error.code === "42501") return "Apenas administradores podem alterar as configurações.";
  if (error.code === "P0002") return "Revise o fuso horário e as preferências informadas.";
  if (error.code === "23514") return "Alguns valores estão fora do permitido.";
  return SAVE_ERROR;
}

export async function saveBusinessProfileAction(_previous: FormState, formData: FormData): Promise<FormState> {
  await requirePermission("settings:manage");

  const parsed = parseBusinessProfile(formData);
  if (!parsed.ok) return { error: "Revise os campos destacados.", fieldErrors: parsed.errors, values: parsed.values };

  const supabase = await createClient();
  // A moeda é fixa em BRL; o RPC valida o valor enviado.
  const { error } = await supabase.rpc("admin_save_business_profile", {
    p_business_name: parsed.data.name,
    p_phone: parsed.data.phone,
    p_email: parsed.data.email,
    p_address: parsed.data.address,
    p_logo_url: parsed.data.logoUrl,
    p_timezone: parsed.data.timeZone,
    p_currency: "BRL",
    p_cancellation_policy: parsed.data.cancellationPolicy || null,
    p_cancellation_min_hours: parsed.data.cancellationMinHours,
  });
  if (error) return { error: messageFor(error), values: parsed.values };

  revalidatePath(SETTINGS_PATH);
  redirect(`${SETTINGS_PATH}?aviso=perfil`);
}

export async function saveNotificationPreferencesAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  await requirePermission("settings:manage");

  const preferences = parseNotificationPreferences(formData);
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_save_notification_preferences", { p_preferences: preferences });
  if (error) return { error: messageFor(error) };

  revalidatePath(NOTIFICATIONS_PATH);
  redirect(`${NOTIFICATIONS_PATH}?aviso=notificacoes`);
}
