"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signUpAction } from "@/lib/auth/actions";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/password";
import { FormError, FormField } from "./form-field";
import { SubmitButton } from "./submit-button";

export function SignUpForm() {
  const [state, formAction] = useActionState(signUpAction, undefined);

  return (
    <form action={formAction} className="space-y-5">
      <FormField label="Nome completo" name="full_name" autoComplete="name" required minLength={2} maxLength={120} placeholder="Seu nome completo" />
      <FormField label="E-mail" name="email" type="email" autoComplete="email" required placeholder="voce@exemplo.com" />
      <FormField label="Telefone com DDD" name="phone" type="tel" autoComplete="tel" required placeholder="(81) 99999-9999" />
      <FormField
        label="Senha"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        minLength={MIN_PASSWORD_LENGTH}
        placeholder={`Mínimo de ${MIN_PASSWORD_LENGTH} caracteres`}
      />
      <FormField label="Confirme a senha" name="confirmation" type="password" autoComplete="new-password" required minLength={MIN_PASSWORD_LENGTH} placeholder={`Repita a senha com ${MIN_PASSWORD_LENGTH} caracteres`} />
      <FormError message={state?.error} />
      <SubmitButton label="Criar conta" pendingLabel="Criando conta..." />
      <p className="text-center text-sm text-zinc-400">
        Já tem conta?{" "}
        <Link href="/login" className="text-amber-300 underline-offset-4 hover:text-amber-200 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded">
          Entrar
        </Link>
      </p>
    </form>
  );
}
