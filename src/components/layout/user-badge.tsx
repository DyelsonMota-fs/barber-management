export type CurrentUser = { name: string; role: string };

export function UserBadge({ user }: { user: CurrentUser }) {
  const initials = user.name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  return (
    <div className="flex items-center gap-3 rounded-full border border-zinc-800 bg-zinc-900/60 py-1 pl-1 pr-3">
      <span
        aria-hidden="true"
        className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-500/15 text-xs font-semibold text-amber-300 ring-1 ring-amber-500/30"
      >
        {initials}
      </span>
      <div className="hidden leading-tight sm:block">
        <p className="text-sm font-medium text-zinc-100">{user.name}</p>
        <p className="text-[11px] text-zinc-500">{user.role}</p>
      </div>
    </div>
  );
}
