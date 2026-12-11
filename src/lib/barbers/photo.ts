import type { SupabaseClient } from "@supabase/supabase-js";
import type { createClient } from "@/lib/supabase/server";
import { BARBER_PHOTO_EXTENSIONS } from "./validation";

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;
type StorageClient = Pick<SupabaseClient, "storage">;

export const BARBER_PHOTO_BUCKET = "barber-photos";

export async function uploadBarberPhoto(
  supabase: SupabaseServerClient,
  barberId: string,
  file: File,
): Promise<string> {
  const extension = BARBER_PHOTO_EXTENSIONS[file.type];
  const path = `${barberId}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage
    .from(BARBER_PHOTO_BUCKET)
    .upload(path, file, {
      contentType: file.type,
      cacheControl: "3600",
    });
  if (error) throw new Error("Não foi possível enviar a foto.");
  return path;
}

export async function removeBarberPhoto(
  supabase: SupabaseServerClient,
  path: string | null,
): Promise<void> {
  if (!path) return;
  const { error } = await supabase.storage
    .from(BARBER_PHOTO_BUCKET)
    .remove([path]);
  if (error) console.error("Falha ao remover foto antiga do barbeiro", error);
}

export function getBarberPhotoUrl(
  supabase: StorageClient,
  path: string | null,
): string | null {
  if (!path) return null;
  return supabase.storage.from(BARBER_PHOTO_BUCKET).getPublicUrl(path).data
    .publicUrl;
}
