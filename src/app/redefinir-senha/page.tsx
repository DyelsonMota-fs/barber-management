import { AuthShell } from "@/components/auth/auth-shell";
import { UpdatePasswordForm } from "@/components/auth/update-password-form";

export const metadata = { title: "Redefinir senha · Jr's Barber" };

export default function ResetPasswordPage() {
  return (
    <AuthShell title="Definir nova senha" description="Escolha uma nova senha para acessar sua conta.">
      <UpdatePasswordForm />
    </AuthShell>
  );
}
