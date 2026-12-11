const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const LOCAL_DATETIME_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

export function isValidTime(value: string): boolean {
  return TIME_RE.test(value);
}

export function timeToMinutes(value: string): number {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

// O Postgres devolve time como HH:MM:SS; a interface trabalha com HH:MM.
export function normalizeTime(value: string | null | undefined): string {
  return value ? value.slice(0, 5) : "";
}

function timeZoneOffsetMs(utcMs: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(utcMs));
  const part = (type: string) => Number(parts.find((item) => item.type === type)?.value);
  const wallClockAsUtc = Date.UTC(part("year"), part("month") - 1, part("day"), part("hour"), part("minute"), part("second"));
  return wallClockAsUtc - utcMs;
}

// Converte "AAAA-MM-DDTHH:MM" lido como horário da barbearia para ISO em UTC.
export function zonedDateTimeToIso(local: string, timeZone: string): string | null {
  const match = LOCAL_DATETIME_RE.exec(local);
  if (!match) return null;
  const [year, month, day, hours, minutes] = match.slice(1).map(Number);
  const wallClockUtc = Date.UTC(year, month - 1, day, hours, minutes);
  const firstOffset = timeZoneOffsetMs(wallClockUtc, timeZone);
  let instant = wallClockUtc - firstOffset;
  // Nas trocas de horário de verão o deslocamento pode mudar entre as duas leituras.
  const secondOffset = timeZoneOffsetMs(instant, timeZone);
  if (secondOffset !== firstOffset) instant = wallClockUtc - secondOffset;
  const date = new Date(instant);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}
