export const NOTIFICATION_EVENTS = [
  "appointment_confirmed",
  "appointment_reminder",
  "appointment_cancelled",
  "appointment_rescheduled",
  "payment_confirmed",
] as const;
export type NotificationEvent = (typeof NOTIFICATION_EVENTS)[number];

export const NOTIFICATION_CHANNELS = ["internal", "email", "whatsapp"] as const;
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];

export const NOTIFICATION_EVENT_LABELS: Record<NotificationEvent, string> = {
  appointment_confirmed: "Confirmação de agendamento",
  appointment_reminder: "Lembrete de atendimento",
  appointment_cancelled: "Cancelamento",
  appointment_rescheduled: "Alteração de horário",
  payment_confirmed: "Confirmação de pagamento",
};

export const NOTIFICATION_CHANNEL_LABELS: Record<NotificationChannel, string> = {
  internal: "Interna",
  email: "E-mail",
  whatsapp: "WhatsApp",
};

export const NOTIFICATION_STATUS_LABELS: Record<string, string> = {
  queued: "Na fila",
  sent: "Enviada",
  failed: "Falhou",
  skipped: "Não enviada",
};

export type NotificationPreference = {
  event: NotificationEvent;
  channel: NotificationChannel;
  enabled: boolean;
};

export type BusinessProfile = {
  name: string;
  phone: string;
  email: string;
  address: string;
  logoUrl: string;
  timeZone: string;
  currency: string;
  cancellationPolicy: string;
  cancellationMinHours: number;
  emailIntegrationReady: boolean;
  whatsappIntegrationReady: boolean;
};

export type NotificationLogItem = {
  id: string;
  event: NotificationEvent;
  channel: NotificationChannel;
  title: string;
  body: string;
  status: string;
  statusReason: string | null;
  createdAt: string;
  sentAt: string | null;
};
