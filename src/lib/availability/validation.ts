import { BLOCK_KINDS, type BlockKind } from "./types";
import { isValidTime, timeToMinutes, zonedDateTimeToIso } from "./time";

export type ParseResult<T> =
  | { ok: true; data: T; values: Record<string, string> }
  | { ok: false; errors: Record<string, string>; values: Record<string, string> };

type Span = { start: string; end: string };

export type ShopHourInput = { weekday: number; isOpen: boolean; open: string | null; close: string | null };
export type ShopSettingsInput = { slotStep: number; hours: ShopHourInput[] };
export type BarberDayInput = { weekday: number; active: boolean; start: string; end: string; breaks: Span[] };
export type ShopBreakInput = { weekday: number; start: string; end: string };
export type BarberBlockInput = { kind: BlockKind; startAt: string; endAt: string; reason: string | null };

const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];
const MAX_REASON_LENGTH = 200;

export function formValues(formData: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string") values[key] = value.trim();
  }
  return values;
}

function checkSpan(span: Span): string | null {
  if (!isValidTime(span.start) || !isValidTime(span.end)) return "Informe horários válidos.";
  if (timeToMinutes(span.end) <= timeToMinutes(span.start)) return "O término deve ser depois do início.";
  return null;
}

// Intervalos precisam estar dentro do expediente e não podem se sobrepor.
function checkBreaks(window: Span, breaks: Span[]): string | null {
  for (const brk of breaks) {
    const spanError = checkSpan(brk);
    if (spanError) return spanError;
    if (timeToMinutes(brk.start) < timeToMinutes(window.start) || timeToMinutes(brk.end) > timeToMinutes(window.end)) {
      return "O intervalo deve estar dentro do horário de trabalho.";
    }
  }
  const sorted = [...breaks].sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));
  let previousEnd = -1;
  for (const brk of sorted) {
    if (timeToMinutes(brk.start) < previousEnd) return "Os intervalos não podem se sobrepor.";
    previousEnd = timeToMinutes(brk.end);
  }
  return null;
}

export function parseShopSettings(formData: FormData): ParseResult<ShopSettingsInput> {
  const values = formValues(formData);
  const errors: Record<string, string> = {};

  const slotStep = Number(values.slot_step);
  if (!Number.isInteger(slotStep) || slotStep < 5 || slotStep > 120) {
    errors.slot_step = "Use um intervalo entre 5 e 120 minutos.";
  }

  const hours: ShopHourInput[] = [];
  for (const weekday of WEEKDAYS) {
    const isOpen = values[`h${weekday}_open`] === "on";
    if (!isOpen) {
      hours.push({ weekday, isOpen: false, open: null, close: null });
      continue;
    }
    const start = values[`h${weekday}_start`] ?? "";
    const end = values[`h${weekday}_end`] ?? "";
    const spanError = checkSpan({ start, end });
    if (spanError) {
      errors[`h${weekday}_start`] = spanError;
      continue;
    }
    hours.push({ weekday, isOpen: true, open: start, close: end });
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors, values };
  return { ok: true, data: { slotStep, hours }, values: formValues(formData) };
}

export function parseBarberWeek(formData: FormData): ParseResult<BarberDayInput[]> {
  const values = formValues(formData);
  const errors: Record<string, string> = {};
  const days: BarberDayInput[] = [];

  for (const weekday of WEEKDAYS) {
    const active = values[`d${weekday}_active`] === "on";
    if (!active) {
      days.push({ weekday, active: false, start: "", end: "", breaks: [] });
      continue;
    }

    const window = { start: values[`d${weekday}_start`] ?? "", end: values[`d${weekday}_end`] ?? "" };
    const windowError = checkSpan(window);
    if (windowError) {
      errors[`d${weekday}_start`] = windowError;
      continue;
    }

    const breaks: Span[] = [];
    for (const slot of [1, 2]) {
      const start = values[`d${weekday}_b${slot}_start`] ?? "";
      const end = values[`d${weekday}_b${slot}_end`] ?? "";
      if (!start && !end) continue;
      if (!start || !end) {
        errors[`d${weekday}_b${slot}_start`] = "Preencha início e término do intervalo.";
        continue;
      }
      breaks.push({ start, end });
    }

    const breakError = checkBreaks(window, breaks);
    if (breakError) {
      errors[`d${weekday}_start`] = breakError;
      continue;
    }
    days.push({ weekday, active: true, ...window, breaks });
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors, values };
  return { ok: true, data: days, values: formValues(formData) };
}

export function parseShopBreak(formData: FormData): ParseResult<ShopBreakInput> {
  const values = formValues(formData);
  const errors: Record<string, string> = {};
  const weekday = Number(values.weekday);
  if (!Number.isInteger(weekday) || !WEEKDAYS.includes(weekday)) errors.weekday = "Escolha um dia da semana.";

  const start = values.start ?? "";
  const end = values.end ?? "";
  const spanError = checkSpan({ start, end });
  if (spanError) errors.start = spanError;

  if (Object.keys(errors).length > 0) return { ok: false, errors, values };
  return { ok: true, data: { weekday, start, end }, values: formValues(formData) };
}

export function parseBarberBlock(formData: FormData, timeZone: string): ParseResult<BarberBlockInput> {
  const values = formValues(formData);
  const errors: Record<string, string> = {};

  const kind = BLOCK_KINDS.find((item) => item === values.kind);
  if (!kind) errors.kind = "Escolha o tipo de bloqueio.";

  const startAt = zonedDateTimeToIso(values.start_at ?? "", timeZone);
  const endAt = zonedDateTimeToIso(values.end_at ?? "", timeZone);
  if (!startAt) errors.start_at = "Informe a data e hora de início.";
  if (!endAt) errors.end_at = "Informe a data e hora de término.";
  if (startAt && endAt && new Date(endAt) <= new Date(startAt)) {
    errors.end_at = "O término deve ser depois do início.";
  }

  const reason = values.reason ?? "";
  if (reason.length > MAX_REASON_LENGTH) errors.reason = `Use até ${MAX_REASON_LENGTH} caracteres.`;

  if (Object.keys(errors).length > 0 || !kind || !startAt || !endAt) return { ok: false, errors, values };
  return { ok: true, data: { kind, startAt, endAt, reason: reason || null }, values: formValues(formData) };
}
