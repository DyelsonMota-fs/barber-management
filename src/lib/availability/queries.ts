import { createClient } from "@/lib/supabase/server";
import { normalizeTime } from "./time";
import type { BarberAvailability, BlockKind, ScheduleBlock, ShopAvailability, ShopBreak, ShopHour } from "./types";
import { WEEKDAY_LABELS } from "./types";

type HourRow = { weekday: number; is_open: boolean; open_time: string | null; close_time: string | null };
type BreakRow = { id: string; weekday: number; start_time: string; end_time: string };
type ScheduleRow = {
  id: string;
  weekday: number;
  start_time: string;
  end_time: string;
  active: boolean;
  barber_breaks: { id: string; start_time: string; end_time: string }[] | null;
};
type BlockRow = { id: string; kind: BlockKind; start_at: string; end_at: string; reason: string | null };

const LOAD_ERROR = "Não foi possível carregar a disponibilidade.";

export async function getShopAvailability(): Promise<ShopAvailability> {
  const supabase = await createClient();
  const [settingsResult, hoursResult, breaksResult] = await Promise.all([
    supabase.from("business_settings").select("id, timezone, slot_step_minutes").limit(1).maybeSingle(),
    supabase.from("business_hours").select("weekday, is_open, open_time, close_time").order("weekday"),
    supabase.from("business_breaks").select("id, weekday, start_time, end_time").order("weekday").order("start_time"),
  ]);
  if (settingsResult.error || hoursResult.error || breaksResult.error) throw new Error(LOAD_ERROR);

  const settings = settingsResult.data as { id: string; timezone: string; slot_step_minutes: number } | null;
  if (!settings) throw new Error(LOAD_ERROR);

  const hourRows = (hoursResult.data ?? []) as HourRow[];
  const hours: ShopHour[] = WEEKDAY_LABELS.map((_, weekday) => {
    const row = hourRows.find((item) => item.weekday === weekday);
    return {
      weekday,
      isOpen: row?.is_open ?? false,
      open: normalizeTime(row?.open_time),
      close: normalizeTime(row?.close_time),
    };
  });

  const breaks: ShopBreak[] = ((breaksResult.data ?? []) as BreakRow[]).map((row) => ({
    id: row.id,
    weekday: row.weekday,
    start: normalizeTime(row.start_time),
    end: normalizeTime(row.end_time),
  }));

  return {
    settingsId: settings.id,
    timeZone: settings.timezone,
    slotStep: settings.slot_step_minutes,
    hours,
    breaks,
  };
}

export async function getBarberAvailability(barberId: string): Promise<BarberAvailability | null> {
  const supabase = await createClient();
  const [barberResult, schedulesResult, blocksResult] = await Promise.all([
    supabase.from("barbers").select("display_name").eq("id", barberId).maybeSingle(),
    supabase
      .from("barber_schedules")
      .select("id, weekday, start_time, end_time, active, barber_breaks(id, start_time, end_time)")
      .eq("barber_id", barberId),
    supabase
      .from("schedule_blocks")
      .select("id, kind, start_at, end_at, reason")
      .eq("barber_id", barberId)
      .gte("end_at", new Date().toISOString())
      .order("start_at")
      .limit(50),
  ]);
  if (barberResult.error || schedulesResult.error || blocksResult.error) throw new Error(LOAD_ERROR);

  const barber = barberResult.data as { display_name: string } | null;
  if (!barber) return null;

  const scheduleRows = (schedulesResult.data ?? []) as ScheduleRow[];
  const days = WEEKDAY_LABELS.map((_, weekday) => {
    const row = scheduleRows.find((item) => item.weekday === weekday);
    return {
      weekday,
      active: row?.active ?? false,
      start: normalizeTime(row?.start_time),
      end: normalizeTime(row?.end_time),
      breaks: (row?.barber_breaks ?? [])
        .map((item) => ({ id: item.id, start: normalizeTime(item.start_time), end: normalizeTime(item.end_time) }))
        .sort((a, b) => a.start.localeCompare(b.start)),
    };
  });

  const blocks: ScheduleBlock[] = ((blocksResult.data ?? []) as BlockRow[]).map((row) => ({
    id: row.id,
    kind: row.kind,
    startAt: row.start_at,
    endAt: row.end_at,
    reason: row.reason,
  }));

  return { name: barber.display_name, days, blocks };
}
