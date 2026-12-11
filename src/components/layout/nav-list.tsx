"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { AppRole } from "@/types/database";
import { getNavItemsForRole, isActivePath } from "./navigation";

type Props = { role: AppRole; onNavigate?: () => void };

export function NavList({ role, onNavigate }: Props) {
  const pathname = usePathname();
  const items = getNavItemsForRole(role);

  return (
    <nav aria-label="Navegação principal">
      <ul className="space-y-1">
        {items.map(({ href, label, icon: Icon }) => {
          const active = isActivePath(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={`relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 ${
                  active
                    ? "bg-zinc-800/80 font-medium text-amber-300"
                    : "text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-100"
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-amber-400"
                  />
                )}
                <Icon size={18} aria-hidden="true" className="shrink-0" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
