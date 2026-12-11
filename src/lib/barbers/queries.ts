import { createClient } from "@/lib/supabase/server";
import { getBarberPhotoUrl } from "./photo";
import type {
  BarberAppointment,
  BarberDetail,
  BarberListItem,
  BarberServiceSetting,
  LinkableProfile,
} from "./types";

export type BarberListRow = BarberListItem & { photo_url: string | null };

export type BarberFilters = { q: string; status: "all" | "active" | "inactive" };

const LIST_COLUMNS = "id, display_name, bio, active, photo_path, profile_id";
const APPOINTMENT_COLUMNS = "id, start_at, status, service_name_snapshot, clients(name)";
const HISTORY_LIMIT = 10;
const OPEN_STATUSES = ["pending", "confirmed", "in_service"];

// Sem o tipo Database genérico, o PostgREST pode inferir o join como array; em runtime é objeto (muitos-para-um).
function toOne<T>(value: T | T[] | null): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

export async function listBarbers(filters: BarberFilters): Promise<BarberListRow[]> {
  const supabase = await createClient();
  let query = supabase.from("barbers").select(LIST_COLUMNS);

  const term = filters.q.replace(/[%_,()"'\\*]/g, " ").trim();
  if (term) query = query.ilike("display_name", `%${term}%`);
  if (filters.status !== "all") query = query.eq("active", filters.status === "active");

  const { data, error } = await query.order("display_name");
  if (error) throw new Error("Não foi possível carregar os barbeiros.");

  return ((data ?? []) as BarberListItem[]).map((barber) => ({
    ...barber,
    photo_url: getBarberPhotoUrl(supabase, barber.photo_path),
  }));
}

export async function listLinkableProfiles(currentBarberId: string | null): Promise<LinkableProfile[]> {
  const supabase = await createClient();
  const [profilesResult, linkedResult] = await Promise.all([
    supabase.from("profiles").select("id, full_name, email").eq("role", "barber").eq("active", true).order("full_name"),
    supabase.from("barbers").select("id, profile_id").not("profile_id", "is", null),
  ]);
  if (profilesResult.error || linkedResult.error) throw new Error("Não foi possível carregar os perfis.");

  // profile_id é único: perfis já vinculados a outro barbeiro não aparecem na lista.
  const takenIds = new Set(
    (linkedResult.data ?? [])
      .filter((row) => row.id !== currentBarberId)
      .map((row) => row.profile_id as string),
  );
  return ((profilesResult.data ?? []) as LinkableProfile[]).filter((profile) => !takenIds.has(profile.id));
}

export async function getBarberDetail(id: string): Promise<BarberDetail | null> {
  const supabase = await createClient();
  const { data: barber, error } = await supabase
    .from("barbers")
    .select(`${LIST_COLUMNS}, created_at`)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("Não foi possível carregar o barbeiro.");
  if (!barber) return null;

  const [contactResult, profileResult, completedResult, commissionsResult, upcomingResult, historyResult] = await Promise.all([
    supabase.from("barber_contacts").select("phone, email").eq("barber_id", id).maybeSingle(),
    barber.profile_id
      ? supabase.from("profiles").select("id, full_name, email").eq("id", barber.profile_id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    supabase.from("appointments").select("id", { count: "exact", head: true }).eq("barber_id", id).eq("status", "completed"),
    supabase.from("commissions").select("commission_amount, status").eq("barber_id", id).neq("status", "cancelled"),
    supabase
      .from("appointments")
      .select(APPOINTMENT_COLUMNS)
      .eq("barber_id", id)
      .in("status", OPEN_STATUSES)
      .gte("start_at", new Date().toISOString())
      .order("start_at", { ascending: true })
      .limit(HISTORY_LIMIT),
    supabase
      .from("appointments")
      .select(APPOINTMENT_COLUMNS)
      .eq("barber_id", id)
      .lt("start_at", new Date().toISOString())
      .order("start_at", { ascending: false })
      .limit(HISTORY_LIMIT),
  ]);

  if (
    contactResult.error ||
    profileResult.error ||
    completedResult.error ||
    commissionsResult.error ||
    upcomingResult.error ||
    historyResult.error
  ) {
    throw new Error("Não foi possível carregar os dados do barbeiro.");
  }

  const commissions = commissionsResult.data ?? [];
  const contact = contactResult.data as { phone: string | null; email: string | null } | null;

  return {
    ...(barber as BarberListItem & { created_at: string }),
    photo_url: getBarberPhotoUrl(supabase, barber.photo_path),
    phone: contact?.phone ?? null,
    email: contact?.email ?? null,
    linked_profile: (profileResult.data as LinkableProfile | null) ?? null,
    completed_count: completedResult.count ?? 0,
    commissions_total: commissions.reduce((sum, row) => sum + Number(row.commission_amount), 0),
    commissions_pending: commissions
      .filter((row) => row.status === "pending")
      .reduce((sum, row) => sum + Number(row.commission_amount), 0),
    upcoming: mapAppointments(upcomingResult.data),
    history: mapAppointments(historyResult.data),
  };
}

function mapAppointments(rows: unknown[] | null): BarberAppointment[] {
  return (rows ?? []).map((raw) => {
    const row = raw as {
      id: string;
      start_at: string;
      status: string;
      service_name_snapshot: string;
      clients: { name: string } | { name: string }[] | null;
    };
    return {
      id: row.id,
      start_at: row.start_at,
      status: row.status,
      service_name_snapshot: row.service_name_snapshot,
      client_name: toOne(row.clients)?.name ?? "Cliente",
    };
  });
}

export async function getBarberServiceSettings(barberId: string): Promise<BarberServiceSetting[]> {
  const supabase = await createClient();
  const [servicesResult, linksResult, rulesResult] = await Promise.all([
    supabase.from("services").select("id, name, active").order("name"),
    supabase.from("barber_services").select("service_id, active").eq("barber_id", barberId),
    supabase
      .from("commission_rules")
      .select("service_id, percentage")
      .eq("barber_id", barberId)
      .eq("rule_type", "barber_service")
      .eq("active", true),
  ]);
  if (servicesResult.error || linksResult.error || rulesResult.error) {
    throw new Error("Não foi possível carregar os serviços do barbeiro.");
  }

  const linked = new Map((linksResult.data ?? []).map((row) => [row.service_id as string, row.active as boolean]));
  const commissions = new Map(
    (rulesResult.data ?? []).map((row) => [row.service_id as string, Number(row.percentage)]),
  );

  return (servicesResult.data ?? []).map((service) => {
    const percentage = commissions.get(service.id as string);
    return {
      serviceId: service.id as string,
      name: service.name as string,
      serviceActive: service.active as boolean,
      linked: linked.get(service.id as string) === true,
      commissionPercent: percentage === undefined ? "" : String(percentage),
    };
  });
}
