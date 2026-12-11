import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { RecoverPasswordForm } from "@/components/auth/recover-password-form";

export const metadata = { title: "Recuperar senha · Jr's Barber" };

type Props = { searchParams: Promise<{ enviado?: string }> };

export default async function RecoverPasswordPage({ searchParams }: Props) {
  const { enviado } = await searchParams;

  if (enviado) {
    return (
      <AuthShell title="Verifique seu e-mail" description="Se o endereço estiver cadastrado, você receberá um link para redefinir a senha.">
        <p className="text-center text-sm">
          <Link href="/login" className="text-amber-300 underline-offset-4 hover:text-amber-200 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded">
            Voltar para o login
          </Link>
        </p>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Recuperar senha" description="Informe o e-mail da sua conta para receber o link de redefinição.">
      <RecoverPasswordForm />
      <p className="text-center text-sm">
        <Link href="/login" className="text-zinc-400 underline-offset-4 hover:text-zinc-200 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded">
          Voltar para o login
        </Link>
      </p>
    </AuthShell>
  );
}
