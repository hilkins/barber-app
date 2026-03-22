import BookingTunnel from "@/components/BookingTunnel";

const SALON_ID = process.env.NEXT_PUBLIC_SALON_ID ?? "";

export default function BookingPage() {
  return (
    <main
      className="min-h-screen py-12"
      style={{ background: "var(--background)" }}
    >
      <div className="max-w-2xl mx-auto px-6">
        <div className="text-center mb-10">
          <h1
            className="font-serif font-light text-4xl mb-3"
            style={{ color: "var(--charcoal)" }}
          >
            Réserver un rendez-vous
          </h1>
          <div className="gold-rule mx-auto" />
        </div>
        <BookingTunnel salonId={SALON_ID} />
      </div>
    </main>
  );
}
