import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { AppRole } from "@/types/database";
import { hasPermission, type Permission } from "./permissions";

export type AuthProfile = {
  id: string;
  name: string;
  email: string | null;
  role: AppRole;
};

type SessionState = {
  userId: string;
  email: string | null;
  profile: {
    full_name: string;
    email: string | null;
    role: AppRole;
    active: boolean;
  } | null;
} | null;

// Valida o usuário no servidor do Supabase (getUser) e é memoizado por requisição.
const readSession = cache(async (): Promise<SessionState> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, email, role, active")
    .eq("id", user.id)
    .maybeSingle();

  return {
    userId: user.id,
    email: user.email ?? null,
    profile: profile ? { ...profile, role: profile.role as AppRole } : null,
  };
});

function toProfile(session: NonNullable<SessionState>): AuthProfile {
  const profile = session.profile!;
  return {
    id: session.userId,
    name: profile.full_name || session.email || "Usuário",
    email: profile.email ?? session.email,
    role: profile.role,
  };
}

export async function getCurrentProfile(): Promise<AuthProfile | null> {
  const session = await readSession();
  if (!session?.profile?.active) return null;
  return toProfile(session);
}

export async function requireProfile(): Promise<AuthProfile> {
  const session = await readSession();
  if (!session) redirect("/login");
  if (!session.profile?.active) redirect("/sem-acesso");
  return toProfile(session);
}

export async function requirePermission(
  permission: Permission,
): Promise<AuthProfile> {
  const profile = await requireProfile();
  if (!hasPermission(profile.role, permission)) redirect("/sem-acesso");
  return profile;
}

// Clientes não acessam o painel administrativo; são encaminhados para a área do cliente.
export async function requireStaffProfile(): Promise<AuthProfile> {
  const profile = await requireProfile();
  if (profile.role === "client") redirect("/agendar");
  return profile;
}
