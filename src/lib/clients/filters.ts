export const CLIENTS_PAGE_SIZE = 15;

export type ClientStatusFilter = "all" | "active" | "inactive";

export type ClientFilters = {
  q: string;
  status: ClientStatusFilter;
  page: number;
};

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

export function parseClientFilters(params: SearchParams): ClientFilters {
  const statusRaw = first(params.status);
  const pageNumber = Number.parseInt(first(params.page), 10);

  return {
    q: first(params.q).trim().slice(0, 100),
    status: statusRaw === "active" || statusRaw === "inactive" ? statusRaw : "all",
    page: Number.isFinite(pageNumber) && pageNumber > 0 ? pageNumber : 1,
  };
}

export function buildClientsHref(filters: ClientFilters, page: number): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.status !== "all") params.set("status", filters.status);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/clientes?${query}` : "/clientes";
}
