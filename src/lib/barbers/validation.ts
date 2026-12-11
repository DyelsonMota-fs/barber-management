import { isUuid } from "@/lib/services/validation";
import type { BarberFormField, BarberFormValues } from "./types";

export const BARBER_PHOTO_MAX_BYTES = 2 * 1024 * 1024;
export const BARBER_PHOTO_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

// Telefones são guardados somente com dígitos (10 ou 11), como no banco.
export function normalizePhone(raw: string): string {
  return raw.replace(/\D/g, "");
}

export function parseCommissionInput(raw: string): number | null | "invalid" {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const normalized = trimmed.replace(",", ".");
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(normalized)) return "invalid";
  const value = Number(normalized);
  return value <= 100 ? value : "invalid";
}

export type ParsedBarberForm =
  | {
      ok: true;
      values: BarberFormValues;
      data: {
        displayName: string;
        bio: string | null;
        active: boolean;
        profileId: string | null;
        phone: string | null;
        email: string | null;
        photo: File | null;
      };
    }
  | {
      ok: false;
      errors: Partial<Record<BarberFormField, string>>;
      values: BarberFormValues;
    };

function readPhoto(formData: FormData): File | null {
  const value = formData.get("photo");
  return value instanceof File && value.size > 0 ? value : null;
}

export function parseBarberForm(formData: FormData): ParsedBarberForm {
  const read = (key: string) => {
    const value = formData.get(key);
    return typeof value === "string" ? value.trim() : "";
  };

  const values: BarberFormValues = {
    displayName: read("display_name").replace(/\s+/g, " "),
    bio: read("bio"),
    active: read("active") !== "false",
    profileId: read("profile_id"),
    phone: read("phone"),
    email: read("email").toLowerCase(),
  };

  const errors: Partial<Record<BarberFormField, string>> = {};

  if (values.displayName.length < 2 || values.displayName.length > 100) {
    errors.displayName = "Informe um nome entre 2 e 100 caracteres.";
  }
  if (values.bio.length > 500) {
    errors.bio = "A descrição deve ter no máximo 500 caracteres.";
  }

  const phone = normalizePhone(values.phone);
  if (phone !== "" && !/^\d{10,11}$/.test(phone)) {
    errors.phone = "Informe o telefone com DDD (10 ou 11 dígitos).";
  }

  if (values.email !== "" && (values.email.length > 254 || !EMAIL_PATTERN.test(values.email))) {
    errors.email = "Informe um e-mail válido.";
  }

  if (values.profileId !== "" && !isUuid(values.profileId)) {
    errors.profileId = "Selecione um perfil válido.";
  }

  const photo = readPhoto(formData);
  if (photo) {
    if (!BARBER_PHOTO_EXTENSIONS[photo.type]) {
      errors.photo = "A foto deve estar no formato JPG, PNG ou WebP.";
    } else if (photo.size > BARBER_PHOTO_MAX_BYTES) {
      errors.photo = "A foto deve ter no máximo 2 MB.";
    }
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors, values };

  return {
    ok: true,
    values,
    data: {
      displayName: values.displayName,
      bio: values.bio || null,
      active: values.active,
      profileId: values.profileId || null,
      phone: phone || null,
      email: values.email || null,
      photo,
    },
  };
}
