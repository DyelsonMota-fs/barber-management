export type ServiceListItem = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  duration_minutes: number;
  category: string;
  active: boolean;
  photo_path: string | null;
  photo_url: string | null;
};

export type ServiceFormValues = {
  name: string;
  description: string;
  price: string;
  durationMinutes: string;
  category: string;
  active: boolean;
};

export type ServiceFormField = "name" | "description" | "price" | "durationMinutes" | "category" | "active" | "photo";

export type ServiceFormState =
  | { error?: string; fieldErrors?: Partial<Record<ServiceFormField, string>>; values?: ServiceFormValues }
  | undefined;

export type ServiceBarberLink = { id: string; display_name: string; active: boolean };

export type ServiceDetail = ServiceListItem & {
  created_at: string;
  barbers: ServiceBarberLink[];
  completed_count: number;
};
