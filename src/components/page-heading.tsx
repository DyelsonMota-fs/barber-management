type Props = { eyebrow?: string; title: string; description?: string };
export function PageHeading({ eyebrow, title, description }: Props) {
  return (
    <header className="mb-8">
      {eyebrow && <p className="mb-1 text-xs font-medium uppercase tracking-[0.18em] text-amber-400">{eyebrow}</p>}
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {description && <p className="mt-2 text-sm text-zinc-400">{description}</p>}
    </header>
  );
}
