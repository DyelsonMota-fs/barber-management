"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/auth/submit-button";
import { FormFeedback, FIELD_CLASS, LABEL_CLASS } from "@/components/finance/finance-ui";
import { refundPaymentAction } from "@/lib/finance/actions";
import { INITIAL_FINANCE_STATE } from "@/lib/finance/types";

export function RefundForm({ paymentId }: { paymentId: string }) {
  const [state, formAction] = useActionState(refundPaymentAction, INITIAL_FINANCE_STATE);

  return (
    <details className="text-right">
      <summary className="cursor-pointer text-xs font-medium text-zinc-400 transition-colors hover:text-red-300">
        Estornar
      </summary>
      <form action={formAction} className="mt-3 space-y-2 text-left">
        <input type="hidden" name="paymentId" value={paymentId} />
        <label className="block space-y-1.5">
          <span className={LABEL_CLASS}>Motivo (obrigatório)</span>
          <input name="reason" required minLength={3} maxLength={300} className={FIELD_CLASS} />
        </label>
        <SubmitButton label="Confirmar estorno" pendingLabel="Estornando..." />
        <FormFeedback state={state} />
      </form>
    </details>
  );
}
