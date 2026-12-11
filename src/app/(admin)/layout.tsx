import { AppShell } from "@/components/layout/app-shell";
import { requireStaffProfile } from "@/lib/auth/session";
import { ROLE_LABELS } from "@/lib/auth/permissions";
import { getInternalNotifications } from "@/lib/settings/queries";

export default async function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const profile = await requireStaffProfile();
  const user = { name: profile.name, role: ROLE_LABELS[profile.role] };
  const notifications = await getInternalNotifications();

  return (
    <AppShell user={user} role={profile.role} notifications={notifications}>
      {children}
    </AppShell>
  );
}
