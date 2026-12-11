import { Brand } from "@/components/layout/brand";

type Props = {
  title: string;
  description: string;
  children: React.ReactNode;
  /** Painel lateral com banner. Quando informado, a tela fica dividida: banner à esquerda e formulário à direita. */
  banner?: { backgroundImage: string; content: React.ReactNode };
};

export function AuthShell({ title, description, children, banner }: Props) {
  const card = (
    <div className="w-full max-w-md">
      <div className="mb-8 flex justify-center">
        <Brand />
      </div>
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6 shadow-xl sm:p-8">
        <h1 className="text-xl font-semibold text-zinc-50">{title}</h1>
        <p className="mt-1 text-sm text-zinc-400">{description}</p>
        <div className="mt-6 space-y-5">{children}</div>
      </div>
    </div>
  );

  if (!banner) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-950 p-4 text-zinc-100">{card}</div>
    );
  }

  return (
    <div className="grid min-h-screen grid-cols-1 bg-zinc-950 text-zinc-100 lg:grid-cols-2">
      <aside className="relative isolate flex min-h-[260px] items-end overflow-hidden p-6 sm:p-10 lg:min-h-screen lg:p-12">
        <div aria-hidden className="absolute inset-0 -z-10">
          <div
            className="absolute inset-0 scale-110 bg-cover bg-center blur-sm"
            style={{ backgroundImage: `url(${banner.backgroundImage})` }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-zinc-950/90 via-zinc-950/40 to-zinc-950/20" />
        </div>
        <div className="max-w-lg">{banner.content}</div>
      </aside>
      <div className="flex items-center justify-center p-4 sm:p-8">{card}</div>
    </div>
  );
}
