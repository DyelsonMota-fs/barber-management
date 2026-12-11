"use client";

import { useActionState } from "react";
import { FormError } from "@/components/auth/form-field";
import { SubmitButton } from "@/components/auth/submit-button";
import { FieldError, INPUT_CLASS } from "@/components/availability/field-error";
import type { FormState } from "@/lib/availability/types";
import { saveBusinessProfileAction } from "@/lib/settings/actions";
import type { BusinessProfile } from "@/lib/settings/types";

const BRAZIL_TIME_ZONES = [
  "America/Recife",
  "America/Sao_Paulo",
  "America/Fortaleza",
  "America/Bahia",
  "America/Belem",
  "America/Maceio",
  "America/Araguaina",
  "America/Manaus",
  "America/Cuiaba",
  "America/Campo_Grande",
  "America/Porto_Velho",
  "America/Boa_Vista",
  "America/Rio_Branco",
  "America/Noronha",
];

const initialState: FormState = {};

export function BusinessProfileForm({ profile }: { profile: BusinessProfile }) {
  const [state, formAction] = useActionState(saveBusinessProfileAction, initialState);
  const echo = (key: string, fallback: string) => (state.values ? (state.values[key] ?? "") : fallback);

  const timeZones = BRAZIL_TIME_ZONES.includes(profile.timeZone)
    ? BRAZIL_TIME_ZONES
    : [profile.timeZone, ...BRAZIL_TIME_ZONES];

  return (
    <form action={formAction} className="space-y-6">
      <FormError message={state.error} />

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="name" label="Nome da barbearia" error={state.fieldErrors?.name}>
          <input id="name" name="name" required maxLength={120} defaultValue={echo("name", profile.name)} className={INPUT_CLASS} />
        </Field>
        <Field id="phone" label="Telefone" error={state.fieldErrors?.phone}>
          <input id="phone" name="phone" type="tel" maxLength={30} defaultValue={echo("phone", profile.phone)} className={INPUT_CLASS} />
        </Field>
        <Field id="email" label="E-mail" error={state.fieldErrors?.email}>
          <input id="email" name="email" type="email" maxLength={254} defaultValue={echo("email", profile.email)} className={INPUT_CLASS} />
        </Field>
        <Field id="address" label="Endereço" error={state.fieldErrors?.address}>
          <input id="address" name="address" maxLength={300} defaultValue={echo("address", profile.address)} className={INPUT_CLASS} />
        </Field>
        <Field id="logo_url" label="Logotipo (URL https)" error={state.fieldErrors?.logo_url}>
          <input id="logo_url" name="logo_url" type="url" maxLength={500} placeholder="https://" defaultValue={echo("logo_url", profile.logoUrl)} className={INPUT_CLASS} />
        </Field>
        <Field id="timezone" label="Fuso horário" error={state.fieldErrors?.timezone}>
          <select id="timezone" name="timezone" defaultValue={echo("timezone", profile.timeZone)} className={INPUT_CLASS}>
            {timeZones.map((zone) => (
              <option key={zone} value={zone}>{zone}</option>
            ))}
          </select>
        </Field>
        <div className="space-y-1.5">
          <span className="block text-sm font-medium text-zinc-300">Moeda</span>
          <p className="min-h-11 rounded-lg border border-zinc-800 bg-zinc-950/40 px-3 py-2.5 text-sm text-zinc-400">
            Real brasileiro (BRL)
          </p>
          <input type="hidden" name="currency" value="BRL" />
        </div>
      </div>

      <div className="space-y-5 border-t border-zinc-800 pt-6">
        <Field id="cancellation_policy" label="Política de cancelamento" error={state.fieldErrors?.cancellation_policy}>
          <textarea
            id="cancellation_policy"
            name="cancellation_policy"
            rows={4}
            maxLength={1000}
            defaultValue={echo("cancellation_policy", profile.cancellationPolicy)}
            className={INPUT_CLASS}
          />
        </Field>
        <div className="max-w-xs">
          <Field id="cancellation_min_hours" label="Antecedência mínima para cancelar (horas)" error={state.fieldErrors?.cancellation_min_hours}>
            <input
              id="cancellation_min_hours"
              name="cancellation_min_hours"
              type="number"
              inputMode="numeric"
              min={0}
              max={168}
              step={1}
              defaultValue={echo("cancellation_min_hours", String(profile.cancellationMinHours))}
              className={INPUT_CLASS}
            />
          </Field>
        </div>
      </div>

      <div className="flex justify-end">
        <SubmitButton label="Salvar perfil" pendingLabel="Salvando..." />
      </div>
    </form>
  );
}

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-zinc-300">
        {label}
      </label>
      {children}
      <FieldError message={error} />
    </div>
  );
}
