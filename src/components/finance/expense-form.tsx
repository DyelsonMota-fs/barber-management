"use client";

import { useActionState, useEffect, useState } from "react";
import { SubmitButton } from "@/components/auth/submit-button";
import { FormFeedback, FIELD_CLASS, LABEL_CLASS } from "@/components/finance/finance-ui";
import { registerExpenseAction } from "@/lib/finance/actions";
import {
  EXPENSE_CATEGORIES,
  EXPENSE_CATEGORY_LABELS,
  INITIAL_FINANCE_STATE,
  MANUAL_PAYMENT_METHODS,
  PAYMENT_METHOD_LABELS,
} from "@/lib/finance/types";

export function ExpenseForm() {
  const [state, formAction] = useActionState(registerExpenseAction, INITIAL_FINANCE_STATE);
  // A chave só muda após resultado concluído; um reenvio com erro reaproveita a mesma chave.
  const [requestKey, setRequestKey] = useState("");
  const [formKey, setFormKey] = useState(0);

  // requestKey fica fora das dependências de propósito: incluí-la criaria um loop quando state.done é true.
  useEffect(() => {
    if (!requestKey || state.done) setRequestKey(crypto.randomUUID());
    if (state.done) setFormKey((value) => value + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <form key={formKey} action={formAction} className="space-y-5">
      <input type="hidden" name="requestKey" value={requestKey} />

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1.5">
          <span className={LABEL_CLASS}>Categoria</span>
          <select name="category" required defaultValue="rent" className={FIELD_CLASS}>
            {EXPENSE_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {EXPENSE_CATEGORY_LABELS[category]}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1.5">
          <span className={LABEL_CLASS}>Descrição</span>
          <input name="description" required minLength={3} maxLength={200} placeholder="Ex.: Aluguel de dezembro" className={FIELD_CLASS} />
        </label>
        <label className="space-y-1.5">
          <span className={LABEL_CLASS}>Valor (R$)</span>
          <input name="amount" required inputMode="decimal" placeholder="0,00" className={FIELD_CLASS} />
        </label>
        <label className="space-y-1.5">
          <span className={LABEL_CLASS}>Forma de pagamento</span>
          <select name="method" required defaultValue="pix" className={FIELD_CLASS}>
            {MANUAL_PAYMENT_METHODS.map((method) => (
              <option key={method} value={method}>
                {PAYMENT_METHOD_LABELS[method]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-3 sm:justify-end">
        <SubmitButton label="Registrar despesa" pendingLabel="Registrando..." />
      </div>

      <FormFeedback state={state} />
    </form>
  );
}
