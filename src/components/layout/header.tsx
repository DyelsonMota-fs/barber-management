import { Breadcrumbs } from "./breadcrumbs";
import { LogoutButton } from "./logout-button";
import { MobileMenu } from "./mobile-menu";
import { type AppNotification, NotificationsMenu } from "./notifications-menu";
import { type CurrentUser, UserBadge } from "./user-badge";
import type { AppRole } from "@/types/database";

type Props = {
  user: CurrentUser;
  role: AppRole;
  notifications?: AppNotification[];
};

export function Header({ user, role, notifications }: Props) {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-zinc-800/80 bg-zinc-950/85 px-4 backdrop-blur md:px-8 print:hidden">
      <MobileMenu role={role} />
      <div className="min-w-0 flex-1">
        <Breadcrumbs />
      </div>
      <div className="flex items-center gap-3">
        <NotificationsMenu notifications={notifications} />
        <UserBadge user={user} />
        <LogoutButton />
      </div>
    </header>
  );
}
