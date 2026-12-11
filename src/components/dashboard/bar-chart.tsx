import type { ChartPoint } from "@/lib/dashboard/queries";
import { EmptyState } from "@/components/empty-state";
import { BarChart3 } from "lucide-react";

type Props = {
  title: string;
  description: string;
  points: ChartPoint[];
  formatValue: (value: number) => string;
  emptyTitle?: string;
};

const MAX_LABELS = 12;

// Gráfico de barras em CSS: sem dependências, leve e compatível com renderização no servidor.
export function BarChart({ title, description, points, formatValue, emptyTitle = "Sem dados no período" }: Props) {
  const max = Math.max(0, ...points.map((point) => point.value));
  if (points.length === 0 || max === 0) {
    return (
      <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
        <h2 className="font-semibold text-zinc-100">{title}</h2>
        <p className="mb-4 text-sm text-zinc-500">{description}</p>
        <EmptyState icon={BarChart3} title={emptyTitle} description="Nenhum registro encontrado para o filtro selecionado." />
      </section>
    );
  }

  const labelStep = Math.ceil(points.length / MAX_LABELS);
  const summary = points.map((point) => `${point.label}: ${formatValue(point.value)}`).join("; ");

  return (
    <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
      <h2 className="font-semibold text-zinc-100">{title}</h2>
      <p className="mb-5 text-sm text-zinc-500">{description}</p>
      <div role="img" aria-label={`${title}. ${summary}`} className="flex h-56 items-end gap-1.5">
        {points.map((point, index) => {
          const height = Math.max((point.value / max) * 100, point.value > 0 ? 4 : 0);
          return (
            <div key={`${point.label}-${index}`} className="flex h-full min-w-0 flex-1 flex-col justify-end">
              <div
                title={`${point.label}: ${point.detail ?? formatValue(point.value)}`}
                className="group relative w-full rounded-t-md bg-gradient-to-t from-amber-600/70 to-amber-400 transition-colors hover:from-amber-500 hover:to-amber-300"
                style={{ height: `${height}%` }}
              >
                <span className="pointer-events-none absolute -top-6 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded bg-zinc-800 px-1.5 py-0.5 text-xs text-zinc-100 group-hover:block">
                  {formatValue(point.value)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-1.5" aria-hidden="true">
        {points.map((point, index) => (
          <span key={`${point.label}-label-${index}`} className="min-w-0 flex-1 truncate text-center text-[11px] text-zinc-500">
            {index % labelStep === 0 ? point.label : ""}
          </span>
        ))}
      </div>
    </section>
  );
}
