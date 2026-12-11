import type { AppRole } from "@/types/database";

export const PAGE_SIZE = 10;

export type StatusFilter = "all" | "active" | "inactive";

export type UserFilters = {
  q: string;
  role: AppRole | "all";
  status: StatusFilter;
  page: number;
};

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

export function parseUserFilters(params: SearchParams): UserFilters {
  const roleRaw = first(params.role);
  const statusRaw = first(params.status);
  const pageNumber = Number.parseInt(first(params.page), 10);

  return {
    q: first(params.q).trim().slice(0, 100),
    role: roleRaw === "admin" || roleRaw === "client" || roleRaw === "barber" ? roleRaw : "all",
    status: statusRaw === "active" || statusRaw === "inactive" ? statusRaw : "all",
    page: Number.isFinite(pageNumber) && pageNumber > 0 ? pageNumber : 1,
  };
}

export function buildUsersHref(filters: UserFilters, page: number): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.role !== "all") params.set("role", filters.role);
  if (filters.status !== "all") params.set("status", filters.status);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/users?${query}` : "/users";
}
