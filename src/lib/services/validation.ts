import { readImageField, validateImageFile } from "@/lib/media/image";
import type { ServiceFormField, ServiceFormValues } from "./types";

export const MIN_DURATION_MINUTES = 5;
export const MAX_DURATION_MINUTES = 480;
export const MAX_PRICE = 99999.99;

export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

// Aceita "35", "35,5", "35,50" e "1.250,00" (formato brasileiro).
export function parsePriceInput(raw: string): number | null {
  const normalized = raw.replace(/\s/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
  if (!/^\d{1,5}(\.\d{1,2})?$/.test(normalized)) return null;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

export function normalizeCategory(raw: string): string {
  return raw.replace(/\s+/g, " ").trim();
}

export type ParsedServiceForm =
  | {
      ok: true;
      values: ServiceFormValues;
      data: {
        name: string;
        description: string | null;
        price: number;
        durationMinutes: number;
        category: string;
        active: boolean;
        photo: File | null;
      };
    }
  | {
      ok: false;
      errors: Partial<Record<ServiceFormField, string>>;
      values: ServiceFormValues;
    };

export function parseServiceForm(formData: FormData): ParsedServiceForm {
  const read = (key: string) => {
    const value = formData.get(key);
    return typeof value === "string" ? value.trim() : "";
  };

  const activeRaw = read("active");
  const values: ServiceFormValues = {
    name: read("name").replace(/\s+/g, " "),
    description: read("description"),
    price: read("price"),
    durationMinutes: read("duration_minutes"),
    category: normalizeCategory(read("category")),
    active: activeRaw !== "false",
  };

  const errors: Partial<Record<ServiceFormField, string>> = {};

  if (values.name.length < 2 || values.name.length > 100) {
    errors.name = "Informe um nome entre 2 e 100 caracteres.";
  }
  if (values.description.length > 500) {
    errors.description = "A descrição deve ter no máximo 500 caracteres.";
  }

  const price = parsePriceInput(values.price);
  if (price === null || price <= 0 || price > MAX_PRICE) {
    errors.price = "Informe um preço maior que zero, com até duas casas decimais.";
  }

  const durationPattern = /^\d{1,3}$/;
  const durationMinutes = durationPattern.test(values.durationMinutes) ? Number(values.durationMinutes) : NaN;
  if (!(durationMinutes >= MIN_DURATION_MINUTES && durationMinutes <= MAX_DURATION_MINUTES)) {
    errors.durationMinutes = `Informe uma duração entre ${MIN_DURATION_MINUTES} e ${MAX_DURATION_MINUTES} minutos.`;
  }

  if (values.category.length < 2 || values.category.length > 60) {
    errors.category = "Informe uma categoria entre 2 e 60 caracteres.";
  }

  const photo = readImageField(formData, "photo");
  const photoError = photo ? validateImageFile(photo) : null;
  if (photoError) errors.photo = photoError;

  if (Object.keys(errors).length > 0 || price === null) return { ok: false, errors, values };

  return {
    ok: true,
    values,
    data: {
      name: values.name,
      description: values.description || null,
      price,
      durationMinutes,
      category: values.category,
      active: values.active,
      photo,
    },
  };
}
