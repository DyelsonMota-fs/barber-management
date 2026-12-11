"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getBusinessTimeZone } from "@/lib/client-portal/queries";
import { requirePermission } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/services/validation";
import type { FormState } from "./types";
import { parseBarberBlock, parseBarberWeek, parseShopBreak, parseShopSettings } from "./validation";

type Client = Awaited<ReturnType<typeof createClient>>;

const SAVE_ERROR = "Não foi possível salvar. Tente novamente.";
const SHOP_PATH = "/configuracoes";

async function writeAudit(
  supabase: Client,
  actorId: string,
  action: string,
  entityTable: string,
  entityId: string,
  details: Record<string, unknown>,
) {
  const { error } = await supabase.from("audit_logs").insert({
    actor_id: actorId,
    action,
    entity_table: entityTable,
    entity_id: entityId,
    details,
  });
  if (error) console.error("Falha ao registrar auditoria de disponibilidade", error);
}

function revalidateShop() {
  revalidatePath(SHOP_PATH);
  revalidatePath("/agendar");
}

export async function saveShopSettingsAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const profile = await requirePermission("settings:manage");

  const parsed = parseShopSettings(formData);
  if (!parsed.ok) return { error: "Revise os campos destacados.", fieldErrors: parsed.errors, values: parsed.values };

  const supabase = await createClient();
  const { data: settings, error: settingsError } = await supabase
    .from("business_settings")
    .select("id")
    .limit(1)
    .maybeSingle();
  if (settingsError || !settings) return { error: SAVE_ERROR, values: parsed.values };
  const settingsId = String(settings.id);

  const { error: stepError } = await supabase
    .from("business_settings")
    .update({ slot_step_minutes: parsed.data.slotStep })
    .eq("id", settingsId);
  if (stepError) return { error: SAVE_ERROR, values: parsed.values };

  const { error: hoursError } = await supabase.from("business_hours").upsert(
    parsed.data.hours.map((day) => ({
      weekday: day.weekday,
      is_open: day.isOpen,
      open_time: day.open,
      close_time: day.close,
    })),
    { onConflict: "weekday" },
  );
  if (hoursError) return { error: SAVE_ERROR, values: parsed.values };

  await writeAudit(supabase, profile.id, "business_hours.updated", "business_settings", settingsId, {
    slot_step_minutes: parsed.data.slotStep,
  });

  revalidateShop();
  redirect(`${SHOP_PATH}?aviso=horarios`);
}

export async function addShopBreakAction(formData: FormData): Promise<void> {
  const profile = await requirePermission("settings:manage");

  const parsed = parseShopBreak(formData);
  if (!parsed.ok) redirect(`${SHOP_PATH}?aviso=erro_intervalo`);

  const supabase = await createClient();
  const { data: created, error } = await supabase
    .from("business_breaks")
    .insert({ weekday: parsed.data.weekday, start_time: parsed.data.start, end_time: parsed.data.end })
    .select("id")
    .single();
  if (error || !created) redirect(`${SHOP_PATH}?aviso=erro`);

  await writeAudit(supabase, profile.id, "business_break.created", "business_breaks", String(created.id), {
    weekday: parsed.data.weekday,
    start: parsed.data.start,
    end: parsed.data.end,
  });

  revalidateShop();
  redirect(`${SHOP_PATH}?aviso=intervalo_criado`);
}

export async function deleteShopBreakAction(breakId: string): Promise<void> {
  const profile = await requirePermission("settings:manage");
  if (!isUuid(breakId)) redirect(`${SHOP_PATH}?aviso=erro`);

  const supabase = await createClient();
  const { error } = await supabase.from("business_breaks").delete().eq("id", breakId);
  if (error) redirect(`${SHOP_PATH}?aviso=erro`);

  await writeAudit(supabase, profile.id, "business_break.deleted", "business_breaks", breakId, {});

  revalidateShop();
  redirect(`${SHOP_PATH}?aviso=intervalo_removido`);
}

export async function saveBarberScheduleAction(
  barberId: string,
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const profile = await requirePermission("barbers:manage");
  if (!isUuid(barberId)) return { error: "Barbeiro inválido." };

  const parsed = parseBarberWeek(formData);
  if (!parsed.ok) return { error: "Revise os campos destacados.", fieldErrors: parsed.errors, values: parsed.values };

  const supabase = await createClient();
  for (const day of parsed.data) {
    if (!day.active) {
      // Remover o expediente também remove os intervalos (ON DELETE CASCADE).
      const { error } = await supabase
        .from("barber_schedules")
        .delete()
        .eq("barber_id", barberId)
        .eq("weekday", day.weekday);
      if (error) return { error: SAVE_ERROR, values: parsed.values };
      continue;
    }

    const { data: schedule, error: scheduleError } = await supabase
      .from("barber_schedules")
      .upsert(
        { barber_id: barberId, weekday: day.weekday, start_time: day.start, end_time: day.end, active: true },
        { onConflict: "barber_id,weekday" },
      )
      .select("id")
      .single();
    if (scheduleError || !schedule) return { error: SAVE_ERROR, values: parsed.values };
    const scheduleId = String(schedule.id);

    // Os intervalos são substituídos: a trigger valida contra o expediente já atualizado.
    const { error: clearError } = await supabase.from("barber_breaks").delete().eq("schedule_id", scheduleId);
    if (clearError) return { error: SAVE_ERROR, values: parsed.values };

    if (day.breaks.length > 0) {
      const { error: breakError } = await supabase.from("barber_breaks").insert(
        day.breaks.map((item) => ({ schedule_id: scheduleId, start_time: item.start, end_time: item.end })),
      );
      if (breakError) return { error: SAVE_ERROR, values: parsed.values };
    }
  }

  await writeAudit(supabase, profile.id, "barber_schedule.updated", "barbers", barberId, {
    working_days: parsed.data.filter((day) => day.active).map((day) => day.weekday),
  });

  revalidatePath(`/barbeiros/${barberId}/disponibilidade`);
  redirect(`/barbeiros/${barberId}/disponibilidade?aviso=salvo`);
}

export async function createScheduleBlockAction(
  barberId: string,
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  await requirePermission("barbers:manage");
  if (!isUuid(barberId)) return { error: "Barbeiro inválido." };

  const timeZone = await getBusinessTimeZone();
  const parsed = parseBarberBlock(formData, timeZone);
  if (!parsed.ok) return { error: "Revise os campos destacados.", fieldErrors: parsed.errors, values: parsed.values };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_create_schedule_block", {
    p_barber_id: barberId,
    p_start_at: parsed.data.startAt,
    p_end_at: parsed.data.endAt,
    p_kind: parsed.data.kind,
    p_reason: parsed.data.reason ?? "",
  });
  if (error) return { error: describeBlockError(error), values: parsed.values };

  revalidatePath(`/barbeiros/${barberId}/disponibilidade`);
  redirect(`/barbeiros/${barberId}/disponibilidade?aviso=bloqueio&cancelados=${Number(data ?? 0)}`);
}

function describeBlockError(error: { code?: string; message: string }): string {
  if (error.code === "P0001") return error.message;
  if (error.code === "23P01") return "Já existe um bloqueio neste intervalo.";
  if (error.code === "23514") return "Intervalo inválido.";
  return SAVE_ERROR;
}

export async function deleteScheduleBlockAction(barberId: string, blockId: string): Promise<void> {
  await requirePermission("barbers:manage");
  if (!isUuid(barberId) || !isUuid(blockId)) redirect(`/barbeiros/${barberId}/disponibilidade?aviso=erro`);

  const supabase = await createClient();
  const { error } = await supabase.from("schedule_blocks").delete().eq("id", blockId);
  if (error) redirect(`/barbeiros/${barberId}/disponibilidade?aviso=erro`);

  revalidatePath(`/barbeiros/${barberId}/disponibilidade`);
  redirect(`/barbeiros/${barberId}/disponibilidade?aviso=bloqueio_removido`);
}
