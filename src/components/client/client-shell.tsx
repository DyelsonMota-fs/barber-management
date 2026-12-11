import { Brand } from "@/components/layout/brand";
import { LogoutButton } from "@/components/layout/logout-button";
import { ClientNav } from "./client-nav";

type Props = {
  userName: string;
  children: React.ReactNode;
};

export function ClientShell({ userName, children }: Props) {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="sticky top-0 z-20 border-b border-zinc-800 bg-zinc-900/80 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center justify-between gap-4">
            <Brand />
            <div className="flex items-center gap-2 sm:hidden">
              <span className="max-w-[10rem] truncate text-sm text-zinc-300">{userName}</span>
              <LogoutButton />
            </div>
          </div>
          <ClientNav />
          <div className="hidden items-center gap-2 sm:flex">
            <span className="max-w-[12rem] truncate text-sm text-zinc-300">{userName}</span>
            <LogoutButton />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6 sm:py-8">{children}</main>
    </div>
  );
}
