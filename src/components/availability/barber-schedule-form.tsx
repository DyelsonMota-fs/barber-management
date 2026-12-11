"use client";

import { useActionState } from "react";
import { saveBarberScheduleAction } from "@/lib/availability/actions";
import { WEEKDAY_LABELS, type BarberDaySchedule, type FormState } from "@/lib/availability/types";
import { FormError } from "@/components/auth/form-field";
import { SubmitButton } from "@/components/auth/submit-button";
import { FieldError, INPUT_CLASS } from "./field-error";

type Props = { barberId: string; days: BarberDaySchedule[] };

const initialState: FormState = {};

export function BarberScheduleForm({ barberId, days }: Props) {
  const [state, formAction] = useActionState(saveBarberScheduleAction.bind(null, barberId), initialState);
  const echo = (key: string, fallback: string) => (state.values ? (state.values[key] ?? "") : fallback);

  return (
    <form action={formAction} className="space-y-4">
      <FormError message={state.error} />

      {days.map((day) => {
        const prefix = `d${day.weekday}`;
        const active = state.values ? state.values[`${prefix}_active`] === "on" : day.active;
        const [firstBreak, secondBreak] = day.breaks;
        return (
          <fieldset key={day.weekday} className="space-y-3 rounded-lg border border-zinc-800 bg-zinc-950/40 p-4">
            <legend className="sr-only">{WEEKDAY_LABELS[day.weekday]}</legend>
            <label className="flex items-center gap-2 text-sm font-medium text-zinc-200">
              <input type="checkbox" name={`${prefix}_active`} defaultChecked={active} className="h-4 w-4 accent-amber-400" />
              {WEEKDAY_LABELS[day.weekday]}
            </label>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <TimeInput id={`${prefix}_start`} label="Início do expediente" value={echo(`${prefix}_start`, day.start)} error={state.fieldErrors?.[`${prefix}_start`]} />
              <TimeInput id={`${prefix}_end`} label="Término do expediente" value={echo(`${prefix}_end`, day.end)} />
              <div aria-hidden className="hidden lg:block" />
              <TimeInput id={`${prefix}_b1_start`} label="Intervalo 1 · início" value={echo(`${prefix}_b1_start`, firstBreak?.start ?? "")} error={state.fieldErrors?.[`${prefix}_b1_start`]} />
              <TimeInput id={`${prefix}_b1_end`} label="Intervalo 1 · término" value={echo(`${prefix}_b1_end`, firstBreak?.end ?? "")} />
              <div aria-hidden className="hidden lg:block" />
              <TimeInput id={`${prefix}_b2_start`} label="Intervalo 2 · início" value={echo(`${prefix}_b2_start`, secondBreak?.start ?? "")} error={state.fieldErrors?.[`${prefix}_b2_start`]} />
              <TimeInput id={`${prefix}_b2_end`} label="Intervalo 2 · término" value={echo(`${prefix}_b2_end`, secondBreak?.end ?? "")} />
            </div>
          </fieldset>
        );
      })}

      <SubmitButton label="Salvar disponibilidade" pendingLabel="Salvando..." />
    </form>
  );
}

function TimeInput({ id, label, value, error }: { id: string; label: string; value: string; error?: string }) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="text-xs text-zinc-500">{label}</label>
      <input id={id} type="time" name={id} defaultValue={value} className={INPUT_CLASS} />
      <FieldError message={error} />
    </div>
  );
}
