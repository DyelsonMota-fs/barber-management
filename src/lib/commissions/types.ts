import type { FinanceFormState } from "@/lib/finance/types";

export const COMMISSION_STATUS_LABELS: Record<CommissionStatus, string> = {
  pending: "Pendente",
  paid: "Paga",
  cancelled: "Cancelada",
};

export type CommissionStatus = "pending" | "paid" | "cancelled";
export type CommissionStatusFilter = "all" | "pending" | "paid";

export type CommissionFilters = {
  barberId: string;
  from: string;
  to: string;
  status: CommissionStatusFilter;
};

export type CommissionItem = {
  id: string;
  createdAt: string;
  paidAt: string | null;
  barberId: string;
  barberName: string;
  clientName: string;
  serviceName: string;
  appointmentStart: string | null;
  baseAmount: number;
  percentage: number;
  commissionAmount: number;
  status: CommissionStatus;
};

export type CommissionTotal = { status: CommissionStatus; total: number; count: number };

export type PayoutItem = {
  id: string;
  barberId: string;
  barberName: string;
  amount: number;
  method: string;
  paymentDate: string;
  notes: string | null;
};

export type BarberCommissionOption = {
  id: string;
  name: string;
  active: boolean;
  commissionPercentage: number | null;
};

export type CommissionConfig = {
  defaultPercentage: number | null;
  barbers: BarberCommissionOption[];
};

export type CommissionFormState = FinanceFormState;
