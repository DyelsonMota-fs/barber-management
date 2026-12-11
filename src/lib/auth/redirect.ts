import type { AppRole } from "@/types/database";

const DEFAULT_PATH = "/dashboard";
const CLIENT_HOME_PATH = "/agendar";

// Destino padrão por perfil: clientes vão para o agendamento, a equipe para o painel.
export function homePathForRole(role: AppRole | null | undefined): string {
  return role === "client" ? CLIENT_HOME_PATH : DEFAULT_PATH;
}

// Aceita apenas caminhos internos, evitando redirecionamento para domínios externos (open redirect).
export function safeNextPath(value: unknown, fallback = DEFAULT_PATH): string {
  if (typeof value !== "string") return fallback;
  if (
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.startsWith("/\\")
  )
    return fallback;
  return value;
}
