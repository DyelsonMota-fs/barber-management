import type { AppointmentStatus } from "@/types/database";
import type { AppointmentProductLine } from "@/lib/products/types";

export const APPOINTMENT_STATUSES: readonly AppointmentStatus[] = [
  "pending",
  "confirmed",
  "in_service",
  "completed",
  "cancelled",
  "no_show",
];

export const MAX_CANCEL_REASON_LENGTH = 200;
export const MAX_APPOINTMENT_NOTES_LENGTH = 1000;

export type AgendaView = "dia" | "semana" | "mes" | "barbeiro";

export const AGENDA_VIEWS: readonly { key: AgendaView; label: string }[] = [
  { key: "dia", label: "Dia" },
  { key: "semana", label: "Semana" },
  { key: "mes", label: "Mês" },
  { key: "barbeiro", label: "Por barbeiro" },
];

export type AppointmentListItem = {
  id: string;
  startAt: string;
  endAt: string;
  status: AppointmentStatus;
  clientId: string;
  clientName: string;
  barberId: string;
  barberName: string;
  serviceId: string;
  serviceName: string;
  price: number;
  notes: string | null;
};

export type AppointmentHistoryItem = {
  id: string;
  createdAt: string;
  action: "created" | "updated" | "status_changed";
  fromStatus: AppointmentStatus | null;
  toStatus: AppointmentStatus | null;
  reason: string | null;
  actorName: string | null;
};

export type AppointmentDetail = AppointmentListItem & {
  durationMinutes: number;
  bookingSource: "internal" | "public";
  cancelReason: string | null;
  createdAt: string;
  createdByName: string | null;
  updatedAt: string;
  updatedByName: string | null;
  productsTotal: number;
  products: AppointmentProductLine[];
  history: AppointmentHistoryItem[];
};

export type AppointmentFormOptions = {
  clients: { id: string; name: string; phone: string | null }[];
  barbers: { id: string; name: string }[];
  services: {
    id: string;
    name: string;
    price: number;
    durationMinutes: number;
  }[];
};

export type AppointmentFieldName =
  "client_id" | "barber_id" | "service_id" | "date" | "time" | "notes";

export type AppointmentFormState =
  | {
      error?: string;
      fieldErrors?: Partial<Record<AppointmentFieldName, string>>;
      values?: Partial<Record<AppointmentFieldName, string>>;
    }
  | undefined;
