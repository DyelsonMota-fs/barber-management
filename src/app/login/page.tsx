import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";
import { FormError } from "@/components/auth/form-field";

export const metadata = { title: "Entrar · Jr's Barber" };

type Props = { searchParams: Promise<{ next?: string; erro?: string }> };

export default async function LoginPage({ searchParams }: Props) {
  const { next, erro } = await searchParams;

  return (
    <AuthShell
      title="Entrar"
      description="Acesse o painel com seu e-mail e senha."
      banner={{
        backgroundImage: "/images/barbershop-banner.png",
        content: (
          <div className="space-y-4">
            <p className="text-sm font-medium uppercase tracking-[0.3em] text-amber-300">Jr&apos;s Barber</p>
            <h2 className="text-3xl font-semibold leading-tight text-zinc-50 sm:text-4xl">
              Estilo, cuidado e horário marcado.
            </h2>
            <p className="text-zinc-200">
              Para acessar como cliente, você precisa criar uma conta. Com ela, você acompanha seus agendamentos e reserva horários com mais facilidade.
            </p>
            <Link
              href="/cadastro"
              className="inline-flex items-center rounded-lg bg-amber-400 px-4 py-2 text-sm font-semibold text-zinc-950 transition hover:bg-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
            >
              Criar minha conta
            </Link>
          </div>
        ),
      }}
    >
      <FormError message={erro === "link" ? "O link expirou ou é inválido. Solicite um novo." : undefined} />
      <LoginForm next={next ?? ""} />
    </AuthShell>
  );
}
