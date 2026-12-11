import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeading } from "@/components/page-heading";
import { InviteBadge, RoleBadge, StatusBadge } from "@/components/users/user-badges";
import { ResendInviteButton } from "@/components/users/resend-invite-button";
import { requirePermission } from "@/lib/auth/session";
import { resendInviteAction } from "@/lib/users/actions";
import { getPendingInvites, getUserDetail } from "@/lib/users/queries";
import { isUuid } from "@/lib/users/validation";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const BANNERS: Record<string, string> = {
  convidado: "Usuário cadastrado. O convite foi enviado para o e-mail informado.",
  atualizado: "Alterações salvas com sucesso.",
};

export default async function UserDetailPage({ params, searchParams }: Props) {
  await requirePermission("users:manage");
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const user = await getUserDetail(id);
  if (!user) notFound();

  const pendingInvites = await getPendingInvites([id]);
  const invitePending = pendingInvites?.get(id);
  const { aviso } = await searchParams;
  const banner = typeof aviso === "string" ? BANNERS[aviso] : undefined;
  const linkedBarber = user.barbers.find((barber) => barber.active) ?? user.barbers[0];

  return (
    <>
      <PageHeading eyebrow="Usuários" title={user.full_name || "Sem nome"} />

      {banner && (
        <p role="status" className="mb-6 rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-3 py-2 text-sm text-emerald-300">
          {banner}
        </p>
      )}

      <div className="grid max-w-4xl gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section aria-labelledby="dados-usuario" className="space-y-5 rounded-xl border border-zinc-800 bg-zinc-900 p-6">
          <h2 id="dados-usuario" className="text-sm font-semibold uppercase tracking-wide text-zinc-400">Dados de acesso</h2>
          <dl className="space-y-4 text-sm">
            <div>
              <dt className="text-zinc-500">E-mail</dt>
              <dd className="mt-1 text-zinc-100">{user.email ?? "Não cadastrado"}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Perfil</dt>
              <dd className="mt-1"><RoleBadge role={user.role} /></dd>
            </div>
            <div>
              <dt className="text-zinc-500">Status</dt>
              <dd className="mt-1"><StatusBadge active={user.active} /></dd>
            </div>
            <div>
              <dt className="text-zinc-500">Convite</dt>
              <dd className="mt-1"><InviteBadge pending={invitePending} /></dd>
            </div>
          </dl>
        </section>

        <section aria-labelledby="vinculo-barbeiro" className="space-y-5 rounded-xl border border-zinc-800 bg-zinc-900 p-6">
          <h2 id="vinculo-barbeiro" className="text-sm font-semibold uppercase tracking-wide text-zinc-400">Vínculo com barbeiro</h2>
          {linkedBarber ? (
            <p className="text-sm text-zinc-100">{linkedBarber.display_name}</p>
          ) : (
            <p className="text-sm text-zinc-500">Nenhum barbeiro vinculado.</p>
          )}
          <div className="flex flex-col gap-3 border-t border-zinc-800 pt-5">
            <Link
              href={`/users/${user.id}/editar`}
              className="inline-flex items-center justify-center rounded-lg bg-amber-400 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-900"
            >
              Editar usuário
            </Link>
            {invitePending && <ResendInviteButton action={resendInviteAction.bind(null, user.id)} />}
          </div>
        </section>
      </div>

      <div className="mt-8">
        <Link href="/users" className="text-sm text-zinc-400 transition-colors hover:text-zinc-100">
          ← Voltar para usuários
        </Link>
      </div>
    </>
  );
}
