"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { FormError, FormField } from "@/components/auth/form-field";
import { SubmitButton } from "@/components/auth/submit-button";
import { ROLE_LABELS, STAFF_ROLES } from "@/lib/auth/permissions";
import type { AppRole } from "@/types/database";
import type { BarberOption, UserFormField, UserFormState, UserFormValues } from "@/lib/users/types";

type Props = {
  mode: "create" | "edit";
  action: (state: UserFormState, formData: FormData) => Promise<UserFormState>;
  defaults: UserFormValues;
  barbers: BarberOption[];
  // Quando o administrador edita o próprio cadastro, perfil e status ficam travados na interface;
  // o banco também bloqueia essas alterações.
  selfEdit?: boolean;
  cancelHref: string;
};

const INPUT_CLASS =
  "w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-100 transition-colors hover:border-zinc-600 focus-visible:border-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40 disabled:cursor-not-allowed disabled:opacity-60";

function FieldMessage({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return <p id={id} className="text-xs text-red-300">{message}</p>;
}

export function UserForm({ mode, action, defaults, barbers, selfEdit = false, cancelHref }: Props) {
  const [state, formAction] = useActionState(action, undefined);
  const values = state?.values ?? defaults;
  const errors: Partial<Record<UserFormField, string>> = state?.fieldErrors ?? {};
  const [role, setRole] = useState<AppRole>(values.role);
  const isCreate = mode === "create";

  return (
    <form action={formAction} noValidate className="space-y-6 rounded-xl border border-zinc-800 bg-zinc-900 p-6">
      <FormError message={state?.error} />

      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-1.5">
          <FormField
            label="Nome completo"
            name="full_name"
            defaultValue={values.fullName}
            autoComplete="name"
            required
            aria-invalid={!!errors.fullName}
            aria-describedby={errors.fullName ? "full_name-error" : undefined}
          />
          <FieldMessage id="full_name-error" message={errors.fullName} />
        </div>

        {isCreate ? (
          <div className="space-y-1.5">
            <FormField
              label="E-mail"
              name="email"
              type="email"
              defaultValue={values.email}
              autoComplete="email"
              required
              aria-invalid={!!errors.email}
              aria-describedby={errors.email ? "email-error" : undefined}
            />
            <FieldMessage id="email-error" message={errors.email} />
          </div>
        ) : (
          <div className="space-y-1.5">
            <p className="text-sm font-medium text-zinc-300">E-mail</p>
            <p className="rounded-lg border border-zinc-800 bg-zinc-950/60 px-3 py-2.5 text-sm text-zinc-400">
              {defaults.email || "Não cadastrado"}
            </p>
            <p className="text-xs text-zinc-500">O e-mail de acesso não pode ser alterado por esta tela.</p>
          </div>
        )}

        <div className="space-y-1.5">
          <label htmlFor="role" className="block text-sm font-medium text-zinc-300">Perfil de acesso</label>
          <select
            id="role"
            name={selfEdit ? undefined : "role"}
            value={role}
            onChange={(event) => setRole(event.target.value as AppRole)}
            disabled={selfEdit}
            aria-invalid={!!errors.role}
            aria-describedby={errors.role ? "role-error" : undefined}
            className={INPUT_CLASS}
          >
            {[...STAFF_ROLES, ...(isCreate || defaults.role === "client" ? (["client"] as const) : [])].map((value) => (
              <option key={value} value={value}>{ROLE_LABELS[value]}</option>
            ))}
          </select>
          {selfEdit && <input type="hidden" name="role" value={defaults.role} />}
          <FieldMessage id="role-error" message={errors.role} />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="active" className="block text-sm font-medium text-zinc-300">Status</label>
          <select
            id="active"
            name={selfEdit ? undefined : "active"}
            defaultValue={values.active ? "true" : "false"}
            disabled={selfEdit}
            aria-invalid={!!errors.active}
            aria-describedby={errors.active ? "active-error" : undefined}
            className={INPUT_CLASS}
          >
            <option value="true">Ativo</option>
            <option value="false">Inativo</option>
          </select>
          {selfEdit && <input type="hidden" name="active" value={defaults.active ? "true" : "false"} />}
          <FieldMessage id="active-error" message={errors.active} />
        </div>

        {isCreate && role === "client" && (
          <div className="space-y-1.5">
            <FormField
              label="Telefone (com DDD)"
              name="phone"
              type="tel"
              defaultValue={values.phone}
              autoComplete="tel"
              inputMode="tel"
              required
              aria-invalid={!!errors.phone}
              aria-describedby={errors.phone ? "phone-error" : undefined}
            />
            <FieldMessage id="phone-error" message={errors.phone} />
          </div>
        )}

        {role === "barber" && (
          <div className="space-y-1.5 md:col-span-2">
            <label htmlFor="barber_id" className="block text-sm font-medium text-zinc-300">Barbeiro vinculado</label>
            <select
              id="barber_id"
              name="barber_id"
              defaultValue={values.barberId}
              aria-invalid={!!errors.barberId}
              aria-describedby={errors.barberId ? "barber_id-error" : "barber_id-hint"}
              className={INPUT_CLASS}
            >
              <option value="">Criar novo barbeiro com o nome informado</option>
              {barbers.map((barber) => (
                <option key={barber.id} value={barber.id}>{barber.display_name}</option>
              ))}
            </select>
            <p id="barber_id-hint" className="text-xs text-zinc-500">
              Somente barbeiros ativos e sem vínculo com outro usuário são exibidos.
            </p>
            <FieldMessage id="barber_id-error" message={errors.barberId} />
          </div>
        )}
      </div>

      {isCreate && (
        <p className="rounded-lg border border-zinc-800 bg-zinc-950/60 px-3 py-2.5 text-sm text-zinc-400">
          Ao salvar, o usuário recebe um e-mail de convite com o link para definir a própria senha. Clientes podem entrar pelo mesmo e-mail depois de definir a senha.
        </p>
      )}

      <div className="flex flex-col-reverse gap-3 border-t border-zinc-800 pt-6 sm:flex-row sm:justify-end">
        <Link
          href={cancelHref}
          className="inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-medium text-zinc-300 transition-colors hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40"
        >
          Cancelar
        </Link>
        <div className="sm:w-56">
          <SubmitButton
            label={isCreate ? "Enviar convite" : "Salvar alterações"}
            pendingLabel={isCreate ? "Enviando convite..." : "Salvando..."}
          />
        </div>
      </div>
    </form>
  );
}
