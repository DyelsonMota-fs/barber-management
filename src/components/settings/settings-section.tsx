import type { ReactNode } from "react";

type Props = {
  id: string;
  title: string;
  description?: string;
  defaultOpen?: boolean;
  children: ReactNode;
};

export function SettingsSection({
  id,
  title,
  description,
  defaultOpen = false,
  children,
}: Props) {
  return (
    <details
      id={id}
      open={defaultOpen}
      className="group rounded-xl border border-zinc-800 bg-zinc-900"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-xl p-6 transition-colors hover:bg-zinc-800/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block text-sm font-semibold uppercase tracking-wide text-zinc-300">
            {title}
          </span>
          {description ? (
            <span className="mt-1 block text-sm text-zinc-500">
              {description}
            </span>
          ) : null}
        </span>
        <span
          aria-hidden="true"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-700 text-zinc-400 transition-transform group-open:rotate-180 group-hover:border-amber-400/60 group-hover:text-amber-300"
        >
          <svg
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            className="h-4 w-4"
          >
            <path
              d="M5 8l5 5 5-5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      </summary>
      <div className="border-t border-zinc-800 p-6">{children}</div>
    </details>
  );
}
