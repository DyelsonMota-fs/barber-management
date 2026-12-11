import { Header } from "./header";
import type { AppNotification } from "./notifications-menu";
import { Sidebar } from "./sidebar";
import type { CurrentUser } from "./user-badge";
import type { AppRole } from "@/types/database";

type Props = {
  children: React.ReactNode;
  user: CurrentUser;
  role: AppRole;
  notifications?: AppNotification[];
};

export function AppShell({ children, user, role, notifications }: Props) {
  return (
    <div className="flex min-h-screen bg-zinc-950 text-zinc-100">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-amber-400 focus:px-4 focus:py-2 focus:font-medium focus:text-zinc-950"
      >
        Pular para o conteúdo
      </a>
      <Sidebar role={role} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header user={user} role={role} notifications={notifications} />
        <main
          id="conteudo"
          tabIndex={-1}
          className="min-w-0 flex-1 p-4 focus:outline-none md:p-8"
        >
          <div className="mx-auto w-full max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
