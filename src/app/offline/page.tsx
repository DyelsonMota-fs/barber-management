import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sem conexão · Jr's Barber",
  robots: { index: false, follow: false },
};

export default function OfflinePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-zinc-950 px-6 text-center text-zinc-100">
      <p className="text-xs font-semibold uppercase tracking-[0.25em] text-amber-400">Jr&apos;s Barber</p>
      <h1 className="text-2xl font-semibold">Você está sem conexão</h1>
      <p className="max-w-sm text-sm text-zinc-400">
        Não foi possível carregar esta página. Verifique sua internet e tente novamente. Operações como agendamentos e
        pagamentos só funcionam online.
      </p>
      <Link
        href="/"
        className="mt-2 inline-flex min-h-11 items-center justify-center rounded-lg bg-amber-400 px-5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
      >
        Tentar novamente
      </Link>
    </main>
  );
}
