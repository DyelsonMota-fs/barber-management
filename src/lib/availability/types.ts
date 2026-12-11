export const WEEKDAY_LABELS = [
  "Domingo",
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
] as const;

export const BLOCK_KINDS = ["vacation", "day_off", "meeting", "commitment", "one_off"] as const;
export type BlockKind = (typeof BLOCK_KINDS)[number];

export const BLOCK_KIND_LABELS: Record<BlockKind, string> = {
  vacation: "Férias",
  day_off: "Folga",
  meeting: "Reunião",
  commitment: "Compromisso",
  one_off: "Bloqueio pontual",
};

export type ShopHour = { weekday: number; isOpen: boolean; open: string; close: string };
export type ShopBreak = { id: string; weekday: number; start: string; end: string };
export type ShopAvailability = {
  settingsId: string;
  timeZone: string;
  slotStep: number;
  hours: ShopHour[];
  breaks: ShopBreak[];
};

export type TimeRange = { id: string; start: string; end: string };
export type BarberDaySchedule = { weekday: number; active: boolean; start: string; end: string; breaks: TimeRange[] };
export type ScheduleBlock = { id: string; kind: BlockKind; startAt: string; endAt: string; reason: string | null };
export type BarberAvailability = { name: string; days: BarberDaySchedule[]; blocks: ScheduleBlock[] };

export type FormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  values?: Record<string, string>;
};
