import {
  CalendarDays,
  ChartNoAxesCombined,
  LayoutDashboard,
  Package,
  Percent,
  Scissors,
  Settings,
  UserRound,
  Users,
  UsersRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { AppRole } from "@/types/database";
import { hasPermission, type Permission } from "@/lib/auth/permissions";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  permission: Permission;
};

export const navItems: NavItem[] = [
  {
    href: "/dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
    permission: "dashboard:view",
  },
  {
    href: "/agendamentos",
    label: "Agendamentos",
    icon: CalendarDays,
    permission: "appointments:view",
  },
  {
    href: "/clientes",
    label: "Clientes",
    icon: Users,
    permission: "clients:view",
  },
  {
    href: "/servicos",
    label: "Serviços",
    icon: Scissors,
    permission: "services:view",
  },
  {
    href: "/produtos",
    label: "Produtos",
    icon: Package,
    permission: "products:view",
  },
  {
    href: "/barbeiros",
    label: "Barbeiros",
    icon: UserRound,
    permission: "barbers:view",
  },
  {
    href: "/financeiro",
    label: "Financeiro",
    icon: Wallet,
    permission: "finance:view",
  },
  {
    href: "/comissoes",
    label: "Comissões",
    icon: Percent,
    permission: "commissions:view",
  },
  {
    href: "/relatorios",
    label: "Relatórios",
    icon: ChartNoAxesCombined,
    permission: "reports:view",
  },
  {
    href: "/users",
    label: "Usuários",
    icon: UsersRound,
    permission: "users:manage",
  },
  {
    href: "/configuracoes",
    label: "Configurações",
    icon: Settings,
    permission: "settings:manage",
  },
];

export function getNavItemsForRole(role: AppRole): NavItem[] {
  return navItems.filter((item) => hasPermission(role, item.permission));
}

export function isActivePath(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}
