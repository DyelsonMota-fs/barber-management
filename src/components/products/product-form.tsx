"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { FormError, FormField } from "@/components/auth/form-field";
import { SubmitButton } from "@/components/auth/submit-button";
import type {
  ProductFormField,
  ProductFormState,
  ProductFormValues,
} from "@/lib/products/types";

type Props = {
  mode: "create" | "edit";
  action: (
    state: ProductFormState,
    formData: FormData,
  ) => Promise<ProductFormState>;
  defaults: ProductFormValues;
  cancelHref: string;
  photoUrl?: string | null;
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

export function ProductForm({
  mode,
  action,
  defaults,
  cancelHref,
  photoUrl,
}: Props) {
  const [state, formAction] = useActionState(action, undefined);
  const values = state?.values ?? defaults;
  const errors: Partial<Record<ProductFormField, string>> =
    state?.fieldErrors ?? {};
  const [selectedPreview, setSelectedPreview] = useState<string | null>(null);

  // Libera a URL temporária da prévia quando ela é trocada ou o formulário sai da tela.
  useEffect(() => {
    if (!selectedPreview) return;
    return () => URL.revokeObjectURL(selectedPreview);
  }, [selectedPreview]);

  function handlePhotoChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setSelectedPreview(file ? URL.createObjectURL(file) : null);
  }

  const shownPhoto = selectedPreview ?? photoUrl ?? null;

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
            label="Nome do produto"
            name="name"
            defaultValue={values.name}
            required
            maxLength={120}
            aria-invalid={!!errors.name}
            aria-describedby={errors.name ? "name-error" : undefined}
          />
          <FieldMessage id="name-error" message={errors.name} />
        </div>

        <div className="space-y-1.5">
          <FormField
            label="Preço de venda (R$)"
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
            label="Estoque"
            name="stock_quantity"
            inputMode="numeric"
            defaultValue={values.stockQuantity}
            required
            aria-invalid={!!errors.stockQuantity}
            aria-describedby={
              errors.stockQuantity ? "stock-error" : "stock-hint"
            }
          />
          <p id="stock-hint" className="text-xs text-zinc-500">
            A venda reduz o estoque; cancelamentos e faltas devolvem a
            quantidade.
          </p>
          <FieldMessage id="stock-error" message={errors.stockQuantity} />
        </div>

        <div className="space-y-1.5">
          <FormField
            label="Comissão do produto (%)"
            name="commission_percentage"
            inputMode="decimal"
            defaultValue={values.commissionPercentage}
            placeholder="Padrão da barbearia"
            aria-invalid={!!errors.commissionPercentage}
            aria-describedby={
              errors.commissionPercentage
                ? "commission-error"
                : "commission-hint"
            }
          />
          <p id="commission-hint" className="text-xs text-zinc-500">
            Deixe vazio para usar o percentual padrão da barbearia.
          </p>
          <FieldMessage
            id="commission-error"
            message={errors.commissionPercentage}
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="active"
            className="block text-sm font-medium text-zinc-300"
          >
            Status
          </label>
          <select
            id="active"
            name="active"
            defaultValue={values.active ? "true" : "false"}
            className={INPUT_CLASS}
          >
            <option value="true">Ativo</option>
            <option value="false">Inativo</option>
          </select>
          <p className="text-xs text-zinc-500">
            Produtos inativos não podem ser vinculados a atendimentos.
          </p>
        </div>

        <div className="space-y-3 md:col-span-2">
          <div className="flex items-center gap-4">
            {shownPhoto ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={shownPhoto}
                alt="Prévia da foto do produto"
                className="h-20 w-28 shrink-0 rounded-lg border border-zinc-800 object-cover"
              />
            ) : (
              <span className="flex h-20 w-28 shrink-0 items-center justify-center rounded-lg border border-dashed border-zinc-700 text-xs text-zinc-500">
                Sem foto
              </span>
            )}
            <div className="space-y-1.5">
              <label
                htmlFor="photo"
                className="block text-sm font-medium text-zinc-300"
              >
                Foto
              </label>
              <input
                id="photo"
                name="photo"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoChange}
                aria-invalid={!!errors.photo}
                aria-describedby={errors.photo ? "photo-error" : "photo-hint"}
                className="block text-sm text-zinc-400 file:mr-4 file:rounded-lg file:border-0 file:bg-zinc-800 file:px-3 file:py-2 file:text-sm file:font-medium file:text-zinc-100 hover:file:bg-zinc-700"
              />
              <p id="photo-hint" className="text-xs text-zinc-500">
                Opcional. JPG, PNG ou WebP, até 2 MB. Aparece no card para os
                clientes.
              </p>
              <FieldMessage id="photo-error" message={errors.photo} />
            </div>
          </div>
        </div>
      </div>

      <p className="rounded-lg border border-zinc-800 bg-zinc-950/60 px-3 py-2.5 text-sm text-zinc-400">
        Alterar preço ou comissão não modifica atendimentos anteriores: cada
        vínculo guarda o valor praticado no momento.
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
            label={mode === "create" ? "Criar produto" : "Salvar alterações"}
            pendingLabel="Salvando..."
          />
        </div>
      </div>
    </form>
  );
}
