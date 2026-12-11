"use client";

import { useActionState, useEffect, useState } from "react";
import { SubmitButton } from "@/components/auth/submit-button";
import { FormFeedback, FIELD_CLASS, LABEL_CLASS } from "@/components/finance/finance-ui";
import { registerPaymentAction } from "@/lib/finance/actions";
import {
  INITIAL_FINANCE_STATE,
  MANUAL_PAYMENT_METHODS,
  MAX_PAYMENT_LINES,
  PAYMENT_METHOD_LABELS,
  type PayableAppointment,
} from "@/lib/finance/types";
import { formatCurrency, formatDateTime } from "@/lib/client-portal/format";

type Props = { payable: PayableAppointment[]; timeZone: string };

export function PaymentForm({ payable, timeZone }: Props) {
  const [state, formAction] = useActionState(registerPaymentAction, INITIAL_FINANCE_STATE);
  // A chave muda somente após resultado; um reenvio com erro reaproveita a mesma chave.
  const [requestKey, setRequestKey] = useState("");
  const [formKey, setFormKey] = useState(0);
  const [selectedId, setSelectedId] = useState("");
  const [lineCount, setLineCount] = useState(1);

  useEffect(() => {
    setRequestKey(crypto.randomUUID());
    if (state.done) {
      setFormKey((value) => value + 1);
      setSelectedId("");
      setLineCount(1);
    }
  }, [state]);

  const selected = payable.find((item) => item.id === selectedId);

  if (payable.length === 0) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-zinc-400">Nenhum atendimento com saldo a receber.</p>
        <FormFeedback state={state} />
      </div>
    );
  }

  return (
    <form key={formKey} action={formAction} className="space-y-5">
      <input type="hidden" name="requestKey" value={requestKey} />

      <label className="block space-y-1.5">
        <span className={LABEL_CLASS}>Atendimento</span>
        <select
          name="appointmentId"
          required
          value={selectedId}
          onChange={(event) => setSelectedId(event.target.value)}
          className={FIELD_CLASS}
        >
          <option value="">Selecione</option>
          {payable.map((item) => (
            <option key={item.id} value={item.id}>
              {item.clientName} · {item.serviceName} · {formatDateTime(item.startAt, timeZone)} · saldo{" "}
              {formatCurrency(item.balanceDue)}
            </option>
          ))}
        </select>
      </label>

      {selected ? (
        <p className="text-sm text-zinc-400">
          Valor {formatCurrency(selected.price)} · já pago {formatCurrency(selected.paid)} ·{" "}
          <span className="text-amber-300">saldo {formatCurrency(selected.balanceDue)}</span>
        </p>
      ) : null}

      {Array.from({ length: lineCount }, (_, index) => {
        const number = index + 1;
        return (
          <fieldset key={number} className="grid gap-4 sm:grid-cols-[1fr_1fr]">
            <legend className="sr-only">Forma de pagamento {number}</legend>
            <label className="space-y-1.5">
              <span className={LABEL_CLASS}>Forma {number}</span>
              <select name={`method${number}`} required={number === 1} defaultValue="pix" className={FIELD_CLASS}>
                {MANUAL_PAYMENT_METHODS.map((method) => (
                  <option key={method} value={method}>
                    {PAYMENT_METHOD_LABELS[method]}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1.5">
              <span className={LABEL_CLASS}>Valor (R$)</span>
              <input
                name={`amount${number}`}
                inputMode="decimal"
                placeholder="0,00"
                required={number === 1}
                className={FIELD_CLASS}
              />
            </label>
          </fieldset>
        );
      })}

      <div className="flex flex-wrap items-center gap-3">
        {lineCount < MAX_PAYMENT_LINES ? (
          <button
            type="button"
            onClick={() => setLineCount(MAX_PAYMENT_LINES)}
            className="rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-200 transition-colors hover:border-amber-400/60 hover:text-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40"
          >
            Dividir em outra forma
          </button>
        ) : null}
        <div className="sm:ml-auto">
          <SubmitButton label="Registrar pagamento" pendingLabel="Registrando..." />
        </div>
      </div>

      <FormFeedback state={state} />
    </form>
  );
}
