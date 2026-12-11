import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeading } from "@/components/page-heading";
import { BarberForm } from "@/components/barbers/barber-form";
import { BarberServicesForm } from "@/components/barbers/barber-services-form";
import { requirePermission } from "@/lib/auth/session";
import { saveBarberServicesAction, updateBarberAction } from "@/lib/barbers/actions";
import { getBarberDetail, getBarberServiceSettings, listLinkableProfiles } from "@/lib/barbers/queries";
import { isUuid } from "@/lib/services/validation";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function EditBarberPage({ params, searchParams }: Props) {
  await requirePermission("barbers:manage");
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const [barber, profiles, serviceSettings] = await Promise.all([
    getBarberDetail(id),
    listLinkableProfiles(id),
    getBarberServiceSettings(id),
  ]);
  if (!barber) notFound();

  // Perfil já vinculado sempre aparece, mesmo que não seja mais elegível, para não ser desvinculado ao salvar.
  const linked = barber.linked_profile;
  const profileOptions = linked && !profiles.some((profile) => profile.id === linked.id)
    ? [linked, ...profiles]
    : profiles;

  const { aviso } = await searchParams;
  const showServicesBanner = aviso === "servicos";

  return (
    <>
      <PageHeading eyebrow="Equipe" title={`Editar ${barber.display_name}`} />

      <div className="max-w-3xl space-y-8">
        <BarberForm
          mode="edit"
          action={updateBarberAction.bind(null, id)}
          defaults={{
            displayName: barber.display_name,
            bio: barber.bio ?? "",
            active: barber.active,
            profileId: barber.profile_id ?? "",
            phone: barber.phone ?? "",
            email: barber.email ?? "",
          }}
          profiles={profileOptions}
          photoUrl={barber.photo_url}
          cancelHref={`/barbeiros/${id}`}
        />

        <section id="servicos" aria-labelledby="servicos-barbeiro" className="space-y-5">
          <div>
            <h2 id="servicos-barbeiro" className="text-lg font-semibold text-zinc-100">Serviços realizados e comissões</h2>
            <p className="mt-1 text-sm text-zinc-400">Associe os serviços que este barbeiro executa e a comissão de cada um.</p>
          </div>
          {showServicesBanner && (
            <p role="status" className="rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-3 py-2 text-sm text-emerald-300">
              Serviços e comissões salvos com sucesso.
            </p>
          )}
          <BarberServicesForm action={saveBarberServicesAction.bind(null, id)} settings={serviceSettings} />
        </section>
      </div>

      <div className="mt-8">
        <Link href={`/barbeiros/${id}`} className="text-sm text-zinc-400 transition-colors hover:text-zinc-100">
          ← Voltar para o barbeiro
        </Link>
      </div>
    </>
  );
}
