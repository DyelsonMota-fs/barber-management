import type { SupabaseClient } from "@supabase/supabase-js";
import type { createClient } from "@/lib/supabase/server";

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;
type StorageClient = Pick<SupabaseClient, "storage">;

export const IMAGE_MAX_BYTES = 2 * 1024 * 1024;
export const IMAGE_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export const SERVICE_PHOTO_BUCKET = "service-photos";
export const PRODUCT_PHOTO_BUCKET = "product-photos";

export function readImageField(formData: FormData, key: string): File | null {
  const value = formData.get(key);
  return value instanceof File && value.size > 0 ? value : null;
}

// Retorna a mensagem de erro ou null quando a imagem é aceita.
export function validateImageFile(file: File): string | null {
  if (!IMAGE_EXTENSIONS[file.type]) return "A imagem deve estar no formato JPG, PNG ou WebP.";
  if (file.size > IMAGE_MAX_BYTES) return "A imagem deve ter no máximo 2 MB.";
  return null;
}

export async function uploadImage(
  supabase: SupabaseServerClient,
  bucket: string,
  ownerId: string,
  file: File,
): Promise<string> {
  const extension = IMAGE_EXTENSIONS[file.type];
  const path = `${ownerId}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    contentType: file.type,
    cacheControl: "3600",
  });
  if (error) throw new Error("Não foi possível enviar a imagem.");
  return path;
}

export async function removeImage(
  supabase: SupabaseServerClient,
  bucket: string,
  path: string | null,
): Promise<void> {
  if (!path) return;
  const { error } = await supabase.storage.from(bucket).remove([path]);
  if (error) console.error("Falha ao remover imagem antiga", error);
}

export function getImageUrl(
  supabase: StorageClient,
  bucket: string,
  path: string | null,
): string | null {
  if (!path) return null;
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}
