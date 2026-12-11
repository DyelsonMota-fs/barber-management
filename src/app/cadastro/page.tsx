import { AuthShell } from "@/components/auth/auth-shell";
import { SignUpForm } from "@/components/auth/signup-form";

export const metadata = { title: "Criar conta · Jr's Barber" };

type Props = { searchParams: Promise<{ enviado?: string }> };

export default async function SignUpPage({ searchParams }: Props) {
  const { enviado } = await searchParams;

  if (enviado === "1") {
    return (
      <AuthShell title="Confirme seu e-mail" description="Falta só mais um passo para liberar seu acesso.">
        <p role="status" className="rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-3 py-2 text-sm text-emerald-300">
          Enviamos um link de confirmação para o seu e-mail. Abra o link para ativar a conta e entrar.
        </p>
        <p className="text-center text-sm">
          <a href="/login" className="text-amber-300 underline-offset-4 hover:text-amber-200 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded">
            Ir para o login
          </a>
        </p>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Criar conta" description="Cadastre-se para agendar seus horários com nossos barbeiros.">
      <SignUpForm />
    </AuthShell>
  );
}
