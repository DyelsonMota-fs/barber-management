import { MIN_PASSWORD_LENGTH } from "@/lib/auth/password";
import { isUuid } from "@/lib/users/validation";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export type ValidationResult<T> = { ok: true; data: T } | { ok: false; error: string };

export type SignUpInput = {
  fullName: string;
  email: string;
  phone: string;
  password: string;
};

export function readText(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export function parseSignUpForm(formData: FormData): ValidationResult<SignUpInput> {
  const fullName = readText(formData, "full_name");
  const email = readText(formData, "email").toLowerCase();
  const phone = readText(formData, "phone").replace(/\D/g, "");
  const password = formData.get("password");
  const confirmation = formData.get("confirmation");

  if (fullName.length < 2 || fullName.length > 120) {
    return { ok: false, error: "Informe seu nome completo (entre 2 e 120 caracteres)." };
  }
  if (!EMAIL_PATTERN.test(email)) return { ok: false, error: "Informe um e-mail válido." };
  if (phone.length < 10 || phone.length > 11) {
    return { ok: false, error: "Informe um telefone válido com DDD." };
  }
  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
    return { ok: false, error: `A senha deve ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.` };
  }
  if (password !== confirmation) return { ok: false, error: "As senhas não coincidem." };

  return { ok: true, data: { fullName, email, phone, password } };
}

export type SlotQueryInput = { barberId: string; serviceId: string; date: string };

export function parseSlotQuery(input: SlotQueryInput): ValidationResult<SlotQueryInput> {
  if (!isUuid(input.barberId) || !isUuid(input.serviceId)) {
    return { ok: false, error: "Selecione um barbeiro e um serviço válidos." };
  }
  if (!DATE_PATTERN.test(input.date) || Number.isNaN(Date.parse(`${input.date}T00:00:00Z`))) {
    return { ok: false, error: "Selecione uma data válida." };
  }
  return { ok: true, data: input };
}

export type BookingInput = { barberId: string; serviceId: string; startAt: string };

export function parseBookingInput(input: BookingInput): ValidationResult<BookingInput> {
  if (!isUuid(input.barberId) || !isUuid(input.serviceId)) {
    return { ok: false, error: "Selecione um barbeiro e um serviço válidos." };
  }
  const startMs = Date.parse(input.startAt);
  if (Number.isNaN(startMs)) return { ok: false, error: "Selecione um horário disponível." };
  if (startMs <= Date.now()) return { ok: false, error: "Não é possível agendar um horário que já passou." };
  return { ok: true, data: { ...input, startAt: new Date(startMs).toISOString() } };
}
