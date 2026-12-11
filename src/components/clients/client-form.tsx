"use client";

import Link from "next/link";
import { useActionState } from "react";
import { FormError, FormField } from "@/components/auth/form-field";
import { SubmitButton } from "@/components/auth/submit-button";
import { DatePicker } from "@/components/date-picker";
import type {
  ClientFormField,
  ClientFormState,
  ClientFormValues,
} from "@/lib/clients/types";

type Props = {
  mode: "create" | "edit";
  action: (
    state: ClientFormState,
    formData: FormData,
  ) => Promise<ClientFormState>;
  defaults: ClientFormValues;
  cancelHref: string;
};

const INPUT_CLASS =
  "w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 transition-colors hover:border-zinc-600 focus-visible:border-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40";

function FieldMessage({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="text-xs text-red-300">
      {message}
    </p>
  );
}

export function ClientForm({ mode, action, defaults, cancelHref }: Props) {
  const [state, formAction] = useActionState(action, undefined);
  const values = state?.values ?? defaults;
  const errors: Partial<Record<ClientFormField, string>> =
    state?.fieldErrors ?? {};
  // Data de nascimento não pode estar no futuro; formato AAAA-MM-DD no fuso local.
  const todayKey = new Date().toLocaleDateString("en-CA");

  return (
    <form
      action={formAction}
      noValidate
      className="space-y-6 rounded-xl border border-zinc-800 bg-zinc-900 p-6"
    >
      <FormError message={state?.error} />

      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-1.5 md:col-span-2">
          <FormField
            label="Nome completo"
            name="name"
            defaultValue={values.name}
            required
            maxLength={120}
            autoComplete="off"
            aria-invalid={!!errors.name}
            aria-describedby={errors.name ? "name-error" : undefined}
          />
          <FieldMessage id="name-error" message={errors.name} />
        </div>

        <div className="space-y-1.5">
          <FormField
            label="Telefone"
            name="phone"
            type="tel"
            inputMode="tel"
            defaultValue={values.phone}
            placeholder="(81) 99999-9999"
            required
            autoComplete="off"
            aria-invalid={!!errors.phone}
            aria-describedby={errors.phone ? "phone-error" : "phone-hint"}
          />
          <p id="phone-hint" className="text-xs text-zinc-500">
            Com DDD. Usado para localizar o cliente.
          </p>
          <FieldMessage id="phone-error" message={errors.phone} />
        </div>

        <div className="space-y-1.5">
          <FormField
            label="E-mail"
            name="email"
            type="email"
            inputMode="email"
            defaultValue={values.email}
            autoComplete="off"
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? "email-error" : undefined}
          />
          <FieldMessage id="email-error" message={errors.email} />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="birth_date"
            className="block text-sm font-medium text-zinc-300"
          >
            Data de nascimento
          </label>
          <DatePicker
            id="birth_date"
            name="birth_date"
            defaultValue={values.birthDate}
            maxKey={todayKey}
            invalid={!!errors.birthDate}
            aria-describedby={errors.birthDate ? "birth-date-error" : undefined}
            block
          />
          <FieldMessage id="birth-date-error" message={errors.birthDate} />
        </div>

        <div className="space-y-1.5 md:col-span-2">
          <label
            htmlFor="notes"
            className="block text-sm font-medium text-zinc-300"
          >
            Observações importantes
          </label>
          <textarea
            id="notes"
            name="notes"
            rows={4}
            maxLength={1000}
            defaultValue={values.notes}
            placeholder="Ex.: prefere máquina no degradê, alergia a produto X."
            aria-invalid={!!errors.notes}
            aria-describedby={errors.notes ? "notes-error" : undefined}
            className={INPUT_CLASS}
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
              mode === "create" ? "Cadastrar cliente" : "Salvar alterações"
            }
            pendingLabel="Salvando..."
          />
        </div>
      </div>
    </form>
  );
}
