"use client";

import { useActionState } from "react";
import { FormError } from "@/components/auth/form-field";
import { SubmitButton } from "@/components/auth/submit-button";
import type { BarberServiceSetting, BarberServicesFormState } from "@/lib/barbers/types";

type Props = {
  action: (state: BarberServicesFormState, formData: FormData) => Promise<BarberServicesFormState>;
  settings: BarberServiceSetting[];
};

const INPUT_CLASS =
  "w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 transition-colors hover:border-zinc-600 focus-visible:border-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40";

export function BarberServicesForm({ action, settings }: Props) {
  const [state, formAction] = useActionState(action, undefined);
  const activeSettings = settings.filter((setting) => setting.serviceActive);
  const values = state?.values;

  return (
    <form action={formAction} noValidate className="space-y-6 rounded-xl border border-zinc-800 bg-zinc-900 p-6">
      <FormError message={state?.error} />

      {activeSettings.length === 0 ? (
        <p className="text-sm text-zinc-500">Nenhum serviço ativo cadastrado. Cadastre serviços para vinculá-los a este barbeiro.</p>
      ) : (
        <>
          <p className="text-sm text-zinc-400">
            Marque os serviços que este barbeiro realiza e informe a comissão sobre cada um. Deixe o percentual em branco para não pagar comissão nesse serviço.
          </p>
          <ul className="divide-y divide-zinc-800 rounded-lg border border-zinc-800">
            {activeSettings.map((setting) => {
              const linkKey = `link_${setting.serviceId}`;
              const commissionKey = `commission_${setting.serviceId}`;
              const linked = values ? values[linkKey] === "on" : setting.linked;
              const commission = values ? (values[commissionKey] ?? "") : setting.commissionPercent;
              const error = state?.fieldErrors?.[commissionKey];

              return (
                <li key={setting.serviceId} className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_10rem] sm:items-center">
                  <label className="flex items-center gap-3 text-sm font-medium text-zinc-100">
                    <input
                      type="checkbox"
                      name={linkKey}
                      defaultChecked={linked}
                      className="h-4 w-4 rounded border-zinc-600 bg-zinc-950 accent-amber-400 focus-visible:ring-2 focus-visible:ring-amber-400"
                    />
                    {setting.name}
                  </label>
                  <div className="space-y-1">
                    <label htmlFor={commissionKey} className="sr-only">Comissão de {setting.name} (%)</label>
                    <div className="flex items-center gap-2">
                      <input
                        id={commissionKey}
                        name={commissionKey}
                        inputMode="decimal"
                        defaultValue={commission}
                        placeholder="0"
                        aria-invalid={!!error}
                        aria-describedby={error ? `${commissionKey}-error` : undefined}
                        className={INPUT_CLASS}
                      />
                      <span aria-hidden="true" className="text-sm text-zinc-500">%</span>
                    </div>
                    {error && <p id={`${commissionKey}-error`} className="text-xs text-red-300">{error}</p>}
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <div className="flex justify-end border-t border-zinc-800 pt-6">
        <div className="sm:w-56">
          <SubmitButton label="Salvar serviços" pendingLabel="Salvando..." />
        </div>
      </div>
    </form>
  );
}
