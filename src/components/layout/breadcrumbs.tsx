"use client";

import { ChevronRight, House } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { isActivePath, navItems } from "./navigation";

export function Breadcrumbs() {
  const pathname = usePathname();
  const current = navItems.find((item) => isActivePath(pathname, item.href));

  if (!current || current.href === "/dashboard") return null;

  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex items-center gap-2 text-sm text-zinc-500">
        <li>
          <Link
            href="/dashboard"
            aria-label="Início"
            className="flex items-center rounded p-0.5 transition-colors hover:text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <House size={15} aria-hidden="true" />
          </Link>
        </li>
        <li aria-hidden="true">
          <ChevronRight size={14} />
        </li>
        <li aria-current="page" className="truncate font-medium text-zinc-200">
          {current.label}
        </li>
      </ol>
    </nav>
  );
}
