import { SERVICE_PHOTO_BUCKET, getImageUrl } from "@/lib/media/image";
import { createClient } from "@/lib/supabase/server";
import { SERVICES_PAGE_SIZE, type ServiceFilters } from "./filters";
import type { ServiceBarberLink, ServiceDetail, ServiceListItem } from "./types";

const LIST_COLUMNS = "id, name, description, price, duration_minutes, category, active, photo_path";

function withPhotoUrl<T extends { photo_path: string | null }>(
  supabase: Awaited<ReturnType<typeof createClient>>,
  row: T,
): T & { photo_url: string | null } {
  return { ...row, photo_url: getImageUrl(supabase, SERVICE_PHOTO_BUCKET, row.photo_path) };
}

// Sem o tipo Database genérico, o PostgREST infere o join como array; em runtime é objeto (muitos-para-um).
function toBarberLinks(value: ServiceBarberLink | ServiceBarberLink[] | null): ServiceBarberLink[] {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

export async function listServices(filters: ServiceFilters) {
  const supabase = await createClient();
  let query = supabase.from("services").select(LIST_COLUMNS, { count: "exact" });

  // Remove caracteres com significado no filtro do PostgREST e nos curingas do LIKE.
  const term = filters.q.replace(/[%_,()"'\\*]/g, " ").trim();
  if (term) query = query.ilike("name", `%${term}%`);
  if (filters.category) query = query.eq("category", filters.category);
  if (filters.status !== "all") query = query.eq("active", filters.status === "active");

  const from = (filters.page - 1) * SERVICES_PAGE_SIZE;
  const { data, count, error } = await query.order("name").range(from, from + SERVICES_PAGE_SIZE - 1);
  if (error) {
    console.error("[services] listServices falhou", { code: error.code, message: error.message, details: error.details });
    throw new Error("Não foi possível carregar os serviços.");
  }

  const total = count ?? 0;
  return {
    rows: ((data ?? []) as Omit<ServiceListItem, "photo_url">[]).map((row) => withPhotoUrl(supabase, row)),
    total,
    pageCount: Math.max(1, Math.ceil(total / SERVICES_PAGE_SIZE)),
  };
}

export async function listServiceCategories(): Promise<string[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("services").select("category").order("category");
  if (error) throw new Error("Não foi possível carregar as categorias.");
  return [...new Set((data ?? []).map((row) => row.category))];
}

export async function getServiceDetail(id: string): Promise<ServiceDetail | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("services")
    .select(`${LIST_COLUMNS}, created_at, barber_services(active, barbers(id, display_name, active))`)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("Não foi possível carregar o serviço.");
  if (!data) return null;

  const { count, error: countError } = await supabase
    .from("appointments")
    .select("id", { count: "exact", head: true })
    .eq("service_id", id)
    .eq("status", "completed");
  if (countError) throw new Error("Não foi possível carregar o histórico do serviço.");

  const { barber_services, ...service } = data;
  // Só vínculos ativos aparecem; a configuração por barbeiro fica em barber_services.active.
  const barbers = (barber_services ?? [])
    .filter((link) => link.active)
    .flatMap((link) => toBarberLinks(link.barbers));
  return {
    ...withPhotoUrl(supabase, service),
    barbers: barbers.sort((a, b) => a.display_name.localeCompare(b.display_name)),
    completed_count: count ?? 0,
  };
}
