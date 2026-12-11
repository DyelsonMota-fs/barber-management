import { PageHeading } from "@/components/page-heading";
import { UserForm } from "@/components/users/user-form";
import { requirePermission } from "@/lib/auth/session";
import { createUserAction } from "@/lib/users/actions";
import { listBarberOptions } from "@/lib/users/queries";

export default async function NewUserPage() {
  await requirePermission("users:manage");
  const barbers = await listBarberOptions(null);

  return (
    <>
      <PageHeading eyebrow="Usuários" title="Cadastrar usuário" description="O usuário define a própria senha pelo link enviado por e-mail." />
      <div className="max-w-3xl">
        <UserForm
          mode="create"
          action={createUserAction}
          defaults={{ fullName: "", email: "", role: "barber", barberId: "", phone: "", active: true }}
          barbers={barbers}
          cancelHref="/users"
        />
      </div>
    </>
  );
}
