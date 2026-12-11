"use client";

import { useActionState, useEffect, useState } from "react";
import { SubmitButton } from "@/components/auth/submit-button";
import { FormFeedback, FIELD_CLASS, LABEL_CLASS } from "@/components/finance/finance-ui";
import { closeCashRegisterAction, openCashRegisterAction } from "@/lib/finance/actions";
import { INITIAL_FINANCE_STATE, type OpenCashRegister } from "@/lib/finance/types";
import { formatCurrency } from "@/lib/client-portal/format";

type Props = { register: OpenCashRegister | null; openedAtLabel: string | null };

export function CashRegisterPanel({ register, openedAtLabel }: Props) {
  const [openState, openAction] = useActionState(openCashRegisterAction, INITIAL_FINANCE_STATE);
  const [closeState, closeAction] = useActionState(closeCashRegisterAction, INITIAL_FINANCE_STATE);
  const [formKey, setFormKey] = useState(0);

  useEffect(() => {
    if (openState.done || closeState.done) setFormKey((value) => value + 1);
  }, [openState, closeState]);

  if (!register) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-zinc-400">O caixa está fechado. Abra o caixa para registrar pagamentos em dinheiro.</p>
        <form key={`open-${formKey}`} action={openAction} className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
          <label className="space-y-1.5">
            <span className={LABEL_CLASS}>Saldo inicial (R$)</span>
            <input name="openingAmount" inputMode="decimal" placeholder="0,00" required className={FIELD_CLASS} />
          </label>
          <SubmitButton label="Abrir caixa" pendingLabel="Abrindo..." />
        </form>
        <FormFeedback state={openState} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1">
          <dt className={LABEL_CLASS}>Aberto em</dt>
          <dd className="text-sm text-zinc-100">{openedAtLabel ?? "—"}</dd>
        </div>
        <div className="space-y-1">
          <dt className={LABEL_CLASS}>Saldo inicial</dt>
          <dd className="text-sm text-zinc-100">{formatCurrency(register.openingAmount)}</dd>
        </div>
        <div className="space-y-1">
          <dt className={LABEL_CLASS}>Entradas / saídas</dt>
          <dd className="text-sm text-zinc-100">
            {formatCurrency(register.cashIn)} / {formatCurrency(register.cashOut)}
          </dd>
        </div>
        <div className="space-y-1">
          <dt className={LABEL_CLASS}>Saldo esperado</dt>
          <dd className="text-sm font-semibold text-amber-300">{formatCurrency(register.expectedAmount)}</dd>
        </div>
      </dl>

      <details className="rounded-lg border border-zinc-800 bg-zinc-950/40 p-4">
        <summary className="cursor-pointer text-sm font-medium text-zinc-200 transition-colors hover:text-amber-300">
          Fechar caixa
        </summary>
        <form key={`close-${formKey}`} action={closeAction} className="mt-4 grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <label className="space-y-1.5">
            <span className={LABEL_CLASS}>Saldo contado (R$)</span>
            <input name="closingAmount" inputMode="decimal" placeholder="0,00" required className={FIELD_CLASS} />
          </label>
          <label className="space-y-1.5">
            <span className={LABEL_CLASS}>Observações</span>
            <input name="notes" maxLength={300} className={FIELD_CLASS} />
          </label>
          <SubmitButton label="Fechar caixa" pendingLabel="Fechando..." />
        </form>
      </details>
      <FormFeedback state={closeState} />
      <FormFeedback state={openState} />
    </div>
  );
}
