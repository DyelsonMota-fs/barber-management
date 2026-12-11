import { STAFF_ROLES } from "@/lib/auth/permissions";
import type { AppRole } from "@/types/database";
import type { UserFormField, UserFormValues } from "./types";

// A equipe pode cadastrar clientes que ainda não têm acesso; a troca de papel para cliente em um usuário existente é bloqueada no banco.
const ASSIGNABLE_ROLES: readonly AppRole[] = [...STAFF_ROLES, "client"];

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

export type ParsedUserForm =
  | {
      ok: true;
      data: { fullName: string; email: string; role: AppRole; barberId: string | null; phone: string | null; active: boolean };
    }
  | {
      ok: false;
      errors: Partial<Record<UserFormField, string>>;
      values: UserFormValues;
    };

// No modo "edit" o e-mail não é alterado e não é validado.
export function parseUserForm(formData: FormData, mode: "create" | "edit"): ParsedUserForm {
  const read = (key: string) => {
    const value = formData.get(key);
    return typeof value === "string" ? value.trim() : "";
  };

  const roleRaw = read("role");
  const activeRaw = read("active");
  const values: UserFormValues = {
    fullName: read("full_name"),
    email: read("email").toLowerCase(),
    role: ASSIGNABLE_ROLES.includes(roleRaw as AppRole) ? (roleRaw as AppRole) : "barber",
    barberId: read("barber_id"),
    phone: read("phone").replace(/\D/g, ""),
    active: activeRaw === "true",
  };

  const errors: Partial<Record<UserFormField, string>> = {};
  if (values.fullName.length < 2) errors.fullName = "Informe o nome completo (mínimo de 2 caracteres).";
  if (mode === "create" && !EMAIL_PATTERN.test(values.email)) errors.email = "Informe um e-mail válido.";
  if (!ASSIGNABLE_ROLES.includes(roleRaw as AppRole)) errors.role = "Selecione um perfil de acesso.";
  if (values.role === "barber" && values.barberId && !isUuid(values.barberId)) {
    errors.barberId = "Selecione um barbeiro válido.";
  }
  // Cliente convidado pela equipe precisa de telefone (mesma regra do cadastro público).
  const isNewClient = mode === "create" && values.role === "client";
  if (isNewClient && (values.phone.length < 10 || values.phone.length > 11)) {
    errors.phone = "Informe um telefone válido com DDD.";
  }
  if (activeRaw !== "true" && activeRaw !== "false") errors.active = "Selecione o status.";

  if (Object.keys(errors).length > 0) return { ok: false, errors, values };

  return {
    ok: true,
    data: {
      fullName: values.fullName,
      email: values.email,
      role: values.role,
      barberId: values.role === "barber" && values.barberId ? values.barberId : null,
      phone: isNewClient ? values.phone : null,
      active: values.active,
    },
  };
}
