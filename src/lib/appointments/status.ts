import type { AppRole, AppointmentStatus } from "@/types/database";

// Espelha as transições aceitas por set_appointment_status (migration 0010); o banco é a autoridade final.
const ADMIN_NEXT: Record<AppointmentStatus, AppointmentStatus[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["in_service", "cancelled", "no_show"],
  in_service: ["completed"],
  completed: [],
  cancelled: [],
  no_show: [],
};

const BARBER_NEXT: Record<AppointmentStatus, AppointmentStatus[]> = {
  pending: [],
  confirmed: ["in_service", "no_show"],
  in_service: ["completed"],
  completed: [],
  cancelled: [],
  no_show: [],
};

export const STATUS_ACTION_LABELS: Record<AppointmentStatus, string> = {
  pending: "Pendente",
  confirmed: "Confirmar",
  in_service: "Iniciar atendimento",
  completed: "Finalizar atendimento",
  cancelled: "Cancelar",
  no_show: "Marcar não compareceu",
};

export function nextStatusesFor(
  status: AppointmentStatus,
  role: AppRole,
): AppointmentStatus[] {
  return role === "admin" ? ADMIN_NEXT[status] : BARBER_NEXT[status];
}

export function isEditable(status: AppointmentStatus): boolean {
  return status === "pending" || status === "confirmed";
}
