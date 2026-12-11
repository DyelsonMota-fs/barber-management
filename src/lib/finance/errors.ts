import type { FinanceFormState } from "./types";

export const GENERIC_ERROR =
  "Não foi possível concluir a operação. Tente novamente.";

type RpcError = { code?: string; message?: string } | null;

// P0001, P0002 e 42501 são mensagens escritas pelo banco para o usuário; o restante não é exposto.
export function financeError(error: RpcError): FinanceFormState {
  if (
    error?.code === "P0001" ||
    error?.code === "P0002" ||
    error?.code === "42501"
  ) {
    return { error: error.message ?? GENERIC_ERROR };
  }
  return { error: GENERIC_ERROR };
}
