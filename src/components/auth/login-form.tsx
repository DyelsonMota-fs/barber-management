"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signInAction } from "@/lib/auth/actions";
import { FormError, FormField } from "./form-field";
import { SubmitButton } from "./submit-button";

export function LoginForm({ next }: { next: string }) {
  const [state, formAction] = useActionState(signInAction, undefined);

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="next" value={next} />
      <FormField label="E-mail" name="email" type="email" autoComplete="email" required />
      <FormField label="Senha" name="password" type="password" autoComplete="current-password" required />
      <FormError message={state?.error} />
      <SubmitButton label="Entrar" pendingLabel="Entrando..." />
      <p className="text-center text-sm">
        <Link href="/recuperar-senha" className="text-amber-300 underline-offset-4 hover:text-amber-200 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded">
          Esqueci minha senha
        </Link>
      </p>
      <p className="text-center text-sm text-zinc-400">
        Não tem conta?{" "}
        <Link href="/cadastro" className="text-amber-300 underline-offset-4 hover:text-amber-200 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded">
          Criar conta
        </Link>
      </p>
    </form>
  );
}
