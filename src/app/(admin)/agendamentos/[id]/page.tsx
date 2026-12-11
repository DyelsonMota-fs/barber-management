import Link from "next/link";
import { notFound } from "next/navigation";
import { AppointmentStatusActions } from "@/components/appointments/appointment-status-actions";
import { AppointmentProductsPanel } from "@/components/appointments/appointment-products-panel";
import { AppointmentStatusBadge } from "@/components/appointments/appointment-status-badge";
import { PageHeading } from "@/components/page-heading";
import { hasPermission } from "@/lib/auth/permissions";
import { requirePermission } from "@/lib/auth/session";
import { getAppointmentDetail } from "@/lib/appointments/queries";
import { isEditable, nextStatusesFor } from "@/lib/appointments/status";
import type { AppointmentHistoryItem } from "@/lib/appointments/types";
import {
  appointmentStatusLabel,
  formatCurrency,
  formatDateTime,
  formatTime,
} from "@/lib/client-portal/format";
import { getBusinessTimeZone } from "@/lib/client-portal/queries";
import { listSellableProducts } from "@/lib/products/queries";
import { isUuid } from "@/lib/services/validation";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const NOTICES: Record<string, string> = {
  criado: "Agendamento criado.",
  atualizado: "Agendamento atualizado.",
  status: "Status atualizado.",
  produto: "Produto vinculado ao atendimento.",
  produto_removido: "Produto removido do atendimento.",
};

const ERRORS: Record<string, string> = {
  transicao: "Esta mudança de status não é permitida para o atual.",
  permissao: "Você não tem permissão para esta ação.",
  edicao: "Só é possível editar agendamentos pendentes ou confirmados.",
  status: "Não foi possível alterar o status. Tente novamente.",
};

// Status em que a equipe ainda pode mexer nos produtos (mesma regra das RPCs de vínculo).
const PRODUCT_OPEN_STATUSES = new Set(["pending", "confirmed", "in_service"]);

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function historyText(item: AppointmentHistoryItem): string {
  if (item.action === "created") return "Agendamento criado";
  if (item.action === "updated") return "Dados editados";
  const from = item.fromStatus ? appointmentStatusLabel(item.fromStatus) : "—";
  const to = item.toStatus ? appointmentStatusLabel(item.toStatus) : "—";
  return `${from} → ${to}`;
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <dt className="text-xs uppercase tracking-wide text-zinc-500">{label}</dt>
      <dd className="text-sm text-zinc-100">{children}</dd>
    </div>
  );
}

export default async function AppointmentDetailPage({
  params,
  searchParams,
}: Props) {
  const profile = await requirePermission("appointments:view");
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const [detail, timeZone, query] = await Promise.all([
    getAppointmentDetail(id),
    getBusinessTimeZone(),
    searchParams,
  ]);
  if (!detail) notFound();

  const notice = NOTICES[firstParam(query.aviso) ?? ""];
  const productError =
    firstParam(query.erro) === "produto"
      ? (firstParam(query.motivo) ?? "Não foi possível atualizar os produtos.")
      : undefined;
  const error = productError ?? ERRORS[firstParam(query.erro) ?? ""];
  const canManage = hasPermission(profile.role, "appointments:manage");
  const allowed = hasPermission(profile.role, "appointments:update_status")
    ? nextStatusesFor(detail.status, profile.role)
    : [];
  const canEdit = canManage && isEditable(detail.status);
  const canLinkProducts =
    hasPermission(profile.role, "products:link") &&
    PRODUCT_OPEN_STATUSES.has(detail.status);
  const sellable = canLinkProducts ? await listSellableProducts() : [];

  return (
    <>
      <PageHeading
        eyebrow="Agendamento"
        title={detail.clientName}
        description={`${detail.serviceName} com ${detail.barberName}`}
      />
      <div className="space-y-6">
        {notice ? (
          <p
            role="status"
            className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200"
          >
            {notice}
          </p>
        ) : null}
        {error ? (
          <p
            role="alert"
            className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200"
          >
            {error}
          </p>
        ) : null}

        <div className="grid gap-6 lg:grid-cols-3">
          <section className="space-y-6 rounded-xl border border-zinc-800 bg-zinc-900 p-6 lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <AppointmentStatusBadge status={detail.status} />
              {canEdit ? (
                <Link
                  href={`/agendamentos/${detail.id}/editar`}
                  className="inline-flex items-center justify-center rounded-lg border border-zinc-700 px-4 py-2 text-sm font-medium text-zinc-200 transition-colors hover:border-amber-400/60 hover:text-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40"
                >
                  Editar
                </Link>
              ) : null}
            </div>

            <dl className="grid gap-5 sm:grid-cols-2">
              <Field label="Início">
                {formatDateTime(detail.startAt, timeZone)}
              </Field>
              <Field label="Término">
                {formatTime(detail.endAt, timeZone)}
              </Field>
              <Field label="Barbeiro">{detail.barberName}</Field>
              <Field label="Serviço">{detail.serviceName}</Field>
              <Field label="Valor do serviço">
                {formatCurrency(detail.price)}
              </Field>
              <Field label="Produtos">
                {formatCurrency(detail.productsTotal)}
              </Field>
              <Field label="Total">
                {formatCurrency(detail.price + detail.productsTotal)}
              </Field>
              <Field label="Origem">
                {detail.bookingSource === "public"
                  ? "Página pública"
                  : "Equipe"}
              </Field>
              <Field label="Criado por">
                {detail.createdByName ?? "—"} ·{" "}
                {formatDateTime(detail.createdAt, timeZone)}
              </Field>
              <Field label="Última alteração">
                {detail.updatedByName ?? "—"} ·{" "}
                {formatDateTime(detail.updatedAt, timeZone)}
              </Field>
              {detail.status === "cancelled" ? (
                <Field label="Motivo do cancelamento">
                  {detail.cancelReason ?? "Não informado"}
                </Field>
              ) : null}
              <div className="sm:col-span-2">
                <Field label="Observações">
                  {detail.notes ?? "Nenhuma observação."}
                </Field>
              </div>
            </dl>
          </section>

          <section
            aria-labelledby="status-title"
            className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900 p-6"
          >
            <h2
              id="status-title"
              className="text-sm font-semibold text-zinc-200"
            >
              Alterar status
            </h2>
            {allowed.length > 0 ? (
              <AppointmentStatusActions
                appointmentId={detail.id}
                allowed={allowed}
              />
            ) : (
              <p className="text-sm text-zinc-400">
                Nenhuma ação disponível para o status “
                {appointmentStatusLabel(detail.status)}”.
              </p>
            )}
          </section>
        </div>

        <AppointmentProductsPanel
          appointmentId={detail.id}
          lines={detail.products}
          productsTotal={detail.productsTotal}
          sellable={sellable}
          canLink={canLinkProducts}
        />

        <section aria-labelledby="history-title" className="space-y-3">
          <h2
            id="history-title"
            className="text-sm font-semibold text-zinc-200"
          >
            Histórico de alterações
          </h2>
          {detail.history.length === 0 ? (
            <p className="text-sm text-zinc-400">Nenhum registro.</p>
          ) : (
            <ol className="divide-y divide-zinc-800 rounded-xl border border-zinc-800 bg-zinc-900">
              {detail.history.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-col gap-1 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
                >
                  <span className="text-zinc-100">
                    {historyText(item)}
                    {item.reason ? (
                      <span className="text-zinc-400"> · {item.reason}</span>
                    ) : null}
                  </span>
                  <span className="text-xs text-zinc-500">
                    {formatDateTime(item.createdAt, timeZone)} ·{" "}
                    {item.actorName ?? "Sistema"}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <Link
          href="/agendamentos"
          className="inline-flex text-sm text-zinc-400 transition-colors hover:text-amber-300"
        >
          ← Voltar para a agenda
        </Link>
      </div>
    </>
  );
}
