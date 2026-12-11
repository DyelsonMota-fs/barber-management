"use client";

import { useActionState } from "react";
import { saveShopSettingsAction } from "@/lib/availability/actions";
import {
  WEEKDAY_LABELS,
  type FormState,
  type ShopHour,
} from "@/lib/availability/types";
import { FormError } from "@/components/auth/form-field";
import { SubmitButton } from "@/components/auth/submit-button";
import { FieldError, INPUT_CLASS } from "./field-error";

type Props = { hours: ShopHour[]; slotStep: number };

const initialState: FormState = {};

export function ShopHoursForm({ hours, slotStep }: Props) {
  const [state, formAction] = useActionState(
    saveShopSettingsAction,
    initialState,
  );
  const echo = (key: string, fallback: string) =>
    state.values ? (state.values[key] ?? "") : fallback;

  return (
    <form action={formAction} className="space-y-6">
      <FormError message={state.error} />

      <div className="space-y-3">
        {hours.map((day) => {
          const openKey = `h${day.weekday}_open`;
          const isOpen = state.values
            ? state.values[openKey] === "on"
            : day.isOpen;
          return (
            <div
              key={day.weekday}
              className="grid gap-3 rounded-lg border border-zinc-800 bg-zinc-950/40 p-4 sm:grid-cols-[1fr_1fr_1fr] sm:items-center"
            >
              <label className="flex items-center gap-2 text-sm font-medium text-zinc-200">
                <input
                  type="checkbox"
                  name={openKey}
                  defaultChecked={isOpen}
                  className="h-4 w-4 accent-amber-400"
                />
                {WEEKDAY_LABELS[day.weekday]}
              </label>
              <div className="space-y-1">
                <label
                  htmlFor={`h${day.weekday}_start`}
                  className="text-xs text-zinc-500"
                >
                  Abertura
                </label>
                <input
                  id={`h${day.weekday}_start`}
                  type="time"
                  name={`h${day.weekday}_start`}
                  defaultValue={echo(`h${day.weekday}_start`, day.open)}
                  className={INPUT_CLASS}
                />
                <FieldError
                  message={state.fieldErrors?.[`h${day.weekday}_start`]}
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor={`h${day.weekday}_end`}
                  className="text-xs text-zinc-500"
                >
                  Fechamento
                </label>
                <input
                  id={`h${day.weekday}_end`}
                  type="time"
                  name={`h${day.weekday}_end`}
                  defaultValue={echo(`h${day.weekday}_end`, day.close)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="max-w-xs space-y-1.5">
        <label
          htmlFor="slot_step"
          className="block text-sm font-medium text-zinc-300"
        >
          Intervalo entre horários oferecidos (minutos)
        </label>
        <input
          id="slot_step"
          type="number"
          name="slot_step"
          min={5}
          max={120}
          step={5}
          required
          defaultValue={echo("slot_step", String(slotStep))}
          className={INPUT_CLASS}
        />
        <FieldError message={state.fieldErrors?.slot_step} />
      </div>

      <SubmitButton label="Salvar horários" pendingLabel="Salvando..." />
    </form>
  );
}
