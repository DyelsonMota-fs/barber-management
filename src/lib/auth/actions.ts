"use server";

import { redirect } from "next/navigation";
import { parseSignUpForm } from "@/lib/client-portal/validation";
import { createClient } from "@/lib/supabase/server";
import { MIN_PASSWORD_LENGTH } from "./password";
import { getCurrentProfile } from "./session";
import { homePathForRole, safeNextPath } from "./redirect";
import { getSiteUrl } from "./site-url";

export type FormState = { error?: string } | undefined;

function readText(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export async function signInAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const email = readText(formData, "email");
  const password = formData.get("password");

  if (!email || typeof password !== "string" || password.length === 0) {
    return { error: "Informe e-mail e senha." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "E-mail ou senha inválidos." };

  const profile = await getCurrentProfile();
  redirect(safeNextPath(formData.get("next"), homePathForRole(profile?.role)));
}

// Cria a conta de cliente. O perfil "client" é definido pelo trigger handle_new_user a partir de account_type.
export async function signUpAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = parseSignUpForm(formData);
  if (!parsed.ok) return { error: parsed.error };
  const { fullName, email, phone, password } = parsed.data;

  const supabase = await createClient();
  const siteUrl = await getSiteUrl();
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { account_type: "client", full_name: fullName, phone },
      emailRedirectTo: `${siteUrl}/auth/callback?next=${encodeURIComponent("/agendar")}`,
    },
  });

  // E-mails já cadastrados recebem a mesma resposta, para não revelar quais contas existem.
  if (error && error.code !== "user_already_exists") {
    console.error("Falha no cadastro de cliente", {
      code: error.code,
      status: error.status,
      message: error.message,
    });
    return { error: signUpErrorMessage(error.code) };
  }

  redirect("/cadastro?enviado=1");
}

// Mensagens específicas só para erros que o próprio usuário consegue corrigir; o restante fica genérico.
function signUpErrorMessage(code: string | undefined): string {
  switch (code) {
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente novamente.";
    case "weak_password":
      return `A senha é fraca demais. Use pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`;
    case "email_address_invalid":
      return "Informe um e-mail válido.";
    case "signup_disabled":
      return "O cadastro de novas contas está desativado no momento.";
    default:
      return "Não foi possível criar sua conta. Tente novamente em instantes.";
  }
}

export async function signOutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function requestPasswordResetAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const email = readText(formData, "email");
  if (!email) return { error: "Informe seu e-mail." };

  const supabase = await createClient();
  const siteUrl = await getSiteUrl();
  // Não revela se o e-mail existe: a resposta é sempre a mesma.
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${siteUrl}/auth/callback?next=${encodeURIComponent("/redefinir-senha")}`,
  });

  redirect("/recuperar-senha?enviado=1");
}

export async function updatePasswordAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const password = formData.get("password");
  const confirmation = formData.get("confirmation");

  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
    return {
      error: `A senha deve ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`,
    };
  }
  if (password !== confirmation) return { error: "As senhas não coincidem." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { error } = await supabase.auth.updateUser({ password });
  if (error)
    return {
      error: "Não foi possível atualizar a senha. Solicite um novo link.",
    };

  const profile = await getCurrentProfile();
  redirect(homePathForRole(profile?.role));
}
