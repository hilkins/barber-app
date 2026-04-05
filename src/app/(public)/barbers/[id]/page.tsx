import { createAdminClient } from "@/lib/db/client";
import Link from "next/link";
import { notFound } from "next/navigation";

export default async function BarberProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const admin = createAdminClient();

  const [{ data: barber }, { data: barberServices }] = await Promise.all([
    admin
      .from("barbers")
      .select("id, bio, photo_url, users(full_name)")
      .eq("id", id)
      .eq("is_active", true)
      .single(),
    admin
      .from("barber_services")
      .select("services(id, name, duration_min, price_cents)")
      .eq("barber_id", id),
  ]);

  if (!barber) notFound();

  const b = barber as any;
  const services = (barberServices ?? [])
    .map((bs: any) => bs.services)
    .filter(Boolean);

  return (
    <main className="max-w-3xl mx-auto px-6 py-16">
      {/* Barber header */}
      <div className="flex items-start gap-8 mb-12">
        <div
          className="w-28 h-28 rounded-full overflow-hidden flex-shrink-0"
          style={{
            background: "var(--muted)",
            border: "2px solid var(--border)",
          }}
        >
          {b.photo_url && (
            <img
              src={b.photo_url}
              alt={b.users?.full_name ?? "Photo du coiffeur"}
              className="w-full h-full object-cover"
            />
          )}
        </div>
        <div className="pt-2">
          <h1
            className="font-serif font-light text-4xl mb-2"
            style={{ color: "var(--foreground)" }}
          >
            {b.users?.full_name ?? "Coiffeur"}
          </h1>
          <div className="gold-rule mb-4" />
          {b.bio && (
            <p
              className="font-sans text-sm leading-relaxed"
              style={{ color: "var(--muted-foreground)" }}
            >
              {b.bio}
            </p>
          )}
        </div>
      </div>

      {/* Services */}
      {services.length > 0 && (
        <div className="mb-10">
          <h2
            className="font-serif font-light text-2xl mb-5"
            style={{ color: "var(--foreground)" }}
          >
            Prestations
          </h2>
          <div className="space-y-2">
            {services.map((s: any) => (
              <div
                key={s.id}
                className="px-5 py-4 rounded-sm flex justify-between items-center"
                style={{
                  background: "var(--card)",
                  border: "1px solid var(--border)",
                }}
              >
                <div>
                  <div
                    className="font-sans font-medium text-sm"
                    style={{ color: "var(--foreground)" }}
                  >
                    {s.name}
                  </div>
                  <div
                    className="font-sans text-xs mt-0.5"
                    style={{ color: "var(--muted-foreground)" }}
                  >
                    {s.duration_min} min
                  </div>
                </div>
                <div
                  className="font-sans font-medium text-sm"
                  style={{ color: "var(--foreground)" }}
                >
                  {(s.price_cents / 100).toFixed(2)} €
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CTA */}
      <Link
        href={`/booking?barberId=${id}`}
        className="block w-full text-center py-3.5 rounded-sm font-sans text-sm tracking-widest uppercase transition-opacity hover:opacity-90"
        style={{ background: "var(--gold)", color: "var(--charcoal)" }}
      >
        Réserver avec ce coiffeur
      </Link>
    </main>
  );
}
