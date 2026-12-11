"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth/session";
import { isUuid } from "@/lib/services/validation";
import { createClient } from "@/lib/supabase/server";
import { parseClientForm } from "./validation";
import type { ClientFormState, ClientFormValues } from "./types";

const SAVE_ERROR = "Não foi possível salvar o cliente. Tente novamente.";
const DUPLICATE_PHONE = "Já existe um cliente ativo com este telefone.";
const DUPLICATE_EMAIL = "Já existe um cliente ativo com este e-mail.";

// Os índices parciais de clientes ativos (migration 0008) garantem a unicidade mesmo com duas gravações simultâneas.
function duplicateField(error: { code?: string; message?: string } | null): "phone" | "email" | null {
  if (error?.code !== "23505") return null;
  return error.message?.includes("clients_email_active_unique") ? "email" : "phone";
}

function saveFailure(error: { code?: string; message?: string } | null, values: ClientFormValues): ClientFormState {
  const duplicate = duplicateField(error);
  if (duplicate === "phone") {
    return { error: "Revise os campos destacados.", fieldErrors: { phone: DUPLICATE_PHONE }, values };
  }
  if (duplicate === "email") {
    return { error: "Revise os campos destacados.", fieldErrors: { email: DUPLICATE_EMAIL }, values };
  }
  if (error?.code === "23514") return { error: "Verifique os valores informados.", values };
  return { error: SAVE_ERROR, values };
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function revalidateClients(id?: string) {
  revalidatePath("/clientes");
  if (id) revalidatePath(`/clientes/${id}`);
}

export async function createClientAction(_previous: ClientFormState, formData: FormData): Promise<ClientFormState> {
  const profile = await requirePermission("clients:manage");

  const parsed = parseClientForm(formData, todayIsoDate());
  if (!parsed.ok) return { error: "Revise os campos destacados.", fieldErrors: parsed.errors, values: parsed.values };

  const supabase = await createClient();
  const { data: created, error } = await supabase
    .from("clients")
    .insert({
      name: parsed.data.name,
      phone: parsed.data.phone,
      email: parsed.data.email,
      birth_date: parsed.data.birthDate,
      notes: parsed.data.notes,
      active: parsed.data.active,
    })
    .select("id")
    .single();
  if (error || !created) return saveFailure(error, parsed.values);

  const { error: auditError } = await supabase.from("audit_logs").insert({
    actor_id: profile.id,
    action: "client.created",
    entity_table: "clients",
    entity_id: created.id,
    details: {},
  });
  if (auditError) console.error("Falha ao registrar auditoria do cliente", auditError);

  revalidateClients(created.id);
  redirect(`/clientes/${created.id}?aviso=criado`);
}

export async function updateClientAction(clientId: string, _previous: ClientFormState, formData: FormData): Promise<ClientFormState> {
  const profile = await requirePermission("clients:manage");
  if (!isUuid(clientId)) return { error: "Cliente inválido." };

  const parsed = parseClientForm(formData, todayIsoDate());
  if (!parsed.ok) return { error: "Revise os campos destacados.", fieldErrors: parsed.errors, values: parsed.values };

  const supabase = await createClient();
  // Nunca apaga o cadastro: o status ativo/inativo é alterado por setClientActiveAction.
  const { data: updated, error } = await supabase
    .from("clients")
    .update({
      name: parsed.data.name,
      phone: parsed.data.phone,
      email: parsed.data.email,
      birth_date: parsed.data.birthDate,
      notes: parsed.data.notes,
      updated_at: new Date().toISOString(),
    })
    .eq("id", clientId)
    .select("id");
  if (error) return saveFailure(error, parsed.values);
  if (!updated || updated.length === 0) return { error: "Cliente não encontrado." };

  const { error: auditError } = await supabase.from("audit_logs").insert({
    actor_id: profile.id,
    action: "client.updated",
    entity_table: "clients",
    entity_id: clientId,
    details: {},
  });
  if (auditError) console.error("Falha ao registrar auditoria do cliente", auditError);

  revalidateClients(clientId);
  redirect(`/clientes/${clientId}?aviso=atualizado`);
}

export async function setClientActiveAction(clientId: string, nextActive: boolean): Promise<void> {
  const profile = await requirePermission("clients:manage");
  if (!isUuid(clientId)) return;

  const supabase = await createClient();
  const { data: updated, error } = await supabase
    .from("clients")
    .update({ active: nextActive, updated_at: new Date().toISOString() })
    .eq("id", clientId)
    .select("id");
  if (error && duplicateField(error)) redirect(`/clientes/${clientId}?aviso=telefone-duplicado`);
  if (error || !updated || updated.length === 0) {
    console.error("Falha ao alterar status do cliente", error);
    redirect(`/clientes/${clientId}?aviso=erro`);
  }

  const { error: auditError } = await supabase.from("audit_logs").insert({
    actor_id: profile.id,
    action: nextActive ? "client.activated" : "client.deactivated",
    entity_table: "clients",
    entity_id: clientId,
    details: {},
  });
  if (auditError) console.error("Falha ao registrar auditoria do cliente", auditError);

  revalidateClients(clientId);
  redirect(`/clientes/${clientId}?aviso=${nextActive ? "ativado" : "desativado"}`);
}
