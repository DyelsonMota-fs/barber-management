import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { PAGE_SIZE, type UserFilters } from "./filters";
import type { BarberOption, UserBarberLink, UserListItem } from "./types";

const LIST_COLUMNS = "id, full_name, email, role, active, created_at, barbers(id, display_name, active)";

type RawUserRow = Omit<UserListItem, "barbers"> & { barbers: UserBarberLink | UserBarberLink[] | null };

// barbers.profile_id é único, então o PostgREST devolve um objeto (ou null), não uma lista.
function toUserListItem(row: RawUserRow): UserListItem {
  const barbers = row.barbers == null ? [] : Array.isArray(row.barbers) ? row.barbers : [row.barbers];
  return { ...row, barbers };
}

export async function listUsers(filters: UserFilters) {
  const supabase = await createClient();
  let query = supabase.from("profiles").select(LIST_COLUMNS, { count: "exact" });

  // Remove caracteres com significado no filtro do PostgREST e nos curingas do LIKE.
  const term = filters.q.replace(/[%_,()"'\\*]/g, " ").trim();
  if (term) query = query.or(`full_name.ilike.%${term}%,email.ilike.%${term}%`);
  if (filters.role !== "all") query = query.eq("role", filters.role);
  if (filters.status !== "all") query = query.eq("active", filters.status === "active");

  const from = (filters.page - 1) * PAGE_SIZE;
  const { data, count, error } = await query.order("full_name").range(from, from + PAGE_SIZE - 1);
  if (error) throw new Error("Não foi possível carregar os usuários.");

  const total = count ?? 0;
  return {
    rows: ((data ?? []) as RawUserRow[]).map(toUserListItem),
    total,
    pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}

export async function getUserDetail(id: string): Promise<UserListItem | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").select(LIST_COLUMNS).eq("id", id).maybeSingle();
  if (error) throw new Error("Não foi possível carregar o usuário.");
  return data ? toUserListItem(data as RawUserRow) : null;
}

// Barbeiros ativos sem vínculo, mais o barbeiro já vinculado ao próprio usuário (na edição).
export async function listBarberOptions(userId: string | null): Promise<BarberOption[]> {
  const supabase = await createClient();
  let query = supabase.from("barbers").select("id, display_name").eq("active", true).order("display_name");
  query = userId ? query.or(`profile_id.is.null,profile_id.eq.${userId}`) : query.is("profile_id", null);

  const { data, error } = await query;
  if (error) throw new Error("Não foi possível carregar os barbeiros.");
  return (data ?? []) as BarberOption[];
}

// Retorna quais usuários ainda não confirmaram o convite. Null quando a Auth Admin API está indisponível.
export async function getPendingInvites(ids: string[]): Promise<Map<string, boolean> | null> {
  try {
    const admin = createAdminClient();
    const entries = await Promise.all(
      ids.map(async (id) => {
        const { data, error } = await admin.auth.admin.getUserById(id);
        return [id, !error && !!data.user && !data.user.email_confirmed_at] as const;
      })
    );
    return new Map(entries);
  } catch (error) {
    console.error("Falha ao consultar status de convites", error);
    return null;
  }
}
