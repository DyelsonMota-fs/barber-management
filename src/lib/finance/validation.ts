import { parsePriceInput, isUuid } from "@/lib/services/validation";
import {
  EXPENSE_CATEGORIES,
  MANUAL_PAYMENT_METHODS,
  MAX_PAYMENT_LINES,
  type ExpenseCategory,
  type ManualPaymentMethod,
} from "./types";

export const MAX_REFUND_REASON = 300;
export const MIN_REFUND_REASON = 3;

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export function parseCashAmount(
  raw: string,
  allowZero: boolean,
): number | null {
  const value = parsePriceInput(raw);
  if (value === null) return null;
  if (value === 0 && !allowZero) return null;
  return value;
}

export function parseCashNotes(formData: FormData): string | null {
  const notes = text(formData, "notes");
  return notes.length > 0 ? notes.slice(0, 300) : null;
}

export type PaymentLine = { method: ManualPaymentMethod; amount: number };

export type ParsedPayment =
  | {
      ok: true;
      appointmentId: string;
      requestKey: string;
      lines: PaymentLine[];
    }
  | { ok: false; error: string };

function isManualMethod(value: string): value is ManualPaymentMethod {
  return (MANUAL_PAYMENT_METHODS as readonly string[]).includes(value);
}

// A primeira linha é obrigatória; as demais são ignoradas quando o valor está vazio.
export function parsePaymentForm(formData: FormData): ParsedPayment {
  const appointmentId = text(formData, "appointmentId");
  const requestKey = text(formData, "requestKey");
  if (!isUuid(appointmentId))
    return { ok: false, error: "Selecione um agendamento válido." };
  if (!isUuid(requestKey))
    return { ok: false, error: "Recarregue a página e tente novamente." };

  const lines: PaymentLine[] = [];
  for (let index = 1; index <= MAX_PAYMENT_LINES; index += 1) {
    const method = text(formData, `method${index}`);
    const amountRaw = text(formData, `amount${index}`);
    if (index > 1 && !amountRaw) continue;
    if (!isManualMethod(method))
      return { ok: false, error: "Escolha uma forma de pagamento válida." };
    const amount = parseCashAmount(amountRaw, false);
    if (amount === null)
      return {
        ok: false,
        error: "Informe um valor maior que zero, por exemplo 50,00.",
      };
    lines.push({ method, amount });
  }

  if (lines.length === 0)
    return { ok: false, error: "Informe ao menos uma forma de pagamento." };
  return { ok: true, appointmentId, requestKey, lines };
}

export const MAX_EXPENSE_DESCRIPTION = 200;
export const MIN_EXPENSE_DESCRIPTION = 3;

export type ParsedExpense =
  | {
      ok: true;
      requestKey: string;
      category: ExpenseCategory;
      description: string;
      amount: number;
      method: ManualPaymentMethod;
    }
  | { ok: false; error: string };

export function parseExpenseForm(formData: FormData): ParsedExpense {
  const requestKey = text(formData, "requestKey");
  const category = text(formData, "category");
  const description = text(formData, "description");
  const method = text(formData, "method");
  if (!isUuid(requestKey))
    return { ok: false, error: "Recarregue a página e tente novamente." };
  if (!(EXPENSE_CATEGORIES as readonly string[]).includes(category)) {
    return { ok: false, error: "Escolha uma categoria de despesa válida." };
  }
  if (
    description.length < MIN_EXPENSE_DESCRIPTION ||
    description.length > MAX_EXPENSE_DESCRIPTION
  ) {
    return {
      ok: false,
      error: `Informe a descrição (${MIN_EXPENSE_DESCRIPTION} a ${MAX_EXPENSE_DESCRIPTION} caracteres).`,
    };
  }
  if (!isManualMethod(method))
    return { ok: false, error: "Escolha uma forma de pagamento válida." };
  const amount = parseCashAmount(text(formData, "amount"), false);
  if (amount === null)
    return {
      ok: false,
      error: "Informe um valor maior que zero, por exemplo 800,00.",
    };
  return {
    ok: true,
    requestKey,
    category: category as ExpenseCategory,
    description,
    amount,
    method,
  };
}

export function parseRefundForm(
  formData: FormData,
):
  | { ok: true; paymentId: string; reason: string }
  | { ok: false; error: string } {
  const paymentId = text(formData, "paymentId");
  const reason = text(formData, "reason");
  if (!isUuid(paymentId)) return { ok: false, error: "Pagamento inválido." };
  if (reason.length < MIN_REFUND_REASON || reason.length > MAX_REFUND_REASON) {
    return {
      ok: false,
      error: `Informe o motivo do estorno (${MIN_REFUND_REASON} a ${MAX_REFUND_REASON} caracteres).`,
    };
  }
  return { ok: true, paymentId, reason };
}
