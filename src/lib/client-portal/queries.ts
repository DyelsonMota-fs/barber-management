import { getBarberPhotoUrl } from "@/lib/barbers/photo";
import { SERVICE_PHOTO_BUCKET, getImageUrl } from "@/lib/media/image";
import { createClient } from "@/lib/supabase/server";
import type { AppointmentStatus } from "@/types/database";
import type { BookingCatalog, ClientAppointment } from "./types";

type AppointmentRow = {
  id: string;
  start_at: string;
  end_at: string;
  status: AppointmentStatus;
  price_snapshot: number | string;
  service_name_snapshot: string;
  barbers: { display_name: string } | null;
};

export async function getBusinessTimeZone(): Promise<string> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("business_settings")
    .select("timezone")
    .limit(1)
    .maybeSingle();
  if (error)
    throw new Error("Não foi possível carregar as configurações da barbearia.");
  return data?.timezone ?? "America/Recife";
}

export async function getBookingCatalog(): Promise<BookingCatalog> {
  const supabase = await createClient();
  const [timeZone, barbers, services, offers] = await Promise.all([
    getBusinessTimeZone(),
    supabase
      .from("barbers")
      .select("id, display_name, bio, photo_path")
      .eq("active", true)
      .order("display_name"),
    supabase
      .from("services")
      .select("id, name, description, price, duration_minutes, photo_path")
      .eq("active", true)
      .order("name"),
    supabase
      .from("barber_services")
      .select("barber_id, service_id")
      .eq("active", true),
  ]);

  if (barbers.error || services.error || offers.error) {
    throw new Error("Não foi possível carregar barbeiros e serviços.");
  }

  return {
    timeZone,
    barbers: (barbers.data ?? []).map((row) => ({
      id: row.id,
      displayName: row.display_name,
      bio: row.bio,
      photoUrl: getBarberPhotoUrl(supabase, row.photo_path),
    })),
    services: (services.data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      description: row.description,
      price: Number(row.price),
      durationMinutes: row.duration_minutes,
      photoUrl: getImageUrl(supabase, SERVICE_PHOTO_BUCKET, row.photo_path),
    })),
    offers: (offers.data ?? []).map((row) => ({
      barberId: row.barber_id,
      serviceId: row.service_id,
    })),
  };
}

// A RLS limita o resultado aos agendamentos do próprio cliente.
export async function listMyAppointments(): Promise<ClientAppointment[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("appointments")
    .select(
      "id, start_at, end_at, status, price_snapshot, service_name_snapshot, barbers(display_name)",
    )
    .order("start_at", { ascending: false });

  if (error) throw new Error("Não foi possível carregar seus agendamentos.");

  return ((data ?? []) as unknown as AppointmentRow[]).map((row) => ({
    id: row.id,
    barberName: row.barbers?.display_name ?? "Barbeiro",
    serviceName: row.service_name_snapshot,
    startAt: row.start_at,
    endAt: row.end_at,
    price: Number(row.price_snapshot),
    status: row.status,
  }));
}
