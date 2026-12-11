"use client";

import { useActionState, useEffect, useState } from "react";
import { BarberAvatar } from "@/components/barbers/barber-avatar";
import { FormError } from "@/components/auth/form-field";
import { SubmitButton } from "@/components/auth/submit-button";
import {
  bookAppointmentAction,
  loadSlotsAction,
} from "@/lib/client-portal/actions";
import { formatCurrency, formatDuration } from "@/lib/client-portal/format";
import type {
  BookingCatalog,
  SlotOption,
  SlotsState,
} from "@/lib/client-portal/types";

type Props = { catalog: BookingCatalog };

type SlotsResult = { key: string; state: SlotsState };

const CARD_CLASS =
  "flex w-full items-center gap-4 rounded-2xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60 disabled:cursor-not-allowed disabled:opacity-50";

function cardClass(selected: boolean): string {
  return `${CARD_CLASS} ${
    selected
      ? "border-amber-400 bg-amber-400/10"
      : "border-zinc-800 bg-zinc-900/60 hover:border-zinc-600 hover:bg-zinc-900"
  }`;
}

const SECTION_TITLE =
  "text-sm font-semibold uppercase tracking-wide text-zinc-400";

function todayInTimeZone(timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function formatDateLabel(isoDate: string): string {
  const [year, month, day] = isoDate.split("-");
  return `${day}/${month}/${year}`;
}

type DayOption = { iso: string; weekday: string; day: string; month: string };

// Datas são calculadas em UTC a partir do dia mínimo (já no fuso da barbearia), então não há deslocamento de dia.
function nextDays(fromIso: string, count: number): DayOption[] {
  const [year, month, day] = fromIso.split("-").map(Number);
  const format = (date: Date, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("pt-BR", { ...options, timeZone: "UTC" })
      .format(date)
      .replace(".", "")
      .toUpperCase();
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 1, day + index));
    return {
      iso: date.toISOString().slice(0, 10),
      weekday: format(date, { weekday: "short" }),
      day: String(date.getUTCDate()).padStart(2, "0"),
      month: format(date, { month: "short" }),
    };
  });
}

export function BookingForm({ catalog }: Props) {
  const [barberId, setBarberId] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [date, setDate] = useState("");
  const [selectedStart, setSelectedStart] = useState("");
  const [slotsResult, setSlotsResult] = useState<SlotsResult | null>(null);
  const [bookState, bookFormAction] = useActionState(
    bookAppointmentAction,
    undefined,
  );

  const minDate = todayInTimeZone(catalog.timeZone);
  const days = nextDays(minDate, 14);
  const servicesForBarber = catalog.services.filter((service) =>
    catalog.offers.some(
      (offer) => offer.barberId === barberId && offer.serviceId === service.id,
    ),
  );
  const selectedService = servicesForBarber.find(
    (service) => service.id === serviceId,
  );
  const selectedBarber = catalog.barbers.find(
    (barber) => barber.id === barberId,
  );

  const queryKey =
    barberId && serviceId && date ? `${barberId}|${serviceId}|${date}` : "";
  const currentResult =
    slotsResult && slotsResult.key === queryKey ? slotsResult.state : null;
  const loadingSlots = queryKey !== "" && currentResult === null;

  useEffect(() => {
    if (!queryKey) return;
    let cancelled = false;
    loadSlotsAction({ barberId, serviceId, date }).then((state) => {
      if (!cancelled) setSlotsResult({ key: queryKey, state });
    });
    return () => {
      cancelled = true;
    };
    // queryKey resume os três campos; listá-los separadamente geraria recargas desnecessárias.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryKey]);

  const slots: SlotOption[] =
    currentResult && "slots" in currentResult ? currentResult.slots : [];
  const slotsError =
    currentResult && "error" in currentResult ? currentResult.error : undefined;

  function handleBarberChange(value: string) {
    setBarberId(value);
    setSelectedStart("");
    if (
      !catalog.offers.some(
        (offer) => offer.barberId === value && offer.serviceId === serviceId,
      )
    ) {
      setServiceId("");
    }
  }

  function handleServiceChange(value: string) {
    setServiceId(value);
    setSelectedStart("");
  }

  function handleDateChange(value: string) {
    setDate(value);
    setSelectedStart("");
  }

  if (catalog.barbers.length === 0 || catalog.services.length === 0) {
    return (
      <p className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-6 text-sm text-zinc-400">
        Nenhum barbeiro ou serviço disponível para agendamento no momento.
      </p>
    );
  }

  return (
    <form
      action={bookFormAction}
      className="mx-auto grid w-full max-w-5xl gap-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start"
    >
      <div className="space-y-8">
        <section aria-labelledby="step-barber" className="space-y-3">
          <h2 id="step-barber" className={SECTION_TITLE}>
            1. Barbeiro
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {catalog.barbers.map((barber) => {
              const selected = barber.id === barberId;
              return (
                <button
                  key={barber.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => handleBarberChange(barber.id)}
                  className={cardClass(selected)}
                >
                  <BarberAvatar
                    name={barber.displayName}
                    photoUrl={barber.photoUrl}
                    size="lg"
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-base font-semibold text-zinc-50">
                      {barber.displayName}
                    </span>
                    {barber.bio ? (
                      <span className="mt-1 line-clamp-2 block text-xs text-zinc-400">
                        {barber.bio}
                      </span>
                    ) : null}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section aria-labelledby="step-service" className="space-y-3">
          <h2 id="step-service" className={SECTION_TITLE}>
            2. Serviço
          </h2>
          {!barberId ? (
            <p className="rounded-xl border border-dashed border-zinc-700 px-4 py-6 text-center text-sm text-zinc-500">
              Escolha um barbeiro para ver os serviços.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {servicesForBarber.map((service) => {
                const selected = service.id === serviceId;
                return (
                  <button
                    key={service.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => handleServiceChange(service.id)}
                    className={`${cardClass(selected)} flex-col items-start gap-2`}
                  >
                    <span className="flex w-full items-start justify-between gap-3">
                      <span className="text-base font-semibold text-zinc-50">
                        {service.name}
                      </span>
                      <span className="shrink-0 text-base font-semibold text-amber-300">
                        {formatCurrency(service.price)}
                      </span>
                    </span>
                    <span className="text-xs text-zinc-400">
                      {formatDuration(service.durationMinutes)}
                    </span>
                    {service.description ? (
                      <span className="text-xs text-zinc-500">
                        {service.description}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section aria-labelledby="step-date" className="space-y-3">
          <h2 id="step-date" className={SECTION_TITLE}>
            3. Data
          </h2>
          <div
            role="group"
            aria-label="Escolha a data"
            className="flex gap-2 overflow-x-auto pb-2"
          >
            {days.map((option) => {
              const selected = option.iso === date;
              return (
                <button
                  key={option.iso}
                  type="button"
                  aria-pressed={selected}
                  disabled={!serviceId}
                  onClick={() => handleDateChange(option.iso)}
                  className={`flex min-w-[4.5rem] flex-1 flex-col items-center rounded-lg border px-2 py-3 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60 disabled:cursor-not-allowed disabled:opacity-40 ${
                    selected
                      ? "border-amber-400 bg-amber-400 text-zinc-950"
                      : "border-zinc-700 bg-zinc-950 text-zinc-300 hover:border-amber-400/60 hover:text-amber-200"
                  }`}
                >
                  <span className="text-[11px] font-semibold tracking-wide">
                    {option.weekday}
                  </span>
                  <span className="my-1 text-xl font-bold">{option.day}</span>
                  <span className="text-[11px] font-semibold tracking-wide">
                    {option.month}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section aria-labelledby="step-time" className="space-y-3">
          <h2 id="step-time" className={SECTION_TITLE}>
            4. Horário
          </h2>
          {!queryKey ? (
            <p className="rounded-xl border border-dashed border-zinc-700 px-4 py-6 text-center text-sm text-zinc-500">
              Escolha o barbeiro, o serviço e a data para ver os horários
              livres.
            </p>
          ) : loadingSlots ? (
            <p
              role="status"
              className="px-4 py-6 text-center text-sm text-zinc-400"
            >
              Carregando horários...
            </p>
          ) : slotsError ? (
            <FormError message={slotsError} />
          ) : slots.length === 0 ? (
            <p className="rounded-xl border border-dashed border-zinc-700 px-4 py-6 text-center text-sm text-zinc-500">
              Nenhum horário disponível nesta data. Tente outro dia.
            </p>
          ) : (
            <fieldset className="space-y-2">
              <legend className="sr-only">Horário</legend>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {slots.map((slot) => (
                  <label key={slot.startAt} className="cursor-pointer">
                    <input
                      type="radio"
                      name="slot"
                      value={slot.startAt}
                      checked={selectedStart === slot.startAt}
                      onChange={() => setSelectedStart(slot.startAt)}
                      className="peer sr-only"
                      required
                    />
                    <span className="block rounded-md border border-zinc-700 bg-zinc-950 px-2 py-3 text-center font-mono text-sm font-medium text-zinc-200 transition-colors hover:border-amber-400/60 hover:text-amber-200 peer-checked:border-amber-400 peer-checked:bg-amber-400/10 peer-checked:text-amber-300 peer-focus-visible:ring-2 peer-focus-visible:ring-amber-400">
                      {slot.label}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}
        </section>
      </div>

      <aside
        aria-label="Resumo do agendamento"
        className="space-y-5 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 sm:p-6 lg:sticky lg:top-6"
      >
        <h2 className="text-base font-semibold text-zinc-50">
          Resumo do agendamento
        </h2>

        {selectedBarber ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-4 text-center">
            <BarberAvatar
              name={selectedBarber.displayName}
              photoUrl={selectedBarber.photoUrl}
              size="lg"
            />
            <div>
              <p className="font-semibold text-zinc-50">
                {selectedBarber.displayName}
              </p>
              {selectedBarber.bio ? (
                <p className="mt-1 text-xs text-zinc-400">
                  {selectedBarber.bio}
                </p>
              ) : null}
            </div>
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-zinc-700 px-4 py-6 text-center text-sm text-zinc-500">
            Nenhum barbeiro escolhido.
          </p>
        )}

        <dl className="divide-y divide-zinc-800 text-sm">
          <div className="flex justify-between gap-4 py-2.5">
            <dt className="text-zinc-400">Serviço</dt>
            <dd className="text-right font-medium text-zinc-100">
              {selectedService?.name ?? "—"}
            </dd>
          </div>
          <div className="flex justify-between gap-4 py-2.5">
            <dt className="text-zinc-400">Data</dt>
            <dd className="text-right font-medium text-zinc-100">
              {date ? formatDateLabel(date) : "—"}
            </dd>
          </div>
          <div className="flex justify-between gap-4 py-2.5">
            <dt className="text-zinc-400">Horário</dt>
            <dd className="text-right font-medium text-zinc-100">
              {selectedStart
                ? (slots.find((slot) => slot.startAt === selectedStart)
                    ?.label ?? "—")
                : "—"}
            </dd>
          </div>
          <div className="flex justify-between gap-4 py-2.5">
            <dt className="text-zinc-400">Valor</dt>
            <dd className="text-right font-semibold text-amber-300">
              {selectedService ? formatCurrency(selectedService.price) : "—"}
            </dd>
          </div>
        </dl>

        <input type="hidden" name="barber_id" value={barberId} />
        <input type="hidden" name="service_id" value={serviceId} />
        <input type="hidden" name="start_at" value={selectedStart} />

        <FormError message={bookState?.error} />

        <SubmitButton
          label="Confirmar agendamento"
          pendingLabel="Agendando..."
          disabled={!selectedStart}
        />
        <p className="text-xs text-zinc-500">
          O pagamento é feito na barbearia. Cancelamentos são aceitos até 24
          horas antes do horário.
        </p>
      </aside>
    </form>
  );
}
