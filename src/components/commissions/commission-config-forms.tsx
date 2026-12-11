"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { SubmitButton } from "@/components/auth/submit-button";
import {
  FormFeedback,
  FIELD_CLASS,
  LABEL_CLASS,
} from "@/components/finance/finance-ui";
import {
  setBarberCommissionAction,
  setDefaultCommissionAction,
} from "@/lib/commissions/actions";
import type { BarberCommissionOption } from "@/lib/commissions/types";
import { INITIAL_FINANCE_STATE } from "@/lib/finance/types";

export function DefaultCommissionForm({ current }: { current: number | null }) {
  const [state, formAction] = useActionState(
    setDefaultCommissionAction,
    INITIAL_FINANCE_STATE,
  );

  return (
    <form action={formAction} className="flex flex-1 flex-col gap-4">
      <label className="block max-w-xs space-y-1.5">
        <span className={LABEL_CLASS}>Percentual padrão (%)</span>
        <input
          name="percentage"
          required
          inputMode="decimal"
          defaultValue={current === null ? "" : String(current)}
          placeholder="Ex.: 40"
          className={FIELD_CLASS}
        />
      </label>
      <FormFeedback state={state} />
      <div className="mt-auto flex flex-wrap items-center gap-3">
        <SubmitButton label="Salvar padrão" pendingLabel="Salvando..." />
      </div>
    </form>
  );
}

export function BarberCommissionForm({
  barbers,
}: {
  barbers: BarberCommissionOption[];
}) {
  const [state, formAction] = useActionState(
    setBarberCommissionAction,
    INITIAL_FINANCE_STATE,
  );
  const [barberId, setBarberId] = useState("");
  const [percentage, setPercentage] = useState("");

  function handleBarberChange(value: string) {
    const barber = barbers.find((item) => item.id === value);
    setBarberId(value);
    setPercentage(
      barber?.commissionPercentage === null || !barber
        ? ""
        : String(barber.commissionPercentage),
    );
  }

  return (
    <form action={formAction} className="flex flex-1 flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1.5">
          <span className={LABEL_CLASS}>Barbeiro</span>
          <select
            name="barberId"
            required
            value={barberId}
            onChange={(event) => handleBarberChange(event.target.value)}
            className={FIELD_CLASS}
          >
            <option value="">Selecione</option>
            {barbers.map((barber) => (
              <option key={barber.id} value={barber.id}>
                {barber.name}
                {barber.active ? "" : " (inativo)"}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1.5">
          <span className={LABEL_CLASS}>Percentual (%)</span>
          <input
            name="percentage"
            inputMode="decimal"
            value={percentage}
            onChange={(event) => setPercentage(event.target.value)}
            placeholder="Vazio usa o padrão"
            className={FIELD_CLASS}
          />
        </label>
      </div>
      <p className="text-xs text-zinc-500">
        Regras por serviço ficam na{" "}
        <Link
          href="/barbeiros"
          className="text-amber-300 underline-offset-4 hover:underline"
        >
          edição de cada barbeiro
        </Link>
        . Alterações valem apenas para atendimentos concluídos depois da
        mudança.
      </p>
      <FormFeedback state={state} />
      <div className="mt-auto flex flex-wrap items-center gap-3">
        <SubmitButton
          label="Salvar percentual do barbeiro"
          pendingLabel="Salvando..."
        />
      </div>
    </form>
  );
}
