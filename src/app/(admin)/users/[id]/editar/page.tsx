import { notFound } from "next/navigation";
import { PageHeading } from "@/components/page-heading";
import { UserForm } from "@/components/users/user-form";
import { requirePermission } from "@/lib/auth/session";
import { updateUserAction } from "@/lib/users/actions";
import { getUserDetail, listBarberOptions } from "@/lib/users/queries";
import { isUuid } from "@/lib/users/validation";

type Props = { params: Promise<{ id: string }> };

export default async function EditUserPage({ params }: Props) {
  const currentUser = await requirePermission("users:manage");
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const user = await getUserDetail(id);
  if (!user) notFound();

  const barbers = await listBarberOptions(user.id);
  const linkedBarber = user.barbers.find((barber) => barber.active) ?? user.barbers[0];

  return (
    <>
      <PageHeading eyebrow="Usuários" title={`Editar ${user.full_name || "usuário"}`} />
      <div className="max-w-3xl">
        <UserForm
          mode="edit"
          action={updateUserAction.bind(null, user.id)}
          defaults={{
            fullName: user.full_name,
            email: user.email ?? "",
            role: user.role,
            barberId: linkedBarber?.id ?? "",
            phone: "",
            active: user.active,
          }}
          barbers={barbers}
          selfEdit={currentUser.id === user.id}
          cancelHref={`/users/${user.id}`}
        />
      </div>
    </>
  );
}
