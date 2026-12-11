import { parseCommissionInput } from "@/lib/barbers/validation";
import { zonedDateTimeToIso } from "@/lib/availability/time";
import { MANUAL_PAYMENT_METHODS, type ManualPaymentMethod } from "@/lib/finance/types";
import { isUuid } from "@/lib/services/validation";
import type { CommissionFilters, CommissionStatusFilter } from "./types";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const STATUS_FILTERS: readonly CommissionStatusFilter[] = ["all", "pending", "paid"];
const MAX_PAYOUT_ITEMS = 200;
const NOTES_MAX = 300;

type Params = Record<string, string | string[] | undefined>;

function single(params: Params, key: string): string {
  const value = params[key];
  return typeof value === "string" ? value.trim() : "";
}

function isDate(value: string): boolean {
  return DATE_RE.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
}

export function parseCommissionFilters(params: Params): CommissionFilters {
  const barber = single(params, "barbeiro");
  const status = single(params, "status");
  const from = single(params, "de");
  const to = single(params, "ate");
  return {
    barberId: isUuid(barber) ? barber : "",
    from: isDate(from) ? from : "",
    to: isDate(to) ? to : "",
    status: (STATUS_FILTERS as readonly string[]).includes(status) ? (status as CommissionStatusFilter) : "all",
  };
}

function addDays(date: string, days: number): string {
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
}

// Período em datas inclusivas, convertido para o fuso da barbearia. Sem período, cobre todo o histórico.
export function resolvePeriod(filters: CommissionFilters, timeZone: string): { fromIso: string; toIso: string } {
  const fromIso = filters.from
    ? zonedDateTimeToIso(`${filters.from}T00:00`, timeZone)
    : "1970-01-01T00:00:00Z";
  const toIso = filters.to
    ? zonedDateTimeToIso(`${addDays(filters.to, 1)}T00:00`, timeZone)
    : "2100-01-01T00:00:00Z";
  return {
    fromIso: fromIso ?? "1970-01-01T00:00:00Z",
    toIso: toIso ?? "2100-01-01T00:00:00Z",
  };
}

export function filtersToSearchParams(filters: CommissionFilters): string {
  const params = new URLSearchParams();
  if (filters.barberId) params.set("barbeiro", filters.barberId);
  if (filters.from) params.set("de", filters.from);
  if (filters.to) params.set("ate", filters.to);
  if (filters.status !== "all") params.set("status", filters.status);
  return params.toString();
}

export type ParsedOptionalPercentage = { ok: true; percentage: number | null } | { ok: false; error: string };
export type ParsedRequiredPercentage = { ok: true; percentage: number } | { ok: false; error: string };

export function parseRequiredPercentage(raw: string): ParsedRequiredPercentage {
  const value = parseCommissionInput(raw);
  if (value === "invalid" || value === null) return { ok: false, error: "Informe um percentual entre 0 e 100, por exemplo 40." };
  return { ok: true, percentage: value };
}

// Vazio remove o percentual específico do barbeiro, e o cálculo volta para o padrão.
export function parseOptionalPercentage(raw: string): ParsedOptionalPercentage {
  const value = parseCommissionInput(raw);
  if (value === "invalid") return { ok: false, error: "Informe um percentual entre 0 e 100, por exemplo 40." };
  return { ok: true, percentage: value };
}

export type ParsedPayout =
  | { ok: true; barberId: string; commissionIds: string[]; method: ManualPaymentMethod; notes: string | null }
  | { ok: false; error: string };

export function parsePayoutForm(formData: FormData): ParsedPayout {
  const read = (key: string) => {
    const value = formData.get(key);
    return typeof value === "string" ? value.trim() : "";
  };
  const barberId = read("barberId");
  const method = read("method");
  const notes = read("notes");
  const commissionIds = Array.from(new Set(formData.getAll("commissionId").map((value) => String(value))));

  if (!isUuid(barberId)) return { ok: false, error: "Selecione um barbeiro válido." };
  if (commissionIds.length === 0) return { ok: false, error: "Selecione ao menos uma comissão pendente." };
  if (commissionIds.length > MAX_PAYOUT_ITEMS || !commissionIds.every(isUuid)) {
    return { ok: false, error: "Selecione comissões válidas, até 200 por repasse." };
  }
  if (!(MANUAL_PAYMENT_METHODS as readonly string[]).includes(method)) {
    return { ok: false, error: "Escolha uma forma de pagamento válida." };
  }
  if (notes.length > NOTES_MAX) return { ok: false, error: `As observações devem ter no máximo ${NOTES_MAX} caracteres.` };

  return {
    ok: true,
    barberId,
    commissionIds,
    method: method as ManualPaymentMethod,
    notes: notes || null,
  };
}
