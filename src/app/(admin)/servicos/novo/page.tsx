import { PageHeading } from "@/components/page-heading";
import { ServiceForm } from "@/components/services/service-form";
import { requirePermission } from "@/lib/auth/session";
import { createServiceAction } from "@/lib/services/actions";
import { listServiceCategories } from "@/lib/services/queries";

export default async function NewServicePage() {
  await requirePermission("services:manage");
  const categories = await listServiceCategories();

  return (
    <>
      <PageHeading eyebrow="Catálogo" title="Novo serviço" description="Defina preço e duração. Alterações futuras não mudam atendimentos já realizados." />
      <div className="max-w-3xl">
        <ServiceForm
          mode="create"
          action={createServiceAction}
          defaults={{ name: "", description: "", price: "", durationMinutes: "", category: "", active: true }}
          categories={categories}
          cancelHref="/servicos"
        />
      </div>
    </>
  );
}
