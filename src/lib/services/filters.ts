export const SERVICES_PAGE_SIZE = 10;

export type ServiceStatusFilter = "all" | "active" | "inactive";

export type ServiceFilters = {
  q: string;
  category: string;
  status: ServiceStatusFilter;
  page: number;
};

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

export function parseServiceFilters(params: SearchParams): ServiceFilters {
  const statusRaw = first(params.status);
  const pageNumber = Number.parseInt(first(params.page), 10);

  return {
    q: first(params.q).trim().slice(0, 100),
    category: first(params.categoria).trim().slice(0, 60),
    status: statusRaw === "active" || statusRaw === "inactive" ? statusRaw : "all",
    page: Number.isFinite(pageNumber) && pageNumber > 0 ? pageNumber : 1,
  };
}

export function buildServicesHref(filters: ServiceFilters, page: number): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.category) params.set("categoria", filters.category);
  if (filters.status !== "all") params.set("status", filters.status);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/servicos?${query}` : "/servicos";
}
