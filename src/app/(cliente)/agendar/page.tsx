import { BookingForm } from "@/components/client/booking-form";
import { getBookingCatalog } from "@/lib/client-portal/queries";

export const metadata = { title: "Agendar · Jr's Barber" };

export default async function AgendarPage() {
  const catalog = await getBookingCatalog();

  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-zinc-50">Agendar horário</h1>
        <p className="mt-1 text-sm text-zinc-400">Escolha o barbeiro, o serviço e o horário de sua preferência.</p>
      </header>
      <BookingForm catalog={catalog} />
    </section>
  );
}
