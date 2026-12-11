import { PageHeading } from "@/components/page-heading";
import { ShopHoursForm } from "@/components/availability/shop-hours-form";
import { INPUT_CLASS } from "@/components/availability/field-error";
import { SubmitButton } from "@/components/auth/submit-button";
import { requirePermission } from "@/lib/auth/session";
import {
  addShopBreakAction,
  deleteShopBreakAction,
} from "@/lib/availability/actions";
import { getShopAvailability } from "@/lib/availability/queries";
import { WEEKDAY_LABELS } from "@/lib/availability/types";
import { BusinessProfileForm } from "@/components/settings/business-profile-form";
import { SettingsSection } from "@/components/settings/settings-section";
import { getBusinessProfile } from "@/lib/settings/queries";
import Link from "next/link";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const BANNERS: Record<string, { tone: "ok" | "error"; text: string }> = {
  perfil: { tone: "ok", text: "Perfil da barbearia salvo." },
  horarios: { tone: "ok", text: "Horários de funcionamento salvos." },
  intervalo_criado: { tone: "ok", text: "Intervalo da barbearia adicionado." },
  intervalo_removido: { tone: "ok", text: "Intervalo removido." },
  erro: {
    tone: "error",
    text: "Não foi possível salvar. Verifique os dados e tente novamente.",
  },
  erro_intervalo: {
    tone: "error",
    text: "Intervalo inválido. Confira o dia e os horários.",
  },
};

const REMOVE_BUTTON_CLASS =
  "inline-flex items-center justify-center rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-semibold text-zinc-200 transition-colors hover:border-red-400/60 hover:text-red-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400";

export default async function ConfiguracoesPage({ searchParams }: Props) {
  await requirePermission("settings:manage");
  const [availability, profile, params] = await Promise.all([
    getShopAvailability(),
    getBusinessProfile(),
    searchParams,
  ]);
  const aviso =
    typeof params.aviso === "string" ? BANNERS[params.aviso] : undefined;

  return (
    <>
      <PageHeading
        eyebrow="Sistema"
        title="Configurações"
        description={`Perfil, horários de funcionamento e intervalos gerais da barbearia (fuso ${availability.timeZone}).`}
      />

      <nav
        aria-label="Configurações relacionadas"
        className="mb-6 flex flex-wrap gap-3 text-sm"
      >
        <Link
          href="/configuracoes/notificacoes"
          className="rounded-lg border border-zinc-700 px-3 py-2 font-medium text-zinc-200 transition-colors hover:border-amber-400/60 hover:text-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
        >
          Notificações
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
        <SettingsSection
          id="perfil-barbearia"
          title="Perfil da barbearia"
          description="Nome, contatos, fuso horário e política de cancelamento."
        >
          {profile ? (
            <BusinessProfileForm profile={profile} />
          ) : (
            <p className="text-sm text-zinc-500">
              Configurações da barbearia não encontradas.
            </p>
          )}
        </SettingsSection>

        <SettingsSection
          id="horarios-barbearia"
          title="Horário de funcionamento"
          description="Dias abertos, horários e intervalo entre os horários oferecidos."
        >
          <ShopHoursForm
            hours={availability.hours}
            slotStep={availability.slotStep}
          />
        </SettingsSection>

        <SettingsSection
          id="intervalos-barbearia"
          title="Intervalos gerais"
          description={`${availability.breaks.length} ${availability.breaks.length === 1 ? "intervalo cadastrado" : "intervalos cadastrados"} para toda a barbearia.`}
        >
          <div className="space-y-5">
            {availability.breaks.length === 0 ? (
              <p className="text-sm text-zinc-500">
                Nenhum intervalo geral cadastrado.
              </p>
            ) : (
              <ul className="divide-y divide-zinc-800 rounded-lg border border-zinc-800 bg-zinc-950/40">
                {availability.breaks.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                  >
                    <span className="text-zinc-100">
                      <span className="font-medium">
                        {WEEKDAY_LABELS[item.weekday]}
                      </span>
                      <span className="mx-2 text-zinc-600">·</span>
                      <span className="font-mono text-zinc-300">
                        {item.start} às {item.end}
                      </span>
                    </span>
                    <form action={deleteShopBreakAction.bind(null, item.id)}>
                      <button type="submit" className={REMOVE_BUTTON_CLASS}>
                        Remover
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            )}

            <form
              action={addShopBreakAction}
              className="grid gap-4 border-t border-zinc-800 pt-5 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end"
            >
              <div className="space-y-1.5">
                <label
                  htmlFor="weekday"
                  className="block text-sm font-medium text-zinc-300"
                >
                  Dia
                </label>
                <select
                  id="weekday"
                  name="weekday"
                  className={INPUT_CLASS}
                  defaultValue="1"
                >
                  {WEEKDAY_LABELS.map((label, weekday) => (
                    <option key={label} value={weekday}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="start"
                  className="block text-sm font-medium text-zinc-300"
                >
                  Início
                </label>
                <input
                  id="start"
                  type="time"
                  name="start"
                  required
                  className={INPUT_CLASS}
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="end"
                  className="block text-sm font-medium text-zinc-300"
                >
                  Término
                </label>
                <input
                  id="end"
                  type="time"
                  name="end"
                  required
                  className={INPUT_CLASS}
                />
              </div>
              <SubmitButton label="Adicionar" pendingLabel="Adicionando..." />
            </form>
          </div>
        </SettingsSection>
      </div>
    </>
  );
}
