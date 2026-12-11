import Link from "next/link";
import {
  BarberCommissionForm,
  DefaultCommissionForm,
} from "@/components/commissions/commission-config-forms";
import { CommissionFilterForm } from "@/components/commissions/commission-filter-form";
import {
  CommissionTable,
  PayoutTable,
} from "@/components/commissions/commission-tables";
import { PayoutForm } from "@/components/commissions/payout-form";
import { PageHeading } from "@/components/page-heading";
import { hasPermission } from "@/lib/auth/permissions";
import { requirePermission } from "@/lib/auth/session";
import { formatCurrency } from "@/lib/client-portal/format";
import { getBusinessTimeZone } from "@/lib/client-portal/queries";
import {
  getCommissionConfig,
  getCommissionTotals,
  listCommissions,
  listPayouts,
  listPendingCommissions,
} from "@/lib/commissions/queries";
import type { CommissionTotal } from "@/lib/commissions/types";
import {
  filtersToSearchParams,
  parseCommissionFilters,
  resolvePeriod,
} from "@/lib/commissions/validation";

// Lista limitada a LIST_LIMIT em queries.ts; acima disso o relatório mostra um aviso.
const LIST_LIMIT = 200;

const PANEL_CLASS =
  "space-y-4 rounded-xl border border-zinc-800 bg-zinc-900 p-6";

function StatCard({
  label,
  value,
  hint,
  tone = "neutral",
}: {
  label: string;
  value: string;
  hint: string;
  tone?: "neutral" | "positive" | "accent";
}) {
  const valueClass = {
    neutral: "text-zinc-100",
    positive: "text-emerald-300",
    accent: "text-amber-300",
  }[tone];
  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
      <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
        {label}
      </p>
      <p className={`mt-2 font-mono text-2xl font-semibold ${valueClass}`}>
        {value}
      </p>
      <p className="mt-1 text-xs text-zinc-500">{hint}</p>
    </div>
  );
}

function sumFor(totals: CommissionTotal[], status: CommissionTotal["status"]) {
  return (
    totals.find((item) => item.status === status) ?? {
      status,
      total: 0,
      count: 0,
    }
  );
}

const TABS = [
  { key: "comissoes", label: "Comissões" },
  { key: "repasses", label: "Repasses" },
  { key: "percentuais", label: "Percentuais" },
] as const;

type Tab = (typeof TABS)[number]["key"];

function parseTab(value: string | string[] | undefined): Tab {
  const raw = Array.isArray(value) ? value[0] : value;
  return TABS.find((item) => item.key === raw)?.key ?? "comissoes";
}

export default async function ComissoesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await requirePermission("commissions:view");
  const canManage = hasPermission(profile.role, "commissions:manage");
  const rawParams = await searchParams;
  const filters = parseCommissionFilters(rawParams);
  const requestedTab = parseTab(rawParams.aba);
  const tab: Tab =
    requestedTab === "percentuais" && !canManage ? "comissoes" : requestedTab;
  const visibleTabs = canManage
    ? TABS
    : TABS.filter((item) => item.key !== "percentuais");
  const timeZone = await getBusinessTimeZone();
  const period = resolvePeriod(filters, timeZone);

  const [items, totals, payouts, config, pending] = await Promise.all([
    listCommissions(filters, period),
    getCommissionTotals(filters.barberId, period),
    listPayouts(filters, period),
    canManage ? getCommissionConfig() : Promise.resolve(null),
    canManage ? listPendingCommissions("") : Promise.resolve([]),
  ]);

  const pendingTotal = sumFor(totals, "pending");
  const paidTotal = sumFor(totals, "paid");
  const cancelledTotal = sumFor(totals, "cancelled");
  const query = filtersToSearchParams(filters);
  const reportHref = `/comissoes/relatorio${query ? `?${query}` : ""}`;

  return (
    <>
      <PageHeading
        eyebrow="Comissões"
        title="Comissões dos barbeiros"
        description="Comissões geradas por atendimentos concluídos com pagamento confirmado. Cada barbeiro vê somente as próprias."
      />

      <nav aria-label="Seções de comissões" className="mb-8 overflow-x-auto">
        <div className="inline-flex gap-1 rounded-xl border border-zinc-800 bg-zinc-900 p-1">
          {visibleTabs.map(({ key, label }) => {
            const active = key === tab;
            const params = new URLSearchParams(query);
            params.set("aba", key);
            return (
              <Link
                key={key}
                href={`/comissoes?${params.toString()}`}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-11 items-center whitespace-nowrap rounded-lg px-4 text-sm font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400 ${
                  active
                    ? "bg-amber-400 text-zinc-950"
                    : "text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100"
                }`}
              >
                {label}
              </Link>
            );
          })}
        </div>
      </nav>

      <div className="space-y-8">
        {tab !== "percentuais" ? (
          <section
            aria-labelledby="filtros-title"
            className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900 p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2
                id="filtros-title"
                className="text-sm font-semibold text-zinc-200"
              >
                Filtros
              </h2>
              <Link
                href={reportHref}
                className="inline-flex min-h-11 items-center rounded-lg border border-zinc-700 px-4 text-sm font-medium text-zinc-200 transition hover:border-amber-500/60 hover:text-amber-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                Relatório individual
              </Link>
            </div>
            <CommissionFilterForm
              filters={filters}
              barbers={
                config
                  ? config.barbers.map((barber) => ({
                      id: barber.id,
                      name: barber.name,
                    }))
                  : null
              }
              action="/comissoes"
              tab={tab}
            />
            <p className="text-xs text-zinc-500">
              O período considera a data de criação da comissão. Repasses são
              filtrados pela data do pagamento.
            </p>
          </section>
        ) : null}

        {tab === "comissoes" ? (
          <>
            <section aria-labelledby="resumo-title" className="space-y-3">
              <h2
                id="resumo-title"
                className="text-sm font-semibold text-zinc-200"
              >
                Resumo do período
              </h2>
              <div className="grid gap-4 sm:grid-cols-3">
                <StatCard
                  label="Pendentes de repasse"
                  value={formatCurrency(pendingTotal.total)}
                  hint={`${pendingTotal.count} comissões aguardando pagamento`}
                  tone="accent"
                />
                <StatCard
                  label="Pagas"
                  value={formatCurrency(paidTotal.total)}
                  hint={`${paidTotal.count} comissões já repassadas`}
                  tone="positive"
                />
                <StatCard
                  label="Canceladas"
                  value={String(cancelledTotal.count)}
                  hint="Não entram em repasses"
                />
              </div>
            </section>

            <section aria-labelledby="lista-title" className="space-y-3">
              <h2
                id="lista-title"
                className="text-sm font-semibold text-zinc-200"
              >
                Comissões
              </h2>
              <CommissionTable items={items} timeZone={timeZone} />
              {items.length >= LIST_LIMIT ? (
                <p className="text-xs text-zinc-500">
                  Exibindo as {LIST_LIMIT} comissões mais recentes. Refine o
                  período para ver as demais.
                </p>
              ) : null}
            </section>
          </>
        ) : null}

        {tab === "percentuais" && config ? (
          <section aria-labelledby="config-title" className={PANEL_CLASS}>
            <div className="space-y-1">
              <h2
                id="config-title"
                className="text-sm font-semibold text-zinc-200"
              >
                Percentuais
              </h2>
              <p className="text-xs text-zinc-500">
                Ordem de aplicação: barbeiro e serviço, depois barbeiro, depois
                serviço, depois o padrão. Mudanças não alteram comissões já
                geradas.
              </p>
            </div>
            <div className="grid gap-8 lg:grid-cols-2">
              <div className="flex flex-col gap-3">
                <h3 className="text-sm font-medium text-zinc-300">
                  Padrão da barbearia
                </h3>
                <DefaultCommissionForm current={config.defaultPercentage} />
              </div>
              <div className="flex flex-col gap-3">
                <h3 className="text-sm font-medium text-zinc-300">
                  Percentual por barbeiro
                </h3>
                <BarberCommissionForm barbers={config.barbers} />
              </div>
            </div>
          </section>
        ) : null}

        {tab === "repasses" && config ? (
          <section aria-labelledby="repasse-title" className={PANEL_CLASS}>
            <div className="space-y-1">
              <h2
                id="repasse-title"
                className="text-sm font-semibold text-zinc-200"
              >
                Registrar repasse
              </h2>
              <p className="text-xs text-zinc-500">
                Só comissões pendentes podem ser pagas, e cada uma entra em um
                único repasse. Pagamento em dinheiro sai do caixa aberto.
              </p>
            </div>
            <PayoutForm
              barbers={config.barbers}
              pending={pending}
              timeZone={timeZone}
            />
          </section>
        ) : null}

        {tab === "repasses" ? (
          <section aria-labelledby="repasses-title" className="space-y-3">
            <h2
              id="repasses-title"
              className="text-sm font-semibold text-zinc-200"
            >
              Histórico de repasses
            </h2>
            <PayoutTable items={payouts} timeZone={timeZone} />
          </section>
        ) : null}
      </div>
    </>
  );
}
