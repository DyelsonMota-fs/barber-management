import { isUuid } from "@/lib/users/validation";
import type { ValidationResult } from "@/lib/client-portal/validation";

export {
  readText,
  type ValidationResult,
} from "@/lib/client-portal/validation";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MAX_NOTES_LENGTH = 500;

export type PublicSlotQuery = {
  serviceId: string;
  barberId: string | null;
  date: string;
};

// Barbeiro vazio significa "qualquer profissional disponível".
export function parsePublicSlotQuery(input: {
  serviceId: string;
  barberId: string;
  date: string;
}): ValidationResult<PublicSlotQuery> {
  if (!isUuid(input.serviceId))
    return { ok: false, error: "Selecione um serviço válido." };
  if (input.barberId !== "" && !isUuid(input.barberId))
    return { ok: false, error: "Selecione um barbeiro válido." };
  if (
    !DATE_PATTERN.test(input.date) ||
    Number.isNaN(Date.parse(`${input.date}T00:00:00Z`))
  ) {
    return { ok: false, error: "Selecione uma data válida." };
  }
  return {
    ok: true,
    data: {
      serviceId: input.serviceId,
      barberId: input.barberId || null,
      date: input.date,
    },
  };
}

export type PublicBookingInput = {
  serviceId: string;
  barberId: string | null;
  startAt: string;
  name: string;
  phone: string;
  email: string;
  notes: string;
};

export function parsePublicBookingInput(input: {
  serviceId: string;
  barberId: string;
  startAt: string;
  name: string;
  phone: string;
  email: string;
  notes: string;
}): ValidationResult<PublicBookingInput> {
  if (!isUuid(input.serviceId))
    return { ok: false, error: "Selecione um serviço válido." };
  if (input.barberId !== "" && !isUuid(input.barberId))
    return { ok: false, error: "Selecione um barbeiro válido." };

  const startMs = Date.parse(input.startAt);
  if (Number.isNaN(startMs))
    return { ok: false, error: "Selecione um horário disponível." };
  if (startMs <= Date.now())
    return {
      ok: false,
      error: "Não é possível agendar um horário que já passou.",
    };

  const name = input.name.trim();
  if (name.length < 2 || name.length > 120)
    return { ok: false, error: "Informe seu nome (entre 2 e 120 caracteres)." };

  const phone = input.phone.replace(/\D/g, "");
  if (phone.length < 10 || phone.length > 11)
    return { ok: false, error: "Informe um telefone válido com DDD." };

  const email = input.email.trim().toLowerCase();
  if (!EMAIL_PATTERN.test(email))
    return { ok: false, error: "Informe um e-mail válido." };

  const notes = input.notes.trim();
  if (notes.length > MAX_NOTES_LENGTH) {
    return {
      ok: false,
      error: `As observações devem ter no máximo ${MAX_NOTES_LENGTH} caracteres.`,
    };
  }

  return {
    ok: true,
    data: {
      serviceId: input.serviceId,
      barberId: input.barberId || null,
      startAt: new Date(startMs).toISOString(),
      name,
      phone,
      email,
      notes,
    },
  };
}
