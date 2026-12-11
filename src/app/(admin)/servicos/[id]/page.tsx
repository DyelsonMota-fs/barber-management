import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeading } from "@/components/page-heading";
import { hasPermission } from "@/lib/auth/permissions";
import { requirePermission } from "@/lib/auth/session";
import { setServiceActiveAction } from "@/lib/services/actions";
import { getServiceDetail } from "@/lib/services/queries";
import { formatCurrency, formatDuration } from "@/lib/services/format";
import { isUuid } from "@/lib/services/validation";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const BANNERS: Record<string, string> = {
  criado: "Serviço cadastrado com sucesso.",
  atualizado: "Alterações salvas com sucesso.",
  ativado: "Serviço ativado. Ele volta a aparecer para agendamentos.",
  desativado: "Serviço desativado. O histórico de atendimentos foi preservado.",
  erro: "Não foi possível alterar o status do serviço. Tente novamente.",
};

const BUTTON_CLASS =
  "inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-900";

export default async function ServiceDetailPage({ params, searchParams }: Props) {
  const profile = await requirePermission("services:view");
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const service = await getServiceDetail(id);
  if (!service) notFound();

  const canManage = hasPermission(profile.role, "services:manage");
  const { aviso } = await searchParams;
  const banner = typeof aviso === "string" ? BANNERS[aviso] : undefined;
  const activeBarbers = service.barbers.filter((barber) => barber.active);

  return (
    <>
      <PageHeading eyebrow="Catálogo" title={service.name} description={service.category} />

      {banner && (
        <p role="status" className="mb-6 rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-3 py-2 text-sm text-emerald-300">
          {banner}
        </p>
      )}

      <div className="grid max-w-4xl gap-6 md:grid-cols-2">
        <section aria-labelledby="dados-servico" className="space-y-5 rounded-xl border border-zinc-800 bg-zinc-900 p-6">
          <h2 id="dados-servico" className="text-sm font-semibold uppercase tracking-wide text-zinc-400">Dados do serviço</h2>
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-zinc-500">Preço</dt>
              <dd className="mt-1 text-zinc-100">{formatCurrency(service.price)}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Duração</dt>
              <dd className="mt-1 text-zinc-100">{formatDuration(service.duration_minutes)}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Status</dt>
              <dd className="mt-1 text-zinc-100">{service.active ? "Ativo" : "Inativo"}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Atendimentos concluídos</dt>
              <dd className="mt-1 text-zinc-100">{service.completed_count}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-zinc-500">Descrição</dt>
              <dd className="mt-1 whitespace-pre-line text-zinc-100">{service.description || "Sem descrição."}</dd>
            </div>
          </dl>
        </section>

        <section aria-labelledby="barbeiros-servico" className="space-y-5 rounded-xl border border-zinc-800 bg-zinc-900 p-6">
          <h2 id="barbeiros-servico" className="text-sm font-semibold uppercase tracking-wide text-zinc-400">Barbeiros que realizam</h2>
          {activeBarbers.length > 0 ? (
            <ul className="space-y-2 text-sm text-zinc-100">
              {activeBarbers.map((barber) => (
                <li key={barber.id}>{barber.display_name}</li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-zinc-500">Nenhum barbeiro ativo vinculado a este serviço.</p>
          )}

          {canManage && (
            <div className="flex flex-col gap-3 border-t border-zinc-800 pt-5">
              <Link
                href={`/servicos/${id}/editar`}
                className={`${BUTTON_CLASS} bg-amber-400 text-zinc-950 hover:bg-amber-300`}
              >
                Editar serviço
              </Link>
              <form action={setServiceActiveAction.bind(null, id, !service.active)}>
                <button
                  type="submit"
                  className={`${BUTTON_CLASS} w-full border border-zinc-700 text-zinc-200 hover:border-zinc-500 hover:text-zinc-100`}
                >
                  {service.active ? "Desativar serviço" : "Ativar serviço"}
                </button>
              </form>
            </div>
          )}
        </section>
      </div>

      <div className="mt-8">
        <Link href="/servicos" className="text-sm text-zinc-400 transition-colors hover:text-zinc-100">
          ← Voltar para serviços
        </Link>
      </div>
    </>
  );
}
