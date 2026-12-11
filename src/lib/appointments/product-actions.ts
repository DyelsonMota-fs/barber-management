"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth/session";
import { isUuid } from "@/lib/services/validation";
import { createClient } from "@/lib/supabase/server";
import { parseLineForm } from "@/lib/products/validation";

const GENERIC_ERROR =
  "Não foi possível atualizar os produtos do atendimento. Tente novamente.";

// P0001 e P0002 são mensagens de negócio escritas pelo banco; 42501 é acesso negado.
const USER_FACING_CODES = new Set(["P0001", "P0002", "42501"]);

function redirectWithError(appointmentId: string, message: string): never {
  redirect(
    `/agendamentos/${appointmentId}?erro=produto&motivo=${encodeURIComponent(message)}`,
  );
}

function revalidateAppointment(appointmentId: string) {
  revalidatePath(`/agendamentos/${appointmentId}`);
  revalidatePath("/agendamentos");
  revalidatePath("/financeiro");
  revalidatePath("/dashboard");
}

// Usadas como actions de formulário; o banco decide se o perfil pode alterar o atendimento.
export async function addAppointmentProductAction(
  appointmentId: string,
  formData: FormData,
): Promise<void> {
  await requirePermission("products:link");
  if (!isUuid(appointmentId)) redirect("/agendamentos");

  const parsed = parseLineForm(formData);
  if (!parsed.ok) redirectWithError(appointmentId, parsed.error);

  const supabase = await createClient();
  const { error } = await supabase.rpc("add_appointment_product", {
    p_appointment_id: appointmentId,
    p_product_id: parsed.productId,
    p_quantity: parsed.quantity,
  });
  if (error) {
    console.error("Falha ao vincular produto ao atendimento", error);
    redirectWithError(
      appointmentId,
      USER_FACING_CODES.has(error.code ?? "") ? error.message : GENERIC_ERROR,
    );
  }

  revalidateAppointment(appointmentId);
  redirect(`/agendamentos/${appointmentId}?aviso=produto`);
}

export async function removeAppointmentProductAction(
  appointmentId: string,
  lineId: string,
): Promise<void> {
  await requirePermission("products:link");
  if (!isUuid(appointmentId)) redirect("/agendamentos");
  if (!isUuid(lineId))
    redirectWithError(appointmentId, "Produto do atendimento inválido.");

  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_appointment_product", {
    p_line_id: lineId,
  });
  if (error) {
    console.error("Falha ao remover produto do atendimento", error);
    redirectWithError(
      appointmentId,
      USER_FACING_CODES.has(error.code ?? "") ? error.message : GENERIC_ERROR,
    );
  }

  revalidateAppointment(appointmentId);
  redirect(`/agendamentos/${appointmentId}?aviso=produto_removido`);
}
