import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeading } from "@/components/page-heading";
import { ServiceForm } from "@/components/services/service-form";
import { requirePermission } from "@/lib/auth/session";
import { updateServiceAction } from "@/lib/services/actions";
import { listServiceCategories, getServiceDetail } from "@/lib/services/queries";
import { isUuid } from "@/lib/services/validation";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function EditServicePage({ params }: Props) {
  await requirePermission("services:manage");
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const [service, categories] = await Promise.all([getServiceDetail(id), listServiceCategories()]);
  if (!service) notFound();

  return (
    <>
      <PageHeading eyebrow="Catálogo" title={`Editar ${service.name}`} />
      <div className="max-w-3xl">
        <ServiceForm
          mode="edit"
          action={updateServiceAction.bind(null, id)}
          defaults={{
            name: service.name,
            description: service.description ?? "",
            price: String(service.price).replace(".", ","),
            durationMinutes: String(service.duration_minutes),
            category: service.category,
            active: service.active,
          }}
          categories={categories}
          cancelHref={`/servicos/${id}`}
          photoUrl={service.photo_url}
        />
      </div>
      <div className="mt-8">
        <Link href={`/servicos/${id}`} className="text-sm text-zinc-400 transition-colors hover:text-zinc-100">
          ← Voltar para o serviço
        </Link>
      </div>
    </>
  );
}
