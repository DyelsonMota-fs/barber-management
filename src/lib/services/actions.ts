"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth/session";
import { revalidatePublicCatalog } from "@/lib/public-booking/queries";
import { SERVICE_PHOTO_BUCKET, removeImage, uploadImage } from "@/lib/media/image";
import { createClient } from "@/lib/supabase/server";
import { isUuid, parseServiceForm } from "./validation";
import type { ServiceFormState } from "./types";

const SAVE_ERROR = "Não foi possível salvar o serviço. Tente novamente.";

// Erros de restrição do banco (23514) têm mensagens genéricas; a validação do formulário já cobre os casos de usuário.
function isCheckViolation(error: { code?: string }): boolean {
  return error.code === "23514";
}

function revalidateServices(id?: string) {
  revalidatePath("/servicos");
  if (id) revalidatePath(`/servicos/${id}`);
  revalidatePublicCatalog();
}

export async function createServiceAction(
  _previous: ServiceFormState,
  formData: FormData,
): Promise<ServiceFormState> {
  const profile = await requirePermission("services:manage");

  const parsed = parseServiceForm(formData);
  if (!parsed.ok)
    return {
      error: "Revise os campos destacados.",
      fieldErrors: parsed.errors,
      values: parsed.values,
    };

  const supabase = await createClient();
  let photoPath: string | null = null;
  if (parsed.data.photo) {
    try {
      photoPath = await uploadImage(
        supabase,
        SERVICE_PHOTO_BUCKET,
        crypto.randomUUID(),
        parsed.data.photo,
      );
    } catch {
      return { error: "Não foi possível enviar a imagem. Tente novamente.", values: parsed.values };
    }
  }

  const { data: created, error } = await supabase
    .from("services")
    .insert({
      name: parsed.data.name,
      description: parsed.data.description,
      price: parsed.data.price,
      duration_minutes: parsed.data.durationMinutes,
      category: parsed.data.category,
      active: parsed.data.active,
      photo_path: photoPath,
    })
    .select("id")
    .single();
  if (error || !created) {
    await removeImage(supabase, SERVICE_PHOTO_BUCKET, photoPath);
    return {
      error: isCheckViolation(error ?? {})
        ? "Verifique os valores informados."
        : SAVE_ERROR,
      values: parsed.values,
    };
  }

  const { error: auditError } = await supabase.from("audit_logs").insert({
    actor_id: profile.id,
    action: "service.created",
    entity_table: "services",
    entity_id: created.id,
    details: { name: parsed.data.name, price: parsed.data.price },
  });
  if (auditError)
    console.error("Falha ao registrar auditoria do serviço", auditError);

  revalidateServices(created.id);
  redirect(`/servicos/${created.id}?aviso=criado`);
}

export async function updateServiceAction(
  serviceId: string,
  _previous: ServiceFormState,
  formData: FormData,
): Promise<ServiceFormState> {
  const profile = await requirePermission("services:manage");
  if (!isUuid(serviceId)) return { error: "Serviço inválido." };

  const parsed = parseServiceForm(formData);
  if (!parsed.ok)
    return {
      error: "Revise os campos destacados.",
      fieldErrors: parsed.errors,
      values: parsed.values,
    };

  const supabase = await createClient();
  const { data: current } = await supabase
    .from("services")
    .select("photo_path")
    .eq("id", serviceId)
    .maybeSingle();
  if (!current) return { error: "Serviço não encontrado." };

  let newPhotoPath: string | null = null;
  if (parsed.data.photo) {
    try {
      newPhotoPath = await uploadImage(
        supabase,
        SERVICE_PHOTO_BUCKET,
        serviceId,
        parsed.data.photo,
      );
    } catch {
      return { error: "Não foi possível enviar a imagem. Tente novamente.", values: parsed.values };
    }
  }

  // Alterar o preço não toca em agendamentos: o valor praticado fica gravado em appointments.price_snapshot.
  const { data: updated, error } = await supabase
    .from("services")
    .update({
      name: parsed.data.name,
      description: parsed.data.description,
      price: parsed.data.price,
      duration_minutes: parsed.data.durationMinutes,
      category: parsed.data.category,
      active: parsed.data.active,
      photo_path: newPhotoPath ?? current.photo_path,
      updated_at: new Date().toISOString(),
    })
    .eq("id", serviceId)
    .select("id");
  if (error) {
    await removeImage(supabase, SERVICE_PHOTO_BUCKET, newPhotoPath);
    return {
      error: isCheckViolation(error)
        ? "Verifique os valores informados."
        : SAVE_ERROR,
      values: parsed.values,
    };
  }
  if (!updated || updated.length === 0) {
    await removeImage(supabase, SERVICE_PHOTO_BUCKET, newPhotoPath);
    return { error: "Serviço não encontrado." };
  }
  // A imagem anterior só sai do Storage depois que o registro já aponta para a nova.
  if (newPhotoPath) await removeImage(supabase, SERVICE_PHOTO_BUCKET, current.photo_path);

  const { error: auditError } = await supabase.from("audit_logs").insert({
    actor_id: profile.id,
    action: "service.updated",
    entity_table: "services",
    entity_id: serviceId,
    details: {
      name: parsed.data.name,
      price: parsed.data.price,
      active: parsed.data.active,
    },
  });
  if (auditError)
    console.error("Falha ao registrar auditoria do serviço", auditError);

  revalidateServices(serviceId);
  redirect(`/servicos/${serviceId}?aviso=atualizado`);
}

export async function setServiceActiveAction(
  serviceId: string,
  nextActive: boolean,
): Promise<void> {
  const profile = await requirePermission("services:manage");
  if (!isUuid(serviceId)) return;

  const supabase = await createClient();
  const { data: updated, error } = await supabase
    .from("services")
    .update({ active: nextActive, updated_at: new Date().toISOString() })
    .eq("id", serviceId)
    .select("id");
  if (error || !updated || updated.length === 0) {
    console.error("Falha ao alterar status do serviço", error);
    redirect(`/servicos/${serviceId}?aviso=erro`);
  }

  const { error: auditError } = await supabase.from("audit_logs").insert({
    actor_id: profile.id,
    action: nextActive ? "service.activated" : "service.deactivated",
    entity_table: "services",
    entity_id: serviceId,
    details: {},
  });
  if (auditError)
    console.error("Falha ao registrar auditoria do serviço", auditError);

  revalidateServices(serviceId);
  redirect(
    `/servicos/${serviceId}?aviso=${nextActive ? "ativado" : "desativado"}`,
  );
}
