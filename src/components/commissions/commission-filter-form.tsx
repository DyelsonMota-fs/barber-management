import { FIELD_CLASS, LABEL_CLASS } from "@/components/finance/finance-ui";
import { DatePicker } from "@/components/date-picker";
import type {
  CommissionFilters,
  CommissionStatusFilter,
} from "@/lib/commissions/types";

const STATUS_OPTIONS: { value: CommissionStatusFilter; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "pending", label: "Pendentes" },
  { value: "paid", label: "Pagas" },
];

type Props = {
  filters: CommissionFilters;
  barbers: { id: string; name: string }[] | null;
  action: string;
  tab?: string;
};

// Sem barbeiros (perfil barbeiro), o filtro de barbeiro some: a RLS já limita os dados ao próprio barbeiro.
export function CommissionFilterForm({ filters, barbers, action, tab }: Props) {
  return (
    <form
      action={action}
      method="get"
      className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5 lg:items-end"
    >
      {tab ? <input type="hidden" name="aba" value={tab} /> : null}
      {barbers ? (
        <label className="space-y-1.5">
          <span className={LABEL_CLASS}>Barbeiro</span>
          <select
            name="barbeiro"
            defaultValue={filters.barberId}
            className={FIELD_CLASS}
          >
            <option value="">Todos</option>
            {barbers.map((barber) => (
              <option key={barber.id} value={barber.id}>
                {barber.name}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <div className="space-y-1.5">
        <label htmlFor="filtro-de" className={LABEL_CLASS}>
          De
        </label>
        <DatePicker
          id="filtro-de"
          name="de"
          defaultValue={filters.from}
          block
        />
      </div>
      <div className="space-y-1.5">
        <label htmlFor="filtro-ate" className={LABEL_CLASS}>
          Até
        </label>
        <DatePicker
          id="filtro-ate"
          name="ate"
          defaultValue={filters.to}
          block
        />
      </div>
      <label className="space-y-1.5">
        <span className={LABEL_CLASS}>Situação</span>
        <select
          name="status"
          defaultValue={filters.status}
          className={FIELD_CLASS}
        >
          {STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <div>
        <button
          type="submit"
          className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-amber-500 px-4 text-sm font-semibold text-zinc-950 transition hover:bg-amber-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400 sm:w-auto"
        >
          Filtrar
        </button>
      </div>
    </form>
  );
}
