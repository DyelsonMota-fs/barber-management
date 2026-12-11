"use client";

import { useActionState, useState } from "react";
import { createScheduleBlockAction } from "@/lib/availability/actions";
import {
  BLOCK_KINDS,
  BLOCK_KIND_LABELS,
  type FormState,
} from "@/lib/availability/types";
import { FormError } from "@/components/auth/form-field";
import { SubmitButton } from "@/components/auth/submit-button";
import { DatePicker } from "@/components/date-picker";
import { FieldError, INPUT_CLASS } from "./field-error";

type Props = { barberId: string; timeZone: string };

const initialState: FormState = {};

// Combina calendário e horário num valor "AAAA-MM-DDTHH:mm" (formato enviado ao servidor).
function DateTimeField({
  id,
  name,
  defaultValue,
  error,
}: {
  id: string;
  name: string;
  defaultValue: string;
  error?: string;
}) {
  const [date, setDate] = useState(defaultValue.slice(0, 10));
  const [time, setTime] = useState(defaultValue.slice(11, 16));
  return (
    <>
      <div className="grid grid-cols-[1fr_7rem] gap-2">
        <DatePicker
          id={id}
          value={date}
          onChange={setDate}
          aria-label={`Data de ${name === "start_at" ? "início" : "término"}`}
          invalid={!!error}
          block
        />
        <input
          type="time"
          aria-label={`Hora de ${name === "start_at" ? "início" : "término"}`}
          value={time}
          onChange={(event) => setTime(event.target.value)}
          required
          className={INPUT_CLASS}
        />
      </div>
      <input
        type="hidden"
        name={name}
        value={date && time ? `${date}T${time}` : ""}
      />
      <FieldError message={error} />
    </>
  );
}

export function ScheduleBlockForm({ barberId, timeZone }: Props) {
  const [state, formAction] = useActionState(
    createScheduleBlockAction.bind(null, barberId),
    initialState,
  );
  const echo = (key: string) => state.values?.[key] ?? "";

  return (
    <form action={formAction} className="grid gap-4 sm:grid-cols-2">
      <FormError message={state.error} />

      <div className="space-y-1.5">
        <label
          htmlFor="kind"
          className="block text-sm font-medium text-zinc-300"
        >
          Tipo
        </label>
        <select
          id="kind"
          name="kind"
          defaultValue={echo("kind") || BLOCK_KINDS[0]}
          className={INPUT_CLASS}
        >
          {BLOCK_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {BLOCK_KIND_LABELS[kind]}
            </option>
          ))}
        </select>
        <FieldError message={state.fieldErrors?.kind} />
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="reason"
          className="block text-sm font-medium text-zinc-300"
        >
          Motivo (opcional)
        </label>
        <input
          id="reason"
          name="reason"
          maxLength={200}
          defaultValue={echo("reason")}
          className={INPUT_CLASS}
        />
        <FieldError message={state.fieldErrors?.reason} />
      </div>

      <div className="space-y-1.5">
        <span className="block text-sm font-medium text-zinc-300">Início</span>
        <DateTimeField
          id="start_at"
          name="start_at"
          defaultValue={echo("start_at")}
          error={state.fieldErrors?.start_at}
        />
      </div>

      <div className="space-y-1.5">
        <span className="block text-sm font-medium text-zinc-300">Término</span>
        <DateTimeField
          id="end_at"
          name="end_at"
          defaultValue={echo("end_at")}
          error={state.fieldErrors?.end_at}
        />
      </div>

      <p className="text-xs text-zinc-500 sm:col-span-2">
        Os horários são interpretados no fuso da barbearia ({timeZone}).
        Agendamentos confirmados ou pendentes dentro do período serão
        cancelados.
      </p>

      <div className="sm:col-span-2">
        <SubmitButton label="Criar bloqueio" pendingLabel="Criando..." />
      </div>
    </form>
  );
}
