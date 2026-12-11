"use client";

import { Printer } from "lucide-react";

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-zinc-700 px-4 text-sm font-medium text-zinc-200 transition hover:border-amber-500/60 hover:text-amber-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400 print:hidden"
    >
      <Printer className="h-4 w-4" aria-hidden="true" />
      Imprimir
    </button>
  );
}
