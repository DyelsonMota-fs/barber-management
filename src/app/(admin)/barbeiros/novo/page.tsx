import { PageHeading } from "@/components/page-heading";
import { BarberForm } from "@/components/barbers/barber-form";
import { requirePermission } from "@/lib/auth/session";
import { createBarberAction } from "@/lib/barbers/actions";
import { listLinkableProfiles } from "@/lib/barbers/queries";

export default async function NewBarberPage() {
  await requirePermission("barbers:manage");
  const profiles = await listLinkableProfiles(null);

  return (
    <>
      <PageHeading
        eyebrow="Equipe"
        title="Novo barbeiro"
        description="Cadastre o profissional. Ele só recebe agendamentos enquanto estiver ativo."
      />
      <div className="max-w-3xl">
        <BarberForm
          mode="create"
          action={createBarberAction}
          defaults={{ displayName: "", bio: "", active: true, profileId: "", phone: "", email: "" }}
          profiles={profiles}
          photoUrl={null}
          cancelHref="/barbeiros"
        />
      </div>
    </>
  );
}
