import type { AppRole } from "@/types/database";

export type UserBarberLink = { id: string; display_name: string; active: boolean };

export type UserListItem = {
  id: string;
  full_name: string;
  email: string | null;
  role: AppRole;
  active: boolean;
  created_at: string;
  barbers: UserBarberLink[];
};

export type BarberOption = { id: string; display_name: string };

export type UserFormValues = {
  fullName: string;
  email: string;
  role: AppRole;
  barberId: string;
  phone: string;
  active: boolean;
};

export type UserFormField = "fullName" | "email" | "role" | "barberId" | "phone" | "active";

export type UserFormState =
  | { error?: string; fieldErrors?: Partial<Record<UserFormField, string>>; values?: UserFormValues }
  | undefined;

export type ResendInviteState = { error?: string; message?: string } | undefined;
