"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { SubmitButton } from "@/components/auth/submit-button";
import {
  FormFeedback,
  FIELD_CLASS,
  LABEL_CLASS,
} from "@/components/finance/finance-ui";
import { formatCurrency, formatDateTime } from "@/lib/client-portal/format";
import { registerPayoutAction } from "@/lib/commissions/actions";
import type { CommissionItem } from "@/lib/commissions/types";
import {
  INITIAL_FINANCE_STATE,
  MANUAL_PAYMENT_METHODS,
  PAYMENT_METHOD_LABELS,
} from "@/lib/finance/types";

type Props = {
  barbers: { id: string; name: string }[];
  pending: CommissionItem[];
  timeZone: string;
};

export function PayoutForm({ barbers, pending, timeZone }: Props) {
  const [state, formAction] = useActionState(
    registerPayoutAction,
    INITIAL_FINANCE_STATE,
  );
  const [barberId, setBarberId] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [formKey, setFormKey] = useState(0);

  const eligible = useMemo(
    () => pending.filter((item) => item.barberId === barberId),
    [pending, barberId],
  );
  const selectedTotal = useMemo(
    () =>
      eligible
        .filter((item) => selected.includes(item.id))
        .reduce((sum, item) => sum + item.commissionAmount, 0),
    [eligible, selected],
  );

  useEffect(() => {
    if (state.done) {
      setBarberId("");
      setSelected([]);
      setFormKey((value) => value + 1);
    }
  }, [state]);

  function toggle(id: string) {
    setSelected((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id],
    );
  }

  return (
    <form key={formKey} action={formAction} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="space-y-1.5">
          <span className={LABEL_CLASS}>Barbeiro</span>
          <select
            name="barberId"
            required
            value={barberId}
            onChange={(event) => {
              setBarberId(event.target.value);
              setSelected([]);
            }}
            className={FIELD_CLASS}
          >
            <option value="">Selecione</option>
            {barbers.map((barber) => (
              <option key={barber.id} value={barber.id}>
                {barber.name}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1.5">
          <span className={LABEL_CLASS}>Forma de pagamento</span>
          <select
            name="method"
            required
            defaultValue="pix"
            className={FIELD_CLASS}
          >
            {MANUAL_PAYMENT_METHODS.map((method) => (
              <option key={method} value={method}>
                {PAYMENT_METHOD_LABELS[method]}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1.5">
          <span className={LABEL_CLASS}>Observações</span>
          <input
            name="notes"
            maxLength={300}
            placeholder="Opcional"
            className={FIELD_CLASS}
          />
        </label>
      </div>

      <fieldset className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <legend className={LABEL_CLASS}>Comissões pendentes</legend>
          {eligible.length > 0 ? (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setSelected(eligible.map((item) => item.id))}
                disabled={selected.length === eligible.length}
                className="min-h-9 rounded-md border border-zinc-700 px-3 text-xs font-medium text-zinc-200 transition hover:border-amber-500/60 hover:text-amber-300 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                Selecionar todas
              </button>
              <button
                type="button"
                onClick={() => setSelected([])}
                disabled={selected.length === 0}
                className="min-h-9 rounded-md border border-zinc-700 px-3 text-xs font-medium text-zinc-200 transition hover:border-amber-500/60 hover:text-amber-300 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                Limpar
              </button>
            </div>
          ) : null}
        </div>
        {!barberId ? (
          <p className="text-sm text-zinc-400">
            Escolha um barbeiro para listar as comissões pendentes.
          </p>
        ) : eligible.length === 0 ? (
          <p className="text-sm text-zinc-400">
            Nenhuma comissão pendente para este barbeiro.
          </p>
        ) : (
          <ul className="max-h-80 divide-y divide-zinc-800 overflow-y-auto rounded-lg border border-zinc-800">
            {eligible.map((item) => (
              <li key={item.id}>
                <label className="flex min-h-11 cursor-pointer items-start gap-3 px-4 py-3 hover:bg-zinc-800/60">
                  <input
                    type="checkbox"
                    name="commissionId"
                    value={item.id}
                    checked={selected.includes(item.id)}
                    onChange={() => toggle(item.id)}
                    className="mt-1 h-4 w-4 accent-amber-500"
                  />
                  <span className="flex-1 text-sm">
                    <span className="text-zinc-100">{item.serviceName}</span>
                    <span className="block text-xs text-zinc-500">
                      {item.clientName} ·{" "}
                      {formatDateTime(
                        item.appointmentStart ?? item.createdAt,
                        timeZone,
                      )}
                    </span>
                  </span>
                  <span className="text-sm font-medium text-amber-300">
                    {formatCurrency(item.commissionAmount)}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </fieldset>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-950/60 px-4 py-3">
        <p className="text-sm text-zinc-300">
          {selected.length} {selected.length === 1 ? "comissão" : "comissões"}{" "}
          selecionada
          {selected.length === 1 ? "" : "s"} ·{" "}
          <span className="font-mono font-semibold text-amber-300">
            {formatCurrency(selectedTotal)}
          </span>
        </p>
        <SubmitButton
          label="Registrar repasse"
          pendingLabel="Registrando..."
          disabled={selected.length === 0}
        />
      </div>

      <FormFeedback state={state} />
    </form>
  );
}
