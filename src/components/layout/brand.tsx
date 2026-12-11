import { Scissors } from "lucide-react";

export function Brand() {
  return (
    <div className="flex items-center gap-3">
      <div className="rounded-xl bg-gradient-to-br from-amber-300 to-amber-500 p-2 text-zinc-950 shadow-lg shadow-amber-500/10">
        <Scissors size={20} aria-hidden="true" />
      </div>
      <div className="leading-tight">
        <p className="font-semibold tracking-wide text-zinc-100">JR&apos;S</p>
        <p className="text-[11px] uppercase tracking-[0.2em] text-zinc-500">
          Barber
        </p>
      </div>
    </div>
  );
}
