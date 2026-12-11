import type { LucideIcon } from "lucide-react";
import { EmptyState } from "./empty-state";
import { PageHeading } from "./page-heading";

type Props = { title: string; description: string; icon: LucideIcon };

export function ModulePlaceholder({ title, description, icon }: Props) {
  return (
    <>
      <PageHeading eyebrow="Em desenvolvimento" title={title} description={description} />
      <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
        <EmptyState
          icon={icon}
          title="Módulo ainda não disponível"
          description="A funcionalidade será implementada em uma etapa futura. A navegação e a estrutura visual já estão prontas."
        />
      </section>
    </>
  );
}
