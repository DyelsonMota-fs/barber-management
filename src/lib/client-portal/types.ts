import type { AppointmentStatus } from "@/types/database";

export type BookingBarber = { id: string; displayName: string; bio: string | null; photoUrl: string | null };

export type BookingService = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  durationMinutes: number;
  photoUrl: string | null;
};

export type BookingCatalog = {
  timeZone: string;
  barbers: BookingBarber[];
  services: BookingService[];
  // Pares barbeiro/serviço ativos: um barbeiro só recebe agendamentos dos serviços que oferece.
  offers: { barberId: string; serviceId: string }[];
};

export type SlotOption = { startAt: string; label: string };

export type SlotsState = { slots: SlotOption[] } | { error: string };

export type ClientAppointment = {
  id: string;
  barberName: string;
  serviceName: string;
  startAt: string;
  endAt: string;
  price: number;
  status: AppointmentStatus;
};

export type ClientActionState = { error?: string; success?: string } | undefined;
