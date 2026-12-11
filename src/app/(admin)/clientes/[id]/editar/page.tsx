import { notFound } from "next/navigation";
import { PageHeading } from "@/components/page-heading";
import { ClientForm } from "@/components/clients/client-form";
import { requirePermission } from "@/lib/auth/session";
import { updateClientAction } from "@/lib/clients/actions";
import { getClientDetail } from "@/lib/clients/queries";
import { isUuid } from "@/lib/services/validation";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function EditClientPage({ params }: Props) {
  await requirePermission("clients:manage");
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const client = await getClientDetail(id);
  if (!client) notFound();

  return (
    <>
      <PageHeading eyebrow="Relacionamento" title="Editar cliente" description={client.name} />
      <div className="max-w-3xl">
        <ClientForm
          mode="edit"
          action={updateClientAction.bind(null, id)}
          defaults={{
            name: client.name,
            phone: client.phone,
            email: client.email ?? "",
            birthDate: client.birth_date ?? "",
            notes: client.notes ?? "",
            active: client.active,
          }}
          cancelHref={`/clientes/${id}`}
        />
      </div>
    </>
  );
}
