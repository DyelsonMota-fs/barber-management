import { periodBounds, type DateRange } from "@/lib/dashboard/period";
import { createClient } from "@/lib/supabase/server";
import type { AppointmentStatus } from "@/types/database";
import type {
  AppointmentDetail,
  AppointmentFormOptions,
  AppointmentHistoryItem,
  AppointmentListItem,
} from "./types";

const LIST_COLUMNS =
  "id, start_at, end_at, status, notes, price_snapshot, service_id, service_name_snapshot, client_id, barber_id, clients(name), barbers(display_name)";

type Joined<T> = T | T[] | null;

type AppointmentRow = {
  id: string;
  start_at: string;
  end_at: string;
  status: AppointmentStatus;
  notes: string | null;
  price_snapshot: number | string;
  service_id: string;
  service_name_snapshot: string;
  client_id: string;
  barber_id: string;
  clients: Joined<{ name: string }>;
  barbers: Joined<{ display_name: string }>;
};

// Sem o tipo Database genérico, o PostgREST pode inferir joins muitos-para-um como array; em runtime é objeto.
function toOne<T>(value: Joined<T>): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

function mapRow(row: AppointmentRow): AppointmentListItem {
  return {
    id: row.id,
    startAt: row.start_at,
    endAt: row.end_at,
    status: row.status,
    clientId: row.client_id,
    clientName: toOne(row.clients)?.name ?? "Cliente removido",
    barberId: row.barber_id,
    barberName: toOne(row.barbers)?.display_name ?? "Barbeiro removido",
    serviceId: row.service_id,
    serviceName: row.service_name_snapshot,
    price: Number(row.price_snapshot),
    notes: row.notes,
  };
}

export async function listAppointments(
  range: DateRange,
  timeZone: string,
  barberId: string | null,
): Promise<AppointmentListItem[]> {
  const bounds = periodBounds(range, timeZone);
  if (!bounds) return [];

  const supabase = await createClient();
  let query = supabase
    .from("appointments")
    .select(LIST_COLUMNS)
    .gte("start_at", bounds.startIso)
    .lt("start_at", bounds.endIso)
    .order("start_at", { ascending: true });
  if (barberId) query = query.eq("barber_id", barberId);

  const { data, error } = await query;
  if (error) {
    console.error("Falha ao carregar agendamentos", error);
    return [];
  }
  return ((data ?? []) as AppointmentRow[]).map(mapRow);
}

export async function getAppointmentDetail(
  id: string,
): Promise<AppointmentDetail | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("appointments")
    .select(
      `${LIST_COLUMNS}, duration_snapshot_minutes, booking_source, cancel_reason, created_at, updated_at, created_by, updated_by, products_total`,
    )
    .eq("id", id)
    .maybeSingle();
  if (error) {
    console.error("Falha ao carregar agendamento", error);
    return null;
  }
  if (!data) return null;

  const row = data as unknown as AppointmentRow & {
    duration_snapshot_minutes: number;
    booking_source: "internal" | "public";
    cancel_reason: string | null;
    created_at: string;
    updated_at: string;
    created_by: string | null;
    updated_by: string | null;
    products_total: number | string;
  };

  const { data: productRows } = await supabase
    .from("appointment_products")
    .select(
      "id, product_id, product_name_snapshot, unit_price_snapshot, quantity",
    )
    .eq("appointment_id", id)
    .order("created_at", { ascending: true });

  const products = (
    (productRows ?? []) as {
      id: string;
      product_id: string;
      product_name_snapshot: string;
      unit_price_snapshot: number | string;
      quantity: number;
    }[]
  ).map((item) => {
    const unitPrice = Number(item.unit_price_snapshot);
    return {
      id: item.id,
      productId: item.product_id,
      name: item.product_name_snapshot,
      unitPrice,
      quantity: item.quantity,
      total: Math.round(unitPrice * item.quantity * 100) / 100,
    };
  });

  const { data: historyRows } = await supabase
    .from("appointment_history")
    .select("id, created_at, action, from_status, to_status, changes, actor_id")
    .eq("appointment_id", id)
    .order("created_at", { ascending: true });

  const history = (historyRows ?? []) as {
    id: string;
    created_at: string;
    action: AppointmentHistoryItem["action"];
    from_status: AppointmentStatus | null;
    to_status: AppointmentStatus | null;
    changes: { reason?: string } | null;
    actor_id: string | null;
  }[];

  const actorIds = [
    ...new Set(
      [
        ...history.map((item) => item.actor_id),
        row.created_by,
        row.updated_by,
      ].filter((value): value is string => !!value),
    ),
  ];
  const actorNames = await profileNames(actorIds);

  return {
    ...mapRow(row),
    durationMinutes: row.duration_snapshot_minutes,
    bookingSource: row.booking_source,
    cancelReason: row.cancel_reason,
    createdAt: row.created_at,
    createdByName: row.created_by
      ? (actorNames.get(row.created_by) ?? null)
      : null,
    updatedAt: row.updated_at,
    updatedByName: row.updated_by
      ? (actorNames.get(row.updated_by) ?? null)
      : null,
    productsTotal: Number(row.products_total),
    products,
    history: history.map((item) => ({
      id: item.id,
      createdAt: item.created_at,
      action: item.action,
      fromStatus: item.from_status,
      toStatus: item.to_status,
      reason: item.changes?.reason ?? null,
      actorName: item.actor_id ? (actorNames.get(item.actor_id) ?? null) : null,
    })),
  };
}

async function profileNames(ids: string[]): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  if (ids.length === 0) return names;
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, full_name")
    .in("id", ids);
  for (const profile of (data ?? []) as { id: string; full_name: string }[]) {
    names.set(profile.id, profile.full_name || "Usuário");
  }
  return names;
}

export async function getAppointmentFormOptions(): Promise<AppointmentFormOptions> {
  const supabase = await createClient();
  const [clients, barbers, services] = await Promise.all([
    supabase
      .from("clients")
      .select("id, name, phone")
      .eq("active", true)
      .order("name"),
    supabase
      .from("barbers")
      .select("id, display_name")
      .eq("active", true)
      .order("display_name"),
    supabase
      .from("services")
      .select("id, name, price, duration_minutes")
      .eq("active", true)
      .order("name"),
  ]);

  return {
    clients: (
      (clients.data ?? []) as {
        id: string;
        name: string;
        phone: string | null;
      }[]
    ).map((item) => ({
      id: item.id,
      name: item.name,
      phone: item.phone,
    })),
    barbers: (
      (barbers.data ?? []) as { id: string; display_name: string }[]
    ).map((item) => ({
      id: item.id,
      name: item.display_name,
    })),
    services: (
      (services.data ?? []) as {
        id: string;
        name: string;
        price: number | string;
        duration_minutes: number;
      }[]
    ).map((item) => ({
      id: item.id,
      name: item.name,
      price: Number(item.price),
      durationMinutes: item.duration_minutes,
    })),
  };
}
