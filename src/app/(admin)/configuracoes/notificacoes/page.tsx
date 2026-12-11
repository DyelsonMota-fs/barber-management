import Link from "next/link";
import { PageHeading } from "@/components/page-heading";
import { NotificationPreferencesForm } from "@/components/settings/notification-preferences-form";
import { requirePermission } from "@/lib/auth/session";
import { getBusinessProfile, getNotificationLog, getNotificationPreferences } from "@/lib/settings/queries";
import {
  NOTIFICATION_CHANNEL_LABELS,
  NOTIFICATION_EVENT_LABELS,
  NOTIFICATION_STATUS_LABELS,
  type NotificationEvent,
} from "@/lib/settings/types";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const BANNERS: Record<string, { tone: "ok" | "error"; text: string }> = {
  notificacoes: { tone: "ok", text: "Preferências de notificação salvas." },
};

export default async function NotificacoesPage({ searchParams }: Props) {
  await requirePermission("settings:manage");
  const [preferences, profile, log, params] = await Promise.all([
    getNotificationPreferences(),
    getBusinessProfile(),
    getNotificationLog(),
    searchParams,
  ]);
  const aviso = typeof params.aviso === "string" ? BANNERS[params.aviso] : undefined;
  const dateTimeFormat = new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: profile?.timeZone ?? "America/Recife",
  });

  return (
    <>
      <PageHeading
        eyebrow="Sistema"
        title="Notificações"
        description="Escolha quais eventos geram avisos e acompanhe o status de envio."
      />

      <nav aria-label="Navegação" className="mb-6 text-sm">
        <Link href="/configuracoes" className="text-zinc-400 underline-offset-4 hover:text-amber-300 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400">
          ← Voltar às configurações
        </Link>
      </nav>

      {aviso && (
        <p
          role="status"
          className={`mb-6 rounded-lg border px-3 py-2 text-sm ${
            aviso.tone === "ok"
              ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
              : "border-red-400/30 bg-red-400/10 text-red-300"
          }`}
        >
          {aviso.text}
        </p>
      )}

      <div className="grid max-w-5xl gap-6">
        <section aria-labelledby="preferencias-notificacao" className="space-y-5 rounded-xl border border-zinc-800 bg-zinc-900 p-6">
          <h2 id="preferencias-notificacao" className="text-sm font-semibold uppercase tracking-wide text-zinc-400">
            Preferências
          </h2>
          <NotificationPreferencesForm
            preferences={preferences}
            emailReady={profile?.emailIntegrationReady ?? false}
            whatsappReady={profile?.whatsappIntegrationReady ?? false}
          />
        </section>

        <section aria-labelledby="historico-notificacao" className="space-y-5 rounded-xl border border-zinc-800 bg-zinc-900 p-6">
          <h2 id="historico-notificacao" className="text-sm font-semibold uppercase tracking-wide text-zinc-400">
            Últimos envios
          </h2>
          {log.length === 0 ? (
            <p className="text-sm text-zinc-500">Nenhuma notificação registrada.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[40rem] text-left text-sm">
                <thead className="text-xs uppercase tracking-wide text-zinc-500">
                  <tr>
                    <th scope="col" className="py-2 pr-4 font-medium">Registrada em</th>
                    <th scope="col" className="py-2 pr-4 font-medium">Evento</th>
                    <th scope="col" className="py-2 pr-4 font-medium">Canal</th>
                    <th scope="col" className="py-2 pr-4 font-medium">Mensagem</th>
                    <th scope="col" className="py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800">
                  {log.map((item) => (
                    <tr key={item.id}>
                      <td className="whitespace-nowrap py-3 pr-4 text-zinc-400">
                        {dateTimeFormat.format(new Date(item.createdAt))}
                      </td>
                      <td className="py-3 pr-4 text-zinc-200">
                        {NOTIFICATION_EVENT_LABELS[item.event as NotificationEvent] ?? item.event}
                      </td>
                      <td className="py-3 pr-4 text-zinc-400">{NOTIFICATION_CHANNEL_LABELS[item.channel as keyof typeof NOTIFICATION_CHANNEL_LABELS] ?? item.channel}</td>
                      <td className="py-3 pr-4">
                        <p className="font-medium text-zinc-100">{item.title}</p>
                        <p className="text-zinc-500">{item.body}</p>
                      </td>
                      <td className="py-3 text-zinc-300">
                        {NOTIFICATION_STATUS_LABELS[item.status] ?? item.status}
                        {item.statusReason ? <span className="block text-xs text-zinc-500">{item.statusReason}</span> : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
