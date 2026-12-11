import { isUuid } from "@/lib/services/validation";
import { resolvePeriod, type PeriodParams } from "@/lib/dashboard/period";
import {
  APPOINTMENT_STATUSES,
  REPORT_CATEGORIES,
  type ReportCategory,
  type ReportFilters,
  type ReportStatus,
} from "./types";

type Params = Record<string, string | string[] | undefined>;

function single(params: Params, key: string): string {
  const value = params[key];
  return typeof value === "string" ? value.trim() : "";
}

export function parseReportFilters(params: Params, today: string): ReportFilters {
  const periodParams: PeriodParams = {
    periodo: single(params, "periodo") || "mes",
    de: single(params, "de"),
    para: single(params, "para"),
  };
  const barber = single(params, "barbeiro");
  const service = single(params, "servico");
  const status = single(params, "status");
  const category = single(params, "categoria");

  return {
    period: resolvePeriod(periodParams, today),
    barberId: isUuid(barber) ? barber : "",
    serviceId: isUuid(service) ? service : "",
    status: (APPOINTMENT_STATUSES as readonly string[]).includes(status) ? (status as ReportStatus) : "",
    category: (REPORT_CATEGORIES as readonly string[]).includes(category) ? (category as ReportCategory) : "",
  };
}

export function filtersToSearchParams(filters: ReportFilters): string {
  const params = new URLSearchParams();
  params.set("periodo", filters.period.key);
  if (filters.period.key === "personalizado") {
    params.set("de", filters.period.from);
    params.set("para", filters.period.to);
  }
  if (filters.barberId) params.set("barbeiro", filters.barberId);
  if (filters.serviceId) params.set("servico", filters.serviceId);
  if (filters.status) params.set("status", filters.status);
  if (filters.category) params.set("categoria", filters.category);
  return params.toString();
}
