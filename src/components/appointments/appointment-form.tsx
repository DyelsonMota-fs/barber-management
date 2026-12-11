"use client";

import Link from "next/link";
import { useActionState } from "react";
import { FormError, FormField } from "@/components/auth/form-field";
import { SubmitButton } from "@/components/auth/submit-button";
import { DatePicker } from "@/components/date-picker";
import {
  MAX_APPOINTMENT_NOTES_LENGTH,
  type AppointmentFieldName,
  type AppointmentFormOptions,
  type AppointmentFormState,
} from "@/lib/appointments/types";
import { formatCurrency } from "@/lib/client-portal/format";

type Props = {
  mode: "create" | "edit";
  action: (
    state: AppointmentFormState,
    formData: FormData,
  ) => Promise<AppointmentFormState>;
  options: AppointmentFormOptions;
  defaults: Partial<Record<AppointmentFieldName, string>>;
  cancelHref: string;
};

const CONTROL_CLASS =
  "w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 transition-colors hover:border-zinc-600 focus-visible:border-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40";

function FieldMessage({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="text-xs text-red-300">
      {message}
    </p>
  );
}

export function AppointmentForm({
  mode,
  action,
  options,
  defaults,
  cancelHref,
}: Props) {
  const [state, formAction] = useActionState(action, undefined);
  const values = state?.values ?? defaults;
  const errors: Partial<Record<AppointmentFieldName, string>> =
    state?.fieldErrors ?? {};
  const service = options.services.find(
    (item) => item.id === values.service_id,
  );

  return (
    <form
      action={formAction}
      noValidate
      className="space-y-6 rounded-xl border border-zinc-800 bg-zinc-900 p-6"
    >
      <FormError message={state?.error} />

      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-1.5 md:col-span-2">
          <label
            htmlFor="client_id"
            className="block text-sm font-medium text-zinc-300"
          >
            Cliente
          </label>
          <select
            id="client_id"
            name="client_id"
            defaultValue={values.client_id ?? ""}
            required
            aria-invalid={!!errors.client_id}
            aria-describedby={errors.client_id ? "client-error" : undefined}
            className={CONTROL_CLASS}
          >
            <option value="">Selecione o cliente</option>
            {options.clients.map((client) => (
              <option key={client.id} value={client.id}>
                {client.name}
                {client.phone ? ` · ${client.phone}` : ""}
              </option>
            ))}
          </select>
          <FieldMessage id="client-error" message={errors.client_id} />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="barber_id"
            className="block text-sm font-medium text-zinc-300"
          >
            Barbeiro
          </label>
          <select
            id="barber_id"
            name="barber_id"
            defaultValue={values.barber_id ?? ""}
            required
            aria-invalid={!!errors.barber_id}
            aria-describedby={errors.barber_id ? "barber-error" : undefined}
            className={CONTROL_CLASS}
          >
            <option value="">Selecione o barbeiro</option>
            {options.barbers.map((barber) => (
              <option key={barber.id} value={barber.id}>
                {barber.name}
              </option>
            ))}
          </select>
          <FieldMessage id="barber-error" message={errors.barber_id} />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="service_id"
            className="block text-sm font-medium text-zinc-300"
          >
            Serviço
          </label>
          <select
            id="service_id"
            name="service_id"
            defaultValue={values.service_id ?? ""}
            required
            aria-invalid={!!errors.service_id}
            aria-describedby={
              errors.service_id ? "service-error" : "service-hint"
            }
            className={CONTROL_CLASS}
          >
            <option value="">Selecione o serviço</option>
            {options.services.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          <p id="service-hint" className="text-xs text-zinc-500">
            {service
              ? `${formatCurrency(service.price)} · ${service.durationMinutes} min. O preço é registrado no agendamento.`
              : "A duração do serviço define o tempo reservado."}
          </p>
          <FieldMessage id="service-error" message={errors.service_id} />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="date"
            className="block text-sm font-medium text-zinc-300"
          >
            Data
          </label>
          <DatePicker
            id="date"
            name="date"
            defaultValue={values.date}
            invalid={!!errors.date}
            aria-describedby={errors.date ? "date-error" : undefined}
            block
          />
          <FieldMessage id="date-error" message={errors.date} />
        </div>

        <div className="space-y-1.5">
          <FormField
            label="Horário"
            name="time"
            type="time"
            defaultValue={values.time}
            required
            step={300}
            aria-invalid={!!errors.time}
            aria-describedby={errors.time ? "time-error" : undefined}
          />
          <FieldMessage id="time-error" message={errors.time} />
        </div>

        <div className="space-y-1.5 md:col-span-2">
          <label
            htmlFor="notes"
            className="block text-sm font-medium text-zinc-300"
          >
            Observações
          </label>
          <textarea
            id="notes"
            name="notes"
            rows={3}
            maxLength={MAX_APPOINTMENT_NOTES_LENGTH}
            defaultValue={values.notes}
            aria-invalid={!!errors.notes}
            aria-describedby={errors.notes ? "notes-error" : undefined}
            className={CONTROL_CLASS}
          />
          <FieldMessage id="notes-error" message={errors.notes} />
        </div>
      </div>

      <div className="flex flex-col-reverse gap-3 border-t border-zinc-800 pt-6 sm:flex-row sm:justify-end">
        <Link
          href={cancelHref}
          className="inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-medium text-zinc-300 transition-colors hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40"
        >
          Cancelar
        </Link>
        <div className="sm:w-56">
          <SubmitButton
            label={
              mode === "create" ? "Criar agendamento" : "Salvar alterações"
            }
            pendingLabel="Salvando..."
          />
        </div>
      </div>
    </form>
  );
}
