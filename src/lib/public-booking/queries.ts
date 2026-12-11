import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { revalidateTag, unstable_cache } from "next/cache";
import { getBarberPhotoUrl } from "@/lib/barbers/photo";
import type { BookingCatalog } from "@/lib/client-portal/types";
import { PRODUCT_PHOTO_BUCKET, SERVICE_PHOTO_BUCKET, getImageUrl } from "@/lib/media/image";
import type { PublicProduct } from "@/lib/products/types";

// O anon não tem permissão de leitura em business_settings; o fuso padrão do projeto é usado na página pública.
export const PUBLIC_TIME_ZONE = "America/Recife";

export const PUBLIC_CATALOG_TAG = "public-catalog";
const PUBLIC_CATALOG_TTL_SECONDS = 300;

// Cliente anon sem cookies: o cache de dados do Next não aceita cookies() dentro da função cacheada.
function createPublicClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: { persistSession: false, autoRefreshToken: false },
    },
  );
}

async function fetchPublicCatalog(): Promise<BookingCatalog> {
  const supabase = createPublicClient();
  const [barbers, services, offers] = await Promise.all([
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
    throw new Error("Não foi possível carregar os serviços e barbeiros.");
  }

  return {
    timeZone: PUBLIC_TIME_ZONE,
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

// Catálogo lido por todos os visitantes da página pública; cacheado e invalidado pelas ações de barbeiros e serviços.
export const getPublicCatalog = unstable_cache(
  fetchPublicCatalog,
  ["public-booking-catalog"],
  {
    tags: [PUBLIC_CATALOG_TAG],
    revalidate: PUBLIC_CATALOG_TTL_SECONDS,
  },
);

// Sem cache: o estoque muda a cada venda, então a lista é lida a cada visita.
export async function getPublicProducts(): Promise<PublicProduct[]> {
  const supabase = createPublicClient();
  const { data, error } = await supabase.rpc("public_list_products");
  if (error) {
    console.error("Falha ao carregar produtos da reserva pública", error);
    return [];
  }
  const rows = (data ?? []) as {
    id: string;
    name: string;
    price: number | string;
    stock_quantity: number;
    photo_path: string | null;
  }[];
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    price: Number(row.price),
    stockQuantity: row.stock_quantity,
    photoUrl: getImageUrl(supabase, PRODUCT_PHOTO_BUCKET, row.photo_path),
  }));
}

export function revalidatePublicCatalog(): void {
  revalidateTag(PUBLIC_CATALOG_TAG);
}
