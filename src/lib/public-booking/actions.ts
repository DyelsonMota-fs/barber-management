"use server";

import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime, formatTime } from "@/lib/client-portal/format";
import type { SlotsState } from "@/lib/client-portal/types";
import { parsePublicProductLines } from "@/lib/products/validation";
import { PUBLIC_TIME_ZONE } from "./queries";
import {
  parsePublicBookingInput,
  parsePublicSlotQuery,
  readText,
} from "./validation";

// Códigos lançados pelas RPCs públicas com mensagens pensadas para o visitante.
// P0001: sem horário livre; P0002: dados inválidos; P0003: limite de tentativas.
const USER_FACING_ERROR_CODES = new Set(["P0001", "P0002", "P0003"]);
const GENERIC_ERROR =
  "Não foi possível concluir o agendamento. Tente novamente.";

export type PublicConfirmation = {
  serviceName: string;
  barberName: string;
  whenLabel: string;
  price: number;
  productsTotal: number;
};

export type PublicBookingState =
  { error?: string; confirmation?: PublicConfirmation } | undefined;

type SlotRow = { slot_start: string; barber_id: string };

type BookingRow = {
  service_name: string;
  barber_name: string;
  start_at: string;
  price: number | string;
  products_total?: number | string | null;
};

function errorMessage(error: { code?: string; message: string }): string {
  return USER_FACING_ERROR_CODES.has(error.code ?? "")
    ? error.message
    : GENERIC_ERROR;
}

async function clientIp(): Promise<string> {
  const forwarded = (await headers()).get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || "unknown";
}

export async function loadPublicSlotsAction(input: {
  serviceId: string;
  barberId: string;
  date: string;
}): Promise<SlotsState> {
  const parsed = parsePublicSlotQuery(input);
  if (!parsed.ok) return { error: parsed.error };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("public_get_slots", {
    p_service_id: parsed.data.serviceId,
    p_barber_id: parsed.data.barberId,
    p_date: parsed.data.date,
  });
  if (error) return { error: GENERIC_ERROR };

  // Com "qualquer profissional", o mesmo horário pode aparecer para vários barbeiros: exibe uma vez só.
  const rows = (data ?? []) as SlotRow[];
  const seen = new Set<string>();
  const slots = rows
    .filter((row) => {
      if (seen.has(row.slot_start)) return false;
      seen.add(row.slot_start);
      return true;
    })
    .map((row) => ({
      startAt: row.slot_start,
      label: formatTime(row.slot_start, PUBLIC_TIME_ZONE),
    }));

  return { slots };
}

export async function createPublicBookingAction(
  _previous: PublicBookingState,
  formData: FormData,
): Promise<PublicBookingState> {
  // Campo oculto para robôs: se preenchido, nada é gravado.
  if (readText(formData, "website") !== "") return { error: GENERIC_ERROR };

  const parsed = parsePublicBookingInput({
    serviceId: readText(formData, "service_id"),
    barberId: readText(formData, "barber_id"),
    startAt: readText(formData, "start_at"),
    name: readText(formData, "name"),
    phone: readText(formData, "phone"),
    email: readText(formData, "email"),
    notes: readText(formData, "notes"),
  });
  if (!parsed.ok) return { error: parsed.error };

  const products = parsePublicProductLines(readText(formData, "products"));
  if (!products.ok) return { error: products.error };

  const input = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("public_create_booking", {
    p_service_id: input.serviceId,
    p_barber_id: input.barberId,
    p_start_at: input.startAt,
    p_name: input.name,
    p_phone: input.phone,
    p_email: input.email,
    p_notes: input.notes,
    p_client_ip: await clientIp(),
    p_products: products.lines,
  });
  if (error) return { error: errorMessage(error) };

  const row = data as unknown as BookingRow | null;
  if (!row) return { error: GENERIC_ERROR };

  return {
    confirmation: {
      serviceName: row.service_name,
      barberName: row.barber_name,
      whenLabel: formatDateTime(row.start_at, PUBLIC_TIME_ZONE),
      price: Number(row.price),
      productsTotal: Number(row.products_total ?? 0),
    },
  };
}
