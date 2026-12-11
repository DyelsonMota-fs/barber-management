"use client";

import { useActionState } from "react";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/password";
import { updatePasswordAction } from "@/lib/auth/actions";
import { FormError, FormField } from "./form-field";
import { SubmitButton } from "./submit-button";

export function UpdatePasswordForm() {
  const [state, formAction] = useActionState(updatePasswordAction, undefined);

  return (
    <form action={formAction} className="space-y-5">
      <FormField
        label="Nova senha"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={MIN_PASSWORD_LENGTH}
        required
      />
      <FormField
        label="Confirme a nova senha"
        name="confirmation"
        type="password"
        autoComplete="new-password"
        minLength={MIN_PASSWORD_LENGTH}
        required
      />
      <FormError message={state?.error} />
      <SubmitButton label="Salvar nova senha" pendingLabel="Salvando..." />
    </form>
  );
}
