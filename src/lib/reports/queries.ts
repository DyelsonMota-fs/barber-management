import { createClient } from "@/lib/supabase/server";
import { periodBounds } from "@/lib/dashboard/period";
import type { ReportCategory, ReportFilters, FinancialReport, ReportOptions, ReportTransaction } from "./types";

const TRANSACTION_LIMIT = 200;

type RawReport = {
  unit: "day" | "month";
  appointments: { completed: number; cancelled: number; no_show: number };
  revenue: {
    gross: number | string;
    pending: number | string;
    received: number | string;
    refunds: number | string;
    expenses: number | string | null;
  };
  clients: { new: number; recurring: number };
  series: { bucket: string; completed: number; revenue: number | string; received: number | string }[];
  by_service: {
    id: string;
    name: string;
    completed: number;
    cancelled: number;
    no_show: number;
    revenue: number | string;
  }[];
  by_barber: {
    id: string;
    name: string;
    completed: number;
    cancelled: number;
    no_show: number;
    revenue: number | string;
    commissions: number | string;
  }[];
  expense_categories: { category: ReportCategory; total: number | string; count: number }[] | null;
};

function money(value: number | string): number {
  return Number(value);
}

function mapReport(raw: RawReport): FinancialReport {
  return {
    unit: raw.unit,
    appointments: {
      completed: raw.appointments.completed,
      cancelled: raw.appointments.cancelled,
      noShow: raw.appointments.no_show,
    },
    revenue: {
      gross: money(raw.revenue.gross),
      pending: money(raw.revenue.pending),
      received: money(raw.revenue.received),
      refunds: money(raw.revenue.refunds),
      expenses: raw.revenue.expenses === null ? null : money(raw.revenue.expenses),
    },
    clients: raw.clients,
    series: raw.series.map((point) => ({
      bucket: point.bucket,
      completed: point.completed,
      revenue: money(point.revenue),
      received: money(point.received),
    })),
    byService: raw.by_service.map((row) => ({
      id: row.id,
      name: row.name,
      completed: row.completed,
      cancelled: row.cancelled,
      noShow: row.no_show,
      revenue: money(row.revenue),
    })),
    byBarber: raw.by_barber.map((row) => ({
      id: row.id,
      name: row.name,
      completed: row.completed,
      cancelled: row.cancelled,
      noShow: row.no_show,
      revenue: money(row.revenue),
      commissions: money(row.commissions),
    })),
    expenseCategories:
      raw.expense_categories === null
        ? null
        : raw.expense_categories.map((row) => ({
            category: row.category,
            total: money(row.total),
            count: row.count,
          })),
  };
}

// Agregações ocorrem na RPC (security definer, somente administradores). Os filtros são validados antes de chegar aqui.
export async function getFinancialReport(filters: ReportFilters, timeZone: string): Promise<FinancialReport> {
  const bounds = periodBounds(filters.period, timeZone);
  if (!bounds) throw new Error("Período inválido para o relatório.");

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("report_financial", {
    p_from: bounds.startIso,
    p_to: bounds.endIso,
    p_timezone: timeZone,
    p_barber_id: filters.barberId || null,
    p_service_id: filters.serviceId || null,
    p_status: filters.status || null,
    p_category: filters.category || null,
  });
  if (error) {
    console.error("Falha ao gerar relatório financeiro", error);
    throw new Error("Não foi possível gerar o relatório.");
  }
  return mapReport(data as RawReport);
}

export async function listReportTransactions(
  period: { from: string; to: string },
  timeZone: string,
): Promise<ReportTransaction[]> {
  const bounds = periodBounds(period, timeZone);
  if (!bounds) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("financial_transactions")
    .select("id, transaction_date, type, description, category, payment_method, amount")
    .gte("transaction_date", bounds.startIso)
    .lt("transaction_date", bounds.endIso)
    .order("transaction_date", { ascending: false })
    .limit(TRANSACTION_LIMIT);
  if (error) {
    console.error("Falha ao carregar transações do relatório", error);
    throw new Error("Não foi possível carregar o histórico de transações.");
  }

  return (data ?? []).map((row: {
    id: string;
    transaction_date: string;
    type: "income" | "expense";
    description: string;
    category: string;
    payment_method: string | null;
    amount: number | string;
  }) => ({
    id: row.id,
    date: row.transaction_date,
    type: row.type,
    description: row.description,
    category: row.category,
    method: row.payment_method ?? "",
    amount: Number(row.amount),
  }));
}

type NamedRow = { id: string; name: string };

export async function listReportOptions(): Promise<ReportOptions> {
  const supabase = await createClient();
  const [barbers, services] = await Promise.all([
    supabase.from("barbers").select("id, display_name").eq("active", true).order("display_name"),
    supabase.from("services").select("id, name").eq("active", true).order("name"),
  ]);
  if (barbers.error || services.error) {
    console.error("Falha ao carregar opções do relatório", barbers.error ?? services.error);
    throw new Error("Não foi possível carregar os filtros do relatório.");
  }

  const barberRows = (barbers.data ?? []) as { id: string; display_name: string }[];
  const serviceRows = (services.data ?? []) as NamedRow[];
  return {
    barbers: barberRows.map((row) => ({ id: row.id, name: row.display_name })),
    services: serviceRows.map((row) => ({ id: row.id, name: row.name })),
  };
}
