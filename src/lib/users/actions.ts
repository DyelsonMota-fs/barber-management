"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth/session";
import { getSiteUrl } from "@/lib/auth/site-url";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { isUuid, parseUserForm } from "./validation";
import type { ResendInviteState, UserFormState } from "./types";

// Códigos lançados pela função admin_save_user com mensagens já pensadas para o usuário.
const USER_FACING_ERROR_CODES = new Set(["P0001", "P0002", "42501"]);

const GENERIC_SAVE_ERROR = "Não foi possível salvar o usuário. Tente novamente.";

function saveErrorMessage(error: { code?: string; message: string }): string {
  return USER_FACING_ERROR_CODES.has(error.code ?? "") ? error.message : GENERIC_SAVE_ERROR;
}

async function inviteRedirectUrl(): Promise<string> {
  return `${await getSiteUrl()}/auth/callback?next=${encodeURIComponent("/redefinir-senha")}`;
}

export async function createUserAction(_previous: UserFormState, formData: FormData): Promise<UserFormState> {
  await requirePermission("users:manage");

  const parsed = parseUserForm(formData, "create");
  if (!parsed.ok) return { error: "Revise os campos destacados.", fieldErrors: parsed.errors, values: parsed.values };
  const { data } = parsed;
  const values = {
    fullName: data.fullName,
    email: data.email,
    role: data.role,
    barberId: data.barberId ?? "",
    phone: data.phone ?? "",
    active: data.active,
  };

  let invitedId: string;
  try {
    // account_type = 'client' faz o trigger handle_new_user criar o perfil ativo e o cadastro em clients com telefone.
    const { data: invited, error } = await createAdminClient().auth.admin.inviteUserByEmail(data.email, {
      data: {
        full_name: data.fullName,
        ...(data.role === "client" ? { account_type: "client", phone: data.phone } : {}),
      },
      redirectTo: await inviteRedirectUrl(),
    });
    if (error || !invited.user) {
      const alreadyExists = error?.message.toLowerCase().includes("already");
      return {
        error: alreadyExists ? "Já existe um usuário cadastrado com este e-mail." : "Não foi possível enviar o convite.",
        values,
      };
    }
    invitedId = invited.user.id;
  } catch (error) {
    console.error("Falha ao enviar convite", error);
    return { error: "Serviço de convites indisponível. Verifique a configuração do servidor.", values };
  }

  // A sessão do administrador executa a alteração; a função no banco valida o papel e as regras de negócio.
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_save_user", {
    p_user_id: invitedId,
    p_full_name: data.fullName,
    p_role: data.role,
    p_active: data.active,
    p_barber_id: data.barberId,
    p_action: "user.invited",
  });
  if (error) {
    // Evita deixar um convite órfão quando o perfil não pode ser configurado.
    await createAdminClient().auth.admin.deleteUser(invitedId).catch((cleanupError) => {
      console.error("Falha ao desfazer convite após erro de cadastro", cleanupError);
    });
    return { error: saveErrorMessage(error), values };
  }

  revalidatePath("/users");
  redirect(`/users/${invitedId}?aviso=convidado`);
}

export async function updateUserAction(userId: string, _previous: UserFormState, formData: FormData): Promise<UserFormState> {
  await requirePermission("users:manage");
  if (!isUuid(userId)) return { error: "Usuário inválido." };

  const parsed = parseUserForm(formData, "edit");
  if (!parsed.ok) return { error: "Revise os campos destacados.", fieldErrors: parsed.errors, values: parsed.values };
  const { data } = parsed;

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_save_user", {
    p_user_id: userId,
    p_full_name: data.fullName,
    p_role: data.role,
    p_active: data.active,
    p_barber_id: data.barberId,
    p_action: "user.updated",
  });
  if (error) {
    return {
      error: saveErrorMessage(error),
      values: { fullName: data.fullName, email: "", role: data.role, barberId: data.barberId ?? "", phone: "", active: data.active },
    };
  }

  revalidatePath("/users");
  revalidatePath(`/users/${userId}`);
  redirect(`/users/${userId}?aviso=atualizado`);
}

export async function resendInviteAction(userId: string, _previous: ResendInviteState, _formData: FormData): Promise<ResendInviteState> {
  const profile = await requirePermission("users:manage");
  if (!isUuid(userId)) return { error: "Usuário inválido." };

  try {
    const admin = createAdminClient();
    const { data: found, error: findError } = await admin.auth.admin.getUserById(userId);
    if (findError || !found.user) return { error: "Usuário não encontrado." };
    if (found.user.email_confirmed_at) {
      return { error: "Este usuário já definiu a senha. Use a recuperação de senha, se necessário." };
    }
    if (!found.user.email) return { error: "O usuário não possui e-mail cadastrado." };

    const { error } = await admin.auth.admin.inviteUserByEmail(found.user.email, {
      redirectTo: await inviteRedirectUrl(),
    });
    if (error) return { error: "Não foi possível reenviar o convite." };
  } catch (error) {
    console.error("Falha ao reenviar convite", error);
    return { error: "Serviço de convites indisponível. Verifique a configuração do servidor." };
  }

  const supabase = await createClient();
  const { error: auditError } = await supabase.from("audit_logs").insert({
    actor_id: profile.id,
    action: "user.invite_resent",
    entity_table: "profiles",
    entity_id: userId,
    details: {},
  });
  if (auditError) console.error("Falha ao registrar auditoria do reenvio de convite", auditError);

  return { message: "Convite reenviado com sucesso." };
}
