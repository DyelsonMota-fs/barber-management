import { ClientShell } from "@/components/client/client-shell";
import { requirePermission } from "@/lib/auth/session";

export default async function ClientLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const profile = await requirePermission("client_portal:use");
  return <ClientShell userName={profile.name}>{children}</ClientShell>;
}
