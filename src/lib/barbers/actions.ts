"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/services/validation";
import { revalidatePublicCatalog } from "@/lib/public-booking/queries";
import { removeBarberPhoto, uploadBarberPhoto } from "./photo";
import type { BarberFormState, BarberServicesFormState } from "./types";
import { parseBarberForm, parseCommissionInput } from "./validation";

type Client = Awaited<ReturnType<typeof createClient>>;

const SAVE_ERROR = "Não foi possível salvar o barbeiro. Tente novamente.";

// Mensagens genéricas do banco são traduzidas; a validação do formulário cobre os casos comuns.
function describeWriteError(error: { code?: string }): string {
  if (error.code === "23505")
    return "Telefone, e-mail ou perfil já estão cadastrados em outro barbeiro.";
  if (error.code === "23514")
    return "Verifique os dados informados. O perfil vinculado precisa ser de um barbeiro ativo.";
  return SAVE_ERROR;
}

function revalidateBarbers(id?: string) {
  revalidatePath("/barbeiros");
  revalidatePublicCatalog();
  if (id) {
    revalidatePath(`/barbeiros/${id}`);
    revalidatePath(`/barbeiros/${id}/editar`);
  }
}

async function writeAudit(
  supabase: Client,
  actorId: string,
  action: string,
  barberId: string,
  details: Record<string, unknown>,
) {
  const { error } = await supabase.from("audit_logs").insert({
    actor_id: actorId,
    action,
    entity_table: "barbers",
    entity_id: barberId,
    details,
  });
  if (error) console.error("Falha ao registrar auditoria do barbeiro", error);
}

// Telefone e e-mail ficam em barber_contacts; sem nenhum dos dois, o registro de contato é removido.
async function saveContact(
  supabase: Client,
  barberId: string,
  phone: string | null,
  email: string | null,
): Promise<string | null> {
  if (!phone && !email) {
    const { error } = await supabase
      .from("barber_contacts")
      .delete()
      .eq("barber_id", barberId);
    return error ? SAVE_ERROR : null;
  }
  const { error } = await supabase
    .from("barber_contacts")
    .upsert({ barber_id: barberId, phone, email }, { onConflict: "barber_id" });
  return error ? describeWriteError(error) : null;
}

export async function createBarberAction(
  _previous: BarberFormState,
  formData: FormData,
): Promise<BarberFormState> {
  const profile = await requirePermission("barbers:manage");

  const parsed = parseBarberForm(formData);
  if (!parsed.ok)
    return {
      error: "Revise os campos destacados.",
      fieldErrors: parsed.errors,
      values: parsed.values,
    };

  const supabase = await createClient();
  const barberId = crypto.randomUUID();

  let photoPath: string | null = null;
  if (parsed.data.photo) {
    try {
      photoPath = await uploadBarberPhoto(
        supabase,
        barberId,
        parsed.data.photo,
      );
    } catch {
      return {
        error: "Não foi possível enviar a foto. Tente novamente.",
        values: parsed.values,
      };
    }
  }

  const { error } = await supabase.from("barbers").insert({
    id: barberId,
    display_name: parsed.data.displayName,
    bio: parsed.data.bio,
    active: parsed.data.active,
    profile_id: parsed.data.profileId,
    photo_path: photoPath,
  });
  if (error) {
    await removeBarberPhoto(supabase, photoPath);
    return { error: describeWriteError(error), values: parsed.values };
  }

  const contactError = await saveContact(
    supabase,
    barberId,
    parsed.data.phone,
    parsed.data.email,
  );
  if (contactError) {
    await supabase.from("barbers").delete().eq("id", barberId);
    await removeBarberPhoto(supabase, photoPath);
    return { error: contactError, values: parsed.values };
  }

  await writeAudit(supabase, profile.id, "barber.created", barberId, {
    name: parsed.data.displayName,
  });

  revalidateBarbers(barberId);
  redirect(`/barbeiros/${barberId}?aviso=criado`);
}

export async function updateBarberAction(
  barberId: string,
  _previous: BarberFormState,
  formData: FormData,
): Promise<BarberFormState> {
  const profile = await requirePermission("barbers:manage");
  if (!isUuid(barberId)) return { error: "Barbeiro inválido." };

  const parsed = parseBarberForm(formData);
  if (!parsed.ok)
    return {
      error: "Revise os campos destacados.",
      fieldErrors: parsed.errors,
      values: parsed.values,
    };

  const supabase = await createClient();
  const { data: current, error: currentError } = await supabase
    .from("barbers")
    .select("photo_path")
    .eq("id", barberId)
    .maybeSingle();
  if (currentError) return { error: SAVE_ERROR, values: parsed.values };
  if (!current) return { error: "Barbeiro não encontrado." };

  let newPhotoPath: string | null = null;
  if (parsed.data.photo) {
    try {
      newPhotoPath = await uploadBarberPhoto(
        supabase,
        barberId,
        parsed.data.photo,
      );
    } catch {
      return {
        error: "Não foi possível enviar a foto. Tente novamente.",
        values: parsed.values,
      };
    }
  }

  const { data: updated, error } = await supabase
    .from("barbers")
    .update({
      display_name: parsed.data.displayName,
      bio: parsed.data.bio,
      active: parsed.data.active,
      profile_id: parsed.data.profileId,
      photo_path: newPhotoPath ?? current.photo_path,
      updated_at: new Date().toISOString(),
    })
    .eq("id", barberId)
    .select("id");
  if (error || !updated || updated.length === 0) {
    await removeBarberPhoto(supabase, newPhotoPath);
    return {
      error: error ? describeWriteError(error) : "Barbeiro não encontrado.",
      values: parsed.values,
    };
  }

  const contactError = await saveContact(
    supabase,
    barberId,
    parsed.data.phone,
    parsed.data.email,
  );
  if (contactError) return { error: contactError, values: parsed.values };

  // A foto anterior só sai do Storage depois que o registro já aponta para a nova.
  if (newPhotoPath) await removeBarberPhoto(supabase, current.photo_path);

  await writeAudit(supabase, profile.id, "barber.updated", barberId, {
    name: parsed.data.displayName,
    active: parsed.data.active,
    linked_profile: parsed.data.profileId !== null,
  });

  revalidateBarbers(barberId);
  redirect(`/barbeiros/${barberId}?aviso=atualizado`);
}

export async function setBarberActiveAction(
  barberId: string,
  nextActive: boolean,
): Promise<void> {
  const profile = await requirePermission("barbers:manage");
  if (!isUuid(barberId)) return;

  const supabase = await createClient();
  const { data: updated, error } = await supabase
    .from("barbers")
    .update({ active: nextActive, updated_at: new Date().toISOString() })
    .eq("id", barberId)
    .select("id");
  if (error || !updated || updated.length === 0) {
    console.error("Falha ao alterar status do barbeiro", error);
    redirect(`/barbeiros/${barberId}?aviso=erro`);
  }

  await writeAudit(
    supabase,
    profile.id,
    nextActive ? "barber.activated" : "barber.deactivated",
    barberId,
    {},
  );

  revalidateBarbers(barberId);
  redirect(
    `/barbeiros/${barberId}?aviso=${nextActive ? "ativado" : "desativado"}`,
  );
}

function readText(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

// Serviços inativos são ignorados: seus vínculos e comissões existentes são preservados.
export async function saveBarberServicesAction(
  barberId: string,
  _previous: BarberServicesFormState,
  formData: FormData,
): Promise<BarberServicesFormState> {
  const profile = await requirePermission("barbers:manage");
  if (!isUuid(barberId)) return { error: "Barbeiro inválido." };

  const supabase = await createClient();
  const { data: services, error: servicesError } = await supabase
    .from("services")
    .select("id, active");
  if (servicesError) return { error: SAVE_ERROR };

  const fieldErrors: Record<string, string> = {};
  const plan: {
    serviceId: string;
    linked: boolean;
    percentage: number | null;
  }[] = [];

  for (const service of services ?? []) {
    if (!service.active) continue;
    const serviceId = service.id as string;
    const commission = parseCommissionInput(
      readText(formData, `commission_${serviceId}`),
    );
    if (commission === "invalid") {
      fieldErrors[`commission_${serviceId}`] =
        "Use um percentual entre 0 e 100.";
    }
    plan.push({
      serviceId,
      linked: formData.get(`link_${serviceId}`) === "on",
      percentage: commission === "invalid" ? null : commission,
    });
  }

  const echoed: Record<string, string> = {};
  for (const item of plan) {
    echoed[`link_${item.serviceId}`] = item.linked ? "on" : "";
  }
  for (const service of services ?? []) {
    if (service.active)
      echoed[`commission_${service.id as string}`] = readText(
        formData,
        `commission_${service.id as string}`,
      );
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      error: "Revise os percentuais destacados.",
      fieldErrors,
      values: echoed,
    };
  }

  if (plan.length > 0) {
    const { error: linkError } = await supabase.from("barber_services").upsert(
      plan.map((item) => ({
        barber_id: barberId,
        service_id: item.serviceId,
        active: item.linked,
      })),
      { onConflict: "barber_id,service_id" },
    );
    if (linkError) return { error: SAVE_ERROR, values: echoed };
  }

  const { data: rules, error: rulesError } = await supabase
    .from("commission_rules")
    .select("id, service_id, percentage")
    .eq("barber_id", barberId)
    .eq("rule_type", "barber_service")
    .eq("active", true);
  if (rulesError) return { error: SAVE_ERROR, values: echoed };

  const rulesByService = new Map(
    (rules ?? []).map((rule) => [rule.service_id as string, rule]),
  );

  // Regras de comissão são gravadas pela RPC (0014): ela preserva o histórico e exige administrador.
  for (const item of plan) {
    const rule = rulesByService.get(item.serviceId);
    const target =
      item.linked && item.percentage !== null ? item.percentage : null;
    const current = rule ? Number(rule.percentage) : null;
    if (target === current) continue;

    const { error } = await supabase.rpc("save_commission_rule", {
      p_barber_id: barberId,
      p_service_id: item.serviceId,
      p_percentage: target,
    });
    if (error) return { error: describeWriteError(error), values: echoed };
  }

  await writeAudit(supabase, profile.id, "barber.services_updated", barberId, {
    linked_services: plan.filter((item) => item.linked).length,
  });

  revalidatePath(`/barbeiros/${barberId}`);
  revalidatePath(`/barbeiros/${barberId}/editar`);
  revalidatePublicCatalog();
  redirect(`/barbeiros/${barberId}/editar?aviso=servicos`);
}
