"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth/session";
import { financeError } from "@/lib/finance/errors";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/services/validation";
import type { CommissionFormState } from "./types";
import { parseOptionalPercentage, parsePayoutForm, parseRequiredPercentage } from "./validation";

function revalidateCommissions() {
  revalidatePath("/comissoes");
  revalidatePath("/barbeiros");
}

function readText(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export async function setDefaultCommissionAction(
  _previous: CommissionFormState,
  formData: FormData,
): Promise<CommissionFormState> {
  await requirePermission("commissions:manage");

  const parsed = parseRequiredPercentage(readText(formData, "percentage"));
  if (!parsed.ok) return { error: parsed.error };

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_default_commission", { p_percentage: parsed.percentage });
  if (error) {
    console.error("Falha ao salvar comissão padrão", error);
    return financeError(error);
  }

  revalidateCommissions();
  return { success: "Percentual padrão atualizado.", done: true };
}

export async function setBarberCommissionAction(
  _previous: CommissionFormState,
  formData: FormData,
): Promise<CommissionFormState> {
  await requirePermission("commissions:manage");

  const barberId = readText(formData, "barberId");
  if (!isUuid(barberId)) return { error: "Selecione um barbeiro válido." };

  const parsed = parseOptionalPercentage(readText(formData, "percentage"));
  if (!parsed.ok) return { error: parsed.error };

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_barber_commission", {
    p_barber_id: barberId,
    p_percentage: parsed.percentage,
  });
  if (error) {
    console.error("Falha ao salvar comissão do barbeiro", error);
    return financeError(error);
  }

  revalidateCommissions();
  return { success: "Percentual do barbeiro atualizado.", done: true };
}

export async function registerPayoutAction(
  _previous: CommissionFormState,
  formData: FormData,
): Promise<CommissionFormState> {
  await requirePermission("commissions:manage");

  const parsed = parsePayoutForm(formData);
  if (!parsed.ok) return { error: parsed.error };

  const supabase = await createClient();
  const { error } = await supabase.rpc("register_commission_payout", {
    p_barber_id: parsed.barberId,
    p_commission_ids: parsed.commissionIds,
    p_method: parsed.method,
    p_notes: parsed.notes,
  });
  if (error) {
    console.error("Falha ao registrar repasse", error);
    return financeError(error);
  }

  revalidateCommissions();
  revalidatePath("/financeiro");
  return { success: "Repasse registrado.", done: true };
}
