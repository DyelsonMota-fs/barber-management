import { createClient } from "@/lib/supabase/server";
import type {
  FinanceSnapshot,
  OpenCashRegister,
  PayableAppointment,
  TransactionItem,
} from "./types";

const PAYABLE_LIMIT = 100;
const TRANSACTION_LIMIT = 50;
const PAYABLE_STATUSES = ["confirmed", "in_service", "completed"];

type Joined<T> = T | T[] | null;

function toOne<T>(value: Joined<T>): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

async function loadRegister(): Promise<OpenCashRegister | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("cash_registers")
    .select("id, opened_at, opening_amount")
    .eq("status", "open")
    .maybeSingle();
  if (error) {
    console.error("Falha ao carregar caixa", error);
    return null;
  }
  if (!data) return null;

  const register = data as {
    id: string;
    opened_at: string;
    opening_amount: number | string;
  };
  const { data: movements, error: movementsError } = await supabase
    .from("financial_transactions")
    .select("type, amount")
    .eq("cash_register_id", register.id);
  if (movementsError) {
    console.error("Falha ao carregar movimentos do caixa", movementsError);
  }

  let cashIn = 0;
  let cashOut = 0;
  for (const row of (movements ?? []) as {
    type: "income" | "expense";
    amount: number | string;
  }[]) {
    if (row.type === "income") cashIn += Number(row.amount);
    else cashOut += Number(row.amount);
  }

  const openingAmount = Number(register.opening_amount);
  return {
    id: register.id,
    openedAt: register.opened_at,
    openingAmount,
    cashIn,
    cashOut,
    expectedAmount: openingAmount + cashIn - cashOut,
  };
}

async function loadPayable(): Promise<PayableAppointment[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("appointments")
    .select(
      "id, start_at, status, price_snapshot, products_total, service_name_snapshot, clients(name)",
    )
    .in("status", PAYABLE_STATUSES)
    .order("start_at", { ascending: false })
    .limit(PAYABLE_LIMIT);
  if (error) {
    console.error("Falha ao carregar agendamentos para pagamento", error);
    return [];
  }

  const rows = (data ?? []) as {
    id: string;
    start_at: string;
    status: PayableAppointment["status"];
    price_snapshot: number | string;
    products_total: number | string;
    service_name_snapshot: string;
    clients: Joined<{ name: string }>;
  }[];
  if (rows.length === 0) return [];

  const { data: paidRows } = await supabase
    .from("payments")
    .select("appointment_id, amount")
    .eq("status", "paid")
    .in(
      "appointment_id",
      rows.map((row) => row.id),
    );

  const paidByAppointment = new Map<string, number>();
  for (const payment of (paidRows ?? []) as {
    appointment_id: string;
    amount: number | string;
  }[]) {
    paidByAppointment.set(
      payment.appointment_id,
      (paidByAppointment.get(payment.appointment_id) ?? 0) +
        Number(payment.amount),
    );
  }

  return rows
    .map((row) => {
      // Total a cobrar: serviço + produtos vinculados, igual ao total usado por register_payments.
      const price = Number(row.price_snapshot) + Number(row.products_total);
      const paid = paidByAppointment.get(row.id) ?? 0;
      return {
        id: row.id,
        startAt: row.start_at,
        clientName: toOne(row.clients)?.name ?? "Cliente removido",
        serviceName: row.service_name_snapshot,
        price,
        paid,
        balanceDue: Math.max(0, Math.round((price - paid) * 100) / 100),
        status: row.status,
      };
    })
    .filter((item) => item.balanceDue > 0);
}

async function loadTransactions(): Promise<TransactionItem[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("financial_transactions")
    .select(
      "id, created_at, type, description, category, amount, payment_method, payment_id, refund_of_payment_id, appointments(clients(name), barbers(name))",
    )
    .order("created_at", { ascending: false })
    .limit(TRANSACTION_LIMIT);
  if (error) {
    console.error("Falha ao carregar transações", error);
    return [];
  }

  const rows = (data ?? []) as {
    id: string;
    created_at: string;
    type: "income" | "expense";
    description: string;
    category: string;
    amount: number | string;
    payment_method: string | null;
    payment_id: string | null;
    refund_of_payment_id: string | null;
    appointments: Joined<{
      clients: Joined<{ name: string }>;
      barbers: Joined<{ name: string }>;
    }>;
  }[];

  const paymentIds = rows
    .filter((row) => row.type === "income" && row.payment_id)
    .map((row) => row.payment_id as string);
  const stillPaid = new Set<string>();
  if (paymentIds.length > 0) {
    const { data: payments } = await supabase
      .from("payments")
      .select("id, status")
      .in("id", paymentIds);
    for (const payment of (payments ?? []) as {
      id: string;
      status: string;
    }[]) {
      if (payment.status === "paid") stillPaid.add(payment.id);
    }
  }

  return rows.map((row) => ({
    id: row.id,
    createdAt: row.created_at,
    type: row.type,
    description: row.description,
    category: row.category,
    amount: Number(row.amount),
    method: row.payment_method,
    refundablePaymentId:
      row.payment_id && stillPaid.has(row.payment_id) ? row.payment_id : null,
    isRefund: row.refund_of_payment_id !== null,
    clientName: toOne(toOne(row.appointments)?.clients)?.name ?? null,
    barberName: toOne(toOne(row.appointments)?.barbers)?.name ?? null,
  }));
}

export async function getFinanceSnapshot(): Promise<FinanceSnapshot> {
  const [register, payable, transactions] = await Promise.all([
    loadRegister(),
    loadPayable(),
    loadTransactions(),
  ]);
  return { register, payable, transactions };
}
