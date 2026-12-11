"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { SubmitButton } from "@/components/auth/submit-button";
import { DatePicker } from "@/components/date-picker";
import { FormError, FormField } from "@/components/auth/form-field";
import { formatCurrency, formatDuration } from "@/lib/client-portal/format";
import type {
  BookingCatalog,
  SlotOption,
  SlotsState,
} from "@/lib/client-portal/types";
import {
  createPublicBookingAction,
  loadPublicSlotsAction,
  type PublicBookingState,
} from "@/lib/public-booking/actions";

type Props = { catalog: BookingCatalog };

type SlotsResult = { key: string; state: SlotsState };

const FIELD_CLASS =
  "w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-3 text-base text-zinc-100 transition-colors hover:border-zinc-600 focus-visible:border-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm";

const SECTION_CLASS =
  "space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5";

function todayInTimeZone(timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function PublicBookingForm({ catalog }: Props) {
  const [serviceId, setServiceId] = useState("");
  const [barberId, setBarberId] = useState("");
  const [date, setDate] = useState("");
  const [selectedStart, setSelectedStart] = useState("");
  const [slotsResult, setSlotsResult] = useState<SlotsResult | null>(null);
  const [bookState, bookFormAction] = useActionState<
    PublicBookingState,
    FormData
  >(createPublicBookingAction, undefined);

  const minDate = todayInTimeZone(catalog.timeZone);
  const barbersForService = catalog.barbers.filter((barber) =>
    catalog.offers.some(
      (offer) => offer.barberId === barber.id && offer.serviceId === serviceId,
    ),
  );
  const selectedService = catalog.services.find(
    (service) => service.id === serviceId,
  );

  const queryKey = serviceId && date ? `${serviceId}|${barberId}|${date}` : "";
  const currentResult =
    slotsResult && slotsResult.key === queryKey ? slotsResult.state : null;
  const loadingSlots = queryKey !== "" && currentResult === null;

  useEffect(() => {
    if (!queryKey) return;
    let cancelled = false;
    loadPublicSlotsAction({ serviceId, barberId, date }).then((state) => {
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

  if (bookState?.confirmation) {
    const { confirmation } = bookState;
    return (
      <section
        aria-labelledby="confirmacao"
        className="space-y-5 rounded-2xl border border-amber-400/40 bg-zinc-900/70 p-6"
      >
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-widest text-amber-400">
            Agendamento confirmado
          </p>
          <h2 id="confirmacao" className="text-xl font-semibold text-zinc-100">
            Até breve!
          </h2>
        </div>
        <dl className="grid gap-3 text-sm">
          <div>
            <dt className="text-zinc-500">Serviço</dt>
            <dd className="text-zinc-100">{confirmation.serviceName}</dd>
          </div>
          <div>
            <dt className="text-zinc-500">Profissional</dt>
            <dd className="text-zinc-100">{confirmation.barberName}</dd>
          </div>
          <div>
            <dt className="text-zinc-500">Quando</dt>
            <dd className="text-zinc-100">{confirmation.whenLabel}</dd>
          </div>
          <div>
            <dt className="text-zinc-500">Valor</dt>
            <dd className="text-zinc-100">
              {formatCurrency(confirmation.price)}
            </dd>
          </div>
        </dl>
        <p className="text-xs text-zinc-500">
          O pagamento é feito na barbearia.
        </p>
        <Link
          href="/reservar"
          className="inline-flex min-h-11 items-center rounded-lg border border-zinc-700 px-4 text-sm text-zinc-200 transition-colors hover:border-amber-400/60 hover:text-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40"
        >
          Fazer outro agendamento
        </Link>
      </section>
    );
  }

  if (catalog.services.length === 0) {
    return (
      <p className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-6 text-sm text-zinc-400">
        Nenhum serviço disponível para agendamento online no momento.
      </p>
    );
  }

  function handleServiceChange(value: string) {
    setServiceId(value);
    setSelectedStart("");
    if (
      !catalog.offers.some(
        (offer) => offer.barberId === barberId && offer.serviceId === value,
      )
    )
      setBarberId("");
  }

  function handleBarberChange(value: string) {
    setBarberId(value);
    setSelectedStart("");
  }

  function handleDateChange(value: string) {
    setDate(value);
    setSelectedStart("");
  }

  return (
    <form action={bookFormAction} className="space-y-5">
      <div className={SECTION_CLASS}>
        <h2 className="text-sm font-medium text-zinc-300">
          1. Serviço e profissional
        </h2>
        <div className="space-y-1.5">
          <label htmlFor="service" className="block text-sm text-zinc-400">
            Serviço
          </label>
          <select
            id="service"
            className={FIELD_CLASS}
            value={serviceId}
            onChange={(event) => handleServiceChange(event.target.value)}
            required
          >
            <option value="">Selecione um serviço</option>
            {catalog.services.map((service) => (
              <option key={service.id} value={service.id}>
                {service.name} · {formatCurrency(service.price)}
              </option>
            ))}
          </select>
          {selectedService ? (
            <p className="text-xs text-zinc-500">
              Duração de {formatDuration(selectedService.durationMinutes)}
              {selectedService.description
                ? ` · ${selectedService.description}`
                : ""}
            </p>
          ) : null}
        </div>
        <div className="space-y-1.5">
          <label htmlFor="barber" className="block text-sm text-zinc-400">
            Profissional
          </label>
          <select
            id="barber"
            className={FIELD_CLASS}
            value={barberId}
            onChange={(event) => handleBarberChange(event.target.value)}
            disabled={!serviceId}
          >
            <option value="">Qualquer profissional disponível</option>
            {barbersForService.map((barber) => (
              <option key={barber.id} value={barber.id}>
                {barber.displayName}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className={SECTION_CLASS}>
        <h2 className="text-sm font-medium text-zinc-300">2. Data e horário</h2>
        <div className="space-y-1.5">
          <label htmlFor="date" className="block text-sm text-zinc-400">
            Data
          </label>
          <DatePicker
            id="date"
            value={date}
            onChange={handleDateChange}
            minKey={minDate}
            disabled={!serviceId}
            block
          />{" "}
        </div>

        {!queryKey ? (
          <p className="rounded-lg border border-dashed border-zinc-700 px-4 py-6 text-center text-sm text-zinc-500">
            Escolha o serviço e a data para ver os horários.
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
          <p className="rounded-lg border border-dashed border-zinc-700 px-4 py-6 text-center text-sm text-zinc-500">
            Nenhum horário disponível nesta data. Tente outro dia.
          </p>
        ) : (
          <fieldset className="space-y-2">
            <legend className="text-sm text-zinc-400">Horários livres</legend>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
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
                  <span className="flex min-h-11 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-950 px-2 text-sm text-zinc-200 transition-colors hover:border-amber-400/60 hover:text-amber-200 peer-checked:border-amber-400 peer-checked:bg-amber-400/10 peer-checked:text-amber-300 peer-focus-visible:ring-2 peer-focus-visible:ring-amber-400">
                    {slot.label}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
      </div>

      <div className={SECTION_CLASS}>
        <h2 className="text-sm font-medium text-zinc-300">3. Seus dados</h2>
        <FormField
          label="Nome completo"
          name="name"
          required
          autoComplete="name"
          maxLength={120}
        />
        <FormField
          label="Telefone com DDD"
          name="phone"
          type="tel"
          inputMode="tel"
          required
          autoComplete="tel"
          placeholder="(81) 90000-0000"
        />
        <FormField
          label="E-mail"
          name="email"
          type="email"
          required
          autoComplete="email"
        />
        <div className="space-y-1.5">
          <label htmlFor="notes" className="block text-sm text-zinc-400">
            Observações (opcional)
          </label>
          <textarea
            id="notes"
            name="notes"
            rows={3}
            maxLength={500}
            className={FIELD_CLASS}
          />
        </div>

        {/* Campo oculto para robôs: não deve ser preenchido por pessoas. */}
        <div hidden>
          <label htmlFor="website">Site</label>
          <input
            id="website"
            name="website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
          />
        </div>
      </div>

      <input type="hidden" name="service_id" value={serviceId} />
      <input type="hidden" name="barber_id" value={barberId} />
      <input type="hidden" name="start_at" value={selectedStart} />

      <FormError message={bookState?.error} />

      <SubmitButton
        label="Confirmar agendamento"
        pendingLabel="Confirmando..."
        disabled={!selectedStart}
      />
      <p className="text-center text-xs text-zinc-500">
        O pagamento é feito na barbearia.
      </p>
    </form>
  );
}
