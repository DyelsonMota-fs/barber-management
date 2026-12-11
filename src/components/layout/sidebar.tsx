import { Brand } from "./brand";
import { NavList } from "./nav-list";
import type { AppRole } from "@/types/database";

export function Sidebar({ role }: { role: AppRole }) {
  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-zinc-800/80 bg-zinc-950 p-5 md:flex print:hidden">
      <div className="mb-8 px-1">
        <Brand />
      </div>
      <div className="flex-1 overflow-y-auto">
        <NavList role={role} />
      </div>
    </aside>
  );
}
