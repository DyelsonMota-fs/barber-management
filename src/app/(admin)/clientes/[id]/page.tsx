import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeading } from "@/components/page-heading";
import { hasPermission } from "@/lib/auth/permissions";
import { requirePermission } from "@/lib/auth/session";
import { formatBirthDate, formatPhone } from "@/lib/clients/format";
import { setClientActiveAction } from "@/lib/clients/actions";
import { getClientDetail } from "@/lib/clients/queries";
import type { ClientAppointment } from "@/lib/clients/types";
import { getBusinessTimeZone } from "@/lib/client-portal/queries";
import { formatDateTime } from "@/lib/client-portal/format";
import { formatCurrency } from "@/lib/services/format";
import { isUuid } from "@/lib/services/validation";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const BANNERS: Record<string, string> = {
  criado: "Cliente cadastrado com sucesso.",
  atualizado: "Alterações salvas com sucesso.",
  ativado: "Cliente ativado.",
  desativado: "Cliente desativado. O histórico de agendamentos e financeiro foi preservado.",
  "telefone-duplicado": "Não foi possível reativar: já existe outro cliente ativo com este telefone.",
  erro: "Não foi possível alterar o status do cliente. Tente novamente.",
};

const STATUS_LABELS: Record<ClientAppointment["status"], string> = {
  pending: "Pendente",
  confirmed: "Confirmado",
  in_service: "Em atendimento",
  completed: "Concluído",
  cancelled: "Cancelado",
  no_show: "Não compareceu",
};

const BUTTON_CLASS =
  "inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-900";

export default async function ClientDetailPage({ params, searchParams }: Props) {
  const profile = await requirePermission("clients:view");
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const [client, timeZone] = await Promise.all([getClientDetail(id), getBusinessTimeZone()]);
  if (!client) notFound();

  const canManage = hasPermission(profile.role, "clients:manage");
  const { aviso } = await searchParams;
  const banner = typeof aviso === "string" ? BANNERS[aviso] : undefined;
  const { summary } = client;

  return (
    <>
      <PageHeading
        eyebrow="Relacionamento"
        title={client.name}
        description={client.active ? "Cliente ativo" : "Cliente inativo"}
      />

      {banner && (
        <p role="status" className="mb-6 rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-3 py-2 text-sm text-emerald-300">
          {banner}
        </p>
      )}

      <div className="grid max-w-5xl gap-6 md:grid-cols-2">
        <section aria-labelledby="dados-cliente" className="space-y-5 rounded-xl border border-zinc-800 bg-zinc-900 p-6">
          <h2 id="dados-cliente" className="text-sm font-semibold uppercase tracking-wide text-zinc-400">Dados cadastrais</h2>
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-zinc-500">Telefone</dt>
              <dd className="mt-1 text-zinc-100">{formatPhone(client.phone)}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Status</dt>
              <dd className="mt-1 text-zinc-100">{client.active ? "Ativo" : "Inativo"}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">E-mail</dt>
              <dd className="mt-1 break-all text-zinc-100">{client.email ?? "Não informado"}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Nascimento</dt>
              <dd className="mt-1 text-zinc-100">{formatBirthDate(client.birth_date)}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Cadastrado em</dt>
              <dd className="mt-1 text-zinc-100">{formatDateTime(client.created_at, timeZone)}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Acesso ao portal</dt>
              <dd className="mt-1 text-zinc-100">{client.hasAccount ? "Possui login" : "Sem login"}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-zinc-500">Observações importantes</dt>
              <dd className="mt-1 whitespace-pre-line text-zinc-100">{client.notes || "Nenhuma observação."}</dd>
            </div>
          </dl>

          {canManage && (
            <div className="flex flex-col gap-3 border-t border-zinc-800 pt-5">
              <Link
                href={`/clientes/${id}/editar`}
                className={`${BUTTON_CLASS} bg-amber-400 text-zinc-950 hover:bg-amber-300`}
              >
                Editar cliente
              </Link>
              <form action={setClientActiveAction.bind(null, id, !client.active)}>
                <button
                  type="submit"
                  className={`${BUTTON_CLASS} w-full border border-zinc-700 text-zinc-200 hover:border-zinc-500 hover:text-zinc-100`}
                >
                  {client.active ? "Desativar cadastro" : "Reativar cadastro"}
                </button>
              </form>
            </div>
          )}
        </section>

        <section aria-labelledby="resumo-cliente" className="space-y-5 rounded-xl border border-zinc-800 bg-zinc-900 p-6">
          <h2 id="resumo-cliente" className="text-sm font-semibold uppercase tracking-wide text-zinc-400">Resumo de atendimentos</h2>
          <dl className="grid grid-cols-3 gap-4 text-sm">
            <div>
              <dt className="text-zinc-500">Visitas</dt>
              <dd className="mt-1 text-lg font-semibold text-zinc-100">{summary.visits}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Total gasto</dt>
              <dd className="mt-1 text-lg font-semibold text-zinc-100">{formatCurrency(summary.totalSpent)}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Último</dt>
              <dd className="mt-1 text-sm text-zinc-100">
                {summary.lastVisitAt ? formatDateTime(summary.lastVisitAt, timeZone) : "Nenhum"}
              </dd>
            </div>
          </dl>
          <div>
            <h3 className="text-sm font-medium text-zinc-300">Serviços mais realizados</h3>
            {summary.topServices.length > 0 ? (
              <ul className="mt-2 space-y-1.5 text-sm text-zinc-100">
                {summary.topServices.map((service) => (
                  <li key={service.name} className="flex justify-between gap-4">
                    <span>{service.name}</span>
                    <span className="text-zinc-400">{service.count}×</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-zinc-500">Nenhum atendimento concluído.</p>
            )}
          </div>
          <p className="text-xs text-zinc-500">Visitas e total gasto consideram apenas atendimentos concluídos.</p>
        </section>

        <section aria-labelledby="historico-cliente" className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900 p-6 md:col-span-2">
          <h2 id="historico-cliente" className="text-sm font-semibold uppercase tracking-wide text-zinc-400">Histórico de agendamentos</h2>
          {client.appointments.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <caption className="sr-only">Agendamentos do cliente</caption>
                <thead className="border-b border-zinc-800 text-xs uppercase tracking-wide text-zinc-500">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-medium">Data</th>
                    <th scope="col" className="px-3 py-2 font-medium">Serviço</th>
                    <th scope="col" className="px-3 py-2 font-medium">Barbeiro</th>
                    <th scope="col" className="px-3 py-2 font-medium">Valor</th>
                    <th scope="col" className="px-3 py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800">
                  {client.appointments.map((appointment) => (
                    <tr key={appointment.id}>
                      <td className="px-3 py-2.5 text-zinc-300">{formatDateTime(appointment.start_at, timeZone)}</td>
                      <td className="px-3 py-2.5 text-zinc-100">{appointment.service_name}</td>
                      <td className="px-3 py-2.5 text-zinc-300">{appointment.barber_name ?? "—"}</td>
                      <td className="px-3 py-2.5 text-zinc-300">{formatCurrency(appointment.price)}</td>
                      <td className="px-3 py-2.5 text-zinc-300">{STATUS_LABELS[appointment.status]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-zinc-500">Nenhum agendamento registrado para este cliente.</p>
          )}
        </section>
      </div>

      <div className="mt-8">
        <Link href="/clientes" className="text-sm text-zinc-400 transition-colors hover:text-zinc-100">
          ← Voltar para clientes
        </Link>
      </div>
    </>
  );
}
