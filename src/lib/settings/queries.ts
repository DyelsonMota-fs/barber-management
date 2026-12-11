import { createClient } from "@/lib/supabase/server";
import {
  NOTIFICATION_CHANNELS,
  NOTIFICATION_EVENTS,
  type BusinessProfile,
  type NotificationChannel,
  type NotificationEvent,
  type NotificationLogItem,
  type NotificationPreference,
} from "./types";

type SettingsRow = {
  business_name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  logo_url: string | null;
  timezone: string;
  currency: string;
  cancellation_policy: string | null;
  cancellation_min_hours: number;
  email_integration_ready: boolean;
  whatsapp_integration_ready: boolean;
};

const SETTINGS_COLUMNS =
  "business_name, phone, email, address, logo_url, timezone, currency, cancellation_policy, cancellation_min_hours, email_integration_ready, whatsapp_integration_ready";

export async function getBusinessProfile(): Promise<BusinessProfile | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("business_settings").select(SETTINGS_COLUMNS).limit(1).maybeSingle();
  if (error) throw new Error("Não foi possível carregar as configurações da barbearia.");
  const row = data as unknown as SettingsRow | null;
  if (!row) return null;

  return {
    name: row.business_name,
    phone: row.phone ?? "",
    email: row.email ?? "",
    address: row.address ?? "",
    logoUrl: row.logo_url ?? "",
    timeZone: row.timezone,
    currency: row.currency,
    cancellationPolicy: row.cancellation_policy ?? "",
    cancellationMinHours: row.cancellation_min_hours,
    emailIntegrationReady: row.email_integration_ready,
    whatsappIntegrationReady: row.whatsapp_integration_ready,
  };
}

export async function getNotificationPreferences(): Promise<NotificationPreference[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notification_preferences")
    .select("event, channel, enabled");
  if (error) throw new Error("Não foi possível carregar as preferências de notificação.");

  const rows = (data ?? []) as unknown as { event: NotificationEvent; channel: NotificationChannel; enabled: boolean }[];
  const enabledByKey = new Map(rows.map((row) => [`${row.event}:${row.channel}`, row.enabled]));

  return NOTIFICATION_EVENTS.flatMap((event) =>
    NOTIFICATION_CHANNELS.map((channel) => ({
      event,
      channel,
      enabled: enabledByKey.get(`${event}:${channel}`) ?? false,
    })),
  );
}

// O destinatário (e-mail ou telefone) é dado pessoal e não é carregado aqui.
export async function getNotificationLog(limit = 50): Promise<NotificationLogItem[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notifications")
    .select("id, event, channel, title, body, status, status_reason, created_at, sent_at")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error("Não foi possível carregar o histórico de notificações.");

  const rows = (data ?? []) as unknown as {
    id: string;
    event: NotificationEvent;
    channel: NotificationChannel;
    title: string;
    body: string;
    status: string;
    status_reason: string | null;
    created_at: string;
    sent_at: string | null;
  }[];

  return rows.map((row) => ({
    id: row.id,
    event: row.event,
    channel: row.channel,
    title: row.title,
    body: row.body,
    status: row.status,
    statusReason: row.status_reason,
    createdAt: row.created_at,
    sentAt: row.sent_at,
  }));
}

// Para barbeiros, a RLS de notifications retorna lista vazia.
export async function getInternalNotifications(limit = 10): Promise<{ id: string; title: string; description: string }[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notifications")
    .select("id, title, body")
    .eq("channel", "internal")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) return [];

  const rows = (data ?? []) as unknown as { id: string; title: string; body: string }[];
  return rows.map((row) => ({ id: row.id, title: row.title, description: row.body }));
}
