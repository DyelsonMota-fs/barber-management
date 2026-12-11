export type ClientListItem = {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  active: boolean;
  created_at: string;
};

export type ClientFormValues = {
  name: string;
  phone: string;
  email: string;
  birthDate: string;
  notes: string;
  active: boolean;
};

export type ClientFormField = "name" | "phone" | "email" | "birthDate" | "notes";

export type ClientFormState =
  | { error?: string; fieldErrors?: Partial<Record<ClientFormField, string>>; values?: ClientFormValues }
  | undefined;

export type ClientAppointment = {
  id: string;
  start_at: string;
  status: "pending" | "confirmed" | "in_service" | "completed" | "cancelled" | "no_show";
  service_name: string;
  price: number;
  barber_name: string | null;
};

export type ClientSummary = {
  visits: number;
  totalSpent: number;
  lastVisitAt: string | null;
  topServices: { name: string; count: number }[];
};

export type ClientDetail = {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  birth_date: string | null;
  notes: string | null;
  active: boolean;
  created_at: string;
  hasAccount: boolean;
  summary: ClientSummary;
  appointments: ClientAppointment[];
};
