import Link from "next/link";
import { notFound } from "next/navigation";
import { BarberAvatar } from "@/components/barbers/barber-avatar";
import { PageHeading } from "@/components/page-heading";
import { hasPermission } from "@/lib/auth/permissions";
import { requirePermission } from "@/lib/auth/session";
import { setBarberActiveAction } from "@/lib/barbers/actions";
import { getBarberDetail, getBarberServiceSettings } from "@/lib/barbers/queries";
import type { BarberAppointment } from "@/lib/barbers/types";
import { getBusinessTimeZone } from "@/lib/client-portal/queries";
import { formatDateTime } from "@/lib/client-portal/format";
import { formatCurrency } from "@/lib/services/format";
import { isUuid } from "@/lib/services/validation";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const BANNERS: Record<string, string> = {
  criado: "Barbeiro cadastrado com sucesso.",
  atualizado: "Alterações salvas com sucesso.",
  ativado: "Barbeiro ativado. Ele volta a receber agendamentos.",
  desativado: "Barbeiro desativado. O histórico de atendimentos foi preservado.",
  erro: "Não foi possível alterar o status do barbeiro. Tente novamente.",
};

const STATUS_LABELS: Record<string, string> = {
  pending: "Pendente",
  confirmed: "Confirmado",
  in_service: "Em atendimento",
  completed: "Concluído",
  cancelled: "Cancelado",
  no_show: "Não compareceu",
};

const BUTTON_CLASS =
  "inline-flex w-full items-center justify-center rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-900";

export default async function BarberDetailPage({ params, searchParams }: Props) {
  const profile = await requirePermission("barbers:view");
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const [barber, serviceSettings, timeZone] = await Promise.all([
    getBarberDetail(id),
    getBarberServiceSettings(id),
    getBusinessTimeZone(),
  ]);
  if (!barber) notFound();

  const canManage = hasPermission(profile.role, "barbers:manage");
  const { aviso } = await searchParams;
  const banner = typeof aviso === "string" ? BANNERS[aviso] : undefined;
  const linkedServices = serviceSettings.filter((setting) => setting.linked && setting.serviceActive);

  return (
    <>
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center">
        <BarberAvatar name={barber.display_name} photoUrl={barber.photo_url} size="lg" />
        <PageHeading eyebrow="Equipe" title={barber.display_name} description={barber.bio ?? undefined} />
      </div>

      {banner && (
        <p role="status" className="mb-6 rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-3 py-2 text-sm text-emerald-300">
          {banner}
        </p>
      )}

      <div className="grid max-w-5xl gap-6 md:grid-cols-2">
        <section aria-labelledby="dados-barbeiro" className="space-y-5 rounded-xl border border-zinc-800 bg-zinc-900 p-6">
          <h2 id="dados-barbeiro" className="text-sm font-semibold uppercase tracking-wide text-zinc-400">Dados</h2>
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-zinc-500">Status</dt>
              <dd className="mt-1 text-zinc-100">{barber.active ? "Ativo" : "Inativo"}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Atendimentos concluídos</dt>
              <dd className="mt-1 text-zinc-100">{barber.completed_count}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Telefone</dt>
              <dd className="mt-1 text-zinc-100">{barber.phone ?? "Não informado"}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">E-mail</dt>
              <dd className="mt-1 break-all text-zinc-100">{barber.email ?? "Não informado"}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-zinc-500">Usuário vinculado</dt>
              <dd className="mt-1 text-zinc-100">
                {barber.linked_profile
                  ? `${barber.linked_profile.full_name}${barber.linked_profile.email ? ` (${barber.linked_profile.email})` : ""}`
                  : "Sem acesso ao sistema"}
              </dd>
            </div>
          </dl>

          <Link href={`/barbeiros/${id}/disponibilidade`} className="inline-block text-sm font-medium text-amber-300 transition-colors hover:text-amber-200">
            Disponibilidade e bloqueios →
          </Link>

          {canManage && (
            <div className="flex flex-col gap-3 border-t border-zinc-800 pt-5">
              <Link href={`/barbeiros/${id}/editar`} className={`${BUTTON_CLASS} bg-amber-400 text-zinc-950 hover:bg-amber-300`}>
                Editar barbeiro
              </Link>
              <form action={setBarberActiveAction.bind(null, id, !barber.active)}>
                <button type="submit" className={`${BUTTON_CLASS} border border-zinc-700 text-zinc-200 hover:border-zinc-500 hover:text-zinc-100`}>
                  {barber.active ? "Desativar barbeiro" : "Ativar barbeiro"}
                </button>
              </form>
            </div>
          )}
        </section>

        <section aria-labelledby="comissoes-barbeiro" className="space-y-5 rounded-xl border border-zinc-800 bg-zinc-900 p-6">
          <h2 id="comissoes-barbeiro" className="text-sm font-semibold uppercase tracking-wide text-zinc-400">Comissões</h2>
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-zinc-500">Total</dt>
              <dd className="mt-1 text-zinc-100">{formatCurrency(barber.commissions_total)}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Pendente de pagamento</dt>
              <dd className="mt-1 text-zinc-100">{formatCurrency(barber.commissions_pending)}</dd>
            </div>
          </dl>
          <div className="space-y-2 border-t border-zinc-800 pt-5">
            <h3 className="text-sm font-medium text-zinc-300">Serviços realizados</h3>
            {linkedServices.length > 0 ? (
              <ul className="space-y-1.5 text-sm text-zinc-100">
                {linkedServices.map((setting) => (
                  <li key={setting.serviceId} className="flex justify-between gap-4">
                    <span>{setting.name}</span>
                    <span className="text-zinc-400">
                      {setting.commissionPercent ? `${setting.commissionPercent}%` : "Sem comissão"}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-zinc-500">Nenhum serviço vinculado.</p>
            )}
          </div>
        </section>

        <AppointmentSection
          title="Próximos agendamentos"
          id="proximos-agendamentos"
          rows={barber.upcoming}
          timeZone={timeZone}
          emptyMessage="Nenhum agendamento em aberto."
        />
        <AppointmentSection
          title="Histórico recente"
          id="historico-atendimentos"
          rows={barber.history}
          timeZone={timeZone}
          emptyMessage="Nenhum atendimento registrado ainda."
        />
      </div>

      <div className="mt-8">
        <Link href="/barbeiros" className="text-sm text-zinc-400 transition-colors hover:text-zinc-100">
          ← Voltar para barbeiros
        </Link>
      </div>
    </>
  );
}

function AppointmentSection({
  title,
  id,
  rows,
  timeZone,
  emptyMessage,
}: {
  title: string;
  id: string;
  rows: BarberAppointment[];
  timeZone: string;
  emptyMessage: string;
}) {
  return (
    <section aria-labelledby={id} className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900 p-6 md:col-span-2">
      <h2 id={id} className="text-sm font-semibold uppercase tracking-wide text-zinc-400">{title}</h2>
      {rows.length === 0 ? (
        <p className="text-sm text-zinc-500">{emptyMessage}</p>
      ) : (
        <ul className="divide-y divide-zinc-800">
          {rows.map((appointment) => (
            <li key={appointment.id} className="flex flex-col gap-1 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-medium capitalize text-zinc-100">{formatDateTime(appointment.start_at, timeZone)}</p>
                <p className="text-zinc-400">{appointment.client_name} · {appointment.service_name_snapshot}</p>
              </div>
              <span className="text-xs font-medium text-zinc-300">
                {STATUS_LABELS[appointment.status] ?? appointment.status}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
