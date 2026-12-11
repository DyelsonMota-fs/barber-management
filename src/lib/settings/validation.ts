import { formValues, type ParseResult } from "@/lib/availability/validation";
import { NOTIFICATION_CHANNELS, NOTIFICATION_EVENTS, type NotificationPreference } from "./types";

export type BusinessProfileInput = {
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  logoUrl: string | null;
  timeZone: string;
  cancellationPolicy: string;
  cancellationMinHours: number;
};

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const LOGO_RE = /^https:\/\/\S+$/;
const MAX_POLICY_LENGTH = 1000;
const MAX_LOGO_LENGTH = 500;

export function isValidTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export function parseBusinessProfile(formData: FormData): ParseResult<BusinessProfileInput> {
  const values = formValues(formData);
  const errors: Record<string, string> = {};

  const name = values.name ?? "";
  if (name.length < 2 || name.length > 120) errors.name = "Use entre 2 e 120 caracteres.";

  const email = values.email ?? "";
  if (email && (email.length > 254 || !EMAIL_RE.test(email))) errors.email = "Informe um e-mail válido.";

  const logoUrl = values.logo_url ?? "";
  if (logoUrl && (logoUrl.length > MAX_LOGO_LENGTH || !LOGO_RE.test(logoUrl))) {
    errors.logo_url = "Use um endereço que comece com https://.";
  }

  const timeZone = values.timezone ?? "";
  if (!isValidTimeZone(timeZone)) errors.timezone = "Escolha um fuso horário válido.";

  const policy = values.cancellation_policy ?? "";
  if (policy.length > MAX_POLICY_LENGTH) errors.cancellation_policy = `Use até ${MAX_POLICY_LENGTH} caracteres.`;

  const minHours = Number(values.cancellation_min_hours);
  if (!Number.isInteger(minHours) || minHours < 0 || minHours > 168) {
    errors.cancellation_min_hours = "Use um valor entre 0 e 168 horas.";
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors, values };
  return {
    ok: true,
    data: {
      name,
      phone: values.phone || null,
      email: email || null,
      address: values.address || null,
      logoUrl: logoUrl || null,
      timeZone,
      cancellationPolicy: policy,
      cancellationMinHours: minHours,
    },
    values: formValues(formData),
  };
}

// Checkboxes marcados chegam como "pref_<evento>_<canal>=on"; os demais pares são desmarcados.
export function parseNotificationPreferences(formData: FormData): NotificationPreference[] {
  const values = formValues(formData);
  return NOTIFICATION_EVENTS.flatMap((event) =>
    NOTIFICATION_CHANNELS.map((channel) => ({
      event,
      channel,
      enabled: values[`pref_${event}_${channel}`] === "on",
    })),
  );
}
