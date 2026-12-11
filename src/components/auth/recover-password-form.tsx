"use client";

import { useActionState } from "react";
import { requestPasswordResetAction } from "@/lib/auth/actions";
import { FormError, FormField } from "./form-field";
import { SubmitButton } from "./submit-button";

export function RecoverPasswordForm() {
  const [state, formAction] = useActionState(requestPasswordResetAction, undefined);

  return (
    <form action={formAction} className="space-y-5">
      <FormField label="E-mail" name="email" type="email" autoComplete="email" required />
      <FormError message={state?.error} />
      <SubmitButton label="Enviar link de recuperação" pendingLabel="Enviando..." />
    </form>
  );
}
