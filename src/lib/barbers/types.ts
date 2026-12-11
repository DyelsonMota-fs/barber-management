export type BarberListItem = {
  id: string;
  display_name: string;
  bio: string | null;
  active: boolean;
  photo_path: string | null;
  profile_id: string | null;
};

export type BarberFormValues = {
  displayName: string;
  bio: string;
  active: boolean;
  profileId: string;
  phone: string;
  email: string;
};

export type BarberFormField = "displayName" | "bio" | "active" | "profileId" | "phone" | "email" | "photo";

export type BarberFormState =
  | { error?: string; fieldErrors?: Partial<Record<BarberFormField, string>>; values?: BarberFormValues }
  | undefined;

export type LinkableProfile = { id: string; full_name: string; email: string | null };

export type BarberServiceSetting = {
  serviceId: string;
  name: string;
  serviceActive: boolean;
  linked: boolean;
  commissionPercent: string;
};

export type BarberServicesFormState =
  | { error?: string; fieldErrors?: Record<string, string>; values?: Record<string, string> }
  | undefined;

export type BarberAppointment = {
  id: string;
  start_at: string;
  status: string;
  service_name_snapshot: string;
  client_name: string;
};

export type BarberDetail = BarberListItem & {
  created_at: string;
  photo_url: string | null;
  phone: string | null;
  email: string | null;
  linked_profile: LinkableProfile | null;
  completed_count: number;
  commissions_total: number;
  commissions_pending: number;
  upcoming: BarberAppointment[];
  history: BarberAppointment[];
};
