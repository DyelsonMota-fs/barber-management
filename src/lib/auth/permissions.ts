import type { AppRole } from "@/types/database";

export type Permission =
  | "dashboard:view"
  | "appointments:view"
  | "appointments:manage"
  | "appointments:update_status"
  | "clients:view"
  | "clients:manage"
  | "services:view"
  | "services:manage"
  | "products:view"
  | "products:manage"
  | "products:link"
  | "barbers:view"
  | "barbers:manage"
  | "payments:register"
  | "finance:view"
  | "commissions:view"
  | "commissions:manage"
  | "reports:view"
  | "settings:manage"
  | "users:manage"
  | "client_portal:use";

export const ROLE_LABELS: Record<AppRole, string> = {
  admin: "Administrador",
  barber: "Barbeiro",
  client: "Cliente",
};

// Clientes se cadastram sozinhos; a equipe interna é criada pelo módulo de usuários.
export const STAFF_ROLES: readonly AppRole[] = ["admin", "barber"];

// A segurança real está nas políticas RLS (0001 e 0002); esta matriz controla apenas o acesso às telas.
export const ROLE_PERMISSIONS: Record<AppRole, readonly Permission[]> = {
  admin: [
    "dashboard:view",
    "appointments:view",
    "appointments:manage",
    "appointments:update_status",
    "clients:view",
    "clients:manage",
    "services:view",
    "services:manage",
    "products:view",
    "products:manage",
    "products:link",
    "barbers:view",
    "barbers:manage",
    "payments:register",
    "finance:view",
    "commissions:view",
    "commissions:manage",
    "reports:view",
    "settings:manage",
    "users:manage",
  ],
  barber: [
    "dashboard:view",
    "appointments:view",
    "appointments:update_status",
    "services:view",
    "products:view",
    "products:link",
    "commissions:view",
  ],
  client: ["client_portal:use"],
};

export function hasPermission(role: AppRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}
