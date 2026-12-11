import { ShieldAlert } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { signOutAction } from "@/lib/auth/actions";

export const metadata = { title: "Acesso não liberado · Jr's Barber" };

export default function NoAccessPage() {
  return (
    <AuthShell
      title="Acesso não liberado"
      description="Sua conta está autenticada, mas ainda não possui um perfil ativo ou não tem permissão para esta área."
    >
      <div className="flex items-start gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
        <ShieldAlert size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
        <p>Entre em contato com um administrador para liberar seu acesso.</p>
      </div>
      <form action={signOutAction}>
        <button
          type="submit"
          className="flex w-full items-center justify-center rounded-lg border border-zinc-700 px-4 py-2.5 text-sm font-medium text-zinc-200 transition-colors hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
        >
          Sair da conta
        </button>
      </form>
    </AuthShell>
  );
}
