import { hasPermission } from "@/lib/auth/permissions";
import type { AuthProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { AppointmentStatus } from "@/types/database";
import { eachDay, periodBounds, toDateKey, type DashboardPeriod } from "./period";

export type ChartPoint = { label: string; value: number; detail?: string };

export type AgendaItem = {
  id: string;
  startAt: string;
  status: AppointmentStatus;
  clientName: string;
  serviceName: string;
  barberName: string;
};

export type DashboardData = {
  timeZone: string;
  period: DashboardPeriod;
  kpis: { scheduled: number; completed: number; pending: number; cancelled: number };
  finance: { revenueToday: number; revenueMonth: number; ticketAverage: number | null } | null;
  pendingCommissions: { count: number; amount: number } | null;
  charts: {
    attendancesByDay: ChartPoint[];
    topServices: ChartPoint[];
    revenueByDay: ChartPoint[] | null;
    barberPerformance: ChartPoint[] | null;
  };
  todayAgenda: AgendaItem[];
};

type Joined<T> = T | T[] | null;

type PeriodAppointmentRow = {
  id: string;
  start_at: string;
  status: AppointmentStatus;
  price_snapshot: number | string;
  service_name_snapshot: string;
  barbers: Joined<{ display_name: string }>;
};

type AgendaRow = {
  id: string;
  start_at: string;
  status: AppointmentStatus;
  service_name_snapshot: string;
  clients: Joined<{ name: string }>;
  barbers: Joined<{ display_name: string }>;
};

type PaymentRow = { amount: number | string; paid_at: string };
type CommissionRow = { commission_amount: number | string };

const PERIOD_COLUMNS = "id, start_at, status, price_snapshot, service_name_snapshot, barbers(display_name)";
const AGENDA_COLUMNS = "id, start_at, status, service_name_snapshot, clients(name), barbers(display_name)";
const AGENDA_LIMIT = 50;
const TOP_SERVICES_LIMIT = 6;
const BARBER_LIMIT = 8;

// Sem o tipo Database genérico, joins many-to-one podem chegar como array; aqui normalizamos para objeto.
function toOne<T>(value: Joined<T>): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

function toNumber(value: number | string | null | undefined): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function shortDate(dateKey: string): string {
  return `${dateKey.slice(8, 10)}/${dateKey.slice(5, 7)}`;
}

function rankGroups(groups: Map<string, { count: number; revenue: number }>, limit: number): ChartPoint[] {
  return [...groups.entries()]
    .sort((a, b) => b[1].count - a[1].count || a[0].localeCompare(b[0], "pt-BR"))
    .slice(0, limit)
    .map(([label, group]) => ({ label, value: group.count }));
}

function addToGroup(groups: Map<string, { count: number; revenue: number }>, key: string, revenue: number) {
  const group = groups.get(key) ?? { count: 0, revenue: 0 };
  group.count += 1;
  group.revenue += revenue;
  groups.set(key, group);
}

export async function getDashboardData(
  profile: AuthProfile,
  period: DashboardPeriod,
  timeZone: string,
): Promise<DashboardData> {
  const today = toDateKey(new Date(), timeZone);
  const bounds = periodBounds(period, timeZone);
  const todayBounds = periodBounds({ from: today, to: today }, timeZone);
  const monthBounds = periodBounds({ from: `${today.slice(0, 7)}-01`, to: today }, timeZone);
  if (!bounds || !todayBounds || !monthBounds) throw new Error("Não foi possível calcular o período.");

  const canSeeFinance = hasPermission(profile.role, "finance:view");
  const canSeeCommissions = hasPermission(profile.role, "commissions:view");
  const supabase = await createClient();

  // A RLS limita agendamentos ao próprio barbeiro quando o perfil não é administrador.
  const [appointmentsResult, agendaResult, paymentsResult, monthPaymentsResult, commissionsResult] = await Promise.all([
    supabase
      .from("appointments")
      .select(PERIOD_COLUMNS)
      .gte("start_at", bounds.startIso)
      .lt("start_at", bounds.endIso),
    supabase
      .from("appointments")
      .select(AGENDA_COLUMNS)
      .gte("start_at", todayBounds.startIso)
      .lt("start_at", todayBounds.endIso)
      .neq("status", "cancelled")
      .order("start_at")
      .limit(AGENDA_LIMIT),
    canSeeFinance
      ? supabase
          .from("payments")
          .select("amount, paid_at")
          .eq("status", "paid")
          .gte("paid_at", bounds.startIso)
          .lt("paid_at", bounds.endIso)
      : Promise.resolve(null),
    canSeeFinance
      ? supabase
          .from("payments")
          .select("amount, paid_at")
          .eq("status", "paid")
          .gte("paid_at", monthBounds.startIso)
          .lt("paid_at", monthBounds.endIso)
      : Promise.resolve(null),
    canSeeCommissions
      ? supabase.from("commissions").select("commission_amount").eq("status", "pending")
      : Promise.resolve(null),
  ]);

  if (
    appointmentsResult.error ||
    agendaResult.error ||
    paymentsResult?.error ||
    monthPaymentsResult?.error ||
    commissionsResult?.error
  ) {
    throw new Error("Não foi possível carregar o dashboard.");
  }

  const appointments = (appointmentsResult.data ?? []) as PeriodAppointmentRow[];
  const agendaRows = (agendaResult.data ?? []) as AgendaRow[];
  const payments = (paymentsResult?.data ?? []) as PaymentRow[] | null;
  const monthPayments = (monthPaymentsResult?.data ?? []) as PaymentRow[] | null;
  const commissions = (commissionsResult?.data ?? []) as CommissionRow[] | null;

  const completed = appointments.filter((item) => item.status === "completed");
  const kpis = {
    scheduled: appointments.filter((item) => item.status !== "cancelled").length,
    completed: completed.length,
    pending: appointments.filter((item) => item.status === "pending").length,
    cancelled: appointments.filter((item) => item.status === "cancelled").length,
  };

  const attendanceCounts = new Map<string, number>();
  for (const item of completed) {
    const day = toDateKey(new Date(item.start_at), timeZone);
    attendanceCounts.set(day, (attendanceCounts.get(day) ?? 0) + 1);
  }
  const attendancesByDay = eachDay(period).map((day) => ({
    label: shortDate(day),
    value: attendanceCounts.get(day) ?? 0,
  }));

  const serviceGroups = new Map<string, { count: number; revenue: number }>();
  const barberGroups = new Map<string, { count: number; revenue: number }>();
  for (const item of completed) {
    const price = toNumber(item.price_snapshot);
    addToGroup(serviceGroups, item.service_name_snapshot, price);
    addToGroup(barberGroups, toOne(item.barbers)?.display_name ?? "Sem barbeiro", price);
  }

  const topServices = rankGroups(serviceGroups, TOP_SERVICES_LIMIT);

  let finance: DashboardData["finance"] = null;
  let revenueByDay: ChartPoint[] | null = null;
  let barberPerformance: ChartPoint[] | null = null;
  if (canSeeFinance && payments && monthPayments) {
    const revenueByDayMap = new Map<string, number>();
    for (const payment of payments) {
      const amount = toNumber(payment.amount);
      const day = toDateKey(new Date(payment.paid_at), timeZone);
      revenueByDayMap.set(day, (revenueByDayMap.get(day) ?? 0) + amount);
    }
    const revenueMonth = monthPayments.reduce((sum, payment) => sum + toNumber(payment.amount), 0);
    const revenueToday = monthPayments.reduce(
      (sum, payment) =>
        toDateKey(new Date(payment.paid_at), timeZone) === today ? sum + toNumber(payment.amount) : sum,
      0,
    );
    const completedValue = completed.reduce((sum, item) => sum + toNumber(item.price_snapshot), 0);

    finance = {
      revenueToday,
      revenueMonth,
      ticketAverage: completed.length > 0 ? completedValue / completed.length : null,
    };
    revenueByDay = eachDay(period).map((day) => ({
      label: shortDate(day),
      value: revenueByDayMap.get(day) ?? 0,
    }));
    barberPerformance = [...barberGroups.entries()]
      .sort((a, b) => b[1].count - a[1].count || a[0].localeCompare(b[0], "pt-BR"))
      .slice(0, BARBER_LIMIT)
      .map(([label, group]) => ({
        label,
        value: group.count,
        detail: `${group.count} concluídos`,
      }));
  }

  let pendingCommissions: DashboardData["pendingCommissions"] = null;
  if (canSeeCommissions && commissions) {
    pendingCommissions = {
      count: commissions.length,
      amount: commissions.reduce((sum, row) => sum + toNumber(row.commission_amount), 0),
    };
  }

  const todayAgenda: AgendaItem[] = agendaRows.map((row) => ({
    id: row.id,
    startAt: row.start_at,
    status: row.status,
    clientName: toOne(row.clients)?.name ?? "Cliente removido",
    serviceName: row.service_name_snapshot,
    barberName: toOne(row.barbers)?.display_name ?? "Sem barbeiro",
  }));

  return {
    timeZone,
    period,
    kpis,
    finance,
    pendingCommissions,
    charts: { attendancesByDay, topServices, revenueByDay, barberPerformance },
    todayAgenda,
  };
}
