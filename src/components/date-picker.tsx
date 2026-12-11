"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  buildMonthGrid,
  formatMonthTitle,
  WEEKDAY_LABELS,
} from "@/lib/appointments/calendar";

type Props = {
  id?: string;
  name?: string;
  /** Valor controlado ("AAAA-MM-DD"; vazio = sem data). */
  value?: string;
  /** Valor inicial quando não for controlado. */
  defaultValue?: string;
  onChange?: (dateKey: string) => void;
  /** Data de hoje no fuso da barbearia. Sem ela, usa o dia local do navegador. */
  todayKey?: string;
  minKey?: string;
  maxKey?: string;
  /** Envia o formulário pai ao escolher um dia (filtros em GET). */
  autoSubmit?: boolean;
  /** Ocupa a largura total do contêiner (campos de formulário). */
  block?: boolean;
  disabled?: boolean;
  placeholder?: string;
  "aria-label"?: string;
  invalid?: boolean;
  "aria-describedby"?: string;
};

const NAV_ICON_BUTTON =
  "inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40";

function shiftMonth(dateKey: string, direction: 1 | -1): string {
  const [year, month] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1 + direction, 1))
    .toISOString()
    .slice(0, 10);
}

function localTodayKey(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function formatTrigger(dateKey: string): string {
  const text = new Intl.DateTimeFormat("pt-BR", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${dateKey}T12:00:00Z`));
  return text.replace(".", "");
}

// Campo de data próprio: o seletor nativo do navegador não acompanha o tema escuro.
export function DatePicker({
  id,
  name,
  value,
  defaultValue = "",
  onChange,
  todayKey,
  minKey,
  maxKey,
  autoSubmit = false,
  block = false,
  disabled = false,
  placeholder = "Escolher data",
  "aria-label": ariaLabel,
  invalid = false,
  "aria-describedby": ariaDescribedBy,
}: Props) {
  const isControlled = value !== undefined;
  const [internal, setInternal] = useState(defaultValue);
  const selected = isControlled ? value : internal;
  const [viewMonth, setViewMonth] = useState(
    selected || (todayKey ?? localTodayKey()),
  );
  const [open, setOpen] = useState(false);
  const hiddenRef = useRef<HTMLInputElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const today = todayKey ?? localTodayKey();

  useEffect(() => {
    if (!open) return;
    function handlePointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  function isBlocked(date: string): boolean {
    return (
      (minKey !== undefined && date < minKey) ||
      (maxKey !== undefined && date > maxKey)
    );
  }

  function choose(date: string) {
    if (isBlocked(date)) return;
    if (!isControlled) setInternal(date);
    setOpen(false);
    onChange?.(date);
    if (autoSubmit && hiddenRef.current) {
      // Atualiza o campo antes de enviar: o estado do React ainda não foi aplicado ao DOM.
      hiddenRef.current.value = date;
      buttonRef.current?.form?.requestSubmit();
    }
  }

  function toggle() {
    setViewMonth(selected || today);
    setOpen((current) => !current);
  }

  const weeks = buildMonthGrid(viewMonth);
  const todayBlocked = isBlocked(today);

  return (
    <div
      ref={containerRef}
      className={block ? "relative w-full" : "relative inline-block"}
    >
      {name ? (
        <input ref={hiddenRef} type="hidden" name={name} value={selected} />
      ) : null}
      <button
        ref={buttonRef}
        id={id}
        type="button"
        onClick={toggle}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        aria-describedby={ariaDescribedBy}
        className={`${block ? "flex w-full" : "inline-flex min-w-[10.5rem]"} items-center justify-between gap-3 rounded-lg border bg-zinc-950 px-3 py-2.5 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40 disabled:cursor-not-allowed disabled:opacity-50 ${
          invalid
            ? "border-red-400/60"
            : "border-zinc-700 hover:border-zinc-600 focus-visible:border-amber-400"
        } ${selected ? "text-zinc-100" : "text-zinc-500"}`}
      >
        <span>{selected ? formatTrigger(selected) : placeholder}</span>
        <span aria-hidden="true" className="text-zinc-500">
          ▾
        </span>
      </button>

      {open ? (
        <div
          id={panelId}
          role="dialog"
          aria-label="Escolher data"
          className="absolute left-0 top-full z-30 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-zinc-800 bg-zinc-900 p-3 shadow-2xl shadow-black/50"
        >
          <div className="mb-2 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setViewMonth(shiftMonth(viewMonth, -1))}
              aria-label="Mês anterior"
              className={NAV_ICON_BUTTON}
            >
              ‹
            </button>
            <span className="text-sm font-semibold text-zinc-100">
              {formatMonthTitle(viewMonth)}
            </span>
            <button
              type="button"
              onClick={() => setViewMonth(shiftMonth(viewMonth, 1))}
              aria-label="Próximo mês"
              className={NAV_ICON_BUTTON}
            >
              ›
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 pb-1 text-center text-[11px] font-medium uppercase text-zinc-500">
            {WEEKDAY_LABELS.map((label) => (
              <span key={label} aria-hidden="true">
                {label}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {weeks.flat().map((cell) => {
              const isSelected = cell.date === selected;
              const isToday = cell.date === today;
              const blocked = isBlocked(cell.date);
              return (
                <button
                  key={cell.date}
                  type="button"
                  onClick={() => choose(cell.date)}
                  disabled={blocked}
                  aria-pressed={isSelected}
                  aria-label={cell.date}
                  className={`h-9 rounded-lg text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/50 ${
                    isSelected
                      ? "bg-amber-400 font-semibold text-zinc-950"
                      : blocked
                        ? "cursor-not-allowed text-zinc-700"
                        : isToday
                          ? "text-amber-300 ring-1 ring-inset ring-amber-400/50 hover:bg-zinc-800"
                          : cell.inMonth
                            ? "text-zinc-200 hover:bg-zinc-800"
                            : "text-zinc-600 hover:bg-zinc-800/60 hover:text-zinc-400"
                  }`}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex justify-end border-t border-zinc-800 pt-2">
            <button
              type="button"
              onClick={() => choose(today)}
              disabled={todayBlocked}
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-amber-300 transition-colors hover:bg-amber-400/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40 disabled:cursor-not-allowed disabled:text-zinc-600 disabled:hover:bg-transparent"
            >
              Hoje
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
