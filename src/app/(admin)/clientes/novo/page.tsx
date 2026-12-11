import { PageHeading } from "@/components/page-heading";
import { ClientForm } from "@/components/clients/client-form";
import { requirePermission } from "@/lib/auth/session";
import { createClientAction } from "@/lib/clients/actions";

export default async function NewClientPage() {
  await requirePermission("clients:manage");

  return (
    <>
      <PageHeading eyebrow="Relacionamento" title="Novo cliente" description="Telefone e nome são obrigatórios. O telefone identifica o cliente." />
      <div className="max-w-3xl">
        <ClientForm
          mode="create"
          action={createClientAction}
          defaults={{ name: "", phone: "", email: "", birthDate: "", notes: "", active: true }}
          cancelHref="/clientes"
        />
      </div>
    </>
  );
}
