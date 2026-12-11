import type { LucideIcon } from "lucide-react";

type Props = { icon: LucideIcon; title: string; description: string };

export function EmptyState({ icon: Icon, title, description }: Props) {
  return (
    <div className="rounded-xl border border-dashed border-zinc-700 px-6 py-12 text-center">
      <Icon className="mx-auto mb-3 text-zinc-600" size={28} aria-hidden="true" />
      <p className="text-sm font-medium text-zinc-300">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-xs text-zinc-500">{description}</p>
    </div>
  );
}
