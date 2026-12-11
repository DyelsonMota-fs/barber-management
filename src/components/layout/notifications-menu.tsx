"use client";

import { Bell } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export type AppNotification = {
  id: string;
  title: string;
  description: string;
};

type Props = { notifications?: AppNotification[] };

export function NotificationsMenu({ notifications = [] }: Props) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="true"
        aria-controls="notifications-panel"
        aria-label={
          notifications.length > 0
            ? `Notificações (${notifications.length})`
            : "Notificações"
        }
        className="relative rounded-lg p-2 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
      >
        <Bell size={19} aria-hidden="true" />
        {notifications.length > 0 && (
          <span
            aria-hidden="true"
            className="absolute right-1 top-1 flex h-2 w-2 rounded-full bg-amber-400 ring-2 ring-zinc-950"
          />
        )}
      </button>

      {open && (
        <div
          id="notifications-panel"
          className="absolute right-0 z-40 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900 shadow-2xl"
        >
          <div className="border-b border-zinc-800 px-4 py-3">
            <h2 className="text-sm font-semibold text-zinc-100">
              Notificações
            </h2>
          </div>
          {notifications.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-zinc-500">
              Nenhuma notificação no momento.
            </p>
          ) : (
            <ul className="max-h-80 divide-y divide-zinc-800 overflow-y-auto">
              {notifications.map((item) => (
                <li
                  key={item.id}
                  className="px-4 py-3 transition-colors hover:bg-zinc-800/50"
                >
                  <p className="text-sm font-medium text-zinc-100">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    {item.description}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
