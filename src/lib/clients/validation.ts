import type { ClientFormField, ClientFormValues } from "./types";

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// Telefones são guardados somente com dígitos (10 ou 11), como no banco e no cadastro público.
export function normalizePhone(raw: string): string {
  return raw.replace(/\D/g, "");
}

// Aceita apenas datas reais, não futuras e a partir de 1900.
export function isValidBirthDate(value: string, today: string): boolean {
  if (!DATE_PATTERN.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const isReal = date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return isReal && year >= 1900 && value <= today;
}

export type ParsedClientForm =
  | {
      ok: true;
      values: ClientFormValues;
      data: {
        name: string;
        phone: string;
        email: string | null;
        birthDate: string | null;
        notes: string | null;
        active: boolean;
      };
    }
  | {
      ok: false;
      errors: Partial<Record<ClientFormField, string>>;
      values: ClientFormValues;
    };

export function parseClientForm(formData: FormData, today: string): ParsedClientForm {
  const read = (key: string) => {
    const value = formData.get(key);
    return typeof value === "string" ? value.trim() : "";
  };

  const values: ClientFormValues = {
    name: read("name").replace(/\s+/g, " "),
    phone: read("phone"),
    email: read("email").toLowerCase(),
    birthDate: read("birth_date"),
    notes: read("notes"),
    active: read("active") !== "false",
  };

  const errors: Partial<Record<ClientFormField, string>> = {};

  if (values.name.length < 2 || values.name.length > 120) {
    errors.name = "Informe um nome entre 2 e 120 caracteres.";
  }

  const phone = normalizePhone(values.phone);
  if (!/^\d{10,11}$/.test(phone)) {
    errors.phone = "Informe o telefone com DDD (10 ou 11 dígitos).";
  }

  if (values.email !== "" && (values.email.length > 254 || !EMAIL_PATTERN.test(values.email))) {
    errors.email = "Informe um e-mail válido.";
  }

  if (values.birthDate !== "" && !isValidBirthDate(values.birthDate, today)) {
    errors.birthDate = "Informe uma data de nascimento válida, não futura.";
  }

  if (values.notes.length > 1000) {
    errors.notes = "As observações devem ter no máximo 1000 caracteres.";
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors, values };

  return {
    ok: true,
    values,
    data: {
      name: values.name,
      phone,
      email: values.email || null,
      birthDate: values.birthDate || null,
      notes: values.notes || null,
      active: values.active,
    },
  };
}
