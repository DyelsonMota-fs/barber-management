import type { LucideIcon } from "lucide-react";
type Props = { label: string; value: string; helper: string; icon: LucideIcon };
export function StatCard({ label, value, helper, icon: Icon }: Props) {
  return (
    <article className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
      <div className="mb-4 flex items-center justify-between text-zinc-400">
        <span className="text-sm">{label}</span><Icon size={18}/>
      </div>
      <p className="text-2xl font-semibold">{value}</p>
      <p className="mt-1 text-xs text-zinc-500">{helper}</p>
    </article>
  );
}
