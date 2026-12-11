import Link from "next/link";
import { notFound } from "next/navigation";
import { BarberScheduleForm } from "@/components/availability/barber-schedule-form";
import { ScheduleBlockForm } from "@/components/availability/schedule-block-form";
import { PageHeading } from "@/components/page-heading";
import { hasPermission } from "@/lib/auth/permissions";
import { requirePermission } from "@/lib/auth/session";
import { deleteScheduleBlockAction } from "@/lib/availability/actions";
import { getBarberAvailability } from "@/lib/availability/queries";
import { BLOCK_KIND_LABELS, WEEKDAY_LABELS } from "@/lib/availability/types";
import { getBusinessTimeZone } from "@/lib/client-portal/queries";
import { formatDateTime } from "@/lib/client-portal/format";
import { isUuid } from "@/lib/services/validation";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const REMOVE_BUTTON_CLASS =
  "inline-flex items-center justify-center rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-semibold text-zinc-200 transition-colors hover:border-red-400/60 hover:text-red-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400";

export default async function BarberAvailabilityPage({ params, searchParams }: Props) {
  const profile = await requirePermission("barbers:view");
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const [availability, timeZone, query] = await Promise.all([
    getBarberAvailability(id),
    getBusinessTimeZone(),
    searchParams,
  ]);
  if (!availability) notFound();

  const canManage = hasPermission(profile.role, "barbers:manage");
  const banner = buildBanner(query);

  return (
    <>
      <PageHeading
        eyebrow={`Equipe · ${availability.name}`}
        title="Disponibilidade"
        description={`Horários de trabalho e bloqueios, exibidos no fuso ${timeZone}.`}
      />

      {banner && (
        <p
          role="status"
          className={`mb-6 rounded-lg border px-3 py-2 text-sm ${
            banner.tone === "ok"
              ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
              : "border-red-400/30 bg-red-400/10 text-red-300"
          }`}
        >
          {banner.text}
        </p>
      )}

      <div className="grid max-w-5xl gap-6">
        <section aria-labelledby="semana-barbeiro" className="space-y-5 rounded-xl border border-zinc-800 bg-zinc-900 p-6">
          <h2 id="semana-barbeiro" className="text-sm font-semibold uppercase tracking-wide text-zinc-400">
            Jornada semanal
          </h2>
          {canManage ? (
            <BarberScheduleForm barberId={id} days={availability.days} />
          ) : (
            <ul className="divide-y divide-zinc-800 text-sm">
              {availability.days.map((day) => (
                <li key={day.weekday} className="py-2.5 text-zinc-100">
                  {WEEKDAY_LABELS[day.weekday]}:{" "}
                  {day.active ? `${day.start} às ${day.end}` : "Folga"}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="bloqueios-barbeiro" className="space-y-5 rounded-xl border border-zinc-800 bg-zinc-900 p-6">
          <h2 id="bloqueios-barbeiro" className="text-sm font-semibold uppercase tracking-wide text-zinc-400">
            Bloqueios futuros
          </h2>

          {availability.blocks.length === 0 ? (
            <p className="text-sm text-zinc-500">Nenhum bloqueio futuro.</p>
          ) : (
            <ul className="divide-y divide-zinc-800">
              {availability.blocks.map((block) => (
                <li key={block.id} className="flex flex-col gap-2 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-medium text-zinc-100">
                      {BLOCK_KIND_LABELS[block.kind]} · {formatDateTime(block.startAt, timeZone)} até {formatDateTime(block.endAt, timeZone)}
                    </p>
                    {block.reason && <p className="text-zinc-400">{block.reason}</p>}
                  </div>
                  {canManage && (
                    <form action={deleteScheduleBlockAction.bind(null, id, block.id)}>
                      <button type="submit" className={REMOVE_BUTTON_CLASS}>Remover</button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          )}

          {canManage && (
            <div className="border-t border-zinc-800 pt-5">
              <h3 className="mb-4 text-sm font-medium text-zinc-300">Novo bloqueio</h3>
              <ScheduleBlockForm barberId={id} timeZone={timeZone} />
            </div>
          )}
        </section>
      </div>

      <div className="mt-8">
        <Link href={`/barbeiros/${id}`} className="text-sm text-zinc-400 transition-colors hover:text-zinc-100">
          ← Voltar para o perfil
        </Link>
      </div>
    </>
  );
}

function buildBanner(query: Record<string, string | string[] | undefined>) {
  const aviso = typeof query.aviso === "string" ? query.aviso : undefined;
  if (aviso === "salvo") return { tone: "ok" as const, text: "Jornada salva com sucesso." };
  if (aviso === "bloqueio_removido") return { tone: "ok" as const, text: "Bloqueio removido." };
  if (aviso === "bloqueio") {
    const cancelados = typeof query.cancelados === "string" ? Number(query.cancelados) : 0;
    const suffix = cancelados > 0 ? ` ${cancelados} agendamento(s) foram cancelados.` : "";
    return { tone: "ok" as const, text: `Bloqueio criado.${suffix}` };
  }
  if (aviso === "erro") return { tone: "error" as const, text: "Não foi possível salvar. Verifique os dados e tente novamente." };
  return undefined;
}
