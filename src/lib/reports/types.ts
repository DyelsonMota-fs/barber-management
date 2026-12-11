import { EXPENSE_CATEGORIES, EXPENSE_CATEGORY_LABELS } from "@/lib/finance/types";
import type { DashboardPeriod } from "@/lib/dashboard/period";

export const REPORT_CATEGORIES = [...EXPENSE_CATEGORIES, "commission"] as const;
export type ReportCategory = (typeof REPORT_CATEGORIES)[number];

export const REPORT_CATEGORY_LABELS: Record<ReportCategory, string> = {
  ...EXPENSE_CATEGORY_LABELS,
  commission: "Comissões",
};

export const APPOINTMENT_STATUSES = ["pending", "confirmed", "in_service", "completed", "cancelled", "no_show"] as const;
export type ReportStatus = (typeof APPOINTMENT_STATUSES)[number];

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  pending: "Pendente",
  confirmed: "Confirmado",
  in_service: "Em atendimento",
  completed: "Concluído",
  cancelled: "Cancelado",
  no_show: "Não compareceu",
};

export type ReportFilters = {
  period: DashboardPeriod;
  barberId: string;
  serviceId: string;
  status: ReportStatus | "";
  category: ReportCategory | "";
};

export type ReportUnit = "day" | "month";

export type ReportSeriesPoint = {
  bucket: string;
  completed: number;
  revenue: number;
  received: number;
};

export type ReportServiceRow = {
  id: string;
  name: string;
  completed: number;
  cancelled: number;
  noShow: number;
  revenue: number;
};

export type ReportBarberRow = ReportServiceRow & {
  commissions: number;
};

export type ReportExpenseCategoryRow = {
  category: ReportCategory;
  total: number;
  count: number;
};

export type FinancialReport = {
  unit: ReportUnit;
  appointments: { completed: number; cancelled: number; noShow: number };
  revenue: {
    gross: number;
    pending: number;
    received: number;
    refunds: number;
    expenses: number | null;
  };
  clients: { new: number; recurring: number };
  series: ReportSeriesPoint[];
  byService: ReportServiceRow[];
  byBarber: ReportBarberRow[];
  expenseCategories: ReportExpenseCategoryRow[] | null;
};

export type ReportTransaction = {
  id: string;
  date: string;
  type: "income" | "expense";
  description: string;
  category: string;
  method: string;
  amount: number;
};

export type ReportOption = { id: string; name: string };

export type ReportOptions = {
  barbers: ReportOption[];
  services: ReportOption[];
};
