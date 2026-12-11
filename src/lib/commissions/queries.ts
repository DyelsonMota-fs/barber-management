import { createClient } from "@/lib/supabase/server";
import type {
  BarberCommissionOption,
  CommissionConfig,
  CommissionFilters,
  CommissionItem,
  CommissionStatus,
  CommissionTotal,
  PayoutItem,
} from "./types";

const LIST_LIMIT = 200;
const PAYOUT_LIMIT = 50;

type Joined<T> = T | T[] | null;

function toOne<T>(value: Joined<T>): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

type CommissionRow = {
  id: string;
  created_at: string;
  paid_at: string | null;
  barber_id: string;
  base_amount: number | string;
  percentage: number | string;
  commission_amount: number | string;
  status: CommissionStatus;
  barbers: Joined<{ display_name: string }>;
  appointments: Joined<{
    start_at: string;
    service_name_snapshot: string;
    clients: Joined<{ name: string }>;
  }>;
};

export async function listCommissions(
  filters: CommissionFilters,
  period: { fromIso: string; toIso: string },
): Promise<CommissionItem[]> {
  const supabase = await createClient();
  let query = supabase
    .from("commissions")
    .select(
      "id, created_at, paid_at, barber_id, base_amount, percentage, commission_amount, status, barbers(display_name), appointments(start_at, service_name_snapshot, clients(name))",
    )
    .gte("created_at", period.fromIso)
    .lt("created_at", period.toIso);
  if (filters.barberId) query = query.eq("barber_id", filters.barberId);
  if (filters.status !== "all") query = query.eq("status", filters.status);

  const { data, error } = await query.order("created_at", { ascending: false }).limit(LIST_LIMIT);
  if (error) {
    console.error("Falha ao carregar comissões", error);
    throw new Error("Não foi possível carregar as comissões.");
  }

  return ((data ?? []) as CommissionRow[]).map((row) => {
    const appointment = toOne(row.appointments);
    return {
      id: row.id,
      createdAt: row.created_at,
      paidAt: row.paid_at,
      barberId: row.barber_id,
      barberName: toOne(row.barbers)?.display_name ?? "Barbeiro removido",
      clientName: toOne(appointment?.clients ?? null)?.name ?? "Cliente",
      serviceName: appointment?.service_name_snapshot ?? "Serviço",
      appointmentStart: appointment?.start_at ?? null,
      baseAmount: Number(row.base_amount),
      percentage: Number(row.percentage),
      commissionAmount: Number(row.commission_amount),
      status: row.status,
    };
  });
}

// Agregação feita no banco: a RPC respeita RLS (security invoker), então um barbeiro só recebe os próprios totais.
export async function getCommissionTotals(
  barberId: string,
  period: { fromIso: string; toIso: string },
): Promise<CommissionTotal[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("commission_totals", {
    p_barber_id: barberId || null,
    p_from: period.fromIso,
    p_to: period.toIso,
  });
  if (error) {
    console.error("Falha ao carregar totais de comissões", error);
    throw new Error("Não foi possível carregar os totais de comissões.");
  }
  return ((data ?? []) as { status: CommissionStatus; total: number | string; count: number | string }[]).map((row) => ({
    status: row.status,
    total: Number(row.total),
    count: Number(row.count),
  }));
}

export async function listPendingCommissions(barberId: string): Promise<CommissionItem[]> {
  return listCommissions(
    { barberId, from: "", to: "", status: "pending" },
    { fromIso: "1970-01-01T00:00:00Z", toIso: "2100-01-01T00:00:00Z" },
  );
}

export async function listPayouts(
  filters: CommissionFilters,
  period: { fromIso: string; toIso: string },
): Promise<PayoutItem[]> {
  const supabase = await createClient();
  let query = supabase
    .from("commission_payouts")
    .select("id, barber_id, amount, payment_method, payment_date, notes, barbers(display_name)")
    .gte("payment_date", period.fromIso)
    .lt("payment_date", period.toIso);
  if (filters.barberId) query = query.eq("barber_id", filters.barberId);

  const { data, error } = await query.order("payment_date", { ascending: false }).limit(PAYOUT_LIMIT);
  if (error) {
    console.error("Falha ao carregar repasses", error);
    throw new Error("Não foi possível carregar o histórico de repasses.");
  }

  return (
    (data ?? []) as {
      id: string;
      barber_id: string;
      amount: number | string;
      payment_method: string;
      payment_date: string;
      notes: string | null;
      barbers: Joined<{ display_name: string }>;
    }[]
  ).map((row) => ({
    id: row.id,
    barberId: row.barber_id,
    barberName: toOne(row.barbers)?.display_name ?? "Barbeiro removido",
    amount: Number(row.amount),
    method: row.payment_method,
    paymentDate: row.payment_date,
    notes: row.notes,
  }));
}

export async function getCommissionConfig(): Promise<CommissionConfig> {
  const supabase = await createClient();
  const [settingsResult, barbersResult] = await Promise.all([
    supabase.from("business_settings").select("default_commission_percentage").limit(1).maybeSingle(),
    supabase.from("barbers").select("id, display_name, active, commission_percentage").order("display_name"),
  ]);
  if (settingsResult.error || barbersResult.error) {
    throw new Error("Não foi possível carregar a configuração de comissões.");
  }

  const settings = settingsResult.data as { default_commission_percentage: number | string | null } | null;
  const barbers = (barbersResult.data ?? []) as {
    id: string;
    display_name: string;
    active: boolean;
    commission_percentage: number | string | null;
  }[];

  return {
    defaultPercentage:
      settings?.default_commission_percentage === null || settings?.default_commission_percentage === undefined
        ? null
        : Number(settings.default_commission_percentage),
    barbers: barbers.map(
      (row): BarberCommissionOption => ({
        id: row.id,
        name: row.display_name,
        active: row.active,
        commissionPercentage: row.commission_percentage === null ? null : Number(row.commission_percentage),
      }),
    ),
  };
}
