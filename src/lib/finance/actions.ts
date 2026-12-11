"use server";

import { revalidatePath } from "next/cache";
import { formatCurrency } from "@/lib/client-portal/format";
import { requirePermission } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  parseCashAmount,
  parseCashNotes,
  parseExpenseForm,
  parsePaymentForm,
  parseRefundForm,
} from "./validation";
import { financeError } from "./errors";
import { type FinanceFormState } from "./types";

function revalidateFinance() {
  revalidatePath("/financeiro");
  revalidatePath("/dashboard");
}

export async function openCashRegisterAction(
  _previous: FinanceFormState,
  formData: FormData,
): Promise<FinanceFormState> {
  await requirePermission("payments:register");

  const openingRaw = formData.get("openingAmount");
  const opening = parseCashAmount(
    typeof openingRaw === "string" ? openingRaw : "",
    true,
  );
  if (opening === null)
    return { error: "Informe o saldo inicial, por exemplo 100,00." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("open_cash_register", {
    p_opening_amount: opening,
    p_notes: parseCashNotes(formData) ?? undefined,
  });
  if (error) {
    console.error("Falha ao abrir caixa", error);
    return financeError(error);
  }

  revalidateFinance();
  return { success: "Caixa aberto.", done: true };
}

export async function closeCashRegisterAction(
  _previous: FinanceFormState,
  formData: FormData,
): Promise<FinanceFormState> {
  await requirePermission("payments:register");

  const closingRaw = formData.get("closingAmount");
  const closing = parseCashAmount(
    typeof closingRaw === "string" ? closingRaw : "",
    true,
  );
  if (closing === null) return { error: "Informe o saldo contado no caixa." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("close_cash_register", {
    p_closing_amount: closing,
    p_notes: parseCashNotes(formData) ?? undefined,
  });
  if (error) {
    console.error("Falha ao fechar caixa", error);
    return financeError(error);
  }

  revalidateFinance();
  const result = data as {
    expected_amount: number | string;
    difference_amount: number | string;
  };
  const difference = Number(result.difference_amount);
  const differenceText =
    difference === 0
      ? "sem diferença"
      : `diferença de ${formatCurrency(difference)}`;
  return {
    success: `Caixa fechado. Esperado ${formatCurrency(Number(result.expected_amount))}, ${differenceText}.`,
    done: true,
  };
}

export async function registerPaymentAction(
  _previous: FinanceFormState,
  formData: FormData,
): Promise<FinanceFormState> {
  await requirePermission("payments:register");

  const parsed = parsePaymentForm(formData);
  if (!parsed.ok) return { error: parsed.error };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("register_payments", {
    p_appointment_id: parsed.appointmentId,
    p_lines: parsed.lines.map((line) => ({
      method: line.method,
      amount: line.amount,
    })),
    p_request_key: parsed.requestKey,
  });
  if (error) {
    console.error("Falha ao registrar pagamento", error);
    return financeError(error);
  }

  revalidateFinance();
  const result = data as { duplicate: boolean; balance_due: number | string };
  if (result.duplicate)
    return { success: "Este pagamento já estava registrado.", done: true };
  const balance = Number(result.balance_due);
  return {
    success:
      balance > 0
        ? `Pagamento registrado. Saldo restante: ${formatCurrency(balance)}.`
        : "Pagamento registrado. Atendimento quitado.",
    done: true,
  };
}

export async function registerExpenseAction(
  _previous: FinanceFormState,
  formData: FormData,
): Promise<FinanceFormState> {
  await requirePermission("payments:register");

  const parsed = parseExpenseForm(formData);
  if (!parsed.ok) return { error: parsed.error };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("register_expense", {
    p_category: parsed.category,
    p_description: parsed.description,
    p_amount: parsed.amount,
    p_method: parsed.method,
    p_request_key: parsed.requestKey,
  });
  if (error) {
    console.error("Falha ao registrar despesa", error);
    return financeError(error);
  }

  revalidateFinance();
  const result = data as { duplicate: boolean };
  if (result.duplicate)
    return { success: "Esta despesa já estava registrada.", done: true };
  return { success: "Despesa registrada.", done: true };
}

export async function refundPaymentAction(
  _previous: FinanceFormState,
  formData: FormData,
): Promise<FinanceFormState> {
  await requirePermission("payments:register");

  const parsed = parseRefundForm(formData);
  if (!parsed.ok) return { error: parsed.error };

  const supabase = await createClient();
  const { error } = await supabase.rpc("refund_payment", {
    p_payment_id: parsed.paymentId,
    p_reason: parsed.reason,
  });
  if (error) {
    console.error("Falha ao estornar pagamento", error);
    return financeError(error);
  }

  revalidateFinance();
  return { success: "Estorno registrado.", done: true };
}
