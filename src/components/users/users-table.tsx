import Link from "next/link";
import { InviteBadge, RoleBadge, StatusBadge } from "@/components/users/user-badges";
import type { UserListItem } from "@/lib/users/types";

type Props = {
  rows: UserListItem[];
  pendingInvites: Map<string, boolean> | null;
};

const LINK_CLASS =
  "rounded-md px-2 py-1 text-sm text-amber-300 transition-colors hover:bg-amber-400/10 hover:text-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60";

export function UsersTable({ rows, pendingInvites }: Props) {
  return (
    <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-900">
      <table className="min-w-full divide-y divide-zinc-800 text-sm">
        <thead className="bg-zinc-950/60 text-left text-xs uppercase tracking-wide text-zinc-400">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">Nome</th>
            <th scope="col" className="px-4 py-3 font-medium">E-mail</th>
            <th scope="col" className="px-4 py-3 font-medium">Perfil</th>
            <th scope="col" className="px-4 py-3 font-medium">Status</th>
            <th scope="col" className="px-4 py-3 font-medium">Convite</th>
            <th scope="col" className="px-4 py-3 text-right font-medium">Ações</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-800">
          {rows.map((user) => (
            <tr key={user.id} className="transition-colors hover:bg-zinc-800/50">
              <td className="px-4 py-3 font-medium text-zinc-100">{user.full_name || "Sem nome"}</td>
              <td className="px-4 py-3 text-zinc-400">{user.email ?? "—"}</td>
              <td className="px-4 py-3"><RoleBadge role={user.role} /></td>
              <td className="px-4 py-3"><StatusBadge active={user.active} /></td>
              <td className="px-4 py-3">
                <InviteBadge pending={pendingInvites?.get(user.id)} />
              </td>
              <td className="px-4 py-3">
                <div className="flex justify-end gap-1">
                  <Link href={`/users/${user.id}`} className={LINK_CLASS}>
                    Ver<span className="sr-only"> {user.full_name}</span>
                  </Link>
                  <Link href={`/users/${user.id}/editar`} className={LINK_CLASS}>
                    Editar<span className="sr-only"> {user.full_name}</span>
                  </Link>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
