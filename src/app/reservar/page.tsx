import { AuthShell } from "@/components/auth/auth-shell";
import { PublicBookingForm } from "@/components/public-booking/public-booking-form";
import {
  getPublicCatalog,
  getPublicProducts,
} from "@/lib/public-booking/queries";

export const metadata = {
  title: "Agendar horário",
};

export default async function ReservarPage() {
  const [catalog, products] = await Promise.all([
    getPublicCatalog(),
    getPublicProducts(),
  ]);

  return (
    <AuthShell
      title="Agende seu horário"
      description="Escolha o serviço, o profissional e um horário livre. Não é necessário criar conta."
    >
      <PublicBookingForm catalog={catalog} products={products} />
    </AuthShell>
  );
}
