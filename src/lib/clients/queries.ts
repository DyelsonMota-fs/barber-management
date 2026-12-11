import { createClient } from "@/lib/supabase/server";
import { CLIENTS_PAGE_SIZE, type ClientFilters } from "./filters";
import type { ClientAppointment, ClientDetail, ClientListItem, ClientSummary } from "./types";

const LIST_COLUMNS = "id, name, phone, email, active, created_at";
const DETAIL_COLUMNS = "id, name, phone, email, birth_date, notes, active, created_at, profile_id";
const APPOINTMENT_COLUMNS = "id, start_at, status, service_name_snapshot, price_snapshot, barbers(display_name)";
const TOP_SERVICES_LIMIT = 5;

type AppointmentRow = {
  id: string;
  start_at: string;
  status: ClientAppointment["status"];
  service_name_snapshot: string;
  price_snapshot: number | string;
  barbers: { display_name: string } | { display_name: string }[] | null;
};

// Sem o tipo Database genérico, o PostgREST infere o join como array; em runtime é objeto (muitos-para-um).
function toBarberName(value: AppointmentRow["barbers"]): string | null {
  if (!value) return null;
  const barber = Array.isArray(value) ? value[0] : value;
  return barber?.display_name ?? null;
}

function toAppointment(row: AppointmentRow): ClientAppointment {
  return {
    id: row.id,
    start_at: row.start_at,
    status: row.status,
    service_name: row.service_name_snapshot,
    price: Number(row.price_snapshot),
    barber_name: toBarberName(row.barbers),
  };
}

// Métricas consideram apenas atendimentos concluídos, usando o valor praticado gravado no agendamento.
export function summarizeAppointments(appointments: ClientAppointment[]): ClientSummary {
  const completed = appointments.filter((appointment) => appointment.status === "completed");

  const countByService = new Map<string, number>();
  for (const appointment of completed) {
    countByService.set(appointment.service_name, (countByService.get(appointment.service_name) ?? 0) + 1);
  }
  const topServices = [...countByService]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "pt-BR"))
    .slice(0, TOP_SERVICES_LIMIT);

  const totalSpent = completed.reduce((sum, appointment) => sum + appointment.price, 0);
  const lastVisitAt = completed.reduce<string | null>(
    (latest, appointment) => (latest === null || appointment.start_at > latest ? appointment.start_at : latest),
    null,
  );

  return {
    visits: completed.length,
    totalSpent: Math.round(totalSpent * 100) / 100,
    lastVisitAt,
    topServices,
  };
}

export async function listClients(filters: ClientFilters) {
  const supabase = await createClient();
  let query = supabase.from("clients").select(LIST_COLUMNS, { count: "exact" });

  // Remove caracteres com significado no filtro do PostgREST e nos curingas do LIKE.
  const term = filters.q.replace(/[%_,()"'\\*.]/g, " ").trim();
  const digits = filters.q.replace(/\D/g, "");
  if (term) {
    const conditions = [`name.ilike.%${term}%`];
    if (digits.length >= 3) conditions.push(`phone.like.%${digits}%`);
    query = query.or(conditions.join(","));
  }
  if (filters.status !== "all") query = query.eq("active", filters.status === "active");

  const from = (filters.page - 1) * CLIENTS_PAGE_SIZE;
  const { data, count, error } = await query.order("name").range(from, from + CLIENTS_PAGE_SIZE - 1);
  if (error) throw new Error("Não foi possível carregar os clientes.");

  const total = count ?? 0;
  return {
    rows: (data ?? []) as ClientListItem[],
    total,
    pageCount: Math.max(1, Math.ceil(total / CLIENTS_PAGE_SIZE)),
  };
}

export async function getClientDetail(id: string): Promise<ClientDetail | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("clients").select(DETAIL_COLUMNS).eq("id", id).maybeSingle();
  if (error) throw new Error("Não foi possível carregar o cliente.");
  if (!data) return null;

  const { data: rows, error: appointmentsError } = await supabase
    .from("appointments")
    .select(APPOINTMENT_COLUMNS)
    .eq("client_id", id)
    .order("start_at", { ascending: false });
  if (appointmentsError) throw new Error("Não foi possível carregar o histórico do cliente.");

  const { profile_id, ...client } = data as Omit<ClientDetail, "hasAccount" | "summary" | "appointments"> & {
    profile_id: string | null;
  };
  const appointments = ((rows ?? []) as AppointmentRow[]).map(toAppointment);

  return {
    ...client,
    hasAccount: profile_id !== null,
    summary: summarizeAppointments(appointments),
    appointments,
  };
}
