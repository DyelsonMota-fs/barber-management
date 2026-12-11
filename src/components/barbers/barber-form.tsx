"use client";

import Link from "next/link";
import { useActionState } from "react";
import { FormError, FormField } from "@/components/auth/form-field";
import { SubmitButton } from "@/components/auth/submit-button";
import { BarberAvatar } from "@/components/barbers/barber-avatar";
import type { BarberFormField, BarberFormState, BarberFormValues, LinkableProfile } from "@/lib/barbers/types";

type Props = {
  mode: "create" | "edit";
  action: (state: BarberFormState, formData: FormData) => Promise<BarberFormState>;
  defaults: BarberFormValues;
  profiles: LinkableProfile[];
  photoUrl: string | null;
  cancelHref: string;
};

const INPUT_CLASS =
  "w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 transition-colors hover:border-zinc-600 focus-visible:border-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40";

function FieldMessage({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return <p id={id} className="text-xs text-red-300">{message}</p>;
}

export function BarberForm({ mode, action, defaults, profiles, photoUrl, cancelHref }: Props) {
  const [state, formAction] = useActionState(action, undefined);
  const values = state?.values ?? defaults;
  const errors: Partial<Record<BarberFormField, string>> = state?.fieldErrors ?? {};

  return (
    <form action={formAction} noValidate encType="multipart/form-data" className="space-y-6 rounded-xl border border-zinc-800 bg-zinc-900 p-6">
      <FormError message={state?.error} />

      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-1.5">
          <FormField
            label="Nome"
            name="display_name"
            defaultValue={values.displayName}
            required
            maxLength={100}
            aria-invalid={!!errors.displayName}
            aria-describedby={errors.displayName ? "display-name-error" : undefined}
          />
          <FieldMessage id="display-name-error" message={errors.displayName} />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="active" className="block text-sm font-medium text-zinc-300">Status</label>
          <select id="active" name="active" defaultValue={values.active ? "true" : "false"} className={INPUT_CLASS}>
            <option value="true">Ativo</option>
            <option value="false">Inativo</option>
          </select>
          <p className="text-xs text-zinc-500">Barbeiros inativos não recebem novos agendamentos.</p>
        </div>

        <div className="space-y-1.5">
          <FormField
            label="Telefone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            defaultValue={values.phone}
            placeholder="(11) 90000-0000"
            aria-invalid={!!errors.phone}
            aria-describedby={errors.phone ? "phone-error" : "phone-hint"}
          />
          <p id="phone-hint" className="text-xs text-zinc-500">Com DDD. Usado para localizar o barbeiro.</p>
          <FieldMessage id="phone-error" message={errors.phone} />
        </div>

        <div className="space-y-1.5">
          <FormField
            label="E-mail"
            name="email"
            type="email"
            autoComplete="email"
            defaultValue={values.email}
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? "email-error" : undefined}
          />
          <FieldMessage id="email-error" message={errors.email} />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="profile_id" className="block text-sm font-medium text-zinc-300">Usuário vinculado</label>
          <select
            id="profile_id"
            name="profile_id"
            defaultValue={values.profileId}
            aria-invalid={!!errors.profileId}
            aria-describedby={errors.profileId ? "profile-error" : "profile-hint"}
            className={INPUT_CLASS}
          >
            <option value="">Nenhum</option>
            {profiles.map((profile) => (
              <option key={profile.id} value={profile.id}>
                {profile.full_name}{profile.email ? ` (${profile.email})` : ""}
              </option>
            ))}
          </select>
          <p id="profile-hint" className="text-xs text-zinc-500">
            Apenas perfis com papel de barbeiro aparecem. Vincule quando ele também acessar o sistema.
          </p>
          <FieldMessage id="profile-error" message={errors.profileId} />
        </div>

        <div className="space-y-1.5 md:col-span-2">
          <label htmlFor="bio" className="block text-sm font-medium text-zinc-300">Descrição profissional</label>
          <textarea
            id="bio"
            name="bio"
            rows={4}
            maxLength={500}
            defaultValue={values.bio}
            aria-invalid={!!errors.bio}
            aria-describedby={errors.bio ? "bio-error" : undefined}
            className={INPUT_CLASS}
          />
          <FieldMessage id="bio-error" message={errors.bio} />
        </div>

        <div className="space-y-3 md:col-span-2">
          <div className="flex items-center gap-4">
            <BarberAvatar name={values.displayName || "Barbeiro"} photoUrl={photoUrl} size="lg" />
            <div className="space-y-1.5">
              <label htmlFor="photo" className="block text-sm font-medium text-zinc-300">Foto</label>
              <input
                id="photo"
                name="photo"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                aria-invalid={!!errors.photo}
                aria-describedby={errors.photo ? "photo-error" : "photo-hint"}
                className="block text-sm text-zinc-400 file:mr-4 file:rounded-lg file:border-0 file:bg-zinc-800 file:px-3 file:py-2 file:text-sm file:font-medium file:text-zinc-100 hover:file:bg-zinc-700"
              />
              <p id="photo-hint" className="text-xs text-zinc-500">JPG, PNG ou WebP, até 2 MB.</p>
              <FieldMessage id="photo-error" message={errors.photo} />
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col-reverse gap-3 border-t border-zinc-800 pt-6 sm:flex-row sm:justify-end">
        <Link
          href={cancelHref}
          className="inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-medium text-zinc-300 transition-colors hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40"
        >
          Cancelar
        </Link>
        <div className="sm:w-56">
          <SubmitButton
            label={mode === "create" ? "Cadastrar barbeiro" : "Salvar alterações"}
            pendingLabel="Salvando..."
          />
        </div>
      </div>
    </form>
  );
}
