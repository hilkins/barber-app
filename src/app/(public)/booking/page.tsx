import { createAdminClient } from "@/lib/db/client";
import BookingTunnel from "@/components/BookingTunnel";

export default async function BookingPage() {
  const admin = createAdminClient();
  const { data: salon } = await admin
    .from("salons")
    .select("id")
    .limit(1)
    .single();

  return (
    <main
      className="min-h-screen py-12"
      style={{ background: "var(--background)" }}
    >
      <div className="max-w-2xl mx-auto px-6">
        <div className="text-center mb-10">
          <h1
            className="font-serif font-light text-4xl mb-3"
            style={{ color: "var(--foreground)" }}
          >
            Réserver un rendez-vous
          </h1>
          <div className="gold-rule mx-auto" />
        </div>
        <BookingTunnel salonId={salon?.id ?? ""} />
      </div>
    </main>
  );
}
