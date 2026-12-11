import type { BarberFilters } from "./queries";

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

export function parseBarberFilters(params: SearchParams): BarberFilters {
  const statusRaw = first(params.status);
  return {
    q: first(params.q).trim().slice(0, 100),
    status: statusRaw === "active" || statusRaw === "inactive" ? statusRaw : "all",
  };
}
