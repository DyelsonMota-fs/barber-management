export default function UsersLoading() {
  return (
    <div role="status" aria-live="polite" className="animate-pulse space-y-6">
      <span className="sr-only">Carregando usuários...</span>
      <div className="h-10 w-64 rounded-lg bg-zinc-800" />
      <div className="h-24 rounded-xl bg-zinc-900" />
      <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900 p-4">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="h-10 rounded-lg bg-zinc-800/70" />
        ))}
      </div>
    </div>
  );
}
