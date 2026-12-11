import type { FinancialReport } from "./types";

export type DerivedMetrics = {
  ticket: number | null;
  cancellationRate: number | null;
  operatingResult: number | null;
  netReceived: number;
  attendances: number;
};

function ratio(part: number, whole: number): number | null {
  return whole > 0 ? part / whole : null;
}

// Indicadores derivados das somas da RPC. Despesas nulas (filtros de barbeiro/serviço/status) tornam o resultado operacional indisponível.
export function deriveMetrics(report: FinancialReport): DerivedMetrics {
  const { appointments, revenue } = report;
  const attempted = appointments.completed + appointments.cancelled + appointments.noShow;
  return {
    ticket: ratio(revenue.gross, appointments.completed),
    cancellationRate: ratio(appointments.cancelled, attempted),
    operatingResult:
      revenue.expenses === null ? null : revenue.gross - revenue.refunds - revenue.expenses,
    netReceived: revenue.received - revenue.refunds,
    attendances: appointments.completed,
  };
}
