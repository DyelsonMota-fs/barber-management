"use client";

import Link from "next/link";
import { useActionState } from "react";
import { FormError, FormField } from "@/components/auth/form-field";
import { SubmitButton } from "@/components/auth/submit-button";
import type { ServiceFormField, ServiceFormState, ServiceFormValues } from "@/lib/services/types";

type Props = {
  mode: "create" | "edit";
  action: (state: ServiceFormState, formData: FormData) => Promise<ServiceFormState>;
  defaults: ServiceFormValues;
  categories: string[];
  cancelHref: string;
};

const INPUT_CLASS =
  "w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 transition-colors hover:border-zinc-600 focus-visible:border-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40";

function FieldMessage({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return <p id={id} className="text-xs text-red-300">{message}</p>;
}

export function ServiceForm({ mode, action, defaults, categories, cancelHref }: Props) {
  const [state, formAction] = useActionState(action, undefined);
  const values = state?.values ?? defaults;
  const errors: Partial<Record<ServiceFormField, string>> = state?.fieldErrors ?? {};

  return (
    <form action={formAction} noValidate className="space-y-6 rounded-xl border border-zinc-800 bg-zinc-900 p-6">
      <FormError message={state?.error} />

      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-1.5 md:col-span-2">
          <FormField
            label="Nome do serviço"
            name="name"
            defaultValue={values.name}
            required
            maxLength={100}
            aria-invalid={!!errors.name}
            aria-describedby={errors.name ? "name-error" : undefined}
          />
          <FieldMessage id="name-error" message={errors.name} />
        </div>

        <div className="space-y-1.5">
          <FormField
            label="Categoria"
            name="category"
            defaultValue={values.category}
            list="service-categories"
            required
            maxLength={60}
            aria-invalid={!!errors.category}
            aria-describedby={errors.category ? "category-error" : "category-hint"}
          />
          <datalist id="service-categories">
            {categories.map((category) => (
              <option key={category} value={category} />
            ))}
          </datalist>
          <p id="category-hint" className="text-xs text-zinc-500">Escolha uma categoria existente ou digite uma nova.</p>
          <FieldMessage id="category-error" message={errors.category} />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="active" className="block text-sm font-medium text-zinc-300">Status</label>
          <select id="active" name="active" defaultValue={values.active ? "true" : "false"} className={INPUT_CLASS}>
            <option value="true">Ativo</option>
            <option value="false">Inativo</option>
          </select>
          <p className="text-xs text-zinc-500">Serviços inativos não recebem novos agendamentos.</p>
        </div>

        <div className="space-y-1.5">
          <FormField
            label="Preço (R$)"
            name="price"
            inputMode="decimal"
            defaultValue={values.price}
            placeholder="0,00"
            required
            aria-invalid={!!errors.price}
            aria-describedby={errors.price ? "price-error" : undefined}
          />
          <FieldMessage id="price-error" message={errors.price} />
        </div>

        <div className="space-y-1.5">
          <FormField
            label="Duração (minutos)"
            name="duration_minutes"
            inputMode="numeric"
            defaultValue={values.durationMinutes}
            required
            aria-invalid={!!errors.durationMinutes}
            aria-describedby={errors.durationMinutes ? "duration-error" : undefined}
          />
          <FieldMessage id="duration-error" message={errors.durationMinutes} />
        </div>

        <div className="space-y-1.5 md:col-span-2">
          <label htmlFor="description" className="block text-sm font-medium text-zinc-300">Descrição</label>
          <textarea
            id="description"
            name="description"
            rows={4}
            maxLength={500}
            defaultValue={values.description}
            aria-invalid={!!errors.description}
            aria-describedby={errors.description ? "description-error" : undefined}
            className={INPUT_CLASS}
          />
          <FieldMessage id="description-error" message={errors.description} />
        </div>
      </div>

      <p className="rounded-lg border border-zinc-800 bg-zinc-950/60 px-3 py-2.5 text-sm text-zinc-400">
        Alterar o preço não modifica atendimentos anteriores: cada agendamento guarda o valor praticado no momento da marcação.
      </p>

      <div className="flex flex-col-reverse gap-3 border-t border-zinc-800 pt-6 sm:flex-row sm:justify-end">
        <Link
          href={cancelHref}
          className="inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-medium text-zinc-300 transition-colors hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40"
        >
          Cancelar
        </Link>
        <div className="sm:w-56">
          <SubmitButton
            label={mode === "create" ? "Criar serviço" : "Salvar alterações"}
            pendingLabel="Salvando..."
          />
        </div>
      </div>
    </form>
  );
}
