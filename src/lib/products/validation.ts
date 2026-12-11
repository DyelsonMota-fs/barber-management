import { isUuid, parsePriceInput } from "@/lib/services/validation";
import { readImageField, validateImageFile } from "@/lib/media/image";
import type { ProductFormField, ProductFormValues } from "./types";

export const MAX_PRODUCT_PRICE = 99999.99;
export const MAX_PRODUCT_STOCK = 100000;
export const MAX_LINE_QUANTITY = 20;
export const MAX_PRODUCT_LINES = 10;

export type ParsedProductForm =
  | {
      ok: true;
      values: ProductFormValues;
      data: {
        name: string;
        price: number;
        stockQuantity: number;
        commissionPercentage: number | null;
        active: boolean;
        photo: File | null;
      };
    }
  | {
      ok: false;
      errors: Partial<Record<ProductFormField, string>>;
      values: ProductFormValues;
    };

// Percentual vazio significa "usar o padrão da barbearia".
export function parseCommissionInput(raw: string): number | null | undefined {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const normalized = trimmed.replace(",", ".");
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(normalized)) return undefined;
  const value = Number(normalized);
  return value >= 0 && value <= 100 ? value : undefined;
}

export function parseProductForm(formData: FormData): ParsedProductForm {
  const read = (key: string) => {
    const value = formData.get(key);
    return typeof value === "string" ? value.trim() : "";
  };

  const values: ProductFormValues = {
    name: read("name").replace(/\s+/g, " "),
    price: read("price"),
    stockQuantity: read("stock_quantity"),
    commissionPercentage: read("commission_percentage"),
    active: read("active") !== "false",
  };

  const errors: Partial<Record<ProductFormField, string>> = {};

  if (values.name.length < 2 || values.name.length > 120) {
    errors.name = "Informe um nome entre 2 e 120 caracteres.";
  }

  const price = parsePriceInput(values.price);
  if (price === null || price > MAX_PRODUCT_PRICE || price < 0) {
    errors.price = "Informe um preço válido, com até duas casas decimais.";
  }

  const stockQuantity = /^\d{1,6}$/.test(values.stockQuantity)
    ? Number(values.stockQuantity)
    : NaN;
  if (!(stockQuantity >= 0 && stockQuantity <= MAX_PRODUCT_STOCK)) {
    errors.stockQuantity = `Informe um estoque entre 0 e ${MAX_PRODUCT_STOCK}.`;
  }

  const commissionPercentage = parseCommissionInput(
    values.commissionPercentage,
  );
  if (commissionPercentage === undefined) {
    errors.commissionPercentage =
      "Informe um percentual entre 0 e 100, ou deixe vazio para usar o padrão.";
  }

  const photo = readImageField(formData, "photo");
  const photoError = photo ? validateImageFile(photo) : null;
  if (photoError) errors.photo = photoError;

  if (
    Object.keys(errors).length > 0 ||
    price === null ||
    commissionPercentage === undefined
  ) {
    return { ok: false, errors, values };
  }

  return {
    ok: true,
    values,
    data: {
      name: values.name,
      price,
      stockQuantity,
      commissionPercentage,
      active: values.active,
      photo,
    },
  };
}

export type ParsedLineForm =
  | { ok: true; productId: string; quantity: number }
  | { ok: false; error: string };

export function parseLineForm(formData: FormData): ParsedLineForm {
  const productId = formData.get("product_id");
  const quantity = Number(formData.get("quantity") ?? 1);
  if (typeof productId !== "string" || !isUuid(productId)) {
    return { ok: false, error: "Selecione um produto válido." };
  }
  if (
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity > MAX_LINE_QUANTITY
  ) {
    return {
      ok: false,
      error: `A quantidade deve estar entre 1 e ${MAX_LINE_QUANTITY}.`,
    };
  }
  return { ok: true, productId, quantity };
}

export type PublicProductLine = { product_id: string; quantity: number };

// Entrada pública: JSON enviado pelo formulário, com no máximo MAX_PRODUCT_LINES produtos distintos.
export function parsePublicProductLines(
  raw: string,
): { ok: true; lines: PublicProductLine[] } | { ok: false; error: string } {
  if (raw.trim() === "") return { ok: true, lines: [] };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: "Seleção de produtos inválida." };
  }
  if (!Array.isArray(parsed) || parsed.length > MAX_PRODUCT_LINES) {
    return {
      ok: false,
      error: `Escolha até ${MAX_PRODUCT_LINES} produtos diferentes.`,
    };
  }

  const lines: PublicProductLine[] = [];
  for (const item of parsed) {
    const entry = item as { product_id?: unknown; quantity?: unknown };
    if (typeof entry.product_id !== "string" || !isUuid(entry.product_id)) {
      return { ok: false, error: "Selecione produtos válidos." };
    }
    const quantity = Number(entry.quantity);
    if (
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > MAX_LINE_QUANTITY
    ) {
      return {
        ok: false,
        error: `A quantidade de cada produto deve estar entre 1 e ${MAX_LINE_QUANTITY}.`,
      };
    }
    lines.push({ product_id: entry.product_id, quantity });
  }
  return { ok: true, lines };
}
